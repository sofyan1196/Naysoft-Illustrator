import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Cloud,
  Compass,
  Download,
  FolderOpen,
  Home,
  LayoutGrid,
  Maximize2,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Printer,
  Redo2,
  RefreshCw,
  Search,
  Shirt,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Undo2,
} from 'lucide-react';
import { AlignMode, ArrangeMode, PathfinderOp, ToolId, WarpPresetId } from '../vector/types';
import { WARP_PRESETS } from '../vector/distortion';
import { formatDocumentTabTitle } from '../vector/precisionTools';
import type { DistributeMode } from '../vector/precisionTools';
import { ILLUSTRATOR_FONT_SIZE_PRESETS, TextCharacterPatch } from '../vector/typography';
import { WORKSPACE_PRESETS, WorkspacePresetId } from './WorkspaceModals';
import { BrandLogo } from './BrandLogo';
import type { FloatingPanelId, FloatingPanelsMap } from '../vector/windowPanels';
import type { ShortcutActionId } from '../vector/shortcuts';
import { resolveDesktopTitlebarLayout } from '../vector/appUpdater';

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
  onOpenOffsetPath?: (mode?: 'path' | 'effect', preset?: 'offset' | 'silhouette') => void;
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
  onOpenTransformDialog?: (kind: 'move' | 'scale' | 'reflect' | 'shear') => void;
  onOpenGlyphsModal?: () => void;
  floatingPanels?: Partial<FloatingPanelsMap>;
  onToggleFloatingPanel?: (panel: FloatingPanelId) => void;
  onSaveDocument?: () => void;
  onQuickExportPng?: () => void;
  onCloseActiveDoc?: () => void;
  onPasteInPlace?: () => void;
  onHideSelected?: () => void;
  onShowAll?: () => void;
  onGroupSelected?: () => void;
  onUngroupSelected?: () => void;
  onAlignSelected?: (mode: AlignMode) => void;
  onQuickPathfinder?: (op: PathfinderOp) => void;
  onAddArtboard?: () => void;
  documentColorSpace?: 'CMYK' | 'RGB';
  onChangeDocumentColorSpace?: (cs: 'CMYK' | 'RGB') => void;
  recentFontFamilies?: string[];
  activeFontSize?: number;
  onChangeTextCharacter?: (patch: TextCharacterPatch) => void;
  onChangeTextCase?: (mode: 'upper' | 'lower' | 'title' | 'sentence') => void;
  onSetTextOrientation?: (vertical: boolean) => void;
  documents?: Array<{ id: string; title: string; sourceFormat?: string }>;
  activeDocId?: string;
  onSelectDoc?: (id: string) => void;
  smartGuides?: boolean;
  onToggleSmartGuides?: () => void;
  onPasteInFront?: () => void;
  onPasteInBack?: () => void;
  onOpenSimplifyModal?: () => void;
  onOpenAverageModal?: () => void;
  onOpenSplitGridModal?: () => void;
  onOpenObjectsOnPathModal?: () => void;
  onOpenCleanUpModal?: () => void;
  onSelectSameFillAndStroke?: () => void;
  onSelectSameStrokeWeight?: () => void;
  onSelectSameOpacity?: () => void;
  onApplyLastEffect?: () => void;
  lastEffectLabel?: string | null;
  onConvertToTargetShape?: (shape: 'rect' | 'roundedRect' | 'ellipse') => void;
  onOpenCititexMockup?: () => void;
  shortcuts?: Partial<Record<ShortcutActionId, string>>;
  desktopPlatform?: string | null;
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

interface MenuItemProps {
  label: string;
  shortcut?: string;
  disabled?: boolean;
  checked?: boolean;
  onClick?: () => void;
}

const MenuItem: React.FC<MenuItemProps> = ({
  label,
  shortcut,
  disabled = false,
  checked = false,
  onClick,
}) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className="w-full px-2 py-1 text-left text-[11.5px] leading-[1.35] text-[#1A1A1A] hover:bg-[#90C8F6]/70 hover:text-[#0B0B0B] disabled:text-[#8E8E8E] disabled:hover:bg-transparent flex items-center justify-between gap-4 whitespace-nowrap transition-colors"
  >
    <span className="flex items-center gap-1.5 min-w-0">
      <span className="w-3.5 shrink-0 flex items-center justify-center text-[#2680EB]">
        {checked && <Check className="w-3 h-3 stroke-[2.5]" />}
      </span>
      <span className="truncate">{label}</span>
    </span>
    {shortcut && (
      <span className="text-[10.5px] text-[#4A4A4A] font-sans shrink-0 tabular-nums">
        {shortcut}
      </span>
    )}
  </button>
);

const MenuSep: React.FC = () => <div className="my-1 border-t border-[#D6D6D6]" />;

const MenuHeader: React.FC<{ label: string }> = ({ label }) => (
  <div className="pl-7 pr-3 py-0.5 text-[11px] text-[#7A7A7A] select-none whitespace-nowrap">
    {label}
  </div>
);

interface SubMenuProps {
  label: string;
  disabled?: boolean;
  children: React.ReactNode;
}

const SubMenu: React.FC<SubMenuProps> = ({ label, disabled = false, children }) => {
  const triggerRef = useRef<HTMLDivElement>(null);
  const flyoutRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const clearTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const openSub = () => {
    if (disabled) return;
    clearTimer();
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const flyoutW = 225;
      const preferLeft =
        rect.right + flyoutW + 8 > window.innerWidth
          ? Math.max(8, rect.left - flyoutW - 2)
          : rect.right + 1;
      const estimatedH = Math.min(window.innerHeight * 0.65, 360);
      const clampedTop = Math.max(
        8,
        Math.min(rect.top - 4, window.innerHeight - estimatedH - 12)
      );
      setCoords({ top: clampedTop, left: preferLeft });
    }
    setOpen(true);
  };

  const scheduleClose = () => {
    clearTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, 110);
  };

  useEffect(() => {
    if (!open || !flyoutRef.current || !triggerRef.current) return;
    const tRect = triggerRef.current.getBoundingClientRect();
    const fRect = flyoutRef.current.getBoundingClientRect();
    let nextTop = tRect.top - 4;
    if (nextTop + fRect.height > window.innerHeight - 10) {
      nextTop = Math.max(8, window.innerHeight - fRect.height - 10);
    }
    let nextLeft = tRect.right + 1;
    if (nextLeft + fRect.width > window.innerWidth - 8) {
      nextLeft = Math.max(8, tRect.left - fRect.width - 1);
    }
    if (Math.abs(nextTop - coords.top) > 2 || Math.abs(nextLeft - coords.left) > 2) {
      setCoords({ top: nextTop, left: nextLeft });
    }
  }, [open, coords.top, coords.left]);

  useEffect(() => () => clearTimer(), []);

  return (
    <div
      ref={triggerRef}
      className="relative"
      onMouseEnter={openSub}
      onMouseLeave={scheduleClose}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={openSub}
        className={`w-full px-2 py-1 text-left text-[11.5px] leading-[1.35] text-[#1A1A1A] disabled:text-[#8E8E8E] flex items-center justify-between gap-4 whitespace-nowrap transition-colors ${
          open && !disabled ? 'bg-[#90C8F6]/70 text-[#0B0B0B]' : 'hover:bg-[#90C8F6]/70'
        }`}
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <span className="w-3.5 shrink-0" />
          <span>{label}</span>
        </span>
        <ChevronRight className="w-3 h-3 text-[#4A4A4A] shrink-0" />
      </button>
      {open &&
        !disabled &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={flyoutRef}
            data-topbar-submenu="true"
            onMouseEnter={clearTimer}
            onMouseLeave={scheduleClose}
            style={{ top: coords.top, left: coords.left }}
            className="fixed min-w-[205px] max-w-[280px] max-h-[70vh] overflow-y-auto bg-[#F4F4F4] border border-[#BFBFBF] rounded-[2px] shadow-[0_6px_20px_rgba(0,0,0,0.35)] py-1 z-[120]"
          >
            {children}
          </div>,
          document.body
        )}
    </div>
  );
};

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
  onOpenOffsetPath,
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
  onOpenTransformDialog,
  onOpenGlyphsModal,
  onOpenCititexMockup,
  floatingPanels,
  onToggleFloatingPanel,
  onSaveDocument,
  onQuickExportPng,
  onCloseActiveDoc,
  onPasteInPlace,
  onHideSelected,
  onShowAll,
  onGroupSelected,
  onUngroupSelected,
  onAlignSelected,
  onQuickPathfinder,
  onAddArtboard,
  documentColorSpace = 'CMYK',
  onChangeDocumentColorSpace,
  recentFontFamilies = [],
  activeFontSize = 24,
  onChangeTextCharacter,
  onChangeTextCase,
  onSetTextOrientation,
  documents = [],
  activeDocId,
  onSelectDoc,
  smartGuides = true,
  onToggleSmartGuides,
  onPasteInFront,
  onPasteInBack,
  onOpenSimplifyModal,
  onOpenAverageModal,
  onOpenSplitGridModal,
  onOpenObjectsOnPathModal,
  onOpenCleanUpModal,
  onSelectSameFillAndStroke,
  onSelectSameStrokeWeight,
  onSelectSameOpacity,
  onApplyLastEffect,
  lastEffectLabel = null,
  onConvertToTargetShape,
  shortcuts,
  desktopPlatform = null,
}) => {
  const sc = (id: ShortcutActionId, fallback?: string): string | undefined => {
    if (!shortcuts) return fallback;
    const val = shortcuts[id];
    if (val === undefined) return fallback;
    return val.trim() || undefined;
  };
  const [openMenu, setOpenMenu] = useState<MenuKey>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(title);
  const [bridgePlatform, setBridgePlatform] = useState<string | null>(desktopPlatform ?? null);
  const [isWindowMaximized, setIsWindowMaximized] = useState(false);
  const [hasDesktopBridge, setHasDesktopBridge] = useState<boolean>(
    () => typeof window !== 'undefined' && Boolean(window.vektorDesktop)
  );
  const menuRef = useRef<HTMLDivElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftTitle(title);
  }, [title]);

  useEffect(() => {
    if (desktopPlatform) {
      setBridgePlatform(desktopPlatform);
    }
  }, [desktopPlatform]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const bridge = window.vektorDesktop;
    if (!bridge) {
      setHasDesktopBridge(false);
      return;
    }
    setHasDesktopBridge(true);
    let active = true;
    if (!desktopPlatform && bridge.getInfo) {
      bridge
        .getInfo()
        .then((info) => {
          if (active && info?.platform) setBridgePlatform(info.platform);
        })
        .catch(() => {});
    }
    bridge
      .isWindowMaximized?.()
      .then((maxed) => {
        if (active) setIsWindowMaximized(Boolean(maxed));
      })
      .catch(() => {});
    const unsubWinState = bridge.onWindowStateChange?.((st) => {
      if (active) setIsWindowMaximized(Boolean(st?.isMaximized));
    });
    return () => {
      active = false;
      unsubWinState?.();
    };
  }, [desktopPlatform]);

  const chromeLayout = resolveDesktopTitlebarLayout({
    isDesktop: hasDesktopBridge,
    platform: desktopPlatform ?? bridgePlatform,
    isMaximized: isWindowMaximized,
  });

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const inMenu = menuRef.current && menuRef.current.contains(target);
      const inWs = workspaceRef.current && workspaceRef.current.contains(target);
      const inPortalSubmenu =
        target instanceof Element && Boolean(target.closest('[data-topbar-submenu="true"]'));
      if (!inMenu && !inWs && !inPortalSubmenu) {
        setOpenMenu(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, []);

  const commitTitle = () => {
    setEditingTitle(false);
    const trimmed = draftTitle.trim();
    if (trimmed) onTitleChange(trimmed);
    else setDraftTitle(title);
  };

  return (
    <header
      data-tour="topbar"
      data-desktop-chrome={chromeLayout.isDesktop ? 'desktop' : 'web'}
      className={`h-[34px] bg-[#1F1F1F] border-b border-[#343434] flex items-center justify-between gap-1.5 select-none shrink-0 z-30 ${
        chromeLayout.showCaptionButtons
          ? 'pl-2 pr-0'
          : chromeLayout.showMacTrafficInset
            ? 'pl-[74px] pr-2'
            : 'px-2'
      } ${chromeLayout.enableWindowDrag ? 'nv-titlebar-drag' : ''}`}
    >
      {/* Left: Home + Ai Badge + Illustrator 9-Menu Bar + Arrange */}
      <div className="flex items-center gap-0.5 shrink-0 nv-titlebar-nodrag" ref={menuRef}>
        {onOpenShowcaseGallery && (
          <button
            type="button"
            aria-label="Home & Showcase Templates"
            title="Home — Showcase Karya & Template NAYSOFT VECTA"
            onClick={onOpenShowcaseGallery}
            className="p-1 rounded text-[#B8B8B8] hover:text-white hover:bg-[#3A3A3A] transition-colors shrink-0"
          >
            <Home className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => onOpenAboutModal?.()}
          title="NAYSOFT VECTA — Klik untuk Tentang Aplikasi & Ekspor Logo"
          className="flex items-center gap-1.5 shrink-0 px-1 py-0.5 rounded hover:bg-[#3A3A3A] transition-colors"
        >
          <span className="hidden 2xl:inline-flex">
            <BrandLogo variant="horizontal" theme={themeMode === 'light' ? 'light' : 'dark'} size={18} />
          </span>
          <span className="inline-flex 2xl:hidden">
            <BrandLogo variant="icon" theme={themeMode === 'light' ? 'light' : 'dark'} size={20} />
          </span>
        </button>

        <nav className="hidden md:flex items-center gap-0.5 text-[11.5px] text-[#E5E5E5] relative ml-0.5">
          {/* File Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'file' ? null : 'file')}
              onMouseEnter={() => openMenu && openMenu !== 'workspace' && setOpenMenu('file')}
              className={`px-2 py-1 rounded hover:bg-[#3A3A3A] transition-colors whitespace-nowrap shrink-0 ${
                openMenu === 'file' ? 'bg-[#464646] text-white' : ''
              }`}
            >
              File
            </button>
            {openMenu === 'file' && (
              <div className="absolute left-0 top-full mt-0.5 w-64 bg-[#F4F4F4] border border-[#BFBFBF] rounded-[2px] shadow-[0_8px_24px_rgba(0,0,0,0.4)] py-1 z-50">
                <MenuItem label="New..." shortcut={sc('cmd_file_new', 'Ctrl+N')} onClick={() => { setOpenMenu(null); onOpenNewDoc(); }} />
                <MenuItem label="New from Template..." shortcut={sc('cmd_file_newTemplate', 'Shift+Ctrl+N')} onClick={() => { setOpenMenu(null); onOpenShowcaseGallery?.(); }} />
                <MenuItem label="Open..." shortcut={sc('cmd_file_open', 'Ctrl+O')} onClick={() => { setOpenMenu(null); onOpenFileModal(); }} />
                <SubMenu label="Open Recent Files">
                  {documents.length > 0 ? (
                    documents.map((d) => (
                      <MenuItem
                        key={d.id}
                        label={d.title}
                        checked={d.id === activeDocId}
                        onClick={() => { setOpenMenu(null); onSelectDoc?.(d.id); }}
                      />
                    ))
                  ) : (
                    <MenuItem label="Open File Browser..." onClick={() => { setOpenMenu(null); onOpenFileModal(); }} />
                  )}
                </SubMenu>
                <MenuSep />
                <MenuItem label="Close" shortcut={sc('cmd_file_close', 'Ctrl+W')} onClick={() => { setOpenMenu(null); onCloseActiveDoc?.(); }} />
                <MenuItem label="Save" shortcut={sc('cmd_file_save', 'Ctrl+S')} onClick={() => { setOpenMenu(null); (onSaveDocument ?? onOpenExportModal)(); }} />
                <MenuItem label="Save As..." shortcut={sc('cmd_file_saveAs', 'Shift+Ctrl+S')} onClick={() => { setOpenMenu(null); onOpenExportModal(); }} />
                <MenuItem label="Save a Copy..." shortcut={sc('cmd_file_saveCopy', 'Alt+Ctrl+S')} onClick={() => { setOpenMenu(null); onOpenExportModal(); }} />
                <MenuItem label="Save as Template..." onClick={() => { setOpenMenu(null); onOpenExportModal(); }} />
                <MenuItem label="Revert" shortcut={sc('cmd_file_revert', 'F12')} onClick={() => { setOpenMenu(null); onResetWorkspace(); }} />
                <MenuSep />
                {onOpenAiVectorModal && (
                  <MenuItem label="AI Vector Studio (Tulisan Bulat & SVG)..." onClick={() => { setOpenMenu(null); onOpenAiVectorModal(); }} />
                )}
                <MenuItem
                  label="Place..."
                  shortcut={sc('cmd_file_place', 'Shift+Ctrl+P')}
                  onClick={() => {
                    setOpenMenu(null);
                    if (onPlaceImageFile) imageInputRef.current?.click();
                    else onPlaceSampleImage?.();
                  }}
                />
                <MenuSep />
                <SubMenu label="Export">
                  <MenuItem label="Export As..." shortcut={sc('cmd_file_export', 'Ctrl+E')} onClick={() => { setOpenMenu(null); onOpenExportModal(); }} />
                  <MenuItem label="Export for Screens..." shortcut={sc('cmd_file_exportScreens', 'Alt+Ctrl+E')} onClick={() => { setOpenMenu(null); onOpenExportModal(); }} />
                  <MenuItem label="Quick Export as PNG" onClick={() => { setOpenMenu(null); (onQuickExportPng ?? onOpenExportModal)(); }} />
                  <MenuItem label="Save for Web / Legacy..." onClick={() => { setOpenMenu(null); onOpenExportModal(); }} />
                </SubMenu>
                {onOpenCititexMockup && (
                  <MenuItem
                    label="Mockup Kaos & Proof Cititex..."
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenCititexMockup();
                    }}
                  />
                )}
                <MenuItem label="Package..." shortcut={sc('cmd_file_package', 'Alt+Shift+Ctrl+P')} onClick={() => { setOpenMenu(null); onOpenExportModal(); }} />
                <SubMenu label="Scripts">
                  <MenuItem label="Macro Recorder / Batch..." onClick={() => { setOpenMenu(null); onOpenMacroModal?.(); }} />
                  <MenuItem label="Plugin & Automation Studio..." onClick={() => { setOpenMenu(null); onOpenPluginModal?.(); }} />
                </SubMenu>
                <MenuSep />
                <MenuItem label="Document Setup..." shortcut={sc('cmd_file_docSetup', 'Alt+Ctrl+P')} onClick={() => { setOpenMenu(null); onOpenPrintSetup?.('setup'); }} />
                <SubMenu label="Document Color Mode">
                  <MenuItem
                    label="CMYK Color"
                    checked={documentColorSpace === 'CMYK'}
                    onClick={() => { setOpenMenu(null); onChangeDocumentColorSpace?.('CMYK'); }}
                  />
                  <MenuItem
                    label="RGB Color"
                    checked={documentColorSpace === 'RGB'}
                    onClick={() => { setOpenMenu(null); onChangeDocumentColorSpace?.('RGB'); }}
                  />
                </SubMenu>
                <MenuItem label="File Info..." shortcut={sc('cmd_file_fileInfo', 'Alt+Shift+Ctrl+I')} onClick={() => { setOpenMenu(null); onOpenPrintSetup?.('preflight'); }} />
                <MenuSep />
                <MenuItem label="Print..." shortcut={sc('cmd_file_print', 'Ctrl+P')} onClick={() => { setOpenMenu(null); onOpenPrintSetup?.('setup'); }} />
                <MenuItem label="Save & Version Recovery..." onClick={() => { setOpenMenu(null); onOpenRecoveryModal?.('recovery'); }} />
              </div>
            )}
          </div>

          {/* Edit Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'edit' ? null : 'edit')}
              onMouseEnter={() => openMenu && openMenu !== 'workspace' && setOpenMenu('edit')}
              className={`px-2 py-1 rounded hover:bg-[#3A3A3A] transition-colors whitespace-nowrap shrink-0 ${
                openMenu === 'edit' ? 'bg-[#464646] text-white' : ''
              }`}
            >
              Edit
            </button>
            {openMenu === 'edit' && (
              <div className="absolute left-0 top-full mt-0.5 w-68 bg-[#F4F4F4] border border-[#BFBFBF] rounded-[2px] shadow-[0_8px_24px_rgba(0,0,0,0.4)] py-1 z-50">
                <MenuItem label="Undo" shortcut={sc('cmd_edit_undo', 'Ctrl+Z')} disabled={!canUndo} onClick={() => { setOpenMenu(null); onUndo(); }} />
                <MenuItem label="Redo" shortcut={sc('cmd_edit_redo', 'Shift+Ctrl+Z')} disabled={!canRedo} onClick={() => { setOpenMenu(null); onRedo(); }} />
                <MenuSep />
                <MenuItem label="Cut" shortcut={sc('cmd_edit_cut', 'Ctrl+X')} disabled={!hasSelection} onClick={() => { setOpenMenu(null); onCutSelected(); }} />
                <MenuItem label="Copy" shortcut={sc('cmd_edit_copy', 'Ctrl+C')} disabled={!hasSelection} onClick={() => { setOpenMenu(null); onCopySelected(); }} />
                <MenuItem label="Paste" shortcut={sc('cmd_edit_paste', 'Ctrl+V')} disabled={!canPaste} onClick={() => { setOpenMenu(null); onPaste(); }} />
                <MenuItem label="Paste in Front" shortcut={sc('cmd_edit_pasteFront', 'Ctrl+F')} disabled={!canPaste} onClick={() => { setOpenMenu(null); (onPasteInFront ?? onPasteInPlace ?? onPaste)(); }} />
                <MenuItem label="Paste in Back" shortcut={sc('cmd_edit_pasteBack', 'Ctrl+B')} disabled={!canPaste} onClick={() => { setOpenMenu(null); (onPasteInBack ?? onPasteInPlace ?? onPaste)(); }} />
                <MenuItem label="Paste in Place" shortcut={sc('cmd_edit_pastePlace', 'Shift+Ctrl+V')} disabled={!canPaste} onClick={() => { setOpenMenu(null); (onPasteInPlace ?? onPaste)(); }} />
                <MenuItem label="Duplicate" shortcut={sc('cmd_edit_duplicate', 'Ctrl+D')} disabled={!hasSelection} onClick={() => { setOpenMenu(null); onDuplicateSelected(); }} />
                <MenuItem label="Clear" shortcut={sc('cmd_edit_clear', 'Del')} disabled={!hasSelection} onClick={() => { setOpenMenu(null); onDeleteSelected(); }} />
                <MenuSep />
                <MenuItem label="Find and Replace..." shortcut={sc('cmd_edit_findReplace', 'Shift+Ctrl+F')} onClick={() => { setOpenMenu(null); onOpenFindReplace(); }} />
                <SubMenu label="Edit Colors">
                  <MenuItem label="Recolor Artwork..." onClick={() => { setOpenMenu(null); onOpenRecolorModal?.(); }} />
                  <MenuItem label="Assign / Manage ICC Profile..." onClick={() => { setOpenMenu(null); onOpenPrintSetup?.('color'); }} />
                </SubMenu>
                <MenuSep />
                <MenuItem label="Print Presets..." onClick={() => { setOpenMenu(null); onOpenPrintSetup?.('setup'); }} />
                <MenuItem label="Perspective Grid Presets..." onClick={() => { setOpenMenu(null); onOpenPerspectiveGridModal?.(); }} />
                <MenuItem label="Color Settings..." shortcut={sc('cmd_edit_colorSettings', 'Shift+Ctrl+K')} onClick={() => { setOpenMenu(null); onOpenPrintSetup?.('color'); }} />
                <MenuItem label="Assign Profile..." onClick={() => { setOpenMenu(null); onOpenPrintSetup?.('color'); }} />
                <MenuSep />
                <MenuItem label="Keyboard Shortcuts..." shortcut={sc('cmd_edit_keyboardShortcuts', 'Alt+Shift+Ctrl+K')} onClick={() => { setOpenMenu(null); onOpenShortcutSettings?.(); }} />
                <SubMenu label="Preferences">
                  <MenuItem label="General & History..." shortcut={sc('cmd_edit_preferences', 'Ctrl+,')} onClick={() => { setOpenMenu(null); onOpenRecoveryModal?.('history'); }} />
                  <MenuItem label="User Interface..." onClick={() => { setOpenMenu(null); onToggleThemeMode?.(); }} />
                  <MenuItem label="Customize Toolbar..." onClick={() => { setOpenMenu(null); onOpenToolbarSettings?.(); }} />
                  <MenuItem label="Performance & Recovery..." onClick={() => { setOpenMenu(null); onOpenRecoveryModal?.('recovery'); }} />
                </SubMenu>
              </div>
            )}
          </div>

          {/* Object Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'object' ? null : 'object')}
              onMouseEnter={() => openMenu && openMenu !== 'workspace' && setOpenMenu('object')}
              className={`px-2 py-1 rounded hover:bg-[#3A3A3A] transition-colors whitespace-nowrap shrink-0 ${
                openMenu === 'object' ? 'bg-[#464646] text-white' : ''
              }`}
            >
              Object
            </button>
            {openMenu === 'object' && (
              <div className="absolute left-0 top-full mt-0.5 w-64 bg-[#F4F4F4] border border-[#BFBFBF] rounded-[2px] shadow-[0_8px_24px_rgba(0,0,0,0.4)] py-1 z-50">
                <SubMenu label="Transform">
                  <MenuItem label="Transform Again" shortcut={sc('cmd_edit_duplicate', 'Ctrl+D')} disabled={!hasSelection} onClick={() => { setOpenMenu(null); onDuplicateSelected(); }} />
                  <MenuItem label="Move..." shortcut={sc('cmd_object_move', 'Shift+Ctrl+M')} disabled={!hasSelection} onClick={() => { setOpenMenu(null); onOpenTransformDialog?.('move'); }} />
                  <MenuItem label="Rotate..." shortcut={sc('tool_rotate', 'R')} disabled={!hasSelection} onClick={() => { setOpenMenu(null); onOpenRotateModal?.(); }} />
                  <MenuItem label="Reflect..." shortcut={sc('tool_reflect', 'O')} disabled={!hasSelection} onClick={() => { setOpenMenu(null); onOpenTransformDialog?.('reflect'); }} />
                  <MenuItem label="Scale..." shortcut={sc('tool_scaleTool', 'S')} disabled={!hasSelection} onClick={() => { setOpenMenu(null); onOpenTransformDialog?.('scale'); }} />
                  <MenuItem label="Shear..." shortcut={sc('tool_shear', 'Shift+Q')} disabled={!hasSelection} onClick={() => { setOpenMenu(null); onOpenTransformDialog?.('shear'); }} />
                  <MenuSep />
                  <MenuItem label="Flip Horizontal" disabled={!hasSelection} onClick={() => { setOpenMenu(null); onFlipSelected('horizontal'); }} />
                  <MenuItem label="Flip Vertical" disabled={!hasSelection} onClick={() => { setOpenMenu(null); onFlipSelected('vertical'); }} />
                  <MenuItem label="Transform Each..." shortcut={sc('cmd_object_transformEach', 'Alt+Shift+Ctrl+D')} disabled={!hasSelection} onClick={() => { setOpenMenu(null); onOpenTransformEach?.(); }} />
                </SubMenu>
                <SubMenu label="Arrange">
                  <MenuItem label="Bring to Front" shortcut={sc('cmd_object_bringFront', 'Shift+Ctrl+]')} disabled={!hasSelection} onClick={() => { setOpenMenu(null); onArrange('front'); }} />
                  <MenuItem label="Bring Forward" shortcut={sc('cmd_object_bringForward', 'Ctrl+]')} disabled={!hasSelection} onClick={() => { setOpenMenu(null); onArrange('forward'); }} />
                  <MenuItem label="Send Backward" shortcut={sc('cmd_object_sendBackward', 'Ctrl+[')} disabled={!hasSelection} onClick={() => { setOpenMenu(null); onArrange('backward'); }} />
                  <MenuItem label="Send to Back" shortcut={sc('cmd_object_sendBack', 'Shift+Ctrl+[')} disabled={!hasSelection} onClick={() => { setOpenMenu(null); onArrange('back'); }} />
                </SubMenu>
                <SubMenu label="Align">
                  <MenuItem label="Horizontal Align Left" disabled={!hasSelection} onClick={() => { setOpenMenu(null); onAlignSelected?.('left'); }} />
                  <MenuItem label="Horizontal Align Center" disabled={!hasSelection} onClick={() => { setOpenMenu(null); onAlignSelected?.('center'); }} />
                  <MenuItem label="Horizontal Align Right" disabled={!hasSelection} onClick={() => { setOpenMenu(null); onAlignSelected?.('right'); }} />
                  <MenuSep />
                  <MenuItem label="Vertical Align Top" disabled={!hasSelection} onClick={() => { setOpenMenu(null); onAlignSelected?.('top'); }} />
                  <MenuItem label="Vertical Align Center" disabled={!hasSelection} onClick={() => { setOpenMenu(null); onAlignSelected?.('middle'); }} />
                  <MenuItem label="Vertical Align Bottom" disabled={!hasSelection} onClick={() => { setOpenMenu(null); onAlignSelected?.('bottom'); }} />
                  <MenuSep />
                  <MenuItem label="Distribute Horizontal" disabled={!canClippingMask} onClick={() => { setOpenMenu(null); onDistribute?.('space-h', false); }} />
                  <MenuItem label="Distribute Vertical" disabled={!canClippingMask} onClick={() => { setOpenMenu(null); onDistribute?.('space-v', false); }} />
                </SubMenu>
                <MenuSep />
                <MenuItem label="Group" shortcut={sc('cmd_object_group', 'Ctrl+G')} disabled={!canClippingMask} onClick={() => { setOpenMenu(null); onGroupSelected?.(); }} />
                <MenuItem label="Ungroup" shortcut={sc('cmd_object_ungroup', 'Shift+Ctrl+G')} disabled={!hasSelection} onClick={() => { setOpenMenu(null); onUngroupSelected?.(); }} />
                <SubMenu label="Lock">
                  <MenuItem label="Selection" shortcut={sc('cmd_object_lock', 'Ctrl+2')} disabled={!hasSelection} onClick={() => { setOpenMenu(null); onLockSelected(); }} />
                  <MenuItem label="Unlock All" shortcut={sc('cmd_object_unlockAll', 'Alt+Ctrl+2')} onClick={() => { setOpenMenu(null); onUnlockAll(); }} />
                </SubMenu>
                <SubMenu label="Hide">
                  <MenuItem label="Selection" shortcut={sc('cmd_object_hide', 'Ctrl+3')} disabled={!hasSelection} onClick={() => { setOpenMenu(null); onHideSelected?.(); }} />
                  <MenuItem label="Show All" shortcut={sc('cmd_object_showAll', 'Alt+Ctrl+3')} onClick={() => { setOpenMenu(null); onShowAll?.(); }} />
                </SubMenu>
                <MenuSep />
                <MenuItem label="Expand..." disabled={!hasSelection} onClick={() => { setOpenMenu(null); onExpandAppearance(); }} />
                <MenuItem label="Expand Appearance" disabled={!hasSelection} onClick={() => { setOpenMenu(null); onExpandAppearance(); }} />
                <MenuItem label="Create Gradient Mesh..." shortcut={sc('tool_gradientMesh', 'U')} disabled={!hasSelection} onClick={() => { setOpenMenu(null); onCreateGradientMesh(); }} />
                <MenuItem label="Flatten Transparency..." disabled={!hasSelection} onClick={() => { setOpenMenu(null); onExpandAppearance(); }} />
                <MenuSep />
                <MenuItem label="Create CutContour (Print/Cut)..." disabled={!hasSelection} onClick={() => { setOpenMenu(null); onOpenPrintSignModal?.('cutContour'); }} />
                <MenuItem label="Create Trim / Crop Marks" disabled={!hasSelection} onClick={() => { setOpenMenu(null); onGenerateContour?.('outward', 3, 8); }} />
                <MenuSep />
                <SubMenu label="Path">
                  <MenuItem label="Join" shortcut={sc('cmd_object_join', 'Ctrl+J')} disabled={!hasSelection} onClick={() => { setOpenMenu(null); onJoinPaths(); }} />
                  <MenuItem label="Average..." shortcut={sc('cmd_object_average', 'Alt+Ctrl+J')} disabled={!hasSelection} onClick={() => { setOpenMenu(null); (onOpenAverageModal ?? onSimplifyPath)(); }} />
                  <MenuItem label="Outline Stroke" disabled={!hasSelection} onClick={() => { setOpenMenu(null); onOutlineStroke(); }} />
                  <MenuItem label="Offset Path..." shortcut={sc('cmd_object_offsetPath', 'Shift+Ctrl+Q')} disabled={!hasSelection} onClick={() => { setOpenMenu(null); if (onOpenOffsetPath) onOpenOffsetPath('path', 'offset'); else onOffsetPath(12); }} />
                  <MenuItem label="Outer Outline (1 Siluet)..." disabled={!hasSelection} onClick={() => { setOpenMenu(null); onOpenOffsetPath?.('path', 'silhouette'); }} />
                  <MenuItem label="Simplify..." disabled={!hasSelection} onClick={() => { setOpenMenu(null); (onOpenSimplifyModal ?? onSimplifyPath)(); }} />
                  <MenuItem label="Split Into Grid..." disabled={!hasSelection} onClick={() => { setOpenMenu(null); onOpenSplitGridModal?.(); }} />
                  <MenuItem label="Objects on Path..." disabled={!canClippingMask} onClick={() => { setOpenMenu(null); onOpenObjectsOnPathModal?.(); }} />
                  <MenuItem label="Clean Up..." onClick={() => { setOpenMenu(null); onOpenCleanUpModal?.(); }} />
                  <MenuSep />
                  <MenuItem label="Reverse Path Direction" disabled={!hasSelection} onClick={() => { setOpenMenu(null); onReversePath(); }} />
                  <MenuItem label="Close / Open Path" disabled={!hasSelection} onClick={() => { setOpenMenu(null); onToggleCloseOpenPath(); }} />
                  <MenuSep />
                  <MenuItem label="Reset Width Profile" disabled={!hasSelection} onClick={() => { setOpenMenu(null); onResetWidthProfile(); }} />
                  <MenuItem label="Detach Brush Stroke" disabled={!hasSelection} onClick={() => { setOpenMenu(null); onDetachBrush(); }} />
                </SubMenu>
                <SubMenu label="Shape">
                  <MenuItem label="Convert to Bezier Path" disabled={!hasSelection} onClick={() => { setOpenMenu(null); onConvertToPath(); }} />
                  <MenuItem label="Make Compound Shape (Live)" disabled={!hasSelection} onClick={() => { setOpenMenu(null); onCreateCompoundShape?.(); }} />
                </SubMenu>
                <SubMenu label="Pattern">
                  <MenuItem label="Make..." disabled={!hasSelection} onClick={() => { setOpenMenu(null); onOpenPatternMaker?.(); }} />
                </SubMenu>
                <SubMenu label="Blend">
                  <MenuItem label="Make" shortcut={sc('cmd_object_blendMake', 'Alt+Ctrl+B')} disabled={!canClippingMask} onClick={() => { setOpenMenu(null); onCreateBlend(); }} />
                  <MenuItem label="Release" disabled={!hasBlend} onClick={() => { setOpenMenu(null); onReleaseBlend(); }} />
                </SubMenu>
                <SubMenu label="Envelope Distort">
                  <MenuItem label="Make with Warp..." disabled={!hasSelection} onClick={() => { setOpenMenu(null); onApplyEnvelopePreset('arc'); }} />
                  <MenuItem label="Make with Mesh (3×3)..." disabled={!hasSelection} onClick={() => { setOpenMenu(null); onMakeEnvelopeMesh(); }} />
                  <MenuItem label="Expand" disabled={!hasEnvelope} onClick={() => { setOpenMenu(null); onExpandEnvelope(); }} />
                  <MenuItem label="Release" disabled={!hasEnvelope} onClick={() => { setOpenMenu(null); onReleaseEnvelope(); }} />
                </SubMenu>
                <SubMenu label="Perspective">
                  <MenuItem label="Perspective Grid Settings..." onClick={() => { setOpenMenu(null); onOpenPerspectiveGridModal?.(); }} />
                </SubMenu>
                <SubMenu label="Live Paint">
                  <MenuItem label="Make" disabled={!canClippingMask} onClick={() => { setOpenMenu(null); onMakeLivePaintGroup(); }} />
                  <MenuItem label="Expand" disabled={!hasLivePaint} onClick={() => { setOpenMenu(null); onExpandLivePaintGroup(); }} />
                </SubMenu>
                <SubMenu label="Image Trace">
                  <MenuItem label="Make and Expand..." onClick={() => { setOpenMenu(null); onOpenImageTrace?.(); }} />
                </SubMenu>
                <MenuSep />
                <SubMenu label="Clipping Mask">
                  <MenuItem label="Make" shortcut={sc('cmd_object_clipMask', 'Ctrl+7')} disabled={!canClippingMask} onClick={() => { setOpenMenu(null); onMakeClippingMask(); }} />
                  <MenuItem label="Release" shortcut={sc('cmd_object_releaseClipMask', 'Alt+Ctrl+7')} disabled={!hasClippingMask} onClick={() => { setOpenMenu(null); onReleaseClippingMask(); }} />
                </SubMenu>
                <SubMenu label="Compound Path">
                  <MenuItem label="Make" shortcut={sc('cmd_object_compoundMake', 'Ctrl+8')} disabled={!canClippingMask} onClick={() => { setOpenMenu(null); onMakeCompoundPath(); }} />
                  <MenuItem label="Release" shortcut={sc('cmd_object_compoundRelease', 'Alt+Shift+Ctrl+8')} disabled={!hasCompoundPath} onClick={() => { setOpenMenu(null); onReleaseCompoundPath(); }} />
                </SubMenu>
                <SubMenu label="Artboards">
                  <MenuItem label="New Artboard" onClick={() => { setOpenMenu(null); onAddArtboard?.(); }} />
                  <MenuItem label="Artboard Tool" shortcut={sc('tool_artboard', 'Shift+O')} onClick={() => { setOpenMenu(null); onSelectTool('artboard'); }} />
                </SubMenu>
                <SubMenu label="Graph">
                  <MenuItem label="Graph Tools (Column / Pie / Line)..." onClick={() => { setOpenMenu(null); onOpenGraphModal?.(); }} />
                </SubMenu>
                <MenuSep />
                <MenuItem label="Collect For Export" onClick={() => { setOpenMenu(null); onOpenExportModal(); }} />
              </div>
            )}
          </div>

          {/* Type Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'type' ? null : 'type')}
              onMouseEnter={() => openMenu && openMenu !== 'workspace' && setOpenMenu('type')}
              className={`px-2 py-1 rounded hover:bg-[#3A3A3A] transition-colors whitespace-nowrap shrink-0 ${
                openMenu === 'type' ? 'bg-[#464646] text-white' : ''
              }`}
            >
              Type
            </button>
            {openMenu === 'type' && (
              <div className="absolute left-0 top-full mt-0.5 w-60 bg-[#F4F4F4] border border-[#BFBFBF] rounded-[2px] shadow-[0_8px_24px_rgba(0,0,0,0.4)] py-1 z-50">
                <MenuItem label="More from Font Manager..." shortcut={sc('cmd_type_character', 'Ctrl+T')} onClick={() => { setOpenMenu(null); onOpenFontManager(); }} />
                <SubMenu label="Font">
                  <MenuItem label="Open Font Family & Browser..." onClick={() => { setOpenMenu(null); onOpenFontManager(); }} />
                  {recentFontFamilies.map((fam) => (
                    <MenuItem key={fam} label={fam} onClick={() => { setOpenMenu(null); onChangeTextCharacter?.({ fontFamily: fam }); }} />
                  ))}
                </SubMenu>
                <SubMenu label="Recent Fonts">
                  {recentFontFamilies.length > 0 ? (
                    recentFontFamilies.map((fam) => (
                      <MenuItem key={fam} label={fam} onClick={() => { setOpenMenu(null); onChangeTextCharacter?.({ fontFamily: fam }); }} />
                    ))
                  ) : (
                    <MenuItem label="No Recent Fonts" disabled />
                  )}
                </SubMenu>
                <SubMenu label="Size">
                  {ILLUSTRATOR_FONT_SIZE_PRESETS.slice(0, 11).map((sz) => (
                    <MenuItem
                      key={sz}
                      label={`${sz} pt`}
                      checked={Math.round(activeFontSize) === sz}
                      onClick={() => { setOpenMenu(null); onChangeTextCharacter?.({ fontSize: sz }); }}
                    />
                  ))}
                </SubMenu>
                <MenuSep />
                <MenuItem label="Glyphs" shortcut={sc('cmd_type_glyphs', 'Alt+Shift+F11')} onClick={() => { setOpenMenu(null); onOpenGlyphsModal?.(); }} />
                <MenuSep />
                <MenuItem label="Type Tool (Point)" shortcut={sc('tool_text', 'T')} onClick={() => { setOpenMenu(null); onSelectTool('text'); }} />
                <MenuItem label="Area Type Tool" shortcut={sc('tool_areaType')} onClick={() => { setOpenMenu(null); onSelectTool('areaType'); }} />
                <SubMenu label="Type on a Path">
                  <MenuItem label="Type on a Path Tool" shortcut={sc('tool_typeOnPath', 'Shift+T')} onClick={() => { setOpenMenu(null); onSelectTool('typeOnPath'); }} />
                  {onOpenAiVectorModal && (
                    <MenuItem label="Tulisan Bulat & Badge Otomatis (AI Studio)..." onClick={() => { setOpenMenu(null); onOpenAiVectorModal(); }} />
                  )}
                </SubMenu>
                <MenuSep />
                <MenuItem label="Find and Replace..." shortcut={sc('cmd_edit_findReplace', 'Shift+Ctrl+F')} onClick={() => { setOpenMenu(null); onOpenFindReplace(); }} />
                <MenuItem label="Find Font..." onClick={() => { setOpenMenu(null); onOpenFontManager(); }} />
                <SubMenu label="Change Case">
                  <MenuItem label="UPPERCASE" disabled={!hasTextSelected} onClick={() => { setOpenMenu(null); onChangeTextCase?.('upper'); }} />
                  <MenuItem label="lowercase" disabled={!hasTextSelected} onClick={() => { setOpenMenu(null); onChangeTextCase?.('lower'); }} />
                  <MenuItem label="Title Case" disabled={!hasTextSelected} onClick={() => { setOpenMenu(null); onChangeTextCase?.('title'); }} />
                  <MenuItem label="Sentence case" disabled={!hasTextSelected} onClick={() => { setOpenMenu(null); onChangeTextCase?.('sentence'); }} />
                </SubMenu>
                <MenuItem label="Create Outlines" shortcut={sc('cmd_type_createOutlines', 'Shift+Ctrl+O')} disabled={!hasTextSelected} onClick={() => { setOpenMenu(null); onConvertTextToOutlines(); }} />
                <MenuSep />
                <SubMenu label="Type Orientation">
                  <MenuItem label="Horizontal" onClick={() => { setOpenMenu(null); onSetTextOrientation?.(false); }} />
                  <MenuItem label="Vertical" shortcut={sc('tool_verticalType', 'Shift+I')} onClick={() => { setOpenMenu(null); onSetTextOrientation?.(true); }} />
                </SubMenu>
              </div>
            )}
          </div>

          {/* Select Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'select' ? null : 'select')}
              onMouseEnter={() => openMenu && openMenu !== 'workspace' && setOpenMenu('select')}
              className={`px-2 py-1 rounded hover:bg-[#3A3A3A] transition-colors whitespace-nowrap shrink-0 ${
                openMenu === 'select' ? 'bg-[#464646] text-white' : ''
              }`}
            >
              Select
            </button>
            {openMenu === 'select' && (
              <div className="absolute left-0 top-full mt-0.5 w-56 bg-[#F4F4F4] border border-[#BFBFBF] rounded-[2px] shadow-[0_8px_24px_rgba(0,0,0,0.4)] py-1 z-50">
                <MenuItem label="All" shortcut={sc('cmd_select_all', 'Ctrl+A')} onClick={() => { setOpenMenu(null); onSelectAll(); }} />
                <MenuItem label="Deselect" shortcut={sc('cmd_select_deselect', 'Shift+Ctrl+A')} disabled={!hasSelection} onClick={() => { setOpenMenu(null); onDeselectAll?.(); }} />
                <MenuItem label="Inverse" shortcut={sc('cmd_select_inverse')} onClick={() => { setOpenMenu(null); onInvertSelection?.(); }} />
                <MenuSep />
                <SubMenu label="Same" disabled={!hasSelection}>
                  <MenuItem label="Fill & Stroke" onClick={() => { setOpenMenu(null); (onSelectSameFillAndStroke ?? onSelectSameFill)?.(); }} />
                  <MenuItem label="Fill Color" onClick={() => { setOpenMenu(null); onSelectSameFill?.(); }} />
                  <MenuItem label="Stroke Color" onClick={() => { setOpenMenu(null); onSelectSameStroke?.(); }} />
                  <MenuItem label="Stroke Weight" onClick={() => { setOpenMenu(null); onSelectSameStrokeWeight?.(); }} />
                  <MenuItem label="Opacity" onClick={() => { setOpenMenu(null); onSelectSameOpacity?.(); }} />
                </SubMenu>
                <SubMenu label="Object">
                  <MenuItem label="All Text Objects" shortcut={sc('cmd_select_allText')} onClick={() => { setOpenMenu(null); onSelectAllText?.(); }} />
                </SubMenu>
                <MenuSep />
                <MenuItem label="Magic Wand Tool" shortcut={sc('tool_magicWand', 'Y')} onClick={() => { setOpenMenu(null); onSelectTool('magicWand'); }} />
                <MenuItem label="Lasso Tool" shortcut={sc('tool_lasso', 'Q')} onClick={() => { setOpenMenu(null); onSelectTool('lasso'); }} />
              </div>
            )}
          </div>

          {/* Effect Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'effect' ? null : 'effect')}
              onMouseEnter={() => openMenu && openMenu !== 'workspace' && setOpenMenu('effect')}
              className={`px-2 py-1 rounded hover:bg-[#3A3A3A] transition-colors whitespace-nowrap shrink-0 ${
                openMenu === 'effect' ? 'bg-[#464646] text-white' : ''
              }`}
            >
              Effect
            </button>
            {openMenu === 'effect' && (
              <div className="absolute left-0 top-full mt-0.5 w-60 bg-[#F4F4F4] border border-[#BFBFBF] rounded-[2px] shadow-[0_8px_24px_rgba(0,0,0,0.4)] py-1 z-50">
                <MenuItem
                  label={lastEffectLabel ? `Apply ${lastEffectLabel}` : 'Apply Last Effect'}
                  shortcut={sc('cmd_effect_applyLast', 'Shift+Ctrl+E')}
                  disabled={!hasSelection}
                  onClick={() => { setOpenMenu(null); (onApplyLastEffect ?? onQuickDropShadow)?.(); }}
                />
                <MenuItem label="Clear All Effects" disabled={!hasSelection} onClick={() => { setOpenMenu(null); onClearEffects?.(); }} />
                <MenuSep />
                <MenuItem label="Document Raster Effects Settings..." onClick={() => { setOpenMenu(null); onOpenPrintSetup?.('setup'); }} />
                <MenuSep />
                <MenuHeader label="Illustrator Effects" />
                <SubMenu label="3D" disabled={!hasSelection}>
                  <MenuItem label="Extrude & Bevel..." onClick={() => { setOpenMenu(null); onToggle3DExtrude?.(); }} />
                </SubMenu>
                <SubMenu label="Convert to Shape" disabled={!hasSelection}>
                  <MenuItem label="Rectangle..." onClick={() => { setOpenMenu(null); onConvertToTargetShape?.('rect'); }} />
                  <MenuItem label="Rounded Rectangle..." onClick={() => { setOpenMenu(null); onConvertToTargetShape?.('roundedRect'); }} />
                  <MenuItem label="Ellipse..." onClick={() => { setOpenMenu(null); onConvertToTargetShape?.('ellipse'); }} />
                  <MenuSep />
                  <MenuItem label="Convert to Bezier Path" onClick={() => { setOpenMenu(null); onConvertToPath(); }} />
                </SubMenu>
                <MenuItem label="Crop Marks" disabled={!hasSelection} onClick={() => { setOpenMenu(null); onGenerateContour?.('outward', 3, 8); }} />
                <SubMenu label="Distort & Transform">
                  <MenuItem label="Free Distort / Free Transform" shortcut={sc('tool_freeTransform', 'E')} onClick={() => { setOpenMenu(null); onActivateFreeTransform(); }} />
                  <MenuItem label="Liquify / Warp Brush" shortcut={sc('tool_liquify', 'Shift+R')} onClick={() => { setOpenMenu(null); onSelectTool('liquify'); }} />
                  <MenuItem label="Transform Each..." shortcut={sc('cmd_object_transformEach', 'Alt+Shift+Ctrl+D')} disabled={!hasSelection} onClick={() => { setOpenMenu(null); onOpenTransformEach?.(); }} />
                  <MenuItem label="Repeat (Radial / Grid / Mirror)" disabled={!hasSelection} onClick={() => { setOpenMenu(null); onToggleLiveRepeater?.(); }} />
                </SubMenu>
                <SubMenu label="Path" disabled={!hasSelection}>
                  <MenuItem label="Offset Path..." onClick={() => { setOpenMenu(null); if (onOpenOffsetPath) onOpenOffsetPath('effect'); else onOffsetPath(12); }} />
                  <MenuItem label="Outline Stroke" onClick={() => { setOpenMenu(null); onOutlineStroke(); }} />
                </SubMenu>
                <SubMenu label="Pathfinder" disabled={!canClippingMask}>
                  <MenuItem label="Add / Unite" onClick={() => { setOpenMenu(null); onQuickPathfinder?.('unite'); }} />
                  <MenuItem label="Minus Front" onClick={() => { setOpenMenu(null); onQuickPathfinder?.('minus'); }} />
                  <MenuItem label="Intersect" onClick={() => { setOpenMenu(null); onQuickPathfinder?.('intersect'); }} />
                  <MenuItem label="Exclude" onClick={() => { setOpenMenu(null); onQuickPathfinder?.('exclude'); }} />
                  <MenuItem label="Divide" onClick={() => { setOpenMenu(null); onQuickPathfinder?.('divide'); }} />
                </SubMenu>
                <SubMenu label="Stylize" disabled={!hasSelection}>
                  <MenuItem label="Drop Shadow..." shortcut={sc('cmd_effect_lastDialog', 'Alt+Shift+Ctrl+E')} onClick={() => { setOpenMenu(null); onQuickDropShadow?.(); }} />
                </SubMenu>
                <SubMenu label="Warp" disabled={!hasSelection}>
                  {WARP_PRESETS.map((wp) => (
                    <MenuItem
                      key={wp.id}
                      label={`${wp.name}...`}
                      onClick={() => { setOpenMenu(null); onApplyEnvelopePreset(wp.id); }}
                    />
                  ))}
                </SubMenu>
                <MenuSep />
                <MenuHeader label="Photoshop Effects" />
                <SubMenu label="Blur" disabled={!hasSelection}>
                  <MenuItem label="Gaussian Blur..." onClick={() => { setOpenMenu(null); onQuickGaussianBlur?.(); }} />
                </SubMenu>
              </div>
            )}
          </div>

          {/* View Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'view' ? null : 'view')}
              onMouseEnter={() => openMenu && openMenu !== 'workspace' && setOpenMenu('view')}
              className={`px-2 py-1 rounded hover:bg-[#3A3A3A] transition-colors whitespace-nowrap shrink-0 ${
                openMenu === 'view' ? 'bg-[#464646] text-white' : ''
              }`}
            >
              View
            </button>
            {openMenu === 'view' && (
              <div className="absolute left-0 top-full mt-0.5 w-60 bg-[#F4F4F4] border border-[#BFBFBF] rounded-[2px] shadow-[0_8px_24px_rgba(0,0,0,0.4)] py-1 z-50">
                <MenuItem label="Outline" shortcut={sc('cmd_view_outline', 'Ctrl+Y')} checked={outlineMode} onClick={() => { setOpenMenu(null); onToggleOutline(); }} />
                <MenuItem label="Overprint Preview" shortcut={sc('cmd_view_overprint', 'Alt+Shift+Ctrl+Y')} checked={overprintPreview} onClick={() => { setOpenMenu(null); onToggleOverprintPreview?.(); }} />
                <MenuItem label="Pixel Preview" shortcut={sc('cmd_view_pixelPreview', 'Alt+Ctrl+Y')} checked={pixelPreview} onClick={() => { setOpenMenu(null); onTogglePixelPreview?.(); }} />
                <MenuSep />
                <MenuItem label="Presentation Mode" shortcut={sc('cmd_view_presentation', 'Shift+F')} checked={presentationMode} onClick={() => { setOpenMenu(null); onTogglePresentationMode?.(); }} />
                <SubMenu label="Screen Mode">
                  <MenuItem label="Normal Screen Mode" checked={!presentationMode} onClick={() => { setOpenMenu(null); if (presentationMode) onTogglePresentationMode?.(); }} />
                  <MenuItem label="Presentation Mode" shortcut={sc('cmd_view_presentation', 'Shift+F')} checked={presentationMode} onClick={() => { setOpenMenu(null); onTogglePresentationMode?.(); }} />
                </SubMenu>
                <SubMenu label="Proof Setup">
                  <MenuItem label="Document ICC Profile..." onClick={() => { setOpenMenu(null); onOpenPrintSetup?.('color'); }} />
                </SubMenu>
                <MenuItem label="Proof Colors" checked={softProofing} onClick={() => { setOpenMenu(null); onToggleSoftProofing?.(); }} />
                <MenuSep />
                <MenuItem label="Zoom In" shortcut={sc('cmd_view_zoomIn', 'Ctrl+=')} onClick={() => { setOpenMenu(null); onZoomChange(Math.min(8, zoom * 1.25)); }} />
                <MenuItem label="Zoom Out" shortcut={sc('cmd_view_zoomOut', 'Ctrl+-')} onClick={() => { setOpenMenu(null); onZoomChange(Math.max(0.1, zoom * 0.8)); }} />
                <MenuItem label="Fit Artboard in Window" shortcut={sc('cmd_view_fitArtboard', 'Ctrl+0')} onClick={() => { setOpenMenu(null); onFitArtboard(); }} />
                <MenuItem label="Actual Size" shortcut={sc('cmd_view_actualSize', 'Ctrl+1')} onClick={() => { setOpenMenu(null); onZoomChange(1); }} />
                <MenuSep />
                <MenuItem label="Show/Hide Print Tiling & Marks" checked={showPrintMarks} onClick={() => { setOpenMenu(null); onTogglePrintMarks?.(); }} />
                <MenuItem label="Separations Preview" checked={separationsEnabled} onClick={() => { setOpenMenu(null); onToggleSeparations?.(); }} />
                <MenuSep />
                <MenuItem label="Smart Guides" shortcut={sc('cmd_view_smartGuides', 'Ctrl+U')} checked={smartGuides} onClick={() => { setOpenMenu(null); onToggleSmartGuides?.(); }} />
                <SubMenu label="Perspective Grid">
                  <MenuItem label="Perspective Grid Settings..." onClick={() => { setOpenMenu(null); onOpenPerspectiveGridModal?.(); }} />
                </SubMenu>
                <SubMenu label="Rulers">
                  <MenuItem label={showRulers ? 'Hide Rulers' : 'Show Rulers'} shortcut={sc('cmd_view_rulers', 'Ctrl+R')} checked={showRulers} onClick={() => { setOpenMenu(null); onToggleRulers(); }} />
                </SubMenu>
                <SubMenu label="Guides">
                  <MenuItem label={showGuides ? 'Hide Guides' : 'Show Guides'} shortcut={sc('cmd_view_guides', 'Ctrl+;')} checked={showGuides} onClick={() => { setOpenMenu(null); onToggleGuides(); }} />
                  <MenuItem label="Lock Guides" shortcut={sc('cmd_view_lockGuides', 'Alt+Ctrl+;')} checked={guidesLocked} onClick={() => { setOpenMenu(null); onToggleGuidesLocked(); }} />
                  <MenuItem label="Clear Guides" disabled={!hasGuides} onClick={() => { setOpenMenu(null); onClearGuides(); }} />
                </SubMenu>
                <MenuSep />
                <MenuItem label={showGrid ? 'Hide Grid' : 'Show Grid'} shortcut={sc('cmd_view_grid', "Ctrl+'")} checked={showGrid} onClick={() => { setOpenMenu(null); onToggleGrid(); }} />
                <MenuItem label="Snap to Grid" shortcut={sc('cmd_view_snapGrid', "Shift+Ctrl+'")} checked={snapToGrid} onClick={() => { setOpenMenu(null); onToggleSnap(); }} />
                <MenuItem label="Snap to Pixel" checked={snapToPixel} onClick={() => { setOpenMenu(null); onToggleSnapToPixel?.(); }} />
                <MenuItem label="Snap to Point" shortcut={sc('cmd_view_snapPoint', "Alt+Ctrl+'")} checked={snapToPoint} onClick={() => { setOpenMenu(null); onToggleSnapToPoint?.(); }} />
                <MenuSep />
                <MenuItem label={`Reset Canvas Rotation (${Math.round(viewRotationDeg)}°)`} onClick={() => { setOpenMenu(null); onResetViewRotation?.(); }} />
              </div>
            )}
          </div>

          {/* Window Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'window' ? null : 'window')}
              onMouseEnter={() => openMenu && openMenu !== 'workspace' && setOpenMenu('window')}
              className={`px-2 py-1 rounded hover:bg-[#3A3A3A] transition-colors whitespace-nowrap shrink-0 ${
                openMenu === 'window' ? 'bg-[#464646] text-white' : ''
              }`}
            >
              Window
            </button>
            {openMenu === 'window' && (
              <div className="absolute left-0 top-full mt-0.5 w-64 max-h-[82vh] overflow-y-auto bg-[#F4F4F4] border border-[#BFBFBF] rounded-[2px] shadow-[0_8px_24px_rgba(0,0,0,0.4)] py-1 z-50">
                <MenuItem label="New Window" onClick={() => { setOpenMenu(null); onOpenNewDoc(); }} />
                <SubMenu label="Arrange">
                  <MenuItem label="Fit Artboard in Window" shortcut={sc('cmd_view_fitArtboard', 'Ctrl+0')} onClick={() => { setOpenMenu(null); onFitArtboard(); }} />
                  <MenuItem label="Reset Zoom (100%)" shortcut={sc('cmd_view_actualSize', 'Ctrl+1')} onClick={() => { setOpenMenu(null); onZoomChange(1); }} />
                </SubMenu>
                <SubMenu label="Workspace">
                  {WORKSPACE_PRESETS.map((wp) => (
                    <MenuItem
                      key={wp.id}
                      label={wp.label}
                      checked={workspacePreset === wp.id}
                      onClick={() => { setOpenMenu(null); onApplyWorkspacePreset?.(wp.id); }}
                    />
                  ))}
                  <MenuSep />
                  <MenuItem label="Reset Workspace" onClick={() => { setOpenMenu(null); onResetWorkspace(); }} />
                </SubMenu>
                <MenuSep />
                <MenuItem label="Control" checked={showControlBar} onClick={() => { setOpenMenu(null); onToggleControlBar?.(); }} />
                <SubMenu label="Toolbars">
                  <MenuItem label="Customize Left Toolbar..." onClick={() => { setOpenMenu(null); onOpenToolbarSettings?.(); }} />
                  <MenuItem label="Keyboard Shortcuts..." shortcut={sc('cmd_edit_keyboardShortcuts', 'Alt+Shift+Ctrl+K')} onClick={() => { setOpenMenu(null); onOpenShortcutSettings?.(); }} />
                </SubMenu>
                <MenuSep />
                <MenuItem label="Actions" onClick={() => { setOpenMenu(null); onOpenMacroModal?.(); }} />
                <MenuItem label="Align" shortcut={sc('cmd_window_align', 'Shift+F7')} checked={Boolean(floatingPanels?.align)} onClick={() => { setOpenMenu(null); onToggleFloatingPanel?.('align'); }} />
                <MenuItem label="Appearance" shortcut={sc('cmd_window_appearance', 'Shift+F6')} checked={Boolean(floatingPanels?.appearance)} onClick={() => { setOpenMenu(null); onToggleFloatingPanel?.('appearance'); }} />
                <MenuItem label="Artboards" onClick={() => { setOpenMenu(null); onDeselectAll?.(); onFocusInspectorTab?.('properties'); }} />
                <MenuItem label="Asset Export" onClick={() => { setOpenMenu(null); onOpenExportModal(); }} />
                <MenuItem label="Brushes" shortcut={sc('cmd_window_brushes', 'F5')} checked={Boolean(floatingPanels?.brushes)} onClick={() => { setOpenMenu(null); onToggleFloatingPanel?.('brushes'); }} />
                <MenuItem label="Color" shortcut={sc('cmd_window_color', 'F6')} checked={Boolean(floatingPanels?.color)} onClick={() => { setOpenMenu(null); onToggleFloatingPanel?.('color'); }} />
                <MenuItem label="Color Guide / Themes" shortcut={sc('cmd_window_colorGuide', 'Shift+F3')} checked={Boolean(floatingPanels?.colorGuide)} onClick={() => { setOpenMenu(null); onToggleFloatingPanel?.('colorGuide'); }} />
                <MenuItem label="Gradient" shortcut={sc('cmd_window_gradient', 'Ctrl+F9')} checked={Boolean(floatingPanels?.gradient)} onClick={() => { setOpenMenu(null); onToggleFloatingPanel?.('gradient'); }} />
                <MenuItem label="Graphic Styles" shortcut={sc('cmd_window_graphicStyles', 'Shift+F5')} checked={Boolean(floatingPanels?.graphicStyles)} onClick={() => { setOpenMenu(null); onToggleFloatingPanel?.('graphicStyles'); }} />
                <MenuItem label="History" checked={Boolean(floatingPanels?.history)} onClick={() => { setOpenMenu(null); onToggleFloatingPanel?.('history'); }} />
                <MenuItem label="Image Trace" onClick={() => { setOpenMenu(null); onOpenImageTrace?.(); }} />
                <MenuItem label="Info" shortcut={sc('cmd_window_info', 'Ctrl+F8')} checked={Boolean(floatingPanels?.transform)} onClick={() => { setOpenMenu(null); onToggleFloatingPanel?.('transform'); }} />
                <MenuItem label="Layers" shortcut={sc('cmd_window_layers', 'F7')} onClick={() => { setOpenMenu(null); onFocusInspectorTab?.('layers'); }} />
                <MenuItem label="Libraries" onClick={() => { setOpenMenu(null); onFocusInspectorTab?.('assets'); }} />
                <MenuItem label="Magic Wand" onClick={() => { setOpenMenu(null); onSelectTool('magicWand'); }} />
                <MenuItem label="Navigator" checked={Boolean(floatingPanels?.navigator)} onClick={() => { setOpenMenu(null); onToggleFloatingPanel?.('navigator'); }} />
                <MenuItem label="Pathfinder" shortcut={sc('cmd_window_pathfinder', 'Shift+Ctrl+F9')} checked={Boolean(floatingPanels?.pathfinder)} onClick={() => { setOpenMenu(null); onToggleFloatingPanel?.('pathfinder'); }} />
                <MenuItem label="Pattern Options" onClick={() => { setOpenMenu(null); onOpenPatternMaker?.(); }} />
                <MenuItem label="Properties" checked={!inspectorCollapsed} onClick={() => { setOpenMenu(null); onFocusInspectorTab?.('properties'); }} />
                <MenuItem label="Separations Preview" checked={separationsEnabled} onClick={() => { setOpenMenu(null); onToggleSeparations?.(); }} />
                <MenuItem label="Stroke" shortcut={sc('cmd_window_stroke', 'Ctrl+F10')} checked={Boolean(floatingPanels?.stroke)} onClick={() => { setOpenMenu(null); onToggleFloatingPanel?.('stroke'); }} />
                <MenuItem label="Swatches" onClick={() => { setOpenMenu(null); onFocusInspectorTab?.('swatches'); }} />
                <MenuItem label="Symbols" shortcut={sc('cmd_window_symbols', 'Shift+Ctrl+F11')} onClick={() => { setOpenMenu(null); onFocusInspectorTab?.('assets'); }} />
                <MenuItem label="Transform" shortcut={sc('cmd_window_transform', 'Shift+F8')} checked={Boolean(floatingPanels?.transform)} onClick={() => { setOpenMenu(null); onToggleFloatingPanel?.('transform'); }} />
                <SubMenu label="Type">
                  <MenuItem label="Character & Font Manager" shortcut={sc('cmd_type_character', 'Ctrl+T')} onClick={() => { setOpenMenu(null); onOpenFontManager(); }} />
                  <MenuItem label="Glyphs" shortcut={sc('cmd_type_glyphs', 'Alt+Shift+F11')} onClick={() => { setOpenMenu(null); onOpenGlyphsModal?.(); }} />
                </SubMenu>
                <MenuSep />
                <SubMenu label="Brush Libraries">
                  <MenuItem label="Artistic & Calligraphy" onClick={() => { setOpenMenu(null); onSelectTool('brush'); onToggleFloatingPanel?.('brushes'); }} />
                  <MenuItem label="Pattern & Scatter Brushes" onClick={() => { setOpenMenu(null); onSelectTool('brush'); onToggleFloatingPanel?.('brushes'); }} />
                </SubMenu>
                <SubMenu label="Graphic Style Libraries">
                  {['3D Effects', 'Artistic Effects', 'Buttons and Rollovers', 'Illuminate Styles', 'Neon Effects', 'Textures', 'Type Effects'].map((gs) => (
                    <MenuItem key={gs} label={gs} onClick={() => { setOpenMenu(null); onToggleFloatingPanel?.('graphicStyles'); }} />
                  ))}
                </SubMenu>
                <SubMenu label="Swatch Libraries">
                  <MenuItem label="Default Print & Global Swatches" onClick={() => { setOpenMenu(null); onFocusInspectorTab?.('swatches'); }} />
                  <MenuItem label="Spot & Packaging Inks" onClick={() => { setOpenMenu(null); onFocusInspectorTab?.('swatches'); }} />
                </SubMenu>
                <SubMenu label="Symbol Libraries">
                  <MenuItem label="Vector Badges & Icons" onClick={() => { setOpenMenu(null); onFocusInspectorTab?.('assets'); }} />
                </SubMenu>
                <MenuSep />
                <div className="px-2 py-1 space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-[#4A4A4A] px-2">
                    <span>UI Brightness</span>
                    <span className="font-semibold text-[#1A1A1A]">
                      {themeMode === 'illustrator' ? 'Darkest' : themeMode === 'mediumDark' ? 'Medium Dark' : themeMode === 'dark' ? 'Dark' : 'Light'}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 px-2">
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
                        className={`h-4 rounded border transition-transform ${
                          themeMode === opt.id ? 'ring-2 ring-[#2680EB] border-[#2680EB] scale-105' : 'border-[#8E8E8E]'
                        }`}
                        style={{ backgroundColor: opt.swatch }}
                      />
                    ))}
                  </div>
                </div>
                {documents.length > 0 && (
                  <>
                    <MenuSep />
                    {documents.map((d) => (
                      <MenuItem
                        key={d.id}
                        label={formatDocumentTabTitle(d.title, zoom, documentColorSpace, outlineMode, d.sourceFormat)}
                        checked={d.id === activeDocId}
                        onClick={() => { setOpenMenu(null); onSelectDoc?.(d.id); }}
                      />
                    ))}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Help Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'help' ? null : 'help')}
              onMouseEnter={() => openMenu && openMenu !== 'workspace' && setOpenMenu('help')}
              className={`px-2 py-1 rounded hover:bg-[#3A3A3A] transition-colors whitespace-nowrap shrink-0 ${
                openMenu === 'help' ? 'bg-[#464646] text-white' : ''
              }`}
            >
              Help
            </button>
            {openMenu === 'help' && (
              <div className="absolute left-0 top-full mt-0.5 w-60 bg-[#F4F4F4] border border-[#BFBFBF] rounded-[2px] shadow-[0_8px_24px_rgba(0,0,0,0.4)] py-1 z-50">
                {onOpenAboutModal && (
                  <>
                    <MenuItem label="About Naysoft Vecta..." onClick={() => { setOpenMenu(null); onOpenAboutModal(); }} />
                    <MenuSep />
                  </>
                )}
                <MenuItem label="Search Tools & Commands..." shortcut={sc('cmd_help_search', 'Ctrl+K')} onClick={() => { setOpenMenu(null); onOpenCommandSearch?.(); }} />
                <MenuItem label="Keyboard Shortcuts..." shortcut={sc('cmd_edit_keyboardShortcuts', 'Alt+Shift+Ctrl+K')} onClick={() => { setOpenMenu(null); onOpenShortcutSettings?.(); }} />
                <MenuItem label="Studio Help & Reference" onClick={() => { setOpenMenu(null); onOpenHelpModal?.(); }} />
                {onStartTutorialTour && (
                  <MenuItem label="Interactive Workspace Tour..." onClick={() => { setOpenMenu(null); onStartTutorialTour(); }} />
                )}
                {onOpenShowcaseGallery && (
                  <MenuItem label="Templates & Showcase Gallery..." onClick={() => { setOpenMenu(null); onOpenShowcaseGallery(); }} />
                )}
                {onOpenRecoveryModal && (
                  <MenuItem label="Performance Benchmark..." onClick={() => { setOpenMenu(null); onOpenRecoveryModal('benchmark'); }} />
                )}
                {onOpenUpdateModal && (
                  <MenuItem
                    label={updateAvailableVersion ? `Check for Updates (v${updateAvailableVersion})...` : 'Check for Updates...'}
                    onClick={() => { setOpenMenu(null); onOpenUpdateModal(); }}
                  />
                )}
                <MenuSep />
                <MenuItem label="Reset Default Document" onClick={() => { setOpenMenu(null); onResetWorkspace(); }} />
              </div>
            )}
          </div>

          <div className="h-3.5 w-px bg-[#424242] mx-1" />
          <button
            type="button"
            aria-label="Arrange Documents / Fit Artboard"
            title="Fit Artboard in Window (Ctrl+0)"
            onClick={onFitArtboard}
            className="p-1 rounded text-[#B8B8B8] hover:text-white hover:bg-[#3A3A3A] transition-colors shrink-0"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
        </nav>
      </div>

      {/* Center: Draggable Titlebar Spacer + Document Title (2xl+ since ControlBar already displays doc tabs) */}
      <div
        data-testid="topbar-drag-region"
        onDoubleClick={() => {
          if (chromeLayout.enableWindowDrag) {
            void window.vektorDesktop?.toggleMaximizeWindow?.();
          }
        }}
        className="flex-1 h-full min-w-[24px] flex justify-center items-center gap-2 overflow-hidden"
      >
        <div className="hidden 2xl:flex items-center gap-2 min-w-0 nv-titlebar-nodrag">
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
      </div>

      {/* Right: Workspace Switcher, Search, Clean Illustrator Controls & Native Window Caption */}
      <div className="flex items-center gap-1 h-full shrink-0 nv-titlebar-nodrag">
        {onApplyWorkspacePreset && (
          <div className="relative hidden lg:block" ref={workspaceRef}>
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'workspace' ? null : 'workspace')}
              title="Switch Workspace"
              className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-transparent hover:bg-[#3A3A3A] border border-transparent hover:border-[#4A4A4A] text-[11px] text-[#E0E0E0] whitespace-nowrap shrink-0 transition-colors"
            >
              <span>{WORKSPACE_PRESETS.find((w) => w.id === workspacePreset)?.label ?? 'Essentials'}</span>
              <ChevronDown className="w-3 h-3 opacity-70" />
            </button>
            {openMenu === 'workspace' && (
              <div className="absolute right-0 top-full mt-1 w-56 bg-[#2B2B2B] border border-[#454545] rounded-lg shadow-xl py-1.5 z-50">
                <div className="px-3 py-1 text-[10px] text-[#9CA3AF] uppercase tracking-wider">
                  Workspace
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
                      <span className="text-[10px] font-semibold text-[#FF9A00]">Active</span>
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
            title="Search Tools & Commands (Ctrl+K)"
            onClick={onOpenCommandSearch}
            className="hidden xl:flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#222222] border border-[#424242] hover:border-[#60A5FA] text-[11px] text-[#B0B0B0] hover:text-white transition-colors shrink-0 whitespace-nowrap min-w-[136px] justify-between"
          >
            <span className="flex items-center gap-1.5">
              <Search className="w-3 h-3 shrink-0 opacity-80" />
              <span>Search Tools...</span>
            </span>
            <kbd className="text-[9px] text-[#8E8E8E] font-mono-num">Ctrl+K</kbd>
          </button>
        )}

        <div className="hidden sm:flex items-center gap-0.5 ml-0.5">
          <button
            type="button"
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            disabled={!canUndo}
            onClick={onUndo}
            className="p-1 rounded text-[#B8B8B8] hover:text-white hover:bg-[#3A3A3A] disabled:opacity-35 transition-colors"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Redo"
            title="Redo (Ctrl+Y)"
            disabled={!canRedo}
            onClick={onRedo}
            className="p-1 rounded text-[#B8B8B8] hover:text-white hover:bg-[#3A3A3A] disabled:opacity-35 transition-colors"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenFileModal}
          aria-label="Buka File"
          title="Open File (.AI, .SVG, .PDF, .EPS, .PSD)"
          className="px-2 py-0.5 rounded bg-[#363636] hover:bg-[#444444] border border-[#4A4A4A] text-[11px] text-[#E5E5E5] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
        >
          <FolderOpen className="w-3 h-3 text-[#C8C8C8]" />
          <span className="hidden sm:inline">Open</span>
        </button>

        <button
          type="button"
          data-tour="export-btn"
          onClick={onOpenExportModal}
          aria-label="Ekspor"
          title="Export Artwork (.AI, .SVG, .PDF, .EPS, .PNG)"
          className="px-2 py-0.5 rounded bg-[#2680EB] hover:bg-[#1D6FE0] text-[11px] font-medium text-white flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3 h-3" />
          <span>Export</span>
        </button>

        {onOpenCititexMockup && (
          <button
            type="button"
            onClick={onOpenCititexMockup}
            aria-label="Mockup Kaos & Proof Cititex"
            title="Mockup Kaos Lokal & Kartu Proof Cititex"
            className="px-2 py-0.5 rounded bg-[#FF9A00]/15 hover:bg-[#FF9A00]/25 border border-[#FF9A00]/45 text-[11px] font-medium text-[#FFB84D] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
          >
            <Shirt className="w-3 h-3 text-[#FF9A00]" />
            <span className="hidden md:inline">Mockup Cititex</span>
          </button>
        )}

        {onOpenAiVectorModal && (
          <button
            type="button"
            onClick={onOpenAiVectorModal}
            aria-label="AI Vector Studio"
            title="AI Vector Studio — Tulisan Bulat & Generate SVG"
            className="px-2 py-0.5 rounded bg-[#2F80ED]/15 hover:bg-[#2F80ED]/25 border border-[#2F80ED]/45 text-[11px] font-medium text-[#93C5FD] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3 h-3 text-[#60A5FA]" />
            <span className="hidden md:inline">AI Studio</span>
          </button>
        )}

        {onOpenCloudModal && (
          <button
            type="button"
            onClick={() => onOpenCloudModal(collabConnected ? 'collab' : 'cloudSync')}
            aria-label="Cloud Sync & Kolaborasi Live"
            title={
              collabConnected
                ? `Cloud Collab Active (${collabParticipantCount})`
                : cloudUserEmail
                  ? `Cloud Sync (${cloudUserEmail})`
                  : 'Cloud Sync & Live Collaboration'
            }
            className={`hidden md:flex p-1 rounded items-center gap-1 transition-colors shrink-0 ${
              collabConnected
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'text-[#B8B8B8] hover:text-white hover:bg-[#3A3A3A]'
            }`}
          >
            <Cloud className="w-3.5 h-3.5" />
            {collabConnected && <span className="font-mono-num text-[10px]">{collabParticipantCount}</span>}
          </button>
        )}

        {onOpenPrintSetup && (
          <button
            type="button"
            onClick={() => onOpenPrintSetup('setup')}
            aria-label="Setup Cetak & Profil Warna ICC"
            title="Document Setup, ICC Color Profile & Preflight"
            className="hidden xl:flex p-1 rounded text-[#B8B8B8] hover:text-white hover:bg-[#3A3A3A] items-center transition-colors shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>
        )}

        {onOpenUpdateModal && updateAvailableVersion && (
          <button
            type="button"
            onClick={onOpenUpdateModal}
            title={`Update v${updateAvailableVersion} available`}
            className="px-1.5 py-0.5 rounded bg-[#3A3A3A] border border-[#525252] text-[10px] text-[#E5E5E5] flex items-center gap-1 shrink-0"
          >
            <RefreshCw className="w-3 h-3" />
            <span className="font-mono-num">v{updateAvailableVersion}</span>
          </button>
        )}

        {onStartTutorialTour && (
          <button
            type="button"
            onClick={onStartTutorialTour}
            aria-label="Tur Tutorial Interaktif Ruang Kerja"
            title="Interactive Workspace Tour"
            className="hidden xl:flex p-1 rounded text-[#B8B8B8] hover:text-white hover:bg-[#3A3A3A] items-center transition-colors shrink-0"
          >
            <Compass className="w-3.5 h-3.5" />
          </button>
        )}

        {onToggleThemeMode && (
          <button
            type="button"
            aria-label="Ganti Tema Studio"
            title={
              themeMode === 'illustrator'
                ? 'UI Theme: Dark (Click for Medium Dark)'
                : themeMode === 'mediumDark'
                  ? 'UI Theme: Medium Dark (Click for Deep Dark)'
                  : themeMode === 'dark'
                    ? 'UI Theme: Deep Dark (Click for Light)'
                    : 'UI Theme: Light (Click for Dark)'
            }
            onClick={onToggleThemeMode}
            className="hidden md:flex p-1 rounded text-[#B8B8B8] hover:text-white hover:bg-[#3A3A3A] transition-colors"
          >
            {themeMode === 'light' ? (
              <Moon className="w-3.5 h-3.5" />
            ) : (
              <Sun className="w-3.5 h-3.5" />
            )}
          </button>
        )}

        {onToggleInspectorCollapsed && (
          <button
            type="button"
            aria-label={inspectorCollapsed ? 'Tampilkan Panel Kanan' : 'Sembunyikan Panel Kanan'}
            title={inspectorCollapsed ? 'Expand Right Panels' : 'Collapse Right Panels'}
            onClick={onToggleInspectorCollapsed}
            className="hidden lg:flex p-1 rounded text-[#B8B8B8] hover:text-white hover:bg-[#3A3A3A] transition-colors"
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

        {chromeLayout.showCaptionButtons && (
          <div
            data-testid="desktop-window-controls"
            className="flex items-stretch h-full shrink-0 ml-1"
          >
            <div className="w-px h-4 self-center bg-[#3A3A3A] mr-0.5" />
            <button
              type="button"
              aria-label="Minimize"
              title="Minimize"
              onClick={() => void window.vektorDesktop?.minimizeWindow?.()}
              className="nv-win-btn w-[40px] h-full flex items-center justify-center text-[#CFCFCF] hover:bg-white/10 hover:text-white transition-colors"
            >
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
                <line x1="1" y1="5" x2="9" y2="5" stroke="currentColor" strokeWidth="1.15" />
              </svg>
            </button>
            <button
              type="button"
              aria-label={chromeLayout.maximizeTitle}
              title={chromeLayout.maximizeTitle}
              onClick={() => {
                void window.vektorDesktop?.toggleMaximizeWindow?.().then((res) => {
                  if (res && typeof res.isMaximized === 'boolean') {
                    setIsWindowMaximized(res.isMaximized);
                  }
                });
              }}
              className="nv-win-btn w-[40px] h-full flex items-center justify-center text-[#CFCFCF] hover:bg-white/10 hover:text-white transition-colors"
            >
              {isWindowMaximized ? (
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
                  <path
                    d="M3 3V1.5H8.5V7H7M1.5 3H7V8.5H1.5V3Z"
                    stroke="currentColor"
                    strokeWidth="1.1"
                  />
                </svg>
              ) : (
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
                  <rect x="1.5" y="1.5" width="7" height="7" stroke="currentColor" strokeWidth="1.1" />
                </svg>
              )}
            </button>
            <button
              type="button"
              aria-label="Close"
              title="Close"
              onClick={() => void window.vektorDesktop?.closeWindow?.()}
              className="nv-win-btn nv-win-close w-[44px] h-full flex items-center justify-center text-[#CFCFCF] hover:bg-[#E81123] hover:text-white transition-colors"
            >
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
                <path
                  d="M1.5 1.5L8.5 8.5M8.5 1.5L1.5 8.5"
                  stroke="currentColor"
                  strokeWidth="1.15"
                />
              </svg>
            </button>
          </div>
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
