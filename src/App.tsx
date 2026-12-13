import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArtboardCanvas } from './components/ArtboardCanvas';
import { ControlBar } from './components/ControlBar';
import { ExportModal, NewDocModal, OpenFileModal } from './components/FileModals';
import { InspectorPanel } from './components/InspectorPanel';
import { ToolRail } from './components/ToolRail';
import { TopBar } from './components/TopBar';
import { FindReplaceModal, FontManagerModal } from './components/TypeModals';
import { PrepressModalTab, PrintSetupPreflightModal } from './components/PrepressModals';
import { ImageTraceModal, PatternMakerModal } from './components/AssetsTraceModal';
import {
  DEFAULT_SYMBOL_LIBRARY,
  applyGraphicStyleToObjects,
  captureGraphicStyleFromObject,
  createSymbolFromSelection,
  expandPatternFillToObjects,
  expandSymbolInstance,
  getDocGraphicStyles,
  getDocPatterns,
  getDocSymbols,
  instantiateSymbol,
} from './vector/assets';
import { createSampleLogoRasterDataUrl } from './vector/imageTrace';
import {
  DEFAULT_SWATCHES,
  applyTintToHex,
  softProofHex,
  updateSwatchInDocument,
} from './vector/colorManagement';
import {
  DEFAULT_PRINT_SETTINGS,
  UNIT_LABELS,
  formatUnitValue,
  getPrintSettings,
} from './vector/prepress';
import {
  PrintExportOptions,
  exportToAi,
  exportToJson,
  exportToPdf,
  exportToSvg,
} from './vector/fileExporters';
import { parseVectorFile } from './vector/fileParsers';
import {
  alignObjects,
  arrangeObjects,
  averageAnchorPoints,
  closePath,
  convertObjectToPath,
  createOffsetPath,
  deleteAnchorPoint,
  flipObjects,
  getMultiBounds,
  getObjectBounds,
  joinSelectedPaths,
  openPath,
  reversePathDirection,
  round2,
  simplifyPath,
  toggleAnchorSmooth,
  translateObject,
  uid,
} from './vector/geometry';
import {
  expandAppearance,
  makeCompoundPath,
  outlineStroke,
  releaseCompoundPath,
} from './vector/boolean';
import {
  createBlendGroup,
  recomputeBlends,
  releaseBlendGroup,
  reverseBlendSpine,
  updateBlendOptions,
} from './vector/blend';
import { DEFAULT_BRUSH_PRESETS, createBrushStrokeMeta } from './vector/brushEngine';
import {
  applyEnvelopeToObject,
  applyQuadTransform,
  buildPerspectivePresetQuad,
  createDefaultEnvelopeMeshPoints,
  expandEnvelopeObject,
  releaseEnvelopeObject,
} from './vector/distortion';
import {
  createGradientMeshFromObject,
  expandGradientMeshToPaths,
  updateMeshNode,
} from './vector/gradientMesh';
import { buildLivePaintGroup, expandLivePaintGroup } from './vector/livePaint';
import { applyPathfinder } from './vector/pathfinder';
import { createStarterDocument } from './vector/samples';
import {
  AlignMode,
  ArrangeMode,
  Artboard,
  ArtboardItem,
  BrushPreset,
  ColorSwatch,
  FontEntry,
  FreeTransformMode,
  GradientFill,
  GraphicStyleItem,
  IccProfileInfo,
  LiquifyMode,
  PathfinderOp,
  PatternSwatch,
  PrintSettings,
  RulerGuide,
  StrokeWidthPoint,
  ToolId,
  VectorDocument,
  VectorImage,
  VectorObject,
  VectorPath,
  WarpPresetId,
} from './vector/types';
import {
  DEFAULT_FONT_LIBRARY,
  convertTextToOutlines,
  ensureGoogleFontStylesheet,
  findAndReplaceInObjects,
} from './vector/typography';
import {
  WIDTH_PROFILE_PRESETS,
  WidthProfilePresetDef,
  buildWidthProfileFromPreset,
} from './vector/variableStroke';

const TOOL_LABELS: Record<ToolId, string> = {
  select: 'Selection Tool (V) — Seret untuk memindahkan, mengubah ukuran, atau Shift+Klik multi-pilih',
  direct: 'Direct Selection Tool (A) — Seret titik anchor atau handle Bezier',
  pen: 'Pen Tool (P) — Klik untuk titik sudut, seret untuk kurva Bezier halus',
  pencil: 'Pencil Tool (N) — Gambar bebas untuk membuat kurva vektor halus otomatis',
  brush: 'Brush Tool (B) — Gambar sapuan Brush Kaligrafi, Art Brush, Pattern, atau Scatter vektor',
  scissors: 'Scissors Tool (C) — Klik segmen garis pada path untuk memotongnya menjadi dua',
  knife: 'Knife Tool (K) — Seret garis bebas melintasi objek untuk memotong menjadi bagian terpisah',
  eraser: 'Eraser Tool (Shift+E) — Sapukan kuas untuk menghapus bagian objek vektor',
  shapeBuilder: 'Shape Builder Tool (Shift+M) — Seret melintasi irisan untuk gabung, Alt+Seret untuk hapus',
  livePaint: 'Live Paint Tool (Shift+L) — Klik area tertutup antar objek untuk mewarnai secara terpisah',
  width: 'Width Tool (Shift+W) — Klik & seret garis untuk mengubah ketebalan stroke (Alt+Seret asimetris)',
  blend: 'Blend Tool (W) — Klik objek pertama lalu objek kedua untuk membuat transisi Live Blend',
  freeTransform: 'Free Transform Tool (E) — Seret sudut/sisi untuk Distort, Perspective, atau Shear langsung',
  liquify: 'Liquify Tool (Shift+R) — Sapukan kuas Warp, Twirl, Pucker, Bloat, Scallop, Crystallize, atau Wrinkle',
  gradientMesh: 'Gradient Mesh Tool (Shift+U) — Klik objek atau seret titik mesh untuk gradasi warna 2D',
  line: 'Line Segment Tool (\\) — Seret untuk membuat garis lurus',
  rect: 'Rectangle Tool (M) — Seret untuk membuat persegi atau kotak',
  ellipse: 'Ellipse Tool (L) — Seret untuk membuat lingkaran atau elips',
  polygon: 'Polygon Tool (G) — Seret untuk membuat segienam',
  star: 'Star Tool (S) — Seret untuk membuat bentuk bintang',
  symbolSprayer: 'Symbol Sprayer Tool (Shift+S) — Klik atau seret pada kanvas untuk menyemprot instance simbol',
  text: 'Type Tool (T) — Klik pada kanvas untuk menulis teks vektor',
  areaType: 'Area Type Tool — Seret kotak bingkai untuk membuat teks paragraf yang membungkus otomatis',
  typeOnPath: 'Type on Path Tool (Shift+T) — Klik bentuk atau kurva vektor untuk menempelkan teks mengikuti garis path',
  gradient: 'Gradient Tool (U) — Seret pada objek atau atur titik sudut gradien langsung',
  eyedropper: 'Eyedropper Tool (I) — Klik objek untuk menyalin warna & gaya',
  artboard: 'Artboard Tool (Shift+O) — Klik/seret artboard atau gambar artboard baru',
  hand: 'Hand Tool (H) — Seret untuk menggeser area kerja',
  zoom: 'Zoom Tool (Z) — Klik untuk memperbesar, Alt+Klik untuk memperkecil',
};

const LAYER_COLORS = ['#2F80ED', '#F59E0B', '#10B981', '#EC4899', '#8B5CF6', '#06B6D4'];

const STORAGE_KEY = 'vektorai_workspace_v1';
const BRUSH_STORAGE_KEY = 'vektorai_custom_brushes_v1';
const WIDTH_PROFILE_STORAGE_KEY = 'vektorai_custom_width_profiles_v1';
const FONT_STORAGE_KEY = 'vektorai_custom_fonts_v1';

interface HistoryState {
  stack: VectorObject[][];
  idx: number;
}

function normalizeDocument(d: VectorDocument): VectorDocument {
  const artboards: ArtboardItem[] =
    d.artboards && d.artboards.length > 0
      ? d.artboards
      : [{ id: d.activeArtboardId ?? 'ab_1', x: 0, y: 0, ...d.artboard }];
  const activeId =
    d.activeArtboardId && artboards.some((ab) => ab.id === d.activeArtboardId)
      ? d.activeArtboardId
      : artboards[0].id;
  const activeAb = artboards.find((ab) => ab.id === activeId) ?? artboards[0];
  return {
    ...d,
    artboard: { name: activeAb.name, width: activeAb.width, height: activeAb.height, background: activeAb.background },
    artboards,
    activeArtboardId: activeId,
    guides: d.guides ?? [],
    showGuides: d.showGuides ?? true,
    guidesLocked: d.guidesLocked ?? false,
    swatches: d.swatches && d.swatches.length > 0 ? d.swatches : DEFAULT_SWATCHES,
    printSettings: getPrintSettings(d),
    customIccProfiles: d.customIccProfiles ?? [],
  };
}

function loadSavedWorkspace(): { documents: VectorDocument[]; activeDocId: string } {
  const fallback = normalizeDocument(createStarterDocument());
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { documents: [fallback], activeDocId: fallback.id };
    const parsed = JSON.parse(raw) as { documents?: VectorDocument[]; activeDocId?: string };
    if (Array.isArray(parsed.documents) && parsed.documents.length > 0) {
      const normalizedDocs = parsed.documents.map(normalizeDocument);
      const validActive = normalizedDocs.some((d) => d.id === parsed.activeDocId)
        ? (parsed.activeDocId as string)
        : normalizedDocs[0].id;
      return { documents: normalizedDocs, activeDocId: validActive };
    }
  } catch {
    // Ignore storage read/parse errors
  }
  return { documents: [fallback], activeDocId: fallback.id };
}

export default function App() {
  const savedWorkspace = useRef(loadSavedWorkspace()).current;

  const [documents, setDocuments] = useState<VectorDocument[]>(savedWorkspace.documents);
  const [activeDocId, setActiveDocId] = useState<string>(savedWorkspace.activeDocId);
  const [histories, setHistories] = useState<Record<string, HistoryState>>(() => {
    const init: Record<string, HistoryState> = {};
    for (const d of savedWorkspace.documents) {
      init[d.id] = { stack: [d.objects], idx: 0 };
    }
    return init;
  });

  const doc = useMemo(
    () => documents.find((d) => d.id === activeDocId) ?? documents[0],
    [documents, activeDocId]
  );

  const docArtboards = useMemo<ArtboardItem[]>(
    () =>
      doc.artboards && doc.artboards.length > 0
        ? doc.artboards
        : [{ id: doc.activeArtboardId ?? 'ab_1', x: 0, y: 0, ...doc.artboard }],
    [doc.artboards, doc.activeArtboardId, doc.artboard]
  );
  const activeArtboardId = useMemo(
    () =>
      doc.activeArtboardId && docArtboards.some((ab) => ab.id === doc.activeArtboardId)
        ? doc.activeArtboardId
        : docArtboards[0].id,
    [doc.activeArtboardId, docArtboards]
  );
  const activeArtboardItem = useMemo(
    () => docArtboards.find((ab) => ab.id === activeArtboardId) ?? docArtboards[0],
    [docArtboards, activeArtboardId]
  );
  const docGuides: RulerGuide[] = doc.guides ?? [];
  const showGuides = doc.showGuides ?? true;
  const guidesLocked = doc.guidesLocked ?? false;

  const activeHist = histories[doc.id] ?? { stack: [doc.objects], idx: 0 };

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedAnchor, setSelectedAnchor] = useState<{ objectId: string; pointIdx: number } | null>(
    null
  );
  const [clipboard, setClipboard] = useState<VectorObject[]>([]);
  const [activeLayerId, setActiveLayerId] = useState<string>(
    doc.layers[1]?.id ?? doc.layers[0]?.id ?? 'layer_1'
  );
  const [activeTool, setActiveTool] = useState<ToolId>('select');

  const [activeFill, setActiveFill] = useState<string | null>('#2F80ED');
  const [activeStroke, setActiveStroke] = useState<string | null>('#0F172A');
  const [activeStrokeWidth, setActiveStrokeWidth] = useState<number>(2);
  const [activeColorTarget, setActiveColorTarget] = useState<'fill' | 'stroke'>('fill');
  const [eraserSize, setEraserSize] = useState<number>(14);
  const [eraserShape, setEraserShape] = useState<'circle' | 'square'>('circle');
  const [freeTransformMode, setFreeTransformMode] = useState<FreeTransformMode>('free');
  const [liquifyMode, setLiquifyMode] = useState<LiquifyMode>('warp');
  const [liquifyRadius, setLiquifyRadius] = useState<number>(65);
  const [liquifyIntensity, setLiquifyIntensity] = useState<number>(55);
  const [selectedMeshNodeId, setSelectedMeshNodeId] = useState<string | null>(null);
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printModalTab, setPrintModalTab] = useState<PrepressModalTab>('setup');
  const [customBrushes, setCustomBrushes] = useState<BrushPreset[]>(() => {
    try {
      const raw = localStorage.getItem(BRUSH_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return [];
  });
  const [activeBrushPreset, setActiveBrushPreset] = useState<BrushPreset>(
    DEFAULT_BRUSH_PRESETS[1]
  );
  const [customWidthProfiles, setCustomWidthProfiles] = useState<WidthProfilePresetDef[]>(() => {
    try {
      const raw = localStorage.getItem(WIDTH_PROFILE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return [];
  });
  const [customFonts, setCustomFonts] = useState<FontEntry[]>(() => {
    try {
      const raw = localStorage.getItem(FONT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return [];
  });

  const allBrushPresets = useMemo(
    () => [...DEFAULT_BRUSH_PRESETS, ...customBrushes],
    [customBrushes]
  );

  const allFonts = useMemo(
    () => [...DEFAULT_FONT_LIBRARY, ...customFonts],
    [customFonts]
  );

  const [zoom, setZoom] = useState<number>(0.85);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 80, y: 40 });
  const [showGrid, setShowGrid] = useState<boolean>(false);
  const [snapToGrid, setSnapToGrid] = useState<boolean>(false);
  const [showRulers, setShowRulers] = useState<boolean>(true);
  const [outlineMode, setOutlineMode] = useState<boolean>(false);
  const [smartGuides, setSmartGuides] = useState<boolean>(true);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const [openFileModal, setOpenFileModal] = useState(false);
  const [openError, setOpenError] = useState<string | null>(null);
  const [exportModal, setExportModal] = useState(false);
  const [newDocModal, setNewDocModal] = useState(false);
  const [findReplaceModalOpen, setFindReplaceModalOpen] = useState(false);
  const [fontManagerModalOpen, setFontManagerModalOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [imageTraceOpen, setImageTraceOpen] = useState(false);
  const [patternMakerOpen, setPatternMakerOpen] = useState(false);
  const [activeSymbolId, setActiveSymbolId] = useState<string>(DEFAULT_SYMBOL_LIBRARY[0].id);
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);

  const docSymbols = useMemo(() => getDocSymbols(doc), [doc]);
  const docGraphicStyles = useMemo(() => getDocGraphicStyles(doc), [doc]);
  const docPatterns = useMemo(() => getDocPatterns(doc), [doc]);

  const artboardRef = useRef<Artboard>(doc.artboard);
  artboardRef.current = doc.artboard;

  const fitArtboard = useCallback((ab?: Artboard) => {
    const targetAb = ab ?? artboardRef.current;
    const isDesktop = window.innerWidth >= 1024;
    const toolRailW = window.innerWidth >= 640 ? 68 : 48;
    const inspectorW = isDesktop ? 288 : 0;
    const rulerOffset = 20;
    const topChromeH = window.innerWidth >= 768 ? 116 : 80;
    const availW = Math.max(200, window.innerWidth - toolRailW - inspectorW - rulerOffset - 56);
    const availH = Math.max(200, window.innerHeight - topChromeH - 28 - rulerOffset - 56);
    const nextZoom = Math.min(
      1.0,
      Math.max(0.2, +Math.min(availW / targetAb.width, availH / targetAb.height).toFixed(2))
    );
    const nextPanX = Math.round(rulerOffset + (availW + 56 - targetAb.width * nextZoom) / 2);
    const nextPanY = Math.round(rulerOffset + (availH + 56 - targetAb.height * nextZoom) / 2);
    setZoom(nextZoom);
    setPan({ x: Math.max(28, nextPanX), y: Math.max(28, nextPanY) });
  }, []);

  useEffect(() => {
    fitArtboard(doc.artboard);
    const onResize = () => fitArtboard();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitArtboard]);

  // Debounced workspace autosave in localStorage
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ documents, activeDocId }));
      } catch {
        // Ignore quota errors
      }
    }, 500);
    return () => clearTimeout(t);
  }, [documents, activeDocId]);

  useEffect(() => {
    try {
      localStorage.setItem(BRUSH_STORAGE_KEY, JSON.stringify(customBrushes));
    } catch {
      // Ignore quota errors
    }
  }, [customBrushes]);

  useEffect(() => {
    try {
      localStorage.setItem(WIDTH_PROFILE_STORAGE_KEY, JSON.stringify(customWidthProfiles));
    } catch {
      // Ignore quota errors
    }
  }, [customWidthProfiles]);

  useEffect(() => {
    try {
      localStorage.setItem(FONT_STORAGE_KEY, JSON.stringify(customFonts));
    } catch {
      // Ignore quota errors
    }
  }, [customFonts]);

  useEffect(() => {
    allFonts.forEach((f) => ensureGoogleFontStylesheet(f));
  }, [allFonts]);

  useEffect(() => {
    if (activeTool !== 'direct') setSelectedAnchor(null);
  }, [activeTool]);

  useEffect(() => {
    if (!selectedMeshNodeId) return;
    const stillValid = doc.objects.some(
      (o) =>
        selectedIds.includes(o.id) &&
        o.gradientMesh?.nodes.some((n) => n.id === selectedMeshNodeId)
    );
    if (!stillValid) setSelectedMeshNodeId(null);
  }, [doc.objects, selectedIds, selectedMeshNodeId]);

  const updateActiveDoc = useCallback(
    (updater: (d: VectorDocument) => VectorDocument) => {
      setDocuments((prev) => prev.map((d) => (d.id === doc.id ? updater(d) : d)));
    },
    [doc.id]
  );

  const commitObjects = useCallback(
    (nextObjects: VectorObject[], nextSelected?: string[]) => {
      const synced = recomputeBlends(nextObjects);
      updateActiveDoc((d) => ({ ...d, objects: synced }));
      setHistories((prev) => {
        const cur = prev[doc.id] ?? { stack: [doc.objects], idx: 0 };
        const sliced = cur.stack.slice(0, cur.idx + 1);
        const nextStack = [...sliced, synced].slice(-50);
        return {
          ...prev,
          [doc.id]: { stack: nextStack, idx: nextStack.length - 1 },
        };
      });
      if (nextSelected !== undefined) {
        setSelectedIds(nextSelected);
      }
    },
    [doc.id, doc.objects, updateActiveDoc]
  );

  const previewObjects = useCallback(
    (nextObjects: VectorObject[]) => {
      const synced = recomputeBlends(nextObjects);
      updateActiveDoc((d) => ({ ...d, objects: synced }));
    },
    [updateActiveDoc]
  );

  const handleUndo = useCallback(() => {
    if (activeHist.idx <= 0) return;
    const nextIdx = activeHist.idx - 1;
    const restored = activeHist.stack[nextIdx];
    setHistories((prev) => ({ ...prev, [doc.id]: { ...activeHist, idx: nextIdx } }));
    updateActiveDoc((d) => ({ ...d, objects: restored }));
    setSelectedIds([]);
  }, [activeHist, doc.id, updateActiveDoc]);

  const handleRedo = useCallback(() => {
    if (activeHist.idx >= activeHist.stack.length - 1) return;
    const nextIdx = activeHist.idx + 1;
    const restored = activeHist.stack[nextIdx];
    setHistories((prev) => ({ ...prev, [doc.id]: { ...activeHist, idx: nextIdx } }));
    updateActiveDoc((d) => ({ ...d, objects: restored }));
    setSelectedIds([]);
  }, [activeHist, doc.id, updateActiveDoc]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const next = doc.objects.filter((o) => !selectedIds.includes(o.id));
    commitObjects(next, []);
  }, [doc.objects, selectedIds, commitObjects]);

  const handleDuplicateSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const clones: VectorObject[] = [];
    const newIds: string[] = [];
    for (const o of doc.objects) {
      if (selectedIds.includes(o.id)) {
        const id = uid('dup');
        newIds.push(id);
        clones.push({
          ...translateObject(o, 24, 24),
          id,
          name: `${o.name} Salinan`,
          groupId: null,
        });
      }
    }
    commitObjects([...doc.objects, ...clones], newIds);
  }, [doc.objects, selectedIds, commitObjects]);

  const handleGroupSelected = useCallback(() => {
    if (selectedIds.length < 2) return;
    const gid = uid('grp');
    const next = doc.objects.map((o) =>
      selectedIds.includes(o.id) ? { ...o, groupId: gid } : o
    );
    commitObjects(next);
  }, [doc.objects, selectedIds, commitObjects]);

  const handleUngroupSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const next = doc.objects.map((o) =>
      selectedIds.includes(o.id) ? { ...o, groupId: null } : o
    );
    commitObjects(next);
  }, [doc.objects, selectedIds, commitObjects]);

  const handleConvertToPath = useCallback(() => {
    if (selectedIds.length === 0) return;
    const newIds: string[] = [];
    const next = doc.objects.flatMap((o) => {
      if (!selectedIds.includes(o.id)) return [o];
      if (o.type === 'image' || o.type === 'symbol') {
        newIds.push(o.id);
        return [o];
      }
      if (o.type === 'text') {
        const glyphs = convertTextToOutlines(o);
        glyphs.forEach((g) => newIds.push(g.id));
        return glyphs;
      }
      newIds.push(o.id);
      return [convertObjectToPath(o)];
    });
    commitObjects(next, newIds);
  }, [doc.objects, selectedIds, commitObjects]);

  const handleConvertTextToOutlines = useCallback(() => {
    const textTargets = doc.objects.filter(
      (o) => selectedIds.includes(o.id) && o.type === 'text'
    );
    if (textTargets.length === 0) return;
    const newIds: string[] = [];
    const next = doc.objects.flatMap((o) => {
      if (!selectedIds.includes(o.id) || o.type !== 'text') return [o];
      const glyphs = convertTextToOutlines(o);
      glyphs.forEach((g) => newIds.push(g.id));
      return glyphs;
    });
    commitObjects(next, newIds);
    setNoticeBanner(
      `${textTargets.length} teks dikonversi menjadi ${newIds.length} path kurva (Outlines).`
    );
  }, [doc.objects, selectedIds, commitObjects]);

  const handleReplaceAllText = useCallback(
    (
      query: string,
      replacement: string,
      options: { matchCase: boolean; wholeWord: boolean; selectedOnly: boolean }
    ) => {
      const res = findAndReplaceInObjects(doc.objects, query, replacement, {
        matchCase: options.matchCase,
        wholeWord: options.wholeWord,
        targetObjectIds: options.selectedOnly ? selectedIds : undefined,
      });
      if (res.replacedCount > 0) {
        commitObjects(res.objects, res.modifiedIds);
      }
      return res.replacedCount;
    },
    [doc.objects, selectedIds, commitObjects]
  );

  const handleAddCustomFont = useCallback(
    (fontInput: Omit<FontEntry, 'id' | 'custom'>) => {
      if (allFonts.some((f) => f.family.toLowerCase() === fontInput.family.toLowerCase())) {
        setNoticeBanner(`Font "${fontInput.family}" sudah ada di pustaka.`);
        return;
      }
      const created: FontEntry = {
        ...fontInput,
        id: uid('cfont'),
        custom: true,
      };
      ensureGoogleFontStylesheet(created);
      setCustomFonts((prev) => [...prev, created]);
      setNoticeBanner(`Font "${created.family}" ditambahkan ke pustaka.`);
    },
    [allFonts]
  );

  const handleDeleteCustomFont = useCallback((id: string) => {
    setCustomFonts((prev) => prev.filter((f) => f.id !== id));
  }, []);

  const handleApplyFontToSelection = useCallback(
    (family: string) => {
      if (!doc.objects.some((o) => selectedIds.includes(o.id) && o.type === 'text')) return;
      commitObjects(
        doc.objects.map((o) =>
          selectedIds.includes(o.id) && o.type === 'text' ? { ...o, fontFamily: family } : o
        )
      );
      setNoticeBanner(`Font "${family}" diterapkan ke teks terpilih.`);
    },
    [doc.objects, selectedIds, commitObjects]
  );

  const handlePathfinder = useCallback(
    (op: PathfinderOp) => {
      const res = applyPathfinder(doc.objects, selectedIds, op);
      if (res.objects !== doc.objects) {
        commitObjects(res.objects, res.newSelectedIds);
      }
    },
    [doc.objects, selectedIds, commitObjects]
  );

  const handleArrange = useCallback(
    (mode: ArrangeMode) => {
      if (selectedIds.length === 0) return;
      commitObjects(arrangeObjects(doc.objects, selectedIds, mode));
    },
    [doc.objects, selectedIds, commitObjects]
  );

  const handleMakeClippingMask = useCallback(() => {
    if (selectedIds.length < 2) return;
    const selectedInOrder = doc.objects.filter((o) => selectedIds.includes(o.id));
    const maskCandidate = [...selectedInOrder].reverse().find((o) => o.type !== 'text') ??
      selectedInOrder[selectedInOrder.length - 1];
    if (!maskCandidate) return;
    const clipGid = uid('clip');
    const next = doc.objects.map((o) => {
      if (!selectedIds.includes(o.id)) return o;
      return {
        ...o,
        clipGroupId: clipGid,
        isClipMask: o.id === maskCandidate.id,
      };
    });
    commitObjects(next);
    setNoticeBanner('Clipping Mask dibuat (bentuk paling atas memotong objek di bawahnya).');
  }, [doc.objects, selectedIds, commitObjects]);

  const handleReleaseClippingMask = useCallback(() => {
    const targetGroups = new Set(
      doc.objects
        .filter((o) => selectedIds.includes(o.id) && o.clipGroupId)
        .map((o) => o.clipGroupId as string)
    );
    if (targetGroups.size === 0) return;
    const next = doc.objects.map((o) =>
      o.clipGroupId && targetGroups.has(o.clipGroupId)
        ? { ...o, clipGroupId: null, isClipMask: false }
        : o
    );
    commitObjects(next);
    setNoticeBanner('Clipping Mask dilepaskan.');
  }, [doc.objects, selectedIds, commitObjects]);

  const handleOffsetPath = useCallback(
    (offsetPx: number) => {
      if (selectedIds.length === 0) return;
      const created: VectorObject[] = [];
      const newIds: string[] = [];
      for (const o of doc.objects) {
        if (selectedIds.includes(o.id) && o.type !== 'text' && o.type !== 'image' && o.type !== 'symbol') {
          const offsetObj = createOffsetPath(o, offsetPx);
          if (offsetObj) {
            created.push(offsetObj);
            newIds.push(offsetObj.id);
          }
        }
      }
      if (created.length > 0) {
        commitObjects([...doc.objects, ...created], newIds);
      }
    },
    [doc.objects, selectedIds, commitObjects]
  );

  const handleAlign = useCallback(
    (mode: AlignMode, toArtboard = true) => {
      if (selectedIds.length === 0) return;
      const refBox =
        toArtboard || selectedIds.length === 1
          ? {
              x: activeArtboardItem.x,
              y: activeArtboardItem.y,
              width: activeArtboardItem.width,
              height: activeArtboardItem.height,
            }
          : undefined;
      commitObjects(alignObjects(doc.objects, selectedIds, mode, activeArtboardItem, refBox));
    },
    [doc.objects, activeArtboardItem, selectedIds, commitObjects]
  );

  const handleFlipSelected = useCallback(
    (axis: 'horizontal' | 'vertical') => {
      if (selectedIds.length === 0) return;
      commitObjects(flipObjects(doc.objects, selectedIds, axis));
    },
    [doc.objects, selectedIds, commitObjects]
  );

  const handleMakeCompoundPath = useCallback(() => {
    const res = makeCompoundPath(doc.objects, selectedIds, 'evenodd');
    if (res.objects !== doc.objects) {
      commitObjects(res.objects, res.newSelectedIds);
      setNoticeBanner('Compound Path dibuat (Ctrl+8).');
    }
  }, [doc.objects, selectedIds, commitObjects]);

  const handleReleaseCompoundPath = useCallback(() => {
    const res = releaseCompoundPath(doc.objects, selectedIds);
    if (res.objects !== doc.objects) {
      commitObjects(res.objects, res.newSelectedIds);
      setNoticeBanner('Compound Path dilepaskan.');
    }
  }, [doc.objects, selectedIds, commitObjects]);

  const handleOutlineStroke = useCallback(() => {
    if (selectedIds.length === 0) return;
    let changed = false;
    const newIds: string[] = [];
    const next = doc.objects.map((o) => {
      if (!selectedIds.includes(o.id)) return o;
      const outlined = outlineStroke(o);
      if (outlined) {
        changed = true;
        newIds.push(outlined.id);
        return outlined;
      }
      return o;
    });
    if (changed) {
      commitObjects(next, newIds);
      setNoticeBanner('Stroke dikonversi menjadi bentuk tertutup (Outline Stroke).');
    }
  }, [doc.objects, selectedIds, commitObjects]);

  const handleExpandAppearance = useCallback(() => {
    if (selectedIds.length === 0) return;
    const res = expandAppearance(doc.objects, selectedIds);
    if (res.objects !== doc.objects) {
      commitObjects(res.objects, res.newSelectedIds);
      setNoticeBanner('Appearance diekspansi menjadi objek vektor independen.');
    }
  }, [doc.objects, selectedIds, commitObjects]);

  const handleSimplifyPath = useCallback(() => {
    let changed = false;
    const next = doc.objects.map((o) => {
      if (selectedIds.includes(o.id) && o.type === 'path') {
        changed = true;
        return simplifyPath(o, 4);
      }
      return o;
    });
    if (changed) {
      commitObjects(next);
      setNoticeBanner('Path disederhanakan (Simplify Path).');
    }
  }, [doc.objects, selectedIds, commitObjects]);

  const handleJoinPaths = useCallback(() => {
    const res = joinSelectedPaths(doc.objects, selectedIds);
    if (res.objects !== doc.objects) {
      commitObjects(res.objects, res.newSelectedIds);
      setNoticeBanner('Path berhasil digabungkan (Join Paths).');
    }
  }, [doc.objects, selectedIds, commitObjects]);

  const handleAverageAnchors = useCallback(() => {
    let changed = false;
    const next = doc.objects.map((o) => {
      if (selectedIds.includes(o.id) && o.type === 'path') {
        changed = true;
        return averageAnchorPoints(o, undefined, 'both');
      }
      return o;
    });
    if (changed) {
      commitObjects(next);
      setNoticeBanner('Titik anchor diratakan ke posisi rata-rata (Average).');
    }
  }, [doc.objects, selectedIds, commitObjects]);

  const handleReversePath = useCallback(() => {
    let changed = false;
    const next = doc.objects.map((o) => {
      if (selectedIds.includes(o.id) && o.type === 'path') {
        changed = true;
        return reversePathDirection(o);
      }
      return o;
    });
    if (changed) {
      commitObjects(next);
      setNoticeBanner('Arah path dibalik (Reverse Direction).');
    }
  }, [doc.objects, selectedIds, commitObjects]);

  const handleToggleCloseOpenPath = useCallback(() => {
    let changed = false;
    const next = doc.objects.map((o) => {
      if (selectedIds.includes(o.id) && o.type === 'path') {
        changed = true;
        return o.closed ? openPath(o) : closePath(o);
      }
      return o;
    });
    if (changed) {
      commitObjects(next);
    }
  }, [doc.objects, selectedIds, commitObjects]);

  const handleCreateBlend = useCallback(() => {
    const res = createBlendGroup(doc.objects, selectedIds, { mode: 'steps', steps: 5 });
    if (res.blendId) {
      commitObjects(res.objects, res.newSelectedIds);
      setNoticeBanner('Live Blend dibuat (5 langkah).');
    }
  }, [doc.objects, selectedIds, commitObjects]);

  const handleUpdateBlend = useCallback(
    (
      blendId: string,
      opts: { mode: 'steps' | 'distance' | 'smooth'; steps: number; distancePx?: number; reverse?: boolean }
    ) => {
      commitObjects(updateBlendOptions(doc.objects, blendId, opts));
    },
    [doc.objects, commitObjects]
  );

  const handleReverseBlend = useCallback(
    (blendId: string) => {
      commitObjects(reverseBlendSpine(doc.objects, blendId));
    },
    [doc.objects, commitObjects]
  );

  const handleReleaseBlend = useCallback(
    (blendId?: string) => {
      const targetBlendId =
        blendId ?? doc.objects.find((o) => selectedIds.includes(o.id) && o.blendMeta)?.blendMeta?.blendId;
      if (!targetBlendId) return;
      const res = releaseBlendGroup(doc.objects, targetBlendId);
      commitObjects(res.objects, res.newSelectedIds);
      setNoticeBanner('Live Blend dilepaskan.');
    },
    [doc.objects, selectedIds, commitObjects]
  );

  const handleSaveCustomBrush = useCallback(
    (preset: BrushPreset) => {
      const baseName = preset.name.replace(/\s*\(Kustom.*\)$/, '');
      const saved: BrushPreset = {
        ...preset,
        id: uid('cbrush'),
        name: `${baseName} (Kustom ${customBrushes.length + 1})`,
        custom: true,
      };
      setCustomBrushes((prev) => [...prev, saved]);
      setActiveBrushPreset(saved);
      setNoticeBanner(`Brush "${saved.name}" disimpan.`);
    },
    [customBrushes.length]
  );

  const handleDeleteCustomBrush = useCallback((id: string) => {
    setCustomBrushes((prev) => prev.filter((b) => b.id !== id));
    setActiveBrushPreset((curr) => (curr.id === id ? DEFAULT_BRUSH_PRESETS[0] : curr));
  }, []);

  const handleApplyBrushToSelected = useCallback(
    (preset: BrushPreset) => {
      if (selectedIds.length === 0) return;
      const next = doc.objects.map((o) => {
        if (!selectedIds.includes(o.id) || o.type === 'text') return o;
        return {
          ...o,
          stroke: o.stroke ?? activeStroke ?? '#111827',
          strokeWidth: Math.max(2, preset.size),
          brushMeta: createBrushStrokeMeta(preset),
        };
      });
      commitObjects(next);
      setNoticeBanner(`Brush "${preset.name}" diterapkan ke objek terpilih.`);
    },
    [selectedIds, doc.objects, activeStroke, commitObjects]
  );

  const handleDetachBrush = useCallback(() => {
    if (selectedIds.length === 0) return;
    const next = doc.objects.map((o) =>
      selectedIds.includes(o.id) ? { ...o, brushMeta: null } : o
    );
    commitObjects(next);
    setNoticeBanner('Brush dilepaskan kembali ke stroke standar.');
  }, [selectedIds, doc.objects, commitObjects]);

  const handleApplyWidthProfilePreset = useCallback(
    (presetId: string) => {
      if (selectedIds.length === 0) return;
      const customMatch = customWidthProfiles.find((p) => p.id === presetId);
      const next = doc.objects.map((o) => {
        if (!selectedIds.includes(o.id) || o.type === 'text') return o;
        const sw = o.strokeWidth > 0 ? o.strokeWidth : Math.max(4, activeStrokeWidth || 4);
        let profile: StrokeWidthPoint[] = [];
        if (customMatch) {
          const half = Math.max(1, sw / 2);
          profile = customMatch.points.map((pt, idx) => ({
            id: uid(`wp_${idx}`),
            t: pt.t,
            widthLeft: round2(half * pt.left),
            widthRight: round2(half * pt.right),
          }));
        } else {
          profile = buildWidthProfileFromPreset(presetId, sw);
        }
        return {
          ...o,
          stroke: o.stroke ?? activeStroke ?? '#111827',
          strokeWidth: sw,
          widthProfile: profile,
        };
      });
      commitObjects(next);
      const label =
        WIDTH_PROFILE_PRESETS.find((p) => p.id === presetId)?.name ??
        customMatch?.name ??
        presetId;
      setNoticeBanner(`Width Profile "${label}" diterapkan.`);
    },
    [selectedIds, customWidthProfiles, doc.objects, activeStrokeWidth, activeStroke, commitObjects]
  );

  const handleSaveCustomWidthProfile = useCallback(
    (profile: StrokeWidthPoint[], baseStrokeWidth: number) => {
      if (!profile || profile.length === 0) return;
      const half = Math.max(1, baseStrokeWidth / 2);
      const saved: WidthProfilePresetDef = {
        id: uid('cwp'),
        name: `Profil Kustom ${customWidthProfiles.length + 1}`,
        points: profile.map((p) => ({
          t: p.t,
          left: round2(p.widthLeft / half),
          right: round2(p.widthRight / half),
        })),
      };
      setCustomWidthProfiles((prev) => [...prev, saved]);
      setNoticeBanner(`Width Profile "${saved.name}" disimpan.`);
    },
    [customWidthProfiles.length]
  );

  const handleDeleteCustomWidthProfile = useCallback((id: string) => {
    setCustomWidthProfiles((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const handleResetWidthProfile = useCallback(() => {
    if (selectedIds.length === 0) return;
    const next = doc.objects.map((o) =>
      selectedIds.includes(o.id) ? { ...o, widthProfile: [] } : o
    );
    commitObjects(next);
    setNoticeBanner('Width Profile direset ke seragam (Uniform).');
  }, [selectedIds, doc.objects, commitObjects]);

  const handleMakeLivePaintGroup = useCallback(() => {
    const res = buildLivePaintGroup(doc.objects, selectedIds);
    if (res.groupId) {
      commitObjects(res.objects, res.newSelectedIds);
      setActiveTool('livePaint');
      setNoticeBanner('Live Paint Group dibuat — klik area tertutup untuk mewarnai.');
    }
  }, [doc.objects, selectedIds, commitObjects]);

  const handleExpandLivePaintGroup = useCallback(
    (groupId?: string) => {
      const targetId =
        groupId ??
        doc.objects.find((o) => selectedIds.includes(o.id) && o.livePaintMeta)?.livePaintMeta
          ?.groupId;
      if (!targetId) return;
      const res = expandLivePaintGroup(doc.objects, targetId);
      if (res.newSelectedIds.length > 0) {
        commitObjects(res.objects, res.newSelectedIds);
        setNoticeBanner('Live Paint Group diekspansi menjadi path vektor independen.');
      }
    },
    [doc.objects, selectedIds, commitObjects]
  );

  const handleApplyPerspectivePreset = useCallback(
    (preset: 'top' | 'bottom' | 'left' | 'right' | 'shearX' | 'shearY') => {
      const targets = doc.objects.filter(
        (o) => selectedIds.includes(o.id) && o.type !== 'text'
      );
      if (targets.length === 0) return;
      const box = getMultiBounds(targets);
      if (!box) return;
      const quad = buildPerspectivePresetQuad(box, preset, 0.24);
      const next = doc.objects.map((o) =>
        selectedIds.includes(o.id) && o.type !== 'text' ? applyQuadTransform(o, box, quad) : o
      );
      commitObjects(next);
      setNoticeBanner('Transformasi Perspektif / Shear diterapkan.');
    },
    [doc.objects, selectedIds, commitObjects]
  );

  const handleApplyEnvelopeWarp = useCallback(
    (preset: WarpPresetId, bend: number, hDistort: number, vDistort: number) => {
      const targets = doc.objects.filter(
        (o) => selectedIds.includes(o.id) && o.type !== 'text'
      );
      if (targets.length === 0) return;
      const next = doc.objects.map((o) => {
        if (!selectedIds.includes(o.id) || o.type === 'text') return o;
        return applyEnvelopeToObject(o, {
          mode: 'warp',
          preset,
          bend,
          hDistort,
          vDistort,
          rows: o.envelope?.rows ?? 3,
          cols: o.envelope?.cols ?? 3,
          controlPoints: [],
        });
      });
      commitObjects(next);
    },
    [doc.objects, selectedIds, commitObjects]
  );

  const handleMakeEnvelopeMesh = useCallback(
    (rows = 3, cols = 3) => {
      const targets = doc.objects.filter(
        (o) => selectedIds.includes(o.id) && o.type !== 'text'
      );
      if (targets.length === 0) return;
      const next = doc.objects.map((o) => {
        if (!selectedIds.includes(o.id) || o.type === 'text') return o;
        const baseBounds = o.envelope?.sourceBounds ?? getObjectBounds(o);
        if (!baseBounds) return o;
        return applyEnvelopeToObject(o, {
          mode: 'mesh',
          bend: 0,
          hDistort: 0,
          vDistort: 0,
          rows,
          cols,
          controlPoints: createDefaultEnvelopeMeshPoints(baseBounds, rows, cols),
        });
      });
      commitObjects(next);
      setNoticeBanner(`Envelope Mesh ${rows}×${cols} dibuat — seret titik kisi pada kanvas.`);
    },
    [doc.objects, selectedIds, commitObjects]
  );

  const handleExpandEnvelope = useCallback(() => {
    if (!doc.objects.some((o) => selectedIds.includes(o.id) && Boolean(o.envelope))) return;
    commitObjects(
      doc.objects.map((o) => (selectedIds.includes(o.id) ? expandEnvelopeObject(o) : o))
    );
    setNoticeBanner('Envelope diekspansi menjadi path vektor permanen.');
  }, [doc.objects, selectedIds, commitObjects]);

  const handleReleaseEnvelope = useCallback(() => {
    if (!doc.objects.some((o) => selectedIds.includes(o.id) && Boolean(o.envelope))) return;
    commitObjects(
      doc.objects.map((o) => (selectedIds.includes(o.id) ? releaseEnvelopeObject(o) : o))
    );
    setNoticeBanner('Envelope dilepas dan bentuk asli dikembalikan.');
  }, [doc.objects, selectedIds, commitObjects]);

  const handleCreateGradientMesh = useCallback(
    (rows = 3, cols = 3) => {
      const targets = doc.objects.filter(
        (o) => selectedIds.includes(o.id) && o.type !== 'text' && o.type !== 'image' && o.type !== 'symbol'
      );
      if (targets.length === 0) return;
      const next = doc.objects.map((o) =>
        selectedIds.includes(o.id) && o.type !== 'text' && o.type !== 'image' && o.type !== 'symbol'
          ? createGradientMeshFromObject(o, rows, cols)
          : o
      );
      commitObjects(next);
      setSelectedMeshNodeId('mn_1_1');
      setActiveTool('gradientMesh');
      setNoticeBanner(`Gradient Mesh ${rows}×${cols} dibuat — pilih titik node untuk ubah warna.`);
    },
    [doc.objects, selectedIds, commitObjects]
  );

  const handleUpdateMeshNodeProp = useCallback(
    (objectId: string, nodeId: string, patch: { color?: string; opacity?: number }) => {
      const next = doc.objects.map((o) =>
        o.id === objectId ? updateMeshNode(o, nodeId, patch) : o
      );
      commitObjects(next);
    },
    [doc.objects, commitObjects]
  );

  const handleExpandGradientMesh = useCallback(() => {
    if (!doc.objects.some((o) => selectedIds.includes(o.id) && Boolean(o.gradientMesh))) return;
    const expandedIds: string[] = [];
    const next = doc.objects.flatMap((o) => {
      if (!selectedIds.includes(o.id) || !o.gradientMesh) return [o];
      const parts = expandGradientMeshToPaths(o);
      parts.forEach((p) => expandedIds.push(p.id));
      return parts;
    });
    commitObjects(next, expandedIds);
    setSelectedMeshNodeId(null);
    setNoticeBanner('Gradient Mesh diekspansi menjadi objek vektor & clip group.');
  }, [doc.objects, selectedIds, commitObjects]);

  const handleClearGradientMesh = useCallback(() => {
    if (!doc.objects.some((o) => selectedIds.includes(o.id) && Boolean(o.gradientMesh))) return;
    commitObjects(
      doc.objects.map((o) => (selectedIds.includes(o.id) ? { ...o, gradientMesh: null } : o))
    );
    setSelectedMeshNodeId(null);
    setNoticeBanner('Gradient Mesh dihapus dari objek.');
  }, [doc.objects, selectedIds, commitObjects]);

  const handleUpdateArtboard = useCallback(
    (ab: Artboard) => {
      updateActiveDoc((d) => {
        const nextList = (d.artboards && d.artboards.length > 0
          ? d.artboards
          : [{ id: activeArtboardId, x: 0, y: 0, ...d.artboard }]
        ).map((item) => (item.id === activeArtboardId ? { ...item, ...ab } : item));
        return { ...d, artboard: ab, artboards: nextList };
      });
    },
    [activeArtboardId, updateActiveDoc]
  );

  const handleUpdateArtboards = useCallback(
    (nextList: ArtboardItem[], nextActiveId?: string) => {
      const targetId = nextActiveId ?? activeArtboardId;
      const activeAb = nextList.find((ab) => ab.id === targetId) ?? nextList[0];
      updateActiveDoc((d) => ({
        ...d,
        artboards: nextList,
        activeArtboardId: activeAb?.id ?? d.activeArtboardId,
        artboard: activeAb
          ? { name: activeAb.name, width: activeAb.width, height: activeAb.height, background: activeAb.background }
          : d.artboard,
      }));
    },
    [activeArtboardId, updateActiveDoc]
  );

  const handleSelectArtboard = useCallback(
    (id: string) => {
      const target = docArtboards.find((ab) => ab.id === id);
      if (!target) return;
      updateActiveDoc((d) => ({
        ...d,
        activeArtboardId: id,
        artboard: { name: target.name, width: target.width, height: target.height, background: target.background },
      }));
    },
    [docArtboards, updateActiveDoc]
  );

  const handleAddArtboard = useCallback(() => {
    const rightMost = docArtboards.reduce((acc, ab) => Math.max(acc, ab.x + ab.width), 0);
    const nextNum = docArtboards.length + 1;
    const newAb: ArtboardItem = {
      id: uid('ab'),
      name: `Artboard ${nextNum}`,
      x: rightMost + 80,
      y: activeArtboardItem.y,
      width: activeArtboardItem.width,
      height: activeArtboardItem.height,
      background: '#FFFFFF',
    };
    handleUpdateArtboards([...docArtboards, newAb], newAb.id);
    setNoticeBanner(`${newAb.name} ditambahkan ke pasteboard.`);
  }, [docArtboards, activeArtboardItem, handleUpdateArtboards]);

  const handleDeleteArtboard = useCallback(
    (id: string) => {
      if (docArtboards.length <= 1) return;
      const remaining = docArtboards.filter((ab) => ab.id !== id);
      const nextActive = id === activeArtboardId ? remaining[0].id : activeArtboardId;
      handleUpdateArtboards(remaining, nextActive);
    },
    [docArtboards, activeArtboardId, handleUpdateArtboards]
  );

  const handleAddGuide = useCallback(
    (orientation: 'horizontal' | 'vertical', pos: number) => {
      updateActiveDoc((d) => ({
        ...d,
        showGuides: true,
        guides: [...(d.guides ?? []), { id: uid('guide'), orientation, pos }],
      }));
    },
    [updateActiveDoc]
  );

  const handleMoveGuide = useCallback(
    (id: string, pos: number) => {
      updateActiveDoc((d) => ({
        ...d,
        guides: (d.guides ?? []).map((g) => (g.id === id ? { ...g, pos } : g)),
      }));
    },
    [updateActiveDoc]
  );

  const handleDeleteGuide = useCallback(
    (id: string) => {
      updateActiveDoc((d) => ({
        ...d,
        guides: (d.guides ?? []).filter((g) => g.id !== id),
      }));
    },
    [updateActiveDoc]
  );

  const handleCopySelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const copied = doc.objects.filter((o) => selectedIds.includes(o.id));
    setClipboard(copied);
  }, [doc.objects, selectedIds]);

  const handleCutSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const copied = doc.objects.filter((o) => selectedIds.includes(o.id));
    setClipboard(copied);
    commitObjects(doc.objects.filter((o) => !selectedIds.includes(o.id)), []);
  }, [doc.objects, selectedIds, commitObjects]);

  const handlePaste = useCallback(
    (inPlace = false) => {
      if (clipboard.length === 0) return;
      const offset = inPlace ? 0 : 24;
      const pasted: VectorObject[] = [];
      const newIds: string[] = [];
      for (const o of clipboard) {
        const id = uid('paste');
        newIds.push(id);
        pasted.push({
          ...translateObject(o, offset, offset),
          id,
          layerId: activeLayerId,
          groupId: null,
        });
      }
      commitObjects([...doc.objects, ...pasted], newIds);
    },
    [clipboard, activeLayerId, doc.objects, commitObjects]
  );

  const handleSelectAll = useCallback(() => {
    const selectable = doc.objects.filter((o) => {
      const layer = doc.layers.find((l) => l.id === o.layerId);
      return o.visible && !o.locked && (layer ? layer.visible && !layer.locked : true);
    });
    setSelectedIds(selectable.map((o) => o.id));
  }, [doc.objects, doc.layers]);

  const handleLockSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    commitObjects(
      doc.objects.map((o) => (selectedIds.includes(o.id) ? { ...o, locked: true } : o)),
      []
    );
  }, [doc.objects, selectedIds, commitObjects]);

  const handleUnlockAll = useCallback(() => {
    commitObjects(doc.objects.map((o) => ({ ...o, locked: false })));
  }, [doc.objects, commitObjects]);

  const handleToggleAnchorSmooth = useCallback(
    (objectId: string, pointIdx: number) => {
      commitObjects(
        doc.objects.map((o) =>
          o.id === objectId && o.type === 'path' ? toggleAnchorSmooth(o, pointIdx) : o
        )
      );
    },
    [doc.objects, commitObjects]
  );

  const handleDeleteAnchor = useCallback(
    (objectId: string, pointIdx: number) => {
      commitObjects(
        doc.objects.map((o) =>
          o.id === objectId && o.type === 'path' ? deleteAnchorPoint(o, pointIdx) : o
        )
      );
      setSelectedAnchor(null);
    },
    [doc.objects, commitObjects]
  );

  const handleResetWorkspace = useCallback(() => {
    const fresh = normalizeDocument(createStarterDocument());
    setDocuments([fresh]);
    setHistories({ [fresh.id]: { stack: [fresh.objects], idx: 0 } });
    setActiveDocId(fresh.id);
    setSelectedIds([]);
    setSelectedAnchor(null);
    setActiveLayerId(fresh.layers[1]?.id ?? fresh.layers[0].id);
    fitArtboard(fresh.artboard);
    setNoticeBanner('Kanvas dikembalikan ke proyek contoh awal.');
  }, [fitArtboard]);

  const handleSwapFillStroke = useCallback(() => {
    const prevFill = activeFill;
    const prevStroke = activeStroke;
    setActiveFill(prevStroke);
    setActiveStroke(prevFill);
    if (selectedIds.length > 0) {
      const next = doc.objects.map((o) =>
        selectedIds.includes(o.id)
          ? {
              ...o,
              fill: o.stroke,
              gradient: null,
              stroke: o.fill,
              strokeWidth: o.fill ? Math.max(1, o.strokeWidth) : 0,
            }
          : o
      );
      commitObjects(next);
    }
  }, [activeFill, activeStroke, selectedIds, doc.objects, commitObjects]);

  const handleResetColors = useCallback(() => {
    setActiveFill('#FFFFFF');
    setActiveStroke('#000000');
    setActiveStrokeWidth(2);
  }, []);

  const handleClearActiveColor = useCallback(() => {
    if (activeColorTarget === 'fill') {
      setActiveFill(null);
      if (selectedIds.length > 0 && activeTool !== 'livePaint') {
        commitObjects(
          doc.objects.map((o) =>
            selectedIds.includes(o.id) ? { ...o, fill: null, gradient: null } : o
          )
        );
      }
    } else {
      setActiveStroke(null);
      if (selectedIds.length > 0) {
        commitObjects(
          doc.objects.map((o) =>
            selectedIds.includes(o.id) ? { ...o, stroke: null, strokeWidth: 0 } : o
          )
        );
      }
    }
  }, [activeColorTarget, activeTool, selectedIds, doc.objects, commitObjects]);

  const handleApplySwatch = useCallback(
    (hex: string) => {
      const targetFill = activeTool === 'livePaint' || activeColorTarget === 'fill';
      if (targetFill) {
        setActiveFill(hex);
      } else {
        setActiveStroke(hex);
      }
      if (selectedIds.length > 0 && !(activeTool === 'livePaint' && targetFill)) {
        const next = doc.objects.map((o) => {
          if (!selectedIds.includes(o.id)) return o;
          if (targetFill) return { ...o, fill: hex, fillSwatchId: null, gradient: null, patternId: null };
          return { ...o, stroke: hex, strokeSwatchId: null, strokeWidth: Math.max(1, o.strokeWidth) };
        });
        commitObjects(next);
      }
    },
    [activeColorTarget, activeTool, selectedIds, doc.objects, commitObjects]
  );

  const handleApplyColorSwatch = useCallback(
    (sw: ColorSwatch) => {
      const targetFill = activeTool === 'livePaint' || activeColorTarget === 'fill';
      if (targetFill) setActiveFill(sw.hex);
      else setActiveStroke(sw.hex);
      if (selectedIds.length > 0 && !(activeTool === 'livePaint' && targetFill)) {
        const next = doc.objects.map((o) => {
          if (!selectedIds.includes(o.id)) return o;
          if (targetFill) {
            const tint = o.fillTint ?? 100;
            return {
              ...o,
              fill: applyTintToHex(sw.hex, tint),
              fillSwatchId: sw.id,
              fillTint: tint,
              gradient: null,
            };
          }
          const tint = o.strokeTint ?? 100;
          return {
            ...o,
            stroke: applyTintToHex(sw.hex, tint),
            strokeSwatchId: sw.id,
            strokeTint: tint,
            strokeWidth: Math.max(1, o.strokeWidth),
          };
        });
        commitObjects(next);
      }
    },
    [activeColorTarget, activeTool, selectedIds, doc.objects, commitObjects]
  );

  const handleAddColorSwatch = useCallback(
    (sw: ColorSwatch) => {
      updateActiveDoc((d) => ({
        ...d,
        swatches: [...(d.swatches ?? DEFAULT_SWATCHES), sw],
      }));
      setNoticeBanner(`Swatch "${sw.name}" (${sw.type.toUpperCase()}) ditambahkan.`);
    },
    [updateActiveDoc]
  );

  const handleUpdateColorSwatch = useCallback(
    (updated: ColorSwatch) => {
      const nextDoc = updateSwatchInDocument(doc, updated);
      updateActiveDoc(() => nextDoc);
      if (nextDoc.objects !== doc.objects) {
        commitObjects(nextDoc.objects);
      }
    },
    [doc, updateActiveDoc, commitObjects]
  );

  const handleDeleteColorSwatch = useCallback(
    (swatchId: string) => {
      updateActiveDoc((d) => ({
        ...d,
        swatches: (d.swatches ?? DEFAULT_SWATCHES).filter((s) => s.id !== swatchId),
      }));
    },
    [updateActiveDoc]
  );

  const handleImportPaletteSwatches = useCallback(
    (imported: ColorSwatch[]) => {
      updateActiveDoc((d) => {
        const existing = d.swatches ?? DEFAULT_SWATCHES;
        return { ...d, swatches: [...existing, ...imported] };
      });
      setNoticeBanner(`${imported.length} swatch warna diimpor ke pustaka dokumen.`);
    },
    [updateActiveDoc]
  );

  const docPrintSettings = useMemo(() => getPrintSettings(doc), [doc]);

  const handleUpdatePrintSettings = useCallback(
    (nextPs: PrintSettings) => {
      updateActiveDoc((d) => ({ ...d, printSettings: nextPs }));
    },
    [updateActiveDoc]
  );

  const handleImportIccProfile = useCallback(
    (prof: IccProfileInfo) => {
      updateActiveDoc((d) => ({
        ...d,
        customIccProfiles: [...(d.customIccProfiles ?? []), prof],
      }));
      setNoticeBanner(`Profil ICC "${prof.name}" berhasil dimuat & diterapkan.`);
    },
    [updateActiveDoc]
  );

  const handleOutlineAllTexts = useCallback(() => {
    const textObjs = doc.objects.filter((o) => o.type === 'text');
    if (textObjs.length === 0) return;
    const next = doc.objects.flatMap((o) => (o.type === 'text' ? convertTextToOutlines(o) : [o]));
    commitObjects(next, []);
    setNoticeBanner(`${textObjs.length} objek teks di-outline untuk kesiapan cetak.`);
  }, [doc.objects, commitObjects]);

  const handleConvertOutOfGamutToProfile = useCallback(() => {
    const ps = getPrintSettings(doc);
    const profiles = doc.customIccProfiles ?? [];
    const next = doc.objects.map((o) => ({
      ...o,
      fill: o.fill ? softProofHex(o.fill, ps.iccProfileId, ps.renderingIntent, profiles) : null,
      stroke: o.stroke ? softProofHex(o.stroke, ps.iccProfileId, ps.renderingIntent, profiles) : null,
    }));
    commitObjects(next);
    setNoticeBanner(`Warna objek disesuaikan ke gamut profil ${ps.iccProfileId.toUpperCase()}.`);
  }, [doc, commitObjects]);

  const handleApplyGradientPreset = useCallback(
    (gradient: GradientFill) => {
      const fallbackHex = gradient.stops[0]?.color ?? '#2F80ED';
      setActiveFill(fallbackHex);
      if (selectedIds.length > 0) {
        commitObjects(
          doc.objects.map((o) =>
            selectedIds.includes(o.id) ? { ...o, fill: fallbackHex, gradient, patternId: null } : o
          )
        );
      }
    },
    [selectedIds, doc.objects, commitObjects]
  );

  // Fase 6: Raster Image, Image Trace, Symbols, Graphic Styles & Patterns
  const placeImageFromUrl = useCallback(
    (url: string, filename: string, embedMode: 'embedded' | 'linked' = 'embedded') => {
      const img = new Image();
      img.onload = () => {
        const natW = Math.max(1, img.naturalWidth || 320);
        const natH = Math.max(1, img.naturalHeight || 240);
        const maxSide = 320;
        const scale = Math.min(1, maxSide / Math.max(natW, natH));
        const w = Math.max(48, round2(natW * scale));
        const h = Math.max(48, round2(natH * scale));
        const cx = activeArtboardItem.x + activeArtboardItem.width / 2;
        const cy = activeArtboardItem.y + activeArtboardItem.height / 2;
        const newImg: VectorImage = {
          id: uid('img'),
          type: 'image',
          name: filename.replace(/\.[^.]+$/, '') || 'Gambar Raster',
          x: round2(cx - w / 2),
          y: round2(cy - h / 2),
          width: w,
          height: h,
          naturalWidth: natW,
          naturalHeight: natH,
          href: url,
          embedMode,
          linkStatus: 'ok',
          sourceFilename: filename,
          fill: null,
          stroke: null,
          strokeWidth: 0,
          opacity: 1,
          rotation: 0,
          visible: true,
          locked: false,
          layerId: activeLayerId,
        };
        commitObjects([...doc.objects, newImg], [newImg.id]);
        setActiveTool('select');
        setNoticeBanner(`Gambar "${filename}" (${natW}×${natH} px) ditempatkan ke kanvas.`);
      };
      img.onerror = () => {
        setNoticeBanner(`Gagal memuat gambar "${filename}".`);
      };
      img.src = url;
    },
    [activeArtboardItem, activeLayerId, commitObjects, doc.objects]
  );

  const handlePlaceImageFile = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          placeImageFromUrl(reader.result, file.name, 'embedded');
        }
      };
      reader.readAsDataURL(file);
    },
    [placeImageFromUrl]
  );

  const handlePlaceSampleImage = useCallback(() => {
    const url = createSampleLogoRasterDataUrl();
    if (url) {
      placeImageFromUrl(url, 'logo-demo-raster.png', 'embedded');
    }
  }, [placeImageFromUrl]);

  const handleReplaceImageFile = useCallback(
    (objectId: string, file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        if (!dataUrl) return;
        const img = new Image();
        img.onload = () => {
          const natW = Math.max(1, img.naturalWidth || 320);
          const natH = Math.max(1, img.naturalHeight || 240);
          commitObjects(
            doc.objects.map((o) =>
              o.id === objectId && o.type === 'image'
                ? {
                    ...o,
                    href: dataUrl,
                    naturalWidth: natW,
                    naturalHeight: natH,
                    sourceFilename: file.name,
                    linkStatus: 'ok',
                  }
                : o
            )
          );
          setNoticeBanner(`Gambar "${file.name}" berhasil ditautkan ulang.`);
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    },
    [doc.objects, commitObjects]
  );

  const handleCreateImageMask = useCallback(
    (imageId: string) => {
      const target = doc.objects.find((o) => o.id === imageId && o.type === 'image');
      if (!target || target.type !== 'image') return;
      const clipGid = uid('clip');
      const maskObj: VectorObject = {
        id: uid('imgmask'),
        type: 'ellipse',
        name: `Mask ${target.name}`,
        cx: round2(target.x + target.width / 2),
        cy: round2(target.y + target.height / 2),
        rx: round2(target.width * 0.46),
        ry: round2(target.height * 0.46),
        fill: '#FFFFFF',
        stroke: null,
        strokeWidth: 0,
        opacity: 1,
        rotation: target.rotation,
        visible: true,
        locked: false,
        layerId: target.layerId,
        clipGroupId: clipGid,
        isClipMask: true,
      };
      const next = doc.objects.flatMap((o) =>
        o.id === target.id
          ? [{ ...o, clipGroupId: clipGid, isClipMask: false }, maskObj]
          : [o]
      );
      commitObjects(next, [target.id, maskObj.id]);
      setNoticeBanner('Image Mask (Elips) dibuat untuk gambar terpilih.');
    },
    [doc.objects, commitObjects]
  );

  const handleApplyImageTrace = useCallback(
    (paths: VectorPath[], replaceImageId?: string) => {
      if (paths.length === 0) {
        setNoticeBanner('Tidak ada bentuk vektor yang dihasilkan dari Image Trace.');
        return;
      }
      const normalized = paths.map((p) => ({ ...p, layerId: activeLayerId }));
      const baseObjects = replaceImageId
        ? doc.objects.filter((o) => o.id !== replaceImageId)
        : doc.objects;
      const nextIds = normalized.map((p) => p.id);
      commitObjects([...baseObjects, ...normalized], nextIds);
      setActiveTool('select');
      setNoticeBanner(`Image Trace menghasilkan ${normalized.length} path vektor yang dapat diedit.`);
    },
    [activeLayerId, doc.objects, commitObjects]
  );

  const handleCreateSymbolFromSelection = useCallback(() => {
    const selected = doc.objects.filter((o) => selectedIds.includes(o.id));
    if (selected.length === 0) return;
    const symName =
      selected.length === 1
        ? `Simbol ${selected[0].name}`
        : `Simbol Kustom ${docSymbols.length + 1}`;
    const sym = createSymbolFromSelection(doc.objects, selectedIds, symName, 'Kustom');
    if (!sym) return;
    const b = getMultiBounds(selected);
    const cx = b ? b.x + b.width / 2 : activeArtboardItem.x + activeArtboardItem.width / 2;
    const cy = b ? b.y + b.height / 2 : activeArtboardItem.y + activeArtboardItem.height / 2;
    const inst = instantiateSymbol(sym, cx, cy, activeLayerId, 1, 0);
    const remaining = doc.objects.filter((o) => !selectedIds.includes(o.id));
    const nextObjects = recomputeBlends([...remaining, inst]);
    updateActiveDoc((d) => ({
      ...d,
      symbols: [...getDocSymbols(d), sym],
      objects: nextObjects,
    }));
    setHistories((prev) => {
      const cur = prev[doc.id] ?? { stack: [doc.objects], idx: 0 };
      const sliced = cur.stack.slice(0, cur.idx + 1);
      const nextStack = [...sliced, nextObjects].slice(-50);
      return { ...prev, [doc.id]: { stack: nextStack, idx: nextStack.length - 1 } };
    });
    setActiveSymbolId(sym.id);
    setSelectedIds([inst.id]);
    setNoticeBanner(`Simbol "${sym.name}" disimpan ke pustaka & ditempatkan.`);
  }, [doc, selectedIds, docSymbols.length, activeArtboardItem, activeLayerId, updateActiveDoc]);

  const handlePlaceSymbolOnCanvas = useCallback(
    (symbolId: string) => {
      const sym = docSymbols.find((s) => s.id === symbolId) ?? docSymbols[0];
      if (!sym) return;
      const jitter = (doc.objects.length % 5) * 18 - 36;
      const cx = activeArtboardItem.x + activeArtboardItem.width / 2 + jitter;
      const cy = activeArtboardItem.y + activeArtboardItem.height / 2 + jitter;
      const inst = instantiateSymbol(sym, cx, cy, activeLayerId, 1, 0);
      commitObjects([...doc.objects, inst], [inst.id]);
      setActiveSymbolId(sym.id);
      setNoticeBanner(`Simbol "${sym.name}" ditempatkan ke kanvas.`);
    },
    [docSymbols, doc.objects, activeArtboardItem, activeLayerId, commitObjects]
  );

  const handleBreakSymbolLink = useCallback(() => {
    const hasSym = doc.objects.some((o) => selectedIds.includes(o.id) && o.type === 'symbol');
    if (!hasSym) return;
    const newIds: string[] = [];
    const next = doc.objects.flatMap((o) => {
      if (!selectedIds.includes(o.id) || o.type !== 'symbol') return [o];
      const sym = docSymbols.find((s) => s.id === o.symbolId) ?? docSymbols[0];
      if (!sym) return [o];
      const expanded = expandSymbolInstance(o, sym);
      expanded.forEach((ex) => newIds.push(ex.id));
      return expanded;
    });
    commitObjects(next, newIds);
    setNoticeBanner('Tautan Symbol diputuskan menjadi objek vektor independen.');
  }, [doc.objects, selectedIds, docSymbols, commitObjects]);

  const handleApplyGraphicStyle = useCallback(
    (style: GraphicStyleItem) => {
      if (selectedIds.length === 0) {
        setNoticeBanner('Pilih minimal 1 objek di kanvas untuk menerapkan Gaya Grafis.');
        return;
      }
      commitObjects(applyGraphicStyleToObjects(doc.objects, selectedIds, style));
      setNoticeBanner(`Gaya "${style.name}" diterapkan.`);
    },
    [selectedIds, doc.objects, commitObjects]
  );

  const handleSaveGraphicStyleFromSelection = useCallback(
    (name: string) => {
      const target = doc.objects.find((o) => selectedIds.includes(o.id));
      if (!target) return;
      const style = captureGraphicStyleFromObject(target, name || `Gaya ${docGraphicStyles.length + 1}`);
      updateActiveDoc((d) => ({
        ...d,
        graphicStyles: [...getDocGraphicStyles(d), style],
      }));
      setNoticeBanner(`Gaya Grafis "${style.name}" disimpan ke Aset.`);
    },
    [doc.objects, selectedIds, docGraphicStyles.length, updateActiveDoc]
  );

  const handleCreatePattern = useCallback(
    (pattern: PatternSwatch, applyNow: boolean) => {
      const nextObjects =
        applyNow && selectedIds.length > 0
          ? recomputeBlends(
              doc.objects.map((o) =>
                selectedIds.includes(o.id) && o.type !== 'image' && o.type !== 'symbol'
                  ? { ...o, patternId: pattern.id, gradient: null }
                  : o
              )
            )
          : doc.objects;
      updateActiveDoc((d) => ({
        ...d,
        patterns: [...getDocPatterns(d), pattern],
        objects: nextObjects,
      }));
      if (applyNow && selectedIds.length > 0) {
        setHistories((prev) => {
          const cur = prev[doc.id] ?? { stack: [doc.objects], idx: 0 };
          const sliced = cur.stack.slice(0, cur.idx + 1);
          const nextStack = [...sliced, nextObjects].slice(-50);
          return { ...prev, [doc.id]: { stack: nextStack, idx: nextStack.length - 1 } };
        });
      }
      setNoticeBanner(`Pola "${pattern.name}" disimpan ke pustaka Aset.`);
    },
    [selectedIds, doc, updateActiveDoc]
  );

  const handleApplyPatternFill = useCallback(
    (patternId: string | null) => {
      if (selectedIds.length === 0) {
        setNoticeBanner('Pilih objek di kanvas untuk mengisi pola.');
        return;
      }
      commitObjects(
        doc.objects.map((o) =>
          selectedIds.includes(o.id) && o.type !== 'image' && o.type !== 'symbol'
            ? { ...o, patternId, gradient: patternId ? null : o.gradient }
            : o
        )
      );
    },
    [selectedIds, doc.objects, commitObjects]
  );

  const handleExpandPatternFill = useCallback(() => {
    const newIds: string[] = [];
    let changed = false;
    const next = doc.objects.flatMap((o) => {
      if (!selectedIds.includes(o.id) || !o.patternId) return [o];
      const pat = docPatterns.find((p) => p.id === o.patternId);
      if (!pat) return [o];
      const expanded = expandPatternFillToObjects(o, pat, o.layerId);
      if (expanded.length === 0) return [o];
      changed = true;
      expanded.forEach((ex) => newIds.push(ex.id));
      return expanded;
    });
    if (changed) {
      commitObjects(next, newIds);
      setNoticeBanner('Fill Pola diekspansi menjadi objek vektor independen.');
    }
  }, [doc.objects, selectedIds, docPatterns, commitObjects]);

  const handleLoadBytes = useCallback(
    (bytes: Uint8Array, filename: string) => {
      try {
        const parsed = parseVectorFile(bytes, filename);
        const uniqueDoc = normalizeDocument({ ...parsed, id: uid('doc') });
        setDocuments((prev) => [...prev, uniqueDoc]);
        setHistories((prev) => ({
          ...prev,
          [uniqueDoc.id]: { stack: [uniqueDoc.objects], idx: 0 },
        }));
        setActiveDocId(uniqueDoc.id);
        setSelectedIds([]);
        setActiveLayerId(uniqueDoc.layers[0]?.id ?? 'layer_1');
        setOpenFileModal(false);
        setOpenError(null);
        fitArtboard(uniqueDoc.artboard);

        if (uniqueDoc.importWarnings && uniqueDoc.importWarnings.length > 0) {
          setNoticeBanner(uniqueDoc.importWarnings[0]);
        } else {
          setNoticeBanner(
            `Berhasil membuka "${filename}" (${uniqueDoc.objects.length} objek vektor, ${uniqueDoc.layers.length} layer).`
          );
        }
      } catch (err) {
        setOpenError(err instanceof Error ? err.message : 'Gagal membaca file.');
        setOpenFileModal(true);
      }
    },
    [fitArtboard]
  );

  const handleDropFiles = useCallback(
    async (files: FileList) => {
      const file = files[0];
      if (!file) return;
      const lower = file.name.toLowerCase();
      if (
        file.type.startsWith('image/') &&
        file.type !== 'image/svg+xml' ||
        lower.endsWith('.png') ||
        lower.endsWith('.jpg') ||
        lower.endsWith('.jpeg') ||
        lower.endsWith('.webp')
      ) {
        handlePlaceImageFile(file);
        return;
      }
      const buf = await file.arrayBuffer();
      handleLoadBytes(new Uint8Array(buf), file.name);
    },
    [handleLoadBytes, handlePlaceImageFile]
  );

  const handleExport = useCallback(
    (format: 'ai' | 'svg' | 'pdf' | 'png' | 'json', scale = 2, printOpts?: PrintExportOptions) => {
      const safeName = doc.title.replace(/[^\w\s-]/g, '').trim() || 'karya-vektor';
      const triggerDownload = (blob: Blob, filename: string) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
      };

      if (format === 'ai') {
        const bytes = exportToAi(doc, printOpts);
        triggerDownload(
          new Blob([bytes.buffer as ArrayBuffer], { type: 'application/postscript' }),
          `${safeName}.ai`
        );
        setNoticeBanner(`File "${safeName}.ai" berhasil diekspor.`);
        return;
      }
      if (format === 'pdf') {
        const bytes = exportToPdf(doc, printOpts);
        triggerDownload(
          new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
          `${safeName}.pdf`
        );
        setNoticeBanner(`Dokumen "${safeName}.pdf" (${docArtboards.length} halaman) berhasil diekspor.`);
        return;
      }
      if (format === 'svg') {
        const svg = exportToSvg(doc, activeArtboardItem, printOpts);
        triggerDownload(new Blob([svg], { type: 'image/svg+xml' }), `${safeName}.svg`);
        setNoticeBanner(`File "${safeName}.svg" berhasil diekspor.`);
        return;
      }
      if (format === 'json') {
        const json = exportToJson(doc);
        triggerDownload(new Blob([json], { type: 'application/json' }), `${safeName}.vektor.json`);
        setNoticeBanner(`Proyek "${safeName}.vektor.json" berhasil disimpan.`);
        return;
      }
      const svg = exportToSvg(doc, activeArtboardItem);
      const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const svgUrl = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = doc.artboard.width * scale;
        canvas.height = doc.artboard.height * scale;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.scale(scale, scale);
          ctx.drawImage(img, 0, 0);
          canvas.toBlob((pngBlob) => {
            if (pngBlob) {
              triggerDownload(pngBlob, `${safeName}.png`);
              setNoticeBanner(`Gambar "${safeName}.png" (${scale}x) berhasil diekspor.`);
            }
            URL.revokeObjectURL(svgUrl);
          }, 'image/png');
        }
      };
      img.src = svgUrl;
    },
    [doc, docArtboards.length, activeArtboardItem]
  );

  // Global Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement;
      if (isInput) return;

      const meta = e.metaKey || e.ctrlKey;

      if (meta && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (meta && e.altKey && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleUpdatePrintSettings({
          ...docPrintSettings,
          softProofing: !docPrintSettings.softProofing,
        });
        return;
      }
      if ((meta && e.key.toLowerCase() === 'y') || (meta && e.shiftKey && e.key.toLowerCase() === 'z')) {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (meta && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handleCopySelected();
        return;
      }
      if (meta && e.key.toLowerCase() === 'x') {
        e.preventDefault();
        handleCutSelected();
        return;
      }
      if (meta && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        handlePaste(e.shiftKey);
        return;
      }
      if (meta && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        if (e.shiftKey) {
          setSelectedIds([]);
          setSelectedAnchor(null);
        } else {
          handleSelectAll();
        }
        return;
      }
      if (meta && e.key === '2') {
        e.preventDefault();
        if (e.altKey) handleUnlockAll();
        else handleLockSelected();
        return;
      }
      if (meta && e.key === '0') {
        e.preventDefault();
        fitArtboard(doc.artboard);
        return;
      }
      if (meta && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicateSelected();
        return;
      }
      if (meta && e.key === '7') {
        e.preventDefault();
        if (e.altKey) handleReleaseClippingMask();
        else handleMakeClippingMask();
        return;
      }
      if (meta && e.key === '8') {
        e.preventDefault();
        if (e.altKey) handleReleaseCompoundPath();
        else handleMakeCompoundPath();
        return;
      }
      if (meta && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        handleJoinPaths();
        return;
      }
      if (meta && e.altKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        handleCreateBlend();
        return;
      }
      if (meta && e.key === ';') {
        e.preventDefault();
        updateActiveDoc((d) => ({ ...d, showGuides: !(d.showGuides ?? true) }));
        return;
      }
      if (meta && (e.key === ']' || e.key === '}')) {
        e.preventDefault();
        handleArrange(e.shiftKey ? 'front' : 'forward');
        return;
      }
      if (meta && (e.key === '[' || e.key === '{')) {
        e.preventDefault();
        handleArrange(e.shiftKey ? 'back' : 'backward');
        return;
      }
      if (meta && e.key.toLowerCase() === 'g' && !e.shiftKey) {
        e.preventDefault();
        handleGroupSelected();
        return;
      }
      if (meta && e.key.toLowerCase() === 'g' && e.shiftKey) {
        e.preventDefault();
        handleUngroupSelected();
        return;
      }
      if (meta && e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        handleConvertTextToOutlines();
        return;
      }
      if (meta && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        setOpenError(null);
        setOpenFileModal(true);
        return;
      }
      if (meta && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setFindReplaceModalOpen(true);
        return;
      }
      if (meta && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setExportModal(true);
        return;
      }
      if (meta && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setNewDocModal(true);
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (activeTool === 'direct' && selectedAnchor) {
          e.preventDefault();
          handleDeleteAnchor(selectedAnchor.objectId, selectedAnchor.pointIdx);
          return;
        }
        if (selectedIds.length > 0) {
          e.preventDefault();
          handleDeleteSelected();
        }
        return;
      }

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && selectedIds.length > 0) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        commitObjects(
          doc.objects.map((o) => (selectedIds.includes(o.id) ? translateObject(o, dx, dy) : o))
        );
        return;
      }

      const k = e.key.toLowerCase();
      if (e.shiftKey && k === 'o') {
        setActiveTool('artboard');
        return;
      }
      if (e.shiftKey && k === 'm') {
        setActiveTool('shapeBuilder');
        return;
      }
      if (e.shiftKey && k === 'e') {
        setActiveTool('eraser');
        return;
      }
      if (e.shiftKey && k === 'w') {
        setActiveTool('width');
        return;
      }
      if (e.shiftKey && k === 'l') {
        setActiveTool('livePaint');
        return;
      }
      if (e.shiftKey && k === 'r') {
        setActiveTool('liquify');
        return;
      }
      if (e.shiftKey && k === 'u') {
        setActiveTool('gradientMesh');
        return;
      }
      if (e.shiftKey && k === 't') {
        setActiveTool('typeOnPath');
        return;
      }
      if (e.shiftKey && k === 's') {
        setActiveTool('symbolSprayer');
        return;
      }
      if (k === 'v') setActiveTool('select');
      else if (k === 'a') setActiveTool('direct');
      else if (k === 'p') setActiveTool('pen');
      else if (k === 'n') setActiveTool('pencil');
      else if (k === 'b') setActiveTool('brush');
      else if (k === 'c') setActiveTool('scissors');
      else if (k === 'k') setActiveTool('knife');
      else if (k === 'w') setActiveTool('blend');
      else if (k === 'e' && !e.shiftKey) setActiveTool('freeTransform');
      else if (k === '\\') setActiveTool('line');
      else if (k === 'm') setActiveTool('rect');
      else if (k === 'l') setActiveTool('ellipse');
      else if (k === 'g') setActiveTool('polygon');
      else if (k === 's') setActiveTool('star');
      else if (k === 't') setActiveTool('text');
      else if (k === 'u') setActiveTool('gradient');
      else if (k === 'i') setActiveTool('eyedropper');
      else if (k === 'h') setActiveTool('hand');
      else if (k === 'z') setActiveTool('zoom');
      else if (k === 'x') handleSwapFillStroke();
      else if (k === 'd') handleResetColors();
      else if (k === '/') handleClearActiveColor();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleUndo,
    handleRedo,
    handleCopySelected,
    handleCutSelected,
    handlePaste,
    handleSelectAll,
    handleLockSelected,
    handleUnlockAll,
    handleMakeClippingMask,
    handleReleaseClippingMask,
    handleMakeCompoundPath,
    handleReleaseCompoundPath,
    handleJoinPaths,
    handleCreateBlend,
    handleConvertTextToOutlines,
    handleArrange,
    updateActiveDoc,
    handleDeleteAnchor,
    fitArtboard,
    doc.artboard,
    activeTool,
    selectedAnchor,
    handleDuplicateSelected,
    handleGroupSelected,
    handleUngroupSelected,
    handleDeleteSelected,
    handleSwapFillStroke,
    handleResetColors,
    handleClearActiveColor,
    selectedIds,
    doc.objects,
    commitObjects,
  ]);

  useEffect(() => {
    if (!noticeBanner) return;
    const t = setTimeout(() => setNoticeBanner(null), 5000);
    return () => clearTimeout(t);
  }, [noticeBanner]);

  const selectedObjects = useMemo(
    () => doc.objects.filter((o) => selectedIds.includes(o.id)),
    [doc.objects, selectedIds]
  );

  return (
    <div className="h-screen w-screen flex flex-col bg-[#141518] text-[#F3F4F6] overflow-hidden">
      <TopBar
        title={doc.title}
        sourceFormat={doc.sourceFormat}
        onTitleChange={(title) => updateActiveDoc((d) => ({ ...d, title }))}
        zoom={zoom}
        onZoomChange={setZoom}
        onFitArtboard={() => fitArtboard(doc.artboard)}
        canUndo={activeHist.idx > 0}
        canRedo={activeHist.idx < activeHist.stack.length - 1}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onOpenNewDoc={() => setNewDocModal(true)}
        onOpenFileModal={() => {
          setOpenError(null);
          setOpenFileModal(true);
        }}
        onOpenExportModal={() => setExportModal(true)}
        onResetWorkspace={handleResetWorkspace}
        hasSelection={selectedIds.length > 0}
        canClippingMask={selectedIds.length >= 2}
        hasClippingMask={selectedObjects.some((o) => Boolean(o.clipGroupId))}
        canPaste={clipboard.length > 0}
        onCutSelected={handleCutSelected}
        onCopySelected={handleCopySelected}
        onPaste={() => handlePaste(false)}
        onSelectAll={handleSelectAll}
        onDuplicateSelected={handleDuplicateSelected}
        onDeleteSelected={handleDeleteSelected}
        onConvertToPath={handleConvertToPath}
        onFlipSelected={handleFlipSelected}
        onLockSelected={handleLockSelected}
        onUnlockAll={handleUnlockAll}
        onArrange={handleArrange}
        onMakeClippingMask={handleMakeClippingMask}
        onReleaseClippingMask={handleReleaseClippingMask}
        onOffsetPath={handleOffsetPath}
        hasCompoundPath={selectedObjects.some((o) => o.type === 'path' && Boolean(o.holes && o.holes.length > 0))}
        onMakeCompoundPath={handleMakeCompoundPath}
        onReleaseCompoundPath={handleReleaseCompoundPath}
        onOutlineStroke={handleOutlineStroke}
        onExpandAppearance={handleExpandAppearance}
        onSimplifyPath={handleSimplifyPath}
        onJoinPaths={handleJoinPaths}
        onReversePath={handleReversePath}
        onToggleCloseOpenPath={handleToggleCloseOpenPath}
        hasBlend={selectedObjects.some((o) => Boolean(o.blendMeta))}
        onCreateBlend={handleCreateBlend}
        onReleaseBlend={() => handleReleaseBlend()}
        hasLivePaint={selectedObjects.some((o) => Boolean(o.livePaintMeta))}
        onMakeLivePaintGroup={handleMakeLivePaintGroup}
        onExpandLivePaintGroup={() => handleExpandLivePaintGroup()}
        onResetWidthProfile={handleResetWidthProfile}
        onDetachBrush={handleDetachBrush}
        onActivateFreeTransform={() => setActiveTool('freeTransform')}
        hasEnvelope={selectedObjects.some((o) => Boolean(o.envelope))}
        onApplyEnvelopePreset={(preset) => handleApplyEnvelopeWarp(preset, 40, 0, 0)}
        onMakeEnvelopeMesh={() => handleMakeEnvelopeMesh(3, 3)}
        onExpandEnvelope={handleExpandEnvelope}
        onReleaseEnvelope={handleReleaseEnvelope}
        onCreateGradientMesh={() => handleCreateGradientMesh(3, 3)}
        showGrid={showGrid}
        onToggleGrid={() => setShowGrid((v) => !v)}
        snapToGrid={snapToGrid}
        onToggleSnap={() => setSnapToGrid((v) => !v)}
        showRulers={showRulers}
        onToggleRulers={() => setShowRulers((v) => !v)}
        showGuides={showGuides}
        onToggleGuides={() =>
          updateActiveDoc((d) => ({ ...d, showGuides: !(d.showGuides ?? true) }))
        }
        guidesLocked={guidesLocked}
        onToggleGuidesLocked={() =>
          updateActiveDoc((d) => ({ ...d, guidesLocked: !(d.guidesLocked ?? false) }))
        }
        hasGuides={docGuides.length > 0}
        onClearGuides={() => updateActiveDoc((d) => ({ ...d, guides: [] }))}
        outlineMode={outlineMode}
        onToggleOutline={() => setOutlineMode((v) => !v)}
        hasTextSelected={selectedObjects.some((o) => o.type === 'text')}
        onSelectTool={setActiveTool}
        onConvertTextToOutlines={handleConvertTextToOutlines}
        onOpenFindReplace={() => setFindReplaceModalOpen(true)}
        onOpenFontManager={() => setFontManagerModalOpen(true)}
        onToggleMobileInspector={() => setMobileInspectorOpen((v) => !v)}
        softProofing={docPrintSettings.softProofing}
        overprintPreview={docPrintSettings.overprintPreview}
        separationsEnabled={docPrintSettings.separations.enabled}
        showPrintMarks={docPrintSettings.showBleed || docPrintSettings.showCropMarks}
        onToggleSoftProofing={() =>
          handleUpdatePrintSettings({ ...docPrintSettings, softProofing: !docPrintSettings.softProofing })
        }
        onToggleOverprintPreview={() =>
          handleUpdatePrintSettings({ ...docPrintSettings, overprintPreview: !docPrintSettings.overprintPreview })
        }
        onToggleSeparations={() =>
          handleUpdatePrintSettings({
            ...docPrintSettings,
            separations: { ...docPrintSettings.separations, enabled: !docPrintSettings.separations.enabled },
          })
        }
        onTogglePrintMarks={() => {
          const nextOn = !(docPrintSettings.showBleed || docPrintSettings.showCropMarks);
          handleUpdatePrintSettings({
            ...docPrintSettings,
            showBleed: nextOn,
            showSafeArea: nextOn,
            showCropMarks: nextOn,
            showRegistrationMarks: nextOn,
            showColorBars: nextOn,
          });
        }}
        onOpenPrintSetup={(tab = 'setup') => {
          setPrintModalTab(tab);
          setPrintModalOpen(true);
        }}
        onPlaceImageFile={handlePlaceImageFile}
        onPlaceSampleImage={handlePlaceSampleImage}
        onOpenImageTrace={() => setImageTraceOpen(true)}
        hasSymbolSelected={selectedObjects.some((o) => o.type === 'symbol')}
        onCreateSymbol={handleCreateSymbolFromSelection}
        onBreakSymbolLink={handleBreakSymbolLink}
        onOpenPatternMaker={() => setPatternMakerOpen(true)}
      />

      {/* Illustrator Document Tabs + Contextual Control Bar */}
      <ControlBar
        documents={documents}
        activeDocId={doc.id}
        onSelectDoc={(id) => {
          const target = documents.find((d) => d.id === id);
          if (!target) return;
          setActiveDocId(id);
          setSelectedIds([]);
          setActiveLayerId(target.layers[0]?.id ?? 'layer_1');
          fitArtboard(target.artboard);
        }}
        onCloseDoc={(id) => {
          if (documents.length <= 1) return;
          const remaining = documents.filter((d) => d.id !== id);
          setDocuments(remaining);
          if (id === doc.id) {
            const nextDoc = remaining[remaining.length - 1];
            setActiveDocId(nextDoc.id);
            setSelectedIds([]);
            setActiveLayerId(nextDoc.layers[0]?.id ?? 'layer_1');
            fitArtboard(nextDoc.artboard);
          }
        }}
        onNewDoc={() => setNewDocModal(true)}
        activeTool={activeTool}
        selectedObjects={selectedObjects}
        activeFill={activeFill}
        activeStroke={activeStroke}
        activeStrokeWidth={activeStrokeWidth}
        onChangeFill={(hex) => {
          setActiveFill(hex);
          if (selectedIds.length > 0 && activeTool !== 'livePaint') {
            commitObjects(
              doc.objects.map((o) =>
                selectedIds.includes(o.id) ? { ...o, fill: hex, gradient: null, patternId: null } : o
              )
            );
          }
        }}
        onChangeStroke={(hex) => {
          setActiveStroke(hex);
          if (selectedIds.length > 0) {
            commitObjects(
              doc.objects.map((o) =>
                selectedIds.includes(o.id)
                  ? { ...o, stroke: hex, strokeWidth: hex ? Math.max(1, o.strokeWidth) : 0 }
                  : o
              )
            );
          }
        }}
        onChangeStrokeWidth={(w) => {
          setActiveStrokeWidth(w);
          if (selectedIds.length > 0) {
            commitObjects(
              doc.objects.map((o) =>
                selectedIds.includes(o.id)
                  ? { ...o, strokeWidth: w, stroke: w > 0 ? o.stroke ?? '#111827' : null }
                  : o
              )
            );
          }
        }}
        onChangeStrokeDash={(dash) => {
          if (selectedIds.length > 0) {
            commitObjects(
              doc.objects.map((o) => (selectedIds.includes(o.id) ? { ...o, strokeDash: dash } : o))
            );
          }
        }}
        onChangeOpacity={(pct) => {
          if (selectedIds.length > 0) {
            commitObjects(
              doc.objects.map((o) =>
                selectedIds.includes(o.id) ? { ...o, opacity: pct / 100 } : o
              )
            );
          }
        }}
        onGroupSelected={handleGroupSelected}
        onUngroupSelected={handleUngroupSelected}
        onConvertToPath={handleConvertToPath}
        outlineMode={outlineMode}
        onToggleOutline={() => setOutlineMode((v) => !v)}
        smartGuides={smartGuides}
        onToggleSmartGuides={() => setSmartGuides((v) => !v)}
      />

      {/* Main Studio Workspace */}
      <div className="flex-1 flex min-h-0 relative">
        <ToolRail
          activeTool={activeTool}
          onSelectTool={setActiveTool}
          activeFill={activeFill}
          activeStroke={activeStroke}
          activeColorTarget={activeColorTarget}
          onSetColorTarget={setActiveColorTarget}
          onSwapFillStroke={handleSwapFillStroke}
          onResetColors={handleResetColors}
          onClearActiveColor={handleClearActiveColor}
        />

        <main className="flex-1 flex flex-col min-w-0 relative">
          {noticeBanner && (
            <div
              role="status"
              className="absolute bottom-3 right-3 z-30 bg-[#1C1D21]/95 border border-[#32353D] rounded-lg px-3.5 py-2 text-xs text-[#F3F4F6] shadow-xl flex items-center gap-3 max-w-md"
            >
              <span>{noticeBanner}</span>
              <button
                type="button"
                aria-label="Tutup pemberitahuan"
                onClick={() => setNoticeBanner(null)}
                className="text-[#9CA3AF] hover:text-white text-[11px]"
              >
                Tutup
              </button>
            </div>
          )}

          <ArtboardCanvas
            artboard={doc.artboard}
            artboards={docArtboards}
            activeArtboardId={activeArtboardId}
            guides={docGuides}
            showGuides={showGuides}
            guidesLocked={guidesLocked}
            layers={doc.layers}
            objects={doc.objects}
            selectedIds={selectedIds}
            activeLayerId={activeLayerId}
            activeTool={activeTool}
            activeFill={activeFill}
            activeStroke={activeStroke}
            activeStrokeWidth={activeStrokeWidth}
            eraserSize={eraserSize}
            eraserShape={eraserShape}
            activeBrushPreset={activeBrushPreset}
            zoom={zoom}
            pan={pan}
            showGrid={showGrid}
            snapToGrid={snapToGrid}
            showRulers={showRulers}
            outlineMode={outlineMode}
            smartGuidesEnabled={smartGuides}
            onZoomChange={setZoom}
            onPanChange={setPan}
            onSelectIds={setSelectedIds}
            onSelectArtboard={handleSelectArtboard}
            onCommitObjects={commitObjects}
            onPreviewObjects={previewObjects}
            onUpdateArtboard={handleUpdateArtboard}
            onUpdateArtboards={handleUpdateArtboards}
            onAddGuide={handleAddGuide}
            onMoveGuide={handleMoveGuide}
            onDeleteGuide={handleDeleteGuide}
            onSampleColor={(f, s, sampledObj) => {
              if (f !== undefined) setActiveFill(f);
              if (s !== undefined) setActiveStroke(s);
              if (sampledObj && sampledObj.strokeWidth > 0) {
                setActiveStrokeWidth(sampledObj.strokeWidth);
              }
              setActiveTool('select');
            }}
            onCursorMove={setCursorPos}
            onSwitchTool={setActiveTool}
            onDropFiles={(files) => void handleDropFiles(files)}
            onGroupSelected={handleGroupSelected}
            onUngroupSelected={handleUngroupSelected}
            onDuplicateSelected={handleDuplicateSelected}
            onDeleteSelected={handleDeleteSelected}
            onArrange={handleArrange}
            onFlipSelected={handleFlipSelected}
            onMakeClippingMask={handleMakeClippingMask}
            onReleaseClippingMask={handleReleaseClippingMask}
            onOffsetPath={handleOffsetPath}
            onNotify={setNoticeBanner}
            selectedAnchor={selectedAnchor}
            onSelectAnchor={setSelectedAnchor}
            freeTransformMode={freeTransformMode}
            liquifyMode={liquifyMode}
            liquifyRadius={liquifyRadius}
            liquifyIntensity={liquifyIntensity}
            selectedMeshNodeId={selectedMeshNodeId}
            onSelectMeshNode={setSelectedMeshNodeId}
            printSettings={docPrintSettings}
            swatches={doc.swatches}
            customIccProfiles={doc.customIccProfiles}
            symbols={docSymbols}
            patterns={docPatterns}
            activeSymbolId={activeSymbolId}
            onOpenImageTraceForSelection={() => setImageTraceOpen(true)}
          />
        </main>

        {/* Desktop Right Inspector */}
        <div className="hidden lg:flex h-full">
          <InspectorPanel
            artboard={doc.artboard}
            artboards={docArtboards}
            activeArtboardId={activeArtboardId}
            onSelectArtboard={handleSelectArtboard}
            onAddArtboard={handleAddArtboard}
            onDeleteArtboard={handleDeleteArtboard}
            onUpdateArtboards={handleUpdateArtboards}
            layers={doc.layers}
            objects={doc.objects}
            selectedIds={selectedIds}
            activeLayerId={activeLayerId}
            activeTool={activeTool}
            eraserSize={eraserSize}
            onChangeEraserSize={setEraserSize}
            eraserShape={eraserShape}
            onChangeEraserShape={setEraserShape}
            activeColorTarget={activeColorTarget}
            activeFill={activeFill}
            activeStroke={activeStroke}
            selectedAnchor={selectedAnchor}
            onToggleAnchorSmooth={handleToggleAnchorSmooth}
            onDeleteAnchor={handleDeleteAnchor}
            onUpdateArtboard={handleUpdateArtboard}
            onSelectIds={setSelectedIds}
            onSetActiveLayer={setActiveLayerId}
            onAddLayer={() => {
              const nextLayer = {
                id: uid('layer'),
                name: `Layer ${doc.layers.length + 1}`,
                color: LAYER_COLORS[doc.layers.length % LAYER_COLORS.length],
                visible: true,
                locked: false,
              };
              updateActiveDoc((d) => ({ ...d, layers: [...d.layers, nextLayer] }));
              setActiveLayerId(nextLayer.id);
            }}
            onRenameLayer={(id, name) =>
              updateActiveDoc((d) => ({
                ...d,
                layers: d.layers.map((l) => (l.id === id ? { ...l, name } : l)),
              }))
            }
            onToggleLayerVisible={(id) =>
              updateActiveDoc((d) => ({
                ...d,
                layers: d.layers.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l)),
              }))
            }
            onToggleLayerLock={(id) =>
              updateActiveDoc((d) => ({
                ...d,
                layers: d.layers.map((l) => (l.id === id ? { ...l, locked: !l.locked } : l)),
              }))
            }
            onDeleteLayer={(id) => {
              if (doc.layers.length <= 1) return;
              const remaining = doc.layers.filter((l) => l.id !== id);
              const fallbackId = remaining[0].id;
              updateActiveDoc((d) => ({
                ...d,
                layers: remaining,
                objects: d.objects.filter((o) => o.layerId !== id),
              }));
              if (activeLayerId === id) setActiveLayerId(fallbackId);
            }}
            onUpdateObjects={commitObjects}
            onAlign={handleAlign}
            onPathfinder={handlePathfinder}
            onFlip={handleFlipSelected}
            onGroup={handleGroupSelected}
            onUngroup={handleUngroupSelected}
            onConvertToPath={handleConvertToPath}
            onArrange={handleArrange}
            onMakeClippingMask={handleMakeClippingMask}
            onReleaseClippingMask={handleReleaseClippingMask}
            onOffsetPath={handleOffsetPath}
            onMakeCompoundPath={handleMakeCompoundPath}
            onReleaseCompoundPath={handleReleaseCompoundPath}
            onOutlineStroke={handleOutlineStroke}
            onExpandAppearance={handleExpandAppearance}
            onSimplifyPath={handleSimplifyPath}
            onJoinPaths={handleJoinPaths}
            onAverageAnchors={handleAverageAnchors}
            onReversePath={handleReversePath}
            onToggleCloseOpenPath={handleToggleCloseOpenPath}
            onCreateBlend={handleCreateBlend}
            onUpdateBlend={handleUpdateBlend}
            onReverseBlend={handleReverseBlend}
            onReleaseBlend={handleReleaseBlend}
            onDuplicate={handleDuplicateSelected}
            onDelete={handleDeleteSelected}
            onApplySwatch={handleApplySwatch}
            onApplyGradientPreset={handleApplyGradientPreset}
            activeBrushPreset={activeBrushPreset}
            allBrushPresets={allBrushPresets}
            onChangeBrushPreset={setActiveBrushPreset}
            onSaveCustomBrush={handleSaveCustomBrush}
            onDeleteCustomBrush={handleDeleteCustomBrush}
            onApplyBrushToSelected={handleApplyBrushToSelected}
            onDetachBrush={handleDetachBrush}
            customWidthProfiles={customWidthProfiles}
            onApplyWidthProfilePreset={handleApplyWidthProfilePreset}
            onSaveCustomWidthProfile={handleSaveCustomWidthProfile}
            onDeleteCustomWidthProfile={handleDeleteCustomWidthProfile}
            onResetWidthProfile={handleResetWidthProfile}
            onMakeLivePaintGroup={handleMakeLivePaintGroup}
            onExpandLivePaintGroup={handleExpandLivePaintGroup}
            freeTransformMode={freeTransformMode}
            onChangeFreeTransformMode={setFreeTransformMode}
            onApplyPerspectivePreset={handleApplyPerspectivePreset}
            liquifyMode={liquifyMode}
            onChangeLiquifyMode={setLiquifyMode}
            liquifyRadius={liquifyRadius}
            onChangeLiquifyRadius={setLiquifyRadius}
            liquifyIntensity={liquifyIntensity}
            onChangeLiquifyIntensity={setLiquifyIntensity}
            onApplyEnvelopeWarp={handleApplyEnvelopeWarp}
            onMakeEnvelopeMesh={handleMakeEnvelopeMesh}
            onExpandEnvelope={handleExpandEnvelope}
            onReleaseEnvelope={handleReleaseEnvelope}
            selectedMeshNodeId={selectedMeshNodeId}
            onSelectMeshNode={setSelectedMeshNodeId}
            onCreateGradientMesh={handleCreateGradientMesh}
            onUpdateMeshNodeProp={handleUpdateMeshNodeProp}
            onExpandGradientMesh={handleExpandGradientMesh}
            onClearGradientMesh={handleClearGradientMesh}
            allFonts={allFonts}
            onConvertTextToOutlines={handleConvertTextToOutlines}
            onOpenFindReplace={() => setFindReplaceModalOpen(true)}
            onOpenFontManager={() => setFontManagerModalOpen(true)}
            swatches={doc.swatches}
            printSettings={docPrintSettings}
            customIccProfiles={doc.customIccProfiles}
            onApplyColorSwatch={handleApplyColorSwatch}
            onAddColorSwatch={handleAddColorSwatch}
            onUpdateColorSwatch={handleUpdateColorSwatch}
            onDeleteColorSwatch={handleDeleteColorSwatch}
            onImportPaletteSwatches={handleImportPaletteSwatches}
            onOpenPrintSetup={(tab = 'setup') => {
              setPrintModalTab(tab);
              setPrintModalOpen(true);
            }}
            symbols={docSymbols}
            activeSymbolId={activeSymbolId}
            onSelectActiveSymbol={setActiveSymbolId}
            onCreateSymbolFromSelection={handleCreateSymbolFromSelection}
            onPlaceSymbolOnCanvas={handlePlaceSymbolOnCanvas}
            onBreakSymbolLink={handleBreakSymbolLink}
            graphicStyles={docGraphicStyles}
            onApplyGraphicStyle={handleApplyGraphicStyle}
            onSaveGraphicStyleFromSelection={handleSaveGraphicStyleFromSelection}
            patterns={docPatterns}
            onApplyPatternFill={handleApplyPatternFill}
            onOpenPatternMaker={() => setPatternMakerOpen(true)}
            onExpandPatternFill={handleExpandPatternFill}
            onOpenImageTrace={() => setImageTraceOpen(true)}
            onReplaceImageFile={handleReplaceImageFile}
            onCreateImageMask={handleCreateImageMask}
          />
        </div>

        {/* Mobile Inspector Drawer */}
        {mobileInspectorOpen && (
          <div className="lg:hidden fixed inset-y-12 right-0 z-40 shadow-2xl flex">
            <InspectorPanel
              artboard={doc.artboard}
              artboards={docArtboards}
              activeArtboardId={activeArtboardId}
              onSelectArtboard={handleSelectArtboard}
              onAddArtboard={handleAddArtboard}
              onDeleteArtboard={handleDeleteArtboard}
              onUpdateArtboards={handleUpdateArtboards}
              layers={doc.layers}
              objects={doc.objects}
              selectedIds={selectedIds}
              activeLayerId={activeLayerId}
              activeTool={activeTool}
              eraserSize={eraserSize}
              onChangeEraserSize={setEraserSize}
              eraserShape={eraserShape}
              onChangeEraserShape={setEraserShape}
              activeColorTarget={activeColorTarget}
              activeFill={activeFill}
              activeStroke={activeStroke}
              selectedAnchor={selectedAnchor}
              onToggleAnchorSmooth={handleToggleAnchorSmooth}
              onDeleteAnchor={handleDeleteAnchor}
              onUpdateArtboard={handleUpdateArtboard}
              onSelectIds={setSelectedIds}
              onSetActiveLayer={setActiveLayerId}
              onAddLayer={() => {
                const nextLayer = {
                  id: uid('layer'),
                  name: `Layer ${doc.layers.length + 1}`,
                  color: LAYER_COLORS[doc.layers.length % LAYER_COLORS.length],
                  visible: true,
                  locked: false,
                };
                updateActiveDoc((d) => ({ ...d, layers: [...d.layers, nextLayer] }));
                setActiveLayerId(nextLayer.id);
              }}
              onRenameLayer={(id, name) =>
                updateActiveDoc((d) => ({
                  ...d,
                  layers: d.layers.map((l) => (l.id === id ? { ...l, name } : l)),
                }))
              }
              onToggleLayerVisible={(id) =>
                updateActiveDoc((d) => ({
                  ...d,
                  layers: d.layers.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l)),
                }))
              }
              onToggleLayerLock={(id) =>
                updateActiveDoc((d) => ({
                  ...d,
                  layers: d.layers.map((l) => (l.id === id ? { ...l, locked: !l.locked } : l)),
                }))
              }
              onDeleteLayer={(id) => {
                if (doc.layers.length <= 1) return;
                const remaining = doc.layers.filter((l) => l.id !== id);
                setDocSafeDeleteLayer(remaining, id);
              }}
              onUpdateObjects={commitObjects}
              onAlign={handleAlign}
              onPathfinder={handlePathfinder}
              onFlip={handleFlipSelected}
              onGroup={handleGroupSelected}
              onUngroup={handleUngroupSelected}
              onConvertToPath={handleConvertToPath}
              onArrange={handleArrange}
              onMakeClippingMask={handleMakeClippingMask}
              onReleaseClippingMask={handleReleaseClippingMask}
              onOffsetPath={handleOffsetPath}
              onMakeCompoundPath={handleMakeCompoundPath}
              onReleaseCompoundPath={handleReleaseCompoundPath}
              onOutlineStroke={handleOutlineStroke}
              onExpandAppearance={handleExpandAppearance}
              onSimplifyPath={handleSimplifyPath}
              onJoinPaths={handleJoinPaths}
              onAverageAnchors={handleAverageAnchors}
              onReversePath={handleReversePath}
              onToggleCloseOpenPath={handleToggleCloseOpenPath}
              onCreateBlend={handleCreateBlend}
              onUpdateBlend={handleUpdateBlend}
              onReverseBlend={handleReverseBlend}
              onReleaseBlend={handleReleaseBlend}
              onDuplicate={handleDuplicateSelected}
              onDelete={handleDeleteSelected}
              onApplySwatch={handleApplySwatch}
              onApplyGradientPreset={handleApplyGradientPreset}
              activeBrushPreset={activeBrushPreset}
              allBrushPresets={allBrushPresets}
              onChangeBrushPreset={setActiveBrushPreset}
              onSaveCustomBrush={handleSaveCustomBrush}
              onDeleteCustomBrush={handleDeleteCustomBrush}
              onApplyBrushToSelected={handleApplyBrushToSelected}
              onDetachBrush={handleDetachBrush}
              customWidthProfiles={customWidthProfiles}
              onApplyWidthProfilePreset={handleApplyWidthProfilePreset}
              onSaveCustomWidthProfile={handleSaveCustomWidthProfile}
              onDeleteCustomWidthProfile={handleDeleteCustomWidthProfile}
              onResetWidthProfile={handleResetWidthProfile}
              onMakeLivePaintGroup={handleMakeLivePaintGroup}
              onExpandLivePaintGroup={handleExpandLivePaintGroup}
              freeTransformMode={freeTransformMode}
              onChangeFreeTransformMode={setFreeTransformMode}
              onApplyPerspectivePreset={handleApplyPerspectivePreset}
              liquifyMode={liquifyMode}
              onChangeLiquifyMode={setLiquifyMode}
              liquifyRadius={liquifyRadius}
              onChangeLiquifyRadius={setLiquifyRadius}
              liquifyIntensity={liquifyIntensity}
              onChangeLiquifyIntensity={setLiquifyIntensity}
              onApplyEnvelopeWarp={handleApplyEnvelopeWarp}
              onMakeEnvelopeMesh={handleMakeEnvelopeMesh}
              onExpandEnvelope={handleExpandEnvelope}
              onReleaseEnvelope={handleReleaseEnvelope}
              selectedMeshNodeId={selectedMeshNodeId}
              onSelectMeshNode={setSelectedMeshNodeId}
              onCreateGradientMesh={handleCreateGradientMesh}
              onUpdateMeshNodeProp={handleUpdateMeshNodeProp}
              onExpandGradientMesh={handleExpandGradientMesh}
              onClearGradientMesh={handleClearGradientMesh}
              allFonts={allFonts}
              onConvertTextToOutlines={handleConvertTextToOutlines}
              onOpenFindReplace={() => setFindReplaceModalOpen(true)}
              onOpenFontManager={() => setFontManagerModalOpen(true)}
              swatches={doc.swatches}
              printSettings={docPrintSettings}
              customIccProfiles={doc.customIccProfiles}
              onApplyColorSwatch={handleApplyColorSwatch}
              onAddColorSwatch={handleAddColorSwatch}
              onUpdateColorSwatch={handleUpdateColorSwatch}
              onDeleteColorSwatch={handleDeleteColorSwatch}
              onImportPaletteSwatches={handleImportPaletteSwatches}
              onOpenPrintSetup={(tab = 'setup') => {
                setPrintModalTab(tab);
                setPrintModalOpen(true);
              }}
              symbols={docSymbols}
              activeSymbolId={activeSymbolId}
              onSelectActiveSymbol={setActiveSymbolId}
              onCreateSymbolFromSelection={handleCreateSymbolFromSelection}
              onPlaceSymbolOnCanvas={handlePlaceSymbolOnCanvas}
              onBreakSymbolLink={handleBreakSymbolLink}
              graphicStyles={docGraphicStyles}
              onApplyGraphicStyle={handleApplyGraphicStyle}
              onSaveGraphicStyleFromSelection={handleSaveGraphicStyleFromSelection}
              patterns={docPatterns}
              onApplyPatternFill={handleApplyPatternFill}
              onOpenPatternMaker={() => setPatternMakerOpen(true)}
              onExpandPatternFill={handleExpandPatternFill}
              onOpenImageTrace={() => setImageTraceOpen(true)}
              onReplaceImageFile={handleReplaceImageFile}
              onCreateImageMask={handleCreateImageMask}
            />
          </div>
        )}
      </div>

      {/* Bottom Studio Context Bar */}
      <footer className="h-7 bg-[#1C1D21] border-t border-[#32353D] px-3 flex items-center justify-between text-[11px] text-[#9CA3AF] select-none shrink-0">
        <span className="truncate pr-4">{TOOL_LABELS[activeTool]}</span>
        <div className="flex items-center gap-3 shrink-0 font-mono-num">
          <span className="hidden sm:inline">
            X: {formatUnitValue(cursorPos.x, docPrintSettings.unit)} · Y:{' '}
            {formatUnitValue(cursorPos.y, docPrintSettings.unit)} {UNIT_LABELS[docPrintSettings.unit]}
          </span>
          <select
            aria-label="Pilih Artboard Aktif"
            value={activeArtboardId}
            onChange={(e) => handleSelectArtboard(e.target.value)}
            className="hidden md:inline bg-[#141518] border border-[#32353D] rounded px-1.5 py-0.5 text-[11px] text-[#E5E7EB]"
          >
            {docArtboards.map((ab, idx) => (
              <option key={ab.id} value={ab.id}>
                {String(idx + 1).padStart(2, '0')} {ab.name} ({round2(ab.width)}×{round2(ab.height)})
              </option>
            ))}
          </select>
          <span>{doc.objects.length} objek</span>
        </div>
      </footer>

      <OpenFileModal
        isOpen={openFileModal}
        onClose={() => setOpenFileModal(false)}
        onLoadFile={handleLoadBytes}
        errorMsg={openError}
      />

      <ExportModal
        isOpen={exportModal}
        onClose={() => setExportModal(false)}
        title={doc.title}
        onExport={handleExport}
      />

      <NewDocModal
        isOpen={newDocModal}
        onClose={() => setNewDocModal(false)}
        onCreate={(title, artboard, unit, bleedPx) => {
          const fresh = normalizeDocument({
            id: uid('doc'),
            title,
            artboard,
            layers: [{ id: 'layer_1', name: 'Layer 1', color: LAYER_COLORS[0], visible: true, locked: false }],
            objects: [],
            printSettings: {
              ...DEFAULT_PRINT_SETTINGS,
              unit: unit ?? 'px',
              bleedPx: bleedPx ?? DEFAULT_PRINT_SETTINGS.bleedPx,
              showBleed: (bleedPx ?? 0) > 0,
            },
            sourceFormat: 'Studio',
          });
          setDocuments((prev) => [...prev, fresh]);
          setHistories((prev) => ({ ...prev, [fresh.id]: { stack: [[]], idx: 0 } }));
          setActiveDocId(fresh.id);
          setSelectedIds([]);
          setActiveLayerId('layer_1');
          fitArtboard(artboard);
        }}
      />

      <FindReplaceModal
        isOpen={findReplaceModalOpen}
        onClose={() => setFindReplaceModalOpen(false)}
        objects={doc.objects}
        selectedIds={selectedIds}
        onSelectObjectId={(id) => setSelectedIds([id])}
        onReplaceAll={handleReplaceAllText}
      />

      <FontManagerModal
        isOpen={fontManagerModalOpen}
        onClose={() => setFontManagerModalOpen(false)}
        allFonts={allFonts}
        hasTextSelection={selectedObjects.some((o) => o.type === 'text')}
        activeFontFamily={
          selectedObjects.find((o) => o.type === 'text')?.type === 'text'
            ? (selectedObjects.find((o) => o.type === 'text') as Extract<VectorObject, { type: 'text' }>).fontFamily
            : undefined
        }
        onAddFont={handleAddCustomFont}
        onDeleteCustomFont={handleDeleteCustomFont}
        onApplyFontToSelection={handleApplyFontToSelection}
      />

      <PrintSetupPreflightModal
        isOpen={printModalOpen}
        initialTab={printModalTab}
        onClose={() => setPrintModalOpen(false)}
        doc={doc}
        onUpdatePrintSettings={handleUpdatePrintSettings}
        onUpdateArtboard={handleUpdateArtboard}
        onImportIccProfile={handleImportIccProfile}
        onSelectObjectIds={setSelectedIds}
        onOutlineAllTexts={handleOutlineAllTexts}
        onConvertOutOfGamutToProfile={handleConvertOutOfGamutToProfile}
        onOpenPrintReadyExport={() => setExportModal(true)}
      />

      <ImageTraceModal
        isOpen={imageTraceOpen}
        onClose={() => setImageTraceOpen(false)}
        targetImage={
          selectedObjects.find((o): o is VectorImage => o.type === 'image') ?? null
        }
        layerId={activeLayerId}
        artboardCenter={{
          x: activeArtboardItem.x + activeArtboardItem.width / 2,
          y: activeArtboardItem.y + activeArtboardItem.height / 2,
        }}
        onApplyTrace={handleApplyImageTrace}
      />

      <PatternMakerModal
        isOpen={patternMakerOpen}
        onClose={() => setPatternMakerOpen(false)}
        selectedObjects={selectedObjects}
        onCreatePattern={handleCreatePattern}
      />
    </div>
  );

  function setDocSafeDeleteLayer(remaining: VectorDocument['layers'], deletedId: string) {
    const fallbackId = remaining[0].id;
    updateActiveDoc((d) => ({
      ...d,
      layers: remaining,
      objects: d.objects.filter((o) => o.layerId !== deletedId),
    }));
    if (activeLayerId === deletedId) setActiveLayerId(fallbackId);
  }
}
