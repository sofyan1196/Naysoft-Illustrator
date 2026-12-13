import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  FilePlus2,
  FolderOpen,
  Grid3X3,
  Image as ImageIcon,
  Layers,
  Magnet,
  Maximize2,
  Printer,
  Redo2,
  Ruler,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ArrangeMode, ToolId, WarpPresetId } from '../vector/types';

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
}

type MenuKey = 'file' | 'edit' | 'object' | 'type' | 'view' | null;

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
}) => {
  const [openMenu, setOpenMenu] = useState<MenuKey>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(title);
  const menuRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftTitle(title);
  }, [title]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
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
    <header className="h-12 bg-[#1C1D21] border-b border-[#32353D] px-3 flex items-center justify-between gap-4 select-none shrink-0 z-30">
      {/* Left: Brand & Studio Menus */}
      <div className="flex items-center gap-3 min-w-0" ref={menuRef}>
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-md bg-[#331E0B] border border-[#FF9A00]/60 flex items-center justify-center text-[#FF9A00] font-bold text-xs tracking-tight">
            Ai
          </div>
          <span className="font-semibold text-sm text-[#F3F4F6] whitespace-nowrap hidden sm:inline">
            VektorAI Studio
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-0.5 text-xs text-[#D1D5DB] relative">
          {/* File Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'file' ? null : 'file')}
              className={`px-2.5 py-1.5 rounded hover:bg-[#2A2D34] transition-colors whitespace-nowrap ${
                openMenu === 'file' ? 'bg-[#2A2D34] text-white' : ''
              }`}
            >
              File
            </button>
            {openMenu === 'file' && (
              <div className="absolute left-0 top-full mt-1 w-56 bg-[#23252B] border border-[#32353D] rounded-lg shadow-xl py-1.5 z-50">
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
                    <FolderOpen className="w-3.5 h-3.5" /> Buka File (.AI, .SVG, .EPS)
                  </span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+O</span>
                </button>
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
                    <Wand2 className="w-3.5 h-3.5 text-[#A855F7]" /> Image Trace (Raster → Vektor)...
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
                    <Download className="w-3.5 h-3.5" /> Ekspor (.AI, .SVG, .PDF, .PNG)
                  </span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+E</span>
                </button>
                <div className="my-1 border-t border-[#32353D]" />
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
              className={`px-2.5 py-1.5 rounded hover:bg-[#2A2D34] transition-colors whitespace-nowrap ${
                openMenu === 'edit' ? 'bg-[#2A2D34] text-white' : ''
              }`}
            >
              Edit
            </button>
            {openMenu === 'edit' && (
              <div className="absolute left-0 top-full mt-1 w-48 bg-[#23252B] border border-[#32353D] rounded-lg shadow-xl py-1.5 z-50">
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
                  onClick={() => {
                    setOpenMenu(null);
                    onSelectAll();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white flex items-center justify-between"
                >
                  <span>Pilih Semua</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+A</span>
                </button>
                <div className="my-1 border-t border-[#32353D]" />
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
                    <Trash2 className="w-3.5 h-3.5" /> Hapus Objek
                  </span>
                  <span className="text-[10px] opacity-60 font-mono-num">Del</span>
                </button>
              </div>
            )}
          </div>

          {/* Object Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'object' ? null : 'object')}
              className={`px-2.5 py-1.5 rounded hover:bg-[#2A2D34] transition-colors whitespace-nowrap ${
                openMenu === 'object' ? 'bg-[#2A2D34] text-white' : ''
              }`}
            >
              Objek
            </button>
            {openMenu === 'object' && (
              <div className="absolute left-0 top-full mt-1 w-68 max-h-[75vh] overflow-y-auto bg-[#23252B] border border-[#32353D] rounded-lg shadow-xl py-1.5 z-50">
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
                    onOffsetPath(12);
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs hover:bg-[#2F80ED] hover:text-white disabled:opacity-40"
                >
                  Offset Path (+12 px)
                </button>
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

          {/* Type / Teks Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'type' ? null : 'type')}
              className={`px-2.5 py-1.5 rounded hover:bg-[#2A2D34] transition-colors whitespace-nowrap ${
                openMenu === 'type' ? 'bg-[#2A2D34] text-white' : ''
              }`}
            >
              Teks
            </button>
            {openMenu === 'type' && (
              <div className="absolute left-0 top-full mt-1 w-64 bg-[#23252B] border border-[#32353D] rounded-lg shadow-xl py-1.5 z-50">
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
                  <span>Type on Path Tool (Kurva)</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Shift+T</span>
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
                  <span>Ubah Teks ke Outlines</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Ctrl+Shift+O</span>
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
                  <span>Cari &amp; Ganti Teks...</span>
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
                  <span>Kelola &amp; Tambah Font...</span>
                  <span className="text-[10px] opacity-60 font-mono-num">Font</span>
                </button>
              </div>
            )}
          </div>

          {/* View Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'view' ? null : 'view')}
              className={`px-2.5 py-1.5 rounded hover:bg-[#2A2D34] transition-colors whitespace-nowrap ${
                openMenu === 'view' ? 'bg-[#2A2D34] text-white' : ''
              }`}
            >
              Tampilan
            </button>
            {openMenu === 'view' && (
              <div className="absolute left-0 top-full mt-1 w-60 bg-[#23252B] border border-[#32353D] rounded-lg shadow-xl py-1.5 z-50">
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
              </div>
            )}
          </div>
        </nav>
      </div>

      {/* Center: Document Title */}
      <div className="hidden lg:flex items-center gap-2 min-w-0">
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

      {/* Right: Undo/Redo, Zoom, Open & Export */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="hidden sm:flex items-center gap-0.5 mr-1">
          <button
            type="button"
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            disabled={!canUndo}
            onClick={onUndo}
            className="p-1.5 rounded text-[#D1D5DB] hover:bg-[#2A2D34] disabled:opacity-35 transition-colors"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Redo"
            title="Redo (Ctrl+Y)"
            disabled={!canRedo}
            onClick={onRedo}
            className="p-1.5 rounded text-[#D1D5DB] hover:bg-[#2A2D34] disabled:opacity-35 transition-colors"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>

        <div className="hidden sm:flex items-center bg-[#141518] border border-[#32353D] rounded-md px-1 py-0.5 mr-1">
          <button
            type="button"
            aria-label="Perkecil Zoom"
            onClick={() => onZoomChange(Math.max(0.15, +(zoom - 0.15).toFixed(2)))}
            className="p-1 text-[#9CA3AF] hover:text-white"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Reset Zoom"
            onClick={onFitArtboard}
            className="px-1.5 text-[11px] font-mono-num text-[#E5E7EB] hover:text-white min-w-[44px] text-center"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            aria-label="Perbesar Zoom"
            onClick={() => onZoomChange(Math.min(4, +(zoom + 0.15).toFixed(2)))}
            className="p-1 text-[#9CA3AF] hover:text-white"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>

        {onOpenPrintSetup && (
          <button
            type="button"
            onClick={() => onOpenPrintSetup('setup')}
            title="Setup Cetak, Profil Warna ICC & Preflight"
            className="px-2.5 py-1.5 rounded-md bg-[#25272C] hover:bg-[#32353D] border border-[#3B3F4A] text-xs font-medium text-[#F3F4F6] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span className="hidden xl:inline">Cetak &amp; ICC</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenFileModal}
          className="px-3 py-1.5 rounded-md bg-[#25272C] hover:bg-[#32353D] border border-[#3B3F4A] text-xs font-medium text-[#F3F4F6] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <FolderOpen className="w-3.5 h-3.5 text-[#FF9A00]" />
          <span>Buka File</span>
          <ChevronDown className="w-3 h-3 opacity-60 hidden sm:inline" />
        </button>

        <button
          type="button"
          onClick={onOpenExportModal}
          className="px-3 py-1.5 rounded-md bg-[#2F80ED] hover:bg-[#2563EB] text-xs font-medium text-white flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Ekspor</span>
        </button>

        <button
          type="button"
          aria-label="Sesuaikan Layar"
          onClick={onFitArtboard}
          className="sm:hidden p-1.5 rounded-md bg-[#25272C] border border-[#32353D] text-[#E5E7EB]"
        >
          <Maximize2 className="w-4 h-4" />
        </button>

        {onToggleMobileInspector && (
          <button
            type="button"
            aria-label="Buka Panel Properti"
            onClick={onToggleMobileInspector}
            className="lg:hidden p-1.5 rounded-md bg-[#25272C] border border-[#32353D] text-[#E5E7EB]"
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
