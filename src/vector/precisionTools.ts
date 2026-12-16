import {
  convertObjectToPath,
  createOffsetPath,
  getMultiBounds,
  getObjectBounds,
  rotateObjectAroundPivot,
  round2,
  translateObject,
  uid,
} from './geometry';
import {
  reflectObjectsAcrossAxis,
  scaleObjectsAroundPivot,
  shearObjectsAroundPivot,
} from './illustratorTools';
import { formatUnitValue, UNIT_LABELS } from './prepress';
import type {
  AnchorPoint,
  Artboard,
  BoundingBox,
  DocumentUnit,
  VectorObject,
  VectorPath,
  VectorText,
} from './types';

export type DistributeMode =
  | 'left'
  | 'center'
  | 'right'
  | 'top'
  | 'middle'
  | 'bottom'
  | 'space-h'
  | 'space-v';

export interface TransformEachOptions {
  scaleXPercent: number; // 100 = unchanged
  scaleYPercent: number; // 100 = unchanged
  moveX: number;
  moveY: number;
  rotateDeg: number;
  reflectX: boolean;
  reflectY: boolean;
  randomize?: boolean;
  seed?: number;
  copy?: boolean;
}

export interface PowerDuplicateDelta {
  dx: number;
  dy: number;
  dRotation: number;
  scaleX: number;
  scaleY: number;
  pivot?: { x: number; y: number };
}

export interface ContourSeriesOptions {
  direction: 'outward' | 'inward';
  steps: number; // 1..12
  offsetPx: number; // > 0
  endFillColor?: string | null;
  endStrokeColor?: string | null;
}

function seededRand(seed: number): () => number {
  let s = (Math.floor(seed) || 1337) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function interpolateHex(hexA: string, hexB: string, t: number): string {
  const parse = (h: string): [number, number, number] => {
    const clean = h.replace('#', '');
    if (clean.length === 3) {
      return [
        parseInt(clean[0] + clean[0], 16) || 0,
        parseInt(clean[1] + clean[1], 16) || 0,
        parseInt(clean[2] + clean[2], 16) || 0,
      ];
    }
    if (clean.length >= 6) {
      return [
        parseInt(clean.slice(0, 2), 16) || 0,
        parseInt(clean.slice(2, 4), 16) || 0,
        parseInt(clean.slice(4, 6), 16) || 0,
      ];
    }
    return [0, 0, 0];
  };
  const a = parse(hexA);
  const b = parse(hexB);
  const clamped = Math.max(0, Math.min(1, t));
  const r = Math.round(a[0] + (b[0] - a[0]) * clamped);
  const g = Math.round(a[1] + (b[1] - a[1]) * clamped);
  const bl = Math.round(a[2] + (b[2] - a[2]) * clamped);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
}

function transformPathPoints(
  path: VectorPath,
  cx: number,
  cy: number,
  effSx: number,
  effSy: number
): VectorPath {
  const mapPts = (pts: AnchorPoint[]): AnchorPoint[] =>
    pts.map((p) => ({
      ...p,
      x: round2(cx + (p.x - cx) * effSx),
      y: round2(cy + (p.y - cy) * effSy),
      handleIn: p.handleIn
        ? {
            dx: round2(p.handleIn.dx * effSx),
            dy: round2(p.handleIn.dy * effSy),
          }
        : undefined,
      handleOut: p.handleOut
        ? {
            dx: round2(p.handleOut.dx * effSx),
            dy: round2(p.handleOut.dy * effSy),
          }
        : undefined,
    }));
  return {
    ...path,
    points: mapPts(path.points),
    holes: path.holes ? path.holes.map(mapPts) : undefined,
  };
}

/**
 * Scales & reflects an arbitrary VectorObject around its own bounding box center.
 */
export function scaleAndReflectObjectAroundCenter(
  obj: VectorObject,
  sx: number,
  sy: number,
  reflectX = false,
  reflectY = false,
  dRotation = 0
): VectorObject {
  const b = getObjectBounds(obj);
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  const effSx = (reflectX ? -1 : 1) * sx;
  const effSy = (reflectY ? -1 : 1) * sy;

  if (obj.type === 'path') {
    const transformed = transformPathPoints(obj, cx, cy, effSx, effSy);
    return {
      ...transformed,
      rotation: round2((obj.rotation || 0) + dRotation),
    };
  }

  const absSx = Math.max(0.05, Math.abs(sx));
  const absSy = Math.max(0.05, Math.abs(sy));

  if (obj.type === 'rect' || obj.type === 'image' || obj.type === 'symbol') {
    const nw = round2(Math.max(2, obj.width * absSx));
    const nh = round2(Math.max(2, obj.height * absSy));
    return {
      ...obj,
      x: round2(cx - nw / 2),
      y: round2(cy - nh / 2),
      width: nw,
      height: nh,
      ...(obj.type === 'rect' ? { rx: round2(obj.rx * Math.min(absSx, absSy)) } : {}),
      rotation: round2((obj.rotation || 0) + dRotation),
    };
  }

  if (obj.type === 'ellipse') {
    return {
      ...obj,
      rx: round2(Math.max(1, obj.rx * absSx)),
      ry: round2(Math.max(1, obj.ry * absSy)),
      rotation: round2((obj.rotation || 0) + dRotation),
    };
  }

  if (obj.type === 'polygon') {
    if (Math.abs(absSx - absSy) > 0.02 || reflectX || reflectY) {
      const asPath = convertObjectToPath(obj);
      const transformed = transformPathPoints(asPath, cx, cy, effSx, effSy);
      return {
        ...transformed,
        rotation: round2((obj.rotation || 0) + dRotation),
      };
    }
    return {
      ...obj,
      radius: round2(Math.max(2, obj.radius * absSx)),
      innerRadius: obj.innerRadius !== undefined ? round2(obj.innerRadius * absSx) : undefined,
      rotation: round2((obj.rotation || 0) + dRotation),
    };
  }

  // VectorText
  return {
    ...obj,
    fontSize: round2(Math.max(4, obj.fontSize * Math.min(absSx, absSy))),
    rotation: round2((obj.rotation || 0) + dRotation),
  };
}

/**
 * Distributes 3+ selected objects evenly by edge/center or gap spacing (Illustrator & CorelDRAW Align/Distribute).
 * Supports fixed spacing when `fixedSpacingPx` is provided for `space-h` or `space-v`.
 */
export function distributeObjects(
  objects: VectorObject[],
  selectedIds: string[],
  mode: DistributeMode,
  artboard?: Artboard,
  toArtboard = false,
  fixedSpacingPx?: number
): VectorObject[] {
  const selected = objects.filter((o) => selectedIds.includes(o.id) && !o.locked);
  if (selected.length < 2) return objects;
  if (selected.length < 3 && !toArtboard && fixedSpacingPx === undefined) {
    return objects;
  }

  const entries = selected.map((obj) => {
    const b = getObjectBounds(obj);
    return {
      obj,
      b,
      cx: b.x + b.width / 2,
      cy: b.y + b.height / 2,
      right: b.x + b.width,
      bottom: b.y + b.height,
    };
  });

  const deltaById = new Map<string, { dx: number; dy: number }>();

  const isHorizontal =
    mode === 'left' || mode === 'center' || mode === 'right' || mode === 'space-h';

  const sorted = [...entries].sort((a, b) => {
    if (mode === 'left') return a.b.x - b.b.x;
    if (mode === 'center' || mode === 'space-h') return a.cx - b.cx;
    if (mode === 'right') return a.right - b.right;
    if (mode === 'top') return a.b.y - b.b.y;
    if (mode === 'middle' || mode === 'space-v') return a.cy - b.cy;
    return a.bottom - b.bottom;
  });

  if (mode === 'space-h') {
    if (typeof fixedSpacingPx === 'number' && Number.isFinite(fixedSpacingPx)) {
      let cursorX = sorted[0].b.x;
      for (const item of sorted) {
        deltaById.set(item.obj.id, { dx: round2(cursorX - item.b.x), dy: 0 });
        cursorX += item.b.width + fixedSpacingPx;
      }
    } else {
      const startX = toArtboard && artboard ? 0 : sorted[0].b.x;
      const endX = toArtboard && artboard ? artboard.width : sorted[sorted.length - 1].right;
      const totalWidths = sorted.reduce((acc, s) => acc + s.b.width, 0);
      const gap = (endX - startX - totalWidths) / Math.max(1, sorted.length - 1);
      let cursorX = startX;
      for (const item of sorted) {
        deltaById.set(item.obj.id, { dx: round2(cursorX - item.b.x), dy: 0 });
        cursorX += item.b.width + gap;
      }
    }
  } else if (mode === 'space-v') {
    if (typeof fixedSpacingPx === 'number' && Number.isFinite(fixedSpacingPx)) {
      let cursorY = sorted[0].b.y;
      for (const item of sorted) {
        deltaById.set(item.obj.id, { dx: 0, dy: round2(cursorY - item.b.y) });
        cursorY += item.b.height + fixedSpacingPx;
      }
    } else {
      const startY = toArtboard && artboard ? 0 : sorted[0].b.y;
      const endY = toArtboard && artboard ? artboard.height : sorted[sorted.length - 1].bottom;
      const totalHeights = sorted.reduce((acc, s) => acc + s.b.height, 0);
      const gap = (endY - startY - totalHeights) / Math.max(1, sorted.length - 1);
      let cursorY = startY;
      for (const item of sorted) {
        deltaById.set(item.obj.id, { dx: 0, dy: round2(cursorY - item.b.y) });
        cursorY += item.b.height + gap;
      }
    }
  } else {
    const getAnchor = (item: (typeof entries)[number]) => {
      if (mode === 'left') return item.b.x;
      if (mode === 'center') return item.cx;
      if (mode === 'right') return item.right;
      if (mode === 'top') return item.b.y;
      if (mode === 'middle') return item.cy;
      return item.bottom;
    };

    const firstVal = getAnchor(sorted[0]);
    const lastVal = getAnchor(sorted[sorted.length - 1]);
    const span = lastVal - firstVal;
    const count = sorted.length;

    sorted.forEach((item, idx) => {
      const target = firstVal + (span * idx) / Math.max(1, count - 1);
      const current = getAnchor(item);
      const delta = round2(target - current);
      deltaById.set(item.obj.id, isHorizontal ? { dx: delta, dy: 0 } : { dx: 0, dy: delta });
    });
  }

  return objects.map((o) => {
    const d = deltaById.get(o.id);
    if (!d || (d.dx === 0 && d.dy === 0)) return o;
    return translateObject(o, d.dx, d.dy);
  });
}

/**
 * Applies Transform Each independently around each selected object's own center.
 */
export function transformEachObjects(
  objects: VectorObject[],
  selectedIds: string[],
  options: TransformEachOptions
): { objects: VectorObject[]; selectedIds: string[] } {
  const rand = seededRand(options.seed ?? Date.now());
  const nextCopies: VectorObject[] = [];
  const nextCopyIds: string[] = [];

  const nextObjects = objects.map((obj) => {
    if (!selectedIds.includes(obj.id) || obj.locked) return obj;

    const factor = (val: number, base: number) => {
      if (!options.randomize) return val;
      return base + (val - base) * rand();
    };

    const sx = Math.max(0.05, factor(options.scaleXPercent / 100, 1));
    const sy = Math.max(0.05, factor(options.scaleYPercent / 100, 1));
    const dx = round2(factor(options.moveX, 0));
    const dy = round2(factor(options.moveY, 0));
    const dRot = round2(factor(options.rotateDeg, 0));

    const transformed = translateObject(
      scaleAndReflectObjectAroundCenter(
        obj,
        sx,
        sy,
        options.reflectX,
        options.reflectY,
        dRot
      ),
      dx,
      dy
    );

    if (options.copy) {
      const copyId = uid('txcopy');
      nextCopyIds.push(copyId);
      nextCopies.push({
        ...transformed,
        id: copyId,
        name: `${obj.name} Salin`,
      });
      return obj;
    }

    return transformed;
  });

  if (options.copy && nextCopies.length > 0) {
    return {
      objects: [...nextObjects, ...nextCopies],
      selectedIds: nextCopyIds,
    };
  }

  return {
    objects: nextObjects,
    selectedIds,
  };
}

/**
 * Duplicates selected objects and applies cumulative Power Duplicate delta (dx, dy, scale, rotation).
 */
export function applyPowerDuplicateDelta(
  objects: VectorObject[],
  selectedIds: string[],
  delta: PowerDuplicateDelta
): { objects: VectorObject[]; newIds: string[] } {
  const selected = objects.filter((o) => selectedIds.includes(o.id));
  if (selected.length === 0) return { objects, newIds: [] };

  const clones: VectorObject[] = [];
  const newIds: string[] = [];
  for (const obj of selected) {
    const id = uid('pdup');
    newIds.push(id);
    const transformed =
      delta.pivot && Math.abs(delta.dRotation || 0) > 1e-6
        ? rotateObjectAroundPivot(obj, delta.dRotation, delta.pivot.x, delta.pivot.y)
        : translateObject(
            scaleAndReflectObjectAroundCenter(
              obj,
              delta.scaleX || 1,
              delta.scaleY || 1,
              false,
              false,
              delta.dRotation || 0
            ),
            delta.dx,
            delta.dy
          );
    clones.push({
      ...transformed,
      id,
      name: `${obj.name} Salinan`,
    });
  }

  return {
    objects: [...objects, ...clones],
    newIds,
  };
}

/**
 * CorelDRAW-style Concentric Contour Series generator.
 */
export function generateContourSeries(
  source: VectorObject,
  options: ContourSeriesOptions
): VectorPath[] {
  const steps = Math.max(1, Math.min(12, Math.round(options.steps)));
  const stepDist = Math.max(1, options.offsetPx);
  const basePath: VectorPath =
    source.type === 'path' ? source : convertObjectToPath(source);
  const startFill = source.fill ?? '#2F80ED';
  const startStroke = source.stroke ?? '#111827';

  const result: VectorPath[] = [];
  for (let i = 1; i <= steps; i++) {
    const signedOffset = (options.direction === 'inward' ? -1 : 1) * stepDist * i;
    const contour = createOffsetPath(basePath, signedOffset);
    if (!contour) continue;
    const t = i / steps;
    const fill =
      options.endFillColor && source.fill
        ? interpolateHex(startFill, options.endFillColor, t)
        : source.fill;
    const stroke =
      options.endStrokeColor && source.stroke
        ? interpolateHex(startStroke, options.endStrokeColor, t)
        : source.stroke;
    result.push({
      ...contour,
      id: uid('ctr'),
      name: `${source.name} Kontur ${i}`,
      fill,
      stroke,
      strokeWidth: source.strokeWidth,
      opacity: source.opacity,
      layerId: source.layerId,
    });
  }

  // Outward contours go behind source; return ordered back-to-front
  return options.direction === 'outward' ? [...result].reverse() : result;
}

/**
 * Generates printable/exportable CAD Dimension callout vector objects from a measurement line (p1 -> p2).
 */
export function createDimensionCalloutObjects(
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  unit: DocumentUnit,
  layerId: string,
  color = '#06B6D4'
): VectorObject[] {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const distPx = Math.hypot(dx, dy);
  if (distPx < 2) return [];

  const groupId = uid('dimgrp');
  const ux = dx / distPx;
  const uy = dy / distPx;
  const nx = -uy;
  const ny = ux;
  const tickLen = 7;
  const arrowLen = 8;
  const arrowHalf = 3.5;

  // Main dimension line
  const mainLine: VectorPath = {
    id: uid('dimln'),
    name: 'Garis Dimensi',
    type: 'path',
    points: [
      { x: round2(p1.x), y: round2(p1.y) },
      { x: round2(p2.x), y: round2(p2.y) },
    ],
    closed: false,
    fill: null,
    stroke: color,
    strokeWidth: 1.4,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId,
    groupId,
  };

  // Start & end perpendicular witness ticks
  const tick1: VectorPath = {
    ...mainLine,
    id: uid('dimt1'),
    name: 'Tanda Batas 1',
    points: [
      { x: round2(p1.x - nx * tickLen), y: round2(p1.y - ny * tickLen) },
      { x: round2(p1.x + nx * tickLen), y: round2(p1.y + ny * tickLen) },
    ],
  };

  const tick2: VectorPath = {
    ...mainLine,
    id: uid('dimt2'),
    name: 'Tanda Batas 2',
    points: [
      { x: round2(p2.x - nx * tickLen), y: round2(p2.y - ny * tickLen) },
      { x: round2(p2.x + nx * tickLen), y: round2(p2.y + ny * tickLen) },
    ],
  };

  // Arrow heads
  const arrow1: VectorPath = {
    ...mainLine,
    id: uid('dima1'),
    name: 'Panah Dimensi 1',
    points: [
      { x: round2(p1.x + ux * arrowLen + nx * arrowHalf), y: round2(p1.y + uy * arrowLen + ny * arrowHalf) },
      { x: round2(p1.x), y: round2(p1.y) },
      { x: round2(p1.x + ux * arrowLen - nx * arrowHalf), y: round2(p1.y + uy * arrowLen - ny * arrowHalf) },
    ],
  };

  const arrow2: VectorPath = {
    ...mainLine,
    id: uid('dima2'),
    name: 'Panah Dimensi 2',
    points: [
      { x: round2(p2.x - ux * arrowLen + nx * arrowHalf), y: round2(p2.y - uy * arrowLen + ny * arrowHalf) },
      { x: round2(p2.x), y: round2(p2.y) },
      { x: round2(p2.x - ux * arrowLen - nx * arrowHalf), y: round2(p2.y - uy * arrowLen - ny * arrowHalf) },
    ],
  };

  const labelText = `${formatUnitValue(distPx, unit)} ${UNIT_LABELS[unit]}`;
  const midX = (p1.x + p2.x) / 2;
  const midY = (p1.y + p2.y) / 2;
  const angleDeg = round2((Math.atan2(dy, dx) * 180) / Math.PI);
  const readableAngle = angleDeg > 90 || angleDeg < -90 ? angleDeg + 180 : angleDeg;

  const label: VectorText = {
    id: uid('dimtxt'),
    name: `Ukuran ${labelText}`,
    type: 'text',
    x: round2(midX + nx * 12),
    y: round2(midY + ny * 12),
    text: labelText,
    fontSize: 12,
    fontFamily: 'JetBrains Mono',
    fontWeight: '600',
    textAlign: 'center',
    fill: color,
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: round2(readableAngle),
    visible: true,
    locked: false,
    layerId,
    groupId,
  };

  return [mainLine, tick1, tick2, arrow1, arrow2, label];
}

export function computeSelectionDelta(
  before: VectorObject[],
  after: VectorObject[],
  selectedIds: string[]
): PowerDuplicateDelta | null {
  const beforeObjs = before.filter((o) => selectedIds.includes(o.id));
  const afterObjs = after.filter((o) => selectedIds.includes(o.id));
  if (beforeObjs.length === 0 || beforeObjs.length !== afterObjs.length) return null;

  const b1 = getMultiBounds(beforeObjs);
  const b2 = getMultiBounds(afterObjs);
  if (!b1 || !b2) return null;
  const cx1 = b1.x + b1.width / 2;
  const cy1 = b1.y + b1.height / 2;
  const cx2 = b2.x + b2.width / 2;
  const cy2 = b2.y + b2.height / 2;
  const dx = round2(cx2 - cx1);
  const dy = round2(cy2 - cy1);
  const scaleX = b1.width > 0 ? round2(b2.width / b1.width) : 1;
  const scaleY = b1.height > 0 ? round2(b2.height / b1.height) : 1;
  const dRotation = round2((afterObjs[0].rotation || 0) - (beforeObjs[0].rotation || 0));

  if (
    Math.abs(dx) < 0.01 &&
    Math.abs(dy) < 0.01 &&
    Math.abs(dRotation) < 0.01 &&
    Math.abs(scaleX - 1) < 0.005 &&
    Math.abs(scaleY - 1) < 0.005
  ) {
    return null;
  }

  return { dx, dy, dRotation, scaleX, scaleY };
}

export function computeBoundsSummary(objects: VectorObject[], selectedIds: string[]): BoundingBox | null {
  const selected = objects.filter((o) => selectedIds.includes(o.id));
  if (selected.length === 0) return null;
  return getMultiBounds(selected);
}

/**
 * Computes proportional Width / Height when Constrain Proportions lock is active.
 */
export function scaleProportionalDimensions(
  prevWidth: number,
  prevHeight: number,
  patch: { width?: number; height?: number },
  lockProportions: boolean
): { width: number; height: number } {
  const safePrevW = Math.max(2, prevWidth || 2);
  const safePrevH = Math.max(2, prevHeight || 2);
  if (!lockProportions) {
    return {
      width: patch.width !== undefined ? Math.max(2, round2(patch.width)) : safePrevW,
      height: patch.height !== undefined ? Math.max(2, round2(patch.height)) : safePrevH,
    };
  }
  if (patch.width !== undefined && patch.height === undefined) {
    const nextW = Math.max(2, round2(patch.width));
    const ratio = nextW / safePrevW;
    return { width: nextW, height: Math.max(2, round2(safePrevH * ratio)) };
  }
  if (patch.height !== undefined && patch.width === undefined) {
    const nextH = Math.max(2, round2(patch.height));
    const ratio = nextH / safePrevH;
    return { width: Math.max(2, round2(safePrevW * ratio)), height: nextH };
  }
  return {
    width: patch.width !== undefined ? Math.max(2, round2(patch.width)) : safePrevW,
    height: patch.height !== undefined ? Math.max(2, round2(patch.height)) : safePrevH,
  };
}

function cloneForTransformCopy(
  transformed: VectorObject,
  suffix: string
): VectorObject {
  return {
    ...transformed,
    id: uid('tx'),
    name: `${transformed.name} ${suffix}`,
    groupId: null,
  };
}

export interface MoveDialogOptions {
  dx: number;
  dy: number;
  copy?: boolean;
}

export function applyMoveTransformDialog(
  objects: VectorObject[],
  targetIds: string[],
  opts: MoveDialogOptions,
  isLockedFn?: (obj: VectorObject) => boolean
): { objects: VectorObject[]; selectedIds: string[] } {
  const idSet = new Set(targetIds);
  const clones: VectorObject[] = [];
  const newIds: string[] = [];

  const nextObjects = objects.map((obj) => {
    if (!idSet.has(obj.id) || (isLockedFn && isLockedFn(obj))) return obj;
    const moved = translateObject(obj, opts.dx, opts.dy);
    if (opts.copy) {
      const cloned = cloneForTransformCopy(moved, 'Salinan');
      newIds.push(cloned.id);
      clones.push(cloned);
      return obj;
    }
    return moved;
  });

  if (opts.copy && clones.length > 0) {
    return { objects: [...nextObjects, ...clones], selectedIds: newIds };
  }
  return { objects: nextObjects, selectedIds: targetIds };
}

export interface ScaleDialogOptions {
  uniform: boolean;
  uniformPct: number;
  scaleXPct: number;
  scaleYPct: number;
  scaleStrokesAndEffects: boolean;
  pivot: { x: number; y: number };
  copy?: boolean;
}

function scaleObjectStrokesAndEffects(obj: VectorObject, factor: number): VectorObject {
  if (!Number.isFinite(factor) || Math.abs(factor - 1) < 1e-4) return obj;
  const f = Math.max(0.05, Math.abs(factor));
  return {
    ...obj,
    strokeWidth: obj.strokeWidth > 0 ? round2(Math.max(0.25, obj.strokeWidth * f)) : obj.strokeWidth,
    widthProfile: obj.widthProfile?.map((wp) => ({
      ...wp,
      widthLeft: round2(wp.widthLeft * f),
      widthRight: round2(wp.widthRight * f),
    })),
    effects: obj.effects
      ? {
          ...obj.effects,
          dropShadow: obj.effects.dropShadow
            ? {
                ...obj.effects.dropShadow,
                dx: round2(obj.effects.dropShadow.dx * f),
                dy: round2(obj.effects.dropShadow.dy * f),
                blur: round2(obj.effects.dropShadow.blur * f),
              }
            : undefined,
          blur: obj.effects.blur !== undefined ? round2(obj.effects.blur * f) : undefined,
          outerGlow: obj.effects.outerGlow
            ? { ...obj.effects.outerGlow, blur: round2(obj.effects.outerGlow.blur * f) }
            : undefined,
          innerGlow: obj.effects.innerGlow
            ? { ...obj.effects.innerGlow, blur: round2(obj.effects.innerGlow.blur * f) }
            : undefined,
          liveOffsetPath: obj.effects.liveOffsetPath
            ? { ...obj.effects.liveOffsetPath, offset: round2(obj.effects.liveOffsetPath.offset * f) }
            : undefined,
        }
      : obj.effects,
  };
}

export function applyScaleTransformDialog(
  objects: VectorObject[],
  targetIds: string[],
  opts: ScaleDialogOptions,
  isLockedFn?: (obj: VectorObject) => boolean
): { objects: VectorObject[]; selectedIds: string[] } {
  const sx = Math.max(0.05, (opts.uniform ? opts.uniformPct : opts.scaleXPct) / 100);
  const sy = Math.max(0.05, (opts.uniform ? opts.uniformPct : opts.scaleYPct) / 100);
  const strokeFactor = (sx + sy) / 2;

  let scaled = scaleObjectsAroundPivot(objects, targetIds, sx, sy, opts.pivot, isLockedFn);
  if (opts.scaleStrokesAndEffects) {
    const idSet = new Set(targetIds);
    scaled = scaled.map((o) =>
      idSet.has(o.id) && !(isLockedFn && isLockedFn(o)) ? scaleObjectStrokesAndEffects(o, strokeFactor) : o
    );
  }

  if (opts.copy) {
    const idSet = new Set(targetIds);
    const clones: VectorObject[] = [];
    const newIds: string[] = [];
    for (const o of scaled) {
      if (idSet.has(o.id) && !(isLockedFn && isLockedFn(o))) {
        const cloned = cloneForTransformCopy(o, 'Skala');
        newIds.push(cloned.id);
        clones.push(cloned);
      }
    }
    if (clones.length > 0) {
      return { objects: [...objects, ...clones], selectedIds: newIds };
    }
  }
  return { objects: scaled, selectedIds: targetIds };
}

export interface ReflectDialogOptions {
  axis: 'horizontal' | 'vertical' | 'angle';
  angleDeg: number;
  pivot: { x: number; y: number };
  copy?: boolean;
}

export function applyReflectTransformDialog(
  objects: VectorObject[],
  targetIds: string[],
  opts: ReflectDialogOptions,
  isLockedFn?: (obj: VectorObject) => boolean
): { objects: VectorObject[]; selectedIds: string[] } {
  const resolvedAngle =
    opts.axis === 'horizontal' ? 0 : opts.axis === 'vertical' ? 90 : opts.angleDeg;
  const reflected = reflectObjectsAcrossAxis(objects, targetIds, opts.pivot, resolvedAngle, isLockedFn);

  if (opts.copy) {
    const idSet = new Set(targetIds);
    const clones: VectorObject[] = [];
    const newIds: string[] = [];
    for (const o of reflected) {
      if (idSet.has(o.id) && !(isLockedFn && isLockedFn(o))) {
        const cloned = cloneForTransformCopy(o, 'Cermin');
        newIds.push(cloned.id);
        clones.push(cloned);
      }
    }
    if (clones.length > 0) {
      return { objects: [...objects, ...clones], selectedIds: newIds };
    }
  }
  return { objects: reflected, selectedIds: targetIds };
}

export interface ShearDialogOptions {
  shearAngleDeg: number;
  axis: 'horizontal' | 'vertical' | 'angle';
  axisAngleDeg: number;
  pivot: { x: number; y: number };
  copy?: boolean;
}

export function applyShearTransformDialog(
  objects: VectorObject[],
  targetIds: string[],
  opts: ShearDialogOptions,
  isLockedFn?: (obj: VectorObject) => boolean
): { objects: VectorObject[]; selectedIds: string[] } {
  const clampedDeg = Math.max(-85, Math.min(85, opts.shearAngleDeg));
  const tanVal = Math.tan((clampedDeg * Math.PI) / 180);
  const resolvedAxisDeg =
    opts.axis === 'horizontal' ? 0 : opts.axis === 'vertical' ? 90 : opts.axisAngleDeg;

  let sheared: VectorObject[];
  if (Math.abs(resolvedAxisDeg % 180) < 0.01) {
    sheared = shearObjectsAroundPivot(objects, targetIds, tanVal, 0, opts.pivot, isLockedFn);
  } else if (Math.abs((resolvedAxisDeg - 90) % 180) < 0.01) {
    sheared = shearObjectsAroundPivot(objects, targetIds, 0, tanVal, opts.pivot, isLockedFn);
  } else {
    const idSet = new Set(targetIds);
    const preRotated = objects.map((o) =>
      idSet.has(o.id) && !(isLockedFn && isLockedFn(o))
        ? rotateObjectAroundPivot(o, -resolvedAxisDeg, opts.pivot.x, opts.pivot.y)
        : o
    );
    const axisSheared = shearObjectsAroundPivot(preRotated, targetIds, tanVal, 0, opts.pivot, isLockedFn);
    sheared = axisSheared.map((o) =>
      idSet.has(o.id) && !(isLockedFn && isLockedFn(o))
        ? rotateObjectAroundPivot(o, resolvedAxisDeg, opts.pivot.x, opts.pivot.y)
        : o
    );
  }

  if (opts.copy) {
    const idSet = new Set(targetIds);
    const clones: VectorObject[] = [];
    const newIds: string[] = [];
    for (const o of sheared) {
      if (idSet.has(o.id) && !(isLockedFn && isLockedFn(o))) {
        const cloned = cloneForTransformCopy(o, 'Shear');
        newIds.push(cloned.id);
        clones.push(cloned);
      }
    }
    if (clones.length > 0) {
      return { objects: [...objects, ...clones], selectedIds: newIds };
    }
  }
  return { objects: sheared, selectedIds: targetIds };
}

/**
 * Inserts newly created objects inside `targetContainerId` as clipped children (Adobe Illustrator Draw Inside),
 * converting the container into a visible-appearance clipping boundary (`isClipMask: true`, `preserveMaskAppearance: true`)
 * and placing the new objects immediately above it in stack order.
 */
export function applyDrawInsideInsertion(
  prevObjects: VectorObject[],
  nextObjects: VectorObject[],
  targetContainerId: string
): { objects: VectorObject[]; clipGroupId: string; addedIds: string[] } | null {
  const target = nextObjects.find((o) => o.id === targetContainerId);
  if (!target) return null;

  const prevIds = new Set(prevObjects.map((o) => o.id));
  const added = nextObjects.filter((o) => !prevIds.has(o.id));
  if (added.length === 0) return null;

  const clipGroupId = target.clipGroupId || uid('clipin');
  const taggedTarget: VectorObject = {
    ...target,
    clipGroupId,
    isClipMask: true,
    preserveMaskAppearance: target.preserveMaskAppearance ?? true,
  };
  const clippedAdded = added.map((o) => ({
    ...o,
    clipGroupId,
    isClipMask: false,
    layerId: target.layerId,
    groupId: target.groupId ?? o.groupId,
  }));

  const result: VectorObject[] = [];
  for (const o of nextObjects) {
    if (!prevIds.has(o.id)) continue;
    if (o.id === targetContainerId) {
      result.push(taggedTarget, ...clippedAdded);
    } else {
      result.push(o);
    }
  }

  return {
    objects: result,
    clipGroupId,
    addedIds: clippedAdded.map((o) => o.id),
  };
}

/**
 * Formats an Illustrator-style document tab label:
 * e.g. "Poster Geometris Nusantara @ 100% (CMYK/Preview)"
 */
export function formatDocumentTabTitle(
  title: string,
  zoom: number,
  colorSpace: string = 'CMYK',
  outlineMode: boolean = false,
  sourceFormat?: string
): string {
  const cleanTitle = (title || 'Untitled').trim();
  const pctRaw = zoom * 100;
  const pctLabel =
    Math.abs(pctRaw - 66.67) < 0.25
      ? '66.67%'
      : Math.abs(pctRaw - 12.5) < 0.2
      ? '12.5%'
      : Math.abs(pctRaw - 6.25) < 0.2
      ? '6.25%'
      : `${Math.round(pctRaw)}%`;
  const viewMode = outlineMode ? 'Outline' : 'Preview';
  const extHint =
    sourceFormat && sourceFormat !== 'Studio' && !cleanTitle.toLowerCase().endsWith(`.${sourceFormat.toLowerCase()}`)
      ? `.${sourceFormat.toLowerCase()}`
      : '';
  return `${cleanTitle}${extHint} @ ${pctLabel} (${colorSpace}/${viewMode})`;
}

/**
 * Returns the leftmost Illustrator Control Bar selection type link label
 * ("Characters", "Path", "Group", "No Selection", etc.).
 */
export function getSelectionTypeLabel(
  selectedObjects: VectorObject[],
  isTypeToolActive: boolean,
  anchorCount: number = 0
): string {
  if (selectedObjects.length === 0) {
    return isTypeToolActive ? 'Characters' : 'No Selection';
  }
  if (anchorCount > 0 && selectedObjects.some((o) => o.type === 'path')) {
    return 'Anchor Point';
  }
  if (
    selectedObjects.every((o) => o.type === 'text') ||
    (isTypeToolActive && selectedObjects.some((o) => o.type === 'text'))
  ) {
    return 'Characters';
  }
  if (selectedObjects.length > 1) {
    const firstGroup = selectedObjects[0].groupId;
    if (firstGroup && selectedObjects.every((o) => o.groupId === firstGroup)) {
      return 'Group';
    }
    const firstClip = selectedObjects[0].clipGroupId;
    if (firstClip && selectedObjects.every((o) => o.clipGroupId === firstClip)) {
      return 'Clip Group';
    }
    return 'Mixed Objects';
  }
  const single = selectedObjects[0];
  if (single.clipGroupId && single.isClipMask) return 'Clip Group';
  if (single.groupId) return 'Group';
  switch (single.type) {
    case 'text':
      return 'Characters';
    case 'path':
      return single.holes && single.holes.length > 0 ? 'Compound Path' : 'Path';
    case 'rect':
      return 'Rectangle';
    case 'ellipse':
      return 'Ellipse';
    case 'polygon':
      return 'Polygon';
    case 'image':
      return 'Linked Image';
    case 'symbol':
      return 'Symbol';
    default:
      return 'Object';
  }
}

