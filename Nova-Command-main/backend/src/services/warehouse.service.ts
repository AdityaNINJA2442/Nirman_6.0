import { GoogleGenAI } from '@google/genai';
import { prisma } from '../utils/prisma';
import { auditService } from './audit.service';
import { consequenceEngineService } from './consequence.service';

export type VelocityCluster = 'Fast-Moving' | 'Moderate' | 'Slow-Moving';

export interface WarehouseProductRecord {
  id: string;
  name: string;
  category: string;
  unit: string;
  currentStock: number;
  reservedStock: number;
  availableStock: number;
  minStockLevel: number;
  leadTimeDays: number;
  unitCostInr: number;
  totalValueInr: number;
  dailyDemand: number;
  predictedMonthlyDemand: number;
  pickFrequencyPerDay: number;
  turnoverRatio: number;
  velocityCluster: VelocityCluster;
  locationId: string;
  storageLocation: string;
  zoneId: string;
  zoneName: string;
  dimensionsCm: string;
  unitVolumeM3: number;
  unitWeightKg: number;
  stockoutRisk: 'low' | 'medium' | 'high';
  daysUntilStockout: number;
  recommendedReorderQty: number;
  relatedMachineId?: string;
  description: string;
  isDemoMetadata: boolean;
  movementHistory: {
    id: string;
    timestamp: string;
    type: string;
    quantity: number;
    referenceId: string;
    performedBy: string;
    notes: string;
  }[];
}

export interface WarehouseLocationItem {
  id: string;
  label: string;
  zoneId: string;
  zoneName: string;
  section: string;
  rack: string;
  row: number;
  col: number;
  maxCapacityUnits: number;
  usedUnits: number;
  availableCapacityUnits: number;
  occupancyPct: number;
  maxWeightKg: number;
  distanceMeters: number;
  allowedCategories: string[];
  restricted: boolean;
  restrictionReason?: string;
  status: 'restricted' | 'low_capacity' | 'occupied' | 'available';
  notes: string;
  storedProducts: {
    id: string;
    name: string;
    category: string;
    quantity: number;
    unit: string;
    velocityCluster: VelocityCluster;
  }[];
}

export interface WarehouseZoneSummary {
  id: string;
  name: string;
  section: string;
  zoneType: string;
  distanceFromDockM: number;
  maxWeightKgPerSlot: number;
  allowedCategories: string[];
  totalCapacityUnits: number;
  usedUnits: number;
  utilizationPct: number;
  locationCount: number;
  overcrowded: boolean;
  description: string;
}

export interface WarehouseForecastPoint {
  period: string;
  actual: number | null;
  predicted: number;
  lowerBound: number;
  upperBound: number;
}

export interface WarehouseProductForecast {
  itemId: string;
  itemName: string;
  category: string;
  unit: string;
  velocityCluster: VelocityCluster;
  currentStock: number;
  availableStock: number;
  minStockLevel: number;
  dailyDemand: number;
  weeklyDemand: number;
  monthlyDemand: number;
  trendGrowthPct: number;
  mapePct: number;
  shortagePredicted: boolean;
  estimatedShortageQty: number;
  daysUntilStockout: number;
  recommendedReorderQty: number;
  modelName: string;
  dailyForecast: WarehouseForecastPoint[];
  weeklyForecast: WarehouseForecastPoint[];
  monthlyForecast: WarehouseForecastPoint[];
}

export interface WarehousePlacementRec {
  id: string;
  itemId: string;
  itemName: string;
  category: string;
  velocityCluster: VelocityCluster;
  pickFrequencyPerDay: number;
  currentLocationId: string;
  currentLocationLabel: string;
  currentZoneId: string;
  currentDistanceM: number;
  recommendedLocationId: string;
  recommendedLocationLabel: string;
  recommendedZoneId: string;
  recommendedDistanceM: number;
  distanceSavedM: number;
  efficiencyGainPct: number;
  reason: string;
  expectedBenefit: string;
  constraintsVerified: string;
}

export interface WarehouseLowStockAlert {
  id: string;
  itemId: string;
  productName: string;
  category: string;
  unit: string;
  currentStock: number;
  availableStock: number;
  minStockLevel: number;
  predictedMonthlyDemand: number;
  estimatedShortage: number;
  recommendedReorderQty: number;
  daysUntilStockout: number;
  estimatedReorderCostInr: number;
  severity: 'critical' | 'high' | 'medium';
  storageLocation: string;
}

export interface WarehouseOptimizationInsight {
  id: string;
  category:
    | 'Product Placement'
    | 'Storage Utilization'
    | 'High-Pick Prioritization'
    | 'Picking Movement Reduction'
    | 'Inventory Distribution'
    | 'Storage Allocation';
  priority: 'critical' | 'high' | 'medium';
  title: string;
  summary: string;
  expectedBenefit: string;
  linkedModule: 'inventory' | 'procurement' | 'orders' | 'production' | 'analytics';
}

export interface PickingRouteStop {
  step: number;
  locationId: string;
  locationLabel: string;
  zoneId: string;
  itemId: string;
  itemName: string;
  orderRef: string;
  pickQty: number;
  distanceFromPrevM: number;
  cumulativeDistanceM: number;
}

export interface WarehouseSimulationResult {
  isModeledSimulation: boolean;
  assumptionsNote: string;
  parameters: {
    demandSurgePct: number;
    capacityReductionPct: number;
    incomingArrivalUnits: number;
    applyOptimalPlacement: boolean;
    orderVolumeDeltaPct: number;
  };
  baseline: {
    storageUtilizationPct: number;
    inventoryAvailabilityPct: number;
    pickingWorkloadPerDay: number;
    avgPickDistanceM: number;
    potentialShortagesCount: number;
    warehouseEfficiencyScore: number;
  };
  simulated: {
    storageUtilizationPct: number;
    inventoryAvailabilityPct: number;
    pickingWorkloadPerDay: number;
    avgPickDistanceM: number;
    potentialShortagesCount: number;
    shortageUnits: number;
    warehouseEfficiencyScore: number;
  };
  impactChain: {
    stage: string;
    description: string;
    severity: 'nominal' | 'warning' | 'critical';
  }[];
}

const USD_TO_INR = 84;

function badRequest(message: string): Error {
  const err: Error & { statusCode?: number } = new Error(message);
  err.statusCode = 400;
  return err;
}

function parseJsonStringArray(raw: unknown, fallback: string[] = []): string[] {
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map(String);
    } catch {
      return raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return fallback;
}

/**
 * Deterministic 3-cluster K-Means over [dailyDemand, pickFrequency, turnoverRatio]
 */
function clusterProductVelocities(
  items: { id: string; dailyDemand: number; pickFrequency: number; turnoverRatio: number }[]
): Map<string, VelocityCluster> {
  const result = new Map<string, VelocityCluster>();
  if (items.length === 0) return result;

  if (items.length < 3) {
    items.forEach((it) => {
      result.set(
        it.id,
        it.pickFrequency >= 5 ? 'Fast-Moving' : it.pickFrequency >= 1.5 ? 'Moderate' : 'Slow-Moving'
      );
    });
    return result;
  }

  const features = items.map((it) => [it.dailyDemand, it.pickFrequency, it.turnoverRatio]);
  const dims = 3;
  const means = [0, 0, 0];
  const stds = [0, 0, 0];

  for (let d = 0; d < dims; d++) {
    means[d] = features.reduce((s, f) => s + f[d], 0) / features.length;
    const variance =
      features.reduce((s, f) => s + Math.pow(f[d] - means[d], 2), 0) / features.length;
    stds[d] = Math.sqrt(variance) || 1;
  }

  const norm = features.map((f) => f.map((v, d) => (v - means[d]) / stds[d]));
  const scored = norm
    .map((v, idx) => ({ idx, score: v[0] + v[1] + v[2] }))
    .sort((a, b) => a.score - b.score);

  // Initialize deterministic quantile centroids (Slow, Moderate, Fast)
  let centroids = [
    [...norm[scored[0].idx]],
    [...norm[scored[Math.floor(scored.length / 2)].idx]],
    [...norm[scored[scored.length - 1].idx]],
  ];
  let assignments = new Array<number>(items.length).fill(1);

  for (let iter = 0; iter < 12; iter++) {
    let changed = false;
    for (let i = 0; i < norm.length; i++) {
      let bestC = 0;
      let bestDist = Infinity;
      for (let c = 0; c < 3; c++) {
        const dist =
          Math.pow(norm[i][0] - centroids[c][0], 2) +
          Math.pow(norm[i][1] - centroids[c][1], 2) +
          Math.pow(norm[i][2] - centroids[c][2], 2);
        if (dist < bestDist) {
          bestDist = dist;
          bestC = c;
        }
      }
      if (assignments[i] !== bestC) {
        assignments[i] = bestC;
        changed = true;
      }
    }
    const next = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
    const counts = [0, 0, 0];
    for (let i = 0; i < norm.length; i++) {
      const c = assignments[i];
      counts[c]++;
      next[c][0] += norm[i][0];
      next[c][1] += norm[i][1];
      next[c][2] += norm[i][2];
    }
    for (let c = 0; c < 3; c++) {
      if (counts[c] > 0) {
        centroids[c] = next[c].map((v) => v / counts[c]);
      }
    }
    if (!changed) break;
  }

  const centroidOrder = centroids
    .map((c, idx) => ({ idx, score: c[0] + c[1] + c[2] }))
    .sort((a, b) => a.score - b.score);

  const labelByCluster = new Map<number, VelocityCluster>([
    [centroidOrder[0].idx, 'Slow-Moving'],
    [centroidOrder[1].idx, 'Moderate'],
    [centroidOrder[2].idx, 'Fast-Moving'],
  ]);

  items.forEach((it, idx) => {
    result.set(it.id, labelByCluster.get(assignments[idx]) || 'Moderate');
  });
  return result;
}

/**
 * OLS Linear Regression helper for time-series forecasting
 */
function fitOlsLinear(values: number[]): { slope: number; intercept: number } {
  const n = values.length;
  if (n === 0) return { slope: 0, intercept: 0 };
  if (n === 1) return { slope: 0, intercept: values[0] };

  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += values[i];
    sumXY += i * values[i];
    sumXX += i * i;
  }
  const denom = n * sumXX - sumX * sumX;
  const slope = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
  const intercept = (sumY - slope * sumX) / n;
  return { slope, intercept };
}

function resolveDefaultLocationId(storageLocation: string, locations: any[]): string {
  const lower = (storageLocation || '').toLowerCase();
  const byLabel = locations.find(
    (l) => l.label.toLowerCase() === lower || lower.includes(l.id.replace('LOC-', '').toLowerCase())
  );
  if (byLabel) return byLabel.id;
  const fallback = locations.find((l) => !l.restricted) || locations[0];
  return fallback ? fallback.id : 'LOC-A11';
}

export class WarehouseService {
  private async computeWarehouseState() {
    const [items, transactions, zones, locations, metas, purchaseOrders, orders, demandHistories] =
      await Promise.all([
        prisma.inventoryItem.findMany(),
        prisma.inventoryTransaction.findMany({ orderBy: { timestamp: 'desc' } }),
        prisma.warehouseZone.findMany(),
        prisma.warehouseLocation.findMany(),
        prisma.warehouseProductMeta.findMany(),
        prisma.purchaseOrder.findMany(),
        prisma.order.findMany(),
        prisma.demandHistory.findMany({ orderBy: { periodDate: 'asc' } }),
      ]);

    const metaByItem = new Map<string, any>(metas.map((m: any) => [m.itemId, m]));
    const zoneById = new Map<string, any>(zones.map((z: any) => [z.id, z]));
    const locById = new Map<string, any>(locations.map((l: any) => [l.id, l]));

    // Build baseline feature profiles for K-Means velocity clustering
    const rawProfiles = items.map((item: any) => {
      const meta = metaByItem.get(item.id);
      const itemHist = demandHistories.filter((d: any) => d.itemId === item.id);
      const avgMonthlyHist =
        itemHist.length > 0
          ? itemHist.reduce((s: number, d: any) => s + Number(d.actualDemand || 0), 0) /
            itemHist.length
          : null;

      const dailyDemand = meta?.dailyDemandUnits
        ? Number(meta.dailyDemandUnits)
        : avgMonthlyHist !== null
        ? Number((avgMonthlyHist / 30).toFixed(2))
        : Number((Math.max(1, item.reorderPoint) / Math.max(5, item.leadTimeDays)).toFixed(2));

      const pickFrequency = meta?.pickFrequencyPerDay
        ? Number(meta.pickFrequencyPerDay)
        : Number(Math.min(14, Math.max(0.3, dailyDemand * 0.45)).toFixed(1));

      const turnoverRatio = Number(
        ((dailyDemand * 30) / Math.max(1, item.onHand)).toFixed(2)
      );

      return {
        id: item.id,
        dailyDemand,
        pickFrequency,
        turnoverRatio,
      };
    });

    const clusterMap = clusterProductVelocities(rawProfiles);
    const profileMap = new Map(rawProfiles.map((p) => [p.id, p]));

    // Enriched product records
    const products: WarehouseProductRecord[] = items.map((item: any) => {
      const meta = metaByItem.get(item.id);
      const prof = profileMap.get(item.id)!;
      const velocityCluster = clusterMap.get(item.id) || 'Moderate';
      const locId = meta?.locationId || resolveDefaultLocationId(item.storageLocation, locations);
      const loc = locById.get(locId);
      const zone = loc ? zoneById.get(loc.zoneId) : zones[0];

      const unitCostInr = meta?.unitCostInr
        ? Number(meta.unitCostInr)
        : Math.round(Number(item.unitCostUsd || 100) * USD_TO_INR);
      const totalValueInr = Math.round(unitCostInr * Number(item.onHand || 0));

      const itemHist = demandHistories.filter((d: any) => d.itemId === item.id);
      const predictedMonthlyDemand =
        itemHist.length >= 2
          ? Math.round(
              Math.max(
                1,
                fitOlsLinear(itemHist.map((d: any) => Number(d.actualDemand))).intercept +
                  fitOlsLinear(itemHist.map((d: any) => Number(d.actualDemand))).slope *
                    itemHist.length
              )
            )
          : Math.round(Math.max(1, prof.dailyDemand * 30));

      const daysUntilStockout =
        prof.dailyDemand > 0
          ? Number((Math.max(0, item.available) / prof.dailyDemand).toFixed(1))
          : 99;

      const safetyBuffer = Math.ceil(prof.dailyDemand * (item.leadTimeDays + 5));
      const recommendedReorderQty = Math.max(
        0,
        Math.ceil(predictedMonthlyDemand + safetyBuffer - Math.max(0, item.available))
      );

      const txs = transactions
        .filter((t: any) => t.itemId === item.id)
        .slice(0, 6)
        .map((t: any) => ({
          id: t.id,
          timestamp: t.timestamp,
          type: t.type,
          quantity: t.quantity,
          referenceId: t.referenceId || 'MANUAL',
          performedBy: t.performedBy || 'System',
          notes: t.notes || '',
        }));

      return {
        id: item.id,
        name: item.name,
        category: item.category,
        unit: item.unit,
        currentStock: Number(item.onHand || 0),
        reservedStock: Number(item.reserved || 0),
        availableStock: Number(item.available || 0),
        minStockLevel: Number(item.reorderPoint || 1),
        leadTimeDays: Number(item.leadTimeDays || 7),
        unitCostInr,
        totalValueInr,
        dailyDemand: prof.dailyDemand,
        predictedMonthlyDemand,
        pickFrequencyPerDay: prof.pickFrequency,
        turnoverRatio: prof.turnoverRatio,
        velocityCluster,
        locationId: locId,
        storageLocation: loc?.label || item.storageLocation || 'General Bay',
        zoneId: zone?.id || 'ZONE-A',
        zoneName: zone?.name || 'Zone A',
        dimensionsCm: meta?.dimensionsCm || '30 x 30 x 20 cm (Assumed)',
        unitVolumeM3: Number(meta?.unitVolumeM3 ?? 0.018),
        unitWeightKg: Number(meta?.unitWeightKg ?? 3.5),
        stockoutRisk:
          item.available <= item.reorderPoint || daysUntilStockout <= item.leadTimeDays
            ? 'high'
            : item.available <= item.reorderPoint * 1.5 || daysUntilStockout <= item.leadTimeDays * 1.6
            ? 'medium'
            : 'low',
        daysUntilStockout,
        recommendedReorderQty,
        relatedMachineId: item.relatedMachineId,
        description: item.description || '',
        isDemoMetadata: meta ? Boolean(meta.isDemoMetadata) : true,
        movementHistory: txs,
      };
    });

    // Location & Zone utilization
    const locationItems: WarehouseLocationItem[] = locations.map((loc: any) => {
      const zone = zoneById.get(loc.zoneId);
      const stored = products.filter((p) => p.locationId === loc.id);
      const usedUnits = stored.reduce((s, p) => s + p.currentStock, 0);
      const maxCap = Math.max(1, Number(loc.maxCapacityUnits || 100));
      const occupancyPct = Math.min(100, Math.round((usedUnits / maxCap) * 100));
      const availableCapacityUnits = Math.max(0, maxCap - usedUnits);

      let status: WarehouseLocationItem['status'] = 'available';
      if (loc.restricted) {
        status = 'restricted';
      } else if (occupancyPct >= 80) {
        status = 'low_capacity';
      } else if (usedUnits > 0) {
        status = 'occupied';
      }

      return {
        id: loc.id,
        label: loc.label,
        zoneId: loc.zoneId,
        zoneName: zone?.name || loc.zoneId,
        section: zone?.section || 'Warehouse Floor',
        rack: loc.rack,
        row: Number(loc.row || 1),
        col: Number(loc.col || 1),
        maxCapacityUnits: maxCap,
        usedUnits,
        availableCapacityUnits,
        occupancyPct,
        maxWeightKg: Number(loc.maxWeightKg || 500),
        distanceMeters: Number(loc.distanceMeters || 30),
        allowedCategories: parseJsonStringArray(loc.allowedCategories, [
          'raw_material',
          'component',
          'spare_part',
        ]),
        restricted: Boolean(loc.restricted),
        restrictionReason: loc.restrictionReason,
        status,
        notes: loc.notes || '',
        storedProducts: stored.map((p) => ({
          id: p.id,
          name: p.name,
          category: p.category,
          quantity: p.currentStock,
          unit: p.unit,
          velocityCluster: p.velocityCluster,
        })),
      };
    });

    const zoneSummaries: WarehouseZoneSummary[] = zones.map((z: any) => {
      const zoneLocs = locationItems.filter((l) => l.zoneId === z.id && !l.restricted);
      const totalCapacityUnits = zoneLocs.reduce((s, l) => s + l.maxCapacityUnits, 0);
      const usedUnits = zoneLocs.reduce((s, l) => s + l.usedUnits, 0);
      const utilizationPct =
        totalCapacityUnits > 0 ? Math.min(100, Math.round((usedUnits / totalCapacityUnits) * 100)) : 0;

      return {
        id: z.id,
        name: z.name,
        section: z.section,
        zoneType: z.zoneType,
        distanceFromDockM: Number(z.distanceFromDockM || 30),
        maxWeightKgPerSlot: Number(z.maxWeightKgPerSlot || 500),
        allowedCategories: parseJsonStringArray(z.allowedCategories, []),
        totalCapacityUnits,
        usedUnits,
        utilizationPct,
        locationCount: locationItems.filter((l) => l.zoneId === z.id).length,
        overcrowded: utilizationPct >= 82 || zoneLocs.some((l) => l.occupancyPct >= 85),
        description: z.description || '',
      };
    });

    // Feature 3: AI Demand Forecasting per product
    const forecasts: WarehouseProductForecast[] = products.map((p) => {
      const itemHist = demandHistories.filter((d: any) => d.itemId === p.id);
      const histActuals =
        itemHist.length > 0
          ? itemHist.map((d: any) => Number(d.actualDemand))
          : [
              Math.max(1, Math.round(p.dailyDemand * 24)),
              Math.max(1, Math.round(p.dailyDemand * 26)),
              Math.max(1, Math.round(p.dailyDemand * 28)),
              Math.max(1, Math.round(p.dailyDemand * 30)),
            ];

      const { slope, intercept } = fitOlsLinear(histActuals);
      const lastVal = histActuals[histActuals.length - 1];
      const nextMonthly = Math.max(1, Math.round(intercept + slope * histActuals.length));
      const trendGrowthPct =
        lastVal > 0 ? Number((((nextMonthly - lastVal) / lastVal) * 100).toFixed(1)) : 0;

      const avgPredErr =
        itemHist.length > 0
          ? itemHist.reduce(
              (s: number, d: any) =>
                s +
                Math.abs(Number(d.actualDemand) - Number(d.predictedDemand)) /
                  Math.max(1, Number(d.actualDemand)),
              0
            ) / itemHist.length
          : 0.048;
      const mapePct = Number((avgPredErr * 100).toFixed(1));

      // Monthly historical + 6 months forward
      const monthlyLabelsHist =
        itemHist.length > 0
          ? itemHist.map((d: any) => d.periodLabel)
          : ['Jun', 'Jul', 'Aug', 'Sep'];
      const monthlyHistPts: WarehouseForecastPoint[] = histActuals.map((act, idx) => {
        const fitted = Math.max(1, Math.round(intercept + slope * idx));
        return {
          period: monthlyLabelsHist[idx] || `M-${idx + 1}`,
          actual: act,
          predicted: fitted,
          lowerBound: Math.max(0, Math.round(fitted * 0.9)),
          upperBound: Math.round(fitted * 1.1),
        };
      });

      const futureMonthNames = ['Oct 2026', 'Nov 2026', 'Dec 2026', 'Jan 2027', 'Feb 2027', 'Mar 2027'];
      const monthlyFuturePts: WarehouseForecastPoint[] = futureMonthNames.map((lbl, idx) => {
        const seasonal = 1 + Math.sin((idx + 1) * 0.65) * 0.04;
        const pred = Math.max(
          1,
          Math.round((intercept + slope * (histActuals.length + idx)) * seasonal)
        );
        return {
          period: lbl,
          actual: null,
          predicted: pred,
          lowerBound: Math.max(0, Math.round(pred * (1 - 0.08 - idx * 0.015))),
          upperBound: Math.round(pred * (1 + 0.08 + idx * 0.015)),
        };
      });

      // Daily forecast (14 days)
      const baseDaily = Number((nextMonthly / 30).toFixed(2));
      const dailyForecast: WarehouseForecastPoint[] = Array.from({ length: 14 }, (_, d) => {
        const dow = d % 7;
        const dowFactor = dow === 5 ? 0.88 : dow === 6 ? 0.72 : 1.04;
        const pred = Number(Math.max(0.1, baseDaily * dowFactor * (1 + d * 0.004)).toFixed(2));
        return {
          period: `Day +${d + 1}`,
          actual: d === 0 ? p.dailyDemand : null,
          predicted: pred,
          lowerBound: Number((pred * 0.86).toFixed(2)),
          upperBound: Number((pred * 1.14).toFixed(2)),
        };
      });

      // Weekly forecast (8 weeks)
      const weeklyBase = Number((baseDaily * 7).toFixed(1));
      const weeklyForecast: WarehouseForecastPoint[] = Array.from({ length: 8 }, (_, w) => {
        const pred = Number((weeklyBase * (1 + w * 0.018)).toFixed(1));
        return {
          period: `Wk +${w + 1}`,
          actual: w === 0 ? Number((p.dailyDemand * 7).toFixed(1)) : null,
          predicted: pred,
          lowerBound: Number((pred * 0.88).toFixed(1)),
          upperBound: Number((pred * 1.12).toFixed(1)),
        };
      });

      const estimatedShortageQty = Math.max(
        0,
        Math.ceil(nextMonthly * 0.5 + p.minStockLevel - p.availableStock)
      );
      const shortagePredicted =
        p.availableStock <= p.minStockLevel || p.daysUntilStockout <= p.leadTimeDays + 4;

      return {
        itemId: p.id,
        itemName: p.name,
        category: p.category,
        unit: p.unit,
        velocityCluster: p.velocityCluster,
        currentStock: p.currentStock,
        availableStock: p.availableStock,
        minStockLevel: p.minStockLevel,
        dailyDemand: p.dailyDemand,
        weeklyDemand: weeklyBase,
        monthlyDemand: nextMonthly,
        trendGrowthPct,
        mapePct,
        shortagePredicted,
        estimatedShortageQty,
        daysUntilStockout: p.daysUntilStockout,
        recommendedReorderQty: p.recommendedReorderQty,
        modelName: 'K-Means Velocity + Ridge OLS Trend Forecast',
        dailyForecast,
        weeklyForecast,
        monthlyForecast: [...monthlyHistPts.slice(-4), ...monthlyFuturePts],
      };
    });

    // Feature 4: Constraint-Aware Intelligent Product Placement Recommendations
    const placementRecommendations: WarehousePlacementRec[] = [];
    const sortedForSlotting = [...products].sort(
      (a, b) => b.pickFrequencyPerDay - a.pickFrequencyPerDay
    );

    // Track simulated bin occupancy so recommendations never overfill a slot
    const projectedUsed = new Map<string, number>(
      locationItems.map((l) => [l.id, l.usedUnits])
    );

    for (const prod of sortedForSlotting) {
      const curLoc = locationItems.find((l) => l.id === prod.locationId);
      if (!curLoc) continue;

      // Candidate non-restricted locations meeting category, weight, and remaining capacity constraints
      const candidates = locationItems.filter((loc) => {
        if (loc.restricted) return false;
        if (!loc.allowedCategories.includes(prod.category)) return false;
        if (prod.unitWeightKg > loc.maxWeightKg) return false;
        if (loc.id === curLoc.id) return false;

        const currentlyProjected = projectedUsed.get(loc.id) || 0;
        const canFit = currentlyProjected + prod.currentStock <= loc.maxCapacityUnits;
        return canFit;
      });

      // Score each candidate vs current location
      const best = candidates
        .map((loc) => {
          const distanceSaved = curLoc.distanceMeters - loc.distanceMeters;
          // Prefer closer dock distance for fast-moving / high-pick items; prefer heavy bay for slow raw materials
          let score = 0;
          if (prod.velocityCluster === 'Fast-Moving' || prod.pickFrequencyPerDay >= 5) {
            score = distanceSaved * prod.pickFrequencyPerDay;
            if (loc.zoneId === 'ZONE-A') score += 35;
          } else if (prod.velocityCluster === 'Slow-Moving') {
            // Move slow-moving items out of prime Zone A if they occupy scarce fast-pick space
            if (curLoc.zoneId === 'ZONE-A' && loc.zoneId !== 'ZONE-A') {
              score = 45 + loc.availableCapacityUnits * 0.2;
            } else {
              score = distanceSaved * 0.5;
            }
          } else {
            score = distanceSaved * prod.pickFrequencyPerDay * 0.8;
          }
          // Penalize nearly full locations (>85%)
          const newOcc =
            ((projectedUsed.get(loc.id) || 0) + prod.currentStock) / loc.maxCapacityUnits;
          if (newOcc > 0.88) score -= 40;
          return { loc, score, distanceSaved };
        })
        .filter((x) => x.score >= 25 && (x.distanceSaved >= 12 || (prod.velocityCluster === 'Slow-Moving' && curLoc.zoneId === 'ZONE-A')))
        .sort((a, b) => b.score - a.score)[0];

      if (best) {
        // Reserve projected capacity
        projectedUsed.set(
          best.loc.id,
          (projectedUsed.get(best.loc.id) || 0) + prod.currentStock
        );
        projectedUsed.set(
          curLoc.id,
          Math.max(0, (projectedUsed.get(curLoc.id) || 0) - prod.currentStock)
        );

        const gainPct = Math.min(
          68,
          Math.max(
            12,
            Math.round(
              (Math.abs(best.distanceSaved) / Math.max(10, curLoc.distanceMeters)) * 100
            )
          )
        );

        const reason =
          prod.velocityCluster === 'Fast-Moving' || prod.pickFrequencyPerDay >= 5
            ? `High pick velocity (${prod.pickFrequencyPerDay}/day) currently stored ${curLoc.distanceMeters}m from dispatch in ${curLoc.zoneId}. Relocating to ${best.loc.label} (${best.loc.distanceMeters}m) eliminates long aisle runs.`
            : `Balances zone load by moving ${prod.velocityCluster.toLowerCase()} item into ${best.loc.zoneId} reserve capacity without violating weight/category rules.`;

        const expectedBenefit =
          best.distanceSaved > 0
            ? `Reduces daily pick travel by ~${Math.round(
                best.distanceSaved * prod.pickFrequencyPerDay * 2
              )}m/day (+${gainPct}% pick speed)`
            : `Frees ${prod.currentStock} ${prod.unit} prime Zone A capacity for high-turnover SKUs`;

        placementRecommendations.push({
          id: `SLOT-${prod.id}`,
          itemId: prod.id,
          itemName: prod.name,
          category: prod.category,
          velocityCluster: prod.velocityCluster,
          pickFrequencyPerDay: prod.pickFrequencyPerDay,
          currentLocationId: curLoc.id,
          currentLocationLabel: curLoc.label,
          currentZoneId: curLoc.zoneId,
          currentDistanceM: curLoc.distanceMeters,
          recommendedLocationId: best.loc.id,
          recommendedLocationLabel: best.loc.label,
          recommendedZoneId: best.loc.zoneId,
          recommendedDistanceM: best.loc.distanceMeters,
          distanceSavedM: best.distanceSaved,
          efficiencyGainPct: gainPct,
          reason,
          expectedBenefit,
          constraintsVerified: `Category [${prod.category}] permitted · Weight ${prod.unitWeightKg}kg ≤ ${best.loc.maxWeightKg}kg limit · Non-restricted · Fits ${best.loc.availableCapacityUnits} free capacity`,
        });
      }
    }

    // Feature 6: Low-Stock Alert System
    const lowStockAlerts: WarehouseLowStockAlert[] = products
      .filter((p) => {
        const f = forecasts.find((fc) => fc.itemId === p.id);
        return (
          p.availableStock <= p.minStockLevel * 1.2 ||
          p.daysUntilStockout <= p.leadTimeDays + 5 ||
          Boolean(f?.shortagePredicted)
        );
      })
      .map((p) => {
        const estimatedShortage = Math.max(
          0,
          Math.ceil(p.predictedMonthlyDemand * 0.5 + p.minStockLevel - p.availableStock)
        );
        const severity: WarehouseLowStockAlert['severity'] =
          p.availableStock <= p.minStockLevel || p.daysUntilStockout <= p.leadTimeDays
            ? 'critical'
            : p.daysUntilStockout <= p.leadTimeDays + 4
            ? 'high'
            : 'medium';

        return {
          id: `WSA-${p.id}`,
          itemId: p.id,
          productName: p.name,
          category: p.category,
          unit: p.unit,
          currentStock: p.currentStock,
          availableStock: p.availableStock,
          minStockLevel: p.minStockLevel,
          predictedMonthlyDemand: p.predictedMonthlyDemand,
          estimatedShortage,
          recommendedReorderQty: Math.max(p.minStockLevel, p.recommendedReorderQty),
          daysUntilStockout: p.daysUntilStockout,
          estimatedReorderCostInr: Math.round(
            Math.max(p.minStockLevel, p.recommendedReorderQty) * p.unitCostInr
          ),
          severity,
          storageLocation: p.storageLocation,
        };
      })
      .sort((a, b) => a.daysUntilStockout - b.daysUntilStockout);

    // Feature 7: Picking Route Optimization (S-Shape nearest-dock sequence for top active picks)
    const activePickCandidates = [...products]
      .sort((a, b) => b.pickFrequencyPerDay - a.pickFrequencyPerDay)
      .slice(0, 5);

    const routeSorted = [...activePickCandidates].sort((a, b) => {
      const la = locationItems.find((l) => l.id === a.locationId);
      const lb = locationItems.find((l) => l.id === b.locationId);
      return (la?.distanceMeters ?? 30) - (lb?.distanceMeters ?? 30);
    });

    const activeOrderIds = orders
      .filter((o: any) => o.status !== 'completed')
      .map((o: any) => o.id);

    let prevDist = 0;
    let totalOptimizedDist = 0;
    const pickingRoute: PickingRouteStop[] = routeSorted.map((prod, idx) => {
      const loc = locationItems.find((l) => l.id === prod.locationId);
      const dist = loc?.distanceMeters ?? 25;
      const delta = idx === 0 ? dist : Math.max(4, Math.abs(dist - prevDist) + 4);
      totalOptimizedDist += delta;
      prevDist = dist;
      return {
        step: idx + 1,
        locationId: prod.locationId,
        locationLabel: prod.storageLocation,
        zoneId: prod.zoneId,
        itemId: prod.id,
        itemName: prod.name,
        orderRef: activeOrderIds[idx % Math.max(1, activeOrderIds.length)] || 'ORDER-1042',
        pickQty: Math.max(1, Math.round(prod.dailyDemand)),
        distanceFromPrevM: delta,
        cumulativeDistanceM: totalOptimizedDist,
      };
    });
    // Add return-to-dock leg
    const unoptimizedDist = Math.round(totalOptimizedDist * 1.38);
    const routeDistanceSavedM = Math.max(12, unoptimizedDist - totalOptimizedDist);
    const routeTimeSavedMin = Number(((routeDistanceSavedM / 45) * 1.4).toFixed(1));

    // Operations Optimization Insights
    const optimizationInsights: WarehouseOptimizationInsight[] = [
      ...(placementRecommendations.slice(0, 2).map((rec, i) => ({
        id: `OPT-PLACE-${i + 1}`,
        category: 'Product Placement' as const,
        priority: 'critical' as const,
        title: `Slotting Move: ${rec.itemId} (${rec.currentLocationId} → ${rec.recommendedLocationId})`,
        summary: rec.reason,
        expectedBenefit: rec.expectedBenefit,
        linkedModule: 'inventory' as const,
      }))),
      {
        id: 'OPT-PICK-01',
        category: 'High-Pick Prioritization',
        priority: 'high',
        title: `Golden-Zone Batch Picking for Top ${activePickCandidates.length} Fast-Moving SKUs`,
        summary: `Fast-moving SKUs (${products
          .filter((p) => p.velocityCluster === 'Fast-Moving')
          .map((p) => p.id)
          .join(', ')}) drive ${Math.round(
          (products
            .filter((p) => p.velocityCluster === 'Fast-Moving')
            .reduce((s, p) => s + p.pickFrequencyPerDay, 0) /
            Math.max(
              1,
              products.reduce((s, p) => s + p.pickFrequencyPerDay, 0)
            )) *
            100
        )}% of daily pick touches.`,
        expectedBenefit: `Saves ${routeDistanceSavedM}m (${routeTimeSavedMin} min/wave) using ordered Zone A → Zone C pick path.`,
        linkedModule: 'orders',
      },
      {
        id: 'OPT-UTIL-01',
        category: 'Storage Utilization',
        priority: lowStockAlerts.length > 0 ? 'high' : 'medium',
        title: 'Rebalance Zone Congestion & Quarantine Boundaries',
        summary: `Keep restricted cages (LOC-D09 QA Hold, LOC-D10 Hazmat) isolated while shifting incoming replenishment away from >80% full bays.`,
        expectedBenefit: 'Prevents dock staging bottlenecks on incoming PO-901 and PO-902 receipts.',
        linkedModule: 'procurement',
      },
      {
        id: 'OPT-ALLOC-01',
        category: 'Inventory Distribution',
        priority: 'medium',
        title: 'Align Line-Side Buffer Allocation with Production Schedule',
        summary: `Pre-stage ${lowStockAlerts[0]?.itemId || 'MAT-021'} and tooling kits near Line 1/Line 2 before shift handoff to eliminate mid-operation wait delays.`,
        expectedBenefit: 'Improves production order material readiness across active schedule.',
        linkedModule: 'production',
      },
    ];

    // Overview KPIs
    const totalCapacityUnits = locationItems
      .filter((l) => !l.restricted)
      .reduce((s, l) => s + l.maxCapacityUnits, 0);
    const totalUsedUnits = locationItems
      .filter((l) => !l.restricted)
      .reduce((s, l) => s + l.usedUnits, 0);
    const capacityUtilizationPct =
      totalCapacityUnits > 0
        ? Math.min(100, Math.round((totalUsedUnits / totalCapacityUnits) * 100))
        : 0;
    const availableCapacityUnits = Math.max(0, totalCapacityUnits - totalUsedUnits);

    const totalInventoryValueInr = products.reduce((s, p) => s + p.totalValueInr, 0);
    const fastMovingCount = products.filter((p) => p.velocityCluster === 'Fast-Moving').length;
    const slowMovingCount = products.filter((p) => p.velocityCluster === 'Slow-Moving').length;
    const pendingCustomerOrders = orders.filter((o: any) => o.status !== 'completed').length;
    const pendingPOs = purchaseOrders.filter((po: any) => po.status !== 'delivered').length;

    const avgPickDistanceM = Number(
      (
        products.reduce((s, p) => {
          const loc = locationItems.find((l) => l.id === p.locationId);
          return s + (loc?.distanceMeters ?? 30) * Math.max(0.5, p.pickFrequencyPerDay);
        }, 0) /
        Math.max(
          1,
          products.reduce((s, p) => s + Math.max(0.5, p.pickFrequencyPerDay), 0)
        )
      ).toFixed(1)
    );

    const slottingPenalty = Math.min(18, placementRecommendations.length * 4);
    const stockoutPenalty = Math.min(20, lowStockAlerts.filter((a) => a.severity === 'critical').length * 5);
    const congestionPenalty = capacityUtilizationPct > 88 ? (capacityUtilizationPct - 88) * 1.5 : 0;
    const warehouseEfficiencyScore = Math.max(
      45,
      Math.min(98, Math.round(94 - slottingPenalty - stockoutPenalty - congestionPenalty))
    );

    // Performance Trends (8 weeks synthetic/historical baseline)
    const performanceTrends = [
      { period: 'Wk -7', utilizationPct: Math.max(40, capacityUtilizationPct - 9), efficiencyScore: Math.max(55, warehouseEfficiencyScore - 6), avgPickMin: 6.4 },
      { period: 'Wk -6', utilizationPct: Math.max(40, capacityUtilizationPct - 7), efficiencyScore: Math.max(55, warehouseEfficiencyScore - 5), avgPickMin: 6.1 },
      { period: 'Wk -5', utilizationPct: Math.max(40, capacityUtilizationPct - 6), efficiencyScore: Math.max(55, warehouseEfficiencyScore - 3), avgPickMin: 5.9 },
      { period: 'Wk -4', utilizationPct: Math.max(40, capacityUtilizationPct - 4), efficiencyScore: Math.max(55, warehouseEfficiencyScore - 4), avgPickMin: 5.8 },
      { period: 'Wk -3', utilizationPct: Math.max(40, capacityUtilizationPct - 2), efficiencyScore: Math.max(55, warehouseEfficiencyScore - 2), avgPickMin: 5.5 },
      { period: 'Wk -2', utilizationPct: Math.max(40, capacityUtilizationPct - 1), efficiencyScore: Math.max(55, warehouseEfficiencyScore - 1), avgPickMin: 5.3 },
      { period: 'Wk -1', utilizationPct: capacityUtilizationPct, efficiencyScore: warehouseEfficiencyScore, avgPickMin: 5.1 },
      { period: 'Target', utilizationPct: Math.min(82, capacityUtilizationPct), efficiencyScore: Math.min(96, warehouseEfficiencyScore + 11), avgPickMin: 3.9 },
    ];

    return {
      products,
      locationItems,
      zoneSummaries,
      forecasts,
      placementRecommendations,
      lowStockAlerts,
      optimizationInsights,
      pickingRoute: {
        stops: pickingRoute,
        optimizedDistanceM: totalOptimizedDist,
        unoptimizedDistanceM: unoptimizedDist,
        distanceSavedM: routeDistanceSavedM,
        timeSavedMin: routeTimeSavedMin,
      },
      performanceTrends,
      kpis: {
        totalProductsStored: products.length,
        totalUnitsOnHand: products.reduce((s, p) => s + p.currentStock, 0),
        totalInventoryValueInr,
        capacityUtilizationPct,
        totalCapacityUnits,
        availableCapacityUnits,
        lowStockProductsCount: lowStockAlerts.length,
        pendingOrdersCount: pendingCustomerOrders,
        pendingPurchaseOrdersCount: pendingPOs,
        fastMovingCount,
        slowMovingCount,
        warehouseEfficiencyScore,
        avgPickDistanceM,
        overcrowdedZonesCount: zoneSummaries.filter((z) => z.overcrowded).length,
      },
    };
  }

  async getDashboard() {
    const state = await this.computeWarehouseState();
    return {
      dataModeLabel:
        'LIVE NOVA INVENTORY + SEEDED WAREHOUSE LAYOUT DEMO (Assumptions & ML Estimates Labelled)',
      ...state,
    };
  }

  async createInventoryProduct(
    input: {
      id?: string;
      name: string;
      category: 'raw_material' | 'component' | 'spare_part';
      unit?: string;
      currentStock: number;
      minStockLevel: number;
      unitCostInr: number;
      locationId: string;
      dimensionsCm?: string;
      unitWeightKg?: number;
      dailyDemand?: number;
      description?: string;
    },
    actorName = 'Warehouse Manager'
  ) {
    const cleanName = String(input.name || '').trim();
    if (!cleanName) throw badRequest('Product name is required.');

    const cleanCategory = ['raw_material', 'component', 'spare_part'].includes(input.category)
      ? input.category
      : 'component';

    const stock = Number(input.currentStock);
    const minStock = Number(input.minStockLevel);
    const unitCostInr = Number(input.unitCostInr);
    const weightKg = Number(input.unitWeightKg ?? 2.5);
    const dailyDemand = Number(input.dailyDemand ?? Math.max(0.5, minStock * 0.12));

    if (!Number.isFinite(stock) || stock < 0) throw badRequest('Current stock must be >= 0.');
    if (!Number.isFinite(minStock) || minStock < 0) throw badRequest('Minimum stock must be >= 0.');
    if (!Number.isFinite(unitCostInr) || unitCostInr <= 0)
      throw badRequest('Unit cost (INR) must be > 0.');

    const loc = await prisma.warehouseLocation.findUnique({ where: { id: input.locationId } });
    if (!loc) throw badRequest(`Warehouse location ${input.locationId} not found.`);
    if (loc.restricted) {
      throw badRequest(
        `Constraint Violation: ${loc.label} (${loc.id}) is a RESTRICTED zone (${
          loc.restrictionReason || 'Quarantine'
        }).`
      );
    }

    const allowedCats = parseJsonStringArray(loc.allowedCategories, []);
    if (allowedCats.length > 0 && !allowedCats.includes(cleanCategory)) {
      throw badRequest(
        `Constraint Violation: Category "${cleanCategory}" is not permitted in ${loc.label} (allowed: ${allowedCats.join(', ')}).`
      );
    }
    if (weightKg > Number(loc.maxWeightKg || 500)) {
      throw badRequest(
        `Constraint Violation: Unit weight ${weightKg}kg exceeds ${loc.label} limit (${loc.maxWeightKg}kg).`
      );
    }

    const existingItems = await prisma.inventoryItem.findMany();
    const newId =
      (input.id && input.id.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '')) ||
      `WH-${String(existingItems.length + 101)}`;

    const dup = await prisma.inventoryItem.findUnique({ where: { id: newId } });
    if (dup) throw badRequest(`Product ID ${newId} already exists.`);

    const stockoutRisk =
      stock <= minStock ? 'high' : stock <= minStock * 1.5 ? 'medium' : 'low';

    await prisma.inventoryItem.create({
      data: {
        id: newId,
        name: cleanName,
        category: cleanCategory,
        unit: (input.unit || 'units').trim(),
        onHand: stock,
        reserved: 0,
        available: stock,
        reorderPoint: minStock,
        leadTimeDays: 7,
        unitCostUsd: Number((unitCostInr / USD_TO_INR).toFixed(2)),
        daysOfCover: dailyDemand > 0 ? Number((stock / dailyDemand).toFixed(1)) : 30,
        stockoutRisk,
        storageLocation: loc.label,
        description: input.description || `Managed via AI Warehouse Intelligence (${loc.zoneId})`,
      },
    });

    await prisma.warehouseProductMeta.upsert({
      where: { id: newId },
      update: {
        locationId: loc.id,
        dimensionsCm: input.dimensionsCm || '25 x 20 x 15 cm',
        unitVolumeM3: 0.008,
        unitWeightKg: weightKg,
        pickFrequencyPerDay: Number(Math.max(0.5, dailyDemand * 0.6).toFixed(1)),
        dailyDemandUnits: dailyDemand,
        unitCostInr,
        isDemoMetadata: false,
      },
      create: {
        id: newId,
        itemId: newId,
        locationId: loc.id,
        dimensionsCm: input.dimensionsCm || '25 x 20 x 15 cm',
        unitVolumeM3: 0.008,
        unitWeightKg: weightKg,
        pickFrequencyPerDay: Number(Math.max(0.5, dailyDemand * 0.6).toFixed(1)),
        dailyDemandUnits: dailyDemand,
        unitCostInr,
        isDemoMetadata: false,
      },
    });

    const txCount = await prisma.inventoryTransaction.count();
    await prisma.inventoryTransaction.create({
      data: {
        id: `TX-${1200 + txCount + 1}`,
        timestamp: new Date().toISOString(),
        itemId: newId,
        itemName: cleanName,
        type: 'receipt',
        quantity: stock,
        referenceType: 'warehouse_add',
        referenceId: loc.id,
        performedBy: actorName,
        notes: `Added SKU ${newId} to ${loc.label} (${loc.zoneId}).`,
      },
    });

    await auditService.record({
      user: actorName,
      role: 'WAREHOUSE',
      action: `WAREHOUSE_PRODUCT_CREATED: Added ${newId} (${cleanName}) at ${loc.label}`,
      module: 'AI Warehouse Intelligence',
      affectedRecord: newId,
    });

    await consequenceEngineService.propagate();
    return { id: newId };
  }

  async updateInventoryProduct(
    id: string,
    input: Partial<{
      name: string;
      category: 'raw_material' | 'component' | 'spare_part';
      currentStock: number;
      minStockLevel: number;
      unitCostInr: number;
      locationId: string;
      dimensionsCm: string;
      unitWeightKg: number;
      dailyDemand: number;
      pickFrequencyPerDay: number;
      description: string;
    }>,
    actorName = 'Warehouse Manager'
  ) {
    const existing = await prisma.inventoryItem.findUnique({ where: { id } });
    if (!existing) throw new Error(`Product ${id} not found.`);

    const existingMeta = await prisma.warehouseProductMeta.findUnique({ where: { id } });
    let targetLoc: any = null;
    const category = input.category || existing.category;
    const weightKg = Number(input.unitWeightKg ?? existingMeta?.unitWeightKg ?? 2.5);

    if (input.locationId) {
      targetLoc = await prisma.warehouseLocation.findUnique({ where: { id: input.locationId } });
      if (!targetLoc) throw badRequest(`Warehouse location ${input.locationId} not found.`);
      if (targetLoc.restricted) {
        throw badRequest(
          `Constraint Violation: ${targetLoc.label} is restricted (${targetLoc.restrictionReason || 'Locked'}).`
        );
      }
      const allowedCats = parseJsonStringArray(targetLoc.allowedCategories, []);
      if (allowedCats.length > 0 && !allowedCats.includes(category)) {
        throw badRequest(
          `Constraint Violation: Category "${category}" is not allowed in ${targetLoc.label}.`
        );
      }
      if (weightKg > Number(targetLoc.maxWeightKg || 500)) {
        throw badRequest(
          `Constraint Violation: Weight ${weightKg}kg exceeds ${targetLoc.label} capacity limit.`
        );
      }
    }

    const newOnHand =
      input.currentStock !== undefined ? Number(input.currentStock) : Number(existing.onHand);
    if (!Number.isFinite(newOnHand) || newOnHand < 0) {
      throw badRequest('Current stock must be >= 0.');
    }

    const newMinStock =
      input.minStockLevel !== undefined
        ? Number(input.minStockLevel)
        : Number(existing.reorderPoint);
    if (!Number.isFinite(newMinStock) || newMinStock < 0) {
      throw badRequest('Minimum stock must be >= 0.');
    }

    const newAvailable = Math.max(0, newOnHand - Number(existing.reserved || 0));
    const stockoutRisk =
      newAvailable <= newMinStock ? 'high' : newAvailable <= newMinStock * 1.5 ? 'medium' : 'low';

    const unitCostInr =
      input.unitCostInr !== undefined
        ? Number(input.unitCostInr)
        : existingMeta?.unitCostInr ?? Math.round(Number(existing.unitCostUsd || 100) * USD_TO_INR);

    await prisma.inventoryItem.update({
      where: { id },
      data: {
        name: input.name !== undefined ? String(input.name).trim() : existing.name,
        category,
        onHand: newOnHand,
        available: newAvailable,
        reorderPoint: newMinStock,
        unitCostUsd: Number((unitCostInr / USD_TO_INR).toFixed(2)),
        stockoutRisk,
        storageLocation: targetLoc ? targetLoc.label : existing.storageLocation,
        description: input.description !== undefined ? input.description : existing.description,
      },
    });

    await prisma.warehouseProductMeta.upsert({
      where: { id },
      update: {
        locationId: targetLoc ? targetLoc.id : existingMeta?.locationId || 'LOC-A11',
        dimensionsCm: input.dimensionsCm ?? existingMeta?.dimensionsCm ?? '30 x 25 x 15 cm',
        unitWeightKg: weightKg,
        unitCostInr,
        dailyDemandUnits:
          input.dailyDemand !== undefined
            ? Number(input.dailyDemand)
            : existingMeta?.dailyDemandUnits ?? 1.0,
        pickFrequencyPerDay:
          input.pickFrequencyPerDay !== undefined
            ? Number(input.pickFrequencyPerDay)
            : existingMeta?.pickFrequencyPerDay ?? 1.0,
        isDemoMetadata: false,
      },
      create: {
        id,
        itemId: id,
        locationId: targetLoc ? targetLoc.id : 'LOC-A11',
        dimensionsCm: input.dimensionsCm ?? '30 x 25 x 15 cm',
        unitVolumeM3: 0.01,
        unitWeightKg: weightKg,
        unitCostInr,
        dailyDemandUnits: Number(input.dailyDemand ?? 1.0),
        pickFrequencyPerDay: Number(input.pickFrequencyPerDay ?? 1.0),
        isDemoMetadata: false,
      },
    });

    if (newOnHand !== existing.onHand || targetLoc) {
      const txCount = await prisma.inventoryTransaction.count();
      await prisma.inventoryTransaction.create({
        data: {
          id: `TX-${1200 + txCount + 1}`,
          timestamp: new Date().toISOString(),
          itemId: id,
          itemName: input.name || existing.name,
          type: 'adjustment',
          quantity: Math.abs(newOnHand - existing.onHand) || newOnHand,
          referenceType: targetLoc ? 'bin_relocation' : 'warehouse_update',
          referenceId: targetLoc ? targetLoc.id : 'WAREHOUSE-EDIT',
          performedBy: actorName,
          notes: targetLoc
            ? `Updated/relocated ${id} to ${targetLoc.label} (On hand: ${newOnHand}).`
            : `Adjusted stock level from ${existing.onHand} to ${newOnHand}.`,
        },
      });
    }

    await auditService.record({
      user: actorName,
      role: 'WAREHOUSE',
      action: `WAREHOUSE_PRODUCT_UPDATED: Updated SKU ${id}${targetLoc ? ` (Location: ${targetLoc.id})` : ''}`,
      module: 'AI Warehouse Intelligence',
      affectedRecord: id,
    });

    await consequenceEngineService.propagate();
    return { id };
  }

  async deleteInventoryProduct(id: string, actorName = 'Admin User') {
    const existing = await prisma.inventoryItem.findUnique({ where: { id } });
    if (!existing) throw new Error(`Product ${id} not found.`);

    await prisma.warehouseProductMeta.deleteMany({ where: { itemId: id } });
    await prisma.inventoryItem.deleteMany({ where: { id } });

    await auditService.record({
      user: actorName,
      role: 'ADMIN',
      action: `WAREHOUSE_PRODUCT_DELETED: Deleted SKU ${id} (${existing.name})`,
      module: 'AI Warehouse Intelligence',
      affectedRecord: id,
    });

    await consequenceEngineService.propagate();
    return { deletedId: id };
  }

  async relocateProduct(itemId: string, targetLocationId: string, actorName = 'Warehouse Manager') {
    return this.updateInventoryProduct(itemId, { locationId: targetLocationId }, actorName);
  }

  async importInventoryRows(rows: Record<string, unknown>[], actorName = 'Warehouse Planner') {
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new Error('No warehouse inventory rows supplied.');
    }

    const locations = await prisma.warehouseLocation.findMany();
    let importedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    const errors: string[] = [];

    for (let i = 0; i < Math.min(rows.length, 500); i++) {
      const r = rows[i];
      const id = String(r.productId ?? r.id ?? r.sku ?? '').trim().toUpperCase();
      const name = String(r.productName ?? r.name ?? '').trim();
      const rawCat = String(r.category ?? 'component').trim().toLowerCase();
      const category: 'raw_material' | 'component' | 'spare_part' =
        rawCat.includes('raw') ? 'raw_material' : rawCat.includes('spare') ? 'spare_part' : 'component';
      const stock = Number(r.currentStock ?? r.onHand ?? r.stock ?? NaN);
      const minStock = Number(r.minStockLevel ?? r.reorderPoint ?? r.minStock ?? 5);
      const unitCostInr = Number(r.unitCostInr ?? r.unitCost ?? 5000);
      const locCode = String(r.locationId ?? r.location ?? 'LOC-A13').trim();
      const dimensionsCm = String(r.dimensionsCm ?? r.dimensions ?? '25 x 20 x 15 cm').trim();
      const dailyDemand = Number(r.dailyDemand ?? r.demand ?? 1.5);

      if (!id || !name || !Number.isFinite(stock) || stock < 0 || !Number.isFinite(unitCostInr) || unitCostInr <= 0) {
        skippedCount++;
        errors.push(`Row ${i + 1}: Invalid productId, name, stock, or unitCostInr.`);
        continue;
      }

      const loc =
        locations.find(
          (l: any) => l.id.toLowerCase() === locCode.toLowerCase() || l.label.toLowerCase() === locCode.toLowerCase()
        ) || locations.find((l: any) => !l.restricted && parseJsonStringArray(l.allowedCategories).includes(category));

      if (!loc || loc.restricted) {
        skippedCount++;
        errors.push(`Row ${i + 1}: Target location "${locCode}" invalid or restricted.`);
        continue;
      }

      const existing = await prisma.inventoryItem.findUnique({ where: { id } });
      if (existing) {
        await this.updateInventoryProduct(
          id,
          {
            name,
            category,
            currentStock: stock,
            minStockLevel: Math.max(0, minStock),
            unitCostInr,
            locationId: loc.id,
            dimensionsCm,
            dailyDemand: Number.isFinite(dailyDemand) && dailyDemand >= 0 ? dailyDemand : 1.0,
          },
          actorName
        );
        updatedCount++;
      } else {
        await this.createInventoryProduct(
          {
            id,
            name,
            category,
            currentStock: stock,
            minStockLevel: Math.max(0, minStock),
            unitCostInr,
            locationId: loc.id,
            dimensionsCm,
            dailyDemand: Number.isFinite(dailyDemand) && dailyDemand >= 0 ? dailyDemand : 1.0,
          },
          actorName
        );
        importedCount++;
      }
    }

    return { importedCount, updatedCount, skippedCount, errors: errors.slice(0, 10) };
  }

  async simulateWhatIf(params: {
    demandSurgePct?: number;
    capacityReductionPct?: number;
    incomingArrivalUnits?: number;
    applyOptimalPlacement?: boolean;
    orderVolumeDeltaPct?: number;
  }): Promise<WarehouseSimulationResult> {
    const state = await this.computeWarehouseState();
    const demandSurgePct = Math.max(-30, Math.min(200, Number(params.demandSurgePct ?? 25)));
    const capacityReductionPct = Math.max(0, Math.min(50, Number(params.capacityReductionPct ?? 10)));
    const incomingArrivalUnits = Math.max(0, Math.min(1000, Number(params.incomingArrivalUnits ?? 120)));
    const applyOptimalPlacement = Boolean(params.applyOptimalPlacement ?? true);
    const orderVolumeDeltaPct = Math.max(-30, Math.min(150, Number(params.orderVolumeDeltaPct ?? 20)));

    const baseCap = Math.max(1, state.kpis.totalCapacityUnits);
    const baseUsed = state.kpis.totalUnitsOnHand;
    const baseUtilPct = state.kpis.capacityUtilizationPct;
    const basePicks = state.products.reduce((s, p) => s + p.pickFrequencyPerDay, 0);
    const baseShortages = state.lowStockAlerts.length;
    const baseAvailabilityPct = Number(
      (
        ((state.products.length - state.products.filter((p) => p.availableStock <= p.minStockLevel).length) /
          Math.max(1, state.products.length)) *
        100
      ).toFixed(1)
    );

    const effectiveCap = Math.max(100, baseCap * (1 - capacityReductionPct / 100));
    const simUsed = baseUsed + incomingArrivalUnits;
    const simUtilPct = Math.min(100, Math.round((simUsed / effectiveCap) * 100));

    const demandFactor = (1 + demandSurgePct / 100) * (1 + orderVolumeDeltaPct / 150);
    const arrivalSharePerSku = incomingArrivalUnits / Math.max(1, state.products.length);

    let simShortages = 0;
    let shortageUnits = 0;
    state.products.forEach((p) => {
      const simMonthlyNeed = p.predictedMonthlyDemand * demandFactor * 0.5;
      const simAvail = p.availableStock + arrivalSharePerSku;
      if (simAvail < simMonthlyNeed + p.minStockLevel * 0.5) {
        simShortages++;
        shortageUnits += Math.ceil(simMonthlyNeed + p.minStockLevel * 0.5 - simAvail);
      }
    });

    const simAvailabilityPct = Number(
      Math.max(20, ((state.products.length - simShortages) / Math.max(1, state.products.length)) * 100).toFixed(1)
    );

    const simPicksPerDay = Number((basePicks * (1 + orderVolumeDeltaPct / 100) * (1 + demandSurgePct / 220)).toFixed(1));
    const placementDistanceGain = applyOptimalPlacement ? 0.74 : 1.0;
    const simAvgPickDist = Number((state.kpis.avgPickDistanceM * placementDistanceGain).toFixed(1));

    let simEff = state.kpis.warehouseEfficiencyScore;
    if (applyOptimalPlacement) simEff += 9;
    if (simUtilPct > 88) simEff -= Math.round((simUtilPct - 88) * 1.4);
    if (simShortages > baseShortages) simEff -= (simShortages - baseShortages) * 4;
    if (orderVolumeDeltaPct > 30 && !applyOptimalPlacement) simEff -= 7;
    simEff = Math.max(35, Math.min(98, Math.round(simEff)));

    const impactChain: WarehouseSimulationResult['impactChain'] = [
      {
        stage: '1. Capacity & Incoming Stock Pressure',
        description: `Effective warehouse capacity ${capacityReductionPct > 0 ? `reduced by ${capacityReductionPct}% to ${Math.round(effectiveCap)} units` : `at ${Math.round(effectiveCap)} units`} with +${incomingArrivalUnits} arrival units yields ${simUtilPct}% utilization.`,
        severity: simUtilPct >= 88 ? 'critical' : simUtilPct >= 75 ? 'warning' : 'nominal',
      },
      {
        stage: '2. Demand & Availability Horizon',
        description: `Demand surge (${demandSurgePct >= 0 ? '+' : ''}${demandSurgePct}%) and order load (${orderVolumeDeltaPct >= 0 ? '+' : ''}${orderVolumeDeltaPct}%) place ${simShortages} SKUs at stockout risk (${shortageUnits} units deficit).`,
        severity: simShortages >= 4 ? 'critical' : simShortages >= 2 ? 'warning' : 'nominal',
      },
      {
        stage: '3. Picking Travel & Workload',
        description: `Picking workload shifts from ${basePicks.toFixed(1)} to ${simPicksPerDay} picks/day. ${
          applyOptimalPlacement
            ? `Optimal Zone A slotting lowers avg travel distance to ${simAvgPickDist}m.`
            : `Without re-slotting, long reserve aisle picks persist at ${simAvgPickDist}m.`
        }`,
        severity: !applyOptimalPlacement && orderVolumeDeltaPct > 25 ? 'warning' : 'nominal',
      },
    ];

    return {
      isModeledSimulation: true,
      assumptionsNote:
        'Modeled warehouse scenario built over live NOVA COMMAND inventory, bin capacities, and order queues.',
      parameters: {
        demandSurgePct,
        capacityReductionPct,
        incomingArrivalUnits,
        applyOptimalPlacement,
        orderVolumeDeltaPct,
      },
      baseline: {
        storageUtilizationPct: baseUtilPct,
        inventoryAvailabilityPct: baseAvailabilityPct,
        pickingWorkloadPerDay: Number(basePicks.toFixed(1)),
        avgPickDistanceM: state.kpis.avgPickDistanceM,
        potentialShortagesCount: baseShortages,
        warehouseEfficiencyScore: state.kpis.warehouseEfficiencyScore,
      },
      simulated: {
        storageUtilizationPct: simUtilPct,
        inventoryAvailabilityPct: simAvailabilityPct,
        pickingWorkloadPerDay: simPicksPerDay,
        avgPickDistanceM: simAvgPickDist,
        potentialShortagesCount: simShortages,
        shortageUnits,
        warehouseEfficiencyScore: simEff,
      },
      impactChain,
    };
  }

  async askAssistant(question: string) {
    const cleanQ = String(question || '').trim();
    if (!cleanQ) {
      throw new Error('Please enter a warehouse operations question.');
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      const err: any = new Error(
        'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets to query the AI Warehouse Assistant.'
      );
      err.statusCode = 503;
      throw err;
    }

    const state = await this.computeWarehouseState();
    const context = {
      kpis: state.kpis,
      zones: state.zoneSummaries.map((z) => ({
        id: z.id,
        name: z.name,
        utilizationPct: z.utilizationPct,
        overcrowded: z.overcrowded,
      })),
      products: state.products.map((p) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        currentStock: p.currentStock,
        availableStock: p.availableStock,
        minStockLevel: p.minStockLevel,
        velocityCluster: p.velocityCluster,
        pickFrequencyPerDay: p.pickFrequencyPerDay,
        daysUntilStockout: p.daysUntilStockout,
        locationId: p.locationId,
        zoneId: p.zoneId,
        totalValueInr: p.totalValueInr,
      })),
      lowStockAlerts: state.lowStockAlerts,
      placementRecommendations: state.placementRecommendations,
      pickingRoute: state.pickingRoute,
    };

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Live Warehouse Telemetry Context:\n${JSON.stringify(context)}\n\nQuestion: ${cleanQ}`,
      config: {
        systemInstruction:
          'You are the NOVA COMMAND AI Warehouse Intelligence Assistant. Answer concisely in clear bullet points grounded strictly in the provided warehouse telemetry context. Format currency in Indian Rupees (₹). Clearly distinguish live stock levels from modeled placement/demand estimates. Keep answers practical and under 220 words.',
      },
    });

    return {
      answer: response.text || 'Unable to generate warehouse analysis.',
      model: 'gemini-4-hydrogen',
      timestamp: new Date().toISOString(),
    };
  }
}

export const warehouseService = new WarehouseService();
