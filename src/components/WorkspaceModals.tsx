import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Command,
  Download,
  HelpCircle,
  Keyboard,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { ToolId } from '../vector/types';
import {
  buildShortcutPresetMap,
  DEFAULT_SHORTCUTS,
  detectActivePreset,
  findShortcutConflicts,
  formatEventCombo,
  formatShortcutCheatSheetText,
  loadCustomShortcuts,
  normalizeShortcutCombo,
  saveCustomShortcuts,
  SHORTCUT_CATEGORIES,
  ShortcutActionId,
  ShortcutCategory,
  ShortcutEntry,
  ShortcutMap,
  ShortcutPresetId,
  ShortcutScope,
} from '../vector/shortcuts';

export {
  buildShortcutPresetMap,
  DEFAULT_SHORTCUTS,
  detectActivePreset,
  findShortcutConflicts,
  formatEventCombo,
  formatShortcutCheatSheetText,
  loadCustomShortcuts,
  normalizeShortcutCombo,
  saveCustomShortcuts,
  SHORTCUT_CATEGORIES,
};
export type {
  ShortcutActionId,
  ShortcutCategory,
  ShortcutEntry,
  ShortcutMap,
  ShortcutPresetId,
  ShortcutScope,
};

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

// Shortcut registry, presets, conflict detection, and persistence moved to ../vector/shortcuts.ts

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
  shortcuts: ShortcutMap;
  onUpdateShortcuts: (next: ShortcutMap) => void;
}

export const ShortcutSettingsModal: React.FC<ShortcutSettingsModalProps> = ({
  isOpen,
  onClose,
  shortcuts,
  onUpdateShortcuts,
}) => {
  const [capturingId, setCapturingId] = useState<ShortcutActionId | null>(null);
  const [filter, setFilter] = useState('');
  const [scopeFilter, setScopeFilter] = useState<'all' | ShortcutScope>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ShortcutCategory>('all');
  const [onlyConflicts, setOnlyConflicts] = useState(false);

  const activePreset = useMemo(() => detectActivePreset(shortcuts), [shortcuts]);
  const conflictsMap = useMemo(() => findShortcutConflicts(shortcuts), [shortcuts]);
  const conflictCount = Object.keys(conflictsMap).length;

  const entryLabelById = useMemo(
    () => Object.fromEntries(DEFAULT_SHORTCUTS.map((s) => [s.id, s.label])) as Record<ShortcutActionId, string>,
    []
  );

  useEffect(() => {
    if (!isOpen) {
      setCapturingId(null);
      return;
    }
  }, [isOpen]);

  useEffect(() => {
    if (!capturingId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setCapturingId(null);
        return;
      }
      if (e.key === 'Backspace' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
        onUpdateShortcuts({ ...shortcuts, [capturingId]: '' });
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

  const availableCategories = useMemo(() => {
    if (scopeFilter === 'tools') return SHORTCUT_CATEGORIES.filter((c) => c === 'Tools' || c === 'Color & Mode');
    if (scopeFilter === 'menu') return SHORTCUT_CATEGORIES.filter((c) => c !== 'Tools' && c !== 'Color & Mode');
    return SHORTCUT_CATEGORIES;
  }, [scopeFilter]);

  useEffect(() => {
    if (categoryFilter !== 'all' && !availableCategories.includes(categoryFilter)) {
      setCategoryFilter('all');
    }
  }, [availableCategories, categoryFilter]);

  const filteredEntries = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return DEFAULT_SHORTCUTS.filter((s) => {
      if (scopeFilter !== 'all' && s.scope !== scopeFilter) return false;
      if (categoryFilter !== 'all' && s.category !== categoryFilter) return false;
      const activeCombo = shortcuts[s.id] ?? '';
      const norm = normalizeShortcutCombo(activeCombo);
      const isConflict = Boolean(norm && conflictsMap[norm] && conflictsMap[norm].length > 1);
      if (onlyConflicts && !isConflict) return false;
      if (!q) return true;
      return (
        s.label.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        activeCombo.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, conflictsMap, filter, onlyConflicts, scopeFilter, shortcuts]);

  const groupedSections = useMemo(() => {
    const map = new Map<ShortcutCategory, ShortcutEntry[]>();
    for (const item of filteredEntries) {
      const list = map.get(item.category) ?? [];
      list.push(item);
      map.set(item.category, list);
    }
    return SHORTCUT_CATEGORIES.map((cat) => ({
      category: cat,
      items: map.get(cat) ?? [],
    })).filter((g) => g.items.length > 0);
  }, [filteredEntries]);

  if (!isOpen) return null;

  const handleExportCheatSheet = () => {
    const txt = formatShortcutCheatSheetText(shortcuts);
    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'naysoft-vecta-keyboard-shortcuts.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard Shortcuts (Adobe Illustrator Parity)"
      onClick={onClose}
    >
      <div
        className="bg-[#1C1D21] border border-[#32353D] rounded-xl w-full max-w-3xl shadow-2xl overflow-hidden max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#32353D] flex items-center justify-between gap-3 shrink-0 bg-[#232429]">
          <div className="flex items-center gap-2.5">
            <Keyboard className="w-4 h-4 text-[#FF9A00] shrink-0" />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-white">Keyboard Shortcuts</h2>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#141518] border border-[#32353D] text-[#9CA3AF]">
                  Alt+Shift+Ctrl+K
                </span>
              </div>
              <p className="text-[11px] text-[#9CA3AF]">
                Klik kolom pintasan lalu tekan kombinasi tombol baru · Backspace untuk menghapus · Esc untuk batal
              </p>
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

        {/* Illustrator Preset + Scope + Category Toolbar */}
        <div className="px-5 py-3 border-b border-[#32353D] space-y-2.5 shrink-0 bg-[#18191D]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Scope Switcher like Illustrator Tools / Menu Commands */}
            <div className="inline-flex rounded-md bg-[#111215] p-0.5 border border-[#32353D]" role="tablist" aria-label="Filter tipe pintasan">
              {(
                [
                  { id: 'all', label: `Semua (${DEFAULT_SHORTCUTS.length})` },
                  { id: 'tools', label: `Tools (${DEFAULT_SHORTCUTS.filter((s) => s.scope === 'tools').length})` },
                  { id: 'menu', label: `Menu Commands (${DEFAULT_SHORTCUTS.filter((s) => s.scope === 'menu').length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={scopeFilter === tab.id}
                  onClick={() => setScopeFilter(tab.id)}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                    scopeFilter === tab.id
                      ? 'bg-[#2680EB] text-white shadow-xs'
                      : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Preset Set Selector */}
            <div className="flex items-center gap-2">
              <label htmlFor="shortcut-set-select" className="text-[11px] text-[#9CA3AF]">
                Set:
              </label>
              <select
                id="shortcut-set-select"
                aria-label="Set Preset Shortcut"
                value={activePreset}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'illustrator_cc' || val === 'vecta_classic') {
                    onUpdateShortcuts(buildShortcutPresetMap(val));
                  }
                }}
                className="bg-[#141518] border border-[#32353D] rounded-md px-2.5 py-1 text-[11px] text-[#F3F4F6] focus:outline-none focus:border-[#2680EB]"
              >
                <option value="illustrator_cc">Adobe Illustrator CC (Default)</option>
                <option value="vecta_classic">NAYSOFT VECTA Classic</option>
                {activePreset === 'custom' && <option value="custom">Custom (Dimodifikasi)</option>}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Cari nama alat, menu, atau tombol (misal: Ctrl+8, Scale, Pen)..."
                aria-label="Cari pintasan keyboard"
                className="w-full bg-[#141518] border border-[#32353D] rounded-md pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#2F80ED]"
              />
            </div>

            <select
              aria-label="Filter Kategori Shortcut"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | ShortcutCategory)}
              className="bg-[#141518] border border-[#32353D] rounded-md px-2.5 py-1.5 text-xs text-[#E5E7EB] focus:outline-none focus:border-[#2680EB]"
            >
              <option value="all">Semua Kategori</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            {conflictCount > 0 && (
              <button
                type="button"
                onClick={() => setOnlyConflicts((v) => !v)}
                className={`px-2.5 py-1.5 rounded-md border text-xs flex items-center gap-1.5 transition-colors ${
                  onlyConflicts
                    ? 'bg-[#F59E0B]/20 border-[#F59E0B] text-[#FBBF24]'
                    : 'bg-[#2A2114] border-[#78350F] text-[#FCD34D] hover:border-[#F59E0B]'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                {conflictCount} Konflik
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setOnlyConflicts(false);
                onUpdateShortcuts(buildShortcutPresetMap('illustrator_cc'));
              }}
              className="px-2.5 py-1.5 rounded-md bg-[#25272C] hover:bg-[#32353D] border border-[#32353D] text-xs text-[#E5E7EB] flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Default
            </button>
          </div>
        </div>

        {/* Column Header */}
        <div className="px-5 py-1.5 bg-[#141518] border-b border-[#2A2D34] grid grid-cols-[1fr_auto_56px] items-center text-[10px] uppercase tracking-wider text-[#9CA3AF] font-semibold shrink-0">
          <span>Command / Tool</span>
          <span className="pr-3">Shortcut</span>
          <span className="text-right">Aksi</span>
        </div>

        {/* Categorized Scrollable Shortcut List */}
        <div className="flex-1 overflow-y-auto px-5 py-2 space-y-3">
          {groupedSections.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#9CA3AF]">
              Tidak ada pintasan yang cocok dengan filter saat ini.
            </div>
          ) : (
            groupedSections.map((group) => (
              <div key={group.category} className="space-y-0.5">
                <div className="sticky top-0 z-10 py-1 px-2 -mx-2 bg-[#1C1D21]/95 backdrop-blur-xs border-b border-[#2A2D34] flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#FF9A00]">
                    {group.category}
                  </span>
                  <span className="text-[10px] text-[#6B7280]">{group.items.length} item</span>
                </div>

                <div className="divide-y divide-[#25272C]">
                  {group.items.map((item) => {
                    const isCapturing = capturingId === item.id;
                    const activeVal = shortcuts[item.id] ?? '';
                    const isModified = normalizeShortcutCombo(activeVal) !== normalizeShortcutCombo(item.combo);
                    const norm = normalizeShortcutCombo(activeVal);
                    const conflictIds = norm ? (conflictsMap[norm] ?? []).filter((id) => id !== item.id) : [];
                    const hasConflict = conflictIds.length > 0;
                    const conflictNames = conflictIds.map((id) => entryLabelById[id] ?? id).join(', ');

                    return (
                      <div
                        key={item.id}
                        className={`py-1.5 grid grid-cols-[1fr_auto_56px] items-center gap-2 rounded px-1 -mx-1 ${
                          hasConflict ? 'bg-[#F59E0B]/5' : 'hover:bg-[#23252B]/60'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs text-[#E5E7EB] truncate">{item.label}</span>
                            {isModified && (
                              <span
                                className="w-1.5 h-1.5 rounded-full bg-[#60A5FA] shrink-0"
                                title={`Diubah dari default (${item.combo || 'Kosong'})`}
                              />
                            )}
                          </div>
                          {hasConflict && (
                            <div className="text-[10px] text-[#FBBF24] flex items-center gap-1 truncate">
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              <span className="truncate">Bentrok dengan: {conflictNames}</span>
                            </div>
                          )}
                          {!hasConflict && item.description && (
                            <div className="text-[10px] text-[#6B7280] truncate">{item.description}</div>
                          )}
                        </div>

                        <button
                          type="button"
                          aria-label={`Ubah pintasan ${item.label}`}
                          onClick={() => setCapturingId(isCapturing ? null : item.id)}
                          className={`min-w-[116px] px-2.5 py-1 rounded text-xs font-mono-num border text-center transition-colors ${
                            isCapturing
                              ? 'bg-[#2680EB] border-[#60A5FA] text-white animate-pulse'
                              : hasConflict
                              ? 'bg-[#2A2114] border-[#F59E0B]/70 text-[#FCD34D] hover:border-[#FBBF24]'
                              : activeVal
                              ? 'bg-[#141518] border-[#32353D] text-[#F3F4F6] hover:border-[#60A5FA]'
                              : 'bg-[#141518]/60 border-[#2A2D34] text-[#6B7280] hover:border-[#60A5FA] hover:text-[#9CA3AF]'
                          }`}
                        >
                          {isCapturing ? 'Tekan tombol...' : activeVal || '—'}
                        </button>

                        <div className="flex items-center justify-end gap-1">
                          {isModified && (
                            <button
                              type="button"
                              aria-label={`Reset pintasan ${item.label}`}
                              title={`Kembalikan ke default (${item.combo || 'Kosong'})`}
                              onClick={() => onUpdateShortcuts({ ...shortcuts, [item.id]: item.combo })}
                              className="p-1 rounded text-[#9CA3AF] hover:text-white hover:bg-[#32353D]"
                            >
                              <RotateCcw className="w-3 h-3" />
                            </button>
                          )}
                          {activeVal && (
                            <button
                              type="button"
                              aria-label={`Hapus pintasan ${item.label}`}
                              title="Kosongkan pintasan ini"
                              onClick={() => onUpdateShortcuts({ ...shortcuts, [item.id]: '' })}
                              className="p-1 rounded text-[#9CA3AF] hover:text-[#EF4444] hover:bg-[#32353D]"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#32353D] bg-[#18191D] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-[#9CA3AF]">
            Menampilkan {filteredEntries.length} dari {DEFAULT_SHORTCUTS.length} pintasan Illustrator
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCheatSheet}
              className="px-3 py-1.5 rounded-md bg-[#25272C] hover:bg-[#32353D] border border-[#32353D] text-xs text-[#E5E7EB] flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Ekspor Daftar (.TXT)
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-md bg-[#2680EB] hover:bg-[#1E6CD1] text-xs font-medium text-white"
            >
              Selesai
            </button>
          </div>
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
            <div className="font-semibold text-white">Pintasan Penting (Adobe Illustrator CC)</div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
              <span>Selection / Direct</span>
              <span className="font-mono-num text-right text-[#9CA3AF]">V / A</span>
              <span>Pen / Anchor / Blob Brush</span>
              <span className="font-mono-num text-right text-[#9CA3AF]">P / Shift+C / Shift+B</span>
              <span>Shape Builder / Live Paint</span>
              <span className="font-mono-num text-right text-[#9CA3AF]">Shift+M / K</span>
              <span>Scale / Gradient / Mesh</span>
              <span className="font-mono-num text-right text-[#9CA3AF]">S / G / U</span>
              <span>Compound Path / Clipping Mask</span>
              <span className="font-mono-num text-right text-[#9CA3AF]">Ctrl+8 / Ctrl+7</span>
              <span>Keyboard Shortcuts / Cari Perintah</span>
              <span className="font-mono-num text-right text-[#9CA3AF]">Alt+Shift+Ctrl+K / Ctrl+K</span>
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
  { id: 'polygon', label: 'Polygon Tool', group: 'Bentuk' },
  { id: 'star', label: 'Star Tool', group: 'Bentuk' },
  { id: 'scissors', label: 'Scissors Tool (C)', group: 'Edit Path & Transform' },
  { id: 'knife', label: 'Knife Tool', group: 'Edit Path & Transform' },
  { id: 'eraser', label: 'Eraser Tool (Shift+E)', group: 'Edit Path & Transform' },
  { id: 'shapeBuilder', label: 'Shape Builder Tool (Shift+M)', group: 'Edit Path & Transform' },
  { id: 'livePaint', label: 'Live Paint Bucket (K)', group: 'Edit Path & Transform' },
  { id: 'width', label: 'Width Tool (Shift+W)', group: 'Edit Path & Transform' },
  { id: 'blend', label: 'Blend Tool (W)', group: 'Edit Path & Transform' },
  { id: 'rotate', label: 'Rotate Tool (R)', group: 'Edit Path & Transform' },
  { id: 'reflect', label: 'Reflect Tool (O)', group: 'Edit Path & Transform' },
  { id: 'scaleTool', label: 'Scale Tool (S)', group: 'Edit Path & Transform' },
  { id: 'shear', label: 'Shear Tool (Shift+Q)', group: 'Edit Path & Transform' },
  { id: 'freeTransform', label: 'Free Transform Tool (E)', group: 'Edit Path & Transform' },
  { id: 'liquify', label: 'Liquify Tool (Shift+R)', group: 'Edit Path & Transform' },
  { id: 'text', label: 'Type Tool (T)', group: 'Teks & Simbol' },
  { id: 'areaType', label: 'Area Type Tool', group: 'Teks & Simbol' },
  { id: 'typeOnPath', label: 'Type on Path Tool (Shift+T)', group: 'Teks & Simbol' },
  { id: 'verticalType', label: 'Vertical Type Tool (Shift+I)', group: 'Teks & Simbol' },
  { id: 'symbolSprayer', label: 'Symbol Sprayer Tool (Shift+S)', group: 'Teks & Simbol' },
  { id: 'gradient', label: 'Gradient Tool (G)', group: 'Warna & Navigasi' },
  { id: 'gradientMesh', label: 'Mesh Tool / Gradient Mesh (U)', group: 'Warna & Navigasi' },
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

