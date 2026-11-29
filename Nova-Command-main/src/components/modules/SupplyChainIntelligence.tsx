import React, { useState, useEffect, useCallback, useRef } from 'react';
import * as XLSX from 'xlsx';
import {
  Radar,
  ShieldAlert,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Package,
  Truck,
  Boxes,
  GitFork,
  Upload,
  Download,
  Search,
  Sparkles,
  Send,
  RefreshCw,
  ArrowRight,
  Sliders,
  Info,
  FileSpreadsheet,
  Check,
  ExternalLink,
  BrainCircuit,
} from 'lucide-react';
import { ApiService } from '../../services/api';
import { useManufacturingStore } from '../../services/manufacturingStore';
import { useTheme } from '../../services/themeContext';
import { formatCurrency } from '../../services/currency';
import {
  SupplyChainDashboardData,
  EvaluatedSupplier,
  SupplyChainDisruption,
  SmartInventoryRecommendation,
  SupplyChainSimulationResult,
} from '../../types';
import {
  DemandForecastChart,
  SupplierRiskBars,
  StockCoverHorizonChart,
} from './supplyChain/SupplyChainCharts';

type SubTabId =
  | 'overview'
  | 'forecasting'
  | 'suppliers'
  | 'disruptions'
  | 'recommendations'
  | 'simulator'
  | 'data'
  | 'assistant';

type DatasetType = 'inventory' | 'suppliers' | 'purchase_orders' | 'demand_history';

interface AssistantMessage {
  role: 'user' | 'assistant' | 'error';
  content: string;
  model?: string;
  timestamp: string;
}

const SAMPLE_TEMPLATES: Record<DatasetType, Record<string, unknown>[]> = {
  inventory: [
    {
      id: 'MAT-021',
      name: 'Aerospace Grade 5 Titanium Billet 180mm',
      category: 'raw_material',
      unit: 'kg',
      onHand: 420,
      reserved: 380,
      reorderPoint: 150,
      leadTimeDays: 14,
      unitCostUsd: 85,
      storageLocation: 'Raw Stock Rack A-12',
    },
  ],
  suppliers: [
    {
      id: 'SUP-009',
      name: 'Böhler Aerospace Alloys GmbH',
      region: 'Kapfenberg, AT',
      tier: 'Tier 1 Strategic',
      category: 'Raw Materials',
      suppliedItemIds: 'MAT-021,MAT-018',
      onTimeDeliveryPct: 93.5,
      fulfillmentRatePct: 96.2,
      qualityPassPct: 99.0,
      avgDelayDays: 0.7,
      supplyConsistencyPct: 92.4,
      leadTimeDays: 10,
      unitPriceIndex: 103,
      activeContractValueUsd: 120000,
      isAlternative: false,
    },
  ],
  purchase_orders: [
    {
      id: 'PO-910',
      supplier: 'ATI Specialty Titanium & Alloys',
      itemId: 'MAT-021',
      itemName: 'Aerospace Grade 5 Titanium Billet 180mm',
      quantity: 250,
      unitPriceUsd: 91,
      expectedDelivery: '2026-12-06',
      status: 'order_placed',
      risk: 'low',
      riskNotes: 'Air-certified secondary source replenishment',
    },
  ],
  demand_history: [
    {
      id: 'DH-IMP-01',
      itemId: 'MAT-021',
      itemName: 'Aerospace Grade 5 Titanium Billet 180mm',
      periodDate: '2026-10-01',
      periodLabel: 'Oct 2026',
      actualDemand: 745,
      predictedDemand: 732,
      unit: 'kg',
    },
  ],
};

export const SupplyChainIntelligence: React.FC = () => {
  const {
    inventory,
    purchaseOrders,
    orders,
    currentUser,
    setActiveTab,
    createPurchaseOrder,
    refreshAllState,
  } = useManufacturingStore();
  const { isDark } = useTheme();

  const [subTab, setSubTab] = useState<SubTabId>('overview');
  const [dashboard, setDashboard] = useState<SupplyChainDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  // Feature 2: Forecasting State
  const [selectedForecastSku, setSelectedForecastSku] = useState<string>('MAT-021');
  const [forecastHorizon, setForecastHorizon] = useState<'daily' | 'weekly' | 'monthly'>('monthly');
  const [forecastFilter, setForecastFilter] = useState<'all' | 'shortage'>('all');

  // Feature 3: Supplier Risk State
  const [supplierSearch, setSupplierSearch] = useState<string>('');
  const [supplierRiskFilter, setSupplierRiskFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [includeBackupSuppliers, setIncludeBackupSuppliers] = useState<boolean>(true);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('SUP-001');

  // Feature 4: Disruptions Filter State
  const [disruptionCategoryFilter, setDisruptionCategoryFilter] = useState<string>('all');
  const [disruptionStatusFilter, setDisruptionStatusFilter] = useState<'all' | 'active' | 'monitoring' | 'mitigated'>('all');

  // Feature 5: Recommendations Filter State
  const [recPriorityFilter, setRecPriorityFilter] = useState<'all' | 'critical' | 'high' | 'medium'>('all');

  // Feature 6: What-If Simulation State
  const [simScenarioType, setSimScenarioType] = useState<
    'supplier_delay' | 'demand_surge' | 'inventory_shortage' | 'supplier_unavailable'
  >('supplier_delay');
  const [simSupplierId, setSimSupplierId] = useState<string>('SUP-001');
  const [simItemId, setSimItemId] = useState<string>('MAT-021');
  const [simDelayDays, setSimDelayDays] = useState<number>(5);
  const [simDemandPct, setSimDemandPct] = useState<number>(35);
  const [simShortagePct, setSimShortagePct] = useState<number>(45);
  const [simUseAlt, setSimUseAlt] = useState<boolean>(false);
  const [simResult, setSimResult] = useState<SupplyChainSimulationResult | null>(null);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);

  // Feature 7: Data Management State
  const [dataSetTab, setDataSetTab] = useState<DatasetType>('inventory');
  const [dataSearch, setDataSearch] = useState<string>('');
  const [dataStatusFilter, setDataStatusFilter] = useState<string>('all');
  const [uploadFileName, setUploadFileName] = useState<string>('');
  const [previewRows, setPreviewRows] = useState<Record<string, unknown>[]>([]);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Feature 8: AI Assistant State
  const [assistantInput, setAssistantInput] = useState<string>('');
  const [assistantMessages, setAssistantMessages] = useState<AssistantMessage[]>([
    {
      role: 'assistant',
      content:
        'NOVA Supply Chain AI Assistant ready. Ask about supplier risk scores, shortage horizons, next-month demand predictions, backup suppliers, or disruption mitigation actions grounded in live plant data.',
      model: 'gemini-4-hydrogen',
      timestamp: new Date().toLocaleTimeString('en-US', { hour12: false }),
    },
  ]);
  const [isAskingAi, setIsAskingAi] = useState<boolean>(false);

  const canWrite = currentUser.role !== 'QUALITY_INSPECTOR' && currentUser.role !== 'HR';

  const loadDashboard = useCallback(async () => {
    try {
      setErrorMsg(null);
      const data = await ApiService.getSupplyChainDashboard();
      setDashboard(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Run initial simulation preview once dashboard loads
  useEffect(() => {
    if (dashboard && !simResult && !isSimulating) {
      ApiService.simulateSupplyChain({
        scenarioType: simScenarioType,
        supplierId: simSupplierId,
        itemId: simItemId,
        delayDays: simDelayDays,
        demandIncreasePct: simDemandPct,
        shortagePct: simShortagePct,
        switchToAlternative: simUseAlt,
      })
        .then(setSimResult)
        .catch(() => {});
    }
  }, [dashboard, simResult, isSimulating, simScenarioType, simSupplierId, simItemId, simDelayDays, simDemandPct, simShortagePct, simUseAlt]);

  const handleCreatePoFromRec = async (rec: SmartInventoryRecommendation, useAltSupplier = false) => {
    if (!canWrite) return;
    setActionBusyId(rec.id);
    try {
      const supplierName = useAltSupplier && rec.alternativeSupplier ? rec.alternativeSupplier : rec.primarySupplier;
      const forecastMatch = dashboard?.forecasts.find((f) => f.itemId === rec.itemId);
      const unitCost = forecastMatch?.unitCostUsd || 100;
      const expectedDate = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];

      await createPurchaseOrder({
        supplier: supplierName,
        itemId: rec.itemId,
        quantity: rec.recommendedOrderQty,
        unitPriceUsd: useAltSupplier ? Math.round(unitCost * 1.06) : unitCost,
        expectedDelivery: expectedDate,
        notes: `AI Supply Chain Recommendation (${rec.recommendationType}) — protects ${formatCurrency(rec.slaExposureProtectedUsd)} SLA exposure.`,
      });
      await loadDashboard();
    } finally {
      setActionBusyId(null);
    }
  };

  const handleExecuteDisruptionAction = async (dis: SupplyChainDisruption) => {
    if (!canWrite) return;
    setActionBusyId(dis.id);
    try {
      const payload = dis.actionPayload || {};
      if (dis.actionType === 'create_po' || dis.actionType === 'switch_supplier') {
        const itemId = String(payload.itemId || dis.affectedProducts[0]?.id || 'MAT-021');
        const supplier = String(
          payload.alternativeSupplierName || payload.supplier || dis.affectedSuppliers[0]?.name || 'Approved Vendor'
        );
        const qty = Number(payload.recommendedQty || payload.quantity || 100);
        const forecastMatch = dashboard?.forecasts.find((f) => f.itemId === itemId);
        await createPurchaseOrder({
          supplier,
          itemId,
          quantity: qty,
          unitPriceUsd: Number(payload.unitPriceUsd || forecastMatch?.unitCostUsd || 85),
          expectedDelivery: new Date(Date.now() + 6 * 86400000).toISOString().split('T')[0],
          notes: `Mitigation for ${dis.id}: ${dis.recommendedAction}`,
        });
      }
      await ApiService.updateSupplyChainDisruptionStatus(dis.id, 'mitigated');
      await refreshAllState();
      await loadDashboard();
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDisruptionStatusChange = async (id: string, status: 'active' | 'monitoring' | 'mitigated') => {
    if (!canWrite) return;
    setActionBusyId(id);
    try {
      await ApiService.updateSupplyChainDisruptionStatus(id, status);
      await loadDashboard();
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRunSimulation = async () => {
    setIsSimulating(true);
    try {
      const res = await ApiService.simulateSupplyChain({
        scenarioType: simScenarioType,
        supplierId: simSupplierId,
        itemId: simItemId,
        delayDays: simDelayDays,
        demandIncreasePct: simDemandPct,
        shortagePct: simShortagePct,
        switchToAlternative: simUseAlt,
      });
      setSimResult(res);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setIsSimulating(false);
    }
  };

  // CSV & Excel Parsing + Validation
  const validateParsedRows = (type: DatasetType, rows: Record<string, unknown>[]) => {
    const errors: string[] = [];
    rows.forEach((row, idx) => {
      const rNum = idx + 1;
      if (type === 'inventory') {
        if (!row.id && !row.sku) errors.push(`Row ${rNum}: Missing required column "id" (SKU).`);
        if (!row.name && !row.itemName) errors.push(`Row ${rNum}: Missing required column "name".`);
        if (row.onHand !== undefined && isNaN(Number(row.onHand))) {
          errors.push(`Row ${rNum}: "onHand" must be a valid number.`);
        }
      } else if (type === 'suppliers') {
        if (!row.name) errors.push(`Row ${rNum}: Missing required column "name".`);
        if (row.onTimeDeliveryPct !== undefined && (Number(row.onTimeDeliveryPct) < 0 || Number(row.onTimeDeliveryPct) > 100)) {
          errors.push(`Row ${rNum}: "onTimeDeliveryPct" must be between 0 and 100.`);
        }
      } else if (type === 'purchase_orders') {
        if (!row.supplier) errors.push(`Row ${rNum}: Missing required column "supplier".`);
        if (!row.itemId) errors.push(`Row ${rNum}: Missing required column "itemId".`);
        if (row.quantity !== undefined && Number(row.quantity) <= 0) {
          errors.push(`Row ${rNum}: "quantity" must be greater than 0.`);
        }
      } else if (type === 'demand_history') {
        if (!row.itemId) errors.push(`Row ${rNum}: Missing required column "itemId".`);
        if (!row.periodLabel && !row.period) errors.push(`Row ${rNum}: Missing required column "periodLabel".`);
        if (row.actualDemand === undefined || isNaN(Number(row.actualDemand))) {
          errors.push(`Row ${rNum}: "actualDemand" must be numeric.`);
        }
      }
    });
    return errors;
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadFileName(file.name);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet) {
        setValidationErrors(['Uploaded file contains no worksheets.']);
        setPreviewRows([]);
        return;
      }
      const parsed = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[firstSheet], {
        defval: '',
      });
      if (parsed.length === 0) {
        setValidationErrors(['Worksheet is empty. Add at least one data row below the header row.']);
        setPreviewRows([]);
        return;
      }
      const errs = validateParsedRows(dataSetTab, parsed);
      setPreviewRows(parsed);
      setValidationErrors(errs);
    } catch (err: unknown) {
      setValidationErrors([`Failed to parse file: ${err instanceof Error ? err.message : String(err)}`]);
      setPreviewRows([]);
    }
  };

  const handleCommitImport = async () => {
    if (!canWrite || previewRows.length === 0 || validationErrors.length > 0) return;
    setIsImporting(true);
    try {
      const res = await ApiService.importSupplyChainDataset(dataSetTab, previewRows);
      if (res.errors.length > 0) {
        setValidationErrors(res.errors);
      } else {
        setPreviewRows([]);
        setUploadFileName('');
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
      await refreshAllState();
      await loadDashboard();
    } catch (err: unknown) {
      setValidationErrors([err instanceof Error ? err.message : String(err)]);
    } finally {
      setIsImporting(false);
    }
  };

  const handleExportDataset = (format: 'csv' | 'xlsx', useTemplate = false) => {
    let rows: Record<string, unknown>[] = [];
    if (useTemplate) {
      rows = SAMPLE_TEMPLATES[dataSetTab];
    } else if (dataSetTab === 'inventory') {
      rows = inventory.map((i) => ({
        id: i.id,
        name: i.name,
        category: i.category,
        unit: i.unit,
        onHand: i.onHand,
        reserved: i.reserved,
        available: i.available,
        reorderPoint: i.reorderPoint,
        leadTimeDays: i.leadTimeDays,
        unitCostUsd: i.unitCostUsd,
        daysOfCover: i.daysOfCover,
        stockoutRisk: i.stockoutRisk,
        storageLocation: i.storageLocation,
      }));
    } else if (dataSetTab === 'suppliers') {
      rows = (dashboard?.suppliers || []).map((s) => ({
        id: s.id,
        name: s.name,
        region: s.region,
        tier: s.tier,
        category: s.category,
        suppliedItemIds: s.suppliedItemIds.join(','),
        onTimeDeliveryPct: s.onTimeDeliveryPct,
        fulfillmentRatePct: s.fulfillmentRatePct,
        qualityPassPct: s.qualityPassPct,
        avgDelayDays: s.avgDelayDays,
        supplyConsistencyPct: s.supplyConsistencyPct,
        leadTimeDays: s.leadTimeDays,
        riskScore: s.riskScore,
        riskClassification: s.riskClassification,
        isAlternative: s.isAlternative,
      }));
    } else if (dataSetTab === 'purchase_orders') {
      rows = purchaseOrders.map((p) => ({
        id: p.id,
        supplier: p.supplier,
        itemId: p.itemId,
        itemName: p.itemName,
        quantity: p.quantity,
        unitPriceUsd: p.unitPriceUsd,
        totalPriceUsd: p.totalPriceUsd,
        orderDate: p.orderDate,
        expectedDelivery: p.expectedDelivery,
        status: p.status,
        risk: p.risk,
      }));
    } else {
      rows = (dashboard?.forecasts || []).flatMap((f) =>
        f.historicalVsPredicted.map((h) => ({
          itemId: f.itemId,
          itemName: f.itemName,
          periodLabel: h.period,
          actualDemand: h.actual,
          predictedDemand: h.predicted,
          unit: f.unit,
        }))
      );
    }

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, dataSetTab);
    const filename = `nova-command-${dataSetTab}${useTemplate ? '-template' : ''}.${format}`;
    XLSX.writeFile(wb, filename, { bookType: format === 'csv' ? 'csv' : 'xlsx' });
  };

  const handleAskAssistant = async (promptOverride?: string) => {
    const query = (promptOverride ?? assistantInput).trim();
    if (!query || isAskingAi) return;
    if (!promptOverride) setAssistantInput('');

    const now = new Date().toLocaleTimeString('en-US', { hour12: false });
    setAssistantMessages((prev) => [...prev, { role: 'user', content: query, timestamp: now }]);
    setIsAskingAi(true);

    try {
      const res = await ApiService.askSupplyChainAssistant(query);
      setAssistantMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.answer,
          model: res.model,
          timestamp: new Date().toLocaleTimeString('en-US', { hour12: false }),
        },
      ]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setAssistantMessages((prev) => [
        ...prev,
        {
          role: 'error',
          content: msg,
          timestamp: new Date().toLocaleTimeString('en-US', { hour12: false }),
        },
      ]);
    } finally {
      setIsAskingAi(false);
    }
  };

  if (isLoading && !dashboard) {
    return (
      <div className="py-16 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
        Initializing AI Supply Chain Intelligence models & live NOVA COMMAND graph...
      </div>
    );
  }

  const kpis = dashboard?.kpis;
  const suppliers = dashboard?.suppliers || [];
  const forecasts = dashboard?.forecasts || [];
  const disruptions = dashboard?.disruptions || [];
  const recommendations = dashboard?.recommendations || [];

  const activeForecast =
    forecasts.find((f) => f.itemId === selectedForecastSku) || forecasts[0];

  const filteredSuppliers = suppliers.filter((s) => {
    const matchesBackup = includeBackupSuppliers || !s.isAlternative;
    const matchesRisk = supplierRiskFilter === 'all' || s.riskLevel === supplierRiskFilter;
    const q = supplierSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.id.toLowerCase().includes(q) ||
      s.region.toLowerCase().includes(q) ||
      s.suppliedItemIds.some((id) => id.toLowerCase().includes(q));
    return matchesBackup && matchesRisk && matchesSearch;
  });

  const selectedSupplier: EvaluatedSupplier | undefined =
    suppliers.find((s) => s.id === selectedSupplierId) || filteredSuppliers[0] || suppliers[0];

  const filteredDisruptions = disruptions.filter((d) => {
    const matchesCat = disruptionCategoryFilter === 'all' || d.category === disruptionCategoryFilter;
    const matchesStatus = disruptionStatusFilter === 'all' || d.status === disruptionStatusFilter;
    return matchesCat && matchesStatus;
  });

  const filteredRecs = recommendations.filter(
    (r) => recPriorityFilter === 'all' || r.priority === recPriorityFilter
  );

  const subTabs: { id: SubTabId; label: string; badge?: string }[] = [
    { id: 'overview', label: 'Dashboard' },
    { id: 'forecasting', label: 'AI Demand Forecasting' },
    { id: 'suppliers', label: 'Supplier Risk', badge: kpis && kpis.highRiskSuppliersCount > 0 ? `${kpis.highRiskSuppliersCount} High` : undefined },
    { id: 'disruptions', label: 'Disruption Engine', badge: kpis && kpis.activeDisruptionAlertsCount > 0 ? `${kpis.activeDisruptionAlertsCount}` : undefined },
    { id: 'recommendations', label: 'Smart Recommendations', badge: `${recommendations.length}` },
    { id: 'simulator', label: 'What-If Simulation' },
    { id: 'data', label: 'Data Management' },
    { id: 'assistant', label: 'AI Assistant' },
  ];

  const quickAssistantPrompts = [
    'Which supplier has the highest risk?',
    'Which products may face shortages?',
    'What is the predicted demand next month?',
    'Which alternative supplier should be considered?',
    'What actions can reduce supply chain disruption?',
  ];

  return (
    <div className="space-y-5 pb-8">
      {/* Header matching NOVA COMMAND modules */}
      <div
        className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b gap-3"
        style={{ borderColor: 'var(--border)' }}
      >
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold tracking-tight flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Radar className="h-5 w-5 text-blue-600 dark:text-cyan-400" />
              AI Supply Chain Intelligence
            </h2>
            <span
              className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border"
              style={{
                backgroundColor: 'var(--info-bg)',
                color: 'var(--info-text)',
                borderColor: 'var(--border)',
              }}
            >
              XGBOOST · RANDOM FOREST · HOLT-WINTERS
            </span>
          </div>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Predictive supplier risk scoring, time-series demand forecasting, disruption early warning, and live ERP synchronization across {orders.length} active customer orders
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={loadDashboard}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer shadow-xs"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--text-primary)',
            }}
          >
            <RefreshCw className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400" />
            <span>Recalculate Models</span>
          </button>
        </div>
      </div>

      {/* Synthetic Demo + Live Integration Banner */}
      {dashboard && (
        <div
          className="px-3.5 py-2 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-[11px]"
          style={{
            backgroundColor: 'var(--surface-secondary)',
            borderColor: 'var(--border)',
            color: 'var(--text-secondary)',
          }}
        >
          <div className="flex items-center gap-2">
            <Info className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400 shrink-0" />
            <span>
              <strong>Model & Data Provenance:</strong> {dashboard.dataModeLabel}. Linked live to{' '}
              <button onClick={() => setActiveTab('inventory')} className="underline font-semibold cursor-pointer text-blue-600 dark:text-cyan-400">
                Inventory ({inventory.length})
              </button>
              ,{' '}
              <button onClick={() => setActiveTab('procurement')} className="underline font-semibold cursor-pointer text-blue-600 dark:text-cyan-400">
                Procurement ({purchaseOrders.length} POs)
              </button>
              ,{' '}
              <button onClick={() => setActiveTab('production')} className="underline font-semibold cursor-pointer text-blue-600 dark:text-cyan-400">
                Production Planning
              </button>
              {' & '}
              <button onClick={() => setActiveTab('orders')} className="underline font-semibold cursor-pointer text-blue-600 dark:text-cyan-400">
                Orders ({orders.length})
              </button>
              .
            </span>
          </div>
          {!canWrite && (
            <span className="font-bold text-amber-700 dark:text-amber-400">
              Read-Only View ({currentUser.role})
            </span>
          )}
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl border bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-300 dark:border-rose-800 text-xs flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)} className="font-bold underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Sub-Navigation Pills matching existing NOVA COMMAND filter bars */}
      <div className="flex flex-wrap items-center gap-1.5 pb-1">
        {subTabs.map((tab) => {
          const isActive = subTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setSubTab(tab.id)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5"
              style={{
                backgroundColor: isActive
                  ? isDark
                    ? 'rgba(56, 189, 248, 0.16)'
                    : '#EFF6FF'
                  : 'var(--card)',
                borderColor: isActive
                  ? isDark
                    ? 'rgba(56, 189, 248, 0.45)'
                    : '#93C5FD'
                  : 'var(--border)',
                color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              <span>{tab.label}</span>
              {tab.badge && (
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-blue-600/15 text-blue-700 dark:text-cyan-300">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ============================================================ */}
      {/* FEATURE 1: SUPPLY CHAIN DASHBOARD (Overview)                 */}
      {/* ============================================================ */}
      {subTab === 'overview' && kpis && (
        <div className="space-y-5">
          {/* 8 Required KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>Total Active Suppliers</span>
              <div className="text-xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
                {kpis.totalActiveSuppliers}
              </div>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                +{suppliers.filter((s) => s.isAlternative).length} qualified backup sources
              </span>
            </div>

            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>Total Inventory Value</span>
              <div className="text-xl font-bold font-mono mt-1" style={{ color: 'var(--text-primary)' }}>
                {formatCurrency(kpis.totalInventoryValueUsd)}
              </div>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                Across {inventory.length} active plant SKUs
              </span>
            </div>

            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>High-Risk Suppliers</span>
              <div className="text-xl font-bold text-rose-600 dark:text-rose-400 mt-1">
                {kpis.highRiskSuppliersCount}
              </div>
              <span className="text-[10px] text-amber-700 dark:text-amber-400 font-semibold">
                +{kpis.mediumRiskSuppliersCount} Medium watch-list
              </span>
            </div>

            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>Predicted Inventory Shortages</span>
              <div className="text-xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                {kpis.predictedShortagesCount} SKUs
              </div>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                Cover &lt; supplier lead time
              </span>
            </div>

            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>Avg Supplier Delivery Perf.</span>
              <div className="text-xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
                {kpis.avgSupplierDeliveryPct}%
              </div>
              <span className="text-[10px] text-blue-600 dark:text-cyan-400 font-semibold">
                Target SLA: 95.0% OTD
              </span>
            </div>

            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>Supply Chain Health Score</span>
              <div
                className={`text-xl font-bold mt-1 ${
                  kpis.supplyChainHealthScore >= 75
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : kpis.supplyChainHealthScore >= 55
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {kpis.supplyChainHealthScore} / 100
              </div>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                Composite risk & buffer index
              </span>
            </div>

            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>Pending Purchase Orders</span>
              <div className="text-xl font-bold text-blue-600 dark:text-cyan-400 mt-1">
                {kpis.pendingPurchaseOrdersCount}
              </div>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                Open procurement pipeline
              </span>
            </div>

            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>Active Disruption Alerts</span>
              <div className="text-xl font-bold text-rose-600 dark:text-rose-400 mt-1">
                {kpis.activeDisruptionAlertsCount}
              </div>
              <span className="text-[10px] font-mono font-semibold text-rose-700 dark:text-rose-400">
                {formatCurrency(kpis.totalSlaExposureUsd)} exposure
              </span>
            </div>
          </div>

          {/* Interactive Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-xl p-4 border shadow-xs space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
                <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                  Supplier Risk Score Matrix (0–100)
                </h3>
                <button
                  onClick={() => setSubTab('suppliers')}
                  className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400 flex items-center gap-1 cursor-pointer"
                >
                  <span>Full Risk Analysis</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
              <SupplierRiskBars suppliers={suppliers} />
            </div>

            <div className="rounded-xl p-4 border shadow-xs space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
                <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                  Inventory Cover vs. Replenishment Lead Time
                </h3>
                <button
                  onClick={() => setSubTab('forecasting')}
                  className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400 flex items-center gap-1 cursor-pointer"
                >
                  <span>Demand Forecasts</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
              <StockCoverHorizonChart forecasts={forecasts} />
            </div>
          </div>

          {/* Aggregate Demand Forecast Preview + Top Active Disruptions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rounded-xl p-4 border shadow-xs space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                    Primary Critical SKU Demand Forecast: {activeForecast?.itemId}
                  </h3>
                  <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    {activeForecast?.itemName} · Next Month: <strong>{activeForecast?.predictedNextMonthDemand} {activeForecast?.unit}</strong> (MAPE {activeForecast?.mapePct}%)
                  </p>
                </div>
                <select
                  value={selectedForecastSku}
                  onChange={(e) => setSelectedForecastSku(e.target.value)}
                  className="text-xs px-2 py-1 rounded-lg border font-semibold"
                  style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                >
                  {forecasts.map((f) => (
                    <option key={f.itemId} value={f.itemId}>
                      {f.itemId} ({f.shortagePredicted ? 'Shortage Risk' : 'Healthy'})
                    </option>
                  ))}
                </select>
              </div>
              {activeForecast && (
                <DemandForecastChart
                  historical={activeForecast.historicalVsPredicted}
                  future={activeForecast.monthlyForecast}
                  unit={activeForecast.unit}
                  isDark={isDark}
                />
              )}
            </div>

            <div className="lg:col-span-5 rounded-xl p-4 border shadow-xs space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
                <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                  <ShieldAlert className="h-4 w-4 text-rose-500" />
                  Top Predicted Disruptions
                </h3>
                <button
                  onClick={() => setSubTab('disruptions')}
                  className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400 cursor-pointer"
                >
                  View All ({disruptions.length})
                </button>
              </div>

              <div className="space-y-2.5">
                {disruptions.slice(0, 3).map((d) => (
                  <div
                    key={d.id}
                    className="p-3 rounded-lg border text-xs space-y-1.5"
                    style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
                        {d.category}
                      </span>
                      <span className="font-mono font-bold text-rose-700 dark:text-rose-400">
                        Risk {d.riskScore}/100
                      </span>
                    </div>
                    <div className="font-bold" style={{ color: 'var(--text-primary)' }}>{d.title}</div>
                    <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {d.recommendedAction}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* FEATURE 2: AI DEMAND FORECASTING                             */}
      {/* ============================================================ */}
      {subTab === 'forecasting' && activeForecast && (
        <div className="space-y-5">
          {/* Controls */}
          <div className="rounded-xl p-4 border shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
                  Select Product / Material SKU
                </label>
                <select
                  value={activeForecast.itemId}
                  onChange={(e) => setSelectedForecastSku(e.target.value)}
                  className="text-xs px-3 py-1.5 rounded-lg border font-semibold"
                  style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                >
                  {forecasts.map((f) => (
                    <option key={f.itemId} value={f.itemId}>
                      {f.itemId} — {f.itemName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
                  Forecast Granularity
                </label>
                <div className="flex items-center gap-1">
                  {(['daily', 'weekly', 'monthly'] as const).map((h) => (
                    <button
                      key={h}
                      onClick={() => setForecastHorizon(h)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize border cursor-pointer ${
                        forecastHorizon === h
                          ? 'bg-blue-600 text-white border-blue-600'
                          : ''
                      }`}
                      style={
                        forecastHorizon !== h
                          ? { backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }
                          : undefined
                      }
                    >
                      {h}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="px-3 py-1.5 rounded-lg border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}>
                <span style={{ color: 'var(--text-muted)' }}>Model: </span>
                <strong style={{ color: 'var(--text-primary)' }}>{activeForecast.modelName}</strong>
              </div>
              <div className="px-3 py-1.5 rounded-lg border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}>
                <span style={{ color: 'var(--text-muted)' }}>Backtest Accuracy: </span>
                <strong className="text-emerald-600 dark:text-emerald-400">
                  {(100 - activeForecast.mapePct).toFixed(1)}% (MAPE {activeForecast.mapePct}%)
                </strong>
              </div>
            </div>
          </div>

          {/* Forecast KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Predicted Next Month</span>
              <div className="text-lg font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
                {activeForecast.predictedNextMonthDemand} {activeForecast.unit}
              </div>
              <span className="text-[10px] text-blue-600 dark:text-cyan-400 font-semibold">
                Trend: {activeForecast.trendGrowthPct >= 0 ? `+${activeForecast.trendGrowthPct}%` : `${activeForecast.trendGrowthPct}%`}
              </span>
            </div>

            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Available + In-Transit</span>
              <div className="text-lg font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
                {activeForecast.available} + {activeForecast.inTransitQty} {activeForecast.unit}
              </div>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                Reorder Pt: {activeForecast.reorderPoint} {activeForecast.unit}
              </span>
            </div>

            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Days Until Stockout</span>
              <div
                className={`text-lg font-bold mt-1 ${
                  activeForecast.shortagePredicted ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {activeForecast.daysUntilStockout} days
              </div>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                Lead time: {activeForecast.leadTimeDays} days
              </span>
            </div>

            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Rec. Safety Stock</span>
              <div className="text-lg font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
                {activeForecast.recommendedSafetyStock} {activeForecast.unit}
              </div>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                RMSE: ±{activeForecast.rmse} {activeForecast.unit}
              </span>
            </div>

            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Rec. Order Quantity</span>
              <div className="text-lg font-bold text-blue-600 dark:text-cyan-400 mt-1">
                {activeForecast.recommendedOrderQty} {activeForecast.unit}
              </div>
              <span className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
                Est. {formatCurrency(activeForecast.recommendedOrderQty * activeForecast.unitCostUsd)}
              </span>
            </div>
          </div>

          {/* Chart */}
          <div className="rounded-xl p-4 border shadow-xs space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
              <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                <TrendingUp className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
                {forecastHorizon === 'monthly'
                  ? 'Historical Actual vs. Predicted + 6-Month AI Forecast'
                  : forecastHorizon === 'weekly'
                  ? '8-Week Granular Demand Forecast'
                  : '14-Day Daily Consumption Forecast'}
              </h3>
              {activeForecast.shortagePredicted && (
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
                  Shortage Alert: Reorder {activeForecast.recommendedOrderQty} {activeForecast.unit}
                </span>
              )}
            </div>
            <DemandForecastChart
              historical={forecastHorizon === 'monthly' ? activeForecast.historicalVsPredicted : []}
              future={
                forecastHorizon === 'monthly'
                  ? activeForecast.monthlyForecast
                  : forecastHorizon === 'weekly'
                  ? activeForecast.weeklyForecast
                  : activeForecast.dailyForecast
              }
              unit={activeForecast.unit}
              isDark={isDark}
            />
          </div>

          {/* All-SKU Forecast & Shortage Table */}
          <div className="rounded-xl p-4 border shadow-xs space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
              <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                Plant-Wide Demand Forecast & Shortage Matrix
              </h3>
              <div className="flex items-center gap-1.5 text-xs">
                <button
                  onClick={() => setForecastFilter('all')}
                  className={`px-2.5 py-1 rounded-lg border cursor-pointer ${forecastFilter === 'all' ? 'bg-blue-600 text-white border-blue-600' : ''}`}
                  style={forecastFilter !== 'all' ? { borderColor: 'var(--border)', color: 'var(--text-secondary)' } : undefined}
                >
                  All SKUs ({forecasts.length})
                </button>
                <button
                  onClick={() => setForecastFilter('shortage')}
                  className={`px-2.5 py-1 rounded-lg border cursor-pointer ${forecastFilter === 'shortage' ? 'bg-rose-600 text-white border-rose-600' : ''}`}
                  style={forecastFilter !== 'shortage' ? { borderColor: 'var(--border)', color: 'var(--text-secondary)' } : undefined}
                >
                  Shortage Risk ({forecasts.filter((f) => f.shortagePredicted).length})
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b text-[11px] uppercase" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                    <th className="py-2 pr-3">SKU</th>
                    <th className="py-2 pr-3">Material / Part</th>
                    <th className="py-2 pr-3">Available</th>
                    <th className="py-2 pr-3">Next Mo. Pred</th>
                    <th className="py-2 pr-3">Cover vs Lead</th>
                    <th className="py-2 pr-3">Rec. Safety Stock</th>
                    <th className="py-2 pr-3">Rec. Reorder</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {forecasts
                    .filter((f) => forecastFilter === 'all' || f.shortagePredicted)
                    .map((f) => (
                      <tr
                        key={f.itemId}
                        onClick={() => setSelectedForecastSku(f.itemId)}
                        className="cursor-pointer hover:opacity-90"
                        style={{
                          backgroundColor:
                            f.itemId === activeForecast.itemId ? 'var(--surface-secondary)' : 'transparent',
                        }}
                      >
                        <td className="py-2.5 pr-3 font-bold" style={{ color: 'var(--text-primary)' }}>{f.itemId}</td>
                        <td className="py-2.5 pr-3" style={{ color: 'var(--text-secondary)' }}>{f.itemName}</td>
                        <td className="py-2.5 pr-3 font-mono">{f.available} {f.unit}</td>
                        <td className="py-2.5 pr-3 font-mono font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {f.predictedNextMonthDemand} {f.unit}
                        </td>
                        <td className="py-2.5 pr-3 font-mono">
                          <span className={f.daysUntilStockout <= f.leadTimeDays ? 'text-rose-600 dark:text-rose-400 font-bold' : ''}>
                            {f.daysUntilStockout}d
                          </span>
                          {' / '}
                          {f.leadTimeDays}d
                        </td>
                        <td className="py-2.5 pr-3 font-mono">{f.recommendedSafetyStock} {f.unit}</td>
                        <td className="py-2.5 pr-3 font-mono font-bold text-blue-600 dark:text-cyan-400">
                          {f.recommendedOrderQty} {f.unit}
                        </td>
                        <td className="py-2.5">
                          {f.shortagePredicted ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
                              Shortage Likely
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                              Adequate
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* FEATURE 3: SUPPLIER RISK ANALYSIS                            */}
      {/* ============================================================ */}
      {subTab === 'suppliers' && (
        <div className="space-y-5">
          {/* Filters */}
          <div className="rounded-xl p-3.5 border shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="relative flex-1 max-w-sm">
              <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
              <input
                type="text"
                value={supplierSearch}
                onChange={(e) => setSupplierSearch(e.target.value)}
                placeholder="Search supplier, region, or SKU (e.g. MAT-021)..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border text-xs"
                style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {(['all', 'high', 'medium', 'low'] as const).map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => setSupplierRiskFilter(lvl)}
                  className={`px-2.5 py-1 rounded-lg border font-semibold capitalize cursor-pointer ${
                    supplierRiskFilter === lvl ? 'bg-blue-600 text-white border-blue-600' : ''
                  }`}
                  style={
                    supplierRiskFilter !== lvl
                      ? { backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }
                      : undefined
                  }
                >
                  {lvl === 'all' ? 'All Tiers' : `${lvl} Risk`}
                </button>
              ))}

              <label className="flex items-center gap-1.5 ml-2 cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                <input
                  type="checkbox"
                  checked={includeBackupSuppliers}
                  onChange={(e) => setIncludeBackupSuppliers(e.target.checked)}
                />
                <span>Show Qualified Backups</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Supplier List */}
            <div className="lg:col-span-5 space-y-2.5">
              {filteredSuppliers.map((sup) => {
                const isSelected = selectedSupplier?.id === sup.id;
                const badgeCls =
                  sup.riskLevel === 'high'
                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-300 dark:border-rose-800'
                    : sup.riskLevel === 'medium'
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800';

                return (
                  <button
                    key={sup.id}
                    onClick={() => setSelectedSupplierId(sup.id)}
                    className="w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer shadow-xs space-y-2"
                    style={{
                      backgroundColor: isSelected
                        ? isDark
                          ? 'rgba(56, 189, 248, 0.10)'
                          : '#EFF6FF'
                        : 'var(--card)',
                      borderColor: isSelected ? 'var(--accent)' : 'var(--border)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>{sup.name}</span>
                          {sup.isAlternative && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300">
                              Backup Source
                            </span>
                          )}
                        </div>
                        <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          {sup.id} · {sup.region} · SKUs: {sup.suppliedItemIds.join(', ')}
                        </div>
                      </div>
                      <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border shrink-0 ${badgeCls}`}>
                        {sup.riskScore}/100 · {sup.riskClassification}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-[11px] pt-1 border-t" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                      <div>OTD: <strong style={{ color: 'var(--text-primary)' }}>{sup.onTimeDeliveryPct}%</strong></div>
                      <div>Fulfill: <strong style={{ color: 'var(--text-primary)' }}>{sup.fulfillmentRatePct}%</strong></div>
                      <div>Quality: <strong style={{ color: 'var(--text-primary)' }}>{sup.qualityPassPct}%</strong></div>
                      <div>Lead: <strong style={{ color: 'var(--text-primary)' }}>{sup.leadTimeDays}d</strong></div>
                    </div>
                  </button>
                );
              })}

              {filteredSuppliers.length === 0 && (
                <div className="p-6 text-center rounded-xl border text-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                  No suppliers match the active search or risk filter.
                </div>
              )}
            </div>

            {/* Explainable Supplier Deep-Dive Panel */}
            {selectedSupplier && (
              <div className="lg:col-span-7 rounded-xl p-5 border shadow-xs space-y-4" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                        {selectedSupplier.name}
                      </h3>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                        {selectedSupplier.tier}
                      </span>
                    </div>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      {selectedSupplier.region} · Contract Value: {formatCurrency(selectedSupplier.activeContractValueUsd)} · Open POs: {selectedSupplier.openPoCount}
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
                      Explainable Risk Score
                    </div>
                    <div
                      className={`text-2xl font-black font-mono ${
                        selectedSupplier.riskLevel === 'high'
                          ? 'text-rose-600 dark:text-rose-400'
                          : selectedSupplier.riskLevel === 'medium'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {selectedSupplier.riskScore} / 100
                    </div>
                  </div>
                </div>

                {/* Risk Explanation Callout */}
                <div
                  className="p-3 rounded-lg border text-xs leading-relaxed"
                  style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                >
                  <strong>AI Risk Explanation:</strong> {selectedSupplier.riskExplanation}
                </div>

                {/* 5-Factor Weighted Breakdown */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                    Weighted Multi-Factor Risk Decomposition
                  </h4>
                  {selectedSupplier.factors.map((f) => (
                    <div
                      key={f.factor}
                      className="p-2.5 rounded-lg border text-xs space-y-1"
                      style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold" style={{ color: 'var(--text-primary)' }}>
                          {f.factor} <span className="font-normal text-[11px]" style={{ color: 'var(--text-muted)' }}>(Weight {f.weightPct}%)</span>
                        </span>
                        <span className="font-mono font-bold text-blue-600 dark:text-cyan-400">
                          +{f.riskContribution} pts · {f.rawMetric}
                        </span>
                      </div>
                      <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>{f.explanation}</p>
                    </div>
                  ))}
                </div>

                {/* Qualified Alternative Suppliers */}
                {selectedSupplier.alternativeSuppliers.length > 0 && (
                  <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--border)' }}>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                      Recommended Alternative / Backup Suppliers
                    </h4>
                    {selectedSupplier.alternativeSuppliers.map((alt) => (
                      <div
                        key={alt.id}
                        className="p-3 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        style={{ backgroundColor: 'var(--success-bg)', borderColor: 'var(--border)', color: 'var(--success-text)' }}
                      >
                        <div>
                          <div className="font-bold">{alt.name} ({alt.id})</div>
                          <div className="text-[11px] opacity-90">
                            Lead Time: {alt.leadTimeDays}d (vs {selectedSupplier.leadTimeDays}d) · Risk Score: {alt.estimatedRiskScore}/100 · Price Index: {alt.unitPriceIndex}%
                          </div>
                        </div>
                        {canWrite && (
                          <button
                            onClick={async () => {
                              const sku = selectedSupplier.suppliedItemIds[0] || 'MAT-021';
                              const fc = forecasts.find((f) => f.itemId === sku);
                              await createPurchaseOrder({
                                supplier: alt.name,
                                itemId: sku,
                                quantity: fc?.recommendedOrderQty || 100,
                                unitPriceUsd: Math.round((fc?.unitCostUsd || 85) * (alt.unitPriceIndex / 100)),
                                expectedDelivery: new Date(Date.now() + alt.leadTimeDays * 86400000).toISOString().split('T')[0],
                                notes: `Dual-source risk mitigation shift from ${selectedSupplier.name}`,
                              });
                              await loadDashboard();
                            }}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer shrink-0"
                          >
                            Switch / Issue Backup PO
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* FEATURE 4: DISRUPTION PREDICTION ENGINE                      */}
      {/* ============================================================ */}
      {subTab === 'disruptions' && (
        <div className="space-y-4">
          <div className="rounded-xl p-3.5 border shadow-xs flex flex-wrap items-center justify-between gap-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold" style={{ color: 'var(--text-secondary)' }}>Category:</span>
              <select
                value={disruptionCategoryFilter}
                onChange={(e) => setDisruptionCategoryFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border font-semibold"
                style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                <option value="all">All Risk Categories</option>
                <option value="Supplier Delivery Delay">Supplier Delivery Delay</option>
                <option value="Inventory Shortage Horizon">Inventory Shortage Horizon</option>
                <option value="Demand Surge Pressure">Demand Surge Pressure</option>
                <option value="Supply Consistency & Quality">Supply Consistency & Quality</option>
                <option value="Single-Source Concentration">Single-Source Concentration</option>
              </select>

              <span className="font-bold ml-2" style={{ color: 'var(--text-secondary)' }}>Status:</span>
              {(['all', 'active', 'monitoring', 'mitigated'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setDisruptionStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg border font-semibold capitalize cursor-pointer ${
                    disruptionStatusFilter === st ? 'bg-blue-600 text-white border-blue-600' : ''
                  }`}
                  style={
                    disruptionStatusFilter !== st
                      ? { backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }
                      : undefined
                  }
                >
                  {st}
                </button>
              ))}
            </div>

            <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Showing {filteredDisruptions.length} of {disruptions.length} detected disruptions
            </span>
          </div>

          <div className="space-y-3">
            {filteredDisruptions.map((dis) => (
              <div
                key={dis.id}
                className="p-4 rounded-xl border shadow-xs space-y-3"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-2.5 border-b" style={{ borderColor: 'var(--border)' }}>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
                        {dis.category}
                      </span>
                      <span className="text-xs font-mono font-bold text-rose-600 dark:text-rose-400">
                        Risk Score: {dis.riskScore}/100
                      </span>
                      <span
                        className="text-[10px] font-bold uppercase px-2 py-0.5 rounded border"
                        style={{
                          backgroundColor: dis.status === 'mitigated' ? 'var(--success-bg)' : 'var(--surface-secondary)',
                          color: dis.status === 'mitigated' ? 'var(--success-text)' : 'var(--text-primary)',
                          borderColor: 'var(--border)',
                        }}
                      >
                        {dis.status}
                      </span>
                      <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        Model: {dis.modelSource}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{dis.title}</h3>
                  </div>

                  {canWrite && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {dis.status !== 'mitigated' && (
                        <button
                          disabled={actionBusyId === dis.id}
                          onClick={() => handleExecuteDisruptionAction(dis)}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                        >
                          {actionBusyId === dis.id ? 'Executing...' : 'Execute Mitigation Action'}
                        </button>
                      )}
                      {dis.status === 'active' && (
                        <button
                          disabled={actionBusyId === dis.id}
                          onClick={() => handleDisruptionStatusChange(dis.id, 'monitoring')}
                          className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
                          style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                        >
                          Monitor
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                  <div>
                    <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>Affected Products</div>
                    <div className="font-semibold mt-0.5" style={{ color: 'var(--text-primary)' }}>
                      {dis.affectedProducts.map((p) => `${p.id} (${p.name.split(' ')[0]})`).join(', ') || 'Multiple SKUs'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>Affected Suppliers</div>
                    <div className="font-semibold mt-0.5" style={{ color: 'var(--text-primary)' }}>
                      {dis.affectedSuppliers.map((s) => s.name).join(', ') || 'Internal Buffer'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>Impacted Orders & Exposure</div>
                    <div className="font-semibold mt-0.5 text-rose-700 dark:text-rose-400">
                      {dis.affectedOrders.join(', ') || 'Plant Buffer'} · {formatCurrency(dis.financialExposureUsd)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>Recommended Action</div>
                    <div className="mt-0.5 font-medium" style={{ color: 'var(--text-primary)' }}>{dis.recommendedAction}</div>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg border text-[11px]" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                  <strong>Potential Operational Impact:</strong> {dis.operationalImpact}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* FEATURE 5: SMART INVENTORY RECOMMENDATIONS                   */}
      {/* ============================================================ */}
      {subTab === 'recommendations' && (
        <div className="space-y-4">
          <div className="rounded-xl p-3.5 border shadow-xs flex flex-wrap items-center justify-between gap-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold" style={{ color: 'var(--text-secondary)' }}>Priority Filter:</span>
              {(['all', 'critical', 'high', 'medium'] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setRecPriorityFilter(p)}
                  className={`px-2.5 py-1 rounded-lg border font-semibold capitalize cursor-pointer ${
                    recPriorityFilter === p ? 'bg-blue-600 text-white border-blue-600' : ''
                  }`}
                  style={
                    recPriorityFilter !== p
                      ? { backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }
                      : undefined
                  }
                >
                  {p}
                </button>
              ))}
            </div>
            <button
              onClick={() => setActiveTab('procurement')}
              className="text-xs font-semibold text-blue-600 dark:text-cyan-400 flex items-center gap-1 cursor-pointer"
            >
              <span>Open Procurement Pipeline</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            {filteredRecs.map((rec) => (
              <div
                key={rec.id}
                className="p-4 rounded-xl border shadow-xs space-y-3"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${
                          rec.priority === 'critical'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-300 dark:border-rose-800'
                            : rec.priority === 'high'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                            : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border-blue-300 dark:border-blue-800'
                        }`}
                      >
                        {rec.priority} · {rec.recommendationType}
                      </span>
                      <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                        {rec.itemId} — {rec.itemName}
                      </span>
                    </div>
                    <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {rec.rationale}
                    </p>
                  </div>

                  {canWrite && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        disabled={actionBusyId === rec.id}
                        onClick={() => handleCreatePoFromRec(rec, false)}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                      >
                        {actionBusyId === rec.id ? 'Creating PO...' : `Create Reorder PO (${rec.recommendedOrderQty})`}
                      </button>
                      {rec.alternativeSupplier && (
                        <button
                          disabled={actionBusyId === rec.id}
                          onClick={() => handleCreatePoFromRec(rec, true)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                        >
                          Order via {rec.alternativeSupplier.split(' ')[0]} Backup
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t text-xs" style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                  <div>
                    <span>Current Available:</span>
                    <div className="font-bold" style={{ color: 'var(--text-primary)' }}>{rec.currentAvailable} units</div>
                  </div>
                  <div>
                    <span>Target Safety Stock:</span>
                    <div className="font-bold text-blue-600 dark:text-cyan-400">{rec.recommendedSafetyStock} units</div>
                  </div>
                  <div>
                    <span>Days Until Stockout:</span>
                    <div className="font-bold text-rose-600 dark:text-rose-400">{rec.daysUntilStockout} days</div>
                  </div>
                  <div>
                    <span>Est. Order Value:</span>
                    <div className="font-bold font-mono" style={{ color: 'var(--text-primary)' }}>{formatCurrency(rec.estimatedCostUsd)}</div>
                  </div>
                  <div>
                    <span>SLA Exposure Protected:</span>
                    <div className="font-bold font-mono text-emerald-600 dark:text-emerald-400">{formatCurrency(rec.slaExposureProtectedUsd)}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* FEATURE 6: WHAT-IF SIMULATION                                */}
      {/* ============================================================ */}
      {subTab === 'simulator' && (
        <div className="space-y-5">
          <div className="rounded-xl p-4 border shadow-xs space-y-4" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
              <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                <Sliders className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
                Supply Chain Shock & Resilience Simulator
              </h3>
              <button
                onClick={() => setActiveTab('what-if')}
                className="text-xs font-semibold text-blue-600 dark:text-cyan-400 flex items-center gap-1 cursor-pointer"
              >
                <span>Open Plant What-If Simulator</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="block mb-1 font-semibold" style={{ color: 'var(--text-secondary)' }}>Disruption Scenario</label>
                <select
                  value={simScenarioType}
                  onChange={(e) => setSimScenarioType(e.target.value as any)}
                  className="w-full p-2 rounded-lg border font-medium"
                  style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                >
                  <option value="supplier_delay">Supplier Delivery Delay</option>
                  <option value="demand_surge">Sudden Demand Increase</option>
                  <option value="inventory_shortage">Inventory Shortage Shock</option>
                  <option value="supplier_unavailable">Supplier Unavailable (Blackout)</option>
                </select>
              </div>

              <div>
                <label className="block mb-1 font-semibold" style={{ color: 'var(--text-secondary)' }}>Target Supplier</label>
                <select
                  value={simSupplierId}
                  onChange={(e) => setSimSupplierId(e.target.value)}
                  className="w-full p-2 rounded-lg border font-medium"
                  style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                >
                  {suppliers.filter((s) => !s.isAlternative).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (Risk {s.riskScore})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block mb-1 font-semibold" style={{ color: 'var(--text-secondary)' }}>Target SKU / Material</label>
                <select
                  value={simItemId}
                  onChange={(e) => setSimItemId(e.target.value)}
                  className="w-full p-2 rounded-lg border font-medium"
                  style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                >
                  {forecasts.map((f) => (
                    <option key={f.itemId} value={f.itemId}>
                      {f.itemId} — {f.itemName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                {simScenarioType === 'supplier_delay' && (
                  <>
                    <label className="block mb-1 font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      Delay Magnitude: <strong>{simDelayDays} days</strong>
                    </label>
                    <input
                      type="range"
                      min="1"
                      max="21"
                      value={simDelayDays}
                      onChange={(e) => setSimDelayDays(Number(e.target.value))}
                      className="w-full mt-2 cursor-pointer"
                    />
                  </>
                )}
                {simScenarioType === 'demand_surge' && (
                  <>
                    <label className="block mb-1 font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      Demand Surge: <strong>+{simDemandPct}%</strong>
                    </label>
                    <input
                      type="range"
                      min="10"
                      max="120"
                      step="5"
                      value={simDemandPct}
                      onChange={(e) => setSimDemandPct(Number(e.target.value))}
                      className="w-full mt-2 cursor-pointer"
                    />
                  </>
                )}
                {simScenarioType === 'inventory_shortage' && (
                  <>
                    <label className="block mb-1 font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      Available Stock Loss: <strong>-{simShortagePct}%</strong>
                    </label>
                    <input
                      type="range"
                      min="10"
                      max="90"
                      step="5"
                      value={simShortagePct}
                      onChange={(e) => setSimShortagePct(Number(e.target.value))}
                      className="w-full mt-2 cursor-pointer"
                    />
                  </>
                )}
                {simScenarioType === 'supplier_unavailable' && (
                  <div className="text-[11px] p-2 rounded-lg border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                    Simulates 100% outage of primary supplier capacity across active contract period.
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
              <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-primary)' }}>
                <input
                  type="checkbox"
                  checked={simUseAlt}
                  onChange={(e) => setSimUseAlt(e.target.checked)}
                />
                <span className="font-semibold">Activate Qualified Alternative Supplier Mitigation (if available)</span>
              </label>

              <button
                onClick={handleRunSimulation}
                disabled={isSimulating}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer shadow-sm disabled:opacity-60"
              >
                {isSimulating ? 'Running Impact Cascade...' : 'Run Supply Chain Simulation'}
              </button>
            </div>
          </div>

          {simResult && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                  <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>Inventory Cover Shift</span>
                  <div className="text-lg font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
                    {simResult.baseline.daysOfCover}d →{' '}
                    <span className={simResult.simulated.daysOfCover <= 3 ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'}>
                      {simResult.simulated.daysOfCover}d
                    </span>
                  </div>
                  <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    Shortfall: {simResult.simulated.shortageUnits} {simResult.targetItem.unit}
                  </span>
                </div>

                <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                  <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>Production Schedule Delay</span>
                  <div className="text-lg font-bold text-amber-600 dark:text-amber-400 mt-1">
                    +{simResult.simulated.scheduleDelayHours} hrs
                  </div>
                  <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    Ops: {simResult.affectedOperations.join(', ') || 'Staging Buffer'}
                  </span>
                </div>

                <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                  <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>On-Time Delivery Impact</span>
                  <div className="text-lg font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
                    {simResult.baseline.onTimeDeliveryPct}% →{' '}
                    <span className={simResult.simulated.onTimeDeliveryPct < 75 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}>
                      {simResult.simulated.onTimeDeliveryPct}%
                    </span>
                  </div>
                  <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    Orders: {simResult.affectedOrders.join(', ')}
                  </span>
                </div>

                <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                  <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>Net Financial Exposure</span>
                  <div className="text-lg font-bold font-mono text-rose-600 dark:text-rose-400 mt-1">
                    {formatCurrency(simResult.simulated.netExposureUsd)}
                  </div>
                  <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    {simResult.alternativeApplied ? `Mitigated via ${simResult.alternativeApplied}` : 'Unmitigated SLA + expedite cost'}
                  </span>
                </div>
              </div>

              <div className="rounded-xl p-4 border shadow-xs space-y-2.5" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                <h4 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                  4-Stage Cross-Module Consequence Cascade
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  {simResult.impactChain.map((step) => (
                    <div
                      key={step.stage}
                      className="p-3 rounded-lg border text-xs space-y-1"
                      style={{
                        backgroundColor:
                          step.severity === 'critical'
                            ? isDark
                              ? 'rgba(225, 29, 72, 0.12)'
                              : '#FEF2F2'
                            : step.severity === 'warning'
                            ? 'var(--warning-bg)'
                            : 'var(--success-bg)',
                        borderColor: 'var(--border)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <div className="font-bold text-[11px] uppercase">{step.stage}</div>
                      <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                        {step.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================ */}
      {/* FEATURE 7: DATA MANAGEMENT (CSV / EXCEL UPLOAD & EXPORT)     */}
      {/* ============================================================ */}
      {subTab === 'data' && (
        <div className="space-y-5">
          <div className="rounded-xl p-4 border shadow-xs space-y-4" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'inventory', label: 'Inventory' },
                    { id: 'suppliers', label: 'Suppliers' },
                    { id: 'purchase_orders', label: 'Purchase Orders' },
                    { id: 'demand_history', label: 'Demand History' },
                  ] as const
                ).map((ds) => (
                  <button
                    key={ds.id}
                    onClick={() => {
                      setDataSetTab(ds.id);
                      setPreviewRows([]);
                      setValidationErrors([]);
                      setUploadFileName('');
                      setDataStatusFilter('all');
                    }}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                      dataSetTab === ds.id ? 'bg-blue-600 text-white border-blue-600' : ''
                    }`}
                    style={
                      dataSetTab !== ds.id
                        ? { backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }
                        : undefined
                    }
                  >
                    {ds.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  onClick={() => handleExportDataset('csv', true)}
                  className="px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer flex items-center gap-1"
                  style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  <span>Sample CSV</span>
                </button>
                <button
                  onClick={() => handleExportDataset('csv', false)}
                  className="px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer flex items-center gap-1"
                  style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export CSV</span>
                </button>
                <button
                  onClick={() => handleExportDataset('xlsx', false)}
                  className="px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer flex items-center gap-1"
                  style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                >
                  <Download className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Export Excel (.xlsx)</span>
                </button>
              </div>
            </div>

            {/* CSV / Excel Upload Box */}
            {canWrite && (
              <div
                className="p-4 rounded-xl border border-dashed flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
              >
                <div className="space-y-1 text-xs">
                  <div className="font-bold flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                    <Upload className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
                    <span>Import {dataSetTab.replace('_', ' ').toUpperCase()} via CSV or Excel (.xlsx / .xls)</span>
                  </div>
                  <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    Upload spreadsheet to validate schema, preview parsed rows, and commit directly into live NOVA COMMAND records.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    onChange={handleFileUpload}
                    className="hidden"
                    id="sc-file-upload"
                  />
                  <label
                    htmlFor="sc-file-upload"
                    className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer shadow-xs"
                  >
                    Choose CSV / Excel File
                  </label>
                </div>
              </div>
            )}

            {/* Validation Errors or Preview */}
            {validationErrors.length > 0 && (
              <div className="p-3 rounded-lg border bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-300 dark:border-rose-800 text-xs space-y-1">
                <div className="font-bold">Validation Issues Detected ({uploadFileName}):</div>
                <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
                  {validationErrors.slice(0, 6).map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {previewRows.length > 0 && (
              <div className="p-3.5 rounded-xl border space-y-3" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold" style={{ color: 'var(--text-primary)' }}>
                    Import Preview: {uploadFileName} ({previewRows.length} rows)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setPreviewRows([]);
                        setValidationErrors([]);
                        setUploadFileName('');
                      }}
                      className="px-2.5 py-1 rounded-lg border text-xs cursor-pointer"
                      style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
                    >
                      Cancel
                    </button>
                    <button
                      disabled={validationErrors.length > 0 || isImporting}
                      onClick={handleCommitImport}
                      className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer disabled:opacity-50 flex items-center gap-1"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{isImporting ? 'Importing...' : 'Commit Validated Rows'}</span>
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto max-h-48">
                  <table className="w-full text-left text-[11px]">
                    <thead>
                      <tr className="border-b uppercase" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                        {Object.keys(previewRows[0]).slice(0, 8).map((col) => (
                          <th key={col} className="py-1.5 pr-3">{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {previewRows.slice(0, 8).map((r, idx) => (
                        <tr key={idx} className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                          {Object.keys(previewRows[0]).slice(0, 8).map((col) => (
                            <td key={col} className="py-1.5 pr-3 font-mono" style={{ color: 'var(--text-primary)' }}>
                              {String(r[col] ?? '')}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Search & Filter Live Records */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
              <div className="relative flex-1 max-w-sm">
                <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  value={dataSearch}
                  onChange={(e) => setDataSearch(e.target.value)}
                  placeholder={`Search ${dataSetTab.replace('_', ' ')} records...`}
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border text-xs"
                  style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                />
              </div>

              <select
                value={dataStatusFilter}
                onChange={(e) => setDataStatusFilter(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded-lg border font-semibold"
                style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                <option value="all">Filter: All Records</option>
                {dataSetTab === 'inventory' && (
                  <>
                    <option value="high">High Stockout Risk</option>
                    <option value="medium">Medium Stockout Risk</option>
                    <option value="low">Low Stockout Risk</option>
                  </>
                )}
                {dataSetTab === 'suppliers' && (
                  <>
                    <option value="high">High Risk</option>
                    <option value="medium">Medium Risk</option>
                    <option value="low">Low Risk</option>
                  </>
                )}
                {dataSetTab === 'purchase_orders' && (
                  <>
                    <option value="in_transit">In Transit</option>
                    <option value="order_placed">Order Placed</option>
                    <option value="approved">Approved</option>
                    <option value="delivered">Delivered</option>
                  </>
                )}
              </select>
            </div>

            {/* Active Dataset Table */}
            <div className="overflow-x-auto">
              {dataSetTab === 'inventory' && (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b text-[11px] uppercase" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                      <th className="py-2 pr-3">SKU</th>
                      <th className="py-2 pr-3">Name</th>
                      <th className="py-2 pr-3">Category</th>
                      <th className="py-2 pr-3">On Hand / Avail</th>
                      <th className="py-2 pr-3">Lead Time</th>
                      <th className="py-2">Risk</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                    {inventory
                      .filter(
                        (i) =>
                          (dataStatusFilter === 'all' || i.stockoutRisk === dataStatusFilter) &&
                          (i.id.toLowerCase().includes(dataSearch.toLowerCase()) ||
                            i.name.toLowerCase().includes(dataSearch.toLowerCase()))
                      )
                      .map((i) => (
                        <tr key={i.id}>
                          <td className="py-2 pr-3 font-bold" style={{ color: 'var(--text-primary)' }}>{i.id}</td>
                          <td className="py-2 pr-3">{i.name}</td>
                          <td className="py-2 pr-3 capitalize">{i.category.replace('_', ' ')}</td>
                          <td className="py-2 pr-3 font-mono">{i.onHand} / {i.available} {i.unit}</td>
                          <td className="py-2 pr-3 font-mono">{i.leadTimeDays}d</td>
                          <td className="py-2 uppercase font-bold text-[10px]">{i.stockoutRisk}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}

              {dataSetTab === 'suppliers' && (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b text-[11px] uppercase" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                      <th className="py-2 pr-3">ID</th>
                      <th className="py-2 pr-3">Supplier</th>
                      <th className="py-2 pr-3">Region</th>
                      <th className="py-2 pr-3">OTD %</th>
                      <th className="py-2 pr-3">Quality %</th>
                      <th className="py-2">Risk Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                    {suppliers
                      .filter(
                        (s) =>
                          (dataStatusFilter === 'all' || s.riskLevel === dataStatusFilter) &&
                          (s.id.toLowerCase().includes(dataSearch.toLowerCase()) ||
                            s.name.toLowerCase().includes(dataSearch.toLowerCase()))
                      )
                      .map((s) => (
                        <tr key={s.id}>
                          <td className="py-2 pr-3 font-bold" style={{ color: 'var(--text-primary)' }}>{s.id}</td>
                          <td className="py-2 pr-3">{s.name}</td>
                          <td className="py-2 pr-3">{s.region}</td>
                          <td className="py-2 pr-3 font-mono">{s.onTimeDeliveryPct}%</td>
                          <td className="py-2 pr-3 font-mono">{s.qualityPassPct}%</td>
                          <td className="py-2 font-mono font-bold">{s.riskScore}/100 ({s.riskClassification})</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}

              {dataSetTab === 'purchase_orders' && (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b text-[11px] uppercase" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                      <th className="py-2 pr-3">PO ID</th>
                      <th className="py-2 pr-3">Supplier</th>
                      <th className="py-2 pr-3">SKU</th>
                      <th className="py-2 pr-3">Qty</th>
                      <th className="py-2 pr-3">Total</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                    {purchaseOrders
                      .filter(
                        (po) =>
                          (dataStatusFilter === 'all' || po.status === dataStatusFilter) &&
                          (po.id.toLowerCase().includes(dataSearch.toLowerCase()) ||
                            po.supplier.toLowerCase().includes(dataSearch.toLowerCase()) ||
                            po.itemId.toLowerCase().includes(dataSearch.toLowerCase()))
                      )
                      .map((po) => (
                        <tr key={po.id}>
                          <td className="py-2 pr-3 font-bold" style={{ color: 'var(--text-primary)' }}>{po.id}</td>
                          <td className="py-2 pr-3">{po.supplier}</td>
                          <td className="py-2 pr-3 font-mono">{po.itemId}</td>
                          <td className="py-2 pr-3 font-mono">{po.quantity}</td>
                          <td className="py-2 pr-3 font-mono">{formatCurrency(po.totalPriceUsd)}</td>
                          <td className="py-2 uppercase font-bold text-[10px]">{po.status.replace('_', ' ')}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}

              {dataSetTab === 'demand_history' && (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b text-[11px] uppercase" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                      <th className="py-2 pr-3">SKU</th>
                      <th className="py-2 pr-3">Period</th>
                      <th className="py-2 pr-3">Actual Demand</th>
                      <th className="py-2 pr-3">AI Predicted</th>
                      <th className="py-2">Unit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                    {forecasts
                      .flatMap((f) =>
                        f.historicalVsPredicted.map((h) => ({
                          itemId: f.itemId,
                          period: h.period,
                          actual: h.actual,
                          predicted: h.predicted,
                          unit: f.unit,
                        }))
                      )
                      .filter(
                        (row) =>
                          row.itemId.toLowerCase().includes(dataSearch.toLowerCase()) ||
                          row.period.toLowerCase().includes(dataSearch.toLowerCase())
                      )
                      .slice(0, 24)
                      .map((row, idx) => (
                        <tr key={`${row.itemId}-${row.period}-${idx}`}>
                          <td className="py-2 pr-3 font-bold" style={{ color: 'var(--text-primary)' }}>{row.itemId}</td>
                          <td className="py-2 pr-3">{row.period}</td>
                          <td className="py-2 pr-3 font-mono">{row.actual}</td>
                          <td className="py-2 pr-3 font-mono text-blue-600 dark:text-cyan-400">{row.predicted}</td>
                          <td className="py-2">{row.unit}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* FEATURE 8: AI SUPPLY CHAIN ASSISTANT                         */}
      {/* ============================================================ */}
      {subTab === 'assistant' && (
        <div className="rounded-xl p-4 border shadow-xs space-y-4" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
            <div>
              <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                <BrainCircuit className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                AI Supply Chain Assistant
              </h3>
              <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                Server-side Gemini reasoning grounded directly in live supplier risk scores, Holt-Winters demand forecasts, and active disruptions
              </p>
            </div>
            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
              LIVE CONTEXT GROUNDED
            </span>
          </div>

          {/* Suggested Prompts */}
          <div className="flex flex-wrap gap-1.5">
            {quickAssistantPrompts.map((prompt) => (
              <button
                key={prompt}
                onClick={() => handleAskAssistant(prompt)}
                disabled={isAskingAi}
                className="text-[11px] px-2.5 py-1 rounded-lg border font-medium cursor-pointer hover:opacity-90 disabled:opacity-50"
                style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Conversation History */}
          <div
            className="rounded-xl border p-3.5 space-y-3 max-h-96 overflow-y-auto"
            style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
          >
            {assistantMessages.map((msg, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-xl border text-xs whitespace-pre-wrap leading-relaxed ${
                  msg.role === 'user' ? 'ml-8' : 'mr-8'
                }`}
                style={{
                  backgroundColor:
                    msg.role === 'user'
                      ? isDark
                        ? 'rgba(56, 189, 248, 0.14)'
                        : '#EFF6FF'
                      : msg.role === 'error'
                      ? isDark
                        ? 'rgba(225, 29, 72, 0.16)'
                        : '#FEE2E2'
                      : 'var(--card)',
                  borderColor: 'var(--border)',
                  color: msg.role === 'error' ? 'var(--critical-text)' : 'var(--text-primary)',
                }}
              >
                <div className="flex items-center justify-between text-[10px] mb-1 font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
                  <span>
                    {msg.role === 'user'
                      ? currentUser.name
                      : msg.role === 'error'
                      ? 'Assistant Status'
                      : `NOVA AI Supply Chain (${msg.model || 'gemini-4-hydrogen'})`}
                  </span>
                  <span>{msg.timestamp}</span>
                </div>
                {msg.content}
              </div>
            ))}
            {isAskingAi && (
              <div className="text-xs italic px-2" style={{ color: 'var(--text-secondary)' }}>
                Analyzing live supply chain graph and generating grounded response...
              </div>
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAskAssistant();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={assistantInput}
              onChange={(e) => setAssistantInput(e.target.value)}
              placeholder="Ask about supplier risks, predicted shortages, demand next month, or backup vendors..."
              className="flex-1 px-3 py-2 rounded-lg border text-xs"
              style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
            />
            <button
              type="submit"
              disabled={isAskingAi || !assistantInput.trim()}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Ask AI</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
