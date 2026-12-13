import { getObjectBounds, round2 } from './geometry';
import { computeEffectiveDpi } from './imageTrace';
import {
  DEFAULT_SWATCHES,
  hexToCmykIcc,
  isOutOfGamut,
} from './colorManagement';
import {
  ArtboardItem,
  ColorSwatch,
  DocumentUnit,
  IccProfileInfo,
  PrintSettings,
  VectorDocument,
  VectorObject,
} from './types';

export function isCutContourOrDieObject(obj: VectorObject): boolean {
  const role = typeof obj.metadata?.productionRole === 'string' ? obj.metadata.productionRole : '';
  return (
    obj.strokeSwatchId === 'sw_spot_cut' ||
    role === 'CutContour' ||
    role === 'DieCut' ||
    /^(cutcontour|diecut)/i.test(obj.name)
  );
}

export const PX_PER_INCH = 72; // Vector print studio standard (1 pt = 1 px at 72 DPI)
export const MM_PER_INCH = 25.4;

export const UNIT_LABELS: Record<DocumentUnit, string> = {
  px: 'px',
  mm: 'mm',
  cm: 'cm',
  in: 'in',
  pt: 'pt',
  pica: 'pc',
};

export const DEFAULT_PRINT_SETTINGS: PrintSettings = {
  unit: 'px',
  bleedPx: round2((3 / MM_PER_INCH) * PX_PER_INCH), // 3 mm = ~8.5 px
  safeMarginPx: round2((5 / MM_PER_INCH) * PX_PER_INCH), // 5 mm = ~14.17 px
  showBleed: false,
  showSafeArea: false,
  showCropMarks: false,
  showRegistrationMarks: false,
  showColorBars: false,
  overprintPreview: false,
  softProofing: false,
  iccProfileId: 'fogra39',
  renderingIntent: 'relative-colorimetric',
  separations: {
    enabled: false,
    c: true,
    m: true,
    y: true,
    k: true,
    spots: {},
  },
};

export interface PrintPaperPreset {
  id: string;
  name: string;
  category: 'Standar ISO' | 'Folio / Lokal' | 'Spanduk & Large Format' | 'Digital';
  widthPx: number;
  heightPx: number;
  defaultUnit: DocumentUnit;
  recommendedBleedMm: number;
}

const mmToPx = (mm: number) => Math.round((mm / MM_PER_INCH) * PX_PER_INCH);

export const PRINT_PAPER_PRESETS: PrintPaperPreset[] = [
  { id: 'a4', name: 'A4 (210 × 297 mm)', category: 'Standar ISO', widthPx: mmToPx(210), heightPx: mmToPx(297), defaultUnit: 'mm', recommendedBleedMm: 3 },
  { id: 'a3', name: 'A3 (297 × 420 mm)', category: 'Standar ISO', widthPx: mmToPx(297), heightPx: mmToPx(420), defaultUnit: 'mm', recommendedBleedMm: 3 },
  { id: 'a5', name: 'A5 (148 × 210 mm)', category: 'Standar ISO', widthPx: mmToPx(148), heightPx: mmToPx(210), defaultUnit: 'mm', recommendedBleedMm: 3 },
  { id: 'a6', name: 'A6 (105 × 148 mm)', category: 'Standar ISO', widthPx: mmToPx(105), heightPx: mmToPx(148), defaultUnit: 'mm', recommendedBleedMm: 3 },
  { id: 'f4', name: 'F4 / Folio (215 × 330 mm)', category: 'Folio / Lokal', widthPx: mmToPx(215), heightPx: mmToPx(330), defaultUnit: 'mm', recommendedBleedMm: 3 },
  { id: 'banner_3x1', name: 'Spanduk 300 × 100 cm (Skala 1:4)', category: 'Spanduk & Large Format', widthPx: mmToPx(750), heightPx: mmToPx(250), defaultUnit: 'cm', recommendedBleedMm: 5 },
  { id: 'xbanner', name: 'X-Banner 60 × 160 cm (Skala 1:4)', category: 'Spanduk & Large Format', widthPx: mmToPx(150), heightPx: mmToPx(400), defaultUnit: 'cm', recommendedBleedMm: 5 },
  { id: 'poster_900', name: 'Kanvas Poster (900 × 640 px)', category: 'Digital', widthPx: 900, heightPx: 640, defaultUnit: 'px', recommendedBleedMm: 3 },
  { id: 'ig_square', name: 'Media Sosial (1080 × 1080 px)', category: 'Digital', widthPx: 1080, heightPx: 1080, defaultUnit: 'px', recommendedBleedMm: 0 },
];

export function pxToUnit(px: number, unit: DocumentUnit): number {
  switch (unit) {
    case 'px':
    case 'pt':
      return px;
    case 'in':
      return px / PX_PER_INCH;
    case 'mm':
      return (px / PX_PER_INCH) * MM_PER_INCH;
    case 'cm':
      return (px / PX_PER_INCH) * (MM_PER_INCH / 10);
    case 'pica':
      return px / 12;
  }
}

export function unitToPx(val: number, unit: DocumentUnit): number {
  switch (unit) {
    case 'px':
    case 'pt':
      return val;
    case 'in':
      return val * PX_PER_INCH;
    case 'mm':
      return (val / MM_PER_INCH) * PX_PER_INCH;
    case 'cm':
      return (val / (MM_PER_INCH / 10)) * PX_PER_INCH;
    case 'pica':
      return val * 12;
  }
}

export function formatUnitValue(px: number, unit: DocumentUnit): string {
  const val = pxToUnit(px, unit);
  if (unit === 'px' || unit === 'pt') return `${Math.round(val * 10) / 10}`;
  if (unit === 'in' || unit === 'cm') return val.toFixed(2);
  return val.toFixed(1);
}

export function getPrintSettings(doc: VectorDocument): PrintSettings {
  return {
    ...DEFAULT_PRINT_SETTINGS,
    ...(doc.printSettings ?? {}),
    separations: {
      ...DEFAULT_PRINT_SETTINGS.separations,
      ...(doc.printSettings?.separations ?? {}),
      spots: { ...(doc.printSettings?.separations?.spots ?? {}) },
    },
  };
}

export type PreflightSeverity = 'error' | 'warning' | 'info';

export type PreflightIssueCode =
  | 'LIVE_FONT_NOT_OUTLINED'
  | 'MISSING_LINKED_IMAGE'
  | 'LOW_IMAGE_RESOLUTION'
  | 'INSUFFICIENT_BLEED'
  | 'OUT_OF_TRIM_BOUNDARY'
  | 'OUT_OF_GAMUT_COLOR'
  | 'HIGH_INK_COVERAGE'
  | 'TRANSPARENCY_BLENDING'
  | 'HAIRLINE_STROKE'
  | 'CUTCONTOUR_MISSING_OVERPRINT'
  | 'EFFECTS_RASTERIZATION';

export interface PreflightIssue {
  id: string;
  code: PreflightIssueCode;
  severity: PreflightSeverity;
  title: string;
  detail: string;
  recommendation: string;
  objectIds: string[];
  fixAction?:
    | 'outlineFonts'
    | 'apply3mmBleed'
    | 'enableOverprintOrFlatten'
    | 'convertGamut'
    | 'fixCutContourOverprint';
}

export interface PreflightReport {
  score: number; // 0..100 readiness
  errors: number;
  warnings: number;
  infos: number;
  issues: PreflightIssue[];
  checkedObjects: number;
  spotPlates: ColorSwatch[];
  maxDetectedInkPct: number;
}

export function runPreflightCheck(
  doc: VectorDocument,
  customProfiles: IccProfileInfo[] = []
): PreflightReport {
  const ps = getPrintSettings(doc);
  const swatches = doc.swatches ?? DEFAULT_SWATCHES;
  const artboards: ArtboardItem[] =
    doc.artboards && doc.artboards.length > 0
      ? doc.artboards
      : [{ id: 'ab_1', x: 0, y: 0, ...doc.artboard }];

  const visibleObjs = doc.objects.filter((o) => {
    const layer = doc.layers.find((l) => l.id === o.layerId);
    return o.visible && (layer ? layer.visible : true);
  });

  const issues: PreflightIssue[] = [];
  const liveTextIds: string[] = [];
  const missingImageIds: string[] = [];
  const lowResImageIds: string[] = [];
  const outOfTrimIds: string[] = [];
  const bleedShortIds: string[] = [];
  const outOfGamutIds: string[] = [];
  const highInkIds: string[] = [];
  const transparencyIds: string[] = [];
  const hairlineIds: string[] = [];
  const cutOverprintIds: string[] = [];
  const rasterFxIds: string[] = [];
  const usedSpotIds = new Set<string>();
  let maxDetectedInkPct = 0;

  const minPrintBleedPx = unitToPx(3, 'mm');

  for (const obj of visibleObjs) {
    if (obj.type === 'text') {
      liveTextIds.push(obj.id);
    } else if (obj.type === 'image') {
      if (obj.embedMode === 'linked' && (obj.linkStatus === 'missing' || !obj.href)) {
        missingImageIds.push(obj.id);
      } else {
        const effDpi = computeEffectiveDpi(
          obj.naturalWidth,
          obj.naturalHeight,
          obj.width * (obj.cropRect?.width ?? 1),
          obj.height * (obj.cropRect?.height ?? 1)
        );
        if (effDpi < 150) {
          lowResImageIds.push(obj.id);
        }
      }
    }

    if (obj.fillSwatchId) {
      const sw = swatches.find((s) => s.id === obj.fillSwatchId);
      if (sw?.type === 'spot') usedSpotIds.add(sw.id);
    }
    if (obj.strokeSwatchId) {
      const sw = swatches.find((s) => s.id === obj.strokeSwatchId);
      if (sw?.type === 'spot') usedSpotIds.add(sw.id);
    }

    // Color & TAC ink checks
    const colorsToCheck = [obj.fill, obj.stroke].filter((c): c is string => Boolean(c));
    for (const hex of colorsToCheck) {
      const [c, m, y, k] = hexToCmykIcc(hex, ps.iccProfileId, ps.renderingIntent, customProfiles);
      const tac = c + m + y + k;
      if (tac > maxDetectedInkPct) maxDetectedInkPct = tac;
      if (tac > 295 && !highInkIds.includes(obj.id)) {
        highInkIds.push(obj.id);
      }
      if (isOutOfGamut(hex, ps.iccProfileId, ps.renderingIntent, customProfiles) && !outOfGamutIds.includes(obj.id)) {
        outOfGamutIds.push(obj.id);
      }
    }

    if (obj.opacity < 0.99 || (obj.blendMode && obj.blendMode !== 'normal')) {
      transparencyIds.push(obj.id);
    }

    if (obj.effects?.dropShadow?.enabled || (obj.effects?.blur && obj.effects.blur > 0)) {
      rasterFxIds.push(obj.id);
    }

    const isCutLine = isCutContourOrDieObject(obj);
    if (isCutLine && (!obj.overprintStroke || obj.fill !== null)) {
      cutOverprintIds.push(obj.id);
    }

    if (obj.stroke && obj.strokeWidth > 0 && obj.strokeWidth < 0.35 && !isCutLine) {
      hairlineIds.push(obj.id);
    }

    // Geometry placement vs Artboard Trim & Bleed
    const b = getObjectBounds(obj);
    const matchingAb =
      artboards.find(
        (ab) =>
          b.x + b.width >= ab.x - 40 &&
          b.x <= ab.x + ab.width + 40 &&
          b.y + b.height >= ab.y - 40 &&
          b.y <= ab.y + ab.height + 40
      ) ?? artboards[0];

    if (matchingAb) {
      const completelyOutside =
        b.x + b.width < matchingAb.x ||
        b.x > matchingAb.x + matchingAb.width ||
        b.y + b.height < matchingAb.y ||
        b.y > matchingAb.y + matchingAb.height;
      if (completelyOutside) {
        outOfTrimIds.push(obj.id);
      } else {
        // Object touches trim edge — check if bleed is insufficient
        const touchesEdge =
          b.x <= matchingAb.x + 2 ||
          b.y <= matchingAb.y + 2 ||
          b.x + b.width >= matchingAb.x + matchingAb.width - 2 ||
          b.y + b.height >= matchingAb.y + matchingAb.height - 2;
        if (touchesEdge && (!ps.showBleed || ps.bleedPx < minPrintBleedPx - 0.5)) {
          bleedShortIds.push(obj.id);
        }
      }
    }
  }

  if (liveTextIds.length > 0) {
    issues.push({
      id: 'pf_fonts',
      code: 'LIVE_FONT_NOT_OUTLINED',
      severity: 'error',
      title: `${liveTextIds.length} objek teks belum di-outline`,
      detail: 'Font aktif berisiko berubah atau hilang ketika file dibuka di mesin RIP percetakan.',
      recommendation: 'Konversi seluruh teks menjadi path kurva (Create Outlines / Ctrl+Shift+O) sebelum ekspor PDF/AI.',
      objectIds: liveTextIds,
      fixAction: 'outlineFonts',
    });
  }

  if (missingImageIds.length > 0) {
    issues.push({
      id: 'pf_missing_img',
      code: 'MISSING_LINKED_IMAGE',
      severity: 'error',
      title: `${missingImageIds.length} tautan gambar hilang (Missing Link)`,
      detail: 'Gambar tertaut tidak ditemukan atau rusak sehingga hasil cetak akan kosong.',
      recommendation: 'Pilih gambar lalu klik Relink / Tanam Gambar (Embed) di panel Properti.',
      objectIds: missingImageIds,
    });
  }

  if (lowResImageIds.length > 0) {
    issues.push({
      id: 'pf_low_dpi',
      code: 'LOW_IMAGE_RESOLUTION',
      severity: 'warning',
      title: `${lowResImageIds.length} gambar raster beresolusi rendah (< 150 DPI)`,
      detail: 'Gambar raster yang diperbesar melebihi 150 DPI efektif berisiko pecah saat dicetak.',
      recommendation: 'Perkecil dimensi gambar, ganti dengan file beresolusi tinggi, atau lakukan Image Trace ke vektor.',
      objectIds: lowResImageIds,
    });
  }

  if (bleedShortIds.length > 0) {
    issues.push({
      id: 'pf_bleed',
      code: 'INSUFFICIENT_BLEED',
      severity: 'warning',
      title: `${bleedShortIds.length} objek menyentuh tepi potong tanpa Bleed 3 mm`,
      detail: 'Pemotongan kertas dapat meninggalkan tepi putih tipis jika bleed aktif kurang dari 3 mm.',
      recommendation: 'Aktifkan Bleed minimal 3 mm dan lebarkan objek latar hingga garis merah Bleed.',
      objectIds: bleedShortIds,
      fixAction: 'apply3mmBleed',
    });
  }

  if (outOfTrimIds.length > 0) {
    issues.push({
      id: 'pf_out_trim',
      code: 'OUT_OF_TRIM_BOUNDARY',
      severity: 'warning',
      title: `${outOfTrimIds.length} objek berada di luar area artboard cetak`,
      detail: 'Objek yang berada di luar batas artboard tidak akan tercetak pada lembar trim.',
      recommendation: 'Geser objek ke dalam Trim/Safe Area atau hapus objek sisa di pasteboard.',
      objectIds: outOfTrimIds,
    });
  }

  if (outOfGamutIds.length > 0) {
    issues.push({
      id: 'pf_gamut',
      code: 'OUT_OF_GAMUT_COLOR',
      severity: 'warning',
      title: `${outOfGamutIds.length} objek memakai warna di luar gamut profil ${ps.iccProfileId.toUpperCase()}`,
      detail: 'Warna RGB neon/jenuh akan tampak lebih redup saat dicetak CMYK.',
      recommendation: 'Aktifkan Soft Proofing atau konversi warna ke gamut profil CMYK aktif.',
      objectIds: outOfGamutIds,
      fixAction: 'convertGamut',
    });
  }

  if (highInkIds.length > 0) {
    issues.push({
      id: 'pf_tac',
      code: 'HIGH_INK_COVERAGE',
      severity: 'info',
      title: `${highInkIds.length} objek mendekati batas tinta tinggi (${maxDetectedInkPct}% TAC)`,
      detail: 'Total liputan tinta di atas 295% dapat memperlambat pengeringan pada kertas tipis.',
      recommendation: 'Gunakan Rich Black terkontrol atau profil Coated FOGRA39 untuk membatasi TAC.',
      objectIds: highInkIds,
    });
  }

  if (transparencyIds.length > 0) {
    issues.push({
      id: 'pf_transp',
      code: 'TRANSPARENCY_BLENDING',
      severity: 'info',
      title: `${transparencyIds.length} objek memakai transparansi / Blend Mode`,
      detail: 'PDF/X-1a atau EPS lama tidak mendukung live transparency tanpa flattening.',
      recommendation: 'Gunakan PDF 1.4+ atau ratakan transparansi / aktifkan Overprint Preview.',
      objectIds: transparencyIds,
    });
  }

  if (rasterFxIds.length > 0) {
    issues.push({
      id: 'pf_fx',
      code: 'EFFECTS_RASTERIZATION',
      severity: 'info',
      title: `${rasterFxIds.length} objek memakai efek Drop Shadow / Gaussian Blur`,
      detail: 'Efek SVG akan dirasterisasi pada mesin RIP atau saat diekspor ke PNG/EPS.',
      recommendation: 'Gunakan Expand Appearance jika membutuhkan bentuk vektor murni untuk cutting.',
      objectIds: rasterFxIds,
    });
  }

  if (hairlineIds.length > 0) {
    issues.push({
      id: 'pf_hairline',
      code: 'HAIRLINE_STROKE',
      severity: 'warning',
      title: `${hairlineIds.length} objek memiliki garis sangat tipis (< 0.35 pt)`,
      detail: 'Garis hairline di bawah 0.35 pt berisiko putus pada cetak offset atau sablon.',
      recommendation: 'Naikkan ketebalan stroke minimal ke 0.5 pt (kecuali untuk garis CutContour).',
      objectIds: hairlineIds,
    });
  }

  if (cutOverprintIds.length > 0) {
    issues.push({
      id: 'pf_cut_overprint',
      code: 'CUTCONTOUR_MISSING_OVERPRINT',
      severity: 'warning',
      title: `${cutOverprintIds.length} garis CutContour/DieCut belum Overprint atau masih berisi Fill`,
      detail: 'Garis potong tanpa Overprint Stroke dapat melubangi (knockout) tinta latar di bawahnya saat diproses RIP.',
      recommendation: 'Aktifkan Overprint Stroke dan kosongkan Fill pada seluruh garis CutContour/DieCut.',
      objectIds: cutOverprintIds,
      fixAction: 'fixCutContourOverprint',
    });
  }

  const errors = issues.filter((i) => i.severity === 'error').length;
  const warnings = issues.filter((i) => i.severity === 'warning').length;
  const infos = issues.filter((i) => i.severity === 'info').length;
  const score = Math.max(15, 100 - errors * 22 - warnings * 10 - infos * 3);

  const spotPlates = swatches.filter((s) => s.type === 'spot' && usedSpotIds.has(s.id));

  return {
    score,
    errors,
    warnings,
    infos,
    issues,
    checkedObjects: visibleObjs.length,
    spotPlates,
    maxDetectedInkPct,
  };
}
