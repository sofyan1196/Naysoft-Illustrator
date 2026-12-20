import {
  AnchorPoint,
  VectorEllipse,
  VectorGroup,
  VectorObject,
  VectorPath,
  VectorPolygon,
  VectorText,
} from './types';
import { pointsToSvgPath, round2, uid } from './geometry';
import { unitToPx } from './prepress';
import { computePathTextGlyphPlacements, createTextOnPathFromObject } from './typography';

export type SmartDesignStyle =
  | 'doubleCircle'
  | 'singleCircle'
  | 'stamp'
  | 'scallop'
  | 'arcOnly';

export type SmartDesignOrnament = 'star' | 'dot' | 'none';
export type SmartDesignUnit = 'px' | 'cm' | 'mm';

export interface SmartDesignConfig {
  title: string;
  topText: string;
  bottomText: string;
  centerText: string;
  centerSubtext: string;
  diameter: number;
  unit: SmartDesignUnit;
  style: SmartDesignStyle;
  primaryColor: string;
  accentColor: string;
  bgFill: string | null;
  strokeWidth: number;
  fontFamily: string;
  fontSize: number;
  letterSpacing: number;
  ornament: SmartDesignOrnament;
  uppercase: boolean;
  flipBottomReadable: boolean;
  autoFitText: boolean;
}

export interface SmartDesignPreset {
  id: string;
  label: string;
  prompt: string;
  config: Partial<SmartDesignConfig>;
}

export const DEFAULT_SMART_DESIGN_CONFIG: SmartDesignConfig = {
  title: 'Tulisan Bulat',
  topText: '',
  bottomText: '',
  centerText: '',
  centerSubtext: '',
  diameter: 280,
  unit: 'px',
  style: 'doubleCircle',
  primaryColor: '#5C3A21',
  accentColor: '#C27D38',
  bgFill: null,
  strokeWidth: 4,
  fontFamily: 'Plus Jakarta Sans',
  fontSize: 22,
  letterSpacing: 3,
  ornament: 'star',
  uppercase: true,
  flipBottomReadable: true,
  autoFitText: true,
};

export const SMART_DESIGN_PRESETS: SmartDesignPreset[] = [
  {
    id: 'coffee-badge',
    label: 'Badge Kopi',
    prompt: "Buat tulisan bulat atas 'KOPI NUSANTARA', bawah 'EST. 2026', warna cokelat tua dengan garis lingkaran ganda",
    config: {
      title: 'Kopi Nusantara',
      topText: 'KOPI NUSANTARA',
      bottomText: 'EST. 2026',
      centerText: 'KN',
      centerSubtext: 'ROASTERY',
      diameter: 280,
      unit: 'px',
      style: 'doubleCircle',
      primaryColor: '#5C3A21',
      accentColor: '#C27D38',
      bgFill: '#FBF6EF',
      strokeWidth: 4,
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 22,
      letterSpacing: 3,
      ornament: 'star',
    },
  },
  {
    id: 'rubber-stamp',
    label: 'Stempel 5 cm',
    prompt: "Stempel bulat ukuran 5 cm teks atas 'TOKO ROTI MAKMUR', bawah 'JAKARTA', tengah 'LUNAS', warna merah marun",
    config: {
      title: 'Stempel Toko Roti',
      topText: 'TOKO ROTI MAKMUR',
      bottomText: 'JAKARTA',
      centerText: 'LUNAS',
      centerSubtext: '100% ASLI',
      diameter: 5,
      unit: 'cm',
      style: 'stamp',
      primaryColor: '#B91C1C',
      accentColor: '#B91C1C',
      bgFill: null,
      strokeWidth: 3,
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 13,
      letterSpacing: 2,
      ornament: 'star',
    },
  },
  {
    id: 'seal-badge',
    label: 'Segel Gerigi',
    prompt: "Badge segel gerigi atas 'KUALITAS PREMIUM', bawah 'TERJAMIN', tengah '100%', warna emas",
    config: {
      title: 'Segel Kualitas Premium',
      topText: 'KUALITAS PREMIUM',
      bottomText: 'TERJAMIN',
      centerText: '100%',
      centerSubtext: 'ORIGINAL',
      diameter: 280,
      unit: 'px',
      style: 'scallop',
      primaryColor: '#92400E',
      accentColor: '#D97706',
      bgFill: '#FFFBEB',
      strokeWidth: 3,
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 20,
      letterSpacing: 2.5,
      ornament: 'dot',
    },
  },
  {
    id: 'arc-only',
    label: 'Teks Lengkung',
    prompt: "Tulisan melengkung saja atas 'GRAND OPENING', bawah 'PROMO SPESIAL', warna biru navy tanpa lingkaran",
    config: {
      title: 'Grand Opening',
      topText: 'GRAND OPENING',
      bottomText: 'PROMO SPESIAL',
      centerText: '',
      centerSubtext: '',
      diameter: 300,
      unit: 'px',
      style: 'arcOnly',
      primaryColor: '#1E3A8A',
      accentColor: '#2563EB',
      bgFill: null,
      strokeWidth: 2,
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 24,
      letterSpacing: 3,
      ornament: 'none',
    },
  },
];

export const SMART_DESIGN_STYLE_LABELS: Record<SmartDesignStyle, string> = {
  doubleCircle: 'Lingkaran Ganda',
  singleCircle: 'Lingkaran Tunggal',
  stamp: 'Stempel Resmi',
  scallop: 'Segel Gerigi',
  arcOnly: 'Lengkung Saja',
};

const INDONESIAN_COLOR_MAP: Array<{ pattern: RegExp; primary: string; accent: string; bg?: string; label: string }> = [
  { pattern: /\b(cokelat tua|coklat tua|kopi|espresso|dark brown)\b/i, primary: '#5C3A21', accent: '#C27D38', bg: '#FBF6EF', label: 'Cokelat Tua' },
  { pattern: /\b(cokelat muda|coklat muda|tan|krem|cream)\b/i, primary: '#92623A', accent: '#D6B089', bg: '#FDF9F3', label: 'Cokelat Muda' },
  { pattern: /\b(cokelat|coklat|brown)\b/i, primary: '#6F4E37', accent: '#C49A6C', bg: '#FAF6F1', label: 'Cokelat' },
  { pattern: /\b(merah marun|marun|maroon|burgundy)\b/i, primary: '#881337', accent: '#BE123C', bg: '#FFF1F2', label: 'Merah Marun' },
  { pattern: /\b(merah muda|pink|rose)\b/i, primary: '#BE185D', accent: '#EC4899', bg: '#FDF2F8', label: 'Pink' },
  { pattern: /\b(merah|red|crimson)\b/i, primary: '#B91C1C', accent: '#DC2626', bg: '#FEF2F2', label: 'Merah' },
  { pattern: /\b(biru navy|navy|biru tua|dongker|dark blue)\b/i, primary: '#1E3A8A', accent: '#3B82F6', bg: '#EFF6FF', label: 'Biru Navy' },
  { pattern: /\b(biru muda|sky blue|cyan|biru langit)\b/i, primary: '#0369A1', accent: '#38BDF8', bg: '#F0F9FF', label: 'Biru Muda' },
  { pattern: /\b(biru|blue)\b/i, primary: '#1D4ED8', accent: '#60A5FA', bg: '#EFF6FF', label: 'Biru' },
  { pattern: /\b(hijau botol|hijau tua|emerald|forest|dark green)\b/i, primary: '#065F46', accent: '#10B981', bg: '#ECFDF5', label: 'Hijau Botol' },
  { pattern: /\b(hijau sage|sage|olive)\b/i, primary: '#4D7C0F', accent: '#84CC16', bg: '#F7FEE7', label: 'Hijau Sage' },
  { pattern: /\b(hijau|green)\b/i, primary: '#15803D', accent: '#22C55E', bg: '#F0FDF4', label: 'Hijau' },
  { pattern: /\b(tosca|toska|teal|turqoise|turquoise)\b/i, primary: '#0F766E', accent: '#14B8A6', bg: '#F0FDFA', label: 'Tosca' },
  { pattern: /\b(emas|gold|keemasan)\b/i, primary: '#92400E', accent: '#D97706', bg: '#FFFBEB', label: 'Emas' },
  { pattern: /\b(kuning|yellow|amber)\b/i, primary: '#B45309', accent: '#F59E0B', bg: '#FFFBEB', label: 'Kuning' },
  { pattern: /\b(oranye|orange|jingga)\b/i, primary: '#C2410C', accent: '#F97316', bg: '#FFF7ED', label: 'Oranye' },
  { pattern: /\b(ungu|purple|violet)\b/i, primary: '#6B21A8', accent: '#A855F7', bg: '#FAF5FF', label: 'Ungu' },
  { pattern: /\b(abu-abu|abu abu|abu|gray|grey|slate)\b/i, primary: '#334155', accent: '#64748B', bg: '#F8FAFC', label: 'Abu-abu' },
  { pattern: /\b(hitam|black)\b/i, primary: '#111827', accent: '#374151', bg: '#FFFFFF', label: 'Hitam' },
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeQuotes(text: string): string {
  return text.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
}

function extractLabeledQuote(src: string, labelsPattern: string): string | null {
  const re = new RegExp(`(?:${labelsPattern})\\s*(?::|=)?\\s*(['"])([^'"]+)\\1`, 'i');
  const m = src.match(re);
  return m?.[2]?.trim() || null;
}

function extractAllQuotes(src: string): string[] {
  const results: string[] = [];
  const re = /(['"])([^'"]+)\1/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src)) !== null) {
    const val = m[2].trim();
    if (val) results.push(val);
  }
  return results;
}

function extractUnquotedAfterKeyword(src: string): string | null {
  const re = /\b(?:tulisan|teks|bertuliskan|text)\s+(?:bulat\s+|melingkar\s+|melengkung\s+|atas\s+)?([^,;]+?)(?=\s+(?:warna|ukuran|diameter|dengan|gaya|stempel|tanpa|pakai|di\s+bawah|bawah|tengah)\b|$)/i;
  const m = src.match(re);
  if (!m?.[1]) return null;
  const candidate = m[1].trim().replace(/^['"]|['"]$/g, '');
  if (!candidate || candidate.length > 48) return null;
  if (/^(bulat|melingkar|melengkung|atas|bawah|tengah|saja)$/i.test(candidate)) return null;
  return candidate;
}

export function getSmartDesignDiameterPx(config: Pick<SmartDesignConfig, 'diameter' | 'unit'>): number {
  const raw = unitToPx(Math.max(0.5, Number(config.diameter) || 280), config.unit);
  return clamp(Math.round(raw), 90, 1400);
}

/**
 * Deterministic Indonesian + English natural-language parser for circular text,
 * badges, rubber stamps, and curved logo emblems. Works offline with zero API key.
 */
export function parseSmartDesignPrompt(
  rawPrompt: string,
  base?: Partial<SmartDesignConfig>
): { config: SmartDesignConfig; summary: string[] } {
  const prompt = normalizeQuotes(String(rawPrompt || '').trim());
  const next: SmartDesignConfig = {
    ...DEFAULT_SMART_DESIGN_CONFIG,
    ...base,
  };
  const summary: string[] = [];

  if (!prompt) {
    return { config: next, summary };
  }

  // 1. Style detection
  if (/\b(tanpa lingkaran|tanpa bingkai|lengkung saja|tulisan saja|arc only|no border|no circle)\b/i.test(prompt)) {
    next.style = 'arcOnly';
    next.bgFill = null;
    summary.push('Gaya: Lengkung Saja');
  } else if (/\b(gerigi|segel|seal|scallop|bergerigi|stiker gerigi|lencana)\b/i.test(prompt)) {
    next.style = 'scallop';
    summary.push('Gaya: Segel Gerigi');
  } else if (/\b(stempel|stamp|cap resmi|cap bulat|cap)\b/i.test(prompt)) {
    next.style = 'stamp';
    next.bgFill = null;
    summary.push('Gaya: Stempel Resmi');
  } else if (/\b(ganda|dobel|double|dua garis|2 garis|dua lingkaran|2 lingkaran)\b/i.test(prompt)) {
    next.style = 'doubleCircle';
    summary.push('Gaya: Lingkaran Ganda');
  } else if (/\b(tunggal|single|satu garis|1 garis|lingkaran polos|bulat polos)\b/i.test(prompt)) {
    next.style = 'singleCircle';
    summary.push('Gaya: Lingkaran Tunggal');
  }

  // 2. Quoted text detection (labeled first, then positional fallback)
  const labeledTop = extractLabeledQuote(prompt, 'atas|bagian\\s+atas|top');
  const labeledBottom = extractLabeledQuote(prompt, 'bawah|bagian\\s+bawah|bottom');
  const labeledCenter = extractLabeledQuote(prompt, 'tengah|isi|center|dalam|inisial');
  const labeledSub = extractLabeledQuote(prompt, 'sub|subteks|subtitle|slogan|tagline');
  const allQuotes = extractAllQuotes(prompt);

  if (labeledTop || labeledBottom || labeledCenter || labeledSub) {
    if (labeledTop !== null) next.topText = labeledTop;
    if (labeledBottom !== null) next.bottomText = labeledBottom;
    if (labeledCenter !== null) next.centerText = labeledCenter;
    if (labeledSub !== null) next.centerSubtext = labeledSub;
    if (!labeledBottom && /\b(tanpa bawah|tanpa teks bawah)\b/i.test(prompt)) {
      next.bottomText = '';
    }
    if (!labeledCenter && !/\btengah\b/i.test(prompt) && next.style === 'arcOnly') {
      next.centerText = '';
    }
  } else if (allQuotes.length > 0) {
    next.topText = allQuotes[0];
    if (allQuotes.length >= 2) {
      next.bottomText = allQuotes[1];
    } else {
      // Detect year / est pattern in prompt outside quotes
      const estMatch = prompt.match(/\b((?:EST\.?|SEJAK|SINCE)\s*\d{4})\b/i);
      if (estMatch) next.bottomText = estMatch[1].toUpperCase();
    }
    if (allQuotes.length >= 3) {
      next.centerText = allQuotes[2];
    }
    if (allQuotes.length >= 4) {
      next.centerSubtext = allQuotes[3];
    }
  } else {
    const unquoted = extractUnquotedAfterKeyword(prompt);
    if (unquoted) {
      next.topText = unquoted;
    }
  }

  // Case preference
  if (/\b(huruf kecil|lowercase)\b/i.test(prompt)) {
    next.uppercase = false;
  } else if (/\b(kapital|uppercase|huruf besar)\b/i.test(prompt)) {
    next.uppercase = true;
  }

  if (next.topText) {
    next.title = next.topText.slice(0, 32);
    summary.push(`Atas: ${next.uppercase ? next.topText.toUpperCase() : next.topText}`);
  }
  if (next.bottomText) {
    summary.push(`Bawah: ${next.uppercase ? next.bottomText.toUpperCase() : next.bottomText}`);
  }
  if (next.centerText) {
    summary.push(`Tengah: ${next.centerText}`);
  }

  // 3. Size & unit detection
  const sizeUnitMatch = prompt.match(
    /(?:ukuran|diameter|lebar|size|ø)?\s*(\d+(?:[.,]\d+)?)\s*(cm|mm|px)\b/i
  );
  if (sizeUnitMatch) {
    const val = parseFloat(sizeUnitMatch[1].replace(',', '.'));
    const unit = sizeUnitMatch[2].toLowerCase() as SmartDesignUnit;
    if (Number.isFinite(val) && val > 0) {
      next.unit = unit;
      next.diameter =
        unit === 'cm'
          ? clamp(val, 2, 40)
          : unit === 'mm'
          ? clamp(val, 20, 400)
          : clamp(Math.round(val), 90, 1200);
      summary.push(`Diameter: ${next.diameter} ${unit}`);
    }
  }

  // 4. Font size & stroke width adjustment matched to diameter (clean 0.5px steps)
  const diameterPx = getSmartDesignDiameterPx(next);
  next.fontSize = clamp(Math.round(diameterPx * 0.082), 9, 64);
  next.strokeWidth = clamp(Math.round(diameterPx * 0.014 * 2) / 2, 1.5, 10);

  // 5. Color detection (explicit hex takes precedence)
  const hexMatch = prompt.match(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/);
  let matchedColor = false;
  if (hexMatch) {
    const rawHex = hexMatch[0].toUpperCase();
    next.primaryColor =
      rawHex.length === 4
        ? `#${rawHex[1]}${rawHex[1]}${rawHex[2]}${rawHex[2]}${rawHex[3]}${rawHex[3]}`
        : rawHex;
    next.accentColor = next.primaryColor;
    summary.push(`Warna: ${next.primaryColor}`);
    matchedColor = true;
  } else {
    for (const c of INDONESIAN_COLOR_MAP) {
      if (c.pattern.test(prompt)) {
        next.primaryColor = c.primary;
        next.accentColor = c.accent;
        if (next.style !== 'stamp' && next.style !== 'arcOnly' && /\b(latar|background|isi warna|filled)\b/i.test(prompt)) {
          next.bgFill = c.bg ?? '#FFFFFF';
        }
        summary.push(`Warna: ${c.label}`);
        matchedColor = true;
        break;
      }
    }
  }
  if (!matchedColor && /\b(latar putih|background putih)\b/i.test(prompt)) {
    next.bgFill = '#FFFFFF';
  }
  if (/\b(transparan|tanpa latar|tanpa background)\b/i.test(prompt)) {
    next.bgFill = null;
  } else if (/\b(latar krem|background krem|krem)\b/i.test(prompt) && next.style !== 'arcOnly') {
    next.bgFill = '#FBF6EF';
  }

  // 6. Ornament detection
  if (/\b(tanpa bintang|tanpa ornamen|polos|tanpa hiasan|no star|no ornament)\b/i.test(prompt)) {
    next.ornament = 'none';
    summary.push('Ornamen: Polos');
  } else if (/\b(titik|dot|bullet)\b/i.test(prompt)) {
    next.ornament = 'dot';
    summary.push('Ornamen: Titik');
  } else if (/\b(bintang|star)\b/i.test(prompt)) {
    next.ornament = 'star';
    summary.push('Ornamen: Bintang');
  }

  // 7. Font hints
  if (/\b(serif|klasik|elegan|formal)\b/i.test(prompt)) {
    next.fontFamily = 'Playfair Display';
    summary.push('Font: Serif');
  } else if (/\b(mono|teknis|stempel resmi|mesin tik)\b/i.test(prompt)) {
    next.fontFamily = 'JetBrains Mono';
    summary.push('Font: Mono');
  } else if (/\b(modern|tegas|sans|minimalis)\b/i.test(prompt)) {
    next.fontFamily = 'Plus Jakarta Sans';
  }

  // 8. Stroke weight hints
  if (/\b(garis tipis|stroke tipis|tipis)\b/i.test(prompt)) {
    next.strokeWidth = Math.max(1, round2(diameterPx * 0.007));
  } else if (/\b(garis tebal|stroke tebal|tebal)\b/i.test(prompt)) {
    next.strokeWidth = Math.min(14, round2(diameterPx * 0.025));
  }

  // 9. Flip bottom readability toggle
  if (/\b(jangan balik|tidak dibalik|terbalik|melingkar penuh)\b/i.test(prompt)) {
    next.flipBottomReadable = false;
  }

  // 10. Clean monogram center fallback when user asks for badge/logo and didn't specify center
  if (
    !next.centerText &&
    next.style !== 'arcOnly' &&
    next.topText &&
    /\b(logo|badge|emblem|stempel)\b/i.test(prompt)
  ) {
    const words = next.topText.split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      next.centerText = words
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join('');
    }
  }

  return { config: next, summary };
}

function buildScallopSealPath(cx: number, cy: number, outerR: number, lobes = 24): AnchorPoint[] {
  const innerR = outerR * 0.92;
  const pts: AnchorPoint[] = [];
  const totalSteps = lobes * 2;
  for (let i = 0; i < totalSteps; i++) {
    const angle = (i / totalSteps) * Math.PI * 2 - Math.PI / 2;
    const isPeak = i % 2 === 0;
    const r = isPeak ? outerR : innerR;
    const x = round2(cx + Math.cos(angle) * r);
    const y = round2(cy + Math.sin(angle) * r);
    // Smooth tangent handles so the seal looks rounded and crisp like an authentic badge
    const tangentLen = round2(((2 * Math.PI * r) / totalSteps) * 0.36);
    const tx = -Math.sin(angle) * tangentLen;
    const ty = Math.cos(angle) * tangentLen;
    pts.push({
      x,
      y,
      smooth: true,
      handleIn: { dx: round2(-tx), dy: round2(-ty) },
      handleOut: { dx: round2(tx), dy: round2(ty) },
    });
  }
  return pts;
}

function estimateArcTextWidth(text: string, fontSize: number, letterSpacing: number): number {
  const chars = Array.from(text);
  let width = 0;
  for (const ch of chars) {
    if (ch === ' ') width += fontSize * 0.34;
    else if (/[IJil1.,:;!']/.test(ch)) width += fontSize * 0.38;
    else if (/[MWmw]/.test(ch)) width += fontSize * 0.88;
    else width += fontSize * 0.68;
    width += letterSpacing;
  }
  return Math.max(0, width - letterSpacing);
}

function computeAutoFittedFontSize(
  text: string,
  baseFontSize: number,
  letterSpacing: number,
  arcRadius: number,
  maxArcAngleDeg = 138
): number {
  const trimmed = text.trim();
  if (!trimmed || arcRadius <= 10) return baseFontSize;
  const maxArcLen = (maxArcAngleDeg * Math.PI * arcRadius) / 180;
  const estW = estimateArcTextWidth(trimmed, baseFontSize, letterSpacing);
  if (estW <= maxArcLen || estW <= 1) return baseFontSize;
  return Math.max(7, round2((baseFontSize * maxArcLen) / estW));
}

function makeCircleObj(
  idPrefix: string,
  name: string,
  cx: number,
  cy: number,
  r: number,
  layerId: string,
  groupId: string,
  opts: {
    fill?: string | null;
    stroke?: string | null;
    strokeWidth?: number;
    strokeDash?: 'solid' | 'dashed' | 'dotted';
    opacity?: number;
  }
): VectorEllipse {
  return {
    id: uid(idPrefix),
    type: 'ellipse',
    name,
    cx: round2(cx),
    cy: round2(cy),
    rx: round2(Math.max(2, r)),
    ry: round2(Math.max(2, r)),
    fill: opts.fill ?? null,
    stroke: opts.stroke ?? null,
    strokeWidth: opts.strokeWidth ?? 0,
    strokeDash: opts.strokeDash ?? 'solid',
    opacity: opts.opacity ?? 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId,
    groupId,
  };
}

/**
 * Generates mathematically symmetric, fully editable vector objects (circles,
 * scalloped seals, native `typeMode: 'onPath'` curved text, center monogram,
 * horizontal stamp dividers, and ornaments) grouped on the target layer.
 */
export function buildSmartCircularBadgeObjects(
  config: SmartDesignConfig,
  center: { x: number; y: number },
  layerId: string
): { objects: VectorObject[]; group: VectorGroup; diameterPx: number; textTrackRadius: number } {
  const cx = round2(center.x);
  const cy = round2(center.y);
  const diameterPx = getSmartDesignDiameterPx(config);
  const outerR = diameterPx / 2;
  const groupId = uid('grp');
  const strokeW = clamp(Number(config.strokeWidth) || 3, 0.5, 20);
  const hasCurvedText = Boolean(config.topText.trim() || config.bottomText.trim());
  const topStr = config.uppercase ? config.topText.trim().toUpperCase() : config.topText.trim();
  const botStr = config.uppercase ? config.bottomText.trim().toUpperCase() : config.bottomText.trim();
  const baseFontSize = clamp(Number(config.fontSize) || 20, 7, 96);
  const tracking = clamp(Number(config.letterSpacing) || 0, -2, 24);
  const fontFamily = config.fontFamily || 'Plus Jakarta Sans';
  const primary = config.primaryColor || '#111827';
  const accent = config.accentColor || primary;

  const objects: VectorObject[] = [];

  const isFramed = config.style !== 'arcOnly';
  const isScallop = config.style === 'scallop';
  const isDouble = config.style === 'doubleCircle' || config.style === 'stamp';

  // Ring geometry tuned so top & bottom curved text sit squarely in the annular channel
  const rFrameOuter = isScallop ? outerR * 0.875 : outerR;
  const rOuterTrim = isDouble ? rFrameOuter - strokeW * 1.9 : rFrameOuter;
  const rTextChannelOuter = isDouble ? rOuterTrim - strokeW * 0.5 : rFrameOuter - strokeW * 0.5;

  const fontForBand = Math.min(baseFontSize, Math.max(8, rTextChannelOuter * 0.24));
  const rTextTrack = isFramed
    ? Math.max(outerR * 0.36, rTextChannelOuter - fontForBand * 0.86 - 2)
    : Math.max(outerR * 0.4, outerR - fontForBand * 0.5);

  const rInnerRing = Math.max(outerR * 0.2, rTextTrack - fontForBand * 0.84 - (isDouble ? strokeW * 0.45 : 0));

  // 1. Optional background disc / scalloped seal base
  if (isScallop) {
    const scallopObj: VectorPath = {
      id: uid('seal'),
      type: 'path',
      name: 'Bingkai Segel Gerigi',
      points: buildScallopSealPath(cx, cy, outerR, 28),
      closed: true,
      fill: config.bgFill ?? null,
      stroke: primary,
      strokeWidth: round2(strokeW),
      strokeJoin: 'round',
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId,
      groupId,
    };
    objects.push(scallopObj);
  } else if (isFramed) {
    objects.push(
      makeCircleObj('ring_out', 'Lingkaran Luar', cx, cy, rFrameOuter, layerId, groupId, {
        fill: config.bgFill ?? null,
        stroke: primary,
        strokeWidth: round2(strokeW),
      })
    );
  }

  // 2. Secondary outer trim ring for double-circle / stamp
  if (isDouble && rOuterTrim > 16) {
    objects.push(
      makeCircleObj('ring_trim', 'Garis Luar Ganda', cx, cy, rOuterTrim, layerId, groupId, {
        fill: null,
        stroke: accent,
        strokeWidth: round2(Math.max(1, strokeW * 0.45)),
        strokeDash: config.style === 'stamp' ? 'solid' : 'solid',
      })
    );
  }

  // 3. Inner concentric ring framing the center emblem
  if (isFramed && (hasCurvedText || config.style === 'stamp' || config.style === 'doubleCircle' || isScallop)) {
    objects.push(
      makeCircleObj('ring_in', 'Lingkaran Dalam', cx, cy, rInnerRing, layerId, groupId, {
        fill: null,
        stroke: config.style === 'stamp' ? primary : accent,
        strokeWidth: round2(Math.max(1, strokeW * (config.style === 'stamp' ? 0.55 : 0.7))),
        strokeDash: isScallop ? 'dashed' : 'solid',
      })
    );
    if (config.style === 'stamp' && rInnerRing > 28) {
      objects.push(
        makeCircleObj('ring_in2', 'Garis Dalam Stempel', cx, cy, rInnerRing - Math.max(3, strokeW * 1.15), layerId, groupId, {
          fill: null,
          stroke: primary,
          strokeWidth: round2(Math.max(0.8, strokeW * 0.3)),
        })
      );
    }
  }

  // 4. Invisible geometric text guide circle for native editable Type on a Path
  const guideCircle: VectorEllipse = makeCircleObj(
    'guide',
    'Jalur Teks Bulat',
    cx,
    cy,
    rTextTrack,
    layerId,
    groupId,
    { fill: null, stroke: null, strokeWidth: 0 }
  );

  const topFontSize = config.autoFitText
    ? computeAutoFittedFontSize(topStr, fontForBand, tracking, rTextTrack, 146)
    : fontForBand;
  const botFontSize = config.autoFitText
    ? computeAutoFittedFontSize(botStr, fontForBand, tracking, rTextTrack, 132)
    : fontForBand;

  if (topStr) {
    const topObj = createTextOnPathFromObject(guideCircle, topStr, {
      fill: primary,
      fontFamily,
      fontSize: topFontSize,
      fontWeight: '700',
      textAlign: 'center',
    });
    if (topObj) {
      topObj.id = uid('tarc_top');
      topObj.name = `Teks Atas: ${topStr.slice(0, 20)}`;
      topObj.groupId = groupId;
      topObj.layerId = layerId;
      topObj.pathStartOffset = 0; // Exact 12:00 centered across top seam
      topObj.pathFlip = false;
      topObj.pathAlign = 'center';
      topObj.letterSpacing = tracking;
      topObj.showPathStroke = false;
      objects.push(topObj);
    }
  }

  if (botStr) {
    const botObj = createTextOnPathFromObject(guideCircle, botStr, {
      fill: primary,
      fontFamily,
      fontSize: botFontSize,
      fontWeight: '700',
      textAlign: 'center',
    });
    if (botObj) {
      botObj.id = uid('tarc_bot');
      botObj.name = `Teks Bawah: ${botStr.slice(0, 20)}`;
      botObj.groupId = groupId;
      botObj.layerId = layerId;
      botObj.pathStartOffset = 50; // Exact 6:00 centered at bottom
      botObj.pathFlip = config.flipBottomReadable;
      botObj.pathAlign = 'center';
      botObj.letterSpacing = tracking;
      botObj.showPathStroke = false;
      objects.push(botObj);
    }
  }

  // 5. Ornaments positioned symmetrically at 9:00 and 3:00 on the text channel circle
  if (config.ornament !== 'none' && (topStr || botStr)) {
    const ornAngles = [Math.PI, 0]; // Left (9:00) & Right (3:00)
    const ornR = Math.max(3, Math.min(fontForBand * 0.36, 12));
    ornAngles.forEach((ang, idx) => {
      const ox = round2(cx + Math.cos(ang) * rTextTrack);
      const oy = round2(cy + Math.sin(ang) * rTextTrack);
      if (config.ornament === 'star') {
        const star: VectorPolygon = {
          id: uid('orn_star'),
          type: 'polygon',
          name: idx === 0 ? 'Bintang Kiri' : 'Bintang Kanan',
          cx: ox,
          cy: oy,
          radius: round2(ornR * 1.15),
          innerRadius: round2(ornR * 0.48),
          sides: 5,
          isStar: true,
          fill: accent,
          stroke: null,
          strokeWidth: 0,
          opacity: 1,
          rotation: 0,
          visible: true,
          locked: false,
          layerId,
          groupId,
        };
        objects.push(star);
      } else {
        objects.push(
          makeCircleObj('orn_dot', idx === 0 ? 'Titik Kiri' : 'Titik Kanan', ox, oy, ornR * 0.65, layerId, groupId, {
            fill: accent,
            stroke: null,
            strokeWidth: 0,
          })
        );
      }
    });
  }

  // 6. Center text & subtext + optional horizontal stamp divider lines
  const centerMain = config.centerText.trim();
  const centerSub = config.centerSubtext.trim();
  const innerSpan = isFramed ? rInnerRing : outerR * 0.52;

  if (centerMain) {
    const mainSize = clamp(
      Math.round(innerSpan * (centerMain.length <= 3 ? 0.68 : centerMain.length <= 6 ? 0.42 : 0.27)),
      10,
      72
    );
    const mainY = centerSub ? cy + mainSize * 0.08 : cy + mainSize * 0.34;
    const mainObj: VectorText = {
      id: uid('tcenter'),
      type: 'text',
      typeMode: 'point',
      name: `Teks Tengah: ${centerMain.slice(0, 18)}`,
      x: cx,
      y: round2(mainY),
      text: config.uppercase ? centerMain.toUpperCase() : centerMain,
      fontSize: mainSize,
      fontFamily,
      fontWeight: '800',
      fontStyle: 'normal',
      letterSpacing: centerMain.length <= 3 ? 1 : 1.5,
      lineHeight: 1.1,
      textAlign: 'center',
      textDecoration: 'none',
      fill: primary,
      stroke: null,
      strokeWidth: 0,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId,
      groupId,
    };
    objects.push(mainObj);

    if (config.style === 'stamp' && innerSpan > 24) {
      const lineHalfW = round2(innerSpan * 0.78);
      const makeRule = (suffix: string, yPos: number): VectorPath => ({
        id: uid('srule'),
        type: 'path',
        name: `Garis Stempel ${suffix}`,
        points: [
          { x: round2(cx - lineHalfW), y: round2(yPos), smooth: false },
          { x: round2(cx + lineHalfW), y: round2(yPos), smooth: false },
        ],
        closed: false,
        fill: null,
        stroke: primary,
        strokeWidth: round2(Math.max(1, strokeW * 0.45)),
        strokeCap: 'round',
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId,
        groupId,
      });
      objects.push(makeRule('Atas', mainY - mainSize * 0.96));
      objects.push(makeRule('Bawah', mainY + mainSize * 0.28));
    }

    if (centerSub) {
      const subSize = clamp(Math.round(mainSize * 0.36), 7, 24);
      const subY = round2(
        mainY + (config.style === 'stamp' ? mainSize * 0.28 + subSize * 1.25 : subSize * 1.45)
      );
      const subObj: VectorText = {
        id: uid('tsub'),
        type: 'text',
        typeMode: 'point',
        name: `Subteks: ${centerSub.slice(0, 18)}`,
        x: cx,
        y: subY,
        text: config.uppercase ? centerSub.toUpperCase() : centerSub,
        fontSize: subSize,
        fontFamily,
        fontWeight: '600',
        fontStyle: 'normal',
        letterSpacing: 1.5,
        lineHeight: 1.1,
        textAlign: 'center',
        textDecoration: 'none',
        fill: accent,
        stroke: null,
        strokeWidth: 0,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId,
        groupId,
      };
      objects.push(subObj);
    }
  } else if (centerSub) {
    const subSize = clamp(Math.round(innerSpan * 0.25), 9, 28);
    objects.push({
      id: uid('tsub'),
      type: 'text',
      typeMode: 'point',
      name: `Subteks: ${centerSub.slice(0, 18)}`,
      x: cx,
      y: round2(cy + subSize * 0.35),
      text: config.uppercase ? centerSub.toUpperCase() : centerSub,
      fontSize: subSize,
      fontFamily,
      fontWeight: '700',
      fontStyle: 'normal',
      letterSpacing: 2,
      lineHeight: 1.1,
      textAlign: 'center',
      textDecoration: 'none',
      fill: primary,
      stroke: null,
      strokeWidth: 0,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId,
      groupId,
    });
  }

  const group: VectorGroup = {
    id: groupId,
    name: `Tulisan Bulat: ${config.title || config.topText || 'Badge'}`,
    layerId,
    visible: true,
    locked: false,
    expanded: true,
  };

  return { objects, group, diameterPx, textTrackRadius: round2(rTextTrack) };
}

function polygonPointsAttr(poly: VectorPolygon): string {
  const count = poly.isStar ? poly.sides * 2 : poly.sides;
  const inner = poly.innerRadius ?? poly.radius * 0.45;
  const rotRad = ((poly.rotation ?? 0) * Math.PI) / 180;
  const coords: string[] = [];
  for (let i = 0; i < count; i++) {
    const a = rotRad - Math.PI / 2 + (i / count) * Math.PI * 2;
    const r = poly.isStar && i % 2 === 1 ? inner : poly.radius;
    coords.push(`${round2(poly.cx + Math.cos(a) * r)},${round2(poly.cy + Math.sin(a) * r)}`);
  }
  return coords.join(' ');
}

/**
 * Produces an exact live SVG preview directly from `buildSmartCircularBadgeObjects`
 * so what the beginner sees in AI Vector Studio matches the canvas insertion pixel-for-pixel.
 */
export function renderSmartBadgePreviewSvg(config: SmartDesignConfig): string {
  const preview = buildSmartCircularBadgeObjects(config, { x: 0, y: 0 }, 'preview');
  const pad = Math.max(12, preview.diameterPx * 0.075);
  const half = preview.diameterPx / 2 + pad;
  const size = round2(half * 2);
  const minX = round2(-half);
  const minY = round2(-half);

  const body = preview.objects
    .map((obj) => {
      if (obj.type === 'ellipse') {
        const dash =
          obj.strokeDash === 'dashed'
            ? ` stroke-dasharray="${round2(Math.max(4, obj.strokeWidth * 2.5))} ${round2(Math.max(3, obj.strokeWidth * 1.8))}"`
            : obj.strokeDash === 'dotted'
            ? ` stroke-dasharray="${round2(Math.max(1, obj.strokeWidth))} ${round2(Math.max(3, obj.strokeWidth * 2))}"`
            : '';
        return `<ellipse cx="${obj.cx}" cy="${obj.cy}" rx="${obj.rx}" ry="${obj.ry}" fill="${obj.fill ?? 'none'}" stroke="${obj.stroke ?? 'none'}" stroke-width="${obj.strokeWidth}"${dash} />`;
      }
      if (obj.type === 'path') {
        const d = pointsToSvgPath(obj.points, obj.closed);
        return `<path d="${d}" fill="${obj.fill ?? 'none'}" stroke="${obj.stroke ?? 'none'}" stroke-width="${obj.strokeWidth}" stroke-linecap="${obj.strokeCap ?? 'round'}" stroke-linejoin="${obj.strokeJoin ?? 'round'}" />`;
      }
      if (obj.type === 'polygon') {
        return `<polygon points="${polygonPointsAttr(obj)}" fill="${obj.fill ?? 'none'}" stroke="${obj.stroke ?? 'none'}" stroke-width="${obj.strokeWidth}" />`;
      }
      if (obj.type === 'text') {
        if (obj.typeMode === 'onPath' && obj.pathPoints && obj.pathPoints.length >= 2) {
          const { glyphs } = computePathTextGlyphPlacements(obj);
          return glyphs
            .map(
              (gp) =>
                `<text x="${gp.x}" y="${gp.y}" text-anchor="middle" transform="rotate(${gp.angleDeg} ${gp.x} ${gp.y})" font-family="${escapeXml(obj.fontFamily)}, Arial, sans-serif" font-size="${round2(obj.fontSize * gp.scaleFactor)}" font-weight="${obj.fontWeight}" fill="${obj.fill ?? '#111827'}">${escapeXml(gp.char)}</text>`
            )
            .join('');
        }
        const anchor = obj.textAlign === 'center' ? 'middle' : obj.textAlign === 'right' ? 'end' : 'start';
        return `<text x="${obj.x}" y="${obj.y}" text-anchor="${anchor}" font-family="${escapeXml(obj.fontFamily)}, Arial, sans-serif" font-size="${obj.fontSize}" font-weight="${obj.fontWeight}" letter-spacing="${obj.letterSpacing ?? 0}" fill="${obj.fill ?? '#111827'}">${escapeXml(obj.text)}</text>`;
      }
      return '';
    })
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${size} ${size}" width="${size}" height="${size}">\n  ${body}\n</svg>`;
}
