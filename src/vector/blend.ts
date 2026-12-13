import {
  clamp,
  convertObjectToPath,
  getObjectBounds,
  hexToRgb01,
  rgb01ToHex,
  round2,
  uid,
} from './geometry';
import { flattenObjectToPolygon } from './pathfinder';
import { AnchorPoint, BlendMeta, VectorObject, VectorPath } from './types';

export interface BlendOptions {
  mode: 'steps' | 'distance' | 'smooth';
  steps: number;
  distancePx?: number;
  reverse?: boolean;
}

function interpolateHex(hexA: string, hexB: string, t: number): string {
  const [r1, g1, b1] = hexToRgb01(hexA);
  const [r2, g2, b2] = hexToRgb01(hexB);
  return rgb01ToHex(
    r1 + (r2 - r1) * t,
    g1 + (g2 - g1) * t,
    b1 + (b2 - b1) * t
  );
}

function resampleClosedRing(ring: Array<[number, number]>, targetCount: number): AnchorPoint[] {
  if (ring.length < 3) return [];
  // Drop duplicate closing point if present
  const pts =
    ring.length > 1 && Math.hypot(ring[0][0] - ring[ring.length - 1][0], ring[0][1] - ring[ring.length - 1][1]) < 0.01
      ? ring.slice(0, -1)
      : [...ring];

  // Rotate starting index to top-most (min y, then min x) so morphs stay untwisted
  let topIdx = 0;
  for (let i = 1; i < pts.length; i++) {
    if (pts[i][1] < pts[topIdx][1] - 0.5 || (Math.abs(pts[i][1] - pts[topIdx][1]) <= 0.5 && pts[i][0] < pts[topIdx][0])) {
      topIdx = i;
    }
  }
  const ordered = [...pts.slice(topIdx), ...pts.slice(0, topIdx)];

  // Ensure clockwise orientation in screen coordinates for consistent morphing
  let signed = 0;
  for (let i = 0; i < ordered.length; i++) {
    const a = ordered[i];
    const b = ordered[(i + 1) % ordered.length];
    signed += a[0] * b[1] - b[0] * a[1];
  }
  const oriented = signed >= 0 ? ordered : [ordered[0], ...ordered.slice(1).reverse()];

  // Compute cumulative perimeter lengths
  const segLens: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < oriented.length; i++) {
    const a = oriented[i];
    const b = oriented[(i + 1) % oriented.length];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segLens.push(d);
    totalLen += d;
  }
  if (totalLen < 0.01) {
    return Array.from({ length: targetCount }, () => ({ x: ordered[0][0], y: ordered[0][1] }));
  }

  const out: AnchorPoint[] = [];
  let segIdx = 0;
  let segAccum = 0;
  for (let k = 0; k < targetCount; k++) {
    const targetDist = (totalLen * k) / targetCount;
    while (segIdx < oriented.length - 1 && segAccum + segLens[segIdx] < targetDist) {
      segAccum += segLens[segIdx];
      segIdx++;
    }
    const a = oriented[segIdx];
    const b = oriented[(segIdx + 1) % oriented.length];
    const segLen = segLens[segIdx] || 1;
    const localT = clamp((targetDist - segAccum) / segLen, 0, 1);
    out.push({
      x: a[0] + (b[0] - a[0]) * localT,
      y: a[1] + (b[1] - a[1]) * localT,
    });
  }
  return out;
}

function resolveStepCount(startObj: VectorObject, endObj: VectorObject, meta: BlendOptions): number {
  if (meta.mode === 'steps') {
    return clamp(Math.round(meta.steps), 1, 100);
  }
  const b1 = getObjectBounds(startObj);
  const b2 = getObjectBounds(endObj);
  const c1x = b1.x + b1.width / 2;
  const c1y = b1.y + b1.height / 2;
  const c2x = b2.x + b2.width / 2;
  const c2y = b2.y + b2.height / 2;
  const dist = Math.hypot(c2x - c1x, c2y - c1y);

  if (meta.mode === 'distance') {
    const spacing = Math.max(4, meta.distancePx ?? 24);
    return clamp(Math.max(1, Math.floor(dist / spacing) - 1), 1, 100);
  }

  // Smooth Color: adapt step count based on RGB color distance & spatial distance
  const col1 = startObj.fill ?? startObj.stroke ?? '#000000';
  const col2 = endObj.fill ?? endObj.stroke ?? '#000000';
  const [r1, g1, bl1] = hexToRgb01(col1);
  const [r2, g2, bl2] = hexToRgb01(col2);
  const colorDelta = Math.max(Math.abs(r2 - r1), Math.abs(g2 - g1), Math.abs(bl2 - bl1)) * 255;
  return clamp(Math.round(Math.max(colorDelta / 6, dist / 14, 8)), 6, 48);
}

function buildBlendStepObjects(
  startObj: VectorObject,
  endObj: VectorObject,
  blendId: string,
  opts: BlendOptions
): VectorPath[] {
  const count = resolveStepCount(startObj, endObj, opts);
  const fromObj = opts.reverse ? endObj : startObj;
  const toObj = opts.reverse ? startObj : endObj;

  const isOpen =
    fromObj.type === 'path' &&
    !fromObj.closed &&
    toObj.type === 'path' &&
    !toObj.closed;

  let startPts: AnchorPoint[] = [];
  let endPts: AnchorPoint[] = [];

  if (isOpen) {
    const sampleCount = 24;
    const resampleOpen = (pts: AnchorPoint[]): AnchorPoint[] => {
      if (pts.length < 2) return pts;
      const lens: number[] = [];
      let total = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const d = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
        lens.push(d);
        total += d;
      }
      if (total < 0.01) return Array.from({ length: sampleCount }, () => ({ x: pts[0].x, y: pts[0].y }));
      const out: AnchorPoint[] = [];
      let idx = 0;
      let acc = 0;
      for (let k = 0; k < sampleCount; k++) {
        const td = (total * k) / (sampleCount - 1);
        while (idx < lens.length - 1 && acc + lens[idx] < td) {
          acc += lens[idx];
          idx++;
        }
        const t = clamp((td - acc) / (lens[idx] || 1), 0, 1);
        out.push({
          x: pts[idx].x + (pts[idx + 1].x - pts[idx].x) * t,
          y: pts[idx].y + (pts[idx + 1].y - pts[idx].y) * t,
        });
      }
      return out;
    };
    startPts = resampleOpen(fromObj.points);
    endPts = resampleOpen(toObj.points);
  } else {
    const polyA = flattenObjectToPolygon(fromObj, 14);
    const polyB = flattenObjectToPolygon(toObj, 14);
    const ringCount = 48;
    if (polyA.length > 0 && polyB.length > 0) {
      startPts = resampleClosedRing(polyA[0], ringCount);
      endPts = resampleClosedRing(polyB[0], ringCount);
    } else {
      startPts = convertObjectToPath(fromObj).points;
      endPts = convertObjectToPath(toObj).points;
    }
  }

  const len = Math.min(startPts.length, endPts.length);
  if (len < 2) return [];

  const stepsOut: VectorPath[] = [];
  for (let i = 1; i <= count; i++) {
    const t = i / (count + 1);
    const morphedPts: AnchorPoint[] = [];
    for (let p = 0; p < len; p++) {
      morphedPts.push({
        x: round2(startPts[p].x + (endPts[p].x - startPts[p].x) * t),
        y: round2(startPts[p].y + (endPts[p].y - startPts[p].y) * t),
      });
    }

    const fillColor =
      fromObj.fill && toObj.fill
        ? interpolateHex(fromObj.fill, toObj.fill, t)
        : fromObj.fill ?? toObj.fill ?? null;

    const strokeColor =
      fromObj.stroke && toObj.stroke
        ? interpolateHex(fromObj.stroke, toObj.stroke, t)
        : fromObj.stroke ?? toObj.stroke ?? null;

    const strokeWidth = round2(
      fromObj.strokeWidth + (toObj.strokeWidth - fromObj.strokeWidth) * t
    );

    const opacity = round2(fromObj.opacity + (toObj.opacity - fromObj.opacity) * t);

    stepsOut.push({
      id: `blend_${blendId}_step_${i}`,
      type: 'path',
      name: `Blend Step ${i}`,
      points: morphedPts,
      closed: !isOpen,
      fill: fillColor,
      gradient: null,
      stroke: strokeColor,
      strokeWidth,
      strokeCap: fromObj.strokeCap,
      strokeJoin: fromObj.strokeJoin,
      blendMode: fromObj.blendMode,
      opacity,
      rotation: 0,
      visible: fromObj.visible && toObj.visible,
      locked: false,
      layerId: fromObj.layerId,
      blendMeta: {
        blendId,
        role: 'step',
        mode: opts.mode,
        steps: opts.steps,
        distancePx: opts.distancePx,
        stepIndex: i,
        reverse: opts.reverse,
      },
    });
  }

  return stepsOut;
}

/**
 * Creates a live Blend between 2 selected objects (Specified Steps / Specified Distance / Smooth Color).
 */
export function createBlendGroup(
  objects: VectorObject[],
  selectedIds: string[],
  options: BlendOptions = { mode: 'steps', steps: 5 }
): { objects: VectorObject[]; newSelectedIds: string[]; blendId: string | null } {
  const candidates = objects.filter(
    (o) => selectedIds.includes(o.id) && o.type !== 'text' && o.blendMeta?.role !== 'step'
  );
  if (candidates.length < 2) {
    return { objects, newSelectedIds: selectedIds, blendId: null };
  }

  const startObj = candidates[0];
  const endObj = candidates[candidates.length - 1];
  const blendId = uid('bl');

  const metaStart: BlendMeta = {
    blendId,
    role: 'start',
    mode: options.mode,
    steps: options.steps,
    distancePx: options.distancePx,
    reverse: options.reverse,
  };
  const metaEnd: BlendMeta = {
    ...metaStart,
    role: 'end',
  };

  const taggedStart: VectorObject = { ...startObj, blendMeta: metaStart };
  const taggedEnd: VectorObject = { ...endObj, blendMeta: metaEnd };
  const steps = buildBlendStepObjects(taggedStart, taggedEnd, blendId, options);

  const nextObjects: VectorObject[] = [];
  for (const obj of objects) {
    if (obj.id === startObj.id) {
      nextObjects.push(taggedStart);
    } else if (obj.id === endObj.id) {
      nextObjects.push(...steps, taggedEnd);
    } else if (obj.blendMeta?.blendId === blendId && obj.blendMeta.role === 'step') {
      continue;
    } else {
      nextObjects.push(obj);
    }
  }

  return {
    objects: nextObjects,
    newSelectedIds: [taggedStart.id, taggedEnd.id],
    blendId,
  };
}

/**
 * Live Recompute: Keeps Blend steps synchronized whenever start or end objects
 * are moved, scaled, rotated, or restyled. Safe & fast no-op when no blends exist.
 */
export function recomputeBlends(objects: VectorObject[]): VectorObject[] {
  const hasBlend = objects.some((o) => Boolean(o.blendMeta));
  if (!hasBlend) return objects;

  const startMap = new Map<string, VectorObject>();
  const endMap = new Map<string, VectorObject>();

  for (const o of objects) {
    if (!o.blendMeta) continue;
    if (o.blendMeta.role === 'start') startMap.set(o.blendMeta.blendId, o);
    if (o.blendMeta.role === 'end') endMap.set(o.blendMeta.blendId, o);
  }

  const next: VectorObject[] = [];
  const emittedSteps = new Set<string>();

  for (const o of objects) {
    const bm = o.blendMeta;
    if (!bm) {
      next.push(o);
      continue;
    }

    const startObj = startMap.get(bm.blendId);
    const endObj = endMap.get(bm.blendId);

    // If either endpoint was deleted, drop orphan blend steps and untag remaining endpoint
    if (!startObj || !endObj) {
      if (bm.role === 'step') continue;
      next.push({ ...o, blendMeta: null });
      continue;
    }

    if (bm.role === 'step') {
      // Regenerated right before `end` or after `start`
      continue;
    }

    if (bm.role === 'start') {
      next.push(o);
      if (!emittedSteps.has(bm.blendId)) {
        emittedSteps.add(bm.blendId);
        const opts: BlendOptions = {
          mode: startObj.blendMeta!.mode,
          steps: startObj.blendMeta!.steps,
          distancePx: startObj.blendMeta!.distancePx,
          reverse: startObj.blendMeta!.reverse,
        };
        next.push(...buildBlendStepObjects(startObj, endObj, bm.blendId, opts));
      }
      continue;
    }

    // role === 'end'
    next.push(o);
  }

  return next;
}

export function updateBlendOptions(
  objects: VectorObject[],
  blendId: string,
  options: BlendOptions
): VectorObject[] {
  const updated = objects.map((o) =>
    o.blendMeta?.blendId === blendId && (o.blendMeta.role === 'start' || o.blendMeta.role === 'end')
      ? {
          ...o,
          blendMeta: {
            ...o.blendMeta,
            mode: options.mode,
            steps: options.steps,
            distancePx: options.distancePx,
            reverse: options.reverse,
          },
        }
      : o
  );
  return recomputeBlends(updated);
}

export function reverseBlendSpine(objects: VectorObject[], blendId: string): VectorObject[] {
  const startObj = objects.find(
    (o) => o.blendMeta?.blendId === blendId && o.blendMeta.role === 'start'
  );
  if (!startObj?.blendMeta) return objects;
  return updateBlendOptions(objects, blendId, {
    mode: startObj.blendMeta.mode,
    steps: startObj.blendMeta.steps,
    distancePx: startObj.blendMeta.distancePx,
    reverse: !startObj.blendMeta.reverse,
  });
}

export function releaseBlendGroup(
  objects: VectorObject[],
  blendId: string
): { objects: VectorObject[]; newSelectedIds: string[] } {
  const endpoints: string[] = [];
  const next = objects
    .filter((o) => !(o.blendMeta?.blendId === blendId && o.blendMeta.role === 'step'))
    .map((o) => {
      if (o.blendMeta?.blendId === blendId) {
        endpoints.push(o.id);
        return { ...o, blendMeta: null };
      }
      return o;
    });
  return { objects: next, newSelectedIds: endpoints };
}
