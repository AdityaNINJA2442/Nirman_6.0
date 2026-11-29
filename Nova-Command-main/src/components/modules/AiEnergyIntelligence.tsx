import React, { useState, useEffect, useCallback, useRef } from 'react';
import * as XLSX from 'xlsx';
import {
  Zap,
  ShieldAlert,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Upload,
  Download,
  FileSpreadsheet,
  FileText,
  Sliders,
  Sparkles,
  Send,
  RefreshCw,
  Search,
  BarChart3,
  Cpu,
  Wrench,
  ArrowRight,
  Info,
  Check,
  X,
  Activity,
  GitFork,
} from 'lucide-react';
import { ApiService } from '../../services/api';
import { useManufacturingStore } from '../../services/manufacturingStore';
import { useTheme } from '../../services/themeContext';
import {
  EnergyDashboardData,
  EnergySimulationResult,
} from '../../types';
import {
  EnergyForecastChart,
  SimulationComparisonChart,
  downloadEnergyReportCsv,
  downloadEnergyReportPdf,
  formatInr,
} from './energy/EnergyVisuals';

type SubTabId =
  | 'dashboard'
  | 'data'
  | 'forecasting'
  | 'anomalies'
  | 'optimization'
  | 'simulator'
  | 'analytics'
  | 'assistant';

interface ParsedUploadRow {
  rowNum: number;
  timestamp: string;
  machineId: string;
  department: string;
  energyKwh: number;
  operatingHours: number;
  productionOutput: number;
  tariffInrPerKwh: number;
  valid: boolean;
  error?: string;
}

interface AssistantMsg {
  role: 'user' | 'assistant' | 'error';
  content: string;
  model?: string;
  timestamp: string;
}

export const AiEnergyIntelligence: React.FC = () => {
  const { machines, currentUser, setActiveTab, setSelectedMachineId, refreshAllState } =
    useManufacturingStore();
  const { isDark } = useTheme();

  const isWriteBlocked = currentUser.role === 'QUALITY_INSPECTOR' || currentUser.role === 'HR';

  const [subTab, setSubTab] = useState<SubTabId>('dashboard');
  const [dashboard, setDashboard] = useState<EnergyDashboardData | null>(null);
  const [forecastScope, setForecastScope] = useState<string>('ALL');
  const [forecastHorizon, setForecastHorizon] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'warning' | 'info'; text: string } | null>(null);

  // Feature 2: Data Management (CSV / Excel upload + historical filtering)
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [previewRows, setPreviewRows] = useState<ParsedUploadRow[]>([]);
  const [uploadFilename, setUploadFilename] = useState<string>('');
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [dataSearch, setDataSearch] = useState<string>('');
  const [dataMachineFilter, setDataMachineFilter] = useState<string>('ALL');
  const [dataSourceFilter, setDataSourceFilter] = useState<'ALL' | 'UPLOADED' | 'DEMO'>('ALL');

  // Feature 4: Anomalies
  const [anomalyStatusFilter, setAnomalyStatusFilter] = useState<'ALL' | 'active' | 'acknowledged' | 'resolved'>('ALL');
  const [busyAnomalyId, setBusyAnomalyId] = useState<string | null>(null);

  // Feature 6: What-If Energy Simulator
  const [simMachineId, setSimMachineId] = useState<string>('ALL');
  const [simHoursDelta, setSimHoursDelta] = useState<number>(-10);
  const [simTargetUtil, setSimTargetUtil] = useState<number>(85);
  const [simScheduleMode, setSimScheduleMode] = useState<'current_mixed' | 'shift_offpeak' | 'balanced_load'>('shift_offpeak');
  const [simTariffInr, setSimTariffInr] = useState<number>(9.2);
  const [simReductionTarget, setSimReductionTarget] = useState<number>(12);
  const [simResult, setSimResult] = useState<EnergySimulationResult | null>(null);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);

  // Feature 8: AI Energy Assistant
  const [assistantInput, setAssistantInput] = useState<string>('');
  const [isAssistantLoading, setIsAssistantLoading] = useState<boolean>(false);
  const [assistantMessages, setAssistantMessages] = useState<AssistantMsg[]>([
    {
      role: 'assistant',
      content:
        'Ready to analyze NOVA COMMAND electricity consumption (kWh), ₹ expenditure, Isolation Forest anomalies, peak tariff windows, and regression forecasts. Select a question or type your own below.',
      timestamp: new Date().toISOString(),
    },
  ]);

  const loadDashboard = useCallback(async (scope = forecastScope) => {
    setIsLoading(true);
    setErrorBanner(null);
    try {
      const data = await ApiService.getEnergyDashboard(scope);
      setDashboard(data);
    } catch (err: any) {
      setErrorBanner(err?.message || 'Failed to load AI Energy Intelligence telemetry.');
    } finally {
      setIsLoading(false);
    }
  }, [forecastScope]);

  useEffect(() => {
    loadDashboard(forecastScope);
  }, [loadDashboard, forecastScope]);

  const runSimulation = useCallback(
    async (overrides?: Partial<{
      machineId: string;
      operatingHoursDeltaPct: number;
      targetUtilizationPct: number;
      scheduleShiftMode: 'current_mixed' | 'shift_offpeak' | 'balanced_load';
      tariffInrPerKwh: number;
      reductionTargetPct: number;
    }>) => {
      setIsSimulating(true);
      try {
        const res = await ApiService.simulateEnergyWhatIf({
          machineId: overrides?.machineId ?? simMachineId,
          operatingHoursDeltaPct: overrides?.operatingHoursDeltaPct ?? simHoursDelta,
          targetUtilizationPct: overrides?.targetUtilizationPct ?? simTargetUtil,
          scheduleShiftMode: overrides?.scheduleShiftMode ?? simScheduleMode,
          tariffInrPerKwh: overrides?.tariffInrPerKwh ?? simTariffInr,
          reductionTargetPct: overrides?.reductionTargetPct ?? simReductionTarget,
        });
        setSimResult(res);
      } catch (err: any) {
        setNotice({ type: 'warning', text: err?.message || 'Failed to run energy simulation.' });
      } finally {
        setIsSimulating(false);
      }
    },
    [simMachineId, simHoursDelta, simTargetUtil, simScheduleMode, simTariffInr, simReductionTarget]
  );

  // Dynamically update simulator whenever parameters change on Simulator tab
  useEffect(() => {
    if (subTab === 'simulator') {
      const timer = setTimeout(() => {
        runSimulation();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [subTab, simMachineId, simHoursDelta, simTargetUtil, simScheduleMode, simTariffInr, simReductionTarget, runSimulation]);

  const handleDownloadSampleTemplate = () => {
    const sampleRows = [
      {
        timestamp: '2026-11-28T14:00:00Z',
        machineId: 'M-003',
        department: 'Line 2 - Stamping & Heavy Fabrication',
        energyKwh: 1210.5,
        operatingHours: 16.0,
        productionOutput: 218,
        tariffInrPerKwh: 11.2,
      },
      {
        timestamp: '2026-11-28T14:00:00Z',
        machineId: 'M-001',
        department: 'Line 1 - High-Precision Milling',
        energyKwh: 672.0,
        operatingHours: 16.0,
        productionOutput: 96,
        tariffInrPerKwh: 8.4,
      },
      {
        timestamp: '2026-11-28T14:00:00Z',
        machineId: 'M-006',
        department: 'Line 2 - Stamping & Heavy Fabrication',
        energyKwh: 318.4,
        operatingHours: 17.5,
        productionOutput: 11,
        tariffInrPerKwh: 7.4,
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'EnergyReadings');
    XLSX.writeFile(wb, 'nova_energy_upload_template.xlsx');
  };

  const handleFileSelect = async (file: File | undefined) => {
    if (!file) return;
    setUploadFilename(file.name);
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const sheetName = wb.SheetNames[0];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[sheetName]);

      const parsed: ParsedUploadRow[] = rawRows.map((raw, idx) => {
        const ts = String(raw.timestamp ?? raw.Timestamp ?? raw.date ?? '').trim();
        const mId = String(raw.machineId ?? raw.MachineID ?? raw.machine_id ?? '').trim();
        const dept = String(raw.department ?? raw.Department ?? raw.line ?? '').trim();
        const kwh = Number(raw.energyKwh ?? raw.energy_kwh ?? raw.energy ?? raw.Energy ?? NaN);
        const hrs = Number(raw.operatingHours ?? raw.operating_hours ?? raw.hours ?? NaN);
        const out = Number(raw.productionOutput ?? raw.production_output ?? raw.output ?? 0);
        const tariff = Number(raw.tariffInrPerKwh ?? raw.tariff ?? raw.electricityTariff ?? 8.5);

        let error: string | undefined;
        if (!ts || Number.isNaN(Date.parse(ts))) error = 'Invalid/missing timestamp';
        else if (!mId) error = 'Missing machineId';
        else if (!Number.isFinite(kwh) || kwh <= 0) error = 'energyKwh must be > 0';
        else if (!Number.isFinite(hrs) || hrs <= 0 || hrs > 24) error = 'operatingHours must be 0..24';
        else if (!Number.isFinite(out) || out < 0) error = 'productionOutput must be >= 0';

        return {
          rowNum: idx + 1,
          timestamp: ts,
          machineId: mId,
          department: dept || machines.find((m) => m.id === mId)?.line || 'General Shop Floor',
          energyKwh: Number.isFinite(kwh) ? kwh : 0,
          operatingHours: Number.isFinite(hrs) ? hrs : 0,
          productionOutput: Number.isFinite(out) ? out : 0,
          tariffInrPerKwh: Number.isFinite(tariff) && tariff > 0 ? tariff : 8.5,
          valid: !error,
          error,
        };
      });

      setPreviewRows(parsed);
      setNotice({
        type: 'info',
        text: `Parsed ${parsed.length} row(s) from "${file.name}" (${parsed.filter((r) => r.valid).length} valid).`,
      });
    } catch (err: any) {
      setNotice({ type: 'warning', text: err?.message || 'Could not parse uploaded spreadsheet.' });
    }
  };

  const handleCommitUpload = async () => {
    if (isWriteBlocked) return;
    const validRows = previewRows.filter((r) => r.valid);
    if (validRows.length === 0) return;

    setIsUploading(true);
    try {
      const res = await ApiService.uploadEnergyReadings(
        validRows.map((r) => ({
          timestamp: r.timestamp,
          machineId: r.machineId,
          department: r.department,
          energyKwh: r.energyKwh,
          operatingHours: r.operatingHours,
          productionOutput: r.productionOutput,
          tariffInrPerKwh: r.tariffInrPerKwh,
        }))
      );
      setPreviewRows([]);
      setUploadFilename('');
      await loadDashboard(forecastScope);
      setNotice({
        type: 'success',
        text: `Imported ${res.importedCount} energy reading(s) and refreshed forecasts & Isolation Forest anomalies.`,
      });
    } catch (err: any) {
      setNotice({ type: 'warning', text: err?.message || 'Failed to upload energy data.' });
    } finally {
      setIsUploading(false);
    }
  };

  const handleUpdateAnomaly = async (id: string, status: 'active' | 'acknowledged' | 'resolved') => {
    if (isWriteBlocked) return;
    setBusyAnomalyId(id);
    try {
      await ApiService.updateEnergyAnomalyStatus(id, status);
      await loadDashboard(forecastScope);
      setNotice({ type: 'success', text: `Anomaly ${id} marked ${status.toUpperCase()}.` });
    } catch (err: any) {
      setNotice({ type: 'warning', text: err?.message || 'Failed to update anomaly.' });
    } finally {
      setBusyAnomalyId(null);
    }
  };

  const handleCreateWoFromAnomaly = async (anomaly: EnergyDashboardData['anomalies'][number]) => {
    if (isWriteBlocked || anomaly.entityType === 'department') return;
    setBusyAnomalyId(anomaly.id);
    try {
      const wo = await ApiService.createWorkOrderFromEnergyAnomaly({
        anomalyId: anomaly.id,
        machineId: anomaly.machineId,
        issue: `${anomaly.anomalyCategory}: ${anomaly.explanation}`,
        priority: anomaly.severity,
      });
      await Promise.all([loadDashboard(forecastScope), refreshAllState()]);
      setNotice({
        type: 'success',
        text: `Created Maintenance Work Order ${wo.id} for ${anomaly.machineId} and propagated plant consequences.`,
      });
    } catch (err: any) {
      setNotice({ type: 'warning', text: err?.message || 'Failed to create work order.' });
    } finally {
      setBusyAnomalyId(null);
    }
  };

  const handleAskAssistant = async (promptText?: string) => {
    const q = (promptText ?? assistantInput).trim();
    if (!q || isAssistantLoading) return;
    setAssistantMessages((prev) => [
      ...prev,
      { role: 'user', content: q, timestamp: new Date().toISOString() },
    ]);
    if (!promptText) setAssistantInput('');
    setIsAssistantLoading(true);
    try {
      const res = await ApiService.askEnergyAssistant(q);
      setAssistantMessages((prev) => [
        ...prev,
        { role: 'assistant', content: res.answer, model: res.model, timestamp: res.timestamp },
      ]);
    } catch (err: any) {
      setAssistantMessages((prev) => [
        ...prev,
        {
          role: 'error',
          content: err?.message || 'Failed to reach AI Energy Assistant.',
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsAssistantLoading(false);
    }
  };

  const readings = dashboard?.readings || [];
  const filteredReadings = readings.filter((r) => {
    const q = dataSearch.trim().toLowerCase();
    const matchSearch =
      !q ||
      r.machineId.toLowerCase().includes(q) ||
      r.department.toLowerCase().includes(q) ||
      r.id.toLowerCase().includes(q) ||
      r.shift.toLowerCase().includes(q);
    const matchMachine = dataMachineFilter === 'ALL' || r.machineId === dataMachineFilter;
    const matchSource =
      dataSourceFilter === 'ALL' ||
      (dataSourceFilter === 'UPLOADED' && !r.isSyntheticDemo) ||
      (dataSourceFilter === 'DEMO' && r.isSyntheticDemo);
    return matchSearch && matchMachine && matchSource;
  });

  const filteredAnomalies = (dashboard?.anomalies || []).filter(
    (a) => anomalyStatusFilter === 'ALL' || a.status === anomalyStatusFilter
  );

  return (
    <div className="space-y-5 pb-10">
      {/* RBAC Read-Only Banner */}
      {isWriteBlocked && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs flex items-center justify-between gap-3 text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              <strong>Read-Only Mode:</strong> Logged in as <strong>{currentUser.name} ({currentUser.role})</strong>. Uploading plant energy files, acknowledging anomalies, and creating maintenance work orders are restricted to Production Planners, Operations Managers, and Admins.
            </span>
          </div>
          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-amber-200 dark:bg-amber-900 text-amber-800 dark:text-amber-200 shrink-0">
            RBAC Enforced
          </span>
        </div>
      )}

      {/* Module Header */}
      <div
        className="flex flex-col lg:flex-row lg:items-center justify-between pb-3 border-b gap-3"
        style={{ borderColor: 'var(--border)' }}
      >
        <div>
          <h2 className="text-xl font-bold tracking-tight flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <Zap className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            AI Energy Intelligence · Consumption Forecasting & Optimization
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Electricity telemetry (kWh & ₹), OLS regression time-series forecasting, Isolation Forest anomaly detection, and interactive schedule optimization
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!dashboard}
            onClick={() => dashboard && downloadEnergyReportPdf(dashboard)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-xs cursor-pointer disabled:opacity-50"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>PDF Report</span>
          </button>

          <button
            type="button"
            disabled={!dashboard}
            onClick={() => dashboard && downloadEnergyReportCsv(dashboard, filteredReadings)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
          >
            <Download className="h-3.5 w-3.5" />
            <span>CSV Export</span>
          </button>

          <button
            type="button"
            onClick={() => loadDashboard(forecastScope)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Synthetic Demo / Live Data Transparency Banner */}
      {dashboard && (
        <div
          className="p-3 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
          style={{
            backgroundColor:
              dashboard.kpis.uploadedReadingsCount > 0
                ? isDark
                  ? 'rgba(16, 185, 129, 0.1)'
                  : '#ECFDF5'
                : isDark
                ? 'rgba(245, 158, 11, 0.1)'
                : '#FFFBEB',
            borderColor: dashboard.kpis.uploadedReadingsCount > 0 ? '#10B981' : '#F59E0B',
          }}
        >
          <div className="flex items-start sm:items-center gap-2">
            <Info className="h-4 w-4 shrink-0 mt-0.5 sm:mt-0 text-amber-600 dark:text-amber-400" />
            <div>
              <span className="font-bold" style={{ color: 'var(--text-primary)' }}>
                Data Basis: {dashboard.dataModeLabel}
              </span>
              <span className="ml-1.5" style={{ color: 'var(--text-secondary)' }}>
                — All forecasts, anomaly baselines, and savings projections in ₹ are modeled estimates from current stored readings until verified utility sub-meter CSV/Excel actuals are uploaded.
              </span>
            </div>
          </div>
          <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-amber-600 text-white shrink-0 self-start sm:self-center">
            {dashboard.kpis.uploadedReadingsCount > 0 ? 'HYBRID DATA' : 'DEMO BASELINE'}
          </span>
        </div>
      )}

      {notice && (
        <div
          className="p-3 rounded-xl border text-xs flex items-center justify-between gap-2"
          style={{
            backgroundColor:
              notice.type === 'success'
                ? isDark
                  ? 'rgba(22, 101, 52, 0.25)'
                  : '#DCFCE7'
                : notice.type === 'warning'
                ? isDark
                  ? 'rgba(120, 53, 15, 0.25)'
                  : '#FEF3C7'
                : isDark
                ? 'rgba(30, 58, 138, 0.25)'
                : '#DBEAFE',
            borderColor: notice.type === 'success' ? '#16A34A' : notice.type === 'warning' ? '#D97706' : '#2563EB',
            color: 'var(--text-primary)',
          }}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} className="p-1 rounded hover:bg-black/10 cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {errorBanner && (
        <div className="p-3 rounded-xl border border-rose-400 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-800 dark:text-rose-200">
          {errorBanner}
        </div>
      )}

      {/* Sub-Navigation */}
      <div
        className="flex flex-wrap gap-1.5 p-1 rounded-xl border"
        style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
      >
        {[
          { id: 'dashboard', label: 'Energy Dashboard', icon: Zap },
          { id: 'data', label: 'Data Upload & History', icon: FileSpreadsheet },
          { id: 'forecasting', label: 'AI Forecasting', icon: TrendingUp },
          {
            id: 'anomalies',
            label: `Anomalies (${dashboard?.kpis.activeAnomaliesCount ?? 0})`,
            icon: AlertTriangle,
          },
          { id: 'optimization', label: 'Optimization', icon: CheckCircle2 },
          { id: 'simulator', label: 'What-If Simulator', icon: GitFork },
          { id: 'analytics', label: 'Dept & Machine Analytics', icon: BarChart3 },
          { id: 'assistant', label: 'AI Energy Assistant', icon: Sparkles },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as SubTabId)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border"
              style={{
                backgroundColor: active ? 'var(--card)' : 'transparent',
                borderColor: active ? 'var(--border)' : 'transparent',
                color: active ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: ENERGY DASHBOARD                                               */}
      {/* ===================================================================== */}
      {subTab === 'dashboard' && dashboard && (
        <div className="space-y-5">
          {/* KPI Tiles */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Total Energy Consumption</span>
              <div className="text-xl font-bold mt-1 font-mono" style={{ color: 'var(--text-primary)' }}>
                {dashboard.kpis.totalEnergyKwh.toLocaleString()} kWh
              </div>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                {dashboard.kpis.totalReadingsCount} meter readings
              </span>
            </div>

            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Estimated Expenditure</span>
              <div className="text-xl font-bold mt-1 text-amber-600 dark:text-amber-400 font-mono">
                {formatInr(dashboard.kpis.estimatedExpenditureInr)}
              </div>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                Blended tariff ₹{dashboard.kpis.avgTariffInr}/kWh
              </span>
            </div>

            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Avg Daily Consumption</span>
              <div className="text-xl font-bold mt-1 font-mono" style={{ color: 'var(--text-primary)' }}>
                {dashboard.kpis.avgDailyEnergyKwh.toLocaleString()} kWh/day
              </div>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                30-day plant rolling mean
              </span>
            </div>

            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Predicted Monthly Usage</span>
              <div className="text-xl font-bold mt-1 text-blue-600 dark:text-cyan-400 font-mono">
                {dashboard.kpis.predictedMonthlyKwh.toLocaleString()} kWh
              </div>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                Est. {formatInr(dashboard.kpis.predictedMonthlyInr)}/mo (Modeled)
              </span>
            </div>

            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Energy Efficiency Score</span>
              <div className="text-xl font-bold mt-1 text-emerald-600 dark:text-emerald-400">
                {dashboard.kpis.energyEfficiencyScore} / 100
              </div>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                Weighted by utilization & intensity
              </span>
            </div>

            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Potential Modeled Savings</span>
              <div className="text-xl font-bold mt-1 text-emerald-600 dark:text-emerald-400 font-mono">
                {formatInr(dashboard.kpis.potentialSavingsInr)}/mo
              </div>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                ~{dashboard.kpis.potentialSavingsKwh.toLocaleString()} kWh/mo modeled
              </span>
            </div>

            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Active Anomaly Alerts</span>
              <div className="text-xl font-bold mt-1 text-rose-600 dark:text-rose-400">
                {dashboard.kpis.activeAnomaliesCount} Active
              </div>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                Isolation Forest (64 trees)
              </span>
            </div>

            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Top Consuming Asset</span>
              <div className="text-xl font-bold mt-1 font-mono" style={{ color: 'var(--text-primary)' }}>
                {dashboard.machines[0]?.machineId || 'M-003'}
              </div>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                {dashboard.machines[0] ? `${dashboard.machines[0].totalKwh.toLocaleString()} kWh` : ''}
              </span>
            </div>
          </div>

          {/* Department Usage & Machine Consumption */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="border rounded-xl p-4 space-y-3 shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
                <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                  Department-Wise Energy Usage & Expenditure
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('factory-floor')}
                  className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer"
                >
                  Factory Floor →
                </button>
              </div>
              <div className="space-y-3">
                {dashboard.departments.map((d) => (
                  <div key={d.department} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                        {d.department}
                      </span>
                      <span className="font-mono text-[11px] shrink-0" style={{ color: 'var(--text-secondary)' }}>
                        {d.totalKwh.toLocaleString()} kWh ({d.sharePct}%) · <strong>{formatInr(d.expenditureInr)}</strong>
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800">
                      <div
                        className={d.sharePct >= 50 ? 'h-full bg-amber-500' : 'h-full bg-blue-600'}
                        style={{ width: `${Math.max(6, d.sharePct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="border rounded-xl p-4 space-y-3 shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
                <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                  Machine-Wise Energy Consumption
                </h3>
                <button
                  type="button"
                  onClick={() => setSubTab('analytics')}
                  className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer"
                >
                  Detailed Analytics →
                </button>
              </div>
              <div className="space-y-2">
                {dashboard.machines.map((m) => {
                  const maxKwh = dashboard.machines[0]?.totalKwh || 1;
                  const pct = Math.round((m.totalKwh / maxKwh) * 100);
                  return (
                    <div key={m.machineId} className="p-2 rounded-lg border space-y-1" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}>
                      <div className="flex items-center justify-between text-xs gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedMachineId(m.machineId);
                            setActiveTab('machines');
                          }}
                          className="font-bold truncate text-left hover:underline text-blue-600 dark:text-cyan-400 cursor-pointer"
                        >
                          {m.machineId} · {m.machineName}
                        </button>
                        <span className="font-mono text-[11px] shrink-0" style={{ color: 'var(--text-primary)' }}>
                          {m.totalKwh.toLocaleString()} kWh · {formatInr(m.expenditureInr)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800">
                          <div className="h-full bg-cyan-500 rounded-full" style={{ width: `${Math.max(5, pct)}%` }} />
                        </div>
                        <span className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
                          Eff: {m.efficiencyScore}/100
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Active Energy Anomaly Alerts Preview */}
          <div className="border rounded-xl p-4 space-y-3 shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
              <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                <span>Active Energy Anomaly Alerts (Isolation Forest)</span>
              </h3>
              <button
                type="button"
                onClick={() => setSubTab('anomalies')}
                className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer"
              >
                Manage All Anomalies →
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {dashboard.anomalies.filter((a) => a.status === 'active').slice(0, 4).map((a) => (
                <div key={a.id} className="p-3 rounded-xl border space-y-1.5" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                      {a.machineId} · {a.anomalyCategory}
                    </span>
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${
                      a.severity === 'critical'
                        ? 'bg-rose-600 text-white'
                        : a.severity === 'high'
                        ? 'bg-amber-600 text-white'
                        : 'bg-blue-600 text-white'
                    }`}>
                      Score {a.anomalyScore}
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {a.explanation}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: ENERGY DATA MANAGEMENT (CSV / EXCEL + HISTORY)                 */}
      {/* ===================================================================== */}
      {subTab === 'data' && dashboard && (
        <div className="space-y-5">
          {/* Upload Panel */}
          <div className="border rounded-xl p-4 space-y-4 shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                  Upload Plant Electricity Telemetry (CSV / Excel)
                </h3>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Columns: timestamp, machineId, department, energyKwh, operatingHours, productionOutput, optional tariffInrPerKwh
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadSampleTemplate}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                <Download className="h-3.5 w-3.5" />
                <span>Sample Excel Template</span>
              </button>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (!isWriteBlocked) setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (!isWriteBlocked) handleFileSelect(e.dataTransfer.files?.[0]);
              }}
              onClick={() => !isWriteBlocked && fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-6 text-center transition-all ${
                isWriteBlocked ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:border-blue-500'
              }`}
              style={{
                backgroundColor: isDragging
                  ? isDark
                    ? 'rgba(56, 189, 248, 0.12)'
                    : '#EFF6FF'
                  : 'var(--surface-secondary)',
                borderColor: isDragging ? '#3B82F6' : 'var(--border)',
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                className="hidden"
                disabled={isWriteBlocked}
                onChange={(e) => {
                  handleFileSelect(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <Upload className="h-7 w-7 mx-auto mb-2 text-blue-600 dark:text-cyan-400" />
              <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                Drag & drop CSV or Excel (.xlsx / .xls) energy file, or click to select
              </div>
              <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                Automatically validates timestamps, positive kWh, 0–24h operating hours, and triggers ML re-evaluation
              </p>
            </div>

            {/* Validation Preview */}
            {previewRows.length > 0 && (
              <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                    Preview: {uploadFilename} ({previewRows.filter((r) => r.valid).length} valid / {previewRows.length} total)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewRows([])}
                      className="px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
                    >
                      Discard
                    </button>
                    <button
                      type="button"
                      disabled={isWriteBlocked || isUploading || previewRows.filter((r) => r.valid).length === 0}
                      onClick={handleCommitUpload}
                      className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {isUploading ? 'Importing...' : `Import ${previewRows.filter((r) => r.valid).length} Valid Row(s)`}
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto max-h-56">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b text-[11px] uppercase" style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                        <th className="py-1.5 pr-3">Row</th>
                        <th className="py-1.5 pr-3">Timestamp</th>
                        <th className="py-1.5 pr-3">Machine</th>
                        <th className="py-1.5 pr-3">Department</th>
                        <th className="py-1.5 pr-3">kWh</th>
                        <th className="py-1.5 pr-3">Hours</th>
                        <th className="py-1.5 pr-3">Output</th>
                        <th className="py-1.5 pr-3">Tariff (₹)</th>
                        <th className="py-1.5">Validation</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewRows.slice(0, 20).map((r) => (
                        <tr key={r.rowNum} className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                          <td className="py-1.5 pr-3 font-mono">{r.rowNum}</td>
                          <td className="py-1.5 pr-3 font-mono">{r.timestamp}</td>
                          <td className="py-1.5 pr-3 font-mono font-bold">{r.machineId}</td>
                          <td className="py-1.5 pr-3">{r.department}</td>
                          <td className="py-1.5 pr-3 font-mono">{r.energyKwh}</td>
                          <td className="py-1.5 pr-3 font-mono">{r.operatingHours}</td>
                          <td className="py-1.5 pr-3 font-mono">{r.productionOutput}</td>
                          <td className="py-1.5 pr-3 font-mono">₹{r.tariffInrPerKwh}</td>
                          <td className="py-1.5">
                            {r.valid ? (
                              <span className="text-emerald-600 dark:text-emerald-400 font-bold">Valid</span>
                            ) : (
                              <span className="text-rose-600 dark:text-rose-400 font-bold">{r.error}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Historical Telemetry Management */}
          <div className="border rounded-xl p-4 space-y-3 shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
              <div className="flex flex-wrap items-center gap-2 flex-1">
                <div className="relative min-w-[200px] flex-1 max-w-xs">
                  <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={dataSearch}
                    onChange={(e) => setDataSearch(e.target.value)}
                    placeholder="Search Machine, Dept, Shift..."
                    className="w-full rounded-lg border pl-8 pr-3 py-1.5 text-xs"
                    style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                  />
                </div>
                <select
                  value={dataMachineFilter}
                  onChange={(e) => setDataMachineFilter(e.target.value)}
                  className="rounded-lg border px-2.5 py-1.5 text-xs"
                  style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                >
                  <option value="ALL">All Machines</option>
                  {dashboard.machines.map((m) => (
                    <option key={m.machineId} value={m.machineId}>{m.machineId}</option>
                  ))}
                </select>
                <select
                  value={dataSourceFilter}
                  onChange={(e) => setDataSourceFilter(e.target.value as any)}
                  className="rounded-lg border px-2.5 py-1.5 text-xs"
                  style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                >
                  <option value="ALL">All Sources</option>
                  <option value="UPLOADED">Uploaded Actuals Only</option>
                  <option value="DEMO">Synthetic Demo Baseline</option>
                </select>
              </div>
              <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                Showing {Math.min(50, filteredReadings.length)} of {filteredReadings.length} rows
              </span>
            </div>

            <div className="overflow-x-auto max-h-96">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b text-[11px] uppercase" style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                    <th className="py-2 pr-3">Timestamp</th>
                    <th className="py-2 pr-3">Machine</th>
                    <th className="py-2 pr-3">Department</th>
                    <th className="py-2 pr-3">Energy (kWh)</th>
                    <th className="py-2 pr-3">Hours</th>
                    <th className="py-2 pr-3">Output</th>
                    <th className="py-2 pr-3">Spend (₹)</th>
                    <th className="py-2">Origin</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredReadings.slice(0, 50).map((r) => (
                    <tr key={r.id} className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                      <td className="py-2 pr-3 font-mono text-[11px]">{r.timestamp.slice(0, 10)}</td>
                      <td className="py-2 pr-3 font-mono font-bold">{r.machineId}</td>
                      <td className="py-2 pr-3 truncate max-w-[200px]">{r.department}</td>
                      <td className="py-2 pr-3 font-mono font-semibold">{r.energyKwh.toLocaleString()}</td>
                      <td className="py-2 pr-3 font-mono">{r.operatingHours}h</td>
                      <td className="py-2 pr-3 font-mono">{r.productionOutput}</td>
                      <td className="py-2 pr-3 font-mono font-semibold text-amber-600 dark:text-amber-400">
                        {formatInr(r.energyKwh * r.tariffInrPerKwh)}
                      </td>
                      <td className="py-2">
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            r.isSyntheticDemo
                              ? 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          }`}
                        >
                          {r.isSyntheticDemo ? 'DEMO' : 'UPLOADED'}
                        </span>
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
      {/* TAB 3: AI ENERGY FORECASTING                                          */}
      {/* ===================================================================== */}
      {subTab === 'forecasting' && dashboard && (
        <div className="space-y-4">
          <div className="border rounded-xl p-4 space-y-4 shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                  {dashboard.forecasting.modelName}
                </h3>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  MAPE: <strong>{dashboard.forecasting.mapePct}%</strong> · RMSE: <strong>{dashboard.forecasting.rmse} kWh</strong> · R²: <strong>{dashboard.forecasting.r2}</strong> · Trend: <strong>{dashboard.forecasting.trendDirectionPct >= 0 ? '+' : ''}{dashboard.forecasting.trendDirectionPct}%</strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={forecastScope}
                  onChange={(e) => setForecastScope(e.target.value)}
                  className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
                  style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                >
                  <option value="ALL">Whole Plant (All Machines)</option>
                  {machines.map((m) => (
                    <option key={m.id} value={m.id}>{m.id} · {m.name}</option>
                  ))}
                </select>

                <div className="inline-flex rounded-lg border p-0.5" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}>
                  {(['daily', 'weekly', 'monthly'] as const).map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setForecastHorizon(h)}
                      className="px-2.5 py-1 rounded-md text-xs font-semibold capitalize cursor-pointer"
                      style={{
                        backgroundColor: forecastHorizon === h ? 'var(--card)' : 'transparent',
                        color: forecastHorizon === h ? 'var(--accent)' : 'var(--text-secondary)',
                      }}
                    >
                      {h}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-sky-500 inline-block" /> Historical Actual (kWh)</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-amber-500 inline-block border-dashed" /> Regression Predicted (kWh)</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-2 bg-amber-500/20 inline-block rounded-xs" /> Confidence Band</span>
            </div>

            <EnergyForecastChart
              historical={dashboard.forecasting.historicalVsPredicted}
              future={
                forecastHorizon === 'daily'
                  ? dashboard.forecasting.dailyForecast
                  : forecastHorizon === 'weekly'
                  ? dashboard.forecasting.weeklyForecast
                  : dashboard.forecasting.monthlyForecast
              }
              horizon={forecastHorizon}
              isDark={isDark}
            />
          </div>

          {/* Peak Consumption Periods & Inefficiency Findings */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="border rounded-xl p-4 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                Identified Peak Consumption Windows
              </h3>
              <div className="space-y-2">
                {dashboard.forecasting.peakWindows.map((pw) => (
                  <div key={pw.window} className="p-2.5 rounded-lg border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold" style={{ color: 'var(--text-primary)' }}>{pw.window}</span>
                      <span className="font-mono font-bold text-amber-600 dark:text-amber-400">₹{pw.avgTariffInr.toFixed(2)}/kWh</span>
                    </div>
                    <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>{pw.dominantLoad}</div>
                  </div>
                ))}
              </div>
              <div className="text-[11px] font-bold pt-1" style={{ color: 'var(--text-secondary)' }}>Highest Historical Load Days:</div>
              <div className="grid grid-cols-3 gap-2">
                {dashboard.forecasting.topPeakDates.map((d) => (
                  <div key={d.date} className="p-2 rounded-lg border text-center" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}>
                    <div className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>{d.date}</div>
                    <div className="text-xs font-bold font-mono" style={{ color: 'var(--text-primary)' }}>{d.kwh.toLocaleString()} kWh</div>
                    <div className="text-[10px] text-amber-600 dark:text-amber-400">{formatInr(d.inr)}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="border rounded-xl p-4 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                Detected Energy Inefficiency Patterns
              </h3>
              <div className="space-y-2">
                {dashboard.forecasting.inefficiencies.map((txt, idx) => (
                  <div key={idx} className="p-2.5 rounded-lg border flex items-start gap-2 text-xs" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}>
                    <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <span style={{ color: 'var(--text-primary)' }}>{txt}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: ENERGY ANOMALY DETECTION                                       */}
      {/* ===================================================================== */}
      {subTab === 'anomalies' && dashboard && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Detected via <strong>Isolation Forest (64 trees)</strong> across multi-dimensional energy load, idle ratios, and intensity bounds.
            </div>
            <div className="flex items-center gap-1.5">
              {(['ALL', 'active', 'acknowledged', 'resolved'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setAnomalyStatusFilter(s)}
                  className="px-2.5 py-1 rounded-lg border text-xs font-semibold capitalize cursor-pointer"
                  style={{
                    backgroundColor: anomalyStatusFilter === s ? 'var(--accent)' : 'var(--card)',
                    borderColor: anomalyStatusFilter === s ? 'var(--accent)' : 'var(--border)',
                    color: anomalyStatusFilter === s ? '#ffffff' : 'var(--text-secondary)',
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredAnomalies.map((a) => (
              <div key={a.id} className="border rounded-xl p-4 space-y-3 shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono font-bold" style={{ color: 'var(--text-primary)' }}>{a.id}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                        a.severity === 'critical'
                          ? 'bg-rose-600 text-white'
                          : a.severity === 'high'
                          ? 'bg-amber-600 text-white'
                          : 'bg-blue-600 text-white'
                      }`}>
                        {a.severity} · Score {a.anomalyScore}/100
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded border" style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                        {a.anomalyCategory}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                        a.status === 'active'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                          : a.status === 'acknowledged'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      }`}>
                        {a.status}
                      </span>
                    </div>
                    <div className="text-xs font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
                      {a.machineId} · {a.machineName} <span className="font-normal" style={{ color: 'var(--text-muted)' }}>({a.department})</span>
                    </div>
                    <div className="text-[11px] font-mono mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      Detected: {new Date(a.detectedTime).toLocaleString()} · Recorded: <strong>{a.consumptionKwh.toLocaleString()} kWh</strong> · Expected Range: <strong>{a.expectedRangeKwh.min.toLocaleString()}–{a.expectedRangeKwh.max.toLocaleString()} kWh</strong>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {a.status === 'active' && (
                      <button
                        type="button"
                        disabled={isWriteBlocked || busyAnomalyId === a.id}
                        onClick={() => handleUpdateAnomaly(a.id, 'acknowledged')}
                        className="px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-50"
                        style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                      >
                        Acknowledge
                      </button>
                    )}
                    {a.status !== 'resolved' && (
                      <button
                        type="button"
                        disabled={isWriteBlocked || busyAnomalyId === a.id}
                        onClick={() => handleUpdateAnomaly(a.id, 'resolved')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Resolve
                      </button>
                    )}
                    {a.entityType === 'machine' && (
                      <>
                        <button
                          type="button"
                          disabled={isWriteBlocked || busyAnomalyId === a.id}
                          onClick={() => handleCreateWoFromAnomaly(a)}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <Wrench className="h-3 w-3" />
                          <span>Create WO</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedMachineId(a.machineId);
                            setActiveTab('machines');
                          }}
                          className="px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer"
                          style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--accent)' }}
                        >
                          Inspect Machine
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-lg border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}>
                    <span className="font-bold block mb-0.5" style={{ color: 'var(--text-secondary)' }}>Anomaly Explanation</span>
                    <span style={{ color: 'var(--text-primary)' }}>{a.explanation}</span>
                  </div>
                  <div className="p-2.5 rounded-lg border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}>
                    <span className="font-bold block mb-0.5" style={{ color: 'var(--text-secondary)' }}>Recommended Action</span>
                    <span style={{ color: 'var(--text-primary)' }}>{a.recommendedAction}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 5: AI ENERGY OPTIMIZATION RECOMMENDATIONS                         */}
      {/* ===================================================================== */}
      {subTab === 'optimization' && dashboard && (
        <div className="space-y-3">
          {dashboard.recommendations.map((rec) => (
            <div key={rec.id} className="border rounded-xl p-4 space-y-3 shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono font-bold" style={{ color: 'var(--text-muted)' }}>{rec.id}</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                      rec.priority === 'critical' ? 'bg-rose-600 text-white' : rec.priority === 'high' ? 'bg-amber-600 text-white' : 'bg-blue-600 text-white'
                    }`}>
                      {rec.priority}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      MODELED ESTIMATE
                    </span>
                  </div>
                  <h4 className="text-sm font-bold mt-1" style={{ color: 'var(--text-primary)' }}>{rec.title}</h4>
                  <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    Target: <strong className="font-mono">{rec.targetMachineId}</strong> · {rec.targetDepartment}
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400">
                    {formatInr(rec.estimatedSavingsInrMonth)} / mo
                  </div>
                  <div className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                    ~{rec.estimatedSavingsKwhMonth.toLocaleString()} kWh / mo saved
                  </div>
                </div>
              </div>

              <div className="p-2.5 rounded-lg border text-xs space-y-1" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}>
                <div><strong>Action Plan:</strong> {rec.actionSummary}</div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}><strong>Transparent Assumptions:</strong> {rec.assumptions}</div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSimMachineId(rec.targetMachineId);
                    setSubTab('simulator');
                  }}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                >
                  <Sliders className="h-3.5 w-3.5" />
                  <span>Simulate in What-If</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab(rec.linkedModule)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
                >
                  <span>Open {rec.linkedModule.replace('-', ' ')}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 6: WHAT-IF ENERGY SIMULATOR                                       */}
      {/* ===================================================================== */}
      {subTab === 'simulator' && dashboard && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Controls */}
          <div className="lg:col-span-5 border rounded-xl p-4 space-y-4 shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
              <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                <Sliders className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
                <span>Simulation Parameters</span>
              </h3>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                MODELED
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>Target Machine / Scope</label>
                <select
                  value={simMachineId}
                  onChange={(e) => setSimMachineId(e.target.value)}
                  className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                  style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                >
                  <option value="ALL">Whole Plant (All 6 Machines)</option>
                  {dashboard.machines.map((m) => (
                    <option key={m.machineId} value={m.machineId}>{m.machineId} · {m.machineName}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>Production Schedule Mode</label>
                <select
                  value={simScheduleMode}
                  onChange={(e) => setSimScheduleMode(e.target.value as any)}
                  className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                  style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                >
                  <option value="current_mixed">Current Mixed Tariff Schedule</option>
                  <option value="shift_offpeak">Shift Heavy Press & Milling Off Peak Tariff (18:00–22:00)</option>
                  <option value="balanced_load">Balanced Multi-Shift Load + Standby Auto-Sleep</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span style={{ color: 'var(--text-secondary)' }}>Operating Hours Change</span>
                  <strong className="font-mono">{simHoursDelta >= 0 ? `+${simHoursDelta}%` : `${simHoursDelta}%`}</strong>
                </div>
                <input
                  type="range"
                  min={-40}
                  max={40}
                  value={simHoursDelta}
                  onChange={(e) => setSimHoursDelta(Number(e.target.value))}
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span style={{ color: 'var(--text-secondary)' }}>Target Machine Utilization</span>
                  <strong className="font-mono">{simTargetUtil}%</strong>
                </div>
                <input
                  type="range"
                  min={30}
                  max={98}
                  value={simTargetUtil}
                  onChange={(e) => setSimTargetUtil(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span style={{ color: 'var(--text-secondary)' }}>Electricity Tariff (₹/kWh)</span>
                  <strong className="font-mono">₹{simTariffInr.toFixed(2)}/kWh</strong>
                </div>
                <input
                  type="range"
                  min={5}
                  max={16}
                  step={0.2}
                  value={simTariffInr}
                  onChange={(e) => setSimTariffInr(Number(e.target.value))}
                  className="w-full accent-amber-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span style={{ color: 'var(--text-secondary)' }}>Energy Reduction Target (Idle/Efficiency)</span>
                  <strong className="font-mono">{simReductionTarget}%</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={30}
                  value={simReductionTarget}
                  onChange={(e) => setSimReductionTarget(Number(e.target.value))}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>

              <button
                type="button"
                onClick={() => runSimulation()}
                disabled={isSimulating}
                className="w-full py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {isSimulating ? 'Simulating...' : 'Recalculate Scenario'}
              </button>
            </div>
          </div>

          {/* Comparison Results */}
          <div className="lg:col-span-7 border rounded-xl p-4 space-y-4 shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            {simResult ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-3 rounded-xl border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}>
                    <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Simulated Usage</span>
                    <div className="text-base font-bold font-mono" style={{ color: 'var(--text-primary)' }}>
                      {simResult.simulated.energyKwh.toLocaleString()} kWh
                    </div>
                  </div>
                  <div className="p-3 rounded-xl border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}>
                    <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Simulated Spend</span>
                    <div className="text-base font-bold font-mono text-amber-600 dark:text-amber-400">
                      {formatInr(simResult.simulated.expenditureInr)}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}>
                    <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Modeled Savings</span>
                    <div className={`text-base font-bold font-mono ${simResult.simulated.savingsInr >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                      {simResult.simulated.savingsInr >= 0 ? '+' : ''}{formatInr(simResult.simulated.savingsInr)}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}>
                    <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Efficiency Score</span>
                    <div className="text-base font-bold text-blue-600 dark:text-cyan-400">
                      {simResult.simulated.efficiencyScore} / 100
                    </div>
                  </div>
                </div>

                <SimulationComparisonChart result={simResult} isDark={isDark} />

                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                    Operational Impact Chain
                  </h4>
                  {simResult.impactChain.map((step) => (
                    <div key={step.stage} className="p-2.5 rounded-lg border text-xs" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}>
                      <div className="font-bold" style={{ color: 'var(--text-primary)' }}>{step.stage}</div>
                      <div className="mt-0.5" style={{ color: 'var(--text-secondary)' }}>{step.description}</div>
                    </div>
                  ))}
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{simResult.assumptionsNote}</p>
                </div>
              </>
            ) : (
              <div className="py-12 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                Calculating modeled What-If comparison...
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 7: DEPARTMENT & MACHINE ANALYTICS                                 */}
      {/* ===================================================================== */}
      {subTab === 'analytics' && dashboard && (
        <div className="space-y-4">
          <div className="border rounded-xl p-4 space-y-3 shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
              Machine-Wise Electricity Usage, Intensity & Efficiency Scorecard
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b text-[11px] uppercase" style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                    <th className="py-2 pr-3">Machine</th>
                    <th className="py-2 pr-3">Department</th>
                    <th className="py-2 pr-3">Total kWh</th>
                    <th className="py-2 pr-3">Expenditure (₹)</th>
                    <th className="py-2 pr-3">kWh / Hour</th>
                    <th className="py-2 pr-3">kWh / Unit</th>
                    <th className="py-2 pr-3">Utilization</th>
                    <th className="py-2">Efficiency</th>
                  </tr>
                </thead>
                <tbody>
                  {dashboard.machines.map((m) => (
                    <tr key={m.machineId} className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                      <td className="py-2.5 pr-3">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedMachineId(m.machineId);
                            setActiveTab('machines');
                          }}
                          className="font-mono font-bold text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer text-left"
                        >
                          {m.machineId} · {m.machineName}
                        </button>
                      </td>
                      <td className="py-2.5 pr-3">{m.department}</td>
                      <td className="py-2.5 pr-3 font-mono font-bold">{m.totalKwh.toLocaleString()}</td>
                      <td className="py-2.5 pr-3 font-mono font-bold text-amber-600 dark:text-amber-400">{formatInr(m.expenditureInr)}</td>
                      <td className="py-2.5 pr-3 font-mono">{m.kwhPerHour}</td>
                      <td className="py-2.5 pr-3 font-mono">{m.kwhPerUnit}</td>
                      <td className="py-2.5 pr-3 font-mono">{m.utilization}%</td>
                      <td className="py-2.5">
                        <span className={`font-mono font-bold ${
                          m.efficiencyScore >= 85 ? 'text-emerald-600 dark:text-emerald-400' : m.efficiencyScore >= 65 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400'
                        }`}>
                          {m.efficiencyScore}/100
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="border rounded-xl p-4 space-y-3 shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
              Department Expenditure Comparison & Output Efficiency
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {dashboard.departments.map((d) => (
                <div key={d.department} className="p-3.5 rounded-xl border space-y-2" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}>
                  <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>{d.department}</div>
                  <div className="text-lg font-bold font-mono text-amber-600 dark:text-amber-400">{formatInr(d.expenditureInr)}</div>
                  <div className="text-[11px] font-mono space-y-0.5" style={{ color: 'var(--text-secondary)' }}>
                    <div>Energy: {d.totalKwh.toLocaleString()} kWh ({d.sharePct}%)</div>
                    <div>Output: {d.outputUnits.toLocaleString()} units · {d.operatingHours}h</div>
                    <div>Avg Efficiency: {d.avgEfficiency}/100</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 8: AI ENERGY ASSISTANT                                            */}
      {/* ===================================================================== */}
      {subTab === 'assistant' && (
        <div className="border rounded-xl p-4 space-y-4 shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <div className="border-b pb-3" style={{ borderColor: 'var(--border)' }}>
            <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
              <Sparkles className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
              <span>AI Energy Intelligence Assistant</span>
            </h3>
            <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Grounded in live kWh telemetry, Indian Rupee (₹) tariff expenditure, Isolation Forest anomalies, and regression forecasts
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              'Which machine consumes the most electricity?',
              'Which department has the highest energy consumption?',
              'When does peak energy usage occur?',
              'Which machines show abnormal consumption?',
              'How can electricity costs be reduced?',
              'What is the expected consumption next month?',
            ].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => handleAskAssistant(q)}
                disabled={isAssistantLoading}
                className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold hover:border-blue-500 cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                {q}
              </button>
            ))}
          </div>

          <div className="rounded-xl border p-3.5 space-y-3 max-h-96 overflow-y-auto" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}>
            {assistantMessages.map((m, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-xl text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'ml-auto max-w-2xl bg-blue-600 text-white'
                    : m.role === 'error'
                    ? 'max-w-3xl border border-amber-400 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
                    : 'max-w-3xl border'
                }`}
                style={
                  m.role === 'assistant'
                    ? { backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text-primary)' }
                    : undefined
                }
              >
                <div className="whitespace-pre-wrap">{m.content}</div>
                {m.model && <div className="text-[10px] mt-1.5 opacity-70 font-mono">Model: {m.model}</div>}
              </div>
            ))}
            {isAssistantLoading && (
              <div className="text-xs italic" style={{ color: 'var(--text-muted)' }}>
                Analyzing machine kWh telemetry, tariff windows, and Isolation Forest anomalies...
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAskAssistant();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={assistantInput}
              onChange={(e) => setAssistantInput(e.target.value)}
              placeholder="Ask about machine kWh, peak tariff shifts, ₹ savings, or anomaly root causes..."
              className="flex-1 rounded-lg border px-3 py-2 text-xs"
              style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
            />
            <button
              type="submit"
              disabled={isAssistantLoading || !assistantInput.trim()}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Ask</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
