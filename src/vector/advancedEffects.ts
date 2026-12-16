import {
  clamp,
  convertObjectToPath,
  createOffsetPath,
  getObjectBounds,
  hexToRgb01,
  rgb01ToHex,
  round2,
  translateObject,
  uid,
} from './geometry';
import {
  AnchorPoint,
  AppearanceConfig,
  AppearanceFillLayer,
  AppearanceStrokeLayer,
  ArrowheadType,
  Effect3DConfig,
  FreeformGradientData,
  LiveOffsetPathEffect,
  PerspectiveGridConfig,
  RepeaterConfig,
  RoughenEffect,
  StrokeAlign,
  VectorObject,
  VectorPath,
  ZigZagEffect,
} from './types';

function hash01(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

function rotatePointAround(
  x: number,
  y: number,
  cx: number,
  cy: number,
  deg: number
): { x: number; y: number } {
  if (!deg) return { x, y };
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: round2(cx + (x - cx) * cos - (y - cy) * sin),
    y: round2(cy + (x - cx) * sin + (y - cy) * cos),
  };
}

export function getEffectiveAppearance(obj: VectorObject): AppearanceConfig {
  if (obj.appearance && (obj.appearance.fills.length > 0 || obj.appearance.strokes.length > 0)) {
    return obj.appearance;
  }
  const fills: AppearanceFillLayer[] =
    obj.fill || obj.gradient || obj.freeformGradient?.enabled || obj.patternId
      ? [
          {
            id: 'fill_base',
            visible: true,
            fill: obj.fill,
            gradient: obj.gradient ?? null,
            freeformGradient: obj.freeformGradient ?? null,
            patternId: obj.patternId ?? null,
            opacity: 1,
            blendMode: 'normal',
          },
        ]
      : [];

  const strokes: AppearanceStrokeLayer[] =
    (obj.stroke || obj.strokeGradient) && obj.strokeWidth > 0
      ? [
          {
            id: 'stroke_base',
            visible: true,
            stroke: obj.stroke,
            strokeGradient: obj.strokeGradient ?? null,
            strokeWidth: obj.strokeWidth,
            strokeDash: obj.strokeDash ?? 'solid',
            strokeCap: obj.strokeCap ?? 'round',
            strokeJoin: obj.strokeJoin ?? 'round',
            strokeAlign: obj.strokeAlign ?? 'center',
            arrowStart: obj.arrowStart ?? 'none',
            arrowEnd: obj.arrowEnd ?? 'none',
            arrowScale: obj.arrowScale ?? 1,
            opacity: 1,
            blendMode: 'normal',
          },
        ]
      : [];

  return { fills, strokes };
}

export function syncPrimaryStyleFromAppearance(
  obj: VectorObject,
  appearance: AppearanceConfig
): VectorObject {
  const firstVisibleFill = appearance.fills.find((f) => f.visible);
  const firstVisibleStroke = appearance.strokes.find((s) => s.visible && (s.stroke || s.strokeGradient) && s.strokeWidth > 0);
  return {
    ...obj,
    appearance,
    fill: firstVisibleFill ? firstVisibleFill.fill : null,
    gradient: firstVisibleFill?.gradient ?? null,
    freeformGradient: firstVisibleFill?.freeformGradient ?? null,
    patternId: firstVisibleFill?.patternId ?? null,
    stroke: firstVisibleStroke ? firstVisibleStroke.stroke : null,
    strokeGradient: firstVisibleStroke?.strokeGradient ?? null,
    strokeWidth: firstVisibleStroke ? firstVisibleStroke.strokeWidth : 0,
    strokeDash: firstVisibleStroke?.strokeDash ?? obj.strokeDash,
    strokeCap: firstVisibleStroke?.strokeCap ?? obj.strokeCap,
    strokeJoin: firstVisibleStroke?.strokeJoin ?? obj.strokeJoin,
    strokeAlign: firstVisibleStroke?.strokeAlign ?? 'center',
    arrowStart: firstVisibleStroke?.arrowStart ?? 'none',
    arrowEnd: firstVisibleStroke?.arrowEnd ?? 'none',
    arrowScale: firstVisibleStroke?.arrowScale ?? 1,
  };
}

// ============================================================================
// Arrowhead Geometry Generator
// ============================================================================

export interface ArrowheadShape {
  points: AnchorPoint[];
  closed: boolean;
  filled: boolean;
}

/**
 * Generates an arrowhead anchored at `tip` pointing in unit direction `(ux, uy)` (away from path body).
 */
export function buildArrowheadGeometry(
  tipX: number,
  tipY: number,
  ux: number,
  uy: number,
  type: ArrowheadType,
  strokeWidth: number,
  arrowScale = 1
): ArrowheadShape | null {
  if (!type || type === 'none') return null;
  const scale = clamp(arrowScale, 0.4, 4);
  const size = Math.max(8, strokeWidth * 3.2) * scale;
  const nx = -uy;
  const ny = ux;

  if (type === 'triangle') {
    const baseX = tipX - ux * size;
    const baseY = tipY - uy * size;
    const halfW = size * 0.48;
    return {
      closed: true,
      filled: true,
      points: [
        { x: round2(tipX + ux * (strokeWidth * 0.35)), y: round2(tipY + uy * (strokeWidth * 0.35)) },
        { x: round2(baseX + nx * halfW), y: round2(baseY + ny * halfW) },
        { x: round2(baseX - nx * halfW), y: round2(baseY - ny * halfW) },
      ],
    };
  }

  if (type === 'open') {
    const backX = tipX - ux * size * 0.85;
    const backY = tipY - uy * size * 0.85;
    const halfW = size * 0.52;
    return {
      closed: false,
      filled: false,
      points: [
        { x: round2(backX + nx * halfW), y: round2(backY + ny * halfW) },
        { x: round2(tipX), y: round2(tipY) },
        { x: round2(backX - nx * halfW), y: round2(backY - ny * halfW) },
      ],
    };
  }

  if (type === 'diamond') {
    const halfL = size * 0.52;
    const halfW = size * 0.38;
    const midX = tipX - ux * halfL;
    const midY = tipY - uy * halfL;
    return {
      closed: true,
      filled: true,
      points: [
        { x: round2(tipX), y: round2(tipY) },
        { x: round2(midX + nx * halfW), y: round2(midY + ny * halfW) },
        { x: round2(tipX - ux * (halfL * 2)), y: round2(tipY - uy * (halfL * 2)) },
        { x: round2(midX - nx * halfW), y: round2(midY - ny * halfW) },
      ],
    };
  }

  if (type === 'square') {
    const half = size * 0.36;
    const cx = tipX - ux * (half * 0.6);
    const cy = tipY - uy * (half * 0.6);
    return {
      closed: true,
      filled: true,
      points: [
        { x: round2(cx + ux * half + nx * half), y: round2(cy + uy * half + ny * half) },
        { x: round2(cx - ux * half + nx * half), y: round2(cy - uy * half + ny * half) },
        { x: round2(cx - ux * half - nx * half), y: round2(cy - uy * half - ny * half) },
        { x: round2(cx + ux * half - nx * half), y: round2(cy + uy * half - ny * half) },
      ],
    };
  }

  // circle
  const r = size * 0.38;
  const cx = tipX - ux * (r * 0.3);
  const cy = tipY - uy * (r * 0.3);
  const pts: AnchorPoint[] = [];
  const steps = 12;
  for (let i = 0; i < steps; i++) {
    const a = (Math.PI * 2 * i) / steps;
    pts.push({ x: round2(cx + Math.cos(a) * r), y: round2(cy + Math.sin(a) * r) });
  }
  return { closed: true, filled: true, points: pts };
}

export function computeObjectArrowheads(
  obj: VectorObject,
  strokeWidth: number,
  arrowStart: ArrowheadType = 'none',
  arrowEnd: ArrowheadType = 'none',
  arrowScale = 1
): ArrowheadShape[] {
  if (obj.type !== 'path' || obj.points.length < 2) return [];
  if (arrowStart === 'none' && arrowEnd === 'none') return [];

  const pts = obj.points;
  const shapes: ArrowheadShape[] = [];

  if (arrowStart && arrowStart !== 'none') {
    const p0 = pts[0];
    const p1 = p0.handleOut
      ? { x: p0.x + p0.handleOut.dx, y: p0.y + p0.handleOut.dy }
      : pts[1];
    const dx = p0.x - p1.x;
    const dy = p0.y - p1.y;
    const len = Math.hypot(dx, dy) || 1;
    const shape = buildArrowheadGeometry(p0.x, p0.y, dx / len, dy / len, arrowStart, strokeWidth, arrowScale);
    if (shape) shapes.push(shape);
  }

  if (arrowEnd && arrowEnd !== 'none') {
    const pN = pts[pts.length - 1];
    const pPrev = pN.handleIn
      ? { x: pN.x + pN.handleIn.dx, y: pN.y + pN.handleIn.dy }
      : pts[pts.length - 2];
    const dx = pN.x - pPrev.x;
    const dy = pN.y - pPrev.y;
    const len = Math.hypot(dx, dy) || 1;
    const shape = buildArrowheadGeometry(pN.x, pN.y, dx / len, dy / len, arrowEnd, strokeWidth, arrowScale);
    if (shape) shapes.push(shape);
  }

  return shapes;
}

// ============================================================================
// Live Effects: Roughen, ZigZag, Live Offset Path
// ============================================================================

function evalSegPoint(a: AnchorPoint, b: AnchorPoint, t: number): { x: number; y: number } {
  if (a.handleOut || b.handleIn) {
    const p1x = a.x + (a.handleOut?.dx ?? 0);
    const p1y = a.y + (a.handleOut?.dy ?? 0);
    const p2x = b.x + (b.handleIn?.dx ?? 0);
    const p2y = b.y + (b.handleIn?.dy ?? 0);
    const u = 1 - t;
    return {
      x: u * u * u * a.x + 3 * u * u * t * p1x + 3 * u * t * t * p2x + t * t * t * b.x,
      y: u * u * u * a.y + 3 * u * u * t * p1y + 3 * u * t * t * p2y + t * t * t * b.y,
    };
  }
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  };
}

function fitSmoothHandles(pts: AnchorPoint[], closed: boolean, smooth: boolean): AnchorPoint[] {
  if (!smooth || pts.length < 3) {
    return pts.map((p) => ({ x: round2(p.x), y: round2(p.y), smooth: false }));
  }
  const n = pts.length;
  const tension = 0.24;
  return pts.map((pt, i) => {
    if (!closed && (i === 0 || i === n - 1)) {
      return { x: round2(pt.x), y: round2(pt.y), smooth: false };
    }
    const prev = pts[(i - 1 + n) % n];
    const next = pts[(i + 1) % n];
    const tx = round2((next.x - prev.x) * tension);
    const ty = round2((next.y - prev.y) * tension);
    return {
      x: round2(pt.x),
      y: round2(pt.y),
      smooth: true,
      handleIn: { dx: -tx, dy: -ty },
      handleOut: { dx: tx, dy: ty },
    };
  });
}

export function applyRoughenToPath(path: VectorPath, cfg: RoughenEffect): VectorPath {
  if (!cfg.enabled || cfg.size <= 0 || path.points.length < 2) return path;
  const detail = clamp(Math.round(cfg.detail || 3), 1, 14);
  const size = clamp(cfg.size, 0.5, 40);
  const segCount = path.closed ? path.points.length : path.points.length - 1;
  const outPts: AnchorPoint[] = [];

  for (let i = 0; i < segCount; i++) {
    const a = path.points[i];
    const b = path.points[(i + 1) % path.points.length];
    const steps = detail;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const p = evalSegPoint(a, b, t);
      const tNext = Math.min(1, t + 0.05);
      const pNext = evalSegPoint(a, b, tNext);
      const dx = pNext.x - p.x;
      const dy = pNext.y - p.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const r1 = (hash01(`${path.id}_r_${i}_${s}_a`) - 0.5) * 2;
      const r2 = (hash01(`${path.id}_r_${i}_${s}_b`) - 0.5) * 2;
      outPts.push({
        x: round2(p.x + nx * r1 * size + (dx / len) * r2 * (size * 0.25)),
        y: round2(p.y + ny * r1 * size + (dy / len) * r2 * (size * 0.25)),
      });
    }
  }
  if (!path.closed) {
    const last = path.points[path.points.length - 1];
    outPts.push({ x: round2(last.x), y: round2(last.y) });
  }

  return {
    ...path,
    points: fitSmoothHandles(outPts, path.closed, cfg.pointType === 'smooth'),
  };
}

export function applyZigZagToPath(path: VectorPath, cfg: ZigZagEffect): VectorPath {
  if (!cfg.enabled || cfg.size <= 0 || path.points.length < 2) return path;
  const ridges = clamp(Math.round(cfg.ridges || 3), 1, 20);
  const amp = clamp(cfg.size, 0.5, 45);
  const segCount = path.closed ? path.points.length : path.points.length - 1;
  const outPts: AnchorPoint[] = [];
  const halfSteps = ridges * 2;

  for (let i = 0; i < segCount; i++) {
    const a = path.points[i];
    const b = path.points[(i + 1) % path.points.length];
    for (let s = 0; s < halfSteps; s++) {
      const t = s / halfSteps;
      const p = evalSegPoint(a, b, t);
      const tNext = Math.min(1, t + 0.04);
      const pNext = evalSegPoint(a, b, tNext);
      const dx = pNext.x - p.x;
      const dy = pNext.y - p.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const offsetSign = s === 0 ? 0 : s % 2 === 1 ? 1 : -1;
      outPts.push({
        x: round2(p.x + nx * offsetSign * amp),
        y: round2(p.y + ny * offsetSign * amp),
      });
    }
  }
  if (!path.closed) {
    const last = path.points[path.points.length - 1];
    outPts.push({ x: round2(last.x), y: round2(last.y) });
  }

  return {
    ...path,
    points: fitSmoothHandles(outPts, path.closed, cfg.pointType === 'smooth'),
  };
}

export function hasGeometryDistortionEffects(obj: VectorObject): boolean {
  return Boolean(
    (obj.effects?.liveOffsetPath?.enabled && obj.effects.liveOffsetPath.offset !== 0) ||
      obj.effects?.roughen?.enabled ||
      obj.effects?.zigzag?.enabled
  );
}

/**
 * Applies live Offset Path -> Roughen -> ZigZag non-destructively to produce a live render path.
 */
export function applyLiveGeometryEffects(obj: VectorObject): VectorPath {
  let path = convertObjectToPath(obj);
  const liveOffset: LiveOffsetPathEffect | undefined = obj.effects?.liveOffsetPath;
  if (liveOffset?.enabled && liveOffset.offset !== 0) {
    const offsetRes = createOffsetPath(path, liveOffset.offset, {
      joins: liveOffset.joins ?? 'miter',
      miterLimit: liveOffset.miterLimit ?? 4,
    });
    if (offsetRes) path = offsetRes;
  }
  if (obj.effects?.roughen?.enabled) {
    path = applyRoughenToPath(path, obj.effects.roughen);
  }
  if (obj.effects?.zigzag?.enabled) {
    path = applyZigZagToPath(path, obj.effects.zigzag);
  }
  return path;
}

// ============================================================================
// Freeform Gradient Generator
// ============================================================================

export function sampleFreeformGradientColor(
  fg: FreeformGradientData,
  nx: number,
  ny: number
): string {
  const pts = fg.points;
  if (!pts || pts.length === 0) return '#2F80ED';
  if (pts.length === 1) return pts[0].color;

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let wSum = 0;

  for (const pt of pts) {
    const dist = Math.hypot(nx - pt.x, ny - pt.y);
    if (dist < 0.002) return pt.color;
    const spread = Math.max(0.15, pt.radius ?? 0.65);
    const w = 1 / Math.pow(dist / spread, 2.2);
    const [r, g, b] = hexToRgb01(pt.color);
    rSum += r * w;
    gSum += g * w;
    bSum += b * w;
    wSum += w;
  }
  if (wSum <= 0) return pts[0].color;
  return rgb01ToHex(rSum / wSum, gSum / wSum, bSum / wSum);
}

export interface FreeformPatch {
  points: AnchorPoint[];
  fill: string;
}

export function generateFreeformGradientPatches(
  obj: VectorObject,
  fg: FreeformGradientData,
  gridRes = 8
): FreeformPatch[] {
  if (!fg.enabled || fg.points.length === 0) return [];
  const bounds = getObjectBounds(obj);
  const w = Math.max(1, bounds.width);
  const h = Math.max(1, bounds.height);
  const cols = clamp(gridRes, 3, 16);
  const rows = clamp(gridRes, 3, 16);
  const cw = w / cols;
  const ch = h / rows;
  const patches: FreeformPatch[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const nx = (c + 0.5) / cols;
      const ny = (r + 0.5) / rows;
      const x0 = round2(bounds.x + c * cw - 0.5);
      const y0 = round2(bounds.y + r * ch - 0.5);
      const x1 = round2(bounds.x + (c + 1) * cw + 0.5);
      const y1 = round2(bounds.y + (r + 1) * ch + 0.5);
      patches.push({
        fill: sampleFreeformGradientColor(fg, nx, ny),
        points: [
          { x: x0, y: y0 },
          { x: x1, y: y0 },
          { x: x1, y: y1 },
          { x: x0, y: y1 },
        ],
      });
    }
  }
  return patches;
}

// ============================================================================
// Live Repeater (Radial / Grid / Mirror)
// ============================================================================

export function generateRepeaterInstances(
  obj: VectorObject,
  cfg?: RepeaterConfig
): VectorObject[] {
  if (!cfg || !cfg.enabled) return [];
  const bounds = getObjectBounds(obj);
  const cx = bounds.x + bounds.width / 2;
  const cy = bounds.y + bounds.height / 2;
  const baseClean: VectorObject = {
    ...obj,
    effects: obj.effects ? { ...obj.effects, repeater: undefined } : undefined,
  };

  const instances: VectorObject[] = [];

  if (cfg.mode === 'radial') {
    const count = clamp(Math.round(cfg.count || 6), 2, 36);
    const radius = cfg.radius ?? Math.max(40, Math.max(bounds.width, bounds.height));
    const span = cfg.angleSpan ?? 360;
    const stepDeg = span >= 359 ? span / count : span / Math.max(1, count - 1);

    for (let i = 0; i < count; i++) {
      const deg = i * stepDeg;
      const rad = ((deg - 90) * Math.PI) / 180;
      const tx = round2(cx + Math.cos(rad) * radius - cx);
      const ty = round2(cy + Math.sin(rad) * radius - cy);
      const moved = translateObject(baseClean, tx, ty);
      instances.push({
        ...moved,
        id: `${obj.id}_rep_${i}`,
        name: `${obj.name} Rep ${i + 1}`,
        rotation: round2((obj.rotation || 0) + deg),
      });
    }
    return instances;
  }

  if (cfg.mode === 'grid') {
    const rows = clamp(Math.round(cfg.rows ?? 3), 1, 10);
    const cols = clamp(Math.round(cfg.cols ?? 3), 1, 10);
    const stepX = cfg.spacingX ?? bounds.width + 16;
    const stepY = cfg.spacingY ?? bounds.height + 16;

    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const moved = translateObject(baseClean, round2(c * stepX), round2(r * stepY));
        instances.push({
          ...moved,
          id: `${obj.id}_rep_${idx}`,
          name: `${obj.name} Grid ${r + 1}x${c + 1}`,
        });
        idx += 1;
      }
    }
    return instances;
  }

  // Mirror mode
  const axis = cfg.mirrorAxis ?? 'horizontal';
  const gap = cfg.mirrorOffset ?? 24;
  instances.push({ ...baseClean, id: `${obj.id}_rep_0` });

  if (axis === 'horizontal' || axis === 'both') {
    const axisX = bounds.x + bounds.width + gap / 2;
    const dx = round2(2 * axisX - 2 * cx);
    const movedX = translateObject(baseClean, dx, 0);
    instances.push({
      ...movedX,
      id: `${obj.id}_rep_mx`,
      name: `${obj.name} Mirror H`,
      rotation: movedX.rotation ? round2(-movedX.rotation) : 0,
    });
  }
  if (axis === 'vertical' || axis === 'both') {
    const axisY = bounds.y + bounds.height + gap / 2;
    const dy = round2(2 * axisY - 2 * cy);
    const movedY = translateObject(baseClean, 0, dy);
    instances.push({
      ...movedY,
      id: `${obj.id}_rep_my`,
      name: `${obj.name} Mirror V`,
      rotation: movedY.rotation ? round2(-movedY.rotation) : 0,
    });
  }
  if (axis === 'both') {
    const axisX = bounds.x + bounds.width + gap / 2;
    const axisY = bounds.y + bounds.height + gap / 2;
    const dx = round2(2 * axisX - 2 * cx);
    const dy = round2(2 * axisY - 2 * cy);
    const movedXY = translateObject(baseClean, dx, dy);
    instances.push({
      ...movedXY,
      id: `${obj.id}_rep_mxy`,
      name: `${obj.name} Mirror HV`,
    });
  }
  return instances;
}

// ============================================================================
// 3D Extrude & Bevel Effect
// ============================================================================

function shadeHexColor(hex: string, factor: number): string {
  const [r, g, b] = hexToRgb01(hex);
  const f = clamp(factor, 0.15, 1.35);
  return rgb01ToHex(clamp(r * f, 0, 1), clamp(g * f, 0, 1), clamp(b * f, 0, 1));
}

function project3DPoint(
  x: number,
  y: number,
  z: number,
  cx: number,
  cy: number,
  rxRad: number,
  ryRad: number,
  rzRad: number
): { x: number; y: number; z: number } {
  let px = x - cx;
  let py = y - cy;
  let pz = z;

  // Rotate Z
  const cz = Math.cos(rzRad);
  const sz = Math.sin(rzRad);
  const x1 = px * cz - py * sz;
  const y1 = px * sz + py * cz;
  px = x1;
  py = y1;

  // Rotate Y
  const cyR = Math.cos(ryRad);
  const syR = Math.sin(ryRad);
  const x2 = px * cyR + pz * syR;
  const z2 = -px * syR + pz * cyR;
  px = x2;
  pz = z2;

  // Rotate X
  const cxR = Math.cos(rxRad);
  const sxR = Math.sin(rxRad);
  const y3 = py * cxR - pz * sxR;
  const z3 = py * sxR + pz * cxR;
  py = y3;
  pz = z3;

  // Mild perspective foreshortening
  const persp = 800 / Math.max(250, 800 - pz * 0.65);
  return {
    x: round2(cx + px * persp),
    y: round2(cy + py * persp),
    z: pz,
  };
}

export function generate3DExtrudePaths(
  obj: VectorObject,
  cfg?: Effect3DConfig
): VectorPath[] {
  if (!cfg || !cfg.enabled) return [];
  const pathObj = convertObjectToPath(obj);
  if (pathObj.points.length < 3) return [];

  const bounds = getObjectBounds(pathObj);
  const cx = bounds.x + bounds.width / 2;
  const cy = bounds.y + bounds.height / 2;
  const rxRad = ((cfg.rotateX ?? 20) * Math.PI) / 180;
  const ryRad = ((cfg.rotateY ?? -24) * Math.PI) / 180;
  const rzRad = ((cfg.rotateZ ?? 0) * Math.PI) / 180;
  const depth = clamp(cfg.extrudeDepth || 28, 4, 220);
  const bevel = clamp(cfg.bevelSize || 0, 0, 18);
  const shading = clamp(cfg.shadingIntensity ?? 0.65, 0, 1);

  // Sample curve perimeter cleanly for 3D extrusion
  const ringPts: Array<{ x: number; y: number }> = [];
  const n = pathObj.points.length;
  for (let i = 0; i < n; i++) {
    const a = pathObj.points[i];
    const b = pathObj.points[(i + 1) % n];
    const steps = a.handleOut || b.handleIn ? 6 : 1;
    for (let s = 0; s < steps; s++) {
      ringPts.push(evalSegPoint(a, b, s / steps));
    }
  }
  if (ringPts.length < 3) return [];

  const baseColor = obj.fill ?? obj.gradient?.stops[0]?.color ?? '#3B82F6';
  const groupId = uid('3dgrp');

  const frontZ = depth / 2;
  const backZ = -depth / 2;

  const frontRing = ringPts.map((p) => {
    const insetScale = bevel > 0 ? Math.max(0.55, 1 - bevel / Math.max(40, Math.min(bounds.width, bounds.height))) : 1;
    const bx = cx + (p.x - cx) * insetScale;
    const by = cy + (p.y - cy) * insetScale;
    return project3DPoint(bx, by, frontZ, cx, cy, rxRad, ryRad, rzRad);
  });
  const bevelRing = bevel > 0
    ? ringPts.map((p) => project3DPoint(p.x, p.y, frontZ - bevel * 0.7, cx, cy, rxRad, ryRad, rzRad))
    : frontRing;
  const backRing = ringPts.map((p) => project3DPoint(p.x, p.y, backZ, cx, cy, rxRad, ryRad, rzRad));

  const sideFaces: Array<{ avgZ: number; path: VectorPath }> = [];
  const totalV = ringPts.length;
  const lightX = -0.55;
  const lightY = -0.65;

  for (let i = 0; i < totalV; i++) {
    const j = (i + 1) % totalV;
    const f1 = bevelRing[i];
    const f2 = bevelRing[j];
    const b2 = backRing[j];
    const b1 = backRing[i];

    const dx = f2.x - f1.x;
    const dy = f2.y - f1.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const dot = nx * lightX + ny * lightY;
    const shadeFactor = 0.62 + dot * 0.28 * shading;
    const avgZ = (f1.z + f2.z + b1.z + b2.z) / 4;

    sideFaces.push({
      avgZ,
      path: {
        id: uid('3d_side'),
        type: 'path',
        name: `${obj.name} 3D Side`,
        points: [
          { x: f1.x, y: f1.y },
          { x: f2.x, y: f2.y },
          { x: b2.x, y: b2.y },
          { x: b1.x, y: b1.y },
        ],
        closed: true,
        fill: shadeHexColor(baseColor, shadeFactor),
        stroke: obj.stroke ? shadeHexColor(obj.stroke, 0.75) : shadeHexColor(baseColor, 0.55),
        strokeWidth: 0.4,
        opacity: obj.opacity,
        rotation: 0,
        visible: obj.visible,
        locked: obj.locked,
        layerId: obj.layerId,
        groupId,
      },
    });

    if (bevel > 0) {
      const bf1 = frontRing[i];
      const bf2 = frontRing[j];
      const bShade = 0.92 + dot * 0.18 * shading;
      sideFaces.push({
        avgZ: (bf1.z + bf2.z + f1.z + f2.z) / 4 + 2,
        path: {
          id: uid('3d_bev'),
          type: 'path',
          name: `${obj.name} 3D Bevel`,
          points: [
            { x: bf1.x, y: bf1.y },
            { x: bf2.x, y: bf2.y },
            { x: f2.x, y: f2.y },
            { x: f1.x, y: f1.y },
          ],
          closed: true,
          fill: shadeHexColor(baseColor, bShade),
          stroke: null,
          strokeWidth: 0,
          opacity: obj.opacity,
          rotation: 0,
          visible: obj.visible,
          locked: obj.locked,
          layerId: obj.layerId,
          groupId,
        },
      });
    }
  }

  sideFaces.sort((a, b) => a.avgZ - b.avgZ);

  const frontFace: VectorPath = {
    id: uid('3d_front'),
    type: 'path',
    name: `${obj.name} 3D Front`,
    points: frontRing.map((p) => ({ x: p.x, y: p.y })),
    closed: true,
    fill: baseColor,
    gradient: obj.gradient ?? null,
    stroke: obj.stroke,
    strokeWidth: obj.strokeWidth,
    opacity: obj.opacity,
    rotation: 0,
    visible: obj.visible,
    locked: obj.locked,
    layerId: obj.layerId,
    groupId,
  };

  return [...sideFaces.map((s) => s.path), frontFace];
}

// ============================================================================
// Perspective Grid Projection
// ============================================================================

export interface PerspectiveLineSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  plane: 'horizon' | 'left' | 'right' | 'floor' | 'vertical';
}

export function createDefaultPerspectiveGrid(abWidth = 900, abHeight = 640): PerspectiveGridConfig {
  return {
    enabled: false,
    preset: '2-point',
    horizonY: round2(abHeight * 0.42),
    vp1X: round2(-abWidth * 0.12),
    vp2X: round2(abWidth * 1.12),
    vp3Y: round2(abHeight * 1.45),
    gridDensity: 8,
    activePlane: 'left',
    opacity: 0.45,
  };
}

export function buildPerspectiveGridLines(
  cfg: PerspectiveGridConfig,
  abWidth: number,
  abHeight: number
): PerspectiveLineSegment[] {
  const lines: PerspectiveLineSegment[] = [];
  const density = clamp(Math.round(cfg.gridDensity || 8), 3, 20);
  const horizonY = cfg.horizonY;
  const minX = -abWidth * 0.4;
  const maxX = abWidth * 1.4;
  const minY = -abHeight * 0.3;
  const maxY = abHeight * 1.3;

  // Horizon line
  lines.push({ x1: minX, y1: horizonY, x2: maxX, y2: horizonY, plane: 'horizon' });

  if (cfg.preset === '1-point') {
    const vpX = (cfg.vp1X + cfg.vp2X) / 2;
    for (let i = 0; i <= density * 2; i++) {
      const t = i / (density * 2);
      const bx = minX + (maxX - minX) * t;
      lines.push({ x1: vpX, y1: horizonY, x2: bx, y2: maxY, plane: 'floor' });
      lines.push({ x1: vpX, y1: horizonY, x2: bx, y2: minY, plane: 'left' });
    }
    for (let r = 1; r <= density; r++) {
      const f = Math.pow(r / density, 1.5);
      const y = horizonY + (maxY - horizonY) * f;
      lines.push({ x1: minX, y1: y, x2: maxX, y2: y, plane: 'floor' });
    }
    return lines;
  }

  // 2-point & 3-point perspective rays
  const vp1X = cfg.vp1X;
  const vp2X = cfg.vp2X;
  const centerX = abWidth / 2;

  for (let i = 1; i <= density; i++) {
    const f = i / density;
    const yDown = horizonY + (maxY - horizonY) * f;
    const yUp = horizonY - (horizonY - minY) * f;
    lines.push({ x1: vp1X, y1: horizonY, x2: maxX, y2: yDown, plane: 'left' });
    lines.push({ x1: vp1X, y1: horizonY, x2: maxX, y2: yUp, plane: 'left' });
    lines.push({ x1: vp2X, y1: horizonY, x2: minX, y2: yDown, plane: 'right' });
    lines.push({ x1: vp2X, y1: horizonY, x2: minX, y2: yUp, plane: 'right' });
  }

  // Verticals (or converging toward vp3Y in 3-point mode)
  for (let i = 0; i <= density; i++) {
    const x = (abWidth * i) / density;
    if (cfg.preset === '3-point') {
      const vp3Y = cfg.vp3Y;
      lines.push({
        x1: x,
        y1: minY,
        x2: centerX + (x - centerX) * 0.45,
        y2: vp3Y,
        plane: 'vertical',
      });
    } else {
      lines.push({ x1: x, y1: minY, x2: x, y2: maxY, plane: 'vertical' });
    }
  }

  return lines;
}

export function snapPointToPerspectivePlane(
  x: number,
  y: number,
  cfg: PerspectiveGridConfig,
  abWidth: number
): { x: number; y: number } {
  if (!cfg.enabled || cfg.activePlane === 'none') return { x, y };
  const vpX =
    cfg.activePlane === 'left'
      ? cfg.vp1X
      : cfg.activePlane === 'right'
      ? cfg.vp2X
      : abWidth / 2;
  const vpY = cfg.horizonY;
  const dx = x - vpX;
  const dy = y - vpY;
  const len = Math.hypot(dx, dy);
  if (len < 1) return { x, y };
  // Snap ray angle gently toward nearest perspective grid ray division (every 7.5 deg)
  const angle = Math.atan2(dy, dx);
  const step = (7.5 * Math.PI) / 180;
  const snappedAngle = Math.round(angle / step) * step;
  return {
    x: round2(vpX + Math.cos(snappedAngle) * len),
    y: round2(vpY + Math.sin(snappedAngle) * len),
  };
}

export function buildStrokeAlignPaths(
  obj: VectorObject,
  strokeWidth: number,
  strokeAlign: StrokeAlign = 'center'
): { strokeWidthEffective: number; useClip: boolean } {
  if (strokeAlign === 'inside') {
    return { strokeWidthEffective: strokeWidth * 2, useClip: true };
  }
  if (strokeAlign === 'outside') {
    return { strokeWidthEffective: strokeWidth * 2, useClip: false };
  }
  return { strokeWidthEffective: strokeWidth, useClip: false };
}

export function rotatePointsList(
  pts: AnchorPoint[],
  cx: number,
  cy: number,
  deg: number
): AnchorPoint[] {
  return pts.map((p) => {
    const rp = rotatePointAround(p.x, p.y, cx, cy, deg);
    const rotHandle = (h?: { dx: number; dy: number }) => {
      if (!h || !deg) return h;
      const r = rotatePointAround(h.dx, h.dy, 0, 0, deg);
      return { dx: r.x, dy: r.y };
    };
    return {
      ...p,
      x: rp.x,
      y: rp.y,
      handleIn: rotHandle(p.handleIn),
      handleOut: rotHandle(p.handleOut),
    };
  });
}
