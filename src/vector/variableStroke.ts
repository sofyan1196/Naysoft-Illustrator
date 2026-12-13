import polygonClipping from 'polygon-clipping';
import { cleanRingToAnchors, Polygon, Ring, ringAreaAbs } from './boolean';
import { clamp, convertObjectToPath, pointsToSvgPath, round2, uid } from './geometry';
import { AnchorPoint, StrokeWidthPoint, VectorObject } from './types';

export interface WidthProfilePresetDef {
  id: string;
  name: string;
  /** Relative multipliers [t, leftMult, rightMult] relative to base strokeWidth/2 */
  points: Array<{ t: number; left: number; right: number }>;
}

export const WIDTH_PROFILE_PRESETS: WidthProfilePresetDef[] = [
  {
    id: 'uniform',
    name: 'Uniform',
    points: [],
  },
  {
    id: 'taper-both',
    name: 'Ujung Runcing (Simetris)',
    points: [
      { t: 0, left: 0.1, right: 0.1 },
      { t: 0.5, left: 1.4, right: 1.4 },
      { t: 1, left: 0.1, right: 0.1 },
    ],
  },
  {
    id: 'taper-end',
    name: 'Mengecil ke Ujung',
    points: [
      { t: 0, left: 1.35, right: 1.35 },
      { t: 0.55, left: 0.9, right: 0.9 },
      { t: 1, left: 0.08, right: 0.08 },
    ],
  },
  {
    id: 'taper-start',
    name: 'Membesar ke Ujung',
    points: [
      { t: 0, left: 0.08, right: 0.08 },
      { t: 0.45, left: 0.9, right: 0.9 },
      { t: 1, left: 1.35, right: 1.35 },
    ],
  },
  {
    id: 'lens',
    name: 'Lensa Tebal',
    points: [
      { t: 0, left: 0.2, right: 0.2 },
      { t: 0.25, left: 1.0, right: 1.0 },
      { t: 0.5, left: 1.75, right: 1.75 },
      { t: 0.75, left: 1.0, right: 1.0 },
      { t: 1, left: 0.2, right: 0.2 },
    ],
  },
  {
    id: 'wave',
    name: 'Asimetris Kaligrafi',
    points: [
      { t: 0, left: 0.25, right: 0.25 },
      { t: 0.28, left: 1.65, right: 0.55 },
      { t: 0.72, left: 0.55, right: 1.65 },
      { t: 1, left: 0.25, right: 0.25 },
    ],
  },
];

export function buildWidthProfileFromPreset(
  presetId: string,
  baseStrokeWidth: number
): StrokeWidthPoint[] {
  const def = WIDTH_PROFILE_PRESETS.find((p) => p.id === presetId);
  if (!def || def.points.length === 0) return [];
  const half = Math.max(1, baseStrokeWidth / 2);
  return def.points.map((pt, idx) => ({
    id: `wp_${presetId}_${idx}`,
    t: pt.t,
    widthLeft: round2(half * pt.left),
    widthRight: round2(half * pt.right),
  }));
}

export interface SampledSpinePoint {
  x: number;
  y: number;
  tx: number;
  ty: number;
  nx: number;
  ny: number;
  t: number;
}

export function samplePathWithArcLength(
  pts: AnchorPoint[],
  closed: boolean,
  curveSteps = 20
): SampledSpinePoint[] {
  if (pts.length < 2) return [];
  const raw: Array<{ x: number; y: number }> = [{ x: pts[0].x, y: pts[0].y }];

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
        raw.push({
          x: u * u * u * p0x + 3 * u * u * t * p1x + 3 * u * t * t * p2x + t * t * t * p3x,
          y: u * u * u * p0y + 3 * u * u * t * p1y + 3 * u * t * t * p2y + t * t * t * p3y,
        });
      }
    } else {
      // Subdivide straight segments for smooth width transitions
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      const subSteps = Math.max(2, Math.min(24, Math.ceil(dist / 12)));
      for (let i = 1; i <= subSteps; i++) {
        const t = i / subSteps;
        raw.push({
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
        });
      }
    }
  };

  for (let i = 1; i < pts.length; i++) {
    pushSeg(pts[i - 1], pts[i]);
  }
  if (closed) {
    pushSeg(pts[pts.length - 1], pts[0]);
  }

  // Deduplicate ultra-close consecutive points
  const deduped: Array<{ x: number; y: number }> = [raw[0]];
  for (let i = 1; i < raw.length; i++) {
    const prev = deduped[deduped.length - 1];
    if (Math.hypot(raw[i].x - prev.x, raw[i].y - prev.y) > 0.35) {
      deduped.push(raw[i]);
    }
  }
  if (deduped.length < 2) return [];

  const cumLen: number[] = [0];
  let total = 0;
  for (let i = 1; i < deduped.length; i++) {
    total += Math.hypot(deduped[i].x - deduped[i - 1].x, deduped[i].y - deduped[i - 1].y);
    cumLen.push(total);
  }
  if (total < 0.01) return [];

  return deduped.map((pt, i) => {
    const prev = i === 0 ? (closed ? deduped[deduped.length - 2] : deduped[0]) : deduped[i - 1];
    const next =
      i === deduped.length - 1 ? (closed ? deduped[1] : deduped[deduped.length - 1]) : deduped[i + 1];
    let dx = next.x - prev.x;
    let dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    return {
      x: pt.x,
      y: pt.y,
      tx: dx,
      ty: dy,
      nx: -dy,
      ny: dx,
      t: cumLen[i] / total,
    };
  });
}

function smoothstep(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

export function evaluateWidthAtT(
  profile: StrokeWidthPoint[] | undefined,
  baseStrokeWidth: number,
  t: number
): { left: number; right: number } {
  const baseHalf = Math.max(0.5, baseStrokeWidth / 2);
  if (!profile || profile.length === 0) {
    return { left: baseHalf, right: baseHalf };
  }
  const sorted = [...profile].sort((a, b) => a.t - b.t);
  const clampedT = clamp(t, 0, 1);

  if (sorted.length === 1) {
    // Interpolate smoothly from baseHalf at ends toward single width point
    const p = sorted[0];
    const dist = Math.abs(clampedT - p.t);
    const influence = smoothstep(1 - clamp(dist / 0.45, 0, 1));
    return {
      left: Math.max(0.2, baseHalf + (p.widthLeft - baseHalf) * influence),
      right: Math.max(0.2, baseHalf + (p.widthRight - baseHalf) * influence),
    };
  }

  if (clampedT <= sorted[0].t) {
    return { left: Math.max(0.2, sorted[0].widthLeft), right: Math.max(0.2, sorted[0].widthRight) };
  }
  if (clampedT >= sorted[sorted.length - 1].t) {
    const last = sorted[sorted.length - 1];
    return { left: Math.max(0.2, last.widthLeft), right: Math.max(0.2, last.widthRight) };
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (clampedT >= a.t && clampedT <= b.t) {
      const span = b.t - a.t;
      const localT = span > 1e-5 ? smoothstep((clampedT - a.t) / span) : 0;
      return {
        left: Math.max(0.2, a.widthLeft + (b.widthLeft - a.widthLeft) * localT),
        right: Math.max(0.2, a.widthRight + (b.widthRight - a.widthRight) * localT),
      };
    }
  }
  return { left: baseHalf, right: baseHalf };
}

export function findClosestPointOnObjectPath(
  obj: VectorObject,
  pt: { x: number; y: number }
): {
  t: number;
  x: number;
  y: number;
  nx: number;
  ny: number;
  dist: number;
  leftWidth: number;
  rightWidth: number;
} | null {
  if (obj.type === 'text' || obj.type === 'image' || obj.type === 'symbol') return null;
  const path = convertObjectToPath(obj);
  const spine = samplePathWithArcLength(path.points, path.closed, 20);
  if (spine.length < 2) return null;

  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < spine.length; i++) {
    const d = Math.hypot(pt.x - spine[i].x, pt.y - spine[i].y);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  const hit = spine[bestIdx];
  const widths = evaluateWidthAtT(obj.widthProfile, obj.strokeWidth, hit.t);
  return {
    t: round2(hit.t),
    x: round2(hit.x),
    y: round2(hit.y),
    nx: hit.nx,
    ny: hit.ny,
    dist: bestDist,
    leftWidth: round2(widths.left),
    rightWidth: round2(widths.right),
  };
}

export function upsertWidthPoint(
  profile: StrokeWidthPoint[] | undefined,
  t: number,
  widthLeft: number,
  widthRight: number,
  existingId?: string
): StrokeWidthPoint[] {
  const list = [...(profile ?? [])];
  const clampedT = round2(clamp(t, 0, 1));
  const wl = round2(clamp(widthLeft, 0.25, 120));
  const wr = round2(clamp(widthRight, 0.25, 120));

  if (existingId) {
    const idx = list.findIndex((p) => p.id === existingId);
    if (idx >= 0) {
      list[idx] = { ...list[idx], t: clampedT, widthLeft: wl, widthRight: wr };
      return list.sort((a, b) => a.t - b.t);
    }
  }

  // Merge if within t tolerance 0.025
  const nearIdx = list.findIndex((p) => Math.abs(p.t - clampedT) < 0.025);
  if (nearIdx >= 0) {
    list[nearIdx] = { ...list[nearIdx], widthLeft: wl, widthRight: wr };
    return list.sort((a, b) => a.t - b.t);
  }

  list.push({
    id: uid('wp'),
    t: clampedT,
    widthLeft: wl,
    widthRight: wr,
  });
  return list.sort((a, b) => a.t - b.t);
}

export function removeWidthPoint(
  profile: StrokeWidthPoint[] | undefined,
  pointId: string
): StrokeWidthPoint[] {
  if (!profile) return [];
  return profile.filter((p) => p.id !== pointId);
}

export interface VariableWidthOutlineResult {
  points: AnchorPoint[];
  holes?: AnchorPoint[][];
  svgD: string;
}

/**
 * Generates an accurate closed polygon/Bezier outline for any object with a variable `widthProfile`.
 */
export function buildVariableWidthOutline(
  obj: VectorObject
): VariableWidthOutlineResult | null {
  if (obj.type === 'text' || obj.type === 'image' || obj.type === 'symbol' || !obj.stroke || obj.strokeWidth <= 0) return null;
  if (!obj.widthProfile || obj.widthProfile.length === 0) return null;

  const path = convertObjectToPath(obj);
  const spine = samplePathWithArcLength(path.points, path.closed, 20);
  if (spine.length < 2) return null;

  const leftPts: Array<[number, number]> = [];
  const rightPts: Array<[number, number]> = [];

  for (const s of spine) {
    const { left, right } = evaluateWidthAtT(obj.widthProfile, obj.strokeWidth, s.t);
    leftPts.push([s.x + s.nx * left, s.y + s.ny * left]);
    rightPts.push([s.x - s.nx * right, s.y - s.ny * right]);
  }

  if (!path.closed) {
    // Open path: optionally add round cap arcs at start & end
    const cap = obj.strokeCap ?? 'round';
    const first = spine[0];
    const last = spine[spine.length - 1];
    const startW = evaluateWidthAtT(obj.widthProfile, obj.strokeWidth, 0);
    const endW = evaluateWidthAtT(obj.widthProfile, obj.strokeWidth, 1);

    const ring: Ring = [...leftPts];
    if (cap === 'round' && Math.max(endW.left, endW.right) > 1) {
      const rx = (endW.left + endW.right) / 2;
      const baseAngle = Math.atan2(last.ny, last.nx);
      for (let i = 1; i < 8; i++) {
        const a = baseAngle - (Math.PI * i) / 8;
        ring.push([last.x + Math.cos(a) * rx, last.y + Math.sin(a) * rx]);
      }
    }
    ring.push(...[...rightPts].reverse());
    if (cap === 'round' && Math.max(startW.left, startW.right) > 1) {
      const rx = (startW.left + startW.right) / 2;
      const baseAngle = Math.atan2(-first.ny, -first.nx);
      for (let i = 1; i < 8; i++) {
        const a = baseAngle - (Math.PI * i) / 8;
        ring.push([first.x + Math.cos(a) * rx, first.y + Math.sin(a) * rx]);
      }
    }
    ring.push(ring[0]);

    // Clean any self-overlapping bowties via self-union on segments or clean ring
    const anchors = cleanRingToAnchors(ring);
    if (anchors.length < 3) return null;
    return {
      points: anchors,
      svgD: pointsToSvgPath(anchors, true),
    };
  }

  // Closed path: leftPts forms one closed ring, rightPts forms the other closed ring.
  // Subtract smaller ring from larger ring (via XOR / difference) to eliminate corner self-intersections cleanly!
  const ringA: Ring = [...leftPts, leftPts[0]];
  const ringB: Ring = [...rightPts, rightPts[0]];
  const areaA = ringAreaAbs(ringA);
  const areaB = ringAreaAbs(ringB);
  const outerRing = areaA >= areaB ? ringA : ringB;
  const innerRing = areaA >= areaB ? ringB : ringA;

  let resultPolys: Polygon[] = [];
  try {
    resultPolys = polygonClipping.difference([outerRing], [innerRing]);
  } catch {
    resultPolys = [[outerRing, innerRing]];
  }

  if (resultPolys.length === 0) return null;
  const best = resultPolys.reduce((a, b) => (ringAreaAbs(b[0]) > ringAreaAbs(a[0]) ? b : a));
  const outer = cleanRingToAnchors(best[0]);
  if (outer.length < 3) return null;
  const holes = best
    .slice(1)
    .map(cleanRingToAnchors)
    .filter((h) => h.length >= 3);

  const svgParts = [pointsToSvgPath(outer, true), ...holes.map((h) => pointsToSvgPath(h, true))];
  return {
    points: outer,
    holes: holes.length > 0 ? holes : undefined,
    svgD: svgParts.join(' '),
  };
}
