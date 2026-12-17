import React, { useState } from 'react';
import {
  AlertTriangle,
  AlignCenter,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignJustify,
  AlignLeft,
  AlignRight,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsDown,
  ChevronsUp,
  Combine,
  Compass,
  Copy,
  Download,
  Eraser,
  Expand,
  Eye,
  EyeOff,
  FlipHorizontal2,
  FlipVertical2,
  Frame,
  Grid3X3,
  Group,
  History,
  Image as ImageIcon,
  Italic,
  Layers2,
  Link2,
  Loader2,
  Lock,
  Magnet,
  Merge,
  MoveHorizontal,
  PaintBucket,
  Paintbrush,
  Pencil,
  Plus,
  Printer,
  Ruler,
  Scaling,
  Scissors,
  Search,
  SlidersHorizontal,
  Sparkles,
  Spline,
  Stamp,
  Strikethrough,
  Trash2,
  Type,
  Underline,
  Ungroup,
  Unlink,
  Upload,
  Wand2,
  Waves,
} from 'lucide-react';
import {
  DEFAULT_GRAPHIC_STYLES,
  DEFAULT_PATTERN_LIBRARY,
  DEFAULT_SYMBOL_LIBRARY,
} from '../vector/assets';
import { AppearancePanel } from './AppearancePanel';
import { getGroupAncestors, getLayerDepth } from '../vector/hierarchy';
import { computeEffectiveDpi } from '../vector/imageTrace';
import { scaleProportionalDimensions } from '../vector/precisionTools';
import {
  DEFAULT_SWATCHES,
  HarmonyMode,
  applyTintToHex,
  cmykIccToHex,
  exportSwatchesToAse,
  generateColorHarmony,
  grayscalePctToHex,
  hexToCmykIcc,
  hexToGrayscalePct,
  hexToHsb,
  hexToRgb255,
  hsbToHex,
  isOutOfGamut,
  normalizeHex,
  parsePaletteFile,
  rgb255ToHex,
} from '../vector/colorManagement';
import { DEFAULT_PRINT_SETTINGS } from '../vector/prepress';
import {
  getObjectBounds,
  pathToSvgD,
  round2,
  scaleObjectToBounds,
  translateObject,
  uid,
} from '../vector/geometry';
import { LIQUIFY_MODES, WARP_PRESETS } from '../vector/distortion';
import {
  FONT_WEIGHT_OPTIONS,
  LocalFontStatus,
  TextCharacterPatch,
  getEffectiveTextDecoration,
  hasStrikethroughDecoration,
  hasUnderlineDecoration,
  isTypeTool,
} from '../vector/typography';
import { FontFamilyPicker, FontSizeCombo } from './FontFamilyPicker';
import {
  AlignMode,
  ArrangeMode,
  Artboard,
  ArtboardItem,
  BlendMode,
  BrushPreset,
  BrushType,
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
  StrokeWidthPoint,
  SymbolDefinition,
  ToolId,
  VectorGroup,
  VectorLayer,
  VectorObject,
  VectorText,
  WarpPresetId,
} from '../vector/types';
import {
  removeWidthPoint,
  WIDTH_PROFILE_PRESETS,
  WidthProfilePresetDef,
} from '../vector/variableStroke';
import type { DistributeMode } from '../vector/precisionTools';

interface InspectorPanelProps {
  artboard: Artboard;
  artboards: ArtboardItem[];
  activeArtboardId: string;
  onSelectArtboard: (id: string) => void;
  onAddArtboard: () => void;
  onDeleteArtboard: (id: string) => void;
  onUpdateArtboards: (artboards: ArtboardItem[]) => void;
  layers: VectorLayer[];
  objects: VectorObject[];
  selectedIds: string[];
  activeLayerId: string;
  activeTool: ToolId;
  eraserSize: number;
  onChangeEraserSize: (size: number) => void;
  eraserShape: 'circle' | 'square';
  onChangeEraserShape: (shape: 'circle' | 'square') => void;
  activeColorTarget: 'fill' | 'stroke';
  activeFill: string | null;
  activeStroke: string | null;
  selectedAnchor: { objectId: string; pointIdx: number } | null;
  onToggleAnchorSmooth: (objectId: string, pointIdx: number) => void;
  onDeleteAnchor: (objectId: string, pointIdx: number) => void;
  onUpdateArtboard: (artboard: Artboard) => void;
  onSelectIds: (ids: string[]) => void;
  onSetActiveLayer: (id: string) => void;
  onAddLayer: () => void;
  onRenameLayer: (id: string, name: string) => void;
  onToggleLayerVisible: (id: string) => void;
  onToggleLayerLock: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onUpdateObjects: (next: VectorObject[]) => void;
  onAlign: (mode: AlignMode, toArtboard?: boolean) => void;
  onDistribute?: (mode: DistributeMode, toArtboard?: boolean, fixedSpacingPx?: number) => void;
  onOpenTransformEach?: () => void;
  onGenerateContour?: (
    direction: 'outward' | 'inward',
    steps: number,
    offsetPx: number,
    endFillColor?: string | null
  ) => void;
  onPathfinder: (op: PathfinderOp) => void;
  onFlip: (axis: 'horizontal' | 'vertical') => void;
  onGroup: () => void;
  onUngroup: () => void;
  onConvertToPath: () => void;
  onArrange: (mode: ArrangeMode) => void;
  onMakeClippingMask: () => void;
  onReleaseClippingMask: () => void;
  onOffsetPath: (offsetPx: number) => void;
  onOpenOffsetPath?: () => void;
  onOpenOuterOutline?: () => void;
  onMakeCompoundPath: () => void;
  onReleaseCompoundPath: () => void;
  onOutlineStroke: () => void;
  onExpandAppearance: () => void;
  onSimplifyPath: () => void;
  onJoinPaths: () => void;
  onAverageAnchors: () => void;
  onReversePath: () => void;
  onToggleCloseOpenPath: () => void;
  onCreateBlend: () => void;
  onUpdateBlend: (
    blendId: string,
    opts: { mode: 'steps' | 'distance' | 'smooth'; steps: number; distancePx?: number; reverse?: boolean }
  ) => void;
  onReverseBlend: (blendId: string) => void;
  onReleaseBlend: (blendId: string) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onApplySwatch: (hex: string) => void;
  onApplyGradientPreset: (grad: GradientFill) => void;
  activeBrushPreset: BrushPreset;
  allBrushPresets: BrushPreset[];
  onChangeBrushPreset: (preset: BrushPreset) => void;
  onSaveCustomBrush: (preset: BrushPreset) => void;
  onDeleteCustomBrush: (id: string) => void;
  onApplyBrushToSelected: (preset: BrushPreset) => void;
  onDetachBrush: () => void;
  customWidthProfiles: WidthProfilePresetDef[];
  onApplyWidthProfilePreset: (presetId: string) => void;
  onSaveCustomWidthProfile: (profile: StrokeWidthPoint[], baseStrokeWidth: number) => void;
  onDeleteCustomWidthProfile: (id: string) => void;
  onResetWidthProfile: () => void;
  onMakeLivePaintGroup: () => void;
  onExpandLivePaintGroup: (groupId?: string) => void;
  freeTransformMode: FreeTransformMode;
  onChangeFreeTransformMode: (mode: FreeTransformMode) => void;
  onApplyPerspectivePreset: (preset: 'top' | 'bottom' | 'left' | 'right' | 'shearX' | 'shearY') => void;
  liquifyMode: LiquifyMode;
  onChangeLiquifyMode: (mode: LiquifyMode) => void;
  liquifyRadius: number;
  onChangeLiquifyRadius: (radius: number) => void;
  liquifyIntensity: number;
  onChangeLiquifyIntensity: (intensity: number) => void;
  onApplyEnvelopeWarp: (preset: WarpPresetId, bend: number, hDistort: number, vDistort: number) => void;
  onMakeEnvelopeMesh: (rows?: number, cols?: number) => void;
  onExpandEnvelope: () => void;
  onReleaseEnvelope: () => void;
  selectedMeshNodeId: string | null;
  onSelectMeshNode: (nodeId: string | null) => void;
  onCreateGradientMesh: (rows: number, cols: number) => void;
  onUpdateMeshNodeProp: (objectId: string, nodeId: string, patch: { color?: string; opacity?: number }) => void;
  onMutateGradientMesh?: (action: 'addRow' | 'removeRow' | 'addCol' | 'removeCol') => void;
  onExpandGradientMesh: () => void;
  onClearGradientMesh: () => void;
  allFonts: FontEntry[];
  onConvertTextToOutlines: () => void;
  onOpenFindReplace: () => void;
  onOpenFontManager: () => void;
  systemFontCount?: number;
  localFontStatus?: LocalFontStatus;
  onLoadLocalFonts?: () => void;
  swatches?: ColorSwatch[];
  printSettings?: PrintSettings;
  customIccProfiles?: IccProfileInfo[];
  onApplyColorSwatch?: (swatch: ColorSwatch) => void;
  onAddColorSwatch?: (swatch: ColorSwatch) => void;
  onUpdateColorSwatch?: (swatch: ColorSwatch) => void;
  onDeleteColorSwatch?: (swatchId: string) => void;
  onImportPaletteSwatches?: (imported: ColorSwatch[]) => void;
  onOpenPrintSetup?: (tab?: 'setup' | 'color' | 'preflight') => void;
  symbols?: SymbolDefinition[];
  activeSymbolId?: string;
  onSelectActiveSymbol?: (id: string) => void;
  onCreateSymbolFromSelection?: () => void;
  onPlaceSymbolOnCanvas?: (symbolId: string) => void;
  onBreakSymbolLink?: () => void;
  graphicStyles?: GraphicStyleItem[];
  onApplyGraphicStyle?: (style: GraphicStyleItem) => void;
  onSaveGraphicStyleFromSelection?: (name: string) => void;
  patterns?: PatternSwatch[];
  onApplyPatternFill?: (patternId: string | null) => void;
  onOpenPatternMaker?: () => void;
  onExpandPatternFill?: () => void;
  onOpenImageTrace?: () => void;
  onReplaceImageFile?: (objectId: string, file: File) => void;
  onCreateImageMask?: (imageId: string) => void;
  onRoundCornerAnchor?: (objectId: string, pointIdx: number, radius: number) => void;
  magicWandTolerance?: number;
  onChangeMagicWandTolerance?: (tolerance: number) => void;
  onAiSuggestLayers?: () => Promise<void> | void;
  historyEntries?: Array<{ id: string; label: string; timestamp: number }>;
  historyIndex?: number;
  onJumpToHistory?: (idx: number) => void;
  zoom?: number;
  pan?: { x: number; y: number };
  onZoomChange?: (zoom: number) => void;
  onPanChange?: (pan: { x: number; y: number }) => void;
  widthPx?: number;
  controlledTab?: 'properties' | 'layers' | 'swatches' | 'assets';
  onTabChange?: (tab: 'properties' | 'layers' | 'swatches' | 'assets') => void;
  groups?: VectorGroup[];
  onAddSublayer?: (parentId: string) => void;
  onToggleLayerExpanded?: (id: string) => void;
  onCreateCompoundShape?: (op: 'unite' | 'minus' | 'intersect' | 'exclude') => void;
  onUpdateCompoundShapeOp?: (objectId: string, op: 'unite' | 'minus' | 'intersect' | 'exclude') => void;
  onExpandCompoundShape?: (objectId: string) => void;
  onLinkTextThread?: (sourceId: string, targetId: string) => void;
  onUnlinkTextThread?: (frameId: string) => void;
  onUpdateObjectsWithLabel?: (next: VectorObject[], label?: string) => void;
  onOpenRecolorModal?: () => void;
  recentFontFamilies?: string[];
  activeFontFamily?: string;
  activeFontWeight?: string;
  activeFontStyle?: 'normal' | 'italic';
  activeFontSize?: number;
  activeTextAlign?: 'left' | 'center' | 'right' | 'justify';
  onChangeTextCharacter?: (patch: TextCharacterPatch) => void;
  showRulers?: boolean;
  onToggleRulers?: () => void;
  showGrid?: boolean;
  onToggleGrid?: () => void;
  showGuides?: boolean;
  onToggleGuides?: () => void;
  snapToGrid?: boolean;
  onToggleSnap?: () => void;
  smartGuides?: boolean;
  onToggleSmartGuides?: () => void;
  onChangeUnit?: (unit: 'px' | 'mm' | 'cm' | 'in') => void;
  onActivateArtboardTool?: () => void;
  onOpenPreferences?: () => void;
}

const SWATCH_GROUPS = [
  {
    name: 'Studio & Netral',
    colors: ['#0F172A', '#1E293B', '#334155', '#64748B', '#94A3B8', '#CBD5E1', '#F8FAFC', '#FFFFFF'],
  },
  {
    name: 'Aksen Kreatif',
    colors: ['#2F80ED', '#38BDF8', '#0D9488', '#10B981', '#F59E0B', '#F97316', '#EF4444', '#EC4899'],
  },
  {
    name: 'Print CMYK Aman',
    colors: ['#00AEEF', '#EC008C', '#FFF200', '#231F20', '#1D4ED8', '#B91C1C', '#15803D', '#7E22CE'],
  },
];

const GRADIENT_PRESETS: Array<{ name: string; gradient: GradientFill }> = [
  {
    name: 'Senja',
    gradient: {
      type: 'linear',
      angle: 135,
      stops: [
        { offset: 0, color: '#FDE047' },
        { offset: 50, color: '#F97316' },
        { offset: 100, color: '#EF4444' },
      ],
    },
  },
  {
    name: 'Samudra',
    gradient: {
      type: 'linear',
      angle: 135,
      stops: [
        { offset: 0, color: '#38BDF8' },
        { offset: 100, color: '#1D4ED8' },
      ],
    },
  },
  {
    name: 'Zamrud',
    gradient: {
      type: 'linear',
      angle: 135,
      stops: [
        { offset: 0, color: '#34D399' },
        { offset: 100, color: '#0F766E' },
      ],
    },
  },
  {
    name: 'Beri',
    gradient: {
      type: 'linear',
      angle: 135,
      stops: [
        { offset: 0, color: '#F472B6' },
        { offset: 100, color: '#7E22CE' },
      ],
    },
  },
  {
    name: 'Krom',
    gradient: {
      type: 'radial',
      angle: 0,
      stops: [
        { offset: 0, color: '#FFFFFF' },
        { offset: 100, color: '#64748B' },
      ],
    },
  },
];

const ARTBOARD_QUICK_PRESETS = [
  { label: 'Poster 900×640', width: 900, height: 640 },
  { label: 'IG 1080×1080', width: 1080, height: 1080 },
  { label: 'A4 595×842', width: 595, height: 842 },
  { label: 'HD 1280×720', width: 1280, height: 720 },
];

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  artboard,
  artboards,
  activeArtboardId,
  onSelectArtboard,
  onAddArtboard,
  onDeleteArtboard,
  onUpdateArtboards,
  layers,
  objects,
  selectedIds,
  activeLayerId,
  activeTool,
  eraserSize,
  onChangeEraserSize,
  eraserShape,
  onChangeEraserShape,
  activeColorTarget,
  activeFill,
  activeStroke,
  selectedAnchor,
  onToggleAnchorSmooth,
  onDeleteAnchor,
  onUpdateArtboard,
  onSelectIds,
  onSetActiveLayer,
  onAddLayer,
  onRenameLayer,
  onToggleLayerVisible,
  onToggleLayerLock,
  onDeleteLayer,
  onUpdateObjects,
  onAlign,
  onDistribute,
  onOpenTransformEach,
  onGenerateContour,
  onPathfinder,
  onFlip,
  onGroup,
  onUngroup,
  onConvertToPath,
  onArrange,
  onMakeClippingMask,
  onReleaseClippingMask,
  onOffsetPath,
  onOpenOffsetPath,
  onOpenOuterOutline,
  onMakeCompoundPath,
  onReleaseCompoundPath,
  onOutlineStroke,
  onExpandAppearance,
  onSimplifyPath,
  onJoinPaths,
  onAverageAnchors,
  onReversePath,
  onToggleCloseOpenPath,
  onCreateBlend,
  onUpdateBlend,
  onReverseBlend,
  onReleaseBlend,
  onDuplicate,
  onDelete,
  onApplySwatch,
  onApplyGradientPreset,
  activeBrushPreset,
  allBrushPresets,
  onChangeBrushPreset,
  onSaveCustomBrush,
  onDeleteCustomBrush,
  onApplyBrushToSelected,
  onDetachBrush,
  customWidthProfiles,
  onApplyWidthProfilePreset,
  onSaveCustomWidthProfile,
  onDeleteCustomWidthProfile,
  onResetWidthProfile,
  onMakeLivePaintGroup,
  onExpandLivePaintGroup,
  freeTransformMode,
  onChangeFreeTransformMode,
  onApplyPerspectivePreset,
  liquifyMode,
  onChangeLiquifyMode,
  liquifyRadius,
  onChangeLiquifyRadius,
  liquifyIntensity,
  onChangeLiquifyIntensity,
  onApplyEnvelopeWarp,
  onMakeEnvelopeMesh,
  onExpandEnvelope,
  onReleaseEnvelope,
  selectedMeshNodeId,
  onSelectMeshNode,
  onCreateGradientMesh,
  onUpdateMeshNodeProp,
  onMutateGradientMesh,
  onExpandGradientMesh,
  onClearGradientMesh,
  allFonts,
  onConvertTextToOutlines,
  onOpenFindReplace,
  onOpenFontManager,
  systemFontCount = 0,
  localFontStatus = 'idle',
  onLoadLocalFonts,
  swatches: swatchesProp,
  printSettings: printSettingsProp,
  customIccProfiles = [],
  onApplyColorSwatch,
  onAddColorSwatch,
  onUpdateColorSwatch,
  onDeleteColorSwatch,
  onImportPaletteSwatches,
  onOpenPrintSetup,
  symbols: symbolsProp,
  activeSymbolId: activeSymbolIdProp,
  onSelectActiveSymbol,
  onCreateSymbolFromSelection,
  onPlaceSymbolOnCanvas,
  onBreakSymbolLink,
  graphicStyles: graphicStylesProp,
  onApplyGraphicStyle,
  onSaveGraphicStyleFromSelection,
  patterns: patternsProp,
  onApplyPatternFill,
  onOpenPatternMaker,
  onExpandPatternFill,
  onOpenImageTrace,
  onReplaceImageFile,
  onCreateImageMask,
  onRoundCornerAnchor,
  magicWandTolerance = 32,
  onChangeMagicWandTolerance,
  onAiSuggestLayers,
  historyEntries = [],
  historyIndex = 0,
  onJumpToHistory,
  zoom = 1,
  pan = { x: 80, y: 40 },
  onZoomChange,
  onPanChange,
  widthPx = 288,
  controlledTab,
  onTabChange,
  groups = [],
  onAddSublayer,
  onToggleLayerExpanded,
  onCreateCompoundShape,
  onUpdateCompoundShapeOp,
  onExpandCompoundShape,
  onLinkTextThread,
  onUnlinkTextThread,
  onUpdateObjectsWithLabel,
  onOpenRecolorModal,
  recentFontFamilies = [],
  activeFontFamily = 'Plus Jakarta Sans',
  activeFontWeight = '600',
  activeFontStyle = 'normal',
  activeFontSize = 28,
  activeTextAlign = 'left',
  onChangeTextCharacter,
  showRulers = true,
  onToggleRulers,
  showGrid = false,
  onToggleGrid,
  showGuides = true,
  onToggleGuides,
  snapToGrid = false,
  onToggleSnap,
  smartGuides = true,
  onToggleSmartGuides,
  onChangeUnit,
  onActivateArtboardTool,
  onOpenPreferences,
}) => {
  const [tab, setTab] = useState<'properties' | 'layers' | 'swatches' | 'assets'>(controlledTab ?? 'properties');

  React.useEffect(() => {
    if (controlledTab) {
      setTab(controlledTab);
    }
  }, [controlledTab]);

  const handleSetTab = (nextTab: 'properties' | 'layers' | 'swatches' | 'assets') => {
    setTab(nextTab);
    onTabChange?.(nextTab);
  };
  type InspectorTabId = 'properties' | 'layers' | 'swatches' | 'assets';
  const [tabOrder, setTabOrder] = useState<InspectorTabId[]>(() => {
    try {
      const raw = localStorage.getItem('vektorai_inspector_tabs_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as InspectorTabId[];
        const valid: InspectorTabId[] = ['properties', 'layers', 'swatches', 'assets'];
        if (
          Array.isArray(parsed) &&
          parsed.length === 4 &&
          valid.every((t) => parsed.includes(t))
        ) {
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
    return ['properties', 'layers', 'swatches', 'assets'];
  });
  const [draggingTab, setDraggingTab] = useState<InspectorTabId | null>(null);
  const [reorderTabsMode, setReorderTabsMode] = useState(false);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [constrainProportions, setConstrainProportions] = useState<boolean>(false);
  const toggleSection = (key: string) =>
    setCollapsedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  const updateTabOrder = (nextOrder: InspectorTabId[]) => {
    setTabOrder(nextOrder);
    try {
      localStorage.setItem('vektorai_inspector_tabs_v1', JSON.stringify(nextOrder));
    } catch {
      // ignore storage errors
    }
  };
  const moveTab = (id: InspectorTabId, dir: -1 | 1) => {
    const idx = tabOrder.indexOf(id);
    const targetIdx = idx + dir;
    if (idx < 0 || targetIdx < 0 || targetIdx >= tabOrder.length) return;
    const copy = [...tabOrder];
    const [removed] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, removed);
    updateTabOrder(copy);
  };
  const [colorModel, setColorModel] = useState<'rgb' | 'cmyk' | 'hsb' | 'grayscale'>('cmyk');
  const [harmonyMode, setHarmonyMode] = useState<HarmonyMode>('triadic');
  const [editingSwatchId, setEditingSwatchId] = useState<string | null>(null);
  const [editingSwatchHex, setEditingSwatchHex] = useState('#2F80ED');
  const [editingSwatchName, setEditingSwatchName] = useState('');
  const [newSpotName, setNewSpotName] = useState('');
  const [newStyleName, setNewStyleName] = useState('');
  const paletteFileRef = React.useRef<HTMLInputElement>(null);
  const relinkFileRef = React.useRef<HTMLInputElement>(null);
  const [renamingLayerId, setRenamingLayerId] = useState<string | null>(null);
  const [layerNameDraft, setLayerNameDraft] = useState('');
  const [alignToArtboard, setAlignToArtboard] = useState(true);
  const [offsetPx, setOffsetPx] = useState(12);
  const [distributeGapPx, setDistributeGapPx] = useState<string>('');
  const [contourDir, setContourDir] = useState<'outward' | 'inward'>('outward');
  const [contourSteps, setContourSteps] = useState(3);
  const [contourOffset, setContourOffset] = useState(8);
  const [contourEndColor, setContourEndColor] = useState('#F59E0B');
  const [cornerRadiusDraft, setCornerRadiusDraft] = useState<number>(12);
  const [aiLayerLoading, setAiLayerLoading] = useState(false);
  const [aiLayerError, setAiLayerError] = useState<string | null>(null);
  const [historyExpanded, setHistoryExpanded] = useState(false);

  const printSettings = printSettingsProp ?? DEFAULT_PRINT_SETTINGS;
  const docSwatches = swatchesProp ?? DEFAULT_SWATCHES;
  const docSymbols = symbolsProp ?? DEFAULT_SYMBOL_LIBRARY;
  const activeSymbolId = activeSymbolIdProp ?? docSymbols[0]?.id ?? 'sym_star_badge';
  const docGraphicStyles = graphicStylesProp ?? DEFAULT_GRAPHIC_STYLES;
  const docPatterns = patternsProp ?? DEFAULT_PATTERN_LIBRARY;

  const selectedObjs = objects.filter((o) => selectedIds.includes(o.id));
  const primary = selectedObjs.length === 1 ? selectedObjs[0] : null;
  const refObj = selectedObjs[0] ?? null;
  const primaryBounds = primary ? getObjectBounds(primary) : null;
  const nonTextSelectedCount = selectedObjs.filter(
    (o) => o.type !== 'text' && o.type !== 'image' && o.type !== 'symbol'
  ).length;
  const hasGroup = selectedObjs.some((o) => Boolean(o.groupId));
  const hasClipMask = selectedObjs.some((o) => Boolean(o.clipGroupId));
  const hasCompound = selectedObjs.some((o) => o.type === 'path' && Boolean(o.holes && o.holes.length > 0));
  const hasPathSelected = selectedObjs.some((o) => o.type === 'path');
  const hasStrokeSelected = selectedObjs.some(
    (o) =>
      o.type !== 'text' &&
      o.type !== 'image' &&
      o.type !== 'symbol' &&
      Boolean(o.stroke && o.strokeWidth > 0)
  );
  const hasBrushSelected = selectedObjs.some((o) => Boolean(o.brushMeta));
  const activeBlendMeta = selectedObjs.find((o) => Boolean(o.blendMeta))?.blendMeta ?? null;
  const activeLivePaintGroupId =
    selectedObjs.find((o) => Boolean(o.livePaintMeta))?.livePaintMeta?.groupId ?? null;
  const allWidthPresets = [...WIDTH_PROFILE_PRESETS, ...customWidthProfiles];
  const activeAbItem = artboards.find((ab) => ab.id === activeArtboardId) ?? artboards[0];
  const activeAnchorPath =
    selectedAnchor && primary?.id === selectedAnchor.objectId && primary.type === 'path'
      ? primary
      : null;

  const updateSelectedProp = (updater: (o: VectorObject) => VectorObject) => {
    onUpdateObjects(objects.map((o) => (selectedIds.includes(o.id) ? updater(o) : o)));
  };

  const setFillType = (mode: 'solid' | 'linear' | 'radial') => {
    if (mode === 'solid') {
      updateSelectedProp((o) => ({
        ...o,
        gradient: null,
        patternId: null,
        fill: o.fill ?? o.gradient?.stops[0]?.color ?? '#2F80ED',
      }));
      return;
    }
    const baseStart = refObj?.gradient?.stops[0]?.color ?? refObj?.fill ?? '#2F80ED';
    const baseEnd =
      refObj?.gradient?.stops[refObj.gradient.stops.length - 1]?.color ?? '#F97316';
    const nextGrad: GradientFill = {
      type: mode,
      angle: refObj?.gradient?.angle ?? 135,
      stops: [
        { offset: 0, color: baseStart },
        { offset: 100, color: baseEnd },
      ],
    };
    updateSelectedProp((o) => ({
      ...o,
      fill: baseStart,
      gradient: nextGrad,
      patternId: null,
    }));
  };

  return (
    <aside
      aria-label="Panel Properti dan Layer"
      style={{ width: widthPx }}
      className="bg-[#1C1D21] border-l border-[#32353D] flex flex-col shrink-0 select-none z-20 h-full overflow-hidden"
    >
      {/* Adobe Illustrator Flush Folder-Style Reorderable Tabs */}
      <div className="nv-panel-tabbar bg-[#181818] border-b border-[#383838] shrink-0">
        <div className="flex items-stretch">
          <div className="grid grid-cols-4 flex-1">
            {tabOrder.map((tid) => {
              const label =
                tid === 'properties'
                  ? 'Properties'
                  : tid === 'layers'
                  ? `Layers (${layers.length})`
                  : tid === 'swatches'
                  ? 'Swatches'
                  : 'Libraries';
              return (
                <button
                  key={tid}
                  type="button"
                  draggable
                  onDragStart={() => setDraggingTab(tid)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (!draggingTab || draggingTab === tid) return;
                    const copy = [...tabOrder];
                    const fromIdx = copy.indexOf(draggingTab);
                    const toIdx = copy.indexOf(tid);
                    if (fromIdx >= 0 && toIdx >= 0) {
                      const [moved] = copy.splice(fromIdx, 1);
                      copy.splice(toIdx, 0, moved);
                      updateTabOrder(copy);
                    }
                    setDraggingTab(null);
                  }}
                  onDragEnd={() => setDraggingTab(null)}
                  onClick={() => handleSetTab(tid)}
                  title="Klik untuk buka, seret untuk ubah urutan tab"
                  className={`py-2 text-[11px] font-medium border-r border-[#323232]/70 transition-colors truncate px-1 ${
                    tab === tid
                      ? 'nv-panel-tab-active bg-[#1F1F1F] text-white border-t-2 border-t-[#FF9A00]'
                      : 'nv-panel-tab-idle text-[#9CA3AF] hover:text-white border-t-2 border-t-transparent'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            aria-label="Atur Urutan Tab Panel"
            title="Atur urutan tab panel kanan"
            onClick={() => setReorderTabsMode((v) => !v)}
            className={`px-2 transition-colors shrink-0 flex items-center justify-center ${
              reorderTabsMode
                ? 'bg-[#2680EB] text-white'
                : 'text-[#9CA3AF] hover:text-white hover:bg-[#2B2B2B]'
            }`}
          >
            <ArrowLeftRight className="w-3 h-3" />
          </button>
        </div>
        {reorderTabsMode && (
          <div className="flex items-center justify-between gap-1 bg-[#141518] px-2 py-1 border-t border-[#2A2D34] text-[10px]">
            <span className="text-[#9CA3AF]">Move Tab:</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={tabOrder.indexOf(tab) <= 0}
                onClick={() => moveTab(tab, -1)}
                className="px-1.5 py-0.5 rounded bg-[#25272C] hover:bg-[#32353D] disabled:opacity-35 text-[#E5E7EB] flex items-center"
              >
                <ChevronLeft className="w-3 h-3" /> Left
              </button>
              <button
                type="button"
                disabled={tabOrder.indexOf(tab) >= tabOrder.length - 1}
                onClick={() => moveTab(tab, 1)}
                className="px-1.5 py-0.5 rounded bg-[#25272C] hover:bg-[#32353D] disabled:opacity-35 text-[#E5E7EB] flex items-center"
              >
                Right <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-5">
        {tab === 'properties' && (
          <>
            {activeTool === 'symbolSprayer' && (
              <div className="p-2.5 rounded-lg bg-[#141518] border border-[#FACC15]/40 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[#FACC15] flex items-center gap-1.5">
                    <Stamp className="w-3.5 h-3.5" /> Symbol Sprayer
                  </span>
                  <button
                    type="button"
                    onClick={() => setTab('assets')}
                    className="text-[10px] text-[#60A5FA] hover:underline"
                  >
                    Open Libraries
                  </button>
                </div>
                <select
                  aria-label="Simbol Aktif untuk Semprot"
                  value={activeSymbolId}
                  onChange={(e) => onSelectActiveSymbol?.(e.target.value)}
                  className="w-full bg-[#1C1D21] border border-[#32353D] rounded px-2 py-1 text-xs text-white"
                >
                  {docSymbols.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.category})
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-[#9CA3AF]">
                  Klik atau seret di kanvas untuk menyemprotkan instance simbol secara acak.
                </p>
              </div>
            )}

            {activeTool === 'eraser' && (
              <div className="p-2.5 rounded-lg bg-[#141518] border border-[#2F80ED]/40 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[#E5E7EB] flex items-center gap-1.5">
                    <Eraser className="w-3.5 h-3.5 text-[#FF9A00]" /> Brush Eraser
                  </span>
                  <span className="text-[10px] font-mono-num text-[#9CA3AF]">{eraserSize} px</span>
                </div>
                <input
                  aria-label="Ukuran Brush Eraser"
                  type="range"
                  min={4}
                  max={60}
                  value={eraserSize}
                  onChange={(e) => onChangeEraserSize(Number(e.target.value))}
                  className="w-full accent-[#2F80ED]"
                />
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onChangeEraserShape('circle')}
                    className={`py-1 rounded text-[10px] border ${
                      eraserShape === 'circle'
                        ? 'bg-[#2F80ED] border-[#2F80ED] text-white'
                        : 'bg-[#25272C] border-[#32353D] text-[#9CA3AF]'
                    }`}
                  >
                    Bulat
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeEraserShape('square')}
                    className={`py-1 rounded text-[10px] border ${
                      eraserShape === 'square'
                        ? 'bg-[#2F80ED] border-[#2F80ED] text-white'
                        : 'bg-[#25272C] border-[#32353D] text-[#9CA3AF]'
                    }`}
                  >
                    Kotak
                  </button>
                </div>
              </div>
            )}

            {activeTool === 'brush' && (
              <div className="p-2.5 rounded-lg bg-[#141518] border border-[#2F80ED]/50 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#E5E7EB] flex items-center gap-1.5">
                    <Paintbrush className="w-3.5 h-3.5 text-[#FF9A00]" /> Brush Engine
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onSaveCustomBrush(activeBrushPreset)}
                      className="px-1.5 py-0.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB]"
                    >
                      + Simpan
                    </button>
                    {activeBrushPreset.custom && (
                      <button
                        type="button"
                        aria-label="Hapus Brush Kustom"
                        onClick={() => onDeleteCustomBrush(activeBrushPreset.id)}
                        className="p-0.5 rounded hover:bg-red-600/80 text-[#9CA3AF] hover:text-white"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                <select
                  aria-label="Preset Brush"
                  value={activeBrushPreset.id}
                  onChange={(e) => {
                    const found = allBrushPresets.find((b) => b.id === e.target.value);
                    if (found) onChangeBrushPreset(found);
                  }}
                  className="w-full bg-[#1C1D21] border border-[#32353D] rounded px-2 py-1 text-xs text-[#E5E7EB]"
                >
                  {allBrushPresets.map((bp) => (
                    <option key={bp.id} value={bp.id}>
                      {bp.name}
                    </option>
                  ))}
                </select>

                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label htmlFor="brush-type" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                      Jenis Brush
                    </label>
                    <select
                      id="brush-type"
                      value={activeBrushPreset.type}
                      onChange={(e) =>
                        onChangeBrushPreset({
                          ...activeBrushPreset,
                          type: e.target.value as BrushType,
                        })
                      }
                      className="w-full bg-[#1C1D21] border border-[#32353D] rounded px-1.5 py-1 text-[11px] text-[#E5E7EB]"
                    >
                      <option value="basic">Basic</option>
                      <option value="calligraphy">Calligraphy</option>
                      <option value="art">Art Brush</option>
                      <option value="pattern">Pattern</option>
                      <option value="scatter">Scatter</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="brush-size" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                      Ukuran ({activeBrushPreset.size}px)
                    </label>
                    <input
                      id="brush-size"
                      type="number"
                      min={2}
                      max={80}
                      value={activeBrushPreset.size}
                      onChange={(e) =>
                        onChangeBrushPreset({
                          ...activeBrushPreset,
                          size: Math.max(2, Math.min(80, Number(e.target.value))),
                        })
                      }
                      className="w-full bg-[#1C1D21] border border-[#32353D] rounded px-2 py-1 text-[11px] font-mono-num text-white"
                    />
                  </div>
                </div>

                {activeBrushPreset.type === 'pattern' && (
                  <div>
                    <label htmlFor="brush-motif" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                      Motif Pattern
                    </label>
                    <select
                      id="brush-motif"
                      value={activeBrushPreset.patternMotif ?? 'chevron'}
                      onChange={(e) =>
                        onChangeBrushPreset({
                          ...activeBrushPreset,
                          patternMotif: e.target.value as 'dots' | 'chevron' | 'diamond' | 'dash',
                        })
                      }
                      className="w-full bg-[#1C1D21] border border-[#32353D] rounded px-2 py-1 text-[11px] text-[#E5E7EB]"
                    >
                      <option value="chevron">Chevron</option>
                      <option value="diamond">Diamond</option>
                      <option value="dots">Titik (Dots)</option>
                      <option value="dash">Strip (Dash)</option>
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label htmlFor="brush-angle" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                      Sudut ({activeBrushPreset.angle}°)
                    </label>
                    <input
                      id="brush-angle"
                      type="range"
                      min={-90}
                      max={90}
                      value={activeBrushPreset.angle}
                      onChange={(e) =>
                        onChangeBrushPreset({
                          ...activeBrushPreset,
                          angle: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#2F80ED]"
                    />
                  </div>
                  <div>
                    <label htmlFor="brush-round" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                      Kebulatan ({Math.round(activeBrushPreset.roundness * 100)}%)
                    </label>
                    <input
                      id="brush-round"
                      type="range"
                      min={0.15}
                      max={1}
                      step={0.05}
                      value={activeBrushPreset.roundness}
                      onChange={(e) =>
                        onChangeBrushPreset({
                          ...activeBrushPreset,
                          roundness: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#2F80ED]"
                    />
                  </div>
                </div>

                {(activeBrushPreset.type === 'pattern' || activeBrushPreset.type === 'scatter') && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label htmlFor="brush-spacing" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                        Jarak ({activeBrushPreset.spacing}px)
                      </label>
                      <input
                        id="brush-spacing"
                        type="range"
                        min={6}
                        max={60}
                        value={activeBrushPreset.spacing}
                        onChange={(e) =>
                          onChangeBrushPreset({
                            ...activeBrushPreset,
                            spacing: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#2F80ED]"
                      />
                    </div>
                    <div>
                      <label htmlFor="brush-scatter" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                        Sebaran ({activeBrushPreset.scatterJitter}px)
                      </label>
                      <input
                        id="brush-scatter"
                        type="range"
                        min={0}
                        max={40}
                        value={activeBrushPreset.scatterJitter}
                        onChange={(e) =>
                          onChangeBrushPreset({
                            ...activeBrushPreset,
                            scatterJitter: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#2F80ED]"
                      />
                    </div>
                  </div>
                )}

                {nonTextSelectedCount > 0 && (
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => onApplyBrushToSelected(activeBrushPreset)}
                      className="px-2 py-1 rounded bg-[#2F80ED] hover:bg-[#2563EB] text-[10px] text-white"
                    >
                      Terapkan ke Objek
                    </button>
                    <button
                      type="button"
                      disabled={!hasBrushSelected}
                      onClick={onDetachBrush}
                      className="px-2 py-1 rounded bg-[#25272C] hover:bg-[#32353D] disabled:opacity-40 text-[10px] text-[#D1D5DB]"
                    >
                      Lepas Brush
                    </button>
                  </div>
                )}
              </div>
            )}

            {activeTool === 'width' && selectedObjs.length === 0 && (
              <div className="p-2.5 rounded-lg bg-[#141518] border border-[#06B6D4]/40 space-y-1">
                <span className="text-[11px] font-medium text-[#22D3EE] flex items-center gap-1.5">
                  <MoveHorizontal className="w-3.5 h-3.5" /> Width Tool (Shift+W)
                </span>
                <p className="text-[10px] text-[#9CA3AF] leading-relaxed">
                  Klik & seret titik pada garis untuk melebarkan atau meruncingkan stroke. Alt+Seret untuk asimetris, Alt+Klik titik untuk menghapus.
                </p>
              </div>
            )}

            {activeTool === 'livePaint' && (
              <div className="p-2.5 rounded-lg bg-[#141518] border border-[#FF9A00]/40 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#FF9A00] flex items-center gap-1.5">
                    <PaintBucket className="w-3.5 h-3.5" /> Live Paint Bucket (K)
                  </span>
                  <span
                    className="w-4 h-4 rounded border border-[#4B5563] shrink-0"
                    title={`Fill Bucket: ${activeFill ?? 'Kosong'}`}
                    style={{ backgroundColor: activeFill ?? 'transparent' }}
                  />
                </div>
                <p className="text-[10px] text-[#9CA3AF] leading-relaxed">
                  Klik area tertutup untuk mewarnai dengan Fill aktif. Alt+Klik area untuk mengosongkan warna.
                </p>
                <div className="flex items-center gap-1 flex-wrap">
                  {['#EF4444', '#F97316', '#FACC15', '#10B981', '#38BDF8', '#2F80ED', '#A855F7', '#EC4899'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Live Paint Swatch ${hex}`}
                      onClick={() => onApplySwatch(hex)}
                      className={`w-5 h-5 rounded border transition-transform ${
                        activeFill?.toUpperCase() === hex ? 'border-white scale-110' : 'border-[#32353D] hover:scale-105'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                {nonTextSelectedCount >= 2 && !activeLivePaintGroupId && (
                  <button
                    type="button"
                    onClick={onMakeLivePaintGroup}
                    className="w-full py-1 rounded bg-[#2F80ED] hover:bg-[#2563EB] text-[10px] text-white font-medium"
                  >
                    Buat Live Paint Group
                  </button>
                )}
              </div>
            )}

            {activeTool === 'freeTransform' && (
              <div className="p-2.5 rounded-lg bg-[#141518] border border-[#FF9A00]/45 space-y-2">
                <span className="text-[11px] font-medium text-[#FF9A00] flex items-center gap-1.5">
                  <Scaling className="w-3.5 h-3.5" /> Free Transform & Perspektif (E)
                </span>
                <div className="grid grid-cols-2 gap-1">
                  {([
                    { id: 'free', label: 'Free' },
                    { id: 'distort', label: 'Distort' },
                    { id: 'perspective', label: 'Perspective' },
                    { id: 'shear', label: 'Shear' },
                  ] as const).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onChangeFreeTransformMode(m.id)}
                      className={`py-1 px-1 rounded text-[10px] border truncate ${
                        freeTransformMode === m.id
                          ? 'bg-[#2F80ED] border-[#2F80ED] text-white'
                          : 'bg-[#25272C] border-[#32353D] text-[#D1D5DB]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-[#9CA3AF] leading-relaxed">
                  Seret 4 titik sudut atau sisi tengah sangkar transformasi (tahan Alt untuk Distort bebas).
                </p>
                {nonTextSelectedCount > 0 && (
                  <div className="grid grid-cols-3 gap-1 pt-0.5">
                    <button
                      type="button"
                      onClick={() => onApplyPerspectivePreset('top')}
                      className="py-1 px-1.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB]"
                    >
                      Persp Atas
                    </button>
                    <button
                      type="button"
                      onClick={() => onApplyPerspectivePreset('left')}
                      className="py-1 px-1.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB]"
                    >
                      Persp Kiri
                    </button>
                    <button
                      type="button"
                      onClick={() => onApplyPerspectivePreset('shearX')}
                      className="py-1 px-1.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB]"
                    >
                      Shear X
                    </button>
                  </div>
                )}
              </div>
            )}

            {activeTool === 'liquify' && (
              <div className="p-2.5 rounded-lg bg-[#141518] border border-[#FF9A00]/45 space-y-2">
                <span className="text-[11px] font-medium text-[#FF9A00] flex items-center gap-1.5">
                  <Waves className="w-3.5 h-3.5" /> Liquify Brush (Shift+R)
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {LIQUIFY_MODES.map((lm) => (
                    <button
                      key={lm.id}
                      type="button"
                      title={lm.hint}
                      onClick={() => onChangeLiquifyMode(lm.id)}
                      className={`py-1 px-1.5 rounded text-[10px] border truncate ${
                        liquifyMode === lm.id
                          ? 'bg-[#2F80ED] border-[#2F80ED] text-white'
                          : 'bg-[#25272C] border-[#32353D] text-[#D1D5DB]'
                      }`}
                    >
                      {lm.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="liq-radius" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                      Ukuran ({liquifyRadius}px)
                    </label>
                    <input
                      id="liq-radius"
                      aria-label="Ukuran Kuas Liquify"
                      type="range"
                      min={16}
                      max={140}
                      value={liquifyRadius}
                      onChange={(e) => onChangeLiquifyRadius(Number(e.target.value))}
                      className="w-full accent-[#2F80ED]"
                    />
                  </div>
                  <div>
                    <label htmlFor="liq-intensity" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                      Intensitas ({liquifyIntensity}%)
                    </label>
                    <input
                      id="liq-intensity"
                      aria-label="Intensitas Kuas Liquify"
                      type="range"
                      min={10}
                      max={100}
                      value={liquifyIntensity}
                      onChange={(e) => onChangeLiquifyIntensity(Number(e.target.value))}
                      className="w-full accent-[#2F80ED]"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTool === 'gradientMesh' && (
              <div className="p-2.5 rounded-lg bg-[#141518] border border-[#F97316]/45 space-y-2">
                <span className="text-[11px] font-medium text-[#F97316] flex items-center gap-1.5">
                  <Grid3X3 className="w-3.5 h-3.5" /> Gradient Mesh (U)
                </span>
                <p className="text-[10px] text-[#9CA3AF] leading-relaxed">
                  Klik objek untuk membuat jaring gradasi, atau pilih preset kisi di bawah untuk objek terpilih.
                </p>
                {nonTextSelectedCount > 0 && (
                  <div className="grid grid-cols-3 gap-1">
                    <button
                      type="button"
                      onClick={() => onCreateGradientMesh(2, 2)}
                      className="py-1 px-1.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB]"
                    >
                      Mesh 2×2
                    </button>
                    <button
                      type="button"
                      onClick={() => onCreateGradientMesh(3, 3)}
                      className="py-1 px-1.5 rounded bg-[#2F80ED] hover:bg-[#2563EB] text-[10px] text-white"
                    >
                      Mesh 3×3
                    </button>
                    <button
                      type="button"
                      onClick={() => onCreateGradientMesh(4, 4)}
                      className="py-1 px-1.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB]"
                    >
                      Mesh 4×4
                    </button>
                  </div>
                )}
              </div>
            )}

            {activeTool === 'magicWand' && (
              <div className="p-2.5 rounded-lg bg-[#141518] border border-[#2F80ED]/45 space-y-2">
                <span className="text-[11px] font-medium text-[#60A5FA] flex items-center gap-1.5">
                  <Wand2 className="w-3.5 h-3.5" /> Magic Wand (Y)
                </span>
                <div>
                  <div className="flex justify-between text-[10px] mb-1">
                    <span className="text-[#9CA3AF]">Toleransi Warna</span>
                    <span className="font-mono-num text-[#60A5FA]">{magicWandTolerance}</span>
                  </div>
                  <input
                    aria-label="Toleransi Magic Wand"
                    type="range"
                    min={1}
                    max={100}
                    value={magicWandTolerance}
                    onChange={(e) => onChangeMagicWandTolerance?.(Number(e.target.value))}
                    className="w-full accent-[#2F80ED]"
                  />
                </div>
                <p className="text-[10px] text-[#9CA3AF] leading-relaxed">
                  Klik objek untuk memilih semua objek dengan kemiripan warna dalam batas toleransi.
                </p>
              </div>
            )}

            {selectedObjs.length === 0 && isTypeTool(activeTool) && onChangeTextCharacter && (
              <div className="p-2.5 rounded-lg bg-[#141518] border border-[#FF9A00]/45 space-y-2.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-medium text-[#FF9A00] flex items-center gap-1.5">
                    <Type className="w-3.5 h-3.5" /> Character (Default)
                  </span>
                  <button
                    type="button"
                    onClick={onOpenFontManager}
                    className="text-[10px] text-[#60A5FA] hover:text-[#93C5FD]"
                  >
                    + Font Manager
                  </button>
                </div>
                <FontFamilyPicker
                  fonts={allFonts}
                  recentFamilies={recentFontFamilies}
                  value={activeFontFamily}
                  onChange={(family) => onChangeTextCharacter({ fontFamily: family })}
                  onOpenFontManager={onOpenFontManager}
                  systemFontCount={systemFontCount}
                  localFontStatus={localFontStatus}
                  onLoadLocalFonts={onLoadLocalFonts}
                  ariaLabel="Default Keluarga Font"
                />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="default-fs" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                      Size (pt)
                    </label>
                    <FontSizeCombo
                      id="default-fs"
                      value={activeFontSize}
                      onChange={(size) => onChangeTextCharacter({ fontSize: size })}
                      ariaLabel="Default Ukuran Font (pt)"
                    />
                  </div>
                  <div>
                    <label htmlFor="default-fw" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                      Style
                    </label>
                    <select
                      id="default-fw"
                      value={activeFontWeight}
                      onChange={(e) => onChangeTextCharacter({ fontWeight: e.target.value })}
                      className="w-full bg-[#141518] border border-[#32353D] rounded px-2 py-1 text-xs text-[#E5E7EB]"
                    >
                      {FONT_WEIGHT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <button
                    type="button"
                    aria-label="Default Miring (Italic)"
                    aria-pressed={activeFontStyle === 'italic'}
                    onClick={() =>
                      onChangeTextCharacter({
                        fontStyle: activeFontStyle === 'italic' ? 'normal' : 'italic',
                      })
                    }
                    className={`px-2 py-1 rounded border text-[11px] flex items-center gap-1 ${
                      activeFontStyle === 'italic'
                        ? 'bg-[#2F80ED] border-[#2F80ED] text-white'
                        : 'bg-[#141518] border-[#32353D] text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    <Italic className="w-3 h-3" /> Italic
                  </button>
                  <div className="flex bg-[#141518] p-0.5 rounded border border-[#32353D]">
                    {(
                      [
                        { id: 'left', icon: AlignLeft, label: 'Default Rata Kiri' },
                        { id: 'center', icon: AlignCenter, label: 'Default Rata Tengah' },
                        { id: 'right', icon: AlignRight, label: 'Default Rata Kanan' },
                        { id: 'justify', icon: AlignJustify, label: 'Default Justify' },
                      ] as const
                    ).map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-label={item.label}
                          onClick={() => onChangeTextCharacter({ textAlign: item.id })}
                          className={`p-1 rounded ${
                            activeTextAlign === item.id
                              ? 'bg-[#2A2D34] text-white'
                              : 'text-[#9CA3AF]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </button>
                      );
                    })}
                  </div>
                </div>
                <p className="text-[10px] text-[#9CA3AF] leading-relaxed">
                  Click on canvas for Point Type, or drag to create Area Type.
                </p>
              </div>
            )}

            {selectedObjs.length === 0 ? (
              <div className="space-y-4">
                {/* Illustrator Properties (No Selection): Document & Guides/Grid Quick Actions */}
                <div className="p-2.5 rounded-md bg-[#141518] border border-[#32353D] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                      Document
                    </h3>
                    <span className="text-[10px] font-mono-num text-[#FF9A00]">
                      {printSettings.iccProfileId.toUpperCase()}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 items-center">
                    <label htmlFor="prop-doc-unit" className="text-[11px] text-[#9CA3AF]">
                      Units
                    </label>
                    <select
                      id="prop-doc-unit"
                      value={printSettings.unit}
                      onChange={(e) => onChangeUnit?.(e.target.value as 'px' | 'mm' | 'cm' | 'in')}
                      className="bg-[#1C1D21] border border-[#32353D] rounded px-2 py-1 text-xs text-white"
                    >
                      <option value="px">Pixels (px)</option>
                      <option value="mm">Millimeters (mm)</option>
                      <option value="cm">Centimeters (cm)</option>
                      <option value="in">Inches (in)</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {onActivateArtboardTool && (
                      <button
                        type="button"
                        onClick={onActivateArtboardTool}
                        className="px-2 py-1.5 rounded bg-[#25272C] hover:bg-[#32353D] border border-[#32353D] text-[10px] text-[#E5E7EB] flex items-center justify-center gap-1"
                      >
                        <Frame className="w-3 h-3 text-[#2680EB]" /> Edit Artboards
                      </button>
                    )}
                    {onOpenPrintSetup && (
                      <button
                        type="button"
                        onClick={() => onOpenPrintSetup('setup')}
                        className="px-2 py-1.5 rounded bg-[#25272C] hover:bg-[#32353D] border border-[#32353D] text-[10px] text-[#E5E7EB] flex items-center justify-center gap-1"
                      >
                        <SlidersHorizontal className="w-3 h-3 text-[#FF9A00]" /> Doc Setup
                      </button>
                    )}
                  </div>
                  {onOpenPreferences && (
                    <button
                      type="button"
                      onClick={onOpenPreferences}
                      className="w-full px-2 py-1 rounded bg-[#1C1D21] hover:bg-[#2A2D34] border border-[#32353D] text-[10px] text-[#D1D5DB] text-center"
                    >
                      Preferences &amp; History Depth...
                    </button>
                  )}

                  {/* Guides & Grid Quick Toggles (Illustrator Properties) */}
                  {(onToggleRulers || onToggleGrid || onToggleGuides || onToggleSnap || onToggleSmartGuides) && (
                    <div className="pt-2 border-t border-[#2A2D34] space-y-1.5">
                      <span className="block text-[10px] uppercase tracking-wider text-[#9CA3AF]">
                        Guides &amp; Grids
                      </span>
                      <div className="grid grid-cols-5 gap-1">
                        {onToggleRulers && (
                          <button
                            type="button"
                            aria-pressed={showRulers}
                            title="Show/Hide Rulers"
                            onClick={onToggleRulers}
                            className={`py-1 rounded border flex flex-col items-center justify-center text-[9px] gap-0.5 ${
                              showRulers
                                ? 'bg-[#2680EB]/20 border-[#2680EB]/60 text-[#60A5FA]'
                                : 'bg-[#1C1D21] border-[#32353D] text-[#9CA3AF]'
                            }`}
                          >
                            <Ruler className="w-3 h-3" />
                            <span>Ruler</span>
                          </button>
                        )}
                        {onToggleGrid && (
                          <button
                            type="button"
                            aria-pressed={showGrid}
                            title="Show/Hide Grid"
                            onClick={onToggleGrid}
                            className={`py-1 rounded border flex flex-col items-center justify-center text-[9px] gap-0.5 ${
                              showGrid
                                ? 'bg-[#2680EB]/20 border-[#2680EB]/60 text-[#60A5FA]'
                                : 'bg-[#1C1D21] border-[#32353D] text-[#9CA3AF]'
                            }`}
                          >
                            <Grid3X3 className="w-3 h-3" />
                            <span>Grid</span>
                          </button>
                        )}
                        {onToggleGuides && (
                          <button
                            type="button"
                            aria-pressed={showGuides}
                            title="Show/Hide Guides (Ctrl+;)"
                            onClick={onToggleGuides}
                            className={`py-1 rounded border flex flex-col items-center justify-center text-[9px] gap-0.5 ${
                              showGuides
                                ? 'bg-[#2680EB]/20 border-[#2680EB]/60 text-[#60A5FA]'
                                : 'bg-[#1C1D21] border-[#32353D] text-[#9CA3AF]'
                            }`}
                          >
                            <Eye className="w-3 h-3" />
                            <span>Guide</span>
                          </button>
                        )}
                        {onToggleSnap && (
                          <button
                            type="button"
                            aria-pressed={snapToGrid}
                            title="Snap to Grid"
                            onClick={onToggleSnap}
                            className={`py-1 rounded border flex flex-col items-center justify-center text-[9px] gap-0.5 ${
                              snapToGrid
                                ? 'bg-[#2680EB]/20 border-[#2680EB]/60 text-[#60A5FA]'
                                : 'bg-[#1C1D21] border-[#32353D] text-[#9CA3AF]'
                            }`}
                          >
                            <Lock className="w-3 h-3" />
                            <span>Snap</span>
                          </button>
                        )}
                        {onToggleSmartGuides && (
                          <button
                            type="button"
                            aria-pressed={smartGuides}
                            title="Smart Guides"
                            onClick={onToggleSmartGuides}
                            className={`py-1 rounded border flex flex-col items-center justify-center text-[9px] gap-0.5 ${
                              smartGuides
                                ? 'bg-[#FF9A00]/20 border-[#FF9A00]/60 text-[#FF9A00]'
                                : 'bg-[#1C1D21] border-[#32353D] text-[#9CA3AF]'
                            }`}
                          >
                            <Magnet className="w-3 h-3" />
                            <span>Smart</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Multi-Artboard Switcher & Manager */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-[#F3F4F6]">
                      Artboards ({artboards.length})
                    </h3>
                    <button
                      type="button"
                      aria-label="Tambah Artboard"
                      onClick={onAddArtboard}
                      className="px-2 py-1 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB] flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> New Artboard
                    </button>
                  </div>
                  <div className="space-y-1 max-h-32 overflow-y-auto pr-0.5">
                    {artboards.map((ab, idx) => {
                      const isCurr = ab.id === (activeAbItem?.id ?? activeArtboardId);
                      return (
                        <div
                          key={ab.id}
                          className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded border text-xs ${
                            isCurr
                              ? 'bg-[#2F80ED]/15 border-[#2F80ED] text-white'
                              : 'bg-[#141518] border-[#32353D] text-[#9CA3AF] hover:text-white'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onSelectArtboard(ab.id)}
                            className="flex-1 min-w-0 text-left flex items-center justify-between gap-2"
                          >
                            <span className="truncate font-medium">
                              {String(idx + 1).padStart(2, '0')} · {ab.name}
                            </span>
                            <span className="text-[10px] font-mono-num opacity-75 shrink-0">
                              {ab.width}×{ab.height}
                            </span>
                          </button>
                          {artboards.length > 1 && (
                            <button
                              type="button"
                              aria-label={`Hapus ${ab.name}`}
                              onClick={() => onDeleteArtboard(ab.id)}
                              className="p-0.5 rounded hover:bg-red-600/80 text-[#9CA3AF] hover:text-white shrink-0"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-2 border-t border-[#32353D] space-y-2.5">
                  <div>
                    <label htmlFor="ab-name" className="block text-[11px] text-[#9CA3AF] mb-1">
                      Artboard Name
                    </label>
                    <input
                      id="ab-name"
                      type="text"
                      value={activeAbItem?.name ?? artboard.name}
                      onChange={(e) => {
                        const name = e.target.value;
                        if (activeAbItem) {
                          onUpdateArtboards(
                            artboards.map((ab) => (ab.id === activeAbItem.id ? { ...ab, name } : ab))
                          );
                        } else {
                          onUpdateArtboard({ ...artboard, name });
                        }
                      }}
                      className="w-full bg-[#141518] border border-[#32353D] rounded px-2.5 py-1.5 text-xs text-white focus:border-[#2F80ED] focus:outline-none"
                    />
                  </div>

                  {activeAbItem && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="ab-x" className="block text-[11px] text-[#9CA3AF] mb-1">
                          X
                        </label>
                        <input
                          id="ab-x"
                          type="number"
                          value={round2(activeAbItem.x)}
                          onChange={(e) => {
                            const x = Number(e.target.value);
                            onUpdateArtboards(
                              artboards.map((ab) => (ab.id === activeAbItem.id ? { ...ab, x } : ab))
                            );
                          }}
                          className="w-full bg-[#141518] border border-[#32353D] rounded px-2.5 py-1 text-xs font-mono-num text-white focus:border-[#2F80ED] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="ab-y" className="block text-[11px] text-[#9CA3AF] mb-1">
                          Y
                        </label>
                        <input
                          id="ab-y"
                          type="number"
                          value={round2(activeAbItem.y)}
                          onChange={(e) => {
                            const y = Number(e.target.value);
                            onUpdateArtboards(
                              artboards.map((ab) => (ab.id === activeAbItem.id ? { ...ab, y } : ab))
                            );
                          }}
                          className="w-full bg-[#141518] border border-[#32353D] rounded px-2.5 py-1 text-xs font-mono-num text-white focus:border-[#2F80ED] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="ab-w" className="block text-[11px] text-[#9CA3AF] mb-1">
                        W (px)
                      </label>
                      <input
                        id="ab-w"
                        type="number"
                        min={100}
                        max={4000}
                        value={artboard.width}
                        onChange={(e) =>
                          onUpdateArtboard({ ...artboard, width: Math.max(100, Number(e.target.value)) })
                        }
                        className="w-full bg-[#141518] border border-[#32353D] rounded px-2.5 py-1.5 text-xs font-mono-num text-white focus:border-[#2F80ED] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="ab-h" className="block text-[11px] text-[#9CA3AF] mb-1">
                        H (px)
                      </label>
                      <input
                        id="ab-h"
                        type="number"
                        min={100}
                        max={4000}
                        value={artboard.height}
                        onChange={(e) =>
                          onUpdateArtboard({ ...artboard, height: Math.max(100, Number(e.target.value)) })
                        }
                        className="w-full bg-[#141518] border border-[#32353D] rounded px-2.5 py-1.5 text-xs font-mono-num text-white focus:border-[#2F80ED] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor="ab-bg" className="block text-[11px] text-[#9CA3AF] mb-1">
                    Artboard Background
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="ab-bg"
                      type="color"
                      value={artboard.background}
                      onChange={(e) => onUpdateArtboard({ ...artboard, background: e.target.value })}
                      className="w-8 h-8 rounded border border-[#32353D] bg-[#141518] p-0.5 cursor-pointer"
                    />
                    <span className="text-xs font-mono-num text-[#E5E7EB]">
                      {artboard.background.toUpperCase()}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#32353D] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-[#9CA3AF]">Quick Sizes</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateArtboard({
                          ...artboard,
                          width: artboard.height,
                          height: artboard.width,
                        })
                      }
                      className="px-2 py-0.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB] flex items-center gap-1"
                    >
                      <ArrowLeftRight className="w-3 h-3" /> Swap W/H
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {ARTBOARD_QUICK_PRESETS.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() =>
                          onUpdateArtboard({ ...artboard, width: p.width, height: p.height })
                        }
                        className="px-2 py-1.5 rounded bg-[#25272C] hover:bg-[#32353D] border border-[#32353D] text-[10px] font-mono-num text-[#D1D5DB] text-left"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white truncate">
                    {primary ? primary.name : `${selectedObjs.length} Objects Selected`}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Duplikat Objek"
                      title="Duplikat (Ctrl+D)"
                      onClick={onDuplicate}
                      className="p-1.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[#D1D5DB]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Hapus Objek"
                      title="Hapus (Del)"
                      onClick={onDelete}
                      className="p-1.5 rounded bg-[#25272C] hover:bg-red-600/80 text-[#D1D5DB] hover:text-white"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Align Tools with Reference Toggle */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <button
                      type="button"
                      onClick={() => toggleSection('align')}
                      className="text-[11px] font-medium text-[#9CA3AF] hover:text-white flex items-center gap-1"
                    >
                      {collapsedSections.align ? <ChevronRight className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      Align
                    </button>
                    <button
                      type="button"
                      aria-label="Mode Referensi Perataan"
                      onClick={() => setAlignToArtboard((v) => !v)}
                      className="px-1.5 py-0.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#D1D5DB]"
                    >
                      {alignToArtboard || selectedObjs.length <= 1
                        ? 'Align to Artboard'
                        : 'Align to Selection'}
                    </button>
                  </div>
                  {!collapsedSections.align && (
                  <div className="grid grid-cols-6 gap-1 bg-[#141518] p-1 rounded-md border border-[#32353D]">
                    <button
                      type="button"
                      aria-label="Rata Kiri"
                      onClick={() => onAlign('left', alignToArtboard)}
                      className="p-1.5 rounded hover:bg-[#2A2D34] text-[#D1D5DB] flex justify-center"
                    >
                      <AlignStartVertical className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Rata Tengah Horizontal"
                      onClick={() => onAlign('center', alignToArtboard)}
                      className="p-1.5 rounded hover:bg-[#2A2D34] text-[#D1D5DB] flex justify-center"
                    >
                      <AlignCenterVertical className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Rata Kanan"
                      onClick={() => onAlign('right', alignToArtboard)}
                      className="p-1.5 rounded hover:bg-[#2A2D34] text-[#D1D5DB] flex justify-center"
                    >
                      <AlignEndVertical className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Rata Atas"
                      onClick={() => onAlign('top', alignToArtboard)}
                      className="p-1.5 rounded hover:bg-[#2A2D34] text-[#D1D5DB] flex justify-center"
                    >
                      <AlignStartHorizontal className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Rata Tengah Vertikal"
                      onClick={() => onAlign('middle', alignToArtboard)}
                      className="p-1.5 rounded hover:bg-[#2A2D34] text-[#D1D5DB] flex justify-center"
                    >
                      <AlignCenterHorizontal className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Rata Bawah"
                      onClick={() => onAlign('bottom', alignToArtboard)}
                      className="p-1.5 rounded hover:bg-[#2A2D34] text-[#D1D5DB] flex justify-center"
                    >
                      <AlignEndHorizontal className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  )}
                  {!collapsedSections.align && onDistribute && selectedObjs.length >= 2 && (
                    <div className="mt-2 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] text-[#9CA3AF]">
                        <span>Distribusi &amp; Jarak</span>
                        <input
                          aria-label="Jarak Tetap Distribusi (px)"
                          type="number"
                          placeholder="Auto"
                          value={distributeGapPx}
                          onChange={(e) => setDistributeGapPx(e.target.value)}
                          title="Kosongkan untuk bagi rata otomatis, atau isi angka px untuk jarak tetap"
                          className="w-14 bg-[#141518] border border-[#32353D] rounded px-1.5 py-0.5 text-[10px] font-mono-num text-white"
                        />
                      </div>
                      <div className="grid grid-cols-4 gap-1 bg-[#141518] p-1 rounded-md border border-[#32353D]">
                        {(
                          [
                            ['left', 'Dist. Kiri', 'Kiri'],
                            ['center', 'Dist. Tengah H', 'Tengah H'],
                            ['right', 'Dist. Kanan', 'Kanan'],
                            ['space-h', 'Jarak Horizontal Sama Rata', 'Jarak H'],
                            ['top', 'Dist. Atas', 'Atas'],
                            ['middle', 'Dist. Tengah V', 'Tengah V'],
                            ['bottom', 'Dist. Bawah', 'Bawah'],
                            ['space-v', 'Jarak Vertikal Sama Rata', 'Jarak V'],
                          ] as const
                        ).map(([mode, title, lbl]) => {
                          const parsedGap =
                            distributeGapPx.trim() !== '' && Number.isFinite(Number(distributeGapPx))
                              ? Number(distributeGapPx)
                              : undefined;
                          return (
                            <button
                              key={mode}
                              type="button"
                              title={title}
                              onClick={() => onDistribute(mode, alignToArtboard && !parsedGap, parsedGap)}
                              className="py-1 px-1 rounded hover:bg-[#2A2D34] text-[10px] text-[#D1D5DB] truncate"
                            >
                              {lbl}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Pathfinder Boolean Operations (Illustrator signature!) */}
                <div className="pt-2 border-t border-[#32353D]">
                  <div className="flex items-center justify-between mb-1.5">
                    <button
                      type="button"
                      onClick={() => toggleSection('pathfinder')}
                      className="text-[11px] font-medium text-[#9CA3AF] hover:text-white flex items-center gap-1"
                    >
                      {collapsedSections.pathfinder ? <ChevronRight className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      Pathfinder
                    </button>
                    {nonTextSelectedCount < 2 && (
                      <span className="text-[10px] text-[#6B7280]">Pilih 2+ bentuk</span>
                    )}
                  </div>
                  {!collapsedSections.pathfinder && (
                  <div className="space-y-2">
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      disabled={nonTextSelectedCount < 2}
                      aria-label="Pathfinder Unite"
                      title="Unite — Gabungkan bentuk"
                      onClick={() => onPathfinder('unite')}
                      className="py-1.5 px-2 rounded bg-[#25272C] hover:bg-[#32353D] disabled:opacity-40 flex flex-col items-center gap-1 text-[10px] text-[#E5E7EB]"
                    >
                      <svg width="18" height="14" viewBox="0 0 18 14" fill="currentColor">
                        <path d="M1 1h9v5h7v7H8V8H1V1z" />
                      </svg>
                      <span>Unite</span>
                    </button>
                    <button
                      type="button"
                      disabled={nonTextSelectedCount < 2}
                      aria-label="Pathfinder Minus Front"
                      title="Minus Front — Potong dengan bentuk depan"
                      onClick={() => onPathfinder('minus')}
                      className="py-1.5 px-2 rounded bg-[#25272C] hover:bg-[#32353D] disabled:opacity-40 flex flex-col items-center gap-1 text-[10px] text-[#E5E7EB]"
                    >
                      <svg width="18" height="14" viewBox="0 0 18 14" fill="none">
                        <path d="M1 1h9v5H8v4H1V1z" fill="currentColor" />
                        <rect x="8.5" y="5.5" width="8" height="7" stroke="currentColor" strokeDasharray="2 1.5" />
                      </svg>
                      <span>Minus Front</span>
                    </button>
                    <button
                      type="button"
                      disabled={nonTextSelectedCount < 2}
                      aria-label="Pathfinder Minus Back"
                      title="Minus Back — Potong bentuk depan menggunakan bentuk belakang"
                      onClick={() => onPathfinder('minusBack')}
                      className="py-1.5 px-2 rounded bg-[#25272C] hover:bg-[#32353D] disabled:opacity-40 flex flex-col items-center gap-1 text-[10px] text-[#E5E7EB]"
                    >
                      <svg width="18" height="14" viewBox="0 0 18 14" fill="none">
                        <rect x="1.5" y="1.5" width="8" height="7" stroke="currentColor" strokeDasharray="2 1.5" />
                        <path d="M10 5h7v8H8V9h2V5z" fill="currentColor" />
                      </svg>
                      <span>Minus Back</span>
                    </button>
                    <button
                      type="button"
                      disabled={nonTextSelectedCount < 2}
                      aria-label="Pathfinder Intersect"
                      title="Intersect — Ambil irisan"
                      onClick={() => onPathfinder('intersect')}
                      className="py-1.5 px-2 rounded bg-[#25272C] hover:bg-[#32353D] disabled:opacity-40 flex flex-col items-center gap-1 text-[10px] text-[#E5E7EB]"
                    >
                      <svg width="18" height="14" viewBox="0 0 18 14" fill="none">
                        <rect x="1.5" y="1.5" width="8" height="7" stroke="currentColor" opacity="0.45" />
                        <rect x="8.5" y="5.5" width="8" height="7" stroke="currentColor" opacity="0.45" />
                        <rect x="8" y="5" width="2" height="4" fill="currentColor" />
                      </svg>
                      <span>Irisan</span>
                    </button>
                    <button
                      type="button"
                      disabled={nonTextSelectedCount < 2}
                      aria-label="Pathfinder Exclude"
                      title="Exclude — Lubangi bagian tumpang tindih"
                      onClick={() => onPathfinder('exclude')}
                      className="py-1.5 px-2 rounded bg-[#25272C] hover:bg-[#32353D] disabled:opacity-40 flex flex-col items-center gap-1 text-[10px] text-[#E5E7EB]"
                    >
                      <svg width="18" height="14" viewBox="0 0 18 14" fill="currentColor">
                        <path fillRule="evenodd" d="M1 1h9v4h7v8H8V9H1V1zm7 4v4h2V5H8z" />
                      </svg>
                      <span>Exclude</span>
                    </button>
                    <button
                      type="button"
                      disabled={nonTextSelectedCount < 2}
                      aria-label="Pathfinder Divide"
                      title="Divide — Pecah irisan menjadi potongan terpisah"
                      onClick={() => onPathfinder('divide')}
                      className="py-1.5 px-2 rounded bg-[#25272C] hover:bg-[#32353D] disabled:opacity-40 flex flex-col items-center gap-1 text-[10px] text-[#E5E7EB]"
                    >
                      <svg width="18" height="14" viewBox="0 0 18 14" fill="none">
                        <rect x="1.5" y="1.5" width="8" height="7" stroke="currentColor" />
                        <rect x="8.5" y="5.5" width="8" height="7" stroke="currentColor" />
                        <rect x="8" y="5" width="2" height="4" fill="currentColor" />
                      </svg>
                      <span>Divide</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {(['trim', 'merge', 'crop', 'outline'] as const).map((op) => (
                      <button
                        key={op}
                        type="button"
                        disabled={nonTextSelectedCount < 2}
                        aria-label={`Pathfinder ${op}`}
                        onClick={() => onPathfinder(op)}
                        className="py-1 px-1.5 rounded bg-[#25272C] hover:bg-[#32353D] disabled:opacity-40 text-[10px] text-[#E5E7EB] capitalize whitespace-nowrap"
                      >
                        {op}
                      </button>
                    ))}
                  </div>
                  {nonTextSelectedCount >= 2 && onCreateCompoundShape && (
                    <button
                      type="button"
                      onClick={() => onCreateCompoundShape('unite')}
                      className="w-full py-1.5 px-2 rounded bg-[#2F80ED]/20 hover:bg-[#2F80ED]/35 border border-[#2F80ED]/50 text-[10px] font-medium text-[#93C5FD]"
                    >
                      Buat Compound Shape (Non-Destruktif)
                    </button>
                  )}
                  {onOpenOuterOutline && (
                    <button
                      type="button"
                      disabled={selectedObjs.length === 0}
                      onClick={onOpenOuterOutline}
                      title="Gabungkan objek multi-warna jadi 1 siluet lalu beri 1 outline warna seragam di belakangnya"
                      className="w-full py-1.5 px-2 rounded bg-[#FF9A00]/15 hover:bg-[#FF9A00]/25 border border-[#FF9A00]/45 disabled:opacity-40 text-[10px] font-medium text-[#FCD34D]"
                    >
                      Outer Outline (1 Warna Siluet)...
                    </button>
                  )}
                  {primary?.type === 'path' && primary.compoundShape && (
                    <div className="p-2 rounded bg-[#141518] border border-[#2F80ED]/40 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="text-[#93C5FD] font-semibold">Compound Shape Aktif</span>
                        {onExpandCompoundShape && (
                          <button
                            type="button"
                            onClick={() => onExpandCompoundShape(primary.id)}
                            className="px-1.5 py-0.5 rounded bg-[#25272C] hover:bg-[#32353D] text-white"
                          >
                            Expand
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {(['unite', 'minus', 'intersect', 'exclude'] as const).map((op) => (
                          <button
                            key={op}
                            type="button"
                            onClick={() => onUpdateCompoundShapeOp?.(primary.id, op)}
                            className={`py-1 rounded text-[9px] capitalize ${
                              primary.compoundShape?.op === op
                                ? 'bg-[#2F80ED] text-white'
                                : 'bg-[#1C1D21] text-[#9CA3AF]'
                            }`}
                          >
                            {op}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  </div>
                  )}
                </div>

                {/* Anchor Point Controls (Direct Selection) */}
                {activeAnchorPath && selectedAnchor && (
                  <div className="p-2.5 rounded-md bg-[#141518] border border-[#2F80ED]/50 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-[#60A5FA]">
                        Titik Anchor #{selectedAnchor.pointIdx + 1}
                      </span>
                      <span className="text-[10px] font-mono-num text-[#9CA3AF]">
                        {activeAnchorPath.points[selectedAnchor.pointIdx]?.handleOut ||
                        activeAnchorPath.points[selectedAnchor.pointIdx]?.handleIn
                          ? 'Kurva Halus'
                          : 'Sudut Tajam'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleAnchorSmooth(activeAnchorPath.id, selectedAnchor.pointIdx)}
                        className="px-2 py-1 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB]"
                      >
                        Sudut ↔ Halus
                      </button>
                      <button
                        type="button"
                        disabled={
                          activeAnchorPath.points.length <= (activeAnchorPath.closed ? 3 : 2)
                        }
                        onClick={() => onDeleteAnchor(activeAnchorPath.id, selectedAnchor.pointIdx)}
                        className="px-2 py-1 rounded bg-[#25272C] hover:bg-red-600/80 disabled:opacity-40 text-[10px] text-[#E5E7EB]"
                      >
                        Hapus Titik
                      </button>
                    </div>
                    {onRoundCornerAnchor && (
                      <div className="pt-1.5 border-t border-[#25272C] flex items-center gap-1.5">
                        <input
                          aria-label="Radius Sudut Anchor (px)"
                          type="number"
                          min={1}
                          max={200}
                          value={cornerRadiusDraft}
                          onChange={(e) => setCornerRadiusDraft(Math.max(1, Number(e.target.value)))}
                          className="w-14 bg-[#1C1D21] border border-[#32353D] rounded px-1.5 py-1 text-[10px] font-mono-num text-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onRoundCornerAnchor(
                              activeAnchorPath.id,
                              selectedAnchor.pointIdx,
                              cornerRadiusDraft
                            )
                          }
                          className="flex-1 px-2 py-1 rounded bg-[#2F80ED]/20 hover:bg-[#2F80ED]/35 border border-[#2F80ED]/50 text-[10px] text-[#93C5FD] font-medium"
                        >
                          Bulatkan Sudut ({cornerRadiusDraft}px)
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Transform */}
                {primary && primaryBounds && (
                  <div className="pt-2 border-t border-[#32353D]">
                    <div className="flex items-center justify-between mb-2">
                      <button
                        type="button"
                        onClick={() => toggleSection('transform')}
                        className="text-[11px] font-medium text-[#9CA3AF] hover:text-white flex items-center gap-1"
                      >
                        {collapsedSections.transform ? <ChevronRight className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                        Transform
                      </button>
                      <div className="flex items-center gap-1">
                        {onOpenTransformEach && (
                          <button
                            type="button"
                            title="Transform Each (Ctrl+Alt+Shift+D)"
                            onClick={onOpenTransformEach}
                            className="px-1.5 py-0.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#60A5FA]"
                          >
                            Each...
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label="Balik Horizontal"
                          title="Flip Horizontal"
                          onClick={() => onFlip('horizontal')}
                          className="p-1 rounded bg-[#25272C] hover:bg-[#32353D] text-[#D1D5DB]"
                        >
                          <FlipHorizontal2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Balik Vertikal"
                          title="Flip Vertical"
                          onClick={() => onFlip('vertical')}
                          className="p-1 rounded bg-[#25272C] hover:bg-[#32353D] text-[#D1D5DB]"
                        >
                          <FlipVertical2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {!collapsedSections.transform && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="prop-x" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                          X
                        </label>
                        <input
                          id="prop-x"
                          type="number"
                          value={round2(primaryBounds.x)}
                          onChange={(e) => {
                            const dx = Number(e.target.value) - primaryBounds.x;
                            updateSelectedProp((o) => translateObject(o, dx, 0));
                          }}
                          className="w-full bg-[#141518] border border-[#32353D] rounded px-2 py-1 text-xs font-mono-num text-white focus:border-[#2F80ED] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="prop-y" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                          Y
                        </label>
                        <input
                          id="prop-y"
                          type="number"
                          value={round2(primaryBounds.y)}
                          onChange={(e) => {
                            const dy = Number(e.target.value) - primaryBounds.y;
                            updateSelectedProp((o) => translateObject(o, 0, dy));
                          }}
                          className="w-full bg-[#141518] border border-[#32353D] rounded px-2 py-1 text-xs font-mono-num text-white focus:border-[#2F80ED] focus:outline-none"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-0.5">
                          <label htmlFor="prop-w" className="text-[10px] text-[#9CA3AF]">
                            W
                          </label>
                          <button
                            type="button"
                            aria-label="Kunci Proporsi Lebar & Tinggi (Panel)"
                            aria-pressed={constrainProportions}
                            title={constrainProportions ? 'Constrain Proportions: Locked' : 'Constrain Proportions'}
                            onClick={() => setConstrainProportions((v) => !v)}
                            className={`p-0.5 rounded transition-colors ${
                              constrainProportions
                                ? 'text-[#FF9A00] bg-[#FF9A00]/15'
                                : 'text-[#6B7280] hover:text-white'
                            }`}
                          >
                            {constrainProportions ? <Link2 className="w-3 h-3" /> : <Unlink className="w-3 h-3" />}
                          </button>
                        </div>
                        <input
                          id="prop-w"
                          type="number"
                          min={2}
                          value={round2(primaryBounds.width)}
                          onChange={(e) => {
                            const nw = Math.max(2, Number(e.target.value));
                            const dims = scaleProportionalDimensions(
                              primaryBounds.width,
                              primaryBounds.height,
                              { width: nw },
                              constrainProportions
                            );
                            updateSelectedProp((o) =>
                              scaleObjectToBounds(o, { ...primaryBounds, width: dims.width, height: dims.height })
                            );
                          }}
                          className="w-full bg-[#141518] border border-[#32353D] rounded px-2 py-1 text-xs font-mono-num text-white focus:border-[#2F80ED] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="prop-h" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                          H
                        </label>
                        <input
                          id="prop-h"
                          type="number"
                          min={2}
                          value={round2(primaryBounds.height)}
                          onChange={(e) => {
                            const nh = Math.max(2, Number(e.target.value));
                            const dims = scaleProportionalDimensions(
                              primaryBounds.width,
                              primaryBounds.height,
                              { height: nh },
                              constrainProportions
                            );
                            updateSelectedProp((o) =>
                              scaleObjectToBounds(o, { ...primaryBounds, width: dims.width, height: dims.height })
                            );
                          }}
                          className="w-full bg-[#141518] border border-[#32353D] rounded px-2 py-1 text-xs font-mono-num text-white focus:border-[#2F80ED] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="prop-rot" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                          Rotate (°)
                        </label>
                        <input
                          id="prop-rot"
                          type="number"
                          value={round2(primary.rotation)}
                          onChange={(e) =>
                            updateSelectedProp((o) => ({ ...o, rotation: Number(e.target.value) }))
                          }
                          className="w-full bg-[#141518] border border-[#32353D] rounded px-2 py-1 text-xs font-mono-num text-white focus:border-[#2F80ED] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="prop-op" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                          Opacity (%)
                        </label>
                        <input
                          id="prop-op"
                          type="number"
                          min={0}
                          max={100}
                          value={Math.round(primary.opacity * 100)}
                          onChange={(e) =>
                            updateSelectedProp((o) => ({
                              ...o,
                              opacity: Math.min(1, Math.max(0, Number(e.target.value) / 100)),
                            }))
                          }
                          className="w-full bg-[#141518] border border-[#32353D] rounded px-2 py-1 text-xs font-mono-num text-white focus:border-[#2F80ED] focus:outline-none"
                        />
                      </div>
                    </div>
                    )}
                  </div>
                )}

                {/* Appearance: Fill (Solid / Linear / Radial Gradient) & Stroke */}
                <div className="pt-2 border-t border-[#32353D] space-y-3">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => toggleSection('appearance')}
                      className="text-[11px] font-medium text-[#9CA3AF] hover:text-white flex items-center gap-1"
                    >
                      {collapsedSections.appearance ? <ChevronRight className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      Appearance &amp; Gradient
                    </button>
                    <div className="flex bg-[#141518] p-0.5 rounded border border-[#32353D] text-[10px]">
                      <button
                        type="button"
                        onClick={() => setFillType('solid')}
                        className={`px-1.5 py-0.5 rounded ${
                          !refObj?.gradient ? 'bg-[#2A2D34] text-white' : 'text-[#9CA3AF]'
                        }`}
                      >
                        Solid
                      </button>
                      <button
                        type="button"
                        onClick={() => setFillType('linear')}
                        className={`px-1.5 py-0.5 rounded ${
                          refObj?.gradient?.type === 'linear' ? 'bg-[#2A2D34] text-white' : 'text-[#9CA3AF]'
                        }`}
                      >
                        Linear
                      </button>
                      <button
                        type="button"
                        onClick={() => setFillType('radial')}
                        className={`px-1.5 py-0.5 rounded ${
                          refObj?.gradient?.type === 'radial' ? 'bg-[#2A2D34] text-white' : 'text-[#9CA3AF]'
                        }`}
                      >
                        Radial
                      </button>
                    </div>
                  </div>

                  {!collapsedSections.appearance && (
                  <>
                  {!refObj?.gradient ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-[#E5E7EB]">Fill</span>
                        <div className="flex items-center gap-1.5">
                          <input
                            aria-label="Warna Fill Objek"
                            type="color"
                            value={refObj?.fill ?? '#3B82F6'}
                            onChange={(e) => {
                              const hex = e.target.value.toUpperCase();
                              updateSelectedProp((o) => ({
                                ...o,
                                fill: hex,
                                fillSwatchId: null,
                                fillTint: 100,
                                gradient: null,
                              }));
                            }}
                            className="w-7 h-7 rounded border border-[#32353D] bg-[#141518] p-0.5 cursor-pointer"
                          />
                          <input
                            aria-label="Kode Hex Fill"
                            type="text"
                            value={refObj?.fill ?? ''}
                            placeholder="None"
                            onChange={(e) => {
                              const v = e.target.value.trim();
                              if (/^#?[0-9a-fA-F]{6}$/.test(v)) {
                                updateSelectedProp((o) => ({
                                  ...o,
                                  fill: normalizeHex(v),
                                  fillSwatchId: null,
                                  gradient: null,
                                }));
                              }
                            }}
                            className="w-16 bg-[#141518] border border-[#32353D] rounded px-1.5 py-1 text-[11px] font-mono-num text-[#D1D5DB]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateSelectedProp((o) => ({
                                ...o,
                                fill: o.fill ? null : '#3B82F6',
                                fillSwatchId: o.fill ? null : o.fillSwatchId,
                                patternId: null,
                              }))
                            }
                            className="px-2 py-1 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#D1D5DB]"
                          >
                            {refObj?.fill ? 'Clear' : 'Add'}
                          </button>
                        </div>
                      </div>

                      {refObj?.patternId && (
                        <div className="flex items-center justify-between gap-2 bg-[#141518] border border-[#2F80ED]/40 rounded px-2 py-1.5 text-[10px]">
                          <span className="text-[#93C5FD] truncate">
                            Pola:{' '}
                            {docPatterns.find((p) => p.id === refObj.patternId)?.name ?? refObj.patternId}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onExpandPatternFill?.()}
                              className="px-1.5 py-0.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[#E5E7EB]"
                            >
                              Expand
                            </button>
                            <button
                              type="button"
                              onClick={() => onApplyPatternFill?.(null)}
                              className="px-1.5 py-0.5 rounded bg-[#25272C] hover:bg-red-600/80 text-[#E5E7EB]"
                            >
                              Lepas
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Advanced Color Model Sliders & ICC Gamut Check */}
                      {(() => {
                        const targetIsStroke = activeColorTarget === 'stroke' && Boolean(refObj?.stroke);
                        const activeHexRaw = targetIsStroke
                          ? refObj?.stroke ?? activeStroke
                          : refObj?.fill ?? activeFill;
                        if (!activeHexRaw) return null;
                        const activeHex = normalizeHex(activeHexRaw);
                        const linkedSwatchId = targetIsStroke ? refObj?.strokeSwatchId : refObj?.fillSwatchId;
                        const linkedSwatch = linkedSwatchId
                          ? docSwatches.find((s) => s.id === linkedSwatchId) ?? null
                          : null;
                        const activeTint = targetIsStroke ? refObj?.strokeTint ?? 100 : refObj?.fillTint ?? 100;
                        const gamutWarn = isOutOfGamut(
                          activeHex,
                          printSettings.iccProfileId,
                          printSettings.renderingIntent,
                          customIccProfiles
                        );
                        const [r255, g255, b255] = hexToRgb255(activeHex);
                        const [cPct, mPct, yPct, kPct] = hexToCmykIcc(
                          activeHex,
                          printSettings.iccProfileId,
                          printSettings.renderingIntent,
                          customIccProfiles
                        );
                        const [hDeg, sPct, brPct] = hexToHsb(activeHex);
                        const grayPct = hexToGrayscalePct(activeHex);

                        const applyEditedColor = (nextHex: string) => {
                          if (selectedIds.length > 0) {
                            updateSelectedProp((o) =>
                              targetIsStroke
                                ? { ...o, stroke: nextHex, strokeSwatchId: null, strokeWidth: Math.max(1, o.strokeWidth) }
                                : { ...o, fill: nextHex, fillSwatchId: null, gradient: null }
                            );
                          } else {
                            onApplySwatch(nextHex);
                          }
                        };

                        return (
                          <div className="bg-[#141518] border border-[#32353D] rounded-md p-2 space-y-2">
                            <div className="flex items-center justify-between gap-1">
                              <div className="flex items-center gap-0.5 text-[9px] bg-[#1C1D21] p-0.5 rounded border border-[#2A2D34]">
                                {(['cmyk', 'rgb', 'hsb', 'grayscale'] as const).map((cm) => (
                                  <button
                                    key={cm}
                                    type="button"
                                    onClick={() => setColorModel(cm)}
                                    className={`px-1.5 py-0.5 rounded uppercase ${
                                      colorModel === cm ? 'bg-[#2F80ED] text-white' : 'text-[#9CA3AF]'
                                    }`}
                                  >
                                    {cm === 'grayscale' ? 'Gray' : cm}
                                  </button>
                                ))}
                              </div>
                              {gamutWarn && (
                                <button
                                  type="button"
                                  title="Warna di luar gamut cetak CMYK — klik untuk buka Manajemen Warna ICC"
                                  onClick={() => onOpenPrintSetup?.('color')}
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-[9px] text-amber-300"
                                >
                                  <AlertTriangle className="w-2.5 h-2.5" /> Gamut
                                </button>
                              )}
                            </div>

                            {linkedSwatch && (
                              <div className="space-y-1 bg-[#1C1D21] p-1.5 rounded border border-[#2A2D34]">
                                <div className="flex items-center justify-between text-[10px]">
                                  <span className="text-[#60A5FA] truncate">
                                    {linkedSwatch.type === 'spot' ? 'Spot: ' : 'Global: '}
                                    {linkedSwatch.name}
                                  </span>
                                  <span className="font-mono-num text-[#E5E7EB]">{activeTint}%</span>
                                </div>
                                <input
                                  aria-label="Tint Warna Swatch (%)"
                                  type="range"
                                  min={5}
                                  max={100}
                                  value={activeTint}
                                  onChange={(e) => {
                                    const tint = Number(e.target.value);
                                    const tinted = applyTintToHex(linkedSwatch.hex, tint);
                                    updateSelectedProp((o) =>
                                      targetIsStroke
                                        ? { ...o, stroke: tinted, strokeTint: tint }
                                        : { ...o, fill: tinted, fillTint: tint }
                                    );
                                  }}
                                  className="w-full accent-[#2F80ED]"
                                />
                              </div>
                            )}

                            {colorModel === 'cmyk' && (
                              <div className="space-y-1 text-[10px]">
                                {[
                                  { lbl: 'C', val: cPct, col: '#00AEEF', idx: 0 },
                                  { lbl: 'M', val: mPct, col: '#EC008C', idx: 1 },
                                  { lbl: 'Y', val: yPct, col: '#EAB308', idx: 2 },
                                  { lbl: 'K', val: kPct, col: '#9CA3AF', idx: 3 },
                                ].map((ch) => (
                                  <div key={ch.lbl} className="grid grid-cols-[14px_1fr_32px] items-center gap-1.5">
                                    <span className="font-bold" style={{ color: ch.col }}>
                                      {ch.lbl}
                                    </span>
                                    <input
                                      aria-label={`Slider CMYK ${ch.lbl}`}
                                      type="range"
                                      min={0}
                                      max={100}
                                      value={ch.val}
                                      onChange={(e) => {
                                        const nextVals: [number, number, number, number] = [cPct, mPct, yPct, kPct];
                                        nextVals[ch.idx] = Number(e.target.value);
                                        applyEditedColor(
                                          cmykIccToHex(
                                            nextVals[0],
                                            nextVals[1],
                                            nextVals[2],
                                            nextVals[3],
                                            printSettings.iccProfileId,
                                            printSettings.renderingIntent,
                                            customIccProfiles
                                          )
                                        );
                                      }}
                                      className="w-full accent-[#2F80ED]"
                                    />
                                    <span className="font-mono-num text-right text-[#D1D5DB]">{ch.val}%</span>
                                  </div>
                                ))}
                              </div>
                            )}

                            {colorModel === 'rgb' && (
                              <div className="space-y-1 text-[10px]">
                                {[
                                  { lbl: 'R', val: r255, col: '#EF4444', idx: 0 },
                                  { lbl: 'G', val: g255, col: '#22C55E', idx: 1 },
                                  { lbl: 'B', val: b255, col: '#3B82F6', idx: 2 },
                                ].map((ch) => (
                                  <div key={ch.lbl} className="grid grid-cols-[14px_1fr_32px] items-center gap-1.5">
                                    <span className="font-bold" style={{ color: ch.col }}>
                                      {ch.lbl}
                                    </span>
                                    <input
                                      aria-label={`Slider RGB ${ch.lbl}`}
                                      type="range"
                                      min={0}
                                      max={255}
                                      value={ch.val}
                                      onChange={(e) => {
                                        const nextRgb: [number, number, number] = [r255, g255, b255];
                                        nextRgb[ch.idx] = Number(e.target.value);
                                        applyEditedColor(rgb255ToHex(nextRgb[0], nextRgb[1], nextRgb[2]));
                                      }}
                                      className="w-full accent-[#2F80ED]"
                                    />
                                    <span className="font-mono-num text-right text-[#D1D5DB]">{ch.val}</span>
                                  </div>
                                ))}
                              </div>
                            )}

                            {colorModel === 'hsb' && (
                              <div className="space-y-1 text-[10px]">
                                {[
                                  { lbl: 'H', val: hDeg, max: 360, unit: '°', idx: 0 },
                                  { lbl: 'S', val: sPct, max: 100, unit: '%', idx: 1 },
                                  { lbl: 'B', val: brPct, max: 100, unit: '%', idx: 2 },
                                ].map((ch) => (
                                  <div key={ch.lbl} className="grid grid-cols-[14px_1fr_34px] items-center gap-1.5">
                                    <span className="font-bold text-[#9CA3AF]">{ch.lbl}</span>
                                    <input
                                      aria-label={`Slider HSB ${ch.lbl}`}
                                      type="range"
                                      min={0}
                                      max={ch.max}
                                      value={ch.val}
                                      onChange={(e) => {
                                        const nextHsb: [number, number, number] = [hDeg, sPct, brPct];
                                        nextHsb[ch.idx] = Number(e.target.value);
                                        applyEditedColor(hsbToHex(nextHsb[0], nextHsb[1], nextHsb[2]));
                                      }}
                                      className="w-full accent-[#2F80ED]"
                                    />
                                    <span className="font-mono-num text-right text-[#D1D5DB]">
                                      {ch.val}
                                      {ch.unit}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}

                            {colorModel === 'grayscale' && (
                              <div className="grid grid-cols-[20px_1fr_34px] items-center gap-1.5 text-[10px]">
                                <span className="font-bold text-[#D1D5DB]">K%</span>
                                <input
                                  aria-label="Slider Grayscale K"
                                  type="range"
                                  min={0}
                                  max={100}
                                  value={grayPct}
                                  onChange={(e) => applyEditedColor(grayscalePctToHex(Number(e.target.value)))}
                                  className="w-full accent-[#2F80ED]"
                                />
                                <span className="font-mono-num text-right text-[#D1D5DB]">{grayPct}%</span>
                              </div>
                            )}

                            {refObj && (
                              <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#23252B] text-[10px] text-[#9CA3AF]">
                                <label className="flex items-center gap-1 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(refObj.overprintFill)}
                                    onChange={(e) =>
                                      updateSelectedProp((o) => ({ ...o, overprintFill: e.target.checked }))
                                    }
                                    className="accent-[#FF9A00]"
                                  />
                                  <span>Overprint Fill</span>
                                </label>
                                <label className="flex items-center gap-1 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(refObj.overprintStroke)}
                                    onChange={(e) =>
                                      updateSelectedProp((o) => ({ ...o, overprintStroke: e.target.checked }))
                                    }
                                    className="accent-[#FF9A00]"
                                  />
                                  <span>Overprint Stroke</span>
                                </label>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  ) : (
                    <div className="space-y-2 bg-[#141518] p-2.5 rounded-md border border-[#32353D]">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-[#9CA3AF]">
                          Stop Gradien ({refObj.gradient.stops.length})
                        </span>
                        <button
                          type="button"
                          aria-label="Tambah Stop Gradien"
                          onClick={() =>
                            updateSelectedProp((o) => {
                              if (!o.gradient) return o;
                              const nextStops = [
                                ...o.gradient.stops,
                                { offset: 50, color: '#A855F7' },
                              ].sort((a, b) => a.offset - b.offset);
                              return { ...o, gradient: { ...o.gradient, stops: nextStops } };
                            })
                          }
                          className="px-1.5 py-0.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB] flex items-center gap-0.5"
                        >
                          <Plus className="w-3 h-3" /> Stop
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        {refObj.gradient.stops.map((st, sIdx) => (
                          <div key={sIdx} className="flex items-center gap-1.5">
                            <input
                              aria-label={`Warna Stop ${sIdx + 1}`}
                              type="color"
                              value={st.color}
                              onChange={(e) => {
                                const col = e.target.value.toUpperCase();
                                updateSelectedProp((o) => {
                                  if (!o.gradient) return o;
                                  const stops = o.gradient.stops.map((item, idx) =>
                                    idx === sIdx ? { ...item, color: col } : item
                                  );
                                  return {
                                    ...o,
                                    fill: stops[0]?.color ?? o.fill,
                                    gradient: { ...o.gradient, stops },
                                  };
                                });
                              }}
                              className="w-6 h-6 rounded border border-[#32353D] bg-[#1C1D21] p-0.5 cursor-pointer shrink-0"
                            />
                            <input
                              aria-label={`Posisi Stop ${sIdx + 1} (%)`}
                              type="number"
                              min={0}
                              max={100}
                              value={st.offset}
                              onChange={(e) => {
                                const off = Math.min(100, Math.max(0, Number(e.target.value)));
                                updateSelectedProp((o) => {
                                  if (!o.gradient) return o;
                                  const stops = o.gradient.stops
                                    .map((item, idx) =>
                                      idx === sIdx ? { ...item, offset: off } : item
                                    )
                                    .sort((a, b) => a.offset - b.offset);
                                  return { ...o, gradient: { ...o.gradient, stops } };
                                });
                              }}
                              className="w-14 bg-[#1C1D21] border border-[#32353D] rounded px-1.5 py-0.5 text-[11px] font-mono-num text-white"
                            />
                            <span className="text-[10px] text-[#9CA3AF]">%</span>
                            {refObj.gradient!.stops.length > 2 && (
                              <button
                                type="button"
                                aria-label={`Hapus Stop ${sIdx + 1}`}
                                onClick={() =>
                                  updateSelectedProp((o) => {
                                    if (!o.gradient || o.gradient.stops.length <= 2) return o;
                                    const stops = o.gradient.stops.filter((_, idx) => idx !== sIdx);
                                    return {
                                      ...o,
                                      fill: stops[0]?.color ?? o.fill,
                                      gradient: { ...o.gradient, stops },
                                    };
                                  })
                                }
                                className="ml-auto p-1 rounded hover:bg-red-600/80 text-[#9CA3AF] hover:text-white"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>

                      {refObj.gradient.type === 'linear' && (
                        <div>
                          <label htmlFor="grad-angle" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                            Sudut Gradien ({refObj.gradient.angle}°)
                          </label>
                          <input
                            id="grad-angle"
                            type="range"
                            min={0}
                            max={360}
                            value={refObj.gradient.angle}
                            onChange={(e) => {
                              const angle = Number(e.target.value);
                              updateSelectedProp((o) =>
                                o.gradient ? { ...o, gradient: { ...o.gradient, angle } } : o
                              );
                            }}
                            className="w-full accent-[#2F80ED]"
                          />
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          updateSelectedProp((o) => {
                            if (!o.gradient) return o;
                            const reversed = [...o.gradient.stops]
                              .reverse()
                              .map((s) => ({ ...s, offset: 100 - s.offset }));
                            return {
                              ...o,
                              fill: reversed[0]?.color ?? o.fill,
                              gradient: { ...o.gradient, stops: reversed },
                            };
                          })
                        }
                        className="w-full py-1 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#D1D5DB]"
                      >
                        Balik Arah Gradien
                      </button>
                    </div>
                  )}

                  {/* Blend Mode */}
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="blend-mode" className="text-[11px] text-[#9CA3AF]">
                      Blend Mode
                    </label>
                    <select
                      id="blend-mode"
                      value={refObj?.blendMode ?? 'normal'}
                      onChange={(e) =>
                        updateSelectedProp((o) => ({
                          ...o,
                          blendMode: e.target.value as BlendMode,
                        }))
                      }
                      className="bg-[#141518] border border-[#32353D] rounded px-2 py-1 text-[11px] text-[#E5E7EB]"
                    >
                      <option value="normal">Normal</option>
                      <option value="multiply">Multiply</option>
                      <option value="screen">Screen</option>
                      <option value="overlay">Overlay</option>
                      <option value="darken">Darken</option>
                      <option value="lighten">Lighten</option>
                    </select>
                  </div>

                  {/* Stroke */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-[#E5E7EB]">Stroke</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          aria-label="Warna Stroke Objek"
                          type="color"
                          value={refObj?.stroke ?? '#111827'}
                          onChange={(e) =>
                            updateSelectedProp((o) => ({
                              ...o,
                              stroke: e.target.value.toUpperCase(),
                              strokeWidth: Math.max(1, o.strokeWidth),
                            }))
                          }
                          className="w-7 h-7 rounded border border-[#32353D] bg-[#141518] p-0.5 cursor-pointer"
                        />
                        <input
                          aria-label="Ketebalan Stroke"
                          type="number"
                          min={0}
                          max={60}
                          step={0.5}
                          value={refObj?.stroke ? refObj.strokeWidth : 0}
                          onChange={(e) => {
                            const sw = Math.max(0, Number(e.target.value));
                            updateSelectedProp((o) => ({
                              ...o,
                              stroke: sw > 0 ? o.stroke ?? '#111827' : null,
                              strokeWidth: sw,
                            }));
                          }}
                          className="w-14 bg-[#141518] border border-[#32353D] rounded px-1.5 py-1 text-xs font-mono-num text-white"
                        />
                        <span className="text-[10px] text-[#9CA3AF]">pt</span>
                      </div>
                    </div>

                    {refObj?.stroke && (
                      <div className="grid grid-cols-[70px_1fr_1fr] gap-1">
                        <select
                          aria-label="Pola Stroke"
                          value={refObj.strokeDash ?? 'solid'}
                          onChange={(e) =>
                            updateSelectedProp((o) => ({
                              ...o,
                              strokeDash: e.target.value as 'solid' | 'dashed' | 'dotted',
                            }))
                          }
                          className="bg-[#141518] border border-[#32353D] rounded px-1 py-1 text-[10px] text-[#E5E7EB]"
                        >
                          <option value="solid">Solid</option>
                          <option value="dashed">Dashed</option>
                          <option value="dotted">Dotted</option>
                        </select>
                        <select
                          aria-label="Ujung Garis Stroke"
                          value={refObj.strokeCap ?? 'round'}
                          onChange={(e) =>
                            updateSelectedProp((o) => ({
                              ...o,
                              strokeCap: e.target.value as 'butt' | 'round' | 'square',
                            }))
                          }
                          className="bg-[#141518] border border-[#32353D] rounded px-1 py-1 text-[10px] text-[#E5E7EB]"
                        >
                          <option value="round">Cap: Round</option>
                          <option value="butt">Cap: Butt</option>
                          <option value="square">Cap: Square</option>
                        </select>
                        <select
                          aria-label="Sudut Stroke"
                          value={refObj.strokeJoin ?? 'round'}
                          onChange={(e) =>
                            updateSelectedProp((o) => ({
                              ...o,
                              strokeJoin: e.target.value as 'miter' | 'round' | 'bevel',
                            }))
                          }
                          className="bg-[#141518] border border-[#32353D] rounded px-1 py-1 text-[10px] text-[#E5E7EB]"
                        >
                          <option value="round">Join: Round</option>
                          <option value="miter">Join: Miter</option>
                          <option value="bevel">Join: Bevel</option>
                        </select>
                      </div>
                    )}

                    {/* Variable Width Profile Card */}
                    {refObj && refObj.type !== 'text' && refObj.stroke && refObj.strokeWidth > 0 && (
                      <div className="bg-[#141518] p-2 rounded border border-[#32353D] space-y-1.5">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-medium text-[#22D3EE] flex items-center gap-1">
                            <MoveHorizontal className="w-3 h-3" /> Width Profile
                          </span>
                          <div className="flex items-center gap-1">
                            {refObj.widthProfile && refObj.widthProfile.length > 0 && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSaveCustomWidthProfile(refObj.widthProfile!, refObj.strokeWidth)
                                  }
                                  className="px-1.5 py-0.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[9px] text-[#E5E7EB]"
                                >
                                  + Simpan
                                </button>
                                <button
                                  type="button"
                                  onClick={onResetWidthProfile}
                                  className="px-1.5 py-0.5 rounded bg-[#25272C] hover:bg-red-600/80 text-[9px] text-[#D1D5DB] hover:text-white"
                                >
                                  Reset
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        <select
                          aria-label="Preset Width Profile"
                          value=""
                          onChange={(e) => {
                            if (e.target.value) {
                              onApplyWidthProfilePreset(e.target.value);
                            }
                          }}
                          className="w-full bg-[#1C1D21] border border-[#32353D] rounded px-1.5 py-1 text-[10px] text-[#E5E7EB]"
                        >
                          <option value="">
                            {refObj.widthProfile && refObj.widthProfile.length > 0
                              ? `Profil Aktif (${refObj.widthProfile.length} titik)`
                              : 'Pilih Preset Width Profile...'}
                          </option>
                          {allWidthPresets.map((wp) => (
                            <option key={wp.id} value={wp.id}>
                              {wp.name}
                            </option>
                          ))}
                        </select>

                        {customWidthProfiles.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {customWidthProfiles.map((cp) => (
                              <span
                                key={cp.id}
                                className="inline-flex items-center gap-1 bg-[#1C1D21] border border-[#32353D] rounded px-1.5 py-0.5 text-[9px] text-[#D1D5DB]"
                              >
                                <button
                                  type="button"
                                  onClick={() => onApplyWidthProfilePreset(cp.id)}
                                  className="hover:text-white"
                                >
                                  {cp.name}
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Hapus profil ${cp.name}`}
                                  onClick={() => onDeleteCustomWidthProfile(cp.id)}
                                  className="text-[#9CA3AF] hover:text-red-400"
                                >
                                  ×
                                </button>
                              </span>
                            ))}
                          </div>
                        )}

                        {refObj.widthProfile && refObj.widthProfile.length > 0 && (
                          <div className="space-y-1 max-h-24 overflow-y-auto pt-0.5">
                            {refObj.widthProfile.map((pt, idx) => (
                              <div
                                key={pt.id}
                                className="flex items-center justify-between gap-1 text-[10px] font-mono-num text-[#D1D5DB] bg-[#1C1D21] px-1.5 py-0.5 rounded"
                              >
                                <span>
                                  #{idx + 1} · {Math.round(pt.t * 100)}%
                                </span>
                                <span>
                                  {round2(pt.widthLeft)}/{round2(pt.widthRight)}px
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Hapus titik width ${idx + 1}`}
                                  onClick={() =>
                                    updateSelectedProp((o) => ({
                                      ...o,
                                      widthProfile: removeWidthPoint(o.widthProfile, pt.id),
                                    }))
                                  }
                                  className="text-[#9CA3AF] hover:text-red-400"
                                >
                                  <Trash2 className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Quick Brush Stroke attachment when not in Brush tool */}
                    {activeTool !== 'brush' && nonTextSelectedCount > 0 && (
                      <div className="flex items-center justify-between gap-1.5 bg-[#141518] px-2 py-1.5 rounded border border-[#32353D]">
                        <span className="text-[10px] text-[#9CA3AF] truncate">
                          {refObj?.brushMeta ? `Brush: ${refObj.brushMeta.name}` : 'Brush Artistik'}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onApplyBrushToSelected(activeBrushPreset)}
                            className="px-1.5 py-0.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB]"
                          >
                            {refObj?.brushMeta ? 'Perbarui' : 'Pakai Brush'}
                          </button>
                          {hasBrushSelected && (
                            <button
                              type="button"
                              onClick={onDetachBrush}
                              className="px-1.5 py-0.5 rounded bg-[#25272C] hover:bg-red-600/80 text-[10px] text-[#D1D5DB] hover:text-white"
                            >
                              Lepas
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                  {/* Effects: Drop Shadow & Gaussian Blur */}
                  <div className="pt-2 border-t border-[#32353D] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-[#9CA3AF] flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-[#FF9A00]" /> Efek (fx)
                      </span>
                      <button
                        type="button"
                        aria-label="Aktifkan Drop Shadow"
                        onClick={() =>
                          updateSelectedProp((o) => {
                            const curr = o.effects?.dropShadow;
                            const nextDs = curr
                              ? { ...curr, enabled: !curr.enabled }
                              : { enabled: true, dx: 4, dy: 6, blur: 6, color: '#000000', opacity: 0.45 };
                            return { ...o, effects: { ...o.effects, dropShadow: nextDs } };
                          })
                        }
                        className={`px-2 py-0.5 rounded text-[10px] border ${
                          refObj?.effects?.dropShadow?.enabled
                            ? 'bg-[#2F80ED]/20 border-[#2F80ED] text-white'
                            : 'bg-[#25272C] border-[#32353D] text-[#9CA3AF]'
                        }`}
                      >
                        {refObj?.effects?.dropShadow?.enabled ? 'Drop Shadow: ON' : '+ Drop Shadow'}
                      </button>
                    </div>

                    {refObj?.effects?.dropShadow?.enabled && (
                      <div className="grid grid-cols-4 gap-1.5 bg-[#141518] p-2 rounded border border-[#32353D]">
                        <div>
                          <label htmlFor="fx-dx" className="block text-[9px] text-[#9CA3AF]">
                            X
                          </label>
                          <input
                            id="fx-dx"
                            type="number"
                            value={refObj.effects.dropShadow.dx}
                            onChange={(e) => {
                              const dx = Number(e.target.value);
                              updateSelectedProp((o) => ({
                                ...o,
                                effects: {
                                  ...o.effects,
                                  dropShadow: { ...(o.effects?.dropShadow ?? { enabled: true, dx: 4, dy: 6, blur: 6, color: '#000000', opacity: 0.45 }), dx },
                                },
                              }));
                            }}
                            className="w-full bg-[#1C1D21] border border-[#32353D] rounded px-1 py-0.5 text-[10px] font-mono-num text-white"
                          />
                        </div>
                        <div>
                          <label htmlFor="fx-dy" className="block text-[9px] text-[#9CA3AF]">
                            Y
                          </label>
                          <input
                            id="fx-dy"
                            type="number"
                            value={refObj.effects.dropShadow.dy}
                            onChange={(e) => {
                              const dy = Number(e.target.value);
                              updateSelectedProp((o) => ({
                                ...o,
                                effects: {
                                  ...o.effects,
                                  dropShadow: { ...(o.effects?.dropShadow ?? { enabled: true, dx: 4, dy: 6, blur: 6, color: '#000000', opacity: 0.45 }), dy },
                                },
                              }));
                            }}
                            className="w-full bg-[#1C1D21] border border-[#32353D] rounded px-1 py-0.5 text-[10px] font-mono-num text-white"
                          />
                        </div>
                        <div>
                          <label htmlFor="fx-blur" className="block text-[9px] text-[#9CA3AF]">
                            Blur
                          </label>
                          <input
                            id="fx-blur"
                            type="number"
                            min={0}
                            max={40}
                            value={refObj.effects.dropShadow.blur}
                            onChange={(e) => {
                              const blur = Math.max(0, Number(e.target.value));
                              updateSelectedProp((o) => ({
                                ...o,
                                effects: {
                                  ...o.effects,
                                  dropShadow: { ...(o.effects?.dropShadow ?? { enabled: true, dx: 4, dy: 6, blur: 6, color: '#000000', opacity: 0.45 }), blur },
                                },
                              }));
                            }}
                            className="w-full bg-[#1C1D21] border border-[#32353D] rounded px-1 py-0.5 text-[10px] font-mono-num text-white"
                          />
                        </div>
                        <div>
                          <label htmlFor="fx-col" className="block text-[9px] text-[#9CA3AF]">
                            Warna
                          </label>
                          <input
                            id="fx-col"
                            type="color"
                            value={refObj.effects.dropShadow.color}
                            onChange={(e) => {
                              const color = e.target.value;
                              updateSelectedProp((o) => ({
                                ...o,
                                effects: {
                                  ...o.effects,
                                  dropShadow: { ...(o.effects?.dropShadow ?? { enabled: true, dx: 4, dy: 6, blur: 6, color: '#000000', opacity: 0.45 }), color },
                                },
                              }));
                            }}
                            className="w-full h-6 rounded border border-[#32353D] bg-[#1C1D21] p-0.5 cursor-pointer"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label htmlFor="fx-gaussian" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                        Gaussian Blur ({refObj?.effects?.blur ?? 0} px)
                      </label>
                      <input
                        id="fx-gaussian"
                        type="range"
                        min={0}
                        max={24}
                        step={0.5}
                        value={refObj?.effects?.blur ?? 0}
                        onChange={(e) => {
                          const blur = Number(e.target.value);
                          updateSelectedProp((o) => ({
                            ...o,
                            effects: { ...o.effects, blur },
                          }));
                        }}
                        className="w-full accent-[#2F80ED]"
                      />
                    </div>
                  </div>
                  {refObj && (
                    <div className="pt-2 space-y-2">
                      <AppearancePanel
                        primary={refObj}
                        onUpdatePrimary={(updater, label) => {
                          const next = objects.map((o) => (selectedIds.includes(o.id) ? updater(o) : o));
                          if (onUpdateObjectsWithLabel) {
                            onUpdateObjectsWithLabel(next, label);
                          } else {
                            onUpdateObjects(next);
                          }
                        }}
                        onExpandAppearance={onExpandAppearance}
                      />
                      {onOpenRecolorModal && (
                        <button
                          type="button"
                          onClick={onOpenRecolorModal}
                          className="w-full py-1.5 px-2.5 rounded bg-[#25272C] hover:bg-[#32353D] border border-[#32353D] text-[11px] font-medium text-[#E5E7EB]"
                        >
                          Recolor Artwork (Ubah Palet)...
                        </button>
                      )}
                    </div>
                  )}
                  </>
                  )}
                </div>

                {primary?.type === 'rect' && (
                  <div className="pt-2 border-t border-[#32353D]">
                    <label htmlFor="prop-rx" className="block text-[11px] text-[#9CA3AF] mb-1">
                      Radius Sudut ({primary.rx} px)
                    </label>
                    <input
                      id="prop-rx"
                      type="range"
                      min={0}
                      max={80}
                      value={primary.rx}
                      onChange={(e) =>
                        updateSelectedProp((o) =>
                          o.type === 'rect' ? { ...o, rx: Number(e.target.value) } : o
                        )
                      }
                      className="w-full accent-[#2F80ED]"
                    />
                  </div>
                )}

                {primary?.type === 'polygon' && (
                  <div className="pt-2 border-t border-[#32353D]">
                    <label htmlFor="prop-sides" className="block text-[11px] text-[#9CA3AF] mb-1">
                      Jumlah Sisi ({primary.sides})
                    </label>
                    <input
                      id="prop-sides"
                      type="range"
                      min={3}
                      max={16}
                      value={primary.sides}
                      onChange={(e) =>
                        updateSelectedProp((o) =>
                          o.type === 'polygon' ? { ...o, sides: Number(e.target.value) } : o
                        )
                      }
                      className="w-full accent-[#2F80ED]"
                    />
                  </div>
                )}

                {primary?.type === 'image' && (() => {
                  const effDpi = computeEffectiveDpi(
                    primary.naturalWidth,
                    primary.naturalHeight,
                    primary.width * (primary.cropRect?.width ?? 1),
                    primary.height * (primary.cropRect?.height ?? 1)
                  );
                  const isMissing = primary.embedMode === 'linked' && primary.linkStatus === 'missing';
                  const crop = primary.cropRect ?? { x: 0, y: 0, width: 1, height: 1 };
                  const updateCrop = (patch: Partial<{ x: number; y: number; width: number; height: number }>) => {
                    const nx = Math.min(0.9, Math.max(0, patch.x ?? crop.x));
                    const ny = Math.min(0.9, Math.max(0, patch.y ?? crop.y));
                    const nw = Math.min(1 - nx, Math.max(0.1, patch.width ?? crop.width));
                    const nh = Math.min(1 - ny, Math.max(0.1, patch.height ?? crop.height));
                    updateSelectedProp((o) =>
                      o.type === 'image' ? { ...o, cropRect: { x: round2(nx), y: round2(ny), width: round2(nw), height: round2(nh) } } : o
                    );
                  };
                  return (
                    <div className="pt-2 border-t border-[#32353D] space-y-2.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-medium text-[#38BDF8] flex items-center gap-1">
                          <ImageIcon className="w-3.5 h-3.5" /> Info Gambar Raster
                        </span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded font-mono-num ${
                            effDpi < 150
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-emerald-500/15 text-emerald-300'
                          }`}
                        >
                          {effDpi} DPI
                        </span>
                      </div>

                      <div className="bg-[#141518] border border-[#32353D] rounded p-2 text-[10px] space-y-1">
                        <div className="flex justify-between text-[#9CA3AF]">
                          <span>Resolusi Asli:</span>
                          <span className="text-[#E5E7EB] font-mono-num">
                            {primary.naturalWidth} × {primary.naturalHeight} px
                          </span>
                        </div>
                        <div className="flex justify-between text-[#9CA3AF]">
                          <span>Sumber:</span>
                          <span className="text-[#E5E7EB] truncate max-w-[140px]">
                            {primary.sourceFilename ?? primary.name}
                          </span>
                        </div>
                        {effDpi < 150 && (
                          <div className="text-amber-300 flex items-center gap-1 pt-0.5">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            <span>Resolusi cetak rendah (&lt; 150 DPI)</span>
                          </div>
                        )}
                      </div>

                      {/* Embed vs Link + Relink */}
                      <div className="space-y-1.5">
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              updateSelectedProp((o) =>
                                o.type === 'image' ? { ...o, embedMode: 'embedded', linkStatus: 'ok' } : o
                              )
                            }
                            className={`py-1 px-2 rounded text-[10px] border flex items-center justify-center gap-1 ${
                              primary.embedMode === 'embedded'
                                ? 'bg-[#2F80ED] border-[#2F80ED] text-white'
                                : 'bg-[#141518] border-[#32353D] text-[#9CA3AF]'
                            }`}
                          >
                            Embed
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateSelectedProp((o) =>
                                o.type === 'image' ? { ...o, embedMode: 'linked' } : o
                              )
                            }
                            className={`py-1 px-2 rounded text-[10px] border flex items-center justify-center gap-1 ${
                              primary.embedMode === 'linked'
                                ? 'bg-[#2F80ED] border-[#2F80ED] text-white'
                                : 'bg-[#141518] border-[#32353D] text-[#9CA3AF]'
                            }`}
                          >
                            <Link2 className="w-3 h-3" /> Linked
                          </button>
                        </div>

                        <input
                          ref={relinkFileRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f && onReplaceImageFile) {
                              onReplaceImageFile(primary.id, f);
                            }
                            e.target.value = '';
                          }}
                        />

                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => relinkFileRef.current?.click()}
                            className="py-1 px-2 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB]"
                          >
                            {isMissing ? 'Relink Gambar...' : 'Ganti Gambar...'}
                          </button>
                          {primary.embedMode === 'linked' && (
                            <button
                              type="button"
                              onClick={() =>
                                updateSelectedProp((o) =>
                                  o.type === 'image'
                                    ? { ...o, linkStatus: isMissing ? 'ok' : 'missing' }
                                    : o
                                )
                              }
                              className={`py-1 px-2 rounded text-[10px] ${
                                isMissing
                                  ? 'bg-emerald-600/80 text-white'
                                  : 'bg-[#25272C] hover:bg-amber-600/80 text-[#E5E7EB]'
                              }`}
                            >
                              {isMissing ? 'Pulihkan Link' : 'Simulasi Hilang'}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Crop Image */}
                      <div className="bg-[#141518] border border-[#32353D] rounded p-2 space-y-1.5">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="text-[#D1D5DB] flex items-center gap-1">
                            <Scissors className="w-3 h-3 text-[#FF9A00]" /> Crop Gambar
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCrop({ x: 0, y: 0, width: 1, height: 1 })}
                            className="text-[#60A5FA] hover:underline"
                          >
                            Reset
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 text-[9px] text-[#9CA3AF]">
                          <label className="block">
                            X ({Math.round(crop.x * 100)}%)
                            <input
                              aria-label="Crop X (%)"
                              type="range"
                              min={0}
                              max={70}
                              value={Math.round(crop.x * 100)}
                              onChange={(e) => updateCrop({ x: Number(e.target.value) / 100 })}
                              className="w-full accent-[#2F80ED]"
                            />
                          </label>
                          <label className="block">
                            Y ({Math.round(crop.y * 100)}%)
                            <input
                              aria-label="Crop Y (%)"
                              type="range"
                              min={0}
                              max={70}
                              value={Math.round(crop.y * 100)}
                              onChange={(e) => updateCrop({ y: Number(e.target.value) / 100 })}
                              className="w-full accent-[#2F80ED]"
                            />
                          </label>
                          <label className="block">
                            Lebar ({Math.round(crop.width * 100)}%)
                            <input
                              aria-label="Crop Lebar (%)"
                              type="range"
                              min={20}
                              max={100}
                              value={Math.round(crop.width * 100)}
                              onChange={(e) => updateCrop({ width: Number(e.target.value) / 100 })}
                              className="w-full accent-[#2F80ED]"
                            />
                          </label>
                          <label className="block">
                            Tinggi ({Math.round(crop.height * 100)}%)
                            <input
                              aria-label="Crop Tinggi (%)"
                              type="range"
                              min={20}
                              max={100}
                              value={Math.round(crop.height * 100)}
                              onChange={(e) => updateCrop({ height: Number(e.target.value) / 100 })}
                              className="w-full accent-[#2F80ED]"
                            />
                          </label>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        {onCreateImageMask && (
                          <button
                            type="button"
                            onClick={() => onCreateImageMask(primary.id)}
                            className="py-1.5 px-2 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB]"
                          >
                            Image Mask (Elips)
                          </button>
                        )}
                        {onOpenImageTrace && (
                          <button
                            type="button"
                            disabled={isMissing}
                            onClick={onOpenImageTrace}
                            className="py-1.5 px-2 rounded bg-[#FF9A00] hover:bg-[#FF5A1F] disabled:opacity-40 text-[10px] font-semibold text-[#1E1E1E] flex items-center justify-center gap-1"
                          >
                            <Wand2 className="w-3 h-3" /> Image Trace...
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {primary?.type === 'symbol' && (() => {
                  const symDef = docSymbols.find((s) => s.id === primary.symbolId);
                  return (
                    <div className="pt-2 border-t border-[#32353D] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-medium text-[#FACC15] flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5" /> Instance Symbol
                        </span>
                        <span className="text-[10px] text-[#9CA3AF]">
                          {symDef?.category ?? 'Simbol'}
                        </span>
                      </div>
                      <div className="bg-[#141518] border border-[#32353D] rounded p-2 text-[11px] text-[#E5E7EB]">
                        Master: <span className="font-medium text-white">{symDef?.name ?? primary.symbolId}</span>
                      </div>
                      {onBreakSymbolLink && (
                        <button
                          type="button"
                          onClick={onBreakSymbolLink}
                          className="w-full py-1.5 px-2.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[11px] text-[#E5E7EB] flex items-center justify-center gap-1.5"
                        >
                          <Unlink className="w-3.5 h-3.5 text-[#FF9A00]" /> Putus Tautan Symbol (Expand)
                        </button>
                      )}
                    </div>
                  );
                })()}

                {primary?.type === 'text' && (
                  <div className="pt-2 border-t border-[#32353D] space-y-2.5">
                    <div className="flex items-center justify-between gap-1">
                      <label htmlFor="prop-text" className="text-[11px] font-medium text-[#9CA3AF]">
                        Character &amp; Paragraph
                      </label>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#25272C] text-[#93C5FD] font-medium">
                        {primary.typeMode === 'area'
                          ? 'Area Type'
                          : primary.typeMode === 'onPath'
                            ? 'Type on Path'
                            : primary.verticalText
                              ? 'Vertical Type'
                              : 'Point Type'}
                      </span>
                    </div>

                    <textarea
                      id="prop-text"
                      rows={2}
                      value={primary.text}
                      onChange={(e) =>
                        updateSelectedProp((o) =>
                          o.type === 'text'
                            ? {
                                ...o,
                                text: e.target.value,
                                name: e.target.value.split('\n')[0]?.slice(0, 24) || 'Text',
                              }
                            : o
                        )
                      }
                      className="w-full bg-[#141518] border border-[#32353D] rounded px-2.5 py-1.5 text-xs text-white focus:border-[#2F80ED] focus:outline-none resize-y"
                    />

                    {/* Type Mode & Vertical Orientation */}
                    {primary.typeMode !== 'onPath' && (
                      <div className="grid grid-cols-3 gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedProp((o) =>
                              o.type === 'text'
                                ? { ...o, typeMode: 'point', verticalText: false }
                                : o
                            )
                          }
                          className={`px-1.5 py-1 rounded text-[10px] border ${
                            (primary.typeMode ?? 'point') === 'point' && !primary.verticalText
                              ? 'bg-[#2F80ED] border-[#2F80ED] text-white'
                              : 'bg-[#141518] border-[#32353D] text-[#9CA3AF] hover:text-white'
                          }`}
                        >
                          Point Type
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedProp((o) =>
                              o.type === 'text'
                                ? {
                                    ...o,
                                    typeMode: 'area',
                                    verticalText: false,
                                    boxWidth: o.boxWidth ?? 260,
                                    boxHeight: o.boxHeight ?? 140,
                                  }
                                : o
                            )
                          }
                          className={`px-1.5 py-1 rounded text-[10px] border ${
                            primary.typeMode === 'area'
                              ? 'bg-[#2F80ED] border-[#2F80ED] text-white'
                              : 'bg-[#141518] border-[#32353D] text-[#9CA3AF] hover:text-white'
                          }`}
                        >
                          Area Type
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedProp((o) =>
                              o.type === 'text'
                                ? { ...o, typeMode: 'point', verticalText: !o.verticalText }
                                : o
                            )
                          }
                          className={`px-1.5 py-1 rounded text-[10px] border ${
                            primary.verticalText
                              ? 'bg-[#2F80ED] border-[#2F80ED] text-white'
                              : 'bg-[#141518] border-[#32353D] text-[#9CA3AF] hover:text-white'
                          }`}
                        >
                          Vertical
                        </button>
                      </div>
                    )}

                    {/* Area Type Frame Dimensions */}
                    {primary.typeMode === 'area' && (
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label htmlFor="prop-boxw" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                            Frame Width (px)
                          </label>
                          <input
                            id="prop-boxw"
                            type="number"
                            min={40}
                            max={2000}
                            value={Math.round(primary.boxWidth ?? 260)}
                            onChange={(e) =>
                              updateSelectedProp((o) =>
                                o.type === 'text'
                                  ? { ...o, boxWidth: Math.max(40, Number(e.target.value)) }
                                  : o
                              )
                            }
                            className="w-full bg-[#141518] border border-[#32353D] rounded px-2 py-1 text-xs font-mono-num text-white"
                          />
                        </div>
                        <div>
                          <label htmlFor="prop-boxh" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                            Frame Height (px)
                          </label>
                          <input
                            id="prop-boxh"
                            type="number"
                            min={30}
                            max={2000}
                            value={Math.round(primary.boxHeight ?? 140)}
                            onChange={(e) =>
                              updateSelectedProp((o) =>
                                o.type === 'text'
                                  ? { ...o, boxHeight: Math.max(30, Number(e.target.value)) }
                                  : o
                              )
                            }
                            className="w-full bg-[#141518] border border-[#32353D] rounded px-2 py-1 text-xs font-mono-num text-white"
                          />
                        </div>
                      </div>
                    )}

                    {/* Font Family with Illustrator-style Searchable Portal Font Picker + Font Manager Button */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-[#9CA3AF]">Font Family</span>
                        <button
                          type="button"
                          onClick={onOpenFontManager}
                          className="text-[10px] text-[#60A5FA] hover:text-[#93C5FD]"
                        >
                          + Font Manager
                        </button>
                      </div>
                      <FontFamilyPicker
                        fonts={allFonts}
                        recentFamilies={recentFontFamilies}
                        value={primary.fontFamily}
                        onChange={(family) => {
                          if (onChangeTextCharacter) {
                            onChangeTextCharacter({ fontFamily: family });
                          } else {
                            updateSelectedProp((o) =>
                              o.type === 'text' ? { ...o, fontFamily: family } : o
                            );
                          }
                        }}
                        onOpenFontManager={onOpenFontManager}
                        systemFontCount={systemFontCount}
                        localFontStatus={localFontStatus}
                        onLoadLocalFonts={onLoadLocalFonts}
                        ariaLabel="Jenis Font"
                      />
                    </div>

                    {/* Character Panel Grid */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="prop-fs" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                          Font Size (pt)
                        </label>
                        <FontSizeCombo
                          id="prop-fs"
                          value={primary.fontSize}
                          onChange={(size) =>
                            updateSelectedProp((o) =>
                              o.type === 'text' ? { ...o, fontSize: size } : o
                            )
                          }
                          ariaLabel="Ukuran (pt)"
                        />
                      </div>
                      <div>
                        <label htmlFor="prop-fw" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                          Font Style
                        </label>
                        <select
                          id="prop-fw"
                          value={primary.fontWeight}
                          onChange={(e) =>
                            updateSelectedProp((o) =>
                              o.type === 'text' ? { ...o, fontWeight: e.target.value } : o
                            )
                          }
                          className="w-full bg-[#141518] border border-[#32353D] rounded px-2 py-1 text-xs text-[#E5E7EB]"
                        >
                          {FONT_WEIGHT_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <div>
                        <label htmlFor="prop-ls" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                          Tracking
                        </label>
                        <input
                          id="prop-ls"
                          type="number"
                          min={-6}
                          max={40}
                          step={0.5}
                          value={primary.letterSpacing ?? 0}
                          onChange={(e) =>
                            updateSelectedProp((o) =>
                              o.type === 'text' ? { ...o, letterSpacing: Number(e.target.value) } : o
                            )
                          }
                          className="w-full bg-[#141518] border border-[#32353D] rounded px-1.5 py-1 text-xs font-mono-num text-white"
                        />
                      </div>
                      <div>
                        <label htmlFor="prop-kern" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                          Kerning
                        </label>
                        <input
                          id="prop-kern"
                          type="number"
                          min={-10}
                          max={20}
                          step={0.5}
                          value={primary.kerning ?? 0}
                          onChange={(e) =>
                            updateSelectedProp((o) =>
                              o.type === 'text' ? { ...o, kerning: Number(e.target.value) } : o
                            )
                          }
                          className="w-full bg-[#141518] border border-[#32353D] rounded px-1.5 py-1 text-xs font-mono-num text-white"
                        />
                      </div>
                      <div>
                        <label htmlFor="prop-lh" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                          Leading
                        </label>
                        <input
                          id="prop-lh"
                          type="number"
                          min={0.7}
                          max={3}
                          step={0.05}
                          value={primary.lineHeight ?? 1.25}
                          onChange={(e) =>
                            updateSelectedProp((o) =>
                              o.type === 'text'
                                ? { ...o, lineHeight: Math.max(0.7, Number(e.target.value)) }
                                : o
                            )
                          }
                          className="w-full bg-[#141518] border border-[#32353D] rounded px-1.5 py-1 text-xs font-mono-num text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <div>
                        <label htmlFor="prop-sx" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                          Scale H (%)
                        </label>
                        <input
                          id="prop-sx"
                          type="number"
                          min={25}
                          max={300}
                          step={5}
                          value={primary.scaleX ?? 100}
                          onChange={(e) =>
                            updateSelectedProp((o) =>
                              o.type === 'text'
                                ? { ...o, scaleX: Math.max(25, Number(e.target.value)) }
                                : o
                            )
                          }
                          className="w-full bg-[#141518] border border-[#32353D] rounded px-1.5 py-1 text-xs font-mono-num text-white"
                        />
                      </div>
                      <div>
                        <label htmlFor="prop-sy" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                          Scale V (%)
                        </label>
                        <input
                          id="prop-sy"
                          type="number"
                          min={25}
                          max={300}
                          step={5}
                          value={primary.scaleY ?? 100}
                          onChange={(e) =>
                            updateSelectedProp((o) =>
                              o.type === 'text'
                                ? { ...o, scaleY: Math.max(25, Number(e.target.value)) }
                                : o
                            )
                          }
                          className="w-full bg-[#141518] border border-[#32353D] rounded px-1.5 py-1 text-xs font-mono-num text-white"
                        />
                      </div>
                      <div>
                        <label htmlFor="prop-bshift" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                          Baseline Shift
                        </label>
                        <input
                          id="prop-bshift"
                          type="number"
                          min={-60}
                          max={60}
                          step={1}
                          value={primary.baselineShift ?? 0}
                          onChange={(e) =>
                            updateSelectedProp((o) =>
                              o.type === 'text' ? { ...o, baselineShift: Number(e.target.value) } : o
                            )
                          }
                          className="w-full bg-[#141518] border border-[#32353D] rounded px-1.5 py-1 text-xs font-mono-num text-white"
                        />
                      </div>
                    </div>

                    {/* Italic, Underline, Strikethrough + Paragraph Alignment */}
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex bg-[#141518] p-0.5 rounded border border-[#32353D]">
                        <button
                          type="button"
                          aria-label="Miring (Italic)"
                          onClick={() =>
                            updateSelectedProp((o) =>
                              o.type === 'text'
                                ? { ...o, fontStyle: o.fontStyle === 'italic' ? 'normal' : 'italic' }
                                : o
                            )
                          }
                          className={`p-1 rounded ${
                            primary.fontStyle === 'italic'
                              ? 'bg-[#2F80ED] text-white'
                              : 'text-[#9CA3AF] hover:text-white'
                          }`}
                        >
                          <Italic className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Garis Bawah (Underline)"
                          onClick={() =>
                            updateSelectedProp((o) => {
                              if (o.type !== 'text') return o;
                              const nextUnderline = !hasUnderlineDecoration(o);
                              const nextStrike = hasStrikethroughDecoration(o);
                              const nextDec = getEffectiveTextDecoration({
                                ...o,
                                strikethrough: nextStrike,
                                textDecoration: nextUnderline ? 'underline' : 'none',
                              });
                              return {
                                ...o,
                                textDecoration: nextDec as VectorText['textDecoration'],
                              };
                            })
                          }
                          className={`p-1 rounded ${
                            hasUnderlineDecoration(primary)
                              ? 'bg-[#2F80ED] text-white'
                              : 'text-[#9CA3AF] hover:text-white'
                          }`}
                        >
                          <Underline className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Coret (Strikethrough)"
                          onClick={() =>
                            updateSelectedProp((o) => {
                              if (o.type !== 'text') return o;
                              const nextStrike = !hasStrikethroughDecoration(o);
                              const nextUnderline = hasUnderlineDecoration(o);
                              const nextDec = getEffectiveTextDecoration({
                                ...o,
                                strikethrough: nextStrike,
                                textDecoration: nextUnderline ? 'underline' : 'none',
                              });
                              return {
                                ...o,
                                strikethrough: nextStrike,
                                textDecoration: nextDec as VectorText['textDecoration'],
                              };
                            })
                          }
                          className={`p-1 rounded ${
                            hasStrikethroughDecoration(primary)
                              ? 'bg-[#2F80ED] text-white'
                              : 'text-[#9CA3AF] hover:text-white'
                          }`}
                        >
                          <Strikethrough className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex bg-[#141518] p-0.5 rounded border border-[#32353D]">
                        <button
                          type="button"
                          aria-label="Rata Teks Kiri"
                          onClick={() =>
                            updateSelectedProp((o) =>
                              o.type === 'text' ? { ...o, textAlign: 'left' } : o
                            )
                          }
                          className={`p-1 rounded ${
                            (primary.textAlign ?? 'left') === 'left'
                              ? 'bg-[#2A2D34] text-white'
                              : 'text-[#9CA3AF]'
                          }`}
                        >
                          <AlignLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Rata Teks Tengah"
                          onClick={() =>
                            updateSelectedProp((o) =>
                              o.type === 'text' ? { ...o, textAlign: 'center' } : o
                            )
                          }
                          className={`p-1 rounded ${
                            primary.textAlign === 'center'
                              ? 'bg-[#2A2D34] text-white'
                              : 'text-[#9CA3AF]'
                          }`}
                        >
                          <AlignCenter className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Rata Teks Kanan"
                          onClick={() =>
                            updateSelectedProp((o) =>
                              o.type === 'text' ? { ...o, textAlign: 'right' } : o
                            )
                          }
                          className={`p-1 rounded ${
                            primary.textAlign === 'right'
                              ? 'bg-[#2A2D34] text-white'
                              : 'text-[#9CA3AF]'
                          }`}
                        >
                          <AlignRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Rata Penuh (Justify)"
                          onClick={() =>
                            updateSelectedProp((o) =>
                              o.type === 'text' ? { ...o, textAlign: 'justify' } : o
                            )
                          }
                          className={`p-1 rounded ${
                            primary.textAlign === 'justify'
                              ? 'bg-[#2A2D34] text-white'
                              : 'text-[#9CA3AF]'
                          }`}
                        >
                          <AlignJustify className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* OpenType & Paragraph Spacing/Indent */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="prop-ot-case" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                          OpenType Case
                        </label>
                        <select
                          id="prop-ot-case"
                          value={primary.openTypeCase ?? 'normal'}
                          onChange={(e) =>
                            updateSelectedProp((o) =>
                              o.type === 'text'
                                ? {
                                    ...o,
                                    openTypeCase: e.target.value as VectorText['openTypeCase'],
                                  }
                                : o
                            )
                          }
                          className="w-full bg-[#141518] border border-[#32353D] rounded px-2 py-1 text-xs text-[#E5E7EB]"
                        >
                          <option value="normal">Normal</option>
                          <option value="uppercase">ALL CAPS</option>
                          <option value="lowercase">lowercase</option>
                          <option value="small-caps">Small Caps</option>
                        </select>
                      </div>
                      <div className="flex flex-col justify-end">
                        <label className="flex items-center gap-1.5 px-2 py-1 rounded bg-[#141518] border border-[#32353D] text-[11px] text-[#E5E7EB] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(primary.openTypeTabularNums)}
                            onChange={(e) =>
                              updateSelectedProp((o) =>
                                o.type === 'text'
                                  ? { ...o, openTypeTabularNums: e.target.checked }
                                  : o
                              )
                            }
                            className="accent-[#2F80ED]"
                          />
                          <span>Tabular 0–9</span>
                        </label>
                      </div>
                    </div>

                    {primary.typeMode === 'area' && (
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label htmlFor="prop-parasp" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                              Spasi Paragraf
                            </label>
                            <input
                              id="prop-parasp"
                              type="number"
                              min={0}
                              max={80}
                              step={2}
                              value={primary.paragraphSpacing ?? 0}
                              onChange={(e) =>
                                updateSelectedProp((o) =>
                                  o.type === 'text'
                                    ? { ...o, paragraphSpacing: Math.max(0, Number(e.target.value)) }
                                    : o
                                )
                              }
                              className="w-full bg-[#141518] border border-[#32353D] rounded px-2 py-1 text-xs font-mono-num text-white"
                            />
                          </div>
                          <div>
                            <label htmlFor="prop-indent" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                              Indent Awal
                            </label>
                            <input
                              id="prop-indent"
                              type="number"
                              min={0}
                              max={120}
                              step={2}
                              value={primary.firstLineIndent ?? 0}
                              onChange={(e) =>
                                updateSelectedProp((o) =>
                                  o.type === 'text'
                                    ? { ...o, firstLineIndent: Math.max(0, Number(e.target.value)) }
                                    : o
                                )
                              }
                              className="w-full bg-[#141518] border border-[#32353D] rounded px-2 py-1 text-xs font-mono-num text-white"
                            />
                          </div>
                        </div>

                        {/* Text Threading Controls */}
                        {(onLinkTextThread || onUnlinkTextThread) && (
                          <div className="p-2 rounded bg-[#141518] border border-[#32353D] space-y-1.5">
                            <div className="flex items-center justify-between text-[10px]">
                              <span className="font-semibold text-[#93C5FD]">Text Threading (Aliran Frame)</span>
                              {(primary.prevThreadId || primary.nextThreadId) && onUnlinkTextThread && (
                                <button
                                  type="button"
                                  onClick={() => onUnlinkTextThread(primary.id)}
                                  className="px-1.5 py-0.5 rounded bg-[#25272C] hover:bg-red-600/80 text-[10px] text-[#E5E7EB]"
                                >
                                  Putus Thread
                                </button>
                              )}
                            </div>
                            {onLinkTextThread && (
                              <select
                                aria-label="Tautkan ke Frame Area Type Berikutnya"
                                value={primary.nextThreadId ?? ''}
                                onChange={(e) => {
                                  if (e.target.value) {
                                    onLinkTextThread(primary.id, e.target.value);
                                  } else if (primary.nextThreadId && onUnlinkTextThread) {
                                    onUnlinkTextThread(primary.nextThreadId);
                                  }
                                }}
                                className="w-full bg-[#1C1D21] border border-[#32353D] rounded px-2 py-1 text-[10px] text-[#E5E7EB]"
                              >
                                <option value="">— Sambung aliran teks ke Frame —</option>
                                {objects
                                  .filter(
                                    (o) =>
                                      o.type === 'text' &&
                                      o.typeMode === 'area' &&
                                      o.id !== primary.id &&
                                      o.id !== primary.prevThreadId
                                  )
                                  .map((frame) => {
                                    const fb = getObjectBounds(frame);
                                    return (
                                      <option key={frame.id} value={frame.id}>
                                        {frame.name} ({Math.round(fb.x)},{Math.round(fb.y)})
                                      </option>
                                    );
                                  })}
                              </select>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Type on Path Controls */}
                    {primary.typeMode === 'onPath' && (
                      <div className="p-2 rounded bg-[#141518] border border-[#32353D] space-y-2">
                        <span className="block text-[10px] font-semibold text-[#93C5FD]">
                          Pengaturan Type on Path (Melingkar Presisi)
                        </span>
                        {primary.pathClosed && (
                          <div className="space-y-1">
                            <span className="block text-[10px] text-[#9CA3AF]">
                              Preset Melingkar Presisi
                            </span>
                            <div className="grid grid-cols-2 gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  updateSelectedProp((o) =>
                                    o.type === 'text'
                                      ? {
                                          ...o,
                                          textAlign: 'center',
                                          pathStartOffset: 0,
                                          pathFlip: false,
                                          pathAlign: 'baseline',
                                          baselineShift: 0,
                                        }
                                      : o
                                  )
                                }
                                className="px-2 py-1 rounded text-[10px] bg-[#1C1D21] hover:bg-[#2A2D35] border border-[#32353D] text-[#E5E7EB]"
                              >
                                Atas (12:00)
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateSelectedProp((o) =>
                                    o.type === 'text'
                                      ? {
                                          ...o,
                                          textAlign: 'center',
                                          pathStartOffset: 50,
                                          pathFlip: true,
                                          pathAlign: 'ascender',
                                          baselineShift: 0,
                                        }
                                      : o
                                  )
                                }
                                className="px-2 py-1 rounded text-[10px] bg-[#1C1D21] hover:bg-[#2A2D35] border border-[#32353D] text-[#E5E7EB]"
                              >
                                Bawah Terbaca (6:00)
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateSelectedProp((o) =>
                                    o.type === 'text'
                                      ? {
                                          ...o,
                                          textAlign: 'center',
                                          pathStartOffset: 75,
                                          pathFlip: false,
                                          pathAlign: 'center',
                                        }
                                      : o
                                  )
                                }
                                className="px-2 py-1 rounded text-[10px] bg-[#1C1D21] hover:bg-[#2A2D35] border border-[#32353D] text-[#E5E7EB]"
                              >
                                Kiri (9:00)
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateSelectedProp((o) =>
                                    o.type === 'text'
                                      ? {
                                          ...o,
                                          textAlign: 'center',
                                          pathStartOffset: 25,
                                          pathFlip: false,
                                          pathAlign: 'center',
                                        }
                                      : o
                                  )
                                }
                                className="px-2 py-1 rounded text-[10px] bg-[#1C1D21] hover:bg-[#2A2D35] border border-[#32353D] text-[#E5E7EB]"
                              >
                                Kanan (3:00)
                              </button>
                            </div>
                          </div>
                        )}
                        <div>
                          <div className="flex justify-between text-[10px] text-[#9CA3AF] mb-0.5">
                            <label htmlFor="prop-path-offset">Start Offset (Posisi Sudut)</label>
                            <span className="font-mono-num text-white">
                              {Math.round(primary.pathStartOffset ?? 0)}% ({Math.round(((primary.pathStartOffset ?? 0) / 100) * 360)}°)
                            </span>
                          </div>
                          <input
                            id="prop-path-offset"
                            type="range"
                            min={0}
                            max={100}
                            value={primary.pathStartOffset ?? 0}
                            onChange={(e) =>
                              updateSelectedProp((o) =>
                                o.type === 'text'
                                  ? { ...o, pathStartOffset: Number(e.target.value) }
                                  : o
                              )
                            }
                            className="w-full accent-[#2F80ED]"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <div>
                            <label htmlFor="prop-path-align" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                              Posisi Vertikal
                            </label>
                            <select
                              id="prop-path-align"
                              value={primary.pathAlign ?? 'baseline'}
                              onChange={(e) =>
                                updateSelectedProp((o) =>
                                  o.type === 'text'
                                    ? {
                                        ...o,
                                        pathAlign: e.target.value as VectorText['pathAlign'],
                                      }
                                    : o
                                )
                              }
                              className="w-full bg-[#1C1D21] border border-[#32353D] rounded px-1.5 py-1 text-[11px] text-[#E5E7EB]"
                            >
                              <option value="baseline">Baseline</option>
                              <option value="center">Center</option>
                              <option value="ascender">Ascender</option>
                              <option value="descender">Descender</option>
                            </select>
                          </div>
                          <div className="flex flex-col justify-end">
                            <button
                              type="button"
                              onClick={() =>
                                updateSelectedProp((o) =>
                                  o.type === 'text' ? { ...o, pathFlip: !o.pathFlip } : o
                                )
                              }
                              className={`px-2 py-1 rounded text-[11px] border ${
                                primary.pathFlip
                                  ? 'bg-[#2F80ED] border-[#2F80ED] text-white'
                                  : 'bg-[#1C1D21] border-[#32353D] text-[#E5E7EB]'
                              }`}
                            >
                              Flip Sisi Path
                            </button>
                          </div>
                        </div>
                        <label className="flex items-center gap-2 text-[11px] text-[#E5E7EB] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={primary.showPathStroke ?? true}
                            onChange={(e) =>
                              updateSelectedProp((o) =>
                                o.type === 'text' ? { ...o, showPathStroke: e.target.checked } : o
                              )
                            }
                            className="accent-[#2F80ED]"
                          />
                          <span>Tampilkan Garis Kurva Panduan</span>
                        </label>
                      </div>
                    )}

                    {/* Convert Text to Outlines & Find/Replace Actions */}
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={onConvertTextToOutlines}
                        className="px-2 py-1.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] font-medium text-[#E5E7EB] inline-flex items-center justify-center gap-1"
                        title="Konversi teks menjadi path kurva (Ctrl+Shift+O)"
                      >
                        <Type className="w-3 h-3 text-[#FF9A00]" /> Create Outlines
                      </button>
                      <button
                        type="button"
                        onClick={onOpenFindReplace}
                        className="px-2 py-1.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] font-medium text-[#E5E7EB] inline-flex items-center justify-center gap-1"
                        title="Cari & Ganti Teks (Ctrl+F)"
                      >
                        <Search className="w-3 h-3 text-[#60A5FA]" /> Cari & Ganti
                      </button>
                    </div>
                  </div>
                )}

                {/* Arrange (4 levels), Group, Clipping Mask & Offset Path */}
                <div className="pt-2 border-t border-[#32353D] space-y-2">
                  <button
                    type="button"
                    onClick={() => toggleSection('arrange')}
                    className="text-[11px] font-medium text-[#9CA3AF] hover:text-white flex items-center gap-1"
                  >
                    {collapsedSections.arrange ? <ChevronRight className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    Susunan, Grup & Mask
                  </button>
                  {!collapsedSections.arrange && (
                  <div className="space-y-2">
                  <div className="grid grid-cols-4 gap-1">
                    <button
                      type="button"
                      aria-label="Paling Depan"
                      title="Bring to Front (Ctrl+Shift+])"
                      onClick={() => onArrange('front')}
                      className="px-1.5 py-1.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB] flex items-center justify-center gap-1"
                    >
                      <ChevronsUp className="w-3 h-3" /> Depan
                    </button>
                    <button
                      type="button"
                      aria-label="Majukan 1 Tingkat"
                      title="Bring Forward (Ctrl+])"
                      onClick={() => onArrange('forward')}
                      className="px-1.5 py-1.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB] flex items-center justify-center gap-1"
                    >
                      <ArrowUp className="w-3 h-3" /> +1
                    </button>
                    <button
                      type="button"
                      aria-label="Mundurkan 1 Tingkat"
                      title="Send Backward (Ctrl+[)"
                      onClick={() => onArrange('backward')}
                      className="px-1.5 py-1.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB] flex items-center justify-center gap-1"
                    >
                      <ArrowDown className="w-3 h-3" /> -1
                    </button>
                    <button
                      type="button"
                      aria-label="Paling Belakang"
                      title="Send to Back (Ctrl+Shift+[)"
                      onClick={() => onArrange('back')}
                      className="px-1.5 py-1.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB] flex items-center justify-center gap-1"
                    >
                      <ChevronsDown className="w-3 h-3" /> Blkg
                    </button>
                  </div>

                  {(selectedObjs.length >= 2 || hasGroup) && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={selectedObjs.length < 2}
                        onClick={onGroup}
                        className="px-2.5 py-1.5 rounded bg-[#25272C] hover:bg-[#32353D] disabled:opacity-40 text-xs text-[#E5E7EB] flex items-center justify-center gap-1.5"
                      >
                        <Group className="w-3.5 h-3.5" /> Group
                      </button>
                      <button
                        type="button"
                        disabled={!hasGroup}
                        onClick={onUngroup}
                        className="px-2.5 py-1.5 rounded bg-[#25272C] hover:bg-[#32353D] disabled:opacity-40 text-xs text-[#E5E7EB] flex items-center justify-center gap-1.5"
                      >
                        <Ungroup className="w-3.5 h-3.5" /> Ungroup
                      </button>
                    </div>
                  )}

                  {(selectedObjs.length >= 2 || hasClipMask) && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={selectedObjs.length < 2}
                        onClick={onMakeClippingMask}
                        title="Ctrl+7"
                        className="px-2 py-1.5 rounded bg-[#25272C] hover:bg-[#32353D] disabled:opacity-40 text-[11px] text-[#E5E7EB] flex items-center justify-center gap-1"
                      >
                        <Frame className="w-3.5 h-3.5 text-[#38BDF8]" /> Clipping Mask
                      </button>
                      <button
                        type="button"
                        disabled={!hasClipMask}
                        onClick={onReleaseClippingMask}
                        title="Ctrl+Alt+7"
                        className="px-2 py-1.5 rounded bg-[#25272C] hover:bg-[#32353D] disabled:opacity-40 text-[11px] text-[#E5E7EB] flex items-center justify-center gap-1"
                      >
                        Lepas Mask
                      </button>
                    </div>
                  )}

                  {nonTextSelectedCount > 0 && (
                    <div className="flex items-center gap-1.5 bg-[#141518] p-1.5 rounded border border-[#32353D]">
                      <input
                        aria-label="Jarak Offset Path (px)"
                        type="number"
                        min={-100}
                        max={200}
                        value={offsetPx}
                        onChange={(e) => setOffsetPx(Number(e.target.value))}
                        className="w-16 bg-[#1C1D21] border border-[#32353D] rounded px-1.5 py-1 text-xs font-mono-num text-white"
                      />
                      <button
                        type="button"
                        onClick={() => onOffsetPath(offsetPx)}
                        className="flex-1 py-1 px-2 rounded bg-[#25272C] hover:bg-[#32353D] text-[11px] text-[#E5E7EB]"
                      >
                        Offset ({offsetPx >= 0 ? `+${offsetPx}` : offsetPx}px)
                      </button>
                      {onOpenOffsetPath && (
                        <button
                          type="button"
                          onClick={onOpenOffsetPath}
                          title="Buka Dialog Offset Path (Joins, Miter Limit & Preview)"
                          className="py-1 px-2 rounded bg-[#FF9A00]/20 hover:bg-[#FF9A00]/30 border border-[#FF9A00]/50 text-[11px] text-[#FDBA74]"
                        >
                          Opsi...
                        </button>
                      )}
                    </div>
                  )}

                  {nonTextSelectedCount > 0 && onGenerateContour && (
                    <div className="bg-[#141518] p-2 rounded border border-[#32353D] space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] text-[#9CA3AF]">
                        <span className="font-medium text-[#E5E7EB]">Kontur Konsentris</span>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => setContourDir('outward')}
                            className={`px-1.5 py-0.5 rounded ${
                              contourDir === 'outward'
                                ? 'bg-[#2F80ED] text-white'
                                : 'bg-[#25272C] text-[#9CA3AF]'
                            }`}
                          >
                            Luar
                          </button>
                          <button
                            type="button"
                            onClick={() => setContourDir('inward')}
                            className={`px-1.5 py-0.5 rounded ${
                              contourDir === 'inward'
                                ? 'bg-[#2F80ED] text-white'
                                : 'bg-[#25272C] text-[#9CA3AF]'
                            }`}
                          >
                            Dalam
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 items-center">
                        <label className="text-[9px] text-[#9CA3AF]">
                          Langkah
                          <input
                            type="number"
                            min={1}
                            max={12}
                            value={contourSteps}
                            onChange={(e) => setContourSteps(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                            className="w-full mt-0.5 bg-[#1C1D21] border border-[#32353D] rounded px-1.5 py-0.5 text-[11px] font-mono-num text-white"
                          />
                        </label>
                        <label className="text-[9px] text-[#9CA3AF]">
                          Offset (px)
                          <input
                            type="number"
                            min={1}
                            max={80}
                            value={contourOffset}
                            onChange={(e) => setContourOffset(Math.max(1, Number(e.target.value) || 1))}
                            className="w-full mt-0.5 bg-[#1C1D21] border border-[#32353D] rounded px-1.5 py-0.5 text-[11px] font-mono-num text-white"
                          />
                        </label>
                        <label className="text-[9px] text-[#9CA3AF]">
                          Warna Akhir
                          <input
                            type="color"
                            value={contourEndColor}
                            onChange={(e) => setContourEndColor(e.target.value.toUpperCase())}
                            className="w-full mt-0.5 h-6 bg-[#1C1D21] border border-[#32353D] rounded p-0.5 cursor-pointer"
                          />
                        </label>
                      </div>
                      <button
                        type="button"
                        onClick={() => onGenerateContour(contourDir, contourSteps, contourOffset, contourEndColor)}
                        className="w-full py-1 px-2 rounded bg-[#25272C] hover:bg-[#32353D] text-[11px] text-[#E5E7EB]"
                      >
                        Buat {contourSteps} Lapis Kontur
                      </button>
                    </div>
                  )}

                  {primary && primary.type === 'path' && primary.holes && primary.holes.length > 0 && (
                    <div className="flex items-center justify-between bg-[#141518] p-2 rounded border border-[#32353D]">
                      <span className="text-[11px] text-[#9CA3AF]">Fill Rule Compound</span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedProp((o) =>
                              o.type === 'path' ? { ...o, fillRule: 'evenodd' } : o
                            )
                          }
                          className={`px-2 py-0.5 rounded text-[10px] ${
                            (primary.fillRule ?? 'evenodd') === 'evenodd'
                              ? 'bg-[#2F80ED] text-white'
                              : 'bg-[#25272C] text-[#9CA3AF]'
                          }`}
                        >
                          Even-Odd
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedProp((o) =>
                              o.type === 'path' ? { ...o, fillRule: 'nonzero' } : o
                            )
                          }
                          className={`px-2 py-0.5 rounded text-[10px] ${
                            primary.fillRule === 'nonzero'
                              ? 'bg-[#2F80ED] text-white'
                              : 'bg-[#25272C] text-[#9CA3AF]'
                          }`}
                        >
                          Non-Zero
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Live Blend Options Card */}
                  {activeBlendMeta && (
                    <div className="p-2.5 rounded-lg bg-[#141518] border border-[#2F80ED]/50 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-medium text-[#60A5FA] flex items-center gap-1.5">
                          <Layers2 className="w-3.5 h-3.5" /> Live Blend
                        </span>
                        <button
                          type="button"
                          onClick={() => onReleaseBlend(activeBlendMeta.blendId)}
                          className="px-1.5 py-0.5 rounded bg-[#25272C] hover:bg-red-600/80 text-[10px] text-[#D1D5DB] hover:text-white"
                        >
                          Lepas Blend
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          aria-label="Mode Blend"
                          value={activeBlendMeta.mode}
                          onChange={(e) =>
                            onUpdateBlend(activeBlendMeta.blendId, {
                              mode: e.target.value as 'steps' | 'distance' | 'smooth',
                              steps: activeBlendMeta.steps,
                              distancePx: activeBlendMeta.distancePx ?? 24,
                              reverse: activeBlendMeta.reverse,
                            })
                          }
                          className="bg-[#1C1D21] border border-[#32353D] rounded px-1.5 py-1 text-[10px] text-[#E5E7EB]"
                        >
                          <option value="steps">Specified Steps</option>
                          <option value="distance">Specified Distance</option>
                          <option value="smooth">Smooth Color</option>
                        </select>
                        {activeBlendMeta.mode === 'steps' && (
                          <input
                            aria-label="Jumlah Langkah Blend"
                            type="number"
                            min={1}
                            max={100}
                            value={activeBlendMeta.steps}
                            onChange={(e) =>
                              onUpdateBlend(activeBlendMeta.blendId, {
                                mode: 'steps',
                                steps: Math.max(1, Math.min(100, Number(e.target.value))),
                                distancePx: activeBlendMeta.distancePx,
                                reverse: activeBlendMeta.reverse,
                              })
                            }
                            className="bg-[#1C1D21] border border-[#32353D] rounded px-2 py-1 text-[11px] font-mono-num text-white"
                          />
                        )}
                        {activeBlendMeta.mode === 'distance' && (
                          <input
                            aria-label="Jarak Blend (px)"
                            type="number"
                            min={4}
                            max={300}
                            value={activeBlendMeta.distancePx ?? 24}
                            onChange={(e) =>
                              onUpdateBlend(activeBlendMeta.blendId, {
                                mode: 'distance',
                                steps: activeBlendMeta.steps,
                                distancePx: Math.max(4, Number(e.target.value)),
                                reverse: activeBlendMeta.reverse,
                              })
                            }
                            className="bg-[#1C1D21] border border-[#32353D] rounded px-2 py-1 text-[11px] font-mono-num text-white"
                          />
                        )}
                        {activeBlendMeta.mode === 'smooth' && (
                          <div className="flex items-center justify-center text-[10px] text-[#9CA3AF]">
                            Otomatis
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onReverseBlend(activeBlendMeta.blendId)}
                        className="w-full py-1 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB]"
                      >
                        Balik Arah Blend
                      </button>
                    </div>
                  )}

                  {/* Live Paint Group Card */}
                  {activeLivePaintGroupId && (
                    <div className="p-2.5 rounded-lg bg-[#141518] border border-[#FF9A00]/50 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-[#FF9A00] flex items-center gap-1.5">
                          <PaintBucket className="w-3.5 h-3.5" /> Live Paint Group
                        </span>
                        <button
                          type="button"
                          onClick={() => onExpandLivePaintGroup(activeLivePaintGroupId)}
                          className="px-2 py-0.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB]"
                        >
                          Expand Live Paint
                        </button>
                      </div>
                      <p className="text-[10px] text-[#9CA3AF]">
                        Gunakan Live Paint Bucket (K) untuk mewarnai area antar path secara terpisah.
                      </p>
                    </div>
                  )}
                  </div>
                  )}

                  {/* Advanced Vector Engine Actions (Compound, Outline Stroke, Expand, Blend, Path Editing) */}
                  <div className="pt-2 border-t border-[#32353D] space-y-2">
                    <button
                      type="button"
                      onClick={() => toggleSection('pathEngine')}
                      className="text-[11px] font-medium text-[#9CA3AF] hover:text-white flex items-center gap-1"
                    >
                      {collapsedSections.pathEngine ? <ChevronRight className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      Path Engine & Compound
                    </button>
                    {!collapsedSections.pathEngine && (
                    <div className="space-y-2">

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        disabled={!hasStrokeSelected}
                        onClick={onOutlineStroke}
                        title="Konversi garis stroke menjadi bentuk vektor tertutup"
                        className="px-2 py-1.5 rounded bg-[#25272C] hover:bg-[#32353D] disabled:opacity-40 text-[10px] text-[#E5E7EB] flex items-center justify-center gap-1"
                      >
                        <Combine className="w-3 h-3 text-[#FF9A00]" /> Outline Stroke
                      </button>
                      <button
                        type="button"
                        onClick={onExpandAppearance}
                        title="Ubah Blend, Brush, Width Profile, Live Paint, dan Efek menjadi path"
                        className="px-2 py-1.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB] flex items-center justify-center gap-1"
                      >
                        <Expand className="w-3 h-3 text-[#38BDF8]" /> Expand
                      </button>
                    </div>

                    {(nonTextSelectedCount >= 2 || hasCompound) && (
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          disabled={nonTextSelectedCount < 2}
                          onClick={onMakeCompoundPath}
                          title="Ctrl+8"
                          className="px-2 py-1.5 rounded bg-[#25272C] hover:bg-[#32353D] disabled:opacity-40 text-[10px] text-[#E5E7EB] flex items-center justify-center gap-1"
                        >
                          <Merge className="w-3 h-3" /> Compound (Ctrl+8)
                        </button>
                        <button
                          type="button"
                          disabled={!hasCompound}
                          onClick={onReleaseCompoundPath}
                          title="Ctrl+Alt+8"
                          className="px-2 py-1.5 rounded bg-[#25272C] hover:bg-[#32353D] disabled:opacity-40 text-[10px] text-[#E5E7EB]"
                        >
                          Lepas Compound
                        </button>
                      </div>
                    )}

                    {nonTextSelectedCount >= 2 && !activeBlendMeta && (
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={onCreateBlend}
                          title="Ctrl+Alt+B"
                          className="px-2 py-1.5 rounded bg-[#25272C] hover:bg-[#32353D] border border-[#3B3F4A] text-[10px] text-[#E5E7EB] flex items-center justify-center gap-1"
                        >
                          <Layers2 className="w-3 h-3 text-[#38BDF8]" /> Live Blend
                        </button>
                        {!activeLivePaintGroupId && (
                          <button
                            type="button"
                            onClick={onMakeLivePaintGroup}
                            title="Shift+L"
                            className="px-2 py-1.5 rounded bg-[#25272C] hover:bg-[#32353D] border border-[#3B3F4A] text-[10px] text-[#E5E7EB] flex items-center justify-center gap-1"
                          >
                            <PaintBucket className="w-3 h-3 text-[#FF9A00]" /> Live Paint
                          </button>
                        )}
                      </div>
                    )}

                    {hasPathSelected && (
                      <div className="grid grid-cols-3 gap-1">
                        <button
                          type="button"
                          onClick={onSimplifyPath}
                          className="px-1.5 py-1 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB]"
                        >
                          Simplify
                        </button>
                        <button
                          type="button"
                          onClick={onJoinPaths}
                          title="Ctrl+J"
                          className="px-1.5 py-1 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB]"
                        >
                          Join
                        </button>
                        <button
                          type="button"
                          onClick={onReversePath}
                          className="px-1.5 py-1 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB]"
                        >
                          Reverse
                        </button>
                        <button
                          type="button"
                          onClick={onToggleCloseOpenPath}
                          className="col-span-2 px-1.5 py-1 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB]"
                        >
                          Tutup / Buka Path
                        </button>
                        <button
                          type="button"
                          onClick={onAverageAnchors}
                          className="px-1.5 py-1 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB]"
                        >
                          Average
                        </button>
                      </div>
                    )}
                    </div>
                    )}
                  </div>

                  {/* Distorsi & Envelope Distort Card */}
                  {nonTextSelectedCount > 0 && (
                    <div className="pt-2 border-t border-[#32353D] space-y-2">
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => toggleSection('distort')}
                          className="text-[11px] font-medium text-[#FF9A00] hover:text-white flex items-center gap-1"
                        >
                          {collapsedSections.distort ? <ChevronRight className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          <Scaling className="w-3 h-3" /> Distorsi & Envelope
                        </button>
                        <button
                          type="button"
                          onClick={() => onMakeEnvelopeMesh(3, 3)}
                          className="px-1.5 py-0.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB]"
                        >
                          Mesh Kisi 3×3
                        </button>
                      </div>
                      {!collapsedSections.distort && (
                      <div className="space-y-2">

                      <select
                        aria-label="Preset Envelope Warp"
                        value={primary?.envelope?.mode === 'warp' ? (primary.envelope.preset ?? 'arc') : ''}
                        onChange={(e) => {
                          if (!e.target.value) return;
                          const preset = e.target.value as WarpPresetId;
                          onApplyEnvelopeWarp(
                            preset,
                            primary?.envelope?.bend ?? 50,
                            primary?.envelope?.hDistort ?? 0,
                            primary?.envelope?.vDistort ?? 0
                          );
                        }}
                        className="w-full bg-[#141518] border border-[#32353D] rounded px-2 py-1 text-[11px] text-[#E5E7EB]"
                      >
                        <option value="">Pilih Preset Envelope Warp...</option>
                        {WARP_PRESETS.map((wp) => (
                          <option key={wp.id} value={wp.id}>
                            {wp.name}
                          </option>
                        ))}
                      </select>

                      {primary?.envelope && (
                        <div className="p-2 rounded bg-[#141518] border border-[#FF9A00]/40 space-y-2">
                          {primary.envelope.mode === 'warp' && (
                            <div className="space-y-1.5">
                              <div>
                                <label htmlFor="env-bend" className="block text-[10px] text-[#9CA3AF]">
                                  Bend ({primary.envelope.bend}%)
                                </label>
                                <input
                                  id="env-bend"
                                  aria-label="Bend Envelope"
                                  type="range"
                                  min={-100}
                                  max={100}
                                  value={primary.envelope.bend}
                                  onChange={(e) =>
                                    onApplyEnvelopeWarp(
                                      primary.envelope!.preset ?? 'arc',
                                      Number(e.target.value),
                                      primary.envelope!.hDistort,
                                      primary.envelope!.vDistort
                                    )
                                  }
                                  className="w-full accent-[#FF9A00]"
                                />
                              </div>
                              <div className="grid grid-cols-2 gap-1.5">
                                <div>
                                  <label htmlFor="env-h" className="block text-[10px] text-[#9CA3AF]">
                                    H-Distort ({primary.envelope.hDistort}%)
                                  </label>
                                  <input
                                    id="env-h"
                                    aria-label="H-Distort Envelope"
                                    type="range"
                                    min={-100}
                                    max={100}
                                    value={primary.envelope.hDistort}
                                    onChange={(e) =>
                                      onApplyEnvelopeWarp(
                                        primary.envelope!.preset ?? 'arc',
                                        primary.envelope!.bend,
                                        Number(e.target.value),
                                        primary.envelope!.vDistort
                                      )
                                    }
                                    className="w-full accent-[#FF9A00]"
                                  />
                                </div>
                                <div>
                                  <label htmlFor="env-v" className="block text-[10px] text-[#9CA3AF]">
                                    V-Distort ({primary.envelope.vDistort}%)
                                  </label>
                                  <input
                                    id="env-v"
                                    aria-label="V-Distort Envelope"
                                    type="range"
                                    min={-100}
                                    max={100}
                                    value={primary.envelope.vDistort}
                                    onChange={(e) =>
                                      onApplyEnvelopeWarp(
                                        primary.envelope!.preset ?? 'arc',
                                        primary.envelope!.bend,
                                        primary.envelope!.hDistort,
                                        Number(e.target.value)
                                      )
                                    }
                                    className="w-full accent-[#FF9A00]"
                                  />
                                </div>
                              </div>
                            </div>
                          )}
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={onExpandEnvelope}
                              className="py-1 px-2 rounded bg-[#2F80ED] hover:bg-[#2563EB] text-[10px] text-white"
                            >
                              Expand Envelope
                            </button>
                            <button
                              type="button"
                              onClick={onReleaseEnvelope}
                              className="py-1 px-2 rounded bg-[#25272C] hover:bg-red-600/80 text-[10px] text-[#E5E7EB]"
                            >
                              Release
                            </button>
                          </div>
                        </div>
                      )}
                      </div>
                      )}
                    </div>
                  )}

                  {/* Gradient Mesh Node Editor Card */}
                  {primary && primary.type !== 'text' && primary.type !== 'image' && primary.type !== 'symbol' && (
                    <div className="pt-2 border-t border-[#32353D] space-y-2">
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => toggleSection('gradientMesh')}
                          className="text-[11px] font-medium text-[#F97316] hover:text-white flex items-center gap-1"
                        >
                          {collapsedSections.gradientMesh ? <ChevronRight className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          <Grid3X3 className="w-3 h-3" /> Gradient Mesh
                        </button>
                        {primary.gradientMesh && (
                          <span className="text-[10px] font-mono-num text-[#9CA3AF]">
                            {primary.gradientMesh.rows}×{primary.gradientMesh.cols}
                          </span>
                        )}
                      </div>
                      {!collapsedSections.gradientMesh && (
                      <>

                      {primary.gradientMesh ? (() => {
                        const gm = primary.gradientMesh;
                        const activeNode =
                          gm.nodes.find((n) => n.id === selectedMeshNodeId) ?? gm.nodes[0];
                        return (
                          <div className="p-2 rounded bg-[#141518] border border-[#F97316]/45 space-y-2">
                            <div
                              className="grid gap-1"
                              style={{ gridTemplateColumns: `repeat(${gm.cols}, minmax(0, 1fr))` }}
                            >
                              {gm.nodes.map((node) => (
                                <button
                                  key={node.id}
                                  type="button"
                                  aria-label={`Pilih Simpul ${node.id}`}
                                  onClick={() => onSelectMeshNode(node.id)}
                                  className={`h-5 rounded border transition-transform ${
                                    activeNode?.id === node.id
                                      ? 'border-white scale-105'
                                      : 'border-[#32353D]'
                                  }`}
                                  style={{ backgroundColor: node.color, opacity: node.opacity }}
                                />
                              ))}
                            </div>

                            {activeNode && (
                              <div className="space-y-1.5 pt-1 border-t border-[#32353D]">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] text-[#9CA3AF]">
                                    Simpul {activeNode.row + 1},{activeNode.col + 1}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <input
                                      aria-label={`Warna Simpul ${activeNode.color}`}
                                      type="color"
                                      value={activeNode.color}
                                      onChange={(e) =>
                                        onUpdateMeshNodeProp(primary.id, activeNode.id, {
                                          color: e.target.value.toUpperCase(),
                                        })
                                      }
                                      className="w-6 h-6 rounded border border-[#32353D] bg-[#1C1D21] p-0.5 cursor-pointer"
                                    />
                                    <span className="text-[10px] font-mono-num text-[#E5E7EB]">
                                      {activeNode.color}
                                    </span>
                                  </div>
                                </div>
                                <div>
                                  <label
                                    htmlFor="mesh-node-op"
                                    className="block text-[10px] text-[#9CA3AF]"
                                  >
                                    Opasitas Simpul ({Math.round(activeNode.opacity * 100)}%)
                                  </label>
                                  <input
                                    id="mesh-node-op"
                                    aria-label="Opasitas Simpul"
                                    type="range"
                                    min={0}
                                    max={100}
                                    value={Math.round(activeNode.opacity * 100)}
                                    onChange={(e) =>
                                      onUpdateMeshNodeProp(primary.id, activeNode.id, {
                                        opacity: Number(e.target.value) / 100,
                                      })
                                    }
                                    className="w-full accent-[#F97316]"
                                  />
                                </div>
                              </div>
                            )}

                            {onMutateGradientMesh && (
                              <div className="grid grid-cols-4 gap-1">
                                <button
                                  type="button"
                                  disabled={gm.rows >= 8}
                                  onClick={() => onMutateGradientMesh('addRow')}
                                  className="py-1 px-1 rounded bg-[#1C1D21] hover:bg-[#25272C] disabled:opacity-40 border border-[#32353D] text-[10px] text-[#E5E7EB]"
                                >
                                  +Baris
                                </button>
                                <button
                                  type="button"
                                  disabled={gm.rows <= 2}
                                  onClick={() => onMutateGradientMesh('removeRow')}
                                  className="py-1 px-1 rounded bg-[#1C1D21] hover:bg-[#25272C] disabled:opacity-40 border border-[#32353D] text-[10px] text-[#E5E7EB]"
                                >
                                  -Baris
                                </button>
                                <button
                                  type="button"
                                  disabled={gm.cols >= 8}
                                  onClick={() => onMutateGradientMesh('addCol')}
                                  className="py-1 px-1 rounded bg-[#1C1D21] hover:bg-[#25272C] disabled:opacity-40 border border-[#32353D] text-[10px] text-[#E5E7EB]"
                                >
                                  +Kolom
                                </button>
                                <button
                                  type="button"
                                  disabled={gm.cols <= 2}
                                  onClick={() => onMutateGradientMesh('removeCol')}
                                  className="py-1 px-1 rounded bg-[#1C1D21] hover:bg-[#25272C] disabled:opacity-40 border border-[#32353D] text-[10px] text-[#E5E7EB]"
                                >
                                  -Kolom
                                </button>
                              </div>
                            )}

                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                onClick={onExpandGradientMesh}
                                className="py-1 px-2 rounded bg-[#2F80ED] hover:bg-[#2563EB] text-[10px] text-white"
                              >
                                Expand Mesh
                              </button>
                              <button
                                type="button"
                                onClick={onClearGradientMesh}
                                className="py-1 px-2 rounded bg-[#25272C] hover:bg-red-600/80 text-[10px] text-[#E5E7EB]"
                              >
                                Hapus Mesh
                              </button>
                            </div>
                          </div>
                        );
                      })() : (
                        <button
                          type="button"
                          onClick={() => onCreateGradientMesh(3, 3)}
                          className="w-full py-1.5 px-2.5 rounded bg-[#25272C] hover:bg-[#32353D] border border-[#3B3F4A] text-[11px] text-[#E5E7EB]"
                        >
                          Buat Gradient Mesh (3×3)
                        </button>
                      )}
                      </>
                      )}
                    </div>
                  )}

                  {primary && primary.type !== 'path' && primary.type !== 'image' && primary.type !== 'symbol' && (
                    <button
                      type="button"
                      onClick={onConvertToPath}
                      className="w-full px-3 py-1.5 rounded bg-[#25272C] hover:bg-[#32353D] border border-[#3B3F4A] text-xs text-[#F3F4F6] flex items-center justify-center gap-1.5"
                    >
                      <Spline className="w-3.5 h-3.5 text-[#FF9A00]" />
                      Konversi ke Path Bezier
                    </button>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {tab === 'layers' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-xs font-semibold text-white">Layers</span>
              <div className="flex items-center gap-1">
                {onAiSuggestLayers && (
                  <button
                    type="button"
                    disabled={aiLayerLoading}
                    onClick={async () => {
                      setAiLayerLoading(true);
                      setAiLayerError(null);
                      try {
                        await onAiSuggestLayers();
                      } catch (err) {
                        setAiLayerError(
                          err instanceof Error ? err.message : 'Gagal menamai layer dengan AI.'
                        );
                      } finally {
                        setAiLayerLoading(false);
                      }
                    }}
                    title="Rapikan nama layer secara semantik dengan AI"
                    className="px-2 py-1 rounded bg-[#2F80ED]/20 hover:bg-[#2F80ED]/35 border border-[#2F80ED]/50 disabled:opacity-50 text-[10px] text-[#93C5FD] flex items-center gap-1"
                  >
                    {aiLayerLoading ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Sparkles className="w-3 h-3" />
                    )}
                    AI Nama
                  </button>
                )}
                <button
                  type="button"
                  onClick={onAddLayer}
                  className="px-2 py-1 rounded bg-[#25272C] hover:bg-[#32353D] text-xs text-[#F3F4F6] flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Layer Baru
                </button>
              </div>
            </div>

            {aiLayerError && (
              <div className="p-2 rounded bg-red-950/60 border border-red-700/70 text-[10px] text-red-200">
                {aiLayerError}
              </div>
            )}

            <div className="rounded-lg border border-[#32353D] bg-[#18191D] overflow-hidden divide-y divide-[#2A2D34]">
              {[...layers].reverse().map((layer) => {
                const depth = getLayerDepth(layers, layer.id);
                const parentLayer = layer.parentId ? layers.find((l) => l.id === layer.parentId) : undefined;
                if (parentLayer && parentLayer.expanded === false) return null;
                const layerObjs = objects.filter((o) => o.layerId === layer.id);
                const isActive = layer.id === activeLayerId;
                const hasSelectedInLayer = layerObjs.some((o) => selectedIds.includes(o.id));
                const isLayerExpanded = layer.expanded !== false;
                return (
                  <div key={layer.id} className={isActive ? 'bg-[#23252B]' : 'bg-[#18191D]'}>
                    <div className="flex items-stretch min-h-[30px] border-b border-[#25272C]">
                      {/* Left Column 1: Eye Visibility */}
                      <button
                        type="button"
                        aria-label={`Tampilkan/Sembunyikan ${layer.name}`}
                        title={layer.visible ? 'Sembunyikan Layer' : 'Tampilkan Layer'}
                        onClick={() => onToggleLayerVisible(layer.id)}
                        className="w-6 shrink-0 flex items-center justify-center border-r border-[#2A2D34] text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34] transition-colors"
                      >
                        {layer.visible ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5 opacity-45" />
                        )}
                      </button>

                      {/* Left Column 2: Padlock Lock */}
                      <button
                        type="button"
                        aria-label={`Kunci/Buka Kunci ${layer.name}`}
                        title={layer.locked ? 'Buka Kunci Layer' : 'Kunci Layer'}
                        onClick={() => onToggleLayerLock(layer.id)}
                        className="w-6 shrink-0 flex items-center justify-center border-r border-[#2A2D34] text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34] transition-colors"
                      >
                        {layer.locked ? (
                          <Lock className="w-3 h-3 text-[#FF9A00]" />
                        ) : (
                          <span className="w-2.5 h-2.5 rounded-[2px] border border-[#3E414B] opacity-40 hover:opacity-80" />
                        )}
                      </button>

                      {/* Layer Color Bar */}
                      <span
                        className="w-1 shrink-0"
                        style={{ backgroundColor: layer.color }}
                      />

                      {/* Layer Content */}
                      <div
                        style={depth > 0 ? { paddingLeft: `${Math.min(3, depth) * 12 + 4}px` } : { paddingLeft: '6px' }}
                        className="flex-1 min-w-0 pr-1.5 py-1 flex items-center justify-between gap-1"
                      >
                        {onToggleLayerExpanded ? (
                          <button
                            type="button"
                            aria-label={isLayerExpanded ? 'Tutup Sublayer' : 'Buka Sublayer'}
                            onClick={() => onToggleLayerExpanded(layer.id)}
                            className="p-0.5 rounded text-[#9CA3AF] hover:text-white shrink-0"
                          >
                            {isLayerExpanded ? (
                              <ChevronDown className="w-3 h-3" />
                            ) : (
                              <ChevronRight className="w-3 h-3" />
                            )}
                          </button>
                        ) : null}

                        {renamingLayerId === layer.id ? (
                          <input
                            aria-label="Nama Layer"
                            value={layerNameDraft}
                            onChange={(e) => setLayerNameDraft(e.target.value)}
                            onBlur={() => {
                              if (layerNameDraft.trim()) onRenameLayer(layer.id, layerNameDraft.trim());
                              setRenamingLayerId(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                if (layerNameDraft.trim()) onRenameLayer(layer.id, layerNameDraft.trim());
                                setRenamingLayerId(null);
                              }
                              if (e.key === 'Escape') setRenamingLayerId(null);
                            }}
                            autoFocus
                            className="bg-[#141518] border border-[#2F80ED] rounded px-1.5 py-0.5 text-xs text-white flex-1 min-w-0"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => onSetActiveLayer(layer.id)}
                            onDoubleClick={() => {
                              setRenamingLayerId(layer.id);
                              setLayerNameDraft(layer.name);
                            }}
                            title="Klik untuk aktifkan · Klik ganda untuk ganti nama"
                            className="flex items-center gap-1.5 min-w-0 flex-1 text-left"
                          >
                            <span className={`text-xs truncate ${isActive ? 'font-semibold text-white' : 'font-medium text-[#E5E7EB]'}`}>
                              {layer.name}
                            </span>
                            <span className="text-[10px] font-mono-num text-[#9CA3AF]">
                              ({layerObjs.length})
                            </span>
                          </button>
                        )}

                        {/* Right Side: Target Circle + Selection Square */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            title={`Target semua objek di ${layer.name}`}
                            aria-label={`Target semua objek di ${layer.name}`}
                            onClick={() => {
                              onSetActiveLayer(layer.id);
                              const selectable = layerObjs.filter((o) => !o.locked && o.visible).map((o) => o.id);
                              onSelectIds(selectable);
                            }}
                            className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors ${
                              hasSelectedInLayer
                                ? 'border-[#60A5FA] text-[#60A5FA]'
                                : 'border-[#4B5563] text-[#6B7280] hover:border-[#9CA3AF]'
                            }`}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-current" />
                          </button>
                          <span
                            className="w-2 h-2 rounded-[1px] shrink-0 transition-opacity"
                            style={{
                              backgroundColor: hasSelectedInLayer ? layer.color : 'transparent',
                              border: hasSelectedInLayer ? 'none' : '1px solid #32353D',
                            }}
                            title={hasSelectedInLayer ? 'Objek di layer ini terseleksi' : undefined}
                          />
                        </div>
                      </div>
                    </div>

                    {isLayerExpanded && layerObjs.length > 0 && (
                      <div className="bg-[#141518]/75 divide-y divide-[#202228]">
                        {[...layerObjs].reverse().map((obj) => {
                          const isSel = selectedIds.includes(obj.id);
                          const groupChain = getGroupAncestors(groups, obj.groupId);
                          const groupLabel =
                            groupChain.length > 0
                              ? `${groupChain.map((g) => g.name).join(' › ')} · `
                              : obj.groupId
                              ? 'Grup · '
                              : '';
                          return (
                            <div
                              key={obj.id}
                              className={`flex items-stretch min-h-[26px] transition-colors ${
                                isSel
                                  ? 'bg-[#2F80ED]/20 text-white font-medium'
                                  : 'text-[#9CA3AF] hover:bg-[#23252B] hover:text-white'
                              }`}
                            >
                              {/* Object Eye Column */}
                              <button
                                type="button"
                                aria-label={`Tampilkan/Sembunyikan objek ${obj.name}`}
                                onClick={() =>
                                  onUpdateObjects(
                                    objects.map((o) =>
                                      o.id === obj.id ? { ...o, visible: !o.visible } : o
                                    )
                                  )
                                }
                                className="w-6 shrink-0 flex items-center justify-center border-r border-[#25272C] hover:bg-[#2A2D34]"
                              >
                                {obj.visible ? (
                                  <Eye className="w-3 h-3 opacity-70" />
                                ) : (
                                  <EyeOff className="w-3 h-3 text-amber-400" />
                                )}
                              </button>

                              {/* Object Lock Column */}
                              <button
                                type="button"
                                aria-label={`Kunci/Buka kunci objek ${obj.name}`}
                                onClick={() =>
                                  onUpdateObjects(
                                    objects.map((o) =>
                                      o.id === obj.id ? { ...o, locked: !o.locked } : o
                                    )
                                  )
                                }
                                className="w-6 shrink-0 flex items-center justify-center border-r border-[#25272C] hover:bg-[#2A2D34]"
                              >
                                {obj.locked ? (
                                  <Lock className="w-3 h-3 text-[#FF9A00]" />
                                ) : (
                                  <span className="w-2 h-2 rounded-[1px] border border-[#32353D] opacity-30 hover:opacity-75" />
                                )}
                              </button>

                              {/* Layer Color Bar (subtle) */}
                              <span
                                className="w-1 shrink-0 opacity-45"
                                style={{ backgroundColor: layer.color }}
                              />

                              <div
                                style={{
                                  paddingLeft: `${(Math.min(3, depth) + Math.min(2, groupChain.length)) * 10 + 14}px`,
                                }}
                                className="flex-1 min-w-0 pr-1.5 py-0.5 flex items-center justify-between gap-1.5"
                              >
                                <button
                                  type="button"
                                  onClick={() => onSelectIds([obj.id])}
                                  className="flex-1 min-w-0 text-left text-[11px] truncate flex items-center gap-1.5"
                                >
                                  <span
                                    className="w-2.5 h-2.5 rounded-[2px] border border-[#4B5563] shrink-0"
                                    style={{ backgroundColor: obj.fill ?? 'transparent' }}
                                  />
                                  <span className="truncate">
                                    {obj.isClipMask
                                      ? 'Mask · '
                                      : obj.clipGroupId
                                      ? 'Clip · '
                                      : groupLabel}
                                    {obj.name}
                                  </span>
                                </button>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    aria-label={`Target ${obj.name}`}
                                    onClick={() => onSelectIds([obj.id])}
                                    className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                                      isSel
                                        ? 'border-[#60A5FA] text-[#60A5FA]'
                                        : 'border-[#4B5563] text-[#6B7280] hover:border-[#9CA3AF]'
                                    }`}
                                  >
                                    <span className="w-1 h-1 rounded-full bg-current" />
                                  </button>
                                  <span
                                    className="w-2 h-2 rounded-[1px] shrink-0"
                                    style={{
                                      backgroundColor: isSel ? layer.color : 'transparent',
                                    }}
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Illustrator Bottom Layers Action Bar */}
            <div className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-[#141518] border border-[#32353D]">
              <span className="text-[10px] text-[#9CA3AF] font-mono-num">
                {layers.length} layer · {objects.length} objek
              </span>
              <div className="flex items-center gap-1">
                {onAddSublayer && getLayerDepth(layers, activeLayerId) < 3 && (
                  <button
                    type="button"
                    title="Create New Sublayer"
                    aria-label="Tambah Sublayer ke layer aktif"
                    onClick={() => onAddSublayer(activeLayerId)}
                    className="px-2 py-1 rounded bg-[#23252B] hover:bg-[#32353D] text-[10px] text-[#D1D5DB] hover:text-white flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Sublayer
                  </button>
                )}
                <button
                  type="button"
                  title="Create New Layer"
                  aria-label="Buat Layer Baru"
                  onClick={onAddLayer}
                  className="p-1.5 rounded bg-[#23252B] hover:bg-[#32353D] text-[#D1D5DB] hover:text-white"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={layers.length <= 1}
                  title="Delete Active Layer"
                  aria-label="Hapus Layer Aktif"
                  onClick={() => onDeleteLayer(activeLayerId)}
                  className="p-1.5 rounded bg-[#23252B] hover:bg-red-600/80 disabled:opacity-35 text-[#D1D5DB] hover:text-white"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Collapsible Named History Panel */}
            {historyEntries.length > 0 && (
              <div className="pt-2 border-t border-[#32353D]">
                <button
                  type="button"
                  onClick={() => setHistoryExpanded((v) => !v)}
                  className="w-full flex items-center justify-between text-[11px] font-semibold text-[#D1D5DB] hover:text-white py-1"
                >
                  <span className="flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-[#60A5FA]" />
                    Riwayat Undo/Redo ({historyIndex + 1}/{historyEntries.length})
                  </span>
                  {historyExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </button>
                {historyExpanded && (
                  <div className="mt-1.5 max-h-40 overflow-y-auto space-y-1 bg-[#141518] border border-[#32353D] rounded-lg p-1.5">
                    {historyEntries.map((entry, idx) => {
                      const isCurrent = idx === historyIndex;
                      const isFuture = idx > historyIndex;
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => onJumpToHistory?.(idx)}
                          className={`w-full px-2 py-1 rounded text-left text-[11px] flex items-center justify-between gap-2 transition-colors ${
                            isCurrent
                              ? 'bg-[#2F80ED]/25 border border-[#2F80ED]/60 text-white font-medium'
                              : isFuture
                              ? 'text-[#6B7280] hover:bg-[#23252B] hover:text-[#D1D5DB]'
                              : 'text-[#D1D5DB] hover:bg-[#23252B]'
                          }`}
                        >
                          <span className="truncate">
                            {idx + 1}. {entry.label}
                          </span>
                          <span className="text-[9px] font-mono-num opacity-70 shrink-0">
                            {new Date(entry.timestamp).toLocaleTimeString('id-ID', {
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                            })}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Navigator Minimap */}
            <div className="pt-2 border-t border-[#32353D] space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#D1D5DB]">
                <span className="flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 text-[#FF9A00]" />
                  Navigator Kanvas
                </span>
                <span className="font-mono-num text-[10px] text-[#60A5FA]">
                  {Math.round(zoom * 100)}%
                </span>
              </div>
              {(() => {
                const abX = activeAbItem?.x ?? 0;
                const abY = activeAbItem?.y ?? 0;
                const abW = Math.max(100, activeAbItem?.width ?? artboard.width);
                const abH = Math.max(100, activeAbItem?.height ?? artboard.height);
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
                  <svg
                    role="img"
                    aria-label="Navigator Minimap Kanvas"
                    viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
                    onClick={(e) => {
                      if (!onPanChange) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      const rx = (e.clientX - rect.left) / Math.max(1, rect.width);
                      const ry = (e.clientY - rect.top) / Math.max(1, rect.height);
                      const worldX = vbX + rx * vbW;
                      const worldY = vbY + ry * vbH;
                      onPanChange({
                        x: Math.round(estViewW / 2 - worldX * zoom),
                        y: Math.round(estViewH / 2 - worldY * zoom),
                      });
                    }}
                    className="w-full h-28 rounded-lg bg-[#141518] border border-[#32353D] cursor-crosshair"
                  >
                    <rect
                      x={abX}
                      y={abY}
                      width={abW}
                      height={abH}
                      fill={artboard.background || '#FFFFFF'}
                      stroke="#64748B"
                      strokeWidth={Math.max(1, vbW / 180)}
                    />
                    {objects
                      .filter((o) => o.visible)
                      .slice(0, 120)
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
                            stroke={o.stroke ?? 'none'}
                            strokeWidth={Math.max(0.5, vbW / 320)}
                          />
                        );
                      })}
                    <rect
                      x={viewWorldX}
                      y={viewWorldY}
                      width={viewWorldW}
                      height={viewWorldH}
                      fill="rgba(47, 128, 237, 0.08)"
                      stroke="#EF4444"
                      strokeWidth={Math.max(2, vbW / 110)}
                    />
                  </svg>
                );
              })()}
              {onZoomChange && (
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono-num text-[#9CA3AF]">5%</span>
                  <input
                    aria-label="Zoom Slider Navigator"
                    type="range"
                    min={0.05}
                    max={64}
                    step={0.05}
                    value={Math.min(64, Math.max(0.05, zoom))}
                    onChange={(e) => onZoomChange(Number(e.target.value))}
                    className="flex-1 accent-[#2F80ED]"
                  />
                  <span className="text-[10px] font-mono-num text-[#9CA3AF]">6400%</span>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'swatches' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-1.5">
              <div className="text-xs text-[#9CA3AF]">
                Target:{' '}
                <span className="text-white font-medium">
                  {activeColorTarget === 'fill' ? 'Fill (Isi)' : 'Stroke (Garis)'}
                </span>
              </div>
              <div className="flex items-center gap-1">
                {onOpenPrintSetup && (
                  <button
                    type="button"
                    onClick={() => onOpenPrintSetup('color')}
                    className="px-2 py-1 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#60A5FA] flex items-center gap-1"
                  >
                    <Printer className="w-3 h-3" /> ICC &amp; Cetak
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const candidate =
                      activeColorTarget === 'fill'
                        ? refObj?.fill ?? activeFill
                        : refObj?.stroke ?? activeStroke;
                    if (!candidate || !onAddColorSwatch) return;
                    const hex = normalizeHex(candidate);
                    onAddColorSwatch({
                      id: uid('sw_gl'),
                      name: `Global ${hex}`,
                      hex,
                      cmyk: hexToCmykIcc(hex, printSettings.iccProfileId, printSettings.renderingIntent, customIccProfiles),
                      type: 'global',
                    });
                  }}
                  className="px-2 py-1 rounded bg-[#2F80ED] hover:bg-[#2563EB] text-[10px] text-white flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Global
                </button>
              </div>
            </div>

            {/* Color Harmony Generator */}
            {(() => {
              const baseHex = normalizeHex(
                (activeColorTarget === 'fill' ? refObj?.fill ?? activeFill : refObj?.stroke ?? activeStroke) ??
                  '#000000'
              );
              const harmonyColors = generateColorHarmony(baseHex, harmonyMode);
              return (
                <div className="bg-[#141518] border border-[#32353D] rounded-lg p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[#E5E7EB]">Color Harmony</span>
                    <select
                      aria-label="Mode Harmoni Warna"
                      value={harmonyMode}
                      onChange={(e) => setHarmonyMode(e.target.value as HarmonyMode)}
                      className="bg-[#1C1D21] border border-[#32353D] rounded px-1.5 py-0.5 text-[10px] text-[#E5E7EB]"
                    >
                      <option value="triadic">Triadic</option>
                      <option value="complementary">Complementary</option>
                      <option value="analogous">Analogous</option>
                      <option value="split">Split-Comp</option>
                      <option value="tetradic">Tetradic</option>
                      <option value="monochromatic">Monochromatic</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {harmonyColors.map((hx, idx) => (
                      <button
                        key={`${hx}_${idx}`}
                        type="button"
                        aria-label={`Harmoni ${hx}`}
                        title={`${hx} · Klik untuk terapkan`}
                        onClick={() => onApplySwatch(hx)}
                        className="h-7 rounded border border-[#32353D] hover:scale-105 transition-transform"
                        style={{ backgroundColor: hx }}
                      />
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* Global Colors (Live-Linked Swatches) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[#D1D5DB]">Global Swatches (Live Sync)</span>
                <span className="text-[9px] text-[#9CA3AF]">Edit 1 = Ubah Semua</span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {docSwatches
                  .filter((s) => s.type === 'global' || s.type === 'process')
                  .map((sw) => (
                    <div key={sw.id} className="relative group">
                      <button
                        type="button"
                        aria-label={`Terapkan swatch ${sw.name}`}
                        title={`${sw.name} (${sw.hex}) · CMYK ${sw.cmyk.join('/')}`}
                        onClick={() =>
                          onApplyColorSwatch ? onApplyColorSwatch(sw) : onApplySwatch(sw.hex)
                        }
                        className="w-full h-8 rounded border border-[#32353D] hover:scale-105 transition-transform relative overflow-hidden"
                        style={{ backgroundColor: sw.hex }}
                      >
                        {sw.type === 'global' && (
                          <span
                            className="absolute bottom-0 right-0 w-0 h-0 border-l-[9px] border-l-transparent border-b-[9px] border-b-white/95"
                            title="Global Color"
                          />
                        )}
                      </button>
                      {sw.type === 'global' && onUpdateColorSwatch && (
                        <button
                          type="button"
                          aria-label={`Edit global swatch ${sw.name}`}
                          onClick={() => {
                            setEditingSwatchId(editingSwatchId === sw.id ? null : sw.id);
                            setEditingSwatchHex(sw.hex);
                            setEditingSwatchName(sw.name);
                          }}
                          className="absolute top-0.5 right-0.5 p-0.5 rounded bg-black/65 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Pencil className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </div>
                  ))}
              </div>
            </div>

            {/* Inline Global/Spot Swatch Editor */}
            {editingSwatchId &&
              onUpdateColorSwatch &&
              (() => {
                const targetSw = docSwatches.find((s) => s.id === editingSwatchId);
                if (!targetSw) return null;
                return (
                  <div className="bg-[#141518] border border-[#2F80ED] rounded-lg p-2.5 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-medium text-white">
                      <span>Edit {targetSw.type === 'spot' ? 'Spot' : 'Global'} Swatch</span>
                      <button
                        type="button"
                        onClick={() => setEditingSwatchId(null)}
                        className="text-[10px] text-[#9CA3AF] hover:text-white"
                      >
                        Tutup
                      </button>
                    </div>
                    <input
                      aria-label="Nama Swatch"
                      value={editingSwatchName}
                      onChange={(e) => setEditingSwatchName(e.target.value)}
                      className="w-full bg-[#1C1D21] border border-[#32353D] rounded px-2 py-1 text-[11px] text-white"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        aria-label="Warna Edit Swatch"
                        type="color"
                        value={editingSwatchHex}
                        onChange={(e) => {
                          const nextHex = e.target.value.toUpperCase();
                          setEditingSwatchHex(nextHex);
                          onUpdateColorSwatch({
                            ...targetSw,
                            name: editingSwatchName.trim() || targetSw.name,
                            hex: nextHex,
                            cmyk: hexToCmykIcc(
                              nextHex,
                              printSettings.iccProfileId,
                              printSettings.renderingIntent,
                              customIccProfiles
                            ),
                          });
                        }}
                        className="w-8 h-7 rounded border border-[#32353D] bg-[#1C1D21] p-0.5 cursor-pointer"
                      />
                      <span className="text-[11px] font-mono-num text-[#D1D5DB] flex-1">
                        {editingSwatchHex}
                      </span>
                      {onDeleteColorSwatch && (
                        <button
                          type="button"
                          aria-label={`Hapus swatch ${targetSw.name}`}
                          onClick={() => {
                            onDeleteColorSwatch(targetSw.id);
                            setEditingSwatchId(null);
                          }}
                          className="px-2 py-1 rounded bg-red-600/80 text-[10px] text-white"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}

            {/* Spot Colors Library */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[#D1D5DB]">Spot Colors (Prepress Ink)</span>
              </div>
              <div className="space-y-1">
                {docSwatches
                  .filter((s) => s.type === 'spot')
                  .map((sp) => (
                    <div
                      key={sp.id}
                      className="flex items-center justify-between gap-2 bg-[#141518] border border-[#32353D] rounded px-2 py-1"
                    >
                      <button
                        type="button"
                        aria-label={`Terapkan spot ${sp.name}`}
                        onClick={() =>
                          onApplyColorSwatch ? onApplyColorSwatch(sp) : onApplySwatch(sp.hex)
                        }
                        className="flex items-center gap-2 min-w-0 flex-1 text-left"
                      >
                        <span
                          className="w-4 h-4 rounded-xs border border-white/25 shrink-0 relative"
                          style={{ backgroundColor: sp.hex }}
                        >
                          <span className="absolute bottom-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-white" />
                        </span>
                        <span className="text-[11px] text-[#E5E7EB] truncate">{sp.name}</span>
                      </button>
                      <span className="text-[9px] font-mono-num text-[#9CA3AF] shrink-0">
                        {sp.cmyk.join('/')}
                      </span>
                      {onUpdateColorSwatch && (
                        <button
                          type="button"
                          aria-label={`Edit spot ${sp.name}`}
                          onClick={() => {
                            setEditingSwatchId(editingSwatchId === sp.id ? null : sp.id);
                            setEditingSwatchHex(sp.hex);
                            setEditingSwatchName(sp.name);
                          }}
                          className="p-0.5 text-[#9CA3AF] hover:text-white"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
              </div>
              {onAddColorSwatch && (
                <div className="flex items-center gap-1 pt-0.5">
                  <input
                    aria-label="Nama Spot Color Baru"
                    placeholder="Nama Spot baru..."
                    value={newSpotName}
                    onChange={(e) => setNewSpotName(e.target.value)}
                    className="flex-1 min-w-0 bg-[#141518] border border-[#32353D] rounded px-2 py-1 text-[10px] text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const candidate =
                        normalizeHex(
                          (activeColorTarget === 'fill'
                            ? refObj?.fill ?? activeFill
                            : refObj?.stroke ?? activeStroke) ?? '#EC008C'
                        );
                      const label = newSpotName.trim() || `Spot ${candidate}`;
                      onAddColorSwatch({
                        id: uid('sw_spot'),
                        name: label,
                        hex: candidate,
                        cmyk: hexToCmykIcc(
                          candidate,
                          printSettings.iccProfileId,
                          printSettings.renderingIntent,
                          customIccProfiles
                        ),
                        type: 'spot',
                        spotGroup: 'Custom Spot',
                      });
                      setNewSpotName('');
                    }}
                    className="px-2 py-1 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB] shrink-0"
                  >
                    + Spot
                  </button>
                </div>
              )}
            </div>

            {/* Import / Export Palette (.ASE / .JSON) */}
            <div className="bg-[#141518] border border-[#32353D] rounded-lg p-2 space-y-1.5">
              <div className="text-[10px] font-medium text-[#9CA3AF]">
                Impor &amp; Ekspor Palet (.ASE / .JSON)
              </div>
              <input
                ref={paletteFileRef}
                type="file"
                accept=".ase,.json"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file || !onImportPaletteSwatches) return;
                  try {
                    const bytes = new Uint8Array(await file.arrayBuffer());
                    const parsed = parsePaletteFile(bytes, file.name);
                    if (parsed.length > 0) onImportPaletteSwatches(parsed);
                  } catch {
                    // Invalid palette ignored gracefully
                  }
                  e.target.value = '';
                }}
              />
              <div className="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  onClick={() => paletteFileRef.current?.click()}
                  className="py-1 px-1.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB] flex items-center justify-center gap-1"
                >
                  <Upload className="w-3 h-3" /> Impor
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const bytes = exportSwatchesToAse(docSwatches);
                    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/octet-stream' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'vektorai-palette.ase';
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="py-1 px-1.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB] flex items-center justify-center gap-1"
                >
                  <Download className="w-3 h-3" /> .ASE
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const json = JSON.stringify(docSwatches, null, 2);
                    const blob = new Blob([json], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'vektorai-palette.json';
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="py-1 px-1.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB] flex items-center justify-center gap-1"
                >
                  <Download className="w-3 h-3" /> .JSON
                </button>
              </div>
            </div>

            {/* Gradient Presets */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-[#D1D5DB]">Preset Gradien</div>
              <div className="grid grid-cols-5 gap-1.5">
                {GRADIENT_PRESETS.map((gp) => {
                  const cssGrad =
                    gp.gradient.type === 'radial'
                      ? `radial-gradient(circle, ${gp.gradient.stops.map((s) => `${s.color} ${s.offset}%`).join(', ')})`
                      : `linear-gradient(${gp.gradient.angle}deg, ${gp.gradient.stops.map((s) => `${s.color} ${s.offset}%`).join(', ')})`;
                  return (
                    <button
                      key={gp.name}
                      type="button"
                      aria-label={`Gradien ${gp.name}`}
                      title={`Terapkan Gradien ${gp.name}`}
                      onClick={() => onApplyGradientPreset(gp.gradient)}
                      className="h-8 rounded border border-[#32353D] hover:scale-105 transition-transform"
                      style={{ background: cssGrad }}
                    />
                  );
                })}
              </div>
            </div>

            {SWATCH_GROUPS.map((group) => (
              <div key={group.name} className="space-y-1.5">
                <div className="text-[11px] font-medium text-[#D1D5DB]">{group.name}</div>
                <div className="grid grid-cols-4 gap-2">
                  {group.colors.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Terapkan warna ${hex}`}
                      title={hex}
                      onClick={() => onApplySwatch(hex)}
                      className="h-8 rounded border border-[#32353D] hover:scale-105 transition-transform"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'assets' && (
          <div className="space-y-5">
            {/* 1. Simbol & Symbol Sprayer */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#FACC15]" /> Pustaka Simbol ({docSymbols.length})
                </span>
                <button
                  type="button"
                  disabled={selectedObjs.length === 0}
                  onClick={() => onCreateSymbolFromSelection?.()}
                  className="px-2 py-0.5 rounded bg-[#2F80ED] hover:bg-[#2563EB] disabled:opacity-40 text-[10px] text-white"
                >
                  + Buat Simbol
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {docSymbols.map((sym) => {
                  const isAct = sym.id === activeSymbolId;
                  return (
                    <div
                      key={sym.id}
                      className={`rounded-lg border p-1.5 flex flex-col items-center gap-1 transition-colors ${
                        isAct ? 'border-[#FACC15] bg-[#23252B]' : 'border-[#32353D] bg-[#141518]'
                      }`}
                    >
                      <button
                        type="button"
                        aria-label={`Pilih simbol ${sym.name}`}
                        title={`${sym.name} (${sym.category}) — Klik untuk pilih/tempatkan`}
                        onClick={() => onSelectActiveSymbol?.(sym.id)}
                        onDoubleClick={() => onPlaceSymbolOnCanvas?.(sym.id)}
                        className="w-full h-11 rounded bg-white/95 flex items-center justify-center p-1 overflow-hidden"
                      >
                        <svg viewBox={`0 0 ${sym.viewBoxWidth} ${sym.viewBoxHeight}`} className="w-9 h-9">
                          {sym.items.map((it) => {
                            if (it.type === 'rect') {
                              return (
                                <rect
                                  key={it.id}
                                  x={it.x}
                                  y={it.y}
                                  width={it.width}
                                  height={it.height}
                                  rx={it.rx}
                                  fill={it.fill ?? 'none'}
                                  stroke={it.stroke ?? 'none'}
                                  strokeWidth={it.strokeWidth}
                                />
                              );
                            }
                            if (it.type === 'ellipse') {
                              return (
                                <ellipse
                                  key={it.id}
                                  cx={it.cx}
                                  cy={it.cy}
                                  rx={it.rx}
                                  ry={it.ry}
                                  fill={it.fill ?? 'none'}
                                  stroke={it.stroke ?? 'none'}
                                  strokeWidth={it.strokeWidth}
                                />
                              );
                            }
                            if (it.type === 'polygon') {
                              return (
                                <circle
                                  key={it.id}
                                  cx={it.cx}
                                  cy={it.cy}
                                  r={it.radius * 0.85}
                                  fill={it.fill ?? 'none'}
                                  stroke={it.stroke ?? 'none'}
                                  strokeWidth={it.strokeWidth}
                                />
                              );
                            }
                            if (it.type === 'path') {
                              return (
                                <path
                                  key={it.id}
                                  d={pathToSvgD(it)}
                                  fill={it.fill ?? 'none'}
                                  stroke={it.stroke ?? 'none'}
                                  strokeWidth={it.strokeWidth}
                                  strokeLinecap="round"
                                />
                              );
                            }
                            return null;
                          })}
                        </svg>
                      </button>
                      <span className="text-[9px] text-[#E5E7EB] truncate w-full text-center">
                        {sym.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectActiveSymbol?.(sym.id);
                          onPlaceSymbolOnCanvas?.(sym.id);
                        }}
                        className="w-full py-0.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[9px] text-[#93C5FD]"
                      >
                        Tempatkan
                      </button>
                    </div>
                  );
                })}
              </div>

              {selectedObjs.some((o) => o.type === 'symbol') && (
                <button
                  type="button"
                  onClick={() => onBreakSymbolLink?.()}
                  className="w-full py-1.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB] flex items-center justify-center gap-1"
                >
                  <Unlink className="w-3 h-3 text-[#FF9A00]" /> Putus Tautan Symbol Terpilih
                </button>
              )}
            </div>

            {/* 2. Gaya Grafis (Graphic Styles) */}
            <div className="pt-3 border-t border-[#32353D] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">Gaya Grafis ({docGraphicStyles.length})</span>
                <span className="text-[9px] text-[#9CA3AF]">1-Klik Terapkan</span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {docGraphicStyles.map((gs) => {
                  const bgStyle = gs.gradient
                    ? gs.gradient.type === 'radial'
                      ? `radial-gradient(circle, ${gs.gradient.stops.map((s) => `${s.color} ${s.offset}%`).join(', ')})`
                      : `linear-gradient(${gs.gradient.angle}deg, ${gs.gradient.stops.map((s) => `${s.color} ${s.offset}%`).join(', ')})`
                    : gs.fill ?? 'transparent';
                  return (
                    <button
                      key={gs.id}
                      type="button"
                      aria-label={`Terapkan Gaya ${gs.name}`}
                      onClick={() => onApplyGraphicStyle?.(gs)}
                      className="p-1.5 rounded-lg border border-[#32353D] bg-[#141518] hover:border-[#2F80ED] flex flex-col items-center gap-1 transition-colors"
                    >
                      <div
                        className="w-9 h-9 rounded-md"
                        style={{
                          background: bgStyle,
                          border: gs.stroke ? `${Math.min(4, Math.max(1, gs.strokeWidth))}px solid ${gs.stroke}` : '1px dashed #4B5563',
                          opacity: gs.opacity,
                        }}
                      />
                      <span className="text-[9px] text-[#D1D5DB] truncate w-full text-center">
                        {gs.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  aria-label="Nama Gaya Grafis Baru"
                  type="text"
                  placeholder="Nama gaya baru..."
                  value={newStyleName}
                  onChange={(e) => setNewStyleName(e.target.value)}
                  className="flex-1 min-w-0 bg-[#141518] border border-[#32353D] rounded px-2 py-1 text-[10px] text-white"
                />
                <button
                  type="button"
                  disabled={selectedObjs.length === 0}
                  onClick={() => {
                    onSaveGraphicStyleFromSelection?.(newStyleName);
                    setNewStyleName('');
                  }}
                  className="px-2 py-1 rounded bg-[#25272C] hover:bg-[#32353D] disabled:opacity-40 text-[10px] text-white shrink-0"
                >
                  Simpan Gaya
                </button>
              </div>
            </div>

            {/* 3. Pola Seamless (Pattern Swatches & Pattern Maker) */}
            <div className="pt-3 border-t border-[#32353D] space-y-2">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold text-white">Pola Seamless ({docPatterns.length})</span>
                <button
                  type="button"
                  disabled={selectedObjs.length === 0}
                  onClick={() => onOpenPatternMaker?.()}
                  className="px-2 py-0.5 rounded bg-[#25272C] hover:bg-[#32353D] disabled:opacity-40 text-[10px] text-[#FF9A00]"
                >
                  Pattern Maker...
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {docPatterns.map((pat) => (
                  <button
                    key={pat.id}
                    type="button"
                    aria-label={`Terapkan Pola ${pat.name}`}
                    onClick={() => onApplyPatternFill?.(pat.id)}
                    className={`p-1.5 rounded-lg border text-left transition-colors ${
                      refObj?.patternId === pat.id
                        ? 'border-[#2F80ED] bg-[#23252B]'
                        : 'border-[#32353D] bg-[#141518] hover:border-[#60A5FA]'
                    }`}
                  >
                    <div className="h-10 rounded bg-white overflow-hidden border border-[#2A2D34] mb-1">
                      <svg viewBox="0 0 120 44" className="w-full h-full">
                        <defs>
                          <pattern
                            id={`insp_pat_${pat.id}`}
                            patternUnits="userSpaceOnUse"
                            width={pat.tileWidth}
                            height={pat.tileHeight}
                          >
                            {pat.background && (
                              <rect x={0} y={0} width={pat.tileWidth} height={pat.tileHeight} fill={pat.background} />
                            )}
                            {pat.items.map((it) => {
                              if (it.type === 'rect') {
                                return (
                                  <rect
                                    key={it.id}
                                    x={it.x}
                                    y={it.y}
                                    width={it.width}
                                    height={it.height}
                                    fill={it.fill ?? 'none'}
                                    stroke={it.stroke ?? 'none'}
                                    strokeWidth={it.strokeWidth}
                                  />
                                );
                              }
                              if (it.type === 'ellipse') {
                                return (
                                  <ellipse
                                    key={it.id}
                                    cx={it.cx}
                                    cy={it.cy}
                                    rx={it.rx}
                                    ry={it.ry}
                                    fill={it.fill ?? 'none'}
                                    stroke={it.stroke ?? 'none'}
                                    strokeWidth={it.strokeWidth}
                                  />
                                );
                              }
                              if (it.type === 'path') {
                                return (
                                  <path
                                    key={it.id}
                                    d={pathToSvgD(it)}
                                    fill={it.fill ?? 'none'}
                                    stroke={it.stroke ?? 'none'}
                                    strokeWidth={it.strokeWidth}
                                  />
                                );
                              }
                              return null;
                            })}
                          </pattern>
                        </defs>
                        <rect x={0} y={0} width={120} height={44} fill={`url(#insp_pat_${pat.id})`} />
                      </svg>
                    </div>
                    <div className="text-[10px] text-[#E5E7EB] truncate">{pat.name}</div>
                  </button>
                ))}
              </div>

              {refObj?.patternId && (
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onApplyPatternFill?.(null)}
                    className="py-1 px-2 rounded bg-[#25272C] hover:bg-red-600/80 text-[10px] text-[#E5E7EB]"
                  >
                    Hapus Fill Pola
                  </button>
                  <button
                    type="button"
                    onClick={() => onExpandPatternFill?.()}
                    className="py-1 px-2 rounded bg-[#2F80ED] hover:bg-[#2563EB] text-[10px] text-white"
                  >
                    Expand ke Objek
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
