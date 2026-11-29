import React, { useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  EnergyDashboardData,
  EnergyForecastPoint,
  EnergyReadingRecord,
  EnergySimulationResult,
} from '../../../types';

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function sanitizeCsvCell(val: unknown): string {
  let str = String(val ?? '');
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function downloadEnergyReportCsv(
  dashboard: EnergyDashboardData,
  filteredReadings: EnergyReadingRecord[]
) {
  const lines: string[] = [];

  lines.push('NOVA COMMAND - AI ENERGY INTELLIGENCE REPORT');
  lines.push(`Data Mode,${sanitizeCsvCell(dashboard.dataModeLabel)}`);
  lines.push(`Generated At,${sanitizeCsvCell(new Date().toISOString())}`);
  lines.push('');

  lines.push('SUMMARY KPIs');
  lines.push('Metric,Value');
  lines.push(`Total Energy Consumption (kWh),${dashboard.kpis.totalEnergyKwh}`);
  lines.push(`Estimated Expenditure (INR),${dashboard.kpis.estimatedExpenditureInr}`);
  lines.push(`Average Daily Energy (kWh),${dashboard.kpis.avgDailyEnergyKwh}`);
  lines.push(`Predicted Monthly Energy (kWh),${dashboard.kpis.predictedMonthlyKwh}`);
  lines.push(`Predicted Monthly Expenditure (INR),${dashboard.kpis.predictedMonthlyInr}`);
  lines.push(`Energy Efficiency Score (0-100),${dashboard.kpis.energyEfficiencyScore}`);
  lines.push(`Modeled Potential Monthly Savings (kWh),${dashboard.kpis.potentialSavingsKwh}`);
  lines.push(`Modeled Potential Monthly Savings (INR),${dashboard.kpis.potentialSavingsInr}`);
  lines.push('');

  lines.push('MACHINE-WISE ENERGY ANALYSIS');
  lines.push(
    'Machine ID,Machine Name,Department,Total kWh,Expenditure (INR),Avg Daily kWh,kWh/Hour,kWh/Unit,Utilization %,Efficiency Score'
  );
  dashboard.machines.forEach((m) => {
    lines.push(
      [
        m.machineId,
        m.machineName,
        m.department,
        m.totalKwh,
        m.expenditureInr,
        m.avgDailyKwh,
        m.kwhPerHour,
        m.kwhPerUnit,
        m.utilization,
        m.efficiencyScore,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
  });
  lines.push('');

  lines.push('DEPARTMENT-WISE PERFORMANCE');
  lines.push('Department,Total kWh,Expenditure (INR),Share %,Avg Efficiency');
  dashboard.departments.forEach((d) => {
    lines.push(
      [d.department, d.totalKwh, d.expenditureInr, d.sharePct, d.avgEfficiency]
        .map(sanitizeCsvCell)
        .join(',')
    );
  });
  lines.push('');

  lines.push('ISOLATION FOREST ANOMALIES');
  lines.push('ID,Machine/Dept,Category,Detected Time,Consumption (kWh),Expected Range,Score,Status,Explanation,Recommended Action');
  dashboard.anomalies.forEach((a) => {
    lines.push(
      [
        a.id,
        a.machineId,
        a.anomalyCategory,
        a.detectedTime,
        a.consumptionKwh,
        `${a.expectedRangeKwh.min}-${a.expectedRangeKwh.max}`,
        a.anomalyScore,
        a.status,
        a.explanation,
        a.recommendedAction,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
  });
  lines.push('');

  lines.push('OPTIMIZATION RECOMMENDATIONS (MODELED ESTIMATES)');
  lines.push('ID,Title,Category,Target Machine,Est. Savings (kWh/mo),Est. Savings (INR/mo),Assumptions');
  dashboard.recommendations.forEach((r) => {
    lines.push(
      [
        r.id,
        r.title,
        r.category,
        r.targetMachineId,
        r.estimatedSavingsKwhMonth,
        r.estimatedSavingsInrMonth,
        r.assumptions,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
  });
  lines.push('');

  lines.push(`ENERGY TELEMETRY READINGS (${filteredReadings.length} rows)`);
  lines.push('ID,Timestamp,Machine ID,Department,Energy (kWh),Operating Hours,Output Units,Tariff (INR/kWh),Shift,Source');
  filteredReadings.forEach((r) => {
    lines.push(
      [
        r.id,
        r.timestamp,
        r.machineId,
        r.department,
        r.energyKwh,
        r.operatingHours,
        r.productionOutput,
        r.tariffInrPerKwh,
        r.shift,
        r.source,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
  });

  const csvContent = '\uFEFF' + lines.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `nova_command_energy_intelligence_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadEnergyReportPdf(dashboard: EnergyDashboardData) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 44;

  const ensureSpace = (needed = 40) => {
    if (y + needed > 780) {
      doc.addPage();
      y = 44;
    }
  };

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 84, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('NOVA COMMAND - AI ENERGY INTELLIGENCE REPORT', 36, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Generated: ${new Date().toLocaleString()}   |   Model: ${dashboard.forecasting.modelName}`, 36, 54);
  doc.setTextColor(251, 191, 36);
  doc.text(`Data Basis: ${dashboard.dataModeLabel}`, 36, 70);

  y = 108;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('1. Executive Energy Consumption Summary', 36, y);
  y += 10;
  doc.setDrawColor(203, 213, 225);
  doc.line(36, y, pageWidth - 36, y);
  y += 16;

  doc.setFontSize(9.5);
  const summaryRows: [string, string][] = [
    ['Total Recorded Energy:', `${dashboard.kpis.totalEnergyKwh.toLocaleString()} kWh`],
    ['Estimated Electricity Expenditure:', `INR ${dashboard.kpis.estimatedExpenditureInr.toLocaleString('en-IN')}`],
    ['Average Daily Consumption:', `${dashboard.kpis.avgDailyEnergyKwh.toLocaleString()} kWh/day`],
    ['Predicted Monthly Consumption:', `${dashboard.kpis.predictedMonthlyKwh.toLocaleString()} kWh (INR ${dashboard.kpis.predictedMonthlyInr.toLocaleString('en-IN')})`],
    ['Plant Energy Efficiency Score:', `${dashboard.kpis.energyEfficiencyScore} / 100`],
    ['Modeled Monthly Savings Potential:', `${dashboard.kpis.potentialSavingsKwh.toLocaleString()} kWh/mo (INR ${dashboard.kpis.potentialSavingsInr.toLocaleString('en-IN')}/mo)`],
    ['Active Isolation Forest Anomalies:', `${dashboard.kpis.activeAnomaliesCount}`],
  ];
  summaryRows.forEach(([k, v]) => {
    doc.setFont('helvetica', 'bold');
    doc.text(k, 36, y);
    doc.setFont('helvetica', 'normal');
    doc.text(v, 235, y);
    y += 15;
  });

  // Section 2: Machine-wise Analysis
  y += 10;
  ensureSpace(90);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('2. Machine-Wise Energy & Efficiency Breakdown', 36, y);
  y += 10;
  doc.line(36, y, pageWidth - 36, y);
  y += 15;

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.text('Machine', 36, y);
  doc.text('Total kWh', 195, y);
  doc.text('Spend (INR)', 265, y);
  doc.text('kWh/Hr', 345, y);
  doc.text('Util.', 405, y);
  doc.text('Eff. Score', 455, y);
  y += 12;

  doc.setFont('helvetica', 'normal');
  dashboard.machines.forEach((m) => {
    ensureSpace(18);
    doc.text(`${m.machineId} ${m.machineName.slice(0, 22)}`, 36, y);
    doc.text(`${m.totalKwh.toLocaleString()}`, 195, y);
    doc.text(`INR ${m.expenditureInr.toLocaleString('en-IN')}`, 265, y);
    doc.text(`${m.kwhPerHour}`, 345, y);
    doc.text(`${m.utilization}%`, 405, y);
    doc.text(`${m.efficiencyScore}/100`, 455, y);
    y += 14;
  });

  // Section 3: Department Performance
  y += 10;
  ensureSpace(70);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('3. Department-Wise Consumption & Share', 36, y);
  y += 10;
  doc.line(36, y, pageWidth - 36, y);
  y += 15;

  doc.setFontSize(9);
  dashboard.departments.forEach((d) => {
    ensureSpace(18);
    doc.setFont('helvetica', 'bold');
    doc.text(d.department, 36, y);
    doc.setFont('helvetica', 'normal');
    doc.text(
      `${d.totalKwh.toLocaleString()} kWh (${d.sharePct}%) | INR ${d.expenditureInr.toLocaleString('en-IN')} | Eff: ${d.avgEfficiency}/100`,
      240,
      y
    );
    y += 15;
  });

  // Section 4: Forecasting Summary
  y += 10;
  ensureSpace(70);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('4. Regression & Time-Series Forecasting Results', 36, y);
  y += 10;
  doc.line(36, y, pageWidth - 36, y);
  y += 15;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `MAPE: ${dashboard.forecasting.mapePct}%  |  RMSE: ${dashboard.forecasting.rmse} kWh  |  R2: ${dashboard.forecasting.r2}  |  Trend: ${dashboard.forecasting.trendDirectionPct >= 0 ? '+' : ''}${dashboard.forecasting.trendDirectionPct}%`,
    36,
    y
  );
  y += 15;
  dashboard.forecasting.monthlyForecast.slice(0, 4).forEach((m) => {
    ensureSpace(15);
    doc.text(
      `  • ${m.period}: Predicted ${m.predicted.toLocaleString()} kWh (Range ${m.lowerBound.toLocaleString()}-${m.upperBound.toLocaleString()} kWh) | Est. INR ${m.expenditureInr.toLocaleString('en-IN')}`,
      36,
      y
    );
    y += 13;
  });

  // Section 5: Anomaly Detection Records
  y += 10;
  ensureSpace(70);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`5. Isolation Forest Anomaly Records (${dashboard.anomalies.length})`, 36, y);
  y += 10;
  doc.line(36, y, pageWidth - 36, y);
  y += 15;

  doc.setFontSize(8.5);
  dashboard.anomalies.slice(0, 6).forEach((a) => {
    ensureSpace(34);
    doc.setFont('helvetica', 'bold');
    doc.text(
      `${a.id} [${a.severity.toUpperCase()} · Score ${a.anomalyScore}] ${a.machineId} (${a.consumptionKwh} kWh vs ${a.expectedRangeKwh.min}-${a.expectedRangeKwh.max} kWh)`,
      36,
      y
    );
    y += 12;
    doc.setFont('helvetica', 'normal');
    const lines = doc.splitTextToSize(`Action: ${a.recommendedAction}`, pageWidth - 72);
    doc.text(lines, 36, y);
    y += lines.length * 11 + 6;
  });

  // Section 6: Optimization Recommendations
  y += 8;
  ensureSpace(70);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('6. Modeled Energy Optimization Recommendations', 36, y);
  y += 10;
  doc.line(36, y, pageWidth - 36, y);
  y += 15;

  doc.setFontSize(8.5);
  dashboard.recommendations.forEach((r) => {
    ensureSpace(38);
    doc.setFont('helvetica', 'bold');
    doc.text(
      `${r.id}: ${r.title} [Est. ${r.estimatedSavingsKwhMonth.toLocaleString()} kWh/mo | INR ${r.estimatedSavingsInrMonth.toLocaleString('en-IN')}/mo]`,
      36,
      y
    );
    y += 12;
    doc.setFont('helvetica', 'normal');
    const assump = doc.splitTextToSize(r.assumptions, pageWidth - 72);
    doc.text(assump, 36, y);
    y += assump.length * 11 + 6;
  });

  doc.save(`nova_command_energy_report_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export const EnergyForecastChart: React.FC<{
  historical: EnergyForecastPoint[];
  future: EnergyForecastPoint[];
  horizon: 'daily' | 'weekly' | 'monthly';
  isDark: boolean;
}> = ({ historical, future, horizon, isDark }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const combined =
    horizon === 'daily'
      ? [
          ...historical.slice(-14).map((p) => ({ ...p, isFuture: false })),
          ...future.map((p) => ({ ...p, isFuture: true })),
        ]
      : future.map((p) => ({ ...p, isFuture: true }));

  if (combined.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-xs" style={{ color: 'var(--text-muted)' }}>
        No energy forecast data available.
      </div>
    );
  }

  const width = 760;
  const height = 240;
  const padL = 52;
  const padR = 20;
  const padT = 22;
  const padB = 38;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const allVals = combined.flatMap((p) => [p.actual ?? 0, p.predicted, p.upperBound]);
  const maxVal = Math.max(50, Math.ceil(Math.max(...allVals) * 1.15));

  const xAt = (idx: number) =>
    combined.length === 1 ? padL + plotW / 2 : padL + (idx / (combined.length - 1)) * plotW;
  const yAt = (val: number) => padT + plotH - (val / Math.max(1, maxVal)) * plotH;

  const predPath = combined
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(p.predicted).toFixed(1)}`)
    .join(' ');

  const actualPts = combined
    .map((p, idx) => ({ p, idx }))
    .filter((x) => x.p.actual !== null);

  const actualPath = actualPts
    .map(
      (entry, i) =>
        `${i === 0 ? 'M' : 'L'} ${xAt(entry.idx).toFixed(1)} ${yAt(entry.p.actual as number).toFixed(1)}`
    )
    .join(' ');

  const firstFutureIdx = combined.findIndex((p) => p.isFuture);
  const bandStart = Math.max(0, firstFutureIdx > 0 ? firstFutureIdx - 1 : 0);
  const bandSlice = combined.slice(bandStart);
  const bandPoly =
    bandSlice.length > 1
      ? [
          ...bandSlice.map((p, i) => `${xAt(bandStart + i).toFixed(1)},${yAt(p.upperBound).toFixed(1)}`),
          ...[...bandSlice]
            .reverse()
            .map((p, i) => `${xAt(bandStart + bandSlice.length - 1 - i).toFixed(1)},${yAt(p.lowerBound).toFixed(1)}`),
        ].join(' ')
      : '';

  const gridStroke = isDark ? '#243044' : '#CBD5E1';
  const labelFill = isDark ? '#94A3B8' : '#334155';
  const hovered = hoverIdx !== null ? combined[hoverIdx] : null;

  return (
    <div className="space-y-2">
      <div className="w-full overflow-x-auto relative">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[540px] h-60 select-none">
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const val = Math.round(t * maxVal);
            const y = yAt(val);
            return (
              <g key={t}>
                <line x1={padL} y1={y} x2={width - padR} y2={y} stroke={gridStroke} strokeDasharray="3 3" />
                <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="9.5" fill={labelFill}>
                  {val.toLocaleString()}
                </text>
              </g>
            );
          })}

          {bandPoly && (
            <polygon
              points={bandPoly}
              fill={isDark ? 'rgba(245, 158, 11, 0.14)' : 'rgba(245, 158, 11, 0.16)'}
            />
          )}

          {firstFutureIdx > 0 && (
            <g>
              <line
                x1={xAt(firstFutureIdx - 0.5)}
                y1={padT}
                x2={xAt(firstFutureIdx - 0.5)}
                y2={padT + plotH}
                stroke="#F59E0B"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
              <text x={xAt(firstFutureIdx - 0.5) + 6} y={padT + 12} fontSize="9.5" fontWeight="bold" fill="#D97706">
                Forecast Horizon →
              </text>
            </g>
          )}

          <path d={predPath} fill="none" stroke="#F59E0B" strokeWidth="2.2" strokeDasharray="5 3" />
          {actualPath && <path d={actualPath} fill="none" stroke="#0EA5E9" strokeWidth="2.5" />}

          {combined.map((p, i) => {
            const x = xAt(i);
            const yVal = yAt(p.actual ?? p.predicted);
            const showLabel = combined.length <= 14 || i % 2 === 0 || i === combined.length - 1;
            return (
              <g key={`${p.period}-${i}`}>
                <circle
                  cx={x}
                  cy={yVal}
                  r={hoverIdx === i ? 5.5 : 3.5}
                  fill={p.actual !== null ? '#0EA5E9' : p.isPeakPeriod ? '#EF4444' : '#F59E0B'}
                  stroke="#ffffff"
                  strokeWidth="1.2"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoverIdx(i)}
                  onMouseLeave={() => setHoverIdx(null)}
                />
                {showLabel && (
                  <text x={x} y={height - 12} textAnchor="middle" fontSize="9" fill={labelFill}>
                    {p.period}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Interactive Hover / Readout Strip */}
      <div
        className="px-3 py-2 rounded-lg border text-[11px] flex flex-wrap items-center justify-between gap-2"
        style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}
      >
        {hovered ? (
          <>
            <span className="font-bold" style={{ color: 'var(--text-primary)' }}>
              Period {hovered.period} ({hovered.isFuture ? 'Forecast' : 'Historical'})
            </span>
            <span className="font-mono" style={{ color: 'var(--text-secondary)' }}>
              {hovered.actual !== null ? `Actual: ${hovered.actual.toLocaleString()} kWh · ` : ''}
              Predicted: <strong>{hovered.predicted.toLocaleString()} kWh</strong> · Band:{' '}
              {hovered.lowerBound.toLocaleString()}–{hovered.upperBound.toLocaleString()} kWh · Est.{' '}
              <strong className="text-amber-600 dark:text-amber-400">{formatInr(hovered.expenditureInr)}</strong>
            </span>
          </>
        ) : (
          <span style={{ color: 'var(--text-muted)' }}>
            Hover any data point on the chart to inspect exact kWh, confidence bounds, and ₹ expenditure.
          </span>
        )}
      </div>
    </div>
  );
};

export const SimulationComparisonChart: React.FC<{
  result: EnergySimulationResult;
  isDark: boolean;
}> = ({ result }) => {
  const maxKwh = Math.max(result.baseline.energyKwh, result.simulated.energyKwh, 100);
  const maxInr = Math.max(result.baseline.expenditureInr, result.simulated.expenditureInr, 1000);

  const metrics = [
    {
      label: '30-Day Energy Consumption (kWh)',
      baseText: `${result.baseline.energyKwh.toLocaleString()} kWh`,
      simText: `${result.simulated.energyKwh.toLocaleString()} kWh`,
      basePct: Math.round((result.baseline.energyKwh / maxKwh) * 100),
      simPct: Math.round((result.simulated.energyKwh / maxKwh) * 100),
      improved: result.simulated.energyKwh <= result.baseline.energyKwh,
    },
    {
      label: '30-Day Electricity Expenditure (₹)',
      baseText: formatInr(result.baseline.expenditureInr),
      simText: formatInr(result.simulated.expenditureInr),
      basePct: Math.round((result.baseline.expenditureInr / maxInr) * 100),
      simPct: Math.round((result.simulated.expenditureInr / maxInr) * 100),
      improved: result.simulated.expenditureInr <= result.baseline.expenditureInr,
    },
    {
      label: 'Energy Efficiency Score (/100)',
      baseText: `${result.baseline.efficiencyScore}/100`,
      simText: `${result.simulated.efficiencyScore}/100`,
      basePct: result.baseline.efficiencyScore,
      simPct: result.simulated.efficiencyScore,
      improved: result.simulated.efficiencyScore >= result.baseline.efficiencyScore,
    },
  ];

  return (
    <div className="space-y-3.5">
      {metrics.map((m) => (
        <div
          key={m.label}
          className="p-3 rounded-xl border space-y-2"
          style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold" style={{ color: 'var(--text-primary)' }}>{m.label}</span>
            <span className="text-[11px] font-mono" style={{ color: 'var(--text-secondary)' }}>
              Baseline: {m.baseText} → Simulated:{' '}
              <strong className={m.improved ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                {m.simText}
              </strong>
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[10px]">
              <span className="w-16 shrink-0 font-semibold" style={{ color: 'var(--text-muted)' }}>Baseline</span>
              <div className="flex-1 h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div className="h-full rounded-full bg-slate-500" style={{ width: `${Math.max(5, m.basePct)}%` }} />
              </div>
            </div>
            <div className="flex items-center gap-2 text-[10px]">
              <span className="w-16 shrink-0 font-semibold" style={{ color: 'var(--text-muted)' }}>Simulated</span>
              <div className="flex-1 h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full ${m.improved ? 'bg-emerald-500' : 'bg-rose-500'}`}
                  style={{ width: `${Math.max(5, m.simPct)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
