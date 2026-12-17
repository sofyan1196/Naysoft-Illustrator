import { round2 } from './geometry';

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
  | 'multi_sheet'
  | 'mockup_only'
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
  source: 'builtin' | 'local';
  filePath?: string;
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

  if (mode === 'multi_sheet') return `cititex-multi-sisi-${safeBase || 'order'}.png`;
  if (mode === 'mockup_only') return `mockup-${safeBase || 'kaos'}-${sideSlug}.png`;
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
