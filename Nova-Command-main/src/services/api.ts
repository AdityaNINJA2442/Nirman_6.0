/**
 * NOVA COMMAND Unified Manufacturing Operations API Service
 * Encapsulates all backend REST calls, data aggregation, and telemetry contracts.
 */
import {
  Machine,
  MachineStatus,
  Operation,
  Order,
  Employee,
  InventoryItem,
  InventoryTransaction,
  PurchaseOrder,
  MaintenanceWorkOrder,
  QualityInspection,
  Alert,
  DecisionRecommendation,
  WhatIfScenario,
} from '../types';
import { AppUser, UserRole } from '../types/auth';
import {
  AuditLog,
  CorrectiveAction,
  SupplyChainDashboardData,
  SupplyChainSimulationResult,
  AiQualityDashboardData,
  AiQualityDecision,
  AiQualityRecord,
  EnergyDashboardData,
  EnergySimulationResult,
  WarehouseDashboardData,
  WarehouseSimulationResult,
} from '../types';

const API_BASE_URL =
  import.meta.env.VITE_API_URL || '';

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
  error?: string;
  timestamp: string;
}

let currentAuthContext = {
  role: 'ADMIN',
  id: 'user-admin',
  name: 'Admin User',
};

export function setApiAuthContext(user: { role: string; id: string; name: string }) {
  currentAuthContext = {
    role: user.role,
    id: user.id,
    name: user.name,
  };
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE_URL}${path}`;
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'x-user-role': currentAuthContext.role,
    'x-user-id': currentAuthContext.id,
    'x-user-name': currentAuthContext.name,
    ...(options.headers || {}),
  };

  const response = await fetch(url, { ...options, headers });
  if (!response.ok) {
    let errorMsg = `HTTP ${response.status} ${response.statusText}`;
    let errorCode: string | undefined;
    try {
      const errJson = await response.json();
      if (errJson.error) {
        errorMsg = errJson.error;
      }
      if (errJson.code) {
        errorCode = errJson.code;
      }
    } catch {
      // ignore
    }
    const err: any = new Error(errorMsg);
    err.statusCode = response.status;
    if (errorCode) err.code = errorCode;
    throw err;
  }

  const json: ApiEnvelope<T> = await response.json();
  if (json.success === false && json.error) {
    throw new Error(json.error);
  }
  return json.data;
}

export const ApiService = {
  baseUrl: API_BASE_URL,

  // System & Health
  getSystemStatus: () =>
    request<{
      plantStatus: string;
      activeShift: string;
      plantTime: string;
      lastUpdated: string;
      dataSource: string;
      environment: string;
      committedPlanVersion: number;
      demoStep: number;
      selectedMachineId: string;
      selectedOrderId: string;
    }>('/api/system/status'),

  getSystemHealth: () =>
    request<{
      status: string;
      uptime: number;
      database: string;
      stats: Record<string, number>;
    }>('/api/system/health'),

  resetSystemData: () =>
    request<{ systemState: unknown; stats: unknown }>('/api/system/reset', {
      method: 'POST',
    }),

  // Machines
  getMachines: () => request<Machine[]>('/api/machines'),
  getMachineById: (id: string) => request<Machine>(`/api/machines/${id}`),
  updateMachineStatus: (id: string, status: MachineStatus) =>
    request<Machine>(`/api/machines/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  addMachineTelemetry: (
    id: string,
    point: { temperature: number; vibration: number; energy?: number; rpm?: number }
  ) =>
    request<unknown>(`/api/machines/${id}/telemetry`, {
      method: 'POST',
      body: JSON.stringify(point),
    }),
  getMachineAnomaly: (id: string) =>
    request<{
      currentVal: number;
      baseline: number;
      deviationPct: number;
      isExceeded: boolean;
      status: string;
      severity: string;
    }>(`/api/machines/${id}/anomaly`),

  // Operations
  getOperations: () => request<Operation[]>('/api/operations'),
  getOperationById: (id: string) => request<Operation>(`/api/operations/${id}`),
  rerouteOperation: (id: string, targetMachineId: string) =>
    request<Operation>(`/api/operations/${id}/reroute`, {
      method: 'PATCH',
      body: JSON.stringify({ targetMachineId }),
    }),

  // Orders
  getOrders: () => request<Order[]>('/api/orders'),
  getOrderById: (id: string) => request<Order>(`/api/orders/${id}`),
  getOrderRisk: (id: string) =>
    request<{ score: number; level: 'low' | 'medium' | 'high'; factors: string[] }>(
      `/api/orders/${id}/risk`
    ),

  // Maintenance Work Orders
  getWorkOrders: () => request<MaintenanceWorkOrder[]>('/api/maintenance/work-orders'),
  getWorkOrderById: (id: string) =>
    request<MaintenanceWorkOrder>(`/api/maintenance/work-orders/${id}`),
  createWorkOrder: (wo: Partial<MaintenanceWorkOrder>) =>
    request<MaintenanceWorkOrder>('/api/maintenance/work-orders', {
      method: 'POST',
      body: JSON.stringify(wo),
    }),
  assignTechnician: (workOrderId: string, employeeId: string) =>
    request<MaintenanceWorkOrder>(`/api/maintenance/work-orders/${workOrderId}/assign`, {
      method: 'POST',
      body: JSON.stringify({ employeeId }),
    }),
  startWorkOrder: (workOrderId: string) =>
    request<MaintenanceWorkOrder>(`/api/maintenance/work-orders/${workOrderId}/start`, {
      method: 'POST',
    }),
  completeWorkOrder: (workOrderId: string) =>
    request<MaintenanceWorkOrder>(`/api/maintenance/work-orders/${workOrderId}/complete`, {
      method: 'POST',
    }),

  // Inventory & Transactions
  getInventory: () => request<InventoryItem[]>('/api/inventory'),
  getInventoryItemById: (id: string) => request<InventoryItem>(`/api/inventory/${id}`),
  getInventoryTransactions: () =>
    request<InventoryTransaction[]>('/api/inventory/transactions'),
  createInventoryTransaction: (tx: Partial<InventoryTransaction>) =>
    request<{ item: InventoryItem; transaction: InventoryTransaction }>(
      '/api/inventory/transactions',
      {
        method: 'POST',
        body: JSON.stringify(tx),
      }
    ),

  // Procurement
  getPurchaseOrders: () => request<PurchaseOrder[]>('/api/procurement/orders'),
  getPurchaseOrderById: (id: string) => request<PurchaseOrder>(`/api/procurement/orders/${id}`),
  createPurchaseOrder: (data: {
    supplier: string;
    itemId: string;
    quantity: number;
    unitPriceUsd: number;
    expectedDelivery: string;
    notes?: string;
  }) =>
    request<PurchaseOrder>('/api/procurement/orders', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updatePurchaseOrderStatus: (id: string, status: PurchaseOrder['status']) =>
    request<PurchaseOrder>(`/api/procurement/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  // Quality Inspections
  getQualityInspections: () => request<QualityInspection[]>('/api/quality/inspections'),
  getQualityInspectionById: (id: string) =>
    request<QualityInspection>(`/api/quality/inspections/${id}`),
  createQualityInspection: (qi: Partial<QualityInspection>) =>
    request<QualityInspection>('/api/quality/inspections', {
      method: 'POST',
      body: JSON.stringify(qi),
    }),

  // Alerts
  getAlerts: () => request<Alert[]>('/api/alerts'),
  getAlertById: (id: string) => request<Alert>(`/api/alerts/${id}`),
  updateAlertStatus: (id: string, status: Alert['status']) =>
    request<Alert>(`/api/alerts/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  // Decision Recommendations
  getRecommendations: () => request<DecisionRecommendation[]>('/api/decisions/recommendations'),
  getRecommendationById: (id: string) =>
    request<DecisionRecommendation>(`/api/decisions/recommendations/${id}`),
  updateRecommendationStatus: (id: string, status: DecisionRecommendation['status']) =>
    request<DecisionRecommendation>(`/api/decisions/recommendations/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  // What-If Simulator
  getWhatIfScenario: () => request<WhatIfScenario>('/api/what-if/scenarios'),
  simulateWhatIf: (params: Partial<WhatIfScenario['parameters']>) =>
    request<WhatIfScenario>('/api/what-if/simulate', {
      method: 'POST',
      body: JSON.stringify(params),
    }),
  commitWhatIfPlan: () =>
    request<{ committedPlanVersion: number; status: string; message: string }>(
      '/api/what-if/commit',
      {
        method: 'POST',
      }
    ),

  rescheduleOperation: (id: string, updates: Partial<Operation>) =>
    request<Operation>(`/api/operations/${id}/reschedule`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),

  // Quality Corrective Actions
  getCorrectiveActions: () => request<CorrectiveAction[]>('/api/quality/corrective-actions'),
  createCorrectiveAction: (ca: Partial<CorrectiveAction>) =>
    request<CorrectiveAction>('/api/quality/corrective-actions', {
      method: 'POST',
      body: JSON.stringify(ca),
    }),
  updateCorrectiveActionStatus: (id: string, status: string) =>
    request<CorrectiveAction>(`/api/quality/corrective-actions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  // Audit Logs
  getAuditLogs: () => request<AuditLog[]>('/api/audit-logs'),
  createAuditLog: (entry: Partial<AuditLog>) =>
    request<AuditLog>('/api/audit-logs', {
      method: 'POST',
      body: JSON.stringify(entry),
    }),

  // Workforce & Users
  getEmployees: () => request<Employee[]>('/api/workforce/employees'),
  getEmployeeById: (id: string) => request<Employee>(`/api/workforce/employees/${id}`),
  getUsers: () => request<AppUser[]>('/api/workforce/users'),
  createUser: (user: AppUser) =>
    request<AppUser>('/api/workforce/users', {
      method: 'POST',
      body: JSON.stringify(user),
    }),
  updateUserRole: (userId: string, role: UserRole) =>
    request<AppUser>(`/api/workforce/users/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),

  // AI Supply Chain Intelligence
  getSupplyChainDashboard: () =>
    request<SupplyChainDashboardData>('/api/supply-chain/dashboard'),

  simulateSupplyChain: (payload: {
    scenarioType: 'supplier_delay' | 'demand_surge' | 'inventory_shortage' | 'supplier_unavailable';
    supplierId?: string;
    itemId?: string;
    delayDays?: number;
    demandIncreasePct?: number;
    shortagePct?: number;
    switchToAlternative?: boolean;
  }) =>
    request<SupplyChainSimulationResult>('/api/supply-chain/simulate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateSupplyChainDisruptionStatus: (id: string, status: 'active' | 'monitoring' | 'mitigated') =>
    request<{ id: string; status: string }>(`/api/supply-chain/disruptions/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  importSupplyChainDataset: (
    datasetType: 'inventory' | 'suppliers' | 'purchase_orders' | 'demand_history',
    rows: Record<string, unknown>[]
  ) =>
    request<{ importedCount: number; errors: string[] }>('/api/supply-chain/import', {
      method: 'POST',
      body: JSON.stringify({ datasetType, rows }),
    }),

  askSupplyChainAssistant: (question: string) =>
    request<{ answer: string; model: string; timestamp: string }>('/api/supply-chain/assistant', {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),

  // AI Quality Inspection
  getAiQualityDashboard: () =>
    request<AiQualityDashboardData>('/api/ai-quality/dashboard'),

  inspectAiQualityImage: (payload: {
    productId: string;
    productCategory: string;
    batchNumber: string;
    machineId?: string;
    line?: string;
    imageDataUrl: string;
    passThreshold?: number;
    rejectThreshold?: number;
  }) =>
    request<AiQualityRecord>('/api/ai-quality/inspect', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  inspectAiQualityDemoSample: (payload: {
    sampleKey: 'impeller_scratch' | 'flange_crack' | 'cylinder_pass';
    productId?: string;
    productCategory?: string;
    batchNumber?: string;
    machineId?: string;
    line?: string;
    passThreshold?: number;
    rejectThreshold?: number;
  }) =>
    request<AiQualityRecord>('/api/ai-quality/inspect-demo', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  overrideAiQualityDecision: (
    id: string,
    finalDecision: AiQualityDecision,
    correctionNotes: string
  ) =>
    request<AiQualityRecord>(`/api/ai-quality/inspections/${id}/decision`, {
      method: 'PATCH',
      body: JSON.stringify({ finalDecision, correctionNotes }),
    }),

  syncAiQualityToQualityModule: (id: string) =>
    request<{
      inspection: AiQualityRecord;
      linkedQualityInspectionId: string;
      createdCorrectiveActionId?: string;
    }>(`/api/ai-quality/inspections/${id}/sync-quality`, {
      method: 'POST',
    }),

  askAiQualityAssistant: (question: string) =>
    request<{ answer: string; model: string; timestamp: string }>('/api/ai-quality/assistant', {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),

  // AI Energy Intelligence
  getEnergyDashboard: (machineId = 'ALL') =>
    request<EnergyDashboardData>(
      `/api/energy/dashboard?machineId=${encodeURIComponent(machineId)}`
    ),

  uploadEnergyReadings: (rows: Record<string, unknown>[]) =>
    request<{ importedCount: number; skippedCount: number; errors: string[] }>('/api/energy/upload', {
      method: 'POST',
      body: JSON.stringify({ rows }),
    }),

  updateEnergyAnomalyStatus: (
    id: string,
    status: 'active' | 'acknowledged' | 'resolved'
  ) =>
    request<{ id: string; status: string }>(`/api/energy/anomalies/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  createWorkOrderFromEnergyAnomaly: (payload: {
    anomalyId: string;
    machineId: string;
    issue: string;
    priority?: 'critical' | 'high' | 'medium';
  }) =>
    request<MaintenanceWorkOrder>('/api/energy/create-work-order', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  simulateEnergyWhatIf: (payload: {
    machineId?: string;
    operatingHoursDeltaPct?: number;
    targetUtilizationPct?: number;
    scheduleShiftMode?: 'current_mixed' | 'shift_offpeak' | 'balanced_load';
    tariffInrPerKwh?: number;
    reductionTargetPct?: number;
  }) =>
    request<EnergySimulationResult>('/api/energy/simulate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  askEnergyAssistant: (question: string) =>
    request<{ answer: string; model: string; timestamp: string }>('/api/energy/assistant', {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),

  // AI Warehouse Intelligence
  getWarehouseDashboard: () =>
    request<WarehouseDashboardData>('/api/warehouse/dashboard'),

  createWarehouseProduct: (payload: {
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
  }) =>
    request<{ id: string }>('/api/warehouse/inventory', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateWarehouseProduct: (
    id: string,
    payload: Partial<{
      name: string;
      category: 'raw_material' | 'component' | 'spare_part';
      currentStock: number;
      minStockLevel: number;
      unitCostInr: number;
      locationId: string;
      dimensionsCm: string;
      unitWeightKg: number;
      dailyDemand: number;
      description: string;
    }>
  ) =>
    request<{ id: string }>(`/api/warehouse/inventory/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteWarehouseProduct: (id: string) =>
    request<{ deletedId: string }>(`/api/warehouse/inventory/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  relocateWarehouseProduct: (id: string, locationId: string) =>
    request<{ id: string }>(`/api/warehouse/inventory/${encodeURIComponent(id)}/relocate`, {
      method: 'POST',
      body: JSON.stringify({ locationId }),
    }),

  importWarehouseRows: (rows: Record<string, unknown>[]) =>
    request<{
      importedCount: number;
      updatedCount: number;
      skippedCount: number;
      errors: string[];
    }>('/api/warehouse/inventory/import', {
      method: 'POST',
      body: JSON.stringify({ rows }),
    }),

  simulateWarehouseWhatIf: (payload: {
    demandSurgePct?: number;
    capacityReductionPct?: number;
    incomingArrivalUnits?: number;
    applyOptimalPlacement?: boolean;
    orderVolumeDeltaPct?: number;
  }) =>
    request<WarehouseSimulationResult>('/api/warehouse/simulate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  askWarehouseAssistant: (question: string) =>
    request<{ answer: string; model: string; timestamp: string }>('/api/warehouse/assistant', {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),

  // Bulk Fetch all operational entities in parallel
  fetchAllOperationalState: async () => {
    const [
      systemStatus,
      machines,
      operations,
      orders,
      employees,
      inventory,
      transactions,
      purchaseOrders,
      workOrders,
      qualityInspections,
      alerts,
      recommendations,
      whatIfScenario,
      users,
      auditLogs,
      correctiveActions,
    ] = await Promise.all([
      ApiService.getSystemStatus(),
      ApiService.getMachines(),
      ApiService.getOperations(),
      ApiService.getOrders(),
      ApiService.getEmployees(),
      ApiService.getInventory(),
      ApiService.getInventoryTransactions(),
      ApiService.getPurchaseOrders(),
      ApiService.getWorkOrders(),
      ApiService.getQualityInspections(),
      ApiService.getAlerts(),
      ApiService.getRecommendations(),
      ApiService.getWhatIfScenario(),
      ApiService.getUsers(),
      ApiService.getAuditLogs().catch(() => []),
      ApiService.getCorrectiveActions().catch(() => []),
    ]);

    return {
      systemStatus,
      machines,
      operations,
      orders,
      employees,
      inventory,
      inventoryTransactions: transactions,
      purchaseOrders,
      workOrders,
      qualityInspections,
      alerts,
      recommendations,
      whatIfScenario,
      users,
      auditLogs: auditLogs || [],
      correctiveActions: correctiveActions || [],
    };
  },

  // Client-side helper computations
  calculateVibrationAnomaly: (currentVal: number, baseline: number) => {
    const deviationPct = ((currentVal - baseline) / baseline) * 100;
    const isExceeded = currentVal > baseline;
    return {
      deviationPct: Number(deviationPct.toFixed(1)),
      isExceeded,
      status: isExceeded ? 'Abnormal Exceedance' : 'Nominal Toleranced Range',
      severity: currentVal > baseline * 1.4 ? 'critical' : currentVal > baseline ? 'warning' : 'nominal',
    };
  },

  calculateOrderRiskScore: (order: Order, machine?: Machine, operation?: Operation) => {
    let score = 0;
    const factors: string[] = [];

    if (machine && (machine.status === 'warning' || machine.status === 'critical' || machine.status === 'maintenance')) {
      score += 45;
      factors.push(`Machine ${machine.id} status is ${machine.status.toUpperCase()}`);
    }

    if (operation && operation.delayHours > 0) {
      score += Math.min(40, operation.delayHours * 7);
      factors.push(`Operation ${operation.id} delayed by ${operation.delayHours}h`);
    }

    if (order.materialReadiness === 'partial') {
      score += 20;
      factors.push('Raw material safety buffer below threshold');
    } else if (order.materialReadiness === 'blocked') {
      score += 45;
      factors.push('Raw material stockout blocked');
    }

    return {
      score: Math.min(100, score),
      level: score >= 60 ? 'high' : score >= 30 ? 'medium' : 'low',
      factors,
    };
  },

  // IIoT Predictive Maintenance, Material Stratification & Alert Debouncing
  getMlOverview: () =>
    request<{
      model_name: string;
      model_metrics: Record<string, unknown>;
      material_model_name: string;
      material_metrics: Record<string, unknown>;
      baselines: Record<
        string,
        {
          optimal_mean: number;
          optimal_median: number;
          optimal_std: number;
          optimal_p05: number;
          optimal_p95: number;
        }
      >;
      nominal_telemetry: Record<string, number>;
      general_materials: Array<{
        material_name: string;
        category: string;
        importance_tier: string;
        confidence: number;
        class_probabilities: Record<string, number>;
        inputs: Record<string, unknown>;
      }>;
      alert_config: {
        provider: string;
        manager_whatsapp_number: string;
        cooldown_seconds: number;
        escalation_delta_pct: number;
        active_cooldowns: Record<string, unknown>;
        recent_alerts: Array<Record<string, unknown>>;
      };
    }>('/api/ml/overview'),

  evaluateMachineMl: (payload: {
    machine_id: string;
    sensor_reading: Record<string, number>;
    material?: Record<string, unknown> | null;
    timestamp?: number;
  }) =>
    request<{
      machine_id: string;
      machine_health: {
        machine_id: string;
        is_optimal: boolean;
        condition_status: string;
        failure_probability: number;
        ml_threshold: number;
        ml_predicted_failure: boolean;
        overall_deviation_pct: number;
        max_deviation_pct: number;
        out_of_band_count: number;
        risky_factor_increases: Array<Record<string, unknown>>;
        top_deviated_factors: Array<Record<string, unknown>>;
        factor_deviations: Record<
          string,
          {
            observed: number;
            optimal_mean: number;
            optimal_range: [number, number];
            deviation_pct: number;
            abs_deviation_pct: number;
            in_optimal_band: boolean;
            direction: string;
          }
        >;
      };
      material_classification: {
        material_name: string;
        category: string;
        importance_tier: string;
        confidence: number;
        class_probabilities: Record<string, number>;
      } | null;
      whatsapp_alert: {
        alert_triggered: boolean;
        sent: boolean;
        debounced: boolean;
        reason: string;
        urgency: string;
        manager_number: string;
        suppressed_count?: number;
        cooldown_remaining_seconds?: number;
        delivery?: {
          provider: string;
          status: string;
          to: string;
          wa_me_url?: string;
        };
        message: string | null;
      };
    }>('/api/ml/evaluate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  classifyMaterialMl: (payload: Record<string, unknown>) =>
    request<{
      material_name: string;
      category: string;
      importance_tier: string;
      confidence: number;
      class_probabilities: Record<string, number>;
    }>('/api/ml/material/classify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMlAlertStatus: (limit = 25) =>
    request<{
      provider: string;
      manager_whatsapp_number: string;
      cooldown_seconds: number;
      escalation_delta_pct: number;
      active_cooldowns: Record<string, unknown>;
      recent_alerts: Array<Record<string, unknown>>;
    }>(`/api/ml/alerts/status?limit=${limit}`),

  resetMlCooldown: (machineId?: string) =>
    request<{ status: string; scope: string }>(
      `/api/ml/alerts/reset${machineId ? `?machine_id=${encodeURIComponent(machineId)}` : ''}`,
      { method: 'POST' }
    ),
};
