import React, { useEffect, useMemo, useState } from 'react';
import {
  Command,
  HelpCircle,
  Keyboard,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { ToolId } from '../vector/types';

export type WorkspacePresetId = 'esensial' | 'ilustrasi' | 'tipografi' | 'percetakan';

export interface WorkspacePresetInfo {
  id: WorkspacePresetId;
  label: string;
  description: string;
  defaultTab: 'properties' | 'layers' | 'swatches' | 'assets';
  showRulers: boolean;
  showGrid: boolean;
  inspectorWidth: number;
}

export const WORKSPACE_PRESETS: WorkspacePresetInfo[] = [
  {
    id: 'esensial',
    label: 'Essentials',
    description: 'Layout seimbang khas Adobe Illustrator untuk desain umum',
    defaultTab: 'properties',
    showRulers: false,
    showGrid: false,
    inspectorWidth: 296,
  },
  {
    id: 'ilustrasi',
    label: 'Painting',
    description: 'Fokus Brush, Swatches, Graphic Styles, & Gradient Mesh',
    defaultTab: 'assets',
    showRulers: false,
    showGrid: true,
    inspectorWidth: 320,
  },
  {
    id: 'tipografi',
    label: 'Typography',
    description: 'Ruang lega untuk Character, Paragraph, Area Type & Type on Path',
    defaultTab: 'properties',
    showRulers: true,
    showGrid: false,
    inspectorWidth: 336,
  },
  {
    id: 'percetakan',
    label: 'Printing & Proofing',
    description: 'Aktifkan penggaris, Swatches CMYK/Spot & preflight cetak',
    defaultTab: 'swatches',
    showRulers: true,
    showGrid: false,
    inspectorWidth: 320,
  },
];

export type ShortcutActionId =
  | 'tool_select'
  | 'tool_direct'
  | 'tool_groupSelect'
  | 'tool_lasso'
  | 'tool_magicWand'
  | 'tool_pen'
  | 'tool_addAnchor'
  | 'tool_deleteAnchor'
  | 'tool_anchorPoint'
  | 'tool_curvature'
  | 'tool_pencil'
  | 'tool_smooth'
  | 'tool_brush'
  | 'tool_blobBrush'
  | 'tool_line'
  | 'tool_arc'
  | 'tool_rect'
  | 'tool_roundedRect'
  | 'tool_ellipse'
  | 'tool_polygon'
  | 'tool_star'
  | 'tool_spiral'
  | 'tool_rectGrid'
  | 'tool_polarGrid'
  | 'tool_scissors'
  | 'tool_knife'
  | 'tool_eraser'
  | 'tool_shapeBuilder'
  | 'tool_width'
  | 'tool_blend'
  | 'tool_freeTransform'
  | 'tool_rotate'
  | 'tool_reflect'
  | 'tool_scaleTool'
  | 'tool_shear'
  | 'tool_liquify'
  | 'tool_livePaint'
  | 'tool_text'
  | 'tool_typeOnPath'
  | 'tool_verticalType'
  | 'tool_gradient'
  | 'tool_gradientMesh'
  | 'tool_eyedropper'
  | 'tool_measure'
  | 'tool_symbolSprayer'
  | 'tool_artboard'
  | 'tool_hand'
  | 'tool_zoom';

export interface ShortcutEntry {
  id: ShortcutActionId;
  label: string;
  combo: string;
}

export const DEFAULT_SHORTCUTS: ShortcutEntry[] = [
  { id: 'tool_select', label: 'Selection Tool', combo: 'V' },
  { id: 'tool_direct', label: 'Direct Selection Tool', combo: 'A' },
  { id: 'tool_groupSelect', label: 'Group Selection Tool', combo: 'Shift+A' },
  { id: 'tool_lasso', label: 'Lasso Tool', combo: 'Q' },
  { id: 'tool_magicWand', label: 'Magic Wand Tool', combo: 'Y' },
  { id: 'tool_pen', label: 'Pen Tool Bezier', combo: 'P' },
  { id: 'tool_addAnchor', label: 'Add Anchor Point Tool (+)', combo: '=' },
  { id: 'tool_deleteAnchor', label: 'Delete Anchor Point Tool (-)', combo: '-' },
  { id: 'tool_anchorPoint', label: 'Anchor Point / Convert Tool', combo: 'Shift+C' },
  { id: 'tool_curvature', label: 'Curvature Tool', combo: 'Shift+~' },
  { id: 'tool_pencil', label: 'Pencil Smooth Tool', combo: 'N' },
  { id: 'tool_smooth', label: 'Smooth Tool', combo: 'Shift+V' },
  { id: 'tool_brush', label: 'Brush Tool', combo: 'B' },
  { id: 'tool_blobBrush', label: 'Blob Brush Tool', combo: 'Shift+B' },
  { id: 'tool_line', label: 'Line Segment Tool', combo: '\\' },
  { id: 'tool_arc', label: 'Arc Tool', combo: 'Shift+J' },
  { id: 'tool_rect', label: 'Rectangle Tool', combo: 'M' },
  { id: 'tool_roundedRect', label: 'Rounded Rectangle Tool', combo: 'Shift+N' },
  { id: 'tool_ellipse', label: 'Ellipse Tool', combo: 'L' },
  { id: 'tool_polygon', label: 'Polygon Tool', combo: 'G' },
  { id: 'tool_star', label: 'Star Tool', combo: 'S' },
  { id: 'tool_spiral', label: 'Spiral Tool', combo: 'Shift+P' },
  { id: 'tool_rectGrid', label: 'Rectangular Grid Tool', combo: 'Shift+G' },
  { id: 'tool_polarGrid', label: 'Polar Grid Tool', combo: 'Shift+Y' },
  { id: 'tool_scissors', label: 'Scissors Tool', combo: 'C' },
  { id: 'tool_knife', label: 'Knife Tool', combo: 'K' },
  { id: 'tool_eraser', label: 'Eraser Tool', combo: 'Shift+E' },
  { id: 'tool_shapeBuilder', label: 'Shape Builder Tool', combo: 'Shift+M' },
  { id: 'tool_width', label: 'Width Tool', combo: 'Shift+W' },
  { id: 'tool_blend', label: 'Blend Tool', combo: 'W' },
  { id: 'tool_freeTransform', label: 'Free Transform Tool', combo: 'E' },
  { id: 'tool_rotate', label: 'Rotate Tool (Putar & Pivot)', combo: 'R' },
  { id: 'tool_reflect', label: 'Reflect Tool (Cermin & Pivot)', combo: 'O' },
  { id: 'tool_scaleTool', label: 'Scale Tool (Skala & Pivot)', combo: 'Shift+K' },
  { id: 'tool_shear', label: 'Shear Tool (Miringkan)', combo: 'Shift+Q' },
  { id: 'tool_liquify', label: 'Liquify Warp Tool', combo: 'Shift+R' },
  { id: 'tool_livePaint', label: 'Live Paint Tool', combo: 'Shift+L' },
  { id: 'tool_text', label: 'Type Tool', combo: 'T' },
  { id: 'tool_typeOnPath', label: 'Type on Path Tool', combo: 'Shift+T' },
  { id: 'tool_verticalType', label: 'Vertical Type Tool', combo: 'Shift+I' },
  { id: 'tool_gradient', label: 'Gradient Tool', combo: 'U' },
  { id: 'tool_gradientMesh', label: 'Gradient Mesh Tool', combo: 'Shift+U' },
  { id: 'tool_eyedropper', label: 'Eyedropper Tool', combo: 'I' },
  { id: 'tool_measure', label: 'Measure & Dimension Tool', combo: '' },
  { id: 'tool_symbolSprayer', label: 'Symbol Sprayer Tool', combo: 'Shift+S' },
  { id: 'tool_artboard', label: 'Artboard Tool', combo: 'Shift+O' },
  { id: 'tool_hand', label: 'Hand Tool', combo: 'H' },
  { id: 'tool_zoom', label: 'Zoom Tool', combo: 'Z' },
];

const SHORTCUTS_STORAGE_KEY = 'vektorai_custom_shortcuts_v1';

export function loadCustomShortcuts(): Record<ShortcutActionId, string> {
  const map = Object.fromEntries(DEFAULT_SHORTCUTS.map((s) => [s.id, s.combo])) as Record<
    ShortcutActionId,
    string
  >;
  if (typeof window === 'undefined' || !window.localStorage) return map;
  try {
    const raw = window.localStorage.getItem(SHORTCUTS_STORAGE_KEY);
    if (!raw) return map;
    const parsed = JSON.parse(raw) as Record<string, string>;
    for (const def of DEFAULT_SHORTCUTS) {
      if (typeof parsed[def.id] === 'string' && parsed[def.id].trim()) {
        const val = parsed[def.id].trim();
        // Shift+D is reserved for Draw Mode cycling (Normal -> Behind -> Inside) as in Illustrator
        if (def.id === 'tool_measure' && val.toLowerCase() === 'shift+d') continue;
        map[def.id] = val;
      }
    }
  } catch {
    // ignore storage errors
  }
  return map;
}

export function saveCustomShortcuts(map: Record<ShortcutActionId, string>): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SHORTCUTS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

export function formatEventCombo(e: KeyboardEvent): string | null {
  if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return null;
  const parts: string[] = [];
  if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  const k = e.key === ' ' ? 'Space' : e.key.length === 1 ? e.key.toUpperCase() : e.key;
  parts.push(k);
  return parts.join('+');
}

export interface CommandPaletteItem {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  disabled?: boolean;
  action: () => void;
}

interface CommandSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  commands: CommandPaletteItem[];
}

export const CommandSearchModal: React.FC<CommandSearchModalProps> = ({
  isOpen,
  onClose,
  commands,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (isOpen) setQuery('');
  }, [isOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands.slice(0, 24);
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        (c.shortcut && c.shortcut.toLowerCase().includes(q))
    );
  }, [commands, query]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-start justify-center pt-20 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian Perintah & Alat"
      onClick={onClose}
    >
      <div
        className="bg-[#1C1D21] border border-[#32353D] rounded-xl w-full max-w-lg shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#32353D] flex items-center gap-2.5">
          <Search className="w-4 h-4 text-[#60A5FA]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && filtered[0] && !filtered[0].disabled) {
                filtered[0].action();
                onClose();
              }
            }}
            placeholder="Ketik perintah, alat, efek, atau format ekspor..."
            className="flex-1 bg-transparent text-sm text-white focus:outline-none placeholder:text-[#6B7280]"
          />
          <button
            type="button"
            aria-label="Tutup pencarian perintah"
            onClick={onClose}
            className="p-1 rounded text-[#9CA3AF] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto py-1.5 divide-y divide-[#25272C]">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-[#9CA3AF]">
              Tidak ada perintah yang cocok dengan &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((cmd) => (
              <button
                key={cmd.id}
                type="button"
                disabled={cmd.disabled}
                onClick={() => {
                  cmd.action();
                  onClose();
                }}
                className="w-full px-4 py-2 text-left hover:bg-[#2F80ED]/20 disabled:opacity-40 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-white truncate">{cmd.label}</div>
                  <div className="text-[10px] text-[#9CA3AF]">{cmd.category}</div>
                </div>
                {cmd.shortcut && (
                  <kbd className="px-1.5 py-0.5 rounded bg-[#141518] border border-[#32353D] text-[10px] font-mono-num text-[#D1D5DB] shrink-0">
                    {cmd.shortcut}
                  </kbd>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

interface ShortcutSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  shortcuts: Record<ShortcutActionId, string>;
  onUpdateShortcuts: (next: Record<ShortcutActionId, string>) => void;
}

export const ShortcutSettingsModal: React.FC<ShortcutSettingsModalProps> = ({
  isOpen,
  onClose,
  shortcuts,
  onUpdateShortcuts,
}) => {
  const [capturingId, setCapturingId] = useState<ShortcutActionId | null>(null);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    if (!capturingId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setCapturingId(null);
        return;
      }
      const combo = formatEventCombo(e);
      if (combo) {
        onUpdateShortcuts({ ...shortcuts, [capturingId]: combo });
        setCapturingId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [capturingId, shortcuts, onUpdateShortcuts]);

  if (!isOpen) return null;

  const list = DEFAULT_SHORTCUTS.filter((s) =>
    s.label.toLowerCase().includes(filter.trim().toLowerCase())
  );

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pengaturan Shortcut Keyboard"
    >
      <div className="bg-[#1C1D21] border border-[#32353D] rounded-xl w-full max-w-lg shadow-2xl overflow-hidden max-h-[85vh] flex flex-col">
        <div className="px-5 py-4 border-b border-[#32353D] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-[#FF9A00]" />
            <div>
              <h2 className="text-sm font-semibold text-white">Kustomisasi Shortcut Keyboard</h2>
              <p className="text-[11px] text-[#9CA3AF]">Klik tombol pintasan lalu tekan tombol baru</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup dialog shortcut"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-[#32353D] flex items-center gap-2 shrink-0">
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Cari alat..."
            className="flex-1 bg-[#141518] border border-[#32353D] rounded-md px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#2F80ED]"
          />
          <button
            type="button"
            onClick={() => {
              const resetMap = Object.fromEntries(
                DEFAULT_SHORTCUTS.map((s) => [s.id, s.combo])
              ) as Record<ShortcutActionId, string>;
              onUpdateShortcuts(resetMap);
            }}
            className="px-2.5 py-1.5 rounded-md bg-[#25272C] hover:bg-[#32353D] text-xs text-[#E5E7EB] flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Default
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#25272C] px-5 py-1">
          {list.map((item) => {
            const isCapturing = capturingId === item.id;
            return (
              <div key={item.id} className="py-2 flex items-center justify-between gap-3">
                <span className="text-xs text-[#E5E7EB]">{item.label}</span>
                <button
                  type="button"
                  onClick={() => setCapturingId(isCapturing ? null : item.id)}
                  className={`px-2.5 py-1 rounded text-xs font-mono-num border transition-colors ${
                    isCapturing
                      ? 'bg-[#2F80ED] border-[#2F80ED] text-white animate-pulse'
                      : 'bg-[#141518] border-[#32353D] text-[#F3F4F6] hover:border-[#60A5FA]'
                  }`}
                >
                  {isCapturing ? 'Tekan tombol...' : (shortcuts[item.id] ?? item.combo) || '—'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface HelpOverviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenShortcuts: () => void;
  onOpenCommandSearch: () => void;
  onOpenUpdates?: () => void;
  onStartTutorial?: () => void;
  onOpenShowcaseGallery?: () => void;
}

export const HelpOverviewModal: React.FC<HelpOverviewModalProps> = ({
  isOpen,
  onClose,
  onOpenShortcuts,
  onOpenCommandSearch,
  onOpenUpdates,
  onStartTutorial,
  onOpenShowcaseGallery,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Bantuan & Panduan NAYSOFT VECTA"
    >
      <div className="bg-[#1E1E1E] border border-[#454545] rounded-xl w-full max-w-lg shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#454545] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[#FF9A00]" />
            <h2 className="text-base font-semibold text-white">Panduan NAYSOFT VECTA</h2>
          </div>
          <button
            type="button"
            aria-label="Tutup dialog bantuan"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs text-[#D1D5DB]">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 rounded-lg bg-[#141518] border border-[#32353D]">
              <div className="font-semibold text-white mb-1 flex items-center gap-1.5">
                <Command className="w-3.5 h-3.5 text-[#60A5FA]" /> Pencarian Perintah
              </div>
              <p className="text-[11px] text-[#9CA3AF]">
                Tekan <kbd className="px-1 rounded bg-[#25272C] text-white">Ctrl+K</kbd> kapan saja untuk mencari alat, efek, atau ekspor.
              </p>
            </div>
            <div className="p-3 rounded-lg bg-[#141518] border border-[#32353D]">
              <div className="font-semibold text-white mb-1 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#FF9A00]" /> Format Pertukaran
              </div>
              <p className="text-[11px] text-[#9CA3AF]">
                Buka &amp; ekspor .AI, .SVG, .PDF, .PDF/X-1a/4, .DXF (CAD), .PNG, .JPG, .TIFF, &amp; .JSON.
              </p>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-[#141518] border border-[#32353D] space-y-1.5">
            <div className="font-semibold text-white">Pintasan Penting</div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
              <span>Selection / Direct</span>
              <span className="font-mono-num text-right text-[#9CA3AF]">V / A</span>
              <span>Pen / Curvature / Blob Brush</span>
              <span className="font-mono-num text-right text-[#9CA3AF]">P / Shift+C / Shift+B</span>
              <span>Shape Builder / Live Paint</span>
              <span className="font-mono-num text-right text-[#9CA3AF]">Shift+M / Shift+L</span>
              <span>Compound Path / Clipping Mask</span>
              <span className="font-mono-num text-right text-[#9CA3AF]">Ctrl+8 / Ctrl+7</span>
              <span>Simpan Cepat / Ekspor</span>
              <span className="font-mono-num text-right text-[#9CA3AF]">Ctrl+S / Ctrl+E</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            {onOpenShowcaseGallery && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenShowcaseGallery();
                }}
                className="px-3 py-1.5 rounded-md bg-[#25272C] hover:bg-[#32353D] border border-[#32353D] text-[#E5E7EB]"
              >
                Galeri Karya Contoh
              </button>
            )}
            {onStartTutorial && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartTutorial();
                }}
                className="px-3 py-1.5 rounded-md bg-[#10B981] hover:bg-[#059669] text-white font-medium"
              >
                Mulai Tur Tutorial
              </button>
            )}
            {onOpenUpdates && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenUpdates();
                }}
                className="px-3 py-1.5 rounded-md bg-[#25272C] hover:bg-[#32353D] border border-[#32353D] text-[#E5E7EB]"
              >
                Cek Pembaruan (GitHub Release)
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenShortcuts();
              }}
              className="px-3 py-1.5 rounded-md bg-[#25272C] hover:bg-[#32353D] border border-[#32353D] text-white"
            >
              Atur Shortcut
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCommandSearch();
              }}
              className="px-3 py-1.5 rounded-md bg-[#2F80ED] hover:bg-[#2563EB] text-white"
            >
              Buka Pencarian Perintah
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// Custom Toolbar Settings
// =========================================================================

const TOOLBAR_STORAGE_KEY = 'vektorai_hidden_tools_v1';

export const CUSTOMIZABLE_TOOLBAR_ITEMS: Array<{ id: ToolId; label: string; group: string }> = [
  { id: 'select', label: 'Selection Tool (V)', group: 'Seleksi' },
  { id: 'direct', label: 'Direct Selection Tool (A)', group: 'Seleksi' },
  { id: 'groupSelect', label: 'Group Selection Tool (Shift+A)', group: 'Seleksi' },
  { id: 'lasso', label: 'Lasso Tool (Q)', group: 'Seleksi' },
  { id: 'magicWand', label: 'Magic Wand Tool (Y)', group: 'Seleksi' },
  { id: 'pen', label: 'Pen Tool Bezier (P)', group: 'Menggambar' },
  { id: 'addAnchor', label: 'Add Anchor Point Tool (+)', group: 'Menggambar' },
  { id: 'deleteAnchor', label: 'Delete Anchor Point Tool (-)', group: 'Menggambar' },
  { id: 'anchorPoint', label: 'Anchor Point Tool (Shift+C)', group: 'Menggambar' },
  { id: 'curvature', label: 'Curvature Tool (Shift+~)', group: 'Menggambar' },
  { id: 'pencil', label: 'Pencil Smooth Tool (N)', group: 'Menggambar' },
  { id: 'smooth', label: 'Smooth Tool', group: 'Menggambar' },
  { id: 'brush', label: 'Brush Tool (B)', group: 'Menggambar' },
  { id: 'blobBrush', label: 'Blob Brush Tool (Shift+B)', group: 'Menggambar' },
  { id: 'line', label: 'Line Segment Tool (\\)', group: 'Bentuk' },
  { id: 'arc', label: 'Arc Tool', group: 'Bentuk' },
  { id: 'spiral', label: 'Spiral Tool (Shift+P)', group: 'Bentuk' },
  { id: 'rectGrid', label: 'Rectangular Grid Tool', group: 'Bentuk' },
  { id: 'polarGrid', label: 'Polar Grid Tool', group: 'Bentuk' },
  { id: 'rect', label: 'Rectangle Tool (M)', group: 'Bentuk' },
  { id: 'roundedRect', label: 'Rounded Rectangle Tool (Shift+N)', group: 'Bentuk' },
  { id: 'ellipse', label: 'Ellipse Tool (L)', group: 'Bentuk' },
  { id: 'polygon', label: 'Polygon Tool (G)', group: 'Bentuk' },
  { id: 'star', label: 'Star Tool (S)', group: 'Bentuk' },
  { id: 'scissors', label: 'Scissors Tool (C)', group: 'Edit Path & Transform' },
  { id: 'knife', label: 'Knife Tool (K)', group: 'Edit Path & Transform' },
  { id: 'eraser', label: 'Eraser Tool (Shift+E)', group: 'Edit Path & Transform' },
  { id: 'shapeBuilder', label: 'Shape Builder Tool (Shift+M)', group: 'Edit Path & Transform' },
  { id: 'livePaint', label: 'Live Paint Tool (Shift+L)', group: 'Edit Path & Transform' },
  { id: 'width', label: 'Width Tool (Shift+W)', group: 'Edit Path & Transform' },
  { id: 'blend', label: 'Blend Tool (W)', group: 'Edit Path & Transform' },
  { id: 'rotate', label: 'Rotate Tool (R)', group: 'Edit Path & Transform' },
  { id: 'reflect', label: 'Reflect Tool (O)', group: 'Edit Path & Transform' },
  { id: 'scaleTool', label: 'Scale Tool (Shift+K)', group: 'Edit Path & Transform' },
  { id: 'shear', label: 'Shear Tool', group: 'Edit Path & Transform' },
  { id: 'freeTransform', label: 'Free Transform Tool (E)', group: 'Edit Path & Transform' },
  { id: 'liquify', label: 'Liquify Tool (Shift+R)', group: 'Edit Path & Transform' },
  { id: 'text', label: 'Type Tool (T)', group: 'Teks & Simbol' },
  { id: 'areaType', label: 'Area Type Tool', group: 'Teks & Simbol' },
  { id: 'typeOnPath', label: 'Type on Path Tool (Shift+T)', group: 'Teks & Simbol' },
  { id: 'verticalType', label: 'Vertical Type Tool', group: 'Teks & Simbol' },
  { id: 'symbolSprayer', label: 'Symbol Sprayer Tool (Shift+S)', group: 'Teks & Simbol' },
  { id: 'gradient', label: 'Gradient Tool (U)', group: 'Warna & Navigasi' },
  { id: 'gradientMesh', label: 'Gradient Mesh Tool (Shift+U)', group: 'Warna & Navigasi' },
  { id: 'eyedropper', label: 'Eyedropper Tool (I)', group: 'Warna & Navigasi' },
  { id: 'measure', label: 'Measure & Dimension Tool', group: 'Warna & Navigasi' },
  { id: 'artboard', label: 'Artboard Tool (Shift+O)', group: 'Warna & Navigasi' },
  { id: 'hand', label: 'Hand Tool (H)', group: 'Warna & Navigasi' },
  { id: 'rotateView', label: 'Rotate View Kanvas (Shift+H)', group: 'Warna & Navigasi' },
  { id: 'zoom', label: 'Zoom Tool (Z)', group: 'Warna & Navigasi' },
];

export function loadHiddenTools(): ToolId[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(TOOLBAR_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ToolId[]) : [];
  } catch {
    return [];
  }
}

export function saveHiddenTools(ids: ToolId[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(TOOLBAR_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage quota
  }
}

interface ToolbarSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  hiddenTools: ToolId[];
  onChangeHiddenTools: (next: ToolId[]) => void;
}

export const ToolbarSettingsModal: React.FC<ToolbarSettingsModalProps> = ({
  isOpen,
  onClose,
  hiddenTools,
  onChangeHiddenTools,
}) => {
  if (!isOpen) return null;

  const toggleTool = (id: ToolId) => {
    if (id === 'select') return; // always keep Selection tool
    const isHidden = hiddenTools.includes(id);
    const next = isHidden ? hiddenTools.filter((t) => t !== id) : [...hiddenTools, id];
    onChangeHiddenTools(next);
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Kustomisasi Toolbar Kiri"
    >
      <div className="bg-[#1C1D21] border border-[#32353D] rounded-xl w-full max-w-lg shadow-2xl overflow-hidden max-h-[85vh] flex flex-col">
        <div className="px-5 py-4 border-b border-[#32353D] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#60A5FA]" />
            <div>
              <h2 className="text-sm font-semibold text-white">Kustomisasi Toolbar Kiri</h2>
              <p className="text-[11px] text-[#9CA3AF]">
                Tampilkan atau sembunyikan alat sesuai alur kerja Anda
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup dialog kustomisasi toolbar"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-2.5 border-b border-[#32353D] flex items-center justify-between text-xs shrink-0">
          <span className="text-[#9CA3AF]">
            Aktif: {CUSTOMIZABLE_TOOLBAR_ITEMS.length - hiddenTools.length} / {CUSTOMIZABLE_TOOLBAR_ITEMS.length} alat
          </span>
          <button
            type="button"
            onClick={() => onChangeHiddenTools([])}
            className="px-2.5 py-1 rounded bg-[#25272C] hover:bg-[#32353D] text-[#E5E7EB] flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" /> Tampilkan Semua
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {CUSTOMIZABLE_TOOLBAR_ITEMS.map((item) => {
            const visible = !hiddenTools.includes(item.id);
            return (
              <label
                key={item.id}
                className="flex items-center justify-between gap-2 p-2 rounded-md bg-[#141518] border border-[#2A2D34] text-xs cursor-pointer hover:border-[#3B3F4A]"
              >
                <div className="min-w-0">
                  <div className="text-[#E5E7EB] truncate">{item.label}</div>
                  <div className="text-[10px] text-[#6B7280]">{item.group}</div>
                </div>
                <input
                  type="checkbox"
                  checked={visible}
                  disabled={item.id === 'select'}
                  onChange={() => toggleTool(item.id)}
                  className="accent-[#2F80ED] w-3.5 h-3.5 shrink-0"
                />
              </label>
            );
          })}
        </div>

        <div className="px-5 py-3 border-t border-[#32353D] flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-md bg-[#2F80ED] hover:bg-[#2563EB] text-xs font-medium text-white"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
};

