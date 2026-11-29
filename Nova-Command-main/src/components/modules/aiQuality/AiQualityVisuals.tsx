import React, { useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  Eye,
  Columns2,
  SlidersHorizontal,
  Download,
  AlertTriangle,
  CheckCircle2,
  Crosshair,
} from 'lucide-react';
import { AiQualityDashboardData, AiQualityRecord, DetectedDefect } from '../../../types';

const SEVERITY_COLORS: Record<
  DetectedDefect['severity'],
  { stroke: string; bg: string; badge: string; text: string }
> = {
  critical: {
    stroke: '#EF4444',
    bg: 'rgba(239, 68, 68, 0.14)',
    badge: 'bg-rose-600 text-white',
    text: 'text-rose-700 dark:text-rose-400',
  },
  high: {
    stroke: '#F97316',
    bg: 'rgba(249, 115, 22, 0.14)',
    badge: 'bg-orange-600 text-white',
    text: 'text-orange-700 dark:text-orange-400',
  },
  medium: {
    stroke: '#EAB308',
    bg: 'rgba(234, 179, 8, 0.14)',
    badge: 'bg-amber-600 text-white',
    text: 'text-amber-700 dark:text-amber-400',
  },
  low: {
    stroke: '#06B6D4',
    bg: 'rgba(6, 182, 212, 0.14)',
    badge: 'bg-cyan-600 text-white',
    text: 'text-cyan-700 dark:text-cyan-400',
  },
};

function sanitizeCsvCell(val: unknown): string {
  let str = String(val ?? '');
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function downloadQualityReportCsv(record: AiQualityRecord) {
  const headers = [
    'Inspection ID',
    'Product ID',
    'Product Category',
    'Batch Number',
    'Machine ID',
    'Production Line',
    'Inspection Date',
    'Model Engine',
    'Demo Mode',
    'AI Decision',
    'Final Decision',
    'Human Corrected',
    'Corrected By',
    'Correction Notes',
    'Overall Confidence (%)',
    'Defect Count',
    'Detected Defect Types',
    'Defect Severities',
    'Defect Locations',
    'Recommended Corrective Action',
  ];

  const row = [
    record.id,
    record.productId,
    record.productCategory,
    record.batchNumber,
    record.machineId,
    record.line,
    record.timestamp,
    record.modelName,
    record.isDemoSample ? 'Yes' : 'No',
    record.aiDecision,
    record.finalDecision,
    record.humanCorrected ? 'Yes' : 'No',
    record.correctedBy || '',
    record.correctionNotes || '',
    record.overallConfidence,
    record.defects.length,
    record.defects.map((d) => `${d.type} (${d.confidence}%)`).join(' | ') || 'None',
    record.defects.map((d) => d.severity).join(' | ') || 'None',
    record.defects.map((d) => d.location).join(' | ') || 'N/A',
    record.recommendedAction,
  ];

  const csvContent =
    '\uFEFF' + [headers.map(sanitizeCsvCell).join(','), row.map(sanitizeCsvCell).join(',')].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${record.id}_${record.batchNumber}_quality_report.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadAllQualityHistoryCsv(records: AiQualityRecord[]) {
  const headers = [
    'Inspection ID',
    'Timestamp',
    'Product ID',
    'Category',
    'Batch',
    'Machine',
    'Line',
    'AI Decision',
    'Final Decision',
    'Human Corrected',
    'Corrected By',
    'Confidence (%)',
    'Defect Count',
    'Defect Summary',
    'Recommended Action',
  ];
  const rows = records.map((r) => [
    r.id,
    r.timestamp,
    r.productId,
    r.productCategory,
    r.batchNumber,
    r.machineId,
    r.line,
    r.aiDecision,
    r.finalDecision,
    r.humanCorrected ? 'Yes' : 'No',
    r.correctedBy || '',
    r.overallConfidence,
    r.defects.length,
    r.defects.map((d) => `${d.type} [${d.severity} ${d.confidence}%]`).join('; ') || 'None',
    r.recommendedAction,
  ]);
  const csvContent =
    '\uFEFF' +
    [headers.map(sanitizeCsvCell).join(','), ...rows.map((r) => r.map(sanitizeCsvCell).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `nova_command_ai_quality_history_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadQualityReportPdf(record: AiQualityRecord) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 44;

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 84, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('NOVA COMMAND · AI QUALITY INSPECTION REPORT', 36, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Report ID: ${record.id}   |   Date: ${new Date(record.timestamp).toLocaleString()}   |   Engine: ${record.modelName}`,
    36,
    56
  );
  if (record.isDemoSample) {
    doc.setTextColor(251, 191, 36);
    doc.text('DEMO MODE PRE-ANNOTATED BASELINE SAMPLE', 36, 72);
  }

  y = 108;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('1. Product & Manufacturing Metadata', 36, y);
  y += 14;

  doc.setDrawColor(203, 213, 225);
  doc.line(36, y, pageWidth - 36, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const metaPairs: [string, string][] = [
    ['Product ID:', record.productId],
    ['Product Category:', record.productCategory],
    ['Batch Number:', record.batchNumber],
    ['Machine ID:', record.machineId],
    ['Production Line:', record.line],
    ['Overall Model Confidence:', `${record.overallConfidence.toFixed(1)}%`],
  ];
  metaPairs.forEach(([label, value]) => {
    doc.setFont('helvetica', 'bold');
    doc.text(label, 36, y);
    doc.setFont('helvetica', 'normal');
    doc.text(String(value), 190, y);
    y += 16;
  });

  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('2. Quality Classification & Human Review', 36, y);
  y += 14;
  doc.line(36, y, pageWidth - 36, y);
  y += 18;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('AI Classification:', 36, y);
  doc.setFont('helvetica', 'normal');
  doc.text(record.aiDecision, 190, y);
  y += 16;

  doc.setFont('helvetica', 'bold');
  doc.text('Final Official Result:', 36, y);
  if (record.finalDecision === 'REJECT') doc.setTextColor(185, 28, 28);
  else if (record.finalDecision === 'NEEDS_REVIEW') doc.setTextColor(180, 83, 9);
  else doc.setTextColor(21, 128, 61);
  doc.text(record.finalDecision, 190, y);
  doc.setTextColor(15, 23, 42);
  y += 16;

  if (record.humanCorrected) {
    doc.setFont('helvetica', 'bold');
    doc.text('Inspector Override:', 36, y);
    doc.setFont('helvetica', 'normal');
    doc.text(`${record.correctedBy || 'Authorized Inspector'} (${record.correctedAt ? new Date(record.correctedAt).toLocaleString() : ''})`, 190, y);
    y += 16;
    if (record.correctionNotes) {
      const noteLines = doc.splitTextToSize(`Notes: ${record.correctionNotes}`, pageWidth - 72);
      doc.text(noteLines, 36, y);
      y += noteLines.length * 14;
    }
  }

  y += 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`3. Detected Defects (${record.defects.length})`, 36, y);
  y += 14;
  doc.line(36, y, pageWidth - 36, y);
  y += 18;

  doc.setFontSize(9.5);
  if (record.defects.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.text('No surface, dimensional, or structural defects detected above confidence threshold.', 36, y);
    y += 18;
  } else {
    doc.setFont('helvetica', 'bold');
    doc.text('ID', 36, y);
    doc.text('Defect Type', 84, y);
    doc.text('Severity', 210, y);
    doc.text('Conf.', 275, y);
    doc.text('Location', 325, y);
    y += 12;
    doc.setFont('helvetica', 'normal');
    record.defects.forEach((d) => {
      if (y > 750) {
        doc.addPage();
        y = 48;
      }
      doc.text(d.id, 36, y);
      doc.text(d.type, 84, y);
      doc.text(d.severity.toUpperCase(), 210, y);
      doc.text(`${d.confidence.toFixed(1)}%`, 275, y);
      const locLines = doc.splitTextToSize(d.location, pageWidth - 360);
      doc.text(locLines, 325, y);
      y += Math.max(15, locLines.length * 12 + 4);
    });
  }

  y += 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('4. Recommended Corrective Actions', 36, y);
  y += 14;
  doc.line(36, y, pageWidth - 36, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const actionLines = doc.splitTextToSize(record.recommendedAction, pageWidth - 72);
  doc.text(actionLines, 36, y);
  y += actionLines.length * 14 + 10;

  if (record.linkedQualityInspectionId) {
    doc.setFont('helvetica', 'bold');
    doc.text(`Linked SPC Quality Run ID: ${record.linkedQualityInspectionId}`, 36, y);
  }

  doc.save(`${record.id}_${record.batchNumber}_quality_report.pdf`);
}

interface AnnotatedInspectionViewerProps {
  record: AiQualityRecord;
  selectedDefectId: string | null;
  onSelectDefect: (id: string | null) => void;
  isDark: boolean;
}

export const AnnotatedInspectionViewer: React.FC<AnnotatedInspectionViewerProps> = ({
  record,
  selectedDefectId,
  onSelectDefect,
  isDark,
}) => {
  const [viewMode, setViewMode] = useState<'side_by_side' | 'overlay' | 'split'>('side_by_side');
  const [showBoxes, setShowBoxes] = useState<boolean>(true);
  const [splitPct, setSplitPct] = useState<number>(50);
  const [isExportingImage, setIsExportingImage] = useState<boolean>(false);

  const handleDownloadAnnotatedPng = () => {
    setIsExportingImage(true);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || 960;
      canvas.height = img.naturalHeight || 720;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setIsExportingImage(false);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      record.defects.forEach((d) => {
        const style = SEVERITY_COLORS[d.severity] || SEVERITY_COLORS.medium;
        const bx = (d.bbox.x / 100) * canvas.width;
        const by = (d.bbox.y / 100) * canvas.height;
        const bw = (d.bbox.width / 100) * canvas.width;
        const bh = (d.bbox.height / 100) * canvas.height;

        ctx.fillStyle = style.bg;
        ctx.fillRect(bx, by, bw, bh);

        ctx.strokeStyle = style.stroke;
        ctx.lineWidth = Math.max(3, Math.round(canvas.width * 0.004));
        ctx.strokeRect(bx, by, bw, bh);

        const label = `${d.type} ${d.confidence.toFixed(1)}%`;
        const fontSize = Math.max(13, Math.round(canvas.width * 0.018));
        ctx.font = `bold ${fontSize}px sans-serif`;
        const textWidth = ctx.measureText(label).width;
        const labelY = by > fontSize + 10 ? by - fontSize - 8 : by + 2;
        ctx.fillStyle = style.stroke;
        ctx.fillRect(bx, labelY, textWidth + 12, fontSize + 8);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(label, bx + 6, labelY + fontSize + 2);
      });

      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${record.id}_${record.productId}_annotated.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setIsExportingImage(false);
    };
    img.onerror = () => {
      setIsExportingImage(false);
    };
    img.src = record.imageDataUrl;
  };

  const renderBoundingBoxes = () => {
    if (!showBoxes) return null;
    return (
      <div className="absolute inset-0 pointer-events-none">
        {record.defects.map((defect) => {
          const style = SEVERITY_COLORS[defect.severity] || SEVERITY_COLORS.medium;
          const isSelected = selectedDefectId === defect.id;
          return (
            <button
              key={defect.id}
              type="button"
              onClick={() => onSelectDefect(isSelected ? null : defect.id)}
              title={`${defect.type} (${defect.confidence.toFixed(1)}%) — ${defect.location}`}
              className="absolute pointer-events-auto cursor-pointer transition-all text-left group"
              style={{
                left: `${defect.bbox.x}%`,
                top: `${defect.bbox.y}%`,
                width: `${defect.bbox.width}%`,
                height: `${defect.bbox.height}%`,
                border: `${isSelected ? 3 : 2}px solid ${style.stroke}`,
                backgroundColor: isSelected ? 'rgba(239, 68, 68, 0.22)' : style.bg,
                boxShadow: isSelected ? `0 0 0 2px #ffffff, 0 0 12px ${style.stroke}` : 'none',
              }}
            >
              <span
                className={`absolute -top-5 left-0 px-1.5 py-0.5 text-[10px] font-bold whitespace-nowrap rounded-xs shadow-sm ${style.badge}`}
              >
                {defect.id}: {defect.type} ({defect.confidence.toFixed(1)}%)
              </span>
            </button>
          );
        })}
        {record.defects.length === 0 && (
          <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-md bg-emerald-600/90 text-white text-[11px] font-bold flex items-center gap-1.5 shadow">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>0 Defects Detected — Clean Inspection</span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {/* Viewer Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="inline-flex rounded-lg border p-0.5"
          style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
        >
          {[
            { id: 'side_by_side', label: 'Side-by-Side Compare', icon: Columns2 },
            { id: 'split', label: 'Interactive Slider', icon: SlidersHorizontal },
            { id: 'overlay', label: 'Annotated Focus', icon: Crosshair },
          ].map((m) => {
            const Icon = m.icon;
            const active = viewMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setViewMode(m.id as typeof viewMode)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--card)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowBoxes((v) => !v)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: showBoxes ? (isDark ? 'rgba(56,189,248,0.12)' : '#EFF6FF') : 'var(--card)',
              borderColor: 'var(--border)',
              color: showBoxes ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>{showBoxes ? 'Boxes On' : 'Boxes Off'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadAnnotatedPng}
            disabled={isExportingImage}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--text-primary)',
            }}
          >
            <Download className="h-3.5 w-3.5" />
            <span>{isExportingImage ? 'Rendering...' : 'Annotated PNG'}</span>
          </button>
        </div>
      </div>

      {/* Side-by-Side Mode */}
      {viewMode === 'side_by_side' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div
            className="rounded-xl border overflow-hidden"
            style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
          >
            <div
              className="px-3 py-1.5 border-b flex items-center justify-between text-[11px] font-bold uppercase tracking-wider"
              style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
            >
              <span>1. Original Uploaded Image</span>
              <span className="font-mono">{record.productId}</span>
            </div>
            <div className="p-2 flex items-center justify-center bg-slate-950/90">
              <div className="relative w-full">
                <img
                  src={record.imageDataUrl}
                  alt={`Original ${record.productId}`}
                  className="w-full h-auto max-h-72 object-contain mx-auto rounded"
                />
              </div>
            </div>
          </div>

          <div
            className="rounded-xl border overflow-hidden"
            style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
          >
            <div
              className="px-3 py-1.5 border-b flex items-center justify-between text-[11px] font-bold uppercase tracking-wider"
              style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
            >
              <span>2. AI-Analyzed Defect Overlay</span>
              <span className="font-mono text-amber-600 dark:text-amber-400">
                {record.defects.length} Region{record.defects.length === 1 ? '' : 's'}
              </span>
            </div>
            <div className="p-2 flex items-center justify-center bg-slate-950/90">
              <div className="relative w-full">
                <img
                  src={record.imageDataUrl}
                  alt={`AI Analyzed ${record.productId}`}
                  className="w-full h-auto max-h-72 object-contain mx-auto rounded"
                />
                {renderBoundingBoxes()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Split Slider Compare Mode */}
      {viewMode === 'split' && (
        <div
          className="rounded-xl border overflow-hidden"
          style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
        >
          <div
            className="px-3 py-1.5 border-b flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold"
            style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
          >
            <span>Left: Original ({splitPct}%) · Right: AI Annotated ({100 - splitPct}%)</span>
            <input
              type="range"
              min={5}
              max={95}
              value={splitPct}
              onChange={(e) => setSplitPct(Number(e.target.value))}
              className="w-40 accent-blue-600 cursor-pointer"
              aria-label="Comparison split slider"
            />
          </div>
          <div className="p-2 bg-slate-950/90 flex justify-center">
            <div className="relative w-full max-w-2xl overflow-hidden rounded select-none">
              <img
                src={record.imageDataUrl}
                alt={`Comparison ${record.productId}`}
                className="w-full h-auto max-h-80 object-contain block mx-auto"
              />
              {/* Annotated layer clipped from splitPct to 100% */}
              <div
                className="absolute inset-0"
                style={{ clipPath: `inset(0 0 0 ${splitPct}%)` }}
              >
                {renderBoundingBoxes()}
              </div>
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-cyan-400 shadow-[0_0_8px_#22d3ee]"
                style={{ left: `${splitPct}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Single Annotated Focus Mode */}
      {viewMode === 'overlay' && (
        <div
          className="rounded-xl border overflow-hidden"
          style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border)' }}
        >
          <div
            className="px-3 py-1.5 border-b flex items-center justify-between text-[11px] font-bold uppercase tracking-wider"
            style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
          >
            <span>AI-Analyzed Inspection Frame</span>
            <span>Click any bounding box to inspect defect coordinates</span>
          </div>
          <div className="p-2 bg-slate-950/90 flex justify-center">
            <div className="relative w-full max-w-2xl">
              <img
                src={record.imageDataUrl}
                alt={`AI Frame ${record.productId}`}
                className="w-full h-auto max-h-80 object-contain mx-auto rounded"
              />
              {renderBoundingBoxes()}
            </div>
          </div>
        </div>
      )}

      {/* Defect Attribution Strip */}
      {record.defects.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {record.defects.map((defect) => {
            const style = SEVERITY_COLORS[defect.severity] || SEVERITY_COLORS.medium;
            const isSelected = selectedDefectId === defect.id;
            return (
              <button
                key={defect.id}
                type="button"
                onClick={() => onSelectDefect(isSelected ? null : defect.id)}
                className="p-2.5 rounded-lg border text-left transition-all cursor-pointer"
                style={{
                  backgroundColor: isSelected
                    ? isDark
                      ? 'rgba(239, 68, 68, 0.14)'
                      : '#FEF2F2'
                    : 'var(--surface-secondary)',
                  borderColor: isSelected ? style.stroke : 'var(--border)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <AlertTriangle className={`h-3.5 w-3.5 shrink-0 ${style.text}`} />
                    <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                      {defect.id} · {defect.type}
                    </span>
                  </div>
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${style.badge}`}>
                    {defect.severity} · {defect.confidence.toFixed(1)}%
                  </span>
                </div>
                <div className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
                  Location: <strong style={{ color: 'var(--text-primary)' }}>{defect.location}</strong>
                </div>
                <div className="text-[10px] font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  BBox: x={defect.bbox.x}%, y={defect.bbox.y}%, w={defect.bbox.width}%, h={defect.bbox.height}%
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface ChartsProps {
  analytics: AiQualityDashboardData['analytics'];
  inspections: AiQualityRecord[];
  isDark: boolean;
}

export const DefectDistributionBars: React.FC<{
  data: AiQualityDashboardData['analytics']['defectDistribution'];
}> = ({ data }) => {
  const total = data.reduce((s, d) => s + d.count, 0) || 1;
  if (data.length === 0) {
    return (
      <div className="py-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
        No defects logged across inspected items yet.
      </div>
    );
  }
  return (
    <div className="space-y-2.5">
      {data.map((item, idx) => {
        const pct = Math.round((item.count / total) * 100);
        const barColors = ['bg-rose-500', 'bg-amber-500', 'bg-indigo-500', 'bg-cyan-500', 'bg-purple-500'];
        return (
          <div key={item.type} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                {item.type}
              </span>
              <span className="font-mono text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                {item.count} ({pct}%)
              </span>
            </div>
            <div
              className="h-2 rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--surface-secondary)' }}
            >
              <div
                className={`h-full rounded-full ${barColors[idx % barColors.length]}`}
                style={{ width: `${Math.max(8, pct)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const DailyInspectionTrendChart: React.FC<{
  trends: AiQualityDashboardData['analytics']['dailyTrends'];
  isDark: boolean;
}> = ({ trends, isDark }) => {
  if (trends.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-xs" style={{ color: 'var(--text-muted)' }}>
        No daily inspection trend points yet.
      </div>
    );
  }

  const width = 560;
  const height = 190;
  const padL = 34;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const maxVal = Math.max(3, ...trends.map((t) => Math.max(t.total, t.defects)));
  const slotW = plotW / Math.max(1, trends.length);
  const barW = Math.min(34, slotW * 0.52);

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[420px] h-48">
        {[0, 0.5, 1].map((tick) => {
          const val = Math.round(tick * maxVal);
          const y = padT + plotH - tick * plotH;
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke={isDark ? '#243044' : '#CBD5E1'}
                strokeDasharray="3 3"
              />
              <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9.5" fill={isDark ? '#94A3B8' : '#334155'}>
                {val}
              </text>
            </g>
          );
        })}

        {trends.map((t, idx) => {
          const cx = padL + idx * slotW + slotW / 2;
          const x = cx - barW / 2;
          const passH = (t.passed / maxVal) * plotH;
          const revH = (t.review / maxVal) * plotH;
          const rejH = (t.rejected / maxVal) * plotH;

          const baseBottom = padT + plotH;
          const passY = baseBottom - passH;
          const revY = passY - revH;
          const rejY = revY - rejH;

          return (
            <g key={t.date}>
              {passH > 0 && <rect x={x} y={passY} width={barW} height={passH} fill="#10B981" rx="2" />}
              {revH > 0 && <rect x={x} y={revY} width={barW} height={revH} fill="#F59E0B" rx="2" />}
              {rejH > 0 && <rect x={x} y={rejY} width={barW} height={rejH} fill="#EF4444" rx="2" />}
              <text
                x={cx}
                y={height - 12}
                textAnchor="middle"
                fontSize="9.5"
                fill={isDark ? '#94A3B8' : '#334155'}
              >
                {t.date.slice(5)}
              </text>
            </g>
          );
        })}

        {/* Defects overlay line */}
        {trends.length > 1 && (
          <path
            d={trends
              .map((t, idx) => {
                const cx = padL + idx * slotW + slotW / 2;
                const cy = padT + plotH - (t.defects / maxVal) * plotH;
                return `${idx === 0 ? 'M' : 'L'} ${cx.toFixed(1)} ${cy.toFixed(1)}`;
              })
              .join(' ')}
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2"
          />
        )}
      </svg>
    </div>
  );
};

export const QualityAnalyticsGrid: React.FC<ChartsProps> = ({ analytics, inspections, isDark }) => {
  const severityCounts = { critical: 0, high: 0, medium: 0, low: 0 };
  inspections.forEach((insp) => {
    insp.defects.forEach((d) => {
      severityCounts[d.severity] = (severityCounts[d.severity] || 0) + 1;
    });
  });

  const chronological = [...inspections].reverse();
  const width = 520;
  const height = 160;
  const padL = 36;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* 1. Defect Frequency */}
      <div className="rounded-xl border p-4 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
          1. Defect Frequency Distribution
        </h3>
        <DefectDistributionBars data={analytics.defectDistribution} />
      </div>

      {/* 2. Daily Pass/Reject Trends */}
      <div className="rounded-xl border p-4 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
            2. Pass / Review / Reject Trends
          </h3>
          <div className="flex items-center gap-2 text-[10px]">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-xs bg-emerald-500 inline-block" /> Pass</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-xs bg-amber-500 inline-block" /> Review</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-xs bg-rose-500 inline-block" /> Reject</span>
            <span className="flex items-center gap-1"><span className="w-2 h-0.5 bg-cyan-400 inline-block" /> Defects</span>
          </div>
        </div>
        <DailyInspectionTrendChart trends={analytics.dailyTrends} isDark={isDark} />
      </div>

      {/* 3. Product-wise Defect Distribution */}
      <div className="rounded-xl border p-4 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
          3. Product-Wise Defect Distribution
        </h3>
        <div className="space-y-2.5">
          {analytics.productBreakdown.map((p) => {
            const defectRate = p.inspected > 0 ? Math.round((p.rejected / p.inspected) * 100) : 0;
            return (
              <div key={p.category} className="p-2.5 rounded-lg border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold" style={{ color: 'var(--text-primary)' }}>{p.category}</span>
                  <span className="font-mono text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    {p.defects} defects · {p.rejected}/{p.inspected} rejected ({defectRate}%)
                  </span>
                </div>
                <div className="h-1.5 rounded-full mt-1.5 overflow-hidden bg-slate-200 dark:bg-slate-800">
                  <div
                    className={defectRate >= 50 ? 'h-full bg-rose-500' : defectRate > 0 ? 'h-full bg-amber-500' : 'h-full bg-emerald-500'}
                    style={{ width: `${Math.max(8, defectRate || 100)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Batch-wise Quality Performance */}
      <div className="rounded-xl border p-4 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
          4. Batch-Wise Quality Performance
        </h3>
        <div className="space-y-2">
          {analytics.batchPerformance.map((b) => (
            <div key={b.batchNumber} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-bold" style={{ color: 'var(--text-primary)' }}>{b.batchNumber}</span>
                <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  Pass: <strong className="text-emerald-600 dark:text-emerald-400">{b.passRatePct}%</strong> · {b.total} run(s) · {b.defects} defect(s)
                </span>
              </div>
              <div className="h-2 rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-800">
                <div className="bg-emerald-500 h-full" style={{ width: `${b.passRatePct}%` }} />
                <div className="bg-amber-500 h-full" style={{ width: `${Math.max(0, 100 - b.passRatePct - b.rejectionRatePct)}%` }} />
                <div className="bg-rose-500 h-full" style={{ width: `${b.rejectionRatePct}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 5. Historical Defect Confidence & Severity Patterns */}
      <div className="rounded-xl border p-4 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
            5. Historical Defect Confidence & Severity Pattern
          </h3>
          <span className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
            Crit:{severityCounts.critical} · High:{severityCounts.high} · Med:{severityCounts.medium}
          </span>
        </div>
        {chronological.length > 0 ? (
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-40">
            {[50, 75, 100].map((v) => {
              const y = padT + plotH - ((v - 40) / 60) * plotH;
              return (
                <g key={v}>
                  <line x1={padL} y1={y} x2={width - padR} y2={y} stroke={isDark ? '#243044' : '#CBD5E1'} strokeDasharray="3 3" />
                  <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9" fill={isDark ? '#94A3B8' : '#334155'}>
                    {v}%
                  </text>
                </g>
              );
            })}
            {chronological.length > 1 && (
              <path
                d={chronological
                  .map((r, i) => {
                    const x = padL + (i / Math.max(1, chronological.length - 1)) * plotW;
                    const y = padT + plotH - ((Math.max(40, r.overallConfidence) - 40) / 60) * plotH;
                    return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="#6366F1"
                strokeWidth="2"
              />
            )}
            {chronological.map((r, i) => {
              const x = padL + (i / Math.max(1, chronological.length - 1)) * plotW;
              const y = padT + plotH - ((Math.max(40, r.overallConfidence) - 40) / 60) * plotH;
              const fill =
                r.finalDecision === 'REJECT' ? '#EF4444' : r.finalDecision === 'NEEDS_REVIEW' ? '#F59E0B' : '#10B981';
              return (
                <g key={r.id}>
                  <circle cx={x} cy={y} r="4.5" fill={fill} stroke="#ffffff" strokeWidth="1.2" />
                  <text x={x} y={height - 8} textAnchor="middle" fontSize="8.5" fill={isDark ? '#94A3B8' : '#334155'}>
                    {r.id}
                  </text>
                </g>
              );
            })}
          </svg>
        ) : null}
      </div>

      {/* 6. Quality Performance by Production Line */}
      <div className="rounded-xl border p-4 space-y-3" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
        <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
          6. Quality Performance by Production Line
        </h3>
        <div className="space-y-2.5">
          {analytics.linePerformance.map((l) => (
            <div key={l.line} className="p-2.5 rounded-lg border" style={{ backgroundColor: 'var(--surface-secondary)', borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold truncate pr-2" style={{ color: 'var(--text-primary)' }}>{l.line}</span>
                <span className="font-mono text-[11px] shrink-0" style={{ color: 'var(--text-secondary)' }}>
                  {l.passRatePct}% Pass · {l.defects} Defect(s)
                </span>
              </div>
              <div className="h-2 rounded-full mt-1.5 overflow-hidden bg-slate-200 dark:bg-slate-800">
                <div
                  className={l.passRatePct >= 80 ? 'h-full bg-emerald-500' : l.passRatePct >= 50 ? 'h-full bg-amber-500' : 'h-full bg-rose-500'}
                  style={{ width: `${Math.max(6, l.passRatePct)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
