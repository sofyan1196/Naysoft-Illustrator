import polygonClipping, { Polygon as ClipPolygon, Ring as ClipRing } from 'polygon-clipping';
import {
  convertObjectToPath,
  createOffsetPath,
  createOffsetPaths,
  fitPolygonToCubicAnchors,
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
import { flattenObjectToPolygon } from './pathfinder';
import { formatUnitValue, UNIT_LABELS } from './prepress';
import { convertTextToOutlines } from './typography';
import type {
  AnchorPoint,
  Artboard,
  BoundingBox,
  DocumentUnit,
  OffsetOutlineStyle,
  OffsetPathOptions,
  VectorEllipse,
  VectorObject,
  VectorPath,
  VectorRect,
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

function clipRingToAnchors(ring: ClipRing): AnchorPoint[] {
  if (!ring || ring.length < 3) return [];
  const first = ring[0];
  const last = ring[ring.length - 1];
  const trimmed =
    Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.01 ? ring.slice(0, -1) : ring;
  if (trimmed.length < 3) return [];
  return fitPolygonToCubicAnchors(
    trimmed.map(([x, y]) => ({ x, y })),
    true,
    { errorTolerance: 0.9, cornerAngleDeg: 38, maxCornerEdgePx: 24 }
  );
}

function clipRingAbsArea(ring: ClipRing): number {
  if (!ring || ring.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(sum) / 2;
}

function sanitizeClipPolygon(poly: ClipPolygon, scale = 100): ClipPolygon {
  return poly
    .map((ring) => {
      const out: ClipRing = [];
      for (const pt of ring) {
        const x = Math.round(pt[0] * scale) / scale;
        const y = Math.round(pt[1] * scale) / scale;
        const prev = out[out.length - 1];
        if (!prev || prev[0] !== x || prev[1] !== y) {
          out.push([x, y]);
        }
      }
      if (out.length >= 2) {
        const first = out[0];
        const last = out[out.length - 1];
        if (first[0] !== last[0] || first[1] !== last[1]) {
          out.push([first[0], first[1]]);
        }
      }
      return out;
    })
    .filter((r) => r.length >= 4 && clipRingAbsArea(r) > 1);
}

function unionClipPolygons(polys: ClipPolygon[]): ClipPolygon[] {
  const valid = polys
    .map((p) => sanitizeClipPolygon(p, 100))
    .filter((p) => p.length > 0 && p[0].length >= 4 && clipRingAbsArea(p[0]) > 1);
  if (valid.length === 0) return [];
  if (valid.length === 1) return valid;
  let acc: ClipPolygon[] = [valid[0]];
  for (let i = 1; i < valid.length; i++) {
    try {
      acc = polygonClipping
        .union(acc[0], ...acc.slice(1), valid[i])
        .filter((p) => p.length > 0 && p[0].length >= 4 && clipRingAbsArea(p[0]) > 1);
    } catch {
      try {
        const cAcc = acc.map((p) => sanitizeClipPolygon(p, 10)).filter((p) => p.length > 0);
        const cNext = sanitizeClipPolygon(valid[i], 10);
        if (cAcc.length > 0 && cNext.length > 0) {
          acc = polygonClipping
            .union(cAcc[0], ...cAcc.slice(1), cNext)
            .filter((p) => p.length > 0 && p[0].length >= 4 && clipRingAbsArea(p[0]) > 1);
        }
      } catch {
        acc = [...acc, valid[i]];
      }
    }
  }
  return acc;
}

function applyOutlineAppearance(
  path: VectorPath,
  styleRef: VectorObject,
  outlineStyle: OffsetOutlineStyle,
  outlineColor: string,
  outlineStrokeWidth: number,
  joins: 'miter' | 'round' | 'bevel'
): VectorPath {
  const cleanedEffects = path.effects?.liveOffsetPath
    ? { ...path.effects, liveOffsetPath: undefined }
    : path.effects;
  if (outlineStyle === 'stroke') {
    return {
      ...path,
      fill: null,
      gradient: null,
      freeformGradient: null,
      patternId: null,
      fillSwatchId: null,
      stroke: outlineColor,
      strokeGradient: null,
      strokeSwatchId: null,
      strokeWidth: Math.max(0.5, round2(outlineStrokeWidth)),
      strokeDash: 'solid',
      strokeCap: joins === 'round' ? 'round' : 'butt',
      strokeJoin: joins,
      strokeAlign: 'center',
      appearance: null,
      effects: cleanedEffects,
      opacity: 1,
    };
  }
  if (outlineStyle === 'solid') {
    return {
      ...path,
      fill: outlineColor,
      gradient: null,
      freeformGradient: null,
      patternId: null,
      fillSwatchId: null,
      stroke: null,
      strokeGradient: null,
      strokeSwatchId: null,
      strokeWidth: 0,
      appearance: null,
      effects: cleanedEffects,
      opacity: 1,
    };
  }
  return {
    ...path,
    layerId: styleRef.layerId,
    effects: cleanedEffects,
  };
}

/**
 * Unites multi-object, multi-color selections (shapes, paths, and text) into a single
 * outer silhouette path (with optional outward/inward offset and single-color stroke or solid backing)
 * placed cleanly behind the preserved multi-color artwork.
 */
export function createUnifiedSilhouetteOutline(
  objects: VectorObject[],
  selectedIds: string[],
  offsetPx: number = 0,
  options: OffsetPathOptions = {}
): { objects: VectorObject[]; newIds: string[]; groupId: string | null } {
  if (selectedIds.length === 0) {
    return { objects, newIds: [], groupId: null };
  }
  const selSet = new Set(selectedIds);
  const selectedTargets = objects.filter(
    (o) => selSet.has(o.id) && o.type !== 'image' && o.type !== 'symbol'
  );
  if (selectedTargets.length === 0) {
    return { objects, newIds: [], groupId: null };
  }

  const joins = options.joins ?? 'round';
  const miterLimit = Math.max(1, options.miterLimit ?? 4);
  const copies = Math.max(1, Math.min(12, Math.round(options.copies ?? 1)));
  const outlineStyle: OffsetOutlineStyle = options.outlineStyle ?? 'stroke';
  const outlineColor = options.outlineColor || '#000000';
  const outlineStrokeWidth = Math.max(0.5, options.outlineStrokeWidth ?? 4);

  const expandedSources: VectorObject[] = [];
  for (const obj of selectedTargets) {
    if (obj.type === 'text') {
      expandedSources.push(...convertTextToOutlines(obj, objects));
    } else {
      expandedSources.push(obj);
    }
  }
  if (expandedSources.length === 0) {
    return { objects, newIds: [], groupId: null };
  }

  const styleRef = selectedTargets[0];
  const basePolys = expandedSources.map((s) => flattenObjectToPolygon(s)).filter((p) => p.length > 0);
  const unionBasePolys = offsetPx <= 0 ? unionClipPolygons(basePolys) : [];

  const copyIndices =
    offsetPx >= 0
      ? Array.from({ length: copies }, (_, idx) => copies - idx)
      : Array.from({ length: copies }, (_, idx) => idx + 1);

  const builtOutlines: VectorPath[] = [];
  const newIds: string[] = [];

  for (const copyNum of copyIndices) {
    const stepDist = round2(offsetPx * copyNum);
    let stepPolys: ClipPolygon[] = [];

    if (Math.abs(stepDist) < 0.05) {
      stepPolys = unionBasePolys;
    } else if (stepDist > 0) {
      // Offset each piece outward first, then union so adjacent/touching pieces merge seamlessly
      const perSourcePolys: ClipPolygon[] = [];
      for (const src of expandedSources) {
        const parts = createOffsetPaths(src, stepDist, { joins, miterLimit });
        for (const p of parts) {
          const poly = flattenObjectToPolygon(p);
          if (poly.length > 0) perSourcePolys.push(poly);
        }
      }
      stepPolys = unionClipPolygons(perSourcePolys);
    } else {
      // Negative offset: union outer silhouette first, then shrink inward
      const tempMerged: VectorPath[] = unionBasePolys
        .map((poly, idx): VectorPath | null => {
          const outer = clipRingToAnchors(poly[0]);
          if (outer.length < 3) return null;
          const holes = poly.slice(1).map(clipRingToAnchors).filter((h) => h.length >= 3);
          return {
            ...convertObjectToPath(styleRef),
            id: uid('sil_tmp'),
            name: `Silhouette ${idx + 1}`,
            points: outer,
            holes: holes.length > 0 ? holes : undefined,
            fillRule: holes.length > 0 ? 'evenodd' : undefined,
            closed: true,
            rotation: 0,
          };
        })
        .filter((v): v is VectorPath => v !== null);
      for (const mergedPath of tempMerged) {
        const insetParts = createOffsetPaths(mergedPath, stepDist, { joins, miterLimit });
        for (const ip of insetParts) {
          const poly = flattenObjectToPolygon(ip);
          if (poly.length > 0) stepPolys.push(poly);
        }
      }
    }

    stepPolys.forEach((poly, idx) => {
      const outerPts = clipRingToAnchors(poly[0]);
      if (outerPts.length < 3) return;
      const holePts = poly.slice(1).map(clipRingToAnchors).filter((h) => h.length >= 3);
      const id = uid('outline');
      const basePath: VectorPath = {
        id,
        type: 'path',
        name:
          stepPolys.length > 1
            ? `Outer Outline ${idx + 1}`
            : Math.abs(stepDist) < 0.05
            ? 'Outer Outline'
            : `Outer Outline (${stepDist > 0 ? '+' : ''}${stepDist}px)`,
        points: outerPts,
        holes: holePts.length > 0 ? holePts : undefined,
        fillRule: holePts.length > 0 ? 'evenodd' : undefined,
        closed: true,
        fill: styleRef.fill,
        gradient: styleRef.gradient ?? null,
        stroke: styleRef.stroke,
        strokeGradient: styleRef.strokeGradient ?? null,
        strokeWidth: styleRef.strokeWidth,
        strokeDash: styleRef.strokeDash,
        strokeCap: styleRef.strokeCap,
        strokeJoin: styleRef.strokeJoin,
        strokeAlign: styleRef.strokeAlign,
        blendMode: styleRef.blendMode,
        opacity: styleRef.opacity,
        rotation: 0,
        visible: true,
        locked: false,
        layerId: styleRef.layerId,
        groupId: null,
      };
      const styled = applyOutlineAppearance(
        basePath,
        styleRef,
        outlineStyle,
        outlineColor,
        outlineStrokeWidth,
        joins
      );
      builtOutlines.push(styled);
      newIds.push(id);
    });
  }

  if (builtOutlines.length === 0) {
    return { objects, newIds: [], groupId: null };
  }

  const groupId = options.groupResult ? uid('grp') : null;
  const finalOutlines = groupId
    ? builtOutlines.map((o) => ({ ...o, groupId }))
    : builtOutlines;

  const firstSelIdx = objects.findIndex((o) => selSet.has(o.id));
  let lastSelIdx = firstSelIdx;
  objects.forEach((o, idx) => {
    if (selSet.has(o.id)) lastSelIdx = idx;
  });

  const updatedBase = groupId
    ? objects.map((o) => (selSet.has(o.id) ? { ...o, groupId } : o))
    : objects;

  const insertAt = offsetPx >= 0 ? Math.max(0, firstSelIdx) : lastSelIdx + 1;
  const nextObjects = [
    ...updatedBase.slice(0, insertAt),
    ...finalOutlines,
    ...updatedBase.slice(insertAt),
  ];

  return { objects: nextObjects, newIds, groupId };
}

/**
 * Executes Adobe Illustrator Object -> Path -> Offset Path across selected objects
 * (including shapes, paths, open paths, and text outlines), placing positive outward
 * offsets behind their source and negative inward offsets in front so both remain visible.
 * When `options.uniteSilhouette` is enabled, all selected shapes/text merge into one unified
 * outer boundary outline with optional single-color stroke or solid sticker backing.
 */
export function executeOffsetPathObjects(
  objects: VectorObject[],
  selectedIds: string[],
  offsetPx: number,
  options: OffsetPathOptions = {}
): { objects: VectorObject[]; newIds: string[]; groupId?: string | null } {
  if (options.uniteSilhouette) {
    return createUnifiedSilhouetteOutline(objects, selectedIds, offsetPx, options);
  }
  if (selectedIds.length === 0 || Math.abs(offsetPx) < 0.05) {
    return { objects, newIds: [] };
  }
  const selSet = new Set(selectedIds);
  const copies = Math.max(1, Math.min(12, Math.round(options.copies ?? 1)));
  const joins = options.joins ?? 'miter';
  const miterLimit = Math.max(1, options.miterLimit ?? 4);

  const nextObjects: VectorObject[] = [];
  const newIds: string[] = [];

  for (const obj of objects) {
    if (!selSet.has(obj.id) || obj.type === 'image' || obj.type === 'symbol') {
      nextObjects.push(obj);
      continue;
    }

    const sources: VectorObject[] =
      obj.type === 'text' ? convertTextToOutlines(obj, objects) : [obj];

    const perObjOffsets: VectorPath[] = [];
    const copyIndices =
      offsetPx > 0
        ? Array.from({ length: copies }, (_, idx) => copies - idx) // largest first (furthest behind)
        : Array.from({ length: copies }, (_, idx) => idx + 1);    // smallest/closest first, largest last on top

    for (const copyNum of copyIndices) {
      const stepDist = round2(offsetPx * copyNum);
      for (const src of sources) {
        const parts = createOffsetPaths(src, stepDist, { joins, miterLimit });
        for (const p of parts) {
          const cleanedEffects = p.effects?.liveOffsetPath
            ? { ...p.effects, liveOffsetPath: undefined }
            : p.effects;
          perObjOffsets.push({ ...p, effects: cleanedEffects });
          newIds.push(p.id);
        }
      }
    }

    if (offsetPx > 0) {
      nextObjects.push(...perObjOffsets, obj);
    } else {
      nextObjects.push(obj, ...perObjOffsets);
    }
  }

  return newIds.length > 0 ? { objects: nextObjects, newIds } : { objects, newIds: [] };
}

// ============================================================================
// Adobe Illustrator Parity: Clipboard Z-Order, Path Precision & Selection
// ============================================================================

export type PasteTargetMode = 'normal' | 'front' | 'back' | 'place';

/**
 * Pastes clipboard objects with true Adobe Illustrator Z-order & coordinate behavior:
 * - 'normal' (`Ctrl+V`): +24px offset, placed at top of stack in `activeLayerId`
 * - 'place' (`Shift+Ctrl+V`): exact (0,0) coordinates, placed at top of stack in `activeLayerId`
 * - 'front' (`Ctrl+F`): exact (0,0) coordinates, inserted immediately above the topmost selected object
 * - 'back' (`Ctrl+B`): exact (0,0) coordinates, inserted immediately below the bottommost selected object
 */
export function pasteObjectsAtTarget(
  objects: VectorObject[],
  clipboard: VectorObject[],
  mode: PasteTargetMode,
  activeLayerId: string,
  selectedIds: string[] = []
): { objects: VectorObject[]; newIds: string[] } {
  if (clipboard.length === 0) return { objects, newIds: [] };
  const offset = mode === 'normal' ? 24 : 0;

  let targetIdx = objects.length;
  let targetLayerId = activeLayerId;

  if (mode === 'front') {
    let maxSelIdx = -1;
    objects.forEach((o, idx) => {
      if (selectedIds.includes(o.id)) maxSelIdx = idx;
    });
    if (maxSelIdx >= 0) {
      targetIdx = maxSelIdx + 1;
      targetLayerId = objects[maxSelIdx].layerId;
    } else {
      targetIdx = objects.length;
    }
  } else if (mode === 'back') {
    const minSelIdx = objects.findIndex((o) => selectedIds.includes(o.id));
    if (minSelIdx >= 0) {
      targetIdx = minSelIdx;
      targetLayerId = objects[minSelIdx].layerId;
    } else {
      const firstInLayer = objects.findIndex((o) => o.layerId === activeLayerId);
      targetIdx = firstInLayer >= 0 ? firstInLayer : 0;
    }
  }

  const newIds: string[] = [];
  const pasted: VectorObject[] = clipboard.map((o) => {
    const id = uid('paste');
    newIds.push(id);
    return {
      ...translateObject(o, offset, offset),
      id,
      layerId: targetLayerId,
      groupId: null,
    };
  });

  const nextObjects = [
    ...objects.slice(0, targetIdx),
    ...pasted,
    ...objects.slice(targetIdx),
  ];
  return { objects: nextObjects, newIds };
}

export interface SimplifyPathOptions {
  curvePrecisionPct: number; // 0 (most simplified) .. 100 (closest to original)
  angleThresholdDeg: number; // 0..180 corner preservation
  straightLines: boolean;
}

function perpendicularDistancePt(
  p: { x: number; y: number },
  a: { x: number; y: number },
  b: { x: number; y: number }
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function rdpPointsWithCorners(
  pts: AnchorPoint[],
  tolerance: number,
  angleThresholdDeg: number,
  closed: boolean
): AnchorPoint[] {
  if (pts.length <= 2) return pts;
  const n = pts.length;
  const cornerFlags = new Array<boolean>(n).fill(false);

  for (let i = 0; i < n; i++) {
    if (!closed && (i === 0 || i === n - 1)) {
      cornerFlags[i] = true;
      continue;
    }
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const v1x = curr.x - prev.x;
    const v1y = curr.y - prev.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);
    if (l1 > 1e-4 && l2 > 1e-4) {
      const cosA = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (l1 * l2)));
      const turnDeg = (Math.acos(cosA) * 180) / Math.PI;
      if (turnDeg >= angleThresholdDeg) {
        cornerFlags[i] = true;
      }
    }
  }

  const keep = new Array<boolean>(n).fill(false);
  keep[0] = true;
  keep[n - 1] = true;
  for (let i = 0; i < n; i++) {
    if (cornerFlags[i]) keep[i] = true;
  }

  const simplifySpan = (start: number, end: number) => {
    if (end <= start + 1) return;
    let maxDist = 0;
    let maxIdx = -1;
    for (let i = start + 1; i < end; i++) {
      const d = perpendicularDistancePt(pts[i], pts[start], pts[end]);
      if (d > maxDist) {
        maxDist = d;
        maxIdx = i;
      }
    }
    if (maxDist > tolerance && maxIdx > start && maxIdx < end) {
      keep[maxIdx] = true;
      simplifySpan(start, maxIdx);
      simplifySpan(maxIdx, end);
    }
  };

  let segStart = 0;
  for (let i = 1; i < n; i++) {
    if (keep[i]) {
      simplifySpan(segStart, i);
      segStart = i;
    }
  }

  return pts
    .map((p, idx) => ({ p, idx, isCorner: cornerFlags[idx] }))
    .filter((_, idx) => keep[idx])
    .map((entry) => ({
      ...entry.p,
      smooth: !entry.isCorner,
    }));
}

/**
 * Interactive Adobe Illustrator `Object -> Path -> Simplify...`
 */
export function simplifyPathWithOptions(
  path: VectorPath,
  opts: SimplifyPathOptions
): VectorPath {
  const minPts = path.closed ? 3 : 2;
  if (path.points.length <= minPts && !opts.straightLines) return path;

  const precision = Math.max(0, Math.min(100, opts.curvePrecisionPct));
  // 100% -> 0.35px, 75% -> 2.8px, 50% -> 8.5px, 0% -> 28px
  const tolerance = round2(0.35 + Math.pow((100 - precision) / 100, 1.85) * 28);
  const angleThresh = Math.max(5, Math.min(179, opts.angleThresholdDeg ?? 135));

  const workPts = path.closed ? [...path.points, path.points[0]] : path.points;
  let simplified = rdpPointsWithCorners(workPts, tolerance, angleThresh, path.closed);
  if (path.closed && simplified.length > 1) {
    simplified = simplified.slice(0, -1);
  }
  if (simplified.length < minPts) {
    simplified = path.points.slice(0, minPts);
  }

  if (opts.straightLines) {
    return {
      ...path,
      points: simplified.map((pt) => ({
        x: round2(pt.x),
        y: round2(pt.y),
        smooth: false,
      })),
    };
  }

  const tension = 0.2;
  const n = simplified.length;
  const refit: AnchorPoint[] = simplified.map((pt, i) => {
    if ((!path.closed && (i === 0 || i === n - 1)) || pt.smooth === false) {
      return { x: round2(pt.x), y: round2(pt.y), smooth: false };
    }
    const prev = simplified[(i - 1 + n) % n];
    const next = simplified[(i + 1) % n];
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

  return {
    ...path,
    points: refit,
  };
}

export interface SplitIntoGridOptions {
  rows: number;
  cols: number;
  rowGutter: number;
  colGutter: number;
  addGuides?: boolean;
}

/**
 * Adobe Illustrator `Object -> Path -> Split Into Grid...`
 * Splits each selected object's bounding box into a uniform grid of rectangles,
 * preserving fill, stroke, opacity, and layer stacking position.
 */
export function splitObjectsIntoGrid(
  objects: VectorObject[],
  selectedIds: string[],
  opts: SplitIntoGridOptions
): {
  objects: VectorObject[];
  newIds: string[];
  guides: Array<{ axis: 'h' | 'v'; position: number }>;
} {
  const rows = Math.max(1, Math.min(24, Math.round(opts.rows)));
  const cols = Math.max(1, Math.min(24, Math.round(opts.cols)));
  const rowGutter = Math.max(0, opts.rowGutter || 0);
  const colGutter = Math.max(0, opts.colGutter || 0);

  if (selectedIds.length === 0 || (rows === 1 && cols === 1)) {
    return { objects, newIds: [], guides: [] };
  }

  const selSet = new Set(selectedIds);
  const nextObjects: VectorObject[] = [];
  const newIds: string[] = [];
  const guides: Array<{ axis: 'h' | 'v'; position: number }> = [];

  for (const obj of objects) {
    if (!selSet.has(obj.id) || obj.locked || obj.type === 'image' || obj.type === 'symbol') {
      nextObjects.push(obj);
      continue;
    }

    const b = getObjectBounds(obj);
    const totalColGutter = colGutter * (cols - 1);
    const totalRowGutter = rowGutter * (rows - 1);
    const cellW = Math.max(4, (b.width - totalColGutter) / cols);
    const cellH = Math.max(4, (b.height - totalRowGutter) / rows);

    for (let r = 0; r < rows; r++) {
      const cy = round2(b.y + r * (cellH + rowGutter));
      if (opts.addGuides) {
        guides.push({ axis: 'h', position: cy });
        guides.push({ axis: 'h', position: round2(cy + cellH) });
      }
      for (let c = 0; c < cols; c++) {
        const cx = round2(b.x + c * (cellW + colGutter));
        if (opts.addGuides && r === 0) {
          guides.push({ axis: 'v', position: cx });
          guides.push({ axis: 'v', position: round2(cx + cellW) });
        }
        const cellId = uid('gridcell');
        newIds.push(cellId);
        const cellRect: VectorRect = {
          id: cellId,
          type: 'rect',
          name: `${obj.name} [${r + 1},${c + 1}]`,
          x: cx,
          y: cy,
          width: round2(cellW),
          height: round2(cellH),
          rx: 0,
          fill: obj.fill,
          gradient: obj.gradient ?? null,
          stroke: obj.stroke,
          strokeWidth: obj.strokeWidth,
          strokeDash: obj.strokeDash,
          strokeCap: obj.strokeCap,
          strokeJoin: obj.strokeJoin,
          opacity: obj.opacity,
          blendMode: obj.blendMode,
          rotation: 0,
          visible: obj.visible,
          locked: false,
          layerId: obj.layerId,
          groupId: null,
        };
        nextObjects.push(cellRect);
      }
    }
  }

  return newIds.length > 0
    ? { objects: nextObjects, newIds, guides }
    : { objects, newIds: [], guides: [] };
}

export interface CleanUpOptions {
  strayPoints: boolean;
  unpaintedObjects: boolean;
  emptyTextPaths: boolean;
}

/**
 * Adobe Illustrator `Object -> Path -> Clean Up...`
 * Removes stray/degenerate points, unpainted objects, and empty text objects.
 */
export function cleanUpObjects(
  objects: VectorObject[],
  opts: CleanUpOptions
): {
  objects: VectorObject[];
  removedCount: number;
  breakdown: { strayPoints: number; unpaintedObjects: number; emptyTextPaths: number };
} {
  const breakdown = { strayPoints: 0, unpaintedObjects: 0, emptyTextPaths: 0 };

  const kept = objects.filter((o) => {
    if (opts.emptyTextPaths && o.type === 'text' && o.text.trim().length === 0) {
      breakdown.emptyTextPaths += 1;
      return false;
    }

    if (opts.strayPoints && o.type === 'path') {
      if (o.points.length <= 1) {
        breakdown.strayPoints += 1;
        return false;
      }
      const b = getObjectBounds(o);
      if (b.width < 0.05 && b.height < 0.05) {
        breakdown.strayPoints += 1;
        return false;
      }
    }

    if (
      opts.unpaintedObjects &&
      !o.isClipMask &&
      o.type !== 'image' &&
      o.type !== 'symbol' &&
      o.type !== 'text'
    ) {
      const hasFill = Boolean(
        o.fill || o.gradient || o.patternId || o.freeformGradient?.enabled || o.gradientMesh
      );
      const hasStroke = Boolean((o.stroke || o.strokeGradient) && o.strokeWidth > 0);
      if (!hasFill && !hasStroke) {
        breakdown.unpaintedObjects += 1;
        return false;
      }
    }

    return true;
  });

  const removedCount = objects.length - kept.length;
  return { objects: removedCount > 0 ? kept : objects, removedCount, breakdown };
}

export interface ObjectsOnPathOptions {
  spineId?: string;
  followTangent: boolean;
  rotationOffsetDeg?: number;
  repeatCount?: number; // When 1 non-spine item is selected, repeats it N times along spine
  startOffsetPct?: number; // 0..100
  endMarginPct?: number; // 0..100
  keepSpine?: boolean;
}

interface PolySample {
  x: number;
  y: number;
  dist: number;
  angleDeg: number;
}

function buildSpineSamples(spineObj: VectorObject): { samples: PolySample[]; totalLen: number; closed: boolean } {
  const spinePath: VectorPath =
    spineObj.type === 'path' ? spineObj : convertObjectToPath(spineObj);
  const pts = spinePath.points;
  if (pts.length < 2) return { samples: [], totalLen: 0, closed: spinePath.closed };

  const raw: Array<{ x: number; y: number }> = [{ x: pts[0].x, y: pts[0].y }];
  const steps = 20;
  const segCount = spinePath.closed ? pts.length : pts.length - 1;

  for (let i = 0; i < segCount; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    if (a.handleOut || b.handleIn) {
      const p0x = a.x;
      const p0y = a.y;
      const p1x = a.x + (a.handleOut?.dx ?? 0);
      const p1y = a.y + (a.handleOut?.dy ?? 0);
      const p2x = b.x + (b.handleIn?.dx ?? 0);
      const p2y = b.y + (b.handleIn?.dy ?? 0);
      const p3x = b.x;
      const p3y = b.y;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const u = 1 - t;
        raw.push({
          x: u * u * u * p0x + 3 * u * u * t * p1x + 3 * u * t * t * p2x + t * t * t * p3x,
          y: u * u * u * p0y + 3 * u * u * t * p1y + 3 * u * t * t * p2y + t * t * t * p3y,
        });
      }
    } else {
      raw.push({ x: b.x, y: b.y });
    }
  }

  let acc = 0;
  const samples: PolySample[] = [];
  for (let i = 0; i < raw.length; i++) {
    if (i > 0) {
      acc += Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y);
    }
    const prev = raw[Math.max(0, i - 1)];
    const next = raw[Math.min(raw.length - 1, i + 1)];
    const angleDeg = (Math.atan2(next.y - prev.y, next.x - prev.x) * 180) / Math.PI;
    samples.push({ x: raw[i].x, y: raw[i].y, dist: acc, angleDeg });
  }
  return { samples, totalLen: acc, closed: spinePath.closed };
}

function sampleSpineAtDistance(samples: PolySample[], targetDist: number): { x: number; y: number; angleDeg: number } {
  if (samples.length === 0) return { x: 0, y: 0, angleDeg: 0 };
  if (targetDist <= 0) return samples[0];
  const last = samples[samples.length - 1];
  if (targetDist >= last.dist) return last;

  for (let i = 1; i < samples.length; i++) {
    const prev = samples[i - 1];
    const curr = samples[i];
    if (curr.dist >= targetDist) {
      const span = Math.max(1e-5, curr.dist - prev.dist);
      const t = (targetDist - prev.dist) / span;
      return {
        x: round2(prev.x + (curr.x - prev.x) * t),
        y: round2(prev.y + (curr.y - prev.y) * t),
        angleDeg: round2((Math.atan2(curr.y - prev.y, curr.x - prev.x) * 180) / Math.PI),
      };
    }
  }
  return last;
}

/**
 * Resolves spine path and item objects from current selection for Adobe Illustrator's `Objects on Path`.
 * By default picks the bottommost `path` (or bottommost non-text shape) as the target spine path.
 */
export function resolveObjectsOnPathRoles(
  objects: VectorObject[],
  selectedIds: string[],
  explicitSpineId?: string
): { spine: VectorObject | null; items: VectorObject[] } {
  const selected = objects.filter((o) => selectedIds.includes(o.id) && !o.locked);
  if (selected.length < 2) return { spine: null, items: [] };

  let spine: VectorObject | undefined;
  if (explicitSpineId) {
    spine = selected.find((o) => o.id === explicitSpineId);
  }
  if (!spine) {
    spine =
      selected.find((o) => o.type === 'path') ??
      selected.find((o) => o.type !== 'text' && o.type !== 'image' && o.type !== 'symbol') ??
      selected[0];
  }
  const items = selected.filter((o) => o.id !== spine!.id);
  return { spine: spine ?? null, items };
}

/**
 * Adobe Illustrator 2025/2026 `Object -> Path -> Objects on Path...`
 * Attaches and distributes selected objects (or N repeated copies of a single item) evenly
 * along a selected target vector path, optionally aligning rotation to the path tangent.
 */
export function placeObjectsOnPath(
  objects: VectorObject[],
  selectedIds: string[],
  opts: ObjectsOnPathOptions
): { objects: VectorObject[]; newSelectedIds: string[]; placedCount: number } {
  const { spine, items } = resolveObjectsOnPathRoles(objects, selectedIds, opts.spineId);
  if (!spine || items.length === 0) {
    return { objects, newSelectedIds: selectedIds, placedCount: 0 };
  }

  const { samples, totalLen, closed } = buildSpineSamples(spine);
  if (samples.length < 2 || totalLen < 2) {
    return { objects, newSelectedIds: selectedIds, placedCount: 0 };
  }

  const keepSpine = opts.keepSpine !== false;
  const startPct = Math.max(0, Math.min(95, opts.startOffsetPct ?? 0)) / 100;
  const endPct = Math.max(startPct + 0.05, Math.min(1, 1 - (opts.endMarginPct ?? 0) / 100));
  const startDist = totalLen * startPct;
  const usableLen = Math.max(1, totalLen * (endPct - startPct));

  const useRepeat =
    items.length === 1 && typeof opts.repeatCount === 'number' && opts.repeatCount > 1;
  const totalSlots = useRepeat ? Math.max(2, Math.min(48, Math.round(opts.repeatCount!))) : items.length;

  const placed: VectorObject[] = [];
  const newSelectedIds: string[] = [];

  for (let i = 0; i < totalSlots; i++) {
    const src = useRepeat ? items[0] : items[i];
    const t =
      totalSlots === 1
        ? 0.5
        : closed
        ? i / totalSlots
        : i / (totalSlots - 1);
    const dist = startDist + usableLen * t;
    const sample = sampleSpineAtDistance(samples, dist);

    const b = getObjectBounds(src);
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    let moved = translateObject(src, sample.x - cx, sample.y - cy);
    if (opts.followTangent || (opts.rotationOffsetDeg ?? 0) !== 0) {
      const targetAngle = round2(
        (opts.followTangent ? sample.angleDeg : 0) + (opts.rotationOffsetDeg ?? 0)
      );
      moved = {
        ...moved,
        rotation: targetAngle,
      };
    }

    if (useRepeat && i > 0) {
      const copyId = uid('onpath');
      placed.push({
        ...moved,
        id: copyId,
        name: `${src.name} #${i + 1}`,
        groupId: null,
      });
      newSelectedIds.push(copyId);
    } else {
      placed.push(moved);
      newSelectedIds.push(moved.id);
    }
  }

  const replacedItemIds = new Set(items.map((it) => it.id));
  const nextObjects: VectorObject[] = [];
  for (const o of objects) {
    if (replacedItemIds.has(o.id)) continue;
    if (o.id === spine.id && !keepSpine) continue;
    nextObjects.push(o);
  }
  nextObjects.push(...placed);

  return {
    objects: nextObjects,
    newSelectedIds,
    placedCount: placed.length,
  };
}

export function selectSameFillAndStroke(
  objects: VectorObject[],
  selectedIds: string[],
  layers?: { id: string; visible: boolean; locked: boolean }[]
): string[] {
  const layerMap = new Map(layers?.map((l) => [l.id, l]) ?? []);
  const seed = objects.find((o) => selectedIds.includes(o.id));
  if (!seed) return selectedIds;
  const fNorm = (seed.fill ?? '').trim().toUpperCase();
  const sNorm = (seed.stroke ?? '').trim().toUpperCase();
  return objects
    .filter((o) => {
      const l = layerMap.get(o.layerId);
      if (!o.visible || o.locked || (l && (!l.visible || l.locked))) return false;
      return (
        (o.fill ?? '').trim().toUpperCase() === fNorm &&
        (o.stroke ?? '').trim().toUpperCase() === sNorm
      );
    })
    .map((o) => o.id);
}

export function selectSameStrokeWeight(
  objects: VectorObject[],
  selectedIds: string[],
  layers?: { id: string; visible: boolean; locked: boolean }[]
): string[] {
  const layerMap = new Map(layers?.map((l) => [l.id, l]) ?? []);
  const seed = objects.find((o) => selectedIds.includes(o.id));
  if (!seed) return selectedIds;
  return objects
    .filter((o) => {
      const l = layerMap.get(o.layerId);
      if (!o.visible || o.locked || (l && (!l.visible || l.locked))) return false;
      return Math.abs(o.strokeWidth - seed.strokeWidth) < 0.05;
    })
    .map((o) => o.id);
}

export function selectSameOpacity(
  objects: VectorObject[],
  selectedIds: string[],
  layers?: { id: string; visible: boolean; locked: boolean }[]
): string[] {
  const layerMap = new Map(layers?.map((l) => [l.id, l]) ?? []);
  const seed = objects.find((o) => selectedIds.includes(o.id));
  if (!seed) return selectedIds;
  return objects
    .filter((o) => {
      const l = layerMap.get(o.layerId);
      if (!o.visible || o.locked || (l && (!l.visible || l.locked))) return false;
      return Math.abs(o.opacity - seed.opacity) < 0.01;
    })
    .map((o) => o.id);
}

/**
 * Adobe Illustrator `Effect -> Convert to Shape -> Rectangle / Rounded Rectangle / Ellipse`
 */
export function convertObjectsToTargetShape(
  objects: VectorObject[],
  selectedIds: string[],
  shape: 'rect' | 'roundedRect' | 'ellipse',
  cornerRadius = 16
): { objects: VectorObject[]; newSelectedIds: string[] } {
  if (selectedIds.length === 0) return { objects, newSelectedIds: selectedIds };
  const selSet = new Set(selectedIds);
  const newSelectedIds: string[] = [];
  let changed = false;

  const nextObjects = objects.map((obj) => {
    if (!selSet.has(obj.id) || obj.locked || obj.type === 'image' || obj.type === 'symbol') {
      return obj;
    }
    changed = true;
    const b = getObjectBounds(obj);
    newSelectedIds.push(obj.id);
    if (shape === 'ellipse') {
      const nextEll: VectorEllipse = {
        id: obj.id,
        type: 'ellipse',
        name: obj.name,
        cx: round2(b.x + b.width / 2),
        cy: round2(b.y + b.height / 2),
        rx: Math.max(2, round2(b.width / 2)),
        ry: Math.max(2, round2(b.height / 2)),
        fill: obj.fill,
        gradient: obj.gradient ?? null,
        stroke: obj.stroke,
        strokeWidth: obj.strokeWidth,
        strokeDash: obj.strokeDash,
        strokeCap: obj.strokeCap,
        strokeJoin: obj.strokeJoin,
        opacity: obj.opacity,
        blendMode: obj.blendMode,
        rotation: obj.rotation,
        visible: obj.visible,
        locked: obj.locked,
        layerId: obj.layerId,
        groupId: obj.groupId,
      };
      return nextEll;
    }

    const rx =
      shape === 'roundedRect'
        ? round2(Math.min(cornerRadius, Math.min(b.width, b.height) / 2))
        : 0;
    const nextRect: VectorRect = {
      id: obj.id,
      type: 'rect',
      name: obj.name,
      x: round2(b.x),
      y: round2(b.y),
      width: Math.max(4, round2(b.width)),
      height: Math.max(4, round2(b.height)),
      rx,
      fill: obj.fill,
      gradient: obj.gradient ?? null,
      stroke: obj.stroke,
      strokeWidth: obj.strokeWidth,
      strokeDash: obj.strokeDash,
      strokeCap: obj.strokeCap,
      strokeJoin: obj.strokeJoin,
      opacity: obj.opacity,
      blendMode: obj.blendMode,
      rotation: obj.rotation,
      visible: obj.visible,
      locked: obj.locked,
      layerId: obj.layerId,
      groupId: obj.groupId,
    };
    return nextRect;
  });

  return changed ? { objects: nextObjects, newSelectedIds } : { objects, newSelectedIds: selectedIds };
}


// ============================================================================
// Adobe Illustrator Parity: Clipboard Z-Order, Path Precision & Selection
// ============================================================================

export type PasteTargetMode = 'normal' | 'front' | 'back' | 'place';

/**
 * Pastes clipboard objects with true Adobe Illustrator Z-order & coordinate behavior:
 * - 'normal' (`Ctrl+V`): +24px offset, placed at top of stack in `activeLayerId`
 * - 'place' (`Shift+Ctrl+V`): exact (0,0) coordinates, placed at top of stack in `activeLayerId`
 * - 'front' (`Ctrl+F`): exact (0,0) coordinates, inserted immediately above the topmost selected object
 * - 'back' (`Ctrl+B`): exact (0,0) coordinates, inserted immediately below the bottommost selected object
 */
export function pasteObjectsAtTarget(
  objects: VectorObject[],
  clipboard: VectorObject[],
  mode: PasteTargetMode,
  activeLayerId: string,
  selectedIds: string[] = []
): { objects: VectorObject[]; newIds: string[] } {
  if (clipboard.length === 0) return { objects, newIds: [] };
  const offset = mode === 'normal' ? 24 : 0;

  let targetIdx = objects.length;
  let targetLayerId = activeLayerId;

  if (mode === 'front') {
    let maxSelIdx = -1;
    objects.forEach((o, idx) => {
      if (selectedIds.includes(o.id)) maxSelIdx = idx;
    });
    if (maxSelIdx >= 0) {
      targetIdx = maxSelIdx + 1;
      targetLayerId = objects[maxSelIdx].layerId;
    } else {
      targetIdx = objects.length;
    }
  } else if (mode === 'back') {
    const minSelIdx = objects.findIndex((o) => selectedIds.includes(o.id));
    if (minSelIdx >= 0) {
      targetIdx = minSelIdx;
      targetLayerId = objects[minSelIdx].layerId;
    } else {
      const firstInLayer = objects.findIndex((o) => o.layerId === activeLayerId);
      targetIdx = firstInLayer >= 0 ? firstInLayer : 0;
    }
  }

  const newIds: string[] = [];
  const pasted: VectorObject[] = clipboard.map((o) => {
    const id = uid('paste');
    newIds.push(id);
    return {
      ...translateObject(o, offset, offset),
      id,
      layerId: targetLayerId,
      groupId: null,
    };
  });

  const nextObjects = [
    ...objects.slice(0, targetIdx),
    ...pasted,
    ...objects.slice(targetIdx),
  ];
  return { objects: nextObjects, newIds };
}

export interface SimplifyPathOptions {
  curvePrecisionPct: number; // 0 (most simplified) .. 100 (closest to original)
  angleThresholdDeg: number; // 0..180 corner preservation
  straightLines: boolean;
}

function perpendicularDistancePt(
  p: { x: number; y: number },
  a: { x: number; y: number },
  b: { x: number; y: number }
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function rdpPointsWithCorners(
  pts: AnchorPoint[],
  tolerance: number,
  angleThresholdDeg: number,
  closed: boolean
): AnchorPoint[] {
  if (pts.length <= 2) return pts;
  const n = pts.length;
  const cornerFlags = new Array<boolean>(n).fill(false);

  for (let i = 0; i < n; i++) {
    if (!closed && (i === 0 || i === n - 1)) {
      cornerFlags[i] = true;
      continue;
    }
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const v1x = curr.x - prev.x;
    const v1y = curr.y - prev.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);
    if (l1 > 1e-4 && l2 > 1e-4) {
      const cosA = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (l1 * l2)));
      const turnDeg = (Math.acos(cosA) * 180) / Math.PI;
      if (turnDeg >= angleThresholdDeg) {
        cornerFlags[i] = true;
      }
    }
  }

  const keep = new Array<boolean>(n).fill(false);
  keep[0] = true;
  keep[n - 1] = true;
  for (let i = 0; i < n; i++) {
    if (cornerFlags[i]) keep[i] = true;
  }

  const simplifySpan = (start: number, end: number) => {
    if (end <= start + 1) return;
    let maxDist = 0;
    let maxIdx = -1;
    for (let i = start + 1; i < end; i++) {
      const d = perpendicularDistancePt(pts[i], pts[start], pts[end]);
      if (d > maxDist) {
        maxDist = d;
        maxIdx = i;
      }
    }
    if (maxDist > tolerance && maxIdx > start && maxIdx < end) {
      keep[maxIdx] = true;
      simplifySpan(start, maxIdx);
      simplifySpan(maxIdx, end);
    }
  };

  let segStart = 0;
  for (let i = 1; i < n; i++) {
    if (keep[i]) {
      simplifySpan(segStart, i);
      segStart = i;
    }
  }

  return pts
    .map((p, idx) => ({ p, idx, isCorner: cornerFlags[idx] }))
    .filter((_, idx) => keep[idx])
    .map((entry) => ({
      ...entry.p,
      smooth: !entry.isCorner,
    }));
}

/**
 * Interactive Adobe Illustrator `Object -> Path -> Simplify...`
 */
export function simplifyPathWithOptions(
  path: VectorPath,
  opts: SimplifyPathOptions
): VectorPath {
  const minPts = path.closed ? 3 : 2;
  if (path.points.length <= minPts && !opts.straightLines) return path;

  const precision = Math.max(0, Math.min(100, opts.curvePrecisionPct));
  // 100% -> 0.35px, 75% -> 2.8px, 50% -> 8.5px, 0% -> 28px
  const tolerance = round2(0.35 + Math.pow((100 - precision) / 100, 1.85) * 28);
  const angleThresh = Math.max(5, Math.min(179, opts.angleThresholdDeg ?? 135));

  const workPts = path.closed ? [...path.points, path.points[0]] : path.points;
  let simplified = rdpPointsWithCorners(workPts, tolerance, angleThresh, path.closed);
  if (path.closed && simplified.length > 1) {
    simplified = simplified.slice(0, -1);
  }
  if (simplified.length < minPts) {
    simplified = path.points.slice(0, minPts);
  }

  if (opts.straightLines) {
    return {
      ...path,
      points: simplified.map((pt) => ({
        x: round2(pt.x),
        y: round2(pt.y),
        smooth: false,
      })),
    };
  }

  const tension = 0.2;
  const n = simplified.length;
  const refit: AnchorPoint[] = simplified.map((pt, i) => {
    if ((!path.closed && (i === 0 || i === n - 1)) || pt.smooth === false) {
      return { x: round2(pt.x), y: round2(pt.y), smooth: false };
    }
    const prev = simplified[(i - 1 + n) % n];
    const next = simplified[(i + 1) % n];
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

  return {
    ...path,
    points: refit,
  };
}

export interface SplitIntoGridOptions {
  rows: number;
  cols: number;
  rowGutter: number;
  colGutter: number;
  addGuides?: boolean;
}

/**
 * Adobe Illustrator `Object -> Path -> Split Into Grid...`
 * Splits each selected object's bounding box into a uniform grid of rectangles,
 * preserving fill, stroke, opacity, and layer stacking position.
 */
export function splitObjectsIntoGrid(
  objects: VectorObject[],
  selectedIds: string[],
  opts: SplitIntoGridOptions
): {
  objects: VectorObject[];
  newIds: string[];
  guides: Array<{ axis: 'h' | 'v'; position: number }>;
} {
  const rows = Math.max(1, Math.min(24, Math.round(opts.rows)));
  const cols = Math.max(1, Math.min(24, Math.round(opts.cols)));
  const rowGutter = Math.max(0, opts.rowGutter || 0);
  const colGutter = Math.max(0, opts.colGutter || 0);

  if (selectedIds.length === 0 || (rows === 1 && cols === 1)) {
    return { objects, newIds: [], guides: [] };
  }

  const selSet = new Set(selectedIds);
  const nextObjects: VectorObject[] = [];
  const newIds: string[] = [];
  const guides: Array<{ axis: 'h' | 'v'; position: number }> = [];

  for (const obj of objects) {
    if (!selSet.has(obj.id) || obj.locked || obj.type === 'image' || obj.type === 'symbol') {
      nextObjects.push(obj);
      continue;
    }

    const b = getObjectBounds(obj);
    const totalColGutter = colGutter * (cols - 1);
    const totalRowGutter = rowGutter * (rows - 1);
    const cellW = Math.max(4, (b.width - totalColGutter) / cols);
    const cellH = Math.max(4, (b.height - totalRowGutter) / rows);

    for (let r = 0; r < rows; r++) {
      const cy = round2(b.y + r * (cellH + rowGutter));
      if (opts.addGuides) {
        guides.push({ axis: 'h', position: cy });
        guides.push({ axis: 'h', position: round2(cy + cellH) });
      }
      for (let c = 0; c < cols; c++) {
        const cx = round2(b.x + c * (cellW + colGutter));
        if (opts.addGuides && r === 0) {
          guides.push({ axis: 'v', position: cx });
          guides.push({ axis: 'v', position: round2(cx + cellW) });
        }
        const cellId = uid('gridcell');
        newIds.push(cellId);
        const cellRect: VectorRect = {
          id: cellId,
          type: 'rect',
          name: `${obj.name} [${r + 1},${c + 1}]`,
          x: cx,
          y: cy,
          width: round2(cellW),
          height: round2(cellH),
          rx: 0,
          fill: obj.fill,
          gradient: obj.gradient ?? null,
          stroke: obj.stroke,
          strokeWidth: obj.strokeWidth,
          strokeDash: obj.strokeDash,
          strokeCap: obj.strokeCap,
          strokeJoin: obj.strokeJoin,
          opacity: obj.opacity,
          blendMode: obj.blendMode,
          rotation: 0,
          visible: obj.visible,
          locked: false,
          layerId: obj.layerId,
          groupId: null,
        };
        nextObjects.push(cellRect);
      }
    }
  }

  return newIds.length > 0
    ? { objects: nextObjects, newIds, guides }
    : { objects, newIds: [], guides: [] };
}

export interface CleanUpOptions {
  strayPoints: boolean;
  unpaintedObjects: boolean;
  emptyTextPaths: boolean;
}

/**
 * Adobe Illustrator `Object -> Path -> Clean Up...`
 * Removes stray/degenerate points, unpainted objects, and empty text objects.
 */
export function cleanUpObjects(
  objects: VectorObject[],
  opts: CleanUpOptions
): {
  objects: VectorObject[];
  removedCount: number;
  breakdown: { strayPoints: number; unpaintedObjects: number; emptyTextPaths: number };
} {
  const breakdown = { strayPoints: 0, unpaintedObjects: 0, emptyTextPaths: 0 };

  const kept = objects.filter((o) => {
    if (opts.emptyTextPaths && o.type === 'text' && o.text.trim().length === 0) {
      breakdown.emptyTextPaths += 1;
      return false;
    }

    if (opts.strayPoints && o.type === 'path') {
      if (o.points.length <= 1) {
        breakdown.strayPoints += 1;
        return false;
      }
      const b = getObjectBounds(o);
      if (b.width < 0.05 && b.height < 0.05) {
        breakdown.strayPoints += 1;
        return false;
      }
    }

    if (
      opts.unpaintedObjects &&
      !o.isClipMask &&
      o.type !== 'image' &&
      o.type !== 'symbol' &&
      o.type !== 'text'
    ) {
      const hasFill = Boolean(
        o.fill || o.gradient || o.patternId || o.freeformGradient?.enabled || o.gradientMesh
      );
      const hasStroke = Boolean((o.stroke || o.strokeGradient) && o.strokeWidth > 0);
      if (!hasFill && !hasStroke) {
        breakdown.unpaintedObjects += 1;
        return false;
      }
    }

    return true;
  });

  const removedCount = objects.length - kept.length;
  return { objects: removedCount > 0 ? kept : objects, removedCount, breakdown };
}

export interface ObjectsOnPathOptions {
  spineId?: string;
  followTangent: boolean;
  rotationOffsetDeg?: number;
  repeatCount?: number; // When 1 non-spine item is selected, repeats it N times along spine
  startOffsetPct?: number; // 0..100
  endMarginPct?: number; // 0..100
  keepSpine?: boolean;
}

interface PolySample {
  x: number;
  y: number;
  dist: number;
  angleDeg: number;
}

function buildSpineSamples(spineObj: VectorObject): { samples: PolySample[]; totalLen: number; closed: boolean } {
  const spinePath: VectorPath =
    spineObj.type === 'path' ? spineObj : convertObjectToPath(spineObj);
  const pts = spinePath.points;
  if (pts.length < 2) return { samples: [], totalLen: 0, closed: spinePath.closed };

  const raw: Array<{ x: number; y: number }> = [{ x: pts[0].x, y: pts[0].y }];
  const steps = 20;
  const segCount = spinePath.closed ? pts.length : pts.length - 1;

  for (let i = 0; i < segCount; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    if (a.handleOut || b.handleIn) {
      const p0x = a.x;
      const p0y = a.y;
      const p1x = a.x + (a.handleOut?.dx ?? 0);
      const p1y = a.y + (a.handleOut?.dy ?? 0);
      const p2x = b.x + (b.handleIn?.dx ?? 0);
      const p2y = b.y + (b.handleIn?.dy ?? 0);
      const p3x = b.x;
      const p3y = b.y;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const u = 1 - t;
        raw.push({
          x: u * u * u * p0x + 3 * u * u * t * p1x + 3 * u * t * t * p2x + t * t * t * p3x,
          y: u * u * u * p0y + 3 * u * u * t * p1y + 3 * u * t * t * p2y + t * t * t * p3y,
        });
      }
    } else {
      raw.push({ x: b.x, y: b.y });
    }
  }

  let acc = 0;
  const samples: PolySample[] = [];
  for (let i = 0; i < raw.length; i++) {
    if (i > 0) {
      acc += Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y);
    }
    const prev = raw[Math.max(0, i - 1)];
    const next = raw[Math.min(raw.length - 1, i + 1)];
    const angleDeg = (Math.atan2(next.y - prev.y, next.x - prev.x) * 180) / Math.PI;
    samples.push({ x: raw[i].x, y: raw[i].y, dist: acc, angleDeg });
  }
  return { samples, totalLen: acc, closed: spinePath.closed };
}

function sampleSpineAtDistance(samples: PolySample[], targetDist: number): { x: number; y: number; angleDeg: number } {
  if (samples.length === 0) return { x: 0, y: 0, angleDeg: 0 };
  if (targetDist <= 0) return samples[0];
  const last = samples[samples.length - 1];
  if (targetDist >= last.dist) return last;

  for (let i = 1; i < samples.length; i++) {
    const prev = samples[i - 1];
    const curr = samples[i];
    if (curr.dist >= targetDist) {
      const span = Math.max(1e-5, curr.dist - prev.dist);
      const t = (targetDist - prev.dist) / span;
      return {
        x: round2(prev.x + (curr.x - prev.x) * t),
        y: round2(prev.y + (curr.y - prev.y) * t),
        angleDeg: round2((Math.atan2(curr.y - prev.y, curr.x - prev.x) * 180) / Math.PI),
      };
    }
  }
  return last;
}

/**
 * Resolves spine path and item objects from current selection for Adobe Illustrator's `Objects on Path`.
 * By default picks the bottommost `path` (or bottommost non-text shape) as the target spine path.
 */
export function resolveObjectsOnPathRoles(
  objects: VectorObject[],
  selectedIds: string[],
  explicitSpineId?: string
): { spine: VectorObject | null; items: VectorObject[] } {
  const selected = objects.filter((o) => selectedIds.includes(o.id) && !o.locked);
  if (selected.length < 2) return { spine: null, items: [] };

  let spine: VectorObject | undefined;
  if (explicitSpineId) {
    spine = selected.find((o) => o.id === explicitSpineId);
  }
  if (!spine) {
    spine =
      selected.find((o) => o.type === 'path') ??
      selected.find((o) => o.type !== 'text' && o.type !== 'image' && o.type !== 'symbol') ??
      selected[0];
  }
  const items = selected.filter((o) => o.id !== spine!.id);
  return { spine: spine ?? null, items };
}

/**
 * Adobe Illustrator 2025/2026 `Object -> Path -> Objects on Path...`
 * Attaches and distributes selected objects (or N repeated copies of a single item) evenly
 * along a selected target vector path, optionally aligning rotation to the path tangent.
 */
export function placeObjectsOnPath(
  objects: VectorObject[],
  selectedIds: string[],
  opts: ObjectsOnPathOptions
): { objects: VectorObject[]; newSelectedIds: string[]; placedCount: number } {
  const { spine, items } = resolveObjectsOnPathRoles(objects, selectedIds, opts.spineId);
  if (!spine || items.length === 0) {
    return { objects, newSelectedIds: selectedIds, placedCount: 0 };
  }

  const { samples, totalLen, closed } = buildSpineSamples(spine);
  if (samples.length < 2 || totalLen < 2) {
    return { objects, newSelectedIds: selectedIds, placedCount: 0 };
  }

  const keepSpine = opts.keepSpine !== false;
  const startPct = Math.max(0, Math.min(95, opts.startOffsetPct ?? 0)) / 100;
  const endPct = Math.max(startPct + 0.05, Math.min(1, 1 - (opts.endMarginPct ?? 0) / 100));
  const startDist = totalLen * startPct;
  const usableLen = Math.max(1, totalLen * (endPct - startPct));

  const useRepeat =
    items.length === 1 && typeof opts.repeatCount === 'number' && opts.repeatCount > 1;
  const totalSlots = useRepeat ? Math.max(2, Math.min(48, Math.round(opts.repeatCount!))) : items.length;

  const placed: VectorObject[] = [];
  const newSelectedIds: string[] = [];

  for (let i = 0; i < totalSlots; i++) {
    const src = useRepeat ? items[0] : items[i];
    const t =
      totalSlots === 1
        ? 0.5
        : closed
        ? i / totalSlots
        : i / (totalSlots - 1);
    const dist = startDist + usableLen * t;
    const sample = sampleSpineAtDistance(samples, dist);

    const b = getObjectBounds(src);
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    let moved = translateObject(src, sample.x - cx, sample.y - cy);
    if (opts.followTangent || (opts.rotationOffsetDeg ?? 0) !== 0) {
      const targetAngle = round2(
        (opts.followTangent ? sample.angleDeg : 0) + (opts.rotationOffsetDeg ?? 0)
      );
      moved = {
        ...moved,
        rotation: targetAngle,
      };
    }

    if (useRepeat && i > 0) {
      const copyId = uid('onpath');
      placed.push({
        ...moved,
        id: copyId,
        name: `${src.name} #${i + 1}`,
        groupId: null,
      });
      newSelectedIds.push(copyId);
    } else {
      placed.push(moved);
      newSelectedIds.push(moved.id);
    }
  }

  const replacedItemIds = new Set(items.map((it) => it.id));
  const nextObjects: VectorObject[] = [];
  for (const o of objects) {
    if (replacedItemIds.has(o.id)) continue;
    if (o.id === spine.id && !keepSpine) continue;
    nextObjects.push(o);
  }
  nextObjects.push(...placed);

  return {
    objects: nextObjects,
    newSelectedIds,
    placedCount: placed.length,
  };
}

export function selectSameFillAndStroke(
  objects: VectorObject[],
  selectedIds: string[],
  layers?: { id: string; visible: boolean; locked: boolean }[]
): string[] {
  const layerMap = new Map(layers?.map((l) => [l.id, l]) ?? []);
  const seed = objects.find((o) => selectedIds.includes(o.id));
  if (!seed) return selectedIds;
  const fNorm = (seed.fill ?? '').trim().toUpperCase();
  const sNorm = (seed.stroke ?? '').trim().toUpperCase();
  return objects
    .filter((o) => {
      const l = layerMap.get(o.layerId);
      if (!o.visible || o.locked || (l && (!l.visible || l.locked))) return false;
      return (
        (o.fill ?? '').trim().toUpperCase() === fNorm &&
        (o.stroke ?? '').trim().toUpperCase() === sNorm
      );
    })
    .map((o) => o.id);
}

export function selectSameStrokeWeight(
  objects: VectorObject[],
  selectedIds: string[],
  layers?: { id: string; visible: boolean; locked: boolean }[]
): string[] {
  const layerMap = new Map(layers?.map((l) => [l.id, l]) ?? []);
  const seed = objects.find((o) => selectedIds.includes(o.id));
  if (!seed) return selectedIds;
  return objects
    .filter((o) => {
      const l = layerMap.get(o.layerId);
      if (!o.visible || o.locked || (l && (!l.visible || l.locked))) return false;
      return Math.abs(o.strokeWidth - seed.strokeWidth) < 0.05;
    })
    .map((o) => o.id);
}

export function selectSameOpacity(
  objects: VectorObject[],
  selectedIds: string[],
  layers?: { id: string; visible: boolean; locked: boolean }[]
): string[] {
  const layerMap = new Map(layers?.map((l) => [l.id, l]) ?? []);
  const seed = objects.find((o) => selectedIds.includes(o.id));
  if (!seed) return selectedIds;
  return objects
    .filter((o) => {
      const l = layerMap.get(o.layerId);
      if (!o.visible || o.locked || (l && (!l.visible || l.locked))) return false;
      return Math.abs(o.opacity - seed.opacity) < 0.01;
    })
    .map((o) => o.id);
}

/**
 * Adobe Illustrator `Effect -> Convert to Shape -> Rectangle / Rounded Rectangle / Ellipse`
 */
export function convertObjectsToTargetShape(
  objects: VectorObject[],
  selectedIds: string[],
  shape: 'rect' | 'roundedRect' | 'ellipse',
  cornerRadius = 16
): { objects: VectorObject[]; newSelectedIds: string[] } {
  if (selectedIds.length === 0) return { objects, newSelectedIds: selectedIds };
  const selSet = new Set(selectedIds);
  const newSelectedIds: string[] = [];
  let changed = false;

  const nextObjects = objects.map((obj) => {
    if (!selSet.has(obj.id) || obj.locked || obj.type === 'image' || obj.type === 'symbol') {
      return obj;
    }
    changed = true;
    const b = getObjectBounds(obj);
    newSelectedIds.push(obj.id);
    if (shape === 'ellipse') {
      const nextEll: VectorEllipse = {
        id: obj.id,
        type: 'ellipse',
        name: obj.name,
        cx: round2(b.x + b.width / 2),
        cy: round2(b.y + b.height / 2),
        rx: Math.max(2, round2(b.width / 2)),
        ry: Math.max(2, round2(b.height / 2)),
        fill: obj.fill,
        gradient: obj.gradient ?? null,
        stroke: obj.stroke,
        strokeWidth: obj.strokeWidth,
        strokeDash: obj.strokeDash,
        strokeCap: obj.strokeCap,
        strokeJoin: obj.strokeJoin,
        opacity: obj.opacity,
        blendMode: obj.blendMode,
        rotation: obj.rotation,
        visible: obj.visible,
        locked: obj.locked,
        layerId: obj.layerId,
        groupId: obj.groupId,
      };
      return nextEll;
    }

    const rx =
      shape === 'roundedRect'
        ? round2(Math.min(cornerRadius, Math.min(b.width, b.height) / 2))
        : 0;
    const nextRect: VectorRect = {
      id: obj.id,
      type: 'rect',
      name: obj.name,
      x: round2(b.x),
      y: round2(b.y),
      width: Math.max(4, round2(b.width)),
      height: Math.max(4, round2(b.height)),
      rx,
      fill: obj.fill,
      gradient: obj.gradient ?? null,
      stroke: obj.stroke,
      strokeWidth: obj.strokeWidth,
      strokeDash: obj.strokeDash,
      strokeCap: obj.strokeCap,
      strokeJoin: obj.strokeJoin,
      opacity: obj.opacity,
      blendMode: obj.blendMode,
      rotation: obj.rotation,
      visible: obj.visible,
      locked: obj.locked,
      layerId: obj.layerId,
      groupId: obj.groupId,
    };
    return nextRect;
  });

  return changed ? { objects: nextObjects, newSelectedIds } : { objects, newSelectedIds: selectedIds };
}

