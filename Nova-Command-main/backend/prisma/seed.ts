import { prisma } from '../src/utils/prisma';

export async function seedDatabase() {
  console.log('--- Starting NOVA COMMAND Database Seeding ---');

  // Clear existing records in reverse relation order
  await prisma.workOrderSparePart.deleteMany();
  await prisma.maintenanceWorkOrder.deleteMany();
  await prisma.machineTelemetry.deleteMany();
  await prisma.operation.deleteMany();
  await prisma.qualityInspection.deleteMany();
  await prisma.inventoryTransaction.deleteMany();
  await prisma.purchaseOrder.deleteMany();
  await prisma.inventoryItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.machine.deleteMany();
  await prisma.employee.deleteMany();
  await prisma.alert.deleteMany();
  await prisma.decisionRecommendation.deleteMany();
  await prisma.whatIfScenario.deleteMany();
  await prisma.appUser.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.correctiveAction.deleteMany();
  await prisma.supplierProfile.deleteMany();
  await prisma.demandHistory.deleteMany();
  await prisma.supplyChainDisruption.deleteMany();
  await prisma.aiQualityInspection.deleteMany();
  await prisma.energyReading.deleteMany();
  await prisma.energyAnomaly.deleteMany();
  await prisma.warehouseProductMeta.deleteMany();
  await prisma.warehouseLocation.deleteMany();
  await prisma.warehouseZone.deleteMany();
  await prisma.systemState.deleteMany();

  // 1. Employees
  const employeesData = [
    {
      id: 'EMP-01',
      name: 'Marcus Vance',
      role: 'Senior Diagnostic Specialist & Mechatronics',
      skills: JSON.stringify(['CNC Vibration Diagnostics Level 3', 'Spindle Overhaul', 'Precision Alignment', 'Hydraulics']),
      shift: 'Shift A (06:00 - 14:00)',
      availability: 'available',
      workloadPct: 65,
      assignedLine: 'Line 2 - Stamping & Heavy Fabrication',
      hoursWorkedThisWeek: 32,
      avatarInitials: 'MV',
    },
    {
      id: 'EMP-02',
      name: 'Elena Chen',
      role: 'Lead 5-Axis CNC Machinist',
      skills: JSON.stringify(['5-Axis CNC Operation', 'Heidenhain Controller', 'CAD/CAM Post-Processing']),
      shift: 'Shift A (06:00 - 14:00)',
      availability: 'assigned',
      workloadPct: 88,
      assignedLine: 'Line 1 - High-Precision Milling',
      hoursWorkedThisWeek: 38,
      currentTaskId: 'OP-24',
      avatarInitials: 'EC',
    },
    {
      id: 'EMP-03',
      name: 'David Kalu',
      role: 'Maintenance Technician Level 2',
      skills: JSON.stringify(['Bearing Replacement', 'Pneumatics', 'Lubrication Systems', 'Safety Interlocks']),
      shift: 'Shift A (06:00 - 14:00)',
      availability: 'available',
      workloadPct: 45,
      assignedLine: 'Line 2 - Stamping & Heavy Fabrication',
      hoursWorkedThisWeek: 28,
      avatarInitials: 'DK',
    },
    {
      id: 'EMP-04',
      name: 'Aria Thorne',
      role: 'Senior Metrologist & Quality Lead',
      skills: JSON.stringify(['Zeiss Calypso CMM Programming', 'SPC Statistical Analysis', 'GD&T Certification', 'Surface Roughness Profilometry']),
      shift: 'Shift A (06:00 - 14:00)',
      availability: 'assigned',
      workloadPct: 92,
      assignedLine: 'Line 3 - Quality Assurance & Metrology',
      hoursWorkedThisWeek: 41,
      currentTaskId: 'OP-35',
      avatarInitials: 'AT',
    },
    {
      id: 'EMP-05',
      name: 'Tomasz Nowak',
      role: 'Automation & Robotics Engineer',
      skills: JSON.stringify(['Fanuc Robotic Cell Integration', 'PLC Troubleshooting', 'Safety Gate Interlocks']),
      shift: 'Shift B (14:00 - 22:00)',
      availability: 'available',
      workloadPct: 50,
      assignedLine: 'Line 2 - Stamping & Heavy Fabrication',
      hoursWorkedThisWeek: 20,
      avatarInitials: 'TN',
    },
    {
      id: 'EMP-06',
      name: 'Sarah Jenkins',
      role: 'Tooling Specialist & Cutter Presetting',
      skills: JSON.stringify(['Tool Pre-setter Zoller', 'Coating Analysis', 'Feed/Speed Optimization']),
      shift: 'Shift B (14:00 - 22:00)',
      availability: 'available',
      workloadPct: 60,
      assignedLine: 'Line 1 - High-Precision Milling',
      hoursWorkedThisWeek: 22,
      avatarInitials: 'SJ',
    },
    {
      id: 'EMP-07',
      name: 'Liam O’Connor',
      role: 'Production Scheduling Officer',
      skills: JSON.stringify(['MES Production Routing', 'Capacity Levelling', 'Lead-Time Modeling']),
      shift: 'Shift A (06:00 - 14:00)',
      availability: 'available',
      workloadPct: 70,
      assignedLine: 'Plant Operations Hub',
      hoursWorkedThisWeek: 35,
      avatarInitials: 'LO',
    },
    {
      id: 'EMP-08',
      name: 'Zoe Martinez',
      role: 'Inventory Logistics Coordinator',
      skills: JSON.stringify(['SAP ERP Material Master', 'Kaban Replenishment', 'Cycle Counting']),
      shift: 'Shift A (06:00 - 14:00)',
      availability: 'available',
      workloadPct: 55,
      assignedLine: 'Central Warehouse Bay 4',
      hoursWorkedThisWeek: 30,
      avatarInitials: 'ZM',
    },
    {
      id: 'EMP-09',
      name: 'Ravi Patel',
      role: 'CNC Precision Turning Technician',
      skills: JSON.stringify(['CNC Turning & Threading', 'Twin-Spindle Lathe Setup', 'Bore Micrometer Gauging']),
      shift: 'Shift A (06:00 - 14:00)',
      availability: 'assigned',
      workloadPct: 85,
      assignedLine: 'Line 1 - High-Precision Milling',
      hoursWorkedThisWeek: 36,
      currentTaskId: 'OP-31',
      avatarInitials: 'RP',
    },
    {
      id: 'EMP-10',
      name: 'Karin Lindqvist',
      role: 'Industrial Electrical Systems Engineer',
      skills: JSON.stringify(['Siemens Sinumerik 840D', 'High-Voltage Drives', 'Thermographic Inspection']),
      shift: 'Shift C (22:00 - 06:00)',
      availability: 'offline',
      workloadPct: 0,
      assignedLine: 'Plant Maintenance Hub',
      hoursWorkedThisWeek: 40,
      avatarInitials: 'KL',
    },
  ];

  for (const emp of employeesData) {
    await prisma.employee.create({ data: emp });
  }

  // 2. Machines and MachineTelemetry
  const machinesData = [
    {
      id: 'M-001',
      name: 'Hermle 5-Axis CNC Mill Alpha',
      line: 'Line 1 - High-Precision Milling',
      type: '5-Axis Machining Center',
      status: 'running',
      utilization: 94,
      healthScore: 96,
      temperature: 48.2,
      vibration: 1.82,
      vibrationThreshold: 3.2,
      energy: 42.5,
      currentOperationId: 'OP-24',
      currentOrderId: 'ORDER-1040',
      uptimeHours: 342,
      downtimeHours: 4.5,
      lastMaintenance: '2026-09-12',
      nextScheduledMaintenance: '2026-10-12',
      telemetry: [
        { timestamp: '10:00', temperature: 46.1, vibration: 1.75, energy: 41.2, rpm: 18000 },
        { timestamp: '11:00', temperature: 47.0, vibration: 1.78, energy: 42.0, rpm: 18000 },
        { timestamp: '12:00', temperature: 47.8, vibration: 1.80, energy: 42.1, rpm: 18000 },
        { timestamp: '13:00', temperature: 48.2, vibration: 1.82, energy: 42.5, rpm: 18000 },
      ],
    },
    {
      id: 'M-002',
      name: 'DMG Mori Precision Turning Lathe',
      line: 'Line 1 - High-Precision Milling',
      type: 'CNC Turning Center',
      status: 'running',
      utilization: 88,
      healthScore: 91,
      temperature: 51.4,
      vibration: 2.15,
      vibrationThreshold: 3.2,
      energy: 36.8,
      currentOperationId: 'OP-31',
      currentOrderId: 'ORDER-1043',
      uptimeHours: 298,
      downtimeHours: 8.2,
      lastMaintenance: '2026-09-04',
      nextScheduledMaintenance: '2026-10-04',
      telemetry: [
        { timestamp: '10:00', temperature: 49.5, vibration: 2.05, energy: 35.5, rpm: 6200 },
        { timestamp: '11:00', temperature: 50.2, vibration: 2.10, energy: 36.1, rpm: 6200 },
        { timestamp: '12:00', temperature: 51.0, vibration: 2.12, energy: 36.5, rpm: 6200 },
        { timestamp: '13:00', temperature: 51.4, vibration: 2.15, energy: 36.8, rpm: 6200 },
      ],
    },
    {
      id: 'M-003',
      name: 'Schuler Automated 500T Stamping Press',
      line: 'Line 2 - Stamping & Heavy Fabrication',
      type: 'Hydraulic Stamping Press',
      status: 'running',
      utilization: 82,
      healthScore: 89,
      temperature: 56.1,
      vibration: 2.41,
      vibrationThreshold: 3.5,
      energy: 78.4,
      currentOperationId: 'OP-32',
      currentOrderId: 'ORDER-1044',
      uptimeHours: 410,
      downtimeHours: 12.0,
      lastMaintenance: '2026-08-28',
      nextScheduledMaintenance: '2026-09-28',
      telemetry: [
        { timestamp: '10:00', temperature: 54.0, vibration: 2.30, energy: 76.0, rpm: 45 },
        { timestamp: '11:00', temperature: 54.8, vibration: 2.35, energy: 77.2, rpm: 45 },
        { timestamp: '12:00', temperature: 55.6, vibration: 2.39, energy: 78.0, rpm: 45 },
        { timestamp: '13:00', temperature: 56.1, vibration: 2.41, energy: 78.4, rpm: 45 },
      ],
    },
    {
      id: 'M-004',
      name: 'Makino Multi-Spindle High-Speed Milling Cell',
      line: 'Line 2 - Stamping & Heavy Fabrication',
      type: 'Multi-Spindle CNC Mill',
      status: 'warning',
      utilization: 61,
      healthScore: 54,
      temperature: 68.9,
      vibration: 4.85,
      vibrationThreshold: 3.2,
      energy: 58.6,
      currentOperationId: 'OP-27',
      currentOrderId: 'ORDER-1042',
      activeWorkOrderId: 'WO-204',
      uptimeHours: 182,
      downtimeHours: 24.6,
      lastMaintenance: '2026-08-15',
      nextScheduledMaintenance: '2026-09-27',
      criticalIssue: 'Abnormal spindle bearing vibration (+51.6% over prototype threshold of 3.2 mm/s). Micro-chatter impacting surface finish.',
      telemetry: [
        { timestamp: '09:00', temperature: 52.0, vibration: 2.95, energy: 44.0, rpm: 20000 },
        { timestamp: '10:00', temperature: 56.4, vibration: 3.42, energy: 47.8, rpm: 20000 },
        { timestamp: '11:00', temperature: 61.2, vibration: 3.98, energy: 52.1, rpm: 20000 },
        { timestamp: '12:00', temperature: 65.7, vibration: 4.45, energy: 56.0, rpm: 20000 },
        { timestamp: '13:00', temperature: 68.9, vibration: 4.85, energy: 58.6, rpm: 20000 },
      ],
    },
    {
      id: 'M-005',
      name: 'Zeiss Prismo Coordinate Measuring Machine (CMM)',
      line: 'Line 3 - Quality Assurance & Metrology',
      type: 'Coordinate Measuring System',
      status: 'running',
      utilization: 91,
      healthScore: 98,
      temperature: 20.8,
      vibration: 0.42,
      vibrationThreshold: 1.0,
      energy: 12.4,
      currentOperationId: 'OP-35',
      currentOrderId: 'ORDER-1040',
      uptimeHours: 520,
      downtimeHours: 1.2,
      lastMaintenance: '2026-09-18',
      nextScheduledMaintenance: '2026-10-18',
      telemetry: [
        { timestamp: '10:00', temperature: 20.6, vibration: 0.40, energy: 12.1, rpm: 0 },
        { timestamp: '11:00', temperature: 20.7, vibration: 0.41, energy: 12.3, rpm: 0 },
        { timestamp: '12:00', temperature: 20.8, vibration: 0.42, energy: 12.4, rpm: 0 },
        { timestamp: '13:00', temperature: 20.8, vibration: 0.42, energy: 12.4, rpm: 0 },
      ],
    },
    {
      id: 'M-006',
      name: 'Mazak Variaxis Standby 5-Axis Cell',
      line: 'Line 2 - Stamping & Heavy Fabrication',
      type: '5-Axis Machining Center (Flexible Standby)',
      status: 'running',
      utilization: 15,
      healthScore: 99,
      temperature: 32.1,
      vibration: 1.10,
      vibrationThreshold: 3.2,
      energy: 14.2,
      uptimeHours: 92,
      downtimeHours: 0.0,
      lastMaintenance: '2026-09-20',
      nextScheduledMaintenance: '2026-10-20',
      telemetry: [
        { timestamp: '10:00', temperature: 31.8, vibration: 1.05, energy: 13.9, rpm: 8000 },
        { timestamp: '11:00', temperature: 32.0, vibration: 1.08, energy: 14.1, rpm: 8000 },
        { timestamp: '12:00', temperature: 32.1, vibration: 1.10, energy: 14.2, rpm: 8000 },
        { timestamp: '13:00', temperature: 32.1, vibration: 1.10, energy: 14.2, rpm: 8000 },
      ],
    },
  ];

  for (const m of machinesData) {
    const { telemetry, ...machineFields } = m;
    await prisma.machine.create({ data: machineFields });
    for (const t of telemetry) {
      await prisma.machineTelemetry.create({
        data: {
          machineId: m.id,
          timestamp: t.timestamp,
          temperature: t.temperature,
          vibration: t.vibration,
          energy: t.energy,
          rpm: t.rpm,
        },
      });
    }
  }

  // 3. Orders
  const ordersData = [
    {
      id: 'ORDER-1042',
      customer: 'SkyVector Aerospace',
      product: 'Titanium Turbine Impeller Array v4',
      quantity: 120,
      valueUsd: 245000,
      orderDate: '2026-09-18',
      dueDate: '2026-09-27T18:00:00',
      status: 'in_production',
      materialReadiness: 'ready',
      machineReadiness: 'blocked',
      deliveryRisk: 'high',
      riskReasons: JSON.stringify([
        'Machine M-004 vibration anomaly throttled operation OP-27 by 5.5 hours',
        'Delivery buffer reduced to 1.5 hours before contractual SLA deadline',
        'High scrap risk if surface chatter exceeds 0.8 Ra tolerance',
      ]),
      currentOperationId: 'OP-27',
      penaltyPerDayUsd: 18500,
    },
    {
      id: 'ORDER-1048',
      customer: 'Nordic Defense Systems',
      product: 'Precision Gimbal Actuator Rotors',
      quantity: 85,
      valueUsd: 185000,
      orderDate: '2026-09-20',
      dueDate: '2026-09-28T12:00:00',
      status: 'planned',
      materialReadiness: 'ready',
      machineReadiness: 'at_risk',
      deliveryRisk: 'high',
      riskReasons: JSON.stringify([
        'Scheduled directly on M-004 after OP-27 (Operation OP-28 cascade delay)',
        'Estimated dispatch delay +7.2 hours if M-004 enters unscheduled breakdown',
      ]),
      currentOperationId: 'OP-28',
      penaltyPerDayUsd: 14000,
    },
    {
      id: 'ORDER-1040',
      customer: 'Apex Propulsion Corp',
      product: 'Stage 2 Turbine Housing',
      quantity: 50,
      valueUsd: 160000,
      orderDate: '2026-09-15',
      dueDate: '2026-09-29T16:00:00',
      status: 'in_production',
      materialReadiness: 'ready',
      machineReadiness: 'ready',
      deliveryRisk: 'low',
      riskReasons: JSON.stringify(['On track. Operation OP-24 progressing at 75% on M-001.']),
      currentOperationId: 'OP-24',
      penaltyPerDayUsd: 12000,
    },
    {
      id: 'ORDER-1043',
      customer: 'Quantum Dynamic Robotics',
      product: 'Hydraulic Core Cylinder',
      quantity: 220,
      valueUsd: 88000,
      orderDate: '2026-09-21',
      dueDate: '2026-09-30T10:00:00',
      status: 'in_production',
      materialReadiness: 'ready',
      machineReadiness: 'ready',
      deliveryRisk: 'low',
      riskReasons: JSON.stringify(['Nominal execution on M-002 lathe.']),
      currentOperationId: 'OP-31',
      penaltyPerDayUsd: 6500,
    },
    {
      id: 'ORDER-1044',
      customer: 'HyperLink Rail Transit',
      product: 'Coupling Flange Assembly',
      quantity: 400,
      valueUsd: 92000,
      orderDate: '2026-09-22',
      dueDate: '2026-10-01T17:00:00',
      status: 'in_production',
      materialReadiness: 'ready',
      machineReadiness: 'ready',
      deliveryRisk: 'low',
      riskReasons: JSON.stringify(['Press operations proceeding normally on M-003.']),
      currentOperationId: 'OP-32',
      penaltyPerDayUsd: 5000,
    },
    {
      id: 'ORDER-1045',
      customer: 'Stratos Satellite Labs',
      product: 'Beryllium Solar Gimbal Bracket',
      quantity: 30,
      valueUsd: 140000,
      orderDate: '2026-09-23',
      dueDate: '2026-10-02T14:00:00',
      status: 'planned',
      materialReadiness: 'partial',
      machineReadiness: 'ready',
      deliveryRisk: 'medium',
      riskReasons: JSON.stringify([
        'Raw material MAT-021 buffer at low reserve threshold (40 kg remaining)',
        'Dependent on PO-902 shipment arriving on schedule',
      ]),
      penaltyPerDayUsd: 15000,
    },
    {
      id: 'ORDER-1046',
      customer: 'Siemens Energy Solutions',
      product: 'Gas Turbine Stator Ring',
      quantity: 15,
      valueUsd: 310000,
      orderDate: '2026-09-12',
      dueDate: '2026-10-05T12:00:00',
      status: 'planned',
      materialReadiness: 'ready',
      machineReadiness: 'ready',
      deliveryRisk: 'low',
      riskReasons: JSON.stringify(['Nominal lead time margin +48 hours.']),
      penaltyPerDayUsd: 22000,
    },
    {
      id: 'ORDER-1047',
      customer: 'Valence Medical Devices',
      product: 'Titanium Surgical Robot Arm Links',
      quantity: 140,
      valueUsd: 195000,
      orderDate: '2026-09-24',
      dueDate: '2026-10-06T18:00:00',
      status: 'planned',
      materialReadiness: 'ready',
      machineReadiness: 'ready',
      deliveryRisk: 'low',
      riskReasons: JSON.stringify(['Scheduled on Line 1 with full material reservation.']),
      penaltyPerDayUsd: 16000,
    },
  ];

  for (const o of ordersData) {
    await prisma.order.create({ data: o });
  }

  // 4. Operations
  const operationsData = [
    {
      id: 'OP-24',
      name: 'Turbine Housing Rough Milling',
      orderId: 'ORDER-1040',
      machineId: 'M-001',
      line: 'Line 1 - High-Precision Milling',
      durationHours: 6.0,
      scheduledStart: '2026-09-26T08:00:00',
      scheduledEnd: '2026-09-26T14:00:00',
      status: 'in_progress',
      progressPct: 75,
      delayHours: 0,
      requiredSkill: '5-Axis CNC Operation',
    },
    {
      id: 'OP-27',
      name: 'AeroTurbine Impeller High-Speed Finishing',
      orderId: 'ORDER-1042',
      machineId: 'M-004',
      alternativeMachineId: 'M-006',
      line: 'Line 2 - Stamping & Heavy Fabrication',
      durationHours: 8.5,
      scheduledStart: '2026-09-26T13:30:00',
      scheduledEnd: '2026-09-26T22:00:00',
      status: 'delayed',
      progressPct: 15,
      delayHours: 5.5,
      delayReason: 'Throttled feed rate due to M-004 excessive spindle vibration (>4.8 mm/s). Risk of blade chatter defect.',
      requiredSkill: 'CNC High-Speed Spindle Operation',
    },
    {
      id: 'OP-28',
      name: 'Precision Rotor Balancing & Boring',
      orderId: 'ORDER-1048',
      machineId: 'M-004',
      alternativeMachineId: 'M-006',
      line: 'Line 2 - Stamping & Heavy Fabrication',
      durationHours: 6.0,
      scheduledStart: '2026-09-26T22:30:00',
      scheduledEnd: '2026-09-27T04:30:00',
      status: 'scheduled',
      progressPct: 0,
      delayHours: 4.0,
      delayReason: 'Queued behind delayed OP-27 on M-004.',
      requiredSkill: 'Precision Dynamic Balancing',
    },
    {
      id: 'OP-31',
      name: 'Hydraulic Cylinder Precision Turning',
      orderId: 'ORDER-1043',
      machineId: 'M-002',
      line: 'Line 1 - High-Precision Milling',
      durationHours: 4.5,
      scheduledStart: '2026-09-26T11:00:00',
      scheduledEnd: '2026-09-26T15:30:00',
      status: 'in_progress',
      progressPct: 60,
      delayHours: 0,
      requiredSkill: 'CNC Turning & Threading',
    },
    {
      id: 'OP-32',
      name: 'High-Strength Flange Stamping Pass 1',
      orderId: 'ORDER-1044',
      machineId: 'M-003',
      line: 'Line 2 - Stamping & Heavy Fabrication',
      durationHours: 7.0,
      scheduledStart: '2026-09-26T09:00:00',
      scheduledEnd: '2026-09-26T16:00:00',
      status: 'in_progress',
      progressPct: 80,
      delayHours: 0,
      requiredSkill: 'Heavy Press Tooling',
    },
    {
      id: 'OP-35',
      name: 'Turbine Housing CMM Micron Inspection',
      orderId: 'ORDER-1040',
      machineId: 'M-005',
      line: 'Line 3 - Quality Assurance & Metrology',
      durationHours: 3.0,
      scheduledStart: '2026-09-26T15:00:00',
      scheduledEnd: '2026-09-26T18:00:00',
      status: 'scheduled',
      progressPct: 0,
      delayHours: 0,
      requiredSkill: 'Zeiss Calypso CMM Programming',
    },
  ];

  for (const op of operationsData) {
    await prisma.operation.create({ data: op });
  }

  // 5. Inventory Items
  const inventoryData = [
    {
      id: 'SP-104',
      name: 'High-Precision Ceramic Spindle Bearing (ISO P2)',
      category: 'spare_part',
      unit: 'sets',
      onHand: 2,
      reserved: 0,
      available: 2,
      reorderPoint: 2,
      leadTimeDays: 7,
      unitCostUsd: 1450,
      daysOfCover: 14,
      stockoutRisk: 'medium',
      storageLocation: 'Secure Toolroom Cage B-02',
      relatedMachineId: 'M-004',
      description: 'Matched hybrid ceramic angular contact bearing set (7014C). Critical spare for Makino M-004 high-speed spindle overhaul.',
    },
    {
      id: 'MAT-021',
      name: 'Aerospace Grade 5 Titanium Billet 180mm',
      category: 'raw_material',
      unit: 'kg',
      onHand: 420,
      reserved: 380,
      available: 40,
      reorderPoint: 150,
      leadTimeDays: 14,
      unitCostUsd: 85,
      daysOfCover: 3.5,
      stockoutRisk: 'high',
      storageLocation: 'Raw Stock Rack A-12',
      description: 'Ti-6Al-4V vacuum-arc remelted billet. Used for ORDER-1042 turbine impellers and ORDER-1045 gimbal brackets.',
    },
    {
      id: 'SP-108',
      name: 'Direct-Drive High-Resolution Rotary Encoder Ring',
      category: 'spare_part',
      unit: 'units',
      onHand: 4,
      reserved: 0,
      available: 4,
      reorderPoint: 2,
      leadTimeDays: 10,
      unitCostUsd: 890,
      daysOfCover: 28,
      stockoutRisk: 'low',
      storageLocation: 'Electrical Spares Drawer E-05',
      relatedMachineId: 'M-001',
      description: 'Optical incremental ring encoder for 5-axis rotary table positioning.',
    },
    {
      id: 'SP-112',
      name: 'Through-Spindle Coolant Rotary Union Seal Kit',
      category: 'spare_part',
      unit: 'kits',
      onHand: 6,
      reserved: 1,
      available: 5,
      reorderPoint: 3,
      leadTimeDays: 5,
      unitCostUsd: 320,
      daysOfCover: 21,
      stockoutRisk: 'low',
      storageLocation: 'Hydraulics Rack H-08',
      relatedMachineId: 'M-004',
      description: 'Silicon carbide dynamic seals rated for 70 bar high-pressure through-spindle coolant.',
    },
    {
      id: 'MAT-018',
      name: 'Inconel 718 High-Temp Nickel Alloy Bar',
      category: 'raw_material',
      unit: 'kg',
      onHand: 650,
      reserved: 300,
      available: 350,
      reorderPoint: 200,
      leadTimeDays: 18,
      unitCostUsd: 110,
      daysOfCover: 22,
      stockoutRisk: 'low',
      storageLocation: 'High-Temp Alloy Bay C-01',
      description: 'Heat-resistant nickel superalloy for gas turbine stator rings (ORDER-1046).',
    },
    {
      id: 'COMP-301',
      name: 'Bosch Rexroth Proportional Hydraulic Directional Valve',
      category: 'component',
      unit: 'units',
      onHand: 14,
      reserved: 4,
      available: 10,
      reorderPoint: 5,
      leadTimeDays: 12,
      unitCostUsd: 1280,
      daysOfCover: 25,
      stockoutRisk: 'low',
      storageLocation: 'Hydraulics Rack H-02',
      relatedMachineId: 'M-003',
      description: 'Electro-hydraulic servo valve for 500T press ram velocity profiling.',
    },
    {
      id: 'TOOL-502',
      name: 'Solid Carbide 5-Flute Endmill 16mm AlTiN',
      category: 'component',
      unit: 'units',
      onHand: 48,
      reserved: 24,
      available: 24,
      reorderPoint: 20,
      leadTimeDays: 4,
      unitCostUsd: 145,
      daysOfCover: 16,
      stockoutRisk: 'low',
      storageLocation: 'Automatic Tool Dispenser ATC-1',
      description: 'High-performance roughing and finishing endmill for titanium and stainless steels.',
    },
    {
      id: 'SP-119',
      name: 'Spindle Drive Timing Belt HDT-8M',
      category: 'spare_part',
      unit: 'units',
      onHand: 5,
      reserved: 0,
      available: 5,
      reorderPoint: 2,
      leadTimeDays: 6,
      unitCostUsd: 180,
      daysOfCover: 35,
      stockoutRisk: 'low',
      storageLocation: 'Mechanical Spares Drawer M-03',
      description: 'Reinforced polyurethane synchronous drive belt for auxiliary spindle gearbox.',
    },
    {
      id: 'MAT-034',
      name: 'Stainless Steel 316L Forged Flange Blank 240mm',
      category: 'raw_material',
      unit: 'units',
      onHand: 36,
      reserved: 18,
      available: 18,
      reorderPoint: 25,
      leadTimeDays: 9,
      unitCostUsd: 62,
      daysOfCover: 5.5,
      stockoutRisk: 'high',
      storageLocation: 'Reserve Overflow Rack D-02',
      description: 'Corrosion-resistant 316L forged blanks for Schuler M-003 flange stamping line.',
    },
    {
      id: 'SP-125',
      name: 'Heidenhain Linear Glass Scale Encoder 1200mm',
      category: 'spare_part',
      unit: 'units',
      onHand: 3,
      reserved: 0,
      available: 3,
      reorderPoint: 1,
      leadTimeDays: 16,
      unitCostUsd: 2100,
      daysOfCover: 45,
      stockoutRisk: 'low',
      storageLocation: 'Electrical Spares Drawer E-05',
      relatedMachineId: 'M-001',
      description: 'Ultra-precision closed-loop axis feedback scale for 5-axis CNC table.',
    },
  ];

  for (const item of inventoryData) {
    await prisma.inventoryItem.create({ data: item });
  }

  // 6. Inventory Transactions
  const transactionsData = [
    {
      id: 'TX-1092',
      timestamp: '2026-09-26T10:15:00',
      itemId: 'MAT-021',
      itemName: 'Aerospace Grade 5 Titanium Billet 180mm',
      type: 'issue',
      quantity: 60,
      referenceType: 'production_order',
      referenceId: 'ORDER-1042',
      performedBy: 'Zoe Martinez',
      notes: 'Issued material batch #T-9921 for OP-27 turbine impeller production.',
    },
    {
      id: 'TX-1093',
      timestamp: '2026-09-26T11:30:00',
      itemId: 'TOOL-502',
      itemName: 'Solid Carbide 5-Flute Endmill 16mm AlTiN',
      type: 'issue',
      quantity: 4,
      referenceType: 'production_order',
      referenceId: 'OP-24',
      performedBy: 'Elena Chen',
      notes: 'Replacement tooling for 5-axis titanium roughing cycle.',
    },
    {
      id: 'TX-1094',
      timestamp: '2026-09-26T12:45:00',
      itemId: 'SP-104',
      itemName: 'High-Precision Ceramic Spindle Bearing (ISO P2)',
      type: 'reservation',
      quantity: 1,
      referenceType: 'work_order',
      referenceId: 'WO-204',
      performedBy: 'NOVA Automated Safety Dispatch',
      notes: 'Pre-reserved for pending M-004 corrective spindle overhaul work order.',
    },
  ];

  for (const tx of transactionsData) {
    await prisma.inventoryTransaction.create({ data: tx });
  }

  // 7. Purchase Orders
  const purchaseOrdersData = [
    {
      id: 'PO-901',
      supplier: 'CeramTec Precision Bearing GmbH',
      itemId: 'SP-104',
      itemName: 'High-Precision Ceramic Spindle Bearing (ISO P2)',
      quantity: 4,
      unitPriceUsd: 1450,
      totalPriceUsd: 5800,
      orderDate: '2026-09-22',
      expectedDelivery: '2026-09-29',
      status: 'order_placed',
      risk: 'low',
      riskNotes: 'Confirmed in factory final QA. Tracking carrier DHL Express Air.',
    },
    {
      id: 'PO-902',
      supplier: 'Apex Titanium Forgings International',
      itemId: 'MAT-021',
      itemName: 'Aerospace Grade 5 Titanium Billet 180mm',
      quantity: 500,
      unitPriceUsd: 85,
      totalPriceUsd: 42500,
      orderDate: '2026-09-18',
      expectedDelivery: '2026-09-30',
      status: 'in_transit',
      risk: 'medium',
      riskNotes: 'Customs port clearance delay estimated at +36 hours. Monitored for ORDER-1045 impact.',
    },
    {
      id: 'PO-903',
      supplier: 'Freudenberg Sealing Technologies',
      itemId: 'SP-112',
      itemName: 'Through-Spindle Coolant Rotary Union Seal Kit',
      quantity: 10,
      unitPriceUsd: 320,
      totalPriceUsd: 3200,
      orderDate: '2026-09-15',
      expectedDelivery: '2026-09-24',
      status: 'delivered',
      risk: 'low',
      riskNotes: 'Goods received and inspected at Bay 4 dock.',
    },
    {
      id: 'PO-904',
      supplier: 'Kennametal Industrial Tools',
      itemId: 'TOOL-502',
      itemName: 'Solid Carbide 5-Flute Endmill 16mm AlTiN',
      quantity: 50,
      unitPriceUsd: 145,
      totalPriceUsd: 7250,
      orderDate: '2026-09-25',
      expectedDelivery: '2026-09-29',
      status: 'approved',
      risk: 'low',
      riskNotes: 'Standard 4-day replenishment cycle.',
    },
  ];

  for (const po of purchaseOrdersData) {
    await prisma.purchaseOrder.create({ data: po });
  }

  // 8. Maintenance Work Orders
  const workOrdersData = [
    {
      id: 'WO-204',
      machineId: 'M-004',
      machineName: 'Makino Multi-Spindle High-Speed Milling Cell',
      issue: 'Abnormal spindle bearing vibration (4.85 mm/s > 3.20 mm/s prototype threshold). Cage harmonics detected at 1,840 Hz.',
      priority: 'critical',
      type: 'corrective',
      technicianId: 'EMP-01',
      technicianName: 'Marcus Vance',
      requiredSkill: 'CNC Vibration Diagnostics Level 3',
      sparePartsChecked: true,
      status: 'open',
      created: '2026-09-26T12:30:00',
      dueDate: '2026-09-27T08:00:00',
      estimatedDurationHours: 6.5,
      notes: 'Spindle bearing replacement required. Vibration telemetry demonstrates accelerated degradation. Failure to act within 8h creates high risk of catastrophic spindle seizure.',
      sparePartIds: ['SP-104'],
    },
    {
      id: 'WO-201',
      machineId: 'M-002',
      machineName: 'DMG Mori Precision Turning Lathe',
      issue: 'Quarterly hydraulic filter replacement & way-lube pressure calibration',
      priority: 'medium',
      type: 'preventive',
      technicianId: 'EMP-03',
      technicianName: 'David Kalu',
      requiredSkill: 'Hydraulics',
      sparePartsChecked: true,
      status: 'in_progress',
      created: '2026-09-26T08:00:00',
      dueDate: '2026-09-26T16:00:00',
      estimatedDurationHours: 3.0,
      notes: 'Routine 500-hour service interval. Filter pressure drop nominal.',
      sparePartIds: ['SP-112'],
    },
    {
      id: 'WO-203',
      machineId: 'M-003',
      machineName: 'Schuler Automated 500T Stamping Press',
      issue: 'Pressure transducer zero-drift recalibration',
      priority: 'low',
      type: 'preventive',
      technicianId: 'EMP-05',
      technicianName: 'Tomasz Nowak',
      requiredSkill: 'PLC Troubleshooting',
      sparePartsChecked: true,
      status: 'completed',
      created: '2026-09-25T14:00:00',
      dueDate: '2026-09-25T18:00:00',
      estimatedDurationHours: 2.0,
      actualDurationHours: 1.8,
      notes: 'Recalibrated via Beckhoff TwinCAT diagnostic console. Drift within 0.2% tolerance.',
      sparePartIds: [],
    },
  ];

  for (const wo of workOrdersData) {
    const { sparePartIds, ...woFields } = wo;
    await prisma.maintenanceWorkOrder.create({ data: woFields });
    for (const partId of sparePartIds) {
      await prisma.workOrderSparePart.create({
        data: {
          workOrderId: wo.id,
          sparePartId: partId,
        },
      });
    }
  }

  // 9. Quality Inspections
  const qualityData = [
    {
      id: 'QI-404',
      timestamp: '2026-09-26T12:00:00',
      machineId: 'M-004',
      machineName: 'Makino Multi-Spindle High-Speed Milling Cell',
      line: 'Line 2 - Stamping & Heavy Fabrication',
      batchId: 'BATCH-8821',
      productId: 'PROD-TI-01',
      productName: 'Titanium Turbine Impeller Array v4',
      inspectedUnits: 40,
      defectUnits: 3,
      defectRatePpm: 75000,
      spcSignal: 'out_of_control',
      status: 'warning',
      defectsJson: JSON.stringify([
        { type: 'Spindle chatter wave marks (Ra > 0.8µm)', count: 2 },
        { type: 'Micro-burr on trailing edge vane', count: 1 },
      ]),
      correctiveActionId: 'WO-204',
    },
    {
      id: 'QI-401',
      timestamp: '2026-09-26T11:00:00',
      machineId: 'M-001',
      machineName: 'Hermle 5-Axis CNC Mill Alpha',
      line: 'Line 1 - High-Precision Milling',
      batchId: 'BATCH-8819',
      productId: 'PROD-TH-02',
      productName: 'Stage 2 Turbine Housing',
      inspectedUnits: 25,
      defectUnits: 0,
      defectRatePpm: 0,
      spcSignal: 'in_control',
      status: 'passed',
      defectsJson: JSON.stringify([]),
    },
    {
      id: 'QI-402',
      timestamp: '2026-09-26T10:30:00',
      machineId: 'M-002',
      machineName: 'DMG Mori Precision Turning Lathe',
      line: 'Line 1 - High-Precision Milling',
      batchId: 'BATCH-8818',
      productId: 'PROD-HC-04',
      productName: 'Hydraulic Core Cylinder',
      inspectedUnits: 60,
      defectUnits: 1,
      defectRatePpm: 16666,
      spcSignal: 'in_control',
      status: 'passed',
      defectsJson: JSON.stringify([{ type: 'Thread lead minor deviation', count: 1 }]),
    },
  ];

  for (const qi of qualityData) {
    await prisma.qualityInspection.create({ data: qi });
  }

  // 10. Alerts
  const alertsData = [
    {
      id: 'AL-101',
      priority: 'critical',
      issue: 'Machine M-004 abnormal spindle vibration (4.85 mm/s > 3.20 mm/s prototype threshold)',
      impact: 'Accelerated bearing wear, surface chatter defect rate at 75,000 PPM, and imminent schedule disruption for ORDER-1042 (₹2,45,000 value at risk).',
      owner: 'Marcus Vance (Senior Diagnostic Specialist)',
      recommendedAction: 'Execute corrective maintenance WO-204 and simulate schedule reroute to standby cell M-006.',
      status: 'active',
      timestamp: '2026-09-26T12:45:00',
      relatedModule: 'machines',
      targetId: 'M-004',
    },
    {
      id: 'AL-102',
      priority: 'high',
      issue: 'Customer Delivery Risk: ORDER-1042 (SkyVector Aerospace)',
      impact: 'Buffer to contractual delivery SLA collapsed to 1.5h due to M-004 cycle delay. Contractual penalty of ₹18,500/day applies.',
      owner: 'Liam O’Connor (Production Scheduler)',
      recommendedAction: 'Open What-If Simulator and evaluate re-allocating OP-27 to standby CNC M-006.',
      status: 'active',
      timestamp: '2026-09-26T13:00:00',
      relatedModule: 'orders',
      targetId: 'ORDER-1042',
    },
    {
      id: 'AL-103',
      priority: 'medium',
      issue: 'Inventory Low Buffer: Titanium Billet MAT-021',
      impact: 'Available stock (40 kg) below reorder safety buffer (150 kg). PO-902 delayed in customs transit.',
      owner: 'Zoe Martinez (Logistics)',
      recommendedAction: 'Contact Apex Titanium Forgings to expedite customs dispatch or hold non-priority reservation.',
      status: 'acknowledged',
      timestamp: '2026-09-26T11:15:00',
      relatedModule: 'inventory',
      targetId: 'MAT-021',
    },
    {
      id: 'AL-104',
      priority: 'low',
      issue: 'Preventive Maintenance Due: M-003 Stamping Press',
      impact: 'Scheduled 500-hour hydraulic oil filtration due in 48 hours.',
      owner: 'David Kalu (Maintenance)',
      recommendedAction: 'Confirm maintenance window during upcoming shift changeover.',
      status: 'acknowledged',
      timestamp: '2026-09-26T09:00:00',
      relatedModule: 'maintenance',
      targetId: 'M-003',
    },
  ];

  for (const alert of alertsData) {
    await prisma.alert.create({ data: alert });
  }

  // 11. Recommendations
  const recommendationsData = [
    {
      id: 'REC-01',
      title: 'Machine M-004 Spindle Overhaul & Production Schedule Reroute',
      priority: 'critical',
      targetEntity: 'M-004 / OP-27 / ORDER-1042',
      category: 'machine_health',
      what: 'Machine M-004 spindle vibration reached 4.85 mm/s, exceeding safety envelope (+51.6% above baseline). Inspection QI-404 confirmed micro-chatter marks.',
      why: 'Continued operation risks catastrophic spindle bearing seizure (₹35,000 rebuild cost) and guaranteed failure of ₹2,45,000 SkyVector Aerospace customer order.',
      evidence: '4-hour telemetry trend exhibits sharp exponential ramp from 2.95 mm/s to 4.85 mm/s; Quality inspection batch B-8821 rejected 2 out of 40 units for Ra finish > 0.8µm.',
      method: 'Prototype threshold-based telemetry anomaly detection & dynamic schedule dependency graph analysis.',
      recommendedAction: 'Take M-004 offline for 6.5h bearing replacement; dispatch Marcus Vance with reserved part SP-104; reroute remaining OP-27 finishing to Standby Cell M-006.',
      estimatedImpact: 'Prevents estimated ₹48,000 in unscheduled downtime and SLA late penalties; preserves 100% on-time delivery for ORDER-1042.',
      status: 'pending',
      actionType: 'reroute_operation',
      actionPayloadJson: JSON.stringify({
        machineId: 'M-004',
        workOrderId: 'WO-204',
        operationId: 'OP-27',
        targetMachineId: 'M-006',
      }),
    },
    {
      id: 'REC-02',
      title: 'Titanium Billet MAT-021 Expedited Replenishment',
      priority: 'high',
      targetEntity: 'MAT-021 / PO-902',
      category: 'material_shortage',
      what: 'Available inventory for Titanium Billet MAT-021 stands at 40 kg against 150 kg minimum reorder safety margin.',
      why: 'Upcoming order ORDER-1045 for Stratos Satellite Labs requires 120 kg within 48 hours. Supplier shipment PO-902 faces +36h customs clearance delay.',
      evidence: 'Real-time inventory reserve consumption ledger; Automated customs tracking API alert from DHL Freight.',
      method: 'Dynamic days-of-cover burn rate calculation vs procurement lead-time delta.',
      recommendedAction: 'Trigger air-freight hot-shot expediting fee (₹650) to clear port shipment PO-902 priority lane.',
      estimatedImpact: 'Eliminates 3-day production freeze on Line 1; protects ₹1,40,000 revenue.',
      status: 'pending',
      actionType: 'expedite_procurement',
      actionPayloadJson: JSON.stringify({
        poId: 'PO-902',
      }),
    },
  ];

  for (const rec of recommendationsData) {
    await prisma.decisionRecommendation.create({ data: rec });
  }

  // 12. WhatIfScenario
  const scenarioData = {
    id: 'SCENARIO-01',
    title: 'M-004 Bearing Overhaul + Reroute OP-27 to Standby M-006',
    description: 'Test operational consequences of pulling M-004 for a 6.5h maintenance window while dynamically rerouting finishing operations to Mazak Standby Cell M-006.',
    type: 'machine_offline',
    parametersJson: JSON.stringify({
      machineId: 'M-004',
      downtimeHours: 6.5,
      rerouteToMachineId: 'M-006',
      expediteSparePart: true,
    }),
    currentMetricsJson: JSON.stringify({
      productionOutputUnits: 432,
      oeePct: 78.4,
      activeOrders: 8,
      ordersAtRisk: 2,
      machineAvailabilityPct: 83.3,
      estimatedDowntimeHours: 14.5,
      laborOvertimeCostUsd: 4200,
      totalCostUsd: 84600,
      onTimeDeliveryPct: 75.0,
    }),
    simulatedMetricsJson: JSON.stringify({
      productionOutputUnits: 486,
      oeePct: 88.2,
      activeOrders: 8,
      ordersAtRisk: 0,
      machineAvailabilityPct: 94.0,
      estimatedDowntimeHours: 6.5,
      laborOvertimeCostUsd: 1800,
      totalCostUsd: 52400,
      onTimeDeliveryPct: 100.0,
    }),
    impactChainJson: JSON.stringify([
      { stage: 'Machine Telemetry', description: 'M-004 taken offline cleanly under scheduled maintenance window.', severity: 'nominal' },
      { stage: 'Maintenance Dispatch', description: 'WO-204 assigned to Marcus Vance; SP-104 issued from stock.', severity: 'nominal' },
      { stage: 'Line Capacity Reroute', description: 'OP-27 finishing transferred to Mazak M-006 standby cell.', severity: 'nominal' },
      { stage: 'Production Schedule', description: 'Timeline recovered: OP-27 completes with +2.5h delivery buffer margin.', severity: 'nominal' },
      { stage: 'Customer Orders', description: 'ORDER-1042 and ORDER-1048 risk downgraded from HIGH to LOW.', severity: 'nominal' },
      { stage: 'Financial Outcome', description: '₹32,200 net operational savings; SLA late penalties avoided.', severity: 'nominal' },
    ]),
    consequencesJson: JSON.stringify({
      affectedOperations: ['OP-27', 'OP-28'],
      affectedOrders: ['ORDER-1042', 'ORDER-1048'],
      costDeltaUsd: -32200,
      delayDeltaHours: -5.5,
      oeeDeltaPct: 9.8,
    }),
  };

  await prisma.whatIfScenario.create({ data: scenarioData });

  // 13. App Users
  const usersData = [
    {
      id: 'user-admin',
      name: 'Admin User',
      email: 'admin.user@novacommand.io',
      role: 'ADMIN',
      title: 'System Administrator & Plant Director',
      initials: 'AU',
      department: 'Executive Operations',
      avatarBg: 'bg-purple-600 text-white',
      description: 'Full access to all application modules, data, configurations, and user management.',
    },
    {
      id: 'user-manager',
      name: 'Manager User',
      email: 'manager.user@novacommand.io',
      role: 'MANAGER',
      title: 'Operations & Production Manager',
      initials: 'MU',
      department: 'Shop Floor Operations',
      avatarBg: 'bg-blue-600 text-white',
      description: 'Access to operational modules: Command Center, Production, Factory Floor, Machines, Maintenance, Inventory, Procurement, Analytics.',
    },
    {
      id: 'user-planner',
      name: 'Rahul Sharma',
      email: 'rahul.sharma@novacommand.io',
      role: 'PRODUCTION_PLANNER',
      title: 'Lead Production Planner',
      initials: 'RS',
      department: 'Production Planning & Control',
      avatarBg: 'bg-amber-600 text-white',
      description: 'Manages production schedules, machine allocation, capacity, material readiness, and order priorities.',
    },
    {
      id: 'user-inspector',
      name: 'Priya Das',
      email: 'priya.das@novacommand.io',
      role: 'QUALITY_INSPECTOR',
      title: 'Senior Quality Inspector',
      initials: 'PD',
      department: 'Quality Assurance & Metrology',
      avatarBg: 'bg-emerald-600 text-white',
      description: 'Monitors inspections, defects, quality trends, SPC data, and corrective actions.',
    },
    {
      id: 'user-hr',
      name: 'HR User',
      email: 'hr.user@novacommand.io',
      role: 'HR',
      title: 'Human Resources & People Operations',
      initials: 'HR',
      department: 'Human Resources',
      avatarBg: 'bg-teal-600 text-white',
      description: 'Access to Command Center, Workforce, employee information, and HR analytics.',
    },
  ];

  for (const u of usersData) {
    await prisma.appUser.create({ data: u });
  }

  // 14. Seed Initial Audit Logs
  const auditLogsData = [
    {
      id: 'AUDIT-101',
      user: 'Rahul Sharma',
      role: 'PRODUCTION_PLANNER',
      action: 'Changed production schedule for Order O-1024 (Shifted start by +1.5h to ensure material staging)',
      module: 'Production Planning',
      timestamp: '2026-10-02T06:15:00Z',
      affectedRecord: 'ORDER-1024',
      previousValue: 'Start 07:00',
      newValue: 'Start 08:30',
    },
    {
      id: 'AUDIT-102',
      user: 'Priya Das',
      role: 'QUALITY_INSPECTOR',
      action: 'Failed quality inspection for Batch B-204 on Machine M-004 (Excessive surface waviness Ra > 0.8µm)',
      module: 'Quality',
      timestamp: '2026-10-02T06:45:00Z',
      affectedRecord: 'BATCH-B204',
      previousValue: 'Pending Inspection',
      newValue: 'REJECTED (SPC Out-of-Control)',
    },
    {
      id: 'AUDIT-103',
      user: 'Rahul Sharma',
      role: 'PRODUCTION_PLANNER',
      action: 'Evaluated machine allocation for OP-27 on M-004 and simulated Standby Cell M-006 rerouting',
      module: 'What-If Simulator',
      timestamp: '2026-10-02T07:10:00Z',
      affectedRecord: 'OP-27 (M-004)',
      previousValue: 'M-004 Allocation',
      newValue: 'M-006 Standby Proposed',
    },
    {
      id: 'AUDIT-104',
      user: 'Priya Das',
      role: 'QUALITY_INSPECTOR',
      action: 'Created Corrective Action CA-204: Spindle bearing harmonic vibration investigation',
      module: 'Quality',
      timestamp: '2026-10-02T07:25:00Z',
      affectedRecord: 'CA-204',
      previousValue: 'N/A',
      newValue: 'Open (Assigned: Marcus Vance)',
    },
    {
      id: 'AUDIT-105',
      user: 'Admin User',
      role: 'ADMIN',
      action: 'Approved maintenance work order WO-204 and authorized spare bearing requisition',
      module: 'Decision Center',
      timestamp: '2026-10-02T07:30:00Z',
      affectedRecord: 'WO-204',
      previousValue: 'Draft',
      newValue: 'Approved & In-Progress',
    },
  ];

  for (const log of auditLogsData) {
    await (prisma as any).auditLog.create({ data: log });
  }

  // 15. Seed Initial Corrective Actions
  const correctiveActionsData = [
    {
      id: 'CA-204',
      inspectionId: 'QI-404',
      machineId: 'M-004',
      batchId: 'BATCH-8821',
      title: 'Eliminate Spindle Chatter Waves & Harmonic Runout',
      description: 'Dimensional drift and surface roughness Ra > 0.8µm observed on Batch B-8821. Perform full spindle bearing replacement and dynamic vibration calibration.',
      rootCause: 'Accelerated bearing race spalling under high mechanical feed load',
      status: 'investigating',
      assignedTo: 'Marcus Vance (Senior Mechatronics)',
      dueDate: 'Today, 16:00',
      createdAt: '2026-10-02T07:00:00Z',
      priority: 'critical',
    },
    {
      id: 'CA-202',
      inspectionId: 'QI-402',
      machineId: 'M-002',
      batchId: 'BATCH-8799',
      title: 'Verify Coolant Flow & Thermal Compensation Sensor',
      description: 'Minor thermal drift causing 12µm bore variance in titanium housings.',
      rootCause: 'Partially clogged coolant nozzle valve',
      status: 'implemented',
      assignedTo: 'Elena Chen (Machining Lead)',
      dueDate: 'Tomorrow, 12:00',
      createdAt: '2026-10-01T15:30:00Z',
      priority: 'high',
    },
  ];

  for (const ca of correctiveActionsData) {
    await (prisma as any).correctiveAction.create({ data: ca });
  }

  // 15b. Seed Supply Chain Intelligence Profiles (Synthetic Demo Dataset linked to live POs & SKUs)
  const suppliersData = [
    {
      id: 'SUP-001',
      name: 'Apex Titanium Forgings International',
      region: 'Rotterdam Hub, EU',
      tier: 'Tier 1 Strategic',
      category: 'Raw Materials',
      suppliedItemIds: JSON.stringify(['MAT-021']),
      onTimeDeliveryPct: 71.5,
      fulfillmentRatePct: 84.0,
      qualityPassPct: 95.8,
      avgDelayDays: 3.4,
      supplyConsistencyPct: 68.0,
      leadTimeDays: 14,
      unitPriceIndex: 100,
      activeContractValueUsd: 245000,
      isAlternative: false,
      notes: 'Synthetic demo supplier profile. Customs clearance bottlenecks at Rotterdam terminal impacting Ti-6Al-4V shipments (PO-902).',
    },
    {
      id: 'SUP-002',
      name: 'CeramTec Precision Bearing GmbH',
      region: 'Stuttgart, DE',
      tier: 'Tier 1 Critical',
      category: 'Precision Spares',
      suppliedItemIds: JSON.stringify(['SP-104', 'SP-108']),
      onTimeDeliveryPct: 91.2,
      fulfillmentRatePct: 96.5,
      qualityPassPct: 99.4,
      avgDelayDays: 0.9,
      supplyConsistencyPct: 92.0,
      leadTimeDays: 7,
      unitPriceIndex: 100,
      activeContractValueUsd: 118000,
      isAlternative: false,
      notes: 'Primary ISO P2 hybrid ceramic bearing supplier for Makino M-004 spindles (PO-901).',
    },
    {
      id: 'SUP-003',
      name: 'Freudenberg Sealing Technologies',
      region: 'Weinheim, DE',
      tier: 'Tier 1 Standard',
      category: 'Spares & Seals',
      suppliedItemIds: JSON.stringify(['SP-112', 'SP-119']),
      onTimeDeliveryPct: 97.4,
      fulfillmentRatePct: 98.8,
      qualityPassPct: 99.6,
      avgDelayDays: 0.2,
      supplyConsistencyPct: 96.5,
      leadTimeDays: 5,
      unitPriceIndex: 100,
      activeContractValueUsd: 64000,
      isAlternative: false,
      notes: 'High-consistency partner with automated Kanban replenishment (PO-903 delivered on schedule).',
    },
    {
      id: 'SUP-004',
      name: 'Kennametal Industrial Tools',
      region: 'Pittsburgh, US',
      tier: 'Tier 1 Standard',
      category: 'Cutting Tooling',
      suppliedItemIds: JSON.stringify(['TOOL-502']),
      onTimeDeliveryPct: 94.6,
      fulfillmentRatePct: 97.2,
      qualityPassPct: 98.9,
      avgDelayDays: 0.6,
      supplyConsistencyPct: 94.0,
      leadTimeDays: 4,
      unitPriceIndex: 100,
      activeContractValueUsd: 89000,
      isAlternative: false,
      notes: 'Consistent 4-day air freight cadence for solid carbide AlTiN endmills (PO-904).',
    },
    {
      id: 'SUP-005',
      name: 'Vanguard Superalloys Corp',
      region: 'Sheffield, UK',
      tier: 'Tier 1 Strategic',
      category: 'Raw Materials',
      suppliedItemIds: JSON.stringify(['MAT-018']),
      onTimeDeliveryPct: 81.0,
      fulfillmentRatePct: 89.5,
      qualityPassPct: 96.2,
      avgDelayDays: 2.1,
      supplyConsistencyPct: 79.0,
      leadTimeDays: 18,
      unitPriceIndex: 102,
      activeContractValueUsd: 192000,
      isAlternative: false,
      notes: 'Vacuum-melted Inconel 718 supplier; long 18-day metallurgical certification lead time.',
    },
    {
      id: 'SUP-006',
      name: 'Bosch Rexroth Industrial Hydraulics',
      region: 'Lohr am Main, DE',
      tier: 'Tier 1 Critical',
      category: 'Electro-Hydraulics',
      suppliedItemIds: JSON.stringify(['COMP-301']),
      onTimeDeliveryPct: 86.5,
      fulfillmentRatePct: 92.0,
      qualityPassPct: 98.1,
      avgDelayDays: 1.5,
      supplyConsistencyPct: 84.5,
      leadTimeDays: 12,
      unitPriceIndex: 100,
      activeContractValueUsd: 134000,
      isAlternative: false,
      notes: 'Proportional servo valve OEM; moderate allocation constraint on semiconductor driver boards.',
    },
    {
      id: 'SUP-007',
      name: 'ATI Specialty Titanium & Alloys',
      region: 'Albany, US',
      tier: 'Qualified Backup',
      category: 'Raw Materials',
      suppliedItemIds: JSON.stringify(['MAT-021']),
      onTimeDeliveryPct: 95.8,
      fulfillmentRatePct: 97.5,
      qualityPassPct: 99.1,
      avgDelayDays: 0.4,
      supplyConsistencyPct: 94.8,
      leadTimeDays: 8,
      unitPriceIndex: 107,
      activeContractValueUsd: 45000,
      isAlternative: true,
      alternativeForId: 'SUP-001',
      notes: 'Qualified aerospace backup for MAT-021 (+7% unit premium, 6 days faster air-certified lead time).',
    },
    {
      id: 'SUP-008',
      name: 'Timken Aerospace Precision Bearings',
      region: 'Keene, US',
      tier: 'Qualified Backup',
      category: 'Precision Spares',
      suppliedItemIds: JSON.stringify(['SP-104']),
      onTimeDeliveryPct: 96.4,
      fulfillmentRatePct: 98.0,
      qualityPassPct: 99.5,
      avgDelayDays: 0.3,
      supplyConsistencyPct: 95.2,
      leadTimeDays: 5,
      unitPriceIndex: 105,
      activeContractValueUsd: 32000,
      isAlternative: true,
      alternativeForId: 'SUP-002',
      notes: 'Drop-in ISO P2 ceramic bearing secondary source for M-004 high-speed spindle.',
    },
  ];

  for (const sup of suppliersData) {
    await prisma.supplierProfile.create({ data: sup });
  }

  // 15c. Seed Historical Monthly Demand Time-Series (Synthetic Demo Baseline, 8 months per key SKU)
  const monthlySeries: Record<string, { unit: string; base: number[]; predOffset: number[] }> = {
    'MAT-021': {
      unit: 'kg',
      base: [410, 445, 470, 520, 560, 610, 655, 720],
      predOffset: [8, -12, 10, -18, 15, -14, 18, -22],
    },
    'MAT-018': {
      unit: 'kg',
      base: [320, 340, 335, 365, 390, 405, 425, 450],
      predOffset: [-10, 12, -8, 14, -12, 10, -15, 11],
    },
    'SP-104': {
      unit: 'sets',
      base: [2, 2, 3, 2, 3, 4, 3, 5],
      predOffset: [0, 0, -1, 0, 0, -1, 0, -1],
    },
    'TOOL-502': {
      unit: 'units',
      base: [38, 42, 44, 48, 52, 55, 58, 64],
      predOffset: [2, -1, 2, -3, 2, -2, 3, -2],
    },
    'COMP-301': {
      unit: 'units',
      base: [6, 7, 8, 8, 9, 10, 11, 12],
      predOffset: [0, -1, 1, 0, -1, 1, 0, -1],
    },
    'SP-112': {
      unit: 'kits',
      base: [3, 4, 3, 4, 5, 4, 5, 6],
      predOffset: [0, -1, 0, 0, -1, 0, 0, -1],
    },
  };

  const monthLabels = [
    { date: '2026-02-01', label: 'Feb 2026' },
    { date: '2026-03-01', label: 'Mar 2026' },
    { date: '2026-04-01', label: 'Apr 2026' },
    { date: '2026-05-01', label: 'May 2026' },
    { date: '2026-06-01', label: 'Jun 2026' },
    { date: '2026-07-01', label: 'Jul 2026' },
    { date: '2026-08-01', label: 'Aug 2026' },
    { date: '2026-09-01', label: 'Sep 2026' },
  ];

  const itemNamesMap: Record<string, string> = {
    'MAT-021': 'Aerospace Grade 5 Titanium Billet 180mm',
    'MAT-018': 'Inconel 718 High-Temp Nickel Alloy Bar',
    'SP-104': 'High-Precision Ceramic Spindle Bearing (ISO P2)',
    'TOOL-502': 'Solid Carbide 5-Flute Endmill 16mm AlTiN',
    'COMP-301': 'Bosch Rexroth Proportional Hydraulic Directional Valve',
    'SP-112': 'Through-Spindle Coolant Rotary Union Seal Kit',
  };

  let dhCounter = 1;
  for (const [itemId, series] of Object.entries(monthlySeries)) {
    for (let i = 0; i < monthLabels.length; i++) {
      const actual = series.base[i];
      const predicted = Math.max(1, actual + series.predOffset[i]);
      await prisma.demandHistory.create({
        data: {
          id: `DH-${String(dhCounter++).padStart(3, '0')}`,
          itemId,
          itemName: itemNamesMap[itemId] || itemId,
          periodDate: monthLabels[i].date,
          periodLabel: monthLabels[i].label,
          actualDemand: actual,
          predictedDemand: predicted,
          unit: series.unit,
        },
      });
    }
  }

  // 15d. Seed AI Quality Inspection Demo Records (clearly labeled DEMO MODE baselines)
  const aiQualityData = [
    {
      id: 'AIQ-501',
      productId: 'PROD-TI-01',
      productCategory: 'Turbine Impeller',
      batchNumber: 'BATCH-8821',
      machineId: 'M-004',
      line: 'Line 2 - Stamping & Heavy Fabrication',
      timestamp: '2026-11-28T02:15:00Z',
      imageDataUrl: '/samples/sample_impeller_scratch.jpg',
      modelName: 'DEMO MODE · Pre-Annotated YOLOv8 Baseline',
      isDemoSample: true,
      aiDecision: 'REJECT',
      finalDecision: 'REJECT',
      humanCorrected: false,
      overallConfidence: 94.2,
      defectsJson: JSON.stringify([
        {
          id: 'DEF-1',
          type: 'Surface Scratch',
          severity: 'critical',
          confidence: 94.2,
          location: 'Center Blade Leading Face',
          bbox: { x: 38, y: 34, width: 17, height: 18 },
        },
        {
          id: 'DEF-2',
          type: 'Deformation',
          severity: 'high',
          confidence: 89.6,
          location: 'Left Blade Trailing Edge (Chatter)',
          bbox: { x: 24, y: 34, width: 14, height: 22 },
        },
      ]),
      recommendedAction:
        'Quarantine BATCH-8821 unit, inspect M-004 spindle bearing (WO-204), and reroute OP-27 finishing to M-006.',
      linkedQualityInspectionId: 'QI-404',
    },
    {
      id: 'AIQ-502',
      productId: 'PROD-CF-03',
      productCategory: 'Coupling Flange',
      batchNumber: 'BATCH-8825',
      machineId: 'M-003',
      line: 'Line 2 - Stamping & Heavy Fabrication',
      timestamp: '2026-11-27T18:40:00Z',
      imageDataUrl: '/samples/sample_flange_crack.jpg',
      modelName: 'DEMO MODE · Pre-Annotated YOLOv8 Baseline',
      isDemoSample: true,
      aiDecision: 'REJECT',
      finalDecision: 'REJECT',
      humanCorrected: false,
      overallConfidence: 96.4,
      defectsJson: JSON.stringify([
        {
          id: 'DEF-3',
          type: 'Crack',
          severity: 'critical',
          confidence: 96.4,
          location: 'Bolt Hole Web to Outer Rim',
          bbox: { x: 43, y: 49, width: 10, height: 26 },
        },
        {
          id: 'DEF-4',
          type: 'Deformation',
          severity: 'high',
          confidence: 87.8,
          location: 'Outer Flange Rim Edge',
          bbox: { x: 52, y: 43, width: 17, height: 12 },
        },
      ]),
      recommendedAction:
        'Reject coupling flange immediately; verify hydraulic press tonnage profile on M-003 and inspect die alignment.',
    },
    {
      id: 'AIQ-503',
      productId: 'PROD-HC-04',
      productCategory: 'Hydraulic Cylinder',
      batchNumber: 'BATCH-8818',
      machineId: 'M-002',
      line: 'Line 1 - High-Precision Milling',
      timestamp: '2026-11-27T14:20:00Z',
      imageDataUrl: '/samples/sample_cylinder_pass.jpg',
      modelName: 'DEMO MODE · Pre-Annotated YOLOv8 Baseline',
      isDemoSample: true,
      aiDecision: 'PASS',
      finalDecision: 'PASS',
      humanCorrected: false,
      overallConfidence: 98.5,
      defectsJson: JSON.stringify([]),
      recommendedAction: 'Release unit to packing & downstream ORDER-1043 shipment.',
      linkedQualityInspectionId: 'QI-402',
    },
    {
      id: 'AIQ-504',
      productId: 'PROD-TH-02',
      productCategory: 'Turbine Housing',
      batchNumber: 'BATCH-8799',
      machineId: 'M-001',
      line: 'Line 1 - High-Precision Milling',
      timestamp: '2026-11-26T16:10:00Z',
      imageDataUrl: '/samples/sample_impeller_scratch.jpg',
      modelName: 'DEMO MODE · Pre-Annotated YOLOv8 Baseline',
      isDemoSample: true,
      aiDecision: 'NEEDS_REVIEW',
      finalDecision: 'PASS',
      humanCorrected: true,
      correctedBy: 'Priya Das (QUALITY_INSPECTOR)',
      correctionNotes: 'Verified optical reflection artifact under polarized CMM lamp; surface Ra = 0.38µm within tolerance.',
      correctedAt: '2026-11-26T16:45:00Z',
      overallConfidence: 68.4,
      defectsJson: JSON.stringify([
        {
          id: 'DEF-5',
          type: 'Colour Irregularity',
          severity: 'low',
          confidence: 68.4,
          location: 'Upper Specular Face',
          bbox: { x: 40, y: 36, width: 15, height: 14 },
        },
      ]),
      recommendedAction: 'Monitor coolant nozzle flow; no structural rework required.',
      linkedQualityInspectionId: 'QI-401',
    },
    {
      id: 'AIQ-505',
      productId: 'PROD-TI-02',
      productCategory: 'Turbine Impeller',
      batchNumber: 'BATCH-8821',
      machineId: 'M-004',
      line: 'Line 2 - Stamping & Heavy Fabrication',
      timestamp: '2026-11-25T11:30:00Z',
      imageDataUrl: '/samples/sample_impeller_scratch.jpg',
      modelName: 'DEMO MODE · Pre-Annotated YOLOv8 Baseline',
      isDemoSample: true,
      aiDecision: 'NEEDS_REVIEW',
      finalDecision: 'NEEDS_REVIEW',
      humanCorrected: false,
      overallConfidence: 71.5,
      defectsJson: JSON.stringify([
        {
          id: 'DEF-6',
          type: 'Surface Scratch',
          severity: 'medium',
          confidence: 71.5,
          location: 'Blade Edge Transition',
          bbox: { x: 35, y: 33, width: 16, height: 17 },
        },
      ]),
      recommendedAction: 'Hold for manual profilometer Ra verification by Senior Quality Inspector.',
    },
    {
      id: 'AIQ-506',
      productId: 'PROD-HC-05',
      productCategory: 'Hydraulic Cylinder',
      batchNumber: 'BATCH-8830',
      machineId: 'M-002',
      line: 'Line 3 - Quality Assurance & Metrology',
      timestamp: '2026-11-24T09:15:00Z',
      imageDataUrl: '/samples/sample_cylinder_pass.jpg',
      modelName: 'DEMO MODE · Pre-Annotated YOLOv8 Baseline',
      isDemoSample: true,
      aiDecision: 'PASS',
      finalDecision: 'PASS',
      humanCorrected: false,
      overallConfidence: 97.9,
      defectsJson: JSON.stringify([]),
      recommendedAction: 'Passed CMM and visual surface check; cleared for assembly.',
    },
  ];

  for (const aiq of aiQualityData) {
    await prisma.aiQualityInspection.create({ data: aiq });
  }

  // 15B. AI Energy Intelligence — 30-Day Deterministic Historical Telemetry Baseline (Synthetic Demo)
  const machineEnergyProfiles = [
    {
      machineId: 'M-001',
      department: 'Line 1 - High-Precision Milling',
      baseKw: 42.5,
      baseHours: 16.0,
      baseOutput: 94,
      shift: 'Shift A (06:00 - 14:00)',
      tariff: 8.4,
      peakWindow: 'Mid-Day (10:00 - 16:00)',
    },
    {
      machineId: 'M-002',
      department: 'Line 1 - High-Precision Milling',
      baseKw: 36.8,
      baseHours: 15.0,
      baseOutput: 112,
      shift: 'Shift A (06:00 - 14:00)',
      tariff: 8.4,
      peakWindow: 'Mid-Day (10:00 - 16:00)',
    },
    {
      machineId: 'M-003',
      department: 'Line 2 - Stamping & Heavy Fabrication',
      baseKw: 78.4,
      baseHours: 16.0,
      baseOutput: 210,
      shift: 'Shift B (14:00 - 22:00)',
      tariff: 11.2,
      peakWindow: 'Evening Peak (18:00 - 22:00)',
    },
    {
      machineId: 'M-004',
      department: 'Line 2 - Stamping & Heavy Fabrication',
      baseKw: 46.5,
      baseHours: 15.0,
      baseOutput: 82,
      shift: 'Shift B (14:00 - 22:00)',
      tariff: 11.2,
      peakWindow: 'Evening Peak (18:00 - 22:00)',
    },
    {
      machineId: 'M-005',
      department: 'Line 3 - Quality Assurance & Metrology',
      baseKw: 12.4,
      baseHours: 14.0,
      baseOutput: 68,
      shift: 'Shift A (06:00 - 14:00)',
      tariff: 8.2,
      peakWindow: 'Morning Shift (08:00 - 12:00)',
    },
    {
      machineId: 'M-006',
      department: 'Line 2 - Stamping & Heavy Fabrication',
      baseKw: 14.2,
      baseHours: 16.0, // High standby/idle hours vs low productive output
      baseOutput: 18,
      shift: 'Shift C (22:00 - 06:00)',
      tariff: 7.4,
      peakWindow: 'Overnight Standby (22:00 - 06:00)',
    },
  ];

  const baseDate = new Date('2026-10-29T00:00:00Z');
  let energySeq = 1;
  for (let dayIdx = 0; dayIdx < 30; dayIdx++) {
    const dt = new Date(baseDate.getTime() + dayIdx * 86400000);
    const dayStr = dt.toISOString().slice(0, 10);
    const dayOfWeek = dt.getUTCDay(); // 0=Sun, 6=Sat
    const weekendFactor = dayOfWeek === 0 ? 0.72 : dayOfWeek === 6 ? 0.86 : 1.0;

    for (const prof of machineEnergyProfiles) {
      // Deterministic periodic modulation
      const wave = 1 + Math.sin((dayIdx + prof.baseKw) * 0.45) * 0.035;
      let hours = Number((prof.baseHours * weekendFactor).toFixed(1));
      let kw = prof.baseKw * wave;
      let output = Math.max(8, Math.round(prof.baseOutput * weekendFactor * wave));
      let tariff = prof.tariff;

      // M-004 bearing degradation drift & recent spike
      if (prof.machineId === 'M-004') {
        const drift = 1 + (dayIdx / 29) * 0.28;
        kw = prof.baseKw * drift;
        if (dayIdx === 28 || dayIdx === 29) {
          kw = 76.2; // Severe spindle bearing drag spike
          hours = 14.8;
          output = 46; // Throughput dropped while kWh spiked
        }
      }

      // M-003 stamping press unexpected surge on day 26
      if (prof.machineId === 'M-003' && dayIdx === 26) {
        kw = 104.5;
        hours = 16.5;
        output = 215;
      }

      // M-006 idle waste spike on days 27-29 (high standby power with near-zero output)
      if (prof.machineId === 'M-006' && dayIdx >= 27) {
        kw = 18.4;
        hours = 18.0;
        output = 9;
      }

      const energyKwh = Number((kw * hours).toFixed(1));
      const readingId = `ENG-${String(energySeq++).padStart(3, '0')}`;
      await prisma.energyReading.create({
        data: {
          id: readingId,
          timestamp: `${dayStr}T14:00:00Z`,
          machineId: prof.machineId,
          department: prof.department,
          energyKwh,
          operatingHours: hours,
          productionOutput: output,
          tariffInrPerKwh: tariff,
          shift: prof.shift,
          peakWindow: prof.peakWindow,
          isSyntheticDemo: true,
          source: 'SEED_DEMO_BASELINE',
        },
      });
    }
  }

  // 15C. AI Warehouse Intelligence — Zones, Rack/Bin Layout & SKU Logistics Metadata (Demo Layout + Live Inventory Link)
  const warehouseZonesData = [
    {
      id: 'ZONE-A',
      name: 'Zone A · Fast-Pick & Line Dispatch Bay',
      section: 'North Dock Wing',
      zoneType: 'fast_pick',
      distanceFromDockM: 12,
      maxWeightKgPerSlot: 600,
      allowedCategories: JSON.stringify(['component', 'raw_material', 'spare_part']),
      restricted: false,
      description: 'High-accessibility ergonomic pick aisles adjacent to Line 1 & Shipping Dock.',
    },
    {
      id: 'ZONE-B',
      name: 'Zone B · Precision Tooling & Spares Vault',
      section: 'Central Controlled Crib',
      zoneType: 'climate_toolroom',
      distanceFromDockM: 28,
      maxWeightKgPerSlot: 250,
      allowedCategories: JSON.stringify(['spare_part', 'component']),
      restricted: false,
      description: 'ESD-safe, humidity-controlled storage for bearings, encoders, and CNC tooling.',
    },
    {
      id: 'ZONE-C',
      name: 'Zone C · Heavy Alloy & Crane Bulk Bay',
      section: 'East Heavy Floor',
      zoneType: 'heavy_bulk',
      distanceFromDockM: 44,
      maxWeightKgPerSlot: 2500,
      allowedCategories: JSON.stringify(['raw_material']),
      restricted: false,
      description: 'Overhead gantry-crane bays rated for heavy titanium and nickel superalloy billets.',
    },
    {
      id: 'ZONE-D',
      name: 'Zone D · Reserve & Quarantine Isolation',
      section: 'South Reserve Wing',
      zoneType: 'reserve_quarantine',
      distanceFromDockM: 64,
      maxWeightKgPerSlot: 800,
      allowedCategories: JSON.stringify(['component', 'spare_part', 'raw_material']),
      restricted: false,
      description: 'Overflow reserve racks and locked QA/Hazmat quarantine compartments.',
    },
  ];

  for (const z of warehouseZonesData) {
    await prisma.warehouseZone.create({ data: z });
  }

  const warehouseLocationsData = [
    // ZONE A (Fast Pick)
    { id: 'LOC-A11', label: 'Fast-Pick Slot A-11', zoneId: 'ZONE-A', rack: 'Rack A-1', row: 1, col: 1, maxCapacityUnits: 120, maxWeightKg: 500, distanceMeters: 10, allowedCategories: JSON.stringify(['component', 'raw_material']), restricted: false, notes: 'Prime golden-zone pick face near Line 1.' },
    { id: 'LOC-A12', label: 'Raw Stock Rack A-12', zoneId: 'ZONE-A', rack: 'Rack A-1', row: 1, col: 2, maxCapacityUnits: 500, maxWeightKg: 600, distanceMeters: 14, allowedCategories: JSON.stringify(['raw_material', 'component']), restricted: false, notes: 'High-throughput bar & billet staging rack (84% load).' },
    { id: 'LOC-A13', label: 'Fast-Pick Slot A-13', zoneId: 'ZONE-A', rack: 'Rack A-1', row: 1, col: 3, maxCapacityUnits: 100, maxWeightKg: 400, distanceMeters: 16, allowedCategories: JSON.stringify(['component', 'spare_part']), restricted: false, notes: 'Available fast-pick bin for high-turnover tooling.' },
    { id: 'LOC-A21', label: 'Dispatch Buffer A-21', zoneId: 'ZONE-A', rack: 'Rack A-2', row: 2, col: 1, maxCapacityUnits: 80, maxWeightKg: 450, distanceMeters: 18, allowedCategories: JSON.stringify(['component', 'raw_material']), restricted: false, notes: 'Open staging bay for Line 2 stamping blanks.' },
    { id: 'LOC-A22', label: 'Dispatch Buffer A-22', zoneId: 'ZONE-A', rack: 'Rack A-2', row: 2, col: 2, maxCapacityUnits: 90, maxWeightKg: 450, distanceMeters: 20, allowedCategories: JSON.stringify(['component', 'spare_part']), restricted: false, notes: 'Available ergonomic shelf.' },

    // ZONE B (Precision Toolroom Vault)
    { id: 'LOC-B02', label: 'Secure Toolroom Cage B-02', zoneId: 'ZONE-B', rack: 'Rack B-0', row: 1, col: 1, maxCapacityUnits: 12, maxWeightKg: 200, distanceMeters: 26, allowedCategories: JSON.stringify(['spare_part']), restricted: false, notes: 'Locked spindle bearing & precision gauge crib.' },
    { id: 'LOC-ATC1', label: 'Automatic Tool Dispenser ATC-1', zoneId: 'ZONE-B', rack: 'Rack B-0', row: 1, col: 2, maxCapacityUnits: 55, maxWeightKg: 180, distanceMeters: 24, allowedCategories: JSON.stringify(['component', 'spare_part']), restricted: false, notes: 'Automated CNC carbide carousel (87% capacity).' },
    { id: 'LOC-B03', label: 'Mechanical Spares Drawer M-03', zoneId: 'ZONE-B', rack: 'Rack B-0', row: 1, col: 3, maxCapacityUnits: 30, maxWeightKg: 150, distanceMeters: 29, allowedCategories: JSON.stringify(['spare_part']), restricted: false, notes: 'Belts, seals, and mechanical drive spares.' },
    { id: 'LOC-B11', label: 'Precision Vault B-11', zoneId: 'ZONE-B', rack: 'Rack B-1', row: 2, col: 1, maxCapacityUnits: 40, maxWeightKg: 220, distanceMeters: 31, allowedCategories: JSON.stringify(['spare_part', 'component']), restricted: false, notes: 'Available climate-controlled bin.' },

    // ZONE C (Heavy Crane Bay)
    { id: 'LOC-C01', label: 'High-Temp Alloy Bay C-01', zoneId: 'ZONE-C', rack: 'Rack C-0', row: 1, col: 1, maxCapacityUnits: 750, maxWeightKg: 2500, distanceMeters: 42, allowedCategories: JSON.stringify(['raw_material']), restricted: false, notes: 'Gantry crane bay for Inconel & Titanium stock (87% occupied).' },
    { id: 'LOC-C02', label: 'Heavy Billet Bay C-02', zoneId: 'ZONE-C', rack: 'Rack C-0', row: 1, col: 2, maxCapacityUnits: 800, maxWeightKg: 2500, distanceMeters: 46, allowedCategories: JSON.stringify(['raw_material']), restricted: false, notes: 'Available heavy floor slot.' },
    { id: 'LOC-C11', label: 'Sheet & Plate Floor C-11', zoneId: 'ZONE-C', rack: 'Rack C-1', row: 2, col: 1, maxCapacityUnits: 600, maxWeightKg: 2000, distanceMeters: 49, allowedCategories: JSON.stringify(['raw_material']), restricted: false, notes: 'Available heavy pallet floor position.' },

    // ZONE D (Reserve & Restricted)
    { id: 'LOC-H02', label: 'Hydraulics Rack H-02', zoneId: 'ZONE-D', rack: 'Rack D-0', row: 1, col: 1, maxCapacityUnits: 25, maxWeightKg: 500, distanceMeters: 58, allowedCategories: JSON.stringify(['component', 'spare_part']), restricted: false, notes: 'Servo valves & hydraulic actuators (high travel distance).' },
    { id: 'LOC-H08', label: 'Hydraulics Rack H-08', zoneId: 'ZONE-D', rack: 'Rack D-0', row: 1, col: 2, maxCapacityUnits: 20, maxWeightKg: 400, distanceMeters: 60, allowedCategories: JSON.stringify(['spare_part', 'component']), restricted: false, notes: 'Coolant union seal & hose spares.' },
    { id: 'LOC-D02', label: 'Reserve Overflow Rack D-02', zoneId: 'ZONE-D', rack: 'Rack D-0', row: 1, col: 3, maxCapacityUnits: 45, maxWeightKg: 700, distanceMeters: 66, allowedCategories: JSON.stringify(['raw_material', 'component']), restricted: false, notes: 'Distant overflow bay causing long forklift picks (80% full).' },
    { id: 'LOC-E05', label: 'Electrical Spares Drawer E-05', zoneId: 'ZONE-D', rack: 'Rack E-0', row: 2, col: 1, maxCapacityUnits: 20, maxWeightKg: 120, distanceMeters: 62, allowedCategories: JSON.stringify(['spare_part']), restricted: false, notes: 'Encoders & sensitive optical electronics.' },
    { id: 'LOC-D09', label: 'QA Quarantine Cage Q-01', zoneId: 'ZONE-D', rack: 'Rack E-0', row: 2, col: 2, maxCapacityUnits: 50, maxWeightKg: 500, distanceMeters: 70, allowedCategories: JSON.stringify(['component']), restricted: true, restrictionReason: 'Locked QA Hold / Non-Conforming Quarantine', notes: 'Restricted: No routine inventory slotting permitted.' },
    { id: 'LOC-D10', label: 'Hazmat Coolant Vault X-01', zoneId: 'ZONE-D', rack: 'Rack E-0', row: 2, col: 3, maxCapacityUnits: 40, maxWeightKg: 600, distanceMeters: 74, allowedCategories: JSON.stringify(['raw_material']), restricted: true, restrictionReason: 'Restricted Hazmat / Flammable Containment Only', notes: 'Restricted: Incompatible with metallic stock or electronics.' },
  ];

  for (const loc of warehouseLocationsData) {
    await prisma.warehouseLocation.create({ data: loc });
  }

  const warehouseMetaData = [
    { itemId: 'SP-104', locationId: 'LOC-B02', dimensionsCm: '28 x 28 x 12 cm', unitVolumeM3: 0.009, unitWeightKg: 4.2, pickFrequencyPerDay: 1.4, dailyDemandUnits: 0.3, unitCostInr: 121800, isDemoMetadata: true },
    { itemId: 'MAT-021', locationId: 'LOC-A12', dimensionsCm: '180 x 18 x 18 cm', unitVolumeM3: 0.058, unitWeightKg: 1.0, pickFrequencyPerDay: 9.2, dailyDemandUnits: 24.5, unitCostInr: 7140, isDemoMetadata: true },
    { itemId: 'SP-108', locationId: 'LOC-E05', dimensionsCm: '32 x 32 x 8 cm', unitVolumeM3: 0.008, unitWeightKg: 2.1, pickFrequencyPerDay: 0.4, dailyDemandUnits: 0.15, unitCostInr: 74760, isDemoMetadata: true },
    { itemId: 'SP-112', locationId: 'LOC-H08', dimensionsCm: '18 x 18 x 14 cm', unitVolumeM3: 0.005, unitWeightKg: 1.4, pickFrequencyPerDay: 0.9, dailyDemandUnits: 0.22, unitCostInr: 26880, isDemoMetadata: true },
    { itemId: 'MAT-018', locationId: 'LOC-C01', dimensionsCm: '200 x 15 x 15 cm', unitVolumeM3: 0.045, unitWeightKg: 1.0, pickFrequencyPerDay: 5.1, dailyDemandUnits: 15.0, unitCostInr: 9240, isDemoMetadata: true },
    { itemId: 'COMP-301', locationId: 'LOC-H02', dimensionsCm: '36 x 24 x 22 cm', unitVolumeM3: 0.019, unitWeightKg: 8.6, pickFrequencyPerDay: 6.4, dailyDemandUnits: 1.8, unitCostInr: 107520, isDemoMetadata: true },
    { itemId: 'TOOL-502', locationId: 'LOC-ATC1', dimensionsCm: '16 x 4 x 4 cm', unitVolumeM3: 0.001, unitWeightKg: 0.6, pickFrequencyPerDay: 11.5, dailyDemandUnits: 3.2, unitCostInr: 12180, isDemoMetadata: true },
    { itemId: 'SP-119', locationId: 'LOC-B03', dimensionsCm: '45 x 45 x 6 cm', unitVolumeM3: 0.012, unitWeightKg: 1.8, pickFrequencyPerDay: 0.3, dailyDemandUnits: 0.1, unitCostInr: 15120, isDemoMetadata: true },
    { itemId: 'MAT-034', locationId: 'LOC-D02', dimensionsCm: '26 x 26 x 10 cm', unitVolumeM3: 0.007, unitWeightKg: 11.2, pickFrequencyPerDay: 7.8, dailyDemandUnits: 5.6, unitCostInr: 5208, isDemoMetadata: true },
    { itemId: 'SP-125', locationId: 'LOC-E05', dimensionsCm: '125 x 12 x 9 cm', unitVolumeM3: 0.014, unitWeightKg: 3.8, pickFrequencyPerDay: 0.2, dailyDemandUnits: 0.08, unitCostInr: 176400, isDemoMetadata: true },
  ];

  for (const meta of warehouseMetaData) {
    await prisma.warehouseProductMeta.create({
      data: {
        id: meta.itemId,
        ...meta,
      },
    });
  }

  // 16. System State
  await prisma.systemState.create({
    data: {
      id: 'singleton',
      committedPlanVersion: 1,
      plantShift: 'Shift A (06:00 - 14:00)',
      plantTime: '13:42:15',
      lastUpdated: 'Simulated Telemetry Stream (Active)',
      demoStep: 1,
      selectedMachineId: 'M-004',
      selectedOrderId: 'ORDER-1042',
    },
  });

  console.log('--- NOVA COMMAND Database Seeding Completed Successfully ---');
}

if (require.main === module) {
  seedDatabase()
    .then(async () => {
      await prisma.$disconnect();
    })
    .catch(async (e) => {
      console.error('Error during database seed:', e);
      await prisma.$disconnect();
      process.exit(1);
    });
}
