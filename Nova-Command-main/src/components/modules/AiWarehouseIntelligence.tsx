import React, { useState, useEffect, useCallback, useRef } from 'react';
import * as XLSX from 'xlsx';
import {
  Warehouse,
  Boxes,
  TrendingUp,
  MapPin,
  Map as MapIcon,
  AlertTriangle,
  Route,
  Sliders,
  Sparkles,
  FileText,
  FileSpreadsheet,
  Plus,
  Pencil,
  Trash2,
  Search,
  Upload,
  Download,
  ArrowRight,
  CheckCircle2,
  Lock,
  Send,
  RefreshCw,
  Info,
  X,
  Truck,
} from 'lucide-react';
import { ApiService } from '../../services/api';
import { useManufacturingStore } from '../../services/manufacturingStore';
import { useTheme } from '../../services/themeContext';
import {
  WarehouseDashboardData,
  WarehouseLocationItem,
  WarehouseProductRecord,
  WarehouseSimulationResult,
} from '../../types';
import {
  WarehouseForecastChart,
  WarehouseTrendsChart,
  WarehouseSimulationComparison,
  downloadWarehouseReportCsv,
  downloadWarehouseReportPdf,
  formatWarehouseInr,
} from './warehouse/WarehouseVisuals';

type WarehouseTab =
  | 'overview'
  | 'inventory'
  | 'forecasting'
  | 'placement'
  | 'map'
  | 'alerts'
  | 'simulator'
  | 'assistant';

interface ParsedImportRow {
  rowNum: number;
  productId: string;
  productName: string;
  category: 'raw_material' | 'component' | 'spare_part';
  currentStock: number;
  minStockLevel: number;
  unitCostInr: number;
  locationId: string;
  dimensionsCm: string;
  dailyDemand: number;
  valid: boolean;
  error?: string;
}

interface AssistantMsg {
  role: 'user' | 'assistant' | 'error';
  content: string;
  model?: string;
  timestamp: string;
}

export const AiWarehouseIntelligence: React.FC = () => {
  const { currentUser, setActiveTab, refreshAllState } = useManufacturingStore();
  const { isDark } = useTheme();

  const isReadOnly = currentUser.role === 'QUALITY_INSPECTOR' || currentUser.role === 'HR';
  const canDelete = currentUser.role === 'ADMIN' || currentUser.role === 'MANAGER';

  const [subTab, setSubTab] = useState<WarehouseTab>('overview');
  const [dashboard, setDashboard] = useState<WarehouseDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'warning' | 'info'; text: string } | null>(null);

  // Feature 2: Smart Inventory state
  const [searchTerm, setSearchTerm] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | 'raw_material' | 'component' | 'spare_part'>('all');
  const [velocityFilter, setVelocityFilter] = useState<'all' | 'Fast-Moving' | 'Moderate' | 'Slow-Moving'>('all');
  const [selectedProductForHistory, setSelectedProductForHistory] = useState<WarehouseProductRecord | null>(null);
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<WarehouseProductRecord | null>(null);
  const [formState, setFormState] = useState({
    id: '',
    name: '',
    category: 'component' as 'raw_material' | 'component' | 'spare_part',
    unit: 'units',
    currentStock: 25,
    minStockLevel: 8,
    unitCostInr: 12500,
    locationId: 'LOC-A13',
    dimensionsCm: '30 x 24 x 18 cm',
    unitWeightKg: 4.5,
    dailyDemand: 1.8,
  });

  // CSV / Excel import
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importPreview, setImportPreview] = useState<ParsedImportRow[]>([]);
  const [importFilename, setImportFilename] = useState('');
  const [isImporting, setIsImporting] = useState(false);

  // Feature 3: Demand Forecasting state
  const [selectedForecastSku, setSelectedForecastSku] = useState<string>('MAT-021');
  const [forecastHorizon, setForecastHorizon] = useState<'daily' | 'weekly' | 'monthly'>('monthly');

  // Feature 5: Warehouse Map state
  const [mapZoneFilter, setMapZoneFilter] = useState<string>('ALL');
  const [mapCategoryFilter, setMapCategoryFilter] = useState<string>('ALL');
  const [mapAvailFilter, setMapAvailFilter] = useState<'ALL' | 'available' | 'occupied' | 'low_capacity' | 'restricted'>('ALL');
  const [selectedLocation, setSelectedLocation] = useState<WarehouseLocationItem | null>(null);

  // Feature 4 & 6: Action busy state
  const [busyId, setBusyId] = useState<string | null>(null);

  // Feature 8: Simulator state
  const [simDemandSurge, setSimDemandSurge] = useState(25);
  const [simCapReduction, setSimCapReduction] = useState(10);
  const [simIncomingUnits, setSimIncomingUnits] = useState(120);
  const [simOrderDelta, setSimOrderDelta] = useState(20);
  const [simApplyPlacement, setSimApplyPlacement] = useState(true);
  const [simResult, setSimResult] = useState<WarehouseSimulationResult | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);

  // Feature 9: AI Assistant state
  const [assistantInput, setAssistantInput] = useState('');
  const [isAssistantLoading, setIsAssistantLoading] = useState(false);
  const [assistantMessages, setAssistantMessages] = useState<AssistantMsg[]>([
    {
      role: 'assistant',
      content:
        'Ready to analyze NOVA COMMAND warehouse space utilization, K-Means product velocity clusters, low-stock horizons, zone congestion, and slotting moves. Ask a question or pick a quick prompt below.',
      timestamp: new Date().toISOString(),
    },
  ]);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setErrorBanner(null);
    try {
      const data = await ApiService.getWarehouseDashboard();
      setDashboard(data);
      if (data.forecasts.length > 0 && !data.forecasts.some((f) => f.itemId === selectedForecastSku)) {
        setSelectedForecastSku(data.forecasts[0].itemId);
      }
    } catch (err: any) {
      setErrorBanner(err?.message || 'Failed to load AI Warehouse Intelligence data.');
    } finally {
      setIsLoading(false);
    }
  }, [selectedForecastSku]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const runSimulation = useCallback(async () => {
    setIsSimulating(true);
    try {
      const res = await ApiService.simulateWarehouseWhatIf({
        demandSurgePct: simDemandSurge,
        capacityReductionPct: simCapReduction,
        incomingArrivalUnits: simIncomingUnits,
        applyOptimalPlacement: simApplyPlacement,
        orderVolumeDeltaPct: simOrderDelta,
      });
      setSimResult(res);
    } catch (err: any) {
      setNotice({ type: 'warning', text: err?.message || 'Warehouse simulation failed.' });
    } finally {
      setIsSimulating(false);
    }
  }, [simDemandSurge, simCapReduction, simIncomingUnits, simApplyPlacement, simOrderDelta]);

  useEffect(() => {
    if (subTab === 'simulator') {
      const t = setTimeout(() => {
        runSimulation();
      }, 150);
      return () => clearTimeout(t);
    }
  }, [subTab, runSimulation]);

  const openAddModal = () => {
    setEditingProduct(null);
    setFormState({
      id: '',
      name: '',
      category: 'component',
      unit: 'units',
      currentStock: 25,
      minStockLevel: 8,
      unitCostInr: 12500,
      locationId: 'LOC-A13',
      dimensionsCm: '30 x 24 x 18 cm',
      unitWeightKg: 4.5,
      dailyDemand: 1.8,
    });
    setShowProductModal(true);
  };

  const openEditModal = (prod: WarehouseProductRecord) => {
    setEditingProduct(prod);
    setFormState({
      id: prod.id,
      name: prod.name,
      category: (['raw_material', 'component', 'spare_part'].includes(prod.category)
        ? prod.category
        : 'component') as 'raw_material' | 'component' | 'spare_part',
      unit: prod.unit,
      currentStock: prod.currentStock,
      minStockLevel: prod.minStockLevel,
      unitCostInr: prod.unitCostInr,
      locationId: prod.locationId,
      dimensionsCm: prod.dimensionsCm,
      unitWeightKg: prod.unitWeightKg,
      dailyDemand: prod.dailyDemand,
    });
    setShowProductModal(true);
  };

  const handleSaveProduct = async () => {
    try {
      if (editingProduct) {
        await ApiService.updateWarehouseProduct(editingProduct.id, {
          name: formState.name,
          category: formState.category,
          currentStock: Number(formState.currentStock),
          minStockLevel: Number(formState.minStockLevel),
          unitCostInr: Number(formState.unitCostInr),
          locationId: formState.locationId,
          dimensionsCm: formState.dimensionsCm,
          unitWeightKg: Number(formState.unitWeightKg),
          dailyDemand: Number(formState.dailyDemand),
        });
        setNotice({ type: 'success', text: `Updated SKU ${editingProduct.id} and synchronized Inventory.` });
      } else {
        const res = await ApiService.createWarehouseProduct({
          id: formState.id || undefined,
          name: formState.name,
          category: formState.category,
          unit: formState.unit,
          currentStock: Number(formState.currentStock),
          minStockLevel: Number(formState.minStockLevel),
          unitCostInr: Number(formState.unitCostInr),
          locationId: formState.locationId,
          dimensionsCm: formState.dimensionsCm,
          unitWeightKg: Number(formState.unitWeightKg),
          dailyDemand: Number(formState.dailyDemand),
        });
        setNotice({ type: 'success', text: `Added new warehouse SKU ${res.id} and logged ledger entry.` });
      }
      setShowProductModal(false);
      await loadDashboard();
      await refreshAllState();
    } catch (err: any) {
      setNotice({ type: 'warning', text: err?.message || 'Unable to save product.' });
    }
  };

  const handleDeleteProduct = async (prod: WarehouseProductRecord) => {
    setBusyId(prod.id);
    try {
      await ApiService.deleteWarehouseProduct(prod.id);
      setNotice({ type: 'info', text: `Removed product ${prod.id} from warehouse inventory.` });
      await loadDashboard();
      await refreshAllState();
    } catch (err: any) {
      setNotice({ type: 'warning', text: err?.message || 'Delete failed.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleRelocate = async (itemId: string, targetLocationId: string) => {
    setBusyId(itemId);
    try {
      await ApiService.relocateWarehouseProduct(itemId, targetLocationId);
      setNotice({
        type: 'success',
        text: `Relocated ${itemId} to ${targetLocationId} and recalculated warehouse pick routes.`,
      });
      await loadDashboard();
      await refreshAllState();
    } catch (err: any) {
      setNotice({ type: 'warning', text: err?.message || 'Relocation blocked by warehouse constraints.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateReplenishmentPo = async (alertItemId: string, qty: number, unitCostInr: number) => {
    setBusyId(alertItemId);
    try {
      const unitPriceUsd = Math.max(1, Math.round(unitCostInr / 84));
      const eta = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
      await ApiService.createPurchaseOrder({
        supplier: 'Apex Industrial Supply Partners',
        itemId: alertItemId,
        quantity: qty,
        unitPriceUsd,
        expectedDelivery: eta,
        notes: 'Triggered directly from AI Warehouse Intelligence Low-Stock Alert.',
      });
      setNotice({
        type: 'success',
        text: `Created Purchase Order for ${qty} units of ${alertItemId} in Procurement.`,
      });
      await loadDashboard();
      await refreshAllState();
    } catch (err: any) {
      setNotice({ type: 'warning', text: err?.message || 'Unable to create Purchase Order.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleDownloadSampleExcel = () => {
    const sample = [
      {
        productId: 'COMP-410',
        productName: 'SKF Sealed Precision Linear Bearing Block',
        category: 'component',
        currentStock: 42,
        minStockLevel: 15,
        unitCostInr: 8400,
        locationId: 'LOC-A13',
        dimensionsCm: '18 x 14 x 10 cm',
        dailyDemand: 3.4,
      },
      {
        productId: 'SP-130',
        productName: 'Renishaw Probe Ruby Stylus Kit',
        category: 'spare_part',
        currentStock: 8,
        minStockLevel: 4,
        unitCostInr: 19500,
        locationId: 'LOC-B11',
        dimensionsCm: '12 x 8 x 4 cm',
        dailyDemand: 0.4,
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'WarehouseInventory');
    XLSX.writeFile(wb, 'nova_warehouse_import_template.xlsx');
  };

  const handleFileUploadSelect = async (file: File | undefined) => {
    if (!file) return;
    setImportFilename(file.name);
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]]);
      const parsed: ParsedImportRow[] = raw.map((r, i) => {
        const productId = String(r.productId ?? r.id ?? r.SKU ?? '').trim().toUpperCase();
        const productName = String(r.productName ?? r.name ?? r.Name ?? '').trim();
        const rawCat = String(r.category ?? 'component').toLowerCase();
        const category: 'raw_material' | 'component' | 'spare_part' =
          rawCat.includes('raw') ? 'raw_material' : rawCat.includes('spare') ? 'spare_part' : 'component';
        const currentStock = Number(r.currentStock ?? r.onHand ?? r.stock ?? NaN);
        const minStockLevel = Number(r.minStockLevel ?? r.reorderPoint ?? r.minStock ?? 5);
        const unitCostInr = Number(r.unitCostInr ?? r.unitCost ?? 5000);
        const locationId = String(r.locationId ?? r.location ?? 'LOC-A13').trim();
        const dimensionsCm = String(r.dimensionsCm ?? r.dimensions ?? '25 x 20 x 15 cm').trim();
        const dailyDemand = Number(r.dailyDemand ?? r.demand ?? 1.5);

        let error: string | undefined;
        if (!productId) error = 'Missing productId';
        else if (!productName) error = 'Missing productName';
        else if (!Number.isFinite(currentStock) || currentStock < 0) error = 'Invalid stock';
        else if (!Number.isFinite(unitCostInr) || unitCostInr <= 0) error = 'Invalid unitCostInr';

        return {
          rowNum: i + 1,
          productId,
          productName,
          category,
          currentStock: Number.isFinite(currentStock) ? currentStock : 0,
          minStockLevel: Number.isFinite(minStockLevel) ? minStockLevel : 5,
          unitCostInr: Number.isFinite(unitCostInr) ? unitCostInr : 5000,
          locationId,
          dimensionsCm,
          dailyDemand: Number.isFinite(dailyDemand) ? dailyDemand : 1.0,
          valid: !error,
          error,
        };
      });
      setImportPreview(parsed);
      setNotice({
        type: 'info',
        text: `Parsed ${parsed.length} rows from ${file.name} (${parsed.filter((x) => x.valid).length} valid).`,
      });
    } catch {
      setNotice({ type: 'warning', text: 'Failed to parse CSV/Excel file.' });
    }
  };

  const handleCommitImport = async () => {
    const validRows = importPreview.filter((r) => r.valid);
    if (validRows.length === 0) return;
    setIsImporting(true);
    try {
      const res = await ApiService.importWarehouseRows(validRows as unknown as Record<string, unknown>[]);
      setNotice({
        type: 'success',
        text: `Imported ${res.importedCount} new, updated ${res.updatedCount}, skipped ${res.skippedCount} rows.`,
      });
      setImportPreview([]);
      setImportFilename('');
      await loadDashboard();
      await refreshAllState();
    } catch (err: any) {
      setNotice({ type: 'warning', text: err?.message || 'Import failed.' });
    } finally {
      setIsImporting(false);
    }
  };

  const sendAssistantQuestion = async (q: string) => {
    const clean = q.trim();
    if (!clean || isAssistantLoading) return;
    setAssistantMessages((prev) => [
      ...prev,
      { role: 'user', content: clean, timestamp: new Date().toISOString() },
    ]);
    setAssistantInput('');
    setIsAssistantLoading(true);
    try {
      const res = await ApiService.askWarehouseAssistant(clean);
      setAssistantMessages((prev) => [
        ...prev,
        { role: 'assistant', content: res.answer, model: res.model, timestamp: res.timestamp },
      ]);
    } catch (err: any) {
      setAssistantMessages((prev) => [
        ...prev,
        {
          role: 'error',
          content:
            err?.message ||
            'AI Warehouse Assistant could not complete the request. Verify GEMINI_API_KEY on the server.',
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsAssistantLoading(false);
    }
  };

  const tabs: { id: WarehouseTab; label: string; icon: React.ComponentType<any>; badge?: string }[] = [
    { id: 'overview', label: 'Warehouse Overview', icon: Warehouse },
    { id: 'inventory', label: 'Smart Inventory', icon: Boxes, badge: dashboard ? `${dashboard.kpis.totalProductsStored}` : undefined },
    { id: 'forecasting', label: 'Demand Forecasting', icon: TrendingUp },
    { id: 'placement', label: 'Placement & Optimization', icon: Route, badge: dashboard && dashboard.placementRecommendations.length > 0 ? `${dashboard.placementRecommendations.length} Moves` : undefined },
    { id: 'map', label: 'Interactive Map', icon: MapIcon },
    { id: 'alerts', label: 'Low-Stock Alerts', icon: AlertTriangle, badge: dashboard && dashboard.lowStockAlerts.length > 0 ? `${dashboard.lowStockAlerts.length}` : undefined },
    { id: 'simulator', label: 'What-If Simulator', icon: Sliders },
    { id: 'assistant', label: 'AI Assistant & Reports', icon: Sparkles },
  ];

  const filteredProducts = (dashboard?.products || []).filter((p) => {
    const matchesSearch =
      p.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.storageLocation.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCat = catFilter === 'all' || p.category === catFilter;
    const matchesVel = velocityFilter === 'all' || p.velocityCluster === velocityFilter;
    return matchesSearch && matchesCat && matchesVel;
  });

  const activeForecast =
    dashboard?.forecasts.find((f) => f.itemId === selectedForecastSku) || dashboard?.forecasts[0] || null;

  const filteredMapLocations = (dashboard?.locationItems || []).filter((loc) => {
    const matchesZone = mapZoneFilter === 'ALL' || loc.zoneId === mapZoneFilter;
    const matchesCat = mapCategoryFilter === 'ALL' || loc.allowedCategories.includes(mapCategoryFilter);
    const matchesAvail = mapAvailFilter === 'ALL' || loc.status === mapAvailFilter;
    return matchesZone && matchesCat && matchesAvail;
  });

  if (isLoading && !dashboard) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-3">
        <RefreshCw className="h-7 w-7 animate-spin text-blue-600 dark:text-cyan-400" />
        <p className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
          Initializing AI Warehouse Intelligence (K-Means Clustering & Spatial Slotting)...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-10">
      {/* Header */}
      <div
        className="flex flex-col lg:flex-row lg:items-center justify-between pb-3 border-b gap-3"
        style={{ borderColor: 'var(--border)' }}
      >
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2
              className="text-xl font-bold tracking-tight flex items-center gap-2"
              style={{ color: 'var(--text-primary)' }}
            >
              <Warehouse className="h-5 w-5 text-blue-600 dark:text-cyan-400" />
              AI Warehouse Intelligence
            </h2>
            <span
              className="text-[10px] font-bold px-2 py-0.5 rounded border uppercase tracking-wider"
              style={{
                backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : '#EFF6FF',
                borderColor: isDark ? 'rgba(56, 189, 248, 0.3)' : '#93C5FD',
                color: 'var(--accent)',
              }}
            >
              K-Means · Ridge Forecast · Slotting AI
            </span>
          </div>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Smart inventory synchronization, demand prediction, constraint-aware rack slotting, pick route optimization & warehouse simulation
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {dashboard && (
            <>
              <button
                onClick={() => downloadWarehouseReportPdf(dashboard)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer hover:opacity-90"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--text-primary)',
                }}
              >
                <FileText className="h-3.5 w-3.5 text-rose-500" />
                Export PDF
              </button>
              <button
                onClick={() => downloadWarehouseReportCsv(dashboard)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer hover:opacity-90"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--text-primary)',
                }}
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-500" />
                Export CSV
              </button>
            </>
          )}
          <button
            onClick={() => loadDashboard()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-sm cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Transparency Banner + Notice */}
      <div
        className="px-3.5 py-2.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]"
        style={{
          backgroundColor: isDark ? 'rgba(30, 41, 59, 0.7)' : '#F8FAFC',
          borderColor: 'var(--border)',
          color: 'var(--text-secondary)',
        }}
      >
        <div className="flex items-center gap-2">
          <Info className="h-4 w-4 text-blue-600 dark:text-cyan-400 shrink-0" />
          <span>
            <strong style={{ color: 'var(--text-primary)' }}>Synchronized Data Basis:</strong>{' '}
            {dashboard?.dataModeLabel} — Connected directly to Inventory, Procurement, Orders & Production Planning.
          </span>
        </div>
        {isReadOnly && (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-800 shrink-0">
            Read-Only Mode ({currentUser.role})
          </span>
        )}
      </div>

      {errorBanner && (
        <div className="p-3 rounded-xl border bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200">
          {errorBanner}
        </div>
      )}

      {notice && (
        <div
          className={`p-3 rounded-xl border flex items-center justify-between text-xs ${
            notice.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : notice.type === 'warning'
              ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200'
              : 'bg-blue-50 dark:bg-blue-950/50 border-blue-300 dark:border-blue-800 text-blue-800 dark:text-blue-200'
          }`}
        >
          <span>{notice.text}</span>
          <button onClick={() => setNotice(null)} className="p-0.5 cursor-pointer opacity-70 hover:opacity-100">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 pb-1 border-b" style={{ borderColor: 'var(--border)' }}>
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                active
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'hover:opacity-90'
              }`}
              style={
                active
                  ? undefined
                  : {
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border)',
                      color: 'var(--text-secondary)',
                    }
              }
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
              {t.badge && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${
                    active ? 'bg-white/20 text-white' : 'bg-blue-100 text-blue-800 dark:bg-slate-800 dark:text-cyan-300'
                  }`}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: WAREHOUSE OVERVIEW DASHBOARD                                    */}
      {/* ===================================================================== */}
      {subTab === 'overview' && dashboard && (
        <div className="space-y-5">
          {/* 9 Required KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                label: 'Total Products Stored',
                value: `${dashboard.kpis.totalProductsStored} SKUs`,
                sub: `${dashboard.kpis.totalUnitsOnHand.toLocaleString('en-IN')} total physical units`,
                accent: 'text-blue-600 dark:text-cyan-400',
              },
              {
                label: 'Total Inventory Value (₹)',
                value: formatWarehouseInr(dashboard.kpis.totalInventoryValueInr),
                sub: 'Live valuation across all zones',
                accent: 'text-emerald-600 dark:text-emerald-400',
              },
              {
                label: 'Warehouse Capacity Utilization',
                value: `${dashboard.kpis.capacityUtilizationPct}%`,
                sub: `${dashboard.kpis.overcrowdedZonesCount} zone(s) near peak threshold`,
                accent:
                  dashboard.kpis.capacityUtilizationPct >= 85
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-amber-600 dark:text-amber-400',
              },
              {
                label: 'Available Storage Capacity',
                value: `${dashboard.kpis.availableCapacityUnits.toLocaleString('en-IN')} units`,
                sub: `Out of ${dashboard.kpis.totalCapacityUnits.toLocaleString('en-IN')} non-restricted slot capacity`,
                accent: 'text-cyan-600 dark:text-cyan-400',
              },
              {
                label: 'Low-Stock Products',
                value: `${dashboard.kpis.lowStockProductsCount} Alerts`,
                sub: 'Threshold + lead-time risk detection',
                accent:
                  dashboard.kpis.lowStockProductsCount > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-600 dark:text-emerald-400',
              },
              {
                label: 'Pending Orders',
                value: `${dashboard.kpis.pendingOrdersCount} Active`,
                sub: `${dashboard.kpis.pendingPurchaseOrdersCount} incoming Purchase Orders linked`,
                accent: 'text-amber-600 dark:text-amber-400',
              },
              {
                label: 'Fast-Moving Products',
                value: `${dashboard.kpis.fastMovingCount} SKUs`,
                sub: 'K-Means high-pick velocity cluster',
                accent: 'text-emerald-600 dark:text-emerald-400',
              },
              {
                label: 'Slow-Moving Products',
                value: `${dashboard.kpis.slowMovingCount} SKUs`,
                sub: 'Low-turnover reserve candidates',
                accent: 'text-slate-600 dark:text-slate-300',
              },
              {
                label: 'Warehouse Efficiency Score',
                value: `${dashboard.kpis.warehouseEfficiencyScore} / 100`,
                sub: `Avg weighted pick distance: ${dashboard.kpis.avgPickDistanceM}m`,
                accent: 'text-purple-600 dark:text-purple-400',
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="p-4 rounded-xl border shadow-xs flex flex-col justify-between"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  {kpi.label}
                </span>
                <div className={`text-2xl font-extrabold mt-1 ${kpi.accent}`}>{kpi.value}</div>
                <span className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
                  {kpi.sub}
                </span>
              </div>
            ))}
          </div>

          {/* Zone Utilization & Performance Trends */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div
              className="p-4 rounded-xl border shadow-xs space-y-3"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                  Zone Capacity & Dock Proximity
                </h3>
                <button
                  onClick={() => setSubTab('map')}
                  className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer"
                >
                  Open Interactive Map →
                </button>
              </div>
              <div className="space-y-3">
                {dashboard.zoneSummaries.map((z) => (
                  <div key={z.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {z.name}
                      </span>
                      <span className="font-mono text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        {z.usedUnits}/{z.totalCapacityUnits} ({z.utilizationPct}%)
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          z.utilizationPct >= 82 ? 'bg-rose-500' : z.utilizationPct >= 60 ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.max(4, z.utilizationPct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div
              className="p-4 rounded-xl border shadow-xs space-y-3"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                  Warehouse Performance Trends (Demo Baseline + Target)
                </h3>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Weekly Progression
                </span>
              </div>
              <WarehouseTrendsChart trends={dashboard.performanceTrends} isDark={isDark} />
            </div>
          </div>

          {/* Connected NOVA COMMAND Modules */}
          <div
            className="p-4 rounded-xl border shadow-xs space-y-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
              Integrated NOVA COMMAND Operations Links
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {[
                { tab: 'inventory', label: 'Inventory Mgmt' },
                { tab: 'procurement', label: 'Procurement POs' },
                { tab: 'orders', label: 'Orders & Delivery' },
                { tab: 'production', label: 'Production Planning' },
                { tab: 'analytics', label: 'Plant Analytics' },
                { tab: 'what-if', label: 'What-If Simulator' },
              ].map((lnk) => (
                <button
                  key={lnk.tab}
                  onClick={() => setActiveTab(lnk.tab)}
                  className="px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-between hover:border-blue-500 transition-colors cursor-pointer"
                  style={{
                    backgroundColor: 'var(--surface-secondary)',
                    borderColor: 'var(--border)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <span>{lnk.label}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: SMART INVENTORY MANAGEMENT (CRUD + CSV/EXCEL + LEDGER HISTORY)  */}
      {/* ===================================================================== */}
      {subTab === 'inventory' && dashboard && (
        <div className="space-y-4">
          {/* Controls */}
          <div
            className="p-3.5 rounded-xl border shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative w-full sm:w-64">
                <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search ID, product, or rack..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-lg border text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                  style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                />
              </div>

              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value as any)}
                className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold"
                style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                <option value="all">All Categories</option>
                <option value="raw_material">Raw Material</option>
                <option value="component">Component</option>
                <option value="spare_part">Spare Part</option>
              </select>

              <select
                value={velocityFilter}
                onChange={(e) => setVelocityFilter(e.target.value as any)}
                className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold"
                style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                <option value="all">All Velocities</option>
                <option value="Fast-Moving">Fast-Moving</option>
                <option value="Moderate">Moderate</option>
                <option value="Slow-Moving">Slow-Moving</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleDownloadSampleExcel}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                <Download className="h-3.5 w-3.5" />
                Sample Excel
              </button>

              {!isReadOnly && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    className="hidden"
                    onChange={(e) => handleFileUploadSelect(e.target.files?.[0])}
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
                    style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                  >
                    <Upload className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400" />
                    Import CSV/Excel
                  </button>
                  <button
                    onClick={openAddModal}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-sm cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Product
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Import Preview */}
          {importPreview.length > 0 && (
            <div
              className="p-4 rounded-xl border space-y-3 shadow-xs"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                  Import Preview: {importFilename} ({importPreview.filter((r) => r.valid).length}/{importPreview.length} valid)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setImportPreview([])}
                    className="px-2.5 py-1 rounded border text-xs cursor-pointer"
                    style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
                  >
                    Discard
                  </button>
                  <button
                    onClick={handleCommitImport}
                    disabled={isImporting || importPreview.filter((r) => r.valid).length === 0}
                    className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {isImporting ? 'Importing...' : 'Commit Valid Rows'}
                  </button>
                </div>
              </div>
              <div className="max-h-40 overflow-y-auto text-[11px] divide-y" style={{ borderColor: 'var(--border)' }}>
                {importPreview.map((r) => (
                  <div key={r.rowNum} className="py-1.5 flex items-center justify-between gap-2">
                    <span className="font-mono font-bold">{r.productId} · {r.productName}</span>
                    <span>Stock: {r.currentStock} · Loc: {r.locationId}</span>
                    <span className={r.valid ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}>
                      {r.valid ? 'VALID' : r.error}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Inventory Table */}
          <div
            className="border rounded-xl overflow-hidden shadow-xs"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead
                  className="border-b uppercase text-[10px] tracking-wider font-bold"
                  style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
                >
                  <tr>
                    <th className="py-2.5 px-3">Product ID / Name</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3 text-right">Stock / Min</th>
                    <th className="py-2.5 px-3 text-right">Demand (30d)</th>
                    <th className="py-2.5 px-3">Velocity</th>
                    <th className="py-2.5 px-3">Location</th>
                    <th className="py-2.5 px-3">Dimensions</th>
                    <th className="py-2.5 px-3 text-right">Value (₹)</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                  {filteredProducts.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3">
                        <div className="font-bold" style={{ color: 'var(--text-primary)' }}>{p.id}</div>
                        <div className="text-[11px] max-w-[200px] truncate" style={{ color: 'var(--text-secondary)' }}>{p.name}</div>
                      </td>
                      <td className="py-2.5 px-3 capitalize whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                        {p.category.replace('_', ' ')}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                        <span className={p.availableStock <= p.minStockLevel ? 'text-rose-600 dark:text-rose-400 font-bold' : 'font-semibold'}>
                          {p.currentStock}
                        </span>{' '}
                        <span style={{ color: 'var(--text-muted)' }}>/ {p.minStockLevel} {p.unit}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
                        {p.predictedMonthlyDemand} {p.unit}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                            p.velocityCluster === 'Fast-Moving'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                              : p.velocityCluster === 'Slow-Moving'
                              ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                              : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border-blue-300 dark:border-blue-800'
                          }`}
                        >
                          {p.velocityCluster}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>{p.locationId}</div>
                        <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{p.zoneId}</div>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                        <div>{p.dimensionsCm}</div>
                        <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{p.unitWeightKg} kg/unit</div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
                        {formatWarehouseInr(p.totalValueInr)}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => setSelectedProductForHistory(p)}
                            className="px-2 py-1 rounded border text-[10px] font-semibold cursor-pointer"
                            style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
                            title="View stock movement history"
                          >
                            History
                          </button>
                          {!isReadOnly && (
                            <button
                              onClick={() => openEditModal(p)}
                              className="p-1 rounded border cursor-pointer hover:border-blue-500"
                              style={{ borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                              title="Edit product"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              onClick={() => handleDeleteProduct(p)}
                              disabled={busyId === p.id}
                              className="p-1 rounded border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 cursor-pointer disabled:opacity-50"
                              title="Delete record (Admin/Manager only)"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Selected Stock Movement History Drawer */}
          {selectedProductForHistory && (
            <div
              className="p-4 rounded-xl border space-y-2.5 shadow-xs"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
                <h4 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                  Stock Movement History · {selectedProductForHistory.id} ({selectedProductForHistory.name})
                </h4>
                <button
                  onClick={() => setSelectedProductForHistory(null)}
                  className="text-xs cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Close ✕
                </button>
              </div>
              {selectedProductForHistory.movementHistory.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  No recent stock ledger entries recorded for this SKU.
                </p>
              ) : (
                <div className="divide-y text-xs" style={{ borderColor: 'var(--border)' }}>
                  {selectedProductForHistory.movementHistory.map((m) => (
                    <div key={m.id} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-bold uppercase text-[10px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 mr-2">
                          {m.type}
                        </span>
                        <span style={{ color: 'var(--text-primary)' }}>{m.notes}</span>
                      </div>
                      <div className="text-right font-mono text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        {m.quantity} {selectedProductForHistory.unit} · {m.performedBy}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: AI DEMAND FORECASTING                                           */}
      {/* ===================================================================== */}
      {subTab === 'forecasting' && dashboard && (
        <div className="space-y-4">
          <div
            className="p-4 rounded-xl border shadow-xs space-y-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
                  Product SKU:
                </label>
                <select
                  value={selectedForecastSku}
                  onChange={(e) => setSelectedForecastSku(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border text-xs font-semibold"
                  style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                >
                  {dashboard.forecasts.map((f) => (
                    <option key={f.itemId} value={f.itemId}>
                      {f.itemId} — {f.itemName} ({f.velocityCluster})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                {(['daily', 'weekly', 'monthly'] as const).map((h) => (
                  <button
                    key={h}
                    onClick={() => setForecastHorizon(h)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize border cursor-pointer ${
                      forecastHorizon === h ? 'bg-blue-600 text-white border-blue-600' : ''
                    }`}
                    style={
                      forecastHorizon === h
                        ? undefined
                        : { backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }
                    }
                  >
                    {h}
                  </button>
                ))}
              </div>
            </div>

            {activeForecast && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-lg border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}>
                    <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>Daily / Weekly / Monthly</div>
                    <div className="text-sm font-extrabold mt-0.5" style={{ color: 'var(--text-primary)' }}>
                      {activeForecast.dailyDemand} / {activeForecast.weeklyDemand} / {activeForecast.monthlyDemand} {activeForecast.unit}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}>
                    <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>K-Means Cluster</div>
                    <div className="text-sm font-extrabold mt-0.5 text-blue-600 dark:text-cyan-400">
                      {activeForecast.velocityCluster} ({activeForecast.trendGrowthPct >= 0 ? '+' : ''}{activeForecast.trendGrowthPct}%)
                    </div>
                  </div>
                  <div className="p-3 rounded-lg border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}>
                    <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>Shortage Horizon</div>
                    <div className={`text-sm font-extrabold mt-0.5 ${activeForecast.shortagePredicted ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                      {activeForecast.daysUntilStockout} days cover
                    </div>
                  </div>
                  <div className="p-3 rounded-lg border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}>
                    <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>Recommended Reorder</div>
                    <div className="text-sm font-extrabold mt-0.5 text-amber-600 dark:text-amber-400">
                      {activeForecast.recommendedReorderQty} {activeForecast.unit} (MAPE {activeForecast.mapePct}%)
                    </div>
                  </div>
                </div>

                <WarehouseForecastChart
                  points={
                    forecastHorizon === 'daily'
                      ? activeForecast.dailyForecast
                      : forecastHorizon === 'weekly'
                      ? activeForecast.weeklyForecast
                      : activeForecast.monthlyForecast
                  }
                  unit={activeForecast.unit}
                  isDark={isDark}
                />
              </>
            )}
          </div>

          {/* All SKUs Forecast Matrix */}
          <div className="border rounded-xl overflow-hidden shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead
                  className="border-b uppercase text-[10px] font-bold"
                  style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
                >
                  <tr>
                    <th className="py-2.5 px-3">SKU</th>
                    <th className="py-2.5 px-3">Velocity</th>
                    <th className="py-2.5 px-3 text-right">Available</th>
                    <th className="py-2.5 px-3 text-right">Daily Pred.</th>
                    <th className="py-2.5 px-3 text-right">Weekly Pred.</th>
                    <th className="py-2.5 px-3 text-right">Monthly Pred.</th>
                    <th className="py-2.5 px-3 text-right">Rec. Reorder</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                  {dashboard.forecasts.map((f) => (
                    <tr
                      key={f.itemId}
                      onClick={() => setSelectedForecastSku(f.itemId)}
                      className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-2 px-3 font-bold" style={{ color: 'var(--text-primary)' }}>
                        {f.itemId} · <span className="font-normal">{f.itemName}</span>
                      </td>
                      <td className="py-2 px-3">{f.velocityCluster}</td>
                      <td className="py-2 px-3 text-right font-mono">{f.availableStock} {f.unit}</td>
                      <td className="py-2 px-3 text-right font-mono">{f.dailyDemand}</td>
                      <td className="py-2 px-3 text-right font-mono">{f.weeklyDemand}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold">{f.monthlyDemand}</td>
                      <td className="py-2 px-3 text-right font-mono text-amber-600 dark:text-amber-400 font-bold">
                        {f.recommendedReorderQty} {f.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: INTELLIGENT PLACEMENT & OPERATIONS OPTIMIZATION + PICK ROUTE    */}
      {/* ===================================================================== */}
      {subTab === 'placement' && dashboard && (
        <div className="space-y-5">
          {/* Placement Recommendations */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <MapPin className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
              Constraint-Aware Storage Placement Recommendations ({dashboard.placementRecommendations.length})
            </h3>
            {dashboard.placementRecommendations.length === 0 ? (
              <div className="p-6 rounded-xl border text-center text-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                All high-velocity SKUs are currently slotted in optimal accessible zones within configured warehouse constraints.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {dashboard.placementRecommendations.map((rec) => (
                  <div
                    key={rec.id}
                    className="p-4 rounded-xl border shadow-xs space-y-3"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                            {rec.itemId} · {rec.itemName}
                          </span>
                        </div>
                        <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                          {rec.velocityCluster} ({rec.pickFrequencyPerDay} picks/day)
                        </span>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                        +{rec.efficiencyGainPct}% Pick Speed
                      </span>
                    </div>

                    <div
                      className="p-2.5 rounded-lg border flex items-center justify-between text-xs"
                      style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}
                    >
                      <div>
                        <div className="text-[10px] uppercase" style={{ color: 'var(--text-muted)' }}>Current Location</div>
                        <div className="font-bold">{rec.currentLocationId} ({rec.currentDistanceM}m)</div>
                      </div>
                      <ArrowRight className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
                      <div className="text-right">
                        <div className="text-[10px] uppercase text-emerald-600 dark:text-emerald-400">Recommended</div>
                        <div className="font-bold text-emerald-600 dark:text-emerald-400">
                          {rec.recommendedLocationId} ({rec.recommendedDistanceM}m)
                        </div>
                      </div>
                    </div>

                    <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{rec.reason}</p>
                    <div className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400">{rec.expectedBenefit}</div>
                    <div className="text-[10px] flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                      <CheckCircle2 className="h-3 w-3 text-emerald-500 shrink-0" />
                      {rec.constraintsVerified}
                    </div>

                    {!isReadOnly && (
                      <button
                        onClick={() => handleRelocate(rec.itemId, rec.recommendedLocationId)}
                        disabled={busyId === rec.itemId}
                        className="w-full py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {busyId === rec.itemId ? 'Relocating...' : `Apply Move to ${rec.recommendedLocationId}`}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Suggested Picking Route */}
          <div
            className="p-4 rounded-xl border shadow-xs space-y-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                  <Route className="h-4 w-4 text-emerald-500" />
                  Suggested Wave Picking Route (Dock → Zone A → Zone B/C → Dispatch)
                </h3>
                <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  Optimized aisle sequence saves {dashboard.pickingRoute.distanceSavedM}m travel ({dashboard.pickingRoute.timeSavedMin} min/wave) vs unoptimized order sequence.
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {dashboard.pickingRoute.optimizedDistanceM}m total (vs {dashboard.pickingRoute.unoptimizedDistanceM}m)
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
              {dashboard.pickingRoute.stops.map((stop) => (
                <div
                  key={stop.step}
                  className="p-3 rounded-lg border space-y-1"
                  style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between text-[10px] font-bold">
                    <span className="px-1.5 py-0.5 rounded bg-blue-600 text-white">Stop #{stop.step}</span>
                    <span style={{ color: 'var(--text-muted)' }}>+{stop.distanceFromPrevM}m</span>
                  </div>
                  <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>{stop.locationId}</div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                    {stop.itemId} · Pick {stop.pickQty}
                  </div>
                  <div className="text-[10px] text-blue-600 dark:text-cyan-400 font-semibold">{stop.orderRef}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Operations Optimization Insights */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {dashboard.optimizationInsights.map((opt) => (
              <div
                key={opt.id}
                className="p-3.5 rounded-xl border space-y-1.5"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase text-blue-600 dark:text-cyan-400">{opt.category}</span>
                  <button
                    onClick={() => setActiveTab(opt.linkedModule)}
                    className="text-[10px] font-semibold hover:underline cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Open {opt.linkedModule} →
                  </button>
                </div>
                <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>{opt.title}</div>
                <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>{opt.summary}</p>
                <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">{opt.expectedBenefit}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 5: INTERACTIVE WAREHOUSE LAYOUT MAP                                */}
      {/* ===================================================================== */}
      {subTab === 'map' && dashboard && (
        <div className="space-y-4">
          {/* Map Filters & Legend */}
          <div
            className="p-3.5 rounded-xl border flex flex-col lg:flex-row lg:items-center justify-between gap-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={mapZoneFilter}
                onChange={(e) => setMapZoneFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold"
                style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                <option value="ALL">All Zones</option>
                {dashboard.zoneSummaries.map((z) => (
                  <option key={z.id} value={z.id}>{z.id} — {z.section}</option>
                ))}
              </select>

              <select
                value={mapCategoryFilter}
                onChange={(e) => setMapCategoryFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold"
                style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                <option value="ALL">All Allowed Categories</option>
                <option value="raw_material">Raw Material</option>
                <option value="component">Component</option>
                <option value="spare_part">Spare Part</option>
              </select>

              <select
                value={mapAvailFilter}
                onChange={(e) => setMapAvailFilter(e.target.value as any)}
                className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold"
                style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                <option value="ALL">All Statuses</option>
                <option value="available">Available</option>
                <option value="occupied">Occupied</option>
                <option value="low_capacity">Low Capacity (≥80%)</option>
                <option value="restricted">Restricted</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-emerald-500 inline-block" /> Available</span>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-blue-500 inline-block" /> Occupied</span>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-amber-500 inline-block" /> Low Capacity</span>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-rose-500 inline-block" /> Restricted</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Warehouse Floor Grid grouped by Zones */}
            <div className="lg:col-span-2 space-y-4">
              {dashboard.zoneSummaries
                .filter((z) => mapZoneFilter === 'ALL' || z.id === mapZoneFilter)
                .map((zone) => {
                  const zoneLocs = filteredMapLocations.filter((l) => l.zoneId === zone.id);
                  if (zoneLocs.length === 0) return null;
                  return (
                    <div
                      key={zone.id}
                      className="p-4 rounded-xl border shadow-xs space-y-3"
                      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>{zone.name}</div>
                          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                            {zone.section} · Dock Dist: {zone.distanceFromDockM}m · {zone.utilizationPct}% utilized
                          </div>
                        </div>
                        {zone.overcrowded && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                            Near Capacity
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {zoneLocs.map((loc) => {
                          const isSelected = selectedLocation?.id === loc.id;
                          const colorCls =
                            loc.status === 'restricted'
                              ? 'border-rose-400 dark:border-rose-700 bg-rose-50/70 dark:bg-rose-950/30'
                              : loc.status === 'low_capacity'
                              ? 'border-amber-400 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/30'
                              : loc.status === 'occupied'
                              ? 'border-blue-400 dark:border-blue-700 bg-blue-50/70 dark:bg-blue-950/30'
                              : 'border-emerald-400 dark:border-emerald-700 bg-emerald-50/70 dark:bg-emerald-950/30';

                          return (
                            <button
                              key={loc.id}
                              onClick={() => setSelectedLocation(loc)}
                              className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${colorCls} ${
                                isSelected ? 'ring-2 ring-blue-500 shadow-md' : 'hover:shadow-xs'
                              }`}
                            >
                              <div className="flex items-center justify-between text-[11px] font-bold">
                                <span style={{ color: 'var(--text-primary)' }}>{loc.id}</span>
                                {loc.restricted ? (
                                  <Lock className="h-3 w-3 text-rose-500" />
                                ) : (
                                  <span className="font-mono text-[10px]">{loc.occupancyPct}%</span>
                                )}
                              </div>
                              <div className="text-[10px] truncate mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                                {loc.rack} · {loc.label}
                              </div>
                              <div className="mt-1.5 text-[10px] font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                                {loc.restricted
                                  ? 'Restricted Zone'
                                  : loc.storedProducts.length > 0
                                  ? loc.storedProducts.map((sp) => `${sp.id} (${sp.quantity})`).join(', ')
                                  : `Free (${loc.availableCapacityUnits} units)`}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Selected Location Inspector */}
            <div
              className="p-4 rounded-xl border shadow-xs h-fit space-y-3"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <h3 className="text-xs font-bold uppercase tracking-wider pb-2 border-b" style={{ color: 'var(--text-primary)', borderColor: 'var(--border)' }}>
                Storage Location Inspector
              </h3>
              {!selectedLocation ? (
                <p className="text-xs py-6 text-center" style={{ color: 'var(--text-muted)' }}>
                  Click any rack slot on the warehouse floor map to inspect capacity, stored products, and restrictions.
                </p>
              ) : (
                <div className="space-y-3 text-xs">
                  <div>
                    <div className="text-sm font-extrabold" style={{ color: 'var(--text-primary)' }}>
                      {selectedLocation.id} · {selectedLocation.label}
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      {selectedLocation.zoneName} · {selectedLocation.rack}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="p-2 rounded border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}>
                      <div style={{ color: 'var(--text-muted)' }}>Occupancy Status</div>
                      <div className="font-bold uppercase mt-0.5">{selectedLocation.status.replace('_', ' ')}</div>
                    </div>
                    <div className="p-2 rounded border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}>
                      <div style={{ color: 'var(--text-muted)' }}>Available Capacity</div>
                      <div className="font-bold mt-0.5">
                        {selectedLocation.availableCapacityUnits} / {selectedLocation.maxCapacityUnits} units
                      </div>
                    </div>
                  </div>

                  <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    <strong>Constraints:</strong> Max {selectedLocation.maxWeightKg}kg · Dock {selectedLocation.distanceMeters}m · Allowed: {selectedLocation.allowedCategories.join(', ')}
                  </div>

                  {selectedLocation.restricted && (
                    <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-[11px] text-rose-700 dark:text-rose-300">
                      <strong>Restricted Area:</strong> {selectedLocation.restrictionReason}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
                      Stored Products ({selectedLocation.storedProducts.length})
                    </div>
                    {selectedLocation.storedProducts.length === 0 ? (
                      <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>No inventory currently stored in this slot.</div>
                    ) : (
                      selectedLocation.storedProducts.map((sp) => (
                        <div
                          key={sp.id}
                          className="p-2 rounded border flex items-center justify-between"
                          style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}
                        >
                          <div>
                            <div className="font-bold">{sp.id}</div>
                            <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>{sp.name}</div>
                          </div>
                          <div className="font-mono font-bold">{sp.quantity} {sp.unit}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 6: LOW-STOCK ALERT SYSTEM                                          */}
      {/* ===================================================================== */}
      {subTab === 'alerts' && dashboard && (
        <div className="space-y-4">
          {dashboard.lowStockAlerts.length === 0 ? (
            <div className="p-8 rounded-xl border text-center text-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
              All tracked SKUs are above configured safety thresholds.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {dashboard.lowStockAlerts.map((al) => (
                <div
                  key={al.id}
                  className="p-4 rounded-xl border shadow-xs space-y-3"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                        {al.itemId} · {al.productName}
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        {al.storageLocation} · {al.daysUntilStockout} days cover remaining
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${
                        al.severity === 'critical'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-300 dark:border-rose-800'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                      }`}
                    >
                      {al.severity}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="p-2 rounded border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}>
                      <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Current / Min</div>
                      <div className="font-mono font-bold text-rose-600 dark:text-rose-400">
                        {al.currentStock} / {al.minStockLevel} {al.unit}
                      </div>
                    </div>
                    <div className="p-2 rounded border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}>
                      <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Predicted 30d</div>
                      <div className="font-mono font-bold">{al.predictedMonthlyDemand} {al.unit}</div>
                    </div>
                    <div className="p-2 rounded border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}>
                      <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Est. Shortage</div>
                      <div className="font-mono font-bold text-amber-600 dark:text-amber-400">
                        {al.estimatedShortage} {al.unit}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      Recommended Reorder: <strong style={{ color: 'var(--text-primary)' }}>{al.recommendedReorderQty} {al.unit}</strong> ({formatWarehouseInr(al.estimatedReorderCostInr)})
                    </span>
                    {!isReadOnly && (
                      <button
                        onClick={() =>
                          handleCreateReplenishmentPo(
                            al.itemId,
                            al.recommendedReorderQty,
                            Math.round(al.estimatedReorderCostInr / Math.max(1, al.recommendedReorderQty))
                          )
                        }
                        disabled={busyId === al.itemId}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        <Truck className="h-3.5 w-3.5" />
                        {busyId === al.itemId ? 'Creating PO...' : 'Create Purchase Order'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 7: WHAT-IF WAREHOUSE SIMULATOR                                     */}
      {/* ===================================================================== */}
      {subTab === 'simulator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div
            className="lg:col-span-5 p-4 rounded-xl border shadow-xs space-y-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
              Warehouse Scenario Parameters
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between font-semibold mb-1">
                  <span>Product Demand Surge (%)</span>
                  <span className="font-mono text-blue-600 dark:text-cyan-400">{simDemandSurge >= 0 ? `+${simDemandSurge}%` : `${simDemandSurge}%`}</span>
                </div>
                <input
                  type="range"
                  min={-25}
                  max={150}
                  step={5}
                  value={simDemandSurge}
                  onChange={(e) => setSimDemandSurge(Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between font-semibold mb-1">
                  <span>Reduced Warehouse Capacity (%)</span>
                  <span className="font-mono text-rose-600 dark:text-rose-400">-{simCapReduction}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  step={5}
                  value={simCapReduction}
                  onChange={(e) => setSimCapReduction(Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between font-semibold mb-1">
                  <span>New Inventory Arrivals (units)</span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400">+{simIncomingUnits} units</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={600}
                  step={20}
                  value={simIncomingUnits}
                  onChange={(e) => setSimIncomingUnits(Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between font-semibold mb-1">
                  <span>Order Volume Change (%)</span>
                  <span className="font-mono text-amber-600 dark:text-amber-400">{simOrderDelta >= 0 ? `+${simOrderDelta}%` : `${simOrderDelta}%`}</span>
                </div>
                <input
                  type="range"
                  min={-20}
                  max={120}
                  step={5}
                  value={simOrderDelta}
                  onChange={(e) => setSimOrderDelta(Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <label className="flex items-center justify-between p-2.5 rounded-lg border cursor-pointer" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}>
                <span className="font-semibold">Apply Optimal AI Product Placement</span>
                <input
                  type="checkbox"
                  checked={simApplyPlacement}
                  onChange={(e) => setSimApplyPlacement(e.target.checked)}
                />
              </label>
            </div>
          </div>

          <div
            className="lg:col-span-7 p-4 rounded-xl border shadow-xs space-y-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                Simulated Operational Impact {isSimulating ? '(Updating...)' : ''}
              </h3>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-cyan-300">
                Modeled Scenario
              </span>
            </div>

            {simResult && (
              <>
                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-lg border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}>
                    <div className="text-[10px] uppercase" style={{ color: 'var(--text-muted)' }}>Picking Workload</div>
                    <div className="font-mono font-extrabold text-sm mt-0.5">
                      {simResult.simulated.pickingWorkloadPerDay} picks/day
                    </div>
                    <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                      Avg Distance: {simResult.simulated.avgPickDistanceM}m
                    </div>
                  </div>
                  <div className="p-3 rounded-lg border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}>
                    <div className="text-[10px] uppercase" style={{ color: 'var(--text-muted)' }}>Potential Shortages</div>
                    <div className="font-mono font-extrabold text-sm mt-0.5 text-rose-600 dark:text-rose-400">
                      {simResult.simulated.potentialShortagesCount} SKUs
                    </div>
                    <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                      {simResult.simulated.shortageUnits} deficit units
                    </div>
                  </div>
                  <div className="p-3 rounded-lg border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}>
                    <div className="text-[10px] uppercase" style={{ color: 'var(--text-muted)' }}>Efficiency Delta</div>
                    <div className="font-mono font-extrabold text-sm mt-0.5 text-emerald-600 dark:text-emerald-400">
                      {simResult.simulated.warehouseEfficiencyScore - simResult.baseline.warehouseEfficiencyScore >= 0 ? '+' : ''}
                      {simResult.simulated.warehouseEfficiencyScore - simResult.baseline.warehouseEfficiencyScore} pts
                    </div>
                    <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                      Base {simResult.baseline.warehouseEfficiencyScore} → {simResult.simulated.warehouseEfficiencyScore}
                    </div>
                  </div>
                </div>

                <WarehouseSimulationComparison result={simResult} />

                <div className="space-y-2">
                  {simResult.impactChain.map((c) => (
                    <div
                      key={c.stage}
                      className="p-2.5 rounded-lg border text-xs"
                      style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="font-bold">{c.stage}</div>
                      <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>{c.description}</div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 8: AI WAREHOUSE ASSISTANT & REPORTS                                */}
      {/* ===================================================================== */}
      {subTab === 'assistant' && dashboard && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div
            className="lg:col-span-8 p-4 rounded-xl border shadow-xs flex flex-col justify-between space-y-4 min-h-[440px]"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
                <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                  <Sparkles className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
                  AI Warehouse Operations Assistant
                </h3>
                <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Server-Side Gemini Grounding</span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  'Which products are moving fastest?',
                  'Which products are likely to run out of stock?',
                  'Which warehouse zones are overcrowded?',
                  'Where should high-demand products be stored?',
                  'How can warehouse space utilization improve?',
                  'Which products need immediate replenishment?',
                ].map((q) => (
                  <button
                    key={q}
                    onClick={() => sendAssistantQuestion(q)}
                    className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer hover:border-blue-500 transition-colors"
                    style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                  >
                    {q}
                  </button>
                ))}
              </div>

              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {assistantMessages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-xl border text-xs whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'ml-8 bg-blue-600 text-white border-blue-600'
                        : m.role === 'error'
                        ? 'mr-8 bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                        : 'mr-8'
                    }`}
                    style={
                      m.role === 'assistant'
                        ? { backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }
                        : undefined
                    }
                  >
                    {m.content}
                  </div>
                ))}
                {isAssistantLoading && (
                  <div className="text-xs italic" style={{ color: 'var(--text-muted)' }}>
                    Analyzing warehouse zones, K-Means velocity & stock horizons...
                  </div>
                )}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendAssistantQuestion(assistantInput);
              }}
              className="flex items-center gap-2 pt-2 border-t"
              style={{ borderColor: 'var(--border)' }}
            >
              <input
                type="text"
                value={assistantInput}
                onChange={(e) => setAssistantInput(e.target.value)}
                placeholder="Ask about fast-moving SKUs, low-stock alerts, overcrowded zones, or slotting..."
                className="flex-1 px-3 py-2 rounded-lg border text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              />
              <button
                type="submit"
                disabled={isAssistantLoading || !assistantInput.trim()}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                Ask
              </button>
            </form>
          </div>

          {/* Reports & Analytics Export Card */}
          <div
            className="lg:col-span-4 p-4 rounded-xl border shadow-xs space-y-4 h-fit"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <h3 className="text-xs font-bold uppercase tracking-wider pb-2 border-b" style={{ color: 'var(--text-primary)', borderColor: 'var(--border)' }}>
              Warehouse Reports & Analytics Export
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Generate audit-ready exports including Inventory Summary, Zone Utilization, Product Movement, Demand Forecasts, Low-Stock Alerts, Placement Recommendations, and Performance Trends.
            </p>
            <div className="space-y-2">
              <button
                onClick={() => downloadWarehouseReportPdf(dashboard)}
                className="w-full py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <FileText className="h-4 w-4" />
                Download Complete PDF Report
              </button>
              <button
                onClick={() => downloadWarehouseReportCsv(dashboard)}
                className="w-full py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-500" />
                Download Complete CSV Dataset
              </button>
            </div>
            <div className="pt-2 border-t text-[11px] space-y-1" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
              <div>• Total Valuation: {formatWarehouseInr(dashboard.kpis.totalInventoryValueInr)}</div>
              <div>• Active Alerts: {dashboard.lowStockAlerts.length}</div>
              <div>• Placement Moves: {dashboard.placementRecommendations.length}</div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {showProductModal && dashboard && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs">
          <div
            className="border rounded-xl max-w-lg w-full p-5 space-y-4 shadow-2xl"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
          >
            <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
              <h3 className="text-sm font-bold">
                {editingProduct ? `Edit Product · ${editingProduct.id}` : 'Add Warehouse Product'}
              </h3>
              <button onClick={() => setShowProductModal(false)} className="cursor-pointer opacity-70 hover:opacity-100">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {!editingProduct && (
                <div>
                  <label className="block mb-1" style={{ color: 'var(--text-secondary)' }}>Product ID (optional)</label>
                  <input
                    type="text"
                    value={formState.id}
                    onChange={(e) => setFormState({ ...formState, id: e.target.value })}
                    placeholder="Auto-generated if blank"
                    className="w-full p-2 rounded-lg border"
                    style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                  />
                </div>
              )}
              <div className={editingProduct ? 'sm:col-span-2' : ''}>
                <label className="block mb-1" style={{ color: 'var(--text-secondary)' }}>Product Name</label>
                <input
                  type="text"
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  className="w-full p-2 rounded-lg border"
                  style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                />
              </div>

              <div>
                <label className="block mb-1" style={{ color: 'var(--text-secondary)' }}>Category</label>
                <select
                  value={formState.category}
                  onChange={(e) => setFormState({ ...formState, category: e.target.value as any })}
                  className="w-full p-2 rounded-lg border"
                  style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                >
                  <option value="component">Component</option>
                  <option value="raw_material">Raw Material</option>
                  <option value="spare_part">Spare Part</option>
                </select>
              </div>

              <div>
                <label className="block mb-1" style={{ color: 'var(--text-secondary)' }}>Storage Location</label>
                <select
                  value={formState.locationId}
                  onChange={(e) => setFormState({ ...formState, locationId: e.target.value })}
                  className="w-full p-2 rounded-lg border"
                  style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                >
                  {dashboard.locationItems
                    .filter((l) => !l.restricted)
                    .map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.id} — {l.label} ({l.zoneId}, Free: {l.availableCapacityUnits})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block mb-1" style={{ color: 'var(--text-secondary)' }}>Current Stock</label>
                <input
                  type="number"
                  min={0}
                  value={formState.currentStock}
                  onChange={(e) => setFormState({ ...formState, currentStock: Number(e.target.value) })}
                  className="w-full p-2 rounded-lg border"
                  style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                />
              </div>

              <div>
                <label className="block mb-1" style={{ color: 'var(--text-secondary)' }}>Min Stock Level</label>
                <input
                  type="number"
                  min={0}
                  value={formState.minStockLevel}
                  onChange={(e) => setFormState({ ...formState, minStockLevel: Number(e.target.value) })}
                  className="w-full p-2 rounded-lg border"
                  style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                />
              </div>

              <div>
                <label className="block mb-1" style={{ color: 'var(--text-secondary)' }}>Unit Cost (₹)</label>
                <input
                  type="number"
                  min={1}
                  value={formState.unitCostInr}
                  onChange={(e) => setFormState({ ...formState, unitCostInr: Number(e.target.value) })}
                  className="w-full p-2 rounded-lg border"
                  style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                />
              </div>

              <div>
                <label className="block mb-1" style={{ color: 'var(--text-secondary)' }}>Dimensions (L × W × H)</label>
                <input
                  type="text"
                  value={formState.dimensionsCm}
                  onChange={(e) => setFormState({ ...formState, dimensionsCm: e.target.value })}
                  className="w-full p-2 rounded-lg border"
                  style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
              <button
                onClick={() => setShowProductModal(false)}
                className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
                style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
              >
                Cancel
              </button>
              <button
                onClick={handleSaveProduct}
                className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
              >
                {editingProduct ? 'Save Changes' : 'Add Product'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
