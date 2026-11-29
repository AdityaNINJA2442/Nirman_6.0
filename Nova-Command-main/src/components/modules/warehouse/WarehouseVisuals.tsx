import React, { useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  WarehouseDashboardData,
  WarehouseForecastPoint,
  WarehousePerformanceTrend,
  WarehouseSimulationResult,
} from '../../../types';

export function formatWarehouseInr(amount: number): string {
  if (typeof amount !== 'number' || Number.isNaN(amount)) return '₹0';
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function sanitizeCsvCell(val: unknown): string {
  let str = String(val ?? '');
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function downloadWarehouseReportCsv(dashboard: WarehouseDashboardData) {
  const lines: string[] = [];

  lines.push('NOVA COMMAND - AI WAREHOUSE INTELLIGENCE REPORT');
  lines.push(`Data Basis,${sanitizeCsvCell(dashboard.dataModeLabel)}`);
  lines.push(`Generated At,${sanitizeCsvCell(new Date().toISOString())}`);
  lines.push('');

  lines.push('WAREHOUSE SUMMARY KPIs');
  lines.push('Metric,Value');
  lines.push(`Total Products Stored (SKUs),${dashboard.kpis.totalProductsStored}`);
  lines.push(`Total Units On Hand,${dashboard.kpis.totalUnitsOnHand}`);
  lines.push(`Total Inventory Value (INR),${dashboard.kpis.totalInventoryValueInr}`);
  lines.push(`Warehouse Capacity Utilization %,${dashboard.kpis.capacityUtilizationPct}`);
  lines.push(`Available Storage Capacity (Units),${dashboard.kpis.availableCapacityUnits}`);
  lines.push(`Low-Stock Products,${dashboard.kpis.lowStockProductsCount}`);
  lines.push(`Pending Orders,${dashboard.kpis.pendingOrdersCount}`);
  lines.push(`Fast-Moving SKUs,${dashboard.kpis.fastMovingCount}`);
  lines.push(`Slow-Moving SKUs,${dashboard.kpis.slowMovingCount}`);
  lines.push(`Warehouse Efficiency Score (/100),${dashboard.kpis.warehouseEfficiencyScore}`);
  lines.push('');

  lines.push('INVENTORY & PRODUCT MOVEMENT SUMMARY');
  lines.push(
    'Product ID,Product Name,Category,Current Stock,Available,Min Stock,Unit Cost (INR),Total Value (INR),Daily Demand,Pick Freq/Day,Velocity Cluster,Storage Location,Zone,Dimensions'
  );
  dashboard.products.forEach((p) => {
    lines.push(
      [
        p.id,
        p.name,
        p.category,
        `${p.currentStock} ${p.unit}`,
        `${p.availableStock} ${p.unit}`,
        p.minStockLevel,
        p.unitCostInr,
        p.totalValueInr,
        p.dailyDemand,
        p.pickFrequencyPerDay,
        p.velocityCluster,
        p.storageLocation,
        p.zoneId,
        p.dimensionsCm,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
  });
  lines.push('');

  lines.push('WAREHOUSE ZONE UTILIZATION');
  lines.push('Zone ID,Zone Name,Section,Used Units,Max Capacity Units,Utilization %,Overcrowded');
  dashboard.zoneSummaries.forEach((z) => {
    lines.push(
      [z.id, z.name, z.section, z.usedUnits, z.totalCapacityUnits, z.utilizationPct, z.overcrowded ? 'YES' : 'NO']
        .map(sanitizeCsvCell)
        .join(',')
    );
  });
  lines.push('');

  lines.push('DEMAND FORECASTS');
  lines.push('Product ID,Product Name,Velocity Cluster,Daily Demand,Weekly Demand,Monthly Predicted Demand,Trend %,Days Until Stockout,Recommended Reorder Qty');
  dashboard.forecasts.forEach((f) => {
    lines.push(
      [
        f.itemId,
        f.itemName,
        f.velocityCluster,
        f.dailyDemand,
        f.weeklyDemand,
        f.monthlyDemand,
        f.trendGrowthPct,
        f.daysUntilStockout,
        f.recommendedReorderQty,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
  });
  lines.push('');

  lines.push('LOW-STOCK ALERTS');
  lines.push('Alert ID,Product ID,Product Name,Current Stock,Min Stock,Predicted 30d Demand,Estimated Shortage,Recommended Reorder Qty,Est. Cost (INR),Severity');
  dashboard.lowStockAlerts.forEach((a) => {
    lines.push(
      [
        a.id,
        a.itemId,
        a.productName,
        a.currentStock,
        a.minStockLevel,
        a.predictedMonthlyDemand,
        a.estimatedShortage,
        a.recommendedReorderQty,
        a.estimatedReorderCostInr,
        a.severity,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
  });
  lines.push('');

  lines.push('STORAGE PLACEMENT RECOMMENDATIONS');
  lines.push('Item ID,Product Name,Current Location,Recommended Location,Distance Saved (m),Efficiency Gain %,Reason,Expected Benefit');
  dashboard.placementRecommendations.forEach((r) => {
    lines.push(
      [
        r.itemId,
        r.itemName,
        `${r.currentLocationId} (${r.currentLocationLabel})`,
        `${r.recommendedLocationId} (${r.recommendedLocationLabel})`,
        r.distanceSavedM,
        r.efficiencyGainPct,
        r.reason,
        r.expectedBenefit,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
  });
  lines.push('');

  lines.push('WAREHOUSE PERFORMANCE TRENDS');
  lines.push('Period,Utilization %,Efficiency Score,Avg Pick Time (min)');
  dashboard.performanceTrends.forEach((t) => {
    lines.push([t.period, t.utilizationPct, t.efficiencyScore, t.avgPickMin].map(sanitizeCsvCell).join(','));
  });

  const csvContent = '\uFEFF' + lines.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `nova_command_warehouse_intelligence_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadWarehouseReportPdf(dashboard: WarehouseDashboardData) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 44;

  const ensureSpace = (needed = 40) => {
    if (y + needed > 780) {
      doc.addPage();
      y = 44;
    }
  };

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 84, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('NOVA COMMAND - AI WAREHOUSE INTELLIGENCE REPORT', 36, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `Generated: ${new Date().toLocaleString()}   |   Active SKUs: ${dashboard.kpis.totalProductsStored}   |   Efficiency: ${dashboard.kpis.warehouseEfficiencyScore}/100`,
    36,
    54
  );
  doc.setTextColor(56, 189, 248);
  doc.text(`Data Basis: ${dashboard.dataModeLabel}`, 36, 70);

  y = 108;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('1. Warehouse Executive Summary', 36, y);
  y += 10;
  doc.setDrawColor(203, 213, 225);
  doc.line(36, y, pageWidth - 36, y);
  y += 16;

  doc.setFontSize(9.5);
  const summaryRows: [string, string][] = [
    ['Total Products Stored:', `${dashboard.kpis.totalProductsStored} SKUs (${dashboard.kpis.totalUnitsOnHand} total units)`],
    ['Total Inventory Value:', `INR ${dashboard.kpis.totalInventoryValueInr.toLocaleString('en-IN')}`],
    ['Warehouse Capacity Utilization:', `${dashboard.kpis.capacityUtilizationPct}% (${dashboard.kpis.availableCapacityUnits} units free)`],
    ['Low-Stock Alert Items:', `${dashboard.kpis.lowStockProductsCount}`],
    ['Pending Orders / Open POs:', `${dashboard.kpis.pendingOrdersCount} Orders / ${dashboard.kpis.pendingPurchaseOrdersCount} POs`],
    ['Velocity Split (K-Means):', `${dashboard.kpis.fastMovingCount} Fast-Moving | ${dashboard.kpis.slowMovingCount} Slow-Moving`],
    ['Warehouse Efficiency Score:', `${dashboard.kpis.warehouseEfficiencyScore} / 100 (Avg Pick Dist: ${dashboard.kpis.avgPickDistanceM}m)`],
  ];
  summaryRows.forEach(([k, v]) => {
    doc.setFont('helvetica', 'bold');
    doc.text(k, 36, y);
    doc.setFont('helvetica', 'normal');
    doc.text(v, 225, y);
    y += 15;
  });

  // Section 2: Zone Utilization
  y += 10;
  ensureSpace(80);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('2. Zone Capacity & Space Utilization', 36, y);
  y += 10;
  doc.line(36, y, pageWidth - 36, y);
  y += 15;

  doc.setFontSize(9);
  dashboard.zoneSummaries.forEach((z) => {
    ensureSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.text(`${z.id} (${z.section})`, 36, y);
    doc.setFont('helvetica', 'normal');
    doc.text(
      `${z.usedUnits}/${z.totalCapacityUnits} units (${z.utilizationPct}%) | Dock Dist: ${z.distanceFromDockM}m | ${z.overcrowded ? 'OVERCROWDED' : 'Balanced'}`,
      225,
      y
    );
    y += 14;
  });

  // Section 3: Inventory & Demand Summary
  y += 10;
  ensureSpace(80);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('3. Inventory Movement & Demand Forecast Highlights', 36, y);
  y += 10;
  doc.line(36, y, pageWidth - 36, y);
  y += 15;

  doc.setFontSize(8.5);
  dashboard.products.forEach((p) => {
    ensureSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.text(`${p.id} ${p.name.slice(0, 28)}`, 36, y);
    doc.setFont('helvetica', 'normal');
    doc.text(
      `Stock: ${p.currentStock} ${p.unit} | INR ${p.totalValueInr.toLocaleString('en-IN')} | ${p.velocityCluster} | ${p.locationId}`,
      235,
      y
    );
    y += 13;
  });

  // Section 4: Low-Stock Alerts
  y += 10;
  ensureSpace(70);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`4. Low-Stock & Replenishment Alerts (${dashboard.lowStockAlerts.length})`, 36, y);
  y += 10;
  doc.line(36, y, pageWidth - 36, y);
  y += 15;

  doc.setFontSize(8.5);
  dashboard.lowStockAlerts.forEach((a) => {
    ensureSpace(24);
    doc.setFont('helvetica', 'bold');
    doc.text(
      `[${a.severity.toUpperCase()}] ${a.itemId} ${a.productName.slice(0, 32)} — Avail: ${a.availableStock} vs Min: ${a.minStockLevel}`,
      36,
      y
    );
    y += 12;
    doc.setFont('helvetica', 'normal');
    doc.text(
      `Predicted 30d Demand: ${a.predictedMonthlyDemand} | Est. Shortage: ${a.estimatedShortage} | Rec. Reorder: ${a.recommendedReorderQty} (Est. INR ${a.estimatedReorderCostInr.toLocaleString('en-IN')})`,
      48,
      y
    );
    y += 14;
  });

  // Section 5: Storage Recommendations & Picking Route
  y += 8;
  ensureSpace(70);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('5. Intelligent Storage Recommendations & Picking Optimization', 36, y);
  y += 10;
  doc.line(36, y, pageWidth - 36, y);
  y += 15;

  doc.setFontSize(8.5);
  dashboard.placementRecommendations.forEach((r) => {
    ensureSpace(26);
    doc.setFont('helvetica', 'bold');
    doc.text(
      `${r.itemId}: Move ${r.currentLocationId} -> ${r.recommendedLocationId} (+${r.efficiencyGainPct}% pick speed)`,
      36,
      y
    );
    y += 11;
    doc.setFont('helvetica', 'normal');
    const txt = doc.splitTextToSize(`${r.expectedBenefit} | ${r.constraintsVerified}`, pageWidth - 72);
    doc.text(txt, 48, y);
    y += txt.length * 10 + 5;
  });

  ensureSpace(30);
  doc.setFont('helvetica', 'bold');
  doc.text(
    `Suggested Pick Wave Path: ${dashboard.pickingRoute.stops.map((s) => s.locationId).join(' -> ')} (${dashboard.pickingRoute.optimizedDistanceM}m vs ${dashboard.pickingRoute.unoptimizedDistanceM}m unoptimized)`,
    36,
    y
  );

  doc.save(`nova_command_warehouse_report_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export const WarehouseForecastChart: React.FC<{
  points: WarehouseForecastPoint[];
  unit: string;
  isDark: boolean;
}> = ({ points, unit, isDark }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!points || points.length === 0) {
    return (
      <div className="h-52 flex items-center justify-center text-xs" style={{ color: 'var(--text-muted)' }}>
        No forecast series available.
      </div>
    );
  }

  const width = 760;
  const height = 230;
  const padL = 50;
  const padR = 20;
  const padT = 22;
  const padB = 36;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxVal = Math.max(
    10,
    Math.ceil(Math.max(...points.flatMap((p) => [p.actual ?? 0, p.predicted, p.upperBound])) * 1.15)
  );
  const xAt = (i: number) =>
    points.length === 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;
  const yAt = (val: number) => padT + plotH - (val / Math.max(1, maxVal)) * plotH;

  const predPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(p.predicted).toFixed(1)}`)
    .join(' ');
  const actualPts = points.map((p, idx) => ({ p, idx })).filter((x) => x.p.actual !== null);
  const actualPath = actualPts
    .map((e, i) => `${i === 0 ? 'M' : 'L'} ${xAt(e.idx).toFixed(1)} ${yAt(e.p.actual as number).toFixed(1)}`)
    .join(' ');

  const firstForecastIdx = points.findIndex((p) => p.actual === null);
  const bandStart = Math.max(0, firstForecastIdx > 0 ? firstForecastIdx - 1 : 0);
  const bandSlice = points.slice(bandStart);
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
  const hovered = hoverIdx !== null ? points[hoverIdx] : null;

  return (
    <div className="space-y-2">
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[520px] h-56 select-none">
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const val = Math.round(t * maxVal);
            const y = yAt(val);
            return (
              <g key={t}>
                <line x1={padL} y1={y} x2={width - padR} y2={y} stroke={gridStroke} strokeDasharray="3 3" />
                <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="9.5" fill={labelFill}>
                  {val}
                </text>
              </g>
            );
          })}

          {bandPoly && (
            <polygon
              points={bandPoly}
              fill={isDark ? 'rgba(14, 165, 233, 0.14)' : 'rgba(37, 99, 235, 0.12)'}
            />
          )}

          {firstForecastIdx > 0 && (
            <g>
              <line
                x1={xAt(firstForecastIdx - 0.5)}
                y1={padT}
                x2={xAt(firstForecastIdx - 0.5)}
                y2={padT + plotH}
                stroke="#2563EB"
                strokeWidth="1.4"
                strokeDasharray="4 3"
              />
              <text x={xAt(firstForecastIdx - 0.5) + 6} y={padT + 12} fontSize="9.5" fontWeight="bold" fill="#2563EB">
                Predicted Horizon →
              </text>
            </g>
          )}

          <path d={predPath} fill="none" stroke="#F59E0B" strokeWidth="2.2" strokeDasharray="5 3" />
          {actualPath && <path d={actualPath} fill="none" stroke="#0EA5E9" strokeWidth="2.5" />}

          {points.map((p, i) => {
            const x = xAt(i);
            const yVal = yAt(p.actual ?? p.predicted);
            const showLabel = points.length <= 12 || i % 2 === 0 || i === points.length - 1;
            return (
              <g key={`${p.period}-${i}`}>
                <circle
                  cx={x}
                  cy={yVal}
                  r={hoverIdx === i ? 5.5 : 3.5}
                  fill={p.actual !== null ? '#0EA5E9' : '#F59E0B'}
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

      <div
        className="px-3 py-2 rounded-lg border text-[11px] flex flex-wrap items-center justify-between gap-2"
        style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}
      >
        {hovered ? (
          <>
            <span className="font-bold" style={{ color: 'var(--text-primary)' }}>
              {hovered.period}
            </span>
            <span className="font-mono" style={{ color: 'var(--text-secondary)' }}>
              {hovered.actual !== null ? `Historical Actual: ${hovered.actual} ${unit} · ` : ''}
              Predicted: <strong>{hovered.predicted} {unit}</strong> · Range: {hovered.lowerBound}–{hovered.upperBound} {unit}
            </span>
          </>
        ) : (
          <span style={{ color: 'var(--text-muted)' }}>
            Hover chart nodes to compare historical demand (solid blue) vs ML predicted demand (dashed amber).
          </span>
        )}
      </div>
    </div>
  );
};

export const WarehouseTrendsChart: React.FC<{
  trends: WarehousePerformanceTrend[];
  isDark: boolean;
}> = ({ trends, isDark }) => {
  const width = 620;
  const height = 175;
  const padL = 42;
  const padR = 20;
  const padT = 18;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const xAt = (i: number) =>
    trends.length <= 1 ? padL + plotW / 2 : padL + (i / (trends.length - 1)) * plotW;
  const yAt = (v: number) => padT + plotH - (Math.min(100, Math.max(0, v)) / 100) * plotH;

  const utilPath = trends
    .map((t, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(t.utilizationPct).toFixed(1)}`)
    .join(' ');
  const effPath = trends
    .map((t, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(t.efficiencyScore).toFixed(1)}`)
    .join(' ');

  const gridStroke = isDark ? '#243044' : '#CBD5E1';
  const labelFill = isDark ? '#94A3B8' : '#334155';

  return (
    <div className="space-y-2">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44 select-none">
        {[25, 50, 75, 100].map((v) => (
          <g key={v}>
            <line x1={padL} y1={yAt(v)} x2={width - padR} y2={yAt(v)} stroke={gridStroke} strokeDasharray="3 3" />
            <text x={padL - 8} y={yAt(v) + 4} textAnchor="end" fontSize="9" fill={labelFill}>
              {v}%
            </text>
          </g>
        ))}
        <path d={utilPath} fill="none" stroke="#38BDF8" strokeWidth="2.2" />
        <path d={effPath} fill="none" stroke="#10B981" strokeWidth="2.5" />
        {trends.map((t, i) => (
          <g key={t.period}>
            <circle cx={xAt(i)} cy={yAt(t.utilizationPct)} r="3" fill="#38BDF8" />
            <circle cx={xAt(i)} cy={yAt(t.efficiencyScore)} r="3.5" fill="#10B981" />
            <text x={xAt(i)} y={height - 10} textAnchor="middle" fontSize="9" fill={labelFill}>
              {t.period}
            </text>
          </g>
        ))}
      </svg>
      <div className="flex items-center gap-4 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500 inline-block" /> Efficiency Score (/100)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-sky-400 inline-block" /> Capacity Utilization (%)
        </span>
      </div>
    </div>
  );
};

export const WarehouseSimulationComparison: React.FC<{
  result: WarehouseSimulationResult;
}> = ({ result }) => {
  const rows = [
    {
      label: 'Storage Utilization (%)',
      baseText: `${result.baseline.storageUtilizationPct}%`,
      simText: `${result.simulated.storageUtilizationPct}%`,
      basePct: result.baseline.storageUtilizationPct,
      simPct: result.simulated.storageUtilizationPct,
      improved: result.simulated.storageUtilizationPct <= 85,
    },
    {
      label: 'Inventory Availability (%)',
      baseText: `${result.baseline.inventoryAvailabilityPct}%`,
      simText: `${result.simulated.inventoryAvailabilityPct}%`,
      basePct: result.baseline.inventoryAvailabilityPct,
      simPct: result.simulated.inventoryAvailabilityPct,
      improved: result.simulated.inventoryAvailabilityPct >= result.baseline.inventoryAvailabilityPct,
    },
    {
      label: 'Warehouse Efficiency Score (/100)',
      baseText: `${result.baseline.warehouseEfficiencyScore}/100`,
      simText: `${result.simulated.warehouseEfficiencyScore}/100`,
      basePct: result.baseline.warehouseEfficiencyScore,
      simPct: result.simulated.warehouseEfficiencyScore,
      improved: result.simulated.warehouseEfficiencyScore >= result.baseline.warehouseEfficiencyScore,
    },
  ];

  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <div
          key={r.label}
          className="p-3 rounded-xl border space-y-2"
          style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold" style={{ color: 'var(--text-primary)' }}>
              {r.label}
            </span>
            <span className="font-mono text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Baseline: {r.baseText} → Simulated:{' '}
              <strong className={r.improved ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                {r.simText}
              </strong>
            </span>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[10px]">
              <span className="w-16 shrink-0 font-semibold" style={{ color: 'var(--text-muted)' }}>
                Baseline
              </span>
              <div className="flex-1 h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div className="h-full rounded-full bg-slate-500" style={{ width: `${Math.max(4, Math.min(100, r.basePct))}%` }} />
              </div>
            </div>
            <div className="flex items-center gap-2 text-[10px]">
              <span className="w-16 shrink-0 font-semibold" style={{ color: 'var(--text-muted)' }}>
                Simulated
              </span>
              <div className="flex-1 h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full ${r.improved ? 'bg-emerald-500' : 'bg-rose-500'}`}
                  style={{ width: `${Math.max(4, Math.min(100, r.simPct))}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
