import { cleanRingToAnchors, outlineStroke, Ring } from './boolean';
import { clamp, convertObjectToPath, round2, uid } from './geometry';
import {
  AnchorPoint,
  BrushPreset,
  BrushStrokeMeta,
  VectorObject,
  VectorPath,
} from './types';
import { samplePathWithArcLength } from './variableStroke';

export const DEFAULT_BRUSH_PRESETS: BrushPreset[] = [
  {
    id: 'brush_basic',
    name: 'Basic Round',
    type: 'basic',
    size: 8,
    angle: 0,
    roundness: 1,
    spacing: 12,
    sizeJitter: 0,
    scatterJitter: 0,
    rotationJitter: 0,
  },
  {
    id: 'brush_calligraphy_35',
    name: 'Kaligrafi 35°',
    type: 'calligraphy',
    size: 18,
    angle: 35,
    roundness: 0.26,
    spacing: 8,
    sizeJitter: 0,
    scatterJitter: 0,
    rotationJitter: 0,
  },
  {
    id: 'brush_calligraphy_flat',
    name: 'Kaligrafi Datar',
    type: 'calligraphy',
    size: 16,
    angle: 0,
    roundness: 0.2,
    spacing: 8,
    sizeJitter: 0,
    scatterJitter: 0,
    rotationJitter: 0,
  },
  {
    id: 'brush_art_ribbon',
    name: 'Art Brush Taper',
    type: 'art',
    size: 20,
    angle: 0,
    roundness: 0.65,
    spacing: 10,
    sizeJitter: 0.15,
    scatterJitter: 0,
    rotationJitter: 0,
  },
  {
    id: 'brush_pattern_chevron',
    name: 'Pattern Chevron',
    type: 'pattern',
    size: 14,
    angle: 0,
    roundness: 0.8,
    spacing: 18,
    sizeJitter: 0,
    scatterJitter: 0,
    rotationJitter: 0,
    patternMotif: 'chevron',
  },
  {
    id: 'brush_pattern_diamond',
    name: 'Pattern Belah Ketupat',
    type: 'pattern',
    size: 14,
    angle: 0,
    roundness: 0.75,
    spacing: 20,
    sizeJitter: 0,
    scatterJitter: 0,
    rotationJitter: 0,
    patternMotif: 'diamond',
  },
  {
    id: 'brush_scatter_confetti',
    name: 'Scatter Geometris',
    type: 'scatter',
    size: 12,
    angle: 0,
    roundness: 0.9,
    spacing: 22,
    sizeJitter: 0.45,
    scatterJitter: 14,
    rotationJitter: 90,
  },
];

function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 123456789;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createBrushStrokeMeta(
  preset: BrushPreset,
  seed?: number
): BrushStrokeMeta {
  return {
    ...preset,
    brushId: preset.id,
    seed: seed ?? Math.floor(Math.random() * 1_000_000) + 1,
  };
}

function makeRotatedPolygon(
  cx: number,
  cy: number,
  localPts: Array<[number, number]>,
  angleRad: number,
  scale = 1
): AnchorPoint[] {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  return localPts.map(([lx, ly]) => {
    const sx = lx * scale;
    const sy = ly * scale;
    return {
      x: round2(cx + sx * cos - sy * sin),
      y: round2(cy + sx * sin + sy * cos),
    };
  });
}

function makeBaseBrushPath(
  obj: VectorObject,
  points: AnchorPoint[],
  name: string,
  holes?: AnchorPoint[][]
): VectorPath {
  const color = obj.stroke ?? obj.fill ?? '#111827';
  return {
    id: uid('bshape'),
    type: 'path',
    name,
    points,
    holes,
    fillRule: holes && holes.length > 0 ? 'evenodd' : undefined,
    closed: true,
    fill: color,
    gradient: null,
    stroke: null,
    strokeWidth: 0,
    blendMode: obj.blendMode,
    opacity: obj.opacity,
    rotation: 0,
    visible: obj.visible,
    locked: obj.locked,
    layerId: obj.layerId,
    groupId: obj.groupId ?? null,
  };
}

/**
 * Generates deterministic closed vector shapes for any object carrying `brushMeta`.
 * Used by both live Canvas rendering, SVG/PDF export, and Expand Appearance.
 */
export function generateBrushShapes(obj: VectorObject): VectorPath[] {
  if (obj.type === 'text' || obj.type === 'image' || obj.type === 'symbol' || !obj.brushMeta) return [];
  const meta = obj.brushMeta;
  const path = convertObjectToPath(obj);

  if (meta.type === 'basic') {
    const outlined = outlineStroke({
      ...path,
      stroke: obj.stroke ?? obj.fill ?? '#111827',
      strokeWidth: Math.max(1, meta.size || obj.strokeWidth),
      strokeCap: 'round',
      strokeJoin: 'round',
    });
    if (!outlined) return [];
    return [{ ...outlined, brushMeta: null, name: `${obj.name} (Basic Brush)` }];
  }

  const spine = samplePathWithArcLength(path.points, path.closed, 20);
  if (spine.length < 2) return [];

  if (meta.type === 'calligraphy') {
    const a = Math.max(1.5, meta.size / 2);
    const b = Math.max(0.6, a * clamp(meta.roundness, 0.15, 1));
    const theta = (meta.angle * Math.PI) / 180;

    const leftPts: Array<[number, number]> = [];
    const rightPts: Array<[number, number]> = [];

    for (const s of spine) {
      const phi = Math.atan2(s.ny, s.nx) - theta;
      const effRadius = Math.sqrt(Math.pow(a * Math.cos(phi), 2) + Math.pow(b * Math.sin(phi), 2));
      leftPts.push([s.x + s.nx * effRadius, s.y + s.ny * effRadius]);
      rightPts.push([s.x - s.nx * effRadius, s.y - s.ny * effRadius]);
    }

    const ring: Ring = [...leftPts, ...[...rightPts].reverse(), leftPts[0]];
    const anchors = cleanRingToAnchors(ring);
    if (anchors.length < 3) return [];
    return [makeBaseBrushPath(obj, anchors, `${obj.name} (Calligraphy)`)];
  }

  if (meta.type === 'art') {
    const halfMax = Math.max(1.5, meta.size / 2);
    const leftPts: Array<[number, number]> = [];
    const rightPts: Array<[number, number]> = [];
    const rng = createSeededRng(meta.seed);

    for (let i = 0; i < spine.length; i++) {
      const s = spine[i];
      // Tapered art brush envelope with slight organic bristle modulation
      const env = Math.sin(Math.PI * clamp(s.t, 0.04, 0.96));
      const bristle = 1 + (rng() - 0.5) * meta.sizeJitter * 0.4;
      const w = Math.max(0.8, halfMax * (0.2 + 0.95 * env) * bristle);
      leftPts.push([s.x + s.nx * w, s.y + s.ny * w]);
      rightPts.push([s.x - s.nx * w, s.y - s.ny * w]);
    }

    const ring: Ring = [...leftPts, ...[...rightPts].reverse(), leftPts[0]];
    const anchors = cleanRingToAnchors(ring);
    if (anchors.length < 3) return [];
    return [makeBaseBrushPath(obj, anchors, `${obj.name} (Art Brush)`)];
  }

  // Pattern & Scatter: resample along cumulative arc length at `spacing` intervals
  const spacing = Math.max(6, meta.spacing || meta.size * 1.4);
  const stamps: Array<{ x: number; y: number; tx: number; ty: number; nx: number; ny: number }> = [
    spine[0],
  ];
  let accum = 0;
  for (let i = 1; i < spine.length; i++) {
    const segLen = Math.hypot(spine[i].x - spine[i - 1].x, spine[i].y - spine[i - 1].y);
    accum += segLen;
    if (accum >= spacing) {
      stamps.push(spine[i]);
      accum = 0;
    }
  }

  const out: VectorPath[] = [];
  const half = Math.max(2, meta.size / 2);
  const rng = createSeededRng(meta.seed);

  if (meta.type === 'pattern') {
    const motif = meta.patternMotif ?? 'chevron';
    for (let i = 0; i < stamps.length; i++) {
      const st = stamps[i];
      const ang = Math.atan2(st.ty, st.tx);
      let pts: AnchorPoint[] = [];
      if (motif === 'dots') {
        const steps = 10;
        for (let k = 0; k < steps; k++) {
          const a = (Math.PI * 2 * k) / steps;
          pts.push({
            x: round2(st.x + Math.cos(a) * half * 0.75),
            y: round2(st.y + Math.sin(a) * half * 0.75 * clamp(meta.roundness, 0.3, 1)),
          });
        }
      } else if (motif === 'diamond') {
        pts = makeRotatedPolygon(
          st.x,
          st.y,
          [
            [half * 0.9, 0],
            [0, half * 0.55],
            [-half * 0.9, 0],
            [0, -half * 0.55],
          ],
          ang
        );
      } else if (motif === 'dash') {
        pts = makeRotatedPolygon(
          st.x,
          st.y,
          [
            [-half * 0.75, -half * 0.3],
            [half * 0.75, -half * 0.3],
            [half * 0.75, half * 0.3],
            [-half * 0.75, half * 0.3],
          ],
          ang
        );
      } else {
        // chevron
        pts = makeRotatedPolygon(
          st.x,
          st.y,
          [
            [-half * 0.65, -half * 0.8],
            [half * 0.35, 0],
            [-half * 0.65, half * 0.8],
            [-half * 0.15, half * 0.8],
            [half * 0.85, 0],
            [-half * 0.15, -half * 0.8],
          ],
          ang
        );
      }
      if (pts.length >= 3) {
        out.push(makeBaseBrushPath(obj, pts, `${obj.name} Pattern ${i + 1}`));
      }
    }
    return out;
  }

  // Scatter brush
  for (let i = 0; i < stamps.length; i++) {
    const st = stamps[i];
    const sScale = 1 + (rng() * 2 - 1) * clamp(meta.sizeJitter, 0, 0.85);
    const nOffset = (rng() * 2 - 1) * meta.scatterJitter;
    const tOffset = (rng() * 2 - 1) * (meta.scatterJitter * 0.45);
    const cx = st.x + st.nx * nOffset + st.tx * tOffset;
    const cy = st.y + st.ny * nOffset + st.ty * tOffset;
    const rotRad =
      Math.atan2(st.ty, st.tx) + ((rng() * 2 - 1) * meta.rotationJitter * Math.PI) / 180;

    // Alternating star/diamond scatter stamp
    const localStar: Array<[number, number]> = [];
    const pointsCount = i % 2 === 0 ? 4 : 5;
    for (let k = 0; k < pointsCount * 2; k++) {
      const a = (Math.PI * k) / pointsCount;
      const r = k % 2 === 0 ? half : half * 0.42;
      localStar.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    const pts = makeRotatedPolygon(cx, cy, localStar, rotRad, Math.max(0.25, sScale));
    out.push(makeBaseBrushPath(obj, pts, `${obj.name} Scatter ${i + 1}`));
  }

  return out;
}
