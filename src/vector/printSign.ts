import {
  clamp,
  convertObjectToPath,
  createOffsetPath,
  getMultiBounds,
  getObjectBounds,
  round2,
  translateObject,
  uid,
} from './geometry';
import { applyPathfinder } from './pathfinder';
import { unitToPx } from './prepress';
import {
  AnchorPoint,
  ArtboardItem,
  BoundingBox,
  VectorLayer,
  VectorObject,
  VectorPath,
} from './types';

export interface CutContourOptions {
  offsetMm: number;
  strokeWidthPt: number;
  uniteSelected: boolean;
  mode: 'kiss-cut' | 'kiss-and-die';
  dieOffsetMm?: number;
}

export interface CutContourResult {
  objects: VectorObject[];
  layers: VectorLayer[];
  contourIds: string[];
  message: string;
}

function ensureStudioLayer(
  layers: VectorLayer[],
  preferredId: string,
  name: string,
  color: string
): { layers: VectorLayer[]; layer: VectorLayer } {
  const existing = layers.find((l) => l.id === preferredId || l.name.toLowerCase() === name.toLowerCase());
  if (existing) {
    return { layers, layer: existing };
  }
  const created: VectorLayer = {
    id: preferredId,
    name,
    color,
    visible: true,
    locked: false,
  };
  return { layers: [...layers, created], layer: created };
}

/**
 * Generates CutContour (Spot Ink #E11D48, overprint stroke) and optional outer DieCut line
 * around selected vector objects.
 */
export function createCutContourFromSelection(
  objects: VectorObject[],
  selectedIds: string[],
  layers: VectorLayer[],
  options: CutContourOptions = {
    offsetMm: 2.5,
    strokeWidthPt: 0.72,
    uniteSelected: true,
    mode: 'kiss-cut',
    dieOffsetMm: 2.5,
  }
): CutContourResult {
  const targets = objects.filter((o) => selectedIds.includes(o.id));
  if (targets.length === 0) {
    return {
      objects,
      layers,
      contourIds: [],
      message: 'Pilih minimal satu objek untuk dibuatkan garis CutContour.',
    };
  }

  const { layers: nextLayers, layer: cutLayer } = ensureStudioLayer(
    layers,
    'layer_cutcontour',
    'CutContour',
    '#E11D48'
  );

  const offsetPx = unitToPx(Math.max(0, options.offsetMm), 'mm');
  const strokeW = clamp(options.strokeWidthPt || 0.72, 0.25, 4);

  let sourceShapes: VectorObject[] = targets;
  if (options.uniteSelected && targets.length >= 2) {
    const cloned = targets.map((t) => ({ ...t }));
    const united = applyPathfinder(cloned, cloned.map((t) => t.id), 'unite');
    if (united.objects.length > 0) {
      sourceShapes = united.objects;
    }
  }

  const contours: VectorPath[] = [];
  const contourIds: string[] = [];

  for (let i = 0; i < sourceShapes.length; i++) {
    const src = sourceShapes[i];
    const baseContour =
      offsetPx > 0.05
        ? createOffsetPath(src, offsetPx)
        : {
            ...convertObjectToPath(src),
            id: uid('cut'),
            closed: true,
          };

    if (!baseContour || baseContour.points.length < 2) continue;

    const kissId = uid('cut');
    const kissPath: VectorPath = {
      ...baseContour,
      id: kissId,
      name: `CutContour ${i + 1}`,
      fill: null,
      gradient: null,
      patternId: null,
      fillSwatchId: null,
      stroke: '#E11D48',
      strokeSwatchId: 'sw_spot_cut',
      strokeWidth: strokeW,
      strokeDash: 'solid',
      strokeCap: 'round',
      strokeJoin: 'round',
      overprintStroke: true,
      overprintFill: false,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: cutLayer.id,
      groupId: null,
      metadata: { productionRole: 'CutContour', mode: 'kiss-cut' },
    };
    contours.push(kissPath);
    contourIds.push(kissId);

    if (options.mode === 'kiss-and-die') {
      const totalDiePx = unitToPx(
        Math.max(0.5, options.offsetMm + (options.dieOffsetMm ?? 2.5)),
        'mm'
      );
      const dieOffsetPath = createOffsetPath(src, totalDiePx);
      if (dieOffsetPath && dieOffsetPath.points.length >= 2) {
        const dieId = uid('die');
        contours.push({
          ...dieOffsetPath,
          id: dieId,
          name: `DieCut ${i + 1}`,
          fill: null,
          gradient: null,
          patternId: null,
          fillSwatchId: null,
          stroke: '#EC008C',
          strokeSwatchId: 'sw_spot_magenta',
          strokeWidth: Math.max(0.75, strokeW),
          strokeDash: 'dashed',
          strokeCap: 'round',
          strokeJoin: 'round',
          overprintStroke: true,
          opacity: 1,
          rotation: 0,
          visible: true,
          locked: false,
          layerId: cutLayer.id,
          groupId: null,
          metadata: { productionRole: 'DieCut', mode: 'die-cut' },
        });
        contourIds.push(dieId);
      }
    }
  }

  return {
    objects: [...objects, ...contours],
    layers: nextLayers,
    contourIds,
    message:
      contourIds.length > 0
        ? `${contourIds.length} kontur potong (Spot CutContour overprint) berhasil dibuat.`
        : 'Gagal membentuk lintasan kontur dari objek terpilih.',
  };
}

// =========================================================================
// Step-and-Repeat & Auto-Nesting Engine
// =========================================================================

export interface StepAndRepeatOptions {
  rows: number;
  cols: number;
  gapXMm: number;
  gapYMm: number;
  staggerPct?: number; // shifts alternate rows by % of cell width (e.g. 50)
  includeOriginal?: boolean;
}

export interface StepAndRepeatResult {
  objects: VectorObject[];
  placedIds: string[];
  copyCount: number;
}

export function applyStepAndRepeat(
  objects: VectorObject[],
  selectedIds: string[],
  options: StepAndRepeatOptions
): StepAndRepeatResult {
  const targets = objects.filter((o) => selectedIds.includes(o.id));
  if (targets.length === 0) {
    return { objects, placedIds: [], copyCount: 0 };
  }
  const baseBounds = getMultiBounds(targets);
  if (!baseBounds) {
    return { objects, placedIds: [], copyCount: 0 };
  }

  const rows = clamp(Math.round(options.rows), 1, 50);
  const cols = clamp(Math.round(options.cols), 1, 50);
  const gapX = unitToPx(options.gapXMm, 'mm');
  const gapY = unitToPx(options.gapYMm, 'mm');
  const stepX = Math.max(1, baseBounds.width + gapX);
  const stepY = Math.max(1, baseBounds.height + gapY);
  const staggerFactor = clamp((options.staggerPct ?? 0) / 100, -1, 1);

  const clones: VectorObject[] = [];
  const placedIds: string[] = [];

  for (let r = 0; r < rows; r++) {
    const rowShiftX = r % 2 === 1 ? stepX * staggerFactor : 0;
    for (let c = 0; c < cols; c++) {
      if (r === 0 && c === 0 && options.includeOriginal !== false) {
        for (const t of targets) placedIds.push(t.id);
        continue;
      }
      const dx = c * stepX + rowShiftX;
      const dy = r * stepY;
      const cellGroupId = targets.length > 1 ? uid('srgrp') : null;
      for (const t of targets) {
        const nextId = uid('sr');
        placedIds.push(nextId);
        clones.push({
          ...translateObject(t, dx, dy),
          id: nextId,
          name: `${t.name} [${r + 1},${c + 1}]`,
          groupId: cellGroupId,
        });
      }
    }
  }

  return {
    objects: [...objects, ...clones],
    placedIds,
    copyCount: rows * cols,
  };
}

function rotatePoint90CW(pt: { x: number; y: number }, cx: number, cy: number): { x: number; y: number } {
  const dx = pt.x - cx;
  const dy = pt.y - cy;
  return { x: round2(cx - dy), y: round2(cy + dx) };
}

export function rotateObject90CW(obj: VectorObject): VectorObject {
  const b = getObjectBounds(obj);
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;

  if (obj.type === 'rect') {
    const nw = obj.height;
    const nh = obj.width;
    return {
      ...obj,
      x: round2(cx - nw / 2),
      y: round2(cy - nh / 2),
      width: nw,
      height: nh,
    };
  }
  if (obj.type === 'ellipse') {
    return {
      ...obj,
      rx: obj.ry,
      ry: obj.rx,
    };
  }
  if (obj.type === 'path') {
    const rotPt = (p: AnchorPoint): AnchorPoint => {
      const np = rotatePoint90CW(p, cx, cy);
      return {
        x: np.x,
        y: np.y,
        smooth: p.smooth,
        handleIn: p.handleIn ? { dx: -p.handleIn.dy, dy: p.handleIn.dx } : undefined,
        handleOut: p.handleOut ? { dx: -p.handleOut.dy, dy: p.handleOut.dx } : undefined,
      };
    };
    return {
      ...obj,
      points: obj.points.map(rotPt),
      holes: obj.holes?.map((h) => h.map(rotPt)),
    };
  }
  return {
    ...obj,
    rotation: ((obj.rotation || 0) + 90) % 360,
  };
}

export interface NestingOptions {
  marginMm: number;
  spacingMm: number;
  copies: number; // 0 = auto fill sheet
  allowRotate90: boolean;
  packMode: 'unit' | 'items';
}

export interface NestingResult {
  objects: VectorObject[];
  placedIds: string[];
  placedCount: number;
  overflowCount: number;
  utilizationPct: number;
}

/**
 * 2D shelf bin-packing / auto-nesting onto an artboard with configurable margin,
 * spacing, optional 90° grain rotation, and sheet-fill count (copies=0).
 */
export function autoNestObjectsToArtboard(
  objects: VectorObject[],
  selectedIds: string[],
  artboard: ArtboardItem,
  options: NestingOptions
): NestingResult {
  const targets = objects.filter((o) => selectedIds.includes(o.id));
  if (targets.length === 0) {
    return { objects, placedIds: [], placedCount: 0, overflowCount: 0, utilizationPct: 0 };
  }

  const marginPx = Math.max(0, unitToPx(options.marginMm, 'mm'));
  const spacingPx = Math.max(0, unitToPx(options.spacingMm, 'mm'));
  const binX = artboard.x + marginPx;
  const binY = artboard.y + marginPx;
  const binW = Math.max(10, artboard.width - marginPx * 2);
  const binH = Math.max(10, artboard.height - marginPx * 2);

  interface NestUnit {
    items: VectorObject[];
    bounds: BoundingBox;
    area: number;
  }

  const makeUnit = (items: VectorObject[]): NestUnit => {
    const b = getMultiBounds(items) ?? { x: 0, y: 0, width: 20, height: 20 };
    return { items, bounds: b, area: b.width * b.height };
  };

  const baseUnits: NestUnit[] =
    options.packMode === 'items'
      ? targets.map((t) => makeUnit([t]))
      : [makeUnit(targets)];

  const maxAutoCopies = 250;
  const requestedUnits: NestUnit[] = [];
  if (options.copies === 0) {
    const approxCap = Math.min(
      maxAutoCopies,
      Math.max(
        1,
        Math.ceil((binW * binH) / Math.max(25, baseUnits[0].area)) + 4
      )
    );
    for (let i = 0; i < approxCap; i++) {
      requestedUnits.push(baseUnits[i % baseUnits.length]);
    }
  } else {
    const count = clamp(Math.round(options.copies), 1, maxAutoCopies);
    for (let i = 0; i < count; i++) {
      for (const u of baseUnits) requestedUnits.push(u);
    }
  }

  // Sort tallest first (Best-Height-Decreasing shelf heuristic)
  const ordered = [...requestedUnits].sort((a, b) => {
    const maxA = options.allowRotate90 ? Math.max(a.bounds.width, a.bounds.height) : a.bounds.height;
    const maxB = options.allowRotate90 ? Math.max(b.bounds.width, b.bounds.height) : b.bounds.height;
    return maxB - maxA;
  });

  let cursorX = binX;
  let cursorY = binY;
  let shelfH = 0;
  let placedCount = 0;
  let overflowCount = 0;
  let usedArea = 0;
  const placedObjects: VectorObject[] = [];
  const placedIds: string[] = [];

  for (let uIdx = 0; uIdx < ordered.length; uIdx++) {
    let unitItems = ordered[uIdx].items;
    let b = ordered[uIdx].bounds;

    // Optional 90 deg rotation when unit is a single rotatable item or narrow vertical fit
    if (options.allowRotate90 && unitItems.length === 1) {
      const fitsNormal = b.width <= binW && cursorY + b.height <= binY + binH;
      const fitsRotated = b.height <= binW && cursorY + b.width <= binY + binH;
      const shouldPreferFlat = b.height > b.width && fitsRotated;
      const needsWidthFlip = cursorX + b.width > binX + binW && b.height <= binX + binW - cursorX;
      if ((shouldPreferFlat || needsWidthFlip || !fitsNormal) && fitsRotated) {
        const rotated = rotateObject90CW(unitItems[0]);
        unitItems = [rotated];
        b = getObjectBounds(rotated);
      }
    }

    if (b.width > binW || b.height > binH) {
      overflowCount++;
      continue;
    }

    if (cursorX > binX && cursorX + b.width > binX + binW + 0.01) {
      cursorX = binX;
      cursorY += shelfH + spacingPx;
      shelfH = 0;
    }

    if (cursorY + b.height > binY + binH + 0.01) {
      if (options.copies === 0) break;
      overflowCount++;
      continue;
    }

    const dx = round2(cursorX - b.x);
    const dy = round2(cursorY - b.y);
    const unitGroupId = unitItems.length > 1 ? uid('nestgrp') : null;

    for (const item of unitItems) {
      const nid = uid('nest');
      placedIds.push(nid);
      placedObjects.push({
        ...translateObject(item, dx, dy),
        id: nid,
        groupId: unitGroupId,
      });
    }

    placedCount++;
    usedArea += b.width * b.height;
    cursorX += b.width + spacingPx;
    if (b.height > shelfH) shelfH = b.height;
  }

  const remaining = objects.filter((o) => !selectedIds.includes(o.id));
  const utilizationPct = round2(clamp((usedArea / Math.max(1, binW * binH)) * 100, 0, 100));

  return {
    objects: [...remaining, ...placedObjects],
    placedIds,
    placedCount,
    overflowCount,
    utilizationPct,
  };
}

// =========================================================================
// Parametric Structural Packaging Die-Line Templates
// =========================================================================

export type DieLineTemplateId =
  | 'tuck_box'
  | 'mailer_box'
  | 'pillow_box'
  | 'hangtag_sticker';

export interface DieLineTemplateMeta {
  id: DieLineTemplateId;
  name: string;
  subtitle: string;
  defaultParams: {
    widthMm: number;
    depthMm: number;
    heightMm: number;
    bleedMm: number;
    glueTabMm: number;
  };
}

export const DIE_LINE_TEMPLATES: DieLineTemplateMeta[] = [
  {
    id: 'tuck_box',
    name: 'Reverse Tuck Carton Box',
    subtitle: 'Dus kemasan lipat standar (skincare, obat, makanan ringan)',
    defaultParams: { widthMm: 60, depthMm: 35, heightMm: 95, bleedMm: 3, glueTabMm: 12 },
  },
  {
    id: 'mailer_box',
    name: 'E-Flute Mailer Box',
    subtitle: 'Kotak pengiriman lipat dengan sayap pengunci depan & tutup berengsel',
    defaultParams: { widthMm: 110, depthMm: 80, heightMm: 32, bleedMm: 3, glueTabMm: 12 },
  },
  {
    id: 'pillow_box',
    name: 'Pillow Box Kemasan Bantal',
    subtitle: 'Kemasan souvenir & aksesori dengan tutup lengkung Bezier + lubang ibu jari',
    defaultParams: { widthMm: 75, depthMm: 22, heightMm: 105, bleedMm: 3, glueTabMm: 12 },
  },
  {
    id: 'hangtag_sticker',
    name: 'Hangtag & Label Die-Cut',
    subtitle: 'Label produk sudut membulat dengan lubang gantungan & garis lipat aman',
    defaultParams: { widthMm: 55, depthMm: 18, heightMm: 90, bleedMm: 3, glueTabMm: 10 },
  },
];

export interface DieLineGenerationResult {
  objects: VectorObject[];
  layers: VectorLayer[];
  addedIds: string[];
  netSizeMm: { width: number; height: number };
  recommendedArtboardPx: { width: number; height: number };
}

function makeLinePath(
  name: string,
  pts: Array<{ x: number; y: number }>,
  role: 'CutContour' | 'Crease' | 'Bleed',
  layerId: string,
  closed = false,
  groupId: string | null = null
): VectorPath {
  const stroke = role === 'CutContour' ? '#E11D48' : role === 'Crease' ? '#0EA5E9' : '#10B981';
  const strokeDash = role === 'Crease' ? 'dashed' : role === 'Bleed' ? 'dotted' : 'solid';
  return {
    id: uid('dl'),
    type: 'path',
    name,
    points: pts.map((p) => ({ x: round2(p.x), y: round2(p.y) })),
    closed,
    fill: null,
    stroke,
    strokeSwatchId: role === 'CutContour' ? 'sw_spot_cut' : null,
    overprintStroke: role === 'CutContour',
    strokeWidth: role === 'CutContour' ? 0.9 : 0.75,
    strokeDash,
    strokeCap: 'round',
    strokeJoin: 'round',
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId,
    groupId,
    metadata: { productionRole: role },
  };
}

export function generateDieLinePackagingTemplate(
  templateId: DieLineTemplateId,
  params: {
    widthMm: number;
    depthMm: number;
    heightMm: number;
    bleedMm?: number;
    glueTabMm?: number;
  },
  existingObjects: VectorObject[],
  existingLayers: VectorLayer[],
  originPx: { x: number; y: number } = { x: 48, y: 48 }
): DieLineGenerationResult {
  const Wmm = clamp(params.widthMm, 20, 400);
  const Dmm = clamp(params.depthMm, 10, 300);
  const Hmm = clamp(params.heightMm, 20, 400);
  const Bmm = clamp(params.bleedMm ?? 3, 0, 15);
  const Gmm = clamp(params.glueTabMm ?? 12, 6, 30);

  const l1 = ensureStudioLayer(existingLayers, 'layer_dieline_cut', 'Die-Line CutContour', '#E11D48');
  const l2 = ensureStudioLayer(l1.layers, 'layer_dieline_crease', 'Die-Line Crease / Lipat', '#0EA5E9');
  const l3 = ensureStudioLayer(l2.layers, 'layer_dieline_bleed', 'Die-Line Bleed Kemasan', '#10B981');
  const nextLayers = l3.layers;
  const cutLayerId = l1.layer.id;
  const creaseLayerId = l2.layer.id;
  const bleedLayerId = l3.layer.id;

  const groupId = uid('dieline');
  const created: VectorObject[] = [];
  const mm = (v: number) => unitToPx(v, 'mm');
  const ox = originPx.x;
  const oy = originPx.y;

  let netWidthMm = Wmm;
  let netHeightMm = Hmm;

  if (templateId === 'tuck_box') {
    const tuckMm = clamp(Dmm * 0.42, 10, 22);
    const dustMm = clamp(Dmm * 0.72, 12, Dmm);
    const totalFlapTopMm = Dmm + tuckMm;
    netWidthMm = Gmm + Wmm + Dmm + Wmm + Dmm;
    netHeightMm = totalFlapTopMm + Hmm + totalFlapTopMm;

    const x0 = ox;
    const xG = ox + mm(Gmm);
    const x1 = xG + mm(Wmm);
    const x2 = x1 + mm(Dmm);
    const x3 = x2 + mm(Wmm);
    const x4 = x3 + mm(Dmm);

    const yTopEnd = oy;
    const yTopCrease = oy + mm(tuckMm);
    const yBodyTop = yTopCrease + mm(Dmm);
    const yBodyBot = yBodyTop + mm(Hmm);
    const yBotCrease = yBodyBot + mm(Dmm);
    const yBotEnd = yBotCrease + mm(tuckMm);
    const bevel = mm(3);

    // Outer CutContour silhouette
    const cutOutline: Array<{ x: number; y: number }> = [
      // Left glue tab & body left edge
      { x: x0, y: yBodyTop + bevel },
      { x: xG, y: yBodyTop },
      // Top Front Tuck Flap
      { x: xG + mm(2), y: yTopCrease },
      { x: xG + mm(3), y: yTopEnd },
      { x: x1 - mm(3), y: yTopEnd },
      { x: x1 - mm(2), y: yTopCrease },
      { x: x1, y: yBodyTop },
      // Top Right Dust Flap
      { x: x1 + mm(2), y: yBodyTop - mm(dustMm) },
      { x: x2 - mm(2), y: yBodyTop - mm(dustMm) },
      { x: x2, y: yBodyTop },
      // Back panel top edge
      { x: x3, y: yBodyTop },
      // Top Left Dust Flap
      { x: x3 + mm(2), y: yBodyTop - mm(dustMm) },
      { x: x4 - mm(2), y: yBodyTop - mm(dustMm) },
      { x: x4, y: yBodyTop },
      // Far right body edge
      { x: x4, y: yBodyBot },
      // Bottom Left Dust Flap
      { x: x4 - mm(2), y: yBodyBot + mm(dustMm) },
      { x: x3 + mm(2), y: yBodyBot + mm(dustMm) },
      { x: x3, y: yBodyBot },
      // Bottom Back Reverse Tuck Flap
      { x: x3 - mm(2), y: yBotCrease },
      { x: x3 - mm(3), y: yBotEnd },
      { x: x2 + mm(3), y: yBotEnd },
      { x: x2 + mm(2), y: yBotCrease },
      { x: x2, y: yBodyBot },
      // Bottom Right Dust Flap
      { x: x2 - mm(2), y: yBodyBot + mm(dustMm) },
      { x: x1 + mm(2), y: yBodyBot + mm(dustMm) },
      { x: x1, y: yBodyBot },
      // Front bottom edge back to glue tab
      { x: xG, y: yBodyBot },
      { x: x0, y: yBodyBot - bevel },
    ];
    created.push(makeLinePath('CutContour — Reverse Tuck Box', cutOutline, 'CutContour', cutLayerId, true, groupId));

    // Crease lines (vertical panel folds + horizontal top/bottom folds + tuck creases)
    const creases: Array<Array<{ x: number; y: number }>> = [
      [{ x: xG, y: yBodyTop }, { x: xG, y: yBodyBot }],
      [{ x: x1, y: yBodyTop }, { x: x1, y: yBodyBot }],
      [{ x: x2, y: yBodyTop }, { x: x2, y: yBodyBot }],
      [{ x: x3, y: yBodyTop }, { x: x3, y: yBodyBot }],
      [{ x: xG, y: yBodyTop }, { x: x4, y: yBodyTop }],
      [{ x: xG, y: yBodyBot }, { x: x4, y: yBodyBot }],
      [{ x: xG + mm(2), y: yTopCrease }, { x: x1 - mm(2), y: yTopCrease }],
      [{ x: x2 + mm(2), y: yBotCrease }, { x: x3 - mm(2), y: yBotCrease }],
    ];
    creases.forEach((seg, idx) => {
      created.push(makeLinePath(`Crease Lipat ${idx + 1}`, seg, 'Crease', creaseLayerId, false, groupId));
    });
  } else if (templateId === 'mailer_box') {
    const tuckMm = clamp(Hmm * 0.65, 10, 26);
    const wingMm = clamp(Hmm * 0.8, 12, 30);
    netWidthMm = wingMm + Hmm + Wmm + Hmm + wingMm;
    netHeightMm = tuckMm + Dmm + Hmm + Dmm + Hmm + tuckMm;

    const x0 = ox + mm(wingMm);
    const x1 = x0 + mm(Hmm);
    const x2 = x1 + mm(Wmm);
    const x3 = x2 + mm(Hmm);
    const xEnd = x3 + mm(wingMm);

    const y0 = oy;
    const y1 = y0 + mm(tuckMm); // top lid tuck
    const y2 = y1 + mm(Dmm); // lid fold
    const y3 = y2 + mm(Hmm); // spine
    const y4 = y3 + mm(Dmm); // base tray
    const y5 = y4 + mm(Hmm); // front wall
    const y6 = y5 + mm(tuckMm); // front lock tab

    const cutOutline: Array<{ x: number; y: number }> = [
      { x: x1 + mm(3), y: y0 },
      { x: x2 - mm(3), y: y0 },
      { x: x2, y: y1 },
      { x: x2, y: y2 },
      { x: x3, y: y2 },
      { x: x3, y: y3 },
      { x: xEnd, y: y3 + mm(3) },
      { x: xEnd, y: y4 - mm(3) },
      { x: x3, y: y4 },
      { x: x3, y: y5 },
      { x: x2, y: y5 },
      { x: x2 - mm(3), y: y6 },
      { x: x1 + mm(3), y: y6 },
      { x: x1, y: y5 },
      { x: x0, y: y5 },
      { x: x0, y: y4 },
      { x: ox, y: y4 - mm(3) },
      { x: ox, y: y3 + mm(3) },
      { x: x0, y: y3 },
      { x: x0, y: y2 },
      { x: x1, y: y2 },
      { x: x1, y: y1 },
    ];
    created.push(makeLinePath('CutContour — Mailer Box', cutOutline, 'CutContour', cutLayerId, true, groupId));

    const creases: Array<Array<{ x: number; y: number }>> = [
      [{ x: x1, y: y1 }, { x: x2, y: y1 }],
      [{ x: x1, y: y2 }, { x: x2, y: y2 }],
      [{ x: x1, y: y3 }, { x: x2, y: y3 }],
      [{ x: x0, y: y4 }, { x: x3, y: y4 }],
      [{ x: x1, y: y5 }, { x: x2, y: y5 }],
      [{ x: x1, y: y2 }, { x: x1, y: y5 }],
      [{ x: x2, y: y2 }, { x: x2, y: y5 }],
      [{ x: x0, y: y3 }, { x: x0, y: y4 }],
      [{ x: x3, y: y3 }, { x: x3, y: y4 }],
    ];
    creases.forEach((seg, idx) => {
      created.push(makeLinePath(`Crease Mailer ${idx + 1}`, seg, 'Crease', creaseLayerId, false, groupId));
    });
  } else if (templateId === 'pillow_box') {
    const arcBulgeMm = clamp(Dmm * 0.72, 10, 28);
    netWidthMm = Gmm + Wmm * 2;
    netHeightMm = Hmm + arcBulgeMm * 2;

    const xG = ox + mm(Gmm);
    const xMid = xG + mm(Wmm);
    const xEnd = xMid + mm(Wmm);
    const yTop = oy + mm(arcBulgeMm);
    const yBot = yTop + mm(Hmm);
    const bulge = mm(arcBulgeMm);
    const ctrlX = mm(Wmm) * 0.34;

    const pillowPts: AnchorPoint[] = [
      { x: round2(ox), y: round2(yTop + mm(4)) },
      {
        x: round2(xG),
        y: round2(yTop),
        handleOut: { dx: round2(ctrlX), dy: round2(-bulge) },
      },
      {
        x: round2(xMid),
        y: round2(yTop),
        handleIn: { dx: round2(-ctrlX), dy: round2(-bulge) },
        handleOut: { dx: round2(ctrlX), dy: round2(-bulge) },
      },
      {
        x: round2(xEnd),
        y: round2(yTop),
        handleIn: { dx: round2(-ctrlX), dy: round2(-bulge) },
      },
      {
        x: round2(xEnd),
        y: round2(yBot),
        handleOut: { dx: round2(-ctrlX), dy: round2(bulge) },
      },
      {
        x: round2(xMid),
        y: round2(yBot),
        handleIn: { dx: round2(ctrlX), dy: round2(bulge) },
        handleOut: { dx: round2(-ctrlX), dy: round2(bulge) },
      },
      {
        x: round2(xG),
        y: round2(yBot),
        handleIn: { dx: round2(ctrlX), dy: round2(bulge) },
      },
      { x: round2(ox), y: round2(yBot - mm(4)) },
    ];
    created.push({
      id: uid('dl'),
      type: 'path',
      name: 'CutContour — Pillow Box',
      points: pillowPts,
      closed: true,
      fill: null,
      stroke: '#E11D48',
      strokeSwatchId: 'sw_spot_cut',
      overprintStroke: true,
      strokeWidth: 0.9,
      strokeDash: 'solid',
      strokeCap: 'round',
      strokeJoin: 'round',
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: cutLayerId,
      groupId,
      metadata: { productionRole: 'CutContour' },
    });

    // Inner inverted crease arcs + side folds
    const buildCreaseArc = (sx: number, sy: number, ex: number, dirY: number): VectorPath => ({
      id: uid('dl'),
      type: 'path',
      name: 'Crease Lengkung',
      points: [
        { x: round2(sx), y: round2(sy), handleOut: { dx: round2(ctrlX), dy: round2(dirY * bulge * 0.82) } },
        { x: round2(ex), y: round2(sy), handleIn: { dx: round2(-ctrlX), dy: round2(dirY * bulge * 0.82) } },
      ],
      closed: false,
      fill: null,
      stroke: '#0EA5E9',
      strokeWidth: 0.75,
      strokeDash: 'dashed',
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: creaseLayerId,
      groupId,
      metadata: { productionRole: 'Crease' },
    });

    created.push(
      makeLinePath('Crease Glue Tab', [{ x: xG, y: yTop }, { x: xG, y: yBot }], 'Crease', creaseLayerId, false, groupId),
      makeLinePath('Crease Lipat Tengah', [{ x: xMid, y: yTop }, { x: xMid, y: yBot }], 'Crease', creaseLayerId, false, groupId),
      buildCreaseArc(xG, yTop, xMid, 1),
      buildCreaseArc(xMid, yTop, xEnd, 1),
      buildCreaseArc(xG, yBot, xMid, -1),
      buildCreaseArc(xMid, yBot, xEnd, -1)
    );
  } else {
    // Hangtag & Label Die-Cut
    netWidthMm = Wmm;
    netHeightMm = Hmm;
    const wPx = mm(Wmm);
    const hPx = mm(Hmm);
    const rPx = mm(clamp(Dmm * 0.25, 2, 12));

    created.push({
      id: uid('dl'),
      type: 'rect',
      name: 'CutContour — Hangtag',
      x: round2(ox),
      y: round2(oy),
      width: round2(wPx),
      height: round2(hPx),
      rx: round2(rPx),
      fill: null,
      stroke: '#E11D48',
      strokeSwatchId: 'sw_spot_cut',
      overprintStroke: true,
      strokeWidth: 0.9,
      strokeDash: 'solid',
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: cutLayerId,
      groupId,
      metadata: { productionRole: 'CutContour' },
    });

    // Punched hang-hole at top center (5mm diameter)
    created.push({
      id: uid('dl'),
      type: 'ellipse',
      name: 'CutContour — Lubang Gantungan (5 mm)',
      cx: round2(ox + wPx / 2),
      cy: round2(oy + mm(9)),
      rx: round2(mm(2.5)),
      ry: round2(mm(2.5)),
      fill: null,
      stroke: '#E11D48',
      strokeSwatchId: 'sw_spot_cut',
      overprintStroke: true,
      strokeWidth: 0.9,
      strokeDash: 'solid',
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: cutLayerId,
      groupId,
      metadata: { productionRole: 'CutContour' },
    });

    // Safe / header fold crease
    created.push(
      makeLinePath(
        'Crease Header Safe',
        [{ x: ox + mm(2), y: oy + mm(18) }, { x: ox + wPx - mm(2), y: oy + mm(18) }],
        'Crease',
        creaseLayerId,
        false,
        groupId
      )
    );
  }

  // Outer Bleed perimeter guide around net
  if (Bmm > 0) {
    const bPx = mm(Bmm);
    created.push({
      id: uid('dl'),
      type: 'rect',
      name: `Bleed Kemasan (+${Bmm} mm)`,
      x: round2(ox - bPx),
      y: round2(oy - bPx),
      width: round2(mm(netWidthMm) + bPx * 2),
      height: round2(mm(netHeightMm) + bPx * 2),
      rx: 0,
      fill: null,
      stroke: '#10B981',
      strokeWidth: 0.75,
      strokeDash: 'dotted',
      opacity: 0.85,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: bleedLayerId,
      groupId,
      metadata: { productionRole: 'Bleed' },
    });
  }

  const addedIds = created.map((c) => c.id);
  const marginTotalPx = mm(24);
  return {
    objects: [...existingObjects, ...created],
    layers: nextLayers,
    addedIds,
    netSizeMm: { width: round2(netWidthMm), height: round2(netHeightMm) },
    recommendedArtboardPx: {
      width: Math.ceil(mm(netWidthMm) + marginTotalPx * 2),
      height: Math.ceil(mm(netHeightMm) + marginTotalPx * 2),
    },
  };
}
