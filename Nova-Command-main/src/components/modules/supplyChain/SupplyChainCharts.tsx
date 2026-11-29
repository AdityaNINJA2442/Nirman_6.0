import React from 'react';
import { EvaluatedSupplier, ForecastPoint, SkuDemandForecast } from '../../../types';

interface DemandChartProps {
  historical: ForecastPoint[];
  future: ForecastPoint[];
  unit: string;
  isDark: boolean;
}

export const DemandForecastChart: React.FC<DemandChartProps> = ({
  historical,
  future,
  unit,
  isDark,
}) => {
  const combined = [
    ...historical.map((p) => ({ ...p, isFuture: false })),
    ...future.map((p) => ({ ...p, isFuture: true })),
  ];

  if (combined.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-xs" style={{ color: 'var(--text-muted)' }}>
        No forecast data available.
      </div>
    );
  }

  const width = 760;
  const height = 240;
  const padLeft = 46;
  const padRight = 20;
  const padTop = 20;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const allValues = combined.flatMap((p) => [
    p.actual ?? 0,
    p.predicted,
    p.upperBound,
    p.lowerBound,
  ]);
  const maxVal = Math.max(10, Math.ceil(Math.max(...allValues) * 1.15));
  const minVal = 0;

  const xAt = (idx: number) =>
    combined.length === 1
      ? padLeft + plotW / 2
      : padLeft + (idx / (combined.length - 1)) * plotW;

  const yAt = (val: number) =>
    padTop + plotH - ((val - minVal) / Math.max(1, maxVal - minVal)) * plotH;

  const predictedPath = combined
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xAt(idx).toFixed(1)} ${yAt(p.predicted).toFixed(1)}`)
    .join(' ');

  const actualPoints = combined
    .map((p, idx) => ({ p, idx }))
    .filter((entry) => entry.p.actual !== null);

  const actualPath = actualPoints
    .map(
      (entry, i) =>
        `${i === 0 ? 'M' : 'L'} ${xAt(entry.idx).toFixed(1)} ${yAt(entry.p.actual as number).toFixed(1)}`
    )
    .join(' ');

  // Confidence band polygon for future points (plus last historical anchor)
  const firstFutureIdx = combined.findIndex((p) => p.isFuture);
  const bandStartIdx = Math.max(0, firstFutureIdx > 0 ? firstFutureIdx - 1 : 0);
  const bandSlice = combined.slice(bandStartIdx);
  const bandPolygon =
    bandSlice.length > 1
      ? [
          ...bandSlice.map((p, i) => `${xAt(bandStartIdx + i).toFixed(1)},${yAt(p.upperBound).toFixed(1)}`),
          ...[...bandSlice]
            .reverse()
            .map((p, i) => `${xAt(bandStartIdx + (bandSlice.length - 1 - i)).toFixed(1)},${yAt(p.lowerBound).toFixed(1)}`),
        ].join(' ')
      : '';

  const gridTicks = [0, 0.25, 0.5, 0.75, 1];
  const gridStroke = isDark ? '#334155' : '#CBD5E1';
  const labelFill = isDark ? '#94A3B8' : '#334155';

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[540px] h-60">
        {/* Horizontal grid lines */}
        {gridTicks.map((t) => {
          const val = Math.round(minVal + t * (maxVal - minVal));
          const y = yAt(val);
          return (
            <g key={t}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke={gridStroke}
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <text x={padLeft - 8} y={y + 4} textAnchor="end" fontSize="10" fill={labelFill}>
                {val}
              </text>
            </g>
          );
        })}

        {/* Forecast horizon split line */}
        {firstFutureIdx > 0 && (
          <g>
            <line
              x1={xAt(firstFutureIdx - 0.5)}
              y1={padTop}
              x2={xAt(firstFutureIdx - 0.5)}
              y2={height - padBottom}
              stroke={isDark ? '#38BDF8' : '#1D4ED8'}
              strokeDasharray="4 4"
              strokeWidth="1.2"
              opacity="0.6"
            />
            <text
              x={xAt(firstFutureIdx - 0.5) + 6}
              y={padTop + 11}
              fontSize="9.5"
              fontWeight="700"
              fill={isDark ? '#38BDF8' : '#1D4ED8'}
            >
              AI FORECAST HORIZON →
            </text>
          </g>
        )}

        {/* 95% Confidence Band */}
        {bandPolygon && (
          <polygon
            points={bandPolygon}
            fill={isDark ? 'rgba(56, 189, 248, 0.14)' : 'rgba(29, 78, 216, 0.10)'}
          />
        )}

        {/* Predicted Line */}
        <path
          d={predictedPath}
          fill="none"
          stroke={isDark ? '#38BDF8' : '#1D4ED8'}
          strokeWidth="2.4"
          strokeDasharray="6 3"
        />

        {/* Actual Line */}
        {actualPath && (
          <path
            d={actualPath}
            fill="none"
            stroke={isDark ? '#34D399' : '#15803D'}
            strokeWidth="2.5"
          />
        )}

        {/* Data Points */}
        {combined.map((p, idx) => {
          const x = xAt(idx);
          const showLabel = combined.length <= 14 || idx % 2 === 0 || idx === combined.length - 1;
          return (
            <g key={`${p.period}-${idx}`}>
              <circle
                cx={x}
                cy={yAt(p.predicted)}
                r="3.2"
                fill={isDark ? '#38BDF8' : '#1D4ED8'}
              >
                <title>{`${p.period}: Predicted ${p.predicted} ${unit} (${p.lowerBound}–${p.upperBound})`}</title>
              </circle>
              {p.actual !== null && (
                <circle
                  cx={x}
                  cy={yAt(p.actual)}
                  r="3.6"
                  fill={isDark ? '#34D399' : '#15803D'}
                >
                  <title>{`${p.period}: Actual ${p.actual} ${unit}`}</title>
                </circle>
              )}
              {showLabel && (
                <text
                  x={x}
                  y={height - 14}
                  textAnchor="middle"
                  fontSize="9.5"
                  fill={labelFill}
                >
                  {p.period.replace(' 202', ' \'2')}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <div className="flex flex-wrap items-center gap-4 text-[11px] px-2 pt-1" style={{ color: 'var(--text-secondary)' }}>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-4 h-0.5 bg-emerald-600 dark:bg-emerald-400" />
          Actual Demand ({unit})
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-4 h-0.5 border-t-2 border-dashed border-blue-700 dark:border-sky-400" />
          AI Predicted Demand (Holt-Winters)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-2.5 rounded-xs bg-blue-600/15 dark:bg-sky-400/20 border border-blue-500/30" />
          95% Confidence Interval
        </span>
      </div>
    </div>
  );
};

export const SupplierRiskBars: React.FC<{ suppliers: EvaluatedSupplier[] }> = ({ suppliers }) => {
  const sorted = [...suppliers].sort((a, b) => b.riskScore - a.riskScore);

  return (
    <div className="space-y-2.5 text-xs">
      {sorted.map((s) => {
        const barColor =
          s.riskLevel === 'high'
            ? 'bg-rose-600 dark:bg-rose-500'
            : s.riskLevel === 'medium'
            ? 'bg-amber-500'
            : 'bg-emerald-600 dark:bg-emerald-500';
        const textColor =
          s.riskLevel === 'high'
            ? 'text-rose-700 dark:text-rose-400'
            : s.riskLevel === 'medium'
            ? 'text-amber-700 dark:text-amber-400'
            : 'text-emerald-700 dark:text-emerald-400';

        return (
          <div key={s.id} className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                {s.name}
                {s.isAlternative && (
                  <span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300">
                    Backup
                  </span>
                )}
              </span>
              <span className={`font-mono font-bold shrink-0 ${textColor}`}>
                {s.riskScore}/100 · {s.riskClassification}
              </span>
            </div>
            <div className="w-full h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--border)' }}>
              <div className={`h-full rounded-full transition-all duration-500 ${barColor}`} style={{ width: `${s.riskScore}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const StockCoverHorizonChart: React.FC<{ forecasts: SkuDemandForecast[] }> = ({ forecasts }) => {
  return (
    <div className="space-y-2.5 text-xs">
      {forecasts.slice(0, 6).map((fc) => {
        const ratio = Math.min(100, Math.round((fc.daysUntilStockout / Math.max(1, fc.leadTimeDays * 2)) * 100));
        const isDanger = fc.daysUntilStockout <= fc.leadTimeDays;

        return (
          <div key={fc.itemId} className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                {fc.itemId} · {fc.itemName}
              </span>
              <span
                className={`font-mono font-bold shrink-0 ${
                  isDanger ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {fc.daysUntilStockout}d cover / {fc.leadTimeDays}d lead
              </span>
            </div>
            <div className="w-full h-2 rounded-full overflow-hidden relative" style={{ backgroundColor: 'var(--border)' }}>
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  isDanger ? 'bg-rose-600 dark:bg-rose-500' : 'bg-blue-600 dark:bg-cyan-500'
                }`}
                style={{ width: `${ratio}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
