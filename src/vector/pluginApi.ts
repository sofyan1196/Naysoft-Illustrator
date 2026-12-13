import {
  getMultiBounds,
  getObjectBounds,
  round2,
  translateObject,
  uid,
} from './geometry';
import { hexToCmykIcc } from './colorManagement';
import { formatUnitValue, getPrintSettings, UNIT_LABELS } from './prepress';
import { applyStepAndRepeat, createCutContourFromSelection } from './printSign';
import {
  ArtboardItem,
  BoundingBox,
  DocumentUnit,
  VectorDocument,
  VectorEllipse,
  VectorLayer,
  VectorObject,
  VectorRect,
  VectorText,
} from './types';

export type PluginCategory = 'Produksi' | 'Warna & Swatch' | 'Otomasi' | 'Kustom';

export interface VektorPluginManifest {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  category: PluginCategory;
  builtin?: boolean;
  code: string;
}

export interface VektorPluginContext {
  getObjects: () => VectorObject[];
  getSelectedObjects: () => VectorObject[];
  getSelectedIds: () => string[];
  getArtboard: () => ArtboardItem;
  getPrintUnit: () => DocumentUnit;
  getObjectBounds: (obj: VectorObject) => BoundingBox;
  addRect: (opts: {
    x: number;
    y: number;
    width: number;
    height: number;
    rx?: number;
    fill?: string | null;
    stroke?: string | null;
    strokeWidth?: number;
    name?: string;
  }) => string;
  addEllipse: (opts: {
    cx: number;
    cy: number;
    rx: number;
    ry: number;
    fill?: string | null;
    stroke?: string | null;
    strokeWidth?: number;
    name?: string;
  }) => string;
  addText: (opts: {
    x: number;
    y: number;
    text: string;
    fontSize?: number;
    fill?: string | null;
    fontWeight?: string;
    name?: string;
  }) => string;
  addObject: (obj: Partial<VectorObject> & { type: VectorObject['type'] }) => string;
  updateObject: (id: string, patch: Partial<VectorObject>) => void;
  removeObjects: (ids: string[]) => void;
  setSelection: (ids: string[]) => void;
  createCutContour: (ids: string[], offsetMm?: number, mode?: 'kiss-cut' | 'kiss-and-die') => string[];
  stepAndRepeat: (ids: string[], rows: number, cols: number, gapXMm?: number, gapYMm?: number) => string[];
  notify: (message: string) => void;
  formatUnit: (px: number) => string;
  hexToCmyk: (hex: string) => [number, number, number, number];
  uid: (prefix?: string) => string;
}

export interface PluginExecutionResult {
  ok: boolean;
  objects: VectorObject[];
  layers: VectorLayer[];
  selectedIds: string[];
  notice: string;
  error?: string;
}

const PLUGINS_STORAGE_KEY = 'vektorai_plugins_v1';

export const SAMPLE_CUSTOM_PLUGIN_CODE = `// Contoh Plugin Kustom VektorAI Studio
// Objek global 'api' tersedia otomatis.
const sel = api.getSelectedObjects();
const targets = sel.length > 0 ? sel : api.getObjects();
if (targets.length === 0) {
  api.notify('Tidak ada objek di kanvas untuk diproses.');
} else {
  const newIds = [];
  for (const obj of targets) {
    const b = api.getObjectBounds(obj);
    const frameId = api.addRect({
      x: b.x - 6,
      y: b.y - 6,
      width: b.width + 12,
      height: b.height + 12,
      rx: 6,
      fill: null,
      stroke: '#2F80ED',
      strokeWidth: 1.5,
      name: 'Bingkai ' + obj.name,
    });
    newIds.push(frameId);
  }
  api.setSelection(newIds);
  api.notify(newIds.length + ' bingkai otomatis berhasil dibuat.');
}`;

export const BUILTIN_PLUGINS: VektorPluginManifest[] = [
  {
    id: 'builtin_palette_legend',
    name: 'Kartu Legenda Palet Warna (HEX + CMYK)',
    version: '1.0.0',
    author: 'VektorAI Studio',
    category: 'Warna & Swatch',
    builtin: true,
    description: 'Mengumpulkan seluruh warna fill/stroke unik lalu membuat kartu spesifikasi HEX & CMYK.',
    code: `const sel = api.getSelectedObjects();
const pool = sel.length > 0 ? sel : api.getObjects();
const colors = [];
for (const o of pool) {
  if (o.fill && !colors.includes(o.fill.toUpperCase())) colors.push(o.fill.toUpperCase());
  if (o.stroke && !colors.includes(o.stroke.toUpperCase())) colors.push(o.stroke.toUpperCase());
}
const picked = colors.slice(0, 8);
if (picked.length === 0) {
  api.notify('Tidak ditemukan warna solid pada seleksi atau dokumen.');
} else {
  const ab = api.getArtboard();
  const created = [];
  const startX = ab.x + 24;
  const startY = ab.y + ab.height + 24;
  for (let i = 0; i < picked.length; i++) {
    const hex = picked[i];
    const [c, m, y, k] = api.hexToCmyk(hex);
    const x = startX + i * 104;
    created.push(api.addRect({
      x, y: startY, width: 92, height: 34, rx: 6,
      fill: hex, stroke: '#32353D', strokeWidth: 1, name: 'Swatch ' + hex
    }));
    created.push(api.addText({
      x, y: startY + 50, text: hex, fontSize: 11, fontWeight: '700', fill: '#111827', name: 'Hex ' + hex
    }));
    created.push(api.addText({
      x, y: startY + 64, text: 'C' + c + ' M' + m + ' Y' + y + ' K' + k, fontSize: 9, fill: '#475569', name: 'CMYK ' + hex
    }));
  }
  api.setSelection(created);
  api.notify('Kartu spesifikasi ' + picked.length + ' warna berhasil dibuat di bawah artboard.');
}`,
  },
  {
    id: 'builtin_serial_tickets',
    name: 'Generator Nomor Seri & Tiket (2×4)',
    version: '1.0.0',
    author: 'VektorAI Studio',
    category: 'Otomasi',
    builtin: true,
    description: 'Menggandakan template terpilih menjadi grid 2×4 tiket/voucher bernomor urut (#001–#008).',
    code: `const selIds = api.getSelectedIds();
if (selIds.length === 0) {
  api.notify('Pilih desain kartu/tiket terlebih dahulu (sertakan teks "#001" bila ada).');
} else {
  const allIds = api.stepAndRepeat(selIds, 4, 2, 5, 5);
  const objs = api.getObjects();
  let serial = 1;
  // Number each text slot sequentially
  const stepPerTile = Math.max(1, selIds.length);
  for (let tileIdx = 0; tileIdx < allIds.length; tileIdx += stepPerTile) {
    const tileSlice = allIds.slice(tileIdx, tileIdx + stepPerTile);
    const formatted = '#' + String(serial).padStart(3, '0');
    let updatedAny = false;
    for (const id of tileSlice) {
      const o = objs.find((x) => x.id === id);
      if (o && o.type === 'text') {
        const nextText = /#\\d+|\\{NO\\}/i.test(o.text)
          ? o.text.replace(/#\\d+|\\{NO\\}/i, formatted)
          : o.text + ' ' + formatted;
        api.updateObject(id, { text: nextText });
        updatedAny = true;
      }
    }
    if (!updatedAny && tileSlice.length > 0) {
      const firstObj = objs.find((x) => x.id === tileSlice[0]);
      if (firstObj) {
        const b = api.getObjectBounds(firstObj);
        const badgeId = api.addText({
          x: b.x + 8, y: b.y + 18, text: formatted, fontSize: 12, fontWeight: '700', fill: '#111827', name: 'Seri ' + formatted
        });
        allIds.push(badgeId);
      }
    }
    serial++;
  }
  api.setSelection(allIds);
  api.notify('8 tiket bernomor seri (#001 s.d. #008) berhasil disusun.');
}`,
  },
  {
    id: 'builtin_sticker_batch',
    name: 'Paket Produksi Stiker (CutContour + 2×3)',
    version: '1.0.0',
    author: 'VektorAI Studio',
    category: 'Produksi',
    builtin: true,
    description: 'Membuat CutContour 2.5 mm overprint di sekitar stiker lalu menyusunnya 2×3 siap potong.',
    code: `const selIds = api.getSelectedIds();
if (selIds.length === 0) {
  api.notify('Pilih desain stiker yang ingin dibuatkan paket CutContour.');
} else {
  const cutIds = api.createCutContour(selIds, 2.5, 'kiss-cut');
  const combined = [...selIds, ...cutIds];
  const gridIds = api.stepAndRepeat(combined, 3, 2, 4, 4);
  api.setSelection(gridIds);
  api.notify('Paket stiker 2×3 dengan garis CutContour siap ekspor berhasil dibuat.');
}`,
  },
  {
    id: 'builtin_spec_callout',
    name: 'Stempel Dimensi & Spesifikasi Teknis',
    version: '1.0.0',
    author: 'VektorAI Studio',
    category: 'Produksi',
    builtin: true,
    description: 'Menambahkan garis ukur & label dimensi Lebar × Tinggi tepat di bawah objek terpilih.',
    code: `const sel = api.getSelectedObjects();
if (sel.length === 0) {
  api.notify('Pilih minimal satu objek untuk diberi stempel dimensi.');
} else {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const o of sel) {
    const b = api.getObjectBounds(o);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }
  const w = maxX - minX;
  const h = maxY - minY;
  const boxId = api.addRect({
    x: minX, y: minY, width: w, height: h, rx: 0,
    fill: null, stroke: '#0EA5E9', strokeWidth: 0.75, name: 'Guide Dimensi'
  });
  const label = 'Uk: ' + api.formatUnit(w) + ' × ' + api.formatUnit(h);
  const txtId = api.addText({
    x: minX, y: maxY + 18, text: label, fontSize: 11, fontWeight: '600', fill: '#0EA5E9', name: 'Label Dimensi'
  });
  api.setSelection([...api.getSelectedIds(), boxId, txtId]);
  api.notify('Stempel ukuran "' + label + '" ditambahkan.');
}`,
  },
];

export const MARKETPLACE_PLUGINS: VektorPluginManifest[] = [
  {
    id: 'mkt_isometric_grid',
    name: 'Grid Isometrik 30° Otomatis',
    version: '1.1.0',
    author: 'Komunitas VektorAI',
    category: 'Otomasi',
    description: 'Menghasilkan kisi panduan isometrik 30° pada artboard aktif untuk desain ikon & kemasan 3D.',
    code: `const ab = api.getArtboard();
const created = [];
const step = 48;
for (let i = -ab.height; i <= ab.width + ab.height; i += step) {
  const d = 'M ' + (ab.x + i) + ' ' + ab.y + ' L ' + (ab.x + i + ab.height * 1.732) + ' ' + (ab.y + ab.height);
  created.push(api.addObject({
    type: 'path',
    name: 'Iso Grid +30',
    points: [{ x: ab.x + i, y: ab.y }, { x: ab.x + i + ab.height * 1.732, y: ab.y + ab.height }],
    closed: false,
    fill: null,
    stroke: '#38BDF8',
    strokeWidth: 0.5,
    opacity: 0.45,
  }));
}
api.setSelection(created);
api.notify(created.length + ' garis kisi isometrik 30° ditambahkan.');`,
  },
  {
    id: 'mkt_bleed_crop_frame',
    name: 'Bingkai Bleed & Safe Area Cetak',
    version: '1.0.2',
    author: 'Prepress Guild',
    category: 'Produksi',
    description: 'Menambahkan garis referensi Trim, Bleed (+3mm), dan Safe Margin (-5mm) sebagai objek vektor.',
    code: `const ab = api.getArtboard();
const bleed = 8.5;
const safe = 14.17;
const bId = api.addRect({ x: ab.x - bleed, y: ab.y - bleed, width: ab.width + bleed * 2, height: ab.height + bleed * 2, fill: null, stroke: '#EF4444', strokeWidth: 0.75, name: 'Guide Bleed 3mm' });
const tId = api.addRect({ x: ab.x, y: ab.y, width: ab.width, height: ab.height, fill: null, stroke: '#111827', strokeWidth: 0.75, name: 'Guide Trim Box' });
const sId = api.addRect({ x: ab.x + safe, y: ab.y + safe, width: Math.max(20, ab.width - safe * 2), height: Math.max(20, ab.height - safe * 2), fill: null, stroke: '#10B981', strokeWidth: 0.75, name: 'Guide Safe Area 5mm' });
api.setSelection([bId, tId, sId]);
api.notify('Bingkai Bleed, Trim, dan Safe Area cetak dibuat.');`,
  },
  {
    id: 'mkt_batch_rename',
    name: 'Penomoran Nama Objek Berurutan',
    version: '1.0.0',
    author: 'Studio Workflow',
    category: 'Otomasi',
    description: 'Merapikan nama seluruh objek terpilih menjadi "Asset-01", "Asset-02", dst. untuk ekspor layer rapi.',
    code: `const sel = api.getSelectedObjects();
const targets = sel.length > 0 ? sel : api.getObjects();
if (targets.length === 0) {
  api.notify('Tidak ada objek untuk dinamai ulang.');
} else {
  targets.forEach((o, idx) => {
    api.updateObject(o.id, { name: 'Asset-' + String(idx + 1).padStart(2, '0') });
  });
  api.notify(targets.length + ' objek berhasil dinamai ulang secara berurutan.');
}`,
  },
  {
    id: 'mkt_cmyk_swatch_audit',
    name: 'Audit Warna CMYK Seleksi',
    version: '1.2.0',
    author: 'ColorLab ID',
    category: 'Warna & Swatch',
    description: 'Memeriksa nilai CMYK setiap objek terpilih dan menuliskan ringkasan persentase tinta.',
    code: `const sel = api.getSelectedObjects();
if (sel.length === 0) {
  api.notify('Pilih minimal satu objek berwarna untuk diaudit CMYK-nya.');
} else {
  const b = api.getObjectBounds(sel[0]);
  const hex = sel[0].fill || sel[0].stroke || '#000000';
  const [c, m, y, k] = api.hexToCmyk(hex);
  const tac = c + m + y + k;
  const noteId = api.addText({
    x: b.x, y: b.y + b.height + 16,
    text: hex.toUpperCase() + ' → C' + c + ' M' + m + ' Y' + y + ' K' + k + ' (TAC ' + tac + '%)',
    fontSize: 10, fontWeight: '600', fill: tac > 295 ? '#DC2626' : '#0F172A',
    name: 'Audit CMYK'
  });
  api.setSelection([noteId]);
  api.notify('Audit CMYK selesai: TAC ' + tac + '%');
}`,
  },
];

export function loadCustomPlugins(): VektorPluginManifest[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(PLUGINS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as VektorPluginManifest[];
  } catch {
    // ignore storage read error
  }
  return [];
}

export function saveCustomPlugins(plugins: VektorPluginManifest[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(
      PLUGINS_STORAGE_KEY,
      JSON.stringify(plugins.filter((p) => !p.builtin))
    );
  } catch {
    // ignore storage quota error
  }
}

export function executePlugin(
  plugin: VektorPluginManifest,
  doc: VectorDocument,
  selectedIds: string[],
  activeArtboard: ArtboardItem,
  activeLayerId: string
): PluginExecutionResult {
  const ps = getPrintSettings(doc);
  let workingObjects: VectorObject[] = doc.objects.map((o) => ({ ...o }));
  let workingLayers: VectorLayer[] = doc.layers.map((l) => ({ ...l }));
  let nextSelected = [...selectedIds];
  let noticeMsg = `Plugin "${plugin.name}" selesai dijalankan.`;
  let addedOps = 0;
  const MAX_ADDED_OPS = 500;

  const ensureQuota = () => {
    addedOps++;
    if (addedOps > MAX_ADDED_OPS) {
      throw new Error(`Batas keamanan tercapai: maksimal ${MAX_ADDED_OPS} objek baru per eksekusi plugin.`);
    }
  };

  const api: VektorPluginContext = {
    getObjects: () => workingObjects.map((o) => ({ ...o })),
    getSelectedObjects: () => workingObjects.filter((o) => nextSelected.includes(o.id)),
    getSelectedIds: () => [...nextSelected],
    getArtboard: () => ({ ...activeArtboard }),
    getPrintUnit: () => ps.unit,
    getObjectBounds: (obj) => getObjectBounds(obj),
    addRect: (opts) => {
      ensureQuota();
      const id = uid('plg');
      const rect: VectorRect = {
        id,
        type: 'rect',
        name: opts.name ?? 'Plugin Rect',
        x: round2(opts.x),
        y: round2(opts.y),
        width: Math.max(1, round2(opts.width)),
        height: Math.max(1, round2(opts.height)),
        rx: round2(opts.rx ?? 0),
        fill: opts.fill !== undefined ? opts.fill : '#2F80ED',
        stroke: opts.stroke !== undefined ? opts.stroke : null,
        strokeWidth: opts.strokeWidth ?? (opts.stroke ? 1 : 0),
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId: activeLayerId,
      };
      workingObjects.push(rect);
      return id;
    },
    addEllipse: (opts) => {
      ensureQuota();
      const id = uid('plg');
      const el: VectorEllipse = {
        id,
        type: 'ellipse',
        name: opts.name ?? 'Plugin Ellipse',
        cx: round2(opts.cx),
        cy: round2(opts.cy),
        rx: Math.max(1, round2(opts.rx)),
        ry: Math.max(1, round2(opts.ry)),
        fill: opts.fill !== undefined ? opts.fill : '#10B981',
        stroke: opts.stroke !== undefined ? opts.stroke : null,
        strokeWidth: opts.strokeWidth ?? (opts.stroke ? 1 : 0),
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId: activeLayerId,
      };
      workingObjects.push(el);
      return id;
    },
    addText: (opts) => {
      ensureQuota();
      const id = uid('plg');
      const txt: VectorText = {
        id,
        type: 'text',
        name: opts.name ?? 'Plugin Text',
        x: round2(opts.x),
        y: round2(opts.y),
        text: opts.text,
        fontSize: opts.fontSize ?? 14,
        fontFamily: 'Plus Jakarta Sans',
        fontWeight: opts.fontWeight ?? '500',
        fontStyle: 'normal',
        textAlign: 'left',
        fill: opts.fill !== undefined ? opts.fill : '#111827',
        stroke: null,
        strokeWidth: 0,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId: activeLayerId,
      };
      workingObjects.push(txt);
      return id;
    },
    addObject: (partial) => {
      ensureQuota();
      const id = uid('plg');
      const base = {
        id,
        name: partial.name ?? 'Plugin Object',
        fill: partial.fill ?? null,
        stroke: partial.stroke ?? '#0F172A',
        strokeWidth: partial.strokeWidth ?? 1,
        opacity: partial.opacity ?? 1,
        rotation: partial.rotation ?? 0,
        visible: partial.visible ?? true,
        locked: partial.locked ?? false,
        layerId: partial.layerId ?? activeLayerId,
      };
      workingObjects.push({ ...base, ...partial, id } as VectorObject);
      return id;
    },
    updateObject: (id, patch) => {
      workingObjects = workingObjects.map((o) =>
        o.id === id ? ({ ...o, ...patch, id: o.id, type: o.type } as VectorObject) : o
      );
    },
    removeObjects: (ids) => {
      const rem = new Set(ids);
      workingObjects = workingObjects.filter((o) => !rem.has(o.id));
      nextSelected = nextSelected.filter((id) => !rem.has(id));
    },
    setSelection: (ids) => {
      nextSelected = [...ids];
    },
    createCutContour: (ids, offsetMm = 2.5, mode = 'kiss-cut') => {
      const res = createCutContourFromSelection(workingObjects, ids, workingLayers, {
        offsetMm,
        strokeWidthPt: 0.72,
        uniteSelected: true,
        mode,
        dieOffsetMm: 2.5,
      });
      workingObjects = res.objects;
      workingLayers = res.layers;
      return res.contourIds;
    },
    stepAndRepeat: (ids, rows, cols, gapXMm = 4, gapYMm = 4) => {
      const res = applyStepAndRepeat(workingObjects, ids, {
        rows,
        cols,
        gapXMm,
        gapYMm,
        includeOriginal: true,
      });
      workingObjects = res.objects;
      return res.placedIds;
    },
    notify: (message) => {
      if (typeof message === 'string' && message.trim()) {
        noticeMsg = message.trim();
      }
    },
    formatUnit: (px) => `${formatUnitValue(px, ps.unit)} ${UNIT_LABELS[ps.unit]}`,
    hexToCmyk: (hex) => hexToCmykIcc(hex, ps.iccProfileId, ps.renderingIntent, doc.customIccProfiles ?? []),
    uid,
  };

  void getMultiBounds;
  void translateObject;

  try {
    const fn = new Function('api', `'use strict';\n${plugin.code}`) as (ctx: VektorPluginContext) => void;
    fn(api);
    return {
      ok: true,
      objects: workingObjects,
      layers: workingLayers,
      selectedIds: nextSelected,
      notice: noticeMsg,
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      objects: doc.objects,
      layers: doc.layers,
      selectedIds,
      notice: `Gagal menjalankan plugin "${plugin.name}": ${errMsg}`,
      error: errMsg,
    };
  }
}
