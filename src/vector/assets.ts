import {
  getMultiBounds,
  round2,
  scaleObjectToBounds,
  translateObject,
  uid,
} from './geometry';
import {
  GraphicStyleItem,
  PatternSwatch,
  PatternTileType,
  SymbolDefinition,
  VectorDocument,
  VectorObject,
  VectorSymbolInstance,
} from './types';

function makeBaseDefaults(layerId = 'layer_1') {
  return {
    strokeDash: 'solid' as const,
    strokeCap: 'round' as const,
    strokeJoin: 'round' as const,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId,
  };
}

export const DEFAULT_SYMBOL_LIBRARY: SymbolDefinition[] = [
  {
    id: 'sym_star_badge',
    name: 'Lencana Bintang',
    category: 'Lencana',
    viewBoxWidth: 100,
    viewBoxHeight: 100,
    items: [
      {
        ...makeBaseDefaults(),
        id: 'sym_sb_bg',
        name: 'Lingkaran Dasar',
        type: 'ellipse',
        cx: 50,
        cy: 50,
        rx: 46,
        ry: 46,
        fill: '#4F46E5',
        stroke: '#312E81',
        strokeWidth: 4,
      },
      {
        ...makeBaseDefaults(),
        id: 'sym_sb_star',
        name: 'Bintang Emas',
        type: 'polygon',
        cx: 50,
        cy: 50,
        radius: 30,
        innerRadius: 13,
        sides: 5,
        isStar: true,
        fill: '#FACC15',
        stroke: '#FFFFFF',
        strokeWidth: 2,
      },
    ],
  },
  {
    id: 'sym_verified_seal',
    name: 'Segel Terverifikasi',
    category: 'Percetakan',
    viewBoxWidth: 100,
    viewBoxHeight: 100,
    items: [
      {
        ...makeBaseDefaults(),
        id: 'sym_vs_outer',
        name: 'Segel Bergigi',
        type: 'polygon',
        cx: 50,
        cy: 50,
        radius: 46,
        innerRadius: 38,
        sides: 12,
        isStar: true,
        fill: '#059669',
        stroke: '#064E3B',
        strokeWidth: 2,
      },
      {
        ...makeBaseDefaults(),
        id: 'sym_vs_check',
        name: 'Centang',
        type: 'path',
        points: [
          { x: 30, y: 52 },
          { x: 44, y: 66 },
          { x: 72, y: 36 },
        ],
        closed: false,
        fill: null,
        stroke: '#FFFFFF',
        strokeWidth: 7,
      },
    ],
  },
  {
    id: 'sym_leaf_eco',
    name: 'Daun Organik',
    category: 'Ikon',
    viewBoxWidth: 100,
    viewBoxHeight: 100,
    items: [
      {
        ...makeBaseDefaults(),
        id: 'sym_le_leaf',
        name: 'Helai Daun',
        type: 'path',
        points: [
          { x: 18, y: 82, handleOut: { dx: 0, dy: -46 } },
          { x: 84, y: 16, handleIn: { dx: -44, dy: 0 }, handleOut: { dx: 0, dy: 48 } },
          { x: 18, y: 82, handleIn: { dx: 46, dy: 0 } },
        ],
        closed: true,
        fill: '#10B981',
        stroke: '#065F46',
        strokeWidth: 3,
      },
      {
        ...makeBaseDefaults(),
        id: 'sym_le_vein',
        name: 'Tulang Daun',
        type: 'path',
        points: [
          { x: 24, y: 76 },
          { x: 72, y: 28 },
        ],
        closed: false,
        fill: null,
        stroke: '#ECFDF5',
        strokeWidth: 3,
      },
    ],
  },
  {
    id: 'sym_arrow_cta',
    name: 'Panah Aksi',
    category: 'Ikon',
    viewBoxWidth: 100,
    viewBoxHeight: 100,
    items: [
      {
        ...makeBaseDefaults(),
        id: 'sym_ac_pill',
        name: 'Kartu Dasar',
        type: 'rect',
        x: 6,
        y: 18,
        width: 88,
        height: 64,
        rx: 18,
        fill: '#F97316',
        stroke: '#9A3412',
        strokeWidth: 3,
      },
      {
        ...makeBaseDefaults(),
        id: 'sym_ac_arrow',
        name: 'Panah Putih',
        type: 'path',
        points: [
          { x: 26, y: 50 },
          { x: 68, y: 50 },
        ],
        closed: false,
        fill: null,
        stroke: '#FFFFFF',
        strokeWidth: 7,
      },
      {
        ...makeBaseDefaults(),
        id: 'sym_ac_head',
        name: 'Ujung Panah',
        type: 'path',
        points: [
          { x: 54, y: 34 },
          { x: 72, y: 50 },
          { x: 54, y: 66 },
        ],
        closed: false,
        fill: null,
        stroke: '#FFFFFF',
        strokeWidth: 7,
      },
    ],
  },
  {
    id: 'sym_reg_target',
    name: 'Target Registrasi',
    category: 'Percetakan',
    viewBoxWidth: 100,
    viewBoxHeight: 100,
    items: [
      {
        ...makeBaseDefaults(),
        id: 'sym_rt_ring',
        name: 'Cincin Luar',
        type: 'ellipse',
        cx: 50,
        cy: 50,
        rx: 34,
        ry: 34,
        fill: null,
        stroke: '#0F172A',
        strokeWidth: 3,
      },
      {
        ...makeBaseDefaults(),
        id: 'sym_rt_core',
        name: 'Titik Tengah',
        type: 'ellipse',
        cx: 50,
        cy: 50,
        rx: 10,
        ry: 10,
        fill: '#EF4444',
        stroke: null,
        strokeWidth: 0,
      },
      {
        ...makeBaseDefaults(),
        id: 'sym_rt_h',
        name: 'Garis Horizontal',
        type: 'path',
        points: [
          { x: 6, y: 50 },
          { x: 94, y: 50 },
        ],
        closed: false,
        fill: null,
        stroke: '#0F172A',
        strokeWidth: 2.5,
      },
      {
        ...makeBaseDefaults(),
        id: 'sym_rt_v',
        name: 'Garis Vertikal',
        type: 'path',
        points: [
          { x: 50, y: 6 },
          { x: 50, y: 94 },
        ],
        closed: false,
        fill: null,
        stroke: '#0F172A',
        strokeWidth: 2.5,
      },
    ],
  },
  {
    id: 'sym_crown_brand',
    name: 'Mahkota Brand',
    category: 'Lencana',
    viewBoxWidth: 100,
    viewBoxHeight: 100,
    items: [
      {
        ...makeBaseDefaults(),
        id: 'sym_cb_crown',
        name: 'Mahkota Emas',
        type: 'path',
        points: [
          { x: 14, y: 74 },
          { x: 18, y: 30 },
          { x: 38, y: 50 },
          { x: 50, y: 20 },
          { x: 62, y: 50 },
          { x: 82, y: 30 },
          { x: 86, y: 74 },
        ],
        closed: true,
        fill: '#F59E0B',
        stroke: '#78350F',
        strokeWidth: 3,
      },
      {
        ...makeBaseDefaults(),
        id: 'sym_cb_base',
        name: 'Pita Bawah',
        type: 'rect',
        x: 14,
        y: 76,
        width: 72,
        height: 12,
        rx: 4,
        fill: '#B45309',
        stroke: '#78350F',
        strokeWidth: 2,
      },
    ],
  },
];

export const DEFAULT_GRAPHIC_STYLES: GraphicStyleItem[] = [
  {
    id: 'gs_coral_pop',
    name: 'Coral Poster Pop',
    fill: '#FB7185',
    gradient: null,
    patternId: null,
    stroke: '#881337',
    strokeWidth: 3,
    strokeDash: 'solid',
    opacity: 1,
    effects: {
      dropShadow: { enabled: true, dx: 4, dy: 5, blur: 0, color: '#881337', opacity: 0.9 },
    },
  },
  {
    id: 'gs_royal_gradient',
    name: 'Gradien Indigo Elegan',
    fill: '#4F46E5',
    gradient: {
      type: 'linear',
      angle: 135,
      stops: [
        { offset: 0, color: '#6366F1' },
        { offset: 100, color: '#EC4899' },
      ],
    },
    patternId: null,
    stroke: '#FFFFFF',
    strokeWidth: 2,
    opacity: 1,
    effects: {
      dropShadow: { enabled: true, dx: 0, dy: 8, blur: 10, color: '#312E81', opacity: 0.35 },
    },
  },
  {
    id: 'gs_gold_foil',
    name: 'Foil Emas Kemasan',
    fill: '#F59E0B',
    gradient: {
      type: 'linear',
      angle: 45,
      stops: [
        { offset: 0, color: '#FEF08A' },
        { offset: 50, color: '#D97706' },
        { offset: 100, color: '#FDE047' },
      ],
    },
    patternId: null,
    stroke: '#78350F',
    strokeWidth: 2,
    opacity: 1,
  },
  {
    id: 'gs_cut_contour',
    name: 'Garis Potong Stiker',
    fill: null,
    gradient: null,
    patternId: null,
    stroke: '#EC4899',
    strokeWidth: 1.5,
    strokeDash: 'dashed',
    opacity: 1,
  },
  {
    id: 'gs_blueprint',
    name: 'Blueprint Teknik',
    fill: '#1E3A8A',
    gradient: null,
    patternId: null,
    stroke: '#93C5FD',
    strokeWidth: 2,
    strokeDash: 'solid',
    opacity: 0.92,
  },
  {
    id: 'gs_clean_card',
    name: 'Kartu Bersih Halus',
    fill: '#FFFFFF',
    gradient: null,
    patternId: null,
    stroke: '#CBD5E1',
    strokeWidth: 1.5,
    opacity: 1,
    effects: {
      dropShadow: { enabled: true, dx: 0, dy: 4, blur: 8, color: '#0F172A', opacity: 0.16 },
    },
  },
];

export const DEFAULT_PATTERN_LIBRARY: PatternSwatch[] = [
  {
    id: 'pat_polka',
    name: 'Polkadot Ceria',
    tileWidth: 36,
    tileHeight: 36,
    tileType: 'grid',
    spacingX: 0,
    spacingY: 0,
    background: '#EEF2FF',
    items: [
      {
        ...makeBaseDefaults(),
        id: 'pat_polka_dot1',
        name: 'Dot',
        type: 'ellipse',
        cx: 18,
        cy: 18,
        rx: 7,
        ry: 7,
        fill: '#4F46E5',
        stroke: null,
        strokeWidth: 0,
      },
    ],
  },
  {
    id: 'pat_stripes',
    name: 'Garis Diagonal',
    tileWidth: 28,
    tileHeight: 28,
    tileType: 'grid',
    spacingX: 0,
    spacingY: 0,
    background: '#FEF3C7',
    items: [
      {
        ...makeBaseDefaults(),
        id: 'pat_str_1',
        name: 'Line 1',
        type: 'path',
        points: [
          { x: -4, y: 28 },
          { x: 28, y: -4 },
        ],
        closed: false,
        fill: null,
        stroke: '#D97706',
        strokeWidth: 5,
      },
      {
        ...makeBaseDefaults(),
        id: 'pat_str_2',
        name: 'Line 2',
        type: 'path',
        points: [
          { x: 10, y: 32 },
          { x: 32, y: 10 },
        ],
        closed: false,
        fill: null,
        stroke: '#D97706',
        strokeWidth: 5,
      },
    ],
  },
  {
    id: 'pat_diamond',
    name: 'Ketupat Geometris',
    tileWidth: 40,
    tileHeight: 40,
    tileType: 'grid',
    spacingX: 0,
    spacingY: 0,
    background: '#ECFDF5',
    items: [
      {
        ...makeBaseDefaults(),
        id: 'pat_dia_1',
        name: 'Ketupat',
        type: 'polygon',
        cx: 20,
        cy: 20,
        radius: 14,
        sides: 4,
        isStar: false,
        fill: '#10B981',
        stroke: '#047857',
        strokeWidth: 1.5,
      },
    ],
  },
  {
    id: 'pat_checker',
    name: 'Papan Catur Mono',
    tileWidth: 32,
    tileHeight: 32,
    tileType: 'grid',
    spacingX: 0,
    spacingY: 0,
    background: '#FFFFFF',
    items: [
      {
        ...makeBaseDefaults(),
        id: 'pat_chk_1',
        name: 'Box TL',
        type: 'rect',
        x: 0,
        y: 0,
        width: 16,
        height: 16,
        rx: 0,
        fill: '#1E293B',
        stroke: null,
        strokeWidth: 0,
      },
      {
        ...makeBaseDefaults(),
        id: 'pat_chk_2',
        name: 'Box BR',
        type: 'rect',
        x: 16,
        y: 16,
        width: 16,
        height: 16,
        rx: 0,
        fill: '#1E293B',
        stroke: null,
        strokeWidth: 0,
      },
    ],
  },
];

export function getDocSymbols(doc: VectorDocument): SymbolDefinition[] {
  const custom = doc.symbols ?? [];
  const customIds = new Set(custom.map((s) => s.id));
  return [...DEFAULT_SYMBOL_LIBRARY.filter((d) => !customIds.has(d.id)), ...custom];
}

export function getDocGraphicStyles(doc: VectorDocument): GraphicStyleItem[] {
  const custom = doc.graphicStyles ?? [];
  const customIds = new Set(custom.map((g) => g.id));
  return [...DEFAULT_GRAPHIC_STYLES.filter((d) => !customIds.has(d.id)), ...custom];
}

export function getDocPatterns(doc: VectorDocument): PatternSwatch[] {
  const custom = doc.patterns ?? [];
  const customIds = new Set(custom.map((p) => p.id));
  return [...DEFAULT_PATTERN_LIBRARY.filter((d) => !customIds.has(d.id)), ...custom];
}

export function createSymbolFromSelection(
  objects: VectorObject[],
  selectedIds: string[],
  name: string,
  category: SymbolDefinition['category'] = 'Kustom'
): SymbolDefinition | null {
  const selected = objects.filter(
    (o) => selectedIds.includes(o.id) && o.type !== 'symbol' && o.visible
  );
  if (selected.length === 0) return null;
  const bounds = getMultiBounds(selected);
  if (!bounds) return null;

  const w = Math.max(12, round2(bounds.width));
  const h = Math.max(12, round2(bounds.height));
  const items = selected.map((o) => ({
    ...translateObject(o, -bounds.x, -bounds.y),
    id: uid('symitem'),
    groupId: null,
  }));

  return {
    id: uid('sym'),
    name: name.trim() || 'Simbol Kustom',
    category,
    viewBoxWidth: w,
    viewBoxHeight: h,
    items,
  };
}

export function instantiateSymbol(
  symbol: SymbolDefinition,
  centerX: number,
  centerY: number,
  layerId: string,
  scale = 1,
  rotation = 0
): VectorSymbolInstance {
  const w = Math.max(12, round2(symbol.viewBoxWidth * scale));
  const h = Math.max(12, round2(symbol.viewBoxHeight * scale));
  return {
    id: uid('syminst'),
    name: symbol.name,
    type: 'symbol',
    symbolId: symbol.id,
    x: round2(centerX - w / 2),
    y: round2(centerY - h / 2),
    width: w,
    height: h,
    fill: null,
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: round2(rotation),
    visible: true,
    locked: false,
    layerId,
  };
}

export function resolveSymbolItemsTransformed(
  instance: VectorSymbolInstance,
  symbol: SymbolDefinition
): VectorObject[] {
  const sx = instance.width / Math.max(1, symbol.viewBoxWidth);
  const sy = instance.height / Math.max(1, symbol.viewBoxHeight);

  return symbol.items.map((item) => {
    const itemBounds = getMultiBounds([item]);
    if (!itemBounds) return item;
    const mapped = scaleObjectToBounds(item, {
      x: round2(instance.x + itemBounds.x * sx),
      y: round2(instance.y + itemBounds.y * sy),
      width: Math.max(1, round2(itemBounds.width * sx)),
      height: Math.max(1, round2(itemBounds.height * sy)),
    });
    return {
      ...mapped,
      strokeWidth: round2(item.strokeWidth * ((sx + sy) / 2)),
      opacity: round2(item.opacity * instance.opacity),
      layerId: instance.layerId,
    };
  });
}

export function expandSymbolInstance(
  instance: VectorSymbolInstance,
  symbol: SymbolDefinition
): VectorObject[] {
  const groupId = uid('grp');
  const cx = instance.x + instance.width / 2;
  const cy = instance.y + instance.height / 2;
  const transformed = resolveSymbolItemsTransformed(instance, symbol);

  return transformed.map((obj, idx) => {
    // Rotate child center around instance center if instance has rotation
    let finalObj = obj;
    if (Math.abs(instance.rotation) > 0.01) {
      const b = getMultiBounds([obj]);
      if (b) {
        const ocx = b.x + b.width / 2;
        const ocy = b.y + b.height / 2;
        const rad = (instance.rotation * Math.PI) / 180;
        const dx = ocx - cx;
        const dy = ocy - cy;
        const rx = cx + dx * Math.cos(rad) - dy * Math.sin(rad);
        const ry = cy + dx * Math.sin(rad) + dy * Math.cos(rad);
        finalObj = translateObject(obj, round2(rx - ocx), round2(ry - ocy));
        finalObj = {
          ...finalObj,
          rotation: round2((finalObj.rotation ?? 0) + instance.rotation),
        };
      }
    }
    return {
      ...finalObj,
      id: uid('symexp'),
      name: `${instance.name} (${idx + 1})`,
      groupId,
      layerId: instance.layerId,
    };
  });
}

export function captureGraphicStyleFromObject(
  obj: VectorObject,
  name: string
): GraphicStyleItem {
  return {
    id: uid('gstyle'),
    name: name.trim() || `Gaya ${obj.name}`,
    fill: obj.fill,
    gradient: obj.gradient ? { ...obj.gradient, stops: [...obj.gradient.stops] } : null,
    patternId: obj.patternId ?? null,
    stroke: obj.stroke,
    strokeWidth: obj.strokeWidth,
    strokeDash: obj.strokeDash,
    strokeCap: obj.strokeCap,
    strokeJoin: obj.strokeJoin,
    opacity: obj.opacity,
    blendMode: obj.blendMode,
    effects: obj.effects ? JSON.parse(JSON.stringify(obj.effects)) : undefined,
  };
}

export function applyGraphicStyleToObjects(
  objects: VectorObject[],
  selectedIds: string[],
  style: GraphicStyleItem
): VectorObject[] {
  const idSet = new Set(selectedIds);
  return objects.map((obj) => {
    if (!idSet.has(obj.id)) return obj;
    if (obj.type === 'image' || obj.type === 'symbol') {
      return {
        ...obj,
        opacity: style.opacity,
        blendMode: style.blendMode ?? obj.blendMode,
        effects: style.effects ? JSON.parse(JSON.stringify(style.effects)) : obj.effects,
      };
    }
    return {
      ...obj,
      fill: style.fill,
      gradient: style.gradient ? { ...style.gradient, stops: [...style.gradient.stops] } : null,
      patternId: style.patternId ?? null,
      stroke: style.stroke,
      strokeWidth: style.strokeWidth,
      strokeDash: style.strokeDash ?? 'solid',
      strokeCap: style.strokeCap ?? 'round',
      strokeJoin: style.strokeJoin ?? 'round',
      opacity: style.opacity,
      blendMode: style.blendMode ?? 'normal',
      effects: style.effects ? JSON.parse(JSON.stringify(style.effects)) : undefined,
    };
  });
}

export function createPatternFromSelection(
  objects: VectorObject[],
  selectedIds: string[],
  options: {
    name: string;
    tileType: PatternTileType;
    spacingX: number;
    spacingY: number;
    background?: string | null;
  }
): PatternSwatch | null {
  const selected = objects.filter(
    (o) => selectedIds.includes(o.id) && o.type !== 'image' && o.visible
  );
  if (selected.length === 0) return null;
  const bounds = getMultiBounds(selected);
  if (!bounds) return null;

  const padX = Math.max(0, options.spacingX);
  const padY = Math.max(0, options.spacingY);
  const baseTileW = Math.max(16, round2(bounds.width + padX));
  const baseTileH = Math.max(16, round2(bounds.height + padY));

  const normalizedItems = selected.map((o) => ({
    ...translateObject(o, round2(-bounds.x + padX / 2), round2(-bounds.y + padY / 2)),
    id: uid('patitem'),
    patternId: null,
    groupId: null,
  }));

  if (options.tileType === 'grid') {
    return {
      id: uid('pat'),
      name: options.name.trim() || 'Pola Kustom',
      tileWidth: baseTileW,
      tileHeight: baseTileH,
      tileType: 'grid',
      spacingX: padX,
      spacingY: padY,
      background: options.background ?? null,
      items: normalizedItems,
      custom: true,
    };
  }

  // For 'brick-row' and 'hex', encode staggered 2-row repeat inside an expanded tile box
  const rowStepY =
    options.tileType === 'hex' ? Math.max(14, round2(baseTileH * 0.85)) : baseTileH;
  const tileW = baseTileW;
  const tileH = round2(rowStepY * 2);

  const row1 = normalizedItems;
  const shiftX = tileW / 2;
  const row2Left = normalizedItems.map((it) => ({
    ...translateObject(it, shiftX, rowStepY),
    id: uid('patitem'),
  }));
  const row2Wrap = normalizedItems.map((it) => ({
    ...translateObject(it, shiftX - tileW, rowStepY),
    id: uid('patitem'),
  }));

  return {
    id: uid('pat'),
    name: options.name.trim() || 'Pola Bata/Hex',
    tileWidth: tileW,
    tileHeight: tileH,
    tileType: options.tileType,
    spacingX: padX,
    spacingY: padY,
    background: options.background ?? null,
    items: [...row1, ...row2Left, ...row2Wrap],
    custom: true,
  };
}

export function expandPatternFillToObjects(
  targetObj: VectorObject,
  pattern: PatternSwatch,
  layerId: string
): VectorObject[] {
  const b = getMultiBounds([targetObj]);
  if (!b) return [];
  const cols = Math.min(20, Math.max(1, Math.ceil(b.width / pattern.tileWidth)));
  const rows = Math.min(20, Math.max(1, Math.ceil(b.height / pattern.tileHeight)));
  const groupId = uid('patgrp');
  const out: VectorObject[] = [];

  if (pattern.background) {
    out.push({
      ...makeBaseDefaults(layerId),
      id: uid('patbg'),
      name: `${targetObj.name} (Latar Pola)`,
      type: 'rect',
      x: round2(b.x),
      y: round2(b.y),
      width: round2(b.width),
      height: round2(b.height),
      rx: 0,
      fill: pattern.background,
      stroke: null,
      strokeWidth: 0,
      groupId,
    });
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ox = b.x + c * pattern.tileWidth;
      const oy = b.y + r * pattern.tileHeight;
      for (const item of pattern.items) {
        const shifted = translateObject(item, ox, oy);
        const sb = getMultiBounds([shifted]);
        if (
          sb &&
          (sb.x + sb.width < b.x ||
            sb.x > b.x + b.width ||
            sb.y + sb.height < b.y ||
            sb.y > b.y + b.height)
        ) {
          continue;
        }
        out.push({
          ...shifted,
          id: uid('patexp'),
          layerId,
          groupId,
        });
      }
    }
  }
  return out;
}
