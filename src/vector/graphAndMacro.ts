import {
  alignObjects,
  arrangeObjects,
  flipObjects,
  getMultiBounds,
  round2,
  translateObject,
  uid,
} from './geometry';
import { applyPathfinder } from './pathfinder';
import {
  applyMoveTransformDialog,
  applyReflectTransformDialog,
  applyScaleTransformDialog,
  applyShearTransformDialog,
  executeOffsetPathObjects,
  TransformEachOptions,
  transformEachObjects,
} from './precisionTools';
import {
  AlignMode,
  ArrangeMode,
  Artboard,
  GradientFill,
  MacroActionStep,
  OffsetJoinType,
  OffsetOutlineStyle,
  PathfinderOp,
  VectorGroup,
  VectorMacro,
  VectorObject,
  VectorPath,
  VectorRect,
  VectorText,
} from './types';

export type GraphType = 'bar' | 'stackedBar' | 'line' | 'pie' | 'donut';

export interface GraphConfig {
  type: GraphType;
  title: string;
  csvData: string;
  x: number;
  y: number;
  width: number;
  height: number;
  palette?: string[];
  showLegend?: boolean;
  showValues?: boolean;
}

export const DEFAULT_GRAPH_CSV = `Kategori,Produk A,Produk B,Produk C
Q1,120,85,60
Q2,165,110,95
Q3,140,155,115
Q4,210,175,140`;

export const DEFAULT_GRAPH_PALETTE = [
  '#2F80ED',
  '#FF9A00',
  '#10B981',
  '#8B5CF6',
  '#EC4899',
  '#14B8A6',
];

export function parseGraphCsv(csv: string): {
  headers: string[];
  rows: Array<{ label: string; values: number[] }>;
} {
  const lines = csv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) {
    return { headers: ['Seri 1'], rows: [{ label: 'Item 1', values: [50] }] };
  }

  const splitRow = (row: string) =>
    row.split(/[,\t;]/).map((c) => c.trim());

  const firstCells = splitRow(lines[0]);
  const firstRowIsHeader = firstCells.slice(1).some((c) => Number.isNaN(Number(c)));
  const headers = firstRowIsHeader
    ? firstCells.slice(1).map((h, i) => h || `Seri ${i + 1}`)
    : firstCells.slice(1).map((_, i) => `Seri ${i + 1}`);

  const dataLines = firstRowIsHeader ? lines.slice(1) : lines;
  const rows = dataLines.map((line, rIdx) => {
    const cells = splitRow(line);
    const label = cells[0] || `Item ${rIdx + 1}`;
    const values = headers.map((_, ci) => {
      const n = Number(cells[ci + 1]);
      return Number.isFinite(n) ? Math.max(0, n) : 0;
    });
    return { label, values };
  });

  return {
    headers: headers.length > 0 ? headers : ['Nilai'],
    rows: rows.length > 0 ? rows : [{ label: 'Data', values: [100] }],
  };
}

function makeArcSectorPoints(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startDeg: number,
  endDeg: number
) {
  const span = Math.max(1, endDeg - startDeg);
  const steps = Math.max(6, Math.ceil(span / 10));
  const pts: Array<{ x: number; y: number }> = [];

  for (let i = 0; i <= steps; i++) {
    const rad = ((startDeg + (span * i) / steps - 90) * Math.PI) / 180;
    pts.push({
      x: round2(cx + Math.cos(rad) * outerR),
      y: round2(cy + Math.sin(rad) * outerR),
    });
  }

  if (innerR > 0) {
    for (let i = steps; i >= 0; i--) {
      const rad = ((startDeg + (span * i) / steps - 90) * Math.PI) / 180;
      pts.push({
        x: round2(cx + Math.cos(rad) * innerR),
        y: round2(cy + Math.sin(rad) * innerR),
      });
    }
  } else {
    pts.push({ x: round2(cx), y: round2(cy) });
  }
  return pts;
}

export function generateVectorGraphObjects(
  config: GraphConfig,
  layerId: string
): { objects: VectorObject[]; group: VectorGroup } {
  const { headers, rows } = parseGraphCsv(config.csvData);
  const palette = config.palette && config.palette.length > 0 ? config.palette : DEFAULT_GRAPH_PALETTE;
  const groupId = uid('grp_chart');
  const group: VectorGroup = {
    id: groupId,
    name: config.title ? `Grafik: ${config.title}` : 'Grafik Data',
    layerId,
    parentGroupId: null,
    visible: true,
    locked: false,
    expanded: true,
  };

  const w = Math.max(220, config.width);
  const h = Math.max(160, config.height);
  const objects: VectorObject[] = [];

  // Card background
  const bg: VectorRect = {
    id: uid('chart_bg'),
    type: 'rect',
    name: 'Latar Grafik',
    x: round2(config.x),
    y: round2(config.y),
    width: round2(w),
    height: round2(h),
    rx: 8,
    fill: '#FFFFFF',
    stroke: '#E2E8F0',
    strokeWidth: 1,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId,
    groupId,
  };
  objects.push(bg);

  const titleOffset = config.title.trim() ? 34 : 16;
  if (config.title.trim()) {
    const titleObj: VectorText = {
      id: uid('chart_title'),
      type: 'text',
      name: 'Judul Grafik',
      x: round2(config.x + 20),
      y: round2(config.y + 28),
      text: config.title.trim(),
      fontSize: 15,
      fontFamily: 'Plus Jakarta Sans',
      fontWeight: '700',
      fill: '#0F172A',
      stroke: null,
      strokeWidth: 0,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId,
      groupId,
    };
    objects.push(titleObj);
  }

  const legendH = config.showLegend !== false ? 28 : 10;

  if (config.type === 'pie' || config.type === 'donut') {
    const cx = config.x + w * 0.42;
    const cy = config.y + titleOffset + (h - titleOffset - 16) / 2;
    const outerR = Math.max(36, Math.min(w * 0.34, (h - titleOffset - 24) / 2));
    const innerR = config.type === 'donut' ? round2(outerR * 0.52) : 0;
    const totals = rows.map((r) => r.values[0] ?? 0);
    const sum = Math.max(1, totals.reduce((a, b) => a + b, 0));

    let curAngle = 0;
    rows.forEach((row, idx) => {
      const val = Math.max(0, row.values[0] ?? 0);
      const deg = (val / sum) * 360;
      if (deg <= 0.2) return;
      const color = palette[idx % palette.length];
      const sector: VectorPath = {
        id: uid('chart_slice'),
        type: 'path',
        name: `${row.label} (${val})`,
        points: makeArcSectorPoints(cx, cy, outerR, innerR, curAngle, curAngle + deg),
        closed: true,
        fill: color,
        stroke: '#FFFFFF',
        strokeWidth: 1.5,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId,
        groupId,
      };
      objects.push(sector);

      if (config.showValues !== false) {
        const midRad = ((curAngle + deg / 2 - 90) * Math.PI) / 180;
        const labelR = innerR > 0 ? (outerR + innerR) / 2 : outerR * 0.64;
        objects.push({
          id: uid('chart_pct'),
          type: 'text',
          name: `Label ${row.label}`,
          x: round2(cx + Math.cos(midRad) * labelR),
          y: round2(cy + Math.sin(midRad) * labelR + 4),
          text: `${Math.round((val / sum) * 100)}%`,
          fontSize: 10,
          fontFamily: 'Plus Jakarta Sans',
          fontWeight: '700',
          textAlign: 'center',
          fill: '#FFFFFF',
          stroke: null,
          strokeWidth: 0,
          opacity: 1,
          rotation: 0,
          visible: true,
          locked: false,
          layerId,
          groupId,
        });
      }
      curAngle += deg;
    });

    if (config.showLegend !== false) {
      const lx = config.x + w * 0.72;
      rows.forEach((row, idx) => {
        const ly = config.y + titleOffset + 18 + idx * 20;
        if (ly > config.y + h - 16) return;
        const color = palette[idx % palette.length];
        objects.push({
          id: uid('chart_legdot'),
          type: 'rect',
          name: `Legenda ${row.label}`,
          x: round2(lx),
          y: round2(ly - 8),
          width: 10,
          height: 10,
          rx: 2,
          fill: color,
          stroke: null,
          strokeWidth: 0,
          opacity: 1,
          rotation: 0,
          visible: true,
          locked: false,
          layerId,
          groupId,
        });
        objects.push({
          id: uid('chart_legtxt'),
          type: 'text',
          name: row.label,
          x: round2(lx + 15),
          y: round2(ly + 1),
          text: `${row.label} (${row.values[0] ?? 0})`,
          fontSize: 10,
          fontFamily: 'Plus Jakarta Sans',
          fontWeight: '500',
          fill: '#334155',
          stroke: null,
          strokeWidth: 0,
          opacity: 1,
          rotation: 0,
          visible: true,
          locked: false,
          layerId,
          groupId,
        });
      });
    }

    return { objects, group };
  }

  // Cartesian charts: bar, stackedBar, line
  const plotX = config.x + 48;
  const plotY = config.y + titleOffset + 12;
  const plotW = Math.max(100, w - 72);
  const plotH = Math.max(80, h - titleOffset - legendH - 38);
  const plotBottom = plotY + plotH;

  let maxVal = 1;
  if (config.type === 'stackedBar') {
    for (const r of rows) {
      const sum = r.values.reduce((a, b) => a + b, 0);
      if (sum > maxVal) maxVal = sum;
    }
  } else {
    for (const r of rows) {
      for (const v of r.values) {
        if (v > maxVal) maxVal = v;
      }
    }
  }
  maxVal = maxVal * 1.12;

  // Gridlines & Y ticks
  const gridSteps = 4;
  for (let i = 0; i <= gridSteps; i++) {
    const gy = round2(plotBottom - (plotH * i) / gridSteps);
    const valTick = Math.round((maxVal * i) / gridSteps);
    objects.push({
      id: uid('chart_grid'),
      type: 'path',
      name: `Grid ${valTick}`,
      points: [
        { x: round2(plotX), y: gy },
        { x: round2(plotX + plotW), y: gy },
      ],
      closed: false,
      fill: null,
      stroke: i === 0 ? '#94A3B8' : '#E2E8F0',
      strokeWidth: i === 0 ? 1.2 : 0.75,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId,
      groupId,
    });
    objects.push({
      id: uid('chart_ytick'),
      type: 'text',
      name: `Tick ${valTick}`,
      x: round2(plotX - 8),
      y: round2(gy + 3),
      text: String(valTick),
      fontSize: 9,
      fontFamily: 'Plus Jakarta Sans',
      fontWeight: '500',
      textAlign: 'right',
      fill: '#64748B',
      stroke: null,
      strokeWidth: 0,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId,
      groupId,
    });
  }

  const slotW = plotW / Math.max(1, rows.length);

  if (config.type === 'line') {
    headers.forEach((seriesName, sIdx) => {
      const color = palette[sIdx % palette.length];
      const linePts = rows.map((row, rIdx) => ({
        x: round2(plotX + slotW * (rIdx + 0.5)),
        y: round2(plotBottom - ((row.values[sIdx] ?? 0) / maxVal) * plotH),
        smooth: false,
      }));
      if (linePts.length >= 2) {
        objects.push({
          id: uid('chart_line'),
          type: 'path',
          name: `Garis ${seriesName}`,
          points: linePts,
          closed: false,
          fill: null,
          stroke: color,
          strokeWidth: 2.4,
          strokeCap: 'round',
          strokeJoin: 'round',
          opacity: 1,
          rotation: 0,
          visible: true,
          locked: false,
          layerId,
          groupId,
        });
      }
      linePts.forEach((pt, rIdx) => {
        objects.push({
          id: uid('chart_pt'),
          type: 'ellipse',
          name: `${seriesName} ${rows[rIdx].label}`,
          cx: pt.x,
          cy: pt.y,
          rx: 4,
          ry: 4,
          fill: '#FFFFFF',
          stroke: color,
          strokeWidth: 2,
          opacity: 1,
          rotation: 0,
          visible: true,
          locked: false,
          layerId,
          groupId,
        });
      });
    });
  } else if (config.type === 'stackedBar') {
    const barW = Math.max(8, Math.min(48, slotW * 0.56));
    rows.forEach((row, rIdx) => {
      const bx = round2(plotX + slotW * (rIdx + 0.5) - barW / 2);
      let accH = 0;
      headers.forEach((seriesName, sIdx) => {
        const v = row.values[sIdx] ?? 0;
        const segH = (v / maxVal) * plotH;
        if (segH <= 0.5) return;
        const by = round2(plotBottom - accH - segH);
        accH += segH;
        objects.push({
          id: uid('chart_bar'),
          type: 'rect',
          name: `${row.label} - ${seriesName}`,
          x: bx,
          y: by,
          width: round2(barW),
          height: round2(segH),
          rx: sIdx === headers.length - 1 ? 3 : 0,
          fill: palette[sIdx % palette.length],
          stroke: '#FFFFFF',
          strokeWidth: 0.75,
          opacity: 1,
          rotation: 0,
          visible: true,
          locked: false,
          layerId,
          groupId,
        });
      });
    });
  } else {
    // Grouped bar chart
    const groupPad = slotW * 0.18;
    const availW = Math.max(8, slotW - groupPad * 2);
    const barW = Math.max(5, Math.min(34, availW / Math.max(1, headers.length) - 2));
    rows.forEach((row, rIdx) => {
      const startX = plotX + slotW * rIdx + (slotW - barW * headers.length - (headers.length - 1) * 2) / 2;
      headers.forEach((seriesName, sIdx) => {
        const v = row.values[sIdx] ?? 0;
        const bh = Math.max(1, (v / maxVal) * plotH);
        const bx = round2(startX + sIdx * (barW + 2));
        const by = round2(plotBottom - bh);
        objects.push({
          id: uid('chart_bar'),
          type: 'rect',
          name: `${row.label} - ${seriesName}`,
          x: bx,
          y: by,
          width: round2(barW),
          height: round2(bh),
          rx: 2,
          fill: palette[sIdx % palette.length],
          stroke: null,
          strokeWidth: 0,
          opacity: 1,
          rotation: 0,
          visible: true,
          locked: false,
          layerId,
          groupId,
        });
        if (config.showValues) {
          objects.push({
            id: uid('chart_val'),
            type: 'text',
            name: String(v),
            x: round2(bx + barW / 2),
            y: round2(by - 4),
            text: String(v),
            fontSize: 9,
            fontFamily: 'Plus Jakarta Sans',
            fontWeight: '600',
            textAlign: 'center',
            fill: '#334155',
            stroke: null,
            strokeWidth: 0,
            opacity: 1,
            rotation: 0,
            visible: true,
            locked: false,
            layerId,
            groupId,
          });
        }
      });
    });
  }

  // X Axis Category labels
  rows.forEach((row, rIdx) => {
    objects.push({
      id: uid('chart_xlabel'),
      type: 'text',
      name: row.label,
      x: round2(plotX + slotW * (rIdx + 0.5)),
      y: round2(plotBottom + 16),
      text: row.label,
      fontSize: 10,
      fontFamily: 'Plus Jakarta Sans',
      fontWeight: '600',
      textAlign: 'center',
      fill: '#475569',
      stroke: null,
      strokeWidth: 0,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId,
      groupId,
    });
  });

  // Legend
  if (config.showLegend !== false) {
    let lx = plotX;
    const ly = round2(plotBottom + 32);
    headers.forEach((hName, sIdx) => {
      const color = palette[sIdx % palette.length];
      objects.push({
        id: uid('chart_ldot'),
        type: 'rect',
        name: hName,
        x: round2(lx),
        y: round2(ly - 8),
        width: 9,
        height: 9,
        rx: 2,
        fill: color,
        stroke: null,
        strokeWidth: 0,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId,
        groupId,
      });
      objects.push({
        id: uid('chart_ltxt'),
        type: 'text',
        name: hName,
        x: round2(lx + 13),
        y: round2(ly),
        text: hName,
        fontSize: 10,
        fontFamily: 'Plus Jakarta Sans',
        fontWeight: '500',
        fill: '#334155',
        stroke: null,
        strokeWidth: 0,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId,
        groupId,
      });
      lx += Math.max(66, hName.length * 7 + 26);
    });
  }

  return { objects, group };
}

// ============================================================================
// Macro Recorder (Actions) Helpers & Serialization
// ============================================================================

export function createMacroStep(
  type: MacroActionStep['type'],
  label: string,
  payload?: Record<string, unknown>
): MacroActionStep {
  return {
    id: uid('mstep'),
    type,
    label,
    payload,
    timestamp: Date.now(),
  };
}

export function createMacroRecord(name: string, steps: MacroActionStep[]): VectorMacro {
  return {
    id: uid('macro'),
    name: name.trim() || 'Aksi Makro',
    createdAt: Date.now(),
    steps: steps.map((s) => ({ ...s })),
  };
}

export function serializeMacrosJson(macros: VectorMacro[]): string {
  return JSON.stringify({ format: 'vektorai-macros-v1', macros }, null, 2);
}

export function parseMacrosJson(raw: string): VectorMacro[] {
  const parsed = JSON.parse(raw);
  const arr: unknown[] = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.macros) ? parsed.macros : [];
  return arr
    .filter((m: unknown): m is VectorMacro => Boolean(m && typeof m === 'object' && Array.isArray((m as VectorMacro).steps)))
    .map((m: VectorMacro) => ({
      id: m.id || uid('macro'),
      name: String(m.name || 'Makro Impor'),
      createdAt: Number(m.createdAt) || Date.now(),
      steps: m.steps.map((s: MacroActionStep) => ({
        id: s.id || uid('mstep'),
        type: s.type,
        label: String(s.label || s.type),
        payload: s.payload && typeof s.payload === 'object' ? s.payload : undefined,
        timestamp: Number(s.timestamp) || Date.now(),
      })),
    }));
}

export interface MacroPlaybackResult {
  objects: VectorObject[];
  selectedIds: string[];
  appliedSteps: number;
  skippedSteps: string[];
  warning: string | null;
}

export function executeMacroPlayback(
  objects: VectorObject[],
  selectedIds: string[],
  macro: VectorMacro,
  artboard: Artboard
): MacroPlaybackResult {
  if (macro.steps.length === 0) {
    return {
      objects,
      selectedIds,
      appliedSteps: 0,
      skippedSteps: [],
      warning: `Makro "${macro.name}" tidak memiliki langkah untuk dijalankan.`,
    };
  }
  if (selectedIds.length === 0) {
    return {
      objects,
      selectedIds,
      appliedSteps: 0,
      skippedSteps: macro.steps.map((s) => s.label),
      warning: `Pilih minimal 1 objek di kanvas terlebih dahulu sebelum menjalankan "${macro.name}".`,
    };
  }

  let curObjects = [...objects];
  let curSel = [...selectedIds];
  let appliedSteps = 0;
  const skippedSteps: string[] = [];

  const getSelectionCenter = () => {
    const selObjs = curObjects.filter((o) => curSel.includes(o.id));
    if (selObjs.length === 0) return { x: artboard.width / 2, y: artboard.height / 2 };
    const b = getMultiBounds(selObjs);
    if (!b) return { x: artboard.width / 2, y: artboard.height / 2 };
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };

  for (const step of macro.steps) {
    const p = step.payload ?? {};

    if (step.type === 'duplicate') {
      if (curSel.length === 0) {
        skippedSteps.push(step.label);
        continue;
      }
      const dx = typeof p.dx === 'number' ? p.dx : 24;
      const dy = typeof p.dy === 'number' ? p.dy : 24;
      const clones: VectorObject[] = [];
      const newIds: string[] = [];
      for (const o of curObjects) {
        if (curSel.includes(o.id)) {
          const id = uid('mdup');
          newIds.push(id);
          clones.push({ ...translateObject(o, dx, dy), id, name: `${o.name} Salinan`, groupId: null });
        }
      }
      if (clones.length > 0) {
        curObjects = [...curObjects, ...clones];
        curSel = newIds;
        appliedSteps += 1;
      }
    } else if (step.type === 'flip') {
      if (curSel.length === 0) {
        skippedSteps.push(step.label);
        continue;
      }
      const axis = p.axis === 'vertical' ? 'vertical' : 'horizontal';
      curObjects = flipObjects(curObjects, curSel, axis);
      appliedSteps += 1;
    } else if (step.type === 'transform') {
      if (curSel.length === 0) {
        skippedSteps.push(step.label);
        continue;
      }
      if (p.flip === 'horizontal' || p.flip === 'vertical') {
        curObjects = flipObjects(curObjects, curSel, p.flip);
        appliedSteps += 1;
      } else if (p.kind === 'move') {
        const res = applyMoveTransformDialog(curObjects, curSel, {
          dx: typeof p.dx === 'number' ? p.dx : 0,
          dy: typeof p.dy === 'number' ? p.dy : 0,
          copy: Boolean(p.copy),
        });
        curObjects = res.objects;
        if (p.copy && res.selectedIds.length > 0) curSel = res.selectedIds;
        appliedSteps += 1;
      } else if (p.kind === 'scale') {
        const piv = getSelectionCenter();
        const res = applyScaleTransformDialog(curObjects, curSel, {
          uniform: p.uniform !== false,
          uniformPct: typeof p.uniformPct === 'number' ? p.uniformPct : 100,
          scaleXPct: typeof p.scaleXPct === 'number' ? p.scaleXPct : 100,
          scaleYPct: typeof p.scaleYPct === 'number' ? p.scaleYPct : 100,
          scaleStrokesAndEffects: p.scaleStrokesAndEffects !== false,
          pivot: piv,
          copy: Boolean(p.copy),
        });
        curObjects = res.objects;
        if (p.copy && res.selectedIds.length > 0) curSel = res.selectedIds;
        appliedSteps += 1;
      } else if (p.kind === 'reflect') {
        const piv = getSelectionCenter();
        const res = applyReflectTransformDialog(curObjects, curSel, {
          axis: p.axis === 'horizontal' || p.axis === 'angle' ? p.axis : 'vertical',
          angleDeg: typeof p.angleDeg === 'number' ? p.angleDeg : 0,
          pivot: piv,
          copy: Boolean(p.copy),
        });
        curObjects = res.objects;
        if (p.copy && res.selectedIds.length > 0) curSel = res.selectedIds;
        appliedSteps += 1;
      } else if (p.kind === 'shear') {
        const piv = getSelectionCenter();
        const res = applyShearTransformDialog(curObjects, curSel, {
          shearAngleDeg: typeof p.shearAngleDeg === 'number' ? p.shearAngleDeg : 0,
          axis: p.axis === 'vertical' || p.axis === 'angle' ? p.axis : 'horizontal',
          axisAngleDeg: typeof p.axisAngleDeg === 'number' ? p.axisAngleDeg : 0,
          pivot: piv,
          copy: Boolean(p.copy),
        });
        curObjects = res.objects;
        if (p.copy && res.selectedIds.length > 0) curSel = res.selectedIds;
        appliedSteps += 1;
      } else {
        const scaleXPercent =
          typeof p.scaleXPercent === 'number'
            ? p.scaleXPercent
            : typeof p.scaleX === 'number'
            ? p.scaleX
            : 100;
        const scaleYPercent =
          typeof p.scaleYPercent === 'number'
            ? p.scaleYPercent
            : typeof p.scaleY === 'number'
            ? p.scaleY
            : 100;
        const moveX =
          typeof p.moveX === 'number' ? p.moveX : typeof p.dx === 'number' ? p.dx : 0;
        const moveY =
          typeof p.moveY === 'number' ? p.moveY : typeof p.dy === 'number' ? p.dy : 0;
        const rotateDeg =
          typeof p.rotateDeg === 'number'
            ? p.rotateDeg
            : typeof p.angle === 'number'
            ? p.angle
            : typeof p.rotation === 'number'
            ? p.rotation
            : 0;
        const opts: TransformEachOptions = {
          scaleXPercent,
          scaleYPercent,
          moveX,
          moveY,
          rotateDeg,
          reflectX: Boolean(p.reflectX),
          reflectY: Boolean(p.reflectY),
          copy: Boolean(p.copy),
        };
        const res = transformEachObjects(curObjects, curSel, opts);
        curObjects = res.objects;
        curSel = res.selectedIds;
        appliedSteps += 1;
      }
    } else if (step.type === 'style') {
      if (curSel.length === 0) {
        skippedSteps.push(step.label);
        continue;
      }
      curObjects = curObjects.map((o) => {
        if (!curSel.includes(o.id)) return o;
        const nextFill = p.fill !== undefined ? (p.fill as string | null) : o.fill;
        const nextGrad =
          p.gradient !== undefined
            ? (p.gradient as GradientFill | null)
            : p.fill !== undefined
            ? null
            : o.gradient;
        const nextStroke = p.stroke !== undefined ? (p.stroke as string | null) : o.stroke;
        const nextStrokeW =
          typeof p.strokeWidth === 'number'
            ? p.strokeWidth
            : p.stroke !== undefined
            ? p.stroke
              ? Math.max(1, o.strokeWidth)
              : 0
            : o.strokeWidth;
        const nextDash =
          p.strokeDash === 'solid' || p.strokeDash === 'dashed' || p.strokeDash === 'dotted'
            ? p.strokeDash
            : o.strokeDash;
        return {
          ...o,
          fill: nextFill,
          gradient: nextGrad,
          patternId: p.fill !== undefined || p.gradient !== undefined ? null : o.patternId,
          stroke: nextStroke,
          strokeWidth: nextStrokeW,
          strokeDash: nextDash,
          opacity: typeof p.opacity === 'number' ? p.opacity : o.opacity,
        };
      });
      appliedSteps += 1;
    } else if (step.type === 'offsetPath') {
      if (curSel.length === 0) {
        skippedSteps.push(step.label);
        continue;
      }
      const offsetPx = typeof p.offsetPx === 'number' ? p.offsetPx : 10;
      const res = executeOffsetPathObjects(curObjects, curSel, offsetPx, {
        joins: (p.joins as OffsetJoinType) ?? 'miter',
        miterLimit: typeof p.miterLimit === 'number' ? p.miterLimit : 4,
        copies: typeof p.copies === 'number' ? p.copies : 1,
        uniteSilhouette: Boolean(p.uniteSilhouette),
        outlineStyle: (p.outlineStyle as OffsetOutlineStyle) ?? 'preserve',
        outlineColor: typeof p.outlineColor === 'string' ? p.outlineColor : undefined,
        outlineStrokeWidth:
          typeof p.outlineStrokeWidth === 'number' ? p.outlineStrokeWidth : undefined,
        groupResult: Boolean(p.groupResult),
      });
      if (res.newIds.length > 0) {
        curObjects = res.objects;
        curSel = res.newIds;
        appliedSteps += 1;
      } else {
        skippedSteps.push(step.label);
      }
    } else if (step.type === 'pathfinder') {
      if (curSel.length < 2) {
        skippedSteps.push(`${step.label} (butuh ≥2 objek)`);
        continue;
      }
      const op = (p.op as PathfinderOp) ?? 'unite';
      const res = applyPathfinder(curObjects, curSel, op);
      curObjects = res.objects;
      curSel = res.newSelectedIds;
      appliedSteps += 1;
    } else if (step.type === 'arrange') {
      if (curSel.length === 0) {
        skippedSteps.push(step.label);
        continue;
      }
      const mode = (p.mode as ArrangeMode) ?? 'front';
      curObjects = arrangeObjects(curObjects, curSel, mode);
      appliedSteps += 1;
    } else if (step.type === 'align') {
      if (curSel.length === 0) {
        skippedSteps.push(step.label);
        continue;
      }
      const mode = (p.mode as AlignMode) ?? 'center';
      curObjects = alignObjects(curObjects, curSel, mode, artboard, {
        x: 0,
        y: 0,
        width: artboard.width,
        height: artboard.height,
      });
      appliedSteps += 1;
    } else if (step.type === 'effect') {
      if (curSel.length === 0) {
        skippedSteps.push(step.label);
        continue;
      }
      curObjects = curObjects.map((o) => {
        if (!curSel.includes(o.id)) return o;
        if (p.effect === 'dropShadow') {
          return {
            ...o,
            effects: {
              ...o.effects,
              dropShadow: { enabled: true, dx: 4, dy: 6, blur: 8, color: '#000000', opacity: 0.35 },
            },
          };
        }
        if (p.effect === 'blur') {
          return { ...o, effects: { ...o.effects, blur: typeof p.blur === 'number' ? p.blur : 6 } };
        }
        if (p.effect === 'repeater') {
          return {
            ...o,
            effects: {
              ...o.effects,
              repeater: { mode: 'radial', count: 6, radius: 80, angleSpan: 360, enabled: p.enabled !== false },
            },
          };
        }
        if (p.effect === 'extrude3d') {
          return {
            ...o,
            effects: {
              ...o.effects,
              extrude3d: {
                extrudeDepth: 28,
                rotateX: 20,
                rotateY: -24,
                rotateZ: 0,
                bevelSize: 2,
                shadingIntensity: 0.65,
                enabled: p.enabled !== false,
              },
            },
          };
        }
        return o;
      });
      appliedSteps += 1;
    }
  }

  let warning: string | null = null;
  if (appliedSteps === 0) {
    warning =
      skippedSteps.length > 0
        ? `Makro "${macro.name}" tidak dapat dijalankan pada seleksi saat ini (${skippedSteps.join(', ')}).`
        : `Tidak ada langkah yang berubah saat menjalankan "${macro.name}".`;
  } else if (skippedSteps.length > 0) {
    warning = `Sebagian langkah dilewati: ${skippedSteps.join(', ')}.`;
  }

  return {
    objects: curObjects,
    selectedIds: curSel,
    appliedSteps,
    skippedSteps,
    warning,
  };
}
