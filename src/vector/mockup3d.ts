import type { MockupPlacement, MockupSide } from './cititexMockup';

export type GarmentType3D = 'tshirt' | 'oversize' | 'longsleeve' | 'hoodie' | 'polo';
export type CameraAnglePreset3D = 'front' | 'quarter_left' | 'quarter_right' | 'back' | 'sleeve_left' | 'sleeve_right';

export interface CameraPose3D {
  azimuthRad: number;
  elevationRad: number;
  distance: number;
  targetY: number;
  label: string;
}

export const CAMERA_PRESETS_3D: Record<CameraAnglePreset3D, CameraPose3D> = {
  front: { azimuthRad: 0, elevationRad: 0.08, distance: 2.75, targetY: 0.0, label: 'Depan' },
  quarter_left: { azimuthRad: -0.58, elevationRad: 0.14, distance: 2.72, targetY: 0.0, label: '3/4 Kiri' },
  quarter_right: { azimuthRad: 0.58, elevationRad: 0.14, distance: 2.72, targetY: 0.0, label: '3/4 Kanan' },
  back: { azimuthRad: Math.PI, elevationRad: 0.08, distance: 2.75, targetY: 0.0, label: 'Belakang' },
  sleeve_left: { azimuthRad: -Math.PI / 2 - 0.18, elevationRad: 0.16, distance: 2.38, targetY: 0.18, label: 'Lengan Kiri' },
  sleeve_right: { azimuthRad: Math.PI / 2 + 0.18, elevationRad: 0.16, distance: 2.38, targetY: 0.18, label: 'Lengan Kanan' },
};

const GARMENT_COLOR_MAP: Array<{ pattern: RegExp; hex: string }> = [
  { pattern: /\b(putih|white|broken white|off white)\b/i, hex: '#F3F4F6' },
  { pattern: /\b(hitam|black|jet black)\b/i, hex: '#1F2227' },
  { pattern: /\b(charcoal|dark grey|dark gray|abu tua|titanium|graphite)\b/i, hex: '#3D424A' },
  { pattern: /\b(sport grey|sport gray|abu|heather grey|ash grey|mist|silver|grey|gray)\b/i, hex: '#A5ABB3' },
  { pattern: /\b(navy|biru navy|dongker|biru tua|dark blue)\b/i, hex: '#243B67' },
  { pattern: /\b(royal blue|royal|biru benhur|biru elektrik|cobalt)\b/i, hex: '#2351A6' },
  { pattern: /\b(carolina blue|light blue|biru muda|sky blue|baby blue)\b/i, hex: '#7DA9D6' },
  { pattern: /\b(sapphire|turquoise|tosca|toska|teal|aqua)\b/i, hex: '#1F8A9C' },
  { pattern: /\b(maroon|marun|merah marun|burgundy|wine)\b/i, hex: '#5E202B' },
  { pattern: /\b(cardinal|crimson|merah cabe|merah|red)\b/i, hex: '#A8262A' },
  { pattern: /\b(light pink|baby pink|dusty pink|pink muda|sakura|pink)\b/i, hex: '#DFA6B4' },
  { pattern: /\b(magenta|fuchsia|heliconia|fanta)\b/i, hex: '#B52B6B' },
  { pattern: /\b(forest green|bottle green|hijau botol|hijau tua|dark green)\b/i, hex: '#1E3F31' },
  { pattern: /\b(military green|army|hijau army|olive|moss)\b/i, hex: '#4B5239' },
  { pattern: /\b(sage|hijau sage|mint)\b/i, hex: '#8EA28E' },
  { pattern: /\b(irish green|kelly green|hijau|green)\b/i, hex: '#257A4B' },
  { pattern: /\b(sand|beige|cream|krem|khaki|oatmeal|natural)\b/i, hex: '#D6C7B2' },
  { pattern: /\b(dark chocolate|cokelat tua|coklat tua|espresso|brown|cokelat|coklat)\b/i, hex: '#4A3327' },
  { pattern: /\b(daisy|gold|mustard|kuning|yellow)\b/i, hex: '#DDA92A' },
  { pattern: /\b(orange|oranye|jingga|terracotta|bata)\b/i, hex: '#C85E28' },
  { pattern: /\b(lilac|lavender|ungu muda)\b/i, hex: '#A594C2' },
  { pattern: /\b(purple|ungu|plum)\b/i, hex: '#4E2C66' },
  { pattern: /\b(biru|blue)\b/i, hex: '#29579C' },
];

export function detectGarmentType3D(
  productName: string,
  templateName = ''
): GarmentType3D {
  const combined = `${productName} ${templateName}`.toLowerCase();
  if (/\b(hoodie|sweater|sweatshirt|crewneck|pullover|fleece|jaket)\b/.test(combined)) {
    return 'hoodie';
  }
  if (/\b(polo|wangki|kerah)\b/.test(combined)) {
    return 'polo';
  }
  if (/\b(long sleeve|longsleeve|lengan panjang|\bls\b)\b/.test(combined)) {
    return 'longsleeve';
  }
  if (/\b(oversize|oversized|boxy|drop shoulder|heavyweight 20s|7280)\b/.test(combined)) {
    return 'oversize';
  }
  return 'tshirt';
}

export function getGarmentTypeLabel3D(type: GarmentType3D): string {
  switch (type) {
    case 'oversize':
      return 'Kaos Oversize';
    case 'longsleeve':
      return 'Lengan Panjang';
    case 'hoodie':
      return 'Hoodie / Crewneck';
    case 'polo':
      return 'Kaos Polo';
    default:
      return 'Kaos Reguler';
  }
}

export function resolveGarmentColorHex(
  garmentColor = '',
  productName = '',
  templateName = ''
): string {
  const candidates = [garmentColor, templateName, productName];
  for (const text of candidates) {
    if (!text) continue;
    const hexMatch = text.match(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/);
    if (hexMatch) {
      const raw = hexMatch[0].toUpperCase();
      return raw.length === 4
        ? `#${raw[1]}${raw[1]}${raw[2]}${raw[2]}${raw[3]}${raw[3]}`
        : raw;
    }
    for (const entry of GARMENT_COLOR_MAP) {
      if (entry.pattern.test(text)) {
        return entry.hex;
      }
    }
  }
  return '#262930';
}

export function getCameraPresetForSide(side: MockupSide): CameraAnglePreset3D {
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
    default:
      return 'front';
  }
}

export function getPanelForSide(
  side: MockupSide
): 'front' | 'back' | 'sleeve_left' | 'sleeve_right' {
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
    default:
      return 'front';
  }
}

export interface PanelDrawRect {
  cx: number;
  cy: number;
  width: number;
  height: number;
  rotationRad: number;
}

/**
 * Maps a normalized Cititex mockup placement (0..1 relative to flat mockup photo)
 * onto the 3D garment panel texture canvas (front/back/sleeve).
 * Flat garment photos typically pad ~15-18% horizontally and ~8-12% vertically around
 * the torso itself, so we gently rescale normalized coordinates into the torso UV box.
 */
export function mapPlacementToPanelRect(
  placement: MockupPlacement,
  artworkAspect: number,
  panelSize: number,
  panel: 'front' | 'back' | 'sleeve_left' | 'sleeve_right'
): PanelDrawRect {
  const safeAspect = Math.max(0.1, Number.isFinite(artworkAspect) ? artworkAspect : 1);
  if (panel === 'sleeve_left' || panel === 'sleeve_right') {
    const w = Math.max(panelSize * 0.14, Math.min(panelSize * 0.62, panelSize * placement.widthRatio * 1.45));
    const h = w / safeAspect;
    return {
      cx: panelSize * 0.5,
      cy: panelSize * 0.48,
      width: w,
      height: h,
      rotationRad: ((placement.rotationDeg || 0) * Math.PI) / 180,
    };
  }

  // Torso photo typically spans ~0.24..0.76 horizontally (width ~0.52) and ~0.12..0.88 vertically (height ~0.76)
  const normX = (placement.centerX - 0.5) / 0.58 + 0.5;
  const normY = (placement.centerY - 0.13) / 0.78;
  const width = Math.max(
    panelSize * 0.08,
    Math.min(panelSize * 0.86, (placement.widthRatio / 0.58) * panelSize)
  );
  const height = width / safeAspect;

  return {
    cx: Math.max(0.08, Math.min(0.92, normX)) * panelSize,
    cy: Math.max(0.08, Math.min(0.92, normY)) * panelSize,
    width,
    height,
    rotationRad: ((placement.rotationDeg || 0) * Math.PI) / 180,
  };
}

export function isLightHexColor(hex: string): boolean {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (full.length !== 6) return false;
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62;
}

/**
 * Samples the median/dominant fabric color from a real garment photo data URL
 * (ignoring transparent or near-white studio background pixels near the border).
 */
export function computeDominantFabricHexFromRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): string | null {
  if (!rgba || width < 4 || height < 4) return null;
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let count = 0;

  // Sample central chest region avoiding collar cutout at top and edges
  const x0 = Math.floor(width * 0.34);
  const x1 = Math.floor(width * 0.66);
  const y0 = Math.floor(height * 0.32);
  const y1 = Math.floor(height * 0.68);

  for (let y = y0; y < y1; y += 2) {
    for (let x = x0; x < x1; x += 2) {
      const idx = (y * width + x) * 4;
      const a = rgba[idx + 3];
      if (a < 200) continue;
      sumR += rgba[idx];
      sumG += rgba[idx + 1];
      sumB += rgba[idx + 2];
      count++;
    }
  }
  if (count === 0) return null;
  const r = Math.round(sumR / count);
  const g = Math.round(sumG / count);
  const b = Math.round(sumB / count);
  const toHex = (v: number) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export type StudioBackdrop3D = 'light' | 'white' | 'dark';
export type FabricFinish3D = 'cotton' | 'heavy' | 'smooth';

export interface QuickColorSwatch3D {
  name: string;
  hex: string;
}

export const QUICK_COLORS_3D: QuickColorSwatch3D[] = [
  { name: 'Hitam', hex: '#14161A' },
  { name: 'Putih', hex: '#F3F4F6' },
  { name: 'Navy', hex: '#243B67' },
  { name: 'Abu', hex: '#9BA2AD' },
  { name: 'Maroon', hex: '#682430' },
  { name: 'Army', hex: '#4B543B' },
  { name: 'Royal', hex: '#2351A6' },
  { name: 'Cream', hex: '#DCD0BE' },
];

export interface FabricMaterialParams3D {
  label: string;
  roughness: number;
  sheen: number;
  sheenRoughness: number;
  bumpScale: number;
  foldStrength: number;
}

export function getFabricMaterialParams(finish: FabricFinish3D): FabricMaterialParams3D {
  switch (finish) {
    case 'heavy':
      return {
        label: 'Heavy 16s',
        roughness: 0.94,
        sheen: 0.36,
        sheenRoughness: 0.92,
        bumpScale: 0.011,
        foldStrength: 1.15,
      };
    case 'smooth':
      return {
        label: 'Halus',
        roughness: 0.78,
        sheen: 0.62,
        sheenRoughness: 0.68,
        bumpScale: 0.0035,
        foldStrength: 0.85,
      };
    default:
      return {
        label: 'Katun 24s',
        roughness: 0.89,
        sheen: 0.52,
        sheenRoughness: 0.85,
        bumpScale: 0.0065,
        foldStrength: 1.0,
      };
  }
}

export interface StudioBackdropConfig3D {
  label: string;
  bgHex: number;
  cssBackground: string;
  shadowOpacity: number;
  isLight: boolean;
}

export function getStudioBackdropConfig(backdrop: StudioBackdrop3D): StudioBackdropConfig3D {
  switch (backdrop) {
    case 'white':
      return {
        label: 'Putih',
        bgHex: 0xffffff,
        cssBackground: '#FFFFFF',
        shadowOpacity: 0.24,
        isLight: true,
      };
    case 'dark':
      return {
        label: 'Gelap',
        bgHex: 0x16181e,
        cssBackground: 'radial-gradient(circle at 50% 35%, #232733 0%, #14161C 75%)',
        shadowOpacity: 0.45,
        isLight: false,
      };
    default:
      return {
        label: 'Studio',
        bgHex: 0xebedf2,
        cssBackground: 'radial-gradient(circle at 50% 34%, #F8F9FB 0%, #E7EAF0 66%, #D7DCE4 100%)',
        shadowOpacity: 0.30,
        isLight: true,
      };
  }
}

export const TURNTABLE_ANGLES_3D: CameraAnglePreset3D[] = [
  'front',
  'quarter_left',
  'sleeve_left',
  'back',
  'sleeve_right',
  'quarter_right',
];

export function stepTurntableAngle(
  current: CameraAnglePreset3D,
  deltaSteps: number
): CameraAnglePreset3D {
  const len = TURNTABLE_ANGLES_3D.length;
  const idx = Math.max(0, TURNTABLE_ANGLES_3D.indexOf(current));
  const next = ((idx + deltaSteps) % len + len) % len;
  return TURNTABLE_ANGLES_3D[next];
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (full.length !== 6) return [36, 59, 103];
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ];
}

/**
 * Pure photorealistic cotton dye formula: maps a neutral light-gray studio shirt pixel
 * (reference white-cotton luminance ~214) onto any target Cititex color while preserving
 * authentic fabric folds, ribbed collar shading, softbox sheen highlights, and dark-cloth detail.
 */
export function computeGarmentDyeRgb(
  baseLum: number,
  targetRgb: [number, number, number],
  finish: FabricFinish3D = 'cotton'
): [number, number, number] {
  const [tr, tg, tb] = targetRgb;
  const targetLum = (0.299 * tr + 0.587 * tg + 0.114 * tb) / 255;
  const refLum = 216;
  const shade = Math.max(0.08, Math.min(1.18, baseLum / refLum));

  const contrast = finish === 'heavy' ? 1.28 : finish === 'smooth' ? 1.08 : 1.18;
  const isVeryDark = targetLum < 0.22;
  const isWhite = targetLum > 0.88;

  if (isWhite) {
    const wShade = Math.max(0.18, Math.min(1.04, Math.pow(shade, contrast * 0.85)));
    return [
      Math.min(252, Math.round(tr * wShade)),
      Math.min(252, Math.round(tg * wShade)),
      Math.min(252, Math.round(tb * wShade)),
    ];
  }

  if (isVeryDark) {
    // Rich velvety black/deep-navy shading with soft studio sheen on ridges so folds remain razor-crisp
    const curve = Math.max(0.24, Math.pow(shade, contrast + 0.35));
    const sheenLift = Math.pow(Math.max(0, shade - 0.82), 1.45) * 34;
    const microFold = Math.max(0, shade - 0.45) * 14;
    const r = tr * curve + sheenLift + microFold * 0.96;
    const g = tg * curve + sheenLift + microFold * 0.98;
    const b = tb * curve + sheenLift + microFold * 1.04;
    return [
      Math.max(0, Math.min(255, Math.round(r))),
      Math.max(0, Math.min(255, Math.round(g))),
      Math.max(0, Math.min(255, Math.round(b))),
    ];
  }

  // Mid & saturated colors (Maroon, Army, Royal, Abu, Cream, Navy)
  const curve = Math.pow(shade, contrast);
  const spec = Math.max(0, shade - 0.94) * 115;
  return [
    Math.max(0, Math.min(255, Math.round(tr * curve + spec))),
    Math.max(0, Math.min(255, Math.round(tg * curve + spec))),
    Math.max(0, Math.min(255, Math.round(tb * curve + spec))),
  ];
}

export interface PrintAreaBox3D {
  /** Normalized center X (0..1) inside the 1:1 studio render */
  cx: number;
  /** Normalized center Y (0..1) inside the 1:1 studio render */
  cy: number;
  /** Normalized printable width (0..1) inside the 1:1 studio render */
  width: number;
  /** Normalized printable height (0..1) inside the 1:1 studio render */
  height: number;
  /** Horizontal foreshortening ratio for angled 3D views (1 = straight-on) */
  scaleX: number;
  /** Perspective vertical taper across the width (-0.15..0.15) */
  perspSkew: number;
  /** Subtle chest arc bend in normalized height */
  arcBend: number;
}

/**
 * Calibrated printable chest/back/sleeve boxes matching our exact 1:1 photorealistic
 * ghost-mannequin renders (e.g. hoodie chest stays cleanly above the kangaroo pocket).
 */
export function getGarmentPrintBox3D(
  garmentType: GarmentType3D,
  angle: CameraAnglePreset3D
): PrintAreaBox3D {
  if (angle === 'sleeve_left') {
    return {
      cx: 0.495,
      cy: 0.34,
      width: 0.145,
      height: 0.18,
      scaleX: 0.88,
      perspSkew: -0.05,
      arcBend: 0.012,
    };
  }
  if (angle === 'sleeve_right') {
    return {
      cx: 0.505,
      cy: 0.34,
      width: 0.145,
      height: 0.18,
      scaleX: 0.88,
      perspSkew: 0.05,
      arcBend: 0.012,
    };
  }
  if (angle === 'quarter_left') {
    return {
      cx: 0.465,
      cy: 0.46,
      width: 0.36,
      height: 0.46,
      scaleX: 0.82,
      perspSkew: -0.085,
      arcBend: 0.018,
    };
  }
  if (angle === 'quarter_right') {
    return {
      cx: 0.535,
      cy: 0.46,
      width: 0.36,
      height: 0.46,
      scaleX: 0.82,
      perspSkew: 0.085,
      arcBend: 0.018,
    };
  }
  if (angle === 'back') {
    switch (garmentType) {
      case 'hoodie':
        return { cx: 0.5, cy: 0.54, width: 0.36, height: 0.38, scaleX: 1, perspSkew: 0, arcBend: 0.008 };
      case 'oversize':
        return { cx: 0.5, cy: 0.46, width: 0.40, height: 0.48, scaleX: 1, perspSkew: 0, arcBend: 0.008 };
      case 'longsleeve':
        return { cx: 0.5, cy: 0.46, width: 0.34, height: 0.46, scaleX: 1, perspSkew: 0, arcBend: 0.008 };
      case 'polo':
        return { cx: 0.5, cy: 0.46, width: 0.34, height: 0.46, scaleX: 1, perspSkew: 0, arcBend: 0.008 };
      default:
        return { cx: 0.5, cy: 0.45, width: 0.37, height: 0.50, scaleX: 1, perspSkew: 0, arcBend: 0.008 };
    }
  }
  // Front views
  switch (garmentType) {
    case 'hoodie':
      // Chest print cleanly above the kangaroo pocket seam!
      return { cx: 0.5, cy: 0.425, width: 0.32, height: 0.28, scaleX: 1, perspSkew: 0, arcBend: 0.01 };
    case 'oversize':
      return { cx: 0.5, cy: 0.46, width: 0.40, height: 0.46, scaleX: 1, perspSkew: 0, arcBend: 0.01 };
    case 'longsleeve':
      return { cx: 0.5, cy: 0.46, width: 0.34, height: 0.45, scaleX: 1, perspSkew: 0, arcBend: 0.01 };
    case 'polo':
      // Slightly lower center clearing the 2-button placket nicely
      return { cx: 0.5, cy: 0.51, width: 0.33, height: 0.38, scaleX: 1, perspSkew: 0, arcBend: 0.009 };
    default:
      return { cx: 0.5, cy: 0.46, width: 0.37, height: 0.48, scaleX: 1, perspSkew: 0, arcBend: 0.01 };
  }
}


