import { clamp, fitPolygonToCubicAnchors, rgb01ToHex, round2, uid } from './geometry';
import { AnchorPoint, BoundingBox, VectorPath } from './types';

export type ImageTracePreset =
  | 'default'
  | 'logo'
  | 'bw'
  | 'grayscale'
  | 'color'
  | 'colors3'
  | 'colors6'
  | 'colors16'
  | 'highFidelityPhoto'
  | 'lowFidelityPhoto'
  | 'silhouettes'
  | 'sketchedArt'
  | 'lineart'
  | 'technicalDrawing'
  | 'photo'
  | 'centerline';

export interface ImageTraceOptions {
  preset: ImageTracePreset;
  threshold: number; // 0..255 (used for bw / lineart / silhouettes / sketchedArt)
  maxColors: number; // 2..24 (used for grayscale / color / logo / photo)
  pathTightness: number; // 1..100 (higher = tighter to pixels)
  corners: number; // 0..100 (higher = sharper corners, lower = smoother curves)
  noiseMinArea: number; // minimum component pixel count (1..100)
  ignoreWhite: boolean;
  snapCurvesToLines?: boolean;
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
  default: {
    label: 'Default (Auto)',
    description: 'Standar Adobe Illustrator: hitam & putih presisi tinggi dengan kurva halus.',
    defaults: {
      threshold: 128,
      maxColors: 2,
      pathTightness: 86,
      corners: 75,
      noiseMinArea: 4,
      ignoreWhite: true,
      snapCurvesToLines: true,
    },
  },
  logo: {
    label: 'Logo & Ikon (6 Colors)',
    description: 'Warna solid tegas (6 warna), lengkungan halus, sudut tajam, bebas noise.',
    defaults: {
      threshold: 138,
      maxColors: 6,
      pathTightness: 88,
      corners: 78,
      noiseMinArea: 5,
      ignoreWhite: true,
      snapCurvesToLines: true,
    },
  },
  highFidelityPhoto: {
    label: 'High Fidelity Photo',
    description: 'Foto detail sangat tinggi (24 warna), presisi kontur maksimal.',
    defaults: {
      threshold: 128,
      maxColors: 24,
      pathTightness: 92,
      corners: 45,
      noiseMinArea: 6,
      ignoreWhite: false,
      snapCurvesToLines: false,
    },
  },
  lowFidelityPhoto: {
    label: 'Low Fidelity Photo',
    description: 'Posterisasi foto artistik (12 warna) dengan bentuk vektor bersih.',
    defaults: {
      threshold: 128,
      maxColors: 12,
      pathTightness: 82,
      corners: 45,
      noiseMinArea: 10,
      ignoreWhite: false,
      snapCurvesToLines: false,
    },
  },
  colors3: {
    label: '3 Colors',
    description: 'Palet 3 warna solid untuk stensil, sablon DTF sederhana & emblem.',
    defaults: {
      threshold: 128,
      maxColors: 3,
      pathTightness: 86,
      corners: 76,
      noiseMinArea: 6,
      ignoreWhite: true,
      snapCurvesToLines: true,
    },
  },
  colors6: {
    label: '6 Colors',
    description: 'Palet 6 warna untuk logo, lencana, & ilustrasi bersih.',
    defaults: {
      threshold: 128,
      maxColors: 6,
      pathTightness: 88,
      corners: 76,
      noiseMinArea: 5,
      ignoreWhite: true,
      snapCurvesToLines: true,
    },
  },
  colors16: {
    label: '16 Colors',
    description: 'Palet 16 warna detail tinggi untuk ilustrasi kompleks & maskot.',
    defaults: {
      threshold: 128,
      maxColors: 16,
      pathTightness: 90,
      corners: 65,
      noiseMinArea: 5,
      ignoreWhite: true,
      snapCurvesToLines: false,
    },
  },
  grayscale: {
    label: 'Shades of Gray',
    description: 'Gradasi monokrom 8 tingkat untuk ilustrasi netral.',
    defaults: {
      threshold: 128,
      maxColors: 8,
      pathTightness: 82,
      corners: 55,
      noiseMinArea: 6,
      ignoreWhite: true,
      snapCurvesToLines: false,
    },
  },
  bw: {
    label: 'Black and White Logo',
    description: 'Siluet kontras tinggi 1-bit untuk stempel, teks, & cutting sticker.',
    defaults: {
      threshold: 128,
      maxColors: 2,
      pathTightness: 86,
      corners: 74,
      noiseMinArea: 4,
      ignoreWhite: true,
      snapCurvesToLines: true,
    },
  },
  sketchedArt: {
    label: 'Sketched Art',
    description: 'Menangkap goresan pensil & tinta dengan kontras halus.',
    defaults: {
      threshold: 158,
      maxColors: 2,
      pathTightness: 84,
      corners: 55,
      noiseMinArea: 3,
      ignoreWhite: true,
      snapCurvesToLines: false,
    },
  },
  silhouettes: {
    label: 'Silhouettes',
    description: 'Bentuk blok siluet solid dengan kurva tepi yang bersih.',
    defaults: {
      threshold: 165,
      maxColors: 2,
      pathTightness: 82,
      corners: 68,
      noiseMinArea: 8,
      ignoreWhite: true,
      snapCurvesToLines: true,
    },
  },
  lineart: {
    label: 'Line Art',
    description: 'Deteksi garis tepi Sobel untuk gambar sketsa & outline.',
    defaults: {
      threshold: 145,
      maxColors: 2,
      pathTightness: 86,
      corners: 68,
      noiseMinArea: 4,
      ignoreWhite: true,
      snapCurvesToLines: true,
    },
  },
  technicalDrawing: {
    label: 'Technical Drawing',
    description: 'Garis teknik CAD / blueprint presisi tinggi dengan sudut lurus tajam.',
    defaults: {
      threshold: 140,
      maxColors: 2,
      pathTightness: 92,
      corners: 92,
      noiseMinArea: 3,
      ignoreWhite: true,
      snapCurvesToLines: true,
    },
  },
  color: {
    label: 'Warna Ilustrasi (10 Warna)',
    description: 'Palet 10 warna tersegmentasi untuk poster & vektor flat.',
    defaults: {
      threshold: 128,
      maxColors: 10,
      pathTightness: 86,
      corners: 60,
      noiseMinArea: 5,
      ignoreWhite: true,
      snapCurvesToLines: false,
    },
  },
  photo: {
    label: 'Foto Detail (16 Warna)',
    description: 'Kuantisasi 16 warna dengan kontur halus menyerupai foto.',
    defaults: {
      threshold: 128,
      maxColors: 16,
      pathTightness: 88,
      corners: 40,
      noiseMinArea: 7,
      ignoreWhite: false,
      snapCurvesToLines: false,
    },
  },
  centerline: {
    label: 'Centerline (Single-Line)',
    description: 'Ekstrak garis tengah terbuka (single-stroke) untuk sketsa, TTD, dan engraving.',
    defaults: {
      threshold: 138,
      maxColors: 2,
      pathTightness: 82,
      corners: 45,
      noiseMinArea: 4,
      ignoreWhite: true,
      snapCurvesToLines: false,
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

const SRGB_TO_LINEAR_LUT = (() => {
  const lut = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const v = i / 255;
    lut[i] = v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  }
  return lut;
})();

function labPivot(t: number): number {
  return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
}

function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  const lr = SRGB_TO_LINEAR_LUT[clamp(Math.round(r), 0, 255)];
  const lg = SRGB_TO_LINEAR_LUT[clamp(Math.round(g), 0, 255)];
  const lb = SRGB_TO_LINEAR_LUT[clamp(Math.round(b), 0, 255)];

  const x = (0.4124564 * lr + 0.3575761 * lg + 0.1804375 * lb) / 0.95047;
  const y = 0.2126729 * lr + 0.7151522 * lg + 0.0721750 * lb;
  const z = (0.0193339 * lr + 0.1191920 * lg + 0.9503041 * lb) / 1.08883;

  const fx = labPivot(x);
  const fy = labPivot(y);
  const fz = labPivot(z);

  const L = 116 * fy - 16;
  const a = 500 * (fx - fy);
  const bVal = 200 * (fy - fz);
  return [L, a, bVal];
}

function colorDistSqRgb(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const rMean = (r1 + r2) * 0.5;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db;
}

function distSqToSegmentRgb(
  r: number,
  g: number,
  b: number,
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const vx = r2 - r1;
  const vy = g2 - g1;
  const vz = b2 - b1;
  const lenSq = vx * vx + vy * vy + vz * vz;
  if (lenSq < 1) return colorDistSqRgb(r, g, b, r1, g1, b1);
  const t = clamp(((r - r1) * vx + (g - g1) * vy + (b - b1) * vz) / lenSq, 0, 1);
  const pr = r1 + vx * t;
  const pg = g1 + vy * t;
  const pb = b1 + vz * t;
  return colorDistSqRgb(r, g, b, pr, pg, pb);
}

function quantizeBuffer(
  buffer: RasterBuffer,
  options: ImageTraceOptions
): { labels: Int32Array; palette: string[] } {
  const { width, height, data } = buffer;
  const total = width * height;
  const labels = new Int32Array(total).fill(-1);

  if (options.preset === 'lineart' || options.preset === 'technicalDrawing') {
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

  if (
    options.preset === 'bw' ||
    options.preset === 'default' ||
    options.preset === 'silhouettes' ||
    options.preset === 'sketchedArt'
  ) {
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

  // Perceptually weighted deterministic K-means color quantization with flat-interior seeding
  const k = clamp(Math.round(options.maxColors), 2, 24);
  const opaqueIndices: number[] = [];
  const flatIndices: number[] = [];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const idx = i * 4;
      if (data[idx + 3] < 96) continue;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      if (options.ignoreWhite && isNearWhite(r, g, b)) {
        continue;
      }
      opaqueIndices.push(i);

      if (x > 0 && x + 1 < width && y > 0 && y + 1 < height) {
        const lIdx = (i - 1) * 4;
        const rIdx = (i + 1) * 4;
        const uIdx = (i - width) * 4;
        const dIdx = (i + width) * 4;
        const maxDiff = Math.max(
          Math.abs(r - data[lIdx]) + Math.abs(g - data[lIdx + 1]) + Math.abs(b - data[lIdx + 2]),
          Math.abs(r - data[rIdx]) + Math.abs(g - data[rIdx + 1]) + Math.abs(b - data[rIdx + 2]),
          Math.abs(r - data[uIdx]) + Math.abs(g - data[uIdx + 1]) + Math.abs(b - data[uIdx + 2]),
          Math.abs(r - data[dIdx]) + Math.abs(g - data[dIdx + 1]) + Math.abs(b - data[dIdx + 2])
        );
        if (maxDiff <= 36) {
          flatIndices.push(i);
        }
      }
    }
  }
  if (opaqueIndices.length === 0) {
    return { labels, palette: [] };
  }

  // Precompute perceptual CIELAB coordinates for accurate K-means palette discovery
  const pxL = new Float32Array(total);
  const pxA = new Float32Array(total);
  const pxB = new Float32Array(total);
  for (const pIdx of opaqueIndices) {
    const [L, a, bVal] = rgbToLab(data[pIdx * 4], data[pIdx * 4 + 1], data[pIdx * 4 + 2]);
    pxL[pIdx] = L;
    pxA[pIdx] = a;
    pxB[pIdx] = bVal;
  }

  // Prefer flat interior pixels for seed selection so anti-aliased gray/pink fringe edges don't steal palette slots
  const seedPool =
    flatIndices.length >= Math.max(16, Math.floor(opaqueIndices.length * 0.16))
      ? flatIndices
      : opaqueIndices;

  // Pick most frequent quantized bucket in seedPool as initial dominant centroid
  const histCounts = new Map<number, { count: number; px: number }>();
  const histStep = Math.max(1, Math.floor(seedPool.length / 2600));
  let dominantPx = seedPool[0];
  let dominantCount = -1;
  for (let s = 0; s < seedPool.length; s += histStep) {
    const pIdx = seedPool[s];
    const idx = pIdx * 4;
    const key = ((data[idx] >> 4) << 8) | ((data[idx + 1] >> 4) << 4) | (data[idx + 2] >> 4);
    const entry = histCounts.get(key);
    if (entry) {
      entry.count++;
      if (entry.count > dominantCount) {
        dominantCount = entry.count;
        dominantPx = entry.px;
      }
    } else {
      histCounts.set(key, { count: 1, px: pIdx });
      if (dominantCount < 1) {
        dominantCount = 1;
        dominantPx = pIdx;
      }
    }
  }

  const centroids: Array<[number, number, number]> = [];
  const centroidsLab: Array<[number, number, number]> = [];
  centroids.push([data[dominantPx * 4], data[dominantPx * 4 + 1], data[dominantPx * 4 + 2]]);
  centroidsLab.push([pxL[dominantPx], pxA[dominantPx], pxB[dominantPx]]);

  const step = Math.max(1, Math.floor(seedPool.length / 1400));
  const sampleIndices: number[] = [];
  for (let s = 0; s < seedPool.length; s += step) {
    sampleIndices.push(seedPool[s]);
  }

  while (centroids.length < k) {
    let bestPx = -1;
    let bestDist = -1;
    for (const pIdx of sampleIndices) {
      const L = pxL[pIdx];
      const a = pxA[pIdx];
      const bVal = pxB[pIdx];
      let minDist = Infinity;
      for (const [cL, cA, cB] of centroidsLab) {
        const dL = L - cL;
        const da = a - cA;
        const db = bVal - cB;
        const d = dL * dL + da * da + db * db;
        if (d < minDist) minDist = d;
      }
      if (minDist > bestDist) {
        bestDist = minDist;
        bestPx = pIdx;
      }
    }
    if (bestPx < 0 || bestDist < 85) break;
    centroids.push([data[bestPx * 4], data[bestPx * 4 + 1], data[bestPx * 4 + 2]]);
    centroidsLab.push([pxL[bestPx], pxA[bestPx], pxB[bestPx]]);
  }

  const actualK = centroids.length;
  const sumR = new Float64Array(actualK);
  const sumG = new Float64Array(actualK);
  const sumB = new Float64Array(actualK);
  const sumL = new Float64Array(actualK);
  const sumA = new Float64Array(actualK);
  const sumLb = new Float64Array(actualK);
  const counts = new Float64Array(actualK);

  // Weight updates more strongly toward flat interior pixels when available
  const flatMask = new Uint8Array(total);
  for (const fp of flatIndices) flatMask[fp] = 1;
  const hasFlat = flatIndices.length >= 16;

  for (let iter = 0; iter < 10; iter++) {
    sumR.fill(0);
    sumG.fill(0);
    sumB.fill(0);
    sumL.fill(0);
    sumA.fill(0);
    sumLb.fill(0);
    counts.fill(0);

    for (const pIdx of opaqueIndices) {
      const L = pxL[pIdx];
      const a = pxA[pIdx];
      const bVal = pxB[pIdx];
      let bestC = 0;
      let bestD = Infinity;
      for (let c = 0; c < actualK; c++) {
        const [cL, cA, cB] = centroidsLab[c];
        const dL = L - cL;
        const da = a - cA;
        const db = bVal - cB;
        const d = dL * dL + da * da + db * db;
        if (d < bestD) {
          bestD = d;
          bestC = c;
        }
      }
      labels[pIdx] = bestC;
      const w = !hasFlat || flatMask[pIdx] ? 4 : 1;
      sumR[bestC] += data[pIdx * 4] * w;
      sumG[bestC] += data[pIdx * 4 + 1] * w;
      sumB[bestC] += data[pIdx * 4 + 2] * w;
      sumL[bestC] += L * w;
      sumA[bestC] += a * w;
      sumLb[bestC] += bVal * w;
      counts[bestC] += w;
    }

    for (let c = 0; c < actualK; c++) {
      if (counts[c] > 0) {
        centroids[c] = [sumR[c] / counts[c], sumG[c] / counts[c], sumB[c] / counts[c]];
        centroidsLab[c] = [sumL[c] / counts[c], sumA[c] / counts[c], sumLb[c] / counts[c]];
      }
    }
  }

  // Anti-alias edge de-haloing & transition-cluster removal for flat logo/illustration presets
  const isGraphicPreset =
    options.preset === 'logo' ||
    options.preset === 'colors3' ||
    options.preset === 'colors6' ||
    options.preset === 'colors16' ||
    options.preset === 'color';

  if (isGraphicPreset && width >= 4 && height >= 4) {
    // A) Eliminate whole anti-alias transition clusters (tiny flat interior & RGB lies on blend segment of two real regions)
    if (actualK >= 3) {
      const clusterTotal = new Int32Array(actualK);
      const clusterFlat = new Int32Array(actualK);
      for (const pIdx of opaqueIndices) {
        const c = labels[pIdx];
        if (c >= 0) {
          clusterTotal[c]++;
          if (flatMask[pIdx]) clusterFlat[c]++;
        }
      }
      const isTransitionCluster = new Uint8Array(actualK);
      const minFlatReq = Math.max(6, Math.round(opaqueIndices.length * 0.0025));
      for (let c = 0; c < actualK; c++) {
        if (clusterTotal[c] === 0) continue;
        if (clusterFlat[c] >= minFlatReq || clusterFlat[c] >= clusterTotal[c] * 0.16) continue;
        const [cr, cg, cb] = centroids[c];
        let liesOnBlend = false;
        for (let a = 0; a < actualK && !liesOnBlend; a++) {
          if (a === c || clusterTotal[a] <= clusterTotal[c]) continue;
          const cA = centroids[a];
          for (let bIdx = a + 1; bIdx < actualK; bIdx++) {
            if (bIdx === c || clusterTotal[bIdx] <= clusterTotal[c]) continue;
            const cB = centroids[bIdx];
            if (distSqToSegmentRgb(cr, cg, cb, cA[0], cA[1], cA[2], cB[0], cB[1], cB[2]) <= 2400) {
              liesOnBlend = true;
              break;
            }
          }
          if (!liesOnBlend && options.ignoreWhite) {
            if (distSqToSegmentRgb(cr, cg, cb, cA[0], cA[1], cA[2], 255, 255, 255) <= 2400) {
              liesOnBlend = true;
            }
          }
        }
        if (liesOnBlend) isTransitionCluster[c] = 1;
      }

      if (isTransitionCluster.some((v) => v === 1)) {
        for (const pIdx of opaqueIndices) {
          const cur = labels[pIdx];
          if (cur < 0 || !isTransitionCluster[cur]) continue;
          const r = data[pIdx * 4];
          const g = data[pIdx * 4 + 1];
          const b = data[pIdx * 4 + 2];
          let bestC = -1;
          let bestD = Infinity;
          for (let c = 0; c < actualK; c++) {
            if (isTransitionCluster[c] || clusterTotal[c] === 0) continue;
            const d = colorDistSqRgb(r, g, b, centroids[c][0], centroids[c][1], centroids[c][2]);
            if (d < bestD) {
              bestD = d;
              bestC = c;
            }
          }
          if (options.ignoreWhite) {
            const dWhite = colorDistSqRgb(r, g, b, 255, 255, 255);
            if (dWhite < bestD * 0.85) {
              labels[pIdx] = -1;
              continue;
            }
          }
          if (bestC >= 0) labels[pIdx] = bestC;
        }
      }
    }

    // B) 2-pass local anti-alias fringe removal along shared and background edges
    for (let pass = 0; pass < 2; pass++) {
      const nextLabels = new Int32Array(labels);
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const i = y * width + x;
          const curr = labels[i];
          if (curr < 0) continue;
          const n4 = [labels[i - 1], labels[i + 1], labels[i - width], labels[i + width]];
          let sameCount = 0;
          for (const nl of n4) {
            if (nl === curr) sameCount++;
          }
          if (sameCount >= 2) continue;

          const r = data[i * 4];
          const g = data[i * 4 + 1];
          const b = data[i * 4 + 2];

          const uniqueNbrs: number[] = [];
          for (const nl of n4) {
            if (nl >= 0 && nl !== curr && !uniqueNbrs.includes(nl)) uniqueNbrs.push(nl);
          }
          if (uniqueNbrs.length === 0) continue;

          const [cr, cg, cb] = centroids[curr];
          const distCurr = colorDistSqRgb(r, g, b, cr, cg, cb);
          // Protect pure solid thin lines whose pixel color closely matches their own centroid
          if (sameCount === 1 && distCurr <= 450) continue;

          let isFringe = false;
          if (uniqueNbrs.length >= 2) {
            for (let a = 0; a < uniqueNbrs.length && !isFringe; a++) {
              const cA = centroids[uniqueNbrs[a]];
              for (let bIdx = a + 1; bIdx < uniqueNbrs.length; bIdx++) {
                const cB = centroids[uniqueNbrs[bIdx]];
                const segDist = distSqToSegmentRgb(r, g, b, cA[0], cA[1], cA[2], cB[0], cB[1], cB[2]);
                if (segDist <= Math.max(950, distCurr * 1.45)) {
                  isFringe = true;
                  break;
                }
              }
            }
          } else if (n4.includes(-1)) {
            const cA = centroids[uniqueNbrs[0]];
            const segDist = distSqToSegmentRgb(r, g, b, cA[0], cA[1], cA[2], 255, 255, 255);
            if (segDist <= Math.max(950, distCurr * 1.45)) {
              isFringe = true;
            }
          }

          if (isFringe || sameCount === 0) {
            let bestNbr = uniqueNbrs[0];
            let bestD = Infinity;
            for (const nl of uniqueNbrs) {
              const cN = centroids[nl];
              const d = colorDistSqRgb(r, g, b, cN[0], cN[1], cN[2]);
              if (d < bestD) {
                bestD = d;
                bestNbr = nl;
              }
            }
            if (options.ignoreWhite && n4.includes(-1)) {
              const dWhite = colorDistSqRgb(r, g, b, 255, 255, 255);
              if (dWhite < bestD * 0.72) {
                nextLabels[i] = -1;
                continue;
              }
            }
            nextLabels[i] = bestNbr;
          }
        }
      }
      labels.set(nextLabels);
    }

    // C) Recompute final swatch hex strictly from flat interior pixels when available so colors stay vibrant
    const intSumR = new Float64Array(actualK);
    const intSumG = new Float64Array(actualK);
    const intSumB = new Float64Array(actualK);
    const intCnt = new Int32Array(actualK);
    for (const fp of flatIndices) {
      const c = labels[fp];
      if (c >= 0) {
        intSumR[c] += data[fp * 4];
        intSumG[c] += data[fp * 4 + 1];
        intSumB[c] += data[fp * 4 + 2];
        intCnt[c]++;
      }
    }
    for (let c = 0; c < actualK; c++) {
      if (intCnt[c] >= 4) {
        centroids[c] = [intSumR[c] / intCnt[c], intSumG[c] / intCnt[c], intSumB[c] / intCnt[c]];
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

function rdpOpenPoints(pts: GridPoint[], eps: number): GridPoint[] {
  if (pts.length <= 2) return pts;
  const perpDist = (p: GridPoint, a: GridPoint, b: GridPoint) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
    return Math.abs(dy * p.x - dx * p.y + b.x * a.y - b.y * a.x) / Math.sqrt(lenSq);
  };
  let maxD = 0;
  let idx = 0;
  const end = pts.length - 1;
  for (let i = 1; i < end; i++) {
    const d = perpDist(pts[i], pts[0], pts[end]);
    if (d > maxD) {
      maxD = d;
      idx = i;
    }
  }
  if (maxD > eps) {
    const l = rdpOpenPoints(pts.slice(0, idx + 1), eps);
    const r = rdpOpenPoints(pts.slice(idx), eps);
    return [...l.slice(0, -1), ...r];
  }
  return [pts[0], pts[end]];
}

function rdpClosedPoints(pts: GridPoint[], eps: number): GridPoint[] {
  if (pts.length <= 4) return pts;
  const closedSeq = [...pts, pts[0]];
  const simplified = rdpOpenPoints(closedSeq, eps);
  if (simplified.length > 1) simplified.pop();
  return simplified.length >= 3 ? simplified : pts;
}

/**
 * Corner-preserving sub-pixel contour relaxation (runs in normalized 1px grid coordinates):
 * Smooths pixel-staircase diagonal edges while locking genuine geometric corners
 * (including multi-scale corners on small typography) and bounding displacement <= 0.44px
 * so thin stems, serifs, and tight letter counters never melt or pinch.
 */
function smoothCornerPreservingPolygon(
  pts: GridPoint[],
  stepSizePx: number,
  cornersSetting: number,
  passes = 3,
  pinEndpoints = false
): GridPoint[] {
  if (pts.length <= 4) return pts;
  const cornerLockCos = Math.cos(((148 - cornersSetting * 0.55) * Math.PI) / 180);
  const maxShift = stepSizePx * (passes >= 3 ? 0.44 : 0.38);
  const orig = pts;
  let curr = pts;

  const locked = new Uint8Array(pts.length);
  if (pinEndpoints) {
    locked[0] = 1;
    locked[pts.length - 1] = 1;
  }
  if (cornersSetting >= 35) {
    const startIdx = pinEndpoints ? 1 : 0;
    const endIdx = pinEndpoints ? pts.length - 1 : pts.length;
    for (let i = startIdx; i < endIdx; i++) {
      const pPrev1 = pts[(i - 1 + pts.length) % pts.length];
      const pCurr = pts[i];
      const pNext1 = pts[(i + 1) % pts.length];
      const v1x = pCurr.x - pPrev1.x;
      const v1y = pCurr.y - pPrev1.y;
      const v2x = pNext1.x - pCurr.x;
      const v2y = pNext1.y - pCurr.y;
      const l1 = Math.hypot(v1x, v1y);
      const l2 = Math.hypot(v2x, v2y);

      if (l1 >= stepSizePx * 1.9 && l2 >= stepSizePx * 1.9) {
        const cos1 = (v1x * v2x + v1y * v2y) / (l1 * l2);
        if (cos1 < cornerLockCos) {
          locked[i] = 1;
          continue;
        }
      }

      if (pts.length >= 6 && (!pinEndpoints || (i >= 2 && i <= pts.length - 3))) {
        const pPrev2 = pts[(i - 2 + pts.length) % pts.length];
        const pNext2 = pts[(i + 2) % pts.length];
        const mv1x = pCurr.x - pPrev2.x;
        const mv1y = pCurr.y - pPrev2.y;
        const mv2x = pNext2.x - pCurr.x;
        const mv2y = pNext2.y - pCurr.y;
        const ml1 = Math.hypot(mv1x, mv1y);
        const ml2 = Math.hypot(mv2x, mv2y);
        if (ml1 >= stepSizePx * 2.2 && ml2 >= stepSizePx * 2.2) {
          const mcos = (mv1x * mv2x + mv1y * mv2y) / (ml1 * ml2);
          if (mcos < Math.cos(((128 - cornersSetting * 0.45) * Math.PI) / 180)) {
            locked[i] = 1;
          }
        }
      }
    }
  }

  for (let pass = 0; pass < passes; pass++) {
    const next: GridPoint[] = [];
    for (let i = 0; i < curr.length; i++) {
      const p = curr[i];
      if (locked[i]) {
        next.push(p);
        continue;
      }
      const prev = curr[(i - 1 + curr.length) % curr.length];
      const nxt = curr[(i + 1) % curr.length];
      let nx = 0.25 * prev.x + 0.5 * p.x + 0.25 * nxt.x;
      let ny = 0.25 * prev.y + 0.5 * p.y + 0.25 * nxt.y;
      const ox = orig[i].x;
      const oy = orig[i].y;
      const d = Math.hypot(nx - ox, ny - oy);
      if (d > maxShift && d > 1e-6) {
        const s = maxShift / d;
        nx = ox + (nx - ox) * s;
        ny = oy + (ny - oy) * s;
      }
      next.push({ x: nx, y: ny });
    }
    curr = next;
  }
  return curr;
}

function flattenNearlyStraightCurves(
  anchors: AnchorPoint[],
  maxDeviatePx = 0.25,
  closed = true
): AnchorPoint[] {
  if (anchors.length < (closed ? 3 : 2)) return anchors;
  const limit = closed ? anchors.length : anchors.length - 1;
  const nextArr = anchors.map((pt) => ({ ...pt }));
  for (let idx = 0; idx < limit; idx++) {
    const nextIdx = (idx + 1) % anchors.length;
    const pt = nextArr[idx];
    const nextPt = nextArr[nextIdx];
    if (!pt.handleOut && !nextPt.handleIn) continue;
    const hOutLen = Math.hypot(pt.handleOut?.dx ?? 0, pt.handleOut?.dy ?? 0);
    const hInLen = Math.hypot(nextPt.handleIn?.dx ?? 0, nextPt.handleIn?.dy ?? 0);
    if (hOutLen <= maxDeviatePx && hInLen <= maxDeviatePx) {
      nextArr[idx] = { ...pt, handleOut: undefined };
      nextArr[nextIdx] = { ...nextPt, handleIn: undefined };
    }
  }
  return nextArr;
}

function fitAnchorsWithCorners(
  pts: GridPoint[],
  cornersSetting: number,
  snapCurvesToLines = true,
  isSmallFeature = false,
  closed = true
): AnchorPoint[] {
  if (pts.length < (closed ? 3 : 2)) {
    return pts.map((p) => ({ x: round2(p.x), y: round2(p.y) }));
  }
  const smoothRatio = clamp((100 - cornersSetting) / 100, 0, 1);
  if (smoothRatio < 0.04) {
    return pts.map((p) => ({ x: round2(p.x), y: round2(p.y), smooth: false }));
  }

  const cornerAngleDeg = clamp(24 + cornersSetting * 0.52, 24, 78);
  const baseTol = clamp(0.24 + smoothRatio * 0.96, 0.24, 1.35);
  const errorTol = isSmallFeature ? Math.max(0.2, baseTol * 0.68) : baseTol;
  const fitted = fitPolygonToCubicAnchors(pts, closed, {
    errorTolerance: errorTol,
    cornerAngleDeg,
    maxCornerEdgePx: isSmallFeature ? 80 : 180,
  });
  return snapCurvesToLines
    ? flattenNearlyStraightCurves(fitted, isSmallFeature ? 0.18 : 0.26, closed)
    : fitted;
}

function reverseOpenAnchorChain(chain: AnchorPoint[]): AnchorPoint[] {
  const out: AnchorPoint[] = [];
  for (let i = chain.length - 1; i >= 0; i--) {
    const pt = chain[i];
    out.push({
      x: pt.x,
      y: pt.y,
      smooth: pt.smooth,
      handleIn: pt.handleOut ? { dx: pt.handleOut.dx, dy: pt.handleOut.dy } : undefined,
      handleOut: pt.handleIn ? { dx: pt.handleIn.dx, dy: pt.handleIn.dy } : undefined,
    });
  }
  return out;
}

function mapPixelAnchorsToTarget(
  anchors: AnchorPoint[],
  targetBounds: BoundingBox,
  scaleX: number,
  scaleY: number
): AnchorPoint[] {
  return anchors.map((pt) => ({
    ...pt,
    x: round2(targetBounds.x + pt.x * scaleX),
    y: round2(targetBounds.y + pt.y * scaleY),
    handleIn: pt.handleIn
      ? { dx: round2(pt.handleIn.dx * scaleX), dy: round2(pt.handleIn.dy * scaleY) }
      : undefined,
    handleOut: pt.handleOut
      ? { dx: round2(pt.handleOut.dx * scaleX), dy: round2(pt.handleOut.dy * scaleY) }
      : undefined,
  }));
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

/**
 * Absorbs tiny noise speckles (< minArea) into their dominant adjacent foreground color
 * so internal regions never develop empty pinholes, while isolated background dust becomes -1.
 */
function absorbSmallLabelComponents(
  labels: Int32Array,
  width: number,
  height: number,
  minArea: number
): void {
  if (minArea <= 1) return;
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);

  for (let i = 0; i < total; i++) {
    const colorIdx = labels[i];
    if (colorIdx < 0 || visited[i]) continue;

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
      if (px > 0 && !visited[p - 1] && labels[p - 1] === colorIdx) {
        visited[p - 1] = 1;
        queue[tail++] = p - 1;
      }
      if (px + 1 < width && !visited[p + 1] && labels[p + 1] === colorIdx) {
        visited[p + 1] = 1;
        queue[tail++] = p + 1;
      }
      if (py > 0 && !visited[p - width] && labels[p - width] === colorIdx) {
        visited[p - width] = 1;
        queue[tail++] = p - width;
      }
      if (py + 1 < height && !visited[p + width] && labels[p + width] === colorIdx) {
        visited[p + width] = 1;
        queue[tail++] = p + width;
      }
    }

    if (pixels.length >= minArea) continue;

    const fgCounts = new Map<number, number>();
    let bgCount = 0;
    for (const p of pixels) {
      const px = p % width;
      const py = Math.floor(p / width);
      const nbs = [
        px > 0 ? labels[p - 1] : -1,
        px + 1 < width ? labels[p + 1] : -1,
        py > 0 ? labels[p - width] : -1,
        py + 1 < height ? labels[p + width] : -1,
      ];
      for (const nl of nbs) {
        if (nl === colorIdx) continue;
        if (nl < 0) bgCount++;
        else fgCounts.set(nl, (fgCounts.get(nl) ?? 0) + 1);
      }
    }

    let bestNbr = -1;
    let bestCount = 0;
    for (const [nl, cnt] of fgCounts.entries()) {
      if (cnt > bestCount) {
        bestCount = cnt;
        bestNbr = nl;
      }
    }
    const replacement = bestNbr >= 0 && bgCount <= bestCount * 2 ? bestNbr : -1;
    for (const p of pixels) {
      labels[p] = replacement;
    }
  }
}

function isTopologicalJunction(
  vx: number,
  vy: number,
  labels: Int32Array,
  width: number,
  height: number
): boolean {
  const getL = (px: number, py: number) =>
    px >= 0 && py >= 0 && px < width && py < height ? labels[py * width + px] : -1;
  const tl = getL(vx - 1, vy - 1);
  const tr = getL(vx, vy - 1);
  const bl = getL(vx - 1, vy);
  const br = getL(vx, vy);

  let distinct = 1;
  if (tr !== tl) distinct++;
  if (bl !== tl && bl !== tr) distinct++;
  if (br !== tl && br !== tr && br !== bl) distinct++;
  if (distinct >= 3) return true;
  // Checkerboard saddle (A B / B A) must also stay pinned as junction
  return tl === br && tr === bl && tl !== tr;
}

export function traceRasterBufferToPaths(
  rawBuffer: RasterBuffer,
  targetBounds: BoundingBox,
  options: ImageTraceOptions,
  layerId: string
): ImageTraceResult {
  let work = downscaleBuffer(rawBuffer, 1400);
  if (
    options.preset === 'photo' ||
    options.preset === 'highFidelityPhoto' ||
    options.preset === 'lowFidelityPhoto' ||
    options.preset === 'color' ||
    options.preset === 'colors3' ||
    options.preset === 'colors6' ||
    options.preset === 'colors16' ||
    options.preset === 'logo'
  ) {
    const sigma =
      options.preset === 'logo' || options.preset === 'colors3' || options.preset === 'colors6'
        ? 14
        : 24;
    work = bilateralSmoothBuffer(work, sigma);
  }
  if (options.preset === 'centerline') {
    return traceCenterlinePaths(work, targetBounds, options, layerId);
  }

  const { width, height } = work;
  const { labels, palette } = quantizeBuffer(work, options);
  const minArea = Math.max(1, options.noiseMinArea);
  absorbSmallLabelComponents(labels, width, height, minArea);

  const total = width * height;
  const visited = new Uint8Array(total);
  const mask = new Uint8Array(total);
  const queue = new Int32Array(total);

  const scaleX = targetBounds.width / Math.max(1, width);
  const scaleY = targetBounds.height / Math.max(1, height);
  // Scale-invariant pixel-space RDP tolerance: Tightness 100 => 0.14px; lower => up to 2.1px
  const baseEpsPx = clamp(2.05 - (options.pathTightness / 100) * 1.91, 0.14, 2.1);

  // Cache processed open Bezier chains by canonical boundary signature so adjacent shapes match to 0.00px
  const sharedChainCache = new Map<string, AnchorPoint[]>();

  const fitClosedLoop = (rawLoop: GridPoint[]): { ring: AnchorPoint[]; rawArea: number } | null => {
    const rawArea = signedAreaScreen(rawLoop);
    const junctionIndices: number[] = [];
    for (let idx = 0; idx < rawLoop.length; idx++) {
      if (isTopologicalJunction(rawLoop[idx].x, rawLoop[idx].y, labels, width, height)) {
        junctionIndices.push(idx);
      }
    }

    if (junctionIndices.length === 0) {
      const collapsed = collapseCollinearGrid(rawLoop);
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const pt of collapsed) {
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
      }
      const loopExtentPx = Math.max(maxX - minX, maxY - minY);
      const isSmallFeature = loopExtentPx < 30;
      const relaxed =
        options.preset === 'technicalDrawing'
          ? collapsed
          : smoothCornerPreservingPolygon(
              collapsed,
              1,
              options.corners,
              isSmallFeature ? 2 : 3,
              false
            );
      const loopEps = isSmallFeature ? Math.max(0.12, baseEpsPx * 0.65) : baseEpsPx;
      const simplified = rdpClosedPoints(relaxed, loopEps);
      if (simplified.length < 3) return null;
      const fittedPx = fitAnchorsWithCorners(
        simplified,
        options.corners,
        options.snapCurvesToLines ?? true,
        isSmallFeature,
        true
      );
      return {
        ring: mapPixelAnchorsToTarget(fittedPx, targetBounds, scaleX, scaleY),
        rawArea,
      };
    }

    // Planar shared-boundary decomposition across T/Y junctions
    const chains: AnchorPoint[][] = [];
    const m = junctionIndices.length;
    for (let c = 0; c < m; c++) {
      const startIdx = junctionIndices[c];
      const endIdx = junctionIndices[(c + 1) % m];
      const rawChain: GridPoint[] = [];
      let cur = startIdx;
      let guard = 0;
      while (guard++ <= rawLoop.length + 1) {
        rawChain.push(rawLoop[cur]);
        if (cur === endIdx && rawChain.length > 1) break;
        cur = (cur + 1) % rawLoop.length;
      }
      if (rawChain.length < 2) continue;

      const pStart = rawChain[0];
      const pEnd = rawChain[rawChain.length - 1];
      let forward = true;
      if (pStart.x !== pEnd.x || pStart.y !== pEnd.y) {
        forward = pStart.x < pEnd.x || (pStart.x === pEnd.x && pStart.y < pEnd.y);
      } else if (rawChain.length >= 3) {
        const p1 = rawChain[1];
        const p2 = rawChain[rawChain.length - 2];
        forward = p1.x < p2.x || (p1.x === p2.x && p1.y < p2.y);
      }

      const canonRaw = forward ? rawChain : [...rawChain].reverse();
      const midPt = canonRaw[Math.floor(canonRaw.length / 2)];
      const key = `${canonRaw[0].x},${canonRaw[0].y}|${canonRaw[1]?.x ?? 0},${canonRaw[1]?.y ?? 0}|${midPt.x},${midPt.y}|${canonRaw[canonRaw.length - 1].x},${canonRaw[canonRaw.length - 1].y}|${canonRaw.length}`;

      let canonAnchors = sharedChainCache.get(key);
      if (!canonAnchors) {
        // Collapse interior collinear steps while keeping exact pinned junction endpoints
        const collapsedChain: GridPoint[] = [canonRaw[0]];
        for (let i = 1; i < canonRaw.length - 1; i++) {
          const prev = collapsedChain[collapsedChain.length - 1];
          const pt = canonRaw[i];
          const next = canonRaw[i + 1];
          const dx1 = pt.x - prev.x;
          const dy1 = pt.y - prev.y;
          const dx2 = next.x - pt.x;
          const dy2 = next.y - pt.y;
          if (dx1 * dy2 - dy1 * dx2 !== 0) {
            collapsedChain.push(pt);
          }
        }
        collapsedChain.push(canonRaw[canonRaw.length - 1]);

        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (const pt of collapsedChain) {
          if (pt.x < minX) minX = pt.x;
          if (pt.x > maxX) maxX = pt.x;
          if (pt.y < minY) minY = pt.y;
          if (pt.y > maxY) maxY = pt.y;
        }
        const extentPx = Math.max(maxX - minX, maxY - minY);
        const isSmallChain = extentPx < 24;
        const relaxedChain =
          options.preset === 'technicalDrawing' || collapsedChain.length <= 3
            ? collapsedChain
            : smoothCornerPreservingPolygon(
                collapsedChain,
                1,
                options.corners,
                isSmallChain ? 2 : 3,
                true
              );
        const chainEps = isSmallChain ? Math.max(0.12, baseEpsPx * 0.65) : baseEpsPx;
        const simplifiedChain = rdpOpenPoints(relaxedChain, chainEps);
        canonAnchors = fitAnchorsWithCorners(
          simplifiedChain,
          options.corners,
          options.snapCurvesToLines ?? true,
          isSmallChain,
          false
        );
        sharedChainCache.set(key, canonAnchors);
      }

      const oriented = forward ? canonAnchors : reverseOpenAnchorChain(canonAnchors);
      if (oriented.length >= 2) {
        chains.push(oriented);
      }
    }

    if (chains.length === 0) return null;
    const stitched: AnchorPoint[] = [];
    for (let c = 0; c < chains.length; c++) {
      const curChain = chains[c];
      const prevChain = chains[(c - 1 + chains.length) % chains.length];
      const incomingHandle = prevChain[prevChain.length - 1]?.handleIn;
      stitched.push({
        ...curChain[0],
        smooth: false,
        handleIn: incomingHandle,
      });
      for (let i = 1; i < curChain.length - 1; i++) {
        stitched.push(curChain[i]);
      }
    }
    if (stitched.length < 3) return null;
    return {
      ring: mapPixelAnchorsToTarget(stitched, targetBounds, scaleX, scaleY),
      rawArea,
    };
  };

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

    if (pixels.length < minArea) {
      continue;
    }

    for (const p of pixels) mask[p] = 1;
    const rawLoops = traceComponentLoops(pixels, mask, width, height);
    for (const p of pixels) mask[p] = 0;

    if (rawLoops.length === 0) continue;

    const outers: Array<{ ring: AnchorPoint[]; area: number }> = [];
    const holeRings: AnchorPoint[][] = [];

    for (const rawLoop of rawLoops) {
      const fitted = fitClosedLoop(rawLoop);
      if (!fitted) continue;
      if (fitted.rawArea >= 0) {
        outers.push({ ring: fitted.ring, area: Math.abs(fitted.rawArea) });
      } else {
        holeRings.push(fitted.ring);
      }
    }

    if (outers.length === 0) continue;

    // Sort outer loops smallest first so holes attach to tightest enclosing outer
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
  maxDim = 1400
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
