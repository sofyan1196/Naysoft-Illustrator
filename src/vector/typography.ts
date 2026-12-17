import opentype from 'opentype.js';
import {
  clamp,
  convertObjectToPath,
  getObjectBounds,
  round2,
  setTextWidthMeasurer,
  uid,
} from './geometry';
import { getGlyphAdvanceRatio, getGlyphDefinition } from './glyphOutlines';
import {
  AnchorPoint,
  FontEntry,
  ToolId,
  VectorObject,
  VectorPath,
  VectorText,
} from './types';
import { samplePathWithArcLength } from './variableStroke';

// ============================================================================
// OpenType (.ttf / .otf / .woff) Runtime Cache & Curve Conversion
// ============================================================================

interface RegisteredOpenTypeEntry {
  font: opentype.Font;
  weight: number;
  style: 'normal' | 'italic';
}

const registeredOpenTypeFonts = new Map<string, RegisteredOpenTypeEntry>();

export function normalizeFontWeightNum(weight?: string | number): number {
  if (typeof weight === 'number' && Number.isFinite(weight)) {
    return clamp(Math.round(weight / 100) * 100, 100, 900);
  }
  const s = String(weight ?? '400').trim().toLowerCase();
  if (!s || s === 'normal' || s === 'regular' || s === 'book') return 400;
  if (s === 'bold') return 700;
  if (s.includes('extrabold') || s.includes('ultrabold') || s.includes('heavy')) return 800;
  if (s.includes('semibold') || s.includes('demibold')) return 600;
  if (s.includes('medium')) return 500;
  if (s.includes('light')) return 300;
  if (s.includes('black')) return 900;
  const num = parseInt(s, 10);
  if (Number.isFinite(num) && num >= 100 && num <= 900) {
    return Math.round(num / 100) * 100;
  }
  return 400;
}

export function normalizeFontStyleVal(style?: string): 'normal' | 'italic' {
  const s = String(style ?? 'normal').trim().toLowerCase();
  return s.includes('italic') || s.includes('oblique') ? 'italic' : 'normal';
}

function fontVariantKey(
  family: string,
  weight?: string | number,
  style?: string
): string {
  const fam = family.trim().toLowerCase();
  return `${fam}::${normalizeFontWeightNum(weight)}::${normalizeFontStyleVal(style)}`;
}

function uint8ToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const clean = b64.includes(',') ? b64.split(',')[1] : b64;
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(clean, 'base64');
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  }
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes.buffer;
}

function detectFontMetadata(
  font: opentype.Font,
  fallbackWeight?: string | number,
  fallbackStyle?: string
): { weight: number; style: 'normal' | 'italic' } {
  const tables = font.tables as unknown as { os2?: { usWeightClass?: number; fsSelection?: number } };
  const names = font.names as unknown as Record<string, Record<string, string>>;
  const sub = String(
    names?.fontSubfamily?.en || Object.values(names?.fontSubfamily ?? {})[0] || ''
  ).toLowerCase();
  const os2Weight = tables?.os2?.usWeightClass;
  const weight =
    typeof os2Weight === 'number' && os2Weight >= 100 && os2Weight <= 900
      ? Math.round(os2Weight / 100) * 100
      : sub
      ? normalizeFontWeightNum(sub)
      : normalizeFontWeightNum(fallbackWeight);
  const fsSel = tables?.os2?.fsSelection ?? 0;
  const isItalicFromFs = Boolean(fsSel & 1);
  const style: 'normal' | 'italic' =
    isItalicFromFs || sub.includes('italic') || sub.includes('oblique')
      ? 'italic'
      : normalizeFontStyleVal(fallbackStyle);
  return { weight, style };
}

function storeRegisteredFont(
  family: string,
  font: opentype.Font,
  weight?: string | number,
  style?: string
): void {
  const fam = family.trim().toLowerCase();
  if (!fam) return;
  const meta = detectFontMetadata(font, weight, style);
  const entry: RegisteredOpenTypeEntry = {
    font,
    weight: meta.weight,
    style: meta.style,
  };
  registeredOpenTypeFonts.set(fontVariantKey(fam, meta.weight, meta.style), entry);
  if (weight !== undefined || style !== undefined) {
    registeredOpenTypeFonts.set(fontVariantKey(fam, weight, style), entry);
  }
  if (!registeredOpenTypeFonts.has(fam) || (meta.weight === 400 && meta.style === 'normal')) {
    registeredOpenTypeFonts.set(fam, entry);
  }
}

export function getRegisteredOpenTypeFontEntry(
  family: string,
  weight: string | number = '400',
  style: 'normal' | 'italic' = 'normal'
): (RegisteredOpenTypeEntry & { exactWeight: boolean; exactStyle: boolean }) | undefined {
  const fam = family.trim().toLowerCase();
  if (!fam) return undefined;
  const targetW = normalizeFontWeightNum(weight);
  const targetS = normalizeFontStyleVal(style);

  const exact = registeredOpenTypeFonts.get(fontVariantKey(fam, targetW, targetS));
  if (exact) {
    return {
      ...exact,
      exactWeight: Math.abs(exact.weight - targetW) <= 50,
      exactStyle: exact.style === targetS,
    };
  }

  // Search closest registered variant for this family
  const prefix = `${fam}::`;
  let bestEntry: RegisteredOpenTypeEntry | undefined;
  let bestScore = Infinity;
  for (const [k, entry] of registeredOpenTypeFonts.entries()) {
    if (!k.startsWith(prefix)) continue;
    const stylePenalty = entry.style === targetS ? 0 : 10000;
    const weightPenalty = Math.abs(entry.weight - targetW);
    const score = stylePenalty + weightPenalty;
    if (score < bestScore) {
      bestScore = score;
      bestEntry = entry;
    }
  }
  const resolved = bestEntry ?? registeredOpenTypeFonts.get(fam);
  if (!resolved) return undefined;
  return {
    ...resolved,
    exactWeight: Math.abs(resolved.weight - targetW) <= 50,
    exactStyle: resolved.style === targetS,
  };
}

export function getRegisteredOpenTypeFont(
  family: string,
  weight?: string | number,
  style?: 'normal' | 'italic'
): opentype.Font | undefined {
  return getRegisteredOpenTypeFontEntry(family, weight, style)?.font;
}

export function registerOpenTypeFontFromBase64(
  family: string,
  base64: string,
  weight?: string | number,
  style?: string
): opentype.Font | null {
  try {
    const buf = base64ToArrayBuffer(base64);
    const font = opentype.parse(buf);
    storeRegisteredFont(family, font, weight, style);
    return font;
  } catch {
    return null;
  }
}

export function parseFontBufferInfo(
  buffer: ArrayBuffer,
  fallbackName = 'Custom Font'
): {
  family: string;
  category: FontEntry['category'];
  base64: string;
  glyphsCount: number;
} {
  const font = opentype.parse(buffer);
  const names = font.names as unknown as Record<string, Record<string, string>>;
  const rawFamily =
    names?.fontFamily?.en ||
    names?.preferredFamily?.en ||
    Object.values(names?.fontFamily ?? {})[0] ||
    fallbackName.replace(/\.(ttf|otf|woff2?)$/i, '');
  const family = String(rawFamily).trim() || fallbackName;
  const lower = family.toLowerCase();
  const category: FontEntry['category'] =
    lower.includes('mono') || lower.includes('code') || lower.includes('courier')
      ? 'Mono'
      : lower.includes('serif') || lower.includes('times') || lower.includes('garamond')
      ? 'Serif'
      : lower.includes('display') || lower.includes('script')
      ? 'Display'
      : 'Sans';
  const base64 = uint8ToBase64(new Uint8Array(buffer));
  storeRegisteredFont(family, font);
  return {
    family,
    category,
    base64,
    glyphsCount: font.glyphs?.length ?? 0,
  };
}

function contourSignedArea(pts: AnchorPoint[]): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a.x * b.y - b.x * a.y;
  }
  return area / 2;
}

function pointInsideContour(pt: { x: number; y: number }, ring: AnchorPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i].x;
    const yi = ring[i].y;
    const xj = ring[j].x;
    const yj = ring[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi || 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function parseSvgPathDataToContours(d: string): AnchorPoint[][] {
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g);
  if (!tokens) return [];

  const contours: AnchorPoint[][] = [];
  let current: AnchorPoint[] = [];
  let cx = 0;
  let cy = 0;
  let idx = 0;

  const nextNum = () => {
    const v = Number(tokens[idx++]);
    return Number.isFinite(v) ? v : 0;
  };

  while (idx < tokens.length) {
    const cmd = tokens[idx++];
    if (cmd === 'M') {
      if (current.length >= 2) contours.push(current);
      cx = nextNum();
      cy = nextNum();
      current = [{ x: round2(cx), y: round2(cy), smooth: false }];
    } else if (cmd === 'L') {
      const x = nextNum();
      const y = nextNum();
      current.push({ x: round2(x), y: round2(y), smooth: false });
      cx = x;
      cy = y;
    } else if (cmd === 'Q') {
      const qx = nextNum();
      const qy = nextNum();
      const x = nextNum();
      const y = nextNum();
      // Convert Quadratic Bezier -> Cubic Bezier handles on anchor points
      const cp1x = cx + (2 / 3) * (qx - cx);
      const cp1y = cy + (2 / 3) * (qy - cy);
      const cp2x = x + (2 / 3) * (qx - x);
      const cp2y = y + (2 / 3) * (qy - y);
      if (current.length > 0) {
        const prev = current[current.length - 1];
        prev.handleOut = { dx: round2(cp1x - prev.x), dy: round2(cp1y - prev.y) };
      }
      current.push({
        x: round2(x),
        y: round2(y),
        smooth: true,
        handleIn: { dx: round2(cp2x - x), dy: round2(cp2y - y) },
      });
      cx = x;
      cy = y;
    } else if (cmd === 'C') {
      const x1 = nextNum();
      const y1 = nextNum();
      const x2 = nextNum();
      const y2 = nextNum();
      const x = nextNum();
      const y = nextNum();
      if (current.length > 0) {
        const prev = current[current.length - 1];
        prev.handleOut = { dx: round2(x1 - prev.x), dy: round2(y1 - prev.y) };
      }
      current.push({
        x: round2(x),
        y: round2(y),
        smooth: true,
        handleIn: { dx: round2(x2 - x), dy: round2(y2 - y) },
      });
      cx = x;
      cy = y;
    } else if (cmd === 'Z' || cmd === 'z') {
      if (current.length >= 2) {
        // Merge duplicate closing point if identical to first
        const first = current[0];
        const last = current[current.length - 1];
        if (Math.hypot(first.x - last.x, first.y - last.y) < 0.05 && current.length > 2) {
          if (last.handleIn && !first.handleIn) {
            first.handleIn = last.handleIn;
          }
          current.pop();
        }
        contours.push(current);
      }
      current = [];
    }
  }
  if (current.length >= 2) contours.push(current);
  return contours.filter((c) => c.length >= 3);
}

export const ILLUSTRATOR_FONT_SIZE_PRESETS = [
  6, 7, 8, 9, 10, 11, 12, 14, 18, 21, 24, 28, 36, 48, 60, 72,
] as const;

export const FONT_WEIGHT_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '400', label: 'Regular' },
  { value: '500', label: 'Medium' },
  { value: '600', label: 'SemiBold' },
  { value: '700', label: 'Bold' },
  { value: '800', label: 'ExtraBold' },
];

export interface TextCharacterPatch {
  fontFamily?: string;
  fontWeight?: string;
  fontStyle?: 'normal' | 'italic';
  fontSize?: number;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
}

export function isTypeTool(tool: ToolId): boolean {
  return (
    tool === 'text' ||
    tool === 'areaType' ||
    tool === 'typeOnPath' ||
    tool === 'verticalType'
  );
}

export const DEFAULT_FONT_LIBRARY: FontEntry[] = [
  {
    id: 'font_jakarta',
    family: 'Plus Jakarta Sans',
    category: 'Sans',
    googleUrl: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400;1,700&display=swap',
  },
  {
    id: 'font_inter',
    family: 'Inter',
    category: 'Sans',
    googleUrl: 'https://fonts.googleapis.com/css2?family=Inter:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400;1,700&display=swap',
  },
  {
    id: 'font_roboto',
    family: 'Roboto',
    category: 'Sans',
    googleUrl: 'https://fonts.googleapis.com/css2?family=Roboto:ital,wght@0,400;0,500;0,700;1,400;1,700&display=swap',
  },
  {
    id: 'font_open_sans',
    family: 'Open Sans',
    category: 'Sans',
    googleUrl: 'https://fonts.googleapis.com/css2?family=Open+Sans:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400;1,700&display=swap',
  },
  {
    id: 'font_lato',
    family: 'Lato',
    category: 'Sans',
    googleUrl: 'https://fonts.googleapis.com/css2?family=Lato:ital,wght@0,400;0,700;0,900;1,400;1,700&display=swap',
  },
  {
    id: 'font_poppins',
    family: 'Poppins',
    category: 'Sans',
    googleUrl: 'https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400;1,700&display=swap',
  },
  {
    id: 'font_montserrat',
    family: 'Montserrat',
    category: 'Sans',
    googleUrl: 'https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400;1,700&display=swap',
  },
  {
    id: 'font_dm_sans',
    family: 'DM Sans',
    category: 'Sans',
    googleUrl: 'https://fonts.googleapis.com/css2?family=DM+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400;1,700&display=swap',
  },
  {
    id: 'font_source_sans_3',
    family: 'Source Sans 3',
    category: 'Sans',
    googleUrl: 'https://fonts.googleapis.com/css2?family=Source+Sans+3:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400;1,700&display=swap',
  },
  {
    id: 'font_arial',
    family: 'Arial',
    category: 'Sans',
  },
  {
    id: 'font_trebuchet',
    family: 'Trebuchet MS',
    category: 'Sans',
  },
  {
    id: 'font_playfair',
    family: 'Playfair Display',
    category: 'Serif',
    googleUrl: 'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400;1,700&display=swap',
  },
  {
    id: 'font_merriweather',
    family: 'Merriweather',
    category: 'Serif',
    googleUrl: 'https://fonts.googleapis.com/css2?family=Merriweather:ital,wght@0,400;0,700;1,400;1,700&display=swap',
  },
  {
    id: 'font_lora',
    family: 'Lora',
    category: 'Serif',
    googleUrl: 'https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,500;0,600;0,700;1,400;1,700&display=swap',
  },
  {
    id: 'font_pt_serif',
    family: 'PT Serif',
    category: 'Serif',
    googleUrl: 'https://fonts.googleapis.com/css2?family=PT+Serif:ital,wght@0,400;0,700;1,400;1,700&display=swap',
  },
  {
    id: 'font_georgia',
    family: 'Georgia',
    category: 'Serif',
  },
  {
    id: 'font_times',
    family: 'Times New Roman',
    category: 'Serif',
  },
  {
    id: 'font_bebas',
    family: 'Bebas Neue',
    category: 'Display',
    googleUrl: 'https://fonts.googleapis.com/css2?family=Bebas+Neue&display=swap',
  },
  {
    id: 'font_oswald',
    family: 'Oswald',
    category: 'Display',
    googleUrl: 'https://fonts.googleapis.com/css2?family=Oswald:wght@400;500;600;700&display=swap',
  },
  {
    id: 'font_space_grotesk',
    family: 'Space Grotesk',
    category: 'Display',
    googleUrl: 'https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&display=swap',
  },
  {
    id: 'font_pacifico',
    family: 'Pacifico',
    category: 'Display',
    googleUrl: 'https://fonts.googleapis.com/css2?family=Pacifico&display=swap',
  },
  {
    id: 'font_impact',
    family: 'Impact',
    category: 'Display',
  },
  {
    id: 'font_jetbrains_mono',
    family: 'JetBrains Mono',
    category: 'Mono',
    googleUrl: 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap',
  },
  {
    id: 'font_fira_code',
    family: 'Fira Code',
    category: 'Mono',
    googleUrl: 'https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;600;700&display=swap',
  },
  {
    id: 'font_courier',
    family: 'Courier New',
    category: 'Mono',
  },
];

export function ensureGoogleFontStylesheet(font: FontEntry): void {
  if (font.opentypeBase64) {
    registerOpenTypeFontFromBase64(font.family, font.opentypeBase64);
  }
  if (typeof document === 'undefined') return;
  if (font.opentypeBase64) {
    const faceId = `vektorai_otface_${font.id}`;
    if (!document.getElementById(faceId)) {
      const style = document.createElement('style');
      style.id = faceId;
      style.textContent = `@font-face { font-family: "${font.family.replace(/"/g, '\\"')}"; src: url("data:font/opentype;base64,${font.opentypeBase64}"); font-display: swap; }`;
      document.head.appendChild(style);
    }
    return;
  }
  if (!font.googleUrl) return;
  const id = `vektorai_font_${font.id}`;
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = font.googleUrl;
  document.head.appendChild(link);
}

export type LocalFontStatus =
  | 'idle'
  | 'loading'
  | 'loaded'
  | 'prompt'
  | 'denied'
  | 'unsupported';

interface BrowserFontDataLike {
  family?: string;
  fullName?: string;
  style?: string;
  blob?: () => Promise<Blob>;
}

const localFontBlobLoaders = new Map<string, () => Promise<Blob>>();

export function classifyFontCategory(family: string): 'Sans' | 'Serif' | 'Display' | 'Mono' {
  const lower = String(family || '').toLowerCase();
  if (/(mono|code|consol|courier|menlo|monaco|terminal|fixed|hack|jetbrains|fira)/i.test(lower)) {
    return 'Mono';
  }
  if (
    /(serif|times|georgia|garamond|palatino|cambria|baskerville|book|bodoni|caslon|didot|century|minion|sabon)/i.test(
      lower
    )
  ) {
    return 'Serif';
  }
  if (
    /(display|script|brush|hand|comic|impact|bebas|lobster|pacifico|stencil|poster|black|fat|decorative|callig|cursive|gothic\s*bold)/i.test(
      lower
    )
  ) {
    return 'Display';
  }
  return 'Sans';
}

export function mergeFontLibraries(
  baseFonts: FontEntry[],
  systemFonts: FontEntry[],
  customFonts: FontEntry[]
): FontEntry[] {
  const seen = new Set<string>();
  const result: FontEntry[] = [];

  for (const font of [...baseFonts, ...customFonts]) {
    const key = font.family.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(font);
  }

  const sortedSystem = [...systemFonts].sort((a, b) => a.family.localeCompare(b.family));
  for (const font of sortedSystem) {
    const key = font.family.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push({
      ...font,
      isSystem: true,
    });
  }

  return result;
}

export async function checkLocalFontsPermission(): Promise<
  'granted' | 'prompt' | 'denied' | 'unsupported'
> {
  if (typeof window === 'undefined') return 'unsupported';
  const win = window as unknown as { queryLocalFonts?: unknown };
  if (typeof win.queryLocalFonts !== 'function') return 'unsupported';
  try {
    if (navigator.permissions && typeof navigator.permissions.query === 'function') {
      const status = await navigator.permissions.query({
        name: 'local-fonts' as PermissionName,
      });
      if (status.state === 'granted' || status.state === 'prompt' || status.state === 'denied') {
        return status.state;
      }
    }
  } catch {
    // Some browsers don't support querying 'local-fonts' in permissions API even when queryLocalFonts exists
  }
  return 'prompt';
}

export async function loadBrowserLocalFonts(): Promise<{
  fonts: FontEntry[];
  status: LocalFontStatus;
  error?: string;
}> {
  if (typeof window === 'undefined') {
    return { fonts: [], status: 'unsupported' };
  }
  const win = window as unknown as {
    queryLocalFonts?: () => Promise<BrowserFontDataLike[]>;
  };
  if (typeof win.queryLocalFonts !== 'function') {
    return {
      fonts: [],
      status: 'unsupported',
      error: 'Browser ini belum mendukung Local Font Access API (gunakan Chrome, Edge, atau aplikasi Desktop).',
    };
  }

  try {
    const rawList = await win.queryLocalFonts();
    if (!Array.isArray(rawList) || rawList.length === 0) {
      return { fonts: [], status: 'loaded' };
    }

    const byFamily = new Map<string, FontEntry>();
    for (const item of rawList) {
      const family = String(item?.family || '').trim();
      if (!family || family.startsWith('.')) continue;
      const key = family.toLowerCase();
      const styleRaw = String(item?.style || '');
      const styleLower = styleRaw.toLowerCase();
      const wNum = normalizeFontWeightNum(styleRaw);
      const stNorm = normalizeFontStyleVal(styleRaw);
      const isRegular =
        !styleLower || styleLower === 'regular' || styleLower === 'normal' || styleLower === 'book';
      if (typeof item?.blob === 'function') {
        const varKey = fontVariantKey(key, wNum, stNorm);
        if (!localFontBlobLoaders.has(varKey)) {
          localFontBlobLoaders.set(varKey, item.blob);
        }
        if (!localFontBlobLoaders.has(key) || isRegular) {
          localFontBlobLoaders.set(key, item.blob);
        }
      }
      if (!byFamily.has(key)) {
        byFamily.set(key, {
          id: `sysfont_${key.replace(/[^a-z0-9]+/g, '_')}`,
          family,
          category: classifyFontCategory(family),
          isSystem: true,
        });
      }
    }

    const fonts = Array.from(byFamily.values()).sort((a, b) => a.family.localeCompare(b.family));
    return { fonts, status: 'loaded' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err || '');
    const denied =
      /denied|notallowed|permission|security/i.test(msg) ||
      (err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'SecurityError'));
    return {
      fonts: [],
      status: denied ? 'denied' : 'unsupported',
      error: denied
        ? 'Izin akses font komputer lokal ditolak oleh browser atau kebijakan keamanan.'
        : msg || 'Gagal membaca font lokal komputer.',
    };
  }
}

const pendingFontLoads = new Map<string, Promise<boolean>>();

async function tryFetchGoogleFontTtf(
  family: string,
  weight: number,
  style: 'normal' | 'italic'
): Promise<boolean> {
  if (typeof fetch !== 'function' || typeof window === 'undefined') return false;
  try {
    const url = `/api/fonts/ttf?family=${encodeURIComponent(family)}&weight=${weight}&style=${style}`;
    const res = await fetch(url);
    if (!res.ok) return false;
    const buf = await res.arrayBuffer();
    if (!buf || buf.byteLength < 256) return false;
    const parsed = opentype.parse(buf);
    if (!parsed || !parsed.glyphs || parsed.glyphs.length === 0) return false;
    storeRegisteredFont(family, parsed, weight, style);
    return true;
  } catch {
    return false;
  }
}

export async function ensureLocalOpenTypeFontLoaded(
  family: string,
  weight: string | number = '400',
  style: 'normal' | 'italic' = 'normal'
): Promise<boolean> {
  const clean = family.trim();
  if (!clean) return false;
  const key = clean.toLowerCase();
  const targetWeight = normalizeFontWeightNum(weight);
  const targetStyle = normalizeFontStyleVal(style);
  const variantK = fontVariantKey(key, targetWeight, targetStyle);

  const existing = registeredOpenTypeFonts.get(variantK);
  if (existing) return true;

  const inflight = pendingFontLoads.get(variantK);
  if (inflight) return inflight;

  const task = (async (): Promise<boolean> => {
    const isGoogleFont = DEFAULT_FONT_LIBRARY.some(
      (f) => f.family.toLowerCase() === key && Boolean(f.googleUrl)
    );

    // 1. Prefer Google Fonts proxy first for curated Google Fonts so exact weight/italic matches SVG preview
    let triedGoogleProxy = false;
    if (isGoogleFont) {
      triedGoogleProxy = true;
      if (await tryFetchGoogleFontTtf(clean, targetWeight, targetStyle)) {
        return true;
      }
    }

    // 2. Check Browser Local Font Access API blobs (auto-populate silently if permission already granted)
    if (
      localFontBlobLoaders.size === 0 &&
      typeof window !== 'undefined' &&
      (await checkLocalFontsPermission()) === 'granted'
    ) {
      await loadBrowserLocalFonts();
    }

    const blobLoader =
      localFontBlobLoaders.get(variantK) ??
      localFontBlobLoaders.get(fontVariantKey(key, 400, targetStyle)) ??
      localFontBlobLoaders.get(key);
    if (blobLoader) {
      try {
        const blob = await blobLoader();
        const buf = await blob.arrayBuffer();
        const parsed = opentype.parse(buf);
        storeRegisteredFont(clean, parsed, targetWeight, targetStyle);
        return true;
      } catch {
        // fall through to Electron IPC / Google Fonts proxy
      }
    }

    // 3. Electron Desktop local OS fonts
    if (typeof window !== 'undefined' && window.vektorDesktop?.readSystemFont) {
      try {
        const res = await window.vektorDesktop.readSystemFont(clean);
        if (res?.base64) {
          const parsed = registerOpenTypeFontFromBase64(clean, res.base64, targetWeight, targetStyle);
          if (parsed) return true;
        }
      } catch {
        // ignore
      }
    }

    // 4. Google Fonts proxy fallback for custom or uncached web fonts
    if (!triedGoogleProxy) {
      if (await tryFetchGoogleFontTtf(clean, targetWeight, targetStyle)) {
        return true;
      }
    }

    return registeredOpenTypeFonts.has(variantK) || registeredOpenTypeFonts.has(key);
  })();

  pendingFontLoads.set(variantK, task);
  try {
    return await task;
  } finally {
    pendingFontLoads.delete(variantK);
  }
}

export async function ensureOpenTypeFontsLoadedForObjects(
  objects: VectorObject[],
  targetIds?: string[]
): Promise<number> {
  const targetSet = targetIds && targetIds.length > 0 ? new Set(targetIds) : null;
  const uniqueSpecs = new Map<string, { family: string; weight: string; style: 'normal' | 'italic' }>();
  for (const obj of objects) {
    if (obj.type !== 'text') continue;
    if (targetSet && !targetSet.has(obj.id)) continue;
    const fam = obj.fontFamily?.trim();
    if (!fam) continue;
    const w = obj.fontWeight || '400';
    const st = obj.fontStyle ?? 'normal';
    const k = fontVariantKey(fam, w, st);
    if (!uniqueSpecs.has(k)) {
      uniqueSpecs.set(k, { family: fam, weight: w, style: st });
    }
  }
  if (uniqueSpecs.size === 0) return 0;
  const results = await Promise.all(
    Array.from(uniqueSpecs.values()).map((spec) =>
      ensureLocalOpenTypeFontLoaded(spec.family, spec.weight, spec.style)
    )
  );
  return results.filter(Boolean).length;
}

export function applyOpenTypeCase(
  text: string,
  openTypeCase: VectorText['openTypeCase'] = 'normal'
): string {
  if (openTypeCase === 'uppercase') return text.toUpperCase();
  if (openTypeCase === 'lowercase') return text.toLowerCase();
  return text;
}

export function hasUnderlineDecoration(obj: VectorText): boolean {
  return obj.textDecoration === 'underline' || obj.textDecoration === 'underline line-through';
}

export function hasStrikethroughDecoration(obj: VectorText): boolean {
  return (
    Boolean(obj.strikethrough) ||
    obj.textDecoration === 'line-through' ||
    obj.textDecoration === 'underline line-through'
  );
}

export function getEffectiveTextDecoration(obj: VectorText): string {
  const u = hasUnderlineDecoration(obj);
  const s = hasStrikethroughDecoration(obj);
  if (u && s) return 'underline line-through';
  if (u) return 'underline';
  if (s) return 'line-through';
  return 'none';
}

export function measureCharAdvance(ch: string, obj: VectorText): number {
  const sx = Math.max(0.25, (obj.scaleX ?? 100) / 100);
  const isSmallCaps = obj.openTypeCase === 'small-caps';
  const otEntry = getRegisteredOpenTypeFontEntry(
    obj.fontFamily,
    obj.fontWeight,
    obj.fontStyle ?? 'normal'
  );
  const hasBoldFace = Boolean(otEntry && otEntry.weight >= 600);
  const weightFactor = normalizeFontWeightNum(obj.fontWeight) >= 700 && !hasBoldFace ? 1.05 : 1;
  if (otEntry) {
    const chMeasured = isSmallCaps && ch >= 'a' && ch <= 'z' ? ch.toUpperCase() : ch;
    const scaleFactor = isSmallCaps && ch >= 'a' && ch <= 'z' ? 0.74 : 1;
    const adv = otEntry.font.getAdvanceWidth(chMeasured, obj.fontSize * scaleFactor);
    if (Number.isFinite(adv) && adv > 0) {
      return adv * sx * weightFactor + ((obj.letterSpacing ?? 0) + (obj.kerning ?? 0)) * sx;
    }
  }
  const fallbackWidthRatio = 0.84;
  const base =
    obj.openTypeTabularNums && ch >= '0' && ch <= '9'
      ? 0.62
      : getGlyphAdvanceRatio(ch, isSmallCaps) * fallbackWidthRatio;
  return (
    obj.fontSize * base * sx * weightFactor +
    ((obj.letterSpacing ?? 0) + (obj.kerning ?? 0)) * sx
  );
}

function measurePairKerningPx(
  otFont: opentype.Font | undefined,
  prevChar: string | null,
  currChar: string,
  obj: VectorText,
  weightFactor: number
): number {
  if (!otFont || !prevChar || !currChar || otFont.unitsPerEm <= 0) return 0;
  const isSmallCaps = obj.openTypeCase === 'small-caps';
  const prevCh = isSmallCaps && prevChar >= 'a' && prevChar <= 'z' ? prevChar.toUpperCase() : prevChar;
  const currCh = isSmallCaps && currChar >= 'a' && currChar <= 'z' ? currChar.toUpperCase() : currChar;
  const prevScale = isSmallCaps && prevChar >= 'a' && prevChar <= 'z' ? 0.74 : 1;
  const currScale = isSmallCaps && currChar >= 'a' && currChar <= 'z' ? 0.74 : 1;
  const g1 = otFont.charToGlyph(prevCh);
  const g2 = otFont.charToGlyph(currCh);
  const kernUnits = otFont.getKerningValue(g1, g2);
  if (!kernUnits) return 0;
  const sx = Math.max(0.25, (obj.scaleX ?? 100) / 100);
  return (
    (kernUnits / otFont.unitsPerEm) *
    obj.fontSize *
    Math.min(prevScale, currScale) *
    sx *
    weightFactor
  );
}

export function measureStringAdvance(str: string, obj: VectorText): number {
  if (!str) return 0;
  const sx = Math.max(0.25, (obj.scaleX ?? 100) / 100);
  const otEntry = getRegisteredOpenTypeFontEntry(
    obj.fontFamily,
    obj.fontWeight,
    obj.fontStyle ?? 'normal'
  );
  const hasBoldFace = Boolean(otEntry && otEntry.weight >= 600);
  const weightFactor = normalizeFontWeightNum(obj.fontWeight) >= 700 && !hasBoldFace ? 1.05 : 1;
  let total = 0;
  const chars = Array.from(str);
  for (let i = 0; i < chars.length; i++) {
    if (i > 0 && otEntry) {
      total += measurePairKerningPx(otEntry.font, chars[i - 1], chars[i], obj, weightFactor);
    }
    total += measureCharAdvance(chars[i], obj);
  }
  return Math.max(0, total - ((obj.letterSpacing ?? 0) + (obj.kerning ?? 0)) * sx);
}

setTextWidthMeasurer((line, obj) =>
  measureStringAdvance(applyOpenTypeCase(line, obj.openTypeCase), obj)
);

export interface WrappedAreaLine {
  text: string;
  isParaStart: boolean;
  isParaEnd: boolean;
  indentX: number;
  yOffset: number;
  lineWidth: number;
}

export function wrapAreaTextLines(obj: VectorText): {
  lines: WrappedAreaLine[];
  totalHeight: number;
} {
  const boxW = Math.max(40, obj.boxWidth ?? 260);
  const lh = obj.fontSize * (obj.lineHeight ?? 1.25);
  const paraSpacing = obj.paragraphSpacing ?? 0;
  const firstIndent = obj.firstLineIndent ?? 0;
  const transformed = applyOpenTypeCase(obj.text, obj.openTypeCase);
  const rawParagraphs = transformed.split('\n');

  const lines: WrappedAreaLine[] = [];
  let currentY = 0;

  rawParagraphs.forEach((para, pIdx) => {
    const words = para.split(/\s+/).filter((w) => w.length > 0);
    if (words.length === 0) {
      lines.push({
        text: '',
        isParaStart: true,
        isParaEnd: true,
        indentX: firstIndent,
        yOffset: round2(currentY),
        lineWidth: 0,
      });
      currentY += lh + paraSpacing;
      return;
    }

    let currentLine = '';
    let isFirstLineOfPara = true;
    const paraStartIdx = lines.length;

    const pushLine = (lineStr: string, isEnd: boolean) => {
      const indent = isFirstLineOfPara ? firstIndent : 0;
      lines.push({
        text: lineStr,
        isParaStart: isFirstLineOfPara,
        isParaEnd: isEnd,
        indentX: indent,
        yOffset: round2(currentY),
        lineWidth: round2(measureStringAdvance(lineStr, obj)),
      });
      isFirstLineOfPara = false;
      currentY += lh + (isEnd ? paraSpacing : 0);
    };

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      const indent = isFirstLineOfPara ? firstIndent : 0;
      const availW = Math.max(24, boxW - indent);
      const wWidth = measureStringAdvance(candidate, obj);
      if (wWidth <= availW || !currentLine) {
        if (measureStringAdvance(word, obj) > availW && !currentLine) {
          // Break overly long single word cleanly by character
          let chunk = '';
          for (const ch of Array.from(word)) {
            const nextChunk = chunk + ch;
            if (chunk && measureStringAdvance(nextChunk, obj) > availW) {
              pushLine(chunk, false);
              chunk = ch;
            } else {
              chunk = nextChunk;
            }
          }
          currentLine = chunk;
        } else {
          currentLine = candidate;
        }
      } else {
        pushLine(currentLine, false);
        currentLine = word;
      }
    }

    if (currentLine || lines.length === paraStartIdx) {
      pushLine(currentLine, true);
    } else if (lines.length > paraStartIdx) {
      lines[lines.length - 1].isParaEnd = true;
      currentY += paraSpacing;
    }

    if (pIdx === rawParagraphs.length - 1 && lines.length > 0) {
      // Remove trailing paragraph spacing after last paragraph
      currentY -= paraSpacing;
    }
  });

  return {
    lines,
    totalHeight: round2(Math.max(lh, currentY)),
  };
}

export interface PathTextGlyphPlacement {
  char: string;
  x: number;
  y: number;
  angleDeg: number;
  advance: number;
  scaleFactor: number;
}

export function computePathTextGlyphPlacements(obj: VectorText): {
  glyphs: PathTextGlyphPlacement[];
  pathLength: number;
} {
  const pts = obj.pathPoints ?? [];
  if (pts.length < 2) return { glyphs: [], pathLength: 0 };

  const spine = samplePathWithArcLength(pts, Boolean(obj.pathClosed), 36);
  if (spine.length < 2) return { glyphs: [], pathLength: 0 };
  const cumLengths: number[] = [0];
  for (let i = 1; i < spine.length; i++) {
    cumLengths.push(
      cumLengths[i - 1] + Math.hypot(spine[i].x - spine[i - 1].x, spine[i].y - spine[i - 1].y)
    );
  }
  const totalLen = cumLengths[cumLengths.length - 1];
  if (totalLen <= 0.1) return { glyphs: [], pathLength: 0 };

  const sampleAtArc = (arcLen: number) => {
    const wrapped = obj.pathClosed
      ? ((arcLen % totalLen) + totalLen) % totalLen
      : clamp(arcLen, 0, totalLen);

    let lo = 0;
    let hi = spine.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (cumLengths[mid] <= wrapped) lo = mid;
      else hi = mid;
    }
    const a = spine[lo];
    const b = spine[hi];
    const span = Math.max(0.0001, cumLengths[hi] - cumLengths[lo]);
    const t = clamp((wrapped - cumLengths[lo]) / span, 0, 1);
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    const tx = a.tx + (b.tx - a.tx) * t;
    const ty = a.ty + (b.ty - a.ty) * t;
    const tLen = Math.hypot(tx, ty) || 1;
    const utx = tx / tLen;
    const uty = ty / tLen;
    const nx = -uty;
    const ny = utx;
    return { x, y, tx: utx, ty: uty, nx, ny };
  };

  const transformedText = applyOpenTypeCase(obj.text, obj.openTypeCase).replace(/\n/g, ' ');
  const chars = Array.from(transformedText);
  if (chars.length === 0) return { glyphs: [], pathLength: totalLen };

  const totalTextW = measureStringAdvance(transformedText, obj);
  const startOffsetFrac = clamp((obj.pathStartOffset ?? 0) / 100, 0, 1);
  let startDist = startOffsetFrac * totalLen;
  const isClosedCenter = Boolean(obj.pathClosed) && obj.textAlign === 'center';

  if (obj.textAlign === 'center') {
    if (isClosedCenter) {
      startDist = startOffsetFrac * totalLen;
    } else {
      startDist = startOffsetFrac * totalLen + Math.max(0, (totalLen * (1 - startOffsetFrac) - totalTextW) / 2);
    }
  } else if (obj.textAlign === 'right') {
    startDist = obj.pathClosed
      ? startOffsetFrac * totalLen - totalTextW
      : Math.max(0, totalLen - totalTextW - startOffsetFrac * 10);
  }

  let alignNormalShift = 0;
  if (obj.pathAlign === 'center') alignNormalShift = obj.fontSize * 0.34;
  else if (obj.pathAlign === 'ascender') alignNormalShift = obj.fontSize * 0.78;
  else if (obj.pathAlign === 'descender') alignNormalShift = -obj.fontSize * 0.22;

  const baselineShift = obj.baselineShift ?? 0;
  const normalOffset = alignNormalShift - baselineShift;

  const glyphs: PathTextGlyphPlacement[] = [];
  let cursorDist = startDist;

  for (const ch of chars) {
    const adv = measureCharAdvance(ch, obj);
    let centerArc: number;
    if (isClosedCenter) {
      const relDist = cursorDist - startDist;
      centerArc = obj.pathFlip
        ? startDist + totalTextW / 2 - (relDist + adv * 0.45)
        : startDist - totalTextW / 2 + (relDist + adv * 0.45);
    } else {
      centerArc = obj.pathFlip ? totalLen - (cursorDist + adv * 0.45) : cursorDist + adv * 0.45;
    }
    if (!obj.pathClosed && (centerArc < -obj.fontSize * 0.5 || centerArc > totalLen + obj.fontSize * 0.5)) {
      cursorDist += adv;
      continue;
    }

    const sample = sampleAtArc(centerArc);
    const dirSign = obj.pathFlip ? -1 : 1;
    const tx = sample.tx * dirSign;
    const ty = sample.ty * dirSign;
    const nx = -ty;
    const ny = tx;

    const angleDeg = round2((Math.atan2(ty, tx) * 180) / Math.PI);
    const gx = round2(sample.x + nx * normalOffset);
    const gy = round2(sample.y + ny * normalOffset);
    const isSmallCapLower = obj.openTypeCase === 'small-caps' && ch >= 'a' && ch <= 'z';

    glyphs.push({
      char: isSmallCapLower ? ch.toUpperCase() : ch,
      x: gx,
      y: gy,
      angleDeg,
      advance: adv,
      scaleFactor: isSmallCapLower ? 0.74 : 1,
    });

    cursorDist += adv;
  }

  return { glyphs, pathLength: round2(totalLen) };
}

function rotatePtAround(x: number, y: number, cx: number, cy: number, deg: number) {
  if (!deg) return { x, y };
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: round2(cx + (x - cx) * cos - (y - cy) * sin),
    y: round2(cy + (x - cx) * sin + (y - cy) * cos),
  };
}

export function createTextOnPathFromObject(
  sourceObj: VectorObject,
  initialText = 'Teks Mengikuti Kurva Path',
  style?: {
    fill?: string | null;
    fontFamily?: string;
    fontSize?: number;
    fontWeight?: string;
    fontStyle?: 'normal' | 'italic';
    textAlign?: VectorText['textAlign'];
  }
): VectorText | null {
  if (sourceObj.type === 'text') return null;
  const pathObj = convertObjectToPath(sourceObj);
  if (pathObj.points.length < 2) return null;

  const b = getObjectBounds(sourceObj);
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  const bakedPoints: AnchorPoint[] = pathObj.points.map((pt) => {
    const rp = rotatePtAround(pt.x, pt.y, cx, cy, sourceObj.rotation);
    const rotVec = (v?: { dx: number; dy: number }) => {
      if (!v || !sourceObj.rotation) return v;
      const r = rotatePtAround(v.dx, v.dy, 0, 0, sourceObj.rotation);
      return { dx: r.x, dy: r.y };
    };
    return {
      ...pt,
      x: rp.x,
      y: rp.y,
      handleIn: rotVec(pt.handleIn),
      handleOut: rotVec(pt.handleOut),
    };
  });

  return {
    id: uid('tpath'),
    type: 'text',
    typeMode: 'onPath',
    name: `Teks di Path (${sourceObj.name})`,
    x: bakedPoints[0].x,
    y: bakedPoints[0].y,
    text: initialText,
    fontSize: style?.fontSize ?? 22,
    fontFamily: style?.fontFamily ?? 'Plus Jakarta Sans',
    fontWeight: style?.fontWeight ?? '600',
    fontStyle: style?.fontStyle ?? 'normal',
    letterSpacing: 1,
    lineHeight: 1.25,
    textAlign: style?.textAlign ?? 'left',
    textDecoration: 'none',
    openTypeCase: 'normal',
    scaleX: 100,
    scaleY: 100,
    baselineShift: 0,
    kerning: 0,
    pathPoints: bakedPoints,
    pathClosed: pathObj.closed,
    pathStartOffset: 0,
    pathFlip: false,
    pathAlign: 'baseline',
    showPathStroke: true,
    fill: style?.fill ?? '#111827',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: sourceObj.layerId,
    groupId: null,
  };
}

/**
 * Convert Text to Outlines (Ctrl+Shift+O):
 * Turns any VectorText (Point Type, Area Type, Vertical Text, or Type on Path)
 * into editable compound VectorPath glyphs with inner counter holes preserved.
 */
export function convertTextToOutlines(obj: VectorText, allObjects?: VectorObject[]): VectorPath[] {
  const mode = obj.typeMode ?? 'point';
  const sx = Math.max(0.25, (obj.scaleX ?? 100) / 100);
  const sy = Math.max(0.25, (obj.scaleY ?? 100) / 100);
  const isSmallCaps = obj.openTypeCase === 'small-caps';
  const bShift = obj.baselineShift ?? 0;
  const outlineGroupId = uid('outlines');
  const otEntry = getRegisteredOpenTypeFontEntry(
    obj.fontFamily,
    obj.fontWeight,
    obj.fontStyle ?? 'normal'
  );
  const otFont = otEntry?.font;
  const hasExactItalicFace = Boolean(
    otEntry && (obj.fontStyle ?? 'normal') === 'italic' && otEntry.exactStyle
  );
  const italicSkew = (obj.fontStyle ?? 'normal') === 'italic' && !hasExactItalicFace ? -0.2 : 0;
  const hasBoldFace = Boolean(otEntry && otEntry.weight >= 600);
  const weightFactor = normalizeFontWeightNum(obj.fontWeight) >= 700 && !hasBoldFace ? 1.05 : 1;
  const effectiveText =
    mode === 'area' && allObjects ? getThreadedTextDisplayText(obj, allObjects) : obj.text;

  const glyphPaths: VectorPath[] = [];

  const emitGlyphAt = (
    ch: string,
    baselineX: number,
    baselineY: number,
    angleDeg = 0,
    charScale = 1
  ) => {
    if (otFont && ch.trim().length > 0) {
      const chToUse = isSmallCaps && ch >= 'a' && ch <= 'z' ? ch.toUpperCase() : ch;
      const smallScale = isSmallCaps && ch >= 'a' && ch <= 'z' ? 0.74 : 1;
      const otPath = otFont.getPath(
        chToUse,
        0,
        0,
        obj.fontSize * charScale * smallScale
      );
      const d = otPath.toPathData(2);
      const contours = parseSvgPathDataToContours(d);
      if (contours.length > 0) {
        const transformPt = (p: AnchorPoint): AnchorPoint => {
          const lx = p.x * sx * weightFactor + -p.y * italicSkew;
          const ly = p.y * sy;
          const wx = baselineX + lx;
          const wy = baselineY - bShift * sy + ly;
          const rotVec = (v?: { dx: number; dy: number }) => {
            if (!v) return undefined;
            const vx = v.dx * sx * weightFactor + -v.dy * italicSkew;
            const vy = v.dy * sy;
            if (!angleDeg) return { dx: round2(vx), dy: round2(vy) };
            const r = rotatePtAround(vx, vy, 0, 0, angleDeg);
            return { dx: r.x, dy: r.y };
          };
          const finalPos = angleDeg
            ? rotatePtAround(wx, wy, baselineX, baselineY, angleDeg)
            : { x: round2(wx), y: round2(wy) };
          return {
            x: finalPos.x,
            y: finalPos.y,
            smooth: p.smooth,
            handleIn: rotVec(p.handleIn),
            handleOut: rotVec(p.handleOut),
          };
        };

        const transformedContours = contours.map((ring) => ring.map(transformPt));
        // Classify holes via even-odd nesting containment
        const outers: { ring: AnchorPoint[]; holes: AnchorPoint[][] }[] = [];
        const sorted = transformedContours
          .map((ring) => ({ ring, absArea: Math.abs(contourSignedArea(ring)) }))
          .sort((a, b) => b.absArea - a.absArea);

        for (const item of sorted) {
          let depth = 0;
          let parentOuterIdx = -1;
          for (let oi = 0; oi < outers.length; oi++) {
            if (pointInsideContour(item.ring[0], outers[oi].ring)) {
              depth += 1;
              parentOuterIdx = oi;
            }
          }
          if (depth % 2 === 1 && parentOuterIdx >= 0) {
            outers[parentOuterIdx].holes.push(item.ring);
          } else {
            outers.push({ ring: item.ring, holes: [] });
          }
        }

        for (const entry of outers) {
          glyphPaths.push({
            id: uid('glyph'),
            type: 'path',
            name: `${ch} (Outline)`,
            points: entry.ring,
            holes: entry.holes.length > 0 ? entry.holes : undefined,
            fillRule: entry.holes.length > 0 ? 'evenodd' : undefined,
            closed: true,
            fill: obj.fill ?? '#111827',
            gradient: obj.gradient ?? null,
            stroke: obj.stroke,
            strokeWidth: obj.strokeWidth,
            strokeDash: obj.strokeDash,
            strokeCap: obj.strokeCap,
            strokeJoin: obj.strokeJoin,
            blendMode: obj.blendMode,
            effects: obj.effects,
            opacity: obj.opacity,
            rotation: 0,
            visible: obj.visible,
            locked: obj.locked,
            layerId: obj.layerId,
            groupId: outlineGroupId,
          });
        }
        return;
      }
    }

    const { def, scale } = getGlyphDefinition(ch, isSmallCaps);
    if (def.outer.length === 0) return;

    const effScale = charScale * scale;
    const glyphW = obj.fontSize * 0.84 * sx * effScale;
    const glyphH = obj.fontSize * 0.727 * sy * effScale;
    const originY = baselineY - bShift * sy - glyphH;

    const mapPoint = (nx: number, ny: number): AnchorPoint => {
      const localX = nx * glyphW + (1 - ny) * glyphH * italicSkew;
      const localY = ny * glyphH;
      const wx = baselineX + localX;
      const wy = originY + localY;
      if (!angleDeg) return { x: round2(wx), y: round2(wy) };
      const r = rotatePtAround(wx, wy, baselineX, baselineY, angleDeg);
      return { x: r.x, y: r.y };
    };

    const outerRings = def.outer.map((ring) => ring.map(([nx, ny]) => mapPoint(nx, ny)));
    const holeRings = (def.holes ?? []).map((ring) => ring.map(([nx, ny]) => mapPoint(nx, ny)));

    outerRings.forEach((outerPts, subIdx) => {
      if (outerPts.length < 3) return;
      const attachedHoles = subIdx === 0 && holeRings.length > 0 ? holeRings : undefined;
      glyphPaths.push({
        id: uid('glyph'),
        type: 'path',
        name: `${ch} (Outline)`,
        points: outerPts,
        holes: attachedHoles,
        fillRule: attachedHoles ? 'evenodd' : undefined,
        closed: true,
        fill: obj.fill ?? '#111827',
        gradient: obj.gradient ?? null,
        stroke: obj.stroke,
        strokeWidth: obj.strokeWidth,
        strokeDash: obj.strokeDash,
        strokeCap: obj.strokeCap,
        strokeJoin: obj.strokeJoin,
        blendMode: obj.blendMode,
        effects: obj.effects,
        opacity: obj.opacity,
        rotation: 0,
        visible: obj.visible,
        locked: obj.locked,
        layerId: obj.layerId,
        groupId: outlineGroupId,
      });
    });
  };

  const emitDecorationBar = (x1: number, y: number, width: number, thickness: number, label: string) => {
    if (width <= 1) return;
    glyphPaths.push({
      id: uid('tbar'),
      type: 'path',
      name: `${label} (Outline)`,
      points: [
        { x: round2(x1), y: round2(y) },
        { x: round2(x1 + width), y: round2(y) },
        { x: round2(x1 + width), y: round2(y + thickness) },
        { x: round2(x1), y: round2(y + thickness) },
      ],
      closed: true,
      fill: obj.fill ?? '#111827',
      gradient: obj.gradient ?? null,
      stroke: null,
      strokeWidth: 0,
      opacity: obj.opacity,
      rotation: 0,
      visible: obj.visible,
      locked: obj.locked,
      layerId: obj.layerId,
      groupId: outlineGroupId,
    });
  };

  if (mode === 'onPath' && obj.pathPoints && obj.pathPoints.length >= 2) {
    const { glyphs } = computePathTextGlyphPlacements(obj);
    const trackingOffset = ((obj.letterSpacing ?? 0) + (obj.kerning ?? 0)) * sx;
    for (const gp of glyphs) {
      const glyphAdv = otFont
        ? otFont.getAdvanceWidth(gp.char, obj.fontSize * gp.scaleFactor) * sx * weightFactor
        : Math.max(0, gp.advance - trackingOffset);
      const halfW = (glyphAdv > 0 ? glyphAdv : gp.advance) * 0.5;
      const rad = (gp.angleDeg * Math.PI) / 180;
      const bx = gp.x - Math.cos(rad) * halfW;
      const by = gp.y - Math.sin(rad) * halfW;
      emitGlyphAt(gp.char, bx, by, gp.angleDeg, gp.scaleFactor);
    }
  } else if (obj.verticalText) {
    const transformed = applyOpenTypeCase(obj.text, obj.openTypeCase).replace(/\n/g, ' ');
    const chars = Array.from(transformed);
    const stepY = obj.fontSize * (obj.lineHeight ?? 1.2) * sy;
    chars.forEach((ch, idx) => {
      emitGlyphAt(ch, obj.x, obj.y + idx * stepY, 0, 1);
    });
  } else if (mode === 'area') {
    const boxW = Math.max(40, obj.boxWidth ?? 260);
    const { lines } = wrapAreaTextLines({ ...obj, text: effectiveText });
    const underlineOn = hasUnderlineDecoration(obj);
    const strikeOn = hasStrikethroughDecoration(obj);

    for (const ln of lines) {
      let startX = obj.x + ln.indentX;
      if (obj.textAlign === 'center') {
        startX = obj.x + Math.max(0, (boxW - ln.lineWidth) / 2);
      } else if (obj.textAlign === 'right') {
        startX = obj.x + Math.max(0, boxW - ln.lineWidth);
      }

      const baselineY = obj.y + (obj.fontSize * 0.92 + ln.yOffset) * sy;
      let cursorX = startX;

      if (obj.textAlign === 'justify' && !ln.isParaEnd && ln.text.includes(' ')) {
        const words = ln.text.split(' ');
        const wordsW = words.reduce((acc, w) => acc + measureStringAdvance(w, obj), 0);
        const gaps = Math.max(1, words.length - 1);
        const spaceGap = Math.max(obj.fontSize * 0.25, (boxW - ln.indentX - wordsW) / gaps);
        for (let wi = 0; wi < words.length; wi++) {
          const wChars = Array.from(words[wi]);
          for (let ci = 0; ci < wChars.length; ci++) {
            const ch = wChars[ci];
            if (ci > 0 && otFont) {
              cursorX += measurePairKerningPx(otFont, wChars[ci - 1], ch, obj, weightFactor);
            }
            emitGlyphAt(ch, cursorX, baselineY, 0, 1);
            cursorX += measureCharAdvance(ch, obj);
          }
          if (wi < words.length - 1) cursorX += spaceGap;
        }
      } else {
        const lChars = Array.from(ln.text);
        for (let ci = 0; ci < lChars.length; ci++) {
          const ch = lChars[ci];
          if (ci > 0 && otFont) {
            cursorX += measurePairKerningPx(otFont, lChars[ci - 1], ch, obj, weightFactor);
          }
          emitGlyphAt(ch, cursorX, baselineY, 0, 1);
          cursorX += measureCharAdvance(ch, obj);
        }
      }

      if (underlineOn) {
        emitDecorationBar(startX, baselineY - bShift * sy + obj.fontSize * 0.12 * sy, ln.lineWidth, Math.max(1.5, obj.fontSize * 0.07 * sy), 'Underline');
      }
      if (strikeOn) {
        emitDecorationBar(startX, baselineY - bShift * sy - obj.fontSize * 0.34 * sy, ln.lineWidth, Math.max(1.5, obj.fontSize * 0.07 * sy), 'Strikethrough');
      }
    }
  } else {
    // Point Type
    const transformed = applyOpenTypeCase(obj.text, obj.openTypeCase);
    const lines = transformed.split('\n');
    const lh = obj.fontSize * (obj.lineHeight ?? 1.25);
    const underlineOn = hasUnderlineDecoration(obj);
    const strikeOn = hasStrikethroughDecoration(obj);

    lines.forEach((ln, idx) => {
      const lineW = measureStringAdvance(ln, obj);
      let startX = obj.x;
      if (obj.textAlign === 'center') startX = obj.x - lineW / 2;
      else if (obj.textAlign === 'right') startX = obj.x - lineW;
      const baselineY = obj.y + idx * lh * sy;
      let cursorX = startX;
      const chars = Array.from(ln);
      for (let ci = 0; ci < chars.length; ci++) {
        const ch = chars[ci];
        if (ci > 0 && otFont) {
          cursorX += measurePairKerningPx(otFont, chars[ci - 1], ch, obj, weightFactor);
        }
        emitGlyphAt(ch, cursorX, baselineY, 0, 1);
        cursorX += measureCharAdvance(ch, obj);
      }
      if (underlineOn) {
        emitDecorationBar(startX, baselineY - bShift * sy + obj.fontSize * 0.12 * sy, lineW, Math.max(1.5, obj.fontSize * 0.07 * sy), 'Underline');
      }
      if (strikeOn) {
        emitDecorationBar(startX, baselineY - bShift * sy - obj.fontSize * 0.34 * sy, lineW, Math.max(1.5, obj.fontSize * 0.07 * sy), 'Strikethrough');
      }
    });
  }

  // Apply object rotation around overall bounds center if rotated
  if (obj.rotation && glyphPaths.length > 0) {
    const b = getObjectBounds(obj);
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    return glyphPaths.map((gp) => ({
      ...gp,
      points: gp.points.map((p) => {
        const rp = rotatePtAround(p.x, p.y, cx, cy, obj.rotation);
        return { ...p, x: rp.x, y: rp.y };
      }),
      holes: gp.holes?.map((ring) =>
        ring.map((p) => {
          const rp = rotatePtAround(p.x, p.y, cx, cy, obj.rotation);
          return { ...p, x: rp.x, y: rp.y };
        })
      ),
    }));
  }

  // Fallback empty box if text was whitespace only
  if (glyphPaths.length === 0) {
    const b = getObjectBounds(obj);
    return [
      {
        id: uid('glyph'),
        type: 'path',
        name: `${obj.name} (Outline)`,
        points: [
          { x: b.x, y: b.y },
          { x: b.x + b.width, y: b.y },
          { x: b.x + b.width, y: b.y + b.height },
          { x: b.x, y: b.y + b.height },
        ],
        closed: true,
        fill: obj.fill,
        stroke: obj.stroke,
        strokeWidth: obj.strokeWidth,
        opacity: obj.opacity,
        rotation: obj.rotation,
        visible: obj.visible,
        locked: obj.locked,
        layerId: obj.layerId,
        groupId: obj.groupId ?? null,
      },
    ];
  }

  return glyphPaths;
}

export interface FindReplaceOptions {
  matchCase?: boolean;
  wholeWord?: boolean;
  targetObjectIds?: string[];
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function countTextMatches(
  objects: VectorObject[],
  query: string,
  options: FindReplaceOptions = {}
): { totalMatches: number; matchedObjectIds: string[] } {
  if (!query) return { totalMatches: 0, matchedObjectIds: [] };
  const flags = options.matchCase ? 'g' : 'gi';
  const pattern = options.wholeWord ? `\\b${escapeRegExp(query)}\\b` : escapeRegExp(query);
  const re = new RegExp(pattern, flags);
  const targetSet = options.targetObjectIds ? new Set(options.targetObjectIds) : null;

  let totalMatches = 0;
  const matchedObjectIds: string[] = [];

  for (const obj of objects) {
    if (obj.type !== 'text') continue;
    if (targetSet && !targetSet.has(obj.id)) continue;
    const matches = obj.text.match(re);
    if (matches && matches.length > 0) {
      totalMatches += matches.length;
      matchedObjectIds.push(obj.id);
    }
  }

  return { totalMatches, matchedObjectIds };
}

export function findAndReplaceInObjects(
  objects: VectorObject[],
  query: string,
  replacement: string,
  options: FindReplaceOptions = {}
): { objects: VectorObject[]; replacedCount: number; modifiedIds: string[] } {
  if (!query) return { objects, replacedCount: 0, modifiedIds: [] };
  const flags = options.matchCase ? 'g' : 'gi';
  const pattern = options.wholeWord ? `\\b${escapeRegExp(query)}\\b` : escapeRegExp(query);
  const re = new RegExp(pattern, flags);
  const targetSet = options.targetObjectIds ? new Set(options.targetObjectIds) : null;

  let replacedCount = 0;
  const modifiedIds: string[] = [];

  const nextObjects = objects.map((obj) => {
    if (obj.type !== 'text') return obj;
    if (targetSet && !targetSet.has(obj.id)) return obj;
    const hits = obj.text.match(re);
    if (!hits || hits.length === 0) return obj;

    replacedCount += hits.length;
    modifiedIds.push(obj.id);
    const nextText = obj.text.replace(re, replacement);
    return {
      ...obj,
      text: nextText,
      name: nextText.split('\n')[0]?.slice(0, 24) || 'Teks',
    };
  });

  return {
    objects: modifiedIds.length > 0 ? nextObjects : objects,
    replacedCount,
    modifiedIds,
  };
}

// ============================================================================
// Text Threading (Overflow Text Flowing Across Linked Area Frames)
// ============================================================================

export interface ThreadedTextSlice {
  displayText: string;
  hasOverflow: boolean;
  chainIds: string[];
}

export function computeThreadedTextLayout(
  objects: VectorObject[]
): Map<string, ThreadedTextSlice> {
  const result = new Map<string, ThreadedTextSlice>();
  const areaMap = new Map<string, VectorText>();
  for (const obj of objects) {
    if (obj.type === 'text' && obj.typeMode === 'area') {
      areaMap.set(obj.id, obj);
    }
  }
  if (areaMap.size === 0) return result;

  const processed = new Set<string>();

  for (const frame of areaMap.values()) {
    const hasPrev = Boolean(frame.prevThreadId && areaMap.has(frame.prevThreadId));
    if (hasPrev) continue;

    if (!frame.nextThreadId || !areaMap.has(frame.nextThreadId)) {
      // Standalone Area Type frame: just compute overflow flag
      const lh = frame.fontSize * (frame.lineHeight ?? 1.25);
      const boxH = Math.max(lh, frame.boxHeight ?? 140);
      const { totalHeight } = wrapAreaTextLines(frame);
      result.set(frame.id, {
        displayText: frame.text,
        hasOverflow: totalHeight > boxH + 2,
        chainIds: [frame.id],
      });
      processed.add(frame.id);
      continue;
    }

    // Walk linked thread chain from head -> tail
    const chain: VectorText[] = [];
    const seen = new Set<string>();
    let cur: VectorText | undefined = frame;
    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id);
      chain.push(cur);
      cur = cur.nextThreadId ? areaMap.get(cur.nextThreadId) : undefined;
    }

    const chainIds = chain.map((c) => c.id);
    const combinedText =
      chain[0].text.trim().length > 0
        ? chain[0].text
        : chain.map((c) => c.text).filter((t) => t.trim().length > 0).join(' ');

    // Split into paragraphs/words tokens while preserving explicit line breaks
    const paragraphs = combinedText.split('\n');
    const tokensByPara = paragraphs.map((p) =>
      p.split(/\s+/).filter((w) => w.length > 0)
    );
    let pIdx = 0;
    let wIdx = 0;

    for (let fi = 0; fi < chain.length; fi++) {
      const targetFrame = chain[fi];
      const lh = Math.max(8, targetFrame.fontSize * (targetFrame.lineHeight ?? 1.25));
      const boxH = Math.max(lh, targetFrame.boxHeight ?? 140);
      const maxLines = Math.max(1, Math.floor(boxH / lh));
      const isLastFrame = fi === chain.length - 1;

      if (pIdx >= tokensByPara.length) {
        result.set(targetFrame.id, {
          displayText: '',
          hasOverflow: false,
          chainIds,
        });
        processed.add(targetFrame.id);
        continue;
      }

      // Greedily add words while wrapped line count stays within maxLines
      let acceptedText = '';
      let overflowed = false;

      while (pIdx < tokensByPara.length) {
        const paraWords = tokensByPara[pIdx];
        if (wIdx >= paraWords.length) {
          if (pIdx < tokensByPara.length - 1) {
            const candidateParaBreak = acceptedText + '\n';
            const { lines } = wrapAreaTextLines({ ...targetFrame, text: candidateParaBreak });
            if (lines.length <= maxLines) {
              acceptedText = candidateParaBreak;
            } else {
              overflowed = true;
              break;
            }
          }
          pIdx += 1;
          wIdx = 0;
          continue;
        }

        const word = paraWords[wIdx];
        const sep = acceptedText.length === 0 || acceptedText.endsWith('\n') ? '' : ' ';
        const candidate = acceptedText + sep + word;
        const { lines } = wrapAreaTextLines({ ...targetFrame, text: candidate });
        if (lines.length <= maxLines || acceptedText.length === 0) {
          acceptedText = candidate;
          wIdx += 1;
        } else {
          overflowed = true;
          break;
        }
      }

      const remainingWordsExist =
        pIdx < tokensByPara.length &&
        (pIdx < tokensByPara.length - 1 || wIdx < tokensByPara[pIdx].length);

      result.set(targetFrame.id, {
        displayText: acceptedText,
        hasOverflow: isLastFrame && (overflowed || remainingWordsExist),
        chainIds,
      });
      processed.add(targetFrame.id);
    }
  }

  return result;
}

export function getThreadedTextDisplayText(
  obj: VectorText,
  allObjects?: VectorObject[]
): string {
  if (!allObjects || obj.typeMode !== 'area' || (!obj.prevThreadId && !obj.nextThreadId)) {
    return obj.text;
  }
  const map = computeThreadedTextLayout(allObjects);
  return map.get(obj.id)?.displayText ?? obj.text;
}

export interface TextEditLineSpan {
  lineIdx: number;
  text: string;
  startIdx: number;
  endIdx: number;
  baselineY: number;
  startX: number;
  totalWidth: number;
  lineHeightPx: number;
}

export interface TextEditOverlayGeometry {
  lines: TextEditLineSpan[];
  caret: {
    x: number;
    topY: number;
    bottomY: number;
    lineIdx: number;
    col: number;
  };
  selectionRects: Array<{ x: number; y: number; width: number; height: number }>;
  baselineGuides: Array<{ x1: number; x2: number; y: number }>;
}

export type LinePrefixMeasurer = (lineIdx: number, lineText: string, col: number) => number;

function buildLineSpans(obj: VectorText, measurePrefix?: LinePrefixMeasurer): TextEditLineSpan[] {
  const lh = Math.max(8, obj.fontSize * (obj.lineHeight ?? 1.25));
  const bShift = obj.baselineShift ?? 0;
  const sx = Math.max(0.25, (obj.scaleX ?? 100) / 100);
  const measureCol = (lineIdx: number, lineText: string, col: number): number => {
    const safeCol = clamp(col, 0, lineText.length);
    if (safeCol === 0 || lineText.length === 0) return 0;
    if (measurePrefix) {
      const measured = measurePrefix(lineIdx, lineText, safeCol);
      if (Number.isFinite(measured) && measured >= 0) return measured;
    }
    return measureStringAdvance(lineText.slice(0, safeCol), obj);
  };

  if (obj.typeMode === 'area') {
    const boxW = Math.max(40, obj.boxWidth ?? 260);
    const { lines: wrapped } = wrapAreaTextLines(obj);
    const rawText = obj.text;
    const rawUpperOrLower = applyOpenTypeCase(rawText, obj.openTypeCase);
    const spans: TextEditLineSpan[] = [];
    let scanIdx = 0;

    for (let i = 0; i < wrapped.length; i++) {
      const ln = wrapped[i];
      const baselineY = round2(obj.y + obj.fontSize * 0.92 + ln.yOffset - bShift);
      let startIdx = scanIdx;
      let endIdx = scanIdx;

      if (ln.text.length === 0) {
        // Empty paragraph line; advance past single '\n' if present
        startIdx = clamp(scanIdx, 0, rawText.length);
        endIdx = startIdx;
        if (ln.isParaEnd && scanIdx < rawText.length && rawText[scanIdx] === '\n') {
          scanIdx += 1;
        }
      } else {
        while (scanIdx < rawText.length && (rawText[scanIdx] === ' ' || rawText[scanIdx] === '\t')) {
          scanIdx += 1;
        }
        startIdx = scanIdx;
        // Advance through rawText matching non-whitespace tokens of ln.text
        const words = ln.text.split(' ').filter(Boolean);
        let cursor = startIdx;
        for (let wi = 0; wi < words.length; wi++) {
          const w = words[wi];
          const found = rawUpperOrLower.indexOf(w, cursor);
          if (found !== -1) {
            cursor = found + w.length;
          } else {
            cursor = Math.min(rawText.length, cursor + w.length);
          }
        }
        endIdx = cursor;
        if (ln.isParaEnd) {
          // Include trailing spaces on the last line of paragraph before newline
          while (endIdx < rawText.length && (rawText[endIdx] === ' ' || rawText[endIdx] === '\t')) {
            endIdx += 1;
          }
          scanIdx = endIdx < rawText.length && rawText[endIdx] === '\n' ? endIdx + 1 : endIdx;
        } else {
          scanIdx = endIdx < rawText.length && rawText[endIdx] === ' ' ? endIdx + 1 : endIdx;
        }
      }

      const rawSlice = applyOpenTypeCase(rawText.slice(startIdx, endIdx), obj.openTypeCase);
      const displayLine = ln.isParaEnd && rawSlice.length > ln.text.length ? rawSlice : ln.text;
      const totalWidth = measureCol(i, displayLine, displayLine.length) * (measurePrefix ? 1 : 1);
      const startX =
        obj.textAlign === 'center'
          ? round2(obj.x + boxW / 2 - totalWidth / 2)
          : obj.textAlign === 'right'
          ? round2(obj.x + boxW - totalWidth)
          : round2(obj.x + ln.indentX);

      spans.push({
        lineIdx: i,
        text: displayLine,
        startIdx,
        endIdx,
        baselineY,
        startX,
        totalWidth: round2(totalWidth),
        lineHeightPx: lh,
      });
    }

    if (spans.length === 0) {
      spans.push({
        lineIdx: 0,
        text: '',
        startIdx: 0,
        endIdx: 0,
        baselineY: round2(obj.y + obj.fontSize * 0.92 - bShift),
        startX: obj.x,
        totalWidth: 0,
        lineHeightPx: lh,
      });
    }
    return spans;
  }

  // Point Type (or fallback)
  const rawLines = obj.text.split('\n');
  const spans: TextEditLineSpan[] = [];
  let offset = 0;
  for (let i = 0; i < rawLines.length; i++) {
    const rawLine = rawLines[i];
    const displayLine = applyOpenTypeCase(rawLine, obj.openTypeCase);
    const totalWidth = measureCol(i, displayLine, displayLine.length) * (measurePrefix ? sx : 1);
    const startX =
      obj.textAlign === 'center'
        ? round2(obj.x - totalWidth / 2)
        : obj.textAlign === 'right'
        ? round2(obj.x - totalWidth)
        : round2(obj.x);
    spans.push({
      lineIdx: i,
      text: displayLine,
      startIdx: offset,
      endIdx: offset + rawLine.length,
      baselineY: round2(obj.y - bShift + i * lh),
      startX,
      totalWidth: round2(totalWidth),
      lineHeightPx: lh,
    });
    offset += rawLine.length + 1;
  }
  return spans;
}

export function computeTextEditOverlayGeometry(
  obj: VectorText,
  selectionStart: number,
  selectionEnd: number,
  measurePrefix?: LinePrefixMeasurer
): TextEditOverlayGeometry {
  const spans = buildLineSpans(obj, measurePrefix);
  const textLen = obj.text.length;
  const caretOffset = clamp(selectionEnd, 0, textLen);
  const selA = clamp(Math.min(selectionStart, selectionEnd), 0, textLen);
  const selB = clamp(Math.max(selectionStart, selectionEnd), 0, textLen);
  const sx = Math.max(0.25, (obj.scaleX ?? 100) / 100);

  const measureColX = (span: TextEditLineSpan, col: number): number => {
    const safeCol = clamp(col, 0, span.text.length);
    if (safeCol === 0 || span.text.length === 0) return span.startX;
    const rawW = measurePrefix
      ? measurePrefix(span.lineIdx, span.text, safeCol) * sx
      : measureStringAdvance(span.text.slice(0, safeCol), obj);
    return round2(span.startX + Math.max(0, rawW));
  };

  let caretSpan = spans[spans.length - 1];
  for (const sp of spans) {
    if (caretOffset >= sp.startIdx && caretOffset <= sp.endIdx) {
      caretSpan = sp;
      break;
    }
  }
  const caretCol = clamp(caretOffset - caretSpan.startIdx, 0, caretSpan.text.length);
  const caretX = measureColX(caretSpan, caretCol);
  const caretTopY = round2(caretSpan.baselineY - obj.fontSize * 0.88);
  const caretBottomY = round2(caretSpan.baselineY + obj.fontSize * 0.22);

  const selectionRects: Array<{ x: number; y: number; width: number; height: number }> = [];
  if (selB > selA) {
    const rectH = round2(obj.fontSize * 1.12);
    for (const sp of spans) {
      if (selB < sp.startIdx || selA > sp.endIdx) continue;
      // If selection starts exactly at the newline after an earlier line with 0 overlap on this line
      if (selA === sp.endIdx && selB > sp.endIdx && sp.text.length === 0) {
        selectionRects.push({
          x: sp.startX,
          y: round2(sp.baselineY - obj.fontSize * 0.88),
          width: round2(Math.max(6, obj.fontSize * 0.35)),
          height: rectH,
        });
        continue;
      }
      const localA = clamp(selA - sp.startIdx, 0, sp.text.length);
      const localB = clamp(selB - sp.startIdx, 0, sp.text.length);
      if (localB > localA || (selB > sp.endIdx && localA === sp.text.length)) {
        const x1 = measureColX(sp, localA);
        const x2 = measureColX(sp, localB);
        const trailingStub = selB > sp.endIdx ? Math.max(5, obj.fontSize * 0.28) : 0;
        const w = Math.max(4, x2 - x1 + trailingStub);
        selectionRects.push({
          x: x1,
          y: round2(sp.baselineY - obj.fontSize * 0.88),
          width: round2(w),
          height: rectH,
        });
      }
    }
  }

  const baselineGuides =
    obj.typeMode === 'area' || obj.typeMode === 'onPath'
      ? []
      : spans.map((sp) => ({
          x1: sp.startX,
          x2: round2(Math.max(sp.startX + sp.totalWidth, sp.startX + obj.fontSize * 0.65)),
          y: round2(sp.baselineY + 1.5),
        }));

  return {
    lines: spans,
    caret: {
      x: caretX,
      topY: caretTopY,
      bottomY: caretBottomY,
      lineIdx: caretSpan.lineIdx,
      col: caretCol,
    },
    selectionRects,
    baselineGuides,
  };
}

export function hitTestTextCharIndex(
  obj: VectorText,
  artboardPt: { x: number; y: number },
  measurePrefix?: LinePrefixMeasurer
): number {
  // Un-rotate click point around bounding center if object is rotated
  let localPt = artboardPt;
  if (obj.rotation) {
    const b = getObjectBounds(obj);
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    const rad = (-obj.rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const dx = artboardPt.x - cx;
    const dy = artboardPt.y - cy;
    localPt = { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos };
  }

  const spans = buildLineSpans(obj, measurePrefix);
  if (spans.length === 0) return 0;

  let bestSpan = spans[0];
  let bestDy = Infinity;
  const visualCenterOffset = obj.fontSize * 0.35;
  for (const sp of spans) {
    const dy = Math.abs(localPt.y - (sp.baselineY - visualCenterOffset));
    if (dy < bestDy) {
      bestDy = dy;
      bestSpan = sp;
    }
  }

  const sx = Math.max(0.25, (obj.scaleX ?? 100) / 100);
  let bestCol = 0;
  let bestDx = Infinity;
  for (let c = 0; c <= bestSpan.text.length; c++) {
    const colX =
      c === 0 || bestSpan.text.length === 0
        ? bestSpan.startX
        : bestSpan.startX +
          (measurePrefix
            ? measurePrefix(bestSpan.lineIdx, bestSpan.text, c) * sx
            : measureStringAdvance(bestSpan.text.slice(0, c), obj));
    const dx = Math.abs(localPt.x - colX);
    if (dx < bestDx) {
      bestDx = dx;
      bestCol = c;
    }
  }
  return clamp(bestSpan.startIdx + bestCol, 0, obj.text.length);
}


