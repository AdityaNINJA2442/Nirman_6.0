export type MachineStatus = 'running' | 'warning' | 'critical' | 'maintenance' | 'offline';

export interface TelemetryPoint {
  timestamp: string;
  temperature: number; // °C
  vibration: number; // mm/s
  energy: number; // kW
  rpm: number;
}

export interface Machine {
  id: string; // e.g. 'M-001'
  name: string;
  line: string;
  type: string;
  status: MachineStatus;
  utilization: number; // %
  healthScore: number; // 0-100
  temperature: number;
  vibration: number;
  vibrationThreshold: number; // baseline threshold e.g. 3.2 mm/s
  energy: number;
  currentOperationId?: string;
  currentOrderId?: string;
  activeWorkOrderId?: string;
  uptimeHours: number;
  downtimeHours: number;
  telemetryHistory: TelemetryPoint[];
  lastMaintenance: string;
  nextScheduledMaintenance: string;
  criticalIssue?: string;
}

export interface Operation {
  id: string; // e.g. 'OP-27'
  name: string;
  orderId: string;
  machineId: string;
  alternativeMachineId?: string;
  line: string;
  durationHours: number;
  scheduledStart: string;
  scheduledEnd: string;
  actualStart?: string;
  status: 'scheduled' | 'in_progress' | 'delayed' | 'completed' | 'blocked';
  progressPct: number;
  delayHours: number;
  delayReason?: string;
  requiredSkill: string;
}

export type DeliveryRisk = 'low' | 'medium' | 'high';

export interface Order {
  id: string; // e.g. 'ORDER-1042'
  customer: string;
  product: string;
  quantity: number;
  valueUsd: number;
  orderDate: string;
  dueDate: string;
  status: 'planned' | 'in_production' | 'quality_check' | 'ready_to_ship' | 'delivered';
  materialReadiness: 'ready' | 'partial' | 'blocked';
  machineReadiness: 'ready' | 'at_risk' | 'blocked';
  deliveryRisk: DeliveryRisk;
  riskReasons: string[];
  currentOperationId?: string;
  penaltyPerDayUsd: number;
}

export interface Employee {
  id: string; // e.g. 'EMP-01'
  name: string;
  role: string;
  skills: string[];
  shift: 'Shift A (06:00 - 14:00)' | 'Shift B (14:00 - 22:00)' | 'Shift C (22:00 - 06:00)';
  availability: 'available' | 'assigned' | 'on_break' | 'offline';
  workloadPct: number;
  assignedLine: string;
  hoursWorkedThisWeek: number;
  currentTaskId?: string;
  avatarInitials: string;
}

export interface InventoryItem {
  id: string; // e.g. 'SP-104', 'MAT-021'
  name: string;
  category: 'raw_material' | 'component' | 'spare_part';
  unit: string;
  onHand: number;
  reserved: number;
  available: number;
  reorderPoint: number;
  leadTimeDays: number;
  unitCostUsd: number;
  daysOfCover: number;
  stockoutRisk: 'low' | 'medium' | 'high';
  storageLocation: string;
  relatedMachineId?: string;
  description: string;
}

export interface InventoryTransaction {
  id: string;
  timestamp: string;
  itemId: string;
  itemName: string;
  type: 'receipt' | 'issue' | 'reservation' | 'adjustment';
  quantity: number;
  referenceType: 'work_order' | 'purchase_order' | 'production_order' | 'manual';
  referenceId: string;
  performedBy: string;
  notes: string;
}

export interface PurchaseOrder {
  id: string; // e.g. 'PO-901'
  supplier: string;
  itemId: string;
  itemName: string;
  quantity: number;
  unitPriceUsd: number;
  totalPriceUsd: number;
  orderDate: string;
  expectedDelivery: string;
  status: 'requisition' | 'approved' | 'order_placed' | 'in_transit' | 'delivered';
  risk: 'low' | 'medium' | 'high';
  riskNotes?: string;
}

export interface MaintenanceWorkOrder {
  id: string; // e.g. 'WO-204'
  machineId: string;
  machineName: string;
  issue: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  type: 'corrective' | 'preventive';
  technicianId?: string;
  technicianName?: string;
  requiredSkill: string;
  sparePartIds: string[];
  sparePartsChecked: boolean;
  status: 'open' | 'assigned' | 'in_progress' | 'completed';
  created: string;
  dueDate: string;
  estimatedDurationHours: number;
  actualDurationHours?: number;
  notes: string;
}

export interface QualityInspection {
  id: string;
  timestamp: string;
  machineId: string;
  machineName: string;
  line: string;
  batchId: string;
  productId: string;
  productName: string;
  inspectedUnits: number;
  defectUnits: number;
  defectRatePpm: number;
  spcSignal: 'in_control' | 'warning' | 'out_of_control';
  status: 'passed' | 'warning' | 'rejected';
  defects: { type: string; count: number }[];
  correctiveActionId?: string;
  notes?: string;
  evidence?: string;
  inspector?: string;
}

export interface CorrectiveAction {
  id: string;
  inspectionId: string;
  machineId: string;
  batchId: string;
  title: string;
  description: string;
  rootCause: string;
  status: 'open' | 'investigating' | 'implemented' | 'verified';
  assignedTo: string;
  dueDate: string;
  createdAt: string;
  priority: 'critical' | 'high' | 'medium';
}

export interface AuditLog {
  id: string;
  user: string;
  role: string;
  action: string;
  module: string;
  timestamp: string;
  affectedRecord: string;
  previousValue?: string;
  newValue?: string;
}

export interface Alert {
  id: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  issue: string;
  impact: string;
  owner: string;
  recommendedAction: string;
  status: 'active' | 'acknowledged' | 'resolved';
  timestamp: string;
  relatedModule: 'machines' | 'maintenance' | 'production' | 'orders' | 'inventory' | 'quality' | 'workforce';
  targetId?: string;
}

export interface DecisionRecommendation {
  id: string;
  title: string;
  priority: 'critical' | 'high' | 'medium';
  targetEntity: string;
  category: 'machine_health' | 'schedule_conflict' | 'delivery_risk' | 'material_shortage';
  what: string;
  why: string;
  evidence: string;
  method: string;
  recommendedAction: string;
  estimatedImpact: string;
  status: 'pending' | 'reviewed' | 'applied' | 'dismissed';
  actionType: 'create_work_order' | 'reroute_operation' | 'expedite_procurement' | 'reassign_workforce';
  actionPayload?: Record<string, unknown>;
}

export interface WhatIfScenario {
  id: string;
  title: string;
  description: string;
  type: 'machine_offline' | 'urgent_order' | 'supplier_delay' | 'workforce_shortage' | 'custom';
  parameters: {
    machineId?: string;
    downtimeHours?: number;
    rerouteToMachineId?: string;
    expediteSparePart?: boolean;
    urgentOrderId?: string;
    delayedSupplierItemId?: string;
    supplierDelayDays?: number;
  };
  currentMetrics: ScenarioMetrics;
  simulatedMetrics: ScenarioMetrics;
  impactChain: {
    stage: string;
    description: string;
    severity: 'nominal' | 'warning' | 'critical';
  }[];
  consequences: {
    affectedOperations: string[];
    affectedOrders: string[];
    costDeltaUsd: number;
    delayDeltaHours: number;
    oeeDeltaPct: number;
  };
}

export interface ScenarioMetrics {
  productionOutputUnits: number;
  oeePct: number;
  activeOrders: number;
  ordersAtRisk: number;
  machineAvailabilityPct: number;
  estimatedDowntimeHours: number;
  laborOvertimeCostUsd: number;
  totalCostUsd: number;
  onTimeDeliveryPct: number;
}

export interface RiskFactorBreakdown {
  factor: string;
  weightPct: number;
  rawMetric: string;
  riskContribution: number;
  explanation: string;
}

export interface EvaluatedSupplier {
  id: string;
  name: string;
  region: string;
  tier: string;
  category: string;
  suppliedItemIds: string[];
  onTimeDeliveryPct: number;
  fulfillmentRatePct: number;
  qualityPassPct: number;
  avgDelayDays: number;
  supplyConsistencyPct: number;
  leadTimeDays: number;
  unitPriceIndex: number;
  activeContractValueUsd: number;
  isAlternative: boolean;
  alternativeForId?: string;
  notes: string;
  openPoCount: number;
  delayedPoCount: number;
  activePoValueUsd: number;
  riskScore: number;
  riskClassification: 'Low Risk' | 'Medium Risk' | 'High Risk';
  riskLevel: 'low' | 'medium' | 'high';
  factors: RiskFactorBreakdown[];
  riskExplanation: string;
  alternativeSuppliers: {
    id: string;
    name: string;
    leadTimeDays: number;
    unitPriceIndex: number;
    estimatedRiskScore: number;
  }[];
}

export interface ForecastPoint {
  period: string;
  actual: number | null;
  predicted: number;
  lowerBound: number;
  upperBound: number;
}

export interface SkuDemandForecast {
  itemId: string;
  itemName: string;
  unit: string;
  category: string;
  onHand: number;
  available: number;
  inTransitQty: number;
  reorderPoint: number;
  leadTimeDays: number;
  unitCostUsd: number;
  avgMonthlyDemand: number;
  predictedNextMonthDemand: number;
  predictedDailyDemand: number;
  trendGrowthPct: number;
  mapePct: number;
  rmse: number;
  daysUntilStockout: number;
  shortagePredicted: boolean;
  shortageQty: number;
  recommendedSafetyStock: number;
  recommendedOrderQty: number;
  modelName: string;
  historicalVsPredicted: ForecastPoint[];
  dailyForecast: ForecastPoint[];
  weeklyForecast: ForecastPoint[];
  monthlyForecast: ForecastPoint[];
}

export interface SupplyChainDisruption {
  id: string;
  category:
    | 'Supplier Delivery Delay'
    | 'Inventory Shortage Horizon'
    | 'Demand Surge Pressure'
    | 'Supply Consistency & Quality'
    | 'Single-Source Concentration';
  title: string;
  riskScore: number;
  severity: 'critical' | 'high' | 'medium';
  affectedProducts: { id: string; name: string }[];
  affectedSuppliers: { id: string; name: string }[];
  affectedOrders: string[];
  operationalImpact: string;
  financialExposureUsd: number;
  recommendedAction: string;
  actionType: 'create_po' | 'switch_supplier' | 'expedite_po' | 'increase_safety_stock';
  actionPayload: Record<string, unknown>;
  modelSource: string;
  status: 'active' | 'monitoring' | 'mitigated';
  detectedAt: string;
}

export interface SmartInventoryRecommendation {
  id: string;
  itemId: string;
  itemName: string;
  category: string;
  recommendationType: 'Reorder Inventory' | 'Safety Stock Adjustment' | 'Alternative Supplier' | 'Critical Product Priority';
  priority: 'critical' | 'high' | 'medium';
  currentAvailable: number;
  recommendedSafetyStock: number;
  recommendedOrderQty: number;
  daysUntilStockout: number;
  primarySupplier: string;
  alternativeSupplier?: string;
  alternativeSupplierId?: string;
  estimatedCostUsd: number;
  slaExposureProtectedUsd: number;
  rationale: string;
}

export interface SupplyChainDashboardData {
  kpis: {
    totalActiveSuppliers: number;
    totalInventoryValueUsd: number;
    highRiskSuppliersCount: number;
    mediumRiskSuppliersCount: number;
    predictedShortagesCount: number;
    avgSupplierDeliveryPct: number;
    supplyChainHealthScore: number;
    pendingPurchaseOrdersCount: number;
    activeDisruptionAlertsCount: number;
    totalSlaExposureUsd: number;
  };
  suppliers: EvaluatedSupplier[];
  forecasts: SkuDemandForecast[];
  disruptions: SupplyChainDisruption[];
  recommendations: SmartInventoryRecommendation[];
  linkedOrdersCount: number;
  dataModeLabel: string;
}

export interface SupplyChainSimulationResult {
  scenarioType: 'supplier_delay' | 'demand_surge' | 'inventory_shortage' | 'supplier_unavailable';
  targetSupplier: { id: string; name: string };
  targetItem: { id: string; name: string; unit: string };
  alternativeApplied: string | null;
  baseline: {
    daysOfCover: number;
    onTimeDeliveryPct: number;
    scheduleDelayHours: number;
    slaPenaltyUsd: number;
  };
  simulated: {
    daysOfCover: number;
    shortageUnits: number;
    onTimeDeliveryPct: number;
    scheduleDelayHours: number;
    slaPenaltyUsd: number;
    expediteCostUsd: number;
    netExposureUsd: number;
  };
  affectedOrders: string[];
  affectedOperations: string[];
  impactChain: {
    stage: string;
    description: string;
    severity: 'nominal' | 'warning' | 'critical';
  }[];
}

export type AiQualityDecision = 'PASS' | 'NEEDS_REVIEW' | 'REJECT';

export interface DetectedDefect {
  id: string;
  type: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  confidence: number;
  location: string;
  bbox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface AiQualityRecord {
  id: string;
  productId: string;
  productCategory: string;
  batchNumber: string;
  machineId: string;
  line: string;
  timestamp: string;
  imageDataUrl: string;
  modelName: string;
  isDemoSample: boolean;
  aiDecision: AiQualityDecision;
  finalDecision: AiQualityDecision;
  humanCorrected: boolean;
  correctedBy?: string;
  correctionNotes?: string;
  correctedAt?: string;
  overallConfidence: number;
  defects: DetectedDefect[];
  recommendedAction: string;
  linkedQualityInspectionId?: string;
}

export interface AiQualityDashboardData {
  runtime: {
    mode: 'EXTERNAL_YOLO' | 'GEMINI_VISION' | 'DEMO_MODE';
    hasYoloEndpoint: boolean;
    hasGeminiVision: boolean;
    modelLabel: string;
  };
  kpis: {
    totalInspected: number;
    passedCount: number;
    rejectedCount: number;
    reviewCount: number;
    totalDefectsDetected: number;
    passPercentage: number;
    humanCorrectedCount: number;
  };
  analytics: {
    defectDistribution: { type: string; count: number }[];
    dailyTrends: {
      date: string;
      total: number;
      passed: number;
      rejected: number;
      review: number;
      defects: number;
    }[];
    productBreakdown: {
      category: string;
      inspected: number;
      defects: number;
      rejected: number;
    }[];
    batchPerformance: {
      batchNumber: string;
      total: number;
      passed: number;
      rejected: number;
      review: number;
      defects: number;
      passRatePct: number;
      rejectionRatePct: number;
    }[];
    linePerformance: {
      line: string;
      total: number;
      passed: number;
      rejected: number;
      defects: number;
      passRatePct: number;
    }[];
  };
  inspections: AiQualityRecord[];
}

export interface EnergyReadingRecord {
  id: string;
  timestamp: string;
  machineId: string;
  department: string;
  energyKwh: number;
  operatingHours: number;
  productionOutput: number;
  tariffInrPerKwh: number;
  shift: string;
  peakWindow: string;
  isSyntheticDemo: boolean;
  source: string;
}

export interface EnergyForecastPoint {
  period: string;
  actual: number | null;
  predicted: number;
  lowerBound: number;
  upperBound: number;
  expenditureInr: number;
  isPeakPeriod?: boolean;
}

export interface EnergyAnomalyItem {
  id: string;
  entityType: 'machine' | 'department';
  machineId: string;
  machineName: string;
  department: string;
  detectedTime: string;
  consumptionKwh: number;
  expectedRangeKwh: { min: number; max: number };
  anomalyScore: number;
  severity: 'critical' | 'high' | 'medium';
  anomalyCategory:
    | 'Energy Consumption Spike'
    | 'Excessive Machine Load'
    | 'Idle Period Waste'
    | 'Department Consumption Shift'
    | 'Efficiency Step-Change';
  explanation: string;
  recommendedAction: string;
  status: 'active' | 'acknowledged' | 'resolved';
  algorithm: string;
}

export interface EnergyOptimizationRec {
  id: string;
  title: string;
  category:
    | 'Schedule Adjustment'
    | 'Idle Power Reduction'
    | 'Peak Tariff Shifting'
    | 'Maintenance Efficiency'
    | 'Utilization Balancing';
  priority: 'critical' | 'high' | 'medium';
  targetMachineId: string;
  targetDepartment: string;
  estimatedSavingsKwhMonth: number;
  estimatedSavingsInrMonth: number;
  assumptions: string;
  actionSummary: string;
  linkedModule: 'machines' | 'production' | 'maintenance' | 'factory-floor';
  isModeledEstimate: boolean;
}

export interface EnergyMachineMetric {
  machineId: string;
  machineName: string;
  department: string;
  status: string;
  utilization: number;
  healthScore: number;
  totalKwh: number;
  expenditureInr: number;
  operatingHours: number;
  outputUnits: number;
  avgDailyKwh: number;
  kwhPerHour: number;
  kwhPerUnit: number;
  efficiencyScore: number;
  readingsCount: number;
}

export interface EnergyDepartmentMetric {
  department: string;
  totalKwh: number;
  expenditureInr: number;
  machineCount: number;
  operatingHours: number;
  outputUnits: number;
  sharePct: number;
  avgEfficiency: number;
}

export interface EnergyDashboardData {
  dataModeLabel: string;
  scopeMachineId: string;
  kpis: {
    totalEnergyKwh: number;
    estimatedExpenditureInr: number;
    avgDailyEnergyKwh: number;
    predictedMonthlyKwh: number;
    predictedMonthlyInr: number;
    energyEfficiencyScore: number;
    potentialSavingsKwh: number;
    potentialSavingsInr: number;
    activeAnomaliesCount: number;
    avgTariffInr: number;
    totalReadingsCount: number;
    uploadedReadingsCount: number;
  };
  departments: EnergyDepartmentMetric[];
  machines: EnergyMachineMetric[];
  forecasting: {
    modelName: string;
    mapePct: number;
    rmse: number;
    r2: number;
    trendDirectionPct: number;
    peakWindows: { window: string; avgTariffInr: number; dominantLoad: string }[];
    topPeakDates: { date: string; kwh: number; inr: number }[];
    inefficiencies: string[];
    historicalVsPredicted: EnergyForecastPoint[];
    dailyForecast: EnergyForecastPoint[];
    weeklyForecast: EnergyForecastPoint[];
    monthlyForecast: EnergyForecastPoint[];
  };
  anomalies: EnergyAnomalyItem[];
  recommendations: EnergyOptimizationRec[];
  readings: EnergyReadingRecord[];
}

export interface EnergySimulationResult {
  isModeledSimulation: boolean;
  assumptionsNote: string;
  parameters: {
    machineId: string;
    operatingHoursDeltaPct: number;
    targetUtilizationPct: number;
    scheduleShiftMode: 'current_mixed' | 'shift_offpeak' | 'balanced_load';
    tariffInrPerKwh: number;
    effectiveTariffInrPerKwh: number;
    reductionTargetPct: number;
  };
  baseline: {
    energyKwh: number;
    expenditureInr: number;
    efficiencyScore: number;
  };
  simulated: {
    energyKwh: number;
    expenditureInr: number;
    savingsKwh: number;
    savingsInr: number;
    efficiencyScore: number;
  };
  impactChain: {
    stage: string;
    description: string;
    severity: 'nominal' | 'warning' | 'critical';
  }[];
}

export type WarehouseVelocityCluster = 'Fast-Moving' | 'Moderate' | 'Slow-Moving';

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
  velocityCluster: WarehouseVelocityCluster;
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
    velocityCluster: WarehouseVelocityCluster;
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
  velocityCluster: WarehouseVelocityCluster;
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
  velocityCluster: WarehouseVelocityCluster;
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

export interface WarehousePerformanceTrend {
  period: string;
  utilizationPct: number;
  efficiencyScore: number;
  avgPickMin: number;
}

export interface WarehouseDashboardData {
  dataModeLabel: string;
  kpis: {
    totalProductsStored: number;
    totalUnitsOnHand: number;
    totalInventoryValueInr: number;
    capacityUtilizationPct: number;
    totalCapacityUnits: number;
    availableCapacityUnits: number;
    lowStockProductsCount: number;
    pendingOrdersCount: number;
    pendingPurchaseOrdersCount: number;
    fastMovingCount: number;
    slowMovingCount: number;
    warehouseEfficiencyScore: number;
    avgPickDistanceM: number;
    overcrowdedZonesCount: number;
  };
  products: WarehouseProductRecord[];
  locationItems: WarehouseLocationItem[];
  zoneSummaries: WarehouseZoneSummary[];
  forecasts: WarehouseProductForecast[];
  placementRecommendations: WarehousePlacementRec[];
  lowStockAlerts: WarehouseLowStockAlert[];
  optimizationInsights: WarehouseOptimizationInsight[];
  pickingRoute: {
    stops: PickingRouteStop[];
    optimizedDistanceM: number;
    unoptimizedDistanceM: number;
    distanceSavedM: number;
    timeSavedMin: number;
  };
  performanceTrends: WarehousePerformanceTrend[];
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


