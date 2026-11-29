import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  ScanEye,
  Upload,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ShieldAlert,
  FileText,
  Download,
  BarChart3,
  History,
  Sparkles,
  Send,
  RefreshCw,
  Search,
  Sliders,
  Trash2,
  Play,
  ArrowRight,
  Cpu,
  Check,
  X,
  Image as ImageIcon,
  Info,
  Link2,
} from 'lucide-react';
import { ApiService } from '../../services/api';
import { useManufacturingStore } from '../../services/manufacturingStore';
import { useTheme } from '../../services/themeContext';
import {
  AiQualityDashboardData,
  AiQualityDecision,
  AiQualityRecord,
} from '../../types';
import {
  AnnotatedInspectionViewer,
  DefectDistributionBars,
  DailyInspectionTrendChart,
  QualityAnalyticsGrid,
  downloadQualityReportCsv,
  downloadAllQualityHistoryCsv,
  downloadQualityReportPdf,
} from './aiQuality/AiQualityVisuals';

type SubTabId = 'dashboard' | 'workspace' | 'analytics' | 'history' | 'assistant';

interface QueuedUpload {
  id: string;
  name: string;
  sizeKb: number;
  dataUrl: string;
  status: 'queued' | 'inspecting' | 'done' | 'error';
  errorMsg?: string;
  resultRecordId?: string;
}

interface AssistantMsg {
  role: 'user' | 'assistant' | 'error';
  content: string;
  model?: string;
  timestamp: string;
}

const PRODUCT_CATEGORIES = [
  'Turbine Impeller',
  'Coupling Flange',
  'Hydraulic Cylinder',
  'Turbine Housing',
  'Surgical Link',
  'Precision Shaft',
  'Stator Housing',
  'Other Component',
];

const QUICK_BATCHES = ['BATCH-8821', 'BATCH-8825', 'BATCH-8818', 'BATCH-8799', 'BATCH-8830'];

export const AiQualityInspection: React.FC = () => {
  const { machines, currentUser, setActiveTab, setSelectedMachineId, refreshAllState } =
    useManufacturingStore();
  const { isDark } = useTheme();

  const isReadOnly = currentUser.role === 'PRODUCTION_PLANNER' || currentUser.role === 'HR';

  const [subTab, setSubTab] = useState<SubTabId>('dashboard');
  const [dashboard, setDashboard] = useState<AiQualityDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<{ type: 'success' | 'warning' | 'info'; text: string } | null>(null);

  // Feature 2 & 3: Workspace Upload Queue & Parameters
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [uploadQueue, setUploadQueue] = useState<QueuedUpload[]>([]);
  const [activeUploadId, setActiveUploadId] = useState<string | null>(null);
  const [productCategory, setProductCategory] = useState<string>('Turbine Impeller');
  const [productId, setProductId] = useState<string>('PROD-TI-109');
  const [batchNumber, setBatchNumber] = useState<string>('BATCH-8821');
  const [machineId, setMachineId] = useState<string>('M-004');
  const [passThreshold, setPassThreshold] = useState<number>(60);
  const [rejectThreshold, setRejectThreshold] = useState<number>(80);
  const [isInspecting, setIsInspecting] = useState<boolean>(false);
  const [cvUnconfiguredPrompt, setCvUnconfiguredPrompt] = useState<boolean>(false);

  // Feature 4 & 5: Active Visual Result & Human Review
  const [activeResult, setActiveResult] = useState<AiQualityRecord | null>(null);
  const [selectedDefectId, setSelectedDefectId] = useState<string | null>(null);
  const [overrideDecision, setOverrideDecision] = useState<AiQualityDecision>('PASS');
  const [overrideNotes, setOverrideNotes] = useState<string>('');
  const [isSavingOverride, setIsSavingOverride] = useState<boolean>(false);
  const [isSyncingQuality, setIsSyncingQuality] = useState<boolean>(false);

  // Feature 8: Inspection History Filters & Detail Modal
  const [historySearch, setHistorySearch] = useState<string>('');
  const [historyBatchFilter, setHistoryBatchFilter] = useState<string>('ALL');
  const [historyStatusFilter, setHistoryStatusFilter] = useState<'ALL' | AiQualityDecision>('ALL');
  const [historyCorrectedOnly, setHistoryCorrectedOnly] = useState<boolean>(false);
  const [modalRecord, setModalRecord] = useState<AiQualityRecord | null>(null);

  // Feature 9: AI Quality Assistant
  const [assistantInput, setAssistantInput] = useState<string>('');
  const [isAssistantLoading, setIsAssistantLoading] = useState<boolean>(false);
  const [assistantMessages, setAssistantMessages] = useState<AssistantMsg[]>([
    {
      role: 'assistant',
      content:
        'Ready to analyze NOVA COMMAND computer vision inspection runs, defect hotspots, batch quality yields, human overrides, and SPC machine correlations. Select a prompt or ask a question below.',
      timestamp: new Date().toISOString(),
    },
  ]);

  const loadDashboard = useCallback(async (preserveSelection = true) => {
    setIsLoading(true);
    setErrorBanner(null);
    try {
      const data = await ApiService.getAiQualityDashboard();
      setDashboard(data);
      setActiveResult((prev) => {
        if (preserveSelection && prev) {
          const updated = data.inspections.find((i) => i.id === prev.id);
          return updated || data.inspections[0] || null;
        }
        return data.inspections[0] || null;
      });
    } catch (err: any) {
      setErrorBanner(err?.message || 'Failed to load AI Quality Inspection data.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(false);
  }, [loadDashboard]);

  useEffect(() => {
    if (activeResult) {
      setOverrideDecision(activeResult.finalDecision);
      setOverrideNotes(activeResult.correctionNotes || '');
    }
  }, [activeResult?.id]);

  const selectedMachine = machines.find((m) => m.id === machineId);

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const validMime = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const newItems: QueuedUpload[] = [];

    for (const file of Array.from(files)) {
      if (!validMime.includes(file.type.toLowerCase())) {
        setStatusNotice({
          type: 'warning',
          text: `Skipped "${file.name}": only JPG, JPEG, PNG, and WEBP product images are supported.`,
        });
        continue;
      }
      if (file.size > 9 * 1024 * 1024) {
        setStatusNotice({
          type: 'warning',
          text: `Skipped "${file.name}": exceeds 9 MB upload limit.`,
        });
        continue;
      }
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file'));
        reader.readAsDataURL(file);
      });
      newItems.push({
        id: `UPL-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
        dataUrl,
        status: 'queued',
      });
    }

    if (newItems.length > 0) {
      setUploadQueue((prev) => [...prev, ...newItems]);
      setActiveUploadId((prev) => prev || newItems[0].id);
      setCvUnconfiguredPrompt(false);
      setStatusNotice({
        type: 'info',
        text: `Added ${newItems.length} product image${newItems.length > 1 ? 's' : ''} to inspection queue.`,
      });
    }
  };

  const activeUpload = uploadQueue.find((u) => u.id === activeUploadId) || uploadQueue[0] || null;

  const inspectSingleUpload = async (target: QueuedUpload, indexSuffix?: number) => {
    setUploadQueue((prev) =>
      prev.map((u) => (u.id === target.id ? { ...u, status: 'inspecting', errorMsg: undefined } : u))
    );
    const resolvedProductId =
      indexSuffix && indexSuffix > 1 ? `${productId.trim()}-${indexSuffix}` : productId.trim();

    try {
      const record = await ApiService.inspectAiQualityImage({
        productId: resolvedProductId || `PROD-${Date.now().toString().slice(-4)}`,
        productCategory,
        batchNumber: batchNumber.trim() || 'BATCH-8821',
        machineId,
        line: selectedMachine?.line,
        imageDataUrl: target.dataUrl,
        passThreshold,
        rejectThreshold,
      });

      setUploadQueue((prev) =>
        prev.map((u) =>
          u.id === target.id ? { ...u, status: 'done', resultRecordId: record.id } : u
        )
      );
      setActiveResult(record);
      setSelectedDefectId(record.defects[0]?.id || null);
      setCvUnconfiguredPrompt(false);
      return record;
    } catch (err: any) {
      const msg = err?.message || 'Inspection failed.';
      if (err?.code === 'CV_MODEL_UNCONFIGURED' || err?.statusCode === 503) {
        setCvUnconfiguredPrompt(true);
      }
      setUploadQueue((prev) =>
        prev.map((u) => (u.id === target.id ? { ...u, status: 'error', errorMsg: msg } : u))
      );
      throw err;
    }
  };

  const handleStartInspection = async (inspectAll: boolean) => {
    if (isReadOnly) return;
    const targets = inspectAll
      ? uploadQueue.filter((u) => u.status === 'queued' || u.status === 'error')
      : activeUpload
      ? [activeUpload]
      : [];

    if (targets.length === 0) {
      setStatusNotice({
        type: 'warning',
        text: 'Upload one or more JPG/PNG images first, or run one of the verified Demo Sample inspections below.',
      });
      return;
    }

    setIsInspecting(true);
    setStatusNotice(null);
    let completed = 0;
    try {
      for (let i = 0; i < targets.length; i++) {
        await inspectSingleUpload(targets[i], targets.length > 1 ? i + 1 : undefined);
        completed++;
      }
      await loadDashboard(true);
      setStatusNotice({
        type: 'success',
        text: `Completed AI computer vision inspection for ${completed} image${completed > 1 ? 's' : ''}.`,
      });
    } catch (err: any) {
      setStatusNotice({
        type: 'warning',
        text: err?.message || 'Inspection stopped.',
      });
    } finally {
      setIsInspecting(false);
    }
  };

  const handleRunDemoSample = async (
    sampleKey: 'impeller_scratch' | 'flange_crack' | 'cylinder_pass'
  ) => {
    if (isReadOnly) return;
    setIsInspecting(true);
    setStatusNotice(null);
    setCvUnconfiguredPrompt(false);
    try {
      const record = await ApiService.inspectAiQualityDemoSample({
        sampleKey,
        passThreshold,
        rejectThreshold,
      });
      await loadDashboard(false);
      setActiveResult(record);
      setSelectedDefectId(record.defects[0]?.id || null);
      setSubTab('workspace');
      setStatusNotice({
        type: 'success',
        text: `DEMO MODE inspection ${record.id} completed (${record.finalDecision} · ${record.defects.length} defect(s)).`,
      });
    } catch (err: any) {
      setStatusNotice({
        type: 'warning',
        text: err?.message || 'Failed to execute demo sample inspection.',
      });
    } finally {
      setIsInspecting(false);
    }
  };

  const handleSaveOverride = async (targetRecord: AiQualityRecord, newDecision: AiQualityDecision, notes: string) => {
    if (isReadOnly) return;
    setIsSavingOverride(true);
    try {
      const updated = await ApiService.overrideAiQualityDecision(
        targetRecord.id,
        newDecision,
        notes
      );
      await loadDashboard(true);
      setActiveResult(updated);
      if (modalRecord?.id === updated.id) {
        setModalRecord(updated);
      }
      setStatusNotice({
        type: 'success',
        text: `Inspector review saved for ${updated.id}: Official classification updated to ${updated.finalDecision}.`,
      });
    } catch (err: any) {
      setStatusNotice({
        type: 'warning',
        text: err?.message || 'Failed to save inspector decision.',
      });
    } finally {
      setIsSavingOverride(false);
    }
  };

  const handleSyncToQuality = async (targetRecord: AiQualityRecord) => {
    if (isReadOnly) return;
    setIsSyncingQuality(true);
    try {
      const res = await ApiService.syncAiQualityToQualityModule(targetRecord.id);
      await Promise.all([loadDashboard(true), refreshAllState()]);
      setActiveResult(res.inspection);
      if (modalRecord?.id === res.inspection.id) {
        setModalRecord(res.inspection);
      }
      setStatusNotice({
        type: 'success',
        text: `Synced ${targetRecord.id} → Quality Management (${res.linkedQualityInspectionId})${
          res.createdCorrectiveActionId ? ` & opened CAPA ${res.createdCorrectiveActionId}` : ''
        }.`,
      });
    } catch (err: any) {
      setStatusNotice({
        type: 'warning',
        text: err?.message || 'Failed to sync to Quality Management.',
      });
    } finally {
      setIsSyncingQuality(false);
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
      const res = await ApiService.askAiQualityAssistant(q);
      setAssistantMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.answer,
          model: res.model,
          timestamp: res.timestamp,
        },
      ]);
    } catch (err: any) {
      setAssistantMessages((prev) => [
        ...prev,
        {
          role: 'error',
          content: err?.message || 'Failed to reach AI Quality Assistant.',
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsAssistantLoading(false);
    }
  };

  const renderDecisionBadge = (decision: AiQualityDecision) => {
    if (decision === 'PASS') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
          <CheckCircle2 className="h-3 w-3" /> PASS
        </span>
      );
    }
    if (decision === 'REJECT') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
          <XCircle className="h-3 w-3" /> REJECT
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
        <AlertTriangle className="h-3 w-3" /> NEEDS REVIEW
      </span>
    );
  };

  const inspections = dashboard?.inspections || [];
  const uniqueBatches = Array.from(new Set(inspections.map((i) => i.batchNumber)));
  const filteredHistory = inspections.filter((item) => {
    const q = historySearch.trim().toLowerCase();
    const matchSearch =
      !q ||
      item.productId.toLowerCase().includes(q) ||
      item.id.toLowerCase().includes(q) ||
      item.productCategory.toLowerCase().includes(q) ||
      item.batchNumber.toLowerCase().includes(q);
    const matchBatch = historyBatchFilter === 'ALL' || item.batchNumber === historyBatchFilter;
    const matchStatus = historyStatusFilter === 'ALL' || item.finalDecision === historyStatusFilter;
    const matchCorrected = !historyCorrectedOnly || item.humanCorrected;
    return matchSearch && matchBatch && matchStatus && matchCorrected;
  });

  return (
    <div className="space-y-5 pb-10">
      {/* RBAC Read-Only Banner */}
      {isReadOnly && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs flex items-center justify-between gap-3 text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              <strong>Read-Only Mode:</strong> Logged in as <strong>{currentUser.name} ({currentUser.role})</strong>. Running CV inspections, overriding quality decisions, and triggering CAPA sync are restricted to Quality Inspectors, Operations Managers, and Admins.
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
          <h2
            className="text-xl font-bold tracking-tight flex items-center gap-2"
            style={{ color: 'var(--text-primary)' }}
          >
            <ScanEye className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            AI Quality Inspection · Computer Vision Defect Detection
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Automated visual defect localization, bounding-box inspection comparison, inspector verification, PDF/CSV quality certificates, and SPC CAPA linkage
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('workspace')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-xs cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Inspect Image</span>
          </button>

          <button
            type="button"
            onClick={() => downloadAllQualityHistoryCsv(inspections)}
            disabled={inspections.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--text-primary)',
            }}
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => loadDashboard(true)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--text-secondary)',
            }}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Runtime Mode / DEMO MODE Banner */}
      {dashboard && (
        <div
          className="p-3 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
          style={{
            backgroundColor:
              dashboard.runtime.mode === 'DEMO_MODE'
                ? isDark
                  ? 'rgba(245, 158, 11, 0.1)'
                  : '#FFFBEB'
                : isDark
                ? 'rgba(16, 185, 129, 0.1)'
                : '#ECFDF5',
            borderColor: dashboard.runtime.mode === 'DEMO_MODE' ? '#F59E0B' : '#10B981',
          }}
        >
          <div className="flex items-start sm:items-center gap-2">
            <Info
              className={`h-4 w-4 shrink-0 mt-0.5 sm:mt-0 ${
                dashboard.runtime.mode === 'DEMO_MODE'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            />
            <div>
              <span className="font-bold" style={{ color: 'var(--text-primary)' }}>
                CV Engine: {dashboard.runtime.modelLabel}
              </span>
              {dashboard.runtime.mode === 'DEMO_MODE' && (
                <span className="ml-1.5" style={{ color: 'var(--text-secondary)' }}>
                  — Custom image inspection refuses synthetic results without a real model. Use the verified Demo Sample runs in Image Workspace or configure <code className="font-mono font-bold">CV_MODEL_ENDPOINT</code> / <code className="font-mono font-bold">GEMINI_API_KEY</code>.
                </span>
              )}
            </div>
          </div>
          <span
            className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded shrink-0 self-start sm:self-center ${
              dashboard.runtime.mode === 'DEMO_MODE'
                ? 'bg-amber-600 text-white'
                : 'bg-emerald-600 text-white'
            }`}
          >
            {dashboard.runtime.mode.replace('_', ' ')}
          </span>
        </div>
      )}

      {/* Feedback Banner */}
      {statusNotice && (
        <div
          className="p-3 rounded-xl border text-xs flex items-center justify-between gap-2"
          style={{
            backgroundColor:
              statusNotice.type === 'success'
                ? isDark
                  ? 'rgba(22, 101, 52, 0.25)'
                  : '#DCFCE7'
                : statusNotice.type === 'warning'
                ? isDark
                  ? 'rgba(120, 53, 15, 0.25)'
                  : '#FEF3C7'
                : isDark
                ? 'rgba(30, 58, 138, 0.25)'
                : '#DBEAFE',
            borderColor:
              statusNotice.type === 'success'
                ? '#16A34A'
                : statusNotice.type === 'warning'
                ? '#D97706'
                : '#2563EB',
            color: 'var(--text-primary)',
          }}
        >
          <span>{statusNotice.text}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="p-1 rounded hover:bg-black/10 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {errorBanner && (
        <div className="p-3 rounded-xl border border-rose-400 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-800 dark:text-rose-200">
          {errorBanner}
        </div>
      )}

      {/* Module Sub-Navigation */}
      <div
        className="flex flex-wrap gap-1.5 p-1 rounded-xl border"
        style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
      >
        {[
          { id: 'dashboard', label: 'Inspection Dashboard', icon: ScanEye },
          { id: 'workspace', label: 'Image Workspace & Results', icon: ImageIcon },
          { id: 'analytics', label: 'Quality Analytics', icon: BarChart3 },
          {
            id: 'history',
            label: `Inspection History (${inspections.length})`,
            icon: History,
          },
          { id: 'assistant', label: 'AI Quality Assistant', icon: Sparkles },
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
      {/* TAB 1: QUALITY INSPECTION DASHBOARD                                   */}
      {/* ===================================================================== */}
      {subTab === 'dashboard' && dashboard && (
        <div className="space-y-5">
          {/* KPI Grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Products Inspected</span>
              <div className="text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
                {dashboard.kpis.totalInspected}
              </div>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>CV vision runs</span>
            </div>

            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Products Passed</span>
              <div className="text-2xl font-bold mt-1 text-emerald-600 dark:text-emerald-400">
                {dashboard.kpis.passedCount}
              </div>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Within tolerance</span>
            </div>

            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Products Rejected</span>
              <div className="text-2xl font-bold mt-1 text-rose-600 dark:text-rose-400">
                {dashboard.kpis.rejectedCount}
              </div>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Quarantine required</span>
            </div>

            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Requiring Review</span>
              <div className="text-2xl font-bold mt-1 text-amber-600 dark:text-amber-400">
                {dashboard.kpis.reviewCount}
              </div>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Inspector sign-off</span>
            </div>

            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Total Defects Detected</span>
              <div className="text-2xl font-bold mt-1 font-mono" style={{ color: 'var(--text-primary)' }}>
                {dashboard.kpis.totalDefectsDetected}
              </div>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Localized bounding boxes</span>
            </div>

            <div className="border p-3.5 rounded-xl shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Quality Pass %</span>
              <div className="text-2xl font-bold mt-1 text-blue-600 dark:text-cyan-400">
                {dashboard.kpis.passPercentage}%
              </div>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                {dashboard.kpis.humanCorrectedCount} inspector override(s)
              </span>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="border rounded-xl p-4 space-y-3 shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
                <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                  Defect Classification Distribution
                </h3>
                <button
                  type="button"
                  onClick={() => setSubTab('analytics')}
                  className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer"
                >
                  Full Analytics →
                </button>
              </div>
              <DefectDistributionBars data={dashboard.analytics.defectDistribution} />
            </div>

            <div className="border rounded-xl p-4 space-y-3 shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
                <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                  Daily Inspection & Defect Trends
                </h3>
                <div className="flex items-center gap-2 text-[10px]">
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-xs bg-emerald-500 inline-block" /> Pass</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-xs bg-amber-500 inline-block" /> Review</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-xs bg-rose-500 inline-block" /> Reject</span>
                </div>
              </div>
              <DailyInspectionTrendChart trends={dashboard.analytics.dailyTrends} isDark={isDark} />
            </div>
          </div>

          {/* Recent Vision Inspections & Cross-Module Integration */}
          <div className="border rounded-xl p-4 space-y-3 shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                  Recent Computer Vision Inspections
                </h3>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Click any record to open side-by-side defect bounding boxes, override AI decisions, or export PDF/CSV reports
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('quality')}
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border cursor-pointer"
                  style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                >
                  Open SPC Quality Module
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('history')}
                  className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer"
                >
                  View All ({inspections.length}) →
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {inspections.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border p-3 flex flex-col justify-between gap-2.5"
                  style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
                >
                  <div className="flex items-start gap-3">
                    <img
                      src={item.imageDataUrl}
                      alt={item.productId}
                      className="w-16 h-16 rounded-lg object-cover border shrink-0 bg-slate-900"
                      style={{ borderColor: 'var(--border)' }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold font-mono truncate" style={{ color: 'var(--text-primary)' }}>
                          {item.id} · {item.productId}
                        </span>
                        {renderDecisionBadge(item.finalDecision)}
                      </div>
                      <div className="text-[11px] font-semibold truncate mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {item.productCategory}
                      </div>
                      <div className="text-[10px] font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {item.batchNumber} · {item.machineId} · {item.defects.length} defect(s) · {item.overallConfidence}%
                      </div>
                      {item.humanCorrected && (
                        <div className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 mt-0.5">
                          Inspector Corrected ({item.aiDecision} → {item.finalDecision})
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveResult(item);
                        setSelectedDefectId(item.defects[0]?.id || null);
                        setSubTab('workspace');
                      }}
                      className="text-[11px] font-bold text-blue-600 dark:text-cyan-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <span>Inspect Visuals</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => downloadQualityReportPdf(item)}
                        className="px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer"
                        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                      >
                        PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadQualityReportCsv(item)}
                        className="px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer"
                        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                      >
                        CSV
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: AI IMAGE INSPECTION WORKSPACE & VISUAL RESULTS                 */}
      {/* ===================================================================== */}
      {subTab === 'workspace' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left Column: Upload & Detection Controls */}
          <div className="xl:col-span-4 space-y-4">
            <div className="border rounded-xl p-4 space-y-4 shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'var(--border)' }}>
                <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                  1. Upload Product Images
                </h3>
                <span className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
                  JPG · JPEG · PNG · WEBP
                </span>
              </div>

              {/* Drag & Drop Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!isReadOnly) setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  if (!isReadOnly) handleFilesSelected(e.dataTransfer.files);
                }}
                onClick={() => !isReadOnly && fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-5 text-center transition-all ${
                  isReadOnly ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:border-blue-500'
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
                  multiple
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  className="hidden"
                  disabled={isReadOnly}
                  onChange={(e) => {
                    handleFilesSelected(e.target.files);
                    e.target.value = '';
                  }}
                />
                <Upload className="h-7 w-7 mx-auto mb-2 text-blue-600 dark:text-cyan-400" />
                <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                  Drag & drop product images or click to browse
                </div>
                <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                  Supports multi-image batch queue (max 9 MB each)
                </p>
              </div>

              {/* Queued Previews */}
              {uploadQueue.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold" style={{ color: 'var(--text-secondary)' }}>
                    <span>Uploaded Queue ({uploadQueue.length})</span>
                    <button
                      type="button"
                      onClick={() => {
                        setUploadQueue([]);
                        setActiveUploadId(null);
                      }}
                      className="text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                    >
                      Clear Queue
                    </button>
                  </div>

                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {uploadQueue.map((item) => {
                      const isSel = activeUpload?.id === item.id;
                      return (
                        <div
                          key={item.id}
                          onClick={() => setActiveUploadId(item.id)}
                          className="p-2 rounded-lg border flex items-center gap-2.5 cursor-pointer"
                          style={{
                            backgroundColor: isSel
                              ? isDark
                                ? 'rgba(56,189,248,0.1)'
                                : '#EFF6FF'
                              : 'var(--surface-secondary)',
                            borderColor: isSel ? 'var(--accent)' : 'var(--border)',
                          }}
                        >
                          <img
                            src={item.dataUrl}
                            alt={item.name}
                            className="w-10 h-10 rounded object-cover shrink-0 border"
                            style={{ borderColor: 'var(--border)' }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                              {item.name}
                            </div>
                            <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                              {item.sizeKb} KB · {item.status.toUpperCase()}
                              {item.resultRecordId ? ` (${item.resultRecordId})` : ''}
                            </div>
                            {item.errorMsg && (
                              <div className="text-[10px] text-rose-600 dark:text-rose-400 truncate">
                                {item.errorMsg}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setUploadQueue((prev) => prev.filter((u) => u.id !== item.id));
                            }}
                            className="p-1 rounded hover:bg-black/10 text-slate-500 cursor-pointer"
                            title="Remove image"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Product Metadata Form */}
              <div className="space-y-2.5 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                      Product Category
                    </label>
                    <select
                      value={productCategory}
                      onChange={(e) => setProductCategory(e.target.value)}
                      className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                      style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                    >
                      {PRODUCT_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                      Product ID
                    </label>
                    <input
                      type="text"
                      value={productId}
                      onChange={(e) => setProductId(e.target.value)}
                      placeholder="PROD-TI-109"
                      className="w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono"
                      style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                      Batch Number
                    </label>
                    <input
                      type="text"
                      list="nova-batch-list"
                      value={batchNumber}
                      onChange={(e) => setBatchNumber(e.target.value)}
                      placeholder="BATCH-8821"
                      className="w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono"
                      style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                    />
                    <datalist id="nova-batch-list">
                      {QUICK_BATCHES.map((b) => (
                        <option key={b} value={b} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                      Machine Source
                    </label>
                    <select
                      value={machineId}
                      onChange={(e) => setMachineId(e.target.value)}
                      className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                      style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                    >
                      {machines.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.id} · {m.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Threshold Sliders */}
                <div className="p-2.5 rounded-lg border space-y-2" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: 'var(--text-primary)' }}>
                    <Sliders className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400" />
                    <span>Classification Thresholds</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-[11px]">
                    <div>
                      <div className="flex justify-between">
                        <span style={{ color: 'var(--text-secondary)' }}>Needs Review ≥</span>
                        <strong className="font-mono">{passThreshold}%</strong>
                      </div>
                      <input
                        type="range"
                        min={30}
                        max={75}
                        value={passThreshold}
                        onChange={(e) => setPassThreshold(Number(e.target.value))}
                        className="w-full accent-amber-500 cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between">
                        <span style={{ color: 'var(--text-secondary)' }}>Auto Reject ≥</span>
                        <strong className="font-mono">{rejectThreshold}%</strong>
                      </div>
                      <input
                        type="range"
                        min={65}
                        max={98}
                        value={rejectThreshold}
                        onChange={(e) => setRejectThreshold(Number(e.target.value))}
                        className="w-full accent-rose-600 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                {/* Primary Inspection Action Buttons */}
                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isReadOnly || isInspecting || !activeUpload}
                    onClick={() => handleStartInspection(false)}
                    className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{isInspecting ? 'Analyzing Image...' : 'Start AI Inspection'}</span>
                  </button>

                  {uploadQueue.filter((u) => u.status === 'queued').length > 1 && (
                    <button
                      type="button"
                      disabled={isReadOnly || isInspecting}
                      onClick={() => handleStartInspection(true)}
                      className="w-full flex items-center justify-center gap-2 py-1.5 px-3 rounded-lg border text-xs font-bold cursor-pointer"
                      style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                    >
                      <span>Inspect Entire Queue ({uploadQueue.filter((u) => u.status === 'queued').length} images)</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* CV Unconfigured Callout OR Verified Demo Sample Launcher */}
            <div
              className="border rounded-xl p-4 space-y-3 shadow-xs"
              style={{
                backgroundColor: cvUnconfiguredPrompt
                  ? isDark
                    ? 'rgba(245, 158, 11, 0.14)'
                    : '#FFFBEB'
                  : 'var(--card)',
                borderColor: cvUnconfiguredPrompt ? '#F59E0B' : 'var(--border)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                  <Cpu className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Verified Demo Sample Runs</span>
                </h3>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                  DEMO MODE
                </span>
              </div>

              <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {cvUnconfiguredPrompt
                  ? 'No external YOLOv8 endpoint or GEMINI_API_KEY is configured for custom uploads. Launch any verified pre-annotated manufacturing sample below to test bounding boxes, review overrides, PDF/CSV reports, and CAPA sync:'
                  : 'Test the end-to-end computer vision pipeline with real pre-annotated factory component imagery:'}
              </p>

              <div className="space-y-2">
                {[
                  {
                    key: 'impeller_scratch' as const,
                    title: 'Titanium Impeller (Surface Scratch + Chatter)',
                    meta: 'M-004 · BATCH-8821 · Expected: REJECT',
                    thumb: '/samples/sample_impeller_scratch.jpg',
                  },
                  {
                    key: 'flange_crack' as const,
                    title: 'Steel Coupling Flange (Bolt-Hole Crack)',
                    meta: 'M-003 · BATCH-8825 · Expected: REJECT',
                    thumb: '/samples/sample_flange_crack.jpg',
                  },
                  {
                    key: 'cylinder_pass' as const,
                    title: 'CNC Hydraulic Cylinder (Clean Surface)',
                    meta: 'M-002 · BATCH-8818 · Expected: PASS',
                    thumb: '/samples/sample_cylinder_pass.jpg',
                  },
                ].map((sample) => (
                  <button
                    key={sample.key}
                    type="button"
                    disabled={isReadOnly || isInspecting}
                    onClick={() => handleRunDemoSample(sample.key)}
                    className="w-full p-2 rounded-lg border flex items-center gap-2.5 text-left hover:border-blue-500 transition-all cursor-pointer disabled:opacity-50"
                    style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
                  >
                    <img
                      src={sample.thumb}
                      alt={sample.title}
                      className="w-11 h-11 rounded object-cover shrink-0 border"
                      style={{ borderColor: 'var(--border)' }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                        {sample.title}
                      </div>
                      <div className="text-[10px] font-mono truncate" style={{ color: 'var(--text-muted)' }}>
                        {sample.meta}
                      </div>
                    </div>
                    <Play className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Visual Inspection Results, Classification Override & Report Export */}
          <div className="xl:col-span-8 space-y-4">
            {/* Active Upload Preview (when user queued an image not yet inspected) */}
            {activeUpload && activeUpload.status !== 'done' && (
              <div className="border rounded-xl p-4 space-y-3 shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                    Staged Upload Preview · {activeUpload.name}
                  </h3>
                  <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                    Ready for AI Defect Detection
                  </span>
                </div>
                <div className="rounded-lg bg-slate-950/90 p-2 flex justify-center">
                  <img
                    src={activeUpload.dataUrl}
                    alt={activeUpload.name}
                    className="max-h-56 object-contain rounded"
                  />
                </div>
              </div>
            )}

            {/* Completed / Selected Visual Inspection Results */}
            {activeResult ? (
              <div className="border rounded-xl p-4 space-y-4 shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold font-mono" style={{ color: 'var(--text-primary)' }}>
                        {activeResult.id}
                      </span>
                      {renderDecisionBadge(activeResult.finalDecision)}
                      {activeResult.isDemoSample && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                          DEMO MODE SAMPLE
                        </span>
                      )}
                      {activeResult.humanCorrected && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                          Inspector Overridden (AI: {activeResult.aiDecision})
                        </span>
                      )}
                    </div>
                    <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                      <strong>{activeResult.productCategory}</strong> · Product{' '}
                      <span className="font-mono font-bold">{activeResult.productId}</span> · Batch{' '}
                      <span className="font-mono font-bold">{activeResult.batchNumber}</span> ·{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMachineId(activeResult.machineId);
                          setActiveTab('machines');
                        }}
                        className="font-mono font-bold text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer"
                      >
                        {activeResult.machineId}
                      </button>
                    </div>
                    <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      Inspected {new Date(activeResult.timestamp).toLocaleString()} · Model Confidence:{' '}
                      <strong className="font-mono" style={{ color: 'var(--text-primary)' }}>
                        {activeResult.overallConfidence.toFixed(1)}%
                      </strong>{' '}
                      · Engine: {activeResult.modelName}
                    </div>
                  </div>

                  {/* Report & Sync Buttons */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => downloadQualityReportPdf(activeResult)}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>Download PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadQualityReportCsv(activeResult)}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>CSV Report</span>
                    </button>
                    <button
                      type="button"
                      disabled={isReadOnly || isSyncingQuality || Boolean(activeResult.linkedQualityInspectionId)}
                      onClick={() => handleSyncToQuality(activeResult)}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-60"
                      style={{
                        backgroundColor: activeResult.linkedQualityInspectionId
                          ? isDark
                            ? 'rgba(16,185,129,0.15)'
                            : '#DCFCE7'
                          : 'var(--surface-secondary)',
                        borderColor: activeResult.linkedQualityInspectionId ? '#16A34A' : 'var(--border)',
                        color: activeResult.linkedQualityInspectionId ? '#15803D' : 'var(--text-primary)',
                      }}
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      <span>
                        {activeResult.linkedQualityInspectionId
                          ? `Synced (${activeResult.linkedQualityInspectionId})`
                          : isSyncingQuality
                          ? 'Syncing...'
                          : 'Sync to Quality & CAPA'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Original vs AI-Analyzed Image Viewer */}
                <AnnotatedInspectionViewer
                  record={activeResult}
                  selectedDefectId={selectedDefectId}
                  onSelectDefect={setSelectedDefectId}
                  isDark={isDark}
                />

                {/* Recommended Corrective Action */}
                <div className="p-3 rounded-xl border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}>
                  <div className="text-[11px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                    AI Recommended Corrective Action
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                    {activeResult.recommendedAction}
                  </p>
                </div>

                {/* Feature 5: Inspector Verification & AI Decision Override */}
                <div className="p-3.5 rounded-xl border space-y-3" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                        Quality Inspector Verification & Decision Override
                      </h4>
                      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        Authorized Quality Inspectors & Managers can verify or override AI decisions with an immutable audit trail.
                      </p>
                    </div>
                    {activeResult.humanCorrected && (
                      <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                        Reviewed by {activeResult.correctedBy}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                    <div className="md:col-span-3">
                      <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                        Official Classification
                      </label>
                      <select
                        disabled={isReadOnly}
                        value={overrideDecision}
                        onChange={(e) => setOverrideDecision(e.target.value as AiQualityDecision)}
                        className="w-full rounded-lg border px-2.5 py-1.5 text-xs font-bold"
                        style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                      >
                        <option value="PASS">PASS</option>
                        <option value="NEEDS_REVIEW">NEEDS REVIEW</option>
                        <option value="REJECT">REJECT</option>
                      </select>
                    </div>

                    <div className="md:col-span-6">
                      <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                        Inspector Verification / Override Notes
                      </label>
                      <input
                        type="text"
                        disabled={isReadOnly}
                        value={overrideNotes}
                        onChange={(e) => setOverrideNotes(e.target.value)}
                        placeholder="e.g., Confirmed via CMM roughness gauge (Ra = 0.92µm) — hold lot."
                        className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                        style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                      />
                    </div>

                    <div className="md:col-span-3">
                      <button
                        type="button"
                        disabled={isReadOnly || isSavingOverride}
                        onClick={() => handleSaveOverride(activeResult, overrideDecision, overrideNotes)}
                        className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>{isSavingOverride ? 'Saving...' : 'Save Decision'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="border rounded-xl p-10 text-center text-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                Upload a product image or select a Demo Sample on the left to inspect visual defect results.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: QUALITY ANALYTICS                                              */}
      {/* ===================================================================== */}
      {subTab === 'analytics' && dashboard && (
        <div className="space-y-4">
          <QualityAnalyticsGrid
            analytics={dashboard.analytics}
            inspections={inspections}
            isDark={isDark}
          />

          {/* Batch Summary Table */}
          <div className="border rounded-xl p-4 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
              Batch-Wise Inspection Scorecard
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b text-[11px] uppercase" style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                    <th className="py-2 pr-3">Batch Number</th>
                    <th className="py-2 pr-3">Total Runs</th>
                    <th className="py-2 pr-3">Passed</th>
                    <th className="py-2 pr-3">Review</th>
                    <th className="py-2 pr-3">Rejected</th>
                    <th className="py-2 pr-3">Defects</th>
                    <th className="py-2">Pass Rate %</th>
                  </tr>
                </thead>
                <tbody>
                  {dashboard.analytics.batchPerformance.map((b) => (
                    <tr key={b.batchNumber} className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                      <td className="py-2 pr-3 font-mono font-bold" style={{ color: 'var(--text-primary)' }}>{b.batchNumber}</td>
                      <td className="py-2 pr-3">{b.total}</td>
                      <td className="py-2 pr-3 text-emerald-600 dark:text-emerald-400 font-bold">{b.passed}</td>
                      <td className="py-2 pr-3 text-amber-600 dark:text-amber-400 font-bold">{b.review}</td>
                      <td className="py-2 pr-3 text-rose-600 dark:text-rose-400 font-bold">{b.rejected}</td>
                      <td className="py-2 pr-3 font-mono">{b.defects}</td>
                      <td className="py-2 font-mono font-bold">{b.passRatePct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: INSPECTION HISTORY                                             */}
      {/* ===================================================================== */}
      {subTab === 'history' && (
        <div className="border rounded-xl p-4 space-y-4 shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative min-w-[210px] flex-1 max-w-xs">
                <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Search Product ID, Batch, Category..."
                  className="w-full rounded-lg border pl-8 pr-3 py-1.5 text-xs"
                  style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                />
              </div>

              <select
                value={historyBatchFilter}
                onChange={(e) => setHistoryBatchFilter(e.target.value)}
                className="rounded-lg border px-2.5 py-1.5 text-xs"
                style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                <option value="ALL">All Batches</option>
                {uniqueBatches.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>

              <select
                value={historyStatusFilter}
                onChange={(e) => setHistoryStatusFilter(e.target.value as any)}
                className="rounded-lg border px-2.5 py-1.5 text-xs"
                style={{ backgroundColor: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                <option value="ALL">All Statuses</option>
                <option value="PASS">PASS</option>
                <option value="NEEDS_REVIEW">NEEDS REVIEW</option>
                <option value="REJECT">REJECT</option>
              </select>

              <label className="flex items-center gap-1.5 text-xs cursor-pointer select-none" style={{ color: 'var(--text-secondary)' }}>
                <input
                  type="checkbox"
                  checked={historyCorrectedOnly}
                  onChange={(e) => setHistoryCorrectedOnly(e.target.checked)}
                  className="accent-indigo-600"
                />
                <span>Inspector Corrected Only</span>
              </label>
            </div>

            <button
              type="button"
              onClick={() => downloadAllQualityHistoryCsv(filteredHistory)}
              disabled={filteredHistory.length === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export Filtered CSV</span>
            </button>
          </div>

          {/* History Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b text-[11px] uppercase" style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                  <th className="py-2 pr-3">ID & Preview</th>
                  <th className="py-2 pr-3">Product & Category</th>
                  <th className="py-2 pr-3">Batch / Machine</th>
                  <th className="py-2 pr-3">AI → Final Decision</th>
                  <th className="py-2 pr-3">Defects & Conf.</th>
                  <th className="py-2 pr-3">Timestamp</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredHistory.map((item) => (
                  <tr key={item.id} className="border-b hover:bg-black/5 dark:hover:bg-white/5" style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2">
                        <img
                          src={item.imageDataUrl}
                          alt={item.productId}
                          className="w-10 h-10 rounded object-cover border shrink-0 bg-slate-900"
                          style={{ borderColor: 'var(--border)' }}
                        />
                        <div>
                          <div className="font-mono font-bold" style={{ color: 'var(--text-primary)' }}>{item.id}</div>
                          {item.isDemoSample && (
                            <span className="text-[9px] font-bold px-1 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                              DEMO
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-mono font-bold" style={{ color: 'var(--text-primary)' }}>{item.productId}</div>
                      <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>{item.productCategory}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-mono font-semibold" style={{ color: 'var(--text-primary)' }}>{item.batchNumber}</div>
                      <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{item.machineId}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex flex-col gap-1 items-start">
                        {renderDecisionBadge(item.finalDecision)}
                        {item.humanCorrected && (
                          <span className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                            Corrected from {item.aiDecision} by {item.correctedBy}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {item.defects.length} defect(s) · {item.overallConfidence}%
                      </div>
                      <div className="text-[11px] truncate max-w-[200px]" style={{ color: 'var(--text-muted)' }}>
                        {item.defects.map((d) => d.type).join(', ') || 'Clean surface'}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      {new Date(item.timestamp).toLocaleString()}
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setModalRecord(item);
                            setSelectedDefectId(item.defects[0]?.id || null);
                          }}
                          className="px-2 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          View Visuals
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadQualityReportPdf(item)}
                          className="px-2 py-1 rounded border text-[11px] font-semibold cursor-pointer"
                          style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                        >
                          PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadQualityReportCsv(item)}
                          className="px-2 py-1 rounded border text-[11px] font-semibold cursor-pointer"
                          style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                        >
                          CSV
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredHistory.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                      No inspection records match your current search or filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 5: AI QUALITY ASSISTANT                                           */}
      {/* ===================================================================== */}
      {subTab === 'assistant' && (
        <div className="border rounded-xl p-4 space-y-4 shadow-xs" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                <Sparkles className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
                <span>AI Quality Inspection Assistant</span>
              </h3>
              <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                Ask questions grounded in live computer vision detections, batch defect rates, SPC runs, and corrective actions
              </p>
            </div>
          </div>

          {/* Quick Prompt Suggestions */}
          <div className="flex flex-wrap gap-2">
            {[
              'Which batch currently has the highest defect and rejection rate?',
              'What are the most frequent defects detected across inspected parts?',
              'Summarize products requiring human review or corrective action.',
              'Which machine or production line correlates with surface scratches and cracks?',
              'Give a shift quality briefing and recommended CAPA priorities.',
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

          {/* Conversation Stream */}
          <div
            className="rounded-xl border p-3.5 space-y-3 max-h-96 overflow-y-auto"
            style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
          >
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
                {m.model && (
                  <div className="text-[10px] mt-1.5 opacity-70 font-mono">
                    Model: {m.model}
                  </div>
                )}
              </div>
            ))}
            {isAssistantLoading && (
              <div className="text-xs italic" style={{ color: 'var(--text-muted)' }}>
                Analyzing NOVA COMMAND inspection logs and defect distributions...
              </div>
            )}
          </div>

          {/* Input Form */}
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
              placeholder="Ask about defect patterns, batch quality, machine chatter correlations, or CAPA status..."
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

      {/* ===================================================================== */}
      {/* HISTORY VISUAL RESULTS & REPORT MODAL                                 */}
      {/* ===================================================================== */}
      {modalRecord && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            className="border rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-5 space-y-4 shadow-2xl"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
          >
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold font-mono">{modalRecord.id}</span>
                  {renderDecisionBadge(modalRecord.finalDecision)}
                  {modalRecord.humanCorrected && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                      Corrected from {modalRecord.aiDecision}
                    </span>
                  )}
                </div>
                <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                  {modalRecord.productCategory} · {modalRecord.productId} · {modalRecord.batchNumber} · {modalRecord.machineId}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadQualityReportPdf(modalRecord)}
                  className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => downloadQualityReportCsv(modalRecord)}
                  className="px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
                >
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() => setModalRecord(null)}
                  className="p-1.5 rounded-lg border cursor-pointer"
                  style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <AnnotatedInspectionViewer
              record={modalRecord}
              selectedDefectId={selectedDefectId}
              onSelectDefect={setSelectedDefectId}
              isDark={isDark}
            />

            <div className="p-3 rounded-xl border text-xs" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}>
              <div className="font-bold mb-1">Recommended Corrective Action</div>
              <p style={{ color: 'var(--text-secondary)' }}>{modalRecord.recommendedAction}</p>
              {modalRecord.humanCorrected && (
                <p className="mt-2 text-indigo-600 dark:text-indigo-400 font-semibold">
                  Inspector Note ({modalRecord.correctedBy}): {modalRecord.correctionNotes}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setActiveResult(modalRecord);
                  setModalRecord(null);
                  setSubTab('workspace');
                }}
                className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer"
              >
                Open in Image Workspace for Override / CAPA Sync →
              </button>
              <button
                type="button"
                onClick={() => setModalRecord(null)}
                className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
