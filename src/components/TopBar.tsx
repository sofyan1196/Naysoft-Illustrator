import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArchiveRestore,
  BookOpen,
  Box,
  ChevronDown,
  Cloud,
  Code2,
  Compass,
  Download,
  FilePlus2,
  FolderOpen,
  Grid3X3,
  HelpCircle,
  History,
  Image as ImageIcon,
  Info,
  Keyboard,
  Layers,
  Magnet,
  Maximize2,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Printer,
  Redo2,
  RefreshCw,
  Ruler,
  Scissors,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Type,
  Undo2,
  Users,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ArrangeMode, ToolId, WarpPresetId } from '../vector/types';
import type { DistributeMode } from '../vector/precisionTools';
import { WORKSPACE_PRESETS, WorkspacePresetId } from './WorkspaceModals';
import { BrandLogo } from './BrandLogo';

interface TopBarProps {
  title: string;
  sourceFormat?: string;
  onTitleChange: (title: string) => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  onFitArtboard: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onOpenNewDoc: () => void;
  onOpenFileModal: () => void;
  onOpenExportModal: () => void;
  onResetWorkspace: () => void;
  hasSelection: boolean;
  canClippingMask: boolean;
  hasClippingMask: boolean;
  canPaste: boolean;
  onCutSelected: () => void;
  onCopySelected: () => void;
  onPaste: () => void;
  onSelectAll: () => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onConvertToPath: () => void;
  onFlipSelected: (axis: 'horizontal' | 'vertical') => void;
  onLockSelected: () => void;
  onUnlockAll: () => void;
  onArrange: (mode: ArrangeMode) => void;
  onMakeClippingMask: () => void;
  onReleaseClippingMask: () => void;
  onOffsetPath: (offsetPx: number) => void;
  hasCompoundPath: boolean;
  onMakeCompoundPath: () => void;
  onReleaseCompoundPath: () => void;
  onOutlineStroke: () => void;
  onExpandAppearance: () => void;
  onSimplifyPath: () => void;
  onJoinPaths: () => void;
  onReversePath: () => void;
  onToggleCloseOpenPath: () => void;
  hasBlend: boolean;
  onCreateBlend: () => void;
  onReleaseBlend: () => void;
  hasLivePaint: boolean;
  onMakeLivePaintGroup: () => void;
  onExpandLivePaintGroup: () => void;
  onResetWidthProfile: () => void;
  onDetachBrush: () => void;
  onActivateFreeTransform: () => void;
  hasEnvelope: boolean;
  onApplyEnvelopePreset: (preset: WarpPresetId) => void;
  onMakeEnvelopeMesh: () => void;
  onExpandEnvelope: () => void;
  onReleaseEnvelope: () => void;
  onCreateGradientMesh: () => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  snapToGrid: boolean;
  onToggleSnap: () => void;
  snapToPixel?: boolean;
  onToggleSnapToPixel?: () => void;
  snapToPoint?: boolean;
  onToggleSnapToPoint?: () => void;
  pixelPreview?: boolean;
  onTogglePixelPreview?: () => void;
  presentationMode?: boolean;
  onTogglePresentationMode?: () => void;
  showRulers: boolean;
  onToggleRulers: () => void;
  showGuides: boolean;
  onToggleGuides: () => void;
  guidesLocked: boolean;
  onToggleGuidesLocked: () => void;
  hasGuides: boolean;
  onClearGuides: () => void;
  outlineMode: boolean;
  onToggleOutline: () => void;
  hasTextSelected: boolean;
  onSelectTool: (tool: ToolId) => void;
  onConvertTextToOutlines: () => void;
  onOpenFindReplace: () => void;
  onOpenFontManager: () => void;
  onToggleMobileInspector?: () => void;
  softProofing?: boolean;
  overprintPreview?: boolean;
  separationsEnabled?: boolean;
  showPrintMarks?: boolean;
  onToggleSoftProofing?: () => void;
  onToggleOverprintPreview?: () => void;
  onToggleSeparations?: () => void;
  onTogglePrintMarks?: () => void;
  onOpenPrintSetup?: (tab?: 'setup' | 'color' | 'preflight') => void;
  onPlaceImageFile?: (file: File) => void;
  onPlaceSampleImage?: () => void;
  onOpenImageTrace?: () => void;
  hasSymbolSelected?: boolean;
  onCreateSymbol?: () => void;
  onBreakSymbolLink?: () => void;
  onOpenPatternMaker?: () => void;
  onDeselectAll?: () => void;
  onInvertSelection?: () => void;
  onSelectSameFill?: () => void;
  onSelectSameStroke?: () => void;
  onSelectAllText?: () => void;
  onQuickDropShadow?: () => void;
  onQuickGaussianBlur?: () => void;
  onClearEffects?: () => void;
  workspacePreset?: WorkspacePresetId;
  onApplyWorkspacePreset?: (preset: WorkspacePresetId) => void;
  inspectorCollapsed?: boolean;
  onToggleInspectorCollapsed?: () => void;
  onFocusInspectorTab?: (tab: 'properties' | 'layers' | 'swatches' | 'assets') => void;
  themeMode?: 'illustrator' | 'mediumDark' | 'dark' | 'light';
  onToggleThemeMode?: () => void;
  onSelectThemeMode?: (mode: 'illustrator' | 'mediumDark' | 'dark' | 'light') => void;
  showControlBar?: boolean;
  onToggleControlBar?: () => void;
  onOpenCommandSearch?: () => void;
  onOpenShortcutSettings?: () => void;
  onOpenHelpModal?: () => void;
  onOpenRecoveryModal?: (tab?: 'recovery' | 'history' | 'benchmark') => void;
  onOpenPrintSignModal?: (tab?: 'cutContour' | 'nesting' | 'dieline' | 'barcode') => void;
  onOpenPluginModal?: () => void;
  onOpenToolbarSettings?: () => void;
  cloudUserEmail?: string | null;
  collabConnected?: boolean;
  collabParticipantCount?: number;
  onOpenCloudModal?: (tab?: 'cloudSync' | 'sharedAssets' | 'collab') => void;
  onDistribute?: (mode: DistributeMode, toArtboard?: boolean) => void;
  onOpenTransformEach?: () => void;
  onGenerateContour?: (direction: 'outward' | 'inward', steps: number, offsetPx: number) => void;
  onOpenAiVectorModal?: () => void;
  onOpenRecolorModal?: () => void;
  onOpenGraphModal?: () => void;
  onOpenMacroModal?: () => void;
  onOpenPerspectiveGridModal?: () => void;
  onCreateCompoundShape?: () => void;
  onToggleLiveRepeater?: () => void;
  onToggle3DExtrude?: () => void;
  viewRotationDeg?: number;
  onResetViewRotation?: () => void;
  onOpenUpdateModal?: () => void;
  updateAvailableVersion?: string | null;
  onOpenShowcaseGallery?: () => void;
  onStartTutorialTour?: () => void;
  onOpenAboutModal?: () => void;
  onOpenRotateModal?: () => void;
  onOpenGlyphsModal?: () => void;
  floatingPanels?: { navigator: boolean; history: boolean; appearance: boolean };
  onToggleFloatingPanel?: (panel: 'navigator' | 'history' | 'appearance') => void;
}

type MenuKey =
  | 'file'
  | 'edit'
  | 'object'
  | 'type'
  | 'select'
  | 'effect'
  | 'view'
  | 'window'
  | 'help'
  | 'workspace'
  | null;

export const TopBar: React.FC<TopBarProps> = ({
  title,
  sourceFormat,
  onTitleChange,
  zoom,
  onZoomChange,
  onFitArtboard,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onOpenNewDoc,
  onOpenFileModal,
  onOpenExportModal,
  onResetWorkspace,
  hasSelection,
  canClippingMask,
  hasClippingMask,
  canPaste,
  onCutSelected,
  onCopySelected,
  onPaste,
  onSelectAll,
  onDuplicateSelected,
  onDeleteSelected,
  onConvertToPath,
  onFlipSelected,
  onLockSelected,
  onUnlockAll,
  onArrange,
  onMakeClippingMask,
  onReleaseClippingMask,
  onOffsetPath,
  hasCompoundPath,
  onMakeCompoundPath,
  onReleaseCompoundPath,
  onOutlineStroke,
  onExpandAppearance,
  onSimplifyPath,
  onJoinPaths,
  onReversePath,
  onToggleCloseOpenPath,
  hasBlend,
  onCreateBlend,
  onReleaseBlend,
  hasLivePaint,
  onMakeLivePaintGroup,
  onExpandLivePaintGroup,
  onResetWidthProfile,
  onDetachBrush,
  onActivateFreeTransform,
  hasEnvelope,
  onApplyEnvelopePreset,
  onMakeEnvelopeMesh,
  onExpandEnvelope,
  onReleaseEnvelope,
  onCreateGradientMesh,
  showGrid,
  onToggleGrid,
  snapToGrid,
  onToggleSnap,
  snapToPixel = false,
  onToggleSnapToPixel,
  snapToPoint = false,
  onToggleSnapToPoint,
  pixelPreview = false,
  onTogglePixelPreview,
  presentationMode = false,
  onTogglePresentationMode,
  showRulers,
  onToggleRulers,
  showGuides,
  onToggleGuides,
  guidesLocked,
  onToggleGuidesLocked,
  hasGuides,
  onClearGuides,
  outlineMode,
  onToggleOutline,
  hasTextSelected,
  onSelectTool,
  onConvertTextToOutlines,
  onOpenFindReplace,
  onOpenFontManager,
  onToggleMobileInspector,
  softProofing = false,
  overprintPreview = false,
  separationsEnabled = false,
  showPrintMarks = false,
  onToggleSoftProofing,
  onToggleOverprintPreview,
  onToggleSeparations,
  onTogglePrintMarks,
  onOpenPrintSetup,
  onPlaceImageFile,
  onPlaceSampleImage,
  onOpenImageTrace,
  hasSymbolSelected = false,
  onCreateSymbol,
  onBreakSymbolLink,
  onOpenPatternMaker,
  onDeselectAll,
  onInvertSelection,
  onSelectSameFill,
  onSelectSameStroke,
  onSelectAllText,
  onQuickDropShadow,
  onQuickGaussianBlur,
  onClearEffects,
  workspacePreset = 'esensial',
  onApplyWorkspacePreset,
  inspectorCollapsed = false,
  onToggleInspectorCollapsed,
  onFocusInspectorTab,
  themeMode = 'illustrator',
  onToggleThemeMode,
  onSelectThemeMode,
  showControlBar = true,
  onToggleControlBar,
  onOpenCommandSearch,
  onOpenShortcutSettings,
  onOpenHelpModal,
  onOpenRecoveryModal,
  onOpenPrintSignModal,
  onOpenPluginModal,
  onOpenToolbarSettings,
  cloudUserEmail = null,
  collabConnected = false,
  collabParticipantCount = 0,
  onOpenCloudModal,
  onDistribute,
  onOpenTransformEach,
  onGenerateContour,
  onOpenAiVectorModal,
  onOpenRecolorModal,
  onOpenGraphModal,
  onOpenMacroModal,
  onOpenPerspectiveGridModal,
  onCreateCompoundShape,
  onToggleLiveRepeater,
  onToggle3DExtrude,
  viewRotationDeg = 0,
  onResetViewRotation,
  onOpenUpdateModal,
  updateAvailableVersion = null,
  onOpenShowcaseGallery,
  onStartTutorialTour,
  onOpenAboutModal,
  onOpenRotateModal,
  onOpenGlyphsModal,
  floatingPanels,
  onToggleFloatingPanel,
}) => {
  const [openMenu, setOpenMenu] = useState<MenuKey>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(title);
  const menuRef = useRef<HTMLDivElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftTitle(title);
  }, [title]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const inMenu = menuRef.current && menuRef.current.contains(target);
      const inWs = workspaceRef.current && workspaceRef.current.contains(target);
      if (!inMenu && !inWs) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, []);

  const commitTitle = () => {
    setEditingTitle(false);
    const trimmed = draftTitle.trim();
    if (trimmed) onTitleChange(trimmed);
    else setDraftTitle(title);
  };

  return (
    <header data-tour="topbar" className="h-9 bg-[#202020] border-b border-[#454545] px-2 flex items-center justify-between gap-2 select-none shrink-0 z-30">
      {/* Left: Brand & Illustrator 9-Menu Bar */}
      <div className="flex items-center gap-1 shrink-0" ref={menuRef}>
        <button
          type="button"
          onClick={() => onOpenAboutModal?.()}
          title="NAYSOFT VECTA — Klik untuk Tentang Aplikasi & Ekspor Logo"
          className="flex items-center gap-1.5 shrink-0 px-1 py-0.5 rounded hover:bg-[#2B2B2B] transition-colors"
        >
          <span className="hidden 2xl:inline-flex">
            <BrandLogo variant="horizontal" theme={themeMode === 'light' ? 'light' : 'dark'} size={20} />
          </span>
          <span className="inline-flex 2xl:hidden">
            <BrandLogo variant="icon" theme={themeMode === 'light' ? 'light' : 'dark'} size={22} />
          </span>
        </button>

        <nav className="hidden md:flex items-center gap-0.5 text-xs text-[#F2F2F2] relative">
          {/* File Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'file' ? null : 'file')}
              className={`px-2 py-1 rounded hover:bg-[#323232] transition-colors whitespace-nowrap shrink-0 ${
                openMenu === 'file' ? 'bg-[#323232] text-[#FF9A00]' : ''
              }`}
            >
              File
            </button>
            {openMenu === 'file' && (
              <div className="absolute left-0 top-full mt-1 w-56 bg-[#2B2B2B] border border-[#454545] rounded-lg shadow-xl py-1.5 z-50">
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onOpenNewDoc();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                >
                  <span className="flex items-center gap-2">
                    <FilePlus2 className="w-3.5 h-3.5" /> Dokumen Baru...
                  </span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+N</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onOpenFileModal();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                >
                  <span className="flex items-center gap-2">
                    <FolderOpen className="w-3.5 h-3.5" /> Buka File (.AI, .SVG, .EPS, .PSD)
                  </span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+O</span>
                </button>
                {onOpenShowcaseGallery && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenShowcaseGallery();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center gap-2"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#FF9A00]" /> Galeri Karya Contoh (6 Proyek)...
                  </button>
                )}
                {onPlaceImageFile && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      imageInputRef.current?.click();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center gap-2"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-[#38BDF8]" /> Tempatkan Gambar (PNG/JPG)...
                  </button>
                )}
                {onPlaceSampleImage && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onPlaceSampleImage();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center gap-2"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-[#10B981]" /> Sisipkan Gambar Demo (Raster)
                  </button>
                )}
                {onOpenImageTrace && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenImageTrace();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center gap-2"
                  >
                    <Wand2 className="w-3.5 h-3.5 text-[#FF9A00]" /> Image Trace (Raster → Vektor)...
                  </button>
                )}
                {onOpenAiVectorModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenAiVectorModal();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center gap-2"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" /> AI Vector Studio (Generate SVG)...
                  </button>
                )}
                <div className="my-1 border-t border-[#32353D]" />
                {onOpenPrintSetup && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenPrintSetup('setup');
                      }}
                      className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                    >
                      <span className="flex items-center gap-2">
                        <Printer className="w-3.5 h-3.5 text-[#FF9A00]" /> Setup Cetak &amp; Warna ICC...
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenPrintSetup('preflight');
                      }}
                      className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                    >
                      <span>Preflight Checker Produksi...</span>
                    </button>
                    <div className="my-1 border-t border-[#32353D]" />
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onOpenExportModal();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                >
                  <span className="flex items-center gap-2">
                    <Download className="w-3.5 h-3.5" /> Ekspor (.AI, .EPS, .PDF/X, .DXF, .PLT)
                  </span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+E</span>
                </button>
                <div className="my-1 border-t border-[#32353D]" />
                {onOpenCloudModal && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenCloudModal('cloudSync');
                      }}
                      className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center gap-2"
                    >
                      <Cloud className="w-3.5 h-3.5 text-[#38BDF8]" /> Sinkron Cloud &amp; Backup Versi...
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenCloudModal('sharedAssets');
                      }}
                      className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center gap-2"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#FF9A00]" /> Pustaka Aset Cloud Bersama...
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenCloudModal('collab');
                      }}
                      className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center gap-2"
                    >
                      <Users className="w-3.5 h-3.5 text-[#10B981]" /> Kolaborasi Live Real-Time...
                    </button>
                    <div className="my-1 border-t border-[#32353D]" />
                  </>
                )}
                {onOpenRecoveryModal && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenRecoveryModal('recovery');
                      }}
                      className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center gap-2"
                    >
                      <ArchiveRestore className="w-3.5 h-3.5 text-[#10B981]" /> Riwayat Simpan &amp; Pemulihan...
                    </button>
                    <div className="my-1 border-t border-[#32353D]" />
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onResetWorkspace();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white text-[#D1D5DB]"
                >
                  Reset ke Kanvas Contoh Awal
                </button>
              </div>
            )}
          </div>

          {/* Edit Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'edit' ? null : 'edit')}
              className={`px-2 py-1 rounded hover:bg-[#323232] transition-colors whitespace-nowrap shrink-0 ${
                openMenu === 'edit' ? 'bg-[#323232] text-[#FF9A00]' : ''
              }`}
            >
              Edit
            </button>
            {openMenu === 'edit' && (
              <div className="absolute left-0 top-full mt-1 w-48 bg-[#2B2B2B] border border-[#454545] rounded-lg shadow-xl py-1.5 z-50">
                <button
                  type="button"
                  disabled={!canUndo}
                  onClick={() => {
                    setOpenMenu(null);
                    onUndo();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40 flex items-center justify-between"
                >
                  <span className="flex items-center gap-2">
                    <Undo2 className="w-3.5 h-3.5" /> Undo
                  </span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+Z</span>
                </button>
                <button
                  type="button"
                  disabled={!canRedo}
                  onClick={() => {
                    setOpenMenu(null);
                    onRedo();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40 flex items-center justify-between"
                >
                  <span className="flex items-center gap-2">
                    <Redo2 className="w-3.5 h-3.5" /> Redo
                  </span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+Y</span>
                </button>
                <div className="my-1 border-t border-[#32353D]" />
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onCutSelected();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40 flex items-center justify-between"
                >
                  <span>Cut</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+X</span>
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onCopySelected();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40 flex items-center justify-between"
                >
                  <span>Copy</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+C</span>
                </button>
                <button
                  type="button"
                  disabled={!canPaste}
                  onClick={() => {
                    setOpenMenu(null);
                    onPaste();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40 flex items-center justify-between"
                >
                  <span>Paste</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+V</span>
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onDuplicateSelected();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40 flex items-center justify-between"
                >
                  <span>Duplikat</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+D</span>
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onDeleteSelected();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-red-600 hover:text-white disabled:opacity-40 flex items-center justify-between"
                >
                  <span className="flex items-center gap-2">
                    <Trash2 className="w-3.5 h-3.5" /> Clear / Hapus Objek
                  </span>
                  <span className="text-[10px] opacity-60 font-mono-num">Del</span>
                </button>
                <div className="my-1 border-t border-[#32353D]" />
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onOpenFindReplace();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                >
                  <span>Find and Replace...</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+F</span>
                </button>
                {onOpenRecolorModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenRecolorModal();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white"
                  >
                    Edit Colors ▸ Recolor Artwork...
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onOpenShortcutSettings?.();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white"
                >
                  Keyboard Shortcuts...
                </button>
                {onOpenRecoveryModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenRecoveryModal('history');
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2680EB] hover:text-white flex items-center gap-2"
                  >
                    <History className="w-3.5 h-3.5 text-[#60A5FA]" /> Preferences &amp; History...
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Object Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'object' ? null : 'object')}
              className={`px-2 py-1 rounded hover:bg-[#323232] transition-colors whitespace-nowrap shrink-0 ${
                openMenu === 'object' ? 'bg-[#323232] text-[#FF9A00]' : ''
              }`}
            >
              Object
            </button>
            {openMenu === 'object' && (
              <div className="absolute left-0 top-full mt-1 w-68 max-h-[75vh] overflow-y-auto bg-[#2B2B2B] border border-[#454545] rounded-lg shadow-xl py-1.5 z-50">
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onExpandAppearance();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                >
                  Expand... (Fill, Stroke, Teks, Simbol, Pola)
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onExpandAppearance();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                >
                  Expand Appearance
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onOutlineStroke();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                >
                  Outline Stroke (Garis → Bentuk)
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onConvertToPath();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                >
                  Konversi ke Path Bezier
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onOffsetPath(12);
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                >
                  Offset Path (+12 px)
                </button>
                {onOpenRecolorModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenRecolorModal();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white"
                  >
                    Recolor Artwork (Ganti Palet)...
                  </button>
                )}
                {onCreateCompoundShape && (
                  <button
                    type="button"
                    disabled={!hasSelection}
                    onClick={() => {
                      setOpenMenu(null);
                      onCreateCompoundShape();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                  >
                    Buat Compound Shape (Live)
                  </button>
                )}
                {onOpenGraphModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenGraphModal();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white"
                  >
                    Graph Tools (Grafik Data CSV)...
                  </button>
                )}
                <div className="my-1 border-t border-[#32353D]" />
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onSimplifyPath();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                >
                  Simplify Path (Haluskan Titik)
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onJoinPaths();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40 flex items-center justify-between"
                >
                  <span>Gabung Path (Join)</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+J</span>
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onReversePath();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                >
                  Balik Arah Path (Reverse)
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onToggleCloseOpenPath();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                >
                  Tutup / Buka Path
                </button>
                <div className="my-1 border-t border-[#32353D]" />
                <button
                  type="button"
                  disabled={!canClippingMask}
                  onClick={() => {
                    setOpenMenu(null);
                    onMakeCompoundPath();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40 flex items-center justify-between"
                >
                  <span>Buat Compound Path</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+8</span>
                </button>
                <button
                  type="button"
                  disabled={!hasCompoundPath}
                  onClick={() => {
                    setOpenMenu(null);
                    onReleaseCompoundPath();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40 flex items-center justify-between"
                >
                  <span>Lepas Compound Path</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+Alt+8</span>
                </button>
                <button
                  type="button"
                  disabled={!canClippingMask}
                  onClick={() => {
                    setOpenMenu(null);
                    onCreateBlend();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40 flex items-center justify-between"
                >
                  <span>Buat Blend (Live)</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+Alt+B</span>
                </button>
                <button
                  type="button"
                  disabled={!hasBlend}
                  onClick={() => {
                    setOpenMenu(null);
                    onReleaseBlend();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                >
                  Lepas Blend
                </button>
                <div className="my-1 border-t border-[#32353D]" />
                <button
                  type="button"
                  disabled={!canClippingMask}
                  onClick={() => {
                    setOpenMenu(null);
                    onMakeLivePaintGroup();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                >
                  Buat Live Paint Group
                </button>
                <button
                  type="button"
                  disabled={!hasLivePaint}
                  onClick={() => {
                    setOpenMenu(null);
                    onExpandLivePaintGroup();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                >
                  Expand Live Paint
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onResetWidthProfile();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                >
                  Reset Width Profile (Uniform)
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onDetachBrush();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                >
                  Lepas Brush ke Stroke Biasa
                </button>
                <div className="my-1 border-t border-[#32353D]" />
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onActivateFreeTransform();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40 flex items-center justify-between"
                >
                  <span>Free Transform & Perspektif</span>
                  <span className="text-[10px] opacity-60 font-mono-num">E</span>
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onApplyEnvelopePreset('arc');
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                >
                  Envelope Warp: Arc
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onMakeEnvelopeMesh();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                >
                  Envelope Mesh (Kisi 3×3)
                </button>
                <button
                  type="button"
                  disabled={!hasEnvelope}
                  onClick={() => {
                    setOpenMenu(null);
                    onExpandEnvelope();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                >
                  Expand Envelope
                </button>
                <button
                  type="button"
                  disabled={!hasEnvelope}
                  onClick={() => {
                    setOpenMenu(null);
                    onReleaseEnvelope();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                >
                  Release Envelope
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onCreateGradientMesh();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40 flex items-center justify-between"
                >
                  <span>Buat Gradient Mesh (3×3)</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Shift+U</span>
                </button>
                <div className="my-1 border-t border-[#32353D]" />
                {onCreateSymbol && (
                  <button
                    type="button"
                    disabled={!hasSelection}
                    onClick={() => {
                      setOpenMenu(null);
                      onCreateSymbol();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40 flex items-center gap-2"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#FACC15]" /> Buat Symbol dari Seleksi
                  </button>
                )}
                {onBreakSymbolLink && (
                  <button
                    type="button"
                    disabled={!hasSymbolSelected}
                    onClick={() => {
                      setOpenMenu(null);
                      onBreakSymbolLink();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                  >
                    Putus Tautan Symbol (Expand)
                  </button>
                )}
                {onOpenPatternMaker && (
                  <button
                    type="button"
                    disabled={!hasSelection}
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenPatternMaker();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                  >
                    Buat Pola Seamless (Pattern Maker)...
                  </button>
                )}
                {onOpenPrintSignModal && (
                  <>
                    <div className="my-1 border-t border-[#32353D]" />
                    <button
                      type="button"
                      disabled={!hasSelection}
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenPrintSignModal('cutContour');
                      }}
                      className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40 flex items-center gap-2"
                    >
                      <Scissors className="w-3.5 h-3.5 text-[#E11D48]" /> Buat CutContour (Sticker)...
                    </button>
                    <button
                      type="button"
                      disabled={!hasSelection}
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenPrintSignModal('nesting');
                      }}
                      className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                    >
                      Step-and-Repeat &amp; Nesting...
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenPrintSignModal('dieline');
                      }}
                      className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center gap-2"
                    >
                      <Box className="w-3.5 h-3.5 text-[#10B981]" /> Template Die-Line Kemasan...
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenPrintSignModal('barcode');
                      }}
                      className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white"
                    >
                      Buat Barcode / QR Code Vektor...
                    </button>
                  </>
                )}
                <div className="my-1 border-t border-[#32353D]" />
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onFlipSelected('horizontal');
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                >
                  Balik Horizontal (Flip H)
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onFlipSelected('vertical');
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                >
                  Balik Vertikal (Flip V)
                </button>
                {onOpenRotateModal && (
                  <button
                    type="button"
                    disabled={!hasSelection}
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenRotateModal();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2680EB] hover:text-white disabled:opacity-40 flex items-center justify-between"
                  >
                    <span>Rotate (Putar dengan Sudut &amp; Pivot)...</span>
                    <span className="text-[10px] opacity-60 font-mono-num">R</span>
                  </button>
                )}
                {onOpenTransformEach && (
                  <button
                    type="button"
                    disabled={!hasSelection}
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenTransformEach();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2680EB] hover:text-white disabled:opacity-40 flex items-center justify-between"
                  >
                    <span>Transform Each...</span>
                    <span className="text-[10px] opacity-60 font-mono-num">Ctrl+Alt+Shift+D</span>
                  </button>
                )}
                {onDistribute && (
                  <>
                    <button
                      type="button"
                      disabled={!canClippingMask}
                      onClick={() => {
                        setOpenMenu(null);
                        onDistribute('space-h', false);
                      }}
                      className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                    >
                      Distribusi Jarak Horizontal
                    </button>
                    <button
                      type="button"
                      disabled={!canClippingMask}
                      onClick={() => {
                        setOpenMenu(null);
                        onDistribute('space-v', false);
                      }}
                      className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                    >
                      Distribusi Jarak Vertikal
                    </button>
                  </>
                )}
                {onGenerateContour && (
                  <button
                    type="button"
                    disabled={!hasSelection}
                    onClick={() => {
                      setOpenMenu(null);
                      onGenerateContour('outward', 3, 8);
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                  >
                    Buat Kontur Konsentris (3 Lapis)
                  </button>
                )}
                <div className="my-1 border-t border-[#32353D]" />
                <button
                  type="button"
                  disabled={!canClippingMask}
                  onClick={() => {
                    setOpenMenu(null);
                    onMakeClippingMask();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40 flex items-center justify-between"
                >
                  <span>Buat Clipping Mask</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+7</span>
                </button>
                <button
                  type="button"
                  disabled={!hasClippingMask}
                  onClick={() => {
                    setOpenMenu(null);
                    onReleaseClippingMask();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40 flex items-center justify-between"
                >
                  <span>Lepas Clipping Mask</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+Alt+7</span>
                </button>
                <div className="my-1 border-t border-[#32353D]" />
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onArrange('front');
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40 flex items-center justify-between"
                >
                  <span>Paling Depan</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+Shift+]</span>
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onArrange('forward');
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40 flex items-center justify-between"
                >
                  <span>Majukan 1 Tingkat</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+]</span>
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onArrange('backward');
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40 flex items-center justify-between"
                >
                  <span>Mundurkan 1 Tingkat</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+[</span>
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onArrange('back');
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40 flex items-center justify-between"
                >
                  <span>Paling Belakang</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+Shift+[</span>
                </button>
                <div className="my-1 border-t border-[#32353D]" />
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onLockSelected();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40 flex items-center justify-between"
                >
                  <span>Kunci Objek Terpilih</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+2</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onUnlockAll();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                >
                  <span>Buka Kunci Semua</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+Alt+2</span>
                </button>
              </div>
            )}
          </div>

          {/* Type Menu (Adobe Illustrator parity) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'type' ? null : 'type')}
              className={`px-2 py-1 rounded hover:bg-[#323232] transition-colors whitespace-nowrap shrink-0 ${
                openMenu === 'type' ? 'bg-[#323232] text-[#FF9A00]' : ''
              }`}
            >
              Type
            </button>
            {openMenu === 'type' && (
              <div className="absolute left-0 top-full mt-1 w-64 bg-[#2B2B2B] border border-[#454545] rounded-lg shadow-xl py-1.5 z-50">
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onSelectTool('text');
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                >
                  <span className="flex items-center gap-2">
                    <Type className="w-3.5 h-3.5" /> Type Tool (Point)
                  </span>
                  <span className="text-[10px] opacity-60 font-mono-num">T</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onSelectTool('areaType');
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                >
                  <span>Area Type Tool (Paragraf)</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Area</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onSelectTool('typeOnPath');
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                >
                  <span>Type on a Path Tool</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Shift+T</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onSelectTool('verticalType');
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                >
                  <span>Vertical Type Tool</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Shift+I</span>
                </button>
                <div className="my-1 border-t border-[#32353D]" />
                <button
                  type="button"
                  disabled={!hasTextSelected}
                  onClick={() => {
                    setOpenMenu(null);
                    onConvertTextToOutlines();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40 flex items-center justify-between"
                >
                  <span>Create Outlines (Teks → Kurva)</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+Shift+O</span>
                </button>
                {onOpenGlyphsModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenGlyphsModal();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                  >
                    <span>Glyphs (Simbol &amp; Karakter)...</span>
                    <span className="text-[10px] opacity-60 font-mono-num">Alt+Shift+F11</span>
                  </button>
                )}
                <div className="my-1 border-t border-[#32353D]" />
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onOpenFindReplace();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                >
                  <span>Find and Replace...</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+F</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onOpenFontManager();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                >
                  <span>Find / Manage Fonts...</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Font</span>
                </button>
              </div>
            )}
          </div>

          {/* Select Menu (Adobe Illustrator parity) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'select' ? null : 'select')}
              className={`px-2 py-1 rounded hover:bg-[#323232] transition-colors whitespace-nowrap shrink-0 ${
                openMenu === 'select' ? 'bg-[#323232] text-[#FF9A00]' : ''
              }`}
            >
              Select
            </button>
            {openMenu === 'select' && (
              <div className="absolute left-0 top-full mt-1 w-60 bg-[#2B2B2B] border border-[#454545] rounded-lg shadow-xl py-1.5 z-50">
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onSelectAll();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                >
                  <span>All</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+A</span>
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onDeselectAll?.();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2680EB] hover:text-white disabled:opacity-40 flex items-center justify-between"
                >
                  <span>Deselect</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+Shift+A</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onInvertSelection?.();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2680EB] hover:text-white"
                >
                  Inverse
                </button>
                <div className="my-1 border-t border-[#32353D]" />
                <div className="px-3 py-1 text-[10px] text-[#9CA3AF] uppercase tracking-wider">
                  Same
                </div>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onSelectSameFill?.();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2680EB] hover:text-white disabled:opacity-40"
                >
                  Same ▸ Fill Color
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onSelectSameStroke?.();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2680EB] hover:text-white disabled:opacity-40"
                >
                  Same ▸ Stroke Color
                </button>
                <div className="my-1 border-t border-[#32353D]" />
                <div className="px-3 py-1 text-[10px] text-[#9CA3AF] uppercase tracking-wider">
                  Object
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onSelectAllText?.();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2680EB] hover:text-white"
                >
                  Object ▸ All Text Objects
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onSelectTool('magicWand');
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2680EB] hover:text-white flex items-center justify-between"
                >
                  <span>Magic Wand Tool</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Y</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onSelectTool('lasso');
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2680EB] hover:text-white flex items-center justify-between"
                >
                  <span>Lasso Tool</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Q</span>
                </button>
              </div>
            )}
          </div>

          {/* Effect Menu (Adobe Illustrator parity) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'effect' ? null : 'effect')}
              className={`px-2 py-1 rounded hover:bg-[#323232] transition-colors whitespace-nowrap shrink-0 ${
                openMenu === 'effect' ? 'bg-[#323232] text-[#FF9A00]' : ''
              }`}
            >
              Effect
            </button>
            {openMenu === 'effect' && (
              <div className="absolute left-0 top-full mt-1 w-64 bg-[#2B2B2B] border border-[#454545] rounded-lg shadow-xl py-1.5 z-50">
                <div className="px-3 py-1 text-[10px] text-[#9CA3AF] uppercase tracking-wider">
                  Stylize &amp; Blur
                </div>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onQuickDropShadow?.();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                >
                  Stylize ▸ Drop Shadow
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onQuickGaussianBlur?.();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                >
                  Blur ▸ Gaussian Blur
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    setOpenMenu(null);
                    onClearEffects?.();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-red-600 hover:text-white disabled:opacity-40"
                >
                  Clear Effects
                </button>
                <div className="my-1 border-t border-[#32353D]" />
                <div className="px-3 py-1 text-[10px] text-[#9CA3AF] uppercase tracking-wider">
                  Warp &amp; Distort
                </div>
                {(['arc', 'arch', 'bulge', 'wave', 'flag'] as WarpPresetId[]).map((wp) => (
                  <button
                    key={wp}
                    type="button"
                    disabled={!hasSelection}
                    onClick={() => {
                      setOpenMenu(null);
                      onApplyEnvelopePreset(wp);
                    }}
                    className="w-full px-3 py-1 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40 capitalize"
                  >
                    Warp ▸ {wp}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onSelectTool('liquify');
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                >
                  <span>Distort &amp; Transform ▸ Liquify Tool</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Shift+R</span>
                </button>
                {(onToggleLiveRepeater || onToggle3DExtrude) && (
                  <>
                    <div className="my-1 border-t border-[#32353D]" />
                    <div className="px-3 py-1 text-[10px] text-[#9CA3AF] uppercase tracking-wider">
                      3D &amp; Repeater
                    </div>
                    {onToggle3DExtrude && (
                      <button
                        type="button"
                        disabled={!hasSelection}
                        onClick={() => {
                          setOpenMenu(null);
                          onToggle3DExtrude();
                        }}
                        className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                      >
                        3D and Materials ▸ Extrude &amp; Bevel
                      </button>
                    )}
                    {onToggleLiveRepeater && (
                      <button
                        type="button"
                        disabled={!hasSelection}
                        onClick={() => {
                          setOpenMenu(null);
                          onToggleLiveRepeater();
                        }}
                        className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                      >
                        Repeat ▸ Radial / Grid / Mirror
                      </button>
                    )}
                  </>
                )}
                {onOpenPrintSetup && (
                  <>
                    <div className="my-1 border-t border-[#32353D]" />
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenPrintSetup('setup');
                      }}
                      className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white"
                    >
                      Document Raster Effects Settings...
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* View Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'view' ? null : 'view')}
              className={`px-2 py-1 rounded hover:bg-[#323232] transition-colors whitespace-nowrap shrink-0 ${
                openMenu === 'view' ? 'bg-[#323232] text-[#FF9A00]' : ''
              }`}
            >
              View
            </button>
            {openMenu === 'view' && (
              <div className="absolute left-0 top-full mt-1 w-60 bg-[#2B2B2B] border border-[#454545] rounded-lg shadow-xl py-1.5 z-50">
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onFitArtboard();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                >
                  <span className="flex items-center gap-2">
                    <Maximize2 className="w-3.5 h-3.5" /> Sesuaikan Layar
                  </span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+0</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onToggleOutline();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                >
                  <span>Mode Outline Wireframe</span>
                  <span className="text-[11px]">{outlineMode ? 'Aktif' : 'Mati'}</span>
                </button>
                {onTogglePixelPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onTogglePixelPreview();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                  >
                    <span>Pixel Preview (Ctrl+Alt+P)</span>
                    <span className="text-[11px]">{pixelPreview ? 'Aktif' : 'Mati'}</span>
                  </button>
                )}
                {onTogglePresentationMode && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onTogglePresentationMode();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                  >
                    <span>Mode Presentasi (Shift+F)</span>
                    <span className="text-[11px]">{presentationMode ? 'Aktif' : 'Mati'}</span>
                  </button>
                )}
                <div className="my-1 border-t border-[#32353D]" />
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onToggleGrid();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                >
                  <span className="flex items-center gap-2">
                    <Grid3X3 className="w-3.5 h-3.5" /> Tampilkan Grid
                  </span>
                  <span className="text-[11px]">{showGrid ? 'Aktif' : 'Mati'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onToggleSnap();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                >
                  <span className="flex items-center gap-2">
                    <Magnet className="w-3.5 h-3.5" /> Snap ke Grid
                  </span>
                  <span className="text-[11px]">{snapToGrid ? 'Aktif' : 'Mati'}</span>
                </button>
                {onToggleSnapToPixel && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onToggleSnapToPixel();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                  >
                    <span>Snap ke Pixel</span>
                    <span className="text-[11px]">{snapToPixel ? 'Aktif' : 'Mati'}</span>
                  </button>
                )}
                {onToggleSnapToPoint && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onToggleSnapToPoint();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                  >
                    <span>Snap ke Titik (Point)</span>
                    <span className="text-[11px]">{snapToPoint ? 'Aktif' : 'Mati'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onToggleRulers();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                >
                  <span className="flex items-center gap-2">
                    <Ruler className="w-3.5 h-3.5" /> Tampilkan Penggaris
                  </span>
                  <span className="text-[11px]">{showRulers ? 'Aktif' : 'Mati'}</span>
                </button>
                <div className="my-1 border-t border-[#32353D]" />
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onToggleGuides();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                >
                  <span>Tampilkan Guides (Ctrl+;)</span>
                  <span className="text-[11px]">{showGuides ? 'Aktif' : 'Mati'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onToggleGuidesLocked();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                >
                  <span>Kunci Guides</span>
                  <span className="text-[11px]">{guidesLocked ? 'Terkunci' : 'Bebas'}</span>
                </button>
                <button
                  type="button"
                  disabled={!hasGuides}
                  onClick={() => {
                    setOpenMenu(null);
                    onClearGuides();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-red-600 hover:text-white disabled:opacity-40"
                >
                  Hapus Semua Guides
                </button>
                <div className="my-1 border-t border-[#32353D]" />
                {onToggleSoftProofing && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onToggleSoftProofing();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                  >
                    <span>Soft Proofing (Ctrl+Alt+Y)</span>
                    <span className="text-[11px]">{softProofing ? 'Aktif' : 'Mati'}</span>
                  </button>
                )}
                {onToggleOverprintPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onToggleOverprintPreview();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                  >
                    <span>Overprint Preview</span>
                    <span className="text-[11px]">{overprintPreview ? 'Aktif' : 'Mati'}</span>
                  </button>
                )}
                {onToggleSeparations && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onToggleSeparations();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                  >
                    <span>Separations Preview</span>
                    <span className="text-[11px]">{separationsEnabled ? 'Aktif' : 'Mati'}</span>
                  </button>
                )}
                {onTogglePrintMarks && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onTogglePrintMarks();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                  >
                    <span>Bleed &amp; Crop Marks</span>
                    <span className="text-[11px]">{showPrintMarks ? 'Aktif' : 'Mati'}</span>
                  </button>
                )}
                <div className="my-1 border-t border-[#32353D]" />
                {onOpenPerspectiveGridModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenPerspectiveGridModal();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white"
                  >
                    Perspective Grid (1/2/3-Point)...
                  </button>
                )}
                {onResetViewRotation && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onResetViewRotation();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                  >
                    <span>Reset Rotasi Kanvas (0°)</span>
                    <span className="text-[10px] font-mono-num">{Math.round(viewRotationDeg)}°</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Window Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'window' ? null : 'window')}
              className={`px-2 py-1 rounded hover:bg-[#323232] transition-colors whitespace-nowrap shrink-0 ${
                openMenu === 'window' ? 'bg-[#323232] text-[#FF9A00]' : ''
              }`}
            >
              Window
            </button>
            {openMenu === 'window' && (
              <div className="absolute left-0 top-full mt-1 w-64 bg-[#2B2B2B] border border-[#454545] rounded-lg shadow-xl py-1.5 z-50">
                <div className="px-3 py-1 text-[10px] text-[#9CA3AF] uppercase tracking-wider">
                  Preset Workspace
                </div>
                {WORKSPACE_PRESETS.map((wp) => (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onApplyWorkspacePreset?.(wp.id);
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                  >
                    <span>{wp.label}</span>
                    {workspacePreset === wp.id && <span className="text-[10px] font-semibold">Aktif</span>}
                  </button>
                ))}
                <div className="my-1 border-t border-[#32353D]" />
                {onToggleControlBar && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onToggleControlBar();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                  >
                    <span>Control Bar</span>
                    <span className="text-[10px] font-semibold text-[#FF9A00]">
                      {showControlBar ? '✓ Aktif' : 'Mati'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onToggleInspectorCollapsed?.();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                >
                  <span>{inspectorCollapsed ? 'Tampilkan Panel Inspector' : 'Sembunyikan Panel Inspector'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onFocusInspectorTab?.('properties');
                  }}
                  className="w-full px-3 py-1 text-left text-xs hover:bg-[#2F80ED] hover:text-white"
                >
                  Panel Properties
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onFocusInspectorTab?.('layers');
                  }}
                  className="w-full px-3 py-1 text-left text-xs hover:bg-[#2F80ED] hover:text-white"
                >
                  Panel Layers
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onFocusInspectorTab?.('swatches');
                  }}
                  className="w-full px-3 py-1 text-left text-xs hover:bg-[#2F80ED] hover:text-white"
                >
                  Panel Swatches &amp; Color
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onFocusInspectorTab?.('assets');
                  }}
                  className="w-full px-3 py-1 text-left text-xs hover:bg-[#2F80ED] hover:text-white"
                >
                  Panel Symbols, Patterns &amp; Styles
                </button>
                {onToggleFloatingPanel && (
                  <>
                    <div className="my-1 border-t border-[#32353D]" />
                    <div className="px-3 py-1 text-[10px] text-[#9CA3AF] uppercase tracking-wider">
                      Panel Mengambang
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onToggleFloatingPanel('appearance');
                      }}
                      className="w-full px-3 py-1 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                    >
                      <span>Appearance</span>
                      {floatingPanels?.appearance && <span className="text-[10px] font-semibold text-[#FF9A00]">✓</span>}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onToggleFloatingPanel('history');
                      }}
                      className="w-full px-3 py-1 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                    >
                      <span>History</span>
                      {floatingPanels?.history && <span className="text-[10px] font-semibold text-[#FF9A00]">✓</span>}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onToggleFloatingPanel('navigator');
                      }}
                      className="w-full px-3 py-1 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                    >
                      <span>Navigator</span>
                      {floatingPanels?.navigator && <span className="text-[10px] font-semibold text-[#FF9A00]">✓</span>}
                    </button>
                  </>
                )}
                {onOpenMacroModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenMacroModal();
                    }}
                    className="w-full px-3 py-1 text-left text-xs hover:bg-[#2F80ED] hover:text-white"
                  >
                    Actions (Macro Recorder)...
                  </button>
                )}
                <div className="my-1 border-t border-[#32353D]" />
                <div className="px-3 py-1.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-[#D1D5DB]">
                    <span>UI Brightness</span>
                    <span className="text-[10px] text-[#FF9A00] font-medium">
                      {themeMode === 'illustrator'
                        ? 'Darkest'
                        : themeMode === 'mediumDark'
                          ? 'Medium Dark'
                          : themeMode === 'dark'
                            ? 'Dark'
                            : 'Light'}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(
                      [
                        { id: 'illustrator', label: 'Darkest', swatch: '#202020' },
                        { id: 'dark', label: 'Dark', swatch: '#323232' },
                        { id: 'mediumDark', label: 'Medium Dark', swatch: '#535353' },
                        { id: 'light', label: 'Light', swatch: '#EBEBEB' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        title={opt.label}
                        aria-label={`UI Brightness: ${opt.label}`}
                        onClick={() => {
                          if (onSelectThemeMode) onSelectThemeMode(opt.id);
                          else onToggleThemeMode?.();
                          setOpenMenu(null);
                        }}
                        className={`h-5 rounded border transition-transform ${
                          themeMode === opt.id
                            ? 'ring-2 ring-[#FF9A00] border-white scale-105'
                            : 'border-[#555555] hover:border-[#9CA3AF]'
                        }`}
                        style={{ backgroundColor: opt.swatch }}
                      />
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onOpenShortcutSettings?.();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2680EB] hover:text-white"
                >
                  Atur Shortcut Keyboard...
                </button>
                {onOpenToolbarSettings && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenToolbarSettings();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2680EB] hover:text-white"
                  >
                    Kustomisasi Toolbar Kiri...
                  </button>
                )}
                {onOpenPluginModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenPluginModal();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2680EB] hover:text-white flex items-center gap-2"
                  >
                    <Code2 className="w-3.5 h-3.5 text-[#FF9A00]" /> Plugin &amp; Otomasi Studio...
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Help Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'help' ? null : 'help')}
              className={`px-2 py-1 rounded hover:bg-[#323232] transition-colors whitespace-nowrap shrink-0 ${
                openMenu === 'help' ? 'bg-[#323232] text-[#FF9A00]' : ''
              }`}
            >
              Help
            </button>
            {openMenu === 'help' && (
              <div className="absolute left-0 top-full mt-1 w-64 bg-[#2B2B2B] border border-[#454545] rounded-lg shadow-xl py-1.5 z-50">
                {onOpenAboutModal && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenAboutModal();
                      }}
                      className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#FF9A00] hover:text-[#1E1E1E] font-medium flex items-center gap-2"
                    >
                      <Info className="w-3.5 h-3.5 text-[#FF9A00]" /> About Naysoft Vecta...
                    </button>
                    <div className="my-1 border-t border-[#454545]" />
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onOpenCommandSearch?.();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                >
                  <span className="flex items-center gap-2">
                    <Search className="w-3.5 h-3.5" /> Pencarian Perintah
                  </span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+K</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onOpenShortcutSettings?.();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center gap-2"
                >
                  <Keyboard className="w-3.5 h-3.5" /> Daftar &amp; Edit Shortcut...
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onOpenHelpModal?.();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center gap-2"
                >
                  <HelpCircle className="w-3.5 h-3.5" /> Panduan Studio
                </button>
                {onStartTutorialTour && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onStartTutorialTour();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center gap-2"
                  >
                    <Compass className="w-3.5 h-3.5 text-[#10B981]" /> Mulai Tur Tutorial Interaktif...
                  </button>
                )}
                {onOpenShowcaseGallery && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenShowcaseGallery();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center gap-2"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#FF9A00]" /> Galeri Karya Contoh (6 Proyek)...
                  </button>
                )}
                {onOpenRecoveryModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenRecoveryModal('benchmark');
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center gap-2"
                  >
                    <Activity className="w-3.5 h-3.5 text-[#10B981]" /> Benchmark Performa...
                  </button>
                )}
                {onOpenUpdateModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenUpdateModal();
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between gap-2"
                  >
                    <span className="flex items-center gap-2">
                      <RefreshCw className="w-3.5 h-3.5 text-[#60A5FA]" /> Cek Pembaruan (GitHub)...
                    </span>
                    {updateAvailableVersion && (
                      <span className="text-[10px] font-mono-num text-[#FF9A00]">
                        v{updateAvailableVersion}
                      </span>
                    )}
                  </button>
                )}
                <div className="my-1 border-t border-[#32353D]" />
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onResetWorkspace();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white"
                >
                  Reset Kanvas Bawaan
                </button>
              </div>
            )}
          </div>
        </nav>
      </div>

      {/* Center: Document Title (2xl+ since ControlBar already displays full doc tabs) */}
      <div className="hidden 2xl:flex flex-1 justify-center items-center gap-2 min-w-0 overflow-hidden">
        {editingTitle ? (
          <input
            aria-label="Nama Dokumen"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitTitle();
              if (e.key === 'Escape') {
                setDraftTitle(title);
                setEditingTitle(false);
              }
            }}
            autoFocus
            className="bg-[#141518] border border-[#2F80ED] rounded px-2 py-0.5 text-xs text-white focus:outline-none w-52"
          />
        ) : (
          <button
            type="button"
            onClick={() => setEditingTitle(true)}
            title="Klik untuk mengganti nama dokumen"
            className="text-xs font-medium text-[#E5E7EB] hover:text-white truncate max-w-[240px] px-2 py-1 rounded hover:bg-[#25272C] transition-colors"
          >
            {title}
          </button>
        )}
        {sourceFormat && (
          <span className="text-[11px] text-[#9CA3AF] whitespace-nowrap">
            · {sourceFormat}
          </span>
        )}
      </div>

      {/* Right: Workspace Switcher, Search, Undo/Redo, Zoom, Studio Tools & Export */}
      <div className="flex items-center gap-1 shrink-0">
        {onApplyWorkspacePreset && (
          <div className="relative hidden lg:block" ref={workspaceRef}>
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'workspace' ? null : 'workspace')}
              title="Switch Workspace (Adobe Illustrator Preset)"
              className="flex items-center gap-1 px-2 py-1 rounded bg-[#141518] border border-[#32353D] hover:border-[#60A5FA] text-[11px] text-[#E5E7EB] whitespace-nowrap shrink-0"
            >
              <Layers className="w-3 h-3 text-[#FF9A00]" />
              <span>{WORKSPACE_PRESETS.find((w) => w.id === workspacePreset)?.label ?? 'Esensial'}</span>
              <ChevronDown className="w-3 h-3 opacity-60" />
            </button>
            {openMenu === 'workspace' && (
              <div className="absolute right-0 top-full mt-1 w-56 bg-[#2B2B2B] border border-[#454545] rounded-lg shadow-xl py-1.5 z-50">
                <div className="px-3 py-1 text-[10px] text-[#9CA3AF] uppercase tracking-wider">
                  Workspace Presets
                </div>
                {WORKSPACE_PRESETS.map((wp) => (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onApplyWorkspacePreset(wp.id);
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                  >
                    <span>{wp.label}</span>
                    {workspacePreset === wp.id && (
                      <span className="text-[10px] font-semibold text-[#FF9A00]">Aktif</span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {onOpenCommandSearch && (
          <button
            type="button"
            aria-label="Pencarian Perintah (Ctrl+K)"
            title="Cari Alat & Perintah (Ctrl+K)"
            onClick={onOpenCommandSearch}
            className="hidden xl:flex items-center gap-1.5 px-2 py-1 rounded bg-[#141518] border border-[#32353D] hover:border-[#60A5FA] text-[11px] text-[#9CA3AF] hover:text-white transition-colors shrink-0 whitespace-nowrap"
          >
            <Search className="w-3 h-3 shrink-0" />
            <span className="hidden 2xl:inline">Cari...</span>
            <kbd className="text-[9px] px-1 rounded bg-[#25272C] text-[#D1D5DB] font-mono-num">Ctrl+K</kbd>
          </button>
        )}

        <div className="hidden sm:flex items-center gap-0.5">
          <button
            type="button"
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            disabled={!canUndo}
            onClick={onUndo}
            className="p-1 rounded text-[#D1D5DB] hover:bg-[#323232] disabled:opacity-35 transition-colors"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Redo"
            title="Redo (Ctrl+Y)"
            disabled={!canRedo}
            onClick={onRedo}
            className="p-1 rounded text-[#D1D5DB] hover:bg-[#323232] disabled:opacity-35 transition-colors"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="hidden sm:flex items-center bg-[#141518] border border-[#32353D] rounded px-1 py-0.5">
          <button
            type="button"
            aria-label="Perkecil Zoom"
            onClick={() => onZoomChange(Math.max(0.05, +(zoom / 1.25).toFixed(3)))}
            className="p-0.5 text-[#9CA3AF] hover:text-white"
          >
            <ZoomOut className="w-3 h-3" />
          </button>
          <button
            type="button"
            aria-label="Reset Zoom"
            onClick={onFitArtboard}
            className="px-1 text-[11px] font-mono-num text-[#E5E7EB] hover:text-white min-w-[40px] text-center"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            aria-label="Perbesar Zoom"
            onClick={() => onZoomChange(Math.min(64, +(zoom * 1.25).toFixed(3)))}
            className="p-0.5 text-[#9CA3AF] hover:text-white"
          >
            <ZoomIn className="w-3 h-3" />
          </button>
        </div>

        {onOpenAiVectorModal && (
          <button
            type="button"
            onClick={onOpenAiVectorModal}
            title="AI Vector Studio — Generate Ilustrasi & Ikon Vektor"
            className="p-1.5 rounded bg-[#25272C] hover:bg-[#32353D] border border-[#3B3F4A] text-[#F3F4F6] flex items-center gap-1 text-[11px] transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span className="hidden 2xl:inline">AI Vector</span>
          </button>
        )}

        {onOpenCloudModal && (
          <button
            type="button"
            onClick={() => onOpenCloudModal(collabConnected ? 'collab' : 'cloudSync')}
            aria-label="Cloud Sync & Kolaborasi Live"
            title={
              collabConnected
                ? `Kolaborasi Live Aktif (${collabParticipantCount} pengguna)`
                : cloudUserEmail
                  ? `Cloud Sync (${cloudUserEmail}) & Kolaborasi`
                  : 'Cloud Sync, Aset Bersama & Kolaborasi Live'
            }
            className={`p-1.5 rounded border text-[11px] font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
              collabConnected
                ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300 hover:bg-emerald-500/25'
                : 'bg-[#25272C] hover:bg-[#32353D] border-[#3B3F4A] text-[#F3F4F6]'
            }`}
          >
            <Cloud className={`w-3.5 h-3.5 ${collabConnected ? 'text-emerald-400' : 'text-[#38BDF8]'}`} />
            {collabConnected && <span className="font-mono-num text-[10px]">{collabParticipantCount}</span>}
          </button>
        )}

        {onOpenPrintSetup && (
          <button
            type="button"
            onClick={() => onOpenPrintSetup('setup')}
            aria-label="Setup Cetak & Profil Warna ICC"
            title="Setup Cetak, Profil Warna ICC & Preflight"
            className="p-1.5 rounded bg-[#25272C] hover:bg-[#32353D] border border-[#3B3F4A] text-[#F3F4F6] flex items-center transition-colors shrink-0"
          >
            <Printer className="w-3.5 h-3.5 text-[#38BDF8]" />
          </button>
        )}

        <button
          type="button"
          onClick={onOpenFileModal}
          aria-label="Buka File"
          title="Buka File (.AI, .SVG, .PDF, .EPS, .PSD)"
          className="px-2 py-1 rounded bg-[#25272C] hover:bg-[#32353D] border border-[#3B3F4A] text-[11px] font-medium text-[#F3F4F6] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
        >
          <FolderOpen className="w-3.5 h-3.5 text-[#FF9A00]" />
          <span className="hidden sm:inline">Buka</span>
        </button>

        {onOpenUpdateModal && updateAvailableVersion && (
          <button
            type="button"
            onClick={onOpenUpdateModal}
            title={`Pembaruan v${updateAvailableVersion} tersedia di GitHub Release`}
            className="px-2 py-1 rounded bg-[#331E0B] hover:bg-[#472B10] border border-[#FF9A00]/60 text-[11px] font-medium text-[#FBBF24] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3 h-3" />
            <span className="font-mono-num">v{updateAvailableVersion}</span>
          </button>
        )}

        {onOpenShowcaseGallery && (
          <button
            type="button"
            onClick={onOpenShowcaseGallery}
            title="Galeri Hasil Karya NAYSOFT VECTA"
            className="hidden md:flex p-1.5 rounded bg-[#2B2B2B] hover:bg-[#323232] border border-[#454545] text-[#F2F2F2] items-center transition-colors shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#FF9A00]" />
          </button>
        )}

        {onStartTutorialTour && (
          <button
            type="button"
            onClick={onStartTutorialTour}
            title="Tur Tutorial Interaktif Ruang Kerja"
            className="hidden md:flex p-1.5 rounded bg-[#2B2B2B] hover:bg-[#323232] border border-[#454545] text-[#F2F2F2] items-center transition-colors shrink-0"
          >
            <Compass className="w-3.5 h-3.5 text-[#10B981]" />
          </button>
        )}

        <button
          type="button"
          data-tour="export-btn"
          onClick={onOpenExportModal}
          className="px-2.5 py-1 rounded bg-[#FF9A00] hover:bg-[#FF5A1F] text-[11px] font-semibold text-[#1E1E1E] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Ekspor</span>
        </button>

        {onToggleThemeMode && (
          <button
            type="button"
            aria-label="Ganti Tema Studio"
            title={
              themeMode === 'illustrator'
                ? 'Tema Charcoal (Klik untuk Medium Dark Ai)'
                : themeMode === 'mediumDark'
                  ? 'Tema Medium Dark Ai (Klik untuk Gelap Pekat)'
                  : themeMode === 'dark'
                    ? 'Tema Gelap (Klik untuk Terang)'
                    : 'Tema Terang (Klik untuk Charcoal)'
            }
            onClick={onToggleThemeMode}
            className="hidden md:flex p-1.5 rounded bg-[#25272C] hover:bg-[#32353D] border border-[#32353D] text-[#E5E7EB]"
          >
            {themeMode === 'light' ? (
              <Moon className="w-3.5 h-3.5 text-sky-400" />
            ) : (
              <Sun
                className={`w-3.5 h-3.5 ${
                  themeMode === 'illustrator'
                    ? 'text-[#FF9A00]'
                    : themeMode === 'mediumDark'
                      ? 'text-[#E5E7EB]'
                      : 'text-amber-400'
                }`}
              />
            )}
          </button>
        )}

        {onToggleInspectorCollapsed && (
          <button
            type="button"
            aria-label={inspectorCollapsed ? 'Tampilkan Panel Kanan' : 'Sembunyikan Panel Kanan'}
            title={inspectorCollapsed ? 'Tampilkan Panel Kanan' : 'Sembunyikan Panel Kanan'}
            onClick={onToggleInspectorCollapsed}
            className="hidden lg:flex p-1.5 rounded bg-[#25272C] hover:bg-[#32353D] border border-[#32353D] text-[#E5E7EB]"
          >
            {inspectorCollapsed ? <PanelRightOpen className="w-3.5 h-3.5" /> : <PanelRightClose className="w-3.5 h-3.5" />}
          </button>
        )}

        <button
          type="button"
          aria-label="Sesuaikan Layar"
          onClick={onFitArtboard}
          className="sm:hidden p-1.5 rounded bg-[#25272C] border border-[#32353D] text-[#E5E7EB]"
        >
          <Maximize2 className="w-4 h-4" />
        </button>

        {onToggleMobileInspector && (
          <button
            type="button"
            aria-label="Buka Panel Properti"
            onClick={onToggleMobileInspector}
            className="lg:hidden p-1.5 rounded bg-[#25272C] border border-[#32353D] text-[#E5E7EB]"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        )}
      </div>

      {onPlaceImageFile && (
        <input
          ref={imageInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onPlaceImageFile(file);
            e.target.value = '';
          }}
        />
      )}
    </header>
  );
};
