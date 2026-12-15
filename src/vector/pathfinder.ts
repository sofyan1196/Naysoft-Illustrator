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

  const makePathFromPoly = (poly: Polygon, styleRef: VectorObject, suffix: string, extra?: Partial<VectorPath>): VectorPath | null => {
    const outerRing = poly[0];
    if (!outerRing || outerRing.length < 3) return null;
    const cleaned = ringToCurveAnchors(outerRing);
    if (cleaned.length < 3) return null;
    const holes = poly.slice(1).map(ringToCurveAnchors).filter((h) => h.length >= 3);
    return {
      id: uid('pf'),
      type: 'path',
      name: `${styleRef.name} (${suffix})`,
      points: cleaned,
      holes: holes.length > 0 ? holes : undefined,
      fillRule: holes.length > 0 ? 'evenodd' : undefined,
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
      effects: styleRef.effects,
      opacity: styleRef.opacity,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: styleRef.layerId,
      groupId: styleRef.groupId ?? null,
      ...extra,
    };
  };

  if (op === 'divide' || op === 'outline') {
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

    if (op === 'outline') {
      // Split divided cell edges into deduplicated editable stroke segments
      const edgeSeen = new Set<string>();
      const outGroupId = uid('outlinegrp');
      let edgeIdx = 0;
      for (const { poly, styleRef } of cells) {
        const strokeColor = styleRef.fill ?? styleRef.stroke ?? '#111827';
        for (const ring of poly) {
          for (let k = 0; k < ring.length - 1; k++) {
            const a = ring[k];
            const b = ring[k + 1];
            if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.5) continue;
            const kA = `${Math.round(a[0] * 10)},${Math.round(a[1] * 10)}`;
            const kB = `${Math.round(b[0] * 10)},${Math.round(b[1] * 10)}`;
            const edgeKey = kA < kB ? `${kA}|${kB}` : `${kB}|${kA}`;
            if (edgeSeen.has(edgeKey)) continue;
            edgeSeen.add(edgeKey);
            edgeIdx += 1;
            newPaths.push({
              id: uid('pf_out'),
              type: 'path',
              name: `${styleRef.name} Outline ${edgeIdx}`,
              points: [
                { x: round2(a[0]), y: round2(a[1]) },
                { x: round2(b[0]), y: round2(b[1]) },
              ],
              closed: false,
              fill: null,
              gradient: null,
              stroke: strokeColor,
              strokeWidth: Math.max(1, styleRef.strokeWidth || 1.5),
              strokeCap: 'round',
              strokeJoin: 'round',
              opacity: styleRef.opacity,
              rotation: 0,
              visible: true,
              locked: false,
              layerId: styleRef.layerId,
              groupId: outGroupId,
            });
          }
        }
      }
    } else {
      for (let i = 0; i < cells.length; i++) {
        const { poly, styleRef } = cells[i];
        const built = makePathFromPoly(poly, styleRef, `divide ${i + 1}`);
        if (built) newPaths.push(built);
      }
    }
  } else if (op === 'trim' || op === 'merge') {
    // Each object is trimmed by all objects rendered above it in Z-order
    const trimmedPieces: Array<{ poly: Polygon; styleRef: VectorObject }> = [];
    for (let i = 0; i < paired.length; i++) {
      const cutters = paired.slice(i + 1).map((p) => p.poly);
      const resPolys =
        cutters.length > 0
          ? polygonClipping.difference(paired[i].poly, ...cutters)
          : [paired[i].poly];
      for (const rp of resPolys) {
        if (ringAbsArea(rp[0]) > 2) {
          trimmedPieces.push({ poly: rp, styleRef: paired[i].obj });
        }
      }
    }

    if (op === 'merge') {
      // Group pieces sharing the same fill color and union touching/overlapping ones
      const byFill = new Map<string, Array<{ poly: Polygon; styleRef: VectorObject }>>();
      for (const item of trimmedPieces) {
        const key = (item.styleRef.fill ?? 'NONE').toUpperCase();
        const arr = byFill.get(key) ?? [];
        arr.push(item);
        byFill.set(key, arr);
      }
      let mIdx = 0;
      for (const [, items] of byFill) {
        const refObj = items[0].styleRef;
        const unioned =
          items.length === 1
            ? [items[0].poly]
            : polygonClipping.union(items[0].poly, ...items.slice(1).map((x) => x.poly));
        for (const up of unioned) {
          if (ringAbsArea(up[0]) <= 2) continue;
          mIdx += 1;
          const built = makePathFromPoly(up, refObj, `merge ${mIdx}`, {
            stroke: null,
            strokeWidth: 0,
          });
          if (built) newPaths.push(built);
        }
      }
    } else {
      trimmedPieces.forEach(({ poly, styleRef }, idx) => {
        const built = makePathFromPoly(poly, styleRef, `trim ${idx + 1}`, {
          stroke: null,
          strokeWidth: 0,
        });
        if (built) newPaths.push(built);
      });
    }
  } else if (op === 'crop') {
    // Topmost shape crops all shapes underneath it (and removes areas hidden behind higher lower-layers)
    const topPoly = paired[paired.length - 1].poly;
    let cropIdx = 0;
    for (let i = 0; i < paired.length - 1; i++) {
      const intersected = polygonClipping.intersection(paired[i].poly, topPoly);
      for (const ip of intersected) {
        if (ringAbsArea(ip[0]) <= 2) continue;
        cropIdx += 1;
        const built = makePathFromPoly(ip, paired[i].obj, `crop ${cropIdx}`);
        if (built) newPaths.push(built);
      }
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
        : selected[selected.length - 1];

    for (let i = 0; i < result.length; i++) {
      const built = makePathFromPoly(result[i], styleRef, op);
      if (built) newPaths.push(built);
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
 * Non-destructive Compound Shape: preserves source objects inside `compoundShape`
 * so the Pathfinder operation can be switched live or expanded later.
 */
export function computeCompoundShapePath(
  sources: VectorObject[],
  op: PathfinderOp,
  existing?: Partial<VectorPath>
): VectorPath | null {
  if (sources.length < 2) return null;
  const sourceIds = sources.map((s) => s.id);
  const res = applyPathfinder(sources, sourceIds, op);
  const paths = res.objects.filter((o): o is VectorPath => o.type === 'path');
  const styleRef = existing ?? (op === 'minus' ? sources[0] : sources[sources.length - 1]);

  if (paths.length === 0) {
    // Fallback empty shell preserving sources
    const fallback = convertObjectToPath(sources[0]);
    return {
      ...fallback,
      id: existing?.id ?? uid('cs'),
      name: existing?.name ?? `Compound Shape (${op})`,
      compoundShape: { op, sources },
      rotation: 0,
    };
  }

  const primary = paths[0];
  const mergedHoles: AnchorPoint[][] = [
    ...(primary.holes ?? []),
    ...paths.slice(1).flatMap((p) => [p.points, ...(p.holes ?? [])]),
  ];

  return {
    ...primary,
    id: existing?.id ?? uid('cs'),
    name: existing?.name ?? `${sources[0].name} (Compound: ${op})`,
    holes: mergedHoles.length > 0 ? mergedHoles : undefined,
    fillRule: mergedHoles.length > 0 ? 'evenodd' : primary.fillRule,
    fill: styleRef.fill !== undefined ? styleRef.fill : primary.fill,
    gradient: styleRef.gradient !== undefined ? styleRef.gradient : primary.gradient,
    stroke: styleRef.stroke !== undefined ? styleRef.stroke : primary.stroke,
    strokeWidth: styleRef.strokeWidth !== undefined ? styleRef.strokeWidth : primary.strokeWidth,
    opacity: styleRef.opacity !== undefined ? styleRef.opacity : primary.opacity,
    layerId: styleRef.layerId ?? primary.layerId,
    groupId: styleRef.groupId ?? primary.groupId ?? null,
    compoundShape: { op, sources },
  };
}

export function createCompoundShape(
  objects: VectorObject[],
  selectedIds: string[],
  op: PathfinderOp
): { objects: VectorObject[]; newSelectedIds: string[] } {
  const selected = objects.filter((o) => selectedIds.includes(o.id) && o.type !== 'text');
  if (selected.length < 2) {
    return { objects, newSelectedIds: selectedIds };
  }
  const compound = computeCompoundShapePath(selected, op);
  if (!compound) {
    return { objects, newSelectedIds: selectedIds };
  }
  const firstIdx = objects.findIndex((o) => selectedIds.includes(o.id));
  const remaining = objects.filter((o) => !selectedIds.includes(o.id));
  const insertAt = Math.min(remaining.length, Math.max(0, firstIdx));
  return {
    objects: [...remaining.slice(0, insertAt), compound, ...remaining.slice(insertAt)],
    newSelectedIds: [compound.id],
  };
}

export function updateCompoundShapeOp(
  obj: VectorObject,
  op: PathfinderOp
): VectorObject {
  if (!obj.compoundShape || obj.type !== 'path') return obj;
  const recomputed = computeCompoundShapePath(obj.compoundShape.sources, op, obj);
  return recomputed ?? obj;
}

export function expandCompoundShape(
  objects: VectorObject[],
  selectedIds: string[]
): { objects: VectorObject[]; newSelectedIds: string[] } {
  let changed = false;
  const nextObjects: VectorObject[] = [];
  const newSelectedIds: string[] = [];

  for (const obj of objects) {
    if (selectedIds.includes(obj.id) && obj.compoundShape) {
      changed = true;
      const { op, sources } = obj.compoundShape;
      const expanded = applyPathfinder(
        sources,
        sources.map((s) => s.id),
        op
      );
      const built = expanded.objects.map((o, idx) => ({
        ...o,
        id: idx === 0 ? obj.id : uid('exp_cs'),
        layerId: obj.layerId,
        groupId: obj.groupId ?? null,
        fill: obj.fill,
        gradient: obj.gradient ?? null,
        stroke: obj.stroke,
        strokeWidth: obj.strokeWidth,
        opacity: obj.opacity,
        compoundShape: null,
      }));
      if (built.length > 0) {
        nextObjects.push(...built);
        newSelectedIds.push(...built.map((b) => b.id));
      } else {
        const plain: VectorObject = { ...obj, compoundShape: null };
        nextObjects.push(plain);
        newSelectedIds.push(plain.id);
      }
    } else {
      nextObjects.push(obj);
      if (selectedIds.includes(obj.id)) newSelectedIds.push(obj.id);
    }
  }

  return changed ? { objects: nextObjects, newSelectedIds } : { objects, newSelectedIds: selectedIds };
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
