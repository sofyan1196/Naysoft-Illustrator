import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlignCenterHorizontal,
  Compass,
  Download,
  History,
  Layers2,
  Palette,
  PanelRightClose,
  PanelRightOpen,
  PenLine,
  Sliders,
  SlidersHorizontal,
  Sparkles,
  Stamp,
  Type,
  Wand2,
  X,
} from 'lucide-react';
import { AppearancePanel } from './components/AppearancePanel';
import { PathfinderPanel } from './components/PathfinderPanel';
import { WindowFloatingPanel } from './components/WindowFloatingPanels';
import {
  FloatingPanelId,
  applyStrokePatchToObjects,
  createInitialFloatingPanelsState,
  hasAnyOpenFloatingPanel,
  toggleFloatingPanelState,
} from './vector/windowPanels';
import { WarpDialogValues, WarpOptionsModal } from './components/WarpOptionsModal';
import { ArtboardCanvas } from './components/ArtboardCanvas';
import { CloudCollabModal, CloudCollabTab } from './components/CloudCollabModal';
import { ColorPickerModal } from './components/ColorPickerModal';
import { ControlBar } from './components/ControlBar';
import { ExportFormatId, ExportModal, NewDocCreateOptions, NewDocModal, OpenFileModal } from './components/FileModals';
import { InspectorPanel } from './components/InspectorPanel';
import { StatusBar } from './components/StatusBar';
import { ToolRail } from './components/ToolRail';
import { TopBar } from './components/TopBar';
import { TransformDialogKind, TransformDialogPayload, TransformDialogs } from './components/TransformDialogs';
import {
  OffsetPathDialogMode,
  OffsetPathDialogPayload,
  OffsetPathDialogPreset,
  OffsetPathModal,
} from './components/OffsetPathModal';
import { PathDialogKind, PathDialogPayload, PathPrecisionModals } from './components/PathPrecisionModals';
import { TransformEachModal } from './components/TransformEachModal';
import { RotateModal } from './components/RotateModal';
import { FindReplaceModal, FontManagerModal, GlyphsModal } from './components/TypeModals';
import { PrepressModalTab, PrintSetupPreflightModal } from './components/PrepressModals';
import { ImageTraceModal, PatternMakerModal } from './components/AssetsTraceModal';
import { AiVectorModal } from './components/AiVectorModal';
import {
  GraphToolModal,
  MacroRecorderModal,
  PerspectiveGridModal,
  RecolorArtworkModal,
} from './components/AdvancedStudioModals';
import {
  CommandPaletteItem,
  CommandSearchModal,
  HelpOverviewModal,
  ShortcutActionId,
  ShortcutSettingsModal,
  ToolbarSettingsModal,
  WORKSPACE_PRESETS,
  WorkspacePresetId,
  loadCustomShortcuts,
  loadHiddenTools,
  saveCustomShortcuts,
  saveHiddenTools,
} from './components/WorkspaceModals';
import { matchEventToShortcutAction, ShortcutMap } from './vector/shortcuts';
import {
  RecoveryModalTab,
  RecoveryPerformanceModal,
} from './components/RecoveryPerformanceModal';
import {
  PluginManagerModal,
  PrintSignModal,
  PrintSignTab,
} from './components/PrintSignPluginModals';
import { UpdateModal } from './components/UpdateModal';
import { CititexMockupModal } from './components/CititexMockupModal';
import {
  CititexOrderSlot,
  MockupTemplateItem,
  buildEditableCanvasMockupObjects,
} from './vector/cititexMockup';
import { ShowcaseGalleryModal } from './components/ShowcaseGalleryModal';
import { TutorialTour, hasCompletedTour, markTourCompleted } from './components/TutorialTour';
import { AboutModal } from './components/AboutModal';
import { SplashScreen } from './components/SplashScreen';
import {
  APP_BUILD,
  APP_VERSION,
  DesktopInfo,
  UpdaterState,
  checkGitHubReleaseWeb,
  loadSavedUpdaterRepo,
  saveUpdaterRepo,
} from './vector/appUpdater';
import {
  RecoverySnapshot,
  WorkspacePayload,
  loadHistoryDepth,
  loadWorkspaceFromIndexedDb,
  markSessionDirty,
  parseWorkspacePayload,
  saveHistoryDepth,
  saveRecoverySnapshot,
  saveWorkspaceToIndexedDb,
  wasPreviousSessionUnclean,
} from './vector/workspaceStorage';
import { runWorkerTask } from './vector/workerClient';
import { signInWithGoogle, signOutFirebase, subscribeToAuth } from './vector/firebaseClient';
import { syncUserProfile } from './vector/cloudWorkspace';
import { CollabConnectionStatus, CollabSessionClient } from './vector/collabClient';
import {
  CollabParticipant,
  applyIdempotentDelta,
  computeObjectDelta,
} from './vector/collabSync';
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
import {
  IMAGE_TRACE_PRESETS,
  ImageTracePreset,
  ImageTraceResult,
  createSampleLogoRasterDataUrl,
  loadRasterBufferFromUrl,
  traceRasterBufferToPaths,
} from './vector/imageTrace';
import {
  DEFAULT_SWATCHES,
  applyTintToHex,
  getIccProfile,
  recolorObjectsPalette,
  softProofHex,
  updateSwatchInDocument,
} from './vector/colorManagement';
import { migrateVectorDocument } from './vector/documentSerializer';
import {
  createNestedGroup,
  createSublayerInList,
  getDescendantLayerIds,
  getGroupAncestors,
  isObjectEffectivelyLocked,
  isObjectEffectivelyVisible,
  ungroupNestedSelection,
} from './vector/hierarchy';
import {
  GraphConfig,
  createMacroRecord,
  createMacroStep,
  executeMacroPlayback,
  generateVectorGraphObjects,
} from './vector/graphAndMacro';
import {
  SmartDesignConfig,
  buildSmartCircularBadgeObjects,
} from './vector/smartDesign';
import { createDefaultPerspectiveGrid } from './vector/advancedEffects';
import {
  DEFAULT_PRINT_SETTINGS,
  getPrintSettings,
  isCutContourOrDieObject,
} from './vector/prepress';
import {
  PrintExportOptions,
  encodeRgbaToTiff,
  exportToAi,
  exportToDxf,
  exportToEps,
  exportToJson,
  exportToPdf,
  exportToPdfX,
  exportToPlt,
  exportToSvg,
  isBaselinePdfSafeJpeg,
} from './vector/fileExporters';
import { BarcodeSymbology, createVectorBarcodeOrQr } from './vector/barcodeQr';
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
  getRotatedObjectAABB,
  invertSelection,
  joinSelectedPaths,
  openPath,
  reversePathDirection,
  rotateObjectAroundPivot,
  rotateObjectsAroundPivot,
  round2,
  roundCornerAtAnchor,
  scaleObjectToBounds,
  selectAllTextObjects,
  selectSameFillColor,
  selectSameStrokeColor,
  simplifyPath,
  toggleAnchorSmooth,
  translateObject,
  translateSelectedAnchors,
  uid,
} from './vector/geometry';
import {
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
  applyEnvelopeWarpToObjects,
  applyQuadTransform,
  buildPerspectivePresetQuad,
  createDefaultEnvelopeMeshPoints,
  expandEnvelopeObject,
  releaseEnvelopeObjects,
} from './vector/distortion';
import {
  addMeshCol,
  addMeshRow,
  createGradientMeshFromObject,
  expandGradientMeshToPaths,
  removeMeshCol,
  removeMeshRow,
  updateMeshNode,
} from './vector/gradientMesh';
import { buildLivePaintGroup, expandLivePaintGroup } from './vector/livePaint';
import {
  applyPathfinder,
  createCompoundShape,
  expandCompoundShape,
  updateCompoundShapeOp,
} from './vector/pathfinder';
import { createStarterDocument } from './vector/samples';
import {
  AlignMode,
  ArrangeMode,
  Artboard,
  ArtboardItem,
  BrushPreset,
  ColorSwatch,
  DocumentUnit,
  FontEntry,
  FreeTransformMode,
  GradientFill,
  GraphicStyleItem,
  IccProfileInfo,
  LiquifyMode,
  MacroActionStep,
  OffsetJoinType,
  PathfinderOp,
  PatternSwatch,
  PerspectiveGridConfig,
  PrintSettings,
  RulerGuide,
  StrokeWidthPoint,
  ToolId,
  VectorDocument,
  VectorGroup,
  VectorImage,
  VectorLayer,
  VectorMacro,
  VectorObject,
  VectorPath,
  WarpPresetId,
} from './vector/types';
import {
  DEFAULT_FONT_LIBRARY,
  LocalFontStatus,
  TextCharacterPatch,
  checkLocalFontsPermission,
  classifyFontCategory,
  convertTextToOutlines,
  ensureGoogleFontStylesheet,
  ensureLocalOpenTypeFontLoaded,
  ensureOpenTypeFontsLoadedForObjects,
  findAndReplaceInObjects,
  loadBrowserLocalFonts,
  mergeFontLibraries,
} from './vector/typography';
import {
  WIDTH_PROFILE_PRESETS,
  WidthProfilePresetDef,
  buildWidthProfileFromPreset,
} from './vector/variableStroke';
import {
  CutContourOptions,
  DieLineTemplateId,
  NestingOptions,
  StepAndRepeatOptions,
  applyStepAndRepeat,
  autoNestObjectsToArtboard,
  createCutContourFromSelection,
  generateDieLinePackagingTemplate,
} from './vector/printSign';
import {
  VektorPluginManifest,
  executePlugin,
  loadCustomPlugins,
  saveCustomPlugins,
} from './vector/pluginApi';
import {
  ILLUSTRATOR_DEFAULT_FILL,
  ILLUSTRATOR_DEFAULT_STROKE,
  ILLUSTRATOR_DEFAULT_STROKE_WIDTH,
  applyDefaultColorsToObjects,
  expandSelectionObjects,
} from './vector/illustratorTools';
import {
  DistributeMode,
  PasteTargetMode,
  PowerDuplicateDelta,
  TransformEachOptions,
  applyDrawInsideInsertion,
  applyMoveTransformDialog,
  applyPowerDuplicateDelta,
  applyReflectTransformDialog,
  applyScaleTransformDialog,
  applyShearTransformDialog,
  cleanUpObjects,
  computeSelectionDelta,
  convertObjectsToTargetShape,
  distributeObjects,
  executeOffsetPathObjects,
  generateContourSeries,
  pasteObjectsAtTarget,
  placeObjectsOnPath,
  resolveObjectsOnPathRoles,
  selectSameFillAndStroke,
  selectSameOpacity,
  selectSameStrokeWeight,
  simplifyPathWithOptions,
  splitObjectsIntoGrid,
  transformEachObjects,
} from './vector/precisionTools';

const TOOL_LABELS: Record<ToolId, string> = {
  select: 'Selection (V) — Drag to move/scale, or Shift+Click multi-select',
  groupSelect: 'Group Selection (Shift+A) — Click inside group, second click for parent group',
  direct: 'Direct Selection (A) — Drag anchor points or Bezier handles',
  lasso: 'Lasso (Q) — Freehand drag around anchor points or objects',
  magicWand: 'Magic Wand (Y) — Click to select objects with matching fill/stroke attributes',
  pen: 'Pen (P) — Click for corner points, drag for smooth Bezier curves',
  addAnchor: 'Add Anchor Point (+) — Click on a path segment to add an anchor point',
  deleteAnchor: 'Delete Anchor Point (-) — Click on an anchor point to remove it',
  anchorPoint: 'Anchor Point (Shift+C) — Click to convert corner/smooth, drag handles independently',
  curvature: 'Curvature (Shift+~) — Click points sequentially for smooth automatic curves',
  pencil: 'Pencil (N) — Draw freehand smooth vector paths',
  smooth: 'Smooth (Shift+V) — Drag along selected path to simplify and smooth curves',
  brush: 'Paintbrush (B) — Draw Calligraphic, Art, Pattern, or Scatter brush strokes',
  blobBrush: 'Blob Brush (Shift+B) — Paint merged filled shapes matching active fill color',
  scissors: 'Scissors (C) — Click path segments to split paths at points',
  knife: 'Knife — Drag freehand cut lines across closed shapes',
  eraser: 'Eraser (Shift+E) — Drag brush across objects to erase vector geometry',
  shapeBuilder: 'Shape Builder (Shift+M) — Drag across regions to merge, Alt+Drag to subtract',
  livePaint: 'Live Paint Bucket (K) — Click enclosed faces to fill regions independently',
  width: 'Width (Shift+W) — Drag path edges to vary stroke width (Alt+Drag asymmetric)',
  blend: 'Blend (W) — Click two objects to build an editable Live Blend',
  rotate: 'Rotate (R) — Click to set pivot, drag to rotate (Shift 45°, Alt+Drag copy, 2×Click dialog)',
  reflect: 'Reflect (O) — Click to set pivot, drag axis to mirror objects (Alt+Drag copy)',
  scaleTool: 'Scale (S) — Click to set pivot, drag to resize (Shift proportional, Alt copy)',
  shear: 'Shear (Shift+Q) — Click to set pivot, drag to skew objects (Alt copy)',
  freeTransform: 'Free Transform (E) — Drag corners/edges to Transform, Perspective Distort, or Shear',
  liquify: 'Warp / Liquify (Shift+R) — Brush Warp, Twirl, Pucker, Bloat, Scallop, Crystallize, or Wrinkle',
  gradientMesh: 'Mesh / Gradient Mesh (U) — Click object or drag mesh points for 2D color shading',
  line: 'Line Segment (\\) — Drag to draw straight vector lines',
  arc: 'Arc (Shift+J) — Drag to draw arc curves (hold Alt to flip curve)',
  rect: 'Rectangle (M) — Drag to draw rectangles or squares (Hold Shift)',
  roundedRect: 'Rounded Rectangle (Shift+N) — Drag to draw rounded-corner rectangles',
  ellipse: 'Ellipse (L) — Drag to draw ellipses or circles (Hold Shift)',
  polygon: 'Polygon — Drag to draw multi-sided polygons',
  star: 'Star — Drag to draw multi-point stars',
  spiral: 'Spiral (Shift+P) — Drag outward from center to draw spiral paths',
  rectGrid: 'Rectangular Grid (Shift+G) — Drag to create row/column grids',
  polarGrid: 'Polar Grid (Shift+Y) — Drag to draw concentric circles and radial dividers',
  symbolSprayer: 'Symbol Sprayer (Shift+S) — Click or drag on canvas to spray symbol instances',
  measure: 'Measure & Dimension — Drag to measure precision distances & CAD callouts',
  text: 'Type (T) — Click on canvas to create Point Type, or drag for Area Type',
  areaType: 'Area Type — Drag text frame to create auto-wrapping paragraph text',
  typeOnPath: 'Type on a Path (Shift+T) — Click a vector shape or path to attach text along curve',
  verticalType: 'Vertical Type (Shift+I) — Click on canvas to create vertical column text',
  gradient: 'Gradient (G) — Drag across object or adjust gradient stops directly',
  eyedropper: 'Eyedropper (I) — Click object to sample fill, stroke, and type attributes',
  artboard: 'Artboard (Shift+O) — Drag to move/resize artboards or draw new artboards',
  hand: 'Hand (H) — Drag to pan canvas workspace',
  rotateView: 'Rotate View (Shift+H) — Drag to rotate canvas preview non-destructively',
  zoom: 'Zoom (Z) — Click to zoom in, Alt+Click to zoom out',
};

const LAYER_COLORS = ['#2F80ED', '#F59E0B', '#10B981', '#EC4899', '#8B5CF6', '#06B6D4'];

const STORAGE_KEY = 'vektorai_workspace_v1';
const BRUSH_STORAGE_KEY = 'vektorai_custom_brushes_v1';
const WIDTH_PROFILE_STORAGE_KEY = 'vektorai_custom_width_profiles_v1';
const FONT_STORAGE_KEY = 'vektorai_custom_fonts_v1';
const MACRO_STORAGE_KEY = 'vektorai_macros_v1';

export interface HistoryEntry {
  id: string;
  label: string;
  timestamp: number;
  objects: VectorObject[];
  layers: VectorLayer[];
  groups: VectorGroup[];
  artboards: ArtboardItem[];
  activeArtboardId?: string;
  guides: RulerGuide[];
  swatches: ColorSwatch[];
}

interface HistoryState {
  stack: HistoryEntry[];
  idx: number;
}

function createInitialHistory(docOrObjects: VectorDocument | VectorObject[], label = 'Buka Dokumen'): HistoryState {
  if (Array.isArray(docOrObjects)) {
    return {
      stack: [
        {
          id: uid('hist'),
          label,
          timestamp: Date.now(),
          objects: docOrObjects,
          layers: [],
          groups: [],
          artboards: [],
          guides: [],
          swatches: [],
        },
      ],
      idx: 0,
    };
  }
  const abs =
    docOrObjects.artboards && docOrObjects.artboards.length > 0
      ? docOrObjects.artboards
      : [{ id: docOrObjects.activeArtboardId ?? 'ab_1', x: 0, y: 0, ...docOrObjects.artboard }];
  return {
    stack: [
      {
        id: uid('hist'),
        label,
        timestamp: Date.now(),
        objects: docOrObjects.objects,
        layers: docOrObjects.layers,
        groups: docOrObjects.groups ?? [],
        artboards: abs,
        activeArtboardId: docOrObjects.activeArtboardId ?? abs[0]?.id,
        guides: docOrObjects.guides ?? [],
        swatches: docOrObjects.swatches ?? DEFAULT_SWATCHES,
      },
    ],
    idx: 0,
  };
}

function normalizeDocument(d: VectorDocument): VectorDocument {
  return migrateVectorDocument(d, d.title);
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
      init[d.id] = createInitialHistory(d);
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

  const activeHist = histories[doc.id] ?? createInitialHistory(doc);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedAnchor, setSelectedAnchor] = useState<{ objectId: string; pointIdx: number } | null>(
    null
  );
  const [selectedAnchors, setSelectedAnchors] = useState<Array<{ objectId: string; pointIdx: number }>>([]);
  const [isolatedGroupId, setIsolatedGroupId] = useState<string | null>(null);
  const [viewRotationDeg, setViewRotationDeg] = useState<number>(0);
  const [recolorModalOpen, setRecolorModalOpen] = useState(false);
  const [graphModalOpen, setGraphModalOpen] = useState(false);
  const [macroModalOpen, setMacroModalOpen] = useState(false);
  const [perspectiveGridModalOpen, setPerspectiveGridModalOpen] = useState(false);
  const [macros, setMacros] = useState<VectorMacro[]>(() => {
    try {
      const raw = localStorage.getItem(MACRO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return [];
  });
  const [isRecordingMacro, setIsRecordingMacro] = useState(false);
  const [recordingSteps, setRecordingSteps] = useState<MacroActionStep[]>([]);
  const [pendingMacroName, setPendingMacroName] = useState<string>('Aksi Cepat 1');
  const [lastSavedMacroId, setLastSavedMacroId] = useState<string | null>(null);
  const [magicWandTolerance, setMagicWandTolerance] = useState<number>(32);
  const [clipboard, setClipboard] = useState<VectorObject[]>([]);
  const [activeLayerId, setActiveLayerId] = useState<string>(
    doc.layers[1]?.id ?? doc.layers[0]?.id ?? 'layer_1'
  );
  const [activeTool, setActiveTool] = useState<ToolId>('select');

  const [activeFill, setActiveFill] = useState<string | null>(ILLUSTRATOR_DEFAULT_FILL);
  const [activeStroke, setActiveStroke] = useState<string | null>(ILLUSTRATOR_DEFAULT_STROKE);
  const [activeStrokeWidth, setActiveStrokeWidth] = useState<number>(ILLUSTRATOR_DEFAULT_STROKE_WIDTH);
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

  const [systemFonts, setSystemFonts] = useState<FontEntry[]>(() => {
    try {
      const raw = localStorage.getItem('naysoft_vecta_system_fonts_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return [];
  });
  const [localFontStatus, setLocalFontStatus] = useState<LocalFontStatus>('idle');

  const allBrushPresets = useMemo(
    () => [...DEFAULT_BRUSH_PRESETS, ...customBrushes],
    [customBrushes]
  );

  const allFonts = useMemo(
    () => mergeFontLibraries(DEFAULT_FONT_LIBRARY, systemFonts, customFonts),
    [systemFonts, customFonts]
  );

  const [activeFontFamily, setActiveFontFamily] = useState<string>('Plus Jakarta Sans');
  const [activeFontWeight, setActiveFontWeight] = useState<string>('600');
  const [activeFontStyle, setActiveFontStyle] = useState<'normal' | 'italic'>('normal');
  const [activeFontSize, setActiveFontSize] = useState<number>(28);
  const [activeTextAlign, setActiveTextAlign] = useState<'left' | 'center' | 'right' | 'justify'>('left');
  const [recentFontFamilies, setRecentFontFamilies] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('naysoft_vecta_recent_fonts_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter((v): v is string => typeof v === 'string').slice(0, 6);
        }
      }
    } catch {
      // Ignore storage error
    }
    return ['Plus Jakarta Sans', 'Inter', 'Playfair Display', 'Bebas Neue'];
  });

  const [zoom, setZoom] = useState<number>(0.85);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 80, y: 40 });
  const [showGrid, setShowGrid] = useState<boolean>(false);
  const [snapToGrid, setSnapToGrid] = useState<boolean>(false);
  const [snapToPixel, setSnapToPixel] = useState<boolean>(false);
  const [snapToPoint, setSnapToPoint] = useState<boolean>(false);
  const [pixelPreview, setPixelPreview] = useState<boolean>(false);
  const [presentationMode, setPresentationMode] = useState<boolean>(false);
  const [showControlBar, setShowControlBar] = useState<boolean>(true);
  const [drawMode, setDrawMode] = useState<'normal' | 'behind' | 'inside'>('normal');
  const [drawInsideTargetId, setDrawInsideTargetId] = useState<string | null>(null);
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
  const [imageTraceInitialPreset, setImageTraceInitialPreset] = useState<ImageTracePreset>('logo');
  const [aiVectorModalOpen, setAiVectorModalOpen] = useState(false);
  const [patternMakerOpen, setPatternMakerOpen] = useState(false);
  const [activeSymbolId, setActiveSymbolId] = useState<string>(DEFAULT_SYMBOL_LIBRARY[0].id);
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);
  const [workspacePreset, setWorkspacePreset] = useState<WorkspacePresetId>('esensial');
  const [inspectorWidth, setInspectorWidth] = useState<number>(296);
  const [inspectorCollapsed, setInspectorCollapsed] = useState<boolean>(false);
  const [inspectorTab, setInspectorTab] = useState<'properties' | 'layers' | 'swatches' | 'assets'>('properties');
  const inspectorCollapsedRef = useRef(inspectorCollapsed);
  inspectorCollapsedRef.current = inspectorCollapsed;
  const inspectorWidthRef = useRef(inspectorWidth);
  inspectorWidthRef.current = inspectorWidth;
  const [themeMode, setThemeMode] = useState<'illustrator' | 'mediumDark' | 'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem('vektorai_theme_v2');
      if (saved === 'dark' || saved === 'light' || saved === 'illustrator' || saved === 'mediumDark') {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'illustrator';
  });
  const [glyphsModalOpen, setGlyphsModalOpen] = useState(false);
  const [floatingPanelsState, setFloatingPanelsState] = useState(createInitialFloatingPanelsState);
  const floatingPanels = floatingPanelsState.open;
  const floatingPanelOrder = floatingPanelsState.order;
  const [customShortcuts, setCustomShortcuts] = useState<ShortcutMap>(loadCustomShortcuts);
  const [hiddenTools, setHiddenTools] = useState<ToolId[]>(loadHiddenTools);
  const [toolbarModalOpen, setToolbarModalOpen] = useState(false);
  const [commandSearchOpen, setCommandSearchOpen] = useState(false);
  const [shortcutModalOpen, setShortcutModalOpen] = useState(false);
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [showSplash, setShowSplash] = useState(() => {
    try {
      if (typeof window !== 'undefined') {
        const sp = new URLSearchParams(window.location.search);
        if (sp.get('autostart') === '1') return false;
      }
    } catch {
      // ignore URL error
    }
    return true;
  });
  const [showcaseGalleryOpen, setShowcaseGalleryOpen] = useState(false);
  const [tutorialTourOpen, setTutorialTourOpen] = useState(false);
  const [showTourPrompt, setShowTourPrompt] = useState<boolean>(() => {
    try {
      if (typeof window !== 'undefined') {
        const sp = new URLSearchParams(window.location.search);
        if (sp.get('autostart') === '1') return false;
      }
    } catch {
      // ignore URL error
    }
    return !hasCompletedTour();
  });
  const [recoveryModalOpen, setRecoveryModalOpen] = useState(false);
  const [recoveryModalTab, setRecoveryModalTab] = useState<RecoveryModalTab>('recovery');
  const [printSignOpen, setPrintSignOpen] = useState(false);
  const [printSignTab, setPrintSignTab] = useState<PrintSignTab>('cutContour');
  const [pluginModalOpen, setPluginModalOpen] = useState(false);
  const [cititexMockupOpen, setCititexMockupOpen] = useState(false);
  const [customPlugins, setCustomPlugins] = useState<VektorPluginManifest[]>(loadCustomPlugins);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [cloudModalTab, setCloudModalTab] = useState<CloudCollabTab>('cloudSync');
  const [collabStatus, setCollabStatus] = useState<CollabConnectionStatus>('disconnected');
  const [collabRoomId, setCollabRoomId] = useState('');
  const [collabParticipants, setCollabParticipants] = useState<CollabParticipant[]>([]);
  const collabClientRef = useRef<CollabSessionClient | null>(null);
  const isApplyingRemoteRef = useRef(false);
  const docRef = useRef(doc);
  docRef.current = doc;
  const activeToolRef = useRef(activeTool);
  activeToolRef.current = activeTool;
  const selectedIdsRef = useRef(selectedIds);
  selectedIdsRef.current = selectedIds;
  const lastCollabCursorRef = useRef<{ x: number | null; y: number | null }>({ x: null, y: null });
  const lastCanvasPointerRef = useRef<{ x: number; y: number } | null>(null);
  const penHistoryRef = useRef<{
    undo: () => boolean;
    redo: () => boolean;
    canUndo: () => boolean;
    canRedo: () => boolean;
  } | null>(null);
  const [penHistoryState, setPenHistoryState] = useState({
    canUndo: false,
    canRedo: false,
    pointCount: 0,
  });
  const [transformEachOpen, setTransformEachOpen] = useState(false);
  const [colorPickerTarget, setColorPickerTarget] = useState<'fill' | 'stroke' | null>(null);
  const [transformDialogKind, setTransformDialogKind] = useState<TransformDialogKind | null>(null);
  const [transformDialogPivot, setTransformDialogPivot] = useState<{ x: number; y: number } | null>(null);
  const transformPreviewBaseObjectsRef = useRef<VectorObject[] | null>(null);
  const [offsetPathModalOpen, setOffsetPathModalOpen] = useState(false);
  const [offsetPathModalMode, setOffsetPathModalMode] = useState<OffsetPathDialogMode>('path');
  const [offsetPathModalPreset, setOffsetPathModalPreset] = useState<OffsetPathDialogPreset>('offset');
  const offsetPathBaseObjectsRef = useRef<VectorObject[] | null>(null);
  const [pathDialogKind, setPathDialogKind] = useState<PathDialogKind>(null);
  const pathDialogBaseObjectsRef = useRef<VectorObject[] | null>(null);
  const [simplifyStats, setSimplifyStats] = useState<{ before: number; after: number } | undefined>(undefined);
  const [warpModalState, setWarpModalState] = useState<{
    open: boolean;
    initialValues: WarpDialogValues;
  } | null>(null);
  const warpBaseObjectsRef = useRef<VectorObject[] | null>(null);
  const warpBaseSelectedIdsRef = useRef<string[]>([]);
  const [lastEffectSpec, setLastEffectSpec] = useState<
    | { kind: 'dropShadow'; label: string }
    | { kind: 'gaussianBlur'; label: string }
    | { kind: 'liveOffsetPath'; label: string; offsetPx: number; joins: OffsetJoinType; miterLimit: number }
    | { kind: 'repeater'; label: string }
    | { kind: 'warp'; label: string; preset: WarpPresetId }
    | { kind: 'convertShape'; label: string; shape: 'rect' | 'roundedRect' | 'ellipse' }
    | null
  >(null);
  const [rotateModalOpen, setRotateModalOpen] = useState(false);
  const [rotatePivot, setRotatePivot] = useState<{ x: number; y: number } | null>(null);
  const [rotateDefaultCenter, setRotateDefaultCenter] = useState<{ x: number; y: number } | null>(null);
  const rotatePreviewBaseObjectsRef = useRef<VectorObject[] | null>(null);
  const powerDuplicateSeedRef = useRef<{ ids: string[]; baseObjects: VectorObject[] } | null>(null);
  const powerDuplicateDeltaRef = useRef<PowerDuplicateDelta | null>(null);
  const [historyDepth, setHistoryDepth] = useState<number>(loadHistoryDepth);
  const [viewportVisibleCount, setViewportVisibleCount] = useState<number>(doc.objects.length);
  const [crashRecoveryPayload, setCrashRecoveryPayload] = useState<WorkspacePayload | null>(null);
  const commitCounterRef = useRef<number>(0);
  const latestStateRef = useRef<{ documents: VectorDocument[]; activeDocId: string }>({
    documents,
    activeDocId,
  });
  latestStateRef.current = { documents, activeDocId };

  // Desktop / GitHub Release Auto-Updater state
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [desktopInfo, setDesktopInfo] = useState<DesktopInfo | null>(null);
  const [updaterRepo, setUpdaterRepo] = useState<{ owner: string; repo: string }>(loadSavedUpdaterRepo);
  const [updaterState, setUpdaterState] = useState<UpdaterState>({
    status: 'idle',
    currentVersion: APP_VERSION,
  });

  useEffect(() => {
    const bridge = typeof window !== 'undefined' ? window.vektorDesktop : undefined;
    if (!bridge) return;
    let active = true;
    bridge
      .getInfo()
      .then((info) => {
        if (!active) return;
        setDesktopInfo(info);
        if (info.repoOwner && info.repoName) {
          setUpdaterRepo({ owner: info.repoOwner, repo: info.repoName });
        }
        if (info.updaterState) {
          setUpdaterState(info.updaterState);
        } else {
          setUpdaterState((prev) => ({ ...prev, currentVersion: info.version, canAutoUpdate: info.canAutoUpdate }));
        }
      })
      .catch(() => {});

    const unsub = bridge.onUpdaterStatus((nextState) => {
      if (!active) return;
      setUpdaterState(nextState);
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const handleOpenExternalUrl = useCallback((rawUrl: string) => {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return;
      if (typeof window !== 'undefined' && window.vektorDesktop?.openExternal) {
        void window.vektorDesktop.openExternal(parsed.toString());
        return;
      }
      const a = document.createElement('a');
      a.href = parsed.toString();
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch {
      // ignore invalid URL
    }
  }, []);

  const handleCheckForUpdates = useCallback(async () => {
    const bridge = typeof window !== 'undefined' ? window.vektorDesktop : undefined;
    if (bridge) {
      setUpdaterState((prev) => ({ ...prev, status: 'checking', error: undefined }));
      const res = await bridge.checkForUpdates();
      setUpdaterState(res);
      return;
    }
    setUpdaterState((prev) => ({ ...prev, status: 'checking', error: undefined }));
    const res = await checkGitHubReleaseWeb(updaterRepo.owner, updaterRepo.repo, APP_VERSION);
    setUpdaterState(res);
  }, [updaterRepo]);

  const handleDownloadUpdate = useCallback(async () => {
    const bridge = typeof window !== 'undefined' ? window.vektorDesktop : undefined;
    if (bridge) {
      const res = await bridge.downloadUpdate();
      setUpdaterState(res);
      return;
    }
    if (typeof window !== 'undefined' && !bridge && updaterState.source === 'web-server') {
      window.location.reload();
      return;
    }
    const target =
      updaterState.downloadUrl ||
      updaterState.releaseUrl ||
      `https://github.com/${updaterRepo.owner}/${updaterRepo.repo}/releases/latest`;
    handleOpenExternalUrl(target);
  }, [updaterRepo, updaterState.downloadUrl, updaterState.releaseUrl, updaterState.source, handleOpenExternalUrl]);

  useEffect(() => {
    if (typeof window === 'undefined' || window.vektorDesktop) return;
    const runCheck = () => {
      void checkGitHubReleaseWeb(updaterRepo.owner, updaterRepo.repo, APP_VERSION).then((res) => {
        if (res.status === 'available') {
          setUpdaterState(res);
        }
      });
    };
    const timer = window.setTimeout(runCheck, 3500);
    const interval = window.setInterval(runCheck, 10 * 60 * 1000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleQuitAndInstall = useCallback(async () => {
    if (typeof window !== 'undefined' && window.vektorDesktop?.quitAndInstall) {
      await window.vektorDesktop.quitAndInstall();
    }
  }, []);

  const handleChangeUpdaterRepo = useCallback(
    async (owner: string, repo: string) => {
      const saved = saveUpdaterRepo(owner, repo);
      setUpdaterRepo(saved);
      const bridge = typeof window !== 'undefined' ? window.vektorDesktop : undefined;
      if (bridge) {
        await bridge.setRepo(saved.owner, saved.repo);
        setUpdaterState((prev) => ({ ...prev, status: 'checking', error: undefined }));
        const res = await bridge.checkForUpdates();
        setUpdaterState(res);
      } else {
        setUpdaterState((prev) => ({ ...prev, status: 'checking', error: undefined }));
        const res = await checkGitHubReleaseWeb(saved.owner, saved.repo, APP_VERSION);
        setUpdaterState(res);
      }
    },
    []
  );

  // Firebase Auth subscription & Cloud Profile sync
  useEffect(() => {
    const unsub = subscribeToAuth((user) => {
      setCloudUser(user);
      setAuthReady(true);
      if (user) {
        void syncUserProfile(user, 'essentials').catch(() => {});
      }
    });
    return unsub;
  }, []);

  const handleJoinCollabRoom = useCallback(
    (rawRoomId: string, displayName: string) => {
      collabClientRef.current?.disconnect();
      const targetDocId = docRef.current.id;
      const client = new CollabSessionClient({
        roomId: rawRoomId,
        userId: cloudUser?.uid ?? `guest_${Math.random().toString(36).slice(2, 8)}`,
        displayName,
        initialSnapshot: {
          objects: docRef.current.objects,
          layers: docRef.current.layers,
          artboard: { id: 'ab_1', x: 0, y: 0, ...docRef.current.artboard },
        },
        callbacks: {
          onStatusChange: (status) => setCollabStatus(status),
          onParticipantsChange: (parts) => setCollabParticipants(parts),
          onRemoteCursor: () => {},
          onFullSync: (payload) => {
            setCollabRoomId(payload.roomId);
            if (payload.objects.length > 0 || payload.artboard) {
              isApplyingRemoteRef.current = true;
              setDocuments((prev) =>
                prev.map((d) =>
                  d.id === targetDocId
                    ? {
                        ...d,
                        collabRoomId: payload.roomId,
                        objects: payload.objects.length > 0 ? payload.objects : d.objects,
                        layers: payload.layers.length > 0 ? payload.layers : d.layers,
                        artboard: payload.artboard
                          ? {
                              name: payload.artboard.name,
                              width: payload.artboard.width,
                              height: payload.artboard.height,
                              background: payload.artboard.background,
                            }
                          : d.artboard,
                      }
                    : d
                )
              );
              if (payload.objects.length > 0) {
                setHistories((prev) => ({
                  ...prev,
                  [targetDocId]: createInitialHistory(payload.objects, 'Sinkron Kolaborasi'),
                }));
              }
              isApplyingRemoteRef.current = false;
            } else {
              setDocuments((prev) =>
                prev.map((d) =>
                  d.id === targetDocId ? { ...d, collabRoomId: payload.roomId } : d
                )
              );
            }
          },
          onRemoteDelta: (payload) => {
            isApplyingRemoteRef.current = true;
            setDocuments((prev) =>
              prev.map((d) => {
                if (d.id !== targetDocId) return d;
                const nextObjs = applyIdempotentDelta(
                  d.objects,
                  payload.upserts,
                  payload.deletes,
                  payload.orderIds
                );
                return {
                  ...d,
                  objects: nextObjs,
                  layers:
                    payload.layers && payload.layers.length > 0
                      ? payload.layers
                      : d.layers,
                  artboard: payload.artboard
                    ? {
                        name: payload.artboard.name,
                        width: payload.artboard.width,
                        height: payload.artboard.height,
                        background: payload.artboard.background,
                      }
                    : d.artboard,
                };
              })
            );
            isApplyingRemoteRef.current = false;
          },
          onError: (msg) => setNoticeBanner(msg),
        },
      });
      collabClientRef.current = client;
      setCollabRoomId(client.roomId);
      client.connect();
    },
    [cloudUser?.uid]
  );

  const handleLeaveCollabRoom = useCallback(() => {
    collabClientRef.current?.disconnect();
    collabClientRef.current = null;
    setCollabParticipants([]);
    setCollabStatus('disconnected');
  }, []);

  // Auto-join collaboration room if URL contains ?collab=ROOM_ID
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('collab');
    if (roomParam && roomParam.trim().length >= 2) {
      handleJoinCollabRoom(roomParam, cloudUser?.displayName || 'Kolaborator');
      setNoticeBanner(`Menghubungkan ke sesi kolaborasi "${roomParam}"...`);
    }
    return () => {
      collabClientRef.current?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (collabStatus === 'connected' && collabClientRef.current) {
      collabClientRef.current.sendCursor(
        lastCollabCursorRef.current.x,
        lastCollabCursorRef.current.y,
        selectedIds,
        activeTool
      );
    }
  }, [collabStatus, selectedIds, activeTool]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', themeMode !== 'light');
    root.classList.toggle('theme-illustrator', themeMode === 'illustrator');
    root.classList.toggle('theme-medium-dark', themeMode === 'mediumDark');
    root.classList.toggle('theme-light', themeMode === 'light');
    try {
      localStorage.setItem('vektorai_theme_v2', themeMode);
    } catch {
      // ignore storage errors
    }
  }, [themeMode]);

  const docSymbols = useMemo(() => getDocSymbols(doc), [doc]);
  const docGraphicStyles = useMemo(() => getDocGraphicStyles(doc), [doc]);
  const docPatterns = useMemo(() => getDocPatterns(doc), [doc]);

  const artboardRef = useRef<Artboard>(doc.artboard);
  artboardRef.current = doc.artboard;

  const fitArtboard = useCallback((ab?: Artboard & { x?: number; y?: number }) => {
    const targetAb = ab ?? artboardRef.current;
    const isDesktop = window.innerWidth >= 1024;
    const toolRailW = window.innerWidth >= 640 ? 68 : 48;
    const inspectorW = isDesktop ? (inspectorCollapsedRef.current ? 40 : inspectorWidthRef.current) : 0;
    const rulerOffset = 20;
    const topChromeH = window.innerWidth >= 768 ? 116 : 80;
    const availW = Math.max(200, window.innerWidth - toolRailW - inspectorW - rulerOffset - 56);
    const availH = Math.max(200, window.innerHeight - topChromeH - 28 - rulerOffset - 56);
    const nextZoom = Math.min(
      1.0,
      Math.max(0.2, +Math.min(availW / targetAb.width, availH / targetAb.height).toFixed(2))
    );
    const offsetX = ab?.x ?? 0;
    const offsetY = ab?.y ?? 0;
    const localPanX = Math.max(
      28,
      Math.round(rulerOffset + (availW + 56 - targetAb.width * nextZoom) / 2)
    );
    const localPanY = Math.max(
      28,
      Math.round(rulerOffset + (availH + 56 - targetAb.height * nextZoom) / 2)
    );
    setZoom(nextZoom);
    setPan({
      x: Math.round(localPanX - offsetX * nextZoom),
      y: Math.round(localPanY - offsetY * nextZoom),
    });
  }, []);

  useEffect(() => {
    fitArtboard(doc.artboard);
    const onResize = () => fitArtboard();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitArtboard]);

  useEffect(() => {
    if (drawMode === 'inside' && (!drawInsideTargetId || !doc.objects.some((o) => o.id === drawInsideTargetId))) {
      setDrawMode('normal');
      setDrawInsideTargetId(null);
    }
  }, [drawMode, drawInsideTargetId, doc.objects]);

  // IndexedDB crash-guard lifecycle & workspace hydration
  useEffect(() => {
    const prevUnclean = wasPreviousSessionUnclean();
    markSessionDirty(true);

    let active = true;
    loadWorkspaceFromIndexedDb().then((idbSaved) => {
      if (!active || !idbSaved) return;
      if (prevUnclean) {
        setCrashRecoveryPayload(idbSaved);
        setNoticeBanner(
          'Sesi sebelumnya tertutup mendadak — salinan IndexedDB tersedia di File → Riwayat Simpan & Pemulihan.'
        );
      } else {
        // Hydrate from IndexedDB if localStorage was empty or skipped due to quota (>2.5 MB)
        try {
          if (!localStorage.getItem(STORAGE_KEY)) {
            setDocuments(idbSaved.documents);
            setActiveDocId(idbSaved.activeDocId);
            const nextHist: Record<string, HistoryState> = {};
            for (const d of idbSaved.documents) {
              nextHist[d.id] = createInitialHistory(d);
            }
            setHistories(nextHist);
          }
        } catch {
          // ignore
        }
      }
    });

    const handleCleanExit = () => {
      markSessionDirty(false);
    };
    window.addEventListener('pagehide', handleCleanExit);
    window.addEventListener('beforeunload', handleCleanExit);
    return () => {
      active = false;
      window.removeEventListener('pagehide', handleCleanExit);
      window.removeEventListener('beforeunload', handleCleanExit);
    };
  }, []);

  // Debounced workspace autosave to IndexedDB (+ compact localStorage mirror)
  useEffect(() => {
    const t = setTimeout(() => {
      void saveWorkspaceToIndexedDb(documents, activeDocId);
    }, 500);
    return () => clearTimeout(t);
  }, [documents, activeDocId]);

  // Periodic automatic version snapshot every 2 minutes when editing
  useEffect(() => {
    const timer = setInterval(() => {
      if (commitCounterRef.current > 0) {
        const { documents: curDocs, activeDocId: curId } = latestStateRef.current;
        void saveRecoverySnapshot(curDocs, curId, 'auto');
      }
    }, 120_000);
    return () => clearInterval(timer);
  }, []);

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

  const handleLoadLocalFonts = useCallback(async () => {
    setLocalFontStatus('loading');
    try {
      const bridge = typeof window !== 'undefined' ? window.vektorDesktop : undefined;
      if (bridge?.listSystemFonts) {
        const deskFonts = await bridge.listSystemFonts();
        if (Array.isArray(deskFonts) && deskFonts.length > 0) {
          const mapped: FontEntry[] = deskFonts.map((item) => ({
            id: `sysfont_${item.family.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
            family: item.family,
            category: item.category ?? classifyFontCategory(item.family),
            isSystem: true,
            localFontPath: item.path,
          }));
          setSystemFonts(mapped);
          setLocalFontStatus('loaded');
          try {
            localStorage.setItem('naysoft_vecta_system_fonts_v1', JSON.stringify(mapped));
          } catch {
            // ignore quota
          }
          setNoticeBanner(`${mapped.length} font komputer lokal berhasil dimuat.`);
          return;
        }
      }

      const res = await loadBrowserLocalFonts();
      setLocalFontStatus(res.status);
      if (res.fonts.length > 0) {
        setSystemFonts(res.fonts);
        try {
          localStorage.setItem('naysoft_vecta_system_fonts_v1', JSON.stringify(res.fonts));
        } catch {
          // ignore quota
        }
        setNoticeBanner(`${res.fonts.length} font komputer lokal berhasil dimuat.`);
      } else if (res.error) {
        setNoticeBanner(res.error);
      } else {
        setNoticeBanner('Tidak ada font tambahan yang terdeteksi dari sistem lokal.');
      }
    } catch {
      setLocalFontStatus('unsupported');
    }
  }, []);

  useEffect(() => {
    let active = true;
    const initLocalFonts = async () => {
      const bridge = typeof window !== 'undefined' ? window.vektorDesktop : undefined;
      if (bridge?.listSystemFonts) {
        try {
          const deskFonts = await bridge.listSystemFonts();
          if (!active) return;
          if (Array.isArray(deskFonts) && deskFonts.length > 0) {
            const mapped: FontEntry[] = deskFonts.map((item) => ({
              id: `sysfont_${item.family.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
              family: item.family,
              category: item.category ?? classifyFontCategory(item.family),
              isSystem: true,
              localFontPath: item.path,
            }));
            setSystemFonts(mapped);
            setLocalFontStatus('loaded');
            try {
              localStorage.setItem('naysoft_vecta_system_fonts_v1', JSON.stringify(mapped));
            } catch {
              // ignore quota
            }
            return;
          }
        } catch {
          // fall through to browser API check
        }
      }

      const perm = await checkLocalFontsPermission();
      if (!active) return;
      if (perm === 'granted') {
        const res = await loadBrowserLocalFonts();
        if (!active) return;
        setLocalFontStatus(res.status);
        if (res.fonts.length > 0) {
          setSystemFonts(res.fonts);
          try {
            localStorage.setItem('naysoft_vecta_system_fonts_v1', JSON.stringify(res.fonts));
          } catch {
            // ignore quota
          }
        }
      } else {
        setLocalFontStatus(perm);
      }
    };
    void initLocalFonts();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (activeTool !== 'direct') {
      setSelectedAnchor(null);
      setSelectedAnchors([]);
    }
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

  useEffect(() => {
    try {
      localStorage.setItem(MACRO_STORAGE_KEY, JSON.stringify(macros));
    } catch {
      // Ignore quota errors
    }
  }, [macros]);

  const appendMacroStep = useCallback(
    (type: MacroActionStep['type'], label: string, payload?: Record<string, unknown>) => {
      if (!isRecordingMacro) return;
      setRecordingSteps((prev) => [...prev, createMacroStep(type, label, payload)]);
    },
    [isRecordingMacro]
  );

  const updateActiveDoc = useCallback(
    (updater: (d: VectorDocument) => VectorDocument) => {
      setDocuments((prev) => prev.map((d) => (d.id === doc.id ? updater(d) : d)));
    },
    [doc.id]
  );

  const commitDocumentSnapshot = useCallback(
    (
      patch: {
        objects?: VectorObject[];
        layers?: VectorLayer[];
        groups?: VectorGroup[];
        artboards?: ArtboardItem[];
        activeArtboardId?: string;
        artboard?: Artboard;
        guides?: RulerGuide[];
        swatches?: ColorSwatch[];
        symbols?: VectorDocument['symbols'];
        patterns?: VectorDocument['patterns'];
      },
      historyLabel = 'Edit Dokumen',
      nextSelected?: string[]
    ) => {
      const curDoc = docRef.current;
      const nextObjects =
        patch.objects !== undefined ? recomputeBlends(patch.objects) : curDoc.objects;
      const nextLayers = patch.layers !== undefined ? patch.layers : curDoc.layers;
      const nextGroups = patch.groups !== undefined ? patch.groups : curDoc.groups ?? [];
      const nextArtboards =
        patch.artboards !== undefined
          ? patch.artboards
          : curDoc.artboards && curDoc.artboards.length > 0
          ? curDoc.artboards
          : [{ id: curDoc.activeArtboardId ?? 'ab_1', x: 0, y: 0, ...curDoc.artboard }];
      const nextActiveAbId =
        patch.activeArtboardId !== undefined
          ? patch.activeArtboardId
          : curDoc.activeArtboardId ?? nextArtboards[0]?.id;
      const activeAb =
        nextArtboards.find((ab) => ab.id === nextActiveAbId) ?? nextArtboards[0];
      const nextArtboard: Artboard =
        patch.artboard !== undefined
          ? patch.artboard
          : activeAb
          ? {
              name: activeAb.name,
              width: activeAb.width,
              height: activeAb.height,
              background: activeAb.background,
            }
          : curDoc.artboard;
      const nextGuides = patch.guides !== undefined ? patch.guides : curDoc.guides ?? [];
      const nextSwatches =
        patch.swatches !== undefined ? patch.swatches : curDoc.swatches ?? DEFAULT_SWATCHES;

      const updatedDoc: VectorDocument = {
        ...curDoc,
        objects: nextObjects,
        layers: nextLayers,
        groups: nextGroups,
        artboards: nextArtboards,
        activeArtboardId: nextActiveAbId,
        artboard: nextArtboard,
        guides: nextGuides,
        swatches: nextSwatches,
        symbols: patch.symbols !== undefined ? patch.symbols : curDoc.symbols,
        patterns: patch.patterns !== undefined ? patch.patterns : curDoc.patterns,
      };

      setDocuments((prev) => prev.map((d) => (d.id === curDoc.id ? updatedDoc : d)));

      if (collabClientRef.current && !isApplyingRemoteRef.current && patch.objects !== undefined) {
        const delta = computeObjectDelta(curDoc.objects, nextObjects);
        const orderChanged =
          delta.orderIds.join(',') !== curDoc.objects.map((o) => o.id).join(',');
        if (delta.upserts.length > 0 || delta.deletes.length > 0 || orderChanged) {
          collabClientRef.current.sendDelta({
            upserts: delta.upserts,
            deletes: delta.deletes,
            orderIds: delta.orderIds,
          });
        }
      }

      setHistories((prev) => {
        const curHist = prev[curDoc.id] ?? createInitialHistory(curDoc);
        const sliced = curHist.stack.slice(0, curHist.idx + 1);
        const entry: HistoryEntry = {
          id: uid('hist'),
          label: historyLabel,
          timestamp: Date.now(),
          objects: nextObjects,
          layers: nextLayers,
          groups: nextGroups,
          artboards: nextArtboards,
          activeArtboardId: nextActiveAbId,
          guides: nextGuides,
          swatches: nextSwatches,
        };
        const nextStack = [...sliced, entry].slice(-historyDepth);
        return {
          ...prev,
          [curDoc.id]: { stack: nextStack, idx: nextStack.length - 1 },
        };
      });

      commitCounterRef.current += 1;
      if (commitCounterRef.current % 15 === 0) {
        const nextDocs = latestStateRef.current.documents.map((d) =>
          d.id === curDoc.id ? updatedDoc : d
        );
        void saveRecoverySnapshot(nextDocs, curDoc.id, 'auto');
      }

      if (
        patch.objects !== undefined &&
        powerDuplicateSeedRef.current &&
        powerDuplicateSeedRef.current.ids.length > 0 &&
        powerDuplicateSeedRef.current.ids.every(
          (id) => nextSelected?.includes(id) ?? selectedIdsRef.current.includes(id)
        )
      ) {
        const computed = computeSelectionDelta(
          powerDuplicateSeedRef.current.baseObjects,
          nextObjects,
          powerDuplicateSeedRef.current.ids
        );
        if (computed) {
          powerDuplicateDeltaRef.current = computed;
        }
      }

      if (nextSelected !== undefined) {
        setSelectedIds(nextSelected);
      }
    },
    [historyDepth]
  );

  const commitObjects = useCallback(
    (nextObjects: VectorObject[], nextSelected?: string[], historyLabel = 'Edit Kanvas') => {
      commitDocumentSnapshot({ objects: nextObjects }, historyLabel, nextSelected);
    },
    [commitDocumentSnapshot]
  );

  const handleCanvasCommitObjects = useCallback(
    (nextObjects: VectorObject[], nextSelected?: string[]) => {
      if (drawMode === 'inside' && drawInsideTargetId && nextObjects.length > doc.objects.length) {
        const inserted = applyDrawInsideInsertion(doc.objects, nextObjects, drawInsideTargetId);
        if (inserted) {
          commitObjects(
            inserted.objects,
            nextSelected ?? inserted.addedIds,
            'Gambar di Dalam (Draw Inside)'
          );
          return;
        }
      }
      if (drawMode === 'behind' && nextObjects.length > doc.objects.length) {
        const prevIds = new Set(doc.objects.map((o) => o.id));
        const added = nextObjects.filter((o) => !prevIds.has(o.id));
        const existing = nextObjects.filter((o) => prevIds.has(o.id));
        if (added.length > 0) {
          commitObjects([...added, ...existing], nextSelected, 'Gambar di Belakang (Draw Behind)');
          return;
        }
      }
      commitObjects(nextObjects, nextSelected);
    },
    [drawMode, drawInsideTargetId, doc.objects, commitObjects]
  );

  const previewObjects = useCallback(
    (nextObjects: VectorObject[]) => {
      const synced = recomputeBlends(nextObjects);
      updateActiveDoc((d) => ({ ...d, objects: synced }));
    },
    [updateActiveDoc]
  );

  const handleJumpToHistory = useCallback(
    (targetIdx: number) => {
      if (targetIdx < 0 || targetIdx >= activeHist.stack.length) return;
      const snap = activeHist.stack[targetIdx];
      const restored = snap.objects;
      setHistories((prev) => ({ ...prev, [doc.id]: { ...activeHist, idx: targetIdx } }));
      updateActiveDoc((d) => {
        const nextAbs = snap.artboards && snap.artboards.length > 0 ? snap.artboards : d.artboards;
        const nextActiveAbId = snap.activeArtboardId ?? d.activeArtboardId;
        const matchedAb = nextAbs?.find((ab) => ab.id === nextActiveAbId) ?? nextAbs?.[0];
        return {
          ...d,
          objects: restored,
          layers: snap.layers && snap.layers.length > 0 ? snap.layers : d.layers,
          groups: snap.groups ?? d.groups ?? [],
          artboards: nextAbs,
          activeArtboardId: nextActiveAbId,
          artboard: matchedAb
            ? {
                name: matchedAb.name,
                width: matchedAb.width,
                height: matchedAb.height,
                background: matchedAb.background,
              }
            : d.artboard,
          guides: snap.guides ?? d.guides,
          swatches: snap.swatches && snap.swatches.length > 0 ? snap.swatches : d.swatches,
        };
      });
      if (
        isolatedGroupId &&
        !(snap.groups ?? []).some((g) => g.id === isolatedGroupId) &&
        !restored.some((o) => o.groupId === isolatedGroupId)
      ) {
        setIsolatedGroupId(null);
      }
      if (collabClientRef.current && !isApplyingRemoteRef.current) {
        const delta = computeObjectDelta(doc.objects, restored);
        collabClientRef.current.sendDelta({
          upserts: delta.upserts,
          deletes: delta.deletes,
          orderIds: delta.orderIds,
        });
      }
      setSelectedIds([]);
      setSelectedAnchor(null);
      setSelectedAnchors([]);
    },
    [activeHist, doc.id, doc.objects, isolatedGroupId, updateActiveDoc]
  );

  const handleUndo = useCallback(() => {
    if (penHistoryRef.current?.canUndo() && penHistoryRef.current.undo()) {
      return;
    }
    if (activeHist.idx <= 0) return;
    handleJumpToHistory(activeHist.idx - 1);
  }, [activeHist.idx, handleJumpToHistory]);

  const handleRedo = useCallback(() => {
    if (penHistoryRef.current?.canRedo() && penHistoryRef.current.redo()) {
      return;
    }
    if (activeHist.idx >= activeHist.stack.length - 1) return;
    handleJumpToHistory(activeHist.idx + 1);
  }, [activeHist.idx, activeHist.stack.length, handleJumpToHistory]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const next = doc.objects.filter((o) => !selectedIds.includes(o.id));
    commitObjects(next, [], 'Hapus Objek');
  }, [doc.objects, selectedIds, commitObjects]);

  const handleDuplicateSelected = useCallback(() => {
    if (selectedIds.length === 0) return;

    // Power Duplicate: repeat cumulative delta when duplicating the previously duplicated & transformed selection
    if (
      powerDuplicateDeltaRef.current &&
      powerDuplicateSeedRef.current &&
      selectedIds.length === powerDuplicateSeedRef.current.ids.length &&
      selectedIds.every((id) => powerDuplicateSeedRef.current?.ids.includes(id))
    ) {
      const res = applyPowerDuplicateDelta(doc.objects, selectedIds, powerDuplicateDeltaRef.current);
      if (res.newIds.length > 0) {
        powerDuplicateSeedRef.current = { ids: res.newIds, baseObjects: res.objects };
        commitObjects(res.objects, res.newIds, 'Power Duplicate');
        appendMacroStep('duplicate', 'Duplikat Seleksi');
        setNoticeBanner('Power Duplicate diterapkan!');
        return;
      }
    }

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
    const nextObjects = [...doc.objects, ...clones];
    powerDuplicateDeltaRef.current = null;
    powerDuplicateSeedRef.current = { ids: newIds, baseObjects: nextObjects };
    commitObjects(nextObjects, newIds, 'Duplikat Objek');
    appendMacroStep('duplicate', 'Duplikat Seleksi');
  }, [doc.objects, selectedIds, commitObjects, appendMacroStep]);

  const handleGroupSelected = useCallback(() => {
    if (selectedIds.length < 2) return;
    const res = createNestedGroup(
      doc.objects,
      doc.groups ?? [],
      selectedIds,
      activeLayerId,
      isolatedGroupId
    );
    if (res.newGroupId) {
      commitDocumentSnapshot(
        { objects: res.objects, groups: res.groups },
        'Grup Objek (Bertingkat)'
      );
      setNoticeBanner('Objek digabung ke dalam Grup Bertingkat.');
    }
  }, [doc.objects, doc.groups, selectedIds, activeLayerId, isolatedGroupId, commitDocumentSnapshot]);

  const handleUngroupSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const res = ungroupNestedSelection(
      doc.objects,
      doc.groups ?? [],
      selectedIds,
      isolatedGroupId
    );
    if (res.dissolvedGroupIds.length > 0) {
      commitDocumentSnapshot(
        { objects: res.objects, groups: res.groups },
        'Lepas Grup'
      );
      setNoticeBanner('1 tingkat grup dilepaskan.');
    }
  }, [doc.objects, doc.groups, selectedIds, isolatedGroupId, commitDocumentSnapshot]);

  const handleConvertToPath = useCallback(async () => {
    const curSelected = selectedIdsRef.current;
    if (curSelected.length === 0) return;
    await ensureOpenTypeFontsLoadedForObjects(docRef.current.objects, curSelected);
    const latestObjects = docRef.current.objects;
    const latestSelected = selectedIdsRef.current;
    const newIds: string[] = [];
    const next = latestObjects.flatMap((o) => {
      if (!latestSelected.includes(o.id)) return [o];
      if (o.type === 'image' || o.type === 'symbol') {
        newIds.push(o.id);
        return [o];
      }
      if (o.type === 'text') {
        const glyphs = convertTextToOutlines(o, latestObjects);
        glyphs.forEach((g) => newIds.push(g.id));
        return glyphs;
      }
      newIds.push(o.id);
      return [convertObjectToPath(o)];
    });
    commitObjects(next, newIds, 'Konversi ke Path');
  }, [commitObjects]);

  const handleConvertTextToOutlines = useCallback(async () => {
    const curSelected = selectedIdsRef.current;
    const textTargets = docRef.current.objects.filter(
      (o) => curSelected.includes(o.id) && o.type === 'text'
    );
    if (textTargets.length === 0) return;
    await ensureOpenTypeFontsLoadedForObjects(docRef.current.objects, curSelected);
    const latestObjects = docRef.current.objects;
    const latestSelected = selectedIdsRef.current;
    const newIds: string[] = [];
    const next = latestObjects.flatMap((o) => {
      if (!latestSelected.includes(o.id) || o.type !== 'text') return [o];
      const glyphs = convertTextToOutlines(o, latestObjects);
      glyphs.forEach((g) => newIds.push(g.id));
      return glyphs;
    });
    commitObjects(next, newIds, 'Teks ke Kurva (Outlines)');
    setNoticeBanner(
      `${textTargets.length} teks dikonversi menjadi ${newIds.length} path kurva (Outlines).`
    );
  }, [commitObjects]);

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
      void ensureLocalOpenTypeFontLoaded(family, activeFontWeight, activeFontStyle);
      if (!doc.objects.some((o) => selectedIds.includes(o.id) && o.type === 'text')) return;
      commitObjects(
        doc.objects.map((o) =>
          selectedIds.includes(o.id) && o.type === 'text' ? { ...o, fontFamily: family } : o
        )
      );
      setNoticeBanner(`Font "${family}" diterapkan ke teks terpilih.`);
    },
    [doc.objects, selectedIds, commitObjects, activeFontWeight, activeFontStyle]
  );

  const handlePathfinder = useCallback(
    (op: PathfinderOp) => {
      const pointBudget = doc.objects
        .filter((o) => selectedIds.includes(o.id))
        .reduce((sum, o) => sum + (o.type === 'path' ? o.points.length : 8), 0);

      if (doc.objects.length >= 120 || pointBudget >= 80) {
        void runWorkerTask<{
          type: 'pathfinder';
          result: { objects: VectorObject[]; newSelectedIds: string[] };
        }>({
          type: 'pathfinder',
          objects: doc.objects,
          selectedIds,
          op,
        }).then(({ payload }) => {
          if (payload.result.objects !== doc.objects) {
            commitObjects(payload.result.objects, payload.result.newSelectedIds, `Pathfinder: ${op}`);
            appendMacroStep('pathfinder', `Pathfinder: ${op}`, { op });
          }
        });
        return;
      }

      const res = applyPathfinder(doc.objects, selectedIds, op);
      if (res.objects !== doc.objects) {
        commitObjects(res.objects, res.newSelectedIds, `Pathfinder: ${op}`);
        appendMacroStep('pathfinder', `Pathfinder: ${op}`, { op });
      }
    },
    [doc.objects, selectedIds, commitObjects, appendMacroStep]
  );

  const handleArrange = useCallback(
    (mode: ArrangeMode) => {
      if (selectedIds.length === 0) return;
      commitObjects(arrangeObjects(doc.objects, selectedIds, mode), undefined, `Urutan: ${mode}`);
      appendMacroStep('arrange', `Urutan Z: ${mode}`, { mode });
    },
    [doc.objects, selectedIds, commitObjects, appendMacroStep]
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
    (offsetPx: number, joins: OffsetJoinType = 'miter', miterLimit = 4, copies = 1) => {
      if (selectedIds.length === 0) return;
      const res = executeOffsetPathObjects(doc.objects, selectedIds, offsetPx, {
        joins,
        miterLimit,
        copies,
      });
      if (res.newIds.length > 0) {
        commitObjects(res.objects, res.newIds, `Offset Path (${offsetPx >= 0 ? '+' : ''}${offsetPx} px)`);
        appendMacroStep('offsetPath', `Offset Path ${offsetPx >= 0 ? '+' : ''}${offsetPx}px`, {
          offsetPx,
          joins,
          miterLimit,
          copies,
        });
        setNoticeBanner(`Offset Path (${offsetPx >= 0 ? '+' : ''}${offsetPx} px · ${joins}) diterapkan.`);
      }
    },
    [doc.objects, selectedIds, commitObjects, appendMacroStep]
  );

  const handleOpenOffsetPathModal = useCallback(
    (mode: OffsetPathDialogMode = 'path', preset: OffsetPathDialogPreset = 'offset') => {
      const curSelected = selectedIdsRef.current;
      if (curSelected.length === 0) {
        setNoticeBanner('Pilih minimal satu objek terlebih dahulu untuk Offset Path.');
        return;
      }
      offsetPathBaseObjectsRef.current = docRef.current.objects;
      setOffsetPathModalMode(mode);
      setOffsetPathModalPreset(preset);
      setOffsetPathModalOpen(true);
    },
    []
  );

  const handlePreviewOffsetPathModal = useCallback(
    (payload: OffsetPathDialogPayload | null) => {
      const base = offsetPathBaseObjectsRef.current;
      if (!base) return;
      if (!payload) {
        previewObjects(base);
        return;
      }
      const curSelected = selectedIdsRef.current;
      if (payload.mode === 'effect') {
        const selSet = new Set(curSelected);
        previewObjects(
          base.map((o) =>
            selSet.has(o.id)
              ? {
                  ...o,
                  effects: {
                    ...(o.effects ?? {}),
                    liveOffsetPath: {
                      enabled: Math.abs(payload.offsetPx) >= 0.05,
                      offset: payload.offsetPx,
                      joins: payload.joins,
                      miterLimit: payload.miterLimit,
                    },
                  },
                }
              : o
          )
        );
        return;
      }
      const res = executeOffsetPathObjects(base, curSelected, payload.offsetPx, {
        joins: payload.joins,
        miterLimit: payload.miterLimit,
        copies: payload.copies,
        uniteSilhouette: payload.uniteSilhouette,
        outlineStyle: payload.outlineStyle,
        outlineColor: payload.outlineColor,
        outlineStrokeWidth: payload.outlineStrokeWidth,
        groupResult: payload.groupResult,
      });
      previewObjects(res.objects);
    },
    [previewObjects]
  );

  const handleApplyOffsetPathModal = useCallback(
    (payload: OffsetPathDialogPayload) => {
      const base = offsetPathBaseObjectsRef.current ?? docRef.current.objects;
      const curSelected = selectedIdsRef.current;
      offsetPathBaseObjectsRef.current = null;
      setOffsetPathModalOpen(false);
      if (curSelected.length === 0) return;

      if (payload.mode === 'effect') {
        const selSet = new Set(curSelected);
        const next = base.map((o) =>
          selSet.has(o.id)
            ? {
                ...o,
                effects: {
                  ...(o.effects ?? {}),
                  liveOffsetPath: {
                    enabled: Math.abs(payload.offsetPx) >= 0.05,
                    offset: payload.offsetPx,
                    joins: payload.joins,
                    miterLimit: payload.miterLimit,
                  },
                },
              }
            : o
        );
        commitObjects(next, undefined, `Effect: Offset Path (${payload.offsetPx}px)`);
        setLastEffectSpec({
          kind: 'liveOffsetPath',
          label: `Offset Path (${payload.offsetPx >= 0 ? '+' : ''}${payload.offsetPx}px)`,
          offsetPx: payload.offsetPx,
          joins: payload.joins,
          miterLimit: payload.miterLimit,
        });
        setNoticeBanner(`Live Effect Offset Path (${payload.offsetPx >= 0 ? '+' : ''}${payload.offsetPx} px · ${payload.joins}) diterapkan.`);
        return;
      }

      const res = executeOffsetPathObjects(base, curSelected, payload.offsetPx, {
        joins: payload.joins,
        miterLimit: payload.miterLimit,
        copies: payload.copies,
        uniteSilhouette: payload.uniteSilhouette,
        outlineStyle: payload.outlineStyle,
        outlineColor: payload.outlineColor,
        outlineStrokeWidth: payload.outlineStrokeWidth,
        groupResult: false,
      });
      if (res.newIds.length > 0) {
        if (payload.uniteSilhouette && payload.groupResult) {
          const allGroupMembers = [...curSelected, ...res.newIds];
          const grouped = createNestedGroup(
            res.objects,
            docRef.current.groups ?? [],
            allGroupMembers,
            activeLayerId,
            isolatedGroupId
          );
          commitDocumentSnapshot(
            { objects: grouped.objects, groups: grouped.groups },
            `Outer Outline (${payload.outlineColor ?? '#000000'})`,
            allGroupMembers
          );
        } else {
          commitObjects(
            res.objects,
            res.newIds,
            payload.uniteSilhouette
              ? `Outer Outline (${payload.outlineColor ?? '#000000'})`
              : `Offset Path (${payload.offsetPx >= 0 ? '+' : ''}${payload.offsetPx}px)`
          );
        }
        appendMacroStep(
          'offsetPath',
          payload.uniteSilhouette
            ? `Outer Outline (${payload.offsetPx >= 0 ? '+' : ''}${payload.offsetPx}px)`
            : `Offset Path (${payload.offsetPx >= 0 ? '+' : ''}${payload.offsetPx}px)`,
          {
            offsetPx: payload.offsetPx,
            joins: payload.joins,
            miterLimit: payload.miterLimit,
            copies: payload.copies,
            uniteSilhouette: payload.uniteSilhouette,
            outlineStyle: payload.outlineStyle,
            outlineColor: payload.outlineColor,
            outlineStrokeWidth: payload.outlineStrokeWidth,
            groupResult: payload.groupResult,
          }
        );
        setNoticeBanner(
          payload.uniteSilhouette
            ? `Outer Outline 1 siluet (${payload.outlineColor ?? '#000000'}) dibuat di belakang ${curSelected.length} objek${payload.groupResult ? ' & digrup jadi 1' : ''}.`
            : `Offset Path (${payload.offsetPx >= 0 ? '+' : ''}${payload.offsetPx} px · ${payload.joins}) membuat ${res.newIds.length} objek.`
        );
      } else {
        previewObjects(base);
        setNoticeBanner('Offset negatif terlalu besar sehingga path menyusut habis.');
      }
    },
    [activeLayerId, isolatedGroupId, commitDocumentSnapshot, commitObjects, previewObjects, appendMacroStep]
  );

  const countPathAnchors = (objs: VectorObject[], ids: string[]) =>
    objs
      .filter((o): o is VectorPath => ids.includes(o.id) && o.type === 'path')
      .reduce((acc, p) => acc + p.points.length, 0);

  const handleOpenPathDialog = useCallback(
    (kind: Exclude<PathDialogKind, null>) => {
      if (kind === 'objectsOnPath' && selectedIdsRef.current.length < 2) {
        setNoticeBanner('Pilih minimal 2 objek (1 objek + 1 path jalur) untuk Objects on Path.');
        return;
      }
      if (kind !== 'cleanUp' && selectedIdsRef.current.length === 0) {
        setNoticeBanner('Pilih minimal 1 objek terlebih dahulu.');
        return;
      }
      pathDialogBaseObjectsRef.current = docRef.current.objects;
      if (kind === 'simplify') {
        const before = countPathAnchors(docRef.current.objects, selectedIdsRef.current);
        setSimplifyStats({ before, after: before });
      } else {
        setSimplifyStats(undefined);
      }
      setPathDialogKind(kind);
    },
    []
  );

  const runPathDialogTransform = useCallback(
    (base: VectorObject[], curSelected: string[], payload: PathDialogPayload) => {
      if (payload.kind === 'simplify') {
        const selSet = new Set(curSelected);
        let beforePts = 0;
        let afterPts = 0;
        const next = base.map((o) => {
          if (!selSet.has(o.id) || o.type === 'image' || o.type === 'symbol' || o.type === 'text') return o;
          const asPath: VectorPath = o.type === 'path' ? o : convertObjectToPath(o);
          beforePts += asPath.points.length;
          const simp = simplifyPathWithOptions(asPath, payload.options);
          afterPts += simp.points.length;
          return simp;
        });
        return { objects: next, newIds: curSelected, guides: [] as Array<{ axis: 'h' | 'v'; position: number }>, stats: { before: beforePts, after: afterPts } };
      }
      if (payload.kind === 'average') {
        const selSet = new Set(curSelected);
        const anchorIdxsByObj = new Map<string, number[]>();
        const activeAnchorList =
          selectedAnchors.length > 0
            ? selectedAnchors
            : selectedAnchor
            ? [selectedAnchor]
            : [];
        for (const a of activeAnchorList) {
          const arr = anchorIdxsByObj.get(a.objectId) ?? [];
          if (!arr.includes(a.pointIdx)) arr.push(a.pointIdx);
          anchorIdxsByObj.set(a.objectId, arr);
        }
        const next = base.map((o) => {
          if (!selSet.has(o.id) || o.type !== 'path') return o;
          const specificIdxs = anchorIdxsByObj.get(o.id);
          return averageAnchorPoints(
            o,
            specificIdxs && specificIdxs.length >= 2 ? specificIdxs : undefined,
            payload.axis
          );
        });
        return { objects: next, newIds: curSelected, guides: [] as Array<{ axis: 'h' | 'v'; position: number }> };
      }
      if (payload.kind === 'splitGrid') {
        const res = splitObjectsIntoGrid(base, curSelected, payload.options);
        return { objects: res.objects, newIds: res.newIds.length > 0 ? res.newIds : curSelected, guides: res.guides };
      }
      if (payload.kind === 'objectsOnPath') {
        const res = placeObjectsOnPath(base, curSelected, payload.options);
        return { objects: res.objects, newIds: res.newSelectedIds, guides: [] as Array<{ axis: 'h' | 'v'; position: number }> };
      }
      const cleaned = cleanUpObjects(base, payload.options);
      return { objects: cleaned.objects, newIds: curSelected.filter((id) => cleaned.objects.some((o) => o.id === id)), guides: [] as Array<{ axis: 'h' | 'v'; position: number }> };
    },
    [selectedAnchor, selectedAnchors]
  );

  const handlePreviewPathDialog = useCallback(
    (payload: PathDialogPayload | null) => {
      const base = pathDialogBaseObjectsRef.current;
      if (!base) return;
      if (!payload) {
        previewObjects(base);
        return;
      }
      const res = runPathDialogTransform(base, selectedIdsRef.current, payload);
      if (res.stats) setSimplifyStats(res.stats);
      previewObjects(res.objects);
    },
    [previewObjects, runPathDialogTransform]
  );

  const handleApplyPathDialog = useCallback(
    (payload: PathDialogPayload) => {
      const base = pathDialogBaseObjectsRef.current ?? docRef.current.objects;
      const curSelected = selectedIdsRef.current;
      pathDialogBaseObjectsRef.current = null;
      setPathDialogKind(null);

      if (payload.kind === 'cleanUp') {
        const cleaned = cleanUpObjects(base, payload.options);
        if (cleaned.removedCount > 0) {
          commitObjects(cleaned.objects, curSelected.filter((id) => cleaned.objects.some((o) => o.id === id)), 'Clean Up');
          setNoticeBanner(
            `Clean Up menghapus ${cleaned.removedCount} elemen (${cleaned.breakdown.strayPoints} stray points, ${cleaned.breakdown.unpaintedObjects} unpainted, ${cleaned.breakdown.emptyTextPaths} empty text).`
          );
        } else {
          previewObjects(base);
          setNoticeBanner('Dokumen sudah bersih — tidak ada elemen sampah ditemukan.');
        }
        return;
      }

      const res = runPathDialogTransform(base, curSelected, payload);
      if (payload.kind === 'splitGrid' && res.guides.length > 0) {
        const newGuides: RulerGuide[] = res.guides.map((g, idx) => ({
          id: uid(`ggrid_${idx}`),
          orientation: g.axis === 'h' ? 'horizontal' : 'vertical',
          pos: g.position,
        }));
        commitDocumentSnapshot(
          { objects: res.objects, guides: [...(docRef.current.guides ?? []), ...newGuides] },
          'Split Into Grid',
          res.newIds
        );
        setNoticeBanner(`Objek dibagi menjadi kisi (${payload.options.rows}×${payload.options.cols}) + guides.`);
        return;
      }
      const labels: Record<Exclude<PathDialogPayload['kind'], 'cleanUp'>, string> = {
        simplify: 'Simplify Path',
        average: 'Average Anchor Points',
        splitGrid: 'Split Into Grid',
        objectsOnPath: 'Objects on Path',
      };
      commitObjects(res.objects, res.newIds, labels[payload.kind]);
      setNoticeBanner(`${labels[payload.kind]} berhasil diterapkan.`);
    },
    [commitDocumentSnapshot, commitObjects, previewObjects, runPathDialogTransform]
  );

  const handleConvertShapeTarget = useCallback(
    (shape: 'rect' | 'roundedRect' | 'ellipse') => {
      if (selectedIds.length === 0) return;
      const res = convertObjectsToTargetShape(doc.objects, selectedIds, shape);
      if (res.objects !== doc.objects) {
        const label =
          shape === 'rect'
            ? 'Convert to Rectangle'
            : shape === 'roundedRect'
            ? 'Convert to Rounded Rectangle'
            : 'Convert to Ellipse';
        commitObjects(res.objects, res.newSelectedIds, label);
        setLastEffectSpec({ kind: 'convertShape', label, shape });
        setNoticeBanner(`${label} diterapkan.`);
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
      commitObjects(alignObjects(doc.objects, selectedIds, mode, activeArtboardItem, refBox), undefined, `Rata: ${mode}`);
      appendMacroStep('align', `Rata: ${mode}`, { mode });
    },
    [doc.objects, activeArtboardItem, selectedIds, commitObjects, appendMacroStep]
  );

  const handleDistribute = useCallback(
    (mode: DistributeMode, toArtboard = false, fixedSpacingPx?: number) => {
      if (selectedIds.length < 2) return;
      const next = distributeObjects(
        doc.objects,
        selectedIds,
        mode,
        activeArtboardItem,
        toArtboard,
        fixedSpacingPx
      );
      if (next !== doc.objects) {
        commitObjects(next, undefined, `Distribusi: ${mode}`);
        setNoticeBanner('Objek didistribusikan merata.');
      }
    },
    [doc.objects, selectedIds, activeArtboardItem, commitObjects]
  );

  const handleApplyTransformEach = useCallback(
    (options: TransformEachOptions) => {
      if (selectedIds.length === 0) return;
      const res = transformEachObjects(doc.objects, selectedIds, options);
      commitObjects(res.objects, res.selectedIds, options.copy ? 'Salin Transform Each' : 'Transform Each');
      appendMacroStep('transform', 'Transform Each', options as unknown as Record<string, unknown>);
      setNoticeBanner(options.copy ? 'Salinan Transform Each dibuat.' : 'Transform Each diterapkan.');
    },
    [doc.objects, selectedIds, commitObjects, appendMacroStep]
  );

  const computeSelectionRotateCenter = useCallback((objs: VectorObject[], ids: string[]) => {
    const sel = objs.filter((o) => ids.includes(o.id));
    if (sel.length === 0) return null;
    if (sel.length === 1) {
      const b = getObjectBounds(sel[0]);
      return { x: round2(b.x + b.width / 2), y: round2(b.y + b.height / 2) };
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const o of sel) {
      const b = getRotatedObjectAABB(o);
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.width);
      maxY = Math.max(maxY, b.y + b.height);
    }
    return { x: round2((minX + maxX) / 2), y: round2((minY + maxY) / 2) };
  }, []);

  const handleOpenRotateModal = useCallback(
    (explicitPivot?: { x: number; y: number }) => {
      const currentSelected = selectedIdsRef.current;
      const currentObjects = docRef.current.objects;
      if (currentSelected.length === 0) {
        setNoticeBanner('Pilih minimal satu objek terlebih dahulu untuk memutar.');
        return;
      }
      const center = computeSelectionRotateCenter(currentObjects, currentSelected);
      rotatePreviewBaseObjectsRef.current = currentObjects;
      setRotateDefaultCenter(center);
      if (explicitPivot) {
        setRotatePivot(explicitPivot);
      }
      setRotateModalOpen(true);
    },
    [computeSelectionRotateCenter]
  );

  const handleRotatePreview = useCallback(
    (angleDeg: number | null, pivot: { x: number; y: number } | null) => {
      if (angleDeg === null || !pivot) {
        if (rotatePreviewBaseObjectsRef.current) {
          previewObjects(rotatePreviewBaseObjectsRef.current);
        }
        return;
      }
      const base = rotatePreviewBaseObjectsRef.current ?? docRef.current.objects;
      if (!rotatePreviewBaseObjectsRef.current) {
        rotatePreviewBaseObjectsRef.current = base;
      }
      const next = rotateObjectsAroundPivot(
        base,
        selectedIdsRef.current,
        angleDeg,
        pivot,
        (o) => isObjectEffectivelyLocked(o, docRef.current.layers)
      );
      previewObjects(next);
    },
    [previewObjects]
  );

  const handleCommitRotateCopy = useCallback(
    (
      nextObjects: VectorObject[],
      newIds: string[],
      deltaDeg: number,
      pivot: { x: number; y: number }
    ) => {
      powerDuplicateDeltaRef.current = {
        dx: 0,
        dy: 0,
        dRotation: deltaDeg,
        scaleX: 1,
        scaleY: 1,
        pivot,
      };
      powerDuplicateSeedRef.current = { ids: newIds, baseObjects: nextObjects };
      commitObjects(nextObjects, newIds, 'Salin & Putar');
      appendMacroStep('transform', `Salin & Putar ${round2(deltaDeg)}°`, {
        rotateDeg: deltaDeg,
        pivot,
        copy: true,
      });
      setNoticeBanner(`Salin & putar ${round2(deltaDeg)}° diterapkan — tekan Ctrl+D untuk mengulang pola melingkar.`);
    },
    [commitObjects, appendMacroStep]
  );

  const handleCommitMoveCopy = useCallback(
    (nextObjects: VectorObject[], newIds: string[], dx: number, dy: number) => {
      powerDuplicateDeltaRef.current = {
        dx,
        dy,
        dRotation: 0,
        scaleX: 1,
        scaleY: 1,
      };
      powerDuplicateSeedRef.current = { ids: newIds, baseObjects: nextObjects };
      commitObjects(nextObjects, newIds, 'Duplikat Geser (Alt+Drag)');
      appendMacroStep('duplicate', 'Duplikat Geser (Alt+Drag)', { dx, dy });
    },
    [commitObjects, appendMacroStep]
  );

  const handleApplyRotateModal = useCallback(
    (angleDeg: number, pivot: { x: number; y: number }, copy: boolean) => {
      const base = rotatePreviewBaseObjectsRef.current ?? docRef.current.objects;
      const curSelected = selectedIdsRef.current;
      const curLayers = docRef.current.layers;
      rotatePreviewBaseObjectsRef.current = null;
      setRotateModalOpen(false);

      if (curSelected.length === 0) return;

      if (copy) {
        const clones: VectorObject[] = [];
        const newIds: string[] = [];
        for (const o of base) {
          if (curSelected.includes(o.id) && !isObjectEffectivelyLocked(o, curLayers)) {
            const id = uid('rotcopy');
            newIds.push(id);
            const rotated = rotateObjectAroundPivot(o, angleDeg, pivot.x, pivot.y);
            clones.push({
              ...rotated,
              id,
              name: `${o.name} Salinan`,
              groupId: null,
            });
          }
        }
        if (clones.length > 0) {
          handleCommitRotateCopy([...base, ...clones], newIds, angleDeg, pivot);
        }
      } else {
        const rotated = rotateObjectsAroundPivot(
          base,
          curSelected,
          angleDeg,
          pivot,
          (o) => isObjectEffectivelyLocked(o, curLayers)
        );
        commitObjects(rotated, undefined, `Putar ${round2(angleDeg)}°`);
        appendMacroStep('transform', `Putar ${round2(angleDeg)}°`, {
          rotateDeg: angleDeg,
          pivot,
        });
        setNoticeBanner(`Objek diputar ${round2(angleDeg)}° mengelilingi pivot.`);
      }
    },
    [commitObjects, handleCommitRotateCopy, appendMacroStep]
  );

  const executeTransformDialogPayload = useCallback(
    (
      base: VectorObject[],
      targetIds: string[],
      payload: TransformDialogPayload,
      pivot: { x: number; y: number },
      copy: boolean
    ) => {
      const isLocked = (o: VectorObject) => isObjectEffectivelyLocked(o, docRef.current.layers);
      if (payload.kind === 'move') {
        return applyMoveTransformDialog(base, targetIds, { dx: payload.dx, dy: payload.dy, copy }, isLocked);
      }
      if (payload.kind === 'scale') {
        return applyScaleTransformDialog(
          base,
          targetIds,
          {
            uniform: payload.uniform,
            uniformPct: payload.uniformPct,
            scaleXPct: payload.scaleXPct,
            scaleYPct: payload.scaleYPct,
            scaleStrokesAndEffects: payload.scaleStrokesAndEffects,
            pivot,
            copy,
          },
          isLocked
        );
      }
      if (payload.kind === 'reflect') {
        return applyReflectTransformDialog(
          base,
          targetIds,
          { axis: payload.axis, angleDeg: payload.angleDeg, pivot, copy },
          isLocked
        );
      }
      return applyShearTransformDialog(
        base,
        targetIds,
        {
          shearAngleDeg: payload.shearAngleDeg,
          axis: payload.axis,
          axisAngleDeg: payload.axisAngleDeg,
          pivot,
          copy,
        },
        isLocked
      );
    },
    []
  );

  const handleOpenTransformDialog = useCallback(
    (kind: TransformDialogKind, explicitPivot?: { x: number; y: number }) => {
      const curSelected = selectedIdsRef.current;
      const curObjects = docRef.current.objects;
      if (curSelected.length === 0) {
        setNoticeBanner('Pilih minimal satu objek terlebih dahulu untuk transformasi presisi.');
        return;
      }
      const center = computeSelectionRotateCenter(curObjects, curSelected) ?? { x: 0, y: 0 };
      const piv = explicitPivot ?? rotatePivot ?? center;
      transformPreviewBaseObjectsRef.current = curObjects;
      setTransformDialogPivot(piv);
      setTransformDialogKind(kind);
    },
    [computeSelectionRotateCenter, rotatePivot]
  );

  const handlePreviewTransformDialog = useCallback(
    (payload: TransformDialogPayload | null) => {
      const base = transformPreviewBaseObjectsRef.current;
      if (!base) return;
      if (!payload) {
        previewObjects(base);
        return;
      }
      const curSelected = selectedIdsRef.current;
      const piv = transformDialogPivot ?? computeSelectionRotateCenter(base, curSelected) ?? { x: 0, y: 0 };
      const res = executeTransformDialogPayload(base, curSelected, payload, piv, false);
      previewObjects(res.objects);
    },
    [computeSelectionRotateCenter, executeTransformDialogPayload, previewObjects, transformDialogPivot]
  );

  const handleApplyTransformDialog = useCallback(
    (payload: TransformDialogPayload, copy: boolean) => {
      const base = transformPreviewBaseObjectsRef.current ?? docRef.current.objects;
      const curSelected = selectedIdsRef.current;
      const piv = transformDialogPivot ?? computeSelectionRotateCenter(base, curSelected) ?? { x: 0, y: 0 };
      transformPreviewBaseObjectsRef.current = null;
      setTransformDialogKind(null);
      if (curSelected.length === 0) return;

      const res = executeTransformDialogPayload(base, curSelected, payload, piv, copy);
      const actionLabel =
        payload.kind === 'move'
          ? copy ? 'Salin & Geser (Move)' : 'Move (Geser Presisi)'
          : payload.kind === 'scale'
          ? copy ? 'Salin & Skala (Scale)' : 'Scale (Skala Presisi)'
          : payload.kind === 'reflect'
          ? copy ? 'Salin & Cermin (Reflect)' : 'Reflect (Cermin)'
          : copy ? 'Salin & Shear' : 'Shear (Miringkan)';

      if (copy && res.selectedIds.length > 0) {
        if (payload.kind === 'move') {
          powerDuplicateDeltaRef.current = { dx: payload.dx, dy: payload.dy, dRotation: 0, scaleX: 1, scaleY: 1 };
        } else if (payload.kind === 'scale') {
          const sx = Math.max(0.05, (payload.uniform ? payload.uniformPct : payload.scaleXPct) / 100);
          const sy = Math.max(0.05, (payload.uniform ? payload.uniformPct : payload.scaleYPct) / 100);
          powerDuplicateDeltaRef.current = { dx: 0, dy: 0, dRotation: 0, scaleX: sx, scaleY: sy };
        } else {
          powerDuplicateDeltaRef.current = null;
        }
        if (powerDuplicateDeltaRef.current) {
          powerDuplicateSeedRef.current = { ids: res.selectedIds, baseObjects: res.objects };
        }
      }

      commitObjects(res.objects, copy ? res.selectedIds : undefined, actionLabel);
      appendMacroStep('transform', actionLabel, { ...payload, copy, pivot: piv });
      setNoticeBanner(
        copy && powerDuplicateDeltaRef.current
          ? `${actionLabel} diterapkan — tekan Ctrl+D untuk mengulang (Power Duplicate).`
          : `${actionLabel} diterapkan.`
      );
    },
    [appendMacroStep, commitObjects, computeSelectionRotateCenter, executeTransformDialogPayload, transformDialogPivot]
  );

  const handleApplyColorPicker = useCallback(
    (hex: string, target: 'fill' | 'stroke') => {
      if (target === 'fill') {
        setActiveFill(hex);
      } else {
        setActiveStroke(hex);
      }
      if (selectedIds.length > 0) {
        commitObjects(
          doc.objects.map((o) => {
            if (!selectedIds.includes(o.id)) return o;
            if (target === 'fill') {
              return { ...o, fill: hex, fillSwatchId: null, gradient: null, patternId: null };
            }
            return { ...o, stroke: hex, strokeSwatchId: null, strokeWidth: Math.max(1, o.strokeWidth) };
          }),
          undefined,
          target === 'fill' ? 'Color Picker (Fill)' : 'Color Picker (Stroke)'
        );
        appendMacroStep(
          'style',
          target === 'fill' ? `Fill ${hex}` : `Stroke ${hex}`,
          target === 'fill' ? { fill: hex } : { stroke: hex }
        );
      }
      setColorPickerTarget(null);
    },
    [selectedIds, doc.objects, commitObjects, appendMacroStep]
  );

  useEffect(() => {
    setRotatePivot(null);
  }, [selectedIds]);

  useEffect(() => {
    if (!['rotate', 'reflect', 'scaleTool', 'shear'].includes(activeTool) && !rotateModalOpen && !transformDialogKind) {
      setRotatePivot(null);
    }
  }, [activeTool, rotateModalOpen, transformDialogKind]);

  const handleGenerateContour = useCallback(
    (direction: 'outward' | 'inward', steps: number, offsetPx: number, endFillColor?: string | null) => {
      const targets = doc.objects.filter(
        (o) => selectedIds.includes(o.id) && o.type !== 'text' && o.type !== 'image' && o.type !== 'symbol'
      );
      if (targets.length === 0) return;
      const created: VectorObject[] = [];
      for (const t of targets) {
        created.push(
          ...generateContourSeries(t, {
            direction,
            steps,
            offsetPx,
            endFillColor: endFillColor ?? null,
          })
        );
      }
      if (created.length > 0) {
        const nextObjects =
          direction === 'outward' ? [...created, ...doc.objects] : [...doc.objects, ...created];
        commitObjects(nextObjects, created.map((c) => c.id), 'Buat Kontur Konsentris');
        setNoticeBanner(`${created.length} lapis kontur konsentris dibuat.`);
      }
    },
    [doc.objects, selectedIds, commitObjects]
  );

  const handleFlipSelected = useCallback(
    (axis: 'horizontal' | 'vertical') => {
      if (selectedIds.length === 0) return;
      commitObjects(flipObjects(doc.objects, selectedIds, axis), undefined, `Balik ${axis}`);
      appendMacroStep('transform', `Balik ${axis}`, { flip: axis });
    },
    [doc.objects, selectedIds, commitObjects, appendMacroStep]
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

  const handleExpandAppearance = useCallback(async () => {
    const curSelected = selectedIdsRef.current;
    if (curSelected.length === 0) return;
    await ensureOpenTypeFontsLoadedForObjects(docRef.current.objects, curSelected);
    const latestObjects = docRef.current.objects;
    const latestSelected = selectedIdsRef.current;
    const res = expandSelectionObjects(latestObjects, latestSelected, {
      symbols: docSymbols,
      patterns: docPatterns,
    });
    if (res.objects !== latestObjects) {
      commitObjects(res.objects, res.newSelectedIds, 'Expand / Create Outlines');
      setNoticeBanner(res.summary || 'Objek diekspansi menjadi path vektor independen.');
    }
  }, [docSymbols, docPatterns, commitObjects]);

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
          stroke: o.stroke ?? activeStroke ?? ILLUSTRATOR_DEFAULT_STROKE,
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
          stroke: o.stroke ?? activeStroke ?? ILLUSTRATOR_DEFAULT_STROKE,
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
    async (
      preset: WarpPresetId,
      bend: number,
      hDistort: number,
      vDistort: number,
      orientation: 'horizontal' | 'vertical' = 'horizontal'
    ) => {
      const curSelected = selectedIdsRef.current;
      const curObjects = docRef.current.objects;
      const hasWrappable = curObjects.some(
        (o) => curSelected.includes(o.id) && o.type !== 'image' && o.type !== 'symbol'
      );
      if (!hasWrappable) return;
      if (curObjects.some((o) => curSelected.includes(o.id) && o.type === 'text')) {
        await ensureOpenTypeFontsLoadedForObjects(curObjects, curSelected);
      }
      const latestObjects = docRef.current.objects;
      const latestSelected = selectedIdsRef.current;
      const res = applyEnvelopeWarpToObjects(
        latestObjects,
        latestSelected,
        { preset, orientation, bend, hDistort, vDistort },
        convertTextToOutlines
      );
      commitObjects(res.objects, res.newSelectedIds, `Warp (${preset})`);
      setLastEffectSpec({ kind: 'warp', label: `Warp (${preset})`, preset });
    },
    [commitObjects]
  );

  const handleOpenWarpDialog = useCallback(
    async (preset: WarpPresetId = 'arc') => {
      const curSelected = selectedIdsRef.current;
      const curObjects = docRef.current.objects;
      const targets = curObjects.filter(
        (o) => curSelected.includes(o.id) && o.type !== 'image' && o.type !== 'symbol'
      );
      if (targets.length === 0) {
        setNoticeBanner('Pilih minimal 1 teks, bentuk, atau path terlebih dahulu untuk Effect → Warp.');
        return;
      }
      if (targets.some((o) => o.type === 'text')) {
        await ensureOpenTypeFontsLoadedForObjects(curObjects, curSelected);
      }
      const latestObjects = docRef.current.objects;
      const latestSelected = selectedIdsRef.current;
      warpBaseObjectsRef.current = latestObjects;
      warpBaseSelectedIdsRef.current = latestSelected;
      const firstWarped = latestObjects.find(
        (o) => latestSelected.includes(o.id) && o.envelope?.mode === 'warp'
      )?.envelope;
      setWarpModalState({
        open: true,
        initialValues: {
          preset,
          orientation: firstWarped?.orientation ?? 'horizontal',
          bend: firstWarped?.bend ?? 50,
          hDistort: firstWarped?.hDistort ?? 0,
          vDistort: firstWarped?.vDistort ?? 0,
        },
      });
    },
    []
  );

  const handlePreviewEnvelopeWarp = useCallback(
    (values: WarpDialogValues | null) => {
      const baseObjects = warpBaseObjectsRef.current;
      if (!baseObjects) return;
      if (!values) {
        previewObjects(baseObjects);
        return;
      }
      const res = applyEnvelopeWarpToObjects(
        baseObjects,
        warpBaseSelectedIdsRef.current,
        {
          preset: values.preset,
          orientation: values.orientation,
          bend: values.bend,
          hDistort: values.hDistort,
          vDistort: values.vDistort,
        },
        convertTextToOutlines
      );
      previewObjects(res.objects);
    },
    [previewObjects]
  );

  const handleApplyWarpDialog = useCallback(
    (values: WarpDialogValues) => {
      const baseObjects = warpBaseObjectsRef.current ?? docRef.current.objects;
      const baseSelected = warpBaseObjectsRef.current
        ? warpBaseSelectedIdsRef.current
        : selectedIdsRef.current;
      const res = applyEnvelopeWarpToObjects(
        baseObjects,
        baseSelected,
        {
          preset: values.preset,
          orientation: values.orientation,
          bend: values.bend,
          hDistort: values.hDistort,
          vDistort: values.vDistort,
        },
        convertTextToOutlines
      );
      warpBaseObjectsRef.current = null;
      warpBaseSelectedIdsRef.current = [];
      setWarpModalState(null);
      commitObjects(res.objects, res.newSelectedIds, `Warp (${values.preset})`);
      setLastEffectSpec({ kind: 'warp', label: `Warp (${values.preset})`, preset: values.preset });
      setNoticeBanner(`Effect → Warp (${values.preset}) diterapkan.`);
    },
    [commitObjects]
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
      doc.objects.map((o) => (selectedIds.includes(o.id) ? expandEnvelopeObject(o) : o)),
      undefined,
      'Expand Envelope'
    );
    setNoticeBanner('Envelope diekspansi menjadi path vektor permanen.');
  }, [doc.objects, selectedIds, commitObjects]);

  const handleReleaseEnvelope = useCallback(() => {
    if (!doc.objects.some((o) => selectedIds.includes(o.id) && Boolean(o.envelope))) return;
    const res = releaseEnvelopeObjects(doc.objects, selectedIds);
    commitObjects(res.objects, res.newSelectedIds, 'Release Envelope');
    setNoticeBanner('Envelope dilepas dan objek asli dikembalikan.');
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

  const handleMutateGradientMesh = useCallback(
    (action: 'addRow' | 'removeRow' | 'addCol' | 'removeCol') => {
      const fn =
        action === 'addRow'
          ? addMeshRow
          : action === 'removeRow'
          ? removeMeshRow
          : action === 'addCol'
          ? addMeshCol
          : removeMeshCol;
      const next = doc.objects.map((o) =>
        selectedIds.includes(o.id) && o.gradientMesh ? fn(o) : o
      );
      commitObjects(next);
      setSelectedMeshNodeId('mn_0_0');
    },
    [doc.objects, selectedIds, commitObjects]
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
      const nextList = docArtboards.map((item) =>
        item.id === activeArtboardId ? { ...item, ...ab } : item
      );
      commitDocumentSnapshot(
        { artboard: ab, artboards: nextList },
        'Ubah Artboard'
      );
    },
    [activeArtboardId, docArtboards, commitDocumentSnapshot]
  );

  const handleUpdateArtboards = useCallback(
    (nextList: ArtboardItem[], nextActiveId?: string, label = 'Edit Artboard') => {
      const targetId = nextActiveId ?? activeArtboardId;
      const activeAb = nextList.find((ab) => ab.id === targetId) ?? nextList[0];
      commitDocumentSnapshot(
        {
          artboards: nextList,
          activeArtboardId: activeAb?.id ?? doc.activeArtboardId,
          artboard: activeAb
            ? {
                name: activeAb.name,
                width: activeAb.width,
                height: activeAb.height,
                background: activeAb.background,
              }
            : doc.artboard,
        },
        label
      );
    },
    [activeArtboardId, doc.activeArtboardId, doc.artboard, commitDocumentSnapshot]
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
    handleUpdateArtboards([...docArtboards, newAb], newAb.id, `Tambah ${newAb.name}`);
    setNoticeBanner(`${newAb.name} ditambahkan ke pasteboard.`);
  }, [docArtboards, activeArtboardItem, handleUpdateArtboards]);

  const handleDeleteArtboard = useCallback(
    (id: string) => {
      if (docArtboards.length <= 1) return;
      const remaining = docArtboards.filter((ab) => ab.id !== id);
      const nextActive = id === activeArtboardId ? remaining[0].id : activeArtboardId;
      handleUpdateArtboards(remaining, nextActive, 'Hapus Artboard');
    },
    [docArtboards, activeArtboardId, handleUpdateArtboards]
  );

  const handleSendEditableMockupToCanvas = useCallback(
    (payload: {
      slots: CititexOrderSlot[];
      templatesById: Record<string, MockupTemplateItem>;
      includeProofCards: boolean;
      createArtboard?: boolean;
      mockupOnly?: boolean;
      placeAtPointer?: boolean;
    }) => {
      const {
        slots: orderSlots,
        templatesById,
        includeProofCards,
        createArtboard = true,
        mockupOnly = false,
        placeAtPointer = !createArtboard,
      } = payload;
      if (orderSlots.length === 0) return;

      const sourceObjectsBySlotId: Record<string, VectorObject[]> = {};
      if (!mockupOnly) {
        for (const slot of orderSlots) {
          const targetAb =
            docArtboards.find((a) => a.id === slot.sourceArtboardId) ?? activeArtboardItem;
          const useSelection = slot.sourceMode === 'selection' && slot.sourceObjectIds.length > 0;
          const selectedSet = new Set(slot.sourceObjectIds);
          const candidates = doc.objects.filter((o) => {
            if (!o.visible || o.isClipMask) return false;
            if (useSelection) return selectedSet.has(o.id);
            const b = getObjectBounds(o);
            return (
              b.x + b.width >= targetAb.x - 1 &&
              b.x <= targetAb.x + targetAb.width + 1 &&
              b.y + b.height >= targetAb.y - 1 &&
              b.y <= targetAb.y + targetAb.height + 1
            );
          });
          sourceObjectsBySlotId[slot.id] =
            candidates.length > 0
              ? candidates
              : doc.objects.filter((o) => o.visible && !o.isClipMask);
        }
      }

      const pointerOrigin = lastCanvasPointerRef.current ?? {
        x: Math.round(activeArtboardItem.x + activeArtboardItem.width / 2 - 170),
        y: Math.round(activeArtboardItem.y + activeArtboardItem.height / 2 - 190),
      };
      const rightMost = docArtboards.reduce((acc, ab) => Math.max(acc, ab.x + ab.width), 0);
      const origin = placeAtPointer
        ? { x: Math.round(pointerOrigin.x), y: Math.round(pointerOrigin.y) }
        : { x: rightMost + 80, y: activeArtboardItem.y };

      const built = buildEditableCanvasMockupObjects({
        slots: orderSlots,
        templatesById,
        sourceObjectsBySlotId,
        origin,
        layerId: activeLayerId,
        includeProofCards: mockupOnly ? false : includeProofCards,
        mockupOnly,
        includeTitleLabels: !mockupOnly && createArtboard,
        columnsPerRow: orderSlots.length > 5 ? 5 : undefined,
        padding: createArtboard ? 36 : 0,
      });

      if (!createArtboard) {
        commitDocumentSnapshot(
          {
            objects: [...doc.objects, ...built.objects],
            groups: [...(doc.groups ?? []), ...built.groups],
          },
          `Kirim ${orderSlots.length} Mockup${mockupOnly ? ' Saja' : ''} ke Titik Pointer`
        );
        if (built.insertedIds.length > 0) {
          setSelectedIds(built.insertedIds);
        }
        setIsolatedGroupId(null);
        setCititexMockupOpen(false);
        setNoticeBanner(
          `${orderSlots.length} mockup ${mockupOnly ? '(mockup saja) ' : ''}ditempatkan tanpa artboard di titik pointer (${origin.x}, ${origin.y}).`
        );
        return;
      }

      const newAb: ArtboardItem = {
        id: uid('ab'),
        name: `Mockup Jejer (${orderSlots.length} Sisi)`,
        x: origin.x,
        y: origin.y,
        width: built.artboardWidth,
        height: built.artboardHeight,
        background: '#F3F4F6',
      };

      commitDocumentSnapshot(
        {
          objects: [...doc.objects, ...built.objects],
          groups: [...(doc.groups ?? []), ...built.groups],
          artboards: [...docArtboards, newAb],
          activeArtboardId: newAb.id,
          artboard: {
            name: newAb.name,
            width: newAb.width,
            height: newAb.height,
            background: newAb.background,
          },
        },
        `Kirim Mockup Jejer (${orderSlots.length} Sisi)`
      );

      const firstGroupId = built.artworkGroupIds[0];
      const firstGroupIds = firstGroupId
        ? built.objects.filter((o) => o.groupId === firstGroupId).map((o) => o.id)
        : [];
      if (firstGroupIds.length > 0) {
        setSelectedIds(firstGroupIds);
      } else if (built.insertedIds.length > 0) {
        setSelectedIds(built.insertedIds);
      }
      setIsolatedGroupId(null);
      fitArtboard(newAb);
      setCititexMockupOpen(false);
      setNoticeBanner(
        `Mockup jejer ${orderSlots.length} sisi dikirim ke "${newAb.name}" — bebas digeser, diskala, & diedit di kanvas.`
      );
    },
    [
      activeArtboardItem,
      activeLayerId,
      commitDocumentSnapshot,
      doc.groups,
      doc.objects,
      docArtboards,
      fitArtboard,
    ]
  );

  const handleAddGuide = useCallback(
    (orientation: 'horizontal' | 'vertical', pos: number) => {
      updateActiveDoc((d) => ({ ...d, showGuides: true }));
      commitDocumentSnapshot(
        { guides: [...(doc.guides ?? []), { id: uid('guide'), orientation, pos }] },
        'Tambah Guide'
      );
    },
    [doc.guides, updateActiveDoc, commitDocumentSnapshot]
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
      commitDocumentSnapshot(
        { guides: (doc.guides ?? []).filter((g) => g.id !== id) },
        'Hapus Guide'
      );
    },
    [doc.guides, commitDocumentSnapshot]
  );

  const handleCopySelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const copied = doc.objects.filter((o) => selectedIds.includes(o.id));
    if (copied.length === 0) return;
    setClipboard(copied);
    setNoticeBanner(`${copied.length} objek disalin (Copy) ke clipboard.`);
  }, [doc.objects, selectedIds]);

  const handleCutSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const copied = doc.objects.filter((o) => selectedIds.includes(o.id));
    if (copied.length === 0) return;
    setClipboard(copied);
    commitObjects(
      doc.objects.filter((o) => !selectedIds.includes(o.id)),
      [],
      'Potong Objek (Cut)'
    );
    setNoticeBanner(`${copied.length} objek dipotong (Cut) — tekan Ctrl+Shift+V untuk Paste in Place.`);
  }, [doc.objects, selectedIds, commitObjects]);

  const handlePaste = useCallback(
    (mode: PasteTargetMode | boolean = 'normal') => {
      if (clipboard.length === 0) return;
      const resolvedMode: PasteTargetMode =
        typeof mode === 'boolean' ? (mode ? 'place' : 'normal') : mode;
      const res = pasteObjectsAtTarget(
        doc.objects,
        clipboard,
        resolvedMode,
        activeLayerId,
        selectedIds,
        doc.layers.map((l) => l.id)
      );
      if (res.newIds.length > 0) {
        const label =
          resolvedMode === 'front'
            ? 'Paste in Front'
            : resolvedMode === 'back'
            ? 'Paste in Back'
            : resolvedMode === 'place'
            ? 'Paste in Place'
            : 'Tempel Objek';
        commitObjects(res.objects, res.newIds, label);
        if (resolvedMode === 'place') {
          setNoticeBanner(`Paste in Place: ${res.newIds.length} objek ditempel di posisi asal.`);
        }
      }
    },
    [clipboard, activeLayerId, doc.objects, doc.layers, selectedIds, commitObjects]
  );

  const handleSelectAll = useCallback(() => {
    const groups = doc.groups ?? [];
    const selectable = doc.objects.filter(
      (o) =>
        isObjectEffectivelyVisible(o, doc.layers, groups) &&
        !isObjectEffectivelyLocked(o, doc.layers, groups)
    );
    setSelectedIds(selectable.map((o) => o.id));
  }, [doc.objects, doc.layers, doc.groups]);

  const handleLockSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    commitObjects(
      doc.objects.map((o) => (selectedIds.includes(o.id) ? { ...o, locked: true } : o)),
      []
    );
  }, [doc.objects, selectedIds, commitObjects]);

  const handleUnlockAll = useCallback(() => {
    commitObjects(doc.objects.map((o) => ({ ...o, locked: false })), undefined, 'Unlock All');
  }, [doc.objects, commitObjects]);

  const handleHideSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    commitObjects(
      doc.objects.map((o) => (selectedIds.includes(o.id) ? { ...o, visible: false } : o)),
      [],
      'Hide Selection'
    );
  }, [doc.objects, selectedIds, commitObjects]);

  const handleShowAllHidden = useCallback(() => {
    commitObjects(
      doc.objects.map((o) => ({ ...o, visible: true })),
      undefined,
      'Show All'
    );
  }, [doc.objects, commitObjects]);

  const handleChangeTextCase = useCallback(
    (mode: 'upper' | 'lower' | 'title' | 'sentence') => {
      if (selectedIds.length === 0) return;
      const transform = (str: string) => {
        if (mode === 'upper') return str.toUpperCase();
        if (mode === 'lower') return str.toLowerCase();
        if (mode === 'title') {
          return str.replace(/\b\w+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
        }
        const trimmed = str.toLowerCase();
        return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
      };
      let changed = false;
      const next = doc.objects.map((o) => {
        if (!selectedIds.includes(o.id) || o.type !== 'text') return o;
        changed = true;
        return { ...o, text: transform(o.text) };
      });
      if (changed) {
        commitObjects(next, undefined, 'Change Case');
      }
    },
    [doc.objects, selectedIds, commitObjects]
  );

  const handleSetTextOrientation = useCallback(
    (vertical: boolean) => {
      const hasTextSel = doc.objects.some((o) => selectedIds.includes(o.id) && o.type === 'text');
      if (hasTextSel) {
        commitObjects(
          doc.objects.map((o) =>
            selectedIds.includes(o.id) && o.type === 'text' ? { ...o, verticalText: vertical } : o
          ),
          undefined,
          vertical ? 'Vertical Type' : 'Horizontal Type'
        );
      } else {
        setActiveTool(vertical ? 'verticalType' : 'text');
      }
    },
    [doc.objects, selectedIds, commitObjects]
  );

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
        ),
        undefined,
        'Hapus Titik Anchor'
      );
      setSelectedAnchor(null);
      setSelectedAnchors([]);
    },
    [doc.objects, commitObjects]
  );

  const handleRoundCornerAnchor = useCallback(
    (objectId: string, pointIdx: number, radius: number) => {
      commitObjects(
        doc.objects.map((o) =>
          o.id === objectId && o.type === 'path' ? roundCornerAtAnchor(o, pointIdx, radius) : o
        ),
        undefined,
        'Bulatkan Sudut Anchor'
      );
      setNoticeBanner(`Sudut anchor #${pointIdx + 1} dibulatkan (radius ${radius}px).`);
    },
    [doc.objects, commitObjects]
  );

  const handleToggleFloatingPanel = useCallback(
    (panel: FloatingPanelId) => {
      setFloatingPanelsState((prev) => toggleFloatingPanelState(prev, panel));
    },
    []
  );

  const handleReorderDocs = useCallback((fromId: string, toId: string) => {
    if (fromId === toId) return;
    setDocuments((prev) => {
      const fromIdx = prev.findIndex((d) => d.id === fromId);
      const toIdx = prev.findIndex((d) => d.id === toId);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    });
  }, []);

  const handleCopySelectionToDoc = useCallback(
    (targetDocId: string) => {
      const currentSelected = doc.objects.filter((o) => selectedIds.includes(o.id));
      if (currentSelected.length === 0 || targetDocId === doc.id) return;
      const targetDoc = documents.find((d) => d.id === targetDocId);
      if (!targetDoc) return;
      const targetLayerId = targetDoc.layers[0]?.id ?? 'layer_1';
      const clones = currentSelected.map((o) => ({
        ...structuredClone(o),
        id: uid('obj'),
        layerId: targetLayerId,
        groupId: undefined,
        clipGroupId: undefined,
      }));
      setDocuments((prev) =>
        prev.map((d) => (d.id === targetDocId ? { ...d, objects: [...d.objects, ...clones] } : d))
      );
      setActiveDocId(targetDocId);
      setSelectedIds(clones.map((c) => c.id));
      setActiveLayerId(targetLayerId);
      setNoticeBanner(`${clones.length} objek disalin ke tab "${targetDoc.title}".`);
    },
    [doc.objects, selectedIds, doc.id, documents]
  );

  const handleConvertSelectedAnchors = useCallback(
    (smooth: boolean) => {
      const targets =
        selectedAnchors.length > 0 ? selectedAnchors : selectedAnchor ? [selectedAnchor] : [];
      if (targets.length === 0) return;
      const byObj = new Map<string, Set<number>>();
      for (const t of targets) {
        if (!byObj.has(t.objectId)) byObj.set(t.objectId, new Set());
        byObj.get(t.objectId)!.add(t.pointIdx);
      }
      commitObjects(
        doc.objects.map((o) => {
          const idxSet = byObj.get(o.id);
          if (!idxSet || o.type !== 'path') return o;
          let cur = o;
          for (const idx of idxSet) {
            const pt = cur.points[idx];
            if (!pt) continue;
            if (Boolean(pt.smooth) !== smooth) {
              cur = toggleAnchorSmooth(cur, idx);
            }
          }
          return cur;
        }),
        undefined,
        smooth ? 'Ubah Anchor ke Halus (Smooth)' : 'Ubah Anchor ke Sudut (Corner)'
      );
    },
    [selectedAnchors, selectedAnchor, doc.objects, commitObjects]
  );

  const handleDeleteSelectedAnchors = useCallback(() => {
    const targets =
      selectedAnchors.length > 0 ? selectedAnchors : selectedAnchor ? [selectedAnchor] : [];
    if (targets.length === 0) return;
    const byObj = new Map<string, number[]>();
    for (const t of targets) {
      if (!byObj.has(t.objectId)) byObj.set(t.objectId, []);
      byObj.get(t.objectId)!.push(t.pointIdx);
    }
    commitObjects(
      doc.objects.map((o) => {
        const indices = byObj.get(o.id);
        if (!indices || o.type !== 'path') return o;
        let cur = o;
        for (const idx of [...indices].sort((a, b) => b - a)) {
          if (cur.points.length <= 2) break;
          cur = deleteAnchorPoint(cur, idx);
        }
        return cur;
      }),
      undefined,
      'Hapus Titik Anchor Terpilih'
    );
    setSelectedAnchor(null);
    setSelectedAnchors([]);
  }, [selectedAnchors, selectedAnchor, doc.objects, commitObjects]);

  const handleRoundSelectedAnchors = useCallback(
    (radius: number) => {
      const targets =
        selectedAnchors.length > 0 ? selectedAnchors : selectedAnchor ? [selectedAnchor] : [];
      if (targets.length === 0) return;
      handleRoundCornerAnchor(targets[0].objectId, targets[0].pointIdx, radius);
    },
    [selectedAnchors, selectedAnchor, handleRoundCornerAnchor]
  );

  const handleInsertGlyph = useCallback(
    (glyph: string) => {
      const selectedTextIds = doc.objects
        .filter((o) => selectedIds.includes(o.id) && o.type === 'text')
        .map((o) => o.id);
      if (selectedTextIds.length > 0) {
        commitObjects(
          doc.objects.map((o) =>
            selectedTextIds.includes(o.id) && o.type === 'text'
              ? { ...o, text: `${o.text}${glyph}` }
              : o
          ),
          selectedTextIds,
          `Sisipkan Glyph "${glyph}"`
        );
        setNoticeBanner(`Glyph "${glyph}" ditambahkan ke teks terpilih.`);
        return;
      }
      const newText: VectorObject = {
        id: uid('txt'),
        name: `Glyph ${glyph}`,
        type: 'text',
        x: round2(activeArtboardItem.x + activeArtboardItem.width / 2),
        y: round2(activeArtboardItem.y + activeArtboardItem.height / 2),
        text: glyph,
        fontSize: Math.max(24, activeFontSize),
        fontFamily: activeFontFamily,
        fontWeight: activeFontWeight,
        fontStyle: activeFontStyle,
        textAlign: 'center',
        fill: activeFill ?? '#111827',
        stroke: null,
        strokeWidth: 0,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId: activeLayerId,
      };
      commitObjects([...doc.objects, newText], [newText.id], `Sisipkan Glyph "${glyph}"`);
      setNoticeBanner(`Objek glyph "${glyph}" ditambahkan ke kanvas.`);
    },
    [
      doc.objects,
      selectedIds,
      commitObjects,
      activeArtboardItem,
      activeFontSize,
      activeFontFamily,
      activeFontWeight,
      activeFontStyle,
      activeFill,
      activeLayerId,
    ]
  );

  const handleInsertAiSvg = useCallback(
    (svgCode: string, title: string) => {
      const bytes = new TextEncoder().encode(svgCode);
      const parsed = parseVectorFile(bytes, `${title || 'ai-vector'}.svg`);
      const inserted = parsed.objects.map((o, idx) => ({
        ...o,
        id: uid('ai'),
        layerId: activeLayerId,
        name: o.name || `${title || 'AI Vektor'} ${idx + 1}`,
      }));
      if (inserted.length === 0) {
        setNoticeBanner('AI tidak mengembalikan objek vektor yang valid untuk disisipkan.');
        return;
      }
      commitObjects(
        [...doc.objects, ...inserted],
        inserted.map((o) => o.id),
        `AI Vector: ${title || 'Ilustrasi'}`
      );
      setNoticeBanner(`Berhasil menyisipkan ${inserted.length} objek vektor dari AI Vector Studio.`);
    },
    [activeLayerId, doc.objects, commitObjects]
  );

  const handleInsertSmartDesign = useCallback(
    (config: SmartDesignConfig) => {
      const center = {
        x: activeArtboardItem.x + activeArtboardItem.width / 2,
        y: activeArtboardItem.y + activeArtboardItem.height / 2,
      };
      const { objects: badgeObjs, group, diameterPx } = buildSmartCircularBadgeObjects(
        config,
        center,
        activeLayerId
      );
      if (badgeObjs.length === 0) {
        setNoticeBanner('Tidak ada elemen yang dapat dibuat. Isi minimal satu teks.');
        return;
      }
      commitDocumentSnapshot(
        {
          objects: [...doc.objects, ...badgeObjs],
          groups: [...(doc.groups ?? []), group],
        },
        `Tulisan Bulat: ${config.title || config.topText || 'Badge'}`,
        badgeObjs.map((o) => o.id)
      );
      setNoticeBanner(
        `Tulisan bulat "${config.title || config.topText || 'Badge'}" (Ø ${diameterPx} px, ${badgeObjs.length} elemen) siap diedit di kanvas.`
      );
    },
    [activeArtboardItem, activeLayerId, doc.objects, doc.groups, commitDocumentSnapshot]
  );

  const handleAiSuggestLayers = useCallback(async () => {
    const res = await fetch('/api/ai/suggest-layers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        layers: doc.layers.map((l) => {
          const objs = doc.objects.filter((o) => o.layerId === l.id);
          return {
            id: l.id,
            name: l.name,
            objectCount: objs.length,
            sampleNames: objs.slice(0, 8).map((o) => o.name),
          };
        }),
      }),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      suggestions?: Array<{ id: string; suggestedName: string }>;
      error?: string;
    };
    if (!res.ok || !Array.isArray(payload.suggestions)) {
      throw new Error(
        payload.error || `Gagal menamai layer dengan AI (HTTP ${res.status}).`
      );
    }
    const nameMap = new Map(payload.suggestions.map((s) => [s.id, s.suggestedName]));
    commitDocumentSnapshot(
      {
        layers: doc.layers.map((l) => ({
          ...l,
          name: nameMap.get(l.id)?.trim() || l.name,
        })),
      },
      'AI Penamaan Layer'
    );
    setNoticeBanner('Nama layer berhasil dirapikan secara semantik dengan AI.');
  }, [doc.layers, doc.objects, commitDocumentSnapshot]);

  const handleAddLayer = useCallback(() => {
    const nextLayer: VectorLayer = {
      id: uid('layer'),
      name: `Layer ${doc.layers.length + 1}`,
      color: LAYER_COLORS[doc.layers.length % LAYER_COLORS.length],
      visible: true,
      locked: false,
      parentId: null,
      expanded: true,
    };
    commitDocumentSnapshot({ layers: [...doc.layers, nextLayer] }, `Tambah ${nextLayer.name}`);
    setActiveLayerId(nextLayer.id);
  }, [doc.layers, commitDocumentSnapshot]);

  const handleAddSublayer = useCallback(
    (parentId: string) => {
      const { layers: nextLayers, newLayer } = createSublayerInList(doc.layers, parentId);
      commitDocumentSnapshot({ layers: nextLayers }, `Tambah ${newLayer.name}`);
      setActiveLayerId(newLayer.id);
    },
    [doc.layers, commitDocumentSnapshot]
  );

  const handleToggleLayerExpanded = useCallback(
    (id: string) => {
      updateActiveDoc((d) => ({
        ...d,
        layers: d.layers.map((l) => (l.id === id ? { ...l, expanded: l.expanded === false } : l)),
      }));
    },
    [updateActiveDoc]
  );

  const handleRenameLayer = useCallback(
    (id: string, name: string) => {
      commitDocumentSnapshot(
        { layers: doc.layers.map((l) => (l.id === id ? { ...l, name } : l)) },
        `Ubah Nama Layer: ${name}`
      );
    },
    [doc.layers, commitDocumentSnapshot]
  );

  const handleToggleLayerVisible = useCallback(
    (id: string) => {
      commitDocumentSnapshot(
        { layers: doc.layers.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l)) },
        'Visibilitas Layer'
      );
    },
    [doc.layers, commitDocumentSnapshot]
  );

  const handleToggleLayerLock = useCallback(
    (id: string) => {
      commitDocumentSnapshot(
        { layers: doc.layers.map((l) => (l.id === id ? { ...l, locked: !l.locked } : l)) },
        'Kunci Layer'
      );
    },
    [doc.layers, commitDocumentSnapshot]
  );

  const handleDeleteLayer = useCallback(
    (id: string) => {
      const removedIds = new Set(getDescendantLayerIds(doc.layers, id));
      const remaining = doc.layers.filter((l) => !removedIds.has(l.id));
      if (remaining.length === 0) return;
      const fallbackId = remaining[0].id;
      const remainingObjs = doc.objects.filter((o) => !removedIds.has(o.layerId));
      commitDocumentSnapshot(
        { layers: remaining, objects: remainingObjs },
        'Hapus Layer',
        selectedIds.filter((sid) => remainingObjs.some((o) => o.id === sid))
      );
      if (removedIds.has(activeLayerId)) setActiveLayerId(fallbackId);
    },
    [doc.layers, doc.objects, activeLayerId, selectedIds, commitDocumentSnapshot]
  );

  const handleResetWorkspace = useCallback(() => {
    const fresh = normalizeDocument(createStarterDocument());
    setDocuments([fresh]);
    setHistories({ [fresh.id]: createInitialHistory(fresh) });
    setActiveDocId(fresh.id);
    setSelectedIds([]);
    setSelectedAnchor(null);
    setSelectedAnchors([]);
    setIsolatedGroupId(null);
    setViewRotationDeg(0);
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
    setActiveFill(ILLUSTRATOR_DEFAULT_FILL);
    setActiveStroke(ILLUSTRATOR_DEFAULT_STROKE);
    setActiveStrokeWidth(ILLUSTRATOR_DEFAULT_STROKE_WIDTH);
    if (selectedIds.length > 0) {
      const next = applyDefaultColorsToObjects(doc.objects, selectedIds);
      if (next !== doc.objects) {
        commitObjects(next, undefined, 'Reset Warna Default (D)');
      }
    }
  }, [selectedIds, doc.objects, commitObjects]);

  const handleClearActiveColor = useCallback(() => {
    if (activeColorTarget === 'fill') {
      setActiveFill(null);
      if (selectedIds.length > 0 && activeTool !== 'livePaint') {
        commitObjects(
          doc.objects.map((o) =>
            selectedIds.includes(o.id) ? { ...o, fill: null, gradient: null } : o
          )
        );
        appendMacroStep('style', 'Hapus Fill (None)', { fill: null });
      }
    } else {
      setActiveStroke(null);
      if (selectedIds.length > 0) {
        commitObjects(
          doc.objects.map((o) =>
            selectedIds.includes(o.id) ? { ...o, stroke: null, strokeWidth: 0 } : o
          )
        );
        appendMacroStep('style', 'Hapus Stroke (None)', { stroke: null, strokeWidth: 0 });
      }
    }
  }, [activeColorTarget, activeTool, selectedIds, doc.objects, commitObjects, appendMacroStep]);

  const handleApplySolidColor = useCallback(() => {
    if (activeColorTarget === 'fill') {
      const nextHex = activeFill ?? '#2680EB';
      setActiveFill(nextHex);
      if (selectedIds.length > 0 && activeTool !== 'livePaint') {
        commitObjects(
          doc.objects.map((o) =>
            selectedIds.includes(o.id) ? { ...o, fill: nextHex, gradient: null, patternId: null } : o
          ),
          undefined,
          'Terapkan Warna Fill Solid'
        );
        appendMacroStep('style', `Fill ${nextHex}`, { fill: nextHex });
      }
    } else {
      const nextHex = activeStroke ?? '#111111';
      setActiveStroke(nextHex);
      if (selectedIds.length > 0) {
        commitObjects(
          doc.objects.map((o) =>
            selectedIds.includes(o.id)
              ? { ...o, stroke: nextHex, strokeWidth: Math.max(1, o.strokeWidth) }
              : o
          ),
          undefined,
          'Terapkan Warna Stroke Solid'
        );
        appendMacroStep('style', `Stroke ${nextHex}`, { stroke: nextHex });
      }
    }
  }, [activeColorTarget, activeFill, activeStroke, activeTool, selectedIds, doc.objects, commitObjects, appendMacroStep]);

  const handleToolRailColorChange = useCallback(
    (hex: string | null, target: 'fill' | 'stroke') => {
      setActiveColorTarget(target);
      if (target === 'fill') {
        setActiveFill(hex);
        if (selectedIds.length > 0 && activeTool !== 'livePaint') {
          commitObjects(
            doc.objects.map((o) =>
              selectedIds.includes(o.id)
                ? { ...o, fill: hex, fillSwatchId: null, gradient: null, patternId: null }
                : o
            ),
            undefined,
            hex ? `Toolbar Fill (${hex})` : 'Hapus Fill (None)'
          );
          appendMacroStep('style', hex ? `Fill ${hex}` : 'Hapus Fill', { fill: hex });
        }
      } else {
        setActiveStroke(hex);
        if (selectedIds.length > 0) {
          commitObjects(
            doc.objects.map((o) =>
              selectedIds.includes(o.id)
                ? {
                    ...o,
                    stroke: hex,
                    strokeSwatchId: null,
                    strokeWidth: hex ? Math.max(1, o.strokeWidth) : 0,
                  }
                : o
            ),
            undefined,
            hex ? `Toolbar Stroke (${hex})` : 'Hapus Stroke (None)'
          );
          appendMacroStep(
            'style',
            hex ? `Stroke ${hex}` : 'Hapus Stroke',
            hex ? { stroke: hex } : { stroke: null, strokeWidth: 0 }
          );
        }
      }
    },
    [activeTool, selectedIds, doc.objects, commitObjects, appendMacroStep]
  );

  const handleApplyGradientColor = useCallback(() => {
    const startHex = activeFill ?? '#FFFFFF';
    const grad = {
      type: 'linear' as const,
      angle: 135,
      stops: [
        { offset: 0, color: startHex },
        { offset: 100, color: '#1E293B' },
      ],
    };
    if (selectedIds.length > 0 && activeTool !== 'livePaint') {
      commitObjects(
        doc.objects.map((o) =>
          selectedIds.includes(o.id)
            ? { ...o, fill: startHex, gradient: grad, patternId: null }
            : o
        ),
        undefined,
        'Terapkan Gradien Linear'
      );
      appendMacroStep('style', 'Gradien Linear', { fill: startHex, gradient: grad });
    }
  }, [activeFill, activeTool, selectedIds, doc.objects, commitObjects, appendMacroStep]);

  const handleToggleDrawMode = useCallback(() => {
    const selObjs = docRef.current.objects.filter((o) => selectedIdsRef.current.includes(o.id));
    const eligibleTarget =
      selObjs.length === 1 &&
      selObjs[0].type !== 'text' &&
      selObjs[0].type !== 'image' &&
      selObjs[0].type !== 'symbol'
        ? selObjs[0]
        : null;

    setDrawMode((prev) => {
      if (prev === 'normal') {
        setDrawInsideTargetId(null);
        setNoticeBanner('Mode Menggambar: Draw Behind aktif (objek baru ditempatkan di belakang).');
        return 'behind';
      }
      if (prev === 'behind') {
        if (eligibleTarget) {
          setDrawInsideTargetId(eligibleTarget.id);
          setNoticeBanner(`Mode Menggambar: Draw Inside aktif di dalam "${eligibleTarget.name}" (Esc / Shift+D untuk keluar).`);
          return 'inside';
        }
        setDrawInsideTargetId(null);
        setNoticeBanner('Mode Menggambar: Draw Normal aktif.');
        return 'normal';
      }
      setDrawInsideTargetId(null);
      setNoticeBanner('Mode Menggambar: Draw Normal aktif.');
      return 'normal';
    });
  }, []);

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
        appendMacroStep(
          'style',
          targetFill ? `Fill ${hex}` : `Stroke ${hex}`,
          targetFill ? { fill: hex } : { stroke: hex }
        );
      }
    },
    [activeColorTarget, activeTool, selectedIds, doc.objects, commitObjects, appendMacroStep]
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
        appendMacroStep(
          'style',
          targetFill ? `Fill ${sw.hex}` : `Stroke ${sw.hex}`,
          targetFill ? { fill: sw.hex } : { stroke: sw.hex }
        );
      }
    },
    [activeColorTarget, activeTool, selectedIds, doc.objects, commitObjects, appendMacroStep]
  );

  const handleAddColorSwatch = useCallback(
    (sw: ColorSwatch) => {
      commitDocumentSnapshot(
        { swatches: [...(doc.swatches ?? DEFAULT_SWATCHES), sw] },
        `Tambah Swatch: ${sw.name}`
      );
      setNoticeBanner(`Swatch "${sw.name}" (${sw.type.toUpperCase()}) ditambahkan.`);
    },
    [doc.swatches, commitDocumentSnapshot]
  );

  const handleUpdateColorSwatch = useCallback(
    (updated: ColorSwatch) => {
      const nextDoc = updateSwatchInDocument(doc, updated);
      commitDocumentSnapshot(
        { swatches: nextDoc.swatches, objects: nextDoc.objects },
        `Ubah Swatch: ${updated.name}`
      );
    },
    [doc, commitDocumentSnapshot]
  );

  const handleDeleteColorSwatch = useCallback(
    (swatchId: string) => {
      commitDocumentSnapshot(
        { swatches: (doc.swatches ?? DEFAULT_SWATCHES).filter((s) => s.id !== swatchId) },
        'Hapus Swatch'
      );
    },
    [doc.swatches, commitDocumentSnapshot]
  );

  const handleImportPaletteSwatches = useCallback(
    (imported: ColorSwatch[]) => {
      const existing = doc.swatches ?? DEFAULT_SWATCHES;
      commitDocumentSnapshot(
        { swatches: [...existing, ...imported] },
        `Impor ${imported.length} Swatch`
      );
      setNoticeBanner(`${imported.length} swatch warna diimpor ke pustaka dokumen.`);
    },
    [doc.swatches, commitDocumentSnapshot]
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

  const handleOutlineAllTexts = useCallback(async () => {
    const initialTexts = docRef.current.objects.filter((o) => o.type === 'text');
    if (initialTexts.length === 0) return;
    await ensureOpenTypeFontsLoadedForObjects(docRef.current.objects);
    const latestObjects = docRef.current.objects;
    const textCount = latestObjects.filter((o) => o.type === 'text').length;
    if (textCount === 0) return;
    const next = latestObjects.flatMap((o) =>
      o.type === 'text' ? convertTextToOutlines(o, latestObjects) : [o]
    );
    commitObjects(next, [], 'Outline Semua Teks');
    setNoticeBanner(`${textCount} objek teks di-outline untuk kesiapan cetak.`);
  }, [commitObjects]);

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

  const handleApplyCutContour = useCallback(
    (opts: CutContourOptions) => {
      const res = createCutContourFromSelection(doc.objects, selectedIds, doc.layers, opts);
      if (res.layers !== doc.layers) {
        updateActiveDoc((d) => ({ ...d, layers: res.layers }));
      }
      if (res.contourIds.length > 0) {
        commitObjects(res.objects, res.contourIds);
      }
      setNoticeBanner(res.message);
    },
    [doc.objects, doc.layers, selectedIds, updateActiveDoc, commitObjects]
  );

  const handleApplyStepAndRepeat = useCallback(
    (opts: StepAndRepeatOptions) => {
      const res = applyStepAndRepeat(doc.objects, selectedIds, opts);
      if (res.copyCount > 0) {
        commitObjects(res.objects, res.placedIds);
        setNoticeBanner(`Step-and-Repeat ${opts.rows}×${opts.cols} (${res.copyCount} unit) selesai.`);
      }
    },
    [doc.objects, selectedIds, commitObjects]
  );

  const handleApplyAutoNesting = useCallback(
    (opts: NestingOptions) => {
      const res = autoNestObjectsToArtboard(doc.objects, selectedIds, activeArtboardItem, opts);
      commitObjects(res.objects, res.placedIds);
      setNoticeBanner(
        `Auto-Nesting: ${res.placedCount} unit tertata (${res.utilizationPct}% area)${
          res.overflowCount > 0 ? `, ${res.overflowCount} melampaui batas` : ''
        }.`
      );
    },
    [doc.objects, selectedIds, activeArtboardItem, commitObjects]
  );

  const handleGenerateDieLine = useCallback(
    (
      templateId: DieLineTemplateId,
      params: { widthMm: number; depthMm: number; heightMm: number; bleedMm: number; glueTabMm: number },
      resizeArtboard: boolean
    ) => {
      const originPx = { x: activeArtboardItem.x + 56, y: activeArtboardItem.y + 56 };
      const res = generateDieLinePackagingTemplate(
        templateId,
        params,
        doc.objects,
        doc.layers,
        originPx
      );
      updateActiveDoc((d) => {
        const nextWidth = resizeArtboard
          ? Math.max(d.artboard.width, res.recommendedArtboardPx.width)
          : d.artboard.width;
        const nextHeight = resizeArtboard
          ? Math.max(d.artboard.height, res.recommendedArtboardPx.height)
          : d.artboard.height;
        const updatedAbs = (d.artboards ?? [{ id: activeArtboardItem.id, x: 0, y: 0, ...d.artboard }]).map((ab) =>
          ab.id === activeArtboardItem.id ? { ...ab, width: nextWidth, height: nextHeight } : ab
        );
        return {
          ...d,
          layers: res.layers,
          artboard:
            activeArtboardItem.id === (d.activeArtboardId ?? updatedAbs[0].id)
              ? { ...d.artboard, width: nextWidth, height: nextHeight }
              : d.artboard,
          artboards: updatedAbs,
        };
      });
      commitObjects(res.objects, res.addedIds);
      setNoticeBanner(
        `Template Die-Line (${res.netSizeMm.width} × ${res.netSizeMm.height} mm) siap dengan layer CutContour, Crease & Bleed.`
      );
    },
    [activeArtboardItem, doc.objects, doc.layers, updateActiveDoc, commitObjects]
  );

  const handleFixCutContourOverprint = useCallback(() => {
    let fixedCount = 0;
    const next = doc.objects.map((o) => {
      if (isCutContourOrDieObject(o) && (!o.overprintStroke || o.fill !== null)) {
        fixedCount++;
        return {
          ...o,
          fill: null,
          gradient: null,
          overprintStroke: true,
        };
      }
      return o;
    });
    if (fixedCount > 0) {
      commitObjects(next);
      setNoticeBanner(`${fixedCount} garis CutContour/DieCut diatur ke Overprint Stroke tanpa Fill.`);
    }
  }, [doc.objects, commitObjects]);

  const handleGenerateBarcodeOrQr = useCallback(
    (params: {
      symbology: BarcodeSymbology;
      value: string;
      moduleSizePx: number;
      barHeightPx: number;
      includeText: boolean;
      includeQuietBg: boolean;
    }) => {
      const originX = Math.round(activeArtboardItem.x + 60);
      const originY = Math.round(activeArtboardItem.y + 60);
      const res = createVectorBarcodeOrQr({
        symbology: params.symbology,
        value: params.value,
        x: originX,
        y: originY,
        moduleSizePx: params.moduleSizePx,
        barHeightPx: params.barHeightPx,
        includeText: params.includeText,
        background: params.includeQuietBg ? '#FFFFFF' : null,
        layerId: activeLayerId,
      });
      commitObjects([...doc.objects, ...res.objects], res.objects.map((o) => o.id));
      const label =
        params.symbology === 'qr'
          ? `QR Code V${res.qrVersion ?? 1}`
          : params.symbology === 'ean13'
          ? 'Barcode EAN-13'
          : 'Barcode Code 128B';
      setNoticeBanner(`${label} (${res.normalizedValue}) berhasil dibuat di kanvas.`);
    },
    [activeArtboardItem.x, activeArtboardItem.y, activeLayerId, doc.objects, commitObjects]
  );

  const handleSaveCustomPlugin = useCallback((plugin: VektorPluginManifest) => {
    setCustomPlugins((prev) => {
      const exists = prev.some((p) => p.id === plugin.id);
      const next = exists ? prev.map((p) => (p.id === plugin.id ? plugin : p)) : [...prev, plugin];
      saveCustomPlugins(next);
      return next;
    });
  }, []);

  const handleDeleteCustomPlugin = useCallback((id: string) => {
    setCustomPlugins((prev) => {
      const next = prev.filter((p) => p.id !== id);
      saveCustomPlugins(next);
      return next;
    });
  }, []);

  const handleRunPlugin = useCallback(
    (plugin: VektorPluginManifest): { ok: boolean; notice: string } => {
      const res = executePlugin(plugin, doc, selectedIds, activeArtboardItem, activeLayerId);
      if (res.ok) {
        if (res.layers !== doc.layers) {
          updateActiveDoc((d) => ({ ...d, layers: res.layers }));
        }
        commitObjects(res.objects, res.selectedIds);
      }
      setNoticeBanner(res.notice);
      return { ok: res.ok, notice: res.notice };
    },
    [doc, selectedIds, activeArtboardItem, activeLayerId, updateActiveDoc, commitObjects]
  );

  const handleApplyGradientPreset = useCallback(
    (gradient: GradientFill) => {
      const fallbackHex = gradient.stops[0]?.color ?? '#FFFFFF';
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
    (
      url: string,
      filename: string,
      embedMode: 'embedded' | 'linked' = 'embedded',
      dropPoint?: { x: number; y: number }
    ) => {
      const img = new Image();
      img.onload = () => {
        const natW = Math.max(1, img.naturalWidth || 320);
        const natH = Math.max(1, img.naturalHeight || 240);
        const maxSide = 320;
        const scale = Math.min(1, maxSide / Math.max(natW, natH));
        const w = Math.max(48, round2(natW * scale));
        const h = Math.max(48, round2(natH * scale));
        const cx = dropPoint ? dropPoint.x : activeArtboardItem.x + activeArtboardItem.width / 2;
        const cy = dropPoint ? dropPoint.y : activeArtboardItem.y + activeArtboardItem.height / 2;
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
        commitObjects([...docRef.current.objects, newImg], [newImg.id], `Tempatkan Gambar ${filename}`);
        setActiveTool('select');
        setNoticeBanner(
          `Gambar "${filename}" (${natW}×${natH} px) ditempatkan${dropPoint ? ' tepat di posisi pointer' : ' ke kanvas'}.`
        );
      };
      img.onerror = () => {
        setNoticeBanner(`Gagal memuat gambar "${filename}".`);
      };
      img.src = url;
    },
    [activeArtboardItem, activeLayerId, commitObjects]
  );

  const handlePlaceImageFile = useCallback(
    (file: File, dropPoint?: { x: number; y: number }) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          placeImageFromUrl(reader.result, file.name, 'embedded', dropPoint);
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
      const traceGroupId = paths[0]?.groupId ?? uid('trace_grp');
      const normalized = paths.map((p) => ({
        ...p,
        groupId: traceGroupId,
        layerId: p.layerId || activeLayerId,
      }));
      const curObjects = docRef.current.objects;
      const nextObjects = replaceImageId
        ? curObjects.flatMap((o) => (o.id === replaceImageId ? normalized : [o]))
        : [...curObjects, ...normalized];
      const nextIds = normalized.map((p) => p.id);
      commitObjects(nextObjects, nextIds, 'Image Trace');
      setActiveTool('select');
      setNoticeBanner(`Image Trace menghasilkan ${normalized.length} path vektor presisi.`);
    },
    [activeLayerId, commitObjects]
  );

  const handleQuickImageTrace = useCallback(
    async (preset: ImageTracePreset) => {
      const targetImage = docRef.current.objects.find(
        (o): o is VectorImage => selectedIdsRef.current.includes(o.id) && o.type === 'image'
      );
      if (!targetImage || !targetImage.href) {
        setImageTraceInitialPreset(preset);
        setImageTraceOpen(true);
        return;
      }
      try {
        setNoticeBanner(`Menjalankan Image Trace (${IMAGE_TRACE_PRESETS[preset].label})...`);
        const { buffer } = await loadRasterBufferFromUrl(targetImage.href, 1400);
        const options = {
          preset,
          ...IMAGE_TRACE_PRESETS[preset].defaults,
        };
        const targetBounds = {
          x: targetImage.x,
          y: targetImage.y,
          width: targetImage.width,
          height: targetImage.height,
        };
        const targetLayer = targetImage.layerId || activeLayerId;
        let traceRes: ImageTraceResult;
        try {
          const { payload } = await runWorkerTask<{ type: 'imageTrace'; result: ImageTraceResult }>({
            type: 'imageTrace',
            raster: buffer,
            targetBounds,
            options,
            layerId: targetLayer,
          });
          traceRes = payload.result;
        } catch {
          traceRes = traceRasterBufferToPaths(buffer, targetBounds, options, targetLayer);
        }
        if (traceRes.paths.length === 0) {
          setNoticeBanner('Image Trace tidak mendeteksi bentuk — buka Image Trace Panel untuk menyesuaikan threshold.');
          setImageTraceInitialPreset(preset);
          setImageTraceOpen(true);
          return;
        }
        handleApplyImageTrace(traceRes.paths, targetImage.id);
      } catch {
        setNoticeBanner('Gagal memproses Image Trace otomatis. Buka Image Trace Panel untuk opsi lanjut.');
        setImageTraceInitialPreset(preset);
        setImageTraceOpen(true);
      }
    },
    [activeLayerId, handleApplyImageTrace]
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
    commitDocumentSnapshot(
      {
        symbols: [...getDocSymbols(doc), sym],
        objects: [...remaining, inst],
      },
      `Buat Simbol: ${sym.name}`,
      [inst.id]
    );
    setActiveSymbolId(sym.id);
    setNoticeBanner(`Simbol "${sym.name}" disimpan ke pustaka & ditempatkan.`);
  }, [doc, selectedIds, docSymbols.length, activeArtboardItem, activeLayerId, commitDocumentSnapshot]);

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
          ? doc.objects.map((o) =>
              selectedIds.includes(o.id) && o.type !== 'image' && o.type !== 'symbol'
                ? { ...o, patternId: pattern.id, gradient: null }
                : o
            )
          : doc.objects;
      if (applyNow && selectedIds.length > 0) {
        commitDocumentSnapshot(
          {
            patterns: [...getDocPatterns(doc), pattern],
            objects: nextObjects,
          },
          `Terapkan Pola: ${pattern.name}`
        );
      } else {
        updateActiveDoc((d) => ({
          ...d,
          patterns: [...getDocPatterns(d), pattern],
        }));
      }
      setNoticeBanner(`Pola "${pattern.name}" disimpan ke pustaka Aset.`);
    },
    [selectedIds, doc, updateActiveDoc, commitDocumentSnapshot]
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
          [uniqueDoc.id]: createInitialHistory(uniqueDoc, `Buka ${filename}`),
        }));
        setActiveDocId(uniqueDoc.id);
        setSelectedIds([]);
        setIsolatedGroupId(null);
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

  const handleOpenShowcaseArtwork = useCallback(
    (artworkDoc: VectorDocument, startTourAfter = false) => {
      const fresh = normalizeDocument({
        ...artworkDoc,
        id: uid('doc'),
        objects: artworkDoc.objects.map((o) => ({ ...o })),
        layers: artworkDoc.layers.map((l) => ({ ...l })),
      });
      setDocuments((prev) => [...prev, fresh]);
      setHistories((prev) => ({
        ...prev,
        [fresh.id]: createInitialHistory(fresh, `Karya: ${fresh.title}`),
      }));
      setActiveDocId(fresh.id);
      setSelectedIds([]);
      setIsolatedGroupId(null);
      setActiveLayerId(fresh.layers[0]?.id ?? 'layer_1');
      fitArtboard(fresh.artboard);
      setNoticeBanner(
        `Karya "${fresh.title}" dibuka (${fresh.objects.length} objek, ${fresh.layers.length} layer) — siap diedit di kanvas.`
      );
      if (startTourAfter) {
        setShowTourPrompt(false);
        setTutorialTourOpen(true);
      }
    },
    [fitArtboard]
  );

  const handleDropFiles = useCallback(
    async (files: FileList, dropPoint?: { x: number; y: number }) => {
      const file = files[0];
      if (!file) return;
      const lower = file.name.toLowerCase();
      if (
        (file.type.startsWith('image/') && file.type !== 'image/svg+xml') ||
        lower.endsWith('.png') ||
        lower.endsWith('.jpg') ||
        lower.endsWith('.jpeg') ||
        lower.endsWith('.webp')
      ) {
        handlePlaceImageFile(file, dropPoint);
        return;
      }
      const buf = await file.arrayBuffer();
      handleLoadBytes(new Uint8Array(buf), file.name);
    },
    [handleLoadBytes, handlePlaceImageFile]
  );

  const handleExport = useCallback(
    (format: ExportFormatId, scale = 2, printOpts?: PrintExportOptions) => {
      const safeName = doc.title.replace(/[^\w\s-]/g, '').trim() || 'karya-vektor';
      const triggerDownload = (blob: Blob, filename: string) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 10000);
      };

      if (format === 'ai' || format === 'eps' || format === 'pdf' || format === 'pdfx' || format === 'dxf' || format === 'plt' || format === 'svg' || format === 'json') {
        void (async () => {
          const needsPdfImageNorm = format === 'ai' || format === 'pdf' || format === 'pdfx';
          let exportDoc = doc;
          if (needsPdfImageNorm && doc.objects.some((o) => o.type === 'image' && o.visible && o.href)) {
            const sanitizePdfImageHref = (href: string): { ok: boolean; normalizedHref: string } => {
              const b64Match = href.match(/^data:([^;]+)(?:;[^;,=]+=[^;,]+)*;base64,([\s\S]+)$/i);
              if (!b64Match) return { ok: false, normalizedHref: href };
              try {
                const b64Body = b64Match[2].replace(/\s+/g, '');
                const rawHead = atob(b64Body.slice(0, 64));
                if (rawHead.length < 4) return { ok: false, normalizedHref: href };
                const b0 = rawHead.charCodeAt(0);
                const b1 = rawHead.charCodeAt(1);
                const b2 = rawHead.charCodeAt(2);
                const b3 = rawHead.charCodeAt(3);
                // Actual PNG magic bytes (even if data URL wrongly claimed image/jpeg!)
                if (b0 === 0x89 && b1 === 0x50 && b2 === 0x4e && b3 === 0x47 && rawHead.length >= 29) {
                  const bitDepth = rawHead.charCodeAt(24);
                  const colorType = rawHead.charCodeAt(25);
                  const interlace = rawHead.charCodeAt(28);
                  const supportedColor =
                    colorType === 0 || colorType === 2 || colorType === 3 || colorType === 4 || colorType === 6;
                  if (bitDepth === 8 && interlace === 0 && supportedColor) {
                    return { ok: true, normalizedHref: `data:image/png;base64,${b64Body}` };
                  }
                  return { ok: false, normalizedHref: href };
                }
                // Actual JPEG magic bytes: scan full header (never truncate at 3KB) and allow ONLY
                // baseline sequential DCT (SOF0) with 1 or 3 components; convert progressive/CMYK/EXIF-heavy to PNG.
                if (b0 === 0xff && b1 === 0xd8 && b2 === 0xff) {
                  const binStr = atob(b64Body);
                  const jpegBytes = new Uint8Array(binStr.length);
                  for (let i = 0; i < binStr.length; i++) jpegBytes[i] = binStr.charCodeAt(i);
                  if (isBaselinePdfSafeJpeg(jpegBytes)) {
                    return { ok: true, normalizedHref: `data:image/jpeg;base64,${b64Body}` };
                  }
                  return { ok: false, normalizedHref: href };
                }
              } catch {
                return { ok: false, normalizedHref: href };
              }
              return { ok: false, normalizedHref: href };
            };
            const toPngDataUrl = (href: string, targetW: number, targetH: number) =>
              new Promise<string>((resolve) => {
                const img = new Image();
                if (!href.startsWith('data:') && !href.startsWith('blob:')) {
                  img.crossOrigin = 'anonymous';
                }
                img.onload = () => {
                  try {
                    const w = Math.max(1, img.naturalWidth || Math.round(targetW) || 512);
                    const h = Math.max(1, img.naturalHeight || Math.round(targetH) || 512);
                    const cv = document.createElement('canvas');
                    cv.width = w;
                    cv.height = h;
                    const ctx = cv.getContext('2d');
                    if (!ctx) {
                      resolve(href);
                      return;
                    }
                    ctx.drawImage(img, 0, 0, w, h);
                    resolve(cv.toDataURL('image/png'));
                  } catch {
                    resolve(href);
                  }
                };
                img.onerror = () => resolve(href);
                img.src = href;
              });

            const cache = new Map<string, string>();
            let changed = false;
            const nextObjects = await Promise.all(
              doc.objects.map(async (obj) => {
                if (obj.type !== 'image' || !obj.visible || !obj.href) {
                  return obj;
                }
                const check = sanitizePdfImageHref(obj.href);
                if (check.ok) {
                  if (check.normalizedHref !== obj.href) {
                    changed = true;
                    return { ...obj, href: check.normalizedHref };
                  }
                  return obj;
                }
                let converted = cache.get(obj.href);
                if (!converted) {
                  converted = await toPngDataUrl(obj.href, obj.naturalWidth || obj.width, obj.naturalHeight || obj.height);
                  cache.set(obj.href, converted);
                }
                if (converted !== obj.href) {
                  changed = true;
                  return { ...obj, href: converted };
                }
                return obj;
              })
            );
            if (changed) {
              exportDoc = { ...doc, objects: nextObjects };
            }
          }

          try {
            const { payload } = await runWorkerTask<{
              type: 'export';
              format: 'ai' | 'eps' | 'pdf' | 'pdfx' | 'dxf' | 'plt' | 'svg' | 'json';
              data: string | Uint8Array;
            }>(
              {
                type: 'export',
                format,
                doc: exportDoc,
                activeArtboard: activeArtboardItem,
                printOpts,
              },
              needsPdfImageNorm ? 60000 : 20000
            );
            const raw = payload.data;
            if (format === 'ai' && raw instanceof Uint8Array) {
              triggerDownload(new Blob([raw.slice()], { type: 'application/postscript' }), `${safeName}.ai`);
              setNoticeBanner(`File "${safeName}.ai" berhasil diekspor.`);
            } else if (format === 'eps' && typeof raw === 'string') {
              triggerDownload(new Blob([raw], { type: 'application/postscript' }), `${safeName}.eps`);
              setNoticeBanner(`File PostScript "${safeName}.eps" berhasil diekspor.`);
            } else if (format === 'pdf' && raw instanceof Uint8Array) {
              triggerDownload(new Blob([raw.slice()], { type: 'application/pdf' }), `${safeName}.pdf`);
              setNoticeBanner(`Dokumen "${safeName}.pdf" (${docArtboards.length} halaman) berhasil diekspor.`);
            } else if (format === 'pdfx' && raw instanceof Uint8Array) {
              const std = printOpts?.pdfxStandard ?? 'PDF/X-1a:2001';
              triggerDownload(new Blob([raw.slice()], { type: 'application/pdf' }), `${safeName}.pdfx.pdf`);
              setNoticeBanner(`Dokumen cetak ${std} "${safeName}.pdfx.pdf" dengan ICC OutputIntent diekspor.`);
            } else if (format === 'dxf' && typeof raw === 'string') {
              triggerDownload(new Blob([raw], { type: 'application/dxf' }), `${safeName}.dxf`);
              setNoticeBanner(`File CAD "${safeName}.dxf" berhasil diekspor.`);
            } else if (format === 'plt' && typeof raw === 'string') {
              triggerDownload(new Blob([raw], { type: 'application/vnd.hp-hpgl' }), `${safeName}.plt`);
              setNoticeBanner(`File Plotter HPGL "${safeName}.plt" berhasil diekspor.`);
            } else if (format === 'svg' && typeof raw === 'string') {
              triggerDownload(new Blob([raw], { type: 'image/svg+xml' }), `${safeName}.svg`);
              setNoticeBanner(`File "${safeName}.svg" berhasil diekspor.`);
            } else if (format === 'json' && typeof raw === 'string') {
              triggerDownload(new Blob([raw], { type: 'application/json' }), `${safeName}.vektor.json`);
              setNoticeBanner(`Proyek "${safeName}.vektor.json" berhasil disimpan.`);
            }
          } catch {
            // Fallback synchronous export if worker fails unexpectedly
            if (format === 'ai') {
              const bytes = exportToAi(exportDoc, printOpts);
              triggerDownload(new Blob([bytes.slice()], { type: 'application/postscript' }), `${safeName}.ai`);
              setNoticeBanner(`File "${safeName}.ai" berhasil diekspor.`);
            } else if (format === 'eps') {
              const epsText = exportToEps(exportDoc, printOpts);
              triggerDownload(new Blob([epsText], { type: 'application/postscript' }), `${safeName}.eps`);
              setNoticeBanner(`File PostScript EPS "${safeName}.eps" berhasil diekspor.`);
            } else if (format === 'pdf') {
              const bytes = exportToPdf(exportDoc, printOpts);
              triggerDownload(new Blob([bytes.slice()], { type: 'application/pdf' }), `${safeName}.pdf`);
            } else if (format === 'pdfx') {
              const std = printOpts?.pdfxStandard ?? 'PDF/X-1a:2001';
              const bytes = exportToPdfX(exportDoc, std, printOpts);
              triggerDownload(new Blob([bytes.slice()], { type: 'application/pdf' }), `${safeName}.pdfx.pdf`);
            } else if (format === 'dxf') {
              triggerDownload(new Blob([exportToDxf(doc)], { type: 'application/dxf' }), `${safeName}.dxf`);
            } else if (format === 'plt') {
              triggerDownload(
                new Blob([exportToPlt(doc, { cutOnly: Boolean(printOpts?.pltCutOnly) })], { type: 'application/vnd.hp-hpgl' }),
                `${safeName}.plt`
              );
            } else if (format === 'svg') {
              triggerDownload(new Blob([exportToSvg(doc, activeArtboardItem, printOpts)], { type: 'image/svg+xml' }), `${safeName}.svg`);
            } else if (format === 'json') {
              triggerDownload(new Blob([exportToJson(doc)], { type: 'application/json' }), `${safeName}.vektor.json`);
            }
          }
        })();
        return;
      }
      const rasterSvgOpts: PrintExportOptions = {
        ...printOpts,
        transparentBg: format === 'jpg' ? false : printOpts?.transparentBg !== false,
      };
      const svg = exportToSvg(doc, activeArtboardItem, rasterSvgOpts);
      const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const svgUrl = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.onload = () => {
        const targetW = Math.max(1, Math.round(printOpts?.customWidthPx ?? activeArtboardItem.width * scale));
        const targetH = Math.max(1, Math.round(printOpts?.customHeightPx ?? activeArtboardItem.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          if (format === 'jpg' || rasterSvgOpts.transparentBg === false) {
            ctx.fillStyle = activeArtboardItem.background || '#FFFFFF';
            ctx.fillRect(0, 0, targetW, targetH);
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);
          if (format === 'tiff') {
            const imgData = ctx.getImageData(0, 0, targetW, targetH);
            const tiffBytes = encodeRgbaToTiff(imgData.data, targetW, targetH);
            triggerDownload(
              new Blob([tiffBytes.buffer as ArrayBuffer], { type: 'image/tiff' }),
              `${safeName}.tiff`
            );
            setNoticeBanner(`Gambar "${safeName}.tiff" (${targetW}×${targetH}px) berhasil diekspor.`);
            URL.revokeObjectURL(svgUrl);
            return;
          }
          const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
          const ext = format === 'jpg' ? 'jpg' : 'png';
          canvas.toBlob(
            (rasterBlob) => {
              if (rasterBlob) {
                triggerDownload(rasterBlob, `${safeName}.${ext}`);
                setNoticeBanner(`Gambar "${safeName}.${ext}" (${targetW}×${targetH}px) berhasil diekspor.`);
              }
              URL.revokeObjectURL(svgUrl);
            },
            mime,
            format === 'jpg' ? 0.94 : undefined
          );
        }
      };
      img.src = svgUrl;
    },
    [doc, docArtboards.length, activeArtboardItem]
  );

  const handleDeselectAll = useCallback(() => {
    setSelectedIds([]);
    setSelectedAnchor(null);
  }, []);

  const handleInvertSelection = useCallback(() => {
    const groups = doc.groups ?? [];
    const allowed = new Set(
      doc.objects
        .filter(
          (o) =>
            isObjectEffectivelyVisible(o, doc.layers, groups) &&
            !isObjectEffectivelyLocked(o, doc.layers, groups)
        )
        .map((o) => o.id)
    );
    setSelectedIds(invertSelection(doc.objects, selectedIds, doc.layers).filter((id) => allowed.has(id)));
  }, [doc.objects, selectedIds, doc.layers, doc.groups]);

  const handleSelectSameFill = useCallback(() => {
    if (selectedIds.length === 0) return;
    const groups = doc.groups ?? [];
    const allowed = new Set(
      doc.objects
        .filter(
          (o) =>
            isObjectEffectivelyVisible(o, doc.layers, groups) &&
            !isObjectEffectivelyLocked(o, doc.layers, groups)
        )
        .map((o) => o.id)
    );
    setSelectedIds(selectSameFillColor(doc.objects, selectedIds, doc.layers).filter((id) => allowed.has(id)));
  }, [doc.objects, selectedIds, doc.layers, doc.groups]);

  const handleSelectSameStroke = useCallback(() => {
    if (selectedIds.length === 0) return;
    const groups = doc.groups ?? [];
    const allowed = new Set(
      doc.objects
        .filter(
          (o) =>
            isObjectEffectivelyVisible(o, doc.layers, groups) &&
            !isObjectEffectivelyLocked(o, doc.layers, groups)
        )
        .map((o) => o.id)
    );
    setSelectedIds(selectSameStrokeColor(doc.objects, selectedIds, doc.layers).filter((id) => allowed.has(id)));
  }, [doc.objects, selectedIds, doc.layers, doc.groups]);

  const handleSelectSameFillAndStroke = useCallback(() => {
    if (selectedIds.length === 0) return;
    const groups = doc.groups ?? [];
    const allowed = new Set(
      doc.objects
        .filter(
          (o) =>
            isObjectEffectivelyVisible(o, doc.layers, groups) &&
            !isObjectEffectivelyLocked(o, doc.layers, groups)
        )
        .map((o) => o.id)
    );
    setSelectedIds(selectSameFillAndStroke(doc.objects, selectedIds, doc.layers).filter((id) => allowed.has(id)));
  }, [doc.objects, selectedIds, doc.layers, doc.groups]);

  const handleSelectSameStrokeWeight = useCallback(() => {
    if (selectedIds.length === 0) return;
    const groups = doc.groups ?? [];
    const allowed = new Set(
      doc.objects
        .filter(
          (o) =>
            isObjectEffectivelyVisible(o, doc.layers, groups) &&
            !isObjectEffectivelyLocked(o, doc.layers, groups)
        )
        .map((o) => o.id)
    );
    setSelectedIds(selectSameStrokeWeight(doc.objects, selectedIds, doc.layers).filter((id) => allowed.has(id)));
  }, [doc.objects, selectedIds, doc.layers, doc.groups]);

  const handleSelectSameOpacity = useCallback(() => {
    if (selectedIds.length === 0) return;
    const groups = doc.groups ?? [];
    const allowed = new Set(
      doc.objects
        .filter(
          (o) =>
            isObjectEffectivelyVisible(o, doc.layers, groups) &&
            !isObjectEffectivelyLocked(o, doc.layers, groups)
        )
        .map((o) => o.id)
    );
    setSelectedIds(selectSameOpacity(doc.objects, selectedIds, doc.layers).filter((id) => allowed.has(id)));
  }, [doc.objects, selectedIds, doc.layers, doc.groups]);

  const handleSelectAllText = useCallback(() => {
    const groups = doc.groups ?? [];
    const allowed = new Set(
      doc.objects
        .filter(
          (o) =>
            isObjectEffectivelyVisible(o, doc.layers, groups) &&
            !isObjectEffectivelyLocked(o, doc.layers, groups)
        )
        .map((o) => o.id)
    );
    const ids = selectAllTextObjects(doc.objects, doc.layers).filter((id) => allowed.has(id));
    setSelectedIds(ids);
    if (ids.length === 0) setNoticeBanner('Tidak ada objek teks yang dapat dipilih di kanvas.');
  }, [doc.objects, doc.layers, doc.groups]);

  const handleQuickDropShadow = useCallback(() => {
    if (selectedIds.length === 0) return;
    commitObjects(
      doc.objects.map((o) =>
        selectedIds.includes(o.id)
          ? {
              ...o,
              effects: {
                ...o.effects,
                dropShadow: { enabled: true, dx: 4, dy: 6, blur: 8, color: '#000000', opacity: 0.35 },
              },
            }
          : o
      ),
      undefined,
      'Terapkan Drop Shadow'
    );
    setLastEffectSpec({ kind: 'dropShadow', label: 'Drop Shadow' });
    appendMacroStep('effect', 'Drop Shadow', { effect: 'dropShadow' });
  }, [selectedIds, doc.objects, commitObjects, appendMacroStep]);

  const handleQuickGaussianBlur = useCallback(() => {
    if (selectedIds.length === 0) return;
    commitObjects(
      doc.objects.map((o) =>
        selectedIds.includes(o.id)
          ? { ...o, effects: { ...o.effects, blur: 6 } }
          : o
      ),
      undefined,
      'Terapkan Gaussian Blur'
    );
    setLastEffectSpec({ kind: 'gaussianBlur', label: 'Gaussian Blur' });
    appendMacroStep('effect', 'Gaussian Blur', { effect: 'blur', blur: 6 });
  }, [selectedIds, doc.objects, commitObjects, appendMacroStep]);

  const handleApplyLastEffect = useCallback(() => {
    if (selectedIds.length === 0) return;
    if (!lastEffectSpec || lastEffectSpec.kind === 'dropShadow') {
      handleQuickDropShadow();
      return;
    }
    if (lastEffectSpec.kind === 'gaussianBlur') {
      handleQuickGaussianBlur();
      return;
    }
    if (lastEffectSpec.kind === 'liveOffsetPath') {
      commitObjects(
        doc.objects.map((o) =>
          selectedIds.includes(o.id)
            ? {
                ...o,
                effects: {
                  ...(o.effects ?? {}),
                  liveOffsetPath: {
                    enabled: true,
                    offset: lastEffectSpec.offsetPx,
                    joins: lastEffectSpec.joins,
                    miterLimit: lastEffectSpec.miterLimit,
                  },
                },
              }
            : o
        ),
        undefined,
        `Terapkan Ulang: ${lastEffectSpec.label}`
      );
      return;
    }
    if (lastEffectSpec.kind === 'warp') {
      void handleApplyEnvelopeWarp(lastEffectSpec.preset, 50, 0, 0);
      return;
    }
    if (lastEffectSpec.kind === 'convertShape') {
      handleConvertShapeTarget(lastEffectSpec.shape);
      return;
    }
    handleQuickDropShadow();
  }, [
    selectedIds,
    lastEffectSpec,
    handleQuickDropShadow,
    handleQuickGaussianBlur,
    commitObjects,
    doc.objects,
    handleApplyEnvelopeWarp,
    handleConvertShapeTarget,
  ]);

  const handleClearEffects = useCallback(() => {
    if (selectedIds.length === 0) return;
    commitObjects(
      doc.objects.map((o) => (selectedIds.includes(o.id) ? { ...o, effects: undefined } : o)),
      undefined,
      'Bersihkan Semua Efek'
    );
  }, [selectedIds, doc.objects, commitObjects]);

  const handleApplyRecolor = useCallback(
    (
      colorMap: Record<string, string>,
      options: {
        hueShiftDeg: number;
        saturationScale: number;
        brightnessScale: number;
        selectedOnly: boolean;
      }
    ) => {
      const nextObjects = recolorObjectsPalette(
        doc.objects,
        options.selectedOnly ? selectedIds : null,
        {
          colorMap,
          hueShiftDeg: options.hueShiftDeg,
          satScale: options.saturationScale,
          brightScale: options.brightnessScale,
        }
      );
      const changedCount = nextObjects.filter(
        (obj, idx) => JSON.stringify(obj) !== JSON.stringify(doc.objects[idx])
      ).length;
      if (changedCount > 0) {
        commitObjects(nextObjects, undefined, `Recolor Artwork (${changedCount} objek)`);
        setNoticeBanner(`Recolor Artwork diterapkan ke ${changedCount} objek.`);
      }
    },
    [doc.objects, selectedIds, commitObjects]
  );

  const handleCreateCompoundShape = useCallback(
    (op: PathfinderOp = 'unite') => {
      const res = createCompoundShape(doc.objects, selectedIds, op);
      if (res.objects !== doc.objects) {
        commitObjects(res.objects, res.newSelectedIds, `Compound Shape (${op})`);
        setNoticeBanner(`Compound Shape (${op}) non-destruktif dibuat.`);
      }
    },
    [doc.objects, selectedIds, commitObjects]
  );

  const handleUpdateCompoundShapeOp = useCallback(
    (objectId: string, op: PathfinderOp) => {
      const next = doc.objects.map((o) =>
        o.id === objectId ? updateCompoundShapeOp(o, op) : o
      );
      commitObjects(next, undefined, `Ubah Compound Shape: ${op}`);
    },
    [doc.objects, commitObjects]
  );

  const handleExpandCompoundShape = useCallback(
    (objectId?: string) => {
      const ids = objectId ? [objectId] : selectedIds;
      const res = expandCompoundShape(doc.objects, ids);
      if (res.objects !== doc.objects) {
        commitObjects(res.objects, res.newSelectedIds, 'Ekspansi Compound Shape');
        setNoticeBanner('Compound Shape diekspansi menjadi path vektor standar.');
      }
    },
    [doc.objects, selectedIds, commitObjects]
  );

  const handleLinkTextThread = useCallback(
    (sourceId: string, targetId: string) => {
      if (sourceId === targetId) return;
      const next = doc.objects.map((o) => {
        if (o.type !== 'text') return o;
        if (o.id === sourceId) return { ...o, nextThreadId: targetId };
        if (o.id === targetId) return { ...o, prevThreadId: sourceId };
        if (o.prevThreadId === sourceId) return { ...o, prevThreadId: null };
        if (o.nextThreadId === targetId) return { ...o, nextThreadId: null };
        return o;
      });
      commitObjects(next, undefined, 'Hubungkan Text Threading');
      setNoticeBanner('Bingkai teks dihubungkan (Text Threading aktif).');
    },
    [doc.objects, commitObjects]
  );

  const handleUnlinkTextThread = useCallback(
    (frameId: string) => {
      const target = doc.objects.find((o) => o.id === frameId && o.type === 'text');
      if (!target || target.type !== 'text') return;
      const next = doc.objects.map((o) => {
        if (o.type !== 'text') return o;
        if (o.id === frameId) return { ...o, nextThreadId: null };
        if (o.id === target.nextThreadId && o.prevThreadId === frameId) {
          return { ...o, prevThreadId: null };
        }
        return o;
      });
      commitObjects(next, undefined, 'Putuskan Text Threading');
      setNoticeBanner('Tautan aliran teks diputuskan.');
    },
    [doc.objects, commitObjects]
  );

  const handleToggleLiveRepeater = useCallback(() => {
    if (selectedIds.length === 0) return;
    let turnedOn = false;
    const next = doc.objects.map((o) => {
      if (!selectedIds.includes(o.id)) return o;
      const wasOn = Boolean(o.effects?.repeater?.enabled);
      if (!wasOn) turnedOn = true;
      return {
        ...o,
        effects: {
          ...o.effects,
          repeater: wasOn
            ? { ...(o.effects?.repeater ?? { mode: 'radial', count: 6 }), enabled: false }
            : {
                mode: o.effects?.repeater?.mode ?? 'radial',
                count: o.effects?.repeater?.count ?? 6,
                radius: o.effects?.repeater?.radius ?? 80,
                angleSpan: o.effects?.repeater?.angleSpan ?? 360,
                rows: o.effects?.repeater?.rows ?? 3,
                cols: o.effects?.repeater?.cols ?? 3,
                spacingX: o.effects?.repeater?.spacingX ?? 80,
                spacingY: o.effects?.repeater?.spacingY ?? 80,
                mirrorAxis: o.effects?.repeater?.mirrorAxis ?? 'horizontal',
                mirrorOffset: o.effects?.repeater?.mirrorOffset ?? 24,
                enabled: true,
              },
        },
      };
    });
    commitObjects(next, undefined, turnedOn ? 'Aktifkan Live Repeater' : 'Nonaktifkan Live Repeater');
    appendMacroStep('effect', 'Live Repeater', { effect: 'repeater', enabled: turnedOn });
    setNoticeBanner(
      turnedOn ? 'Live Repeater (Radial) diaktifkan pada objek terpilih.' : 'Live Repeater dimatikan.'
    );
  }, [selectedIds, doc.objects, commitObjects, appendMacroStep]);

  const handleToggle3DExtrude = useCallback(() => {
    if (selectedIds.length === 0) return;
    let turnedOn = false;
    const next = doc.objects.map((o) => {
      if (!selectedIds.includes(o.id) || o.type === 'image' || o.type === 'symbol') return o;
      const wasOn = Boolean(o.effects?.extrude3d?.enabled);
      if (!wasOn) turnedOn = true;
      return {
        ...o,
        effects: {
          ...o.effects,
          extrude3d: wasOn
            ? {
                ...(o.effects?.extrude3d ?? {
                  extrudeDepth: 28,
                  rotateX: 20,
                  rotateY: -24,
                  rotateZ: 0,
                  bevelSize: 2,
                  shadingIntensity: 0.65,
                }),
                enabled: false,
              }
            : {
                extrudeDepth: o.effects?.extrude3d?.extrudeDepth ?? 28,
                rotateX: o.effects?.extrude3d?.rotateX ?? 20,
                rotateY: o.effects?.extrude3d?.rotateY ?? -24,
                rotateZ: o.effects?.extrude3d?.rotateZ ?? 0,
                bevelSize: o.effects?.extrude3d?.bevelSize ?? 2,
                shadingIntensity: o.effects?.extrude3d?.shadingIntensity ?? 0.65,
                enabled: true,
              },
        },
      };
    });
    commitObjects(next, undefined, turnedOn ? 'Aktifkan 3D Extrude & Bevel' : 'Nonaktifkan 3D Extrude');
    appendMacroStep('effect', '3D Extrude & Bevel', { effect: 'extrude3d', enabled: turnedOn });
    setNoticeBanner(turnedOn ? 'Efek 3D Extrude & Bevel diaktifkan.' : 'Efek 3D Extrude dimatikan.');
  }, [selectedIds, doc.objects, commitObjects, appendMacroStep]);

  const handleCreateGraph = useCallback(
    (config: GraphConfig) => {
      const { objects: chartObjs, group } = generateVectorGraphObjects(config, activeLayerId);
      const nextObjects = [...doc.objects, ...chartObjs];
      const nextGroups = [...(doc.groups ?? []), group];
      commitDocumentSnapshot(
        { objects: nextObjects, groups: nextGroups },
        `Buat Grafik: ${config.title || config.type}`,
        chartObjs.map((o) => o.id)
      );
      setNoticeBanner(`Grafik vektor "${config.title || config.type}" (${chartObjs.length} elemen) dibuat.`);
    },
    [activeLayerId, doc.objects, doc.groups, commitDocumentSnapshot]
  );

  const handlePlayMacro = useCallback(
    (macro: VectorMacro) => {
      const res = executeMacroPlayback(doc.objects, selectedIds, macro, activeArtboardItem);
      if (res.appliedSteps === 0) {
        setNoticeBanner(res.warning ?? `Makro "${macro.name}" tidak dapat dijalankan.`);
        return;
      }
      commitObjects(res.objects, res.selectedIds, `Jalankan Makro: ${macro.name}`);
      setMacroModalOpen(false);
      setNoticeBanner(
        res.warning
          ? `Makro "${macro.name}" selesai (${res.appliedSteps} langkah). ${res.warning}`
          : `Makro "${macro.name}" (${res.appliedSteps} langkah) selesai dijalankan.`
      );
    },
    [doc.objects, selectedIds, activeArtboardItem, commitObjects]
  );

  const handleApplyWorkspacePreset = useCallback((presetId: WorkspacePresetId) => {
    const found = WORKSPACE_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setWorkspacePreset(presetId);
    setInspectorCollapsed(false);
    setInspectorTab(found.defaultTab);
    setInspectorWidth(found.inspectorWidth);
    setShowRulers(found.showRulers);
    setShowGrid(found.showGrid);
    setNoticeBanner(`Workspace "${found.label}" diterapkan.`);
  }, []);

  const commandPaletteItems = useMemo<CommandPaletteItem[]>(() => [
    { id: 'cmd_new', label: 'Buat Dokumen Baru', category: 'File', shortcut: 'Ctrl+N', action: () => setNewDocModal(true) },
    { id: 'cmd_open', label: 'Buka File (.AI, .SVG, .PDF, .DXF, .JSON)', category: 'File', shortcut: 'Ctrl+O', action: () => setOpenFileModal(true) },
    { id: 'cmd_showcase_gallery', label: 'Galeri Karya Contoh (6 Proyek Vektor)', category: 'File', action: () => setShowcaseGalleryOpen(true) },
    { id: 'cmd_tutorial_tour', label: 'Mulai Tur Tutorial Interaktif Studio', category: 'Bantuan', action: () => { setShowTourPrompt(false); setTutorialTourOpen(true); } },
    { id: 'cmd_save', label: 'Simpan Langsung ke Format Adobe Illustrator (.ai)', category: 'File', shortcut: 'Ctrl+S', action: () => handleExport('ai') },
    { id: 'cmd_export', label: 'Ekspor Dokumen (AI / EPS / PDF/X / DXF / PLT / TIFF)', category: 'File', shortcut: 'Ctrl+E', action: () => setExportModal(true) },
    { id: 'cmd_export_eps', label: 'Ekspor Cepat ke PostScript (.eps)', category: 'Ekspor', action: () => handleExport('eps') },
    { id: 'cmd_export_dxf', label: 'Ekspor Cepat ke AutoCAD (.dxf)', category: 'Ekspor', action: () => handleExport('dxf') },
    { id: 'cmd_export_plt', label: 'Ekspor Cepat ke Plotter HPGL (.plt)', category: 'Ekspor', action: () => handleExport('plt') },
    { id: 'cmd_export_pdfx', label: 'Ekspor Cepat ke PDF/X-1a:2001', category: 'Ekspor', action: () => handleExport('pdfx', 2, { pdfxStandard: 'PDF/X-1a:2001', includeBleed: true }) },
    { id: 'cmd_pixel_preview', label: 'Tampilan: Pixel Preview (Piksel Tajam)', category: 'Tampilan', shortcut: customShortcuts.cmd_view_pixelPreview || 'Alt+Ctrl+Y', action: () => setPixelPreview((v) => !v) },
    { id: 'cmd_outline_view', label: 'Tampilan: Outline / Preview', category: 'Tampilan', shortcut: customShortcuts.cmd_view_outline || 'Ctrl+Y', action: () => setOutlineMode((v) => !v) },
    { id: 'cmd_presentation', label: 'Tampilan: Mode Presentasi Layar Penuh', category: 'Tampilan', shortcut: customShortcuts.cmd_view_presentation || 'Shift+F', action: () => setPresentationMode((v) => !v) },
    { id: 'cmd_undo', label: 'Undo', category: 'Edit', shortcut: customShortcuts.cmd_edit_undo || 'Ctrl+Z', disabled: activeHist.idx <= 0, action: handleUndo },
    { id: 'cmd_redo', label: 'Redo', category: 'Edit', shortcut: customShortcuts.cmd_edit_redo || 'Shift+Ctrl+Z', disabled: activeHist.idx >= activeHist.stack.length - 1, action: handleRedo },
    { id: 'cmd_sel_same_fill', label: 'Seleksi: Fill Warna Sama', category: 'Seleksi', disabled: selectedIds.length === 0, action: handleSelectSameFill },
    { id: 'cmd_sel_same_stroke', label: 'Seleksi: Stroke Warna Sama', category: 'Seleksi', disabled: selectedIds.length === 0, action: handleSelectSameStroke },
    { id: 'cmd_sel_invert', label: 'Seleksi: Balikkan Seleksi', category: 'Seleksi', action: handleInvertSelection },
    { id: 'cmd_sel_text', label: 'Seleksi: Semua Objek Teks', category: 'Seleksi', action: handleSelectAllText },
    { id: 'cmd_fx_shadow', label: 'Efek: Terapkan Drop Shadow', category: 'Efek', disabled: selectedIds.length === 0, action: handleQuickDropShadow },
    { id: 'cmd_fx_blur', label: 'Efek: Terapkan Gaussian Blur', category: 'Efek', disabled: selectedIds.length === 0, action: handleQuickGaussianBlur },
    {
      id: 'cmd_obj_offset_path',
      label: 'Objek: Offset Path...',
      category: 'Objek',
      shortcut: customShortcuts.cmd_object_offsetPath || 'Shift+Ctrl+Q',
      disabled: selectedIds.length === 0,
      action: () => handleOpenOffsetPathModal('path', 'offset'),
    },
    {
      id: 'cmd_theme',
      label: `Ganti UI Brightness (${
        themeMode === 'illustrator'
          ? 'Darkest → Medium Dark'
          : themeMode === 'mediumDark'
            ? 'Medium Dark → Dark'
            : themeMode === 'dark'
              ? 'Dark → Light'
              : 'Light → Darkest'
      })`,
      category: 'Jendela',
      action: () =>
        setThemeMode((t) =>
          t === 'illustrator'
            ? 'mediumDark'
            : t === 'mediumDark'
              ? 'dark'
              : t === 'dark'
                ? 'light'
                : 'illustrator'
        ),
    },
    { id: 'cmd_shortcuts', label: 'Kustomisasi Shortcut Keyboard', category: 'Jendela', shortcut: customShortcuts.cmd_edit_keyboardShortcuts || 'Alt+Shift+Ctrl+K', action: () => setShortcutModalOpen(true) },
    { id: 'cmd_toolbar', label: 'Kustomisasi Toolbar Kiri', category: 'Jendela', action: () => setToolbarModalOpen(true) },
    { id: 'cmd_recovery', label: 'Riwayat Simpan IndexedDB & Pemulihan', category: 'File', action: () => { setRecoveryModalTab('recovery'); setRecoveryModalOpen(true); } },
    { id: 'cmd_history_depth', label: 'Atur Kedalaman History Undo/Redo', category: 'Edit', action: () => { setRecoveryModalTab('history'); setRecoveryModalOpen(true); } },
    { id: 'cmd_benchmark', label: 'Uji Benchmark Performa (100–10.000 Objek)', category: 'Bantuan', action: () => { setRecoveryModalTab('benchmark'); setRecoveryModalOpen(true); } },
    { id: 'cmd_about', label: 'About Naysoft Vecta (Tentang & Ekspor Logo)', category: 'Bantuan', action: () => setAboutModalOpen(true) },
    { id: 'cmd_check_updates', label: 'Cek Pembaruan Aplikasi (GitHub Release)', category: 'Bantuan', action: () => { setUpdateModalOpen(true); void handleCheckForUpdates(); } },
    { id: 'cmd_trace', label: 'Buka Image Trace (Raster ke Vektor)', category: 'Objek', action: () => setImageTraceOpen(true) },
    { id: 'cmd_ai_vector', label: 'AI Vector Studio (Tulisan Bulat & SVG)', category: 'Objek', action: () => setAiVectorModalOpen(true) },
    { id: 'cmd_recolor', label: 'Recolor Artwork (Ganti Palet Massal)', category: 'Edit', action: () => setRecolorModalOpen(true) },
    { id: 'cmd_compound_shape', label: 'Buat Compound Shape (Non-Destruktif)', category: 'Objek', disabled: selectedIds.length < 2, action: () => handleCreateCompoundShape('unite') },
    { id: 'cmd_repeater', label: 'Live Repeater (Radial/Grid/Mirror)', category: 'Efek', disabled: selectedIds.length === 0, action: handleToggleLiveRepeater },
    { id: 'cmd_3d_extrude', label: '3D Extrude & Bevel', category: 'Efek', disabled: selectedIds.length === 0, action: handleToggle3DExtrude },
    { id: 'cmd_graph', label: 'Graph Tools (Buat Grafik Data CSV)', category: 'Objek', action: () => setGraphModalOpen(true) },
    { id: 'cmd_perspective_grid', label: 'Perspective Grid (1/2/3 Titik Hilang)', category: 'Tampilan', action: () => setPerspectiveGridModalOpen(true) },
    { id: 'cmd_macro', label: 'Macro Recorder (Actions)', category: 'Jendela', action: () => setMacroModalOpen(true) },
    { id: 'cmd_rotate_reset', label: 'Reset Rotasi Kanvas (0°)', category: 'Tampilan', action: () => setViewRotationDeg(0) },
    { id: 'cmd_pattern', label: 'Buka Pattern Maker', category: 'Objek', action: () => setPatternMakerOpen(true) },
    { id: 'cmd_cutcontour', label: 'Buat CutContour Stiker (Spot Overprint)', category: 'Produksi', action: () => { setPrintSignTab('cutContour'); setPrintSignOpen(true); } },
    { id: 'cmd_nesting', label: 'Step-and-Repeat & Auto-Nesting Artboard', category: 'Produksi', action: () => { setPrintSignTab('nesting'); setPrintSignOpen(true); } },
    { id: 'cmd_dieline', label: 'Buat Template Die-Line Kemasan (Box/Hangtag)', category: 'Produksi', action: () => { setPrintSignTab('dieline'); setPrintSignOpen(true); } },
    { id: 'cmd_barcode', label: 'Buat Barcode (Code128/EAN-13) & QR Code Vektor', category: 'Produksi', action: () => { setPrintSignTab('barcode'); setPrintSignOpen(true); } },
    { id: 'cmd_cititex_mockup', label: 'Mockup Kaos Lokal & Kartu Proof Cititex...', category: 'Produksi', action: () => setCititexMockupOpen(true) },
    { id: 'cmd_plugins', label: 'Manajer Plugin & Otomasi Studio', category: 'Jendela', action: () => setPluginModalOpen(true) },
    { id: 'cmd_cloud_sync', label: 'Sinkron Cloud & Riwayat Backup Versi', category: 'Cloud', action: () => { setCloudModalTab('cloudSync'); setCloudModalOpen(true); } },
    { id: 'cmd_cloud_assets', label: 'Pustaka Aset Cloud Bersama (Simbol/Palet)', category: 'Cloud', action: () => { setCloudModalTab('sharedAssets'); setCloudModalOpen(true); } },
    { id: 'cmd_cloud_collab', label: 'Kolaborasi Live Multi-Pengguna (WebSocket)', category: 'Cloud', action: () => { setCloudModalTab('collab'); setCloudModalOpen(true); } },
    { id: 'cmd_transform_each', label: 'Transform Each (Skala/Rotasi Tiap Objek)', category: 'Objek', shortcut: customShortcuts.cmd_object_transformEach || 'Alt+Shift+Ctrl+D', disabled: selectedIds.length === 0, action: () => setTransformEachOpen(true) },
    { id: 'cmd_move_dialog', label: 'Move (Geser Presisi)...', category: 'Objek', shortcut: customShortcuts.cmd_object_move || 'Shift+Ctrl+M', disabled: selectedIds.length === 0, action: () => handleOpenTransformDialog('move') },
    { id: 'cmd_scale_dialog', label: 'Scale (Skala Presisi)...', category: 'Objek', disabled: selectedIds.length === 0, action: () => handleOpenTransformDialog('scale') },
    { id: 'cmd_reflect_dialog', label: 'Reflect (Cerminkan Objek)...', category: 'Objek', disabled: selectedIds.length === 0, action: () => handleOpenTransformDialog('reflect') },
    { id: 'cmd_shear_dialog', label: 'Shear (Miringkan / Skew)...', category: 'Objek', disabled: selectedIds.length === 0, action: () => handleOpenTransformDialog('shear') },
    { id: 'cmd_rotate_dialog', label: 'Rotate (Putar Objek dengan Sudut & Pivot)...', category: 'Objek', disabled: selectedIds.length === 0, action: () => handleOpenRotateModal() },
    { id: 'cmd_color_picker', label: 'Buka Color Picker (HSB / RGB / CMYK / Hex)', category: 'Warna', action: () => setColorPickerTarget(activeColorTarget) },
    { id: 'cmd_dist_h', label: 'Distribusi Jarak Horizontal Sama Rata', category: 'Objek', disabled: selectedIds.length < 2, action: () => handleDistribute('space-h', false) },
    { id: 'cmd_dist_v', label: 'Distribusi Jarak Vertikal Sama Rata', category: 'Objek', disabled: selectedIds.length < 2, action: () => handleDistribute('space-v', false) },
    { id: 'cmd_contour', label: 'Buat Kontur Konsentris (3 Lapis Luar)', category: 'Objek', disabled: selectedIds.length === 0, action: () => handleGenerateContour('outward', 3, 8, '#F59E0B') },
    { id: 'cmd_pathfinder_panel', label: 'Buka/Tutup Panel Pathfinder (Shape Modes & Pathfinders)', category: 'Jendela', shortcut: customShortcuts.cmd_window_pathfinder || 'Shift+Ctrl+F9', action: () => handleToggleFloatingPanel('pathfinder') },
    { id: 'cmd_align_panel', label: 'Buka/Tutup Panel Align', category: 'Jendela', shortcut: customShortcuts.cmd_window_align || 'Shift+F7', action: () => handleToggleFloatingPanel('align') },
    { id: 'cmd_color_panel', label: 'Buka/Tutup Panel Color', category: 'Jendela', shortcut: customShortcuts.cmd_window_color || 'F6', action: () => handleToggleFloatingPanel('color') },
    { id: 'cmd_color_guide_panel', label: 'Buka/Tutup Panel Color Guide', category: 'Jendela', shortcut: customShortcuts.cmd_window_colorGuide || 'Shift+F3', action: () => handleToggleFloatingPanel('colorGuide') },
    { id: 'cmd_gradient_panel', label: 'Buka/Tutup Panel Gradient', category: 'Jendela', shortcut: customShortcuts.cmd_window_gradient || 'Ctrl+F9', action: () => handleToggleFloatingPanel('gradient') },
    { id: 'cmd_graphic_styles_panel', label: 'Buka/Tutup Panel Graphic Styles', category: 'Jendela', shortcut: customShortcuts.cmd_window_graphicStyles || 'Shift+F5', action: () => handleToggleFloatingPanel('graphicStyles') },
    { id: 'cmd_stroke_panel', label: 'Buka/Tutup Panel Stroke', category: 'Jendela', shortcut: customShortcuts.cmd_window_stroke || 'Ctrl+F10', action: () => handleToggleFloatingPanel('stroke') },
    { id: 'cmd_transform_panel', label: 'Buka/Tutup Panel Transform', category: 'Jendela', shortcut: customShortcuts.cmd_window_transform || 'Shift+F8', action: () => handleToggleFloatingPanel('transform') },
    { id: 'cmd_brushes_panel', label: 'Buka/Tutup Panel Brushes', category: 'Jendela', shortcut: customShortcuts.cmd_window_brushes || 'F5', action: () => handleToggleFloatingPanel('brushes') },
    ...(Object.keys(TOOL_LABELS) as ToolId[]).map((tid) => ({
      id: `cmd_tool_${tid}`,
      label: `Alat: ${TOOL_LABELS[tid].split('—')[0].trim()}`,
      category: 'Alat',
      shortcut: customShortcuts[`tool_${tid}` as ShortcutActionId] || undefined,
      action: () => setActiveTool(tid),
    })),
  ], [
    handleExport,
    activeHist.idx,
    activeHist.stack.length,
    handleUndo,
    handleRedo,
    selectedIds.length,
    handleSelectSameFill,
    handleSelectSameStroke,
    handleInvertSelection,
    handleSelectAllText,
    handleQuickDropShadow,
    handleQuickGaussianBlur,
    handleCreateCompoundShape,
    handleToggleLiveRepeater,
    handleToggle3DExtrude,
    handleCheckForUpdates,
    handleOpenRotateModal,
    handleOpenTransformDialog,
    activeColorTarget,
    themeMode,
    customShortcuts,
  ]);

  // Global Keyboard Shortcuts (Adobe Illustrator CC Parity + Customizable)
  useEffect(() => {
    const deleteSelectionOrAnchors = () => {
      if (activeTool === 'direct' && (selectedAnchors.length > 0 || selectedAnchor)) {
        const targets =
          selectedAnchors.length > 0
            ? selectedAnchors
            : selectedAnchor
            ? [selectedAnchor]
            : [];
        if (targets.length === 1) {
          handleDeleteAnchor(targets[0].objectId, targets[0].pointIdx);
        } else if (targets.length > 1) {
          const byObj = new Map<string, number[]>();
          for (const a of targets) {
            const arr = byObj.get(a.objectId) ?? [];
            if (!arr.includes(a.pointIdx)) arr.push(a.pointIdx);
            byObj.set(a.objectId, arr);
          }
          const next = doc.objects.map((o) => {
            const idxs = byObj.get(o.id);
            if (!idxs || o.type !== 'path') return o;
            let curr = o;
            for (const idx of [...idxs].sort((a, b) => b - a)) {
              curr = deleteAnchorPoint(curr, idx);
            }
            return curr;
          });
          commitObjects(next, undefined, 'Hapus Titik Anchor');
          setSelectedAnchor(null);
          setSelectedAnchors([]);
        }
        return;
      }
      if (selectedIds.length > 0) {
        handleDeleteSelected();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        Boolean(target?.isContentEditable);
      if (isInput) return;

      if (shortcutModalOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setShortcutModalOpen(false);
        }
        return;
      }

      if (cititexMockupOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setCititexMockupOpen(false);
        }
        return;
      }

      const meta = e.metaKey || e.ctrlKey;

      if (e.key === 'Escape') {
        if (isolatedGroupId) {
          e.preventDefault();
          const chain = getGroupAncestors(doc.groups ?? [], isolatedGroupId);
          setIsolatedGroupId(chain.length > 1 ? chain[chain.length - 2].id : null);
          return;
        }
        if (drawMode === 'inside') {
          e.preventDefault();
          setDrawMode('normal');
          setDrawInsideTargetId(null);
          setNoticeBanner('Keluar dari Mode Draw Inside.');
          return;
        }
        if (presentationMode) {
          e.preventDefault();
          setPresentationMode(false);
          return;
        }
      }

      if (e.key === 'Enter' && !meta && selectedIds.length > 0 && !rotateModalOpen && !transformDialogKind) {
        if (activeTool === 'rotate') {
          e.preventDefault();
          handleOpenRotateModal();
          return;
        }
        if (activeTool === 'scaleTool' || activeTool === 'freeTransform') {
          e.preventDefault();
          handleOpenTransformDialog('scale');
          return;
        }
        if (activeTool === 'reflect') {
          e.preventDefault();
          handleOpenTransformDialog('reflect');
          return;
        }
        if (activeTool === 'shear') {
          e.preventDefault();
          handleOpenTransformDialog('shear');
          return;
        }
        if (activeTool === 'select') {
          e.preventDefault();
          handleOpenTransformDialog('move');
          return;
        }
      }

      if (e.key === 'Backspace' && !meta && !e.altKey) {
        e.preventDefault();
        deleteSelectionOrAnchors();
        return;
      }

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && !meta && !e.altKey) {
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        const activeAnchorList =
          selectedAnchors.length > 0
            ? selectedAnchors
            : selectedAnchor
            ? [selectedAnchor]
            : [];
        if (activeTool === 'direct' && activeAnchorList.length > 0) {
          e.preventDefault();
          const groupedByObj = new Map<string, number[]>();
          for (const item of activeAnchorList) {
            const list = groupedByObj.get(item.objectId) ?? [];
            if (!list.includes(item.pointIdx)) list.push(item.pointIdx);
            groupedByObj.set(item.objectId, list);
          }
          commitObjects(
            doc.objects.map((o) => {
              const idxs = groupedByObj.get(o.id);
              return o.type === 'path' && idxs ? translateSelectedAnchors(o, idxs, dx, dy) : o;
            }),
            undefined,
            'Geser Titik Anchor'
          );
          return;
        }
        if (selectedIds.length > 0) {
          e.preventDefault();
          commitObjects(
            doc.objects.map((o) => (selectedIds.includes(o.id) ? translateObject(o, dx, dy) : o)),
            undefined,
            'Geser Objek'
          );
          return;
        }
      }

      const matchedAction = matchEventToShortcutAction(e, customShortcuts);
      if (matchedAction) {
        // Handle special tool-rail color & mode actions first
        switch (matchedAction) {
          case 'tool_toggleFillStroke':
            setActiveColorTarget((t) => (t === 'fill' ? 'stroke' : 'fill'));
            return;
          case 'tool_swapFillStroke':
            handleSwapFillStroke();
            return;
          case 'tool_defaultColors':
            handleResetColors();
            return;
          case 'tool_applySolid':
            handleApplySolidColor();
            return;
          case 'tool_applyGradient':
            handleApplyGradientColor();
            return;
          case 'tool_clearColor':
            handleClearActiveColor();
            return;
          case 'tool_drawMode':
            handleToggleDrawMode();
            return;
          case 'tool_screenMode':
            setPresentationMode((v) => !v);
            return;
          // File Commands
          case 'cmd_file_new':
            e.preventDefault();
            setNewDocModal(true);
            return;
          case 'cmd_file_newTemplate':
            e.preventDefault();
            setShowcaseGalleryOpen(true);
            return;
          case 'cmd_file_open':
            e.preventDefault();
            setOpenError(null);
            setOpenFileModal(true);
            return;
          case 'cmd_file_close':
            e.preventDefault();
            if (documents.length <= 1) {
              handleResetWorkspace();
            } else {
              const remaining = documents.filter((d) => d.id !== doc.id);
              setDocuments(remaining);
              const nextDoc = remaining[remaining.length - 1];
              setActiveDocId(nextDoc.id);
              setSelectedIds([]);
              setActiveLayerId(nextDoc.layers[0]?.id ?? 'layer_1');
              fitArtboard(nextDoc.artboard);
            }
            return;
          case 'cmd_file_save':
            e.preventDefault();
            handleExport('ai');
            return;
          case 'cmd_file_saveAs':
          case 'cmd_file_saveCopy':
          case 'cmd_file_export':
          case 'cmd_file_exportScreens':
          case 'cmd_file_package':
            e.preventDefault();
            setExportModal(true);
            return;
          case 'cmd_file_revert':
            e.preventDefault();
            handleResetWorkspace();
            return;
          case 'cmd_file_place':
            e.preventDefault();
            handlePlaceSampleImage();
            return;
          case 'cmd_file_docSetup':
          case 'cmd_file_print':
            e.preventDefault();
            setPrintModalTab('setup');
            setPrintModalOpen(true);
            return;
          case 'cmd_file_fileInfo':
            e.preventDefault();
            setPrintModalTab('preflight');
            setPrintModalOpen(true);
            return;
          // Edit Commands
          case 'cmd_edit_undo':
            e.preventDefault();
            handleUndo();
            return;
          case 'cmd_edit_redo':
            e.preventDefault();
            handleRedo();
            return;
          case 'cmd_edit_cut':
            e.preventDefault();
            handleCutSelected();
            return;
          case 'cmd_edit_copy':
            e.preventDefault();
            handleCopySelected();
            return;
          case 'cmd_edit_paste':
            e.preventDefault();
            handlePaste('normal');
            return;
          case 'cmd_edit_pasteFront':
            e.preventDefault();
            handlePaste('front');
            return;
          case 'cmd_edit_pasteBack':
            e.preventDefault();
            handlePaste('back');
            return;
          case 'cmd_edit_pastePlace':
            e.preventDefault();
            handlePaste('place');
            return;
          case 'cmd_edit_duplicate':
            e.preventDefault();
            handleDuplicateSelected();
            return;
          case 'cmd_edit_clear':
            e.preventDefault();
            deleteSelectionOrAnchors();
            return;
          case 'cmd_edit_findReplace':
            e.preventDefault();
            setFindReplaceModalOpen(true);
            return;
          case 'cmd_edit_colorSettings':
            e.preventDefault();
            setPrintModalTab('color');
            setPrintModalOpen(true);
            return;
          case 'cmd_edit_keyboardShortcuts':
            e.preventDefault();
            setShortcutModalOpen(true);
            return;
          case 'cmd_edit_preferences':
            e.preventDefault();
            setRecoveryModalTab('history');
            setRecoveryModalOpen(true);
            return;
          // Object Commands
          case 'cmd_object_move':
            e.preventDefault();
            handleOpenTransformDialog('move');
            return;
          case 'cmd_object_transformEach':
            e.preventDefault();
            if (selectedIds.length > 0) setTransformEachOpen(true);
            return;
          case 'cmd_object_bringFront':
            e.preventDefault();
            handleArrange('front');
            return;
          case 'cmd_object_bringForward':
            e.preventDefault();
            handleArrange('forward');
            return;
          case 'cmd_object_sendBackward':
            e.preventDefault();
            handleArrange('backward');
            return;
          case 'cmd_object_sendBack':
            e.preventDefault();
            handleArrange('back');
            return;
          case 'cmd_object_group':
            e.preventDefault();
            handleGroupSelected();
            return;
          case 'cmd_object_ungroup':
            e.preventDefault();
            handleUngroupSelected();
            return;
          case 'cmd_object_lock':
            e.preventDefault();
            handleLockSelected();
            return;
          case 'cmd_object_unlockAll':
            e.preventDefault();
            handleUnlockAll();
            return;
          case 'cmd_object_hide':
            e.preventDefault();
            handleHideSelected();
            return;
          case 'cmd_object_showAll':
            e.preventDefault();
            handleShowAllHidden();
            return;
          case 'cmd_object_join':
            e.preventDefault();
            handleJoinPaths();
            return;
          case 'cmd_object_average':
            e.preventDefault();
            handleOpenPathDialog('average');
            return;
          case 'cmd_object_offsetPath':
            e.preventDefault();
            handleOpenOffsetPathModal('path', 'offset');
            return;
          case 'cmd_object_blendMake':
            e.preventDefault();
            handleCreateBlend();
            return;
          case 'cmd_object_clipMask':
            e.preventDefault();
            handleMakeClippingMask();
            return;
          case 'cmd_object_releaseClipMask':
            e.preventDefault();
            handleReleaseClippingMask();
            return;
          case 'cmd_object_compoundMake':
            e.preventDefault();
            handleMakeCompoundPath();
            return;
          case 'cmd_object_compoundRelease':
            e.preventDefault();
            handleReleaseCompoundPath();
            return;
          // Type Commands
          case 'cmd_type_createOutlines':
            e.preventDefault();
            handleConvertTextToOutlines();
            return;
          case 'cmd_type_character':
            e.preventDefault();
            setFontManagerModalOpen((v) => !v);
            return;
          case 'cmd_type_glyphs':
            e.preventDefault();
            setGlyphsModalOpen((v) => !v);
            return;
          // Select Commands
          case 'cmd_select_all':
            e.preventDefault();
            handleSelectAll();
            return;
          case 'cmd_select_deselect':
            e.preventDefault();
            setSelectedIds([]);
            setSelectedAnchor(null);
            return;
          case 'cmd_select_inverse':
            e.preventDefault();
            handleInvertSelection();
            return;
          case 'cmd_select_allText':
            e.preventDefault();
            handleSelectAllText();
            return;
          // Effect Commands
          case 'cmd_effect_applyLast':
            e.preventDefault();
            handleApplyLastEffect();
            return;
          case 'cmd_effect_lastDialog':
            e.preventDefault();
            handleQuickDropShadow();
            return;
          // View Commands
          case 'cmd_view_outline':
            e.preventDefault();
            setOutlineMode((v) => !v);
            return;
          case 'cmd_view_overprint':
            e.preventDefault();
            handleUpdatePrintSettings({
              ...docPrintSettings,
              overprintPreview: !docPrintSettings.overprintPreview,
            });
            return;
          case 'cmd_view_pixelPreview':
            e.preventDefault();
            setPixelPreview((v) => !v);
            return;
          case 'cmd_view_presentation':
            e.preventDefault();
            setPresentationMode((v) => !v);
            return;
          case 'cmd_view_zoomIn':
            e.preventDefault();
            setZoom((z) => Math.min(8, Number((z * 1.25).toFixed(3))));
            return;
          case 'cmd_view_zoomOut':
            e.preventDefault();
            setZoom((z) => Math.max(0.1, Number((z * 0.8).toFixed(3))));
            return;
          case 'cmd_view_fitArtboard':
            e.preventDefault();
            fitArtboard(doc.artboard);
            return;
          case 'cmd_view_actualSize':
            e.preventDefault();
            setZoom(1);
            return;
          case 'cmd_view_smartGuides':
            e.preventDefault();
            setSmartGuides((v) => !v);
            return;
          case 'cmd_view_rulers':
            e.preventDefault();
            setShowRulers((v) => !v);
            return;
          case 'cmd_view_guides':
            e.preventDefault();
            updateActiveDoc((d) => ({ ...d, showGuides: !(d.showGuides ?? true) }));
            return;
          case 'cmd_view_lockGuides':
            e.preventDefault();
            updateActiveDoc((d) => ({ ...d, guidesLocked: !(d.guidesLocked ?? false) }));
            return;
          case 'cmd_view_grid':
            e.preventDefault();
            setShowGrid((v) => !v);
            return;
          case 'cmd_view_snapGrid':
            e.preventDefault();
            setSnapToGrid((v) => !v);
            return;
          case 'cmd_view_snapPoint':
            e.preventDefault();
            setSnapToPoint((v) => !v);
            return;
          // Window & Help Commands
          case 'cmd_window_brushes':
            e.preventDefault();
            handleToggleFloatingPanel('brushes');
            return;
          case 'cmd_window_graphicStyles':
            e.preventDefault();
            handleToggleFloatingPanel('graphicStyles');
            return;
          case 'cmd_window_color':
            e.preventDefault();
            handleToggleFloatingPanel('color');
            return;
          case 'cmd_window_appearance':
            e.preventDefault();
            handleToggleFloatingPanel('appearance');
            return;
          case 'cmd_window_colorGuide':
            e.preventDefault();
            handleToggleFloatingPanel('colorGuide');
            return;
          case 'cmd_window_layers':
            e.preventDefault();
            setInspectorCollapsed(false);
            setInspectorTab('layers');
            return;
          case 'cmd_window_align':
            e.preventDefault();
            handleToggleFloatingPanel('align');
            return;
          case 'cmd_window_info':
          case 'cmd_window_transform':
            e.preventDefault();
            handleToggleFloatingPanel('transform');
            return;
          case 'cmd_window_gradient':
            e.preventDefault();
            handleToggleFloatingPanel('gradient');
            return;
          case 'cmd_window_pathfinder':
            e.preventDefault();
            handleToggleFloatingPanel('pathfinder');
            return;
          case 'cmd_window_stroke':
            e.preventDefault();
            handleToggleFloatingPanel('stroke');
            return;
          case 'cmd_window_symbols':
            e.preventDefault();
            setInspectorCollapsed(false);
            setInspectorTab('assets');
            return;
          case 'cmd_help_search':
            e.preventDefault();
            setCommandSearchOpen((v) => !v);
            return;
          default:
            if (matchedAction.startsWith('tool_')) {
              setActiveTool(matchedAction.slice(5) as ToolId);
              return;
            }
            break;
        }
      }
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
    handleInvertSelection,
    handleSelectAllText,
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
    doc.id,
    doc.groups,
    doc.objects,
    documents,
    docPrintSettings,
    handleUpdatePrintSettings,
    activeTool,
    selectedAnchor,
    selectedAnchors,
    isolatedGroupId,
    drawMode,
    handleDuplicateSelected,
    handleGroupSelected,
    handleUngroupSelected,
    handleDeleteSelected,
    handleSwapFillStroke,
    handleResetColors,
    handleApplySolidColor,
    handleApplyGradientColor,
    handleToggleDrawMode,
    handleClearActiveColor,
    selectedIds,
    commitObjects,
    handleExport,
    customShortcuts,
    presentationMode,
    shortcutModalOpen,
    cititexMockupOpen,
    rotateModalOpen,
    transformDialogKind,
    handleOpenRotateModal,
    handleOpenTransformDialog,
    handleToggleFloatingPanel,
    handleApplyLastEffect,
    handleQuickDropShadow,
    handleHideSelected,
    handleShowAllHidden,
    handleOpenPathDialog,
    handleOpenOffsetPathModal,
    handleResetWorkspace,
    handlePlaceSampleImage,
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

  const toolDisplayFill =
    activeTool === 'livePaint'
      ? activeFill
      : selectedObjects.length > 0
      ? selectedObjects[0].fill
      : activeFill;
  const toolDisplayStroke =
    selectedObjects.length > 0 ? selectedObjects[0].stroke : activeStroke;

  const drawInsideEligible = useMemo(() => {
    if (selectedObjects.length !== 1) return false;
    const target = selectedObjects[0];
    return target.type !== 'text' && target.type !== 'image' && target.type !== 'symbol';
  }, [selectedObjects]);

  useEffect(() => {
    if (selectedObjects.length === 1 && selectedObjects[0].type === 'text') {
      const txt = selectedObjects[0];
      setActiveFontFamily(txt.fontFamily);
      setActiveFontWeight(txt.fontWeight || '600');
      setActiveFontStyle(txt.fontStyle ?? 'normal');
      setActiveFontSize(txt.fontSize);
      setActiveTextAlign(txt.textAlign ?? 'left');
      void ensureLocalOpenTypeFontLoaded(txt.fontFamily, txt.fontWeight || '400', txt.fontStyle ?? 'normal');
    }
  }, [selectedObjects]);

  useEffect(() => {
    void ensureLocalOpenTypeFontLoaded(activeFontFamily, activeFontWeight, activeFontStyle);
  }, [activeFontFamily, activeFontWeight, activeFontStyle]);

  useEffect(() => {
    try {
      localStorage.setItem('naysoft_vecta_recent_fonts_v1', JSON.stringify(recentFontFamilies));
    } catch {
      // Ignore storage errors
    }
  }, [recentFontFamilies]);

  const handleChangeTextCharacter = useCallback(
    (patch: TextCharacterPatch) => {
      if (patch.fontFamily !== undefined) {
        const fam = patch.fontFamily;
        setActiveFontFamily(fam);
        void ensureLocalOpenTypeFontLoaded(fam);
        setRecentFontFamilies((prev) => {
          const filtered = prev.filter((item) => item.toLowerCase() !== fam.toLowerCase());
          return [fam, ...filtered].slice(0, 6);
        });
      }
      if (patch.fontWeight !== undefined) setActiveFontWeight(patch.fontWeight);
      if (patch.fontStyle !== undefined) setActiveFontStyle(patch.fontStyle);
      if (patch.fontSize !== undefined) setActiveFontSize(patch.fontSize);
      if (patch.textAlign !== undefined) setActiveTextAlign(patch.textAlign);

      if (selectedIds.length > 0) {
        let changed = false;
        const nextObjects = doc.objects.map((o) => {
          if (!selectedIds.includes(o.id) || o.type !== 'text') return o;
          changed = true;
          return {
            ...o,
            ...(patch.fontFamily !== undefined ? { fontFamily: patch.fontFamily } : {}),
            ...(patch.fontWeight !== undefined ? { fontWeight: patch.fontWeight } : {}),
            ...(patch.fontStyle !== undefined ? { fontStyle: patch.fontStyle } : {}),
            ...(patch.fontSize !== undefined ? { fontSize: patch.fontSize } : {}),
            ...(patch.textAlign !== undefined ? { textAlign: patch.textAlign } : {}),
          };
        });
        if (changed) {
          commitObjects(nextObjects, undefined, 'Ubah Tipografi');
        }
      }
    },
    [selectedIds, doc.objects, commitObjects]
  );

  return (
    <div className="studio-shell h-screen w-screen flex flex-col bg-[#252525] text-[#F2F2F2] overflow-hidden">
      {!presentationMode && (
      <TopBar
        title={doc.title}
        sourceFormat={doc.sourceFormat}
        onTitleChange={(title) => updateActiveDoc((d) => ({ ...d, title }))}
        zoom={zoom}
        onZoomChange={setZoom}
        onFitArtboard={() => fitArtboard(doc.artboard)}
        canUndo={penHistoryState.canUndo || activeHist.idx > 0}
        canRedo={penHistoryState.canRedo || activeHist.idx < activeHist.stack.length - 1}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onOpenNewDoc={() => setNewDocModal(true)}
        onOpenFileModal={() => {
          setOpenError(null);
          setOpenFileModal(true);
        }}
        onOpenExportModal={() => setExportModal(true)}
        onOpenAiVectorModal={() => setAiVectorModalOpen(true)}
        onResetWorkspace={handleResetWorkspace}
        hasSelection={selectedIds.length > 0}
        canClippingMask={selectedIds.length >= 2}
        hasClippingMask={selectedObjects.some((o) => Boolean(o.clipGroupId))}
        canPaste={clipboard.length > 0}
        onCutSelected={handleCutSelected}
        onCopySelected={handleCopySelected}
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
        onOpenOffsetPath={(mode, preset) => handleOpenOffsetPathModal(mode ?? 'path', preset ?? 'offset')}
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
        onApplyEnvelopePreset={(preset) => void handleOpenWarpDialog(preset)}
        onMakeEnvelopeMesh={() => handleMakeEnvelopeMesh(3, 3)}
        onExpandEnvelope={handleExpandEnvelope}
        onReleaseEnvelope={handleReleaseEnvelope}
        onCreateGradientMesh={() => handleCreateGradientMesh(3, 3)}
        showGrid={showGrid}
        onToggleGrid={() => setShowGrid((v) => !v)}
        snapToGrid={snapToGrid}
        onToggleSnap={() => setSnapToGrid((v) => !v)}
        snapToPixel={snapToPixel}
        onToggleSnapToPixel={() => setSnapToPixel((v) => !v)}
        snapToPoint={snapToPoint}
        onToggleSnapToPoint={() => setSnapToPoint((v) => !v)}
        pixelPreview={pixelPreview}
        onTogglePixelPreview={() => setPixelPreview((v) => !v)}
        presentationMode={presentationMode}
        onTogglePresentationMode={() => setPresentationMode((v) => !v)}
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
        onClearGuides={() => commitDocumentSnapshot({ guides: [] }, 'Hapus Semua Guide')}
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
        onDeselectAll={handleDeselectAll}
        onInvertSelection={handleInvertSelection}
        onSelectSameFill={handleSelectSameFill}
        onSelectSameStroke={handleSelectSameStroke}
        onSelectAllText={handleSelectAllText}
        onQuickDropShadow={handleQuickDropShadow}
        onQuickGaussianBlur={handleQuickGaussianBlur}
        onClearEffects={handleClearEffects}
        workspacePreset={workspacePreset}
        onApplyWorkspacePreset={handleApplyWorkspacePreset}
        inspectorCollapsed={inspectorCollapsed}
        onToggleInspectorCollapsed={() => setInspectorCollapsed((v) => !v)}
        onFocusInspectorTab={(tab) => {
          setInspectorCollapsed(false);
          setInspectorTab(tab);
        }}
        themeMode={themeMode}
        onToggleThemeMode={() =>
          setThemeMode((t) =>
            t === 'illustrator'
              ? 'mediumDark'
              : t === 'mediumDark'
              ? 'dark'
              : t === 'dark'
              ? 'light'
              : 'illustrator'
          )
        }
        onSelectThemeMode={setThemeMode}
        showControlBar={showControlBar}
        onToggleControlBar={() => setShowControlBar((v) => !v)}
        onOpenCommandSearch={() => setCommandSearchOpen(true)}
        onOpenShortcutSettings={() => setShortcutModalOpen(true)}
        onOpenHelpModal={() => setHelpModalOpen(true)}
        onOpenRecoveryModal={(tab = 'recovery') => {
          setRecoveryModalTab(tab);
          setRecoveryModalOpen(true);
        }}
        onOpenPrintSignModal={(tab = 'cutContour') => {
          setPrintSignTab(tab);
          setPrintSignOpen(true);
        }}
        onOpenPluginModal={() => setPluginModalOpen(true)}
        onOpenToolbarSettings={() => setToolbarModalOpen(true)}
        onOpenGlyphsModal={() => setGlyphsModalOpen(true)}
        floatingPanels={floatingPanels}
        onToggleFloatingPanel={handleToggleFloatingPanel}
        cloudUserEmail={cloudUser?.email ?? null}
        collabConnected={collabStatus === 'connected'}
        collabParticipantCount={collabParticipants.length}
        onOpenCloudModal={(tab = 'cloudSync') => {
          setCloudModalTab(tab);
          setCloudModalOpen(true);
        }}
        onDistribute={handleDistribute}
        onOpenTransformEach={() => setTransformEachOpen(true)}
        onOpenRotateModal={() => handleOpenRotateModal()}
        onOpenTransformDialog={(kind) => handleOpenTransformDialog(kind)}
        onGenerateContour={(dir, steps, offset) => handleGenerateContour(dir, steps, offset, '#F59E0B')}
        onOpenRecolorModal={() => setRecolorModalOpen(true)}
        onOpenGraphModal={() => setGraphModalOpen(true)}
        onOpenMacroModal={() => setMacroModalOpen(true)}
        onOpenPerspectiveGridModal={() => setPerspectiveGridModalOpen(true)}
        onCreateCompoundShape={() => handleCreateCompoundShape('unite')}
        onToggleLiveRepeater={handleToggleLiveRepeater}
        onToggle3DExtrude={handleToggle3DExtrude}
        viewRotationDeg={viewRotationDeg}
        onResetViewRotation={() => setViewRotationDeg(0)}
        desktopPlatform={desktopInfo?.platform ?? null}
        onOpenUpdateModal={() => {
          setUpdateModalOpen(true);
          if (
            updaterState.status === 'idle' ||
            updaterState.status === 'not-available' ||
            updaterState.status === 'error'
          ) {
            void handleCheckForUpdates();
          }
        }}
        updateAvailableVersion={
          updaterState.status === 'available' || updaterState.status === 'downloaded'
            ? updaterState.latestVersion ?? null
            : null
        }
        onOpenShowcaseGallery={() => setShowcaseGalleryOpen(true)}
        onStartTutorialTour={() => {
          setShowTourPrompt(false);
          setTutorialTourOpen(true);
        }}
        onOpenAboutModal={() => setAboutModalOpen(true)}
        onOpenCititexMockup={() => setCititexMockupOpen(true)}
        onSaveDocument={() => handleExport('ai')}
        onQuickExportPng={() => handleExport('png', 2)}
        onCloseActiveDoc={() => {
          if (documents.length <= 1) {
            handleResetWorkspace();
            return;
          }
          const remaining = documents.filter((d) => d.id !== doc.id);
          setDocuments(remaining);
          const nextDoc = remaining[remaining.length - 1];
          setActiveDocId(nextDoc.id);
          setSelectedIds([]);
          setActiveLayerId(nextDoc.layers[0]?.id ?? 'layer_1');
          fitArtboard(nextDoc.artboard);
        }}
        onPaste={() => handlePaste('normal')}
        onPasteInFront={() => handlePaste('front')}
        onPasteInBack={() => handlePaste('back')}
        onPasteInPlace={() => handlePaste('place')}
        onOpenSimplifyModal={() => handleOpenPathDialog('simplify')}
        onOpenAverageModal={() => handleOpenPathDialog('average')}
        onOpenSplitGridModal={() => handleOpenPathDialog('splitGrid')}
        onOpenObjectsOnPathModal={() => handleOpenPathDialog('objectsOnPath')}
        onOpenCleanUpModal={() => handleOpenPathDialog('cleanUp')}
        onSelectSameFillAndStroke={handleSelectSameFillAndStroke}
        onSelectSameStrokeWeight={handleSelectSameStrokeWeight}
        onSelectSameOpacity={handleSelectSameOpacity}
        onApplyLastEffect={handleApplyLastEffect}
        lastEffectLabel={lastEffectSpec?.label ?? null}
        onConvertToTargetShape={handleConvertShapeTarget}
        onHideSelected={handleHideSelected}
        shortcuts={customShortcuts}
        onShowAll={handleShowAllHidden}
        onGroupSelected={handleGroupSelected}
        onUngroupSelected={handleUngroupSelected}
        onAlignSelected={(mode) => handleAlign(mode, selectedIds.length <= 1)}
        onQuickPathfinder={handlePathfinder}
        onAddArtboard={handleAddArtboard}
        documentColorSpace={
          getIccProfile(docPrintSettings.iccProfileId, doc.customIccProfiles ?? []).colorSpace === 'RGB'
            ? 'RGB'
            : 'CMYK'
        }
        onChangeDocumentColorSpace={(cs) =>
          handleUpdatePrintSettings({
            ...docPrintSettings,
            iccProfileId: cs === 'RGB' ? 'srgb' : 'fogra39',
          })
        }
        recentFontFamilies={recentFontFamilies}
        activeFontSize={activeFontSize}
        onChangeTextCharacter={handleChangeTextCharacter}
        onChangeTextCase={handleChangeTextCase}
        onSetTextOrientation={handleSetTextOrientation}
        smartGuides={smartGuides}
        onToggleSmartGuides={() => setSmartGuides((v) => !v)}
        documents={documents.map((d) => ({
          id: d.id,
          title: d.title,
          sourceFormat: d.sourceFormat,
        }))}
        activeDocId={doc.id}
        onSelectDoc={(id) => {
          const target = documents.find((d) => d.id === id);
          if (!target) return;
          setActiveDocId(id);
          setSelectedIds([]);
          setActiveLayerId(target.layers[0]?.id ?? 'layer_1');
          fitArtboard(target.artboard);
        }}
      />
      )}

      {/* Illustrator Document Tabs + Contextual Control Bar */}
      {!presentationMode && (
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
        onReorderDocs={handleReorderDocs}
        onCopySelectionToDoc={handleCopySelectionToDoc}
        activeTool={activeTool}
        selectedObjects={selectedObjects}
        selectedAnchor={selectedAnchor}
        selectedAnchors={selectedAnchors}
        onConvertSelectedAnchors={handleConvertSelectedAnchors}
        onDeleteSelectedAnchors={handleDeleteSelectedAnchors}
        onJoinSelectedPaths={handleJoinPaths}
        onRoundSelectedAnchors={handleRoundSelectedAnchors}
        swatches={doc.swatches ?? DEFAULT_SWATCHES}
        onApplyWidthProfile={(profileId) => {
          if (profileId === 'uniform') handleResetWidthProfile();
          else handleApplyWidthProfilePreset(profileId);
        }}
        onOpenDocumentSetup={() => {
          setPrintModalTab('setup');
          setPrintModalOpen(true);
        }}
        onOpenPreferences={() => {
          setRecoveryModalTab('history');
          setRecoveryModalOpen(true);
        }}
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
            appendMacroStep('style', hex ? `Fill ${hex}` : 'Hapus Fill', { fill: hex });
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
            appendMacroStep(
              'style',
              hex ? `Stroke ${hex}` : 'Hapus Stroke',
              hex ? { stroke: hex } : { stroke: null, strokeWidth: 0 }
            );
          }
        }}
        onChangeStrokeWidth={(w) => {
          setActiveStrokeWidth(w);
          if (selectedIds.length > 0) {
            commitObjects(
              doc.objects.map((o) =>
                selectedIds.includes(o.id)
                  ? { ...o, strokeWidth: w, stroke: w > 0 ? o.stroke ?? ILLUSTRATOR_DEFAULT_STROKE : null }
                  : o
              )
            );
            appendMacroStep('style', `Tebal Stroke ${w}pt`, { strokeWidth: w });
          }
        }}
        onChangeStrokeDash={(dash) => {
          if (selectedIds.length > 0) {
            commitObjects(
              doc.objects.map((o) =>
                selectedIds.includes(o.id)
                  ? {
                      ...o,
                      strokeDash: dash,
                      strokeDashArray: dash === 'solid' ? undefined : o.strokeDashArray,
                    }
                  : o
              )
            );
            appendMacroStep('style', `Gaya Garis ${dash}`, { strokeDash: dash });
          }
        }}
        onChangeStrokeProps={(patch) => {
          if (patch.stroke !== undefined) setActiveStroke(patch.stroke);
          if (patch.strokeWidth !== undefined) setActiveStrokeWidth(patch.strokeWidth);
          if (selectedIds.length > 0) {
            const next = applyStrokePatchToObjects(
              doc.objects,
              selectedIds,
              patch,
              ILLUSTRATOR_DEFAULT_STROKE
            );
            if (next !== doc.objects) {
              commitObjects(next, undefined, 'Ubah Properti Stroke');
              appendMacroStep('style', 'Ubah Properti Stroke', {
                ...(patch.stroke !== undefined ? { stroke: patch.stroke } : {}),
                ...(patch.strokeWidth !== undefined ? { strokeWidth: patch.strokeWidth } : {}),
                ...(patch.strokeDash !== undefined ? { strokeDash: patch.strokeDash } : {}),
              });
            }
          }
        }}
        onChangeOpacity={(pct) => {
          if (selectedIds.length > 0) {
            commitObjects(
              doc.objects.map((o) =>
                selectedIds.includes(o.id) ? { ...o, opacity: pct / 100 } : o
              )
            );
            appendMacroStep('style', `Opasitas ${pct}%`, { opacity: pct / 100 });
          }
        }}
        onUpdateSelectedBounds={(patch) => {
          if (selectedObjects.length === 0) return;
          const curBox = getMultiBounds(selectedObjects);
          if (!curBox) return;
          const targetBox = {
            x: patch.x ?? curBox.x,
            y: patch.y ?? curBox.y,
            width: Math.max(2, patch.width ?? curBox.width),
            height: Math.max(2, patch.height ?? curBox.height),
          };
          const dx = targetBox.x - curBox.x;
          const dy = targetBox.y - curBox.y;
          const scaleX = curBox.width > 0.001 ? targetBox.width / curBox.width : 1;
          const scaleY = curBox.height > 0.001 ? targetBox.height / curBox.height : 1;
          const resizing = patch.width !== undefined || patch.height !== undefined;
          commitObjects(
            doc.objects.map((o) => {
              if (!selectedIds.includes(o.id)) return o;
              if (!resizing) {
                return translateObject(o, dx, dy);
              }
              const ob = getObjectBounds(o);
              return scaleObjectToBounds(o, {
                x: targetBox.x + (ob.x - curBox.x) * scaleX,
                y: targetBox.y + (ob.y - curBox.y) * scaleY,
                width: Math.max(2, ob.width * scaleX),
                height: Math.max(2, ob.height * scaleY),
              });
            })
          );
        }}
        onChangeRotation={(deg) => {
          if (selectedIds.length > 0) {
            commitObjects(
              doc.objects.map((o) => (selectedIds.includes(o.id) ? { ...o, rotation: deg } : o))
            );
          }
        }}
        onAlignSelected={(mode) => handleAlign(mode, selectedIds.length === 1)}
        onGroupSelected={handleGroupSelected}
        onUngroupSelected={handleUngroupSelected}
        onConvertToPath={handleConvertToPath}
        onCreateTextOutlines={handleConvertTextToOutlines}
        onExpandAppearance={handleExpandAppearance}
        onOutlineStroke={handleOutlineStroke}
        onOpenImageTrace={(preset) => {
          if (preset) setImageTraceInitialPreset(preset);
          setImageTraceOpen(true);
        }}
        onQuickImageTrace={(preset) => void handleQuickImageTrace(preset)}
        onCreateImageMask={handleCreateImageMask}
        outlineMode={outlineMode}
        onToggleOutline={() => setOutlineMode((v) => !v)}
        smartGuides={smartGuides}
        onToggleSmartGuides={() => setSmartGuides((v) => !v)}
        snapToGrid={snapToGrid}
        onToggleSnapToGrid={() => setSnapToGrid((v) => !v)}
        snapToPixel={snapToPixel}
        onToggleSnapToPixel={() => setSnapToPixel((v) => !v)}
        snapToPoint={snapToPoint}
        onToggleSnapToPoint={() => setSnapToPoint((v) => !v)}
        showGrid={showGrid}
        onToggleShowGrid={() => setShowGrid((v) => !v)}
        allFonts={allFonts}
        recentFontFamilies={recentFontFamilies}
        activeFontFamily={activeFontFamily}
        activeFontWeight={activeFontWeight}
        activeFontStyle={activeFontStyle}
        activeFontSize={activeFontSize}
        activeTextAlign={activeTextAlign}
        onChangeTextCharacter={handleChangeTextCharacter}
        onOpenFontManager={() => setFontManagerModalOpen(true)}
        systemFontCount={systemFonts.length}
        localFontStatus={localFontStatus}
        onLoadLocalFonts={handleLoadLocalFonts}
        onOpenColorPicker={(target) => setColorPickerTarget(target)}
        showOptionsStrip={showControlBar}
        zoom={zoom}
        colorSpaceLabel={getIccProfile(docPrintSettings.iccProfileId, doc.customIccProfiles ?? []).colorSpace}
        onUpdateCornerRadius={(rx) => {
          if (selectedIds.length === 0) return;
          commitObjects(
            doc.objects.map((o) =>
              selectedIds.includes(o.id) && o.type === 'rect'
                ? { ...o, rx: Math.min(rx, Math.min(o.width, o.height) / 2) }
                : o
            ),
            undefined,
            'Ubah Corner Radius'
          );
        }}
        onUpdatePolygonProps={(patch) => {
          if (selectedIds.length === 0) return;
          commitObjects(
            doc.objects.map((o) =>
              selectedIds.includes(o.id) && o.type === 'polygon'
                ? {
                    ...o,
                    ...(patch.sides !== undefined ? { sides: patch.sides } : {}),
                    ...(patch.innerRadius !== undefined ? { innerRadius: patch.innerRadius } : {}),
                  }
                : o
            ),
            undefined,
            'Ubah Properti Polygon / Star'
          );
        }}
      />
      )}

      {/* Main Studio Workspace */}
      <div className="flex-1 flex min-h-0 relative">
        {!presentationMode && (
        <ToolRail
          activeTool={activeTool}
          onSelectTool={setActiveTool}
          onDoubleClickTool={(tool) => {
            if (tool === 'rotate') {
              handleOpenRotateModal();
            } else if (tool === 'select') {
              handleOpenTransformDialog('move');
            } else if (tool === 'scaleTool' || tool === 'freeTransform') {
              handleOpenTransformDialog('scale');
            } else if (tool === 'reflect') {
              handleOpenTransformDialog('reflect');
            } else if (tool === 'shear') {
              handleOpenTransformDialog('shear');
            }
          }}
          activeFill={toolDisplayFill}
          activeStroke={toolDisplayStroke}
          activeColorTarget={activeColorTarget}
          onSetColorTarget={setActiveColorTarget}
          onOpenColorPicker={(target) => setColorPickerTarget(target)}
          swatches={doc.swatches ?? DEFAULT_SWATCHES}
          onChangeColorHex={handleToolRailColorChange}
          onSwapFillStroke={handleSwapFillStroke}
          onResetColors={handleResetColors}
          onClearActiveColor={handleClearActiveColor}
          hiddenTools={hiddenTools}
          drawMode={drawMode}
          drawInsideEligible={drawInsideEligible}
          onToggleDrawMode={handleToggleDrawMode}
          onToggleScreenMode={() => setPresentationMode((v) => !v)}
          onApplySolidColor={handleApplySolidColor}
          onApplyGradientColor={handleApplyGradientColor}
          onOpenToolbarSettings={() => setToolbarModalOpen(true)}
          shortcuts={customShortcuts}
        />
        )}

        <main data-tour="canvas" className="flex-1 flex flex-col min-w-0 relative">
          {presentationMode && (
            <button
              type="button"
              onClick={() => setPresentationMode(false)}
              className="absolute top-3 right-3 z-40 px-3 py-1.5 rounded-lg bg-[#1C1D21]/90 hover:bg-[#2F80ED] border border-[#32353D] text-xs font-medium text-white shadow-xl transition-colors"
            >
              Keluar Mode Presentasi (Esc / Shift+F)
            </button>
          )}
          {isRecordingMacro && !macroModalOpen && (
            <div
              role="region"
              aria-label="Kontrol Rekam Makro Aktif"
              className="absolute top-9 left-1/2 -translate-x-1/2 z-40 bg-[#1C1D21]/95 border border-[#EF4444]/60 rounded-lg px-3 py-1.5 text-xs text-white shadow-2xl flex items-center gap-2.5"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444] animate-pulse shrink-0" />
              <span className="font-medium whitespace-nowrap">
                REC Makro ({recordingSteps.length} langkah)
              </span>
              {recordingSteps.length > 0 && (
                <span className="text-[11px] text-[#FCA5A5] max-w-[180px] truncate hidden sm:inline">
                  · Terakhir: {recordingSteps[recordingSteps.length - 1].label}
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setIsRecordingMacro(false);
                  if (recordingSteps.length > 0) {
                    const created = createMacroRecord(pendingMacroName, recordingSteps);
                    setMacros((prev) => [created, ...prev]);
                    setLastSavedMacroId(created.id);
                    setRecordingSteps([]);
                    setMacroModalOpen(true);
                    setNoticeBanner(
                      `Makro "${created.name}" (${created.steps.length} langkah) disimpan di Daftar Makro Aplikasi.`
                    );
                  } else {
                    setMacroModalOpen(true);
                    setNoticeBanner(
                      'Belum ada aksi yang terekam — pilih objek lalu ubah warna, transformasi, atau efek sebelum Stop.'
                    );
                  }
                }}
                className="px-2.5 py-1 rounded bg-[#10B981] hover:bg-[#059669] text-[#052E16] font-semibold text-[11px] whitespace-nowrap"
              >
                Stop &amp; Simpan
              </button>
              <button
                type="button"
                onClick={() => setMacroModalOpen(true)}
                className="px-2 py-1 rounded bg-[#2A2D34] hover:bg-[#374151] text-[#E5E7EB] text-[11px] whitespace-nowrap"
              >
                Panel
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsRecordingMacro(false);
                  setRecordingSteps([]);
                  setNoticeBanner('Perekaman makro dibatalkan.');
                }}
                className="px-2 py-1 rounded text-[#9CA3AF] hover:text-white text-[11px]"
              >
                Batal
              </button>
            </div>
          )}
          {noticeBanner && (
            <div
              role="status"
              className="absolute top-8 right-3 z-40 bg-[#1C1D21]/95 border border-[#32353D] rounded-lg px-3.5 py-2 text-xs text-[#F3F4F6] shadow-xl flex items-center gap-3 max-w-md"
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
          {!presentationMode && showTourPrompt && !tutorialTourOpen && !showcaseGalleryOpen && !noticeBanner && (
            <div className="absolute bottom-3 right-3 z-30 bg-[#1C1D21]/95 border border-[#32353D] rounded-xl px-4 py-3 text-xs text-[#F3F4F6] shadow-2xl max-w-sm space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-white">Baru di NAYSOFT VECTA?</div>
                  <p className="text-[11px] text-[#A0A0A0] mt-0.5 leading-relaxed">
                    Jelajahi 6 hasil karya vektor siap edit atau ikuti tur tutorial singkat area kerja.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Tutup ajakan tur"
                  onClick={() => {
                    markTourCompleted();
                    setShowTourPrompt(false);
                  }}
                  className="text-[#9CA3AF] hover:text-white text-[11px] px-1 shrink-0"
                >
                  Nanti
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowTourPrompt(false);
                    setTutorialTourOpen(true);
                  }}
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#2F80ED] hover:bg-[#1D6FE0] text-white font-medium text-[11px] transition-colors whitespace-nowrap"
                >
                  Mulai Tur Tutorial
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowTourPrompt(false);
                    setShowcaseGalleryOpen(true);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#2A2C32] hover:bg-[#34373F] border border-[#3C4049] text-[#E5E7EB] text-[11px] transition-colors whitespace-nowrap"
                >
                  Lihat Galeri Karya
                </button>
              </div>
            </div>
          )}

          {/* Desktop & Tablet Floating Mini-Panels (Window → Align / Color / Color Guide / Gradient / Graphic Styles / Stroke / Pathfinder / Appearance / Navigator / History) */}
          {!presentationMode && hasAnyOpenFloatingPanel(floatingPanelsState) && (
            <div
              data-testid="floating-panels-dock"
              className="flex flex-col gap-2.5 absolute top-3 right-3 z-30 w-64 sm:w-72 max-h-[calc(100%-24px)] overflow-y-auto pointer-events-auto"
            >
              {floatingPanelOrder.map((panelId) => {
                if (!floatingPanels[panelId]) return null;
                if (panelId === 'pathfinder') {
                  return (
                    <div
                      key={panelId}
                      data-testid="floating-panel-pathfinder"
                      className="shrink-0 bg-[#1E1E1E]/95 backdrop-blur-sm border border-[#454545] rounded shadow-2xl overflow-hidden"
                    >
                      <div className="px-2.5 py-1.5 bg-[#252525] border-b border-[#383838] flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-[#F2F2F2] flex items-center gap-1.5">
                          <svg width="13" height="11" viewBox="0 0 18 14" fill="none" className="text-[#FF9A00]" aria-hidden="true">
                            <rect x="1.5" y="1.5" width="8.5" height="7.5" stroke="currentColor" strokeWidth="1.4" />
                            <rect x="8" y="5" width="8.5" height="7.5" fill="currentColor" fillOpacity="0.35" stroke="currentColor" strokeWidth="1.4" />
                          </svg>
                          Pathfinder
                        </span>
                        <button
                          type="button"
                          aria-label="Tutup Panel Pathfinder"
                          onClick={() => handleToggleFloatingPanel('pathfinder')}
                          className="p-0.5 rounded text-[#A0A0A0] hover:text-white hover:bg-[#323232]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="p-2.5">
                        <PathfinderPanel
                          nonTextSelectedCount={selectedObjects.filter((o) => o.type !== 'text').length}
                          selectionCount={selectedObjects.length}
                          primary={selectedObjects[0] ?? null}
                          onPathfinder={handlePathfinder}
                          onCreateCompoundShape={handleCreateCompoundShape}
                          onUpdateCompoundShapeOp={handleUpdateCompoundShapeOp}
                          onExpandCompoundShape={handleExpandCompoundShape}
                          onOpenOuterOutline={() => handleOpenOffsetPathModal('path', 'silhouette')}
                        />
                      </div>
                    </div>
                  );
                }

                if (panelId === 'appearance') {
                  return (
                    <div
                      key={panelId}
                      data-testid="floating-panel-appearance"
                      className="shrink-0 bg-[#1E1E1E]/95 backdrop-blur-sm border border-[#454545] rounded shadow-2xl overflow-hidden"
                    >
                      <div className="px-2.5 py-1.5 bg-[#252525] border-b border-[#383838] flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-[#F2F2F2] flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-[#FF9A00]" /> Appearance
                        </span>
                        <button
                          type="button"
                          aria-label="Tutup Panel Appearance"
                          onClick={() => handleToggleFloatingPanel('appearance')}
                          className="p-0.5 rounded text-[#A0A0A0] hover:text-white hover:bg-[#323232]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="p-2.5 max-h-72 overflow-y-auto">
                        {selectedObjects[0] ? (
                          <AppearancePanel
                            primary={selectedObjects[0]}
                            onUpdatePrimary={(updater, label) => {
                              commitObjects(
                                doc.objects.map((o) => (selectedIds.includes(o.id) ? updater(o) : o)),
                                undefined,
                                label
                              );
                            }}
                            onExpandAppearance={handleExpandAppearance}
                          />
                        ) : (
                          <p className="text-[11px] text-[#9CA3AF] py-2 text-center">
                            Pilih objek pada kanvas untuk mengedit tumpukan Fill, Stroke &amp; FX.
                          </p>
                        )}
                      </div>
                    </div>
                  );
                }

                if (panelId === 'navigator') {
                  const abX = activeArtboardItem.x;
                  const abY = activeArtboardItem.y;
                  const abW = Math.max(100, activeArtboardItem.width);
                  const abH = Math.max(100, activeArtboardItem.height);
                  const pad = Math.max(abW, abH) * 0.25;
                  const vbX = abX - pad;
                  const vbY = abY - pad;
                  const vbW = abW + pad * 2;
                  const vbH = abH + pad * 2;
                  const estViewW = 860;
                  const estViewH = 620;
                  const viewWorldX = -pan.x / Math.max(0.05, zoom);
                  const viewWorldY = -pan.y / Math.max(0.05, zoom);
                  const viewWorldW = estViewW / Math.max(0.05, zoom);
                  const viewWorldH = estViewH / Math.max(0.05, zoom);
                  return (
                    <div
                      key={panelId}
                      data-testid="floating-panel-navigator"
                      className="shrink-0 bg-[#1E1E1E]/95 backdrop-blur-sm border border-[#454545] rounded shadow-2xl overflow-hidden"
                    >
                      <div className="px-2.5 py-1.5 bg-[#252525] border-b border-[#383838] flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-[#F2F2F2] flex items-center gap-1.5">
                          <Compass className="w-3.5 h-3.5 text-[#FF9A00]" /> Navigator ({Math.round(zoom * 100)}%)
                        </span>
                        <button
                          type="button"
                          aria-label="Tutup Panel Navigator"
                          onClick={() => handleToggleFloatingPanel('navigator')}
                          className="p-0.5 rounded text-[#A0A0A0] hover:text-white hover:bg-[#323232]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="p-2.5 space-y-2">
                        <svg
                          role="img"
                          aria-label="Floating Navigator Minimap"
                          viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
                          onClick={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            const rx = (e.clientX - rect.left) / Math.max(1, rect.width);
                            const ry = (e.clientY - rect.top) / Math.max(1, rect.height);
                            const worldX = vbX + rx * vbW;
                            const worldY = vbY + ry * vbH;
                            setPan({
                              x: Math.round(estViewW / 2 - worldX * zoom),
                              y: Math.round(estViewH / 2 - worldY * zoom),
                            });
                          }}
                          className="w-full h-28 rounded bg-[#141518] border border-[#383838] cursor-crosshair"
                        >
                          <rect
                            x={abX}
                            y={abY}
                            width={abW}
                            height={abH}
                            fill={activeArtboardItem.background || '#FFFFFF'}
                            stroke="#64748B"
                            strokeWidth={Math.max(1, vbW / 180)}
                          />
                          {doc.objects
                            .filter((o) => o.visible)
                            .slice(0, 100)
                            .map((o) => {
                              const b = getObjectBounds(o);
                              return (
                                <rect
                                  key={o.id}
                                  x={b.x}
                                  y={b.y}
                                  width={Math.max(2, b.width)}
                                  height={Math.max(2, b.height)}
                                  fill={o.fill ?? '#FFFFFF'}
                                  fillOpacity={0.65}
                                />
                              );
                            })}
                          <rect
                            x={viewWorldX}
                            y={viewWorldY}
                            width={viewWorldW}
                            height={viewWorldH}
                            fill="rgba(38, 128, 235, 0.1)"
                            stroke="#EF4444"
                            strokeWidth={Math.max(2, vbW / 110)}
                          />
                        </svg>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono-num text-[#9CA3AF]">10%</span>
                          <input
                            aria-label="Floating Navigator Zoom"
                            type="range"
                            min={0.1}
                            max={8}
                            step={0.05}
                            value={Math.min(8, Math.max(0.1, zoom))}
                            onChange={(e) => setZoom(Number(e.target.value))}
                            className="flex-1 accent-[#2680EB]"
                          />
                          <span className="text-[10px] font-mono-num text-[#9CA3AF]">800%</span>
                        </div>
                      </div>
                    </div>
                  );
                }

                if (panelId === 'history') {
                  return (
                    <div
                      key={panelId}
                      data-testid="floating-panel-history"
                      className="shrink-0 bg-[#1E1E1E]/95 backdrop-blur-sm border border-[#454545] rounded shadow-2xl overflow-hidden"
                    >
                      <div className="px-2.5 py-1.5 bg-[#252525] border-b border-[#383838] flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-[#F2F2F2] flex items-center gap-1.5">
                          <History className="w-3.5 h-3.5 text-[#60A5FA]" /> History ({activeHist.idx + 1}/{activeHist.stack.length})
                        </span>
                        <button
                          type="button"
                          aria-label="Tutup Panel History"
                          onClick={() => handleToggleFloatingPanel('history')}
                          className="p-0.5 rounded text-[#A0A0A0] hover:text-white hover:bg-[#323232]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="p-1.5 max-h-48 overflow-y-auto space-y-0.5">
                        {activeHist.stack.map((entry, idx) => {
                          const isCurrent = idx === activeHist.idx;
                          const isFuture = idx > activeHist.idx;
                          return (
                            <button
                              key={entry.id}
                              type="button"
                              onClick={() => handleJumpToHistory(idx)}
                              className={`w-full px-2 py-1 rounded text-left text-[11px] flex items-center justify-between gap-2 transition-colors ${
                                isCurrent
                                  ? 'bg-[#2680EB]/25 text-white font-medium'
                                  : isFuture
                                  ? 'text-[#6B7280] hover:bg-[#2B2B2B]'
                                  : 'text-[#D1D5DB] hover:bg-[#2B2B2B]'
                              }`}
                            >
                              <span className="truncate">
                                {idx + 1}. {entry.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                }

                return (
                  <WindowFloatingPanel
                    key={panelId}
                    panelId={panelId}
                    onClose={() => handleToggleFloatingPanel(panelId)}
                    objects={doc.objects}
                    selectedIds={selectedIds}
                    activeColorTarget={activeColorTarget}
                    onChangeColorTarget={setActiveColorTarget}
                    activeFill={activeFill}
                    activeStroke={activeStroke}
                    activeStrokeWidth={activeStrokeWidth}
                    onChangeActiveFill={setActiveFill}
                    onChangeActiveStroke={setActiveStroke}
                    onChangeActiveStrokeWidth={setActiveStrokeWidth}
                    onCommitObjects={commitObjects}
                    onAlign={handleAlign}
                    onDistribute={handleDistribute}
                    onFlip={handleFlipSelected}
                    onApplySwatch={handleApplySwatch}
                    onAddColorSwatch={handleAddColorSwatch}
                    onApplyGradientPreset={handleApplyGradientPreset}
                    graphicStyles={docGraphicStyles}
                    onApplyGraphicStyle={handleApplyGraphicStyle}
                    onSaveGraphicStyleFromSelection={handleSaveGraphicStyleFromSelection}
                    onOutlineStroke={handleOutlineStroke}
                    onApplyWidthProfilePreset={handleApplyWidthProfilePreset}
                    onResetWidthProfile={handleResetWidthProfile}
                    activeBrushPreset={activeBrushPreset}
                    allBrushPresets={allBrushPresets}
                    onChangeBrushPreset={setActiveBrushPreset}
                    onApplyBrushToSelected={handleApplyBrushToSelected}
                    onDetachBrush={handleDetachBrush}
                    onSelectTool={setActiveTool}
                    onOpenRecolorModal={() => setRecolorModalOpen(true)}
                    onOpenPrintSetup={(tab = 'color') => {
                      setPrintModalTab(tab);
                      setPrintModalOpen(true);
                    }}
                    printSettings={docPrintSettings}
                    customIccProfiles={doc.customIccProfiles ?? []}
                  />
                );
              })}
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
            groups={doc.groups}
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
            viewRotationDeg={viewRotationDeg}
            onViewRotationChange={setViewRotationDeg}
            perspectiveGrid={
              doc.perspectiveGrid ??
              createDefaultPerspectiveGrid(activeArtboardItem.width, activeArtboardItem.height)
            }
            showGrid={showGrid}
            snapToGrid={snapToGrid}
            snapToPixel={snapToPixel}
            snapToPoint={snapToPoint}
            pixelPreview={pixelPreview}
            showRulers={showRulers}
            outlineMode={outlineMode}
            smartGuidesEnabled={smartGuides}
            onZoomChange={setZoom}
            onPanChange={setPan}
            onSelectIds={setSelectedIds}
            onSelectArtboard={handleSelectArtboard}
            onCommitObjects={handleCanvasCommitObjects}
            onPreviewObjects={previewObjects}
            onCycleUnit={() => {
              const order: DocumentUnit[] = ['px', 'mm', 'cm', 'in', 'pt', 'pica'];
              const idx = order.indexOf(docPrintSettings.unit);
              const nextUnit = order[(idx + 1) % order.length];
              handleUpdatePrintSettings({ ...docPrintSettings, unit: nextUnit });
              setNoticeBanner(`Unit penggaris & dokumen diubah ke ${nextUnit}.`);
            }}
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
              if (selectedIds.length > 0 && sampledObj) {
                const next = doc.objects.map((o) => {
                  if (!selectedIds.includes(o.id) || o.id === sampledObj.id) return o;
                  if (o.type === 'image' || o.type === 'symbol') return o;
                  if (o.type === 'text' && sampledObj.type === 'text') {
                    return {
                      ...o,
                      fill: sampledObj.fill,
                      stroke: sampledObj.stroke,
                      strokeWidth: sampledObj.strokeWidth,
                      opacity: sampledObj.opacity,
                      fontFamily: sampledObj.fontFamily,
                      fontSize: sampledObj.fontSize,
                      fontWeight: sampledObj.fontWeight,
                      fontStyle: sampledObj.fontStyle,
                    };
                  }
                  return {
                    ...o,
                    fill: sampledObj.fill,
                    gradient: sampledObj.gradient ? { ...sampledObj.gradient, stops: [...sampledObj.gradient.stops] } : null,
                    stroke: sampledObj.stroke,
                    strokeWidth: sampledObj.strokeWidth,
                    strokeDash: sampledObj.strokeDash,
                    opacity: sampledObj.opacity,
                  };
                });
                const didChange = next.some((o, i) => o !== doc.objects[i]);
                if (didChange) {
                  commitObjects(next, undefined, 'Terapkan Gaya Eyedropper');
                }
              }
            }}
            onCursorMove={(pos) => {
              setCursorPos(pos);
              lastCanvasPointerRef.current = { x: pos.x, y: pos.y };
              lastCollabCursorRef.current = { x: pos.x, y: pos.y };
              collabClientRef.current?.sendCursor(
                pos.x,
                pos.y,
                selectedIdsRef.current,
                activeToolRef.current
              );
            }}
            onSwitchTool={setActiveTool}
            onDropFiles={(files, dropPoint) => void handleDropFiles(files, dropPoint)}
            onGroupSelected={handleGroupSelected}
            onUngroupSelected={handleUngroupSelected}
            onCutSelected={handleCutSelected}
            onCopySelected={handleCopySelected}
            canUndo={penHistoryState.canUndo || activeHist.idx > 0}
            canRedo={penHistoryState.canRedo || activeHist.idx < activeHist.stack.length - 1}
            canPaste={clipboard.length > 0}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onPaste={(inPlace) => handlePaste(inPlace ? 'place' : 'normal')}
            onSelectAll={handleSelectAll}
            onFitArtboard={() => fitArtboard(doc.artboard)}
            onDuplicateSelected={handleDuplicateSelected}
            onDeleteSelected={handleDeleteSelected}
            onArrange={handleArrange}
            onFlipSelected={handleFlipSelected}
            onMakeClippingMask={handleMakeClippingMask}
            onReleaseClippingMask={handleReleaseClippingMask}
            onOffsetPath={handleOffsetPath}
            onOpenOffsetPath={() => handleOpenOffsetPathModal('path')}
            onCreateTextOutlines={handleConvertTextToOutlines}
            onExpandObjects={handleExpandAppearance}
            onOutlineStroke={handleOutlineStroke}
            onConvertToPath={handleConvertToPath}
            onJoinPaths={handleJoinPaths}
            onNotify={setNoticeBanner}
            selectedAnchor={selectedAnchor}
            onSelectAnchor={setSelectedAnchor}
            selectedAnchors={selectedAnchors}
            onSelectAnchors={setSelectedAnchors}
            isolatedGroupId={isolatedGroupId}
            onIsolateGroup={setIsolatedGroupId}
            magicWandTolerance={magicWandTolerance}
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
            onViewportCountChange={setViewportVisibleCount}
            remoteParticipants={collabParticipants}
            localCollabClientId={collabClientRef.current?.clientId ?? null}
            rotatePivot={rotatePivot}
            onChangeRotatePivot={setRotatePivot}
            onOpenRotateDialog={(piv) => handleOpenRotateModal(piv)}
            onOpenTransformDialog={(kind, piv) => handleOpenTransformDialog(kind, piv)}
            drawInsideTargetId={drawMode === 'inside' ? drawInsideTargetId : null}
            onCommitRotateCopy={handleCommitRotateCopy}
            onCommitMoveCopy={handleCommitMoveCopy}
            penHistoryRef={penHistoryRef}
            onPenHistoryStateChange={setPenHistoryState}
            allFonts={allFonts}
            recentFontFamilies={recentFontFamilies}
            activeFontFamily={activeFontFamily}
            activeFontWeight={activeFontWeight}
            activeFontStyle={activeFontStyle}
            activeFontSize={activeFontSize}
            activeTextAlign={activeTextAlign}
            onChangeTextCharacter={handleChangeTextCharacter}
            onOpenFontManager={() => setFontManagerModalOpen(true)}
            systemFontCount={systemFonts.length}
            localFontStatus={localFontStatus}
            onLoadLocalFonts={handleLoadLocalFonts}
          />
        </main>

        {/* Desktop Right Icon Dock (Always Visible — Adobe Illustrator CC Layout) */}
        {!presentationMode && (
          <aside
            aria-label="Dock Ikon Panel Kanan"
            className="hidden lg:flex flex-col items-center w-9 bg-[#222222] border-l border-[#3A3A3A] py-1.5 gap-1 shrink-0 select-none z-20"
          >
            <button
              type="button"
              aria-label={inspectorCollapsed ? 'Buka Panel Kanan' : 'Ciutkan Panel Kanan'}
              title={inspectorCollapsed ? 'Expand Panels' : 'Collapse to Icons'}
              onClick={() => setInspectorCollapsed((v) => !v)}
              className="w-7 h-6 rounded flex items-center justify-center text-[#A0A0A0] hover:text-[#F2F2F2] hover:bg-[#323232] transition-colors"
            >
              {inspectorCollapsed ? (
                <PanelRightOpen className="w-3.5 h-3.5" />
              ) : (
                <PanelRightClose className="w-3.5 h-3.5" />
              )}
            </button>
            <div className="w-5 h-px bg-[#3A3A3A] my-0.5" />
            {([
              { id: 'properties', label: 'Properties', icon: <SlidersHorizontal className="w-3.5 h-3.5" /> },
              { id: 'layers', label: 'Layers', icon: <Layers2 className="w-3.5 h-3.5" /> },
              { id: 'swatches', label: 'Swatches & Color', icon: <Palette className="w-3.5 h-3.5" /> },
              { id: 'assets', label: 'Libraries & Assets', icon: <Stamp className="w-3.5 h-3.5" /> },
            ] as const).map((item) => {
              const isSelectedTab = !inspectorCollapsed && inspectorTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-label={item.label}
                  title={item.label}
                  onClick={() => {
                    setInspectorTab(item.id);
                    setInspectorCollapsed(false);
                  }}
                  className={`w-7 h-7 rounded flex items-center justify-center transition-colors relative ${
                    isSelectedTab
                      ? 'bg-[#363636] text-[#FF9A00]'
                      : 'text-[#B0B0B0] hover:text-[#F2F2F2] hover:bg-[#2F2F2F]'
                  }`}
                >
                  {isSelectedTab && (
                    <span className="absolute left-0 top-1 bottom-1 w-0.5 rounded-r bg-[#FF9A00]" />
                  )}
                  {item.icon}
                </button>
              );
            })}
            <div className="w-5 h-px bg-[#3A3A3A] my-0.5" />
            <button
              type="button"
              aria-label="Character & Font Manager"
              title="Character / Font Manager"
              onClick={() => setFontManagerModalOpen(true)}
              className="w-7 h-7 rounded flex items-center justify-center text-[#B0B0B0] hover:text-[#F2F2F2] hover:bg-[#2F2F2F] transition-colors"
            >
              <Type className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Panel Pathfinder Mengambang"
              title="Pathfinder (Shift+Ctrl+F9)"
              onClick={() => handleToggleFloatingPanel('pathfinder')}
              className={`w-7 h-7 rounded flex items-center justify-center transition-colors ${
                floatingPanels.pathfinder
                  ? 'bg-[#363636] text-[#FF9A00]'
                  : 'text-[#B0B0B0] hover:text-[#F2F2F2] hover:bg-[#2F2F2F]'
              }`}
            >
              <svg width="14" height="12" viewBox="0 0 18 14" fill="none" aria-hidden="true">
                <rect x="1.5" y="1.5" width="8.5" height="7.5" stroke="currentColor" strokeWidth="1.4" />
                <rect x="8" y="5" width="8.5" height="7.5" fill="currentColor" fillOpacity="0.35" stroke="currentColor" strokeWidth="1.4" />
              </svg>
            </button>
            <button
              type="button"
              aria-label="Panel Align Mengambang"
              title="Align (Shift+F7)"
              onClick={() => handleToggleFloatingPanel('align')}
              className={`w-7 h-7 rounded flex items-center justify-center transition-colors ${
                floatingPanels.align
                  ? 'bg-[#363636] text-[#FF9A00]'
                  : 'text-[#B0B0B0] hover:text-[#F2F2F2] hover:bg-[#2F2F2F]'
              }`}
            >
              <AlignCenterHorizontal className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Panel Stroke Mengambang"
              title="Stroke (Ctrl+F10)"
              onClick={() => handleToggleFloatingPanel('stroke')}
              className={`w-7 h-7 rounded flex items-center justify-center transition-colors ${
                floatingPanels.stroke
                  ? 'bg-[#363636] text-[#FF9A00]'
                  : 'text-[#B0B0B0] hover:text-[#F2F2F2] hover:bg-[#2F2F2F]'
              }`}
            >
              <PenLine className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Panel Gradient Mengambang"
              title="Gradient (Ctrl+F9)"
              onClick={() => handleToggleFloatingPanel('gradient')}
              className={`w-7 h-7 rounded flex items-center justify-center transition-colors ${
                floatingPanels.gradient
                  ? 'bg-[#363636] text-[#FF9A00]'
                  : 'text-[#B0B0B0] hover:text-[#F2F2F2] hover:bg-[#2F2F2F]'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Panel Color Guide Mengambang"
              title="Color Guide (Shift+F3)"
              onClick={() => handleToggleFloatingPanel('colorGuide')}
              className={`w-7 h-7 rounded flex items-center justify-center transition-colors ${
                floatingPanels.colorGuide
                  ? 'bg-[#363636] text-[#FF9A00]'
                  : 'text-[#B0B0B0] hover:text-[#F2F2F2] hover:bg-[#2F2F2F]'
              }`}
            >
              <Wand2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Panel Appearance Mengambang"
              title="Appearance (Shift+F6)"
              onClick={() => handleToggleFloatingPanel('appearance')}
              className={`w-7 h-7 rounded flex items-center justify-center transition-colors ${
                floatingPanels.appearance
                  ? 'bg-[#363636] text-[#FF9A00]'
                  : 'text-[#B0B0B0] hover:text-[#F2F2F2] hover:bg-[#2F2F2F]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Panel History Mengambang"
              title="History"
              onClick={() => handleToggleFloatingPanel('history')}
              className={`w-7 h-7 rounded flex items-center justify-center transition-colors ${
                floatingPanels.history
                  ? 'bg-[#363636] text-[#FF9A00]'
                  : 'text-[#B0B0B0] hover:text-[#F2F2F2] hover:bg-[#2F2F2F]'
              }`}
            >
              <History className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Panel Navigator Mengambang"
              title="Navigator"
              onClick={() => handleToggleFloatingPanel('navigator')}
              className={`w-7 h-7 rounded flex items-center justify-center transition-colors ${
                floatingPanels.navigator
                  ? 'bg-[#363636] text-[#FF9A00]'
                  : 'text-[#B0B0B0] hover:text-[#F2F2F2] hover:bg-[#2F2F2F]'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Asset Export"
              title="Asset Export"
              onClick={() => setExportModal(true)}
              className="w-7 h-7 rounded flex items-center justify-center text-[#B0B0B0] hover:text-[#F2F2F2] hover:bg-[#2F2F2F] transition-colors mt-auto"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          </aside>
        )}

        {!presentationMode && !inspectorCollapsed && (
          <div data-tour="inspector" className="hidden lg:flex h-full relative">
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Ubah lebar panel kanan"
              title="Seret untuk mengubah lebar panel kanan"
              onMouseDown={(e) => {
                e.preventDefault();
                const startX = e.clientX;
                const startW = inspectorWidth;
                const onMove = (mv: MouseEvent) => {
                  const delta = startX - mv.clientX;
                  setInspectorWidth(Math.min(460, Math.max(260, startW + delta)));
                };
                const onUp = () => {
                  window.removeEventListener('mousemove', onMove);
                  window.removeEventListener('mouseup', onUp);
                };
                window.addEventListener('mousemove', onMove);
                window.addEventListener('mouseup', onUp);
              }}
              className="w-1.5 h-full cursor-col-resize hover:bg-[#2680EB]/60 transition-colors shrink-0 z-30"
            />
            <InspectorPanel
              widthPx={inspectorWidth}
              controlledTab={inspectorTab}
              onTabChange={setInspectorTab}
              artboard={doc.artboard}
              artboards={docArtboards}
              activeArtboardId={activeArtboardId}
              onSelectArtboard={handleSelectArtboard}
              onAddArtboard={handleAddArtboard}
              onDeleteArtboard={handleDeleteArtboard}
              onUpdateArtboards={handleUpdateArtboards}
              layers={doc.layers}
              groups={doc.groups}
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
              onAddLayer={handleAddLayer}
              onAddSublayer={handleAddSublayer}
              onToggleLayerExpanded={handleToggleLayerExpanded}
              onRenameLayer={handleRenameLayer}
              onToggleLayerVisible={handleToggleLayerVisible}
              onToggleLayerLock={handleToggleLayerLock}
              onDeleteLayer={handleDeleteLayer}
              onUpdateObjects={commitObjects}
              onUpdateObjectsWithLabel={(next, label) => commitObjects(next, undefined, label)}
              onAlign={handleAlign}
              onDistribute={handleDistribute}
              onOpenTransformEach={() => setTransformEachOpen(true)}
              onGenerateContour={handleGenerateContour}
              onPathfinder={handlePathfinder}
              onCreateCompoundShape={handleCreateCompoundShape}
              onUpdateCompoundShapeOp={handleUpdateCompoundShapeOp}
              onExpandCompoundShape={handleExpandCompoundShape}
              onFlip={handleFlipSelected}
              onGroup={handleGroupSelected}
              onUngroup={handleUngroupSelected}
              onConvertToPath={handleConvertToPath}
              onArrange={handleArrange}
              onMakeClippingMask={handleMakeClippingMask}
              onReleaseClippingMask={handleReleaseClippingMask}
              onOffsetPath={handleOffsetPath}
              onOpenOffsetPath={() => handleOpenOffsetPathModal('path')}
              onOpenOuterOutline={() => handleOpenOffsetPathModal('path', 'silhouette')}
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
              onMutateGradientMesh={handleMutateGradientMesh}
              onExpandGradientMesh={handleExpandGradientMesh}
              onClearGradientMesh={handleClearGradientMesh}
              allFonts={allFonts}
              recentFontFamilies={recentFontFamilies}
              activeFontFamily={activeFontFamily}
              activeFontWeight={activeFontWeight}
              activeFontStyle={activeFontStyle}
              activeFontSize={activeFontSize}
              activeTextAlign={activeTextAlign}
              onChangeTextCharacter={handleChangeTextCharacter}
              onConvertTextToOutlines={handleConvertTextToOutlines}
              onLinkTextThread={handleLinkTextThread}
              onUnlinkTextThread={handleUnlinkTextThread}
              onOpenFindReplace={() => setFindReplaceModalOpen(true)}
              onOpenFontManager={() => setFontManagerModalOpen(true)}
              systemFontCount={systemFonts.length}
              localFontStatus={localFontStatus}
              onLoadLocalFonts={handleLoadLocalFonts}
              swatches={doc.swatches}
              printSettings={docPrintSettings}
              customIccProfiles={doc.customIccProfiles}
              onApplyColorSwatch={handleApplyColorSwatch}
              onAddColorSwatch={handleAddColorSwatch}
              onUpdateColorSwatch={handleUpdateColorSwatch}
              onDeleteColorSwatch={handleDeleteColorSwatch}
              onImportPaletteSwatches={handleImportPaletteSwatches}
              onOpenRecolorModal={() => setRecolorModalOpen(true)}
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
              onRoundCornerAnchor={handleRoundCornerAnchor}
              magicWandTolerance={magicWandTolerance}
              onChangeMagicWandTolerance={setMagicWandTolerance}
              onAiSuggestLayers={handleAiSuggestLayers}
              historyEntries={activeHist.stack}
              historyIndex={activeHist.idx}
              onJumpToHistory={handleJumpToHistory}
              zoom={zoom}
              pan={pan}
              onZoomChange={setZoom}
              onPanChange={setPan}
              showRulers={showRulers}
              onToggleRulers={() => setShowRulers((v) => !v)}
              showGrid={showGrid}
              onToggleGrid={() => setShowGrid((v) => !v)}
              showGuides={showGuides}
              onToggleGuides={() => updateActiveDoc((d) => ({ ...d, showGuides: !(d.showGuides ?? true) }))}
              snapToGrid={snapToGrid}
              onToggleSnap={() => setSnapToGrid((v) => !v)}
              smartGuides={smartGuides}
              onToggleSmartGuides={() => setSmartGuides((v) => !v)}
              onChangeUnit={(unit) => handleUpdatePrintSettings({ ...docPrintSettings, unit })}
              onActivateArtboardTool={() => setActiveTool('artboard')}
              onOpenPreferences={() => {
                setRecoveryModalTab('history');
                setRecoveryModalOpen(true);
              }}
            />
          </div>
        )}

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
              groups={doc.groups}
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
              onAddLayer={handleAddLayer}
              onAddSublayer={handleAddSublayer}
              onToggleLayerExpanded={handleToggleLayerExpanded}
              onRenameLayer={handleRenameLayer}
              onToggleLayerVisible={handleToggleLayerVisible}
              onToggleLayerLock={handleToggleLayerLock}
              onDeleteLayer={handleDeleteLayer}
              onUpdateObjects={commitObjects}
              onUpdateObjectsWithLabel={(next, label) => commitObjects(next, undefined, label)}
              onAlign={handleAlign}
              onDistribute={handleDistribute}
              onOpenTransformEach={() => setTransformEachOpen(true)}
              onGenerateContour={handleGenerateContour}
              onPathfinder={handlePathfinder}
              onCreateCompoundShape={handleCreateCompoundShape}
              onUpdateCompoundShapeOp={handleUpdateCompoundShapeOp}
              onExpandCompoundShape={handleExpandCompoundShape}
              onFlip={handleFlipSelected}
              onGroup={handleGroupSelected}
              onUngroup={handleUngroupSelected}
              onConvertToPath={handleConvertToPath}
              onArrange={handleArrange}
              onMakeClippingMask={handleMakeClippingMask}
              onReleaseClippingMask={handleReleaseClippingMask}
              onOffsetPath={handleOffsetPath}
              onOpenOffsetPath={() => handleOpenOffsetPathModal('path')}
              onOpenOuterOutline={() => handleOpenOffsetPathModal('path', 'silhouette')}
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
              onMutateGradientMesh={handleMutateGradientMesh}
              onExpandGradientMesh={handleExpandGradientMesh}
              onClearGradientMesh={handleClearGradientMesh}
              allFonts={allFonts}
              recentFontFamilies={recentFontFamilies}
              activeFontFamily={activeFontFamily}
              activeFontWeight={activeFontWeight}
              activeFontStyle={activeFontStyle}
              activeFontSize={activeFontSize}
              activeTextAlign={activeTextAlign}
              onChangeTextCharacter={handleChangeTextCharacter}
              onConvertTextToOutlines={handleConvertTextToOutlines}
              onLinkTextThread={handleLinkTextThread}
              onUnlinkTextThread={handleUnlinkTextThread}
              onOpenFindReplace={() => setFindReplaceModalOpen(true)}
              onOpenFontManager={() => setFontManagerModalOpen(true)}
              systemFontCount={systemFonts.length}
              localFontStatus={localFontStatus}
              onLoadLocalFonts={handleLoadLocalFonts}
              swatches={doc.swatches}
              printSettings={docPrintSettings}
              customIccProfiles={doc.customIccProfiles}
              onApplyColorSwatch={handleApplyColorSwatch}
              onAddColorSwatch={handleAddColorSwatch}
              onUpdateColorSwatch={handleUpdateColorSwatch}
              onDeleteColorSwatch={handleDeleteColorSwatch}
              onImportPaletteSwatches={handleImportPaletteSwatches}
              onOpenRecolorModal={() => setRecolorModalOpen(true)}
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
              onRoundCornerAnchor={handleRoundCornerAnchor}
              magicWandTolerance={magicWandTolerance}
              onChangeMagicWandTolerance={setMagicWandTolerance}
              onAiSuggestLayers={handleAiSuggestLayers}
              historyEntries={activeHist.stack}
              historyIndex={activeHist.idx}
              onJumpToHistory={handleJumpToHistory}
              zoom={zoom}
              pan={pan}
              onZoomChange={setZoom}
              onPanChange={setPan}
              showRulers={showRulers}
              onToggleRulers={() => setShowRulers((v) => !v)}
              showGrid={showGrid}
              onToggleGrid={() => setShowGrid((v) => !v)}
              showGuides={showGuides}
              onToggleGuides={() => updateActiveDoc((d) => ({ ...d, showGuides: !(d.showGuides ?? true) }))}
              snapToGrid={snapToGrid}
              onToggleSnap={() => setSnapToGrid((v) => !v)}
              smartGuides={smartGuides}
              onToggleSmartGuides={() => setSmartGuides((v) => !v)}
              onChangeUnit={(unit) => handleUpdatePrintSettings({ ...docPrintSettings, unit })}
              onActivateArtboardTool={() => setActiveTool('artboard')}
              onOpenPreferences={() => {
                setRecoveryModalTab('history');
                setRecoveryModalOpen(true);
              }}
            />
          </div>
        )}
      </div>

      {/* Bottom Studio Context Bar (Illustrator Zoom Dropdown + Artboard Stepper + Status Switcher) */}
      {!presentationMode && (
        <StatusBar
          appVersion={APP_VERSION}
          appBuild={APP_BUILD}
          zoom={zoom}
          onZoomChange={setZoom}
          onFitArtboard={() => fitArtboard(doc.artboard)}
          artboards={docArtboards}
          activeArtboardId={activeArtboardId}
          onSelectArtboard={handleSelectArtboard}
          activeToolLabel={TOOL_LABELS[activeTool]}
          activeTool={activeTool}
          selectedObjects={selectedObjects}
          totalObjectsCount={doc.objects.length}
          cursorPos={cursorPos}
          unit={docPrintSettings.unit}
          onCycleUnit={() => {
            const order: DocumentUnit[] = ['px', 'mm', 'cm', 'in', 'pt', 'pica'];
            const idx = order.indexOf(docPrintSettings.unit);
            const nextUnit = order[(idx + 1) % order.length];
            handleUpdatePrintSettings({ ...docPrintSettings, unit: nextUnit });
          }}
          activeIcc={getIccProfile(docPrintSettings.iccProfileId, doc.customIccProfiles ?? [])}
          softProofing={docPrintSettings.softProofing}
          outlineMode={outlineMode}
          drawMode={drawMode}
          undoCount={activeHist.idx}
          redoCount={Math.max(0, activeHist.stack.length - 1 - activeHist.idx)}
          onOpenPrintColorModal={() => {
            setPrintModalTab('color');
            setPrintModalOpen(true);
          }}
          onOpenAboutModal={() => setAboutModalOpen(true)}
        />
      )}

      <OpenFileModal
        isOpen={openFileModal}
        onClose={() => setOpenFileModal(false)}
        onLoadFile={handleLoadBytes}
        errorMsg={openError}
        onOpenShowcaseGallery={() => setShowcaseGalleryOpen(true)}
      />

      <ExportModal
        isOpen={exportModal}
        onClose={() => setExportModal(false)}
        title={doc.title}
        artboardWidth={activeArtboardItem.width}
        artboardHeight={activeArtboardItem.height}
        onExport={handleExport}
      />

      <NewDocModal
        isOpen={newDocModal}
        onClose={() => setNewDocModal(false)}
        onCreate={(title, artboard, unit, bleedPx, options?: NewDocCreateOptions) => {
          const abCount = Math.max(1, Math.min(8, options?.artboardCount ?? 1));
          const cols = Math.min(4, abCount);
          const gap = 80;
          const artboards: ArtboardItem[] = Array.from({ length: abCount }, (_, idx) => {
            const col = idx % cols;
            const row = Math.floor(idx / cols);
            return {
              id: idx === 0 ? 'ab_1' : uid('ab'),
              name: idx === 0 ? artboard.name : `Artboard ${idx + 1}`,
              x: col * (artboard.width + gap),
              y: row * (artboard.height + gap),
              width: artboard.width,
              height: artboard.height,
              background: artboard.background,
            };
          });
          const fresh = normalizeDocument({
            id: uid('doc'),
            title,
            artboard,
            artboards,
            activeArtboardId: artboards[0].id,
            layers: [{ id: 'layer_1', name: 'Layer 1', color: LAYER_COLORS[0], visible: true, locked: false }],
            objects: [],
            printSettings: {
              ...DEFAULT_PRINT_SETTINGS,
              unit: unit ?? 'px',
              bleedPx: bleedPx ?? DEFAULT_PRINT_SETTINGS.bleedPx,
              showBleed: (bleedPx ?? 0) > 0,
              softProofing: options?.colorMode === 'cmyk',
            },
            sourceFormat: 'Studio',
          });
          setDocuments((prev) => [...prev, fresh]);
          setHistories((prev) => ({ ...prev, [fresh.id]: createInitialHistory(fresh, 'Dokumen Baru') }));
          setActiveDocId(fresh.id);
          setSelectedIds([]);
          setIsolatedGroupId(null);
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
        systemFontCount={systemFonts.length}
        localFontStatus={localFontStatus}
        onLoadLocalFonts={handleLoadLocalFonts}
        onAddFont={handleAddCustomFont}
        onDeleteCustomFont={handleDeleteCustomFont}
        onApplyFontToSelection={handleApplyFontToSelection}
      />

      <GlyphsModal
        isOpen={glyphsModalOpen}
        onClose={() => setGlyphsModalOpen(false)}
        activeFontFamily={activeFontFamily}
        hasTextSelection={selectedObjects.some((o) => o.type === 'text')}
        onInsertGlyph={handleInsertGlyph}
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
        onFixCutContourOverprint={handleFixCutContourOverprint}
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
        initialPreset={imageTraceInitialPreset}
        onApplyTrace={handleApplyImageTrace}
      />

      <PatternMakerModal
        isOpen={patternMakerOpen}
        onClose={() => setPatternMakerOpen(false)}
        selectedObjects={selectedObjects}
        onCreatePattern={handleCreatePattern}
      />

      <CommandSearchModal
        isOpen={commandSearchOpen}
        onClose={() => setCommandSearchOpen(false)}
        commands={commandPaletteItems}
      />

      <ShortcutSettingsModal
        isOpen={shortcutModalOpen}
        onClose={() => setShortcutModalOpen(false)}
        shortcuts={customShortcuts}
        onUpdateShortcuts={(next) => {
          setCustomShortcuts(next);
          saveCustomShortcuts(next);
        }}
      />

      <ToolbarSettingsModal
        isOpen={toolbarModalOpen}
        onClose={() => setToolbarModalOpen(false)}
        hiddenTools={hiddenTools}
        onChangeHiddenTools={(next) => {
          setHiddenTools(next);
          saveHiddenTools(next);
        }}
      />

      <HelpOverviewModal
        isOpen={helpModalOpen}
        onClose={() => setHelpModalOpen(false)}
        onOpenShortcuts={() => setShortcutModalOpen(true)}
        onOpenCommandSearch={() => setCommandSearchOpen(true)}
        onOpenUpdates={() => {
          setUpdateModalOpen(true);
          if (
            updaterState.status === 'idle' ||
            updaterState.status === 'not-available' ||
            updaterState.status === 'error'
          ) {
            void handleCheckForUpdates();
          }
        }}
        onStartTutorial={() => {
          setShowTourPrompt(false);
          setTutorialTourOpen(true);
        }}
        onOpenShowcaseGallery={() => setShowcaseGalleryOpen(true)}
      />

      <UpdateModal
        isOpen={updateModalOpen}
        onClose={() => setUpdateModalOpen(false)}
        desktopInfo={desktopInfo}
        updaterState={updaterState}
        repoOwner={updaterRepo.owner}
        repoName={updaterRepo.repo}
        onChangeRepo={handleChangeUpdaterRepo}
        onCheckForUpdates={handleCheckForUpdates}
        onDownloadUpdate={handleDownloadUpdate}
        onQuitAndInstall={handleQuitAndInstall}
        onOpenExternal={handleOpenExternalUrl}
      />

      <RecoveryPerformanceModal
        isOpen={recoveryModalOpen}
        initialTab={recoveryModalTab}
        onClose={() => setRecoveryModalOpen(false)}
        historyDepth={historyDepth}
        onChangeHistoryDepth={(nextDepth) => {
          const saved = saveHistoryDepth(nextDepth);
          setHistoryDepth(saved);
          setHistories((prev) => {
            const trimmed: Record<string, HistoryState> = {};
            for (const [docKey, hs] of Object.entries(prev)) {
              const cut = hs.stack.slice(-saved);
              const shift = hs.stack.length - cut.length;
              trimmed[docKey] = {
                stack: cut,
                idx: Math.max(0, hs.idx - shift),
              };
            }
            return trimmed;
          });
          setNoticeBanner(`Kedalaman riwayat Undo/Redo diatur menjadi ${saved} langkah.`);
        }}
        currentObjectCount={doc.objects.length}
        visibleInViewportCount={viewportVisibleCount}
        crashRecoveryAvailable={Boolean(crashRecoveryPayload)}
          onRestoreCrashSession={() => {
          if (!crashRecoveryPayload) return;
          setDocuments(crashRecoveryPayload.documents);
          setActiveDocId(crashRecoveryPayload.activeDocId);
          const nextHist: Record<string, HistoryState> = {};
          for (const d of crashRecoveryPayload.documents) {
            nextHist[d.id] = createInitialHistory(d, 'Pulihkan Sesi');
          }
          setHistories(nextHist);
          setSelectedIds([]);
          setCrashRecoveryPayload(null);
          setNoticeBanner('Sesi workspace terakhir berhasil dipulihkan dari IndexedDB.');
        }}
        onDismissCrashSession={() => {
          setCrashRecoveryPayload(null);
        }}
        onCreateManualSnapshot={async (label) => {
          await saveRecoverySnapshot(documents, activeDocId, 'manual', label);
          setNoticeBanner('Snapshot versi tersimpan ke IndexedDB.');
        }}
        onRestoreSnapshot={(snap: RecoverySnapshot) => {
          const restored = parseWorkspacePayload(snap.payloadJson);
          if (!restored) return;
          setDocuments(restored.documents);
          setActiveDocId(restored.activeDocId);
          const nextHist: Record<string, HistoryState> = {};
          for (const d of restored.documents) {
            nextHist[d.id] = createInitialHistory(d, `Snapshot: ${snap.label}`);
          }
          setHistories(nextHist);
          setSelectedIds([]);
          const targetDoc = restored.documents.find((d) => d.id === restored.activeDocId) ?? restored.documents[0];
          fitArtboard(targetDoc.artboard);
          setNoticeBanner(`Snapshot "${snap.label}" berhasil dipulihkan.`);
        }}
        onSpawnStressObjects={(stressObjs, title) => {
          const base = createStarterDocument();
          const newId = uid('doc');
          const stressDoc: VectorDocument = {
            ...base,
            id: newId,
            title,
            objects: stressObjs.map((o) => ({ ...o, layerId: base.layers[0].id })),
          };
          setDocuments((prev) => [...prev, stressDoc]);
          setHistories((prev) => ({
            ...prev,
            [newId]: createInitialHistory(stressDoc, title),
          }));
          setActiveDocId(newId);
          setSelectedIds([]);
          setActiveLayerId(base.layers[0].id);
          setNoticeBanner(`${stressObjs.length.toLocaleString('id-ID')} objek dimuat dengan Quadtree & Viewport Culling.`);
        }}
      />

      <PrintSignModal
        isOpen={printSignOpen}
        initialTab={printSignTab}
        onClose={() => setPrintSignOpen(false)}
        hasSelection={selectedIds.length > 0}
        selectionCount={selectedIds.length}
        activeArtboard={activeArtboardItem}
        onApplyCutContour={handleApplyCutContour}
        onApplyStepAndRepeat={handleApplyStepAndRepeat}
        onApplyAutoNesting={handleApplyAutoNesting}
        onGenerateDieLine={handleGenerateDieLine}
        onGenerateBarcodeQr={handleGenerateBarcodeOrQr}
      />

      <PluginManagerModal
        isOpen={pluginModalOpen}
        onClose={() => setPluginModalOpen(false)}
        customPlugins={customPlugins}
        onSaveCustomPlugin={handleSaveCustomPlugin}
        onDeleteCustomPlugin={handleDeleteCustomPlugin}
        onRunPlugin={handleRunPlugin}
      />

      <CititexMockupModal
        isOpen={cititexMockupOpen}
        onClose={() => setCititexMockupOpen(false)}
        doc={doc}
        activeArtboard={activeArtboardItem}
        selectedIds={selectedIds}
        lastCanvasPointer={lastCanvasPointerRef.current}
        onInsertProofToArtboard={(dataUrl, _w, _h, name) => {
          placeImageFromUrl(dataUrl, `${name}.png`, 'embedded');
        }}
        onSendEditableMockupToCanvas={handleSendEditableMockupToCanvas}
        onNotice={(msg) => setNoticeBanner(msg)}
      />

      <CloudCollabModal
        isOpen={cloudModalOpen}
        initialTab={cloudModalTab}
        onClose={() => setCloudModalOpen(false)}
        user={cloudUser}
        authReady={authReady}
        onSignInGoogle={async () => {
          await signInWithGoogle();
        }}
        onSignOut={async () => {
          await signOutFirebase();
          setNoticeBanner('Berhasil keluar dari akun Cloud.');
        }}
        activeDoc={doc}
        onDocCloudLinked={(cloudProjectId, roomId) => {
          updateActiveDoc((d) => ({ ...d, cloudProjectId, collabRoomId: roomId }));
        }}
        onOpenDocumentInTab={(loadedDoc) => {
          const normalized = normalizeDocument(loadedDoc);
          setDocuments((prev) => [...prev, normalized]);
          setHistories((prev) => ({
            ...prev,
            [normalized.id]: createInitialHistory(normalized, 'Buka Dokumen Cloud'),
          }));
          setActiveDocId(normalized.id);
          setSelectedIds([]);
          setActiveLayerId(normalized.layers[0]?.id ?? 'layer_1');
          fitArtboard(normalized.artboard);
        }}
        onRestoreVersionToActiveDoc={(restoredDoc) => {
          const normalized = normalizeDocument(restoredDoc);
          updateActiveDoc(() => ({ ...normalized, id: doc.id }));
          setHistories((prev) => ({
            ...prev,
            [doc.id]: createInitialHistory(normalized, 'Pulihkan Versi Cloud'),
          }));
          setSelectedIds([]);
          fitArtboard(normalized.artboard);
        }}
        onImportSharedSymbol={(sym) => {
          const nextSym = { ...sym, id: uid('sym') };
          updateActiveDoc((d) => ({
            ...d,
            symbols: [...(d.symbols ?? []), nextSym],
          }));
          setActiveSymbolId(nextSym.id);
        }}
        onImportSharedSwatches={(swatches) => {
          updateActiveDoc((d) => {
            const existingNames = new Set((d.swatches ?? []).map((s) => s.name));
            const unique = swatches
              .filter((s) => !existingNames.has(s.name))
              .map((s) => ({ ...s, id: uid('sw') }));
            return { ...d, swatches: [...(d.swatches ?? []), ...unique] };
          });
        }}
        onImportSharedGraphicStyle={(style) => {
          updateActiveDoc((d) => ({
            ...d,
            graphicStyles: [...(d.graphicStyles ?? []), { ...style, id: uid('gs') }],
          }));
        }}
        collabStatus={collabStatus}
        collabRoomId={collabRoomId}
        collabParticipants={collabParticipants}
        onJoinCollabRoom={handleJoinCollabRoom}
        onLeaveCollabRoom={handleLeaveCollabRoom}
        onNotify={(msg) => setNoticeBanner(msg)}
      />

      <TransformEachModal
        isOpen={transformEachOpen}
        selectedCount={selectedIds.length}
        onClose={() => setTransformEachOpen(false)}
        onApply={handleApplyTransformEach}
      />

      <RotateModal
        isOpen={rotateModalOpen}
        selectionCount={selectedIds.length}
        defaultCenter={rotateDefaultCenter}
        customPivot={rotatePivot}
        onResetPivot={() => setRotatePivot(null)}
        onPreview={handleRotatePreview}
        onApply={handleApplyRotateModal}
        onClose={() => {
          if (rotatePreviewBaseObjectsRef.current) {
            previewObjects(rotatePreviewBaseObjectsRef.current);
            rotatePreviewBaseObjectsRef.current = null;
          }
          setRotateModalOpen(false);
        }}
      />

      <TransformDialogs
        kind={transformDialogKind}
        selectionCount={selectedIds.length}
        pivot={transformDialogPivot}
        onPreview={handlePreviewTransformDialog}
        onApply={handleApplyTransformDialog}
        onClose={() => {
          if (transformPreviewBaseObjectsRef.current) {
            previewObjects(transformPreviewBaseObjectsRef.current);
            transformPreviewBaseObjectsRef.current = null;
          }
          setTransformDialogKind(null);
        }}
      />

      <WarpOptionsModal
        isOpen={Boolean(warpModalState?.open)}
        initialValues={warpModalState?.initialValues}
        selectionCount={warpBaseSelectedIdsRef.current.length || selectedIds.length}
        hasTextSelection={(warpBaseObjectsRef.current ?? doc.objects).some(
          (o) =>
            (warpBaseSelectedIdsRef.current.length > 0
              ? warpBaseSelectedIdsRef.current
              : selectedIds
            ).includes(o.id) && o.type === 'text'
        )}
        onPreview={handlePreviewEnvelopeWarp}
        onApply={handleApplyWarpDialog}
        onClose={() => {
          if (warpBaseObjectsRef.current) {
            previewObjects(warpBaseObjectsRef.current);
            warpBaseObjectsRef.current = null;
          }
          warpBaseSelectedIdsRef.current = [];
          setWarpModalState(null);
        }}
      />

      {offsetPathModalOpen && (
        <OffsetPathModal
          open={offsetPathModalOpen}
          mode={offsetPathModalMode}
          initialPreset={offsetPathModalPreset}
          defaultUnit={docPrintSettings.unit}
          selectionCount={selectedIds.length}
          initialOffsetPx={
            offsetPathModalMode === 'effect'
              ? selectedObjects[0]?.effects?.liveOffsetPath?.offset ?? 12
              : 12
          }
          initialJoins={
            offsetPathModalMode === 'effect'
              ? selectedObjects[0]?.effects?.liveOffsetPath?.joins ?? 'miter'
              : 'miter'
          }
          initialMiterLimit={
            offsetPathModalMode === 'effect'
              ? selectedObjects[0]?.effects?.liveOffsetPath?.miterLimit ?? 4
              : 4
          }
          onPreview={handlePreviewOffsetPathModal}
          onApply={handleApplyOffsetPathModal}
          onClose={() => {
            if (offsetPathBaseObjectsRef.current) {
              previewObjects(offsetPathBaseObjectsRef.current);
              offsetPathBaseObjectsRef.current = null;
            }
            setOffsetPathModalOpen(false);
          }}
        />
      )}

      <PathPrecisionModals
        kind={pathDialogKind}
        selectionCount={selectedIds.length}
        simplifyPointStats={simplifyStats}
        onPathItemCount={
          pathDialogKind === 'objectsOnPath'
            ? resolveObjectsOnPathRoles(pathDialogBaseObjectsRef.current ?? doc.objects, selectedIds).items.length
            : 0
        }
        onPathSpineName={
          pathDialogKind === 'objectsOnPath'
            ? resolveObjectsOnPathRoles(pathDialogBaseObjectsRef.current ?? doc.objects, selectedIds).spine?.name
            : undefined
        }
        onPreview={handlePreviewPathDialog}
        onApply={handleApplyPathDialog}
        onClose={() => {
          if (pathDialogBaseObjectsRef.current) {
            previewObjects(pathDialogBaseObjectsRef.current);
            pathDialogBaseObjectsRef.current = null;
          }
          setPathDialogKind(null);
        }}
      />

      <PathPrecisionModals
        kind={pathDialogKind}
        selectionCount={selectedIds.length}
        simplifyPointStats={simplifyStats}
        onPathItemCount={
          pathDialogKind === 'objectsOnPath'
            ? resolveObjectsOnPathRoles(pathDialogBaseObjectsRef.current ?? doc.objects, selectedIds).items.length
            : 0
        }
        onPathSpineName={
          pathDialogKind === 'objectsOnPath'
            ? resolveObjectsOnPathRoles(pathDialogBaseObjectsRef.current ?? doc.objects, selectedIds).spine?.name
            : undefined
        }
        onPreview={handlePreviewPathDialog}
        onApply={handleApplyPathDialog}
        onClose={() => {
          if (pathDialogBaseObjectsRef.current) {
            previewObjects(pathDialogBaseObjectsRef.current);
            pathDialogBaseObjectsRef.current = null;
          }
          setPathDialogKind(null);
        }}
      />

      <ColorPickerModal
        isOpen={colorPickerTarget !== null}
        target={colorPickerTarget ?? 'fill'}
        initialColor={colorPickerTarget === 'stroke' ? toolDisplayStroke : toolDisplayFill}
        iccProfileId={docPrintSettings.iccProfileId}
        renderingIntent={docPrintSettings.renderingIntent}
        customIccProfiles={doc.customIccProfiles ?? []}
        swatches={doc.swatches ?? DEFAULT_SWATCHES}
        onApply={handleApplyColorPicker}
        onClose={() => setColorPickerTarget(null)}
      />

      <AiVectorModal
        isOpen={aiVectorModalOpen}
        onClose={() => setAiVectorModalOpen(false)}
        onInsertSvg={handleInsertAiSvg}
        onInsertSmartDesign={handleInsertSmartDesign}
      />

      <RecolorArtworkModal
        isOpen={recolorModalOpen}
        onClose={() => setRecolorModalOpen(false)}
        objects={doc.objects}
        selectedIds={selectedIds}
        onApplyRecolor={handleApplyRecolor}
      />

      <GraphToolModal
        isOpen={graphModalOpen}
        onClose={() => setGraphModalOpen(false)}
        artboardCenter={{
          x: activeArtboardItem.x + activeArtboardItem.width / 2,
          y: activeArtboardItem.y + activeArtboardItem.height / 2,
        }}
        onCreateGraph={handleCreateGraph}
      />

      <MacroRecorderModal
        isOpen={macroModalOpen}
        onClose={() => setMacroModalOpen(false)}
        isRecording={isRecordingMacro}
        recordingSteps={recordingSteps}
        macros={macros}
        selectionCount={selectedIds.length}
        lastSavedMacroId={lastSavedMacroId}
        onStartRecording={(name) => {
          setRecordingSteps([]);
          setLastSavedMacroId(null);
          setPendingMacroName(name?.trim() || `Aksi Cepat ${macros.length + 1}`);
          setIsRecordingMacro(true);
          setNoticeBanner('Perekaman Makro aktif — edit objek di kanvas, lalu klik "Stop & Simpan" pada panel REC.');
        }}
        onStopAndSaveRecording={(name) => {
          setIsRecordingMacro(false);
          if (recordingSteps.length > 0) {
            const created = createMacroRecord(name, recordingSteps);
            setMacros((prev) => [created, ...prev]);
            setLastSavedMacroId(created.id);
            setRecordingSteps([]);
            setNoticeBanner(
              `Makro "${created.name}" (${created.steps.length} langkah) disimpan di Daftar Makro Aplikasi.`
            );
          } else {
            setNoticeBanner(
              'Belum ada aksi yang terekam — pilih objek lalu ubah warna, transformasi, atau efek sebelum Stop.'
            );
          }
        }}
        onPlayMacro={handlePlayMacro}
        onDeleteMacro={(macroId) => setMacros((prev) => prev.filter((m) => m.id !== macroId))}
        onImportMacros={(imported) => {
          setMacros((prev) => [...imported, ...prev]);
          setNoticeBanner(`${imported.length} makro berhasil diimpor.`);
        }}
      />

      <PerspectiveGridModal
        isOpen={perspectiveGridModalOpen}
        onClose={() => setPerspectiveGridModalOpen(false)}
        config={
          doc.perspectiveGrid ??
          createDefaultPerspectiveGrid(activeArtboardItem.width, activeArtboardItem.height)
        }
        onChange={(nextGrid) =>
          updateActiveDoc((d) => ({ ...d, perspectiveGrid: nextGrid }))
        }
      />

      <ShowcaseGalleryModal
        isOpen={showcaseGalleryOpen}
        onClose={() => setShowcaseGalleryOpen(false)}
        onOpenArtwork={handleOpenShowcaseArtwork}
      />

      <AboutModal
        isOpen={aboutModalOpen}
        onClose={() => setAboutModalOpen(false)}
        appVersion={APP_VERSION}
      />

      {showSplash && (
        <SplashScreen
          onFinish={() => setShowSplash(false)}
          readySignal={true}
        />
      )}

      <TutorialTour
        isOpen={tutorialTourOpen}
        onClose={() => {
          markTourCompleted();
          setShowTourPrompt(false);
          setTutorialTourOpen(false);
        }}
        onSelectTool={setActiveTool}
        onFocusInspectorTab={(tab) => {
          setInspectorCollapsed(false);
          setInspectorTab(tab);
        }}
        onFitArtboard={() => fitArtboard(doc.artboard)}
        onOpenGallery={() => {
          setTutorialTourOpen(false);
          setShowcaseGalleryOpen(true);
        }}
      />
    </div>
  );
}
