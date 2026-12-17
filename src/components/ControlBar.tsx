import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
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
  ChevronDown,
  CornerUpRight,
  Expand,
  Eye,
  GitCommitHorizontal,
  GripVertical,
  Group,
  Italic,
  Link2,
  Magnet,
  Plus,
  Settings,
  SlidersHorizontal,
  Spline,
  Trash2,
  Type,
  Ungroup,
  Unlink,
  X,
} from 'lucide-react';
import {
  AlignMode,
  ArrowheadType,
  ColorSwatch,
  FontEntry,
  StrokeAlign,
  ToolId,
  VectorDocument,
  VectorObject,
} from '../vector/types';
import type { StrokeUpdatePatch } from '../vector/windowPanels';
import { IMAGE_TRACE_PRESETS, ImageTracePreset } from '../vector/imageTrace';
import { getMultiBounds, round2 } from '../vector/geometry';
import {
  REFERENCE_POINT_FACTORS,
  ReferencePoint9,
  computeBoundsFromReferenceEdit,
  describeSelectionExpandability,
  getReferencePointCoords,
} from '../vector/illustratorTools';
import {
  formatDocumentTabTitle,
  getSelectionTypeLabel,
  scaleProportionalDimensions,
} from '../vector/precisionTools';
import {
  DEFAULT_FONT_LIBRARY,
  FONT_WEIGHT_OPTIONS,
  LocalFontStatus,
  TextCharacterPatch,
  isTypeTool,
} from '../vector/typography';
import { DEFAULT_SWATCHES } from '../vector/colorManagement';
import { FontFamilyPicker, FontSizeCombo } from './FontFamilyPicker';

interface ControlBarProps {
  documents: VectorDocument[];
  activeDocId: string;
  onSelectDoc: (id: string) => void;
  onCloseDoc: (id: string) => void;
  onNewDoc: () => void;
  onReorderDocs?: (fromId: string, toId: string) => void;
  onCopySelectionToDoc?: (targetDocId: string) => void;
  activeTool: ToolId;
  selectedObjects: VectorObject[];
  selectedAnchor?: { objectId: string; pointIdx: number } | null;
  selectedAnchors?: Array<{ objectId: string; pointIdx: number }>;
  onConvertSelectedAnchors?: (smooth: boolean) => void;
  onDeleteSelectedAnchors?: () => void;
  onJoinSelectedPaths?: () => void;
  onRoundSelectedAnchors?: (radius: number) => void;
  activeFill: string | null;
  activeStroke: string | null;
  activeStrokeWidth: number;
  swatches?: ColorSwatch[];
  onChangeFill: (hex: string | null) => void;
  onChangeStroke: (hex: string | null) => void;
  onChangeStrokeWidth: (w: number) => void;
  onChangeStrokeDash: (dash: 'solid' | 'dashed' | 'dotted') => void;
  onChangeStrokeProps?: (patch: StrokeUpdatePatch) => void;
  onApplyWidthProfile?: (profileId: string) => void;
  onChangeOpacity: (op: number) => void;
  onUpdateSelectedBounds?: (patch: { x?: number; y?: number; width?: number; height?: number }) => void;
  onChangeRotation?: (deg: number) => void;
  onAlignSelected?: (mode: AlignMode) => void;
  onGroupSelected: () => void;
  onUngroupSelected: () => void;
  onConvertToPath: () => void;
  onCreateTextOutlines?: () => void;
  onExpandAppearance?: () => void;
  onOutlineStroke?: () => void;
  onOpenImageTrace?: (preset?: ImageTracePreset) => void;
  onQuickImageTrace?: (preset: ImageTracePreset) => void;
  onCreateImageMask?: (imageId: string) => void;
  outlineMode: boolean;
  onToggleOutline: () => void;
  smartGuides: boolean;
  onToggleSmartGuides: () => void;
  snapToGrid?: boolean;
  onToggleSnapToGrid?: () => void;
  snapToPixel?: boolean;
  onToggleSnapToPixel?: () => void;
  snapToPoint?: boolean;
  onToggleSnapToPoint?: () => void;
  showGrid?: boolean;
  onToggleShowGrid?: () => void;
  allFonts?: FontEntry[];
  recentFontFamilies?: string[];
  activeFontFamily?: string;
  activeFontWeight?: string;
  activeFontStyle?: 'normal' | 'italic';
  activeFontSize?: number;
  activeTextAlign?: 'left' | 'center' | 'right' | 'justify';
  onChangeTextCharacter?: (patch: TextCharacterPatch) => void;
  onOpenFontManager?: () => void;
  systemFontCount?: number;
  localFontStatus?: LocalFontStatus;
  onLoadLocalFonts?: () => void;
  onOpenDocumentSetup?: () => void;
  onOpenPreferences?: () => void;
  onOpenColorPicker?: (target: 'fill' | 'stroke') => void;
  showOptionsStrip?: boolean;
  zoom?: number;
  colorSpaceLabel?: string;
  onUpdateCornerRadius?: (rx: number) => void;
  onUpdatePolygonProps?: (patch: { sides?: number; innerRadius?: number }) => void;
}

const STROKE_WEIGHT_PRESETS = [0, 0.25, 0.5, 0.75, 1, 2, 3, 5, 8, 10, 14, 20];

const ILLUSTRATOR_TRACE_CONTROL_PRESETS: Array<{ id: ImageTracePreset; label: string }> = [
  { id: 'default', label: 'Default' },
  { id: 'highFidelityPhoto', label: 'High Fidelity Photo' },
  { id: 'lowFidelityPhoto', label: 'Low Fidelity Photo' },
  { id: 'colors3', label: '3 Colors' },
  { id: 'colors6', label: '6 Colors' },
  { id: 'colors16', label: '16 Colors' },
  { id: 'grayscale', label: 'Shades of Gray' },
  { id: 'bw', label: 'Black and White Logo' },
  { id: 'sketchedArt', label: 'Sketched Art' },
  { id: 'silhouettes', label: 'Silhouettes' },
  { id: 'lineart', label: 'Line Art' },
  { id: 'technicalDrawing', label: 'Technical Drawing' },
];

const ARROWHEAD_OPTIONS: Array<{ value: ArrowheadType; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'triangle', label: 'Arrow (Solid)' },
  { value: 'open', label: 'Arrow (Open)' },
  { value: 'diamond', label: 'Diamond' },
  { value: 'circle', label: 'Circle' },
  { value: 'square', label: 'Square' },
];

export const ControlBar: React.FC<ControlBarProps> = ({
  documents,
  activeDocId,
  onSelectDoc,
  onCloseDoc,
  onNewDoc,
  onReorderDocs,
  onCopySelectionToDoc,
  activeTool,
  selectedObjects,
  selectedAnchor = null,
  selectedAnchors = [],
  onConvertSelectedAnchors,
  onDeleteSelectedAnchors,
  onJoinSelectedPaths,
  onRoundSelectedAnchors,
  activeFill,
  activeStroke,
  activeStrokeWidth,
  swatches = DEFAULT_SWATCHES,
  onChangeFill,
  onChangeStroke,
  onChangeStrokeWidth,
  onChangeStrokeDash,
  onChangeStrokeProps,
  onApplyWidthProfile,
  onChangeOpacity,
  onUpdateSelectedBounds,
  onChangeRotation,
  onAlignSelected,
  onGroupSelected,
  onUngroupSelected,
  onConvertToPath,
  onCreateTextOutlines,
  onExpandAppearance,
  onOutlineStroke,
  onOpenImageTrace,
  onQuickImageTrace,
  onCreateImageMask,
  outlineMode,
  onToggleOutline,
  smartGuides,
  onToggleSmartGuides,
  snapToGrid = false,
  onToggleSnapToGrid,
  snapToPixel = false,
  onToggleSnapToPixel,
  snapToPoint = false,
  onToggleSnapToPoint,
  showGrid = false,
  onToggleShowGrid,
  allFonts = DEFAULT_FONT_LIBRARY,
  recentFontFamilies = [],
  activeFontFamily = 'Plus Jakarta Sans',
  activeFontWeight = '600',
  activeFontStyle = 'normal',
  activeFontSize = 28,
  activeTextAlign = 'left',
  onChangeTextCharacter,
  onOpenFontManager,
  systemFontCount = 0,
  localFontStatus = 'idle',
  onLoadLocalFonts,
  onOpenDocumentSetup,
  onOpenPreferences,
  onOpenColorPicker,
  showOptionsStrip = true,
  zoom = 1,
  colorSpaceLabel = 'CMYK',
  onUpdateCornerRadius,
  onUpdatePolygonProps,
}) => {
  const [refPoint, setRefPoint] = useState<ReferencePoint9>('c');
  const [constrainProportions, setConstrainProportions] = useState<boolean>(false);
  const [dragTabId, setDragTabId] = useState<string | null>(null);
  const [draggingSelection, setDraggingSelection] = useState(false);
  const [dropTargetTabId, setDropTargetTabId] = useState<string | null>(null);
  const [openColorMenu, setOpenColorMenu] = useState<'fill' | 'stroke' | null>(null);
  const [colorPopoverPos, setColorPopoverPos] = useState<{ left: number; top: number }>({
    left: 112,
    top: 76,
  });
  const [strokePanelOpen, setStrokePanelOpen] = useState(false);
  const [strokePopoverPos, setStrokePopoverPos] = useState<{ left: number; top: number }>({
    left: 120,
    top: 68,
  });
  const [imageTraceMenuOpen, setImageTraceMenuOpen] = useState(false);
  const [imageTraceMenuPos, setImageTraceMenuPos] = useState<{ left: number; top: number }>({
    left: 320,
    top: 68,
  });
  const [snapPopoverOpen, setSnapPopoverOpen] = useState(false);
  const [snapPopoverPos, setSnapPopoverPos] = useState<{ left: number; top: number }>({
    left: 8,
    top: 68,
  });
  const [anchorCornerRadius, setAnchorCornerRadius] = useState(12);
  const swatchPopoverRef = useRef<HTMLDivElement>(null);
  const swatchPortalRef = useRef<HTMLDivElement>(null);
  const strokeTriggerRef = useRef<HTMLButtonElement>(null);
  const strokePanelRef = useRef<HTMLDivElement>(null);
  const imageTraceRef = useRef<HTMLDivElement>(null);
  const imageTracePortalRef = useRef<HTMLDivElement>(null);
  const snapPopoverRef = useRef<HTMLDivElement>(null);
  const snapPortalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openColorMenu && !snapPopoverOpen && !strokePanelOpen && !imageTraceMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        openColorMenu &&
        swatchPopoverRef.current &&
        !swatchPopoverRef.current.contains(target) &&
        (!swatchPortalRef.current || !swatchPortalRef.current.contains(target))
      ) {
        setOpenColorMenu(null);
      }
      if (
        strokePanelOpen &&
        strokePanelRef.current &&
        !strokePanelRef.current.contains(target) &&
        strokeTriggerRef.current &&
        !strokeTriggerRef.current.contains(target)
      ) {
        setStrokePanelOpen(false);
      }
      if (
        imageTraceMenuOpen &&
        imageTraceRef.current &&
        !imageTraceRef.current.contains(target) &&
        (!imageTracePortalRef.current || !imageTracePortalRef.current.contains(target))
      ) {
        setImageTraceMenuOpen(false);
      }
      if (
        snapPopoverOpen &&
        snapPopoverRef.current &&
        !snapPopoverRef.current.contains(target) &&
        (!snapPortalRef.current || !snapPortalRef.current.contains(target))
      ) {
        setSnapPopoverOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenColorMenu(null);
        setStrokePanelOpen(false);
        setImageTraceMenuOpen(false);
        setSnapPopoverOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [openColorMenu, snapPopoverOpen, strokePanelOpen, imageTraceMenuOpen]);

  const primary = selectedObjects.length === 1 ? selectedObjects[0] : null;
  const selectedTextObjects = selectedObjects.filter(
    (o): o is Extract<VectorObject, { type: 'text' }> => o.type === 'text'
  );
  const primaryText = selectedTextObjects[0] ?? null;
  const showCharacterStrip = isTypeTool(activeTool) || selectedTextObjects.length > 0;
  const isAnchorTool =
    activeTool === 'direct' ||
    activeTool === 'anchorPoint' ||
    activeTool === 'addAnchor' ||
    activeTool === 'deleteAnchor';
  const anchorCount =
    selectedAnchors.length > 0 ? selectedAnchors.length : selectedAnchor ? 1 : 0;
  const showAnchorStrip =
    isAnchorTool && (anchorCount > 0 || primary?.type === 'path');

  const charFontFamily = primaryText?.fontFamily ?? activeFontFamily;
  const charFontWeight = primaryText?.fontWeight ?? activeFontWeight;
  const charFontStyle = primaryText?.fontStyle ?? activeFontStyle;
  const charFontSize = primaryText?.fontSize ?? activeFontSize;
  const charTextAlign = primaryText?.textAlign ?? activeTextAlign;
  const selBounds = selectedObjects.length > 0 ? getMultiBounds(selectedObjects) : null;
  const refCoords = selBounds ? getReferencePointCoords(selBounds, refPoint) : null;
  const expandInfo = describeSelectionExpandability(selectedObjects);
  const displayFill =
    activeTool === 'livePaint'
      ? activeFill
      : selectedObjects.length > 0
      ? selectedObjects[0].fill
      : activeFill;
  const displayStroke = selectedObjects.length > 0 ? selectedObjects[0].stroke : activeStroke;
  const displayStrokeW =
    selectedObjects.length > 0 ? selectedObjects[0].strokeWidth : activeStrokeWidth;
  const displayDash = selectedObjects.length > 0 ? selectedObjects[0].strokeDash ?? 'solid' : 'solid';
  const displayDashArray = selectedObjects.length > 0 ? selectedObjects[0].strokeDashArray : undefined;
  const displayCap = selectedObjects.length > 0 ? selectedObjects[0].strokeCap ?? 'butt' : 'butt';
  const displayJoin = selectedObjects.length > 0 ? selectedObjects[0].strokeJoin ?? 'miter' : 'miter';
  const displayMiterLimit = selectedObjects.length > 0 ? selectedObjects[0].strokeMiterLimit ?? 4 : 4;
  const displayStrokeAlign = selectedObjects.length > 0 ? selectedObjects[0].strokeAlign ?? 'center' : 'center';
  const displayArrowStart = selectedObjects.length > 0 ? selectedObjects[0].arrowStart ?? 'none' : 'none';
  const displayArrowEnd = selectedObjects.length > 0 ? selectedObjects[0].arrowEnd ?? 'none' : 'none';
  const displayArrowScalePct = Math.round(
    (selectedObjects.length > 0 ? selectedObjects[0].arrowScale ?? 1 : 1) * 100
  );
  const displayOpacity = selectedObjects.length > 0 ? Math.round(selectedObjects[0].opacity * 100) : 100;
  const displayRotation = selectedObjects.length > 0 ? round2(selectedObjects[0].rotation) : 0;
  const hasGroup = selectedObjects.some((o) => Boolean(o.groupId));
  const activeWidthProfile =
    primary && 'widthProfile' in primary && Array.isArray(primary.widthProfile) && primary.widthProfile.length > 0
      ? 'custom'
      : 'uniform';

  const applyStrokePatch = (patch: StrokeUpdatePatch) => {
    if (onChangeStrokeProps) {
      onChangeStrokeProps(patch);
      return;
    }
    if (patch.stroke !== undefined) onChangeStroke(patch.stroke);
    if (patch.strokeWidth !== undefined) onChangeStrokeWidth(patch.strokeWidth);
    if (patch.strokeDash !== undefined) onChangeStrokeDash(patch.strokeDash);
  };

  const selectionTypeLabel = getSelectionTypeLabel(
    selectedObjects,
    isTypeTool(activeTool),
    anchorCount
  );

  return (
    <div
      data-tour="controlbar"
      className="controlbar-shell bg-[#262626] border-b border-[#3A3A3A] select-none shrink-0 z-20"
    >
      {/* Row 2 (Above Document Tabs, matching Adobe Illustrator CC): Contextual Control Bar */}
      {showOptionsStrip && (
        <div className="controlbar-options hidden md:flex h-9 bg-[#2B2B2B] border-b border-[#1E1E1E] px-2.5 items-center justify-between gap-2 text-xs overflow-hidden relative">
          <div className="flex items-center gap-2 min-w-0 flex-1 overflow-x-auto no-scrollbar">
            {/* Far Left: Underlined Selection Type Link (Characters / Path / Group / No Selection) */}
            <button
              type="button"
              onClick={() => {
                if (selectionTypeLabel === 'Characters' && onOpenFontManager) {
                  onOpenFontManager();
                } else {
                  onOpenDocumentSetup?.();
                }
              }}
              title={
                selectionTypeLabel === 'Characters'
                  ? 'Characters — Klik untuk membuka Font Manager'
                  : selectionTypeLabel === 'No Selection'
                  ? 'No Selection — Klik untuk Document Setup'
                  : `Objek aktif: ${selectionTypeLabel}`
              }
              className="text-[11px] font-medium text-[#D6D6D6] hover:text-white underline decoration-[#60A5FA]/70 underline-offset-2 whitespace-nowrap shrink-0 px-1"
            >
              {selectionTypeLabel}
            </button>

            <div className="h-4 w-px bg-[#454545] shrink-0" />

            {/* Illustrator-Style Fill & Stroke Swatch Boxes + Popover */}
            <div className="flex items-center gap-1.5 relative shrink-0" ref={swatchPopoverRef}>
              <button
                type="button"
                aria-label="Control Bar Warna Fill"
                title="Fill Color — Klik untuk Swatches, klik 2× untuk Color Picker"
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  setColorPopoverPos({
                    left: Math.max(8, Math.min(window.innerWidth - 236, Math.round(r.left))),
                    top: Math.round(r.bottom + 6),
                  });
                  setStrokePanelOpen(false);
                  setImageTraceMenuOpen(false);
                  setSnapPopoverOpen(false);
                  setOpenColorMenu(openColorMenu === 'fill' ? null : 'fill');
                }}
                onDoubleClick={() => {
                  setOpenColorMenu(null);
                  onOpenColorPicker?.('fill');
                }}
                className="flex items-center gap-0.5 p-0.5 rounded bg-[#1E1E1E] border border-[#454545] hover:border-[#60A5FA]"
              >
                <span
                  className="w-4 h-4 rounded-[2px] border border-black/40 relative overflow-hidden block"
                  style={{ backgroundColor: displayFill ?? '#FFFFFF' }}
                >
                  {!displayFill && (
                    <span
                      className="absolute inset-0 block"
                      style={{
                        background:
                          'linear-gradient(to top right, transparent calc(50% - 1px), #EF4444 calc(50% - 1px), #EF4444 calc(50% + 1px), transparent calc(50% + 1px))',
                      }}
                    />
                  )}
                </span>
                <ChevronDown className="w-2.5 h-2.5 text-[#A0A0A0]" />
              </button>

              <button
                type="button"
                aria-label="Control Bar Warna Stroke"
                title="Stroke Color — Klik untuk Swatches, klik 2× untuk Color Picker"
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  setColorPopoverPos({
                    left: Math.max(8, Math.min(window.innerWidth - 236, Math.round(r.left))),
                    top: Math.round(r.bottom + 6),
                  });
                  setStrokePanelOpen(false);
                  setImageTraceMenuOpen(false);
                  setSnapPopoverOpen(false);
                  setOpenColorMenu(openColorMenu === 'stroke' ? null : 'stroke');
                }}
                onDoubleClick={() => {
                  setOpenColorMenu(null);
                  onOpenColorPicker?.('stroke');
                }}
                className="flex items-center gap-0.5 p-0.5 rounded bg-[#1E1E1E] border border-[#454545] hover:border-[#60A5FA]"
              >
                <span
                  className="w-4 h-4 rounded-[2px] border border-black/40 relative overflow-hidden flex items-center justify-center"
                  style={{ backgroundColor: displayStroke && displayStrokeW > 0 ? displayStroke : '#FFFFFF' }}
                >
                  {(!displayStroke || displayStrokeW === 0) ? (
                    <span
                      className="absolute inset-0 block"
                      style={{
                        background:
                          'linear-gradient(to top right, transparent calc(50% - 1px), #EF4444 calc(50% - 1px), #EF4444 calc(50% + 1px), transparent calc(50% + 1px))',
                      }}
                    />
                  ) : (
                    <span className="w-2 h-2 bg-[#1E1E1E] rounded-[1px]" />
                  )}
                </span>
                <ChevronDown className="w-2.5 h-2.5 text-[#A0A0A0]" />
              </button>

              <button
                ref={strokeTriggerRef}
                type="button"
                aria-label="Buka Panel Stroke"
                aria-expanded={strokePanelOpen}
                title="Stroke Panel — Klik untuk atur Weight, Cap, Corner, Align Stroke, Dashed Line & Arrowheads"
                onClick={() => {
                  setOpenColorMenu(null);
                  setImageTraceMenuOpen(false);
                  if (strokeTriggerRef.current) {
                    const r = strokeTriggerRef.current.getBoundingClientRect();
                    setStrokePopoverPos({
                      left: Math.max(8, Math.min(window.innerWidth - 280, Math.round(r.left))),
                      top: Math.round(r.bottom + 6),
                    });
                  }
                  setStrokePanelOpen((v) => !v);
                }}
                className={`text-[11px] font-medium underline decoration-[#60A5FA]/70 underline-offset-2 whitespace-nowrap ml-0.5 transition-colors ${
                  strokePanelOpen ? 'text-white' : 'text-[#D6D6D6] hover:text-white'
                }`}
              >
                Stroke:
              </button>
              <select
                aria-label="Preset Ketebalan Stroke"
                value={STROKE_WEIGHT_PRESETS.includes(displayStrokeW) ? String(displayStrokeW) : 'custom'}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n)) onChangeStrokeWidth(n);
                }}
                className="bg-[#1E1E1E] border border-[#454545] rounded px-1 py-0.5 text-[11px] font-mono-num text-[#F2F2F2]"
              >
                {STROKE_WEIGHT_PRESETS.map((w) => (
                  <option key={w} value={String(w)}>
                    {w} pt
                  </option>
                ))}
                {!STROKE_WEIGHT_PRESETS.includes(displayStrokeW) && (
                  <option value="custom">{round2(displayStrokeW)} pt</option>
                )}
              </select>

              <select
                aria-label="Gaya Garis Stroke"
                value={displayDash}
                onChange={(e) => onChangeStrokeDash(e.target.value as 'solid' | 'dashed' | 'dotted')}
                className="bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 text-[11px] text-[#F2F2F2]"
              >
                <option value="solid">Solid</option>
                <option value="dashed">Dashed</option>
                <option value="dotted">Dotted</option>
              </select>

              {onApplyWidthProfile && (
                <select
                  aria-label="Profil Ketebalan Garis (Variable Width)"
                  title="Variable Width Profile"
                  value={activeWidthProfile}
                  onChange={(e) => onApplyWidthProfile(e.target.value)}
                  className="hidden 2xl:block bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 text-[11px] text-[#F2F2F2]"
                >
                  <option value="uniform">Uniform</option>
                  <option value="taper-both">Width Profile 1</option>
                  <option value="taper-end">Width Profile 2</option>
                  <option value="taper-start">Width Profile 3</option>
                  <option value="lens">Width Profile 4</option>
                  <option value="wave">Width Profile 5</option>
                  {activeWidthProfile === 'custom' && (
                    <option value="custom" disabled>
                      Custom Width
                    </option>
                  )}
                </select>
              )}

              {/* Illustrator-Style Control Bar Stroke Panel Popover */}
              {strokePanelOpen &&
                typeof document !== 'undefined' &&
                createPortal(
                  <div
                    ref={strokePanelRef}
                    data-testid="controlbar-stroke-popover"
                    role="dialog"
                    aria-label="Stroke Panel"
                    style={{ left: strokePopoverPos.left, top: strokePopoverPos.top }}
                    className="fixed z-[9999] w-[268px] bg-[#323232] border border-[#525252] rounded shadow-[0_12px_32px_rgba(0,0,0,0.65)] text-[#EAEAEA] text-[11px] overflow-hidden"
                  >
                  <div className="px-2.5 py-1.5 bg-[#2A2A2A] border-b border-[#444444] flex items-center justify-between">
                    <span className="font-semibold text-[11px] text-white">Stroke</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => applyStrokePatch({ stroke: null, strokeWidth: 0 })}
                        className="px-1.5 py-0.5 rounded bg-[#1E1E1E] hover:bg-red-600/80 border border-[#484848] text-[10px] text-[#D1D5DB]"
                      >
                        None
                      </button>
                      <button
                        type="button"
                        aria-label="Tutup Panel Stroke"
                        onClick={() => setStrokePanelOpen(false)}
                        className="p-0.5 rounded text-[#A0A0A0] hover:text-white hover:bg-[#444444]"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <div className="p-2.5 space-y-2.5">
                    {/* Weight */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#CCCCCC] w-16 shrink-0">Weight:</span>
                      <div className="flex items-center gap-1.5 flex-1">
                        <input
                          aria-label="Stroke Panel Weight"
                          type="number"
                          min={0}
                          max={200}
                          step={0.25}
                          value={round2(displayStrokeW)}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            applyStrokePatch({ strokeWidth: val });
                          }}
                          className="w-16 bg-[#1E1E1E] border border-[#525252] rounded px-1.5 py-0.5 text-[11px] font-mono-num text-white focus:border-[#2680EB] focus:outline-none"
                        />
                        <span className="text-[10px] text-[#A0A0A0]">pt</span>
                        <select
                          aria-label="Stroke Panel Preset Weight"
                          value={STROKE_WEIGHT_PRESETS.includes(displayStrokeW) ? String(displayStrokeW) : 'custom'}
                          onChange={(e) => {
                            const n = Number(e.target.value);
                            if (Number.isFinite(n)) applyStrokePatch({ strokeWidth: n });
                          }}
                          className="flex-1 bg-[#1E1E1E] border border-[#525252] rounded px-1 py-0.5 text-[10.5px] text-white"
                        >
                          {STROKE_WEIGHT_PRESETS.map((pt) => (
                            <option key={pt} value={String(pt)}>
                              {pt} pt
                            </option>
                          ))}
                          {!STROKE_WEIGHT_PRESETS.includes(displayStrokeW) && (
                            <option value="custom">{round2(displayStrokeW)} pt</option>
                          )}
                        </select>
                      </div>
                    </div>

                    {/* Cap */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#CCCCCC] w-16 shrink-0">Cap:</span>
                      <div className="flex items-center gap-1 flex-1">
                        {(
                          [
                            { id: 'butt', label: 'Butt Cap' },
                            { id: 'round', label: 'Round Cap' },
                            { id: 'square', label: 'Projecting Cap' },
                          ] as const
                        ).map((cap) => {
                          const active = displayCap === cap.id;
                          return (
                            <button
                              key={cap.id}
                              type="button"
                              aria-label={cap.label}
                              title={cap.label}
                              onClick={() => applyStrokePatch({ strokeCap: cap.id })}
                              className={`flex-1 h-6 rounded border flex items-center justify-center transition-colors ${
                                active
                                  ? 'bg-[#2680EB] border-[#60A5FA] text-white'
                                  : 'bg-[#252525] border-[#4A4A4A] text-[#CCCCCC] hover:bg-[#3A3A3A]'
                              }`}
                            >
                              <svg width="16" height="10" viewBox="0 0 16 10">
                                {cap.id === 'butt' && (
                                  <>
                                    <path d="M4 2 H14 V8 H4 Z" fill="currentColor" opacity="0.35" />
                                    <line x1="4" y1="5" x2="14" y2="5" stroke="currentColor" strokeWidth="1.2" />
                                    <circle cx="4" cy="5" r="1.3" fill="#FF9A00" />
                                  </>
                                )}
                                {cap.id === 'round' && (
                                  <>
                                    <path d="M5 2 H14 V8 H5 A3 3 0 0 1 5 2 Z" fill="currentColor" opacity="0.35" />
                                    <line x1="5" y1="5" x2="14" y2="5" stroke="currentColor" strokeWidth="1.2" />
                                    <circle cx="5" cy="5" r="1.3" fill="#FF9A00" />
                                  </>
                                )}
                                {cap.id === 'square' && (
                                  <>
                                    <path d="M2 2 H14 V8 H2 Z" fill="currentColor" opacity="0.35" />
                                    <line x1="5" y1="5" x2="14" y2="5" stroke="currentColor" strokeWidth="1.2" />
                                    <circle cx="5" cy="5" r="1.3" fill="#FF9A00" />
                                  </>
                                )}
                              </svg>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Corner & Miter Limit */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#CCCCCC] w-16 shrink-0">Corner:</span>
                      <div className="flex items-center gap-1 flex-1">
                        {(
                          [
                            { id: 'miter', label: 'Miter Join' },
                            { id: 'round', label: 'Round Join' },
                            { id: 'bevel', label: 'Bevel Join' },
                          ] as const
                        ).map((join) => {
                          const active = displayJoin === join.id;
                          return (
                            <button
                              key={join.id}
                              type="button"
                              aria-label={join.label}
                              title={join.label}
                              onClick={() => applyStrokePatch({ strokeJoin: join.id })}
                              className={`flex-1 h-6 rounded border flex items-center justify-center transition-colors ${
                                active
                                  ? 'bg-[#2680EB] border-[#60A5FA] text-white'
                                  : 'bg-[#252525] border-[#4A4A4A] text-[#CCCCCC] hover:bg-[#3A3A3A]'
                              }`}
                            >
                              <svg width="14" height="14" viewBox="0 0 14 14">
                                {join.id === 'miter' && (
                                  <path d="M2 12 V2 H12 V6 H6 V12 Z" fill="currentColor" opacity="0.65" />
                                )}
                                {join.id === 'round' && (
                                  <path d="M2 12 V6 A4 4 0 0 1 6 2 H12 V6 H6 V12 Z" fill="currentColor" opacity="0.65" />
                                )}
                                {join.id === 'bevel' && (
                                  <path d="M2 12 V5 L5 2 H12 V6 H6 V12 Z" fill="currentColor" opacity="0.65" />
                                )}
                              </svg>
                            </button>
                          );
                        })}
                        <span className="text-[10px] text-[#A0A0A0] ml-1">Limit:</span>
                        <input
                          aria-label="Stroke Miter Limit"
                          type="number"
                          min={1}
                          max={500}
                          value={displayMiterLimit}
                          onChange={(e) =>
                            applyStrokePatch({
                              strokeMiterLimit: Math.max(1, Number(e.target.value) || 4),
                            })
                          }
                          className="w-10 bg-[#1E1E1E] border border-[#525252] rounded px-1 py-0.5 text-[10.5px] font-mono-num text-white text-right"
                        />
                      </div>
                    </div>

                    {/* Align Stroke */}
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#444444]">
                      <span className="text-[#CCCCCC] w-16 shrink-0">Align:</span>
                      <div className="flex items-center gap-1 flex-1">
                        {(
                          [
                            { id: 'center', label: 'Align Stroke to Center' },
                            { id: 'inside', label: 'Align Stroke to Inside' },
                            { id: 'outside', label: 'Align Stroke to Outside' },
                          ] as Array<{ id: StrokeAlign; label: string }>
                        ).map((al) => {
                          const active = displayStrokeAlign === al.id;
                          return (
                            <button
                              key={al.id}
                              type="button"
                              aria-label={al.label}
                              title={al.label}
                              onClick={() => applyStrokePatch({ strokeAlign: al.id })}
                              className={`flex-1 h-6 rounded border flex items-center justify-center transition-colors ${
                                active
                                  ? 'bg-[#2680EB] border-[#60A5FA] text-white'
                                  : 'bg-[#252525] border-[#4A4A4A] text-[#CCCCCC] hover:bg-[#3A3A3A]'
                              }`}
                            >
                              <svg width="16" height="12" viewBox="0 0 16 12">
                                {al.id === 'center' && (
                                  <>
                                    <rect x="2" y="2" width="12" height="8" fill="none" stroke="currentColor" strokeWidth="2.4" opacity="0.5" />
                                    <rect x="2" y="2" width="12" height="8" fill="none" stroke="#FF9A00" strokeWidth="0.9" />
                                  </>
                                )}
                                {al.id === 'inside' && (
                                  <>
                                    <rect x="3" y="3" width="10" height="6" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.55" />
                                    <rect x="2" y="2" width="12" height="8" fill="none" stroke="#FF9A00" strokeWidth="0.9" />
                                  </>
                                )}
                                {al.id === 'outside' && (
                                  <>
                                    <rect x="1" y="1" width="14" height="10" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.55" />
                                    <rect x="3" y="3" width="10" height="6" fill="none" stroke="#FF9A00" strokeWidth="0.9" />
                                  </>
                                )}
                              </svg>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Dashed Line + 6-Slot Dash/Gap Pattern */}
                    <div className="space-y-1.5 pb-2 border-b border-[#444444]">
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-medium">
                          <input
                            type="checkbox"
                            checked={displayDash !== 'solid' || Boolean(displayDashArray?.length)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                const defArr = [12, 6];
                                applyStrokePatch({ strokeDash: 'dashed', strokeDashArray: defArr });
                              } else {
                                applyStrokePatch({ strokeDash: 'solid', strokeDashArray: null });
                              }
                            }}
                            className="accent-[#2680EB]"
                          />
                          Dashed Line
                        </label>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => applyStrokePatch({ strokeDash: 'dashed', strokeDashArray: [12, 6] })}
                            className="px-1.5 py-0.5 rounded bg-[#252525] hover:bg-[#3A3A3A] border border-[#484848] text-[9.5px]"
                          >
                            Dashed
                          </button>
                          <button
                            type="button"
                            onClick={() => applyStrokePatch({ strokeDash: 'dotted', strokeDashArray: [1, 4] })}
                            className="px-1.5 py-0.5 rounded bg-[#252525] hover:bg-[#3A3A3A] border border-[#484848] text-[9.5px]"
                          >
                            Dotted
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-6 gap-1">
                        {[0, 1, 2, 3, 4, 5].map((slotIdx) => {
                          const isDashEnabled = displayDash !== 'solid' || Boolean(displayDashArray?.length);
                          const slots = displayDashArray && displayDashArray.length > 0
                            ? displayDashArray
                            : displayDash === 'dotted'
                            ? [1, 4]
                            : displayDash === 'dashed'
                            ? [12, 6]
                            : [];
                          const val = slots[slotIdx] ?? '';
                          return (
                            <div key={slotIdx} className="flex flex-col items-center">
                              <input
                                aria-label={slotIdx % 2 === 0 ? `Dash ${slotIdx / 2 + 1}` : `Gap ${Math.floor(slotIdx / 2) + 1}`}
                                type="number"
                                min={0}
                                max={200}
                                disabled={!isDashEnabled}
                                value={val}
                                placeholder="—"
                                onChange={(e) => {
                                  const nextSlots = [...slots];
                                  const raw = e.target.value;
                                  if (raw === '') {
                                    nextSlots.splice(slotIdx);
                                  } else {
                                    const num = Math.max(0, Number(raw) || 0);
                                    for (let k = 0; k < slotIdx; k++) {
                                      if (nextSlots[k] === undefined) nextSlots[k] = k % 2 === 0 ? 6 : 4;
                                    }
                                    nextSlots[slotIdx] = num;
                                  }
                                  applyStrokePatch({
                                    strokeDash: nextSlots.length > 0 ? 'dashed' : 'solid',
                                    strokeDashArray: nextSlots.length > 0 ? nextSlots : null,
                                  });
                                }}
                                className="w-full bg-[#1E1E1E] border border-[#525252] rounded px-1 py-0.5 text-[10px] font-mono-num text-center text-white disabled:opacity-40"
                              />
                              <span className="text-[9px] text-[#9CA3AF] mt-0.5">
                                {slotIdx % 2 === 0 ? 'dash' : 'gap'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Arrowheads */}
                    <div className="space-y-1.5 pb-2 border-b border-[#444444]">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-[#CCCCCC] w-16 shrink-0">Arrowheads:</span>
                        <select
                          aria-label="Arrowhead Start"
                          value={displayArrowStart}
                          onChange={(e) =>
                            applyStrokePatch({ arrowStart: e.target.value as ArrowheadType })
                          }
                          className="flex-1 min-w-0 bg-[#1E1E1E] border border-[#525252] rounded px-1 py-0.5 text-[10px] text-white"
                        >
                          {ARROWHEAD_OPTIONS.map((ao) => (
                            <option key={ao.value} value={ao.value}>
                              {ao.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          title="Tukar Arrowhead Start & End"
                          onClick={() =>
                            applyStrokePatch({
                              arrowStart: displayArrowEnd,
                              arrowEnd: displayArrowStart,
                            })
                          }
                          className="px-1.5 py-0.5 rounded bg-[#252525] hover:bg-[#3A3A3A] border border-[#484848] text-[10px]"
                        >
                          ⇄
                        </button>
                        <select
                          aria-label="Arrowhead End"
                          value={displayArrowEnd}
                          onChange={(e) =>
                            applyStrokePatch({ arrowEnd: e.target.value as ArrowheadType })
                          }
                          className="flex-1 min-w-0 bg-[#1E1E1E] border border-[#525252] rounded px-1 py-0.5 text-[10px] text-white"
                        >
                          {ARROWHEAD_OPTIONS.map((ao) => (
                            <option key={ao.value} value={ao.value}>
                              {ao.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#CCCCCC] w-16 shrink-0">Scale:</span>
                        <div className="flex items-center gap-1.5 flex-1">
                          <input
                            aria-label="Arrowhead Scale Percentage"
                            type="number"
                            min={10}
                            max={600}
                            step={10}
                            value={displayArrowScalePct}
                            onChange={(e) =>
                              applyStrokePatch({
                                arrowScale: Math.max(10, Number(e.target.value) || 100) / 100,
                              })
                            }
                            className="w-16 bg-[#1E1E1E] border border-[#525252] rounded px-1.5 py-0.5 text-[10.5px] font-mono-num text-white"
                          />
                          <span className="text-[10px] text-[#A0A0A0]">%</span>
                        </div>
                      </div>
                    </div>

                    {/* Profile */}
                    {onApplyWidthProfile && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#CCCCCC] w-16 shrink-0">Profile:</span>
                        <select
                          aria-label="Stroke Panel Width Profile"
                          value={activeWidthProfile}
                          onChange={(e) => onApplyWidthProfile(e.target.value)}
                          className="flex-1 bg-[#1E1E1E] border border-[#525252] rounded px-1.5 py-0.5 text-[10.5px] text-white"
                        >
                          <option value="uniform">Uniform</option>
                          <option value="taper-both">Width Profile 1</option>
                          <option value="taper-end">Width Profile 2</option>
                          <option value="taper-start">Width Profile 3</option>
                          <option value="lens">Width Profile 4</option>
                          <option value="wave">Width Profile 5</option>
                        </select>
                      </div>
                    )}
                  </div>
                </div>,
                  document.body
                )}

              {openColorMenu &&
                typeof document !== 'undefined' &&
                createPortal(
                  <div
                    ref={swatchPortalRef}
                    data-testid="controlbar-color-popover"
                    role="dialog"
                    aria-label={openColorMenu === 'fill' ? 'Fill Swatches' : 'Stroke Swatches'}
                    style={{ left: colorPopoverPos.left, top: colorPopoverPos.top }}
                    className="nv-swatch-popover fixed z-[9999] bg-[#2B2B2B] border border-[#454545] rounded-lg shadow-2xl p-2.5 w-56 text-xs text-[#F2F2F2] select-none"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-semibold">
                        {openColorMenu === 'fill' ? 'Fill Swatches' : 'Stroke Swatches'}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (openColorMenu === 'fill') onChangeFill(null);
                            else onChangeStroke(null);
                            setOpenColorMenu(null);
                          }}
                          className="px-1.5 py-0.5 rounded bg-[#1E1E1E] hover:bg-red-600/80 border border-[#454545] text-[10px] text-[#E5E7EB]"
                        >
                          None
                        </button>
                        {onOpenColorPicker && (
                          <button
                            type="button"
                            onClick={() => {
                              const target = openColorMenu;
                              setOpenColorMenu(null);
                              onOpenColorPicker(target);
                            }}
                            className="px-1.5 py-0.5 rounded bg-[#1E1E1E] hover:bg-[#2680EB] border border-[#454545] text-[10px] text-[#E5E7EB]"
                          >
                            Picker...
                          </button>
                        )}
                        <input
                          aria-label={`Pemilih Warna Kustom ${openColorMenu}`}
                          type="color"
                          value={((openColorMenu === 'fill' ? displayFill : displayStroke) ?? '#FFFFFF').toLowerCase()}
                          onChange={(e) => {
                            const hex = e.target.value.toUpperCase();
                            if (openColorMenu === 'fill') onChangeFill(hex);
                            else onChangeStroke(hex);
                          }}
                          className="w-6 h-5 rounded border border-[#454545] bg-[#1E1E1E] p-0 cursor-pointer"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-7 gap-1">
                      {swatches.slice(0, 21).map((sw) => (
                        <button
                          key={sw.id}
                          type="button"
                          aria-label={`Control Bar Swatch ${sw.name}`}
                          title={`${sw.name} (${sw.hex})`}
                          onClick={() => {
                            if (openColorMenu === 'fill') onChangeFill(sw.hex);
                            else onChangeStroke(sw.hex);
                            setOpenColorMenu(null);
                          }}
                          className="w-6 h-6 rounded-[3px] border border-white/15 hover:scale-110 transition-transform"
                          style={{ backgroundColor: sw.hex }}
                        />
                      ))}
                    </div>
                  </div>,
                  document.body
                )}
            </div>

            <div className="h-4 w-px bg-[#454545] shrink-0" />

            {/* Opacity */}
            <div className="flex items-center gap-1 shrink-0">
              <span className="text-[11px] text-[#B8B8B8]">
                {showCharacterStrip || showAnchorStrip ? 'Op:' : 'Opacity:'}
              </span>
              <input
                aria-label="Control Bar Opasitas"
                type="number"
                min={0}
                max={100}
                value={displayOpacity}
                onChange={(e) => onChangeOpacity(Math.min(100, Math.max(0, Number(e.target.value))))}
                className="w-10 bg-[#1E1E1E] border border-[#454545] rounded px-1 py-0.5 text-[11px] font-mono-num text-[#F2F2F2] focus:border-[#2680EB] focus:outline-none"
              />
              <span className="text-[10px] text-[#A0A0A0]">%</span>
            </div>

            {/* Direct Selection Anchor Point Contextual Strip */}
            {showAnchorStrip && (
              <>
                <div className="h-4 w-px bg-[#454545] shrink-0" />
                <div
                  data-testid="controlbar-anchor"
                  className="flex items-center gap-1.5 shrink-0"
                >
                  <span className="text-[11px] font-medium text-[#60A5FA] whitespace-nowrap">
                    Anchor{anchorCount > 0 ? ` (${anchorCount})` : ''}:
                  </span>
                  {onConvertSelectedAnchors && (
                    <div className="flex items-center bg-[#1E1E1E] border border-[#454545] rounded p-[1px]">
                      <button
                        type="button"
                        disabled={anchorCount === 0}
                        title="Convert selected anchor points to corner"
                        onClick={() => onConvertSelectedAnchors(false)}
                        className="px-1.5 py-0.5 rounded text-[11px] text-[#E5E7EB] hover:bg-[#2680EB] hover:text-white disabled:opacity-40 flex items-center gap-1 whitespace-nowrap"
                      >
                        <CornerUpRight className="w-3 h-3" /> Corner
                      </button>
                      <button
                        type="button"
                        disabled={anchorCount === 0}
                        title="Convert selected anchor points to smooth curve"
                        onClick={() => onConvertSelectedAnchors(true)}
                        className="px-1.5 py-0.5 rounded text-[11px] text-[#E5E7EB] hover:bg-[#2680EB] hover:text-white disabled:opacity-40 flex items-center gap-1 whitespace-nowrap"
                      >
                        <GitCommitHorizontal className="w-3 h-3" /> Smooth
                      </button>
                    </div>
                  )}
                  {onDeleteSelectedAnchors && (
                    <button
                      type="button"
                      disabled={anchorCount === 0}
                      title="Remove selected anchor points (Del)"
                      onClick={onDeleteSelectedAnchors}
                      className="p-1 rounded bg-[#1E1E1E] border border-[#454545] text-[#E5E7EB] hover:bg-red-600 hover:border-red-600 hover:text-white disabled:opacity-40"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                  {onJoinSelectedPaths && (
                    <button
                      type="button"
                      title="Connect / Join endpoints (Ctrl+J)"
                      onClick={onJoinSelectedPaths}
                      className="px-1.5 py-0.5 rounded bg-[#1E1E1E] border border-[#454545] text-[11px] text-[#E5E7EB] hover:bg-[#2680EB] hover:text-white flex items-center gap-1 whitespace-nowrap"
                    >
                      <Link2 className="w-3 h-3" /> Join
                    </button>
                  )}
                  {onRoundSelectedAnchors && (
                    <div className="flex items-center gap-1 ml-1">
                      <span className="text-[11px] text-[#A0A0A0] whitespace-nowrap">Corners:</span>
                      <input
                        aria-label="Radius Sudut Anchor"
                        type="number"
                        min={1}
                        max={200}
                        value={anchorCornerRadius}
                        onChange={(e) => setAnchorCornerRadius(Math.max(1, Number(e.target.value) || 1))}
                        className="w-12 bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 text-[11px] font-mono-num text-[#F2F2F2]"
                      />
                      <button
                        type="button"
                        disabled={anchorCount === 0}
                        onClick={() => onRoundSelectedAnchors(anchorCornerRadius)}
                        className="px-1.5 py-0.5 rounded bg-[#323232] hover:bg-[#2680EB] border border-[#454545] text-[11px] text-[#F2F2F2] disabled:opacity-40 whitespace-nowrap"
                      >
                        Round
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Adobe Illustrator Character & Paragraph Strip */}
            {showCharacterStrip && onChangeTextCharacter && (
              <>
                <div className="h-4 w-px bg-[#454545] shrink-0" />
                <div
                  data-testid="controlbar-character"
                  className="flex items-center gap-1.5 shrink-0"
                >
                  <button
                    type="button"
                    title="Character — Buka Font Manager (.TTF/.OTF & Google Fonts)"
                    onClick={onOpenFontManager}
                    className="text-[11px] font-medium text-[#D6D6D6] hover:text-white underline decoration-[#60A5FA]/70 underline-offset-2 whitespace-nowrap"
                  >
                    Character:
                  </button>
                  <FontFamilyPicker
                    compact
                    fonts={allFonts}
                    recentFamilies={recentFontFamilies}
                    value={charFontFamily}
                    onChange={(family) => onChangeTextCharacter({ fontFamily: family })}
                    onOpenFontManager={onOpenFontManager}
                    systemFontCount={systemFontCount}
                    localFontStatus={localFontStatus}
                    onLoadLocalFonts={onLoadLocalFonts}
                    ariaLabel="Control Bar Keluarga Font"
                  />
                  <select
                    aria-label="Control Bar Gaya Font"
                    title="Font Style"
                    value={charFontWeight}
                    onChange={(e) => onChangeTextCharacter({ fontWeight: e.target.value })}
                    className="bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 text-[11px] text-[#F2F2F2]"
                  >
                    {FONT_WEIGHT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    aria-label="Control Bar Miring (Italic)"
                    aria-pressed={charFontStyle === 'italic'}
                    title="Italic"
                    onClick={() =>
                      onChangeTextCharacter({
                        fontStyle: charFontStyle === 'italic' ? 'normal' : 'italic',
                      })
                    }
                    className={`p-1 rounded border transition-colors ${
                      charFontStyle === 'italic'
                        ? 'bg-[#2680EB] border-[#2680EB] text-white'
                        : 'bg-[#1E1E1E] border-[#454545] text-[#A0A0A0] hover:text-[#F2F2F2]'
                    }`}
                  >
                    <Italic className="w-3 h-3" />
                  </button>
                  <div className="flex items-center gap-1">
                    <FontSizeCombo
                      compact
                      value={charFontSize}
                      onChange={(size) => onChangeTextCharacter({ fontSize: size })}
                      ariaLabel="Control Bar Ukuran Font"
                    />
                    <span className="text-[10px] text-[#A0A0A0]">pt</span>
                  </div>
                  <span className="hidden xl:inline text-[11px] text-[#B8B8B8] ml-0.5">Paragraph:</span>
                  <div
                    role="group"
                    aria-label="Control Bar Perataan Paragraf"
                    className="flex items-center bg-[#1E1E1E] border border-[#454545] rounded p-[1px]"
                  >
                    {(
                      [
                        { id: 'left', icon: AlignLeft, label: 'Align Left' },
                        { id: 'center', icon: AlignCenter, label: 'Align Center' },
                        { id: 'right', icon: AlignRight, label: 'Align Right' },
                        { id: 'justify', icon: AlignJustify, label: 'Justify' },
                      ] as const
                    ).map((item) => {
                      const Icon = item.icon;
                      const active = charTextAlign === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-label={item.label}
                          title={item.label}
                          onClick={() => onChangeTextCharacter({ textAlign: item.id })}
                          className={`p-1 rounded transition-colors ${
                            active
                              ? 'bg-[#2680EB] text-white'
                              : 'text-[#A0A0A0] hover:text-[#F2F2F2]'
                          }`}
                        >
                          <Icon className="w-3 h-3" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* Position & Transform (X, Y, W, Constrain Lock, H) */}
            {selBounds && refCoords && onUpdateSelectedBounds && (
              <>
                <div className={`h-4 w-px bg-[#454545] shrink-0 ${showCharacterStrip || showAnchorStrip ? 'hidden 2xl:block' : ''}`} />
                <div className={`items-center gap-1.5 shrink-0 ${showCharacterStrip || showAnchorStrip ? 'hidden 2xl:flex' : 'flex'}`}>
                  <div
                    role="group"
                    aria-label="Titik Referensi 9-Arah"
                    title={`Reference Point: ${REFERENCE_POINT_FACTORS[refPoint].label}`}
                    className="grid grid-cols-3 gap-[2px] p-[2px] bg-[#1E1E1E] border border-[#454545] rounded shrink-0"
                  >
                    {(['nw', 'n', 'ne', 'w', 'c', 'e', 'sw', 's', 'se'] as ReferencePoint9[]).map((pt) => {
                      const active = refPoint === pt;
                      return (
                        <button
                          key={pt}
                          type="button"
                          aria-label={`Titik Referensi ${REFERENCE_POINT_FACTORS[pt].label}`}
                          aria-pressed={active}
                          title={REFERENCE_POINT_FACTORS[pt].label}
                          onClick={() => setRefPoint(pt)}
                          className={`w-1.5 h-1.5 rounded-[1px] transition-colors ${
                            active
                              ? 'bg-[#FF9A00] scale-125'
                              : 'bg-[#6B7280] hover:bg-[#D1D5DB]'
                          }`}
                        />
                      );
                    })}
                  </div>
                  <label className="flex items-center gap-1 text-[11px] text-[#B8B8B8]">
                    <span>X:</span>
                    <input
                      aria-label="Control Bar Posisi X"
                      type="number"
                      value={refCoords.x}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (Number.isFinite(val)) {
                          const next = computeBoundsFromReferenceEdit(selBounds, refPoint, { x: val });
                          onUpdateSelectedBounds({ x: next.x });
                        }
                      }}
                      className="w-13 bg-[#1E1E1E] border border-[#454545] rounded px-1 py-0.5 text-[11px] font-mono-num text-[#F2F2F2] focus:border-[#2680EB] focus:outline-none"
                    />
                  </label>
                  <label className="flex items-center gap-1 text-[11px] text-[#B8B8B8]">
                    <span>Y:</span>
                    <input
                      aria-label="Control Bar Posisi Y"
                      type="number"
                      value={refCoords.y}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (Number.isFinite(val)) {
                          const next = computeBoundsFromReferenceEdit(selBounds, refPoint, { y: val });
                          onUpdateSelectedBounds({ y: next.y });
                        }
                      }}
                      className="w-13 bg-[#1E1E1E] border border-[#454545] rounded px-1 py-0.5 text-[11px] font-mono-num text-[#F2F2F2] focus:border-[#2680EB] focus:outline-none"
                    />
                  </label>
                  <label className="flex items-center gap-1 text-[11px] text-[#B8B8B8]">
                    <span>W:</span>
                    <input
                      aria-label="Control Bar Lebar W"
                      type="number"
                      min={2}
                      value={round2(selBounds.width)}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (Number.isFinite(val)) {
                          const dims = scaleProportionalDimensions(
                            selBounds.width,
                            selBounds.height,
                            { width: Math.max(2, val) },
                            constrainProportions
                          );
                          const next = computeBoundsFromReferenceEdit(selBounds, refPoint, dims);
                          onUpdateSelectedBounds({
                            x: next.x,
                            y: next.y,
                            width: next.width,
                            height: next.height,
                          });
                        }
                      }}
                      className="w-13 bg-[#1E1E1E] border border-[#454545] rounded px-1 py-0.5 text-[11px] font-mono-num text-[#F2F2F2] focus:border-[#2680EB] focus:outline-none"
                    />
                  </label>
                  <button
                    type="button"
                    aria-label="Kunci Proporsi Lebar & Tinggi"
                    aria-pressed={constrainProportions}
                    title={
                      constrainProportions
                        ? 'Constrain Width and Height Proportions (Locked)'
                        : 'Constrain Width and Height Proportions'
                    }
                    onClick={() => setConstrainProportions((v) => !v)}
                    className={`p-1 rounded border transition-colors ${
                      constrainProportions
                        ? 'bg-[#FF9A00]/20 border-[#FF9A00] text-[#FF9A00]'
                        : 'bg-[#1E1E1E] border-[#454545] text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {constrainProportions ? <Link2 className="w-3 h-3" /> : <Unlink className="w-3 h-3" />}
                  </button>
                  <label className="flex items-center gap-1 text-[11px] text-[#B8B8B8]">
                    <span>H:</span>
                    <input
                      aria-label="Control Bar Tinggi H"
                      type="number"
                      min={2}
                      value={round2(selBounds.height)}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (Number.isFinite(val)) {
                          const dims = scaleProportionalDimensions(
                            selBounds.width,
                            selBounds.height,
                            { height: Math.max(2, val) },
                            constrainProportions
                          );
                          const next = computeBoundsFromReferenceEdit(selBounds, refPoint, dims);
                          onUpdateSelectedBounds({
                            x: next.x,
                            y: next.y,
                            width: next.width,
                            height: next.height,
                          });
                        }
                      }}
                      className="w-13 bg-[#1E1E1E] border border-[#454545] rounded px-1 py-0.5 text-[11px] font-mono-num text-[#F2F2F2] focus:border-[#2680EB] focus:outline-none"
                    />
                  </label>
                  {onChangeRotation && (
                    <label className="hidden 2xl:flex items-center gap-1 text-[11px] text-[#B8B8B8]">
                      <span>Rot:</span>
                      <input
                        aria-label="Control Bar Rotasi"
                        type="number"
                        value={displayRotation}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          if (Number.isFinite(val)) onChangeRotation(val);
                        }}
                        className="w-11 bg-[#1E1E1E] border border-[#454545] rounded px-1 py-0.5 text-[11px] font-mono-num text-[#F2F2F2] focus:border-[#2680EB] focus:outline-none"
                      />
                      <span className="text-[10px]">°</span>
                    </label>
                  )}
                  {primary?.type === 'rect' && onUpdateCornerRadius && (
                    <label className="flex items-center gap-1 text-[11px] text-[#B8B8B8]">
                      <span>Rx:</span>
                      <input
                        aria-label="Control Bar Corner Radius"
                        type="number"
                        min={0}
                        max={Math.round(Math.min(primary.width, primary.height) / 2)}
                        value={round2(primary.rx)}
                        onChange={(e) => {
                          const val = Math.max(0, Number(e.target.value) || 0);
                          onUpdateCornerRadius(val);
                        }}
                        className="w-11 bg-[#1E1E1E] border border-[#454545] rounded px-1 py-0.5 text-[11px] font-mono-num text-[#F2F2F2] focus:border-[#2680EB] focus:outline-none"
                      />
                    </label>
                  )}
                  {primary?.type === 'polygon' && onUpdatePolygonProps && (
                    <div className="flex items-center gap-1.5">
                      <label className="flex items-center gap-1 text-[11px] text-[#B8B8B8]">
                        <span>{primary.isStar ? 'Points:' : 'Sides:'}</span>
                        <input
                          aria-label="Control Bar Polygon Sides"
                          type="number"
                          min={3}
                          max={24}
                          value={primary.sides}
                          onChange={(e) => {
                            const val = Math.max(3, Math.min(24, Math.round(Number(e.target.value) || 3)));
                            onUpdatePolygonProps({ sides: val });
                          }}
                          className="w-10 bg-[#1E1E1E] border border-[#454545] rounded px-1 py-0.5 text-[11px] font-mono-num text-[#F2F2F2] focus:border-[#2680EB] focus:outline-none"
                        />
                      </label>
                      {primary.isStar && (
                        <label className="flex items-center gap-1 text-[11px] text-[#B8B8B8]">
                          <span>Inner:</span>
                          <input
                            aria-label="Control Bar Star Inner Radius"
                            type="number"
                            min={10}
                            max={95}
                            value={Math.round(((primary.innerRadius ?? primary.radius * 0.45) / Math.max(1, primary.radius)) * 100)}
                            onChange={(e) => {
                              const pct = Math.max(10, Math.min(95, Number(e.target.value) || 45));
                              onUpdatePolygonProps({ innerRadius: round2((primary.radius * pct) / 100) });
                            }}
                            className="w-11 bg-[#1E1E1E] border border-[#454545] rounded px-1 py-0.5 text-[11px] font-mono-num text-[#F2F2F2] focus:border-[#2680EB] focus:outline-none"
                          />
                          <span className="text-[10px]">%</span>
                        </label>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Quick Document Actions when nothing selected */}
            {selectedObjects.length === 0 && !showCharacterStrip && !showAnchorStrip && (
              <>
                <div className="h-4 w-px bg-[#454545] shrink-0" />
                <div className="flex items-center gap-1.5 shrink-0">
                  {onOpenDocumentSetup && (
                    <button
                      type="button"
                      onClick={onOpenDocumentSetup}
                      className="px-2 py-0.5 rounded bg-[#323232] hover:bg-[#3A3A3A] border border-[#454545] text-[11px] text-[#E5E5E5] flex items-center gap-1 whitespace-nowrap"
                    >
                      <SlidersHorizontal className="w-3 h-3 text-[#B8B8B8]" />
                      Document Setup
                    </button>
                  )}
                  {onOpenPreferences && (
                    <button
                      type="button"
                      onClick={onOpenPreferences}
                      className="px-2 py-0.5 rounded bg-[#323232] hover:bg-[#3A3A3A] border border-[#454545] text-[11px] text-[#E5E5E5] flex items-center gap-1 whitespace-nowrap"
                    >
                      <Settings className="w-3 h-3 text-[#B8B8B8]" />
                      Preferences
                    </button>
                  )}
                </div>
              </>
            )}

            {/* Quick Alignment Buttons */}
            {selectedObjects.length > 0 && onAlignSelected && (
              <>
                <div className="h-4 w-px bg-[#454545] shrink-0" />
                <div className="hidden 2xl:flex items-center gap-0.5 shrink-0" role="group" aria-label="Perataan Objek Cepat">
                  <button
                    type="button"
                    title="Horizontal Align Left"
                    onClick={() => onAlignSelected('left')}
                    className="p-1 rounded hover:bg-[#323232] text-[#A0A0A0] hover:text-[#F2F2F2]"
                  >
                    <AlignStartVertical className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Horizontal Align Center"
                    onClick={() => onAlignSelected('center')}
                    className="p-1 rounded hover:bg-[#323232] text-[#A0A0A0] hover:text-[#F2F2F2]"
                  >
                    <AlignCenterVertical className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Horizontal Align Right"
                    onClick={() => onAlignSelected('right')}
                    className="p-1 rounded hover:bg-[#323232] text-[#A0A0A0] hover:text-[#F2F2F2]"
                  >
                    <AlignEndVertical className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Vertical Align Top"
                    onClick={() => onAlignSelected('top')}
                    className="p-1 rounded hover:bg-[#323232] text-[#A0A0A0] hover:text-[#F2F2F2]"
                  >
                    <AlignStartHorizontal className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Vertical Align Center"
                    onClick={() => onAlignSelected('middle')}
                    className="p-1 rounded hover:bg-[#323232] text-[#A0A0A0] hover:text-[#F2F2F2]"
                  >
                    <AlignCenterHorizontal className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Vertical Align Bottom"
                    onClick={() => onAlignSelected('bottom')}
                    className="p-1 rounded hover:bg-[#323232] text-[#A0A0A0] hover:text-[#F2F2F2]"
                  >
                    <AlignEndHorizontal className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            )}

            {/* Group / Expand Contextual Actions */}
            {selectedObjects.length >= 2 && (
              <>
                <div className="h-4 w-px bg-[#454545] shrink-0" />
                <button
                  type="button"
                  onClick={onGroupSelected}
                  className="px-2 py-0.5 rounded bg-[#323232] hover:bg-[#3A3A3A] border border-[#454545] text-[11px] text-[#F2F2F2] flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Group className="w-3 h-3" /> Group
                </button>
              </>
            )}
            {hasGroup && (
              <button
                type="button"
                onClick={onUngroupSelected}
                className="px-2 py-0.5 rounded bg-[#323232] hover:bg-[#3A3A3A] border border-[#454545] text-[11px] text-[#F2F2F2] flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Ungroup className="w-3 h-3" /> Ungroup
              </button>
            )}
            {expandInfo.hasText && onCreateTextOutlines && (
              <button
                type="button"
                title="Type → Create Outlines (Ctrl+Shift+O)"
                onClick={onCreateTextOutlines}
                className="px-2 py-0.5 rounded bg-[#323232] hover:bg-[#3A3A3A] border border-[#454545] text-[11px] text-[#F2F2F2] flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Type className="w-3 h-3 text-[#C8C8C8]" /> Create Outlines
              </button>
            )}
            {expandInfo.canExpand && onExpandAppearance && (
              <button
                type="button"
                title="Object → Expand / Expand Appearance"
                onClick={onExpandAppearance}
                className="px-2 py-0.5 rounded bg-[#323232] hover:bg-[#3A3A3A] border border-[#454545] text-[11px] text-[#F2F2F2] flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Expand className="w-3 h-3 text-[#C8C8C8]" /> {expandInfo.primaryLabel}
              </button>
            )}
            {expandInfo.hasStrokeToOutline && onOutlineStroke && (
              <button
                type="button"
                title="Object → Path → Outline Stroke"
                onClick={onOutlineStroke}
                className="hidden xl:flex px-2 py-0.5 rounded bg-[#323232] hover:bg-[#3A3A3A] border border-[#454545] text-[11px] text-[#F2F2F2] items-center gap-1 whitespace-nowrap shrink-0"
              >
                Outline Stroke
              </button>
            )}
            {/* Linked / Embedded Image Contextual Actions (Adobe Illustrator Image Trace Bar) */}
            {primary?.type === 'image' && (onOpenImageTrace || onQuickImageTrace) && (
              <div ref={imageTraceRef} className="flex items-center gap-1 shrink-0">
                <div className="h-4 w-px bg-[#454545] shrink-0 mr-0.5" />
                <div className="flex items-center">
                  <button
                    type="button"
                    data-testid="controlbar-image-trace-btn"
                    title="Image Trace — Konversi gambar raster menjadi vektor presisi tinggi"
                    onClick={() => {
                      if (onQuickImageTrace) {
                        onQuickImageTrace('colors6');
                      } else {
                        onOpenImageTrace?.('colors6');
                      }
                    }}
                    className="px-2 py-0.5 rounded-l bg-[#323232] hover:bg-[#2680EB] border border-[#454545] text-[11px] text-[#F2F2F2] font-medium whitespace-nowrap transition-colors"
                  >
                    Image Trace
                  </button>
                  <button
                    type="button"
                    aria-label="Preset Image Trace"
                    aria-expanded={imageTraceMenuOpen}
                    title="Pilih Preset Image Trace Adobe Illustrator"
                    onClick={(e) => {
                      const r = e.currentTarget.getBoundingClientRect();
                      setImageTraceMenuPos({
                        left: Math.max(8, Math.min(window.innerWidth - 220, Math.round(r.left - 80))),
                        top: Math.round(r.bottom + 6),
                      });
                      setStrokePanelOpen(false);
                      setOpenColorMenu(null);
                      setImageTraceMenuOpen((v) => !v);
                    }}
                    className="px-1 py-0.5 rounded-r bg-[#2B2B2B] hover:bg-[#3A3A3A] border border-l-0 border-[#454545] text-[#D1D5DB] flex items-center"
                  >
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </div>

                {onOpenImageTrace && (
                  <button
                    type="button"
                    title="Buka Panel Pengaturan Image Trace (Threshold, Colors, Paths, Corners, Noise)"
                    onClick={() => onOpenImageTrace('colors6')}
                    className="p-1 rounded bg-[#323232] hover:bg-[#3A3A3A] border border-[#454545] text-[#D1D5DB] hover:text-white"
                  >
                    <SlidersHorizontal className="w-3 h-3" />
                  </button>
                )}

                {onCreateImageMask && (
                  <button
                    type="button"
                    title="Mask Gambar dengan Elips"
                    onClick={() => onCreateImageMask(primary.id)}
                    className="px-2 py-0.5 rounded bg-[#323232] hover:bg-[#3A3A3A] border border-[#454545] text-[11px] text-[#F2F2F2] whitespace-nowrap"
                  >
                    Mask
                  </button>
                )}

                {imageTraceMenuOpen &&
                  typeof document !== 'undefined' &&
                  createPortal(
                    <div
                      ref={imageTracePortalRef}
                      role="menu"
                      aria-label="Preset Image Trace Illustrator"
                      style={{ left: imageTraceMenuPos.left, top: imageTraceMenuPos.top }}
                      className="fixed z-[9999] w-52 bg-[#2B2B2B] border border-[#525252] rounded shadow-2xl py-1 text-[11px] text-[#EAEAEA]"
                    >
                    <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF] border-b border-[#3E3E3E]">
                      Tracing Presets
                    </div>
                    {ILLUSTRATOR_TRACE_CONTROL_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setImageTraceMenuOpen(false);
                          if (onQuickImageTrace) onQuickImageTrace(p.id);
                          else onOpenImageTrace?.(p.id);
                        }}
                        title={IMAGE_TRACE_PRESETS[p.id].description}
                        className="w-full text-left px-3 py-1 hover:bg-[#2680EB] hover:text-white transition-colors flex items-center justify-between"
                      >
                        <span>{p.label}</span>
                      </button>
                    ))}
                    {onOpenImageTrace && (
                      <>
                        <div className="my-1 border-t border-[#3E3E3E]" />
                        <button
                          type="button"
                          onClick={() => {
                            setImageTraceMenuOpen(false);
                            onOpenImageTrace('colors6');
                          }}
                          className="w-full text-left px-3 py-1 hover:bg-[#2680EB] hover:text-white font-medium text-[#93C5FD]"
                        >
                          Image Trace Panel / Options...
                        </button>
                      </>
                    )}
                  </div>,
                    document.body
                  )}
              </div>
            )}
            {primary && primary.type !== 'path' && primary.type !== 'text' && primary.type !== 'image' && (
              <button
                type="button"
                title="Convert Shape to Bezier Path"
                onClick={onConvertToPath}
                className="hidden xl:flex px-2 py-0.5 rounded bg-[#323232] hover:bg-[#3A3A3A] border border-[#454545] text-[11px] text-[#F2F2F2] items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Spline className="w-3 h-3 text-[#C8C8C8]" /> Convert to Path
              </button>
            )}
          </div>

          {/* Right: Snapping Quick Access Panel & Outline Toggle */}
          <div ref={snapPopoverRef} className="relative flex items-center gap-1 shrink-0 pl-2 border-l border-[#383838]">
            <div className="flex items-center">
              <button
                type="button"
                aria-label="Smart Guides"
                title="Smart Guides (Ctrl+U)"
                aria-pressed={smartGuides}
                onClick={onToggleSmartGuides}
                className={`px-1.5 py-0.5 rounded-l text-[11px] flex items-center gap-1 border transition-colors whitespace-nowrap ${
                  smartGuides
                    ? 'bg-[#2680EB]/15 border-[#2680EB]/55 text-[#93C5FD]'
                    : 'bg-[#323232] border-[#454545] text-[#A0A0A0] hover:text-[#F2F2F2]'
                }`}
              >
                <Magnet className="w-3 h-3" />
                <span className="hidden xl:inline">Smart Guides</span>
              </button>
              <button
                type="button"
                aria-label="Snapping Quick Access"
                title="Snapping Quick Access (Smart Guides, Grid, Pixel, Point)"
                aria-expanded={snapPopoverOpen}
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  const menuW = 208;
                  const estimatedH = 220;
                  setSnapPopoverPos({
                    left: Math.max(8, Math.min(window.innerWidth - menuW - 8, Math.round(r.right - menuW))),
                    top: Math.max(8, Math.min(window.innerHeight - estimatedH - 8, Math.round(r.bottom + 6))),
                  });
                  setStrokePanelOpen(false);
                  setOpenColorMenu(null);
                  setImageTraceMenuOpen(false);
                  setSnapPopoverOpen((v) => !v);
                }}
                className="px-1 py-0.5 rounded-r border border-l-0 border-[#454545] bg-[#2B2B2B] hover:bg-[#3A3A3A] text-[#A0A0A0] hover:text-white flex items-center"
              >
                <ChevronDown className="w-3 h-3" />
              </button>
            </div>

            {snapPopoverOpen &&
              typeof document !== 'undefined' &&
              createPortal(
                <div
                  ref={snapPortalRef}
                  role="menu"
                  aria-label="Snapping Quick Access Options"
                  style={{ left: snapPopoverPos.left, top: snapPopoverPos.top }}
                  className="fixed z-[9999] w-52 max-h-[calc(100vh-24px)] overflow-y-auto bg-[#252525] border border-[#454545] rounded-lg shadow-2xl p-2 space-y-1 text-[11px] text-[#E5E7EB]"
                >
                  <div className="px-1 pb-1 border-b border-[#383838] text-[10px] font-semibold uppercase tracking-wider text-[#A0A0A0]">
                    Snapping Options
                  </div>
                  <label className="flex items-center justify-between px-1.5 py-1 rounded hover:bg-[#323232] cursor-pointer">
                    <span>Smart Guides</span>
                    <input type="checkbox" checked={smartGuides} onChange={onToggleSmartGuides} className="accent-[#FF9A00]" />
                  </label>
                  {onToggleSnapToPoint && (
                    <label className="flex items-center justify-between px-1.5 py-1 rounded hover:bg-[#323232] cursor-pointer">
                      <span>Snap to Point</span>
                      <input type="checkbox" checked={snapToPoint} onChange={onToggleSnapToPoint} className="accent-[#FF9A00]" />
                    </label>
                  )}
                  {onToggleSnapToGrid && (
                    <label className="flex items-center justify-between px-1.5 py-1 rounded hover:bg-[#323232] cursor-pointer">
                      <span>Snap to Grid</span>
                      <input type="checkbox" checked={snapToGrid} onChange={onToggleSnapToGrid} className="accent-[#FF9A00]" />
                    </label>
                  )}
                  {onToggleSnapToPixel && (
                    <label className="flex items-center justify-between px-1.5 py-1 rounded hover:bg-[#323232] cursor-pointer">
                      <span>Snap to Pixel</span>
                      <input type="checkbox" checked={snapToPixel} onChange={onToggleSnapToPixel} className="accent-[#FF9A00]" />
                    </label>
                  )}
                  {onToggleShowGrid && (
                    <label className="flex items-center justify-between px-1.5 py-1 rounded hover:bg-[#323232] cursor-pointer border-t border-[#383838] pt-1.5">
                      <span>Show Grid</span>
                      <input type="checkbox" checked={showGrid} onChange={onToggleShowGrid} className="accent-[#2680EB]" />
                    </label>
                  )}
                </div>,
                document.body
              )}

            <button
              type="button"
              aria-label="Outline"
              title="Outline View (Ctrl+Y)"
              aria-pressed={outlineMode}
              onClick={onToggleOutline}
              className={`px-1.5 py-0.5 rounded text-[11px] flex items-center gap-1 border transition-colors whitespace-nowrap ${
                outlineMode
                  ? 'bg-[#FF9A00]/15 border-[#FF9A00]/55 text-[#FBBF24]'
                  : 'bg-[#323232] border-[#454545] text-[#A0A0A0] hover:text-[#F2F2F2]'
              }`}
            >
              <Eye className="w-3 h-3" />
              <span className="hidden xl:inline">Outline</span>
            </button>
          </div>
        </div>
      )}

      {/* Row 3 (Directly above Canvas & Rulers, matching Adobe Illustrator CC): Document Tabs */}
      <div className="controlbar-tabs h-7 bg-[#202020] border-b border-[#3A3A3A] flex items-end px-1.5 gap-0.5 overflow-x-auto no-scrollbar">
        {documents.map((d) => {
          const active = d.id === activeDocId;
          const isDropTarget = dropTargetTabId === d.id;
          const formattedTabTitle = formatDocumentTabTitle(
            d.title,
            zoom,
            colorSpaceLabel,
            outlineMode,
            d.sourceFormat
          );
          return (
            <div
              key={d.id}
              draggable
              onDragStart={(e) => {
                setDragTabId(d.id);
                setDraggingSelection(false);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/vektor-tab', d.id);
              }}
              onDragOver={(e) => {
                if (dragTabId && dragTabId !== d.id) {
                  e.preventDefault();
                  setDropTargetTabId(d.id);
                } else if (draggingSelection && !active) {
                  e.preventDefault();
                  setDropTargetTabId(d.id);
                }
              }}
              onDragLeave={() => {
                if (dropTargetTabId === d.id) setDropTargetTabId(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDropTargetTabId(null);
                if (draggingSelection && !active && onCopySelectionToDoc) {
                  onCopySelectionToDoc(d.id);
                  setDraggingSelection(false);
                  return;
                }
                if (dragTabId && dragTabId !== d.id && onReorderDocs) {
                  onReorderDocs(dragTabId, d.id);
                }
                setDragTabId(null);
              }}
              onDragEnd={() => {
                setDragTabId(null);
                setDropTargetTabId(null);
              }}
              title={
                active
                  ? `${formattedTabTitle} · Seret untuk mengubah urutan tab`
                  : `${formattedTabTitle} · Klik untuk membuka · Lepaskan objek ke tab ini untuk menyalin`
              }
              className={`group flex items-center gap-1.5 h-6 px-2.5 rounded-t border border-b-0 text-[11px] transition-colors shrink-0 ${
                isDropTarget
                  ? 'bg-[#2680EB]/25 border-[#2680EB] text-white'
                  : active
                  ? 'controlbar-tab-active bg-[#323232] border-[#454545] text-[#F2F2F2] font-medium'
                  : 'controlbar-tab-idle bg-[#232323] border-transparent text-[#9CA3AF] hover:text-[#F2F2F2] hover:bg-[#2B2B2B]'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectDoc(d.id)}
                className="truncate max-w-[330px] text-left whitespace-nowrap cursor-pointer"
              >
                {formattedTabTitle}
              </button>
              {documents.length > 1 && (
                <button
                  type="button"
                  aria-label={`Tutup tab ${d.title}`}
                  onClick={() => onCloseDoc(d.id)}
                  className="p-0.5 rounded hover:bg-[#444444] text-[#9CA3AF] hover:text-[#F2F2F2]"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}

        <button
          type="button"
          aria-label="Tab Dokumen Baru"
          title="New Document (Ctrl+N)"
          onClick={onNewDoc}
          className="h-6 w-6 rounded flex items-center justify-center text-[#9CA3AF] hover:text-[#F2F2F2] hover:bg-[#323232] shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>

        {/* Cross-tab artwork drag chip (appears when selection exists & 2+ docs open) */}
        {selectedObjects.length > 0 && documents.length > 1 && onCopySelectionToDoc && (
          <div
            draggable
            onDragStart={(e) => {
              setDraggingSelection(true);
              setDragTabId(null);
              e.dataTransfer.effectAllowed = 'copy';
              e.dataTransfer.setData('text/vektor-selection', String(selectedObjects.length));
            }}
            onDragEnd={() => {
              setDraggingSelection(false);
              setDropTargetTabId(null);
            }}
            title="Seret dan jatuhkan ke tab dokumen lain untuk menyalin objek terpilih antar dokumen"
            className="ml-auto flex items-center gap-1 px-2 py-0.5 rounded bg-[#2B2B2B] hover:bg-[#323232] border border-[#454545] text-[11px] text-[#E5E7EB] cursor-grab active:cursor-grabbing shrink-0"
          >
            <GripVertical className="w-3 h-3 text-[#FF9A00]" />
            <span>Drag {selectedObjects.length} Objects to Tab</span>
          </div>
        )}
      </div>
    </div>
  );
};
