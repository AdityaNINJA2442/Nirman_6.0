import { GoogleGenAI, Type } from '@google/genai';
import { prisma } from '../utils/prisma';
import { auditService } from './audit.service';
import { consequenceEngineService } from './consequence.service';

export type AiQualityDecision = 'PASS' | 'NEEDS_REVIEW' | 'REJECT';

export interface DetectedDefect {
  id: string;
  type: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  confidence: number;
  location: string;
  bbox: {
    x: number; // percentage 0..100
    y: number; // percentage 0..100
    width: number; // percentage 0..100
    height: number; // percentage 0..100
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

const VERIFIED_DEMO_SAMPLES: Record<
  string,
  {
    imageUrl: string;
    defaultCategory: string;
    defaultProductId: string;
    defaultBatch: string;
    defaultMachineId: string;
    defaultLine: string;
    aiDecision: AiQualityDecision;
    overallConfidence: number;
    defects: DetectedDefect[];
    recommendedAction: string;
  }
> = {
  impeller_scratch: {
    imageUrl: '/samples/sample_impeller_scratch.jpg',
    defaultCategory: 'Turbine Impeller',
    defaultProductId: 'PROD-TI-108',
    defaultBatch: 'BATCH-8821',
    defaultMachineId: 'M-004',
    defaultLine: 'Line 2 - Stamping & Heavy Fabrication',
    aiDecision: 'REJECT',
    overallConfidence: 94.2,
    defects: [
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
    ],
    recommendedAction:
      'Quarantine impeller batch, inspect Makino M-004 spindle bearing (WO-204), and reroute OP-27 finishing to standby cell M-006.',
  },
  flange_crack: {
    imageUrl: '/samples/sample_flange_crack.jpg',
    defaultCategory: 'Coupling Flange',
    defaultProductId: 'PROD-CF-204',
    defaultBatch: 'BATCH-8825',
    defaultMachineId: 'M-003',
    defaultLine: 'Line 2 - Stamping & Heavy Fabrication',
    aiDecision: 'REJECT',
    overallConfidence: 96.4,
    defects: [
      {
        id: 'DEF-1',
        type: 'Crack',
        severity: 'critical',
        confidence: 96.4,
        location: 'Bolt Hole Web to Outer Rim',
        bbox: { x: 43, y: 49, width: 10, height: 26 },
      },
      {
        id: 'DEF-2',
        type: 'Deformation',
        severity: 'high',
        confidence: 87.8,
        location: 'Outer Flange Rim Edge',
        bbox: { x: 52, y: 43, width: 17, height: 12 },
      },
    ],
    recommendedAction:
      'Reject flange unit for structural cracking; audit hydraulic tonnage curve on M-003 press and inspect die clearance.',
  },
  cylinder_pass: {
    imageUrl: '/samples/sample_cylinder_pass.jpg',
    defaultCategory: 'Hydraulic Cylinder',
    defaultProductId: 'PROD-HC-312',
    defaultBatch: 'BATCH-8818',
    defaultMachineId: 'M-002',
    defaultLine: 'Line 1 - High-Precision Milling',
    aiDecision: 'PASS',
    overallConfidence: 98.5,
    defects: [],
    recommendedAction: 'No surface or dimensional anomalies detected. Release batch for ORDER-1043 shipment.',
  },
};

function parseDefects(raw: unknown): DetectedDefect[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function hydrateRecord(row: any): AiQualityRecord {
  return {
    id: row.id,
    productId: row.productId,
    productCategory: row.productCategory,
    batchNumber: row.batchNumber,
    machineId: row.machineId,
    line: row.line,
    timestamp: row.timestamp,
    imageDataUrl: row.imageDataUrl,
    modelName: row.modelName,
    isDemoSample: Boolean(row.isDemoSample),
    aiDecision: row.aiDecision,
    finalDecision: row.finalDecision,
    humanCorrected: Boolean(row.humanCorrected),
    correctedBy: row.correctedBy,
    correctionNotes: row.correctionNotes,
    correctedAt: row.correctedAt,
    overallConfidence: Number(row.overallConfidence),
    defects: parseDefects(row.defectsJson),
    recommendedAction: row.recommendedAction,
    linkedQualityInspectionId: row.linkedQualityInspectionId,
  };
}

function classifyByThresholds(
  defects: DetectedDefect[],
  passThreshold: number,
  rejectThreshold: number
): { decision: AiQualityDecision; overallConfidence: number } {
  if (defects.length === 0) {
    return { decision: 'PASS', overallConfidence: 97.5 };
  }
  const maxConf = Math.max(...defects.map((d) => d.confidence));
  const hasCritical = defects.some((d) => d.severity === 'critical' && d.confidence >= rejectThreshold);
  if (hasCritical || maxConf >= rejectThreshold) {
    return { decision: 'REJECT', overallConfidence: Number(maxConf.toFixed(1)) };
  }
  if (maxConf >= passThreshold) {
    return { decision: 'NEEDS_REVIEW', overallConfidence: Number(maxConf.toFixed(1)) };
  }
  return { decision: 'PASS', overallConfidence: Number((100 - maxConf * 0.15).toFixed(1)) };
}

export class AiQualityService {
  getRuntimeCapabilities() {
    const hasYoloEndpoint = Boolean(process.env.CV_MODEL_ENDPOINT);
    const hasGeminiVision = Boolean(process.env.GEMINI_API_KEY);
    return {
      mode: hasYoloEndpoint ? 'EXTERNAL_YOLO' : hasGeminiVision ? 'GEMINI_VISION' : 'DEMO_MODE',
      hasYoloEndpoint,
      hasGeminiVision,
      modelLabel: hasYoloEndpoint
        ? 'YOLOv8 + OpenCV PyTorch Service'
        : hasGeminiVision
        ? 'Gemini Vision Defect Inspector (gemini-4-hydrogen)'
        : 'DEMO MODE (No CV_MODEL_ENDPOINT or GEMINI_API_KEY configured)',
    };
  }

  async getDashboardAndHistory() {
    const rawList = await prisma.aiQualityInspection.findMany({
      orderBy: { timestamp: 'desc' },
    });
    const inspections = rawList.map(hydrateRecord);

    const totalInspected = inspections.length;
    const passedCount = inspections.filter((i) => i.finalDecision === 'PASS').length;
    const rejectedCount = inspections.filter((i) => i.finalDecision === 'REJECT').length;
    const reviewCount = inspections.filter((i) => i.finalDecision === 'NEEDS_REVIEW').length;
    const totalDefectsDetected = inspections.reduce((sum, i) => sum + i.defects.length, 0);
    const passPercentage = totalInspected > 0 ? Number(((passedCount / totalInspected) * 100).toFixed(1)) : 100;

    // Defect frequency distribution
    const defectTypeMap = new Map<string, number>();
    for (const insp of inspections) {
      for (const def of insp.defects) {
        defectTypeMap.set(def.type, (defectTypeMap.get(def.type) || 0) + 1);
      }
    }
    const defectDistribution = Array.from(defectTypeMap.entries())
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count);

    // Daily inspection trends (chronological)
    const dayMap = new Map<string, { date: string; total: number; passed: number; rejected: number; review: number; defects: number }>();
    for (const insp of inspections) {
      const dateKey = String(insp.timestamp).slice(0, 10);
      const curr = dayMap.get(dateKey) || { date: dateKey, total: 0, passed: 0, rejected: 0, review: 0, defects: 0 };
      curr.total++;
      if (insp.finalDecision === 'PASS') curr.passed++;
      else if (insp.finalDecision === 'REJECT') curr.rejected++;
      else curr.review++;
      curr.defects += insp.defects.length;
      dayMap.set(dateKey, curr);
    }
    const dailyTrends = Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date));

    // Product-wise defect distribution
    const productMap = new Map<string, { category: string; inspected: number; defects: number; rejected: number }>();
    for (const insp of inspections) {
      const curr = productMap.get(insp.productCategory) || {
        category: insp.productCategory,
        inspected: 0,
        defects: 0,
        rejected: 0,
      };
      curr.inspected++;
      curr.defects += insp.defects.length;
      if (insp.finalDecision === 'REJECT') curr.rejected++;
      productMap.set(insp.productCategory, curr);
    }
    const productBreakdown = Array.from(productMap.values());

    // Batch-wise quality performance
    const batchMap = new Map<string, { batchNumber: string; total: number; passed: number; rejected: number; review: number; defects: number }>();
    for (const insp of inspections) {
      const curr = batchMap.get(insp.batchNumber) || {
        batchNumber: insp.batchNumber,
        total: 0,
        passed: 0,
        rejected: 0,
        review: 0,
        defects: 0,
      };
      curr.total++;
      if (insp.finalDecision === 'PASS') curr.passed++;
      else if (insp.finalDecision === 'REJECT') curr.rejected++;
      else curr.review++;
      curr.defects += insp.defects.length;
      batchMap.set(insp.batchNumber, curr);
    }
    const batchPerformance = Array.from(batchMap.values()).map((b) => ({
      ...b,
      passRatePct: b.total > 0 ? Number(((b.passed / b.total) * 100).toFixed(1)) : 100,
      rejectionRatePct: b.total > 0 ? Number(((b.rejected / b.total) * 100).toFixed(1)) : 0,
    }));

    // Production line performance
    const lineMap = new Map<string, { line: string; total: number; passed: number; rejected: number; defects: number }>();
    for (const insp of inspections) {
      const curr = lineMap.get(insp.line) || { line: insp.line, total: 0, passed: 0, rejected: 0, defects: 0 };
      curr.total++;
      if (insp.finalDecision === 'PASS') curr.passed++;
      if (insp.finalDecision === 'REJECT') curr.rejected++;
      curr.defects += insp.defects.length;
      lineMap.set(insp.line, curr);
    }
    const linePerformance = Array.from(lineMap.values()).map((l) => ({
      ...l,
      passRatePct: l.total > 0 ? Number(((l.passed / l.total) * 100).toFixed(1)) : 100,
    }));

    return {
      runtime: this.getRuntimeCapabilities(),
      kpis: {
        totalInspected,
        passedCount,
        rejectedCount,
        reviewCount,
        totalDefectsDetected,
        passPercentage,
        humanCorrectedCount: inspections.filter((i) => i.humanCorrected).length,
      },
      analytics: {
        defectDistribution,
        dailyTrends,
        productBreakdown,
        batchPerformance,
        linePerformance,
      },
      inspections,
    };
  }

  async inspectImage(
    input: {
      productId: string;
      productCategory: string;
      batchNumber: string;
      machineId?: string;
      line?: string;
      imageDataUrl: string;
      passThreshold?: number;
      rejectThreshold?: number;
    },
    userName: string,
    userRole: string
  ) {
    const passThreshold = Number(input.passThreshold ?? 60);
    const rejectThreshold = Number(input.rejectThreshold ?? 80);

    // Validate Data URL & MIME type strictly
    const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(input.imageDataUrl);
    if (!match) {
      const err: any = new Error('Uploaded file must be a valid base64 JPG, JPEG, PNG, or WEBP image.');
      err.statusCode = 400;
      throw err;
    }
    const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
    const base64Data = match[2];

    if (base64Data.length > 14_000_000) {
      const err: any = new Error('Image exceeds maximum 10MB payload limit.');
      err.statusCode = 400;
      throw err;
    }

    const machine = input.machineId
      ? await prisma.machine.findUnique({ where: { id: input.machineId } })
      : null;
    const resolvedLine = input.line || machine?.line || 'Line 3 - Quality Assurance & Metrology';
    const resolvedMachineId = input.machineId || 'M-005';

    let defects: DetectedDefect[] = [];
    let modelName = '';
    let recommendedAction = '';

    // 1. Try External YOLO / OpenCV / PyTorch Service if configured
    if (process.env.CV_MODEL_ENDPOINT) {
      const yoloRes = await fetch(process.env.CV_MODEL_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image: input.imageDataUrl,
          productCategory: input.productCategory,
          productId: input.productId,
          batchNumber: input.batchNumber,
          passThreshold,
          rejectThreshold,
        }),
      });
      if (!yoloRes.ok) {
        throw new Error(`External CV model service returned HTTP ${yoloRes.status}`);
      }
      const yoloJson: any = await yoloRes.json();
      defects = Array.isArray(yoloJson.defects) ? yoloJson.defects : [];
      modelName = yoloJson.modelName || 'YOLOv8 + OpenCV PyTorch Pipeline';
      recommendedAction =
        defects.length > 0
          ? `Inspect ${defects.map((d) => d.type).join(', ')} on ${resolvedMachineId} (${input.batchNumber}) and quarantine non-conforming units.`
          : 'No defects detected by YOLOv8/OpenCV pipeline. Release unit to next manufacturing stage.';
    } else if (process.env.GEMINI_API_KEY) {
      // 2. Server-side Gemini Vision Multimodal Defect Detection
      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const prompt = `Inspect this manufacturing product image (${input.productCategory}, Product ID: ${input.productId}, Batch: ${input.batchNumber}).
Identify any genuine visible manufacturing defects from these classes:
- Surface Scratch
- Crack
- Missing Component
- Deformation
- Colour Irregularity
- Machining Burr / Chatter

Only report defects genuinely visible in the image. If the part appears clean and free of defects, return an empty defects array.
For each detected defect, return normalized percentage bounding box coordinates (x, y, width, height from 0 to 100 relative to top-left of image), confidence (0-100), severity (critical, high, medium, low), and human-readable location.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              defects: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING },
                    severity: { type: Type.STRING },
                    confidence: { type: Type.NUMBER },
                    location: { type: Type.STRING },
                    x: { type: Type.NUMBER },
                    y: { type: Type.NUMBER },
                    width: { type: Type.NUMBER },
                    height: { type: Type.NUMBER },
                  },
                },
              },
              recommendedAction: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      const rawDefs = Array.isArray(parsed.defects) ? parsed.defects : [];
      defects = rawDefs.map((d: any, idx: number) => ({
        id: `DEF-${idx + 1}`,
        type: String(d.type || 'Surface Scratch'),
        severity: (['critical', 'high', 'medium', 'low'].includes(String(d.severity).toLowerCase())
          ? String(d.severity).toLowerCase()
          : 'medium') as DetectedDefect['severity'],
        confidence: Math.min(100, Math.max(0, Number(d.confidence ?? 75))),
        location: String(d.location || 'Primary Surface'),
        bbox: {
          x: Math.min(95, Math.max(0, Number(d.x ?? 25))),
          y: Math.min(95, Math.max(0, Number(d.y ?? 25))),
          width: Math.min(95, Math.max(4, Number(d.width ?? 18))),
          height: Math.min(95, Math.max(4, Number(d.height ?? 18))),
        },
      }));
      modelName = 'Gemini Vision Defect Inspector (gemini-4-hydrogen)';
      recommendedAction =
        String(parsed.recommendedAction || '').trim() ||
        (defects.length > 0
          ? `Hold ${input.batchNumber} for physical metrology verification on ${resolvedMachineId}.`
          : 'Part conforms to visual quality criteria. Release to downstream production.');
    } else {
      // 3. Strictly refuse to fabricate fake bounding boxes or random classifications
      const err: any = new Error(
        'DEMO MODE: No trained CV endpoint (CV_MODEL_ENDPOINT) or Gemini Vision key (GEMINI_API_KEY) is configured on the server. Configure one in Settings > Secrets to inspect custom uploads, or run one of the verified Demo Sample inspections.'
      );
      err.statusCode = 503;
      err.code = 'CV_MODEL_UNCONFIGURED';
      throw err;
    }

    const { decision, overallConfidence } = classifyByThresholds(defects, passThreshold, rejectThreshold);
    const id = `AIQ-${Date.now().toString().slice(-5)}`;
    const timestamp = new Date().toISOString();

    const record = await prisma.aiQualityInspection.create({
      data: {
        id,
        productId: input.productId.trim(),
        productCategory: input.productCategory.trim(),
        batchNumber: input.batchNumber.trim(),
        machineId: resolvedMachineId,
        line: resolvedLine,
        timestamp,
        imageDataUrl: input.imageDataUrl,
        modelName,
        isDemoSample: false,
        aiDecision: decision,
        finalDecision: decision,
        humanCorrected: false,
        overallConfidence,
        defectsJson: JSON.stringify(defects),
        recommendedAction,
      },
    });

    await auditService.record({
      user: userName,
      role: userRole,
      action: `AI Quality Inspection ${id} completed (${decision}, ${defects.length} defect(s))`,
      module: 'AI Quality Inspection',
      affectedRecord: `${input.productId} / ${input.batchNumber}`,
      newValue: `${decision} (${overallConfidence}% conf)`,
    });

    return hydrateRecord(record);
  }

  async inspectDemoSample(
    input: {
      sampleKey: 'impeller_scratch' | 'flange_crack' | 'cylinder_pass';
      productId?: string;
      productCategory?: string;
      batchNumber?: string;
      machineId?: string;
      line?: string;
      passThreshold?: number;
      rejectThreshold?: number;
    },
    userName: string,
    userRole: string
  ) {
    const sample = VERIFIED_DEMO_SAMPLES[input.sampleKey];
    if (!sample) {
      throw new Error('Unknown demo sample key.');
    }

    const passThreshold = Number(input.passThreshold ?? 60);
    const rejectThreshold = Number(input.rejectThreshold ?? 80);
    const { decision, overallConfidence } = classifyByThresholds(
      sample.defects,
      passThreshold,
      rejectThreshold
    );

    const id = `AIQ-${Date.now().toString().slice(-5)}`;
    const timestamp = new Date().toISOString();
    const productId = (input.productId || sample.defaultProductId).trim();
    const productCategory = (input.productCategory || sample.defaultCategory).trim();
    const batchNumber = (input.batchNumber || sample.defaultBatch).trim();
    const machineId = (input.machineId || sample.defaultMachineId).trim();
    const line = (input.line || sample.defaultLine).trim();

    const record = await prisma.aiQualityInspection.create({
      data: {
        id,
        productId,
        productCategory,
        batchNumber,
        machineId,
        line,
        timestamp,
        imageDataUrl: sample.imageUrl,
        modelName: 'DEMO MODE · Pre-Annotated YOLOv8 Baseline',
        isDemoSample: true,
        aiDecision: decision,
        finalDecision: decision,
        humanCorrected: false,
        overallConfidence,
        defectsJson: JSON.stringify(sample.defects),
        recommendedAction: sample.recommendedAction,
      },
    });

    await auditService.record({
      user: userName,
      role: userRole,
      action: `Demo sample CV inspection ${id} executed (${decision})`,
      module: 'AI Quality Inspection',
      affectedRecord: `${productId} / ${batchNumber}`,
      newValue: `${decision} (DEMO MODE)`,
    });

    return hydrateRecord(record);
  }

  async overrideDecision(
    id: string,
    finalDecision: AiQualityDecision,
    correctionNotes: string,
    userName: string,
    userRole: string
  ) {
    const existing = await prisma.aiQualityInspection.findUnique({ where: { id } });
    if (!existing) {
      const err: any = new Error(`AI Quality Inspection ${id} not found.`);
      err.statusCode = 404;
      throw err;
    }

    const updated = await prisma.aiQualityInspection.update({
      where: { id },
      data: {
        finalDecision,
        humanCorrected: finalDecision !== existing.aiDecision || Boolean(correctionNotes.trim()),
        correctedBy: `${userName} (${userRole})`,
        correctionNotes: correctionNotes.trim() || `Manual inspector review updated status to ${finalDecision}.`,
        correctedAt: new Date().toISOString(),
      },
    });

    await auditService.record({
      user: userName,
      role: userRole,
      action: `Inspector reviewed AI Quality Inspection ${id}: ${existing.finalDecision} → ${finalDecision}`,
      module: 'AI Quality Inspection',
      affectedRecord: `${existing.productId} / ${existing.batchNumber}`,
      previousValue: existing.finalDecision,
      newValue: finalDecision,
    });

    return hydrateRecord(updated);
  }

  async syncToQualityModule(id: string, userName: string, userRole: string) {
    const existing = await prisma.aiQualityInspection.findUnique({ where: { id } });
    if (!existing) {
      const err: any = new Error(`AI Quality Inspection ${id} not found.`);
      err.statusCode = 404;
      throw err;
    }

    const defects = parseDefects(existing.defectsJson);
    const machine = await prisma.machine.findUnique({ where: { id: existing.machineId } });
    const qiId = `QI-${Date.now().toString().slice(-4)}`;
    const status =
      existing.finalDecision === 'REJECT'
        ? 'rejected'
        : existing.finalDecision === 'NEEDS_REVIEW'
        ? 'warning'
        : 'passed';

    await prisma.qualityInspection.create({
      data: {
        id: qiId,
        timestamp: existing.timestamp,
        machineId: existing.machineId,
        machineName: machine?.name || existing.machineId,
        line: existing.line,
        batchId: existing.batchNumber,
        productId: existing.productId,
        productName: existing.productCategory,
        inspectedUnits: 1,
        defectUnits: defects.length > 0 ? 1 : 0,
        defectRatePpm: defects.length > 0 ? 1000000 : 0,
        spcSignal: status === 'rejected' ? 'out_of_control' : status === 'warning' ? 'warning' : 'in_control',
        status,
        defectsJson: JSON.stringify(defects.map((d) => ({ type: d.type, count: 1 }))),
        notes: `Synced from AI Quality Inspection ${existing.id} (${existing.modelName}). ${existing.recommendedAction}`,
        inspector: userName,
      },
    });

    let caId: string | undefined;
    if (status !== 'passed') {
      caId = `CA-${Date.now().toString().slice(-4)}`;
      await prisma.correctiveAction.create({
        data: {
          id: caId,
          inspectionId: qiId,
          machineId: existing.machineId,
          batchId: existing.batchNumber,
          title: `AI CV Defect Follow-Up: ${defects.map((d) => d.type).join(', ') || existing.productCategory}`,
          description: existing.recommendedAction,
          rootCause: `Detected via ${existing.modelName} on ${existing.productId} (${existing.batchNumber}).`,
          status: 'open',
          assignedTo: 'Aria Thorne (Senior Metrologist)',
          dueDate: 'Today, 18:00',
          createdAt: new Date().toISOString(),
          priority: existing.finalDecision === 'REJECT' ? 'critical' : 'high',
        },
      });
    }

    const updated = await prisma.aiQualityInspection.update({
      where: { id },
      data: { linkedQualityInspectionId: qiId },
    });

    await consequenceEngineService.propagate();

    await auditService.record({
      user: userName,
      role: userRole,
      action: `Synced AI Inspection ${id} to Quality Management (${qiId}${caId ? ` + ${caId}` : ''})`,
      module: 'AI Quality Inspection',
      affectedRecord: existing.batchNumber,
      newValue: qiId,
    });

    return {
      inspection: hydrateRecord(updated),
      linkedQualityInspectionId: qiId,
      createdCorrectiveActionId: caId,
    };
  }

  async askAssistant(question: string) {
    const cleanQuestion = (question || '').trim();
    if (!cleanQuestion) {
      throw new Error('Question is required.');
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      const err: any = new Error(
        'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets to query the AI Quality Assistant.'
      );
      err.statusCode = 503;
      throw err;
    }

    const [summary, qualityRuns, correctiveActions] = await Promise.all([
      this.getDashboardAndHistory(),
      prisma.qualityInspection.findMany(),
      prisma.correctiveAction.findMany(),
    ]);

    const contextPayload = {
      kpis: summary.kpis,
      analytics: summary.analytics,
      inspections: summary.inspections.map((i) => ({
        id: i.id,
        productId: i.productId,
        productCategory: i.productCategory,
        batchNumber: i.batchNumber,
        machineId: i.machineId,
        line: i.line,
        timestamp: i.timestamp,
        aiDecision: i.aiDecision,
        finalDecision: i.finalDecision,
        humanCorrected: i.humanCorrected,
        overallConfidence: i.overallConfidence,
        defects: i.defects.map((d) => ({ type: d.type, severity: d.severity, confidence: d.confidence, location: d.location })),
        recommendedAction: i.recommendedAction,
      })),
      spcRuns: qualityRuns.map((q: any) => ({
        id: q.id,
        batchId: q.batchId,
        machineId: q.machineId,
        status: q.status,
        defectRatePpm: q.defectRatePpm,
      })),
      correctiveActions: correctiveActions.map((c: any) => ({
        id: c.id,
        batchId: c.batchId,
        machineId: c.machineId,
        title: c.title,
        status: c.status,
        priority: c.priority,
      })),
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
      contents: `Live NOVA COMMAND AI Quality Inspection & SPC Context (JSON):\n${JSON.stringify(contextPayload, null, 2)}\n\nQuality Inspector Question:\n${cleanQuestion}`,
      config: {
        systemInstruction:
          'You are the NOVA COMMAND AI Quality Inspection Assistant. Answer strictly using the provided inspection history, defect distributions, batch rejection rates, machine correlations, and corrective actions. Cite exact inspection IDs, product IDs, batch numbers, defect types, and percentages. Keep responses concise (under 220 words) and actionable.',
      },
    });

    const answer = response.text?.trim();
    if (!answer) {
      throw new Error('No response returned from Gemini model.');
    }

    return {
      answer,
      model: 'gemini-4-hydrogen',
      timestamp: new Date().toISOString(),
    };
  }
}

export const aiQualityService = new AiQualityService();
