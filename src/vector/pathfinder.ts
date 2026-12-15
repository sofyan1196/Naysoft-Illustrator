import polygonClipping from 'polygon-clipping';
import {
  convertObjectToPath,
  fitPolygonToCubicAnchors,
  getObjectBounds,
  round2,
  uid,
} from './geometry';
import {
  AnchorPoint,
  Artboard,
  BoundingBox,
  PathfinderOp,
  RulerGuide,
  SmartGuide,
  VectorObject,
  VectorPath,
} from './types';

type Ring = [number, number][];
type Polygon = Ring[];

function rotatePoint(x: number, y: number, cx: number, cy: number, deg: number): [number, number] {
  if (!deg) return [x, y];
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = x - cx;
  const dy = y - cy;
  return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
}

function sampleCubic(
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  p3: [number, number],
  steps: number
): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    const x = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0];
    const y = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1];
    pts.push([x, y]);
  }
  return pts;
}

function flattenRingPoints(
  pts: AnchorPoint[],
  cx: number,
  cy: number,
  rotation: number,
  curveSteps = 20
): Ring {
  if (pts.length < 2) return [];
  const ring: Ring = [[pts[0].x, pts[0].y]];
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    if (prev.handleOut || curr.handleIn) {
      const c1: [number, number] = [
        prev.x + (prev.handleOut?.dx ?? 0),
        prev.y + (prev.handleOut?.dy ?? 0),
      ];
      const c2: [number, number] = [
        curr.x + (curr.handleIn?.dx ?? 0),
        curr.y + (curr.handleIn?.dy ?? 0),
      ];
      ring.push(...sampleCubic([prev.x, prev.y], c1, c2, [curr.x, curr.y], curveSteps));
    } else {
      ring.push([curr.x, curr.y]);
    }
  }

  const last = pts[pts.length - 1];
  const first = pts[0];
  if (last.handleOut || first.handleIn) {
    const c1: [number, number] = [
      last.x + (last.handleOut?.dx ?? 0),
      last.y + (last.handleOut?.dy ?? 0),
    ];
    const c2: [number, number] = [
      first.x + (first.handleIn?.dx ?? 0),
      first.y + (first.handleIn?.dy ?? 0),
    ];
    ring.push(...sampleCubic([last.x, last.y], c1, c2, [first.x, first.y], curveSteps));
  } else {
    ring.push([first.x, first.y]);
  }

  return ring.map(([x, y]) => rotatePoint(x, y, cx, cy, rotation));
}

export function flattenObjectToRing(obj: VectorObject, curveSteps = 20): Ring {
  const pathObj = convertObjectToPath(obj);
  const bounds = getObjectBounds(obj);
  const cx = bounds.x + bounds.width / 2;
  const cy = bounds.y + bounds.height / 2;
  return flattenRingPoints(pathObj.points, cx, cy, obj.rotation, curveSteps);
}

export function flattenObjectToPolygon(obj: VectorObject, curveSteps = 20): Polygon {
  const pathObj = convertObjectToPath(obj);
  const bounds = getObjectBounds(obj);
  const cx = bounds.x + bounds.width / 2;
  const cy = bounds.y + bounds.height / 2;
  const outer = flattenRingPoints(pathObj.points, cx, cy, obj.rotation, curveSteps);
  if (outer.length < 4) return [];
  const holes = (pathObj.holes ?? [])
    .map((h) => flattenRingPoints(h, cx, cy, obj.rotation, curveSteps))
    .filter((r) => r.length >= 4);
  return [outer, ...holes];
}

function ringAbsArea(ring: Ring): number {
  if (!ring || ring.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(sum) / 2;
}

function ringToCurveAnchors(ring: Ring): AnchorPoint[] {
  if (!ring || ring.length < 3) return [];
  const first = ring[0];
  const last = ring[ring.length - 1];
  const trimmed = Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.01 ? ring.slice(0, -1) : ring;
  if (trimmed.length < 3) return [];
  return fitPolygonToCubicAnchors(
    trimmed.map(([x, y]) => ({ x, y })),
    true,
    { errorTolerance: 0.9, cornerAngleDeg: 38, maxCornerEdgePx: 24 }
  );
}

export function applyPathfinder(
  objects: VectorObject[],
  selectedIds: string[],
  op: PathfinderOp
): { objects: VectorObject[]; newSelectedIds: string[] } {
  const selected = objects.filter((o) => selectedIds.includes(o.id) && o.type !== 'text');
  if (selected.length < 2) {
    return { objects, newSelectedIds: selectedIds };
  }

  const paired = selected
    .map((obj) => ({ obj, poly: flattenObjectToPolygon(obj) }))
    .filter((p) => p.poly.length > 0 && p.poly[0].length >= 4);

  if (paired.length < 2) {
    return { objects, newSelectedIds: selectedIds };
  }

  const polys: Polygon[] = paired.map((p) => p.poly);
  const firstSelIdx = objects.findIndex((o) => selectedIds.includes(o.id));
  const newPaths: VectorPath[] = [];

  if (op === 'divide') {
    let cells: Array<{ poly: Polygon; styleRef: VectorObject }> = [];
    for (const { obj, poly } of paired.slice(0, 10)) {
      if (ringAbsArea(poly[0]) < 2) continue;
      if (cells.length === 0) {
        cells.push({ poly, styleRef: obj });
        continue;
      }
      const nextCells: Array<{ poly: Polygon; styleRef: VectorObject }> = [];
      let newRemainder: Polygon[] = [poly];
      for (const cell of cells) {
        const inter = polygonClipping.intersection(cell.poly, poly).filter((p) => ringAbsArea(p[0]) > 2);
        if (inter.length === 0) {
          nextCells.push(cell);
          continue;
        }
        for (const ip of inter) {
          nextCells.push({ poly: ip, styleRef: obj });
        }
        for (const dp of polygonClipping.difference(cell.poly, poly)) {
          if (ringAbsArea(dp[0]) > 2) nextCells.push({ poly: dp, styleRef: cell.styleRef });
        }
        const nextRem: Polygon[] = [];
        for (const rem of newRemainder) {
          for (const dn of polygonClipping.difference(rem, cell.poly)) {
            if (ringAbsArea(dn[0]) > 2) nextRem.push(dn);
          }
        }
        newRemainder = nextRem;
      }
      for (const rem of newRemainder) {
        if (ringAbsArea(rem[0]) > 2) nextCells.push({ poly: rem, styleRef: obj });
      }
      cells = nextCells;
    }

    for (let i = 0; i < cells.length; i++) {
      const { poly, styleRef } = cells[i];
      const cleaned = ringToCurveAnchors(poly[0]);
      if (cleaned.length < 3) continue;
      const holes = poly.slice(1).map(ringToCurveAnchors).filter((h) => h.length >= 3);
      newPaths.push({
        id: uid('pf'),
        type: 'path',
        name: `${styleRef.name} (divide ${i + 1})`,
        points: cleaned,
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
      });
    }
  } else {
    let result: Polygon[] = [];
    const [firstPoly, ...restPolys] = polys;

    if (op === 'unite') {
      result = polygonClipping.union(firstPoly, ...restPolys);
    } else if (op === 'minus') {
      result = polygonClipping.difference(firstPoly, ...restPolys);
    } else if (op === 'minusBack') {
      const backPoly = polys[polys.length - 1];
      const earlierPolys = polys.slice(0, -1);
      result = polygonClipping.difference(backPoly, ...earlierPolys);
    } else if (op === 'intersect') {
      result = restPolys.reduce<Polygon[]>(
        (acc, poly) => (acc.length > 0 ? polygonClipping.intersection(acc[0], poly) : []),
        [firstPoly]
      );
    } else if (op === 'exclude') {
      result = polygonClipping.xor(firstPoly, ...restPolys);
    }

    const styleRef =
      op === 'minus'
        ? selected[0]
        : op === 'minusBack'
        ? selected[selected.length - 1]
        : selected[selected.length - 1];

    for (let i = 0; i < result.length; i++) {
      const outerRing = result[i][0];
      if (!outerRing || outerRing.length < 3) continue;
      const cleaned = ringToCurveAnchors(outerRing);
      if (cleaned.length < 3) continue;

      const holes: AnchorPoint[][] = result[i]
        .slice(1)
        .map(ringToCurveAnchors)
        .filter((h) => h.length >= 3);

      newPaths.push({
        id: uid('pf'),
        type: 'path',
        name: `${styleRef.name} (${op})`,
        points: cleaned,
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
      });
    }
  }

  const remaining = objects.filter((o) => !selectedIds.includes(o.id));
  const insertAt = Math.min(remaining.length, Math.max(0, firstSelIdx));
  const nextObjects = [
    ...remaining.slice(0, insertAt),
    ...newPaths,
    ...remaining.slice(insertAt),
  ];

  return {
    objects: nextObjects,
    newSelectedIds: newPaths.map((p) => p.id),
  };
}

/**
 * Ramer-Douglas-Peucker simplification + smooth Catmull-Rom Bezier fitting
 * for the Illustrator-style Pencil Tool.
 */
function perpendicularDist(
  p: { x: number; y: number },
  a: { x: number; y: number },
  b: { x: number; y: number }
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const num = Math.abs(dy * p.x - dx * p.y + b.x * a.y - b.y * a.x);
  return num / Math.sqrt(lenSq);
}

function rdpSimplify(pts: Array<{ x: number; y: number }>, eps: number): Array<{ x: number; y: number }> {
  if (pts.length <= 2) return pts;
  let maxDist = 0;
  let maxIdx = 0;
  const end = pts.length - 1;
  for (let i = 1; i < end; i++) {
    const d = perpendicularDist(pts[i], pts[0], pts[end]);
    if (d > maxDist) {
      maxDist = d;
      maxIdx = i;
    }
  }
  if (maxDist > eps) {
    const left = rdpSimplify(pts.slice(0, maxIdx + 1), eps);
    const right = rdpSimplify(pts.slice(maxIdx), eps);
    return [...left.slice(0, -1), ...right];
  }
  return [pts[0], pts[end]];
}

export function simplifyAndSmoothPoints(
  rawPoints: Array<{ x: number; y: number }>,
  tolerance = 4
): AnchorPoint[] {
  if (rawPoints.length < 2) return rawPoints.map((p) => ({ x: round2(p.x), y: round2(p.y) }));
  const simplified = rdpSimplify(rawPoints, tolerance);
  if (simplified.length <= 2) {
    return simplified.map((p) => ({ x: round2(p.x), y: round2(p.y) }));
  }

  const tension = 0.22;
  return simplified.map((pt, i) => {
    const prev = simplified[Math.max(0, i - 1)];
    const next = simplified[Math.min(simplified.length - 1, i + 1)];
    const tx = (next.x - prev.x) * tension;
    const ty = (next.y - prev.y) * tension;
    const anchor: AnchorPoint = {
      x: round2(pt.x),
      y: round2(pt.y),
      smooth: i > 0 && i < simplified.length - 1,
    };
    if (i > 0) {
      anchor.handleIn = { dx: round2(-tx), dy: round2(-ty) };
    }
    if (i < simplified.length - 1) {
      anchor.handleOut = { dx: round2(tx), dy: round2(ty) };
    }
    return anchor;
  });
}

/**
 * Computes Illustrator-style magenta Smart Guides & snap offsets while dragging objects.
 */
export function computeSmartGuides(
  movingBounds: BoundingBox,
  otherObjects: VectorObject[],
  artboard: Artboard,
  threshold = 5,
  rulerGuides: RulerGuide[] = []
): { dx: number; dy: number; guides: SmartGuide[] } {
  const mLeft = movingBounds.x;
  const mCx = movingBounds.x + movingBounds.width / 2;
  const mRight = movingBounds.x + movingBounds.width;
  const mTop = movingBounds.y;
  const mCy = movingBounds.y + movingBounds.height / 2;
  const mBottom = movingBounds.y + movingBounds.height;

  const targetX: Array<{ val: number; minY: number; maxY: number }> = [
    { val: 0, minY: 0, maxY: artboard.height },
    { val: artboard.width / 2, minY: 0, maxY: artboard.height },
    { val: artboard.width, minY: 0, maxY: artboard.height },
  ];
  const targetY: Array<{ val: number; minX: number; maxX: number }> = [
    { val: 0, minX: 0, maxX: artboard.width },
    { val: artboard.height / 2, minX: 0, maxX: artboard.width },
    { val: artboard.height, minX: 0, maxX: artboard.width },
  ];

  for (const rg of rulerGuides) {
    if (rg.orientation === 'vertical') {
      targetX.push({ val: rg.pos, minY: 0, maxY: artboard.height });
    } else {
      targetY.push({ val: rg.pos, minX: 0, maxX: artboard.width });
    }
  }

  for (const o of otherObjects) {
    if (!o.visible) continue;
    const b = getObjectBounds(o);
    targetX.push(
      { val: b.x, minY: b.y, maxY: b.y + b.height },
      { val: b.x + b.width / 2, minY: b.y, maxY: b.y + b.height },
      { val: b.x + b.width, minY: b.y, maxY: b.y + b.height }
    );
    targetY.push(
      { val: b.y, minX: b.x, maxX: b.x + b.width },
      { val: b.y + b.height / 2, minX: b.x, maxX: b.x + b.width },
      { val: b.y + b.height, minX: b.x, maxX: b.x + b.width }
    );
  }

  let bestDx = 0;
  let bestDistX = threshold + 1;
  let guideX: SmartGuide | null = null;

  for (const mVal of [mLeft, mCx, mRight]) {
    for (const t of targetX) {
      const dist = Math.abs(t.val - mVal);
      if (dist < bestDistX) {
        bestDistX = dist;
        bestDx = t.val - mVal;
        guideX = {
          orientation: 'vertical',
          pos: t.val,
          start: Math.min(mTop, t.minY) - 16,
          end: Math.max(mBottom, t.maxY) + 16,
        };
      }
    }
  }

  let bestDy = 0;
  let bestDistY = threshold + 1;
  let guideY: SmartGuide | null = null;

  for (const mVal of [mTop, mCy, mBottom]) {
    for (const t of targetY) {
      const dist = Math.abs(t.val - mVal);
      if (dist < bestDistY) {
        bestDistY = dist;
        bestDy = t.val - mVal;
        guideY = {
          orientation: 'horizontal',
          pos: t.val,
          start: Math.min(mLeft, t.minX) - 16,
          end: Math.max(mRight, t.maxX) + 16,
        };
      }
    }
  }

  const guides: SmartGuide[] = [];
  if (bestDistX <= threshold && guideX) guides.push(guideX);
  if (bestDistY <= threshold && guideY) guides.push(guideY);

  return {
    dx: bestDistX <= threshold ? bestDx : 0,
    dy: bestDistY <= threshold ? bestDy : 0,
    guides,
  };
}
