import polygonClipping from 'polygon-clipping';
import {
  clamp,
  convertObjectToPath,
  fitPolygonToCubicAnchors,
  getObjectBounds,
  getPointsBounds,
  round2,
  uid,
} from './geometry';
import { flattenObjectToPolygon } from './pathfinder';
import {
  AnchorPoint,
  BoundingBox,
  VectorObject,
  VectorPath,
} from './types';
import { buildVariableWidthOutline } from './variableStroke';
import { generateBrushShapes } from './brushEngine';
import { expandGradientMeshToPaths } from './gradientMesh';
import {
  applyLiveGeometryEffects,
  computeObjectArrowheads,
  generate3DExtrudePaths,
  generateFreeformGradientPatches,
  generateRepeaterInstances,
  getEffectiveAppearance,
  hasGeometryDistortionEffects,
} from './advancedEffects';
import { expandCompoundShape } from './pathfinder';

export type Ring = [number, number][];
export type Polygon = Ring[];

export function ringAreaAbs(ring: Ring): number {
  if (ring.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(sum) / 2;
}

export function anchorRingAreaAbs(pts: AnchorPoint[]): number {
  if (pts.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

export function cleanRingToAnchors(ring: Ring): AnchorPoint[] {
  if (ring.length < 3) return [];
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

export function polygonToVectorPath(
  poly: Polygon,
  styleRef: VectorObject,
  name: string,
  idPrefix = 'path'
): VectorPath | null {
  if (!poly || poly.length === 0) return null;
  const outer = cleanRingToAnchors(poly[0]);
  if (outer.length < 3) return null;
  const holes = poly
    .slice(1)
    .map(cleanRingToAnchors)
    .filter((h) => h.length >= 3);

  return {
    id: uid(idPrefix),
    type: 'path',
    name,
    points: outer,
    holes: holes.length > 0 ? holes : undefined,
    fillRule: holes.length > 0 ? 'evenodd' : undefined,
    closed: true,
    fill: styleRef.fill,
    gradient: styleRef.gradient ?? null,
    stroke: styleRef.stroke,
    strokeWidth: styleRef.strokeWidth,
    strokeDash: styleRef.strokeDash,
    strokeCap: styleRef.strokeCap,
    strokeJoin: styleRef.strokeJoin,
    blendMode: styleRef.blendMode,
    effects: styleRef.effects,
    opacity: styleRef.opacity,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: styleRef.layerId,
    groupId: styleRef.groupId ?? null,
  };
}

function rotateAnchorPoints(pts: AnchorPoint[], cx: number, cy: number, deg: number): AnchorPoint[] {
  if (!deg) return pts;
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rotPt = (x: number, y: number) => ({
    x: round2(cx + (x - cx) * cos - (y - cy) * sin),
    y: round2(cy + (x - cx) * sin + (y - cy) * cos),
  });
  const rotVec = (dx: number, dy: number) => ({
    dx: round2(dx * cos - dy * sin),
    dy: round2(dx * sin + dy * cos),
  });
  return pts.map((p) => {
    const np = rotPt(p.x, p.y);
    return {
      ...p,
      x: np.x,
      y: np.y,
      handleIn: p.handleIn ? rotVec(p.handleIn.dx, p.handleIn.dy) : undefined,
      handleOut: p.handleOut ? rotVec(p.handleOut.dx, p.handleOut.dy) : undefined,
    };
  });
}

function bakeRotationIntoPath(obj: VectorObject): VectorPath {
  const path = convertObjectToPath(obj);
  if (!obj.rotation) {
    return {
      ...path,
      rotation: 0,
    };
  }
  const b = getObjectBounds(obj);
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  return {
    ...path,
    rotation: 0,
    points: rotateAnchorPoints(path.points, cx, cy, obj.rotation),
    holes: path.holes?.map((h) => rotateAnchorPoints(h, cx, cy, obj.rotation)),
  };
}

/**
 * Compound Path (Ctrl+8): Combines 2+ vector objects into a single VectorPath
 * preserving multiple & nested holes, supporting evenodd & nonzero fill-rule.
 */
export function makeCompoundPath(
  objects: VectorObject[],
  selectedIds: string[],
  fillRule: 'evenodd' | 'nonzero' = 'evenodd'
): { objects: VectorObject[]; newSelectedIds: string[] } {
  const selected = objects.filter((o) => selectedIds.includes(o.id) && o.type !== 'text');
  if (selected.length < 2) {
    return { objects, newSelectedIds: selectedIds };
  }

  const allRings: AnchorPoint[][] = [];
  for (const obj of selected) {
    const baked = bakeRotationIntoPath(obj);
    if (baked.points.length >= 3) {
      allRings.push(baked.points);
    }
    if (baked.holes) {
      for (const h of baked.holes) {
        if (h.length >= 3) allRings.push(h);
      }
    }
  }

  if (allRings.length < 2) {
    return { objects, newSelectedIds: selectedIds };
  }

  // Largest bounding/area ring becomes the outer shell, remaining become subpaths/holes
  let maxIdx = 0;
  let maxArea = -1;
  allRings.forEach((ring, idx) => {
    const area = anchorRingAreaAbs(ring);
    if (area > maxArea) {
      maxArea = area;
      maxIdx = idx;
    }
  });

  const outer = allRings[maxIdx];
  const holes = allRings.filter((_, idx) => idx !== maxIdx);
  const styleRef = selected[0];
  const firstIdx = objects.findIndex((o) => selectedIds.includes(o.id));

  const compound: VectorPath = {
    id: uid('comp'),
    type: 'path',
    name: `${styleRef.name} (Compound)`,
    points: outer,
    holes,
    fillRule,
    closed: true,
    fill: styleRef.fill,
    gradient: styleRef.gradient ?? null,
    stroke: styleRef.stroke,
    strokeWidth: styleRef.strokeWidth,
    strokeDash: styleRef.strokeDash,
    strokeCap: styleRef.strokeCap,
    strokeJoin: styleRef.strokeJoin,
    blendMode: styleRef.blendMode,
    effects: styleRef.effects,
    opacity: styleRef.opacity,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: styleRef.layerId,
    groupId: null,
  };

  const remaining = objects.filter((o) => !selectedIds.includes(o.id));
  const insertAt = Math.min(remaining.length, Math.max(0, firstIdx));
  return {
    objects: [...remaining.slice(0, insertAt), compound, ...remaining.slice(insertAt)],
    newSelectedIds: [compound.id],
  };
}

/**
 * Release Compound Path (Ctrl+Alt+8): Splits outer + holes back into independent paths.
 */
export function releaseCompoundPath(
  objects: VectorObject[],
  selectedIds: string[]
): { objects: VectorObject[]; newSelectedIds: string[] } {
  const newSelectedIds: string[] = [];
  let changed = false;
  const nextObjects: VectorObject[] = [];

  for (const obj of objects) {
    if (
      selectedIds.includes(obj.id) &&
      obj.type === 'path' &&
      obj.holes &&
      obj.holes.length > 0
    ) {
      changed = true;
      const basePath: VectorPath = {
        ...obj,
        holes: undefined,
        fillRule: undefined,
        name: obj.name.replace(/\s*\(Compound\)$/, ''),
      };
      nextObjects.push(basePath);
      newSelectedIds.push(basePath.id);

      obj.holes.forEach((holePts, idx) => {
        const subId = uid('rel');
        nextObjects.push({
          ...obj,
          id: subId,
          name: `${basePath.name} Subpath ${idx + 1}`,
          points: holePts,
          holes: undefined,
          fillRule: undefined,
          closed: true,
        });
        newSelectedIds.push(subId);
      });
    } else {
      nextObjects.push(obj);
      if (selectedIds.includes(obj.id)) newSelectedIds.push(obj.id);
    }
  }

  return changed
    ? { objects: nextObjects, newSelectedIds }
    : { objects, newSelectedIds: selectedIds };
}

function sampleSegmentPolyline(
  pts: AnchorPoint[],
  closed: boolean,
  curveSteps = 16
): Array<[number, number]> {
  if (pts.length < 2) return pts.map((p) => [p.x, p.y]);
  const out: Array<[number, number]> = [[pts[0].x, pts[0].y]];

  const pushSeg = (a: AnchorPoint, b: AnchorPoint) => {
    if (a.handleOut || b.handleIn) {
      const p0x = a.x;
      const p0y = a.y;
      const p1x = a.x + (a.handleOut?.dx ?? 0);
      const p1y = a.y + (a.handleOut?.dy ?? 0);
      const p2x = b.x + (b.handleIn?.dx ?? 0);
      const p2y = b.y + (b.handleIn?.dy ?? 0);
      const p3x = b.x;
      const p3y = b.y;
      for (let i = 1; i <= curveSteps; i++) {
        const t = i / curveSteps;
        const u = 1 - t;
        const x = u * u * u * p0x + 3 * u * u * t * p1x + 3 * u * t * t * p2x + t * t * t * p3x;
        const y = u * u * u * p0y + 3 * u * u * t * p1y + 3 * u * t * t * p2y + t * t * t * p3y;
        out.push([x, y]);
      }
    } else {
      out.push([b.x, b.y]);
    }
  };

  for (let i = 1; i < pts.length; i++) {
    pushSeg(pts[i - 1], pts[i]);
  }
  if (closed) {
    pushSeg(pts[pts.length - 1], pts[0]);
  }
  // Remove nearly-duplicate consecutive points
  const deduped: Array<[number, number]> = [out[0]];
  for (let i = 1; i < out.length; i++) {
    const prev = deduped[deduped.length - 1];
    if (Math.hypot(out[i][0] - prev[0], out[i][1] - prev[1]) > 0.25) {
      deduped.push(out[i]);
    }
  }
  return deduped;
}

function buildCapPolygon(
  tip: [number, number],
  dirX: number,
  dirY: number,
  halfW: number,
  cap: 'butt' | 'round' | 'square'
): Polygon | null {
  if (cap === 'butt') return null;
  if (cap === 'square') {
    const nx = -dirY * halfW;
    const ny = dirX * halfW;
    const ex = dirX * halfW;
    const ey = dirY * halfW;
    const ring: Ring = [
      [tip[0] + nx, tip[1] + ny],
      [tip[0] + ex + nx, tip[1] + ey + ny],
      [tip[0] + ex - nx, tip[1] + ey - ny],
      [tip[0] - nx, tip[1] - ny],
      [tip[0] + nx, tip[1] + ny],
    ];
    return [ring];
  }
  // round cap
  const steps = 14;
  const ring: Ring = [];
  for (let i = 0; i <= steps; i++) {
    const a = (Math.PI * 2 * i) / steps;
    ring.push([tip[0] + Math.cos(a) * halfW, tip[1] + Math.sin(a) * halfW]);
  }
  return [ring];
}

function buildSegmentQuad(
  a: [number, number],
  b: [number, number],
  halfW: number
): Polygon | null {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  if (len < 0.01) return null;
  const nx = (-dy / len) * halfW;
  const ny = (dx / len) * halfW;
  const ring: Ring = [
    [a[0] + nx, a[1] + ny],
    [b[0] + nx, b[1] + ny],
    [b[0] - nx, b[1] - ny],
    [a[0] - nx, a[1] - ny],
    [a[0] + nx, a[1] + ny],
  ];
  return [ring];
}

function buildJoinPolygon(
  prev: [number, number],
  curr: [number, number],
  next: [number, number],
  halfW: number,
  join: 'miter' | 'round' | 'bevel'
): Polygon | null {
  if (join === 'round') {
    const steps = 12;
    const ring: Ring = [];
    for (let i = 0; i <= steps; i++) {
      const a = (Math.PI * 2 * i) / steps;
      ring.push([curr[0] + Math.cos(a) * halfW, curr[1] + Math.sin(a) * halfW]);
    }
    return [ring];
  }
  const d1x = curr[0] - prev[0];
  const d1y = curr[1] - prev[1];
  const l1 = Math.hypot(d1x, d1y);
  const d2x = next[0] - curr[0];
  const d2y = next[1] - curr[1];
  const l2 = Math.hypot(d2x, d2y);
  if (l1 < 0.01 || l2 < 0.01) return null;

  const u1x = d1x / l1;
  const u1y = d1y / l1;
  const u2x = d2x / l2;
  const u2y = d2y / l2;
  const cross = u1x * u2y - u1y * u2x;
  if (Math.abs(cross) < 0.01) return null;

  const sign = cross > 0 ? -1 : 1;
  const n1x = sign * -u1y * halfW;
  const n1y = sign * u1x * halfW;
  const n2x = sign * -u2y * halfW;
  const n2y = sign * u2x * halfW;

  const pA: [number, number] = [curr[0] + n1x, curr[1] + n1y];
  const pB: [number, number] = [curr[0] + n2x, curr[1] + n2y];

  if (join === 'bevel') {
    return [[curr, pA, pB, curr]];
  }

  // miter join with miter limit 4x
  const bx = n1x + n2x;
  const by = n1y + n2y;
  const bLen = Math.hypot(bx, by);
  if (bLen < 0.001) return [[curr, pA, pB, curr]];
  const mx = bx / bLen;
  const my = by / bLen;
  const dot = clamp((mx * n1x + my * n1y) / halfW, 0.25, 1);
  const miterLen = halfW / dot;
  if (miterLen > halfW * 4) {
    return [[curr, pA, pB, curr]];
  }
  const tip: [number, number] = [curr[0] + mx * miterLen, curr[1] + my * miterLen];
  return [[curr, pA, tip, pB, curr]];
}

/**
 * Outline Stroke: Converts stroked open/closed paths or shapes into closed vector shapes,
 * honoring strokeWidth, variable widthProfile, strokeCap (butt/round/square), and strokeJoin (miter/round/bevel).
 */
export function outlineStroke(obj: VectorObject): VectorPath | null {
  if (obj.type === 'text' || obj.type === 'image' || obj.type === 'symbol' || !obj.stroke || obj.strokeWidth <= 0) return null;

  if (obj.widthProfile && obj.widthProfile.length > 0) {
    const varOut = buildVariableWidthOutline(obj);
    if (varOut) {
      return {
        id: uid('outline'),
        type: 'path',
        name: `${obj.name} (Outline Width)`,
        points: varOut.points,
        holes: varOut.holes,
        fillRule: varOut.holes && varOut.holes.length > 0 ? 'evenodd' : undefined,
        closed: true,
        fill: obj.stroke,
        gradient: null,
        stroke: null,
        strokeWidth: 0,
        blendMode: obj.blendMode,
        effects: obj.effects,
        opacity: obj.opacity,
        rotation: obj.rotation,
        visible: obj.visible,
        locked: obj.locked,
        layerId: obj.layerId,
        groupId: obj.groupId ?? null,
      };
    }
  }

  const baked = bakeRotationIntoPath(obj);
  const halfW = Math.max(0.5, obj.strokeWidth / 2);
  const cap = obj.strokeCap ?? 'round';
  const join = obj.strokeJoin ?? 'round';

  const polyline = sampleSegmentPolyline(baked.points, baked.closed, 16);
  if (polyline.length < 2) return null;

  const pieces: Polygon[] = [];
  const segCount = baked.closed ? polyline.length : polyline.length - 1;

  for (let i = 0; i < segCount; i++) {
    const a = polyline[i];
    const b = polyline[(i + 1) % polyline.length];
    const quad = buildSegmentQuad(a, b, halfW);
    if (quad) pieces.push(quad);
  }

  // Joins at corners
  if (baked.closed) {
    for (let i = 0; i < polyline.length; i++) {
      const prev = polyline[(i - 1 + polyline.length) % polyline.length];
      const curr = polyline[i];
      const next = polyline[(i + 1) % polyline.length];
      const jPoly = buildJoinPolygon(prev, curr, next, halfW, join);
      if (jPoly) pieces.push(jPoly);
    }
  } else {
    for (let i = 1; i < polyline.length - 1; i++) {
      const jPoly = buildJoinPolygon(polyline[i - 1], polyline[i], polyline[i + 1], halfW, join);
      if (jPoly) pieces.push(jPoly);
    }
    // Start & end caps
    const p0 = polyline[0];
    const p1 = polyline[1];
    const d0Len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
    const capStart = buildCapPolygon(p0, -(p1[0] - p0[0]) / d0Len, -(p1[1] - p0[1]) / d0Len, halfW, cap);
    if (capStart) pieces.push(capStart);

    const pN = polyline[polyline.length - 1];
    const pPrev = polyline[polyline.length - 2];
    const dNLen = Math.hypot(pN[0] - pPrev[0], pN[1] - pPrev[1]) || 1;
    const capEnd = buildCapPolygon(pN, (pN[0] - pPrev[0]) / dNLen, (pN[1] - pPrev[1]) / dNLen, halfW, cap);
    if (capEnd) pieces.push(capEnd);
  }

  if (pieces.length === 0) return null;
  let unioned: Polygon[] = [pieces[0]];
  for (let i = 1; i < pieces.length; i++) {
    unioned = polygonClipping.union(unioned[0], ...unioned.slice(1), pieces[i]);
  }
  if (unioned.length === 0) return null;

  // Pick largest resulting polygon
  const bestPoly = unioned.reduce((a, b) => (ringAreaAbs(b[0]) > ringAreaAbs(a[0]) ? b : a));
  const outer = cleanRingToAnchors(bestPoly[0]);
  if (outer.length < 3) return null;
  const holes = bestPoly
    .slice(1)
    .map(cleanRingToAnchors)
    .filter((h) => h.length >= 3);

  return {
    id: uid('outline'),
    type: 'path',
    name: `${obj.name} (Outline Stroke)`,
    points: outer,
    holes: holes.length > 0 ? holes : undefined,
    fillRule: holes.length > 0 ? 'evenodd' : undefined,
    closed: true,
    fill: obj.stroke,
    gradient: null,
    stroke: null,
    strokeWidth: 0,
    blendMode: obj.blendMode,
    effects: obj.effects,
    opacity: obj.opacity,
    rotation: 0,
    visible: obj.visible,
    locked: obj.locked,
    layerId: obj.layerId,
    groupId: obj.groupId ?? null,
  };
}

/**
 * Expand Appearance:
 * - Detaches Blend groups (turning live blend steps into standalone editable objects)
 * - Materializes Drop Shadow effects as actual shadow objects underneath
 * - Outlines strokes on fill+stroke or stroke-only objects
 * - Converts primitives into editable Bezier paths
 */
export function expandAppearance(
  objects: VectorObject[],
  selectedIds: string[]
): { objects: VectorObject[]; newSelectedIds: string[] } {
  const expandedBlendIds = new Set(
    objects
      .filter((o) => selectedIds.includes(o.id) && o.blendMeta)
      .map((o) => o.blendMeta!.blendId)
  );
  const expandedLivePaintIds = new Set(
    objects
      .filter((o) => selectedIds.includes(o.id) && o.livePaintMeta)
      .map((o) => o.livePaintMeta!.groupId)
  );

  // Expand non-destructive Compound Shapes first if present in selection
  const csRes = expandCompoundShape(objects, selectedIds);
  const workingObjects = csRes.objects;
  const workingSelected = new Set(csRes.newSelectedIds);

  const nextObjects: VectorObject[] = [];
  const newSelectedIds: string[] = [];
  let changed = csRes.objects !== objects;

  const expandSingleObject = (rawObj: VectorObject) => {
    // 1. Live Repeater expansion -> recurse on generated instances
    if (rawObj.effects?.repeater?.enabled) {
      const repInstances = generateRepeaterInstances(rawObj, rawObj.effects.repeater);
      if (repInstances.length > 0) {
        const repGrp = uid('repexp');
        for (const inst of repInstances) {
          expandSingleObject({ ...inst, groupId: repGrp });
        }
        return;
      }
    }

    // 2. 3D Extrude & Bevel expansion
    if (rawObj.effects?.extrude3d?.enabled && rawObj.type !== 'text') {
      const faces = generate3DExtrudePaths(rawObj, rawObj.effects.extrude3d);
      if (faces.length > 0) {
        for (const f of faces) {
          nextObjects.push(f);
          newSelectedIds.push(f.id);
        }
        return;
      }
    }

    const cleanBase: VectorObject = {
      ...rawObj,
      blendMeta: null,
      livePaintMeta: null,
      envelope: null,
      compoundShape: null,
    };

    // Materialize Drop Shadow if present
    if (cleanBase.effects?.dropShadow?.enabled && cleanBase.type !== 'text') {
      const ds = cleanBase.effects.dropShadow;
      const shadowPath = bakeRotationIntoPath({
        ...cleanBase,
        id: uid('shadow'),
        name: `${cleanBase.name} Shadow`,
        fill: ds.color,
        gradient: null,
        freeformGradient: null,
        gradientMesh: null,
        stroke: null,
        strokeWidth: 0,
        appearance: null,
        widthProfile: undefined,
        brushMeta: null,
        opacity: clamp(ds.opacity * cleanBase.opacity, 0.05, 1),
        effects: undefined,
      });
      const shiftedShadow: VectorPath = {
        ...shadowPath,
        points: shadowPath.points.map((p) => ({ ...p, x: round2(p.x + ds.dx), y: round2(p.y + ds.dy) })),
        holes: shadowPath.holes?.map((h) =>
          h.map((p) => ({ ...p, x: round2(p.x + ds.dx), y: round2(p.y + ds.dy) }))
        ),
      };
      nextObjects.push(shiftedShadow);
      newSelectedIds.push(shiftedShadow.id);
    }

    if (cleanBase.type === 'text') {
      const withoutFx: VectorObject = { ...cleanBase, effects: undefined };
      nextObjects.push(withoutFx);
      newSelectedIds.push(withoutFx.id);
      return;
    }

    // Apply live geometry effects (liveOffsetPath / roughen / zigzag) before expanding fills & strokes
    const geomBase: VectorObject = hasGeometryDistortionEffects(cleanBase)
      ? {
          ...applyLiveGeometryEffects(cleanBase),
          effects: undefined,
        }
      : cleanBase;

    // Gradient Mesh expansion
    if (geomBase.gradientMesh) {
      const meshParts = expandGradientMeshToPaths({ ...geomBase, effects: undefined });
      for (const mp of meshParts) {
        nextObjects.push(mp);
        if (!mp.isClipMask) newSelectedIds.push(mp.id);
      }
      if (geomBase.stroke && geomBase.strokeWidth > 0) {
        const outlined = outlineStroke({ ...geomBase, effects: undefined, gradientMesh: null });
        if (outlined) {
          nextObjects.push(outlined);
          newSelectedIds.push(outlined.id);
        }
      }
      return;
    }

    // Brush stroke expansion
    if (geomBase.brushMeta) {
      const hasFill = Boolean(geomBase.fill || geomBase.gradient);
      const brushShapes = generateBrushShapes(geomBase);
      const expGroupId =
        hasFill || brushShapes.length > 1 ? uid('bexp') : geomBase.groupId ?? null;

      if (hasFill) {
        const fillPath = convertObjectToPath({
          ...geomBase,
          effects: undefined,
          brushMeta: null,
          widthProfile: undefined,
          stroke: null,
          strokeWidth: 0,
          groupId: expGroupId,
        });
        nextObjects.push(fillPath);
        newSelectedIds.push(fillPath.id);
      }
      for (const bShape of brushShapes) {
        const withGrp: VectorPath = { ...bShape, groupId: expGroupId };
        nextObjects.push(withGrp);
        newSelectedIds.push(withGrp.id);
      }
      return;
    }

    // Multi-fill & multi-stroke Appearance Engine expansion
    const app = getEffectiveAppearance(geomBase);
    const visibleFills = app.fills.filter(
      (f) => f.visible && (f.fill || f.gradient || f.freeformGradient?.enabled || f.patternId)
    );
    const visibleStrokes = app.strokes.filter(
      (s) => s.visible && (s.stroke || s.strokeGradient) && s.strokeWidth > 0
    );
    const totalLayers = visibleFills.length + visibleStrokes.length;
    const groupId = totalLayers > 1 ? uid('expgrp') : geomBase.groupId ?? null;

    if (visibleFills.length === 0 && visibleStrokes.length === 0) {
      const plain = convertObjectToPath({
        ...geomBase,
        effects: undefined,
        appearance: null,
        groupId,
      });
      nextObjects.push(plain);
      newSelectedIds.push(plain.id);
      return;
    }

    visibleFills.forEach((fl, fIdx) => {
      if (fl.freeformGradient?.enabled && fl.freeformGradient.points.length > 0) {
        const clipId = uid('ffclip');
        const maskObj = convertObjectToPath({
          ...geomBase,
          id: uid('ffmask'),
          name: `${geomBase.name} Freeform Clip`,
          fill: null,
          gradient: null,
          stroke: null,
          strokeWidth: 0,
          clipGroupId: clipId,
          isClipMask: true,
          groupId,
          effects: undefined,
          appearance: null,
        });
        nextObjects.push(maskObj);
        const patches = generateFreeformGradientPatches(geomBase, fl.freeformGradient, 8);
        patches.forEach((p, pIdx) => {
          const patchPath: VectorPath = {
            id: uid('ffp'),
            type: 'path',
            name: `${geomBase.name} Freeform ${pIdx + 1}`,
            points: p.points,
            closed: true,
            fill: p.fill,
            stroke: null,
            strokeWidth: 0,
            opacity: (fl.opacity ?? 1) * geomBase.opacity,
            rotation: 0,
            visible: true,
            locked: false,
            layerId: geomBase.layerId,
            groupId,
            clipGroupId: clipId,
          };
          nextObjects.push(patchPath);
          newSelectedIds.push(patchPath.id);
        });
        return;
      }

      const fillPath = convertObjectToPath({
        ...geomBase,
        id: fIdx === 0 ? geomBase.id : uid('fill'),
        name: visibleFills.length > 1 ? `${geomBase.name} Fill ${fIdx + 1}` : geomBase.name,
        fill: fl.fill,
        gradient: fl.gradient ?? null,
        patternId: fl.patternId ?? null,
        freeformGradient: null,
        stroke: null,
        strokeGradient: null,
        strokeWidth: 0,
        appearance: null,
        effects: undefined,
        widthProfile: undefined,
        opacity: clamp((fl.opacity ?? 1) * geomBase.opacity, 0, 1),
        blendMode: fl.blendMode ?? geomBase.blendMode,
        groupId,
      });
      nextObjects.push(fillPath);
      newSelectedIds.push(fillPath.id);
    });

    visibleStrokes.forEach((st, sIdx) => {
      const strokeAlign = st.strokeAlign ?? 'center';
      const strokeBase: VectorObject = {
        ...geomBase,
        fill: null,
        gradient: null,
        stroke: st.stroke ?? st.strokeGradient?.stops[0]?.color ?? '#111827',
        strokeGradient: st.strokeGradient ?? null,
        strokeWidth: strokeAlign === 'center' ? st.strokeWidth : st.strokeWidth * 2,
        strokeDash: st.strokeDash ?? 'solid',
        strokeCap: st.strokeCap ?? 'round',
        strokeJoin: st.strokeJoin ?? 'round',
        appearance: null,
        effects: undefined,
        opacity: clamp((st.opacity ?? 1) * geomBase.opacity, 0, 1),
        blendMode: st.blendMode ?? geomBase.blendMode,
        groupId,
      };
      let outlined = outlineStroke(strokeBase);
      if (outlined && strokeAlign !== 'center') {
        const bodyPoly = flattenObjectToPolygon(geomBase);
        const strokePoly = flattenObjectToPolygon(outlined);
        if (bodyPoly.length > 0 && strokePoly.length > 0) {
          const clipped =
            strokeAlign === 'inside'
              ? polygonClipping.intersection(strokePoly, bodyPoly)
              : polygonClipping.difference(strokePoly, bodyPoly);
          if (clipped.length > 0) {
            const alignedPath = polygonToVectorPath(
              clipped[0],
              outlined,
              `${geomBase.name} Stroke ${sIdx + 1}`,
              'outline'
            );
            if (alignedPath) outlined = alignedPath;
          }
        }
      }
      if (outlined) {
        const cleanedOutline: VectorPath = {
          ...outlined,
          id: visibleFills.length === 0 && sIdx === 0 ? geomBase.id : outlined.id,
          name: visibleStrokes.length > 1 ? `${geomBase.name} Stroke ${sIdx + 1}` : outlined.name,
          widthProfile: undefined,
          gradient: st.strokeGradient ?? null,
        };
        nextObjects.push(cleanedOutline);
        newSelectedIds.push(cleanedOutline.id);
      }

      // Materialize Arrowheads if configured on this stroke
      if ((st.arrowStart && st.arrowStart !== 'none') || (st.arrowEnd && st.arrowEnd !== 'none')) {
        const pathGeom = convertObjectToPath(geomBase);
        const arrows = computeObjectArrowheads(
          pathGeom,
          st.strokeWidth,
          st.arrowStart ?? 'none',
          st.arrowEnd ?? 'none',
          st.arrowScale ?? 1
        );
        arrows.forEach((arr, aIdx) => {
          const arrObj: VectorPath = {
            id: uid('arrow'),
            type: 'path',
            name: `${geomBase.name} Arrow ${aIdx + 1}`,
            points: arr.points,
            closed: arr.closed,
            fill: arr.filled ? (st.stroke ?? '#111827') : null,
            stroke: arr.filled ? null : (st.stroke ?? '#111827'),
            strokeWidth: arr.filled ? 0 : st.strokeWidth,
            strokeCap: 'round',
            strokeJoin: 'round',
            opacity: clamp((st.opacity ?? 1) * geomBase.opacity, 0, 1),
            rotation: 0,
            visible: true,
            locked: false,
            layerId: geomBase.layerId,
            groupId,
          };
          nextObjects.push(arrObj);
          newSelectedIds.push(arrObj.id);
        });
      }
    });
  };

  for (const obj of workingObjects) {
    const isBlendTarget = obj.blendMeta && expandedBlendIds.has(obj.blendMeta.blendId);
    const isLivePaintTarget =
      obj.livePaintMeta && expandedLivePaintIds.has(obj.livePaintMeta.groupId);
    const isTarget =
      workingSelected.has(obj.id) || Boolean(isBlendTarget) || Boolean(isLivePaintTarget);

    if (!isTarget) {
      nextObjects.push(obj);
      continue;
    }

    changed = true;

    if (isLivePaintTarget) {
      const detached: VectorObject = {
        ...obj,
        livePaintMeta: null,
      };
      nextObjects.push(detached);
      newSelectedIds.push(detached.id);
      continue;
    }

    expandSingleObject(obj);
  }

  return changed ? { objects: nextObjects, newSelectedIds } : { objects, newSelectedIds: selectedIds };
}

function boundingBoxesOverlap(a: BoundingBox, b: BoundingBox, pad = 2): boolean {
  return (
    a.x <= b.x + b.width + pad &&
    a.x + a.width + pad >= b.x &&
    a.y <= b.y + b.height + pad &&
    a.y + a.height + pad >= b.y
  );
}

function getPolylineBounds(pts: Array<{ x: number; y: number }>): BoundingBox {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return {
    x: minX,
    y: minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  };
}

function segmentIntersection(
  a1: { x: number; y: number },
  a2: { x: number; y: number },
  b1: { x: number; y: number },
  b2: { x: number; y: number }
): { x: number; y: number; t: number } | null {
  const rX = a2.x - a1.x;
  const rY = a2.y - a1.y;
  const sX = b2.x - b1.x;
  const sY = b2.y - b1.y;
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-6) return null;
  const uPx = b1.x - a1.x;
  const uPy = b1.y - a1.y;
  const t = (uPx * sY - uPy * sX) / denom;
  const u = (uPx * rY - uPy * rX) / denom;
  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
    return { x: a1.x + t * rX, y: a1.y + t * rY, t };
  }
  return null;
}

/**
 * Knife Tool (K): Slices vector objects along a freehand or straight polyline.
 * - Closed paths/primitives are split cleanly via thin blade subtraction or half-plane decomposition.
 * - Open paths are split at exact polyline intersections.
 */
export function knifeSliceObjects(
  objects: VectorObject[],
  cutLine: Array<{ x: number; y: number }>,
  targetIds?: string[]
): { objects: VectorObject[]; newSelectedIds: string[] } {
  if (cutLine.length < 2) return { objects, newSelectedIds: [] };
  const cutBox = getPolylineBounds(cutLine);

  // Build thin blade ribbon (0.6px total thickness) along the cut line, extended slightly at endpoints
  const pStart = cutLine[0];
  const pSecond = cutLine[1];
  const d0Len = Math.hypot(pSecond.x - pStart.x, pSecond.y - pStart.y) || 1;
  const extStart = {
    x: pStart.x - ((pSecond.x - pStart.x) / d0Len) * 8,
    y: pStart.y - ((pSecond.y - pStart.y) / d0Len) * 8,
  };
  const pLast = cutLine[cutLine.length - 1];
  const pPrev = cutLine[cutLine.length - 2];
  const d1Len = Math.hypot(pLast.x - pPrev.x, pLast.y - pPrev.y) || 1;
  const extEnd = {
    x: pLast.x + ((pLast.x - pPrev.x) / d1Len) * 8,
    y: pLast.y + ((pLast.y - pPrev.y) / d1Len) * 8,
  };
  const extendedCut = [extStart, ...cutLine.slice(1, -1), extEnd];

  const bladePieces: Polygon[] = [];
  for (let i = 0; i < extendedCut.length - 1; i++) {
    const quad = buildSegmentQuad(
      [extendedCut[i].x, extendedCut[i].y],
      [extendedCut[i + 1].x, extendedCut[i + 1].y],
      0.35
    );
    if (quad) bladePieces.push(quad);
  }
  if (bladePieces.length === 0) return { objects, newSelectedIds: [] };

  let bladePoly: Polygon[] = [bladePieces[0]];
  for (let i = 1; i < bladePieces.length; i++) {
    bladePoly = polygonClipping.union(bladePoly[0], ...bladePoly.slice(1), bladePieces[i]);
  }

  const nextObjects: VectorObject[] = [];
  const createdIds: string[] = [];
  let changed = false;

  for (const obj of objects) {
    const allow = targetIds && targetIds.length > 0 ? targetIds.includes(obj.id) : true;
    if (!allow || !obj.visible || obj.locked || obj.type === 'text' || obj.type === 'image' || obj.type === 'symbol') {
      nextObjects.push(obj);
      continue;
    }

    const objBox = getObjectBounds(obj);
    if (!boundingBoxesOverlap(objBox, cutBox, 4)) {
      nextObjects.push(obj);
      continue;
    }

    // Open path intersection split
    if (obj.type === 'path' && !obj.closed) {
      const openPts = sampleSegmentPolyline(obj.points, false, 12);
      const chunks: Array<Array<{ x: number; y: number }>> = [[]];
      let didCut = false;
      for (let i = 0; i < openPts.length - 1; i++) {
        const a = { x: openPts[i][0], y: openPts[i][1] };
        const b = { x: openPts[i + 1][0], y: openPts[i + 1][1] };
        chunks[chunks.length - 1].push(a);

        const hits: Array<{ x: number; y: number; t: number }> = [];
        for (let k = 0; k < extendedCut.length - 1; k++) {
          const hit = segmentIntersection(a, b, extendedCut[k], extendedCut[k + 1]);
          if (hit) hits.push(hit);
        }
        hits.sort((h1, h2) => h1.t - h2.t);
        for (const hit of hits) {
          didCut = true;
          chunks[chunks.length - 1].push({ x: hit.x, y: hit.y });
          chunks.push([{ x: hit.x, y: hit.y }]);
        }
      }
      const lastP = openPts[openPts.length - 1];
      chunks[chunks.length - 1].push({ x: lastP[0], y: lastP[1] });

      if (didCut && chunks.length > 1) {
        changed = true;
        chunks.forEach((chunk, idx) => {
          if (chunk.length < 2) return;
          const part: VectorPath = {
            ...obj,
            id: idx === 0 ? obj.id : uid('knife'),
            name: `${obj.name} (Potong ${idx + 1})`,
            points: chunk.map((p) => ({ x: round2(p.x), y: round2(p.y) })),
            closed: false,
          };
          nextObjects.push(part);
          createdIds.push(part.id);
        });
        continue;
      }
      nextObjects.push(obj);
      continue;
    }

    // Closed shapes: subtract ultra-thin blade ribbon
    const targetPoly = flattenObjectToPolygon(obj);
    if (targetPoly.length === 0) {
      nextObjects.push(obj);
      continue;
    }

    const sliced = polygonClipping.difference(targetPoly, ...bladePoly);
    const validPolys = sliced.filter((poly) => ringAreaAbs(poly[0]) > 4);
    if (validPolys.length <= 1) {
      // Check if it actually subtracted something meaningful (e.g. a deep slit) or untouched
      const origArea = ringAreaAbs(targetPoly[0]);
      const newArea = validPolys.reduce((acc, p) => acc + ringAreaAbs(p[0]), 0);
      if (validPolys.length === 0 || Math.abs(origArea - newArea) < 1) {
        nextObjects.push(obj);
        continue;
      }
    }

    changed = true;
    validPolys.forEach((poly, idx) => {
      const part = polygonToVectorPath(
        poly,
        obj,
        validPolys.length > 1 ? `${obj.name} (Potong ${idx + 1})` : obj.name,
        'knife'
      );
      if (part) {
        nextObjects.push(part);
        createdIds.push(part.id);
      }
    });
  }

  return changed ? { objects: nextObjects, newSelectedIds: createdIds } : { objects, newSelectedIds: [] };
}

function buildBrushStamp(pt: { x: number; y: number }, radius: number, shape: 'circle' | 'square'): Polygon {
  if (shape === 'square') {
    const ring: Ring = [
      [pt.x - radius, pt.y - radius],
      [pt.x + radius, pt.y - radius],
      [pt.x + radius, pt.y + radius],
      [pt.x - radius, pt.y + radius],
      [pt.x - radius, pt.y - radius],
    ];
    return [ring];
  }
  const steps = 14;
  const ring: Ring = [];
  for (let i = 0; i <= steps; i++) {
    const a = (Math.PI * 2 * i) / steps;
    ring.push([pt.x + Math.cos(a) * radius, pt.y + Math.sin(a) * radius]);
  }
  return [ring];
}

/**
 * Eraser Tool (Shift+E): Sweeps a circular or square brush stroke across target objects,
 * subtracting the swept path via boolean difference (creating holes or splitting objects).
 */
export function eraseWithBrushStroke(
  objects: VectorObject[],
  strokePts: Array<{ x: number; y: number }>,
  radius: number,
  shape: 'circle' | 'square' = 'circle',
  targetIds?: string[]
): { objects: VectorObject[]; newSelectedIds: string[] } {
  if (strokePts.length === 0 || radius <= 0) {
    return { objects, newSelectedIds: [] };
  }

  const pieces: Polygon[] = [];
  pieces.push(buildBrushStamp(strokePts[0], radius, shape));
  for (let i = 0; i < strokePts.length - 1; i++) {
    const a = strokePts[i];
    const b = strokePts[i + 1];
    const quad = buildSegmentQuad([a.x, a.y], [b.x, b.y], radius);
    if (quad) pieces.push(quad);
    pieces.push(buildBrushStamp(b, radius, shape));
  }

  let eraserPoly: Polygon[] = [pieces[0]];
  for (let i = 1; i < pieces.length; i++) {
    eraserPoly = polygonClipping.union(eraserPoly[0], ...eraserPoly.slice(1), pieces[i]);
  }
  if (eraserPoly.length === 0) return { objects, newSelectedIds: [] };

  const eraserBox = getPointsBounds(
    strokePts.flatMap((p) => [
      { x: p.x - radius, y: p.y - radius },
      { x: p.x + radius, y: p.y + radius },
    ])
  );

  const nextObjects: VectorObject[] = [];
  const affectedIds: string[] = [];
  let changed = false;

  for (const obj of objects) {
    const allow = targetIds && targetIds.length > 0 ? targetIds.includes(obj.id) : true;
    if (!allow || !obj.visible || obj.locked || obj.type === 'text' || obj.type === 'image' || obj.type === 'symbol') {
      nextObjects.push(obj);
      continue;
    }

    const objBox = getObjectBounds(obj);
    if (!boundingBoxesOverlap(objBox, eraserBox, 2)) {
      nextObjects.push(obj);
      continue;
    }

    const targetPoly = flattenObjectToPolygon(obj);
    if (targetPoly.length === 0) {
      nextObjects.push(obj);
      continue;
    }

    // Check actual intersection before altering object
    const hitCheck = polygonClipping.intersection(targetPoly, ...eraserPoly);
    const hitArea = hitCheck.reduce((acc, p) => acc + ringAreaAbs(p[0]), 0);
    if (hitArea < 1) {
      nextObjects.push(obj);
      continue;
    }

    changed = true;
    const diffed = polygonClipping.difference(targetPoly, ...eraserPoly);
    const validPolys = diffed.filter((p) => ringAreaAbs(p[0]) > 4);
    validPolys.forEach((poly, idx) => {
      const part = polygonToVectorPath(
        poly,
        obj,
        validPolys.length > 1 ? `${obj.name} (${idx + 1})` : obj.name,
        'erase'
      );
      if (part) {
        nextObjects.push(part);
        affectedIds.push(part.id);
      }
    });
  }

  return changed ? { objects: nextObjects, newSelectedIds: affectedIds } : { objects, newSelectedIds: [] };
}
