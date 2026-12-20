import {
  getMultiBounds,
  getObjectBounds,
  rotateObjectAroundPivot,
  round2,
  scaleObjectToBounds,
  uid,
} from './geometry.ts';
import type {
  BlendMode,
  VectorGroup,
  VectorImage,
  VectorObject,
  VectorRect,
  VectorText,
} from './types.ts';

export type MockupSide =
  | 'Depan'
  | 'Dada Kiri'
  | 'Dada Kanan'
  | 'Depan Bawah'
  | 'Depan Bawah Kiri'
  | 'Depan Bawah Kanan'
  | 'Belakang'
  | 'Belakang Bawah'
  | 'Belakang Bawah Kiri'
  | 'Belakang Bawah Kanan'
  | 'Lengan Kiri'
  | 'Lengan Kanan'
  | 'Label'
  | 'Celana Kiri'
  | 'Celana Kanan'
  | 'Celana Belakang'
  | 'Lainnya';

export type MockupSideCategory = 'front' | 'back' | 'sleeve_left' | 'sleeve_right' | 'label' | 'pants' | 'other';

export const MOCKUP_SIDE_GROUPS: Array<{
  groupLabel: string;
  sides: Array<{ side: MockupSide; label: string; defaultNote: string; defaultType: PrintMethodType }>;
}> = [
  {
    groupLabel: 'Atasan — Sisi Depan',
    sides: [
      { side: 'Depan', label: 'Depan', defaultNote: 'DEPAN STANDARD', defaultType: 'DTF A3' },
      { side: 'Dada Kiri', label: 'Dada Kiri', defaultNote: 'DADA KIRI', defaultType: 'DTF Logo (10cm)' },
      { side: 'Dada Kanan', label: 'Dada Kanan', defaultNote: 'DADA KANAN', defaultType: 'DTF Logo (10cm)' },
      { side: 'Depan Bawah', label: 'Depan Bawah', defaultNote: 'DEPAN BAWAH TENGAH', defaultType: 'DTF A4' },
      { side: 'Depan Bawah Kiri', label: 'Depan Bawah Kiri', defaultNote: 'DEPAN BAWAH KIRI', defaultType: 'DTF Logo (10cm)' },
      { side: 'Depan Bawah Kanan', label: 'Depan Bawah Kanan', defaultNote: 'DEPAN BAWAH KANAN', defaultType: 'DTF Logo (10cm)' },
    ],
  },
  {
    groupLabel: 'Atasan — Belakang & Label',
    sides: [
      { side: 'Belakang', label: 'Belakang', defaultNote: 'BELAKANG STANDARD', defaultType: 'DTF A3' },
      { side: 'Belakang Bawah', label: 'Belakang Bawah', defaultNote: 'BELAKANG BAWAH', defaultType: 'DTF A4' },
      { side: 'Belakang Bawah Kiri', label: 'Blkg Bawah Kiri', defaultNote: 'BELAKANG BAWAH KIRI', defaultType: 'DTF Logo (10cm)' },
      { side: 'Belakang Bawah Kanan', label: 'Blkg Bawah Kanan', defaultNote: 'BELAKANG BAWAH KANAN', defaultType: 'DTF Logo (10cm)' },
      { side: 'Label', label: 'Label Leher', defaultNote: 'LABEL LEHER', defaultType: 'DTF Logo (10cm)' },
    ],
  },
  {
    groupLabel: 'Lengan',
    sides: [
      { side: 'Lengan Kiri', label: 'Lengan Kiri', defaultNote: 'LENGAN KIRI', defaultType: 'DTF Logo (10cm)' },
      { side: 'Lengan Kanan', label: 'Lengan Kanan', defaultNote: 'LENGAN KANAN', defaultType: 'DTF Logo (10cm)' },
    ],
  },
  {
    groupLabel: 'Celana / Bawahan',
    sides: [
      { side: 'Celana Kiri', label: 'Celana Kiri', defaultNote: 'CELANA PAHA KIRI', defaultType: 'DTF Logo (10cm)' },
      { side: 'Celana Kanan', label: 'Celana Kanan', defaultNote: 'CELANA PAHA KANAN', defaultType: 'DTF Logo (10cm)' },
      { side: 'Celana Belakang', label: 'Celana Belakang', defaultNote: 'CELANA BELAKANG', defaultType: 'DTF Logo (10cm)' },
      { side: 'Lainnya', label: 'Sisi Lainnya', defaultNote: 'CUSTOM POSISI', defaultType: 'DTF A4' },
    ],
  },
];

export type PrintMethodType =
  | 'DTF A3'
  | 'DTF A4'
  | 'DTF Logo (10cm)'
  | 'DTF Meteran'
  | 'Polyflex'
  | 'DTG'
  | 'Sablon Plastisol';

export type ProofExportMode =
  | 'cititex_pair'
  | 'row_lineup'
  | 'multi_sheet'
  | 'mockup_only'
  | 'mockup_3d'
  | 'artwork_dark'
  | 'dtf_transparent';

export type MockupBlendMode = 'source-over' | 'multiply' | 'screen';

export type QuickPlacementPreset =
  | 'full_front'
  | 'left_chest'
  | 'right_chest'
  | 'front_bottom'
  | 'front_bottom_left'
  | 'front_bottom_right'
  | 'oversize'
  | 'back_upper'
  | 'back_bottom'
  | 'back_bottom_left'
  | 'back_bottom_right'
  | 'sleeve_left_arm'
  | 'sleeve_right_arm'
  | 'sleeve_center'
  | 'neck_label'
  | 'pants_left_thigh'
  | 'pants_right_thigh'
  | 'pants_back';

export interface MockupPlacement {
  /** Normalized horizontal center on mockup image (0..1) */
  centerX: number;
  /** Normalized vertical center on mockup image (0..1) */
  centerY: number;
  /** Normalized print width relative to mockup width (0.04..0.95) */
  widthRatio: number;
  /** Rotation in degrees (-45..45) */
  rotationDeg: number;
  /** Opacity 0.2..1 */
  opacity: number;
  /** Canvas blend mode for fabric realism */
  blendMode: MockupBlendMode;
}

export interface MockupTemplateItem {
  id: string;
  name: string;
  side: MockupSide;
  garmentColor: string;
  imageDataUrl: string;
  naturalWidth: number;
  naturalHeight: number;
  source: 'builtin' | 'local' | 'web';
  filePath?: string;
  sourceUrl?: string;
  cititexProductId?: number;
  defaultPlacement: MockupPlacement;
  createdAt: number;
}

export interface CititexProformaSpec {
  side: MockupSide;
  type: PrintMethodType;
  lebarCm: number;
  panjangCm: number;
  note: string;
  productName: string;
  includeSpecStrip: boolean;
  proofBgHex: string;
  /** True when customer supplies their own shirt/pants (jasa sablon saja / CMT) */
  customerOwnGarment?: boolean;
  /** Additional note for customer's own garment (e.g. "Kaos Cotton 24s Hitam Bawa Sendiri") */
  garmentNote?: string;
}

export type SlotArtworkSourceMode = 'selection' | 'artboard';

export interface CititexOrderSlot {
  id: string;
  templateId: string;
  placement: MockupPlacement;
  spec: CititexProformaSpec;
  sourceMode: SlotArtworkSourceMode;
  sourceObjectIds: string[];
  sourceArtboardId: string;
}

export interface RectBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CititexProofLayout {
  canvasWidth: number;
  canvasHeight: number;
  cardRadius: number;
  bgHex: string;
  leftCardRect: RectBox;
  leftImageRect: RectBox;
  rightProofZoneRect: RectBox;
  rightArtworkRect: RectBox;
  footerRect: RectBox | null;
}

export interface MultiSideSheetLayout {
  canvasWidth: number;
  canvasHeight: number;
  columns: number;
  headerRect: RectBox;
  cellRects: RectBox[];
}

export interface MultiSideRowColumnRects {
  columnRect: RectBox;
  mockupCardRect: RectBox;
  mockupImageZoneRect: RectBox;
  proofCardRect: RectBox | null;
  proofArtworkZoneRect: RectBox | null;
  captionRect: RectBox;
}

export interface MultiSideRowLayout {
  canvasWidth: number;
  canvasHeight: number;
  columns: number;
  headerRect: RectBox;
  columnsRects: MultiSideRowColumnRects[];
}

export const CITITEX_TYPE_PRESETS: Array<{
  type: PrintMethodType;
  maxWidthCm: number;
  maxHeightCm: number;
  defaultNote: string;
}> = [
  { type: 'DTF A3', maxWidthCm: 29, maxHeightCm: 40, defaultNote: 'DEPAN STANDARD' },
  { type: 'DTF A4', maxWidthCm: 20, maxHeightCm: 28, defaultNote: 'DEPAN A4' },
  { type: 'DTF Logo (10cm)', maxWidthCm: 10, maxHeightCm: 10, defaultNote: 'DADA KIRI' },
  { type: 'DTF Meteran', maxWidthCm: 35, maxHeightCm: 45, defaultNote: 'FULL CHEST' },
  { type: 'Polyflex', maxWidthCm: 28, maxHeightCm: 36, defaultNote: 'POLYFLEX' },
  { type: 'DTG', maxWidthCm: 32, maxHeightCm: 42, defaultNote: 'DTG PRINT' },
  { type: 'Sablon Plastisol', maxWidthCm: 30, maxHeightCm: 40, defaultNote: 'PLASTISOL' },
];

export const DEFAULT_CITITEX_URL = 'https://sys3.cititex.com/cititexbali/admin/';
const CITITEX_PREFS_STORAGE_KEY = 'naysoft_vecta_cititex_prefs_v1';
const CITITEX_CALIBRATION_STORAGE_KEY = 'naysoft_vecta_mockup_calibrations_v1';
const MOCKUP_DB_NAME = 'naysoft_vecta_mockups';
const MOCKUP_STORE_NAME = 'local_mockups';

export function getMockupSideGroup(side: MockupSide): MockupSideCategory {
  switch (side) {
    case 'Belakang':
    case 'Belakang Bawah':
    case 'Belakang Bawah Kiri':
    case 'Belakang Bawah Kanan':
      return 'back';
    case 'Lengan Kiri':
      return 'sleeve_left';
    case 'Lengan Kanan':
      return 'sleeve_right';
    case 'Label':
      return 'label';
    case 'Celana Kiri':
    case 'Celana Kanan':
    case 'Celana Belakang':
      return 'pants';
    case 'Lainnya':
      return 'other';
    default:
      return 'front';
  }
}

export function getDefaultSideMeta(side: MockupSide): {
  defaultNote: string;
  defaultType: PrintMethodType;
} {
  for (const grp of MOCKUP_SIDE_GROUPS) {
    const found = grp.sides.find((s) => s.side === side);
    if (found) return { defaultNote: found.defaultNote, defaultType: found.defaultType };
  }
  return { defaultNote: side.toUpperCase(), defaultType: 'DTF A3' };
}

export function getPresetForMockupSide(side: MockupSide): QuickPlacementPreset {
  switch (side) {
    case 'Dada Kiri':
      return 'left_chest';
    case 'Dada Kanan':
      return 'right_chest';
    case 'Depan Bawah':
      return 'front_bottom';
    case 'Depan Bawah Kiri':
      return 'front_bottom_left';
    case 'Depan Bawah Kanan':
      return 'front_bottom_right';
    case 'Belakang':
      return 'back_upper';
    case 'Belakang Bawah':
      return 'back_bottom';
    case 'Belakang Bawah Kiri':
      return 'back_bottom_left';
    case 'Belakang Bawah Kanan':
      return 'back_bottom_right';
    case 'Lengan Kiri':
      return 'sleeve_left_arm';
    case 'Lengan Kanan':
      return 'sleeve_right_arm';
    case 'Label':
      return 'neck_label';
    case 'Celana Kiri':
      return 'pants_left_thigh';
    case 'Celana Kanan':
      return 'pants_right_thigh';
    case 'Celana Belakang':
      return 'pants_back';
    case 'Depan':
    default:
      return 'full_front';
  }
}

function buildStarterTshirtSvg(opts: {
  shirtHex: string;
  shadeHex: string;
  highlightHex: string;
  collarHex: string;
  bgHex: string;
  isBack?: boolean;
}): string {
  const { shirtHex, shadeHex, highlightHex, collarHex, bgHex, isBack } = opts;
  const collarPath = isBack
    ? `M 310 154 Q 400 182 490 154 Q 478 134 400 142 Q 322 134 310 154 Z`
    : `M 304 146 Q 400 228 496 146 Q 486 132 454 134 Q 400 198 346 134 Q 314 132 304 146 Z`;
  const innerNeck = isBack
    ? ''
    : `<path d="M 342 136 Q 400 198 458 136 Q 400 158 342 136 Z" fill="${collarHex}" opacity="0.88" />`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 960" width="800" height="960">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${bgHex}" />
      <stop offset="100%" stop-color="#D4D6DC" />
    </linearGradient>
    <linearGradient id="fabric" x1="0" y1="0" x2="1" y2="0.2">
      <stop offset="0%" stop-color="${shadeHex}" />
      <stop offset="28%" stop-color="${shirtHex}" />
      <stop offset="52%" stop-color="${highlightHex}" />
      <stop offset="76%" stop-color="${shirtHex}" />
      <stop offset="100%" stop-color="${shadeHex}" />
    </linearGradient>
  </defs>
  <rect width="800" height="960" fill="url(#bg)" />
  <ellipse cx="400" cy="868" rx="215" ry="26" fill="#000000" opacity="0.14" />
  <g>
    <path d="M 304 146 L 166 202 L 76 376 L 176 426 L 222 330 L 216 842 Q 400 864 584 842 L 578 330 L 624 426 L 724 376 L 634 202 L 496 146 Q 400 202 304 146 Z" fill="url(#fabric)" />
    <path d="M 216 332 Q 232 456 226 838" fill="none" stroke="${shadeHex}" stroke-width="3" opacity="0.35" />
    <path d="M 584 332 Q 568 456 574 838" fill="none" stroke="${shadeHex}" stroke-width="3" opacity="0.35" />
    <path d="M 218 824 Q 400 844 582 824" fill="none" stroke="${shadeHex}" stroke-width="2" opacity="0.45" />
    ${innerNeck}
    <path d="${collarPath}" fill="${shirtHex}" stroke="${shadeHex}" stroke-width="2.5" />
  </g>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function buildStarterPantsSvg(opts: {
  pantsHex: string;
  shadeHex: string;
  highlightHex: string;
  bgHex: string;
  isShort?: boolean;
  isBack?: boolean;
}): string {
  const { pantsHex, shadeHex, highlightHex, bgHex, isShort, isBack } = opts;
  const bodyPath = isShort
    ? `M 235 150 Q 400 162 565 150 L 615 535 Q 520 550 432 535 L 400 365 L 368 535 Q 280 550 185 535 Z`
    : `M 250 130 Q 400 144 550 130 L 598 855 L 456 855 L 400 385 L 344 855 L 202 855 Z`;
  const pockets = isBack
    ? `<path d="M 262 232 L 358 232 L 352 315 L 310 335 L 268 315 Z" fill="${shadeHex}" opacity="0.45" stroke="${highlightHex}" stroke-width="1.8" />
       <path d="M 442 232 L 538 232 L 532 315 L 490 335 L 448 315 Z" fill="${shadeHex}" opacity="0.45" stroke="${highlightHex}" stroke-width="1.8" />`
    : `<path d="M 248 188 Q 282 248 256 300" fill="none" stroke="${shadeHex}" stroke-width="3" opacity="0.55" />
       <path d="M 552 188 Q 518 248 544 300" fill="none" stroke="${shadeHex}" stroke-width="3" opacity="0.55" />
       <path d="M 382 155 Q 375 190 392 216" fill="none" stroke="${highlightHex}" stroke-width="2" opacity="0.45" />
       <path d="M 418 155 Q 425 190 408 216" fill="none" stroke="${highlightHex}" stroke-width="2" opacity="0.45" />`;
  const waistY = isShort ? 150 : 130;
  const waistLeft = isShort ? 235 : 250;
  const waistRight = isShort ? 565 : 550;
  const shadowY = isShort ? 556 : 872;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 960" width="800" height="960">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${bgHex}" />
      <stop offset="100%" stop-color="#D4D6DC" />
    </linearGradient>
    <linearGradient id="pants" x1="0" y1="0" x2="1" y2="0.15">
      <stop offset="0%" stop-color="${shadeHex}" />
      <stop offset="28%" stop-color="${pantsHex}" />
      <stop offset="50%" stop-color="${highlightHex}" />
      <stop offset="74%" stop-color="${pantsHex}" />
      <stop offset="100%" stop-color="${shadeHex}" />
    </linearGradient>
  </defs>
  <rect width="800" height="960" fill="url(#bg)" />
  <ellipse cx="400" cy="${shadowY}" rx="205" ry="24" fill="#000000" opacity="0.14" />
  <g>
    <path d="${bodyPath}" fill="url(#pants)" />
    <path d="M ${waistLeft} ${waistY} Q 400 ${waistY + 16} ${waistRight} ${waistY} L ${waistRight - 4} ${waistY + 42} Q 400 ${waistY + 56} ${waistLeft + 4} ${waistY + 42} Z" fill="${shadeHex}" />
    ${pockets}
  </g>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const BUILTIN_MOCKUP_TEMPLATES: MockupTemplateItem[] = [
  {
    id: 'builtin_nsa_navy_front',
    name: 'NSA 7200 Navy — Depan',
    side: 'Depan',
    garmentColor: 'Navy',
    imageDataUrl: buildStarterTshirtSvg({
      shirtHex: '#1D2B4C',
      shadeHex: '#121C33',
      highlightHex: '#253761',
      collarHex: '#0D1528',
      bgHex: '#E8EAEE',
    }),
    naturalWidth: 800,
    naturalHeight: 960,
    source: 'builtin',
    defaultPlacement: {
      centerX: 0.5,
      centerY: 0.44,
      widthRatio: 0.34,
      rotationDeg: 0,
      opacity: 0.96,
      blendMode: 'source-over',
    },
    createdAt: 1,
  },
  {
    id: 'builtin_nsa_black_front',
    name: 'NSA 7200 Hitam — Depan',
    side: 'Depan',
    garmentColor: 'Black',
    imageDataUrl: buildStarterTshirtSvg({
      shirtHex: '#1E2024',
      shadeHex: '#111215',
      highlightHex: '#2A2D33',
      collarHex: '#0A0B0D',
      bgHex: '#E5E7EB',
    }),
    naturalWidth: 800,
    naturalHeight: 960,
    source: 'builtin',
    defaultPlacement: {
      centerX: 0.5,
      centerY: 0.44,
      widthRatio: 0.34,
      rotationDeg: 0,
      opacity: 0.96,
      blendMode: 'source-over',
    },
    createdAt: 2,
  },
  {
    id: 'builtin_nsa_white_front',
    name: 'NSA 7200 Putih — Depan',
    side: 'Depan',
    garmentColor: 'White',
    imageDataUrl: buildStarterTshirtSvg({
      shirtHex: '#F7F8FA',
      shadeHex: '#DDE0E6',
      highlightHex: '#FFFFFF',
      collarHex: '#CFD3DC',
      bgHex: '#E2E4E9',
    }),
    naturalWidth: 800,
    naturalHeight: 960,
    source: 'builtin',
    defaultPlacement: {
      centerX: 0.5,
      centerY: 0.44,
      widthRatio: 0.34,
      rotationDeg: 0,
      opacity: 0.95,
      blendMode: 'multiply',
    },
    createdAt: 3,
  },
  {
    id: 'builtin_nsa_maroon_back',
    name: 'NSA 7200 Maroon — Belakang',
    side: 'Belakang',
    garmentColor: 'Maroon',
    imageDataUrl: buildStarterTshirtSvg({
      shirtHex: '#5C1B25',
      shadeHex: '#3D1017',
      highlightHex: '#702430',
      collarHex: '#320B12',
      bgHex: '#E7E8EC',
      isBack: true,
    }),
    naturalWidth: 800,
    naturalHeight: 960,
    source: 'builtin',
    defaultPlacement: {
      centerX: 0.5,
      centerY: 0.42,
      widthRatio: 0.35,
      rotationDeg: 0,
      opacity: 0.96,
      blendMode: 'source-over',
    },
    createdAt: 4,
  },
  {
    id: 'builtin_pants_black_front',
    name: 'Celana Jogger / Training Hitam — Depan',
    side: 'Celana Kiri',
    garmentColor: 'Black',
    imageDataUrl: buildStarterPantsSvg({
      pantsHex: '#1D1F24',
      shadeHex: '#101216',
      highlightHex: '#2C3038',
      bgHex: '#E6E8ED',
    }),
    naturalWidth: 800,
    naturalHeight: 960,
    source: 'builtin',
    defaultPlacement: {
      centerX: 0.6,
      centerY: 0.36,
      widthRatio: 0.14,
      rotationDeg: 0,
      opacity: 0.96,
      blendMode: 'source-over',
    },
    createdAt: 5,
  },
  {
    id: 'builtin_pants_navy_back',
    name: 'Celana Pendek Navy — Belakang',
    side: 'Celana Belakang',
    garmentColor: 'Navy',
    imageDataUrl: buildStarterPantsSvg({
      pantsHex: '#1D2B4C',
      shadeHex: '#121C33',
      highlightHex: '#273963',
      bgHex: '#E6E8ED',
      isShort: true,
      isBack: true,
    }),
    naturalWidth: 800,
    naturalHeight: 960,
    source: 'builtin',
    defaultPlacement: {
      centerX: 0.6,
      centerY: 0.3,
      widthRatio: 0.13,
      rotationDeg: 0,
      opacity: 0.96,
      blendMode: 'source-over',
    },
    createdAt: 6,
  },
];

export function inferMockupMetaFromFilename(filename: string): {
  cleanName: string;
  side: MockupSide;
  garmentColor: string;
} {
  const base = filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const lower = base.toLowerCase();

  let side: MockupSide = 'Depan';
  if (/(celana|pants|jogger|training|chino|short)/i.test(lower)) {
    if (/(belakang|\bblkg\b|\bback\b)/i.test(lower)) side = 'Celana Belakang';
    else if (/(kanan|right)/i.test(lower)) side = 'Celana Kanan';
    else side = 'Celana Kiri';
  } else if (/(label|leher|neck|\btag\b)/i.test(lower)) {
    side = 'Label';
  } else if (/(belakang|\bblkg\b|\bback\b|\bpunggung\b)/i.test(lower)) {
    if (/(bawah\s*kiri|bottom\s*left)/i.test(lower)) side = 'Belakang Bawah Kiri';
    else if (/(bawah\s*kanan|bottom\s*right)/i.test(lower)) side = 'Belakang Bawah Kanan';
    else if (/(bawah|bottom)/i.test(lower)) side = 'Belakang Bawah';
    else side = 'Belakang';
  } else if (/(lengan\s*kiri|left\s*sleeve|\blkiri\b)/i.test(lower)) {
    side = 'Lengan Kiri';
  } else if (/(lengan\s*kanan|right\s*sleeve|\blkanan\b)/i.test(lower)) {
    side = 'Lengan Kanan';
  } else if (/(dada\s*kiri|left\s*chest)/i.test(lower)) {
    side = 'Dada Kiri';
  } else if (/(dada\s*kanan|right\s*chest)/i.test(lower)) {
    side = 'Dada Kanan';
  } else if (/(depan\s*bawah\s*kiri|front\s*bottom\s*left)/i.test(lower)) {
    side = 'Depan Bawah Kiri';
  } else if (/(depan\s*bawah\s*kanan|front\s*bottom\s*right)/i.test(lower)) {
    side = 'Depan Bawah Kanan';
  } else if (/(depan\s*bawah|front\s*bottom)/i.test(lower)) {
    side = 'Depan Bawah';
  }

  let garmentColor = 'Custom';
  if (/(navy|dongker)/i.test(lower)) garmentColor = 'Navy';
  else if (/(hitam|black|\bblk\b)/i.test(lower)) garmentColor = 'Black';
  else if (/(putih|white|\bwht\b)/i.test(lower)) garmentColor = 'White';
  else if (/(maroon|marun)/i.test(lower)) garmentColor = 'Maroon';
  else if (/(merah|red)/i.test(lower)) garmentColor = 'Red';
  else if (/(hijau|green|army|forest|sage)/i.test(lower)) garmentColor = 'Green';
  else if (/(abu|grey|gray|misty)/i.test(lower)) garmentColor = 'Grey';
  else if (/(cream|krem|sand|beige|khaki)/i.test(lower)) garmentColor = 'Cream';

  return {
    cleanName: base || 'Mockup Kaos',
    side,
    garmentColor,
  };
}

export function findRecommendedTemplateForSide(
  templates: MockupTemplateItem[],
  side: MockupSide,
  fallback?: MockupTemplateItem
): MockupTemplateItem {
  const exact = templates.find((t) => t.side === side);
  if (exact) return exact;

  const group = getMockupSideGroup(side);
  if (group === 'pants') {
    const pantsMatch = templates.find((t) => getMockupSideGroup(t.side) === 'pants');
    if (pantsMatch) return pantsMatch;
  } else if (group === 'back') {
    const backMatch = templates.find((t) => getMockupSideGroup(t.side) === 'back');
    if (backMatch) return backMatch;
  } else if (group === 'front' || group === 'label' || group === 'sleeve_left' || group === 'sleeve_right') {
    const frontMatch = templates.find((t) => getMockupSideGroup(t.side) === 'front');
    if (frontMatch) return frontMatch;
  }

  return fallback ?? templates[0] ?? BUILTIN_MOCKUP_TEMPLATES[0];
}

export function getQuickPlacementPreset(
  preset: QuickPlacementPreset,
  blendMode: MockupBlendMode = 'source-over'
): MockupPlacement {
  switch (preset) {
    case 'left_chest':
      return { centerX: 0.6, centerY: 0.35, widthRatio: 0.13, rotationDeg: 0, opacity: 0.96, blendMode };
    case 'right_chest':
      return { centerX: 0.4, centerY: 0.35, widthRatio: 0.13, rotationDeg: 0, opacity: 0.96, blendMode };
    case 'front_bottom':
      return { centerX: 0.5, centerY: 0.72, widthRatio: 0.28, rotationDeg: 0, opacity: 0.96, blendMode };
    case 'front_bottom_left':
      return { centerX: 0.62, centerY: 0.74, widthRatio: 0.13, rotationDeg: 0, opacity: 0.96, blendMode };
    case 'front_bottom_right':
      return { centerX: 0.38, centerY: 0.74, widthRatio: 0.13, rotationDeg: 0, opacity: 0.96, blendMode };
    case 'oversize':
      return { centerX: 0.5, centerY: 0.47, widthRatio: 0.42, rotationDeg: 0, opacity: 0.96, blendMode };
    case 'back_upper':
      return { centerX: 0.5, centerY: 0.36, widthRatio: 0.35, rotationDeg: 0, opacity: 0.96, blendMode };
    case 'back_bottom':
      return { centerX: 0.5, centerY: 0.71, widthRatio: 0.3, rotationDeg: 0, opacity: 0.96, blendMode };
    case 'back_bottom_left':
      return { centerX: 0.39, centerY: 0.73, widthRatio: 0.13, rotationDeg: 0, opacity: 0.96, blendMode };
    case 'back_bottom_right':
      return { centerX: 0.61, centerY: 0.73, widthRatio: 0.13, rotationDeg: 0, opacity: 0.96, blendMode };
    case 'sleeve_left_arm':
      return { centerX: 0.78, centerY: 0.34, widthRatio: 0.1, rotationDeg: 18, opacity: 0.96, blendMode };
    case 'sleeve_right_arm':
      return { centerX: 0.22, centerY: 0.34, widthRatio: 0.1, rotationDeg: -18, opacity: 0.96, blendMode };
    case 'sleeve_center':
      return { centerX: 0.5, centerY: 0.45, widthRatio: 0.26, rotationDeg: 0, opacity: 0.96, blendMode };
    case 'neck_label':
      return { centerX: 0.5, centerY: 0.21, widthRatio: 0.11, rotationDeg: 0, opacity: 0.96, blendMode };
    case 'pants_left_thigh':
      return { centerX: 0.6, centerY: 0.36, widthRatio: 0.14, rotationDeg: 0, opacity: 0.96, blendMode };
    case 'pants_right_thigh':
      return { centerX: 0.4, centerY: 0.36, widthRatio: 0.14, rotationDeg: 0, opacity: 0.96, blendMode };
    case 'pants_back':
      return { centerX: 0.6, centerY: 0.3, widthRatio: 0.14, rotationDeg: 0, opacity: 0.96, blendMode };
    case 'full_front':
    default:
      return { centerX: 0.5, centerY: 0.44, widthRatio: 0.34, rotationDeg: 0, opacity: 0.96, blendMode };
  }
}

export function computeArtworkPrintCm(
  boundsWidthPx: number,
  boundsHeightPx: number,
  maxWidthCm = 29,
  maxHeightCm = 40
): { lebarCm: number; panjangCm: number } {
  const safeW = Math.max(1, boundsWidthPx);
  const safeH = Math.max(1, boundsHeightPx);
  const safeMaxW = Math.max(1, maxWidthCm);
  const safeMaxH = Math.max(1, maxHeightCm);

  const scale = Math.min(safeMaxW / safeW, safeMaxH / safeH);
  const wCm = safeW * scale;
  const hCm = safeH * scale;

  return {
    lebarCm: Math.max(1, Math.round(wCm * 10) / 10),
    panjangCm: Math.max(1, Math.round(hCm * 10) / 10),
  };
}

export function computeArtworkPlacementRect(
  mockupWidth: number,
  mockupHeight: number,
  artworkAspect: number,
  placement: MockupPlacement
): RectBox {
  const safeMockW = Math.max(1, mockupWidth);
  const safeMockH = Math.max(1, mockupHeight);
  const safeAspect = Math.max(0.05, Math.min(20, artworkAspect || 1));

  const targetW = safeMockW * Math.max(0.04, Math.min(0.95, placement.widthRatio));
  const targetH = targetW / safeAspect;

  const cx = safeMockW * Math.max(0.05, Math.min(0.95, placement.centerX));
  const cy = safeMockH * Math.max(0.05, Math.min(0.95, placement.centerY));

  return {
    x: round2(cx - targetW / 2),
    y: round2(cy - targetH / 2),
    width: round2(targetW),
    height: round2(targetH),
  };
}

export function fitAspectRect(container: RectBox, itemAspect: number): RectBox {
  const safeAspect = Math.max(0.05, Math.min(20, itemAspect || 1));
  const containerAspect = container.width / Math.max(1, container.height);
  if (safeAspect >= containerAspect) {
    const w = container.width;
    const h = w / safeAspect;
    return {
      x: round2(container.x),
      y: round2(container.y + (container.height - h) / 2),
      width: round2(w),
      height: round2(h),
    };
  }
  const h = container.height;
  const w = h * safeAspect;
  return {
    x: round2(container.x + (container.width - w) / 2),
    y: round2(container.y),
    width: round2(w),
    height: round2(h),
  };
}

/**
 * Computes exact layout matching Cititex Proforma composite proof card:
 * - Dark-grey (#5E5E5E / #616161) rounded card container
 * - Left pane: apparel mockup photo (cleanly padded inside the left half)
 * - Right pane: isolated vector artwork proof directly over the dark-grey background
 */
export function computeCititexProofLayout(opts: {
  outputWidth?: number;
  outputHeight?: number;
  mockupAspect: number;
  artworkAspect: number;
  includeSpecStrip?: boolean;
  bgHex?: string;
}): CititexProofLayout {
  const canvasWidth = Math.max(600, Math.round(opts.outputWidth ?? 1600));
  const canvasHeight = Math.max(360, Math.round(opts.outputHeight ?? 860));
  const outerPad = Math.round(canvasHeight * 0.042);
  const footerHeight = opts.includeSpecStrip ? Math.round(canvasHeight * 0.095) : 0;
  const contentHeight = canvasHeight - outerPad * 2 - (footerHeight > 0 ? footerHeight + Math.round(outerPad * 0.5) : 0);

  const leftCardWidth = Math.round((canvasWidth - outerPad * 3) * 0.43);
  const leftCardRect: RectBox = {
    x: outerPad,
    y: outerPad,
    width: leftCardWidth,
    height: contentHeight,
  };
  const leftImageRect = fitAspectRect(leftCardRect, opts.mockupAspect || 0.82);

  const rightZoneX = outerPad + leftCardWidth + outerPad;
  const rightZoneW = canvasWidth - rightZoneX - outerPad;
  const proofInset = Math.round(outerPad * 0.7);
  const rightProofZoneRect: RectBox = {
    x: rightZoneX + proofInset,
    y: outerPad + proofInset,
    width: Math.max(40, rightZoneW - proofInset * 2),
    height: Math.max(40, contentHeight - proofInset * 2),
  };
  const rightArtworkRect = fitAspectRect(rightProofZoneRect, opts.artworkAspect || 1);

  const footerRect: RectBox | null =
    footerHeight > 0
      ? {
          x: outerPad,
          y: canvasHeight - outerPad - footerHeight,
          width: canvasWidth - outerPad * 2,
          height: footerHeight,
        }
      : null;

  return {
    canvasWidth,
    canvasHeight,
    cardRadius: Math.round(canvasHeight * 0.032),
    bgHex: opts.bgHex || '#5E5E5E',
    leftCardRect,
    leftImageRect,
    rightProofZoneRect,
    rightArtworkRect,
    footerRect,
  };
}

/**
 * Computes a clean multi-side approval sheet layout (2-column grid for 2+ slots)
 * showing all apparel sides together in one PNG.
 */
export function computeMultiSideSheetLayout(
  itemCount: number,
  canvasWidth = 1800
): MultiSideSheetLayout {
  const safeCount = Math.max(1, itemCount);
  const safeW = Math.max(800, Math.round(canvasWidth));
  const columns = safeCount === 1 ? 1 : 2;
  const rows = Math.ceil(safeCount / columns);
  const outerPad = Math.round(safeW * 0.025);
  const gap = Math.round(safeW * 0.02);
  const headerH = Math.round(safeW * 0.052);
  const cellW = Math.round((safeW - outerPad * 2 - gap * (columns - 1)) / columns);
  const cellH = Math.round(cellW * (columns === 1 ? 0.54 : 0.62));
  const canvasHeight = outerPad * 2 + headerH + gap + rows * cellH + Math.max(0, rows - 1) * gap;

  const cellRects: RectBox[] = [];
  for (let i = 0; i < safeCount; i++) {
    const col = i % columns;
    const row = Math.floor(i / columns);
    cellRects.push({
      x: outerPad + col * (cellW + gap),
      y: outerPad + headerH + gap + row * (cellH + gap),
      width: cellW,
      height: cellH,
    });
  }

  return {
    canvasWidth: safeW,
    canvasHeight,
    columns,
    headerRect: {
      x: outerPad,
      y: outerPad,
      width: safeW - outerPad * 2,
      height: headerH,
    },
    cellRects,
  };
}

export function computeMultiSideRowLayout(
  itemCount: number,
  canvasWidth?: number,
  includeProofBelow = true
): MultiSideRowLayout {
  const safeCount = Math.max(1, itemCount);
  const defaultWidth = Math.max(1120, Math.min(3200, safeCount * 420 + 120));
  const safeW = Math.max(820, Math.round(canvasWidth ?? defaultWidth));
  const outerPad = Math.max(18, Math.round(safeW * 0.02));
  const gap = Math.max(14, Math.round(safeW * 0.014));
  const headerH = Math.max(54, Math.round(safeW * 0.044));
  const colW = Math.round((safeW - outerPad * 2 - gap * (safeCount - 1)) / safeCount);
  const innerPad = Math.max(10, Math.round(colW * 0.045));
  const mockupCardH = Math.round(colW * 1.18);
  const proofGap = includeProofBelow ? Math.max(10, Math.round(colW * 0.04)) : 0;
  const proofCardH = includeProofBelow ? Math.round(colW * 0.68) : 0;
  const captionH = Math.max(38, Math.round(colW * 0.14));
  const colH = innerPad * 2 + captionH + 8 + mockupCardH + (includeProofBelow ? proofGap + proofCardH : 0);
  const canvasHeight = outerPad * 2 + headerH + gap + colH;

  const columnsRects: MultiSideRowColumnRects[] = [];
  for (let i = 0; i < safeCount; i++) {
    const colX = outerPad + i * (colW + gap);
    const colY = outerPad + headerH + gap;
    const captionRect: RectBox = {
      x: colX + innerPad,
      y: colY + innerPad,
      width: colW - innerPad * 2,
      height: captionH,
    };
    const mockY = captionRect.y + captionRect.height + 8;
    const mockupCardRect: RectBox = {
      x: colX + innerPad,
      y: mockY,
      width: colW - innerPad * 2,
      height: mockupCardH,
    };
    const imgInset = Math.max(6, Math.round(mockupCardRect.width * 0.03));
    const mockupImageZoneRect: RectBox = {
      x: mockupCardRect.x + imgInset,
      y: mockupCardRect.y + imgInset,
      width: Math.max(20, mockupCardRect.width - imgInset * 2),
      height: Math.max(20, mockupCardRect.height - imgInset * 2),
    };

    let proofCardRect: RectBox | null = null;
    let proofArtworkZoneRect: RectBox | null = null;
    if (includeProofBelow) {
      proofCardRect = {
        x: colX + innerPad,
        y: mockY + mockupCardH + proofGap,
        width: colW - innerPad * 2,
        height: proofCardH,
      };
      const proofInset = Math.max(12, Math.round(proofCardRect.height * 0.1));
      const bottomLabelReserve = Math.max(22, Math.round(proofCardRect.height * 0.15));
      proofArtworkZoneRect = {
        x: proofCardRect.x + proofInset,
        y: proofCardRect.y + proofInset,
        width: Math.max(20, proofCardRect.width - proofInset * 2),
        height: Math.max(20, proofCardRect.height - proofInset - bottomLabelReserve),
      };
    }

    columnsRects.push({
      columnRect: { x: colX, y: colY, width: colW, height: colH },
      mockupCardRect,
      mockupImageZoneRect,
      proofCardRect,
      proofArtworkZoneRect,
      captionRect,
    });
  }

  return {
    canvasWidth: safeW,
    canvasHeight,
    columns: safeCount,
    headerRect: {
      x: outerPad,
      y: outerPad,
      width: safeW - outerPad * 2,
      height: headerH,
    },
    columnsRects,
  };
}

export interface EditableCanvasMockupResult {
  artboardWidth: number;
  artboardHeight: number;
  objects: VectorObject[];
  groups: VectorGroup[];
  insertedIds: string[];
  artworkGroupIds: string[];
}

function mapMockupBlendToVectorBlend(blend: MockupBlendMode): BlendMode {
  if (blend === 'multiply') return 'multiply';
  if (blend === 'screen') return 'screen';
  return 'normal';
}

function cloneAndFitArtworkGroup(
  sources: VectorObject[],
  targetRect: RectBox,
  opts: {
    layerId: string;
    groupId: string;
    namePrefix: string;
    rotationDeg?: number;
    opacityFactor?: number;
    blendMode?: BlendMode;
  }
): VectorObject[] {
  const srcBounds = getMultiBounds(sources);
  if (!srcBounds || srcBounds.width <= 0.1 || srcBounds.height <= 0.1) return [];

  const sx = targetRect.width / srcBounds.width;
  const sy = targetRect.height / srcBounds.height;
  const pivotX = targetRect.x + targetRect.width / 2;
  const pivotY = targetRect.y + targetRect.height / 2;
  const rot = opts.rotationDeg ?? 0;

  const avgScale = (sx + sy) / 2;

  return sources.map((orig, idx) => {
    const ob = getObjectBounds(orig);
    const clonedBase: VectorObject = JSON.parse(JSON.stringify(orig));
    const mappedBox = {
      x: round2(targetRect.x + (ob.x - srcBounds.x) * sx),
      y: round2(targetRect.y + (ob.y - srcBounds.y) * sy),
      width: Math.max(1, round2(ob.width * sx)),
      height: Math.max(1, round2(ob.height * sy)),
    };
    let transformed = scaleObjectToBounds(clonedBase, mappedBox);

    if (transformed.type === 'rect' && orig.type === 'rect') {
      transformed = {
        ...transformed,
        width: Math.max(1, round2(ob.width * sx)),
        height: Math.max(1, round2(ob.height * sy)),
        rx: orig.rx ? round2(orig.rx * Math.min(sx, sy)) : orig.rx,
      };
    } else if (transformed.type === 'text' && orig.type === 'text') {
      const propFontSize = Math.max(1.2, round2(orig.fontSize * sy));
      const propLetterSpacing =
        typeof orig.letterSpacing === 'number' ? round2(orig.letterSpacing * sx) : orig.letterSpacing;
      if (orig.typeMode === 'area') {
        transformed = {
          ...transformed,
          fontSize: propFontSize,
          letterSpacing: propLetterSpacing,
          boxWidth: Math.max(4, round2((orig.boxWidth ?? ob.width) * sx)),
          boxHeight: Math.max(4, round2((orig.boxHeight ?? ob.height) * sy)),
        };
      } else {
        transformed = {
          ...transformed,
          fontSize: propFontSize,
          letterSpacing: propLetterSpacing,
          y: round2(mappedBox.y + mappedBox.height * 0.85),
        };
      }
    }

    if (Math.abs(rot) > 0.05) {
      transformed = rotateObjectAroundPivot(transformed, rot, pivotX, pivotY);
    }
    const nextOpacity =
      typeof opts.opacityFactor === 'number'
        ? round2(Math.max(0.15, Math.min(1, (transformed.opacity ?? 1) * opts.opacityFactor)))
        : transformed.opacity;

    const nextStrokeWidth =
      orig.strokeWidth > 0 ? Math.max(0.2, round2(orig.strokeWidth * avgScale)) : 0;

    return {
      ...transformed,
      id: uid('obj'),
      name: `${opts.namePrefix} · ${orig.name || `Item ${idx + 1}`}`,
      layerId: opts.layerId,
      groupId: opts.groupId,
      clipGroupId: undefined,
      isClipMask: false,
      locked: false,
      visible: true,
      opacity: nextOpacity,
      strokeWidth: nextStrokeWidth,
      blendMode: opts.blendMode ?? transformed.blendMode,
    };
  });
}

/**
 * Generates fully editable VectorObjects + VectorGroups representing a horizontal row
 * of garment mockups (e.g. Depan, Belakang, Lengan Kiri, Lengan Kanan), with live cloned
 * vector artwork placed directly on each garment + optional editable Artwork Proof card below.
 */
export function buildEditableCanvasMockupObjects(params: {
  slots: CititexOrderSlot[];
  templatesById: Record<string, MockupTemplateItem>;
  sourceObjectsBySlotId: Record<string, VectorObject[]>;
  origin: { x: number; y: number };
  layerId: string;
  includeProofCards?: boolean;
  columnWidth?: number;
  mockupOnly?: boolean;
  includeTitleLabels?: boolean;
  columnsPerRow?: number;
  padding?: number;
}): EditableCanvasMockupResult {
  const {
    slots,
    templatesById,
    sourceObjectsBySlotId,
    origin,
    layerId,
    includeProofCards = true,
    columnWidth = 340,
    mockupOnly = false,
    includeTitleLabels = !mockupOnly,
    columnsPerRow,
    padding,
  } = params;

  const effectiveProofCards = mockupOnly ? false : includeProofCards;
  const colW = Math.max(220, Math.round(columnWidth));
  const pad = padding ?? (mockupOnly ? 0 : 36);
  const colGap = 28;
  const rowGap = 32;
  const titleH = includeTitleLabels ? 38 : 0;
  const mockupCardH = Math.round(colW * 1.15);
  const proofGap = effectiveProofCards ? 20 : 0;
  const proofCardH = effectiveProofCards ? Math.round(colW * 0.68) : 0;
  const captionBottomH = effectiveProofCards ? 34 : 0;
  const cellHeight = titleH + mockupCardH + proofGap + proofCardH + captionBottomH;

  const count = Math.max(1, slots.length);
  const cols =
    columnsPerRow && columnsPerRow > 0 ? Math.min(count, Math.max(1, Math.round(columnsPerRow))) : count;
  const rows = Math.max(1, Math.ceil(count / cols));
  const artboardWidth = pad * 2 + cols * colW + Math.max(0, cols - 1) * colGap;
  const artboardHeight = pad * 2 + rows * cellHeight + Math.max(0, rows - 1) * rowGap;

  const objects: VectorObject[] = [];
  const groups: VectorGroup[] = [];
  const insertedIds: string[] = [];
  const artworkGroupIds: string[] = [];

  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    const tpl =
      templatesById[slot.templateId] ?? Object.values(templatesById)[0] ?? BUILTIN_MOCKUP_TEMPLATES[0];
    const colIdx = i % cols;
    const rowIdx = Math.floor(i / cols);
    const colX = origin.x + pad + colIdx * (colW + colGap);
    const colY = origin.y + pad + rowIdx * (cellHeight + rowGap);

    // 1. Header label for this column (optional)
    if (includeTitleLabels) {
      const titleLabel: VectorText = {
        id: uid('txt'),
        type: 'text',
        typeMode: 'point',
        name: `Label Sisi #${i + 1} ${slot.spec.side}`,
        x: round2(colX + 4),
        y: round2(colY + 24),
        text: `#${i + 1} ${slot.spec.side} (${slot.spec.lebarCm}×${slot.spec.panjangCm} cm)`,
        fontSize: 15,
        fontFamily: 'Plus Jakarta Sans',
        fontWeight: '700',
        textAlign: 'left',
        fill: '#111827',
        stroke: null,
        strokeWidth: 0,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId,
      };
      objects.push(titleLabel);
      insertedIds.push(titleLabel.id);
    }

    // 2. Garment mockup card backdrop + photo (unlocked so user can freely edit/reposition!)
    const mockZoneRect: RectBox = {
      x: round2(colX),
      y: round2(colY + titleH),
      width: colW,
      height: mockupCardH,
    };
    const mockAspect =
      (tpl?.naturalWidth || 800) / Math.max(1, tpl?.naturalHeight || 960);
    const mockImageBox = fitAspectRect(mockZoneRect, mockAspect);

    if (tpl) {
      const mockImage: VectorImage = {
        id: uid('img'),
        type: 'image',
        name: `Mockup ${slot.spec.side} (${tpl.name})`,
        x: mockImageBox.x,
        y: mockImageBox.y,
        width: mockImageBox.width,
        height: mockImageBox.height,
        naturalWidth: tpl.naturalWidth || 800,
        naturalHeight: tpl.naturalHeight || 960,
        href: tpl.imageDataUrl,
        embedMode: 'embedded',
        linkStatus: 'ok',
        sourceFilename: `${tpl.name}.png`,
        fill: null,
        stroke: mockupOnly ? null : '#D1D5DB',
        strokeWidth: mockupOnly ? 0 : 1,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId,
      };
      objects.push(mockImage);
      insertedIds.push(mockImage.id);
    }

    if (mockupOnly) {
      continue;
    }

    // 3. Editable cloned artwork placed directly over the garment print zone
    const slotSources = (sourceObjectsBySlotId[slot.id] ?? []).filter(
      (o) => o.visible && !o.isClipMask
    );
    const srcBounds = getMultiBounds(slotSources);
    const artAspect =
      srcBounds && srcBounds.height > 0.1
        ? srcBounds.width / srcBounds.height
        : Math.max(0.2, slot.spec.lebarCm / Math.max(1, slot.spec.panjangCm));

    if (slotSources.length > 0 && srcBounds) {
      const relRect = computeArtworkPlacementRect(
        mockImageBox.width,
        mockImageBox.height,
        artAspect,
        slot.placement
      );
      const absArtworkRect: RectBox = {
        x: round2(mockImageBox.x + relRect.x),
        y: round2(mockImageBox.y + relRect.y),
        width: relRect.width,
        height: relRect.height,
      };
      const sablonGroupId = uid('grp');
      groups.push({
        id: sablonGroupId,
        name: `Sablon ${slot.spec.side}`,
        layerId,
        visible: true,
        locked: false,
        expanded: false,
      });
      artworkGroupIds.push(sablonGroupId);

      const placedArtwork = cloneAndFitArtworkGroup(slotSources, absArtworkRect, {
        layerId,
        groupId: sablonGroupId,
        namePrefix: `Sablon ${slot.spec.side}`,
        rotationDeg: slot.placement.rotationDeg,
        opacityFactor: slot.placement.opacity,
        blendMode: mapMockupBlendToVectorBlend(slot.placement.blendMode),
      });
      for (const item of placedArtwork) {
        objects.push(item);
        insertedIds.push(item.id);
      }
    }

    // 4. Optional Editable Artwork Proof card right below each garment in the row
    if (effectiveProofCards) {
      const proofCardRect: RectBox = {
        x: round2(colX),
        y: round2(mockZoneRect.y + mockZoneRect.height + proofGap),
        width: colW,
        height: proofCardH,
      };
      const proofBg: VectorRect = {
        id: uid('rect'),
        type: 'rect',
        name: `Latar Artwork Proof ${slot.spec.side}`,
        x: proofCardRect.x,
        y: proofCardRect.y,
        width: proofCardRect.width,
        height: proofCardRect.height,
        rx: 12,
        fill: slot.spec.proofBgHex || '#5E5E5E',
        stroke: '#374151',
        strokeWidth: 1,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId,
      };
      objects.push(proofBg);
      insertedIds.push(proofBg.id);

      if (slotSources.length > 0 && srcBounds) {
        const innerZone: RectBox = {
          x: proofCardRect.x + 22,
          y: proofCardRect.y + 18,
          width: Math.max(40, proofCardRect.width - 44),
          height: Math.max(40, proofCardRect.height - 36),
        };
        const proofFit = fitAspectRect(innerZone, artAspect);
        const proofGroupId = uid('grp');
        groups.push({
          id: proofGroupId,
          name: `Artwork Proof ${slot.spec.side}`,
          layerId,
          visible: true,
          locked: false,
          expanded: false,
        });
        artworkGroupIds.push(proofGroupId);

        const proofArtwork = cloneAndFitArtworkGroup(slotSources, proofFit, {
          layerId,
          groupId: proofGroupId,
          namePrefix: `Proof ${slot.spec.side}`,
        });
        for (const item of proofArtwork) {
          objects.push(item);
          insertedIds.push(item.id);
        }
      }

      const specFooter: VectorText = {
        id: uid('txt'),
        type: 'text',
        typeMode: 'point',
        name: `Spec ${slot.spec.side}`,
        x: round2(colX + 4),
        y: round2(proofCardRect.y + proofCardRect.height + 22),
        text: `${slot.spec.type} · ${slot.spec.note || slot.spec.side}`,
        fontSize: 12,
        fontFamily: 'Plus Jakarta Sans',
        fontWeight: '600',
        textAlign: 'left',
        fill: '#4B5563',
        stroke: null,
        strokeWidth: 0,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId,
      };
      objects.push(specFooter);
      insertedIds.push(specFooter.id);
    }
  }

  return {
    artboardWidth,
    artboardHeight,
    objects,
    groups,
    insertedIds,
    artworkGroupIds,
  };
}

export function formatCititexProformaSummary(spec: CititexProformaSpec): string {
  const parts = [
    `Side: ${spec.side}`,
    `Type: ${spec.type}`,
    `Lebar: ${spec.lebarCm} cm`,
    `Panjang: ${spec.panjangCm} cm`,
    `Note: ${spec.note || '-'}`,
  ];
  if (spec.customerOwnGarment) {
    const gNote = spec.garmentNote?.trim();
    parts.push(`Bahan: Bawa Kaos/Bahan Sendiri (CMT)${gNote ? ` — ${gNote}` : ''}`);
  } else if (spec.productName.trim()) {
    parts.push(`Product: ${spec.productName.trim()}`);
  }
  return parts.join(' | ');
}

export function formatMultiSideCititexSummary(slots: CititexOrderSlot[]): string {
  return slots
    .map((slot, idx) => `#${idx + 1} ${formatCititexProformaSummary(slot.spec)}`)
    .join('\n');
}

export function buildCititexExportFilename(
  docTitle: string,
  spec: CititexProformaSpec,
  mode: ProofExportMode
): string {
  const safeBase = (docTitle || 'desain-customer')
    .replace(/[^a-z0-9-_]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  const sideSlug = spec.side.toLowerCase().replace(/\s+/g, '-');
  const dims = `${spec.lebarCm}x${spec.panjangCm}cm`;

  if (mode === 'row_lineup') return `cititex-jejer-${safeBase || 'order'}.png`;
  if (mode === 'multi_sheet') return `cititex-multi-sisi-${safeBase || 'order'}.png`;
  if (mode === 'mockup_only') return `mockup-${safeBase || 'kaos'}-${sideSlug}.png`;
  if (mode === 'mockup_3d') return `mockup-3d-${safeBase || 'kaos'}-${sideSlug}.png`;
  if (mode === 'dtf_transparent') return `cetak-${safeBase || 'artwork'}-${sideSlug}-${dims}.png`;
  if (mode === 'artwork_dark') return `proof-artwork-${safeBase || 'desain'}-${sideSlug}.png`;
  return `cititex-proforma-${safeBase || 'order'}-${sideSlug}-${dims}.png`;
}

export interface CititexUserPrefs {
  cititexUrl: string;
  lastSpec: Partial<CititexProformaSpec>;
}

export function loadCititexPrefs(): CititexUserPrefs {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { cititexUrl: DEFAULT_CITITEX_URL, lastSpec: {} };
    }
    const raw = window.localStorage.getItem(CITITEX_PREFS_STORAGE_KEY);
    if (!raw) return { cititexUrl: DEFAULT_CITITEX_URL, lastSpec: {} };
    const parsed = JSON.parse(raw) as Partial<CititexUserPrefs>;
    return {
      cititexUrl: typeof parsed.cititexUrl === 'string' && parsed.cititexUrl.trim() ? parsed.cititexUrl.trim() : DEFAULT_CITITEX_URL,
      lastSpec: parsed.lastSpec && typeof parsed.lastSpec === 'object' ? parsed.lastSpec : {},
    };
  } catch {
    return { cititexUrl: DEFAULT_CITITEX_URL, lastSpec: {} };
  }
}

export function saveCititexPrefs(prefs: CititexUserPrefs): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(CITITEX_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export function loadSavedCalibrations(): Record<string, MockupPlacement> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(CITITEX_CALIBRATION_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveMockupCalibration(templateId: string, placement: MockupPlacement): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const all = loadSavedCalibrations();
    all[templateId] = placement;
    window.localStorage.setItem(CITITEX_CALIBRATION_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore quota errors
  }
}

function openMockupDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(MOCKUP_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(MOCKUP_STORE_NAME)) {
          db.createObjectStore(MOCKUP_STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadLocalMockupsFromDb(): Promise<MockupTemplateItem[]> {
  const db = await openMockupDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MOCKUP_STORE_NAME, 'readonly');
      const store = tx.objectStore(MOCKUP_STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = Array.isArray(req.result) ? (req.result as MockupTemplateItem[]) : [];
        items.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
        resolve(items);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function saveLocalMockupToDb(item: MockupTemplateItem): Promise<void> {
  const db = await openMockupDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MOCKUP_STORE_NAME, 'readwrite');
      tx.objectStore(MOCKUP_STORE_NAME).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteLocalMockupFromDb(id: string): Promise<void> {
  const db = await openMockupDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MOCKUP_STORE_NAME, 'readwrite');
      tx.objectStore(MOCKUP_STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

// ============================================================================
// CITITEX WEB MOCKUP CATALOG & SSRF-SAFE ASSET URL HELPERS
// ============================================================================

export type CititexWebSideKey = 'front' | 'back' | 'left' | 'right' | 'label';

export type CititexWebCategoryGroup =
  | 'T-Shirts'
  | 'Jacket & Hoodies'
  | 'Polo T-Shirt'
  | 'Sport T-Shirts'
  | 'Headwear';

export interface CititexWebProduct {
  id: number;
  slug: string;
  name: string;
  shortCode: string;
  category: CititexWebCategoryGroup;
  specBadge: string;
  colors: string[];
  sides: CititexWebSideKey[];
}

export const CITITEX_WEB_SIDE_OPTIONS: Array<{
  key: CititexWebSideKey;
  label: string;
  mockupSide: MockupSide;
}> = [
  { key: 'front', label: 'Depan', mockupSide: 'Depan' },
  { key: 'back', label: 'Belakang', mockupSide: 'Belakang' },
  { key: 'left', label: 'Lengan Kiri', mockupSide: 'Lengan Kiri' },
  { key: 'right', label: 'Lengan Kanan', mockupSide: 'Lengan Kanan' },
  { key: 'label', label: 'Label Leher', mockupSide: 'Label' },
];

export const CITITEX_COLOR_HEX_MAP: Record<string, string> = {
  Black: '#18181B',
  White: '#F9FAFB',
  'Sport Grey': '#9CA3AF',
  Charcoal: '#374151',
  Navy: '#1E293B',
  Maroon: '#6B1D2F',
  Red: '#DC2626',
  'Royal Blue': '#2563EB',
  'Carolina Blue': '#60A5FA',
  'Light Blue': '#93C5FD',
  'Aqua Sky': '#38BDF8',
  Sapphire: '#0284C7',
  'Irish Green': '#16A34A',
  'Forest Green': '#14532D',
  'Military Green': '#4D5D3B',
  Army: '#4B5320',
  Lime: '#84CC16',
  'Neon Green': '#4ADE80',
  'Green Ash': '#A7F3D0',
  Daisy: '#FACC15',
  Gold: '#EAB308',
  Mustard: '#CA8A04',
  Butter: '#FEF08A',
  Orange: '#EA580C',
  Salmon: '#FB7185',
  'Light Pink': '#F9A8D4',
  Heliconia: '#EC4899',
  Lilac: '#C4B5FD',
  Purple: '#7C3AED',
  Sand: '#D6C7B2',
  Chestnut: '#7C2D12',
  'Dark Chocolate': '#451A03',
  'Black Heather': '#27272A',
  'Navy Heather': '#283548',
  'Red Heather': '#991B1B',
  'Dark Green Heather': '#166534',
  'Burgundy Heather': '#5B1A2A',
  'Black Camo': '#2E322D',
  'Forest Camo': '#3F4E36',
  'Black-Forest Camo': '#2E3B2B',
  'Black-White': '#1F2937',
  'White-Red': '#FCA5A5',
  'White-Gold': '#FDE047',
  'White-Royal Blue': '#60A5FA',
  'White-Forest Green': '#4ADE80',
  'Orange - Charcoal': '#EA580C',
  'Gold - Grey': '#EAB308',
  Royal: '#2563EB',
  Spruce: '#115E59',
  'Dark Grey': '#4B5563',
  'Dark Heather': '#3F3F46',
  'Green Camo': '#4D6B44',
  Silver: '#D1D5DB',
};

export function getCititexColorHex(colorName: string): string {
  const exact = CITITEX_COLOR_HEX_MAP[colorName.trim()];
  if (exact) return exact;
  const lower = colorName.toLowerCase();
  if (lower.includes('black')) return '#18181B';
  if (lower.includes('white')) return '#F9FAFB';
  if (lower.includes('navy')) return '#1E293B';
  if (lower.includes('maroon') || lower.includes('burgundy')) return '#6B1D2F';
  if (lower.includes('red')) return '#DC2626';
  if (lower.includes('blue') || lower.includes('sapphire')) return '#2563EB';
  if (lower.includes('green') || lower.includes('army') || lower.includes('camo')) return '#166534';
  if (lower.includes('gold') || lower.includes('yellow') || lower.includes('daisy')) return '#EAB308';
  if (lower.includes('orange')) return '#EA580C';
  if (lower.includes('pink') || lower.includes('salmon')) return '#F472B6';
  if (lower.includes('lilac') || lower.includes('purple')) return '#8B5CF6';
  return '#64748B';
}

export function isLightGarmentColorName(colorName: string): boolean {
  const lower = colorName.trim().toLowerCase();
  return (
    lower.startsWith('white') ||
    lower === 'butter' ||
    lower === 'daisy' ||
    lower === 'sand' ||
    lower === 'light pink' ||
    lower === 'green ash' ||
    lower === 'aqua sky' ||
    lower === 'silver' ||
    lower === 'sport grey'
  );
}

export function mapCititexSideToMockupSide(side: CititexWebSideKey): MockupSide {
  switch (side) {
    case 'back':
      return 'Belakang';
    case 'left':
      return 'Lengan Kiri';
    case 'right':
      return 'Lengan Kanan';
    case 'label':
      return 'Label';
    case 'front':
    default:
      return 'Depan';
  }
}

export const CURATED_CITITEX_WEB_PRODUCTS: CititexWebProduct[] = [
  {
    id: 99,
    slug: 'new-states-apparel-premium-cotton-t-shirt-7200',
    name: 'NSA Premium Cotton 7200',
    shortCode: 'NSA 7200',
    category: 'T-Shirts',
    specBadge: '180gsm 24s · 34 Warna',
    colors: [
      'Black', 'White', 'Navy', 'Maroon', 'Red', 'Royal Blue', 'Sport Grey', 'Charcoal',
      'Forest Green', 'Irish Green', 'Military Green', 'Carolina Blue', 'Aqua Sky', 'Sapphire',
      'Gold', 'Daisy', 'Butter', 'Mustard', 'Orange', 'Light Pink', 'Salmon', 'Heliconia',
      'Lilac', 'Purple', 'Sand', 'Dark Chocolate', 'Chestnut', 'Lime', 'Green Ash',
      'Black Heather', 'Navy Heather', 'Red Heather', 'Dark Green Heather', 'Burgundy Heather',
    ],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 87,
    slug: 'new-states-apparel-softstyle-3600',
    name: 'NSA Softstyle 3600',
    shortCode: 'NSA 3600',
    category: 'T-Shirts',
    specBadge: '150gsm 30s · 23 Warna',
    colors: [
      'Black', 'White', 'Navy', 'Maroon', 'Red', 'Royal Blue', 'Sport Grey', 'Charcoal',
      'Forest Green', 'Irish Green', 'Military Green', 'Carolina Blue', 'Sapphire',
      'Gold', 'Daisy', 'Orange', 'Light Pink', 'Heliconia', 'Purple', 'Sand',
      'Dark Chocolate', 'Chestnut', 'Lime',
    ],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 94,
    slug: 'new-states-apparel-premium-cotton-long-sleeve-7280',
    name: 'NSA Premium Cotton Long Sleeve 7280',
    shortCode: 'NSA 7280',
    category: 'T-Shirts',
    specBadge: '180gsm 24s Lengan Panjang',
    colors: ['Black', 'White', 'Navy', 'Maroon', 'Red', 'Royal Blue', 'Sport Grey', 'Aqua Sky', 'Gold', 'Forest Green'],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 129,
    slug: 'new-states-apparel-premium-cotton-youth-t-shirt-72y00',
    name: 'NSA Youth Kids 72Y00',
    shortCode: 'NSA 72Y00',
    category: 'T-Shirts',
    specBadge: 'Anak XS-XL · 180gsm 24s',
    colors: ['Black', 'White', 'Navy', 'Red', 'Royal Blue', 'Carolina Blue', 'Light Pink', 'Daisy'],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 98,
    slug: 'new-states-apparel-premium-cotton-raglan-34-7260',
    name: 'NSA Raglan 3/4 7260',
    shortCode: 'NSA 7260',
    category: 'T-Shirts',
    specBadge: 'Raglan 2 Warna · 180gsm',
    colors: ['White-Black', 'White-Navy', 'White-Red', 'White-Royal Blue', 'White-Forest Green', 'White-Maroon'],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 97,
    slug: 'new-states-apparel-premium-cotton-ringer-7250',
    name: 'NSA Ringer 7250',
    shortCode: 'NSA 7250',
    category: 'T-Shirts',
    specBadge: 'Ringer 2 Warna · 180gsm',
    colors: ['White-Black', 'White-Navy', 'White-Red', 'White-Gold', 'White-Forest Green'],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 95,
    slug: 'new-states-apparel-heavyweight-t-shirt-5400',
    name: 'NSA Heavyweight 5400',
    shortCode: 'NSA 5400',
    category: 'T-Shirts',
    specBadge: '180gsm 20s · 8 Warna',
    colors: ['Black', 'White', 'Sport Grey', 'Navy', 'Maroon', 'Red', 'Royal Blue', 'Gold'],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 124,
    slug: 'new-states-apparel-heavy-weight-long-sleeve-5480',
    name: 'NSA Heavyweight Long Sleeve 5480',
    shortCode: 'NSA 5480',
    category: 'T-Shirts',
    specBadge: '180gsm 20s Lengan Panjang',
    colors: ['Black', 'White', 'Sport Grey', 'Navy', 'Maroon', 'Red', 'Royal Blue'],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 118,
    slug: 'new-states-apparel-super-blend-crewneck-sweatshirt-9000',
    name: 'NSA Crewneck Sweatshirt 9000',
    shortCode: 'NSA 9000',
    category: 'Jacket & Hoodies',
    specBadge: '270gsm Fleece · 10 Warna',
    colors: ['Black', 'Navy', 'Sport Grey', 'Maroon', 'White', 'Red', 'Forest Green', 'Royal Blue', 'Black Camo', 'Forest Camo'],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 103,
    slug: 'new-states-apparel-super-blend-hooded-sweatshirt-9500',
    name: 'NSA Pullover Hoodie 9500',
    shortCode: 'NSA 9500',
    category: 'Jacket & Hoodies',
    specBadge: '270gsm Fleece · 15 Warna',
    colors: [
      'Black', 'Navy', 'Sport Grey', 'Maroon', 'White', 'Red', 'Forest Green',
      'Royal Blue', 'Gold', 'Lilac', 'Light Blue', 'Light Pink', 'Army', 'Black Camo', 'Forest Camo',
    ],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 102,
    slug: 'new-states-apparel-super-blend-full-zip-hooded-sweatshirt-9600',
    name: 'NSA Full Zip Hoodie 9600',
    shortCode: 'NSA 9600',
    category: 'Jacket & Hoodies',
    specBadge: '270gsm Zipper · 7 Warna',
    colors: ['Black', 'Navy', 'Sport Grey', 'Maroon', 'Forest Green', 'Black Camo', 'Forest Camo'],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 122,
    slug: 'new-states-apparel-windbreaker-9810',
    name: 'NSA Windbreaker Jacket 9810',
    shortCode: 'NSA 9810',
    category: 'Jacket & Hoodies',
    specBadge: '82gsm Jaket Windbreaker',
    colors: ['Black', 'Navy', 'Maroon', 'Black-Forest Camo'],
    sides: ['front', 'back', 'left', 'right'],
  },
  {
    id: 123,
    slug: 'new-states-apparel-coaches-jacket-9820',
    name: 'NSA Coaches Jacket 9820',
    shortCode: 'NSA 9820',
    category: 'Jacket & Hoodies',
    specBadge: 'Nylon Outdoor Jacket',
    colors: ['Black', 'Navy', 'Forest Camo'],
    sides: ['front', 'back', 'left', 'right'],
  },
  {
    id: 127,
    slug: 'new-states-apparel-bomber-jacket-9830',
    name: 'NSA Bomber Jacket 9830',
    shortCode: 'NSA 9830',
    category: 'Jacket & Hoodies',
    specBadge: 'Bomber Jacket',
    colors: ['Black-White', 'Army', 'Black', 'Navy'],
    sides: ['front', 'back', 'left', 'right'],
  },
  {
    id: 96,
    slug: 'new-states-apparel-premium-cotton-polo-shirt-8100',
    name: 'NSA Premium Cotton Polo 8100',
    shortCode: 'NSA 8100',
    category: 'Polo T-Shirt',
    specBadge: '200gsm Lacoste · 14 Warna',
    colors: ['Black', 'White', 'Navy', 'Maroon', 'Red', 'Royal Blue', 'Sport Grey', 'Irish Green', 'Forest Green'],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 139,
    slug: 'new-states-apparel-easy-care-polo-shirt-8165',
    name: 'NSA Easy Care Polo 8165',
    shortCode: 'NSA 8165',
    category: 'Polo T-Shirt',
    specBadge: '200gsm Seragam · 18 Warna',
    colors: ['Black', 'White', 'Navy', 'Maroon', 'Sport Grey', 'Irish Green', 'Forest Green', 'Royal Blue'],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 138,
    slug: 'new-states-apparel-dri-fit-t-shirt-2720',
    name: 'NSA Dri-Fit Sport 2720',
    shortCode: 'NSA 2720',
    category: 'Sport T-Shirts',
    specBadge: '150gsm Polyester · 28 Warna',
    colors: [
      'Black', 'White', 'Navy', 'Red', 'Royal Blue', 'Maroon', 'Orange', 'Neon Green',
      'Aqua Sky', 'Carolina Blue', 'Charcoal', 'Lilac', 'Irish Green', 'Daisy',
      'Forest Green', 'Gold', 'Sapphire', 'Military Green', 'Light Pink',
    ],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 130,
    slug: 'new-states-apparel-dri-fit-t-shirt-2700',
    name: 'NSA Dri-Fit 2700',
    shortCode: 'NSA 2700',
    category: 'Sport T-Shirts',
    specBadge: '150gsm Sport',
    colors: ['Black', 'White', 'Navy', 'Gold', 'Neon Green', 'Red'],
    sides: ['front', 'back', 'left', 'right'],
  },
  {
    id: 131,
    slug: 'new-states-apparel-dri-fit-t-shirt-2701',
    name: 'NSA Dri-Fit Two-Tone 2701',
    shortCode: 'NSA 2701',
    category: 'Sport T-Shirts',
    specBadge: '150gsm Raglan Sport',
    colors: ['Orange - Charcoal', 'Gold - Grey'],
    sides: ['front', 'back', 'left', 'right'],
  },
  {
    id: 29,
    slug: '6089m-premium-classic-snapback',
    name: 'Yupoong 6089M Classic Snapback',
    shortCode: 'Snapback 6089M',
    category: 'Headwear',
    specBadge: 'Topi Snapback · 9 Warna',
    colors: ['Black', 'Navy', 'Maroon', 'Royal', 'Spruce', 'Dark Grey', 'Red', 'White', 'Dark Heather'],
    sides: ['front', 'back', 'left', 'right'],
  },
];

const ALLOWED_CITITEX_HOSTS = new Set(['cititex.com', 'www.cititex.com', 'sys3.cititex.com']);
const ALLOWED_CITITEX_PATH_PREFIXES = ['/master/api/v1/uploads/', '/api/uploads/', '/assets/'];

export function isAllowedCititexAssetUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl.trim());
    if (u.protocol !== 'https:') return false;
    if (u.username || u.password || u.port) return false;
    if (!ALLOWED_CITITEX_HOSTS.has(u.hostname.toLowerCase())) return false;
    if (u.pathname.includes('..')) return false;
    return ALLOWED_CITITEX_PATH_PREFIXES.some((prefix) => u.pathname.startsWith(prefix));
  } catch {
    return false;
  }
}

/**
 * Unwraps Cititex `/_next/image?url=...` links or validates direct Cititex asset URLs.
 * Returns a clean, verified HTTPS URL or `null` if rejected (SSRF protection).
 */
export function normalizeCititexImageRequestUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (!ALLOWED_CITITEX_HOSTS.has(parsed.hostname.toLowerCase())) return null;

    if (parsed.pathname === '/_next/image') {
      const inner = parsed.searchParams.get('url');
      if (!inner) return null;
      const resolved = inner.startsWith('/') ? `https://cititex.com${inner}` : inner;
      return isAllowedCititexAssetUrl(resolved) ? resolved : null;
    }

    return isAllowedCititexAssetUrl(trimmed) ? parsed.toString() : null;
  } catch {
    if (trimmed.startsWith('/master/api/v1/uploads/') || trimmed.startsWith('/api/uploads/')) {
      const candidate = `https://cititex.com${trimmed}`;
      return isAllowedCititexAssetUrl(candidate) ? candidate : null;
    }
    return null;
  }
}

export function buildCititexAssetUrl(
  productId: number,
  color: string,
  side: CititexWebSideKey = 'front',
  variant: 'master' | 'thumb' = 'master'
): string {
  const safeId = Math.max(1, Math.round(Number(productId) || 99));
  const safeColor = encodeURIComponent(color.trim() || 'Black');
  if (variant === 'thumb') {
    return `https://cititex.com/api/uploads/category/album/front_side/${safeId}-${safeColor}.jpg`;
  }
  return `https://cititex.com/master/api/v1/uploads/category/album/${side}/${safeId}-${safeColor}.jpg`;
}

export function formatCititexProductTitleFromSlug(slug: string): string {
  return slug
    .replace(/^new-states-apparel-/i, 'nsa-')
    .split('-')
    .filter(Boolean)
    .map((part) => (part.toUpperCase() === 'NSA' ? 'NSA' : part.charAt(0).toUpperCase() + part.slice(1)))
    .join(' ');
}

export function inferCititexCategoryFromSlug(slug: string): CititexWebCategoryGroup {
  const s = slug.toLowerCase();
  if (s.includes('hood') || s.includes('sweatshirt') || s.includes('jacket') || s.includes('windbreaker') || s.includes('bomber')) {
    return 'Jacket & Hoodies';
  }
  if (s.includes('polo')) return 'Polo T-Shirt';
  if (s.includes('dri-fit') || s.includes('sport')) return 'Sport T-Shirts';
  if (s.includes('snapback') || s.includes('flexfit') || s.includes('hat') || s.includes('yupoong')) {
    return 'Headwear';
  }
  return 'T-Shirts';
}

export function parseCititexSitemapXml(
  xml: string
): Array<{ id: number; slug: string; colors: string[] }> {
  const map = new Map<number, { id: number; slug: string; colors: Set<string> }>();
  const locRegex = /<loc>([^<]+)<\/loc>/gi;
  let match: RegExpExecArray | null;
  while ((match = locRegex.exec(xml)) !== null) {
    const rawUrl = match[1].replace(/&amp;/g, '&').trim();
    if (!rawUrl.includes('/id/product/')) continue;
    try {
      const u = new URL(rawUrl);
      const prodMatch = u.pathname.match(/\/id\/product\/(.+)-(\d+)$/);
      if (!prodMatch) continue;
      const slug = prodMatch[1];
      const id = Number(prodMatch[2]);
      if (!Number.isFinite(id) || id <= 0) continue;
      if (!map.has(id)) {
        map.set(id, { id, slug, colors: new Set() });
      }
      const colorParam = u.searchParams.get('color');
      if (colorParam && colorParam.trim() && colorParam.trim().toLowerCase() !== 'new color') {
        map.get(id)!.colors.add(colorParam.trim());
      }
    } catch {
      // ignore malformed loc entry
    }
  }
  return [...map.values()].map((item) => ({
    id: item.id,
    slug: item.slug,
    colors: [...item.colors],
  }));
}

export function mergeCititexCatalogWithSitemap(
  sitemapProducts: Array<{ id: number; slug: string; colors: string[] }>
): CititexWebProduct[] {
  const byId = new Map<number, CititexWebProduct>();
  for (const prod of CURATED_CITITEX_WEB_PRODUCTS) {
    byId.set(prod.id, {
      ...prod,
      colors: [...prod.colors],
      sides: [...prod.sides],
    });
  }

  for (const live of sitemapProducts) {
    const existing = byId.get(live.id);
    if (existing) {
      const mergedColors = new Set<string>(existing.colors);
      for (const c of live.colors) mergedColors.add(c);
      existing.colors = [...mergedColors];
      if (!existing.slug && live.slug) existing.slug = live.slug;
    } else {
      byId.set(live.id, {
        id: live.id,
        slug: live.slug,
        name: formatCititexProductTitleFromSlug(live.slug),
        shortCode: live.slug.split('-').pop()?.toUpperCase() || `CIT-${live.id}`,
        category: inferCititexCategoryFromSlug(live.slug),
        specBadge: 'Cititex Live Web',
        colors: live.colors.length > 0 ? live.colors : ['Black', 'White'],
        sides: ['front', 'back', 'left', 'right'],
      });
    }
  }

  return [...byId.values()];
}

