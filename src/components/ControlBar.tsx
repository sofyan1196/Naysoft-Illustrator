import React, { useEffect, useRef, useState } from 'react';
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
  X,
} from 'lucide-react';
import {
  AlignMode,
  ColorSwatch,
  FontEntry,
  ToolId,
  VectorDocument,
  VectorObject,
} from '../vector/types';
import { getMultiBounds, round2 } from '../vector/geometry';
import {
  REFERENCE_POINT_FACTORS,
  ReferencePoint9,
  computeBoundsFromReferenceEdit,
  describeSelectionExpandability,
  getReferencePointCoords,
} from '../vector/illustratorTools';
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
  outlineMode: boolean;
  onToggleOutline: () => void;
  smartGuides: boolean;
  onToggleSmartGuides: () => void;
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
  showOptionsStrip?: boolean;
}

const STROKE_WEIGHT_PRESETS = [0, 0.25, 0.5, 0.75, 1, 2, 3, 5, 8, 10, 14, 20];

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
  outlineMode,
  onToggleOutline,
  smartGuides,
  onToggleSmartGuides,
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
  showOptionsStrip = true,
}) => {
  const [refPoint, setRefPoint] = useState<ReferencePoint9>('c');
  const [dragTabId, setDragTabId] = useState<string | null>(null);
  const [draggingSelection, setDraggingSelection] = useState(false);
  const [dropTargetTabId, setDropTargetTabId] = useState<string | null>(null);
  const [openColorMenu, setOpenColorMenu] = useState<'fill' | 'stroke' | null>(null);
  const [anchorCornerRadius, setAnchorCornerRadius] = useState(12);
  const swatchPopoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openColorMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (swatchPopoverRef.current && !swatchPopoverRef.current.contains(e.target as Node)) {
        setOpenColorMenu(null);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [openColorMenu]);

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
  const displayOpacity = selectedObjects.length > 0 ? Math.round(selectedObjects[0].opacity * 100) : 100;
  const displayRotation = selectedObjects.length > 0 ? round2(selectedObjects[0].rotation) : 0;
  const hasGroup = selectedObjects.some((o) => Boolean(o.groupId));
  const activeWidthProfile =
    primary && 'widthProfile' in primary && Array.isArray(primary.widthProfile) && primary.widthProfile.length > 0
      ? 'custom'
      : 'uniform';

  return (
    <div
      data-tour="controlbar"
      className="controlbar-shell bg-[#202020] border-b border-[#454545] select-none shrink-0 z-20"
    >
      {/* Document Tabs Bar (Supports Tab Reordering & Cross-Tab Artwork Drag) */}
      <div className="controlbar-tabs h-8 bg-[#1E1E1E] border-b border-[#454545] flex items-center px-2 gap-1 overflow-x-auto">
        {documents.map((d) => {
          const active = d.id === activeDocId;
          const isDropTarget = dropTargetTabId === d.id;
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
                  ? 'Tab Aktif · Seret untuk mengubah urutan tab'
                  : 'Klik untuk membuka · Lepaskan objek yang diseret ke tab ini untuk menyalin karya'
              }
              className={`group flex items-center gap-1.5 h-7 px-2.5 rounded-t border border-b-0 text-xs transition-colors shrink-0 ${
                isDropTarget
                  ? 'bg-[#2680EB]/25 border-[#2680EB] text-white'
                  : active
                  ? 'controlbar-tab-active bg-[#252525] border-[#454545] text-[#F2F2F2] font-medium'
                  : 'controlbar-tab-idle bg-[#1E1E1E] border-transparent text-[#A0A0A0] hover:text-[#F2F2F2] hover:bg-[#2B2B2B]'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectDoc(d.id)}
                className="truncate max-w-[170px] text-left whitespace-nowrap cursor-pointer"
              >
                {d.title}
                {d.sourceFormat && d.sourceFormat !== 'Studio' ? ` (${d.sourceFormat})` : ''}
              </button>
              {documents.length > 1 && (
                <button
                  type="button"
                  aria-label={`Tutup tab ${d.title}`}
                  onClick={() => onCloseDoc(d.id)}
                  className="p-0.5 rounded hover:bg-[#323232] text-[#A0A0A0] hover:text-[#F2F2F2]"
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
          title="Buat Dokumen Baru (Ctrl+N)"
          onClick={onNewDoc}
          className="h-6 w-6 rounded flex items-center justify-center text-[#A0A0A0] hover:text-[#F2F2F2] hover:bg-[#323232] shrink-0"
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
            <span>Seret {selectedObjects.length} Objek ke Tab</span>
          </div>
        )}
      </div>

      {/* Contextual Control Bar */}
      {showOptionsStrip && (
      <div className="controlbar-options hidden md:flex h-9 bg-[#252525] px-3 items-center justify-between gap-3 text-xs overflow-x-auto relative">
        <div className="flex items-center gap-2.5 shrink-0">
          {/* No Selection Illustrator State */}
          {selectedObjects.length === 0 && !showCharacterStrip && !showAnchorStrip && (
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[11px] text-[#A0A0A0] whitespace-nowrap">No Selection</span>
              {onOpenDocumentSetup && (
                <button
                  type="button"
                  onClick={onOpenDocumentSetup}
                  className="px-2 py-0.5 rounded bg-[#323232] hover:bg-[#3A3A3A] border border-[#454545] text-[11px] text-[#F2F2F2] flex items-center gap-1 whitespace-nowrap"
                >
                  <SlidersHorizontal className="w-3 h-3 text-[#FF9A00]" />
                  Document Setup
                </button>
              )}
              {onOpenPreferences && (
                <button
                  type="button"
                  onClick={onOpenPreferences}
                  className="px-2 py-0.5 rounded bg-[#323232] hover:bg-[#3A3A3A] border border-[#454545] text-[11px] text-[#F2F2F2] flex items-center gap-1 whitespace-nowrap"
                >
                  <Settings className="w-3 h-3 text-[#60A5FA]" />
                  Preferences
                </button>
              )}
              <div className="h-4 w-px bg-[#454545]" />
            </div>
          )}

          {/* Direct Selection Anchor Point Contextual Strip */}
          {showAnchorStrip && (
            <>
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
                      Bulatkan
                    </button>
                  </div>
                )}
              </div>
              <div className="h-4 w-px bg-[#454545]" />
            </>
          )}

          {/* Adobe Illustrator Character Strip (when Type tool active OR text selected) */}
          {showCharacterStrip && onChangeTextCharacter && (
            <>
              <div
                data-testid="controlbar-character"
                className="flex items-center gap-1.5 shrink-0"
              >
                <button
                  type="button"
                  title="Buka Pengelola Font (.TTF/.OTF & Google Fonts)"
                  onClick={onOpenFontManager}
                  className="text-[11px] font-medium text-[#FF9A00] hover:underline whitespace-nowrap"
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
                  title="Font Style / Weight"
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
                <div
                  role="group"
                  aria-label="Control Bar Perataan Paragraf"
                  className="hidden xl:flex items-center bg-[#1E1E1E] border border-[#454545] rounded p-[1px]"
                >
                  {(
                    [
                      { id: 'left', icon: AlignLeft, label: 'Rata Kiri' },
                      { id: 'center', icon: AlignCenter, label: 'Rata Tengah' },
                      { id: 'right', icon: AlignRight, label: 'Rata Kanan' },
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
              <div className="h-4 w-px bg-[#454545]" />
            </>
          )}

          {/* Position & Transform when object(s) selected */}
          {selBounds && refCoords && onUpdateSelectedBounds && (
            <>
              <div className="flex items-center gap-1.5">
                {/* 9-Point Reference Point Matrix */}
                <div
                  role="group"
                  aria-label="Titik Referensi 9-Arah"
                  title={`Titik Referensi Transform: ${REFERENCE_POINT_FACTORS[refPoint].label}`}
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
                <label className="flex items-center gap-1 text-[11px] text-[#A0A0A0]">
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
                    className="w-14 bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 text-[11px] font-mono-num text-[#F2F2F2] focus:border-[#2680EB] focus:outline-none"
                  />
                </label>
                <label className="flex items-center gap-1 text-[11px] text-[#A0A0A0]">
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
                    className="w-14 bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 text-[11px] font-mono-num text-[#F2F2F2] focus:border-[#2680EB] focus:outline-none"
                  />
                </label>
                <label className="flex items-center gap-1 text-[11px] text-[#A0A0A0]">
                  <span>W:</span>
                  <input
                    aria-label="Control Bar Lebar W"
                    type="number"
                    min={2}
                    value={round2(selBounds.width)}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) {
                        const next = computeBoundsFromReferenceEdit(selBounds, refPoint, {
                          width: Math.max(2, val),
                        });
                        onUpdateSelectedBounds({ x: next.x, width: next.width });
                      }
                    }}
                    className="w-14 bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 text-[11px] font-mono-num text-[#F2F2F2] focus:border-[#2680EB] focus:outline-none"
                  />
                </label>
                <label className="flex items-center gap-1 text-[11px] text-[#A0A0A0]">
                  <span>H:</span>
                  <input
                    aria-label="Control Bar Tinggi H"
                    type="number"
                    min={2}
                    value={round2(selBounds.height)}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) {
                        const next = computeBoundsFromReferenceEdit(selBounds, refPoint, {
                          height: Math.max(2, val),
                        });
                        onUpdateSelectedBounds({ y: next.y, height: next.height });
                      }
                    }}
                    className="w-14 bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 text-[11px] font-mono-num text-[#F2F2F2] focus:border-[#2680EB] focus:outline-none"
                  />
                </label>
                {onChangeRotation && (
                  <label className="hidden xl:flex items-center gap-1 text-[11px] text-[#A0A0A0]">
                    <span>Rot:</span>
                    <input
                      aria-label="Control Bar Rotasi"
                      type="number"
                      value={displayRotation}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (Number.isFinite(val)) onChangeRotation(val);
                      }}
                      className="w-12 bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 text-[11px] font-mono-num text-[#F2F2F2] focus:border-[#2680EB] focus:outline-none"
                    />
                    <span className="text-[10px]">°</span>
                  </label>
                )}
              </div>
              <div className="h-4 w-px bg-[#454545]" />
            </>
          )}

          {/* Illustrator-Style Fill & Stroke Swatch Boxes + Popover */}
          <div className="flex items-center gap-2 relative" ref={swatchPopoverRef}>
            {/* Fill Swatch Trigger */}
            <div className="flex items-center gap-1">
              <span className="text-[11px] text-[#A0A0A0]">Fill:</span>
              <button
                type="button"
                aria-label="Control Bar Warna Fill"
                title="Klik untuk memilih Swatch Fill atau None"
                onClick={() => setOpenColorMenu(openColorMenu === 'fill' ? null : 'fill')}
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
            </div>

            {/* Stroke Swatch Trigger */}
            <div className="flex items-center gap-1">
              <span className="text-[11px] text-[#A0A0A0]">Stroke:</span>
              <button
                type="button"
                aria-label="Control Bar Warna Stroke"
                title="Klik untuk memilih Swatch Stroke atau None"
                onClick={() => setOpenColorMenu(openColorMenu === 'stroke' ? null : 'stroke')}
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

              {/* Stroke Weight Combo */}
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
            </div>

            {/* Swatches Dropdown Popover */}
            {openColorMenu && (
              <div className="fixed mt-9 bg-[#2B2B2B] border border-[#454545] rounded-lg shadow-2xl p-2.5 z-50 w-56">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-semibold text-white">
                    {openColorMenu === 'fill' ? 'Swatches Fill' : 'Swatches Stroke'}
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
              </div>
            )}
          </div>

          <div className="h-4 w-px bg-[#454545]" />

          {/* Opacity */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-[#A0A0A0]">Opacity:</span>
            <input
              aria-label="Control Bar Opasitas"
              type="number"
              min={0}
              max={100}
              value={displayOpacity}
              onChange={(e) => onChangeOpacity(Math.min(100, Math.max(0, Number(e.target.value))))}
              className="w-12 bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 text-[11px] font-mono-num text-[#F2F2F2] focus:border-[#2680EB] focus:outline-none"
            />
            <span className="text-[10px] text-[#A0A0A0]">%</span>
          </div>

          {/* Quick Alignment Buttons */}
          {selectedObjects.length > 0 && onAlignSelected && (
            <>
              <div className="h-4 w-px bg-[#454545]" />
              <div className="hidden 2xl:flex items-center gap-0.5" role="group" aria-label="Perataan Objek Cepat">
                <button
                  type="button"
                  title="Align Left"
                  onClick={() => onAlignSelected('left')}
                  className="p-1 rounded hover:bg-[#323232] text-[#A0A0A0] hover:text-[#F2F2F2]"
                >
                  <AlignStartVertical className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Align Horizontal Center"
                  onClick={() => onAlignSelected('center')}
                  className="p-1 rounded hover:bg-[#323232] text-[#A0A0A0] hover:text-[#F2F2F2]"
                >
                  <AlignCenterVertical className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Align Right"
                  onClick={() => onAlignSelected('right')}
                  className="p-1 rounded hover:bg-[#323232] text-[#A0A0A0] hover:text-[#F2F2F2]"
                >
                  <AlignEndVertical className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Align Top"
                  onClick={() => onAlignSelected('top')}
                  className="p-1 rounded hover:bg-[#323232] text-[#A0A0A0] hover:text-[#F2F2F2]"
                >
                  <AlignStartHorizontal className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Align Vertical Center"
                  onClick={() => onAlignSelected('middle')}
                  className="p-1 rounded hover:bg-[#323232] text-[#A0A0A0] hover:text-[#F2F2F2]"
                >
                  <AlignCenterHorizontal className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Align Bottom"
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
              <div className="h-4 w-px bg-[#454545]" />
              <button
                type="button"
                onClick={onGroupSelected}
                className="px-2 py-0.5 rounded bg-[#323232] hover:bg-[#3A3A3A] border border-[#454545] text-[11px] text-[#F2F2F2] flex items-center gap-1 whitespace-nowrap"
              >
                <Group className="w-3 h-3" /> Group
              </button>
            </>
          )}
          {hasGroup && (
            <button
              type="button"
              onClick={onUngroupSelected}
              className="px-2 py-0.5 rounded bg-[#323232] hover:bg-[#3A3A3A] border border-[#454545] text-[11px] text-[#F2F2F2] flex items-center gap-1 whitespace-nowrap"
            >
              <Ungroup className="w-3 h-3" /> Ungroup
            </button>
          )}
          {expandInfo.hasText && onCreateTextOutlines && (
            <button
              type="button"
              title="Ubah Teks menjadi Path Kurva (Ctrl+Shift+O)"
              onClick={onCreateTextOutlines}
              className="px-2 py-0.5 rounded bg-[#323232] hover:bg-[#3A3A3A] border border-[#454545] text-[11px] text-[#F2F2F2] flex items-center gap-1 whitespace-nowrap"
            >
              <Type className="w-3 h-3 text-[#FF9A00]" /> Create Outlines
            </button>
          )}
          {expandInfo.canExpand && onExpandAppearance && (
            <button
              type="button"
              title="Object → Expand / Expand Appearance"
              onClick={onExpandAppearance}
              className="px-2 py-0.5 rounded bg-[#323232] hover:bg-[#3A3A3A] border border-[#454545] text-[11px] text-[#F2F2F2] flex items-center gap-1 whitespace-nowrap"
            >
              <Expand className="w-3 h-3 text-[#38BDF8]" /> {expandInfo.primaryLabel}
            </button>
          )}
          {expandInfo.hasStrokeToOutline && onOutlineStroke && (
            <button
              type="button"
              title="Ubah Garis Stroke menjadi Bentuk Tertutup (Outline Stroke)"
              onClick={onOutlineStroke}
              className="hidden xl:flex px-2 py-0.5 rounded bg-[#323232] hover:bg-[#3A3A3A] border border-[#454545] text-[11px] text-[#F2F2F2] items-center gap-1 whitespace-nowrap"
            >
              Outline Stroke
            </button>
          )}
          {primary && primary.type !== 'path' && primary.type !== 'text' && (
            <button
              type="button"
              title="Konversi Bentuk ke Path Bezier"
              onClick={onConvertToPath}
              className="hidden xl:flex px-2 py-0.5 rounded bg-[#323232] hover:bg-[#3A3A3A] border border-[#454545] text-[11px] text-[#F2F2F2] items-center gap-1 whitespace-nowrap"
            >
              <Spline className="w-3 h-3 text-[#FF9A00]" /> Convert to Path
            </button>
          )}
        </div>

        {/* Right: Smart Guides & Outline Mode Toggles */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            aria-pressed={smartGuides}
            onClick={onToggleSmartGuides}
            className={`px-2 py-0.5 rounded text-[11px] flex items-center gap-1 border transition-colors whitespace-nowrap ${
              smartGuides
                ? 'bg-[#2680EB]/15 border-[#2680EB]/60 text-[#60A5FA]'
                : 'bg-[#323232] border-[#454545] text-[#A0A0A0] hover:text-[#F2F2F2]'
            }`}
          >
            <Magnet className="w-3 h-3" /> Smart Guides
          </button>
          <button
            type="button"
            aria-pressed={outlineMode}
            onClick={onToggleOutline}
            className={`px-2 py-0.5 rounded text-[11px] flex items-center gap-1 border transition-colors whitespace-nowrap ${
              outlineMode
                ? 'bg-[#FF9A00]/15 border-[#FF9A00]/60 text-[#FF9A00]'
                : 'bg-[#323232] border-[#454545] text-[#A0A0A0] hover:text-[#F2F2F2]'
            }`}
          >
            <Eye className="w-3 h-3" /> Outline
          </button>
        </div>
      </div>
      )}
    </div>
  );
};
