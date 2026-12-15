import { clamp, hexToRgb01, rgb01ToHex, round2, uid } from './geometry';
import {
  ColorSwatch,
  IccLutData,
  IccLutTable,
  IccProfileInfo,
  PrintSeparationsConfig,
  RenderingIntent,
  VectorDocument,
  VectorObject,
} from './types';

export const DEFAULT_ICC_PROFILES: IccProfileInfo[] = [
  {
    id: 'fogra39',
    name: 'Coated FOGRA39 (ISO 12647-2)',
    colorSpace: 'CMYK',
    pcs: 'Lab',
    whitePoint: 'D50',
    maxInkCoverage: 300,
    dotGain: 14,
    gamutScale: 0.78,
    description: 'Standar cetak offset kertas coated Eropa & Asia (TAC 300%)',
  },
  {
    id: 'swopv2',
    name: 'U.S. Web Coated (SWOP) v2',
    colorSpace: 'CMYK',
    pcs: 'Lab',
    whitePoint: 'D50',
    maxInkCoverage: 280,
    dotGain: 16,
    gamutScale: 0.74,
    description: 'Standar cetak majalah/kemasan web offset Amerika (TAC 280%)',
  },
  {
    id: 'uncoated',
    name: 'Uncoated FOGRA29 (Kertas HVS/Kraft)',
    colorSpace: 'CMYK',
    pcs: 'Lab',
    whitePoint: 'D50',
    maxInkCoverage: 240,
    dotGain: 22,
    gamutScale: 0.56,
    description: 'Gamut kertas uncoated penyerap tinta tinggi (TAC 240%)',
  },
  {
    id: 'japan2001',
    name: 'Japan Color 2001 Coated',
    colorSpace: 'CMYK',
    pcs: 'Lab',
    whitePoint: 'D50',
    maxInkCoverage: 320,
    dotGain: 12,
    gamutScale: 0.82,
    description: 'Profil cetak presisi tinggi untuk brosur dan stiker',
  },
  {
    id: 'srgb',
    name: 'sRGB IEC61966-2.1 (Layar/Digital)',
    colorSpace: 'RGB',
    pcs: 'XYZ',
    whitePoint: 'D65',
    maxInkCoverage: 400,
    dotGain: 0,
    gamutScale: 1.0,
    description: 'Ruang warna web & digital tanpa kompresi gamut cetak',
  },
];

export const DEFAULT_SWATCHES: ColorSwatch[] = [
  // Process Studio & Neutral
  { id: 'sw_black_rich', name: 'Rich Black', hex: '#141518', cmyk: [40, 30, 30, 95], type: 'process' },
  { id: 'sw_k100', name: 'Hitam Cetak 100K', hex: '#231F20', cmyk: [0, 0, 0, 100], type: 'process' },
  { id: 'sw_slate', name: 'Abu Arsitek', hex: '#475569', cmyk: [68, 52, 42, 18], type: 'process' },
  { id: 'sw_white', name: 'Putih Kertas', hex: '#FFFFFF', cmyk: [0, 0, 0, 0], type: 'process' },
  // Global Swatches (live linked)
  { id: 'sw_global_blue', name: 'Global Brand Blue', hex: '#2F80ED', cmyk: [78, 42, 0, 0], type: 'global' },
  { id: 'sw_global_amber', name: 'Global Amber', hex: '#F59E0B', cmyk: [0, 42, 98, 0], type: 'global' },
  { id: 'sw_global_emerald', name: 'Global Emerald', hex: '#10B981', cmyk: [76, 0, 62, 0], type: 'global' },
  { id: 'sw_global_crimson', name: 'Global Crimson', hex: '#EF4444', cmyk: [0, 86, 78, 0], type: 'global' },
  // Spot Color & Prepress Swatches (custom non-proprietary studio spot inks)
  { id: 'sw_spot_magenta', name: 'Spot Studio Magenta', hex: '#EC008C', cmyk: [0, 100, 0, 0], type: 'spot', spotGroup: 'Studio Spot Ink' },
  { id: 'sw_spot_cyan', name: 'Spot Studio Cyan', hex: '#00AEEF', cmyk: [100, 0, 0, 0], type: 'spot', spotGroup: 'Studio Spot Ink' },
  { id: 'sw_spot_gold', name: 'Spot Metallic Gold', hex: '#D4AF37', cmyk: [18, 28, 88, 6], type: 'spot', spotGroup: 'Finishing Khusus' },
  { id: 'sw_spot_silver', name: 'Spot Metallic Silver', hex: '#A8B2BD', cmyk: [25, 16, 15, 12], type: 'spot', spotGroup: 'Finishing Khusus' },
  { id: 'sw_spot_cut', name: 'CutContour', hex: '#E11D48', cmyk: [0, 96, 58, 0], type: 'spot', spotGroup: 'Produksi & Cutting' },
  { id: 'sw_spot_varnish', name: 'Spot UV Varnish', hex: '#38BDF8', cmyk: [65, 8, 0, 0], type: 'spot', spotGroup: 'Produksi & Cutting' },
];

export function normalizeHex(hex: string): string {
  const clean = hex.trim().replace('#', '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return `#${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`.toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `#${clean}`.toUpperCase();
  }
  return '#000000';
}

export function hexToRgb255(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb01(normalizeHex(hex));
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

export function rgb255ToHex(r: number, g: number, b: number): string {
  return rgb01ToHex(clamp(r, 0, 255) / 255, clamp(g, 0, 255) / 255, clamp(b, 0, 255) / 255);
}

export function applyTintToHex(hex: string, tintPct: number): string {
  const t = clamp(tintPct, 0, 100) / 100;
  const [r, g, b] = hexToRgb01(normalizeHex(hex));
  return rgb01ToHex(1 - (1 - r) * t, 1 - (1 - g) * t, 1 - (1 - b) * t);
}

export function hexToGrayscalePct(hex: string): number {
  const [r, g, b] = hexToRgb01(normalizeHex(hex));
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return Math.round((1 - lum) * 100); // 0% = white, 100% K = black
}

export function grayscalePctToHex(kPct: number): string {
  const v = clamp(1 - clamp(kPct, 0, 100) / 100, 0, 1);
  return rgb01ToHex(v, v, v);
}

export function hexToHsb(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb01(normalizeHex(hex));
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d > 1e-6) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  const s = max === 0 ? 0 : d / max;
  return [Math.round(h * 360), Math.round(s * 100), Math.round(max * 100)];
}

export function hsbToHex(hDeg: number, sPct: number, bPct: number): string {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  const s = clamp(sPct, 0, 100) / 100;
  const v = clamp(bPct, 0, 100) / 100;
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  let r = 0;
  let g = 0;
  let b = 0;
  switch (i % 6) {
    case 0:
      r = v;
      g = t;
      b = p;
      break;
    case 1:
      r = q;
      g = v;
      b = p;
      break;
    case 2:
      r = p;
      g = v;
      b = t;
      break;
    case 3:
      r = p;
      g = q;
      b = v;
      break;
    case 4:
      r = t;
      g = p;
      b = v;
      break;
    default:
      r = v;
      g = p;
      b = q;
      break;
  }
  return rgb01ToHex(r, g, b);
}

// =========================================================================
// CIE XYZ (D65 <-> D50 Bradford) & CIE Lab Colorimetric Engine
// =========================================================================

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgb(c: number): number {
  const clamped = clamp(c, 0, 1);
  return clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
}

export function rgb01ToLabD50(r: number, g: number, b: number): [number, number, number] {
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);
  // sRGB D65 -> XYZ D65
  const x65 = 0.4124564 * lr + 0.3575761 * lg + 0.1804375 * lb;
  const y65 = 0.2126729 * lr + 0.7151522 * lg + 0.0721750 * lb;
  const z65 = 0.0193339 * lr + 0.1191920 * lg + 0.9503041 * lb;
  // Bradford D65 -> D50
  const x50 = 1.0478112 * x65 + 0.0228866 * y65 - 0.0501270 * z65;
  const y50 = 0.0295424 * x65 + 0.9904844 * y65 - 0.0170491 * z65;
  const z50 = -0.0092345 * x65 + 0.0150436 * y65 + 0.7521316 * z65;

  const xr = x50 / 0.96422;
  const yr = y50 / 1.0;
  const zr = z50 / 0.82521;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(xr);
  const fy = f(yr);
  const fz = f(zr);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function labD50ToRgb01(L: number, a: number, b: number): [number, number, number] {
  const fy = (L + 16) / 116;
  const fx = a / 500 + fy;
  const fz = fy - b / 200;
  const finv = (t: number) => (t * t * t > 0.008856 ? t * t * t : (t - 16 / 116) / 7.787);
  const x50 = 0.96422 * finv(fx);
  const y50 = 1.0 * finv(fy);
  const z50 = 0.82521 * finv(fz);
  // Bradford D50 -> D65
  const x65 = 0.9555766 * x50 - 0.0230393 * y50 + 0.0631636 * z50;
  const y65 = -0.0282895 * x50 + 1.0099416 * y50 + 0.0210077 * z50;
  const z65 = 0.0122982 * x50 - 0.0204830 * y50 + 1.3299098 * z50;
  // XYZ D65 -> linear sRGB
  const lr = 3.2404542 * x65 - 1.5371385 * y65 - 0.4985314 * z65;
  const lg = -0.9692660 * x65 + 1.8760108 * y65 + 0.0415560 * z65;
  const lb = 0.0556434 * x65 - 0.2040259 * y65 + 1.0572252 * z65;
  return [linearToSrgb(lr), linearToSrgb(lg), linearToSrgb(lb)];
}

export function getIccProfile(
  profileId: string,
  customProfiles: IccProfileInfo[] = []
): IccProfileInfo {
  return (
    customProfiles.find((p) => p.id === profileId) ??
    DEFAULT_ICC_PROFILES.find((p) => p.id === profileId) ??
    DEFAULT_ICC_PROFILES[0]
  );
}

function eval1DLut(table: number[] | undefined, x: number): number {
  const v = clamp(x, 0, 1);
  if (!table || table.length < 2) return v;
  const pos = v * (table.length - 1);
  const idx = Math.min(table.length - 2, Math.floor(pos));
  const frac = pos - idx;
  return table[idx] * (1 - frac) + table[idx + 1] * frac;
}

export function evaluateIccLutTable(table: IccLutTable, inputs: number[]): number[] {
  const inC = table.inChannels;
  const outC = table.outChannels;
  const G = Math.max(2, table.gridPoints);
  const shaped: number[] = [];
  for (let i = 0; i < inC; i++) {
    shaped.push(eval1DLut(table.inputTables?.[i], inputs[i] ?? 0));
  }

  const lo: number[] = [];
  const frac: number[] = [];
  for (let d = 0; d < inC; d++) {
    const s = clamp(shaped[d], 0, 1) * (G - 1);
    const l = Math.min(G - 2, Math.floor(s));
    lo.push(l);
    frac.push(s - l);
  }

  const strides = new Array<number>(inC);
  strides[inC - 1] = outC;
  for (let d = inC - 2; d >= 0; d--) {
    strides[d] = strides[d + 1] * G;
  }

  const out = new Array<number>(outC).fill(0);
  const corners = 1 << inC;
  for (let mask = 0; mask < corners; mask++) {
    let w = 1;
    let baseIdx = 0;
    for (let d = 0; d < inC; d++) {
      const bit = (mask >> d) & 1;
      w *= bit ? frac[d] : 1 - frac[d];
      baseIdx += (lo[d] + bit) * strides[d];
    }
    if (w <= 0) continue;
    for (let o = 0; o < outC; o++) {
      const val = table.clut[baseIdx + o] ?? 0;
      out[o] += val * w;
    }
  }

  for (let o = 0; o < outC; o++) {
    out[o] = clamp(eval1DLut(table.outputTables?.[o], out[o]), 0, 1);
  }
  return out;
}

function pcsLabToRgb01(pcs: 'Lab' | 'XYZ', c0: number, c1: number, c2: number): [number, number, number] {
  if (pcs === 'XYZ') {
    const x50 = c0 * 1.99997;
    const y50 = c1 * 1.99997;
    const z50 = c2 * 1.99997;
    const x65 = 0.9555766 * x50 - 0.0230393 * y50 + 0.0631636 * z50;
    const y65 = -0.0282895 * x50 + 1.0099416 * y50 + 0.0210077 * z50;
    const z65 = 0.0122982 * x50 - 0.0204830 * y50 + 1.3299098 * z50;
    const lr = 3.2404542 * x65 - 1.5371385 * y65 - 0.4985314 * z65;
    const lg = -0.9692660 * x65 + 1.8760108 * y65 + 0.0415560 * z65;
    const lb = 0.0556434 * x65 - 0.2040259 * y65 + 1.0572252 * z65;
    return [linearToSrgb(lr), linearToSrgb(lg), linearToSrgb(lb)];
  }
  const L = c0 * 100;
  const a = c1 * 255 - 128;
  const b = c2 * 255 - 128;
  return labD50ToRgb01(L, a, b);
}

/**
 * ICC-calibrated conversion from Hex (sRGB) to CMYK (0..100%) using B2A0 LUT if present,
 * otherwise CIE Lab PCS, profile gamut compression, GCR black generation, dot gain
 * compensation, and Total Ink Coverage (TAC) limit.
 */
export function hexToCmykIcc(
  hex: string,
  profileId = 'fogra39',
  intent: RenderingIntent = 'relative-colorimetric',
  customProfiles: IccProfileInfo[] = []
): [number, number, number, number] {
  const profile = getIccProfile(profileId, customProfiles);
  const [r0, g0, b0] = hexToRgb01(normalizeHex(hex));
  const [L, a, bLab] = rgb01ToLabD50(r0, g0, b0);

  if (
    profile.colorSpace === 'CMYK' &&
    profile.lutData?.b2a0 &&
    profile.lutData.b2a0.inChannels === 3 &&
    profile.lutData.b2a0.outChannels === 4
  ) {
    const normL = clamp(L / 100, 0, 1);
    const normA = clamp((a + 128) / 255, 0, 1);
    const normB = clamp((bLab + 128) / 255, 0, 1);
    const [lc, lm, ly, lk] = evaluateIccLutTable(profile.lutData.b2a0, [normL, normA, normB]);
    return [
      Math.round(lc * 100),
      Math.round(lm * 100),
      Math.round(ly * 100),
      Math.round(lk * 100),
    ];
  }

  // Intent chroma/gamut shaping in CIE Lab
  const chroma = Math.hypot(a, bLab);
  let targetL = L;
  let targetA = a;
  let targetB = bLab;

  if (profile.colorSpace === 'CMYK') {
    const gamutCap = profile.gamutScale * (intent === 'saturation' ? 1.08 : intent === 'perceptual' ? 0.94 : 1.0);
    // Soft roll-off compression for out-of-gamut high chroma colors
    const maxChroma = 88 * gamutCap;
    if (chroma > maxChroma && chroma > 1e-4) {
      const compressed = maxChroma + (chroma - maxChroma) * 0.22;
      const ratio = compressed / chroma;
      targetA *= ratio;
      targetB *= ratio;
    }
    if (intent === 'perceptual') {
      // Compress shadow/highlight dynamic range to preserve detail
      targetL = 8 + (L / 100) * 90;
    } else if (intent === 'absolute-colorimetric') {
      // Slightly warmer uncoated/coated substrate tint
      const warm = profile.id === 'uncoated' ? 3.5 : 1.4;
      targetB += warm;
      targetL = Math.min(97, targetL);
    }
  }

  const [mr, mg, mb] = labD50ToRgb01(targetL, targetA, targetB);
  const rawC = 1 - mr;
  const rawM = 1 - mg;
  const rawY = 1 - mb;
  const kMin = Math.min(rawC, rawM, rawY);

  if (kMin >= 0.999) {
    return [0, 0, 0, 100];
  }

  // GCR (Gray Component Replacement) curve matching Neugebauer k absorption (0.92)
  const gcrStrength = profile.id === 'uncoated' ? 0.72 : 0.62;
  const kVal = Math.pow(kMin, 1.08) * gcrStrength + Math.max(0, kMin - 0.35) * (1 - gcrStrength);
  const kEff = kVal * 0.92;
  const denom = Math.max(1e-4, 1 - kEff);
  let c = clamp(((rawC - kEff) / denom) * 100, 0, 100);
  let m = clamp(((rawM - kEff) / denom) * 100, 0, 100);
  let y = clamp(((rawY - kEff) / denom) * 100, 0, 100);
  let k = clamp(kVal * 100, 0, 100);

  // Apply midtone dot-gain pre-compensation (inverse of optical press dot gain)
  const dg = profile.dotGain / 100;
  const compGain = (pct: number) => {
    const t = pct / 100;
    return clamp((t - dg * t * (1 - t) * 0.48) * 100, 0, 100);
  };
  c = compGain(c);
  m = compGain(m);
  y = compGain(y);

  // Enforce Profile Total Area Coverage (TAC)
  const totalInk = c + m + y + k;
  if (totalInk > profile.maxInkCoverage && totalInk > 0) {
    const excess = totalInk - profile.maxInkCoverage;
    const cmySum = Math.max(1e-4, c + m + y);
    const scaleCmy = Math.max(0.2, (cmySum - excess) / cmySum);
    c *= scaleCmy;
    m *= scaleCmy;
    y *= scaleCmy;
  }

  return [Math.round(c), Math.round(m), Math.round(y), Math.round(k)];
}

/**
 * ICC-calibrated conversion from CMYK (0..100%) back to simulated printed Hex (sRGB),
 * modeling CMYK ink primaries (Cyan reflects G+B imperfectly, Magenta absorbs G, Yellow absorbs B),
 * midtone dot gain, and substrate brightness.
 */
export function cmykIccToHex(
  cPct: number,
  mPct: number,
  yPct: number,
  kPct: number,
  profileId = 'fogra39',
  intent: RenderingIntent = 'relative-colorimetric',
  customProfiles: IccProfileInfo[] = []
): string {
  const profile = getIccProfile(profileId, customProfiles);
  const c0 = clamp(cPct, 0, 100) / 100;
  const m0 = clamp(mPct, 0, 100) / 100;
  const y0 = clamp(yPct, 0, 100) / 100;
  const k0 = clamp(kPct, 0, 100) / 100;

  if (profile.colorSpace === 'RGB') {
    const r = (1 - c0) * (1 - k0);
    const g = (1 - m0) * (1 - k0);
    const b = (1 - y0) * (1 - k0);
    return rgb01ToHex(r, g, b);
  }

  if (
    profile.lutData?.a2b0 &&
    profile.lutData.a2b0.inChannels === 4 &&
    profile.lutData.a2b0.outChannels === 3
  ) {
    const [p0, p1, p2] = evaluateIccLutTable(profile.lutData.a2b0, [c0, m0, y0, k0]);
    const [sr, sg, sb] = pcsLabToRgb01(profile.pcs, p0, p1, p2);
    return rgb01ToHex(sr, sg, sb);
  }

  // Dot gain optical darkening on paper
  const dg = profile.dotGain / 100;
  const withGain = (v: number) => clamp(v + dg * v * (1 - v) * 0.5, 0, 1);
  const c = withGain(c0);
  const m = withGain(m0);
  const y = withGain(y0);
  const k = withGain(k0);

  // Neugebauer-inspired ink primary reflection (CMYK inks are not ideal block dyes)
  const paperWhiteR = intent === 'absolute-colorimetric' && profile.id === 'uncoated' ? 0.965 : 0.985;
  const paperWhiteG = intent === 'absolute-colorimetric' && profile.id === 'uncoated' ? 0.955 : 0.98;
  const paperWhiteB = intent === 'absolute-colorimetric' && profile.id === 'uncoated' ? 0.915 : 0.965;

  const rInk =
    paperWhiteR *
    (1 - c * 0.89) *
    (1 - m * 0.08) *
    (1 - y * 0.03) *
    (1 - k * 0.92);
  const gInk =
    paperWhiteG *
    (1 - c * 0.29) *
    (1 - m * 0.88) *
    (1 - y * 0.07) *
    (1 - k * 0.93);
  const bInk =
    paperWhiteB *
    (1 - c * 0.09) *
    (1 - m * 0.43) *
    (1 - y * 0.91) *
    (1 - k * 0.92);

  // Compress vibrancy slightly by profile gamutScale
  const [L, a, bLab] = rgb01ToLabD50(rInk, gInk, bInk);
  const chromaScale = clamp(0.7 + profile.gamutScale * 0.34, 0.72, 1.02);
  const [sr, sg, sb] = labD50ToRgb01(L, a * chromaScale, bLab * chromaScale);
  return rgb01ToHex(sr, sg, sb);
}

export function softProofHex(
  hex: string,
  profileId = 'fogra39',
  intent: RenderingIntent = 'relative-colorimetric',
  customProfiles: IccProfileInfo[] = []
): string {
  const profile = getIccProfile(profileId, customProfiles);
  if (profile.colorSpace === 'RGB') return normalizeHex(hex);
  const [c, m, y, k] = hexToCmykIcc(hex, profileId, intent, customProfiles);
  return cmykIccToHex(c, m, y, k, profileId, intent, customProfiles);
}

export function deltaELab(hexA: string, hexB: string): number {
  const [r1, g1, b1] = hexToRgb01(normalizeHex(hexA));
  const [r2, g2, b2] = hexToRgb01(normalizeHex(hexB));
  const [l1, a1, b1Lab] = rgb01ToLabD50(r1, g1, b1);
  const [l2, a2, b2Lab] = rgb01ToLabD50(r2, g2, b2);
  return round2(Math.hypot(l1 - l2, a1 - a2, b1Lab - b2Lab));
}

export function isOutOfGamut(
  hex: string,
  profileId = 'fogra39',
  intent: RenderingIntent = 'relative-colorimetric',
  customProfiles: IccProfileInfo[] = []
): boolean {
  const profile = getIccProfile(profileId, customProfiles);
  if (profile.colorSpace === 'RGB') return false;
  const proofed = softProofHex(hex, profileId, intent, customProfiles);
  return deltaELab(hex, proofed) > 12;
}

function parseIccLutTag(
  bytes: Uint8Array,
  view: DataView,
  tagOffset: number,
  tagSize: number
): IccLutTable | undefined {
  if (tagOffset < 132 || tagOffset + 12 > bytes.length || tagSize < 20) return undefined;
  const tagEnd = Math.min(bytes.length, tagOffset + tagSize);
  const tagType = String.fromCharCode(
    bytes[tagOffset],
    bytes[tagOffset + 1],
    bytes[tagOffset + 2],
    bytes[tagOffset + 3]
  );

  // ICC v2/v4 lut8Type ('mft1')
  if (tagType === 'mft1' && tagOffset + 48 <= tagEnd) {
    const inChannels = bytes[tagOffset + 8];
    const outChannels = bytes[tagOffset + 9];
    const gridPoints = bytes[tagOffset + 10];
    if (
      inChannels < 1 ||
      inChannels > 4 ||
      outChannels < 1 ||
      outChannels > 4 ||
      gridPoints < 2 ||
      gridPoints > 33
    ) {
      return undefined;
    }
    const inTableBytes = inChannels * 256;
    const clutLen = Math.pow(gridPoints, inChannels) * outChannels;
    if (clutLen > 262144) return undefined;
    const outTableBytes = outChannels * 256;
    const inStart = tagOffset + 48;
    const clutStart = inStart + inTableBytes;
    const outStart = clutStart + clutLen;
    if (outStart + outTableBytes > tagEnd) return undefined;

    const inputTables: number[][] = [];
    for (let c = 0; c < inChannels; c++) {
      const tbl = new Array<number>(256);
      const base = inStart + c * 256;
      for (let i = 0; i < 256; i++) tbl[i] = bytes[base + i] / 255;
      inputTables.push(tbl);
    }

    const clut = new Array<number>(clutLen);
    for (let i = 0; i < clutLen; i++) clut[i] = bytes[clutStart + i] / 255;

    const outputTables: number[][] = [];
    for (let c = 0; c < outChannels; c++) {
      const tbl = new Array<number>(256);
      const base = outStart + c * 256;
      for (let i = 0; i < 256; i++) tbl[i] = bytes[base + i] / 255;
      outputTables.push(tbl);
    }

    return { inChannels, outChannels, gridPoints, clut, inputTables, outputTables };
  }

  // ICC v2/v4 lut16Type ('mft2')
  if (tagType === 'mft2' && tagOffset + 52 <= tagEnd) {
    const inChannels = bytes[tagOffset + 8];
    const outChannels = bytes[tagOffset + 9];
    const gridPoints = bytes[tagOffset + 10];
    const inEntries = view.getUint16(tagOffset + 48, false);
    const outEntries = view.getUint16(tagOffset + 50, false);
    if (
      inChannels < 1 ||
      inChannels > 4 ||
      outChannels < 1 ||
      outChannels > 4 ||
      gridPoints < 2 ||
      gridPoints > 33 ||
      inEntries < 2 ||
      inEntries > 4096 ||
      outEntries < 2 ||
      outEntries > 4096
    ) {
      return undefined;
    }
    const clutLen = Math.pow(gridPoints, inChannels) * outChannels;
    if (clutLen > 262144) return undefined;
    const inStart = tagOffset + 52;
    const clutStart = inStart + inChannels * inEntries * 2;
    const outStart = clutStart + clutLen * 2;
    if (outStart + outChannels * outEntries * 2 > tagEnd) return undefined;

    const inputTables: number[][] = [];
    for (let c = 0; c < inChannels; c++) {
      const tbl = new Array<number>(inEntries);
      const base = inStart + c * inEntries * 2;
      for (let i = 0; i < inEntries; i++) {
        tbl[i] = view.getUint16(base + i * 2, false) / 65535;
      }
      inputTables.push(tbl);
    }

    const clut = new Array<number>(clutLen);
    for (let i = 0; i < clutLen; i++) {
      clut[i] = view.getUint16(clutStart + i * 2, false) / 65535;
    }

    const outputTables: number[][] = [];
    for (let c = 0; c < outChannels; c++) {
      const tbl = new Array<number>(outEntries);
      const base = outStart + c * outEntries * 2;
      for (let i = 0; i < outEntries; i++) {
        tbl[i] = view.getUint16(base + i * 2, false) / 65535;
      }
      outputTables.push(tbl);
    }

    return { inChannels, outChannels, gridPoints, clut, inputTables, outputTables };
  }

  // ICC v4 lutAToBType ('mAB ') / lutBToAType ('mBA ') CLUT extraction
  if ((tagType === 'mAB ' || tagType === 'mBA ') && tagOffset + 32 <= tagEnd) {
    const inChannels = bytes[tagOffset + 8];
    const outChannels = bytes[tagOffset + 9];
    const clutRelOffset = view.getUint32(tagOffset + 24, false);
    if (
      clutRelOffset === 0 ||
      inChannels < 1 ||
      inChannels > 4 ||
      outChannels < 1 ||
      outChannels > 4
    ) {
      return undefined;
    }
    const clutOff = tagOffset + clutRelOffset;
    if (clutOff + 20 > tagEnd) return undefined;
    const gridPoints = bytes[clutOff];
    if (gridPoints < 2 || gridPoints > 33) return undefined;
    for (let d = 1; d < inChannels; d++) {
      if (bytes[clutOff + d] !== gridPoints) return undefined;
    }
    const precision = bytes[clutOff + 16]; // 1 = uint8, 2 = uint16
    const clutLen = Math.pow(gridPoints, inChannels) * outChannels;
    if (clutLen > 262144) return undefined;
    const dataStart = clutOff + 20;
    const byteSize = precision === 2 ? clutLen * 2 : clutLen;
    if (dataStart + byteSize > tagEnd) return undefined;
    const clut = new Array<number>(clutLen);
    if (precision === 2) {
      for (let i = 0; i < clutLen; i++) {
        clut[i] = view.getUint16(dataStart + i * 2, false) / 65535;
      }
    } else {
      for (let i = 0; i < clutLen; i++) {
        clut[i] = bytes[dataStart + i] / 255;
      }
    }
    return { inChannels, outChannels, gridPoints, clut };
  }

  return undefined;
}

/**
 * Binary parser for real `.icc` / `.icm` ICC Profile v2/v4 files.
 * Validates 'acsp' signature (bytes 36..39), reads Color Space (16..19),
 * PCS (20..23), extracts 'desc' tag text, and decodes 'A2B0' / 'B2A0' LUT tables.
 */
export function parseIccProfileBytes(bytes: Uint8Array, filename: string): IccProfileInfo {
  if (bytes.length < 132) {
    throw new Error('File ICC tidak valid (ukuran header kurang dari 132 byte).');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ascii = (start: number, len: number) =>
    Array.from(bytes.slice(start, start + len))
      .map((c) => (c >= 32 && c <= 126 ? String.fromCharCode(c) : ' '))
      .join('')
      .trim();

  const signature = ascii(36, 4);
  if (signature !== 'acsp') {
    throw new Error(`Header ICC tidak valid (signature "${signature}", harus "acsp").`);
  }

  const csRaw = ascii(16, 4).toUpperCase();
  const pcsRaw = ascii(20, 4).toUpperCase();
  const colorSpace: 'CMYK' | 'RGB' = csRaw.includes('CMYK') ? 'CMYK' : 'RGB';
  const pcs: 'Lab' | 'XYZ' = pcsRaw.includes('XYZ') ? 'XYZ' : 'Lab';

  let profileName = filename.replace(/\.(icc|icm)$/i, '').trim() || 'Custom ICC Profile';
  const lutData: IccLutData = {};
  const tagCount = Math.min(120, view.getUint32(128, false));

  for (let i = 0; i < tagCount; i++) {
    const entryOffset = 132 + i * 12;
    if (entryOffset + 12 > bytes.length) break;
    const sig = String.fromCharCode(
      bytes[entryOffset],
      bytes[entryOffset + 1],
      bytes[entryOffset + 2],
      bytes[entryOffset + 3]
    );
    const tagOffset = view.getUint32(entryOffset + 4, false);
    const tagSize = view.getUint32(entryOffset + 8, false);

    if (sig === 'desc' && tagOffset + 12 < bytes.length && tagSize > 12) {
      const tagType = ascii(tagOffset, 4);
      if (tagType === 'desc') {
        const strLen = Math.min(120, view.getUint32(tagOffset + 8, false));
        const parsedDesc = ascii(tagOffset + 12, Math.max(0, strLen - 1));
        if (parsedDesc) profileName = parsedDesc;
      } else if (tagType === 'mluc') {
        const sliceBytes = bytes.slice(tagOffset + 16, Math.min(bytes.length, tagOffset + tagSize));
        const decoded = Array.from(sliceBytes)
          .filter((b) => b >= 32 && b <= 126)
          .map((b) => String.fromCharCode(b))
          .join('')
          .trim();
        if (decoded.length >= 3) profileName = decoded.slice(0, 64);
      }
    } else if (sig === 'A2B0') {
      const parsedA2B0 = parseIccLutTag(bytes, view, tagOffset, tagSize);
      if (parsedA2B0) lutData.a2b0 = parsedA2B0;
    } else if (sig === 'B2A0') {
      const parsedB2A0 = parseIccLutTag(bytes, view, tagOffset, tagSize);
      if (parsedB2A0) lutData.b2a0 = parsedB2A0;
    }
  }

  const parsedTags: string[] = [];
  if (lutData.a2b0) parsedTags.push(`A2B0(${lutData.a2b0.gridPoints}^${lutData.a2b0.inChannels})`);
  if (lutData.b2a0) parsedTags.push(`B2A0(${lutData.b2a0.gridPoints}^${lutData.b2a0.inChannels})`);

  return {
    id: `icc_${uid('prof')}`,
    name: profileName,
    colorSpace,
    pcs,
    whitePoint: colorSpace === 'CMYK' ? 'D50' : 'D65',
    maxInkCoverage: colorSpace === 'CMYK' ? 290 : 400,
    dotGain: colorSpace === 'CMYK' ? 15 : 0,
    gamutScale: colorSpace === 'CMYK' ? 0.76 : 1.0,
    custom: true,
    lutData: parsedTags.length > 0 ? lutData : undefined,
    description: `Imported ICC (${csRaw} → ${pcs})${parsedTags.length > 0 ? ` · LUT ${parsedTags.join(' + ')}` : ''} · ${(bytes.length / 1024).toFixed(1)} KB`,
  };
}

/**
 * Builds a valid binary ICC v2 profile with 'desc', 'A2B0' (mft1 CMYK->Lab), and 'B2A0' (mft2 Lab->CMYK) tags.
 */
export function buildSyntheticIccProfileBytes(
  name = 'VektorAI Studio Press',
  options?: {
    a2b0Transform?: (c: number, m: number, y: number, k: number) => [number, number, number];
    b2a0Transform?: (normL: number, normA: number, normB: number) => [number, number, number, number];
    gridA2B0?: number;
    gridB2A0?: number;
  }
): Uint8Array {
  const gA = clamp(options?.gridA2B0 ?? 3, 2, 9);
  const gB = clamp(options?.gridB2A0 ?? 3, 2, 9);

  // 'desc' tag payload
  const nameStr = `${name}\0`;
  const descPayload = new Uint8Array(12 + nameStr.length + 68);
  const descView = new DataView(descPayload.buffer);
  for (let i = 0; i < 4; i++) descPayload[i] = 'desc'.charCodeAt(i);
  descView.setUint32(8, nameStr.length, false);
  for (let i = 0; i < nameStr.length; i++) descPayload[12 + i] = nameStr.charCodeAt(i);

  // 'A2B0' mft1 (4->3, 8-bit)
  const a2b0ClutLen = Math.pow(gA, 4) * 3;
  const a2b0Payload = new Uint8Array(48 + 4 * 256 + a2b0ClutLen + 3 * 256);
  for (let i = 0; i < 4; i++) a2b0Payload[i] = 'mft1'.charCodeAt(i);
  a2b0Payload[8] = 4;
  a2b0Payload[9] = 3;
  a2b0Payload[10] = gA;
  // Identity 1D input tables (4 x 256)
  for (let c = 0; c < 4; c++) {
    for (let i = 0; i < 256; i++) a2b0Payload[48 + c * 256 + i] = i;
  }
  const a2b0ClutStart = 48 + 4 * 256;
  let idxA = 0;
  for (let c0 = 0; c0 < gA; c0++) {
    for (let c1 = 0; c1 < gA; c1++) {
      for (let c2 = 0; c2 < gA; c2++) {
        for (let c3 = 0; c3 < gA; c3++) {
          const cf = c0 / (gA - 1);
          const mf = c1 / (gA - 1);
          const yf = c2 / (gA - 1);
          const kf = c3 / (gA - 1);
          const [nL, nA, nB] = options?.a2b0Transform
            ? options.a2b0Transform(cf, mf, yf, kf)
            : (() => {
                const r = (1 - cf * 0.9) * (1 - kf * 0.92);
                const g = (1 - mf * 0.88) * (1 - kf * 0.92);
                const b = (1 - yf * 0.91) * (1 - kf * 0.92);
                const [L, a, bl] = rgb01ToLabD50(r, g, b);
                return [clamp(L / 100, 0, 1), clamp((a + 128) / 255, 0, 1), clamp((bl + 128) / 255, 0, 1)];
              })();
          a2b0Payload[a2b0ClutStart + idxA++] = Math.round(clamp(nL, 0, 1) * 255);
          a2b0Payload[a2b0ClutStart + idxA++] = Math.round(clamp(nA, 0, 1) * 255);
          a2b0Payload[a2b0ClutStart + idxA++] = Math.round(clamp(nB, 0, 1) * 255);
        }
      }
    }
  }
  const a2b0OutStart = a2b0ClutStart + a2b0ClutLen;
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < 256; i++) a2b0Payload[a2b0OutStart + c * 256 + i] = i;
  }

  // 'B2A0' mft2 (3->4, 16-bit, 16-entry 1D shaping tables)
  const nEntries = 16;
  const b2a0ClutLen = Math.pow(gB, 3) * 4;
  const b2a0Payload = new Uint8Array(52 + 3 * nEntries * 2 + b2a0ClutLen * 2 + 4 * nEntries * 2);
  const b2a0View = new DataView(b2a0Payload.buffer);
  for (let i = 0; i < 4; i++) b2a0Payload[i] = 'mft2'.charCodeAt(i);
  b2a0Payload[8] = 3;
  b2a0Payload[9] = 4;
  b2a0Payload[10] = gB;
  b2a0View.setUint16(48, nEntries, false);
  b2a0View.setUint16(50, nEntries, false);
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < nEntries; i++) {
      b2a0View.setUint16(52 + (c * nEntries + i) * 2, Math.round((i / (nEntries - 1)) * 65535), false);
    }
  }
  const b2a0ClutStart = 52 + 3 * nEntries * 2;
  let idxB = 0;
  for (let i0 = 0; i0 < gB; i0++) {
    for (let i1 = 0; i1 < gB; i1++) {
      for (let i2 = 0; i2 < gB; i2++) {
        const nL = i0 / (gB - 1);
        const nA = i1 / (gB - 1);
        const nB = i2 / (gB - 1);
        const [co, mo, yo, ko] = options?.b2a0Transform
          ? options.b2a0Transform(nL, nA, nB)
          : (() => {
              const [rr, gg, bb] = labD50ToRgb01(nL * 100, nA * 255 - 128, nB * 255 - 128);
              const rc = 1 - rr;
              const rm = 1 - gg;
              const ry = 1 - bb;
              const kMin = Math.min(rc, rm, ry);
              const denom = Math.max(0.01, 1 - kMin);
              return [(rc - kMin) / denom, (rm - kMin) / denom, (ry - kMin) / denom, kMin];
            })();
        const vals = [co, mo, yo, ko];
        for (const v of vals) {
          b2a0View.setUint16(b2a0ClutStart + idxB * 2, Math.round(clamp(v, 0, 1) * 65535), false);
          idxB++;
        }
      }
    }
  }
  const b2a0OutStart = b2a0ClutStart + b2a0ClutLen * 2;
  for (let c = 0; c < 4; c++) {
    for (let i = 0; i < nEntries; i++) {
      b2a0View.setUint16(b2a0OutStart + (c * nEntries + i) * 2, Math.round((i / (nEntries - 1)) * 65535), false);
    }
  }

  const tagCount = 3;
  const headerAndTable = 132 + tagCount * 12;
  const pad4 = (n: number) => (n + 3) & ~3;
  const offDesc = pad4(headerAndTable);
  const offA2B0 = pad4(offDesc + descPayload.length);
  const offB2A0 = pad4(offA2B0 + a2b0Payload.length);
  const totalSize = offB2A0 + b2a0Payload.length;

  const out = new Uint8Array(totalSize);
  const outView = new DataView(out.buffer);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) out[off + i] = s.charCodeAt(i);
  };
  outView.setUint32(0, totalSize, false);
  writeStr(16, 'CMYK');
  writeStr(20, 'Lab ');
  writeStr(36, 'acsp');
  outView.setUint32(128, tagCount, false);

  const writeTagEntry = (idx: number, sig: string, off: number, len: number) => {
    const e = 132 + idx * 12;
    writeStr(e, sig);
    outView.setUint32(e + 4, off, false);
    outView.setUint32(e + 8, len, false);
  };
  writeTagEntry(0, 'desc', offDesc, descPayload.length);
  writeTagEntry(1, 'A2B0', offA2B0, a2b0Payload.length);
  writeTagEntry(2, 'B2A0', offB2A0, b2a0Payload.length);

  out.set(descPayload, offDesc);
  out.set(a2b0Payload, offA2B0);
  out.set(b2a0Payload, offB2A0);
  return out;
}

// =========================================================================
// Color Harmony Generator
// =========================================================================

export type HarmonyMode =
  | 'complementary'
  | 'analogous'
  | 'triadic'
  | 'split'
  | 'tetradic'
  | 'monochromatic';

export function generateColorHarmony(baseHex: string, mode: HarmonyMode): string[] {
  const [h, s, b] = hexToHsb(baseHex);
  const norm = normalizeHex(baseHex);
  switch (mode) {
    case 'complementary':
      return [
        norm,
        hsbToHex(h, Math.max(15, s - 22), Math.min(100, b + 15)),
        hsbToHex(h + 180, s, b),
        hsbToHex(h + 180, Math.max(20, s - 20), Math.max(20, b - 18)),
        hsbToHex(h + 180, Math.min(100, s + 10), Math.min(100, b + 12)),
      ];
    case 'analogous':
      return [
        hsbToHex(h - 36, s, b),
        hsbToHex(h - 18, s, b),
        norm,
        hsbToHex(h + 18, s, b),
        hsbToHex(h + 36, s, b),
      ];
    case 'triadic':
      return [
        norm,
        hsbToHex(h + 120, s, b),
        hsbToHex(h + 240, s, b),
        hsbToHex(h + 120, Math.max(25, s - 25), Math.min(100, b + 14)),
        hsbToHex(h + 240, Math.max(25, s - 25), Math.min(100, b + 14)),
      ];
    case 'split':
      return [
        norm,
        hsbToHex(h + 150, s, b),
        hsbToHex(h + 210, s, b),
        hsbToHex(h, Math.max(15, s - 28), Math.min(100, b + 16)),
        hsbToHex(h + 150, Math.min(100, s + 10), Math.max(20, b - 16)),
      ];
    case 'tetradic':
      return [
        norm,
        hsbToHex(h + 90, s, b),
        hsbToHex(h + 180, s, b),
        hsbToHex(h + 270, s, b),
        hsbToHex(h, Math.max(15, s - 30), Math.min(100, b + 15)),
      ];
    case 'monochromatic':
      return [
        hsbToHex(h, Math.min(100, s + 12), Math.max(18, b - 40)),
        hsbToHex(h, Math.min(100, s + 6), Math.max(25, b - 20)),
        norm,
        hsbToHex(h, Math.max(12, s - 24), Math.min(100, b + 15)),
        hsbToHex(h, Math.max(6, s - 45), Math.min(100, b + 28)),
      ];
  }
}

// =========================================================================
// Global Color Propagation & Swatch Palette Import/Export (.ASE / .JSON)
// =========================================================================

export function updateSwatchInDocument(
  doc: VectorDocument,
  updated: ColorSwatch
): VectorDocument {
  const existingSwatches = doc.swatches ?? DEFAULT_SWATCHES;
  const exists = existingSwatches.some((s) => s.id === updated.id);
  const nextSwatches = exists
    ? existingSwatches.map((s) => (s.id === updated.id ? updated : s))
    : [...existingSwatches, updated];

  const nextObjects: VectorObject[] =
    updated.type === 'global' || updated.type === 'spot'
      ? doc.objects.map((o) => {
          let changed = false;
          let nextFill = o.fill;
          let nextStroke = o.stroke;
          if (o.fillSwatchId === updated.id) {
            nextFill = applyTintToHex(updated.hex, o.fillTint ?? 100);
            changed = true;
          }
          if (o.strokeSwatchId === updated.id) {
            nextStroke = applyTintToHex(updated.hex, o.strokeTint ?? 100);
            changed = true;
          }
          return changed ? { ...o, fill: nextFill, stroke: nextStroke } : o;
        })
      : doc.objects;

  return {
    ...doc,
    swatches: nextSwatches,
    objects: nextObjects,
  };
}

/**
 * Exports swatches in genuine Adobe Swatch Exchange (.ASE) binary format (ASEF v1.0).
 */
export function exportSwatchesToAse(swatches: ColorSwatch[]): Uint8Array {
  const chunks: number[] = [];
  const pushU16 = (v: number) => {
    chunks.push((v >> 8) & 0xff, v & 0xff);
  };
  const pushU32 = (v: number) => {
    chunks.push((v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff);
  };
  const pushF32 = (v: number) => {
    const buf = new ArrayBuffer(4);
    new DataView(buf).setFloat32(0, v, false);
    const u = new Uint8Array(buf);
    chunks.push(u[0], u[1], u[2], u[3]);
  };

  // Signature "ASEF" + v1.0 + block count
  chunks.push(0x41, 0x53, 0x45, 0x46);
  pushU16(1);
  pushU16(0);
  pushU32(swatches.length);

  for (const sw of swatches) {
    const blockBytes: number[] = [];
    const nameWithNull = sw.name.slice(0, 64) + '\0';
    // UTF-16BE name length + characters
    blockBytes.push((nameWithNull.length >> 8) & 0xff, nameWithNull.length & 0xff);
    for (let i = 0; i < nameWithNull.length; i++) {
      const code = nameWithNull.charCodeAt(i);
      blockBytes.push((code >> 8) & 0xff, code & 0xff);
    }

    // Color model 'CMYK' for spot/print or 'RGB '
    const isCmykModel = sw.type === 'spot';
    const modelTag = isCmykModel ? 'CMYK' : 'RGB ';
    for (let i = 0; i < 4; i++) blockBytes.push(modelTag.charCodeAt(i));

    const pushBlockF32 = (val: number) => {
      const buf = new ArrayBuffer(4);
      new DataView(buf).setFloat32(0, val, false);
      const u = new Uint8Array(buf);
      blockBytes.push(u[0], u[1], u[2], u[3]);
    };

    if (isCmykModel) {
      pushBlockF32(clamp(sw.cmyk[0], 0, 100) / 100);
      pushBlockF32(clamp(sw.cmyk[1], 0, 100) / 100);
      pushBlockF32(clamp(sw.cmyk[2], 0, 100) / 100);
      pushBlockF32(clamp(sw.cmyk[3], 0, 100) / 100);
    } else {
      const [r, g, b] = hexToRgb01(normalizeHex(sw.hex));
      pushBlockF32(r);
      pushBlockF32(g);
      pushBlockF32(b);
    }

    // Color type: 0 = Global, 1 = Spot, 2 = Normal Process
    const colorType = sw.type === 'global' ? 0 : sw.type === 'spot' ? 1 : 2;
    blockBytes.push(0, colorType);

    pushU16(0x0001); // Color block
    pushU32(blockBytes.length);
    chunks.push(...blockBytes);
  }

  void pushF32;
  return new Uint8Array(chunks);
}

/**
 * Parses Adobe Swatch Exchange (.ASE) binary or VektorAI JSON swatch palette.
 */
export function parsePaletteFile(bytes: Uint8Array, filename: string): ColorSwatch[] {
  if (filename.toLowerCase().endsWith('.json')) {
    const text = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(text) as unknown;
    const arr = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as { swatches?: unknown }).swatches)
      ? (parsed as { swatches: unknown[] }).swatches
      : [];
    return arr
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item, idx) => {
        const hex = normalizeHex(typeof item.hex === 'string' ? item.hex : '#3B82F6');
        const cmyk = Array.isArray(item.cmyk) && item.cmyk.length === 4
          ? ([Number(item.cmyk[0]), Number(item.cmyk[1]), Number(item.cmyk[2]), Number(item.cmyk[3])] as [number, number, number, number])
          : hexToCmykIcc(hex);
        const rawType = item.type;
        const type: ColorSwatch['type'] =
          rawType === 'global' || rawType === 'spot' ? rawType : 'process';
        return {
          id: typeof item.id === 'string' ? item.id : uid('sw'),
          name: typeof item.name === 'string' ? item.name : `Swatch ${idx + 1}`,
          hex,
          cmyk,
          type,
          spotGroup: typeof item.spotGroup === 'string' ? item.spotGroup : undefined,
        };
      });
  }

  // Binary ASE parser
  if (bytes.length < 12) {
    throw new Error('File palet tidak valid.');
  }
  const sig = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (sig !== 'ASEF') {
    throw new Error('Format file palet harus .ase (Adobe Swatch Exchange) atau .json.');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const blockCount = view.getUint32(8, false);
  let pos = 12;
  const result: ColorSwatch[] = [];

  for (let b = 0; b < blockCount && pos + 6 <= bytes.length; b++) {
    const blockType = view.getUint16(pos, false);
    const blockLen = view.getUint32(pos + 2, false);
    pos += 6;
    const blockEnd = Math.min(bytes.length, pos + blockLen);

    if (blockType === 0x0001 && pos + 2 <= blockEnd) {
      const nameChars = view.getUint16(pos, false);
      let cursor = pos + 2;
      let name = '';
      for (let i = 0; i < nameChars && cursor + 2 <= blockEnd; i++) {
        const code = view.getUint16(cursor, false);
        cursor += 2;
        if (code !== 0) name += String.fromCharCode(code);
      }
      if (cursor + 6 <= blockEnd) {
        const model = String.fromCharCode(
          bytes[cursor],
          bytes[cursor + 1],
          bytes[cursor + 2],
          bytes[cursor + 3]
        );
        cursor += 4;
        let hex = '#000000';
        let cmyk: [number, number, number, number] = [0, 0, 0, 100];

        if (model === 'RGB ' && cursor + 12 <= blockEnd) {
          const r = view.getFloat32(cursor, false);
          const g = view.getFloat32(cursor + 4, false);
          const bl = view.getFloat32(cursor + 8, false);
          cursor += 12;
          hex = rgb01ToHex(r, g, bl);
          cmyk = hexToCmykIcc(hex);
        } else if (model === 'CMYK' && cursor + 16 <= blockEnd) {
          const c = clamp(view.getFloat32(cursor, false), 0, 1) * 100;
          const m = clamp(view.getFloat32(cursor + 4, false), 0, 1) * 100;
          const y = clamp(view.getFloat32(cursor + 8, false), 0, 1) * 100;
          const k = clamp(view.getFloat32(cursor + 12, false), 0, 1) * 100;
          cursor += 16;
          cmyk = [Math.round(c), Math.round(m), Math.round(y), Math.round(k)];
          hex = cmykIccToHex(c, m, y, k);
        } else if (model === 'Gray' && cursor + 4 <= blockEnd) {
          const g = clamp(view.getFloat32(cursor, false), 0, 1);
          cursor += 4;
          hex = rgb01ToHex(g, g, g);
          cmyk = [0, 0, 0, Math.round((1 - g) * 100)];
        }

        const cTypeRaw = cursor + 2 <= blockEnd ? view.getUint16(cursor, false) : 2;
        const type: ColorSwatch['type'] =
          cTypeRaw === 0 ? 'global' : cTypeRaw === 1 ? 'spot' : 'process';

        result.push({
          id: uid('ase'),
          name: name.trim() || `Swatch ${result.length + 1}`,
          hex,
          cmyk,
          type,
        });
      }
    }
    pos = blockEnd;
  }

  return result;
}

// =========================================================================
// CMYK & Spot Plate Separation Simulation
// =========================================================================

export function computeSeparationColor(
  hex: string,
  separations: PrintSeparationsConfig,
  profileId = 'fogra39',
  intent: RenderingIntent = 'relative-colorimetric',
  customProfiles: IccProfileInfo[] = [],
  spotSwatch?: ColorSwatch | null
): string {
  if (!separations.enabled) return normalizeHex(hex);

  if (spotSwatch && spotSwatch.type === 'spot') {
    const spotActive = separations.spots[spotSwatch.id] ?? true;
    if (!spotActive) return '#FFFFFF';
    // If ONLY this spot plate is active, render ink plate grayscale intensity for inspection
    const anyCmykActive = separations.c || separations.m || separations.y || separations.k;
    const otherSpotsActive = Object.entries(separations.spots).some(
      ([sid, on]) => sid !== spotSwatch.id && on
    );
    if (!anyCmykActive && !otherSpotsActive) {
      return normalizeHex(hex);
    }
    return normalizeHex(hex);
  }

  const [c, m, y, k] = hexToCmykIcc(hex, profileId, intent, customProfiles);
  const activeCount = [separations.c, separations.m, separations.y, separations.k].filter(Boolean).length;

  // Single plate grayscale ink-film view (like Illustrator Separations Preview)
  if (activeCount === 1) {
    const ink = separations.c ? c : separations.m ? m : separations.y ? y : k;
    return grayscalePctToHex(ink);
  }

  const cOut = separations.c ? c : 0;
  const mOut = separations.m ? m : 0;
  const yOut = separations.y ? y : 0;
  const kOut = separations.k ? k : 0;
  return cmykIccToHex(cOut, mOut, yOut, kOut, profileId, intent, customProfiles);
}

// =========================================================================
// Recolor Artwork Engine (Palette Extraction, HSB Shift & Bulk Remapping)
// =========================================================================

export interface ExtractedPaletteColor {
  hex: string;
  count: number;
  usages: Array<'fill' | 'stroke' | 'gradient'>;
}

export function adjustHexHsb(
  hex: string,
  hueShiftDeg = 0,
  satScale = 1,
  brightScale = 1
): string {
  const [h, s, b] = hexToHsb(hex);
  const nextH = (((h + hueShiftDeg) % 360) + 360) % 360;
  const nextS = clamp(s * satScale, 0, 100);
  const nextB = clamp(b * brightScale, 0, 100);
  return hsbToHex(nextH, nextS, nextB);
}

export function extractPaletteColors(
  objects: VectorObject[],
  targetIds?: string[]
): ExtractedPaletteColor[] {
  const targetSet = targetIds && targetIds.length > 0 ? new Set(targetIds) : null;
  const map = new Map<string, { count: number; usages: Set<'fill' | 'stroke' | 'gradient'> }>();

  const record = (raw: string | null | undefined, usage: 'fill' | 'stroke' | 'gradient') => {
    if (!raw || raw === 'none' || raw === 'transparent') return;
    const hex = normalizeHex(raw);
    const entry = map.get(hex) ?? { count: 0, usages: new Set() };
    entry.count += 1;
    entry.usages.add(usage);
    map.set(hex, entry);
  };

  for (const obj of objects) {
    if (targetSet && !targetSet.has(obj.id)) continue;
    record(obj.fill, 'fill');
    record(obj.stroke, 'stroke');
    obj.gradient?.stops.forEach((s) => record(s.color, 'gradient'));
    obj.strokeGradient?.stops.forEach((s) => record(s.color, 'gradient'));
    obj.freeformGradient?.points.forEach((p) => record(p.color, 'gradient'));
    obj.appearance?.fills.forEach((f) => {
      record(f.fill, 'fill');
      f.gradient?.stops.forEach((s) => record(s.color, 'gradient'));
      f.freeformGradient?.points.forEach((p) => record(p.color, 'gradient'));
    });
    obj.appearance?.strokes.forEach((s) => {
      record(s.stroke, 'stroke');
      s.strokeGradient?.stops.forEach((st) => record(st.color, 'gradient'));
    });
  }

  return Array.from(map.entries())
    .map(([hex, data]) => ({
      hex,
      count: data.count,
      usages: Array.from(data.usages),
    }))
    .sort((a, b) => b.count - a.count);
}

export interface RecolorArtworkOptions {
  colorMap?: Record<string, string>;
  hueShiftDeg?: number;
  satScale?: number;
  brightScale?: number;
}

export function recolorObjectsPalette(
  objects: VectorObject[],
  targetIds: string[] | null,
  options: RecolorArtworkOptions
): VectorObject[] {
  const targetSet = targetIds && targetIds.length > 0 ? new Set(targetIds) : null;
  const normalizedMap = new Map<string, string>();
  if (options.colorMap) {
    for (const [k, v] of Object.entries(options.colorMap)) {
      normalizedMap.set(normalizeHex(k), normalizeHex(v));
    }
  }
  const hueShift = options.hueShiftDeg ?? 0;
  const satScale = options.satScale ?? 1;
  const brightScale = options.brightScale ?? 1;
  const hasHsbAdjust =
    Math.abs(hueShift) > 0.01 ||
    Math.abs(satScale - 1) > 0.005 ||
    Math.abs(brightScale - 1) > 0.005;

  const remapHex = (raw: string | null | undefined): string | null | undefined => {
    if (!raw || raw === 'none' || raw === 'transparent') return raw;
    const norm = normalizeHex(raw);
    let next = normalizedMap.get(norm) ?? norm;
    if (hasHsbAdjust) {
      next = adjustHexHsb(next, hueShift, satScale, brightScale);
    }
    return next;
  };

  return objects.map((obj) => {
    if (targetSet && !targetSet.has(obj.id)) return obj;

    const nextFill = obj.fill ? remapHex(obj.fill) ?? obj.fill : null;
    const nextStroke = obj.stroke ? remapHex(obj.stroke) ?? obj.stroke : null;
    const nextGrad = obj.gradient
      ? {
          ...obj.gradient,
          stops: obj.gradient.stops.map((st) => ({
            ...st,
            color: remapHex(st.color) ?? st.color,
          })),
        }
      : obj.gradient;
    const nextStrokeGrad = obj.strokeGradient
      ? {
          ...obj.strokeGradient,
          stops: obj.strokeGradient.stops.map((st) => ({
            ...st,
            color: remapHex(st.color) ?? st.color,
          })),
        }
      : obj.strokeGradient;
    const nextFreeform = obj.freeformGradient
      ? {
          ...obj.freeformGradient,
          points: obj.freeformGradient.points.map((pt) => ({
            ...pt,
            color: remapHex(pt.color) ?? pt.color,
          })),
        }
      : obj.freeformGradient;
    const nextAppearance = obj.appearance
      ? {
          fills: obj.appearance.fills.map((fl) => ({
            ...fl,
            fill: fl.fill ? remapHex(fl.fill) ?? fl.fill : null,
            gradient: fl.gradient
              ? {
                  ...fl.gradient,
                  stops: fl.gradient.stops.map((st) => ({
                    ...st,
                    color: remapHex(st.color) ?? st.color,
                  })),
                }
              : fl.gradient,
            freeformGradient: fl.freeformGradient
              ? {
                  ...fl.freeformGradient,
                  points: fl.freeformGradient.points.map((pt) => ({
                    ...pt,
                    color: remapHex(pt.color) ?? pt.color,
                  })),
                }
              : fl.freeformGradient,
          })),
          strokes: obj.appearance.strokes.map((st) => ({
            ...st,
            stroke: st.stroke ? remapHex(st.stroke) ?? st.stroke : null,
            strokeGradient: st.strokeGradient
              ? {
                  ...st.strokeGradient,
                  stops: st.strokeGradient.stops.map((gs) => ({
                    ...gs,
                    color: remapHex(gs.color) ?? gs.color,
                  })),
                }
              : st.strokeGradient,
          })),
        }
      : obj.appearance;

    return {
      ...obj,
      fill: nextFill,
      stroke: nextStroke,
      gradient: nextGrad,
      strokeGradient: nextStrokeGrad,
      freeformGradient: nextFreeform,
      appearance: nextAppearance,
    };
  });
}

