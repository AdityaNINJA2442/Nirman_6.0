import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Flame,
  Layers,
  MessageSquareWarning,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Timer,
} from 'lucide-react';
import { ApiService } from '../../services/api';
import { useManufacturingStore } from '../../services/manufacturingStore';
import { useTheme } from '../../services/themeContext';

type OverviewData = Awaited<ReturnType<typeof ApiService.getMlOverview>>;
type EvalResult = Awaited<ReturnType<typeof ApiService.evaluateMachineMl>>;
type MaterialResult = Awaited<ReturnType<typeof ApiService.classifyMaterialMl>>;

const TECHNICAL_LABELS: Record<string, string> = {
  temperature: 'Process Ambient Temp (°C)',
  motor_temperature: 'Stator / Motor Temp (°C)',
  gearbox_temperature: 'Gearbox Thermal Load (°C)',
  friction_coefficient: 'Tribological Friction (μf)',
  vibration: 'RMS Vibration Velocity (mm/s)',
  pressure: 'Pneumatic / Hydraulic Pressure (bar)',
  rotation_speed: 'Spindle Rotational Speed (RPM)',
  fan_speed: 'Cooling Blower Speed (RPM)',
  load: 'Mechanical Shaft Load (%)',
  current: 'Phase Stator Current (A)',
  voltage: 'Line Supply Voltage (V)',
  oil_level: 'Lubrication Sump Level (%)',
  sound_level: 'Acoustic Emission (dB)',
  active_power: 'Active Power Draw (kW)',
  reactive_power: 'Reactive Power Draw (kVAR)',
  humidity: 'Enclosure Relative Humidity (%)',
};

const TIER_TECHNICAL_LABEL: Record<string, string> = {
  HIGHLY_IMPORTANT: 'TIER-1: HIGHLY IMPORTANT (STRATEGIC)',
  MODERATELY_IMPORTANT: 'TIER-2: MODERATELY IMPORTANT (STANDARD)',
  LOWER_IMPORTANT: 'TIER-3: LOWER IMPORTANT (AUXILIARY)',
};

export const IIoTMlOps: React.FC = () => {
  const { setToast } = useManufacturingStore();
  const showToast = (text: string, type: 'success' | 'info' | 'warning' | 'error' = 'info') =>
    setToast({ text, type });
  const { isDark } = useTheme();

  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [loadingInit, setLoadingInit] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);

  const [machineId, setMachineId] = useState('M-004');
  const [selectedMaterialIdx, setSelectedMaterialIdx] = useState(0);
  const [sensors, setSensors] = useState<Record<string, number>>({});

  const [evalResult, setEvalResult] = useState<EvalResult | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [spikeLogs, setSpikeLogs] = useState<string[]>([]);

  // Custom Material Stratification Form
  const [customMaterial, setCustomMaterial] = useState({
    material_name: 'Semiconductor-Grade Silicon Wafer',
    category: 'Microelectronics & PV',
    purpose_description:
      'semiconductor wafer lithography microprocessors solar photovoltaic cells strategic electronics',
    purpose_score: 9.8,
    market_demand_score: 9.9,
    production_volume_tons: 440,
    importance_index: 9.8,
    downstream_lines: 18,
  });
  const [customMatResult, setCustomMatResult] = useState<MaterialResult | null>(null);
  const [isClassifying, setIsClassifying] = useState(false);

  const loadOverview = async () => {
    setLoadingInit(true);
    setInitError(null);
    try {
      const data = await ApiService.getMlOverview();
      setOverview(data);
      setSensors(data.nominal_telemetry || {});
      // Run an initial nominal evaluation so KPIs and deviation table populate cleanly
      const mat = data.general_materials[0];
      const initialEval = await ApiService.evaluateMachineMl({
        machine_id: 'M-004',
        sensor_reading: data.nominal_telemetry,
        material: mat
          ? {
              material_name: mat.material_name,
              category: mat.category,
              ...mat.inputs,
            }
          : null,
        timestamp: Math.floor(Date.now() / 1000),
      });
      setEvalResult(initialEval);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to initialize IIoT ML engine';
      setInitError(msg);
    } finally {
      setLoadingInit(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const buildNominalWithMicroDrift = () => {
    if (!overview) return {};
    const next: Record<string, number> = {};
    for (const [col, stats] of Object.entries(overview.baselines)) {
      next[col] = Number(stats.optimal_mean.toFixed(4));
    }
    // Enforce realistic 0.12%-0.19% physical drift on thermal & tribological channels
    const tDrift = 0.0014 + Math.random() * 0.0005; // +0.14% to +0.19%
    const fDrift = 0.0015 + Math.random() * 0.0005; // +0.15% to +0.20%
    next.temperature = Number((overview.baselines.temperature.optimal_mean * (1 + tDrift)).toFixed(4));
    next.motor_temperature = Number(
      (overview.baselines.motor_temperature.optimal_mean * (1 + tDrift * 0.9)).toFixed(4)
    );
    next.gearbox_temperature = Number(
      (overview.baselines.gearbox_temperature.optimal_mean * (1 + tDrift * 0.85)).toFixed(4)
    );
    next.vibration = Number((overview.baselines.vibration.optimal_mean * (1 + fDrift)).toFixed(5));
    return next;
  };

  const applyPreset = (mode: 'nominal' | 'moderate' | 'critical' | 'micro-perturb') => {
    if (!overview) return;
    if (mode === 'nominal') {
      const nominal = buildNominalWithMicroDrift();
      setSensors(nominal);
      showToast('Loaded Nominal Envelope (0.14%–0.20% thermal & friction micro-drift).', 'info');
      return;
    }
    if (mode === 'micro-perturb') {
      const next = { ...sensors };
      const tFactor = 1 + (0.0012 + Math.random() * 0.0008); // +0.12% to +0.20%
      const fFactor = 1 + (0.0013 + Math.random() * 0.0007); // +0.13% to +0.20%
      next.temperature = Number(((next.temperature || overview.baselines.temperature.optimal_mean) * tFactor).toFixed(4));
      next.gearbox_temperature = Number(
        ((next.gearbox_temperature || overview.baselines.gearbox_temperature.optimal_mean) * tFactor).toFixed(4)
      );
      next.vibration = Number(((next.vibration || overview.baselines.vibration.optimal_mean) * fFactor).toFixed(5));
      setSensors(next);
      showToast('Applied +0.12% to +0.20% thermal & tribological micro-perturbation.', 'info');
      return;
    }

    const base = buildNominalWithMicroDrift();
    if (mode === 'moderate') {
      base.temperature = Number((overview.baselines.temperature.optimal_mean * 1.105).toFixed(4));
      base.vibration = Number((overview.baselines.vibration.optimal_mean * 1.095).toFixed(5));
      setSensors(base);
      showToast('Injected Moderate Drift (+10.5% ΔT, +9.5% Tribological Friction).', 'warning');
      return;
    }

    // Critical bearing & thermal fault
    base.temperature = Number((overview.baselines.temperature.optimal_mean * 1.24).toFixed(4));
    base.motor_temperature = Number((overview.baselines.motor_temperature.optimal_mean * 1.18).toFixed(4));
    base.gearbox_temperature = Number((overview.baselines.gearbox_temperature.optimal_mean * 1.16).toFixed(4));
    base.vibration = Number((overview.baselines.vibration.optimal_mean * 1.38).toFixed(5));
    base.fan_speed = Number((overview.baselines.fan_speed.optimal_mean * 0.85).toFixed(2));
    setSensors(base);
    showToast('Injected Critical Fault (+24% Thermal, +38% Friction/Vibration, -15% Fan).', 'warning');
  };

  const getSelectedMaterialPayload = () => {
    if (!overview) return null;
    const item = overview.general_materials[selectedMaterialIdx];
    if (!item) return null;
    return {
      material_name: item.material_name,
      category: item.category,
      ...item.inputs,
    };
  };

  const handleEvaluate = async (readingOverride?: Record<string, number>, customTs?: number) => {
    if (isEvaluating) return;
    setIsEvaluating(true);
    try {
      const payload = {
        machine_id: machineId.trim() || 'M-004',
        sensor_reading: readingOverride || sensors,
        material: getSelectedMaterialPayload(),
        timestamp: customTs ?? Math.floor(Date.now() / 1000),
      };
      const res = await ApiService.evaluateMachineMl(payload);
      setEvalResult(res);
      const refreshedStatus = await ApiService.getMlAlertStatus(25);
      setOverview((prev) => (prev ? { ...prev, alert_config: refreshedStatus } : prev));

      if (res.whatsapp_alert.sent) {
        showToast(
          `WhatsApp ${res.whatsapp_alert.urgency} alert dispatched to ${res.whatsapp_alert.manager_number}.`,
          'warning'
        );
      } else if (res.whatsapp_alert.debounced) {
        showToast(
          `Alert debounced by 600s cooldown gate (${res.whatsapp_alert.cooldown_remaining_seconds}s left).`,
          'info'
        );
      } else {
        showToast('Telemetry within optimal envelope — nominal operation confirmed.', 'success');
      }
      return res;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ML evaluation failed', 'error');
      return null;
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleSimulateTenMinSpike = async () => {
    if (!overview || isSimulating) return;
    setIsSimulating(true);
    try {
      const criticalReading = buildNominalWithMicroDrift();
      criticalReading.temperature = Number((overview.baselines.temperature.optimal_mean * 1.24).toFixed(4));
      criticalReading.motor_temperature = Number((overview.baselines.motor_temperature.optimal_mean * 1.18).toFixed(4));
      criticalReading.vibration = Number((overview.baselines.vibration.optimal_mean * 1.38).toFixed(5));
      criticalReading.fan_speed = Number((overview.baselines.fan_speed.optimal_mean * 0.85).toFixed(2));
      setSensors(criticalReading);

      const targetId = machineId.trim() || 'M-004';
      await ApiService.resetMlCooldown(targetId);

      const logs: string[] = [];
      const baseTs = Math.floor(Date.now() / 1000);
      let latestRes: EvalResult | null = null;
      let sentCount = 0;
      let debouncedCount = 0;

      for (let m = 0; m < 10; m++) {
        const res = await ApiService.evaluateMachineMl({
          machine_id: targetId,
          sensor_reading: criticalReading,
          material: getSelectedMaterialPayload(),
          timestamp: baseTs + m * 60,
        });
        latestRes = res;
        const wa = res.whatsapp_alert;
        if (wa.sent) sentCount++;
        if (wa.debounced) debouncedCount++;
        logs.push(
          `t=+${String(m).padStart(2, '0')}m | state=${res.machine_health.condition_status} | urgency=${wa.urgency} | dispatched=${String(wa.sent).toUpperCase()} | gate=${wa.reason}`
        );
      }

      if (latestRes) setEvalResult(latestRes);
      setSpikeLogs(logs);
      const refreshedStatus = await ApiService.getMlAlertStatus(25);
      setOverview((prev) => (prev ? { ...prev, alert_config: refreshedStatus } : prev));
      showToast(
        `10-Min Spike Complete: ${sentCount} WhatsApp dispatched, ${debouncedCount} duplicates suppressed.`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Spike simulation failed', 'error');
    } finally {
      setIsSimulating(false);
    }
  };

  const handleResetCooldown = async () => {
    if (isResetting) return;
    setIsResetting(true);
    try {
      await ApiService.resetMlCooldown(machineId.trim() || 'M-004');
      const refreshedStatus = await ApiService.getMlAlertStatus(25);
      setOverview((prev) => (prev ? { ...prev, alert_config: refreshedStatus } : prev));
      setSpikeLogs([]);
      showToast('Cooldown debounce gate cleared for active machine.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to reset cooldown', 'error');
    } finally {
      setIsResetting(false);
    }
  };

  const handleClassifyCustomMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isClassifying) return;
    setIsClassifying(true);
    try {
      const res = await ApiService.classifyMaterialMl(customMaterial);
      setCustomMatResult(res);
      showToast(`Material stratified as ${TIER_TECHNICAL_LABEL[res.importance_tier] || res.importance_tier}`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Material classification failed', 'error');
    } finally {
      setIsClassifying(false);
    }
  };

  const badgeStyle = (status: string) => {
    if (status === 'OPTIMAL' || status === 'LOWER_IMPORTANT') {
      return 'bg-emerald-500/15 text-emerald-500 border-emerald-500/35';
    }
    if (status === 'SUBOPTIMAL' || status === 'MODERATE' || status === 'MODERATELY_IMPORTANT') {
      return 'bg-amber-500/15 text-amber-500 border-amber-500/35';
    }
    if (status === 'HIGH') {
      return 'bg-orange-500/15 text-orange-500 border-orange-500/35';
    }
    return 'bg-rose-500/15 text-rose-500 border-rose-500/35';
  };

  if (loadingInit) {
    return (
      <div className="p-8 rounded-xl border flex items-center justify-center gap-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <RefreshCw className="h-5 w-5 animate-spin text-cyan-500" />
        <span className="text-sm font-medium">Initializing Kaggle IIoT Predictive ML Engine &amp; Material Stratifier...</span>
      </div>
    );
  }

  if (initError || !overview) {
    return (
      <div className="p-6 rounded-xl border space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <div className="flex items-center gap-2 text-rose-500 font-bold text-sm">
          <AlertTriangle className="h-5 w-5" />
          <span>IIoT ML Engine Initialization Error</span>
        </div>
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{initError}</p>
        <button
          type="button"
          onClick={loadOverview}
          className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
        >
          Retry ML Engine Connection
        </button>
      </div>
    );
  }

  const mh = evalResult?.machine_health;
  const wa = evalResult?.whatsapp_alert;

  return (
    <div className="space-y-6 pb-10">
      {/* Header Banner */}
      <div
        className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b"
        style={{ borderColor: 'var(--border)' }}
      >
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <Cpu className="h-6 w-6 text-cyan-500" />
            <h2 className="text-xl font-bold tracking-tight">
              IIoT Predictive Maintenance, Material Stratification &amp; Alert Debouncing
            </h2>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded border bg-cyan-500/10 text-cyan-500 border-cyan-500/30">
              {overview.model_name}
            </span>
          </div>
          <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            15-channel Kaggle IIoT telemetry inference, signed relative drift (Δ%), tribological friction (μf), TF-IDF material criticality stratification, and hysteresis-debounced manager WhatsApp escalation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold px-3 py-1.5 rounded-lg border bg-emerald-500/10 text-emerald-500 border-emerald-500/30">
            Manager Gateway: {overview.alert_config.manager_whatsapp_number} ({overview.alert_config.provider.toUpperCase()})
          </span>
          <span
            className="text-xs font-semibold px-3 py-1.5 rounded-lg border flex items-center gap-1.5"
            style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
          >
            <Timer className="h-3.5 w-3.5 text-amber-500" />
            Cooldown Gate: {overview.alert_config.cooldown_seconds}s
          </span>
        </div>
      </div>

      {/* Main Split Grid: Telemetry ML + WhatsApp Debounce Gate */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Predictive Telemetry & Deviation Matrix */}
        <div
          className="xl:col-span-7 rounded-xl border p-5 space-y-4 shadow-xs"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Activity className="h-4 w-4 text-cyan-500" />
              Telemetry Envelope &amp; Relative Deviation Analysis (Δ%)
            </h3>
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Nominal thermal &amp; friction drift calibrated at ≥0.12%–0.20%
            </span>
          </div>

          {/* Preset & Inference Controls */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={isEvaluating || isSimulating}
              onClick={() => applyPreset('nominal')}
              className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
            >
              Nominal Envelope (0.14–0.20% Drift)
            </button>
            <button
              type="button"
              disabled={isEvaluating || isSimulating}
              onClick={() => applyPreset('micro-perturb')}
              className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
            >
              +0.15% Temp/Friction Jitter
            </button>
            <button
              type="button"
              disabled={isEvaluating || isSimulating}
              onClick={() => applyPreset('moderate')}
              className="px-3 py-1.5 rounded-lg border text-xs font-semibold text-amber-500 border-amber-500/40 bg-amber-500/10 cursor-pointer disabled:opacity-50"
            >
              Thermal Drift (+10.5% ΔT)
            </button>
            <button
              type="button"
              disabled={isEvaluating || isSimulating}
              onClick={() => applyPreset('critical')}
              className="px-3 py-1.5 rounded-lg border text-xs font-semibold text-rose-500 border-rose-500/40 bg-rose-500/10 cursor-pointer disabled:opacity-50"
            >
              Critical Bearing/Thermal Fault
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                Asset Identifier
              </label>
              <input
                value={machineId}
                onChange={(e) => setMachineId(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border text-xs font-mono"
                style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                Active Material Line (Criticality Escalation Coupling)
              </label>
              <select
                value={selectedMaterialIdx}
                onChange={(e) => setSelectedMaterialIdx(Number(e.target.value))}
                className="w-full px-3 py-1.5 rounded-lg border text-xs"
                style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
              >
                {overview.general_materials.map((m, idx) => (
                  <option key={m.material_name} value={idx}>
                    {m.material_name} — {TIER_TECHNICAL_LABEL[m.importance_tier] || m.importance_tier}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Key Sensor Inputs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {Object.entries(overview.baselines).map(([col, stats]) => (
              <div key={col}>
                <label className="block text-[10px] font-medium truncate mb-0.5" style={{ color: 'var(--text-muted)' }}>
                  {TECHNICAL_LABELS[col] || col} (μ₀={stats.optimal_mean})
                </label>
                <input
                  type="number"
                  step="any"
                  value={sensors[col] ?? stats.optimal_mean}
                  onChange={(e) => {
                    const parsed = parseFloat(e.target.value);
                    setSensors((prev) => ({ ...prev, [col]: Number.isFinite(parsed) ? parsed : stats.optimal_mean }));
                  }}
                  className="w-full px-2.5 py-1 rounded-md border text-xs font-mono"
                  style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              disabled={isEvaluating || isSimulating}
              onClick={() => handleEvaluate()}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {isEvaluating ? 'Running Inference...' : 'Execute ML Inference & Alert Gate'}
            </button>
            <button
              type="button"
              disabled={isEvaluating || isSimulating}
              onClick={handleSimulateTenMinSpike}
              className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
            >
              <Flame className="h-3.5 w-3.5" />
              {isSimulating ? 'Simulating 10-Min Window...' : 'Simulate 10-Min Spike (Debounce Verification)'}
            </button>
          </div>

          {/* KPI Strip */}
          {mh && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
              <div className="p-3 rounded-lg border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}>
                <div className="text-[10px] uppercase font-bold" style={{ color: 'var(--text-muted)' }}>Operational State</div>
                <div className="mt-1">
                  <span className={`text-xs font-bold px-2 py-0.5 rounded border ${badgeStyle(mh.condition_status)}`}>
                    {mh.condition_status}
                  </span>
                </div>
              </div>
              <div className="p-3 rounded-lg border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}>
                <div className="text-[10px] uppercase font-bold" style={{ color: 'var(--text-muted)' }}>Failure Probability</div>
                <div className="text-lg font-bold font-mono mt-0.5">{(mh.failure_probability * 100).toFixed(1)}%</div>
              </div>
              <div className="p-3 rounded-lg border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}>
                <div className="text-[10px] uppercase font-bold" style={{ color: 'var(--text-muted)' }}>Mean |Δ%| Drift</div>
                <div className="text-lg font-bold font-mono mt-0.5">{mh.overall_deviation_pct.toFixed(2)}%</div>
              </div>
              <div className="p-3 rounded-lg border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}>
                <div className="text-[10px] uppercase font-bold" style={{ color: 'var(--text-muted)' }}>Peak |Δ%| Excursion</div>
                <div className="text-lg font-bold font-mono mt-0.5">{mh.max_deviation_pct.toFixed(2)}%</div>
              </div>
            </div>
          )}

          {/* Signed Percentage Deviation Matrix */}
          {mh && (
            <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border)' }}>
              <table className="w-full text-xs">
                <thead>
                  <tr style={{ backgroundColor: 'var(--surface-secondary)', color: 'var(--text-secondary)' }}>
                    <th className="text-left px-3 py-2 font-semibold">Telemetry Channel</th>
                    <th className="text-right px-3 py-2 font-semibold">Observed</th>
                    <th className="text-right px-3 py-2 font-semibold">Baseline (μ₀)</th>
                    <th className="text-right px-3 py-2 font-semibold">P₅ – P₉₅ Envelope</th>
                    <th className="text-right px-3 py-2 font-semibold">Δ% Deviation</th>
                    <th className="text-center px-3 py-2 font-semibold">State</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(mh.factor_deviations).map(([col, d]) => (
                    <tr key={col} className="border-t" style={{ borderColor: 'var(--border)' }}>
                      <td className="px-3 py-1.5 font-medium">{TECHNICAL_LABELS[col] || col}</td>
                      <td className="px-3 py-1.5 text-right font-mono">{d.observed}</td>
                      <td className="px-3 py-1.5 text-right font-mono">{d.optimal_mean}</td>
                      <td className="px-3 py-1.5 text-right font-mono" style={{ color: 'var(--text-muted)' }}>
                        {d.optimal_range[0]} – {d.optimal_range[1]}
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono font-bold">
                        {d.deviation_pct >= 0 ? `+${d.deviation_pct.toFixed(2)}%` : `${d.deviation_pct.toFixed(2)}%`}
                      </td>
                      <td className="px-3 py-1.5 text-center">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${badgeStyle(d.direction)}`}>
                          {d.direction}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right: WhatsApp Escalation & Cooldown Debouncer */}
        <div
          className="xl:col-span-5 rounded-xl border p-5 space-y-4 shadow-xs"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <MessageSquareWarning className="h-4 w-4 text-emerald-500" />
              Manager WhatsApp Escalation &amp; Debounce Gate
            </h3>
            <button
              type="button"
              disabled={isResetting}
              onClick={handleResetCooldown}
              className="px-2.5 py-1 rounded-md border text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
            >
              <RotateCcw className="h-3 w-3" />
              {isResetting ? 'Resetting...' : 'Reset Cooldown'}
            </button>
          </div>

          {wa && (
            <div
              className="p-3.5 rounded-lg border space-y-2"
              style={{
                backgroundColor: isDark ? 'rgba(15, 23, 42, 0.7)' : 'var(--surface-secondary)',
                borderColor: 'var(--border)',
              }}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className={`text-xs font-bold px-2 py-0.5 rounded border ${badgeStyle(wa.sent ? wa.urgency : wa.debounced ? 'MODERATE' : 'OPTIMAL')}`}>
                  {wa.sent ? `DISPATCHED (${wa.urgency})` : wa.debounced ? `DEBOUNCED (${wa.urgency})` : 'NOMINAL — NO ALERT'}
                </span>
                <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                  Gate: {wa.reason}
                </span>
              </div>

              {wa.debounced && (
                <p className="text-xs text-amber-500 font-medium">
                  Duplicate alert suppressed by 600s hysteresis gate (suppressed count: {wa.suppressed_count}, remaining cooldown: {wa.cooldown_remaining_seconds}s).
                </p>
              )}

              {wa.message && (
                <pre
                  className="p-3 rounded-lg border text-[11px] font-mono whitespace-pre-wrap leading-relaxed"
                  style={{
                    backgroundColor: isDark ? '#051b11' : '#ecfdf5',
                    borderColor: isDark ? '#14532d' : '#a7f3d0',
                    color: isDark ? '#d1fae5' : '#065f46',
                  }}
                >
                  {wa.message}
                </pre>
              )}

              {wa.delivery?.wa_me_url && (
                <a
                  href={wa.delivery.wa_me_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-500 hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Verify / Open Payload for {wa.manager_number} in WhatsApp Web
                </a>
              )}
            </div>
          )}

          {spikeLogs.length > 0 && (
            <div>
              <div className="text-[11px] font-bold uppercase mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                10-Minute Spike Telemetry Trace
              </div>
              <pre
                className="p-3 rounded-lg border text-[11px] font-mono max-h-44 overflow-y-auto"
                style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
              >
                {spikeLogs.join('\n')}
              </pre>
            </div>
          )}

          {/* Dispatch Audit Trail */}
          <div>
            <div className="text-[11px] font-bold uppercase mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Recent WhatsApp Dispatch Audit Log
            </div>
            <div className="overflow-x-auto rounded-lg border max-h-60 overflow-y-auto" style={{ borderColor: 'var(--border)' }}>
              <table className="w-full text-[11px]">
                <thead>
                  <tr style={{ backgroundColor: 'var(--surface-secondary)', color: 'var(--text-secondary)' }}>
                    <th className="text-left px-2.5 py-1.5">UTC</th>
                    <th className="text-left px-2.5 py-1.5">Asset</th>
                    <th className="text-left px-2.5 py-1.5">Urgency</th>
                    <th className="text-left px-2.5 py-1.5">Target</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.alert_config.recent_alerts.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-3 py-3 text-center" style={{ color: 'var(--text-muted)' }}>
                        No anomalies dispatched yet. Trigger a drift or spike above to verify.
                      </td>
                    </tr>
                  ) : (
                    overview.alert_config.recent_alerts.map((entry, i) => (
                      <tr key={i} className="border-t" style={{ borderColor: 'var(--border)' }}>
                        <td className="px-2.5 py-1.5 font-mono">{String(entry.timestamp_utc || '').slice(11, 19)}</td>
                        <td className="px-2.5 py-1.5 font-mono">{String(entry.machine_id || '')}</td>
                        <td className="px-2.5 py-1.5">
                          <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${badgeStyle(String(entry.urgency || ''))}`}>
                            {String(entry.urgency || '')}
                          </span>
                        </td>
                        <td className="px-2.5 py-1.5 font-mono">{String(entry.to || '')}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Full-Width Section: Material Criticality Stratification */}
      <div
        className="rounded-xl border p-5 space-y-4 shadow-xs"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Layers className="h-4 w-4 text-purple-500" />
            Multimodal Raw Material Criticality Stratification ({overview.material_model_name})
          </h3>
          <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Stratifies factory raw materials by industrial purpose, production volume, and market demand criticality
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border)' }}>
            <table className="w-full text-xs">
              <thead>
                <tr style={{ backgroundColor: 'var(--surface-secondary)', color: 'var(--text-secondary)' }}>
                  <th className="text-left px-3 py-2 font-semibold">Raw Material / Commodity</th>
                  <th className="text-left px-3 py-2 font-semibold">Domain</th>
                  <th className="text-left px-3 py-2 font-semibold">Predicted Criticality Tier</th>
                  <th className="text-right px-3 py-2 font-semibold">Posterior Conf.</th>
                </tr>
              </thead>
              <tbody>
                {overview.general_materials.map((m) => (
                  <tr key={m.material_name} className="border-t" style={{ borderColor: 'var(--border)' }}>
                    <td className="px-3 py-2 font-bold">{m.material_name}</td>
                    <td className="px-3 py-2" style={{ color: 'var(--text-secondary)' }}>{m.category}</td>
                    <td className="px-3 py-2">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${badgeStyle(m.importance_tier)}`}>
                        {TIER_TECHNICAL_LABEL[m.importance_tier] || m.importance_tier}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold">{(m.confidence * 100).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form onSubmit={handleClassifyCustomMaterial} className="lg:col-span-5 space-y-3 p-4 rounded-xl border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}>
            <div className="text-xs font-bold flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4 text-purple-500" />
              Classify Custom Factory Material / Item
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Material Identifier</label>
              <input
                required
                value={customMaterial.material_name}
                onChange={(e) => setCustomMaterial((p) => ({ ...p, material_name: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border text-xs"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Industrial Purpose &amp; Application Vector</label>
              <textarea
                rows={2}
                required
                value={customMaterial.purpose_description}
                onChange={(e) => setCustomMaterial((p) => ({ ...p, purpose_description: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border text-xs"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-semibold mb-0.5">Purpose Criticality (1–10)</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={10}
                  value={customMaterial.purpose_score}
                  onChange={(e) => setCustomMaterial((p) => ({ ...p, purpose_score: parseFloat(e.target.value) || 0 }))}
                  className="w-full px-2.5 py-1 rounded-md border text-xs font-mono"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold mb-0.5">Market Demand Index (1–10)</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={10}
                  value={customMaterial.market_demand_score}
                  onChange={(e) => setCustomMaterial((p) => ({ ...p, market_demand_score: parseFloat(e.target.value) || 0 }))}
                  className="w-full px-2.5 py-1 rounded-md border text-xs font-mono"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold mb-0.5">Monthly Volume (Tons)</label>
                <input
                  type="number"
                  step="1"
                  min={0}
                  value={customMaterial.production_volume_tons}
                  onChange={(e) => setCustomMaterial((p) => ({ ...p, production_volume_tons: parseFloat(e.target.value) || 0 }))}
                  className="w-full px-2.5 py-1 rounded-md border text-xs font-mono"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold mb-0.5">Strategic Scarcity (1–10)</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={10}
                  value={customMaterial.importance_index}
                  onChange={(e) => setCustomMaterial((p) => ({ ...p, importance_index: parseFloat(e.target.value) || 0 }))}
                  className="w-full px-2.5 py-1 rounded-md border text-xs font-mono"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={isClassifying}
              className="w-full py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {isClassifying ? 'Stratifying Material...' : 'Run Material Criticality Inference'}
            </button>

            {customMatResult && (
              <div className="p-3 rounded-lg border flex items-center justify-between gap-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${badgeStyle(customMatResult.importance_tier)}`}>
                    {TIER_TECHNICAL_LABEL[customMatResult.importance_tier] || customMatResult.importance_tier}
                  </span>
                </div>
                <span className="text-xs font-mono font-bold">
                  {(customMatResult.confidence * 100).toFixed(1)}%
                </span>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};
