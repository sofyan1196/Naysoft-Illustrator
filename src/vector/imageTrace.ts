import { clamp, fitPolygonToCubicAnchors, rgb01ToHex, round2, uid } from './geometry';
import { AnchorPoint, BoundingBox, VectorPath } from './types';

export type ImageTracePreset =
  | 'logo'
  | 'bw'
  | 'grayscale'
  | 'color'
  | 'lineart'
  | 'photo'
  | 'centerline';

export interface ImageTraceOptions {
  preset: ImageTracePreset;
  threshold: number; // 0..255 (used for bw / lineart)
  maxColors: number; // 2..24 (used for grayscale / color / logo / photo)
  pathTightness: number; // 1..100 (higher = tighter to pixels)
  corners: number; // 0..100 (higher = sharper corners, lower = smoother curves)
  noiseMinArea: number; // minimum component pixel count (1..100)
  ignoreWhite: boolean;
}

export interface RasterBuffer {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface ImageTraceResult {
  paths: VectorPath[];
  palette: string[];
  colorCount: number;
  anchorCount: number;
}

export const IMAGE_TRACE_PRESETS: Record<
  ImageTracePreset,
  { label: string; description: string; defaults: Omit<ImageTraceOptions, 'preset'> }
> = {
  logo: {
    label: 'Logo & Ikon',
    description: 'Warna solid tegas (6 warna), sudut tajam, bebas noise.',
    defaults: {
      threshold: 138,
      maxColors: 6,
      pathTightness: 82,
      corners: 78,
      noiseMinArea: 6,
      ignoreWhite: true,
    },
  },
  bw: {
    label: 'Hitam & Putih',
    description: 'Siluet kontras tinggi 1-bit untuk stempel & cutting sticker.',
    defaults: {
      threshold: 128,
      maxColors: 2,
      pathTightness: 78,
      corners: 70,
      noiseMinArea: 5,
      ignoreWhite: true,
    },
  },
  grayscale: {
    label: 'Grayscale (Abu)',
    description: 'Gradasi monokrom 6 tingkat untuk ilustrasi netral.',
    defaults: {
      threshold: 128,
      maxColors: 6,
      pathTightness: 74,
      corners: 55,
      noiseMinArea: 6,
      ignoreWhite: true,
    },
  },
  color: {
    label: 'Warna Ilustrasi',
    description: 'Palet 10 warna tersegmentasi untuk poster & vektor flat.',
    defaults: {
      threshold: 128,
      maxColors: 10,
      pathTightness: 76,
      corners: 50,
      noiseMinArea: 6,
      ignoreWhite: true,
    },
  },
  lineart: {
    label: 'Line Art / Sketsa',
    description: 'Deteksi garis tepi Sobel untuk gambar sketsa & tinta.',
    defaults: {
      threshold: 145,
      maxColors: 2,
      pathTightness: 84,
      corners: 65,
      noiseMinArea: 4,
      ignoreWhite: true,
    },
  },
  photo: {
    label: 'Foto Detail',
    description: 'Kuantisasi 16 warna dengan kontur halus menyerupai foto.',
    defaults: {
      threshold: 128,
      maxColors: 16,
      pathTightness: 86,
      corners: 35,
      noiseMinArea: 8,
      ignoreWhite: false,
    },
  },
  centerline: {
    label: 'Centerline (Tulang Garis)',
    description: 'Ekstrak garis tengah terbuka (single-stroke) untuk sketsa, TTD, dan engraving.',
    defaults: {
      threshold: 138,
      maxColors: 2,
      pathTightness: 80,
      corners: 45,
      noiseMinArea: 4,
      ignoreWhite: true,
    },
  },
};

export function computeEffectiveDpi(
  naturalWidth: number,
  naturalHeight: number,
  placedWidthPx: number,
  placedHeightPx: number
): number {
  const safeW = Math.max(1, placedWidthPx);
  const safeH = Math.max(1, placedHeightPx);
  // Document coordinates use 72 px = 1 inch
  const dpiX = (naturalWidth * 72) / safeW;
  const dpiY = (naturalHeight * 72) / safeH;
  return Math.round(Math.min(dpiX, dpiY));
}

function downscaleBuffer(buffer: RasterBuffer, maxDim = 640): RasterBuffer {
  const { width, height, data } = buffer;
  const longest = Math.max(width, height);
  if (longest <= maxDim) return buffer;

  const scale = maxDim / longest;
  const nw = Math.max(2, Math.round(width * scale));
  const nh = Math.max(2, Math.round(height * scale));
  const out = new Uint8ClampedArray(nw * nh * 4);

  const xRatio = width / nw;
  const yRatio = height / nh;

  for (let y = 0; y < nh; y++) {
    const sy = Math.min(height - 1, (y + 0.5) * yRatio - 0.5);
    const y0 = Math.max(0, Math.floor(sy));
    const y1 = Math.min(height - 1, y0 + 1);
    const fy = clamp(sy - y0, 0, 1);

    for (let x = 0; x < nw; x++) {
      const sx = Math.min(width - 1, (x + 0.5) * xRatio - 0.5);
      const x0 = Math.max(0, Math.floor(sx));
      const x1 = Math.min(width - 1, x0 + 1);
      const fx = clamp(sx - x0, 0, 1);

      const i00 = (y0 * width + x0) * 4;
      const i10 = (y0 * width + x1) * 4;
      const i01 = (y1 * width + x0) * 4;
      const i11 = (y1 * width + x1) * 4;

      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      const dstIdx = (y * nw + x) * 4;
      out[dstIdx] = Math.round(data[i00] * w00 + data[i10] * w10 + data[i01] * w01 + data[i11] * w11);
      out[dstIdx + 1] = Math.round(
        data[i00 + 1] * w00 + data[i10 + 1] * w10 + data[i01 + 1] * w01 + data[i11 + 1] * w11
      );
      out[dstIdx + 2] = Math.round(
        data[i00 + 2] * w00 + data[i10 + 2] * w10 + data[i01 + 2] * w01 + data[i11 + 2] * w11
      );
      out[dstIdx + 3] = Math.round(
        data[i00 + 3] * w00 + data[i10 + 3] * w10 + data[i01 + 3] * w01 + data[i11 + 3] * w11
      );
    }
  }
  return { width: nw, height: nh, data: out };
}

function bilateralSmoothBuffer(buffer: RasterBuffer, colorSigma = 26): RasterBuffer {
  const { width, height, data } = buffer;
  if (width < 4 || height < 4) return buffer;
  const out = new Uint8ClampedArray(data.length);
  const inv2SigmaSq = 1 / (2 * colorSigma * colorSigma);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const cIdx = (y * width + x) * 4;
      const cr = data[cIdx];
      const cg = data[cIdx + 1];
      const cb = data[cIdx + 2];
      const ca = data[cIdx + 3];
      if (ca < 16) {
        out[cIdx + 3] = ca;
        continue;
      }

      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let wSum = 0;

      for (let dy = -1; dy <= 1; dy++) {
        const ny = clamp(y + dy, 0, height - 1);
        for (let dx = -1; dx <= 1; dx++) {
          const nx = clamp(x + dx, 0, width - 1);
          const nIdx = (ny * width + nx) * 4;
          const na = data[nIdx + 3];
          if (na < 16) continue;
          const dr = data[nIdx] - cr;
          const dg = data[nIdx + 1] - cg;
          const db = data[nIdx + 2] - cb;
          const spatialW = dx === 0 && dy === 0 ? 1.5 : dx === 0 || dy === 0 ? 1.0 : 0.7;
          const rangeW = Math.exp(-(dr * dr + dg * dg + db * db) * inv2SigmaSq);
          const w = spatialW * rangeW;
          sumR += data[nIdx] * w;
          sumG += data[nIdx + 1] * w;
          sumB += data[nIdx + 2] * w;
          wSum += w;
        }
      }

      out[cIdx] = wSum > 0 ? Math.round(sumR / wSum) : cr;
      out[cIdx + 1] = wSum > 0 ? Math.round(sumG / wSum) : cg;
      out[cIdx + 2] = wSum > 0 ? Math.round(sumB / wSum) : cb;
      out[cIdx + 3] = ca;
    }
  }
  return { width, height, data: out };
}

function isNearWhite(r: number, g: number, b: number): boolean {
  return r >= 242 && g >= 242 && b >= 242;
}

function quantizeBuffer(
  buffer: RasterBuffer,
  options: ImageTraceOptions
): { labels: Int32Array; palette: string[] } {
  const { width, height, data } = buffer;
  const total = width * height;
  const labels = new Int32Array(total).fill(-1);

  if (options.preset === 'lineart') {
    const lum = new Float32Array(total);
    for (let i = 0; i < total; i++) {
      const idx = i * 4;
      const a = data[idx + 3];
      if (a < 80) {
        lum[i] = 255;
      } else {
        lum[i] = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      }
    }
    const edgeCutoff = Math.max(18, 285 - options.threshold);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        if (data[i * 4 + 3] < 80) continue;
        const getL = (cx: number, cy: number) =>
          lum[clamp(cy, 0, height - 1) * width + clamp(cx, 0, width - 1)];
        const gx =
          -getL(x - 1, y - 1) +
          getL(x + 1, y - 1) -
          2 * getL(x - 1, y) +
          2 * getL(x + 1, y) -
          getL(x - 1, y + 1) +
          getL(x + 1, y + 1);
        const gy =
          -getL(x - 1, y - 1) -
          2 * getL(x, y - 1) -
          getL(x + 1, y - 1) +
          getL(x - 1, y + 1) +
          2 * getL(x, y + 1) +
          getL(x + 1, y + 1);
        const mag = Math.hypot(gx, gy) * 0.35;
        if (mag >= edgeCutoff || lum[i] < Math.max(25, options.threshold * 0.45)) {
          labels[i] = 0;
        } else if (!options.ignoreWhite) {
          labels[i] = 1;
        }
      }
    }
    const palette = options.ignoreWhite ? ['#111827'] : ['#111827', '#FFFFFF'];
    return { labels, palette };
  }

  if (options.preset === 'bw') {
    for (let i = 0; i < total; i++) {
      const idx = i * 4;
      if (data[idx + 3] < 96) continue;
      const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      if (lum < options.threshold) {
        labels[i] = 0;
      } else if (!options.ignoreWhite) {
        labels[i] = 1;
      }
    }
    const palette = options.ignoreWhite ? ['#111827'] : ['#111827', '#FFFFFF'];
    return { labels, palette };
  }

  if (options.preset === 'grayscale') {
    const levels = clamp(Math.round(options.maxColors), 2, 16);
    const palette: string[] = [];
    for (let l = 0; l < levels; l++) {
      const v = Math.round((l / (levels - 1)) * 255);
      palette.push(rgb01ToHex(v / 255, v / 255, v / 255));
    }
    for (let i = 0; i < total; i++) {
      const idx = i * 4;
      if (data[idx + 3] < 96) continue;
      const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      const bucket = clamp(Math.round((lum / 255) * (levels - 1)), 0, levels - 1);
      if (options.ignoreWhite && bucket === levels - 1 && lum > 236) continue;
      labels[i] = bucket;
    }
    return { labels, palette };
  }

  // Deterministic K-means color quantization ('color' | 'logo' | 'photo')
  const k = clamp(Math.round(options.maxColors), 2, 24);
  const opaqueIndices: number[] = [];
  for (let i = 0; i < total; i++) {
    const idx = i * 4;
    if (data[idx + 3] < 96) continue;
    if (options.ignoreWhite && isNearWhite(data[idx], data[idx + 1], data[idx + 2])) {
      continue;
    }
    opaqueIndices.push(i);
  }
  if (opaqueIndices.length === 0) {
    return { labels, palette: [] };
  }

  // Deterministic farthest-first seed selection
  const centroids: Array<[number, number, number]> = [];
  const firstPx = opaqueIndices[0] * 4;
  centroids.push([data[firstPx], data[firstPx + 1], data[firstPx + 2]]);

  const step = Math.max(1, Math.floor(opaqueIndices.length / 280));
  const sampleIndices: number[] = [];
  for (let s = 0; s < opaqueIndices.length; s += step) {
    sampleIndices.push(opaqueIndices[s]);
  }

  while (centroids.length < k) {
    let bestPx = -1;
    let bestDist = -1;
    for (const pIdx of sampleIndices) {
      const r = data[pIdx * 4];
      const g = data[pIdx * 4 + 1];
      const b = data[pIdx * 4 + 2];
      let minDist = Infinity;
      for (const [cr, cg, cb] of centroids) {
        const d = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2;
        if (d < minDist) minDist = d;
      }
      if (minDist > bestDist) {
        bestDist = minDist;
        bestPx = pIdx;
      }
    }
    if (bestPx < 0 || bestDist < 18) break;
    centroids.push([data[bestPx * 4], data[bestPx * 4 + 1], data[bestPx * 4 + 2]]);
  }

  const actualK = centroids.length;
  const sumR = new Float64Array(actualK);
  const sumG = new Float64Array(actualK);
  const sumB = new Float64Array(actualK);
  const counts = new Int32Array(actualK);

  for (let iter = 0; iter < 5; iter++) {
    sumR.fill(0);
    sumG.fill(0);
    sumB.fill(0);
    counts.fill(0);

    for (const pIdx of opaqueIndices) {
      const r = data[pIdx * 4];
      const g = data[pIdx * 4 + 1];
      const b = data[pIdx * 4 + 2];
      let bestC = 0;
      let bestD = Infinity;
      for (let c = 0; c < actualK; c++) {
        const [cr, cg, cb] = centroids[c];
        const d = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2;
        if (d < bestD) {
          bestD = d;
          bestC = c;
        }
      }
      labels[pIdx] = bestC;
      sumR[bestC] += r;
      sumG[bestC] += g;
      sumB[bestC] += b;
      counts[bestC]++;
    }

    for (let c = 0; c < actualK; c++) {
      if (counts[c] > 0) {
        centroids[c] = [sumR[c] / counts[c], sumG[c] / counts[c], sumB[c] / counts[c]];
      }
    }
  }

  const palette = centroids.map(([r, g, b]) => rgb01ToHex(r / 255, g / 255, b / 255));
  return { labels, palette };
}

interface GridPoint {
  x: number;
  y: number;
}

function signedAreaScreen(pts: GridPoint[]): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a.x * b.y - b.x * a.y;
  }
  return area / 2;
}

function pointInRing(px: number, py: number, ring: AnchorPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i].x;
    const yi = ring[i].y;
    const xj = ring[j].x;
    const yj = ring[j].y;
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi || 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function collapseCollinearGrid(pts: GridPoint[]): GridPoint[] {
  if (pts.length <= 3) return pts;
  const out: GridPoint[] = [];
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[(i - 1 + pts.length) % pts.length];
    const curr = pts[i];
    const next = pts[(i + 1) % pts.length];
    const dx1 = curr.x - prev.x;
    const dy1 = curr.y - prev.y;
    const dx2 = next.x - curr.x;
    const dy2 = next.y - curr.y;
    if (dx1 * dy2 - dy1 * dx2 !== 0) {
      out.push(curr);
    }
  }
  return out.length >= 3 ? out : pts;
}

function rdpClosedPoints(pts: GridPoint[], eps: number): GridPoint[] {
  if (pts.length <= 4) return pts;
  const perpDist = (p: GridPoint, a: GridPoint, b: GridPoint) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
    return Math.abs(dy * p.x - dx * p.y + b.x * a.y - b.y * a.x) / Math.sqrt(lenSq);
  };
  const rdpOpen = (arr: GridPoint[]): GridPoint[] => {
    if (arr.length <= 2) return arr;
    let maxD = 0;
    let idx = 0;
    const end = arr.length - 1;
    for (let i = 1; i < end; i++) {
      const d = perpDist(arr[i], arr[0], arr[end]);
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (maxD > eps) {
      const l = rdpOpen(arr.slice(0, idx + 1));
      const r = rdpOpen(arr.slice(idx));
      return [...l.slice(0, -1), ...r];
    }
    return [arr[0], arr[end]];
  };

  const closedSeq = [...pts, pts[0]];
  const simplified = rdpOpen(closedSeq);
  if (simplified.length > 1) simplified.pop();
  return simplified.length >= 3 ? simplified : pts;
}

function fitAnchorsWithCorners(
  pts: GridPoint[],
  cornersSetting: number
): AnchorPoint[] {
  if (pts.length < 3) return pts.map((p) => ({ x: round2(p.x), y: round2(p.y) }));
  const smoothRatio = clamp((100 - cornersSetting) / 100, 0, 1);
  if (smoothRatio < 0.08) {
    return pts.map((p) => ({ x: round2(p.x), y: round2(p.y), smooth: false }));
  }

  const cornerAngleDeg = clamp(24 + cornersSetting * 0.48, 24, 72);
  const errorTol = clamp(0.65 + smoothRatio * 2.1, 0.55, 2.75);
  return fitPolygonToCubicAnchors(pts, true, {
    errorTolerance: errorTol,
    cornerAngleDeg,
    maxCornerEdgePx: 140,
  });
}

function traceComponentLoops(
  pixels: number[],
  mask: Uint8Array,
  width: number,
  height: number
): GridPoint[][] {
  const hasPixel = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < width && y < height && mask[y * width + x] === 1;

  interface Edge {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    dx: number;
    dy: number;
    used: boolean;
  }

  const edges: Edge[] = [];
  const outByStart = new Map<string, Edge[]>();

  const addEdge = (x0: number, y0: number, x1: number, y1: number) => {
    const e: Edge = { x0, y0, x1, y1, dx: x1 - x0, dy: y1 - y0, used: false };
    edges.push(e);
    const key = `${x0},${y0}`;
    const list = outByStart.get(key);
    if (list) list.push(e);
    else outByStart.set(key, [e]);
  };

  for (const pIdx of pixels) {
    const x = pIdx % width;
    const y = Math.floor(pIdx / width);
    if (!hasPixel(x, y - 1)) addEdge(x, y, x + 1, y); // top (+x)
    if (!hasPixel(x + 1, y)) addEdge(x + 1, y, x + 1, y + 1); // right (+y)
    if (!hasPixel(x, y + 1)) addEdge(x + 1, y + 1, x, y + 1); // bottom (-x)
    if (!hasPixel(x - 1, y)) addEdge(x, y + 1, x, y); // left (-y)
  }

  const loops: GridPoint[][] = [];

  for (const startEdge of edges) {
    if (startEdge.used) continue;
    const loop: GridPoint[] = [];
    let curr: Edge | undefined = startEdge;
    let guard = 0;

    while (curr && !curr.used && guard < edges.length + 4) {
      guard++;
      curr.used = true;
      loop.push({ x: curr.x0, y: curr.y0 });
      if (curr.x1 === startEdge.x0 && curr.y1 === startEdge.y0) {
        break;
      }
      const candidates: Edge[] = (outByStart.get(`${curr.x1},${curr.y1}`) ?? []).filter((e) => !e.used);
      if (candidates.length === 0) break;
      if (candidates.length === 1) {
        curr = candidates[0];
      } else {
        // Choose sharpest right turn in screen coords (+y down) to cleanly separate saddles
        const prevEdge: Edge = curr;
        const rightDx = -prevEdge.dy;
        const rightDy = prevEdge.dx;
        const backDx = -prevEdge.dx;
        const backDy = -prevEdge.dy;
        curr =
          candidates.find((c) => c.dx === rightDx && c.dy === rightDy) ??
          candidates.find((c) => c.dx === prevEdge.dx && c.dy === prevEdge.dy) ??
          candidates.find((c) => !(c.dx === backDx && c.dy === backDy)) ??
          candidates[0];
      }
    }

    if (loop.length >= 4) {
      loops.push(loop);
    }
  }

  return loops;
}

function zhangSuenThinning(mask: Uint8Array, width: number, height: number): Uint8Array {
  const out = new Uint8Array(mask);
  const toClear: number[] = [];
  let changed = true;
  let guard = 0;

  while (changed && guard++ < 64) {
    changed = false;
    for (let step = 0; step < 2; step++) {
      toClear.length = 0;
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const idx = y * width + x;
          if (out[idx] === 0) continue;
          const p2 = out[(y - 1) * width + x];
          const p3 = out[(y - 1) * width + (x + 1)];
          const p4 = out[y * width + (x + 1)];
          const p5 = out[(y + 1) * width + (x + 1)];
          const p6 = out[(y + 1) * width + x];
          const p7 = out[(y + 1) * width + (x - 1)];
          const p8 = out[y * width + (x - 1)];
          const p9 = out[(y - 1) * width + (x - 1)];

          const neighbors = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
          if (neighbors < 2 || neighbors > 6) continue;

          const seq = [p2, p3, p4, p5, p6, p7, p8, p9, p2];
          let transitions = 0;
          for (let k = 0; k < 8; k++) {
            if (seq[k] === 0 && seq[k + 1] === 1) transitions++;
          }
          if (transitions !== 1) continue;

          if (step === 0) {
            if (p2 * p4 * p6 !== 0) continue;
            if (p4 * p6 * p8 !== 0) continue;
          } else {
            if (p2 * p4 * p8 !== 0) continue;
            if (p2 * p6 * p8 !== 0) continue;
          }
          toClear.push(idx);
        }
      }
      if (toClear.length > 0) {
        changed = true;
        for (const cIdx of toClear) out[cIdx] = 0;
      }
    }
  }
  return out;
}

function traceCenterlinePaths(
  work: RasterBuffer,
  targetBounds: BoundingBox,
  options: ImageTraceOptions,
  layerId: string
): ImageTraceResult {
  const { width, height, data } = work;
  const total = width * height;
  const bin = new Uint8Array(total);
  let fgCount = 0;
  for (let i = 0; i < total; i++) {
    const idx = i * 4;
    if (data[idx + 3] < 80) continue;
    const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
    if (lum < options.threshold) {
      bin[i] = 1;
      fgCount++;
    }
  }
  if (fgCount === 0) {
    return { paths: [], palette: [], colorCount: 0, anchorCount: 0 };
  }

  const skel = zhangSuenThinning(bin, width, height);
  const visitedEdge = new Set<string>();
  const dirs = [
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
    [0, -1],
    [1, -1],
  ];

  const getNeighbors = (idx: number): number[] => {
    const x = idx % width;
    const y = Math.floor(idx / width);
    const res: number[] = [];
    for (const [dx, dy] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < width && ny < height) {
        const nIdx = ny * width + nx;
        if (skel[nIdx] === 1) res.push(nIdx);
      }
    }
    return res;
  };

  const edgeKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);
  const chains: number[][] = [];

  // 1) Start from endpoints & junctions first for clean open strokes
  for (let i = 0; i < total; i++) {
    if (skel[i] !== 1) continue;
    const nbrs = getNeighbors(i);
    if (nbrs.length === 2) continue;
    for (const nextIdx of nbrs) {
      const k = edgeKey(i, nextIdx);
      if (visitedEdge.has(k)) continue;
      visitedEdge.add(k);
      const chain = [i, nextIdx];
      let prev = i;
      let curr = nextIdx;
      while (true) {
        const cn = getNeighbors(curr);
        if (cn.length !== 2) break;
        const cand = cn[0] === prev ? cn[1] : cn[0];
        const ek = edgeKey(curr, cand);
        if (visitedEdge.has(ek)) break;
        visitedEdge.add(ek);
        chain.push(cand);
        prev = curr;
        curr = cand;
      }
      chains.push(chain);
    }
  }

  // 2) Trace any remaining closed skeleton loops
  for (let i = 0; i < total; i++) {
    if (skel[i] !== 1) continue;
    const nbrs = getNeighbors(i);
    for (const nextIdx of nbrs) {
      const k = edgeKey(i, nextIdx);
      if (visitedEdge.has(k)) continue;
      visitedEdge.add(k);
      const chain = [i, nextIdx];
      let prev = i;
      let curr = nextIdx;
      while (true) {
        const cn = getNeighbors(curr).filter((n) => n !== prev && !visitedEdge.has(edgeKey(curr, n)));
        if (cn.length === 0) break;
        const cand = cn[0];
        visitedEdge.add(edgeKey(curr, cand));
        chain.push(cand);
        prev = curr;
        curr = cand;
      }
      chains.push(chain);
    }
  }

  const scaleX = targetBounds.width / Math.max(1, width);
  const scaleY = targetBounds.height / Math.max(1, height);
  const eps = clamp(3.5 - (options.pathTightness / 100) * 3.0, 0.35, 3.8);
  const minPts = Math.max(2, options.noiseMinArea);

  const paths: VectorPath[] = [];
  let totalAnchors = 0;

  for (const ch of chains) {
    if (ch.length < minPts) continue;
    const rawPts: GridPoint[] = ch.map((idx) => ({
      x: targetBounds.x + (idx % width + 0.5) * scaleX,
      y: targetBounds.y + (Math.floor(idx / width) + 0.5) * scaleY,
    }));
    const smoothRatio = clamp((100 - options.corners) / 100, 0, 1);
    const anchors = fitPolygonToCubicAnchors(rawPts, false, {
      errorTolerance: Math.max(eps, 0.6 + smoothRatio * 2.0),
      cornerAngleDeg: clamp(28 + options.corners * 0.42, 28, 70),
      maxCornerEdgePx: 140,
    });
    if (anchors.length < 2) continue;
    totalAnchors += anchors.length;
    paths.push({
      id: uid('trace_cl'),
      name: `Centerline ${paths.length + 1}`,
      type: 'path',
      points: anchors,
      closed: false,
      fill: null,
      stroke: '#111827',
      strokeWidth: 2.2,
      strokeCap: 'round',
      strokeJoin: 'round',
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId,
    });
  }

  return {
    paths,
    palette: paths.length > 0 ? ['#111827'] : [],
    colorCount: paths.length > 0 ? 1 : 0,
    anchorCount: totalAnchors,
  };
}

export function traceRasterBufferToPaths(
  rawBuffer: RasterBuffer,
  targetBounds: BoundingBox,
  options: ImageTraceOptions,
  layerId: string
): ImageTraceResult {
  let work = downscaleBuffer(rawBuffer, 640);
  if (options.preset === 'photo' || options.preset === 'color' || options.preset === 'logo') {
    work = bilateralSmoothBuffer(work, options.preset === 'logo' ? 20 : 28);
  }
  if (options.preset === 'centerline') {
    return traceCenterlinePaths(work, targetBounds, options, layerId);
  }

  const { width, height } = work;
  const { labels, palette } = quantizeBuffer(work, options);

  const total = width * height;
  const visited = new Uint8Array(total);
  const mask = new Uint8Array(total);
  const queue = new Int32Array(total);

  const scaleX = targetBounds.width / Math.max(1, width);
  const scaleY = targetBounds.height / Math.max(1, height);
  // Higher pathTightness (100) => smaller tolerance (0.35px); lower (1) => looser (4.2px)
  const eps = clamp(4.2 - (options.pathTightness / 100) * 3.85, 0.35, 4.5);

  const paths: VectorPath[] = [];
  const usedPalette = new Set<string>();
  let totalAnchors = 0;

  for (let i = 0; i < total; i++) {
    const colorIdx = labels[i];
    if (colorIdx < 0 || visited[i]) continue;

    // BFS connected component
    let head = 0;
    let tail = 0;
    queue[tail++] = i;
    visited[i] = 1;
    const pixels: number[] = [];

    while (head < tail) {
      const p = queue[head++];
      pixels.push(p);
      const px = p % width;
      const py = Math.floor(p / width);

      const neighbors = [
        px > 0 ? p - 1 : -1,
        px + 1 < width ? p + 1 : -1,
        py > 0 ? p - width : -1,
        py + 1 < height ? p + width : -1,
      ];
      for (const n of neighbors) {
        if (n >= 0 && !visited[n] && labels[n] === colorIdx) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
    }

    if (pixels.length < Math.max(1, options.noiseMinArea)) {
      continue;
    }

    for (const p of pixels) mask[p] = 1;
    const rawLoops = traceComponentLoops(pixels, mask, width, height);
    for (const p of pixels) mask[p] = 0;

    if (rawLoops.length === 0) continue;

    const outers: Array<{ ring: AnchorPoint[]; area: number }> = [];
    const holeRings: AnchorPoint[][] = [];

    for (const rawLoop of rawLoops) {
      const collapsed = collapseCollinearGrid(rawLoop);
      const scaled: GridPoint[] = collapsed.map((pt) => ({
        x: targetBounds.x + pt.x * scaleX,
        y: targetBounds.y + pt.y * scaleY,
      }));
      const simplified = rdpClosedPoints(scaled, eps);
      if (simplified.length < 3) continue;
      const area = signedAreaScreen(simplified);
      const fitted = fitAnchorsWithCorners(simplified, options.corners);
      if (area >= 0) {
        outers.push({ ring: fitted, area: Math.abs(area) });
      } else {
        holeRings.push(fitted);
      }
    }

    if (outers.length === 0) continue;

    // Sort outer loops largest first so holes attach to tightest enclosing outer
    outers.sort((a, b) => a.area - b.area);
    const attachedHoles: AnchorPoint[][][] = outers.map(() => []);

    for (const hole of holeRings) {
      const probe = hole[0];
      if (!probe) continue;
      let attached = false;
      for (let oi = 0; oi < outers.length; oi++) {
        if (pointInRing(probe.x, probe.y, outers[oi].ring)) {
          attachedHoles[oi].push(hole);
          attached = true;
          break;
        }
      }
      if (!attached) {
        attachedHoles[outers.length - 1].push(hole);
      }
    }

    const fillColor = palette[colorIdx] ?? '#111827';
    usedPalette.add(fillColor);

    outers.forEach((outer, oi) => {
      const holes = attachedHoles[oi];
      totalAnchors +=
        outer.ring.length + holes.reduce((acc, h) => acc + h.length, 0);
      paths.push({
        id: uid('trace'),
        name: `Trace ${paths.length + 1} (${fillColor})`,
        type: 'path',
        points: outer.ring,
        holes: holes.length > 0 ? holes : undefined,
        fillRule: holes.length > 0 ? 'evenodd' : undefined,
        closed: true,
        fill: fillColor,
        stroke: null,
        strokeWidth: 0,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId,
      });
    });
  }

  return {
    paths,
    palette: Array.from(usedPalette),
    colorCount: usedPalette.size,
    anchorCount: totalAnchors,
  };
}

/**
 * Browser helper to decode a data URL / image URL into a RasterBuffer for tracing.
 */
export function loadRasterBufferFromUrl(
  src: string,
  maxDim = 480
): Promise<{ buffer: RasterBuffer; naturalWidth: number; naturalHeight: number }> {
  return new Promise((resolve, reject) => {
    if (typeof Image === 'undefined' || typeof document === 'undefined') {
      reject(new Error('Canvas browser API tidak tersedia di lingkungan ini.'));
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const natW = Math.max(1, img.naturalWidth || img.width);
      const natH = Math.max(1, img.naturalHeight || img.height);
      const scale = Math.min(1, maxDim / Math.max(natW, natH));
      const w = Math.max(2, Math.round(natW * scale));
      const h = Math.max(2, Math.round(natH * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Gagal membuat konteks 2D untuk Image Trace.'));
        return;
      }
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      resolve({
        buffer: { width: w, height: h, data: imageData.data },
        naturalWidth: natW,
        naturalHeight: natH,
      });
    };
    img.onerror = () => reject(new Error('Gagal memuat gambar raster untuk Image Trace.'));
    img.src = src;
  });
}

/**
 * Generates a crisp sample raster PNG Data URL (e.g., for testing Image Trace & Raster features).
 */
export function createSampleLogoRasterDataUrl(): string | null {
  if (typeof document === 'undefined') return null;
  const w = 160;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);

  // Outer indigo emblem badge
  ctx.fillStyle = '#1E3A8A';
  ctx.beginPath();
  ctx.arc(80, 80, 62, 0, Math.PI * 2);
  ctx.fill();

  // Inner cutout ring (white)
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(80, 80, 44, 0, Math.PI * 2);
  ctx.fill();

  // Geometric star / lightning accent
  ctx.fillStyle = '#F97316';
  ctx.beginPath();
  ctx.moveTo(80, 26);
  ctx.lineTo(94, 66);
  ctx.lineTo(132, 80);
  ctx.lineTo(94, 94);
  ctx.lineTo(80, 134);
  ctx.lineTo(66, 94);
  ctx.lineTo(28, 80);
  ctx.lineTo(66, 66);
  ctx.closePath();
  ctx.fill();

  // Inner dark core
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(80, 80, 16, 0, Math.PI * 2);
  ctx.fill();

  return canvas.toDataURL('image/png');
}
