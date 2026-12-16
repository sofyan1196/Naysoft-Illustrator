import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Clock, Loader2, Monitor, Plus, RefreshCw, Search, X } from 'lucide-react';
import { FontEntry } from '../vector/types';
import { ILLUSTRATOR_FONT_SIZE_PRESETS, LocalFontStatus } from '../vector/typography';

interface FontFamilyPickerProps {
  fonts: FontEntry[];
  recentFamilies?: string[];
  value: string;
  onChange: (family: string) => void;
  onOpenFontManager?: () => void;
  systemFontCount?: number;
  localFontStatus?: LocalFontStatus;
  onLoadLocalFonts?: () => void;
  compact?: boolean;
  ariaLabel?: string;
  title?: string;
}

type FontFilterCategory = 'all' | 'Sans' | 'Serif' | 'Display' | 'Mono' | 'system' | 'custom';

export const FontFamilyPicker: React.FC<FontFamilyPickerProps> = ({
  fonts,
  recentFamilies = [],
  value,
  onChange,
  onOpenFontManager,
  systemFontCount = 0,
  localFontStatus = 'idle',
  onLoadLocalFonts,
  compact = false,
  ariaLabel = 'Pilih Keluarga Font',
  title = 'Keluarga Font (Font Family)',
}) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<FontFilterCategory>('all');
  const [showAllRows, setShowAllRows] = useState(false);
  const [coords, setCoords] = useState<{ left: number; top: number; width: number }>({
    left: 12,
    top: 48,
    width: 312,
  });

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const hasCustomFonts = useMemo(() => fonts.some((f) => Boolean(f.custom)), [fonts]);
  const hasSystemFonts = useMemo(
    () => systemFontCount > 0 || fonts.some((f) => Boolean(f.isSystem)),
    [fonts, systemFontCount]
  );

  const updatePopoverPosition = () => {
    const el = triggerRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const popWidth = 316;
    const estHeight = 360;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const left = Math.max(8, Math.min(vw - popWidth - 8, rect.left));
    const spaceBelow = vh - rect.bottom - 10;
    const top =
      spaceBelow >= 230 || rect.top < 250
        ? Math.min(vh - 220, rect.bottom + 4)
        : Math.max(8, rect.top - estHeight - 4);
    setCoords({ left, top, width: popWidth });
  };

  useLayoutEffect(() => {
    if (!open) return;
    updatePopoverPosition();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 10);

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      setOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    const handleResize = () => updatePopoverPosition();

    window.addEventListener('mousedown', handleMouseDown, true);
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('resize', handleResize);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('mousedown', handleMouseDown, true);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('resize', handleResize);
    };
  }, [open]);

  const recentEntries = useMemo(() => {
    if (recentFamilies.length === 0) return [];
    const byFamily = new Map<string, FontEntry>();
    fonts.forEach((f) => byFamily.set(f.family.toLowerCase(), f));
    const list: FontEntry[] = [];
    for (const fam of recentFamilies) {
      const found = byFamily.get(fam.toLowerCase());
      if (found) list.push(found);
    }
    return list;
  }, [fonts, recentFamilies]);

  const filteredFonts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return fonts.filter((f) => {
      if (category === 'custom' && !f.custom) return false;
      if (category === 'system' && !f.isSystem) return false;
      if (category !== 'all' && category !== 'custom' && category !== 'system' && f.category !== category) {
        return false;
      }
      if (q && !f.family.toLowerCase().includes(q) && !f.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [fonts, search, category]);

  const visibleFonts = useMemo(() => {
    if (showAllRows || search.trim().length > 0 || filteredFonts.length <= 180) {
      return filteredFonts;
    }
    return filteredFonts.slice(0, 180);
  }, [filteredFonts, showAllRows, search]);

  const handleSelectFont = (family: string) => {
    onChange(family);
    setOpen(false);
    setSearch('');
  };

  const renderFontRow = (fontItem: FontEntry, keyPrefix: string) => {
    const isActive = value.toLowerCase() === fontItem.family.toLowerCase();
    return (
      <button
        key={`${keyPrefix}_${fontItem.id}`}
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => handleSelectFont(fontItem.family)}
        className={`nv-font-row w-full text-left px-2.5 py-1.5 flex items-center justify-between gap-2 transition-colors ${
          isActive ? 'nv-font-row-active bg-[#2680EB]/25 text-white' : 'hover:bg-[#2680EB]/15'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="w-3.5 h-3.5 flex items-center justify-center shrink-0">
            {isActive && <Check className="w-3.5 h-3.5 text-[#FF9A00]" />}
          </span>
          <span
            className="text-xs truncate"
            style={{ fontFamily: `"${fontItem.family}", sans-serif` }}
          >
            {fontItem.family}
          </span>
          <span className="nv-font-cat text-[9px] px-1 py-0.2 rounded bg-[#323232] text-[#A0A0A0] shrink-0">
            {fontItem.custom ? 'Kustom' : fontItem.isSystem ? 'Sistem' : fontItem.category}
          </span>
        </div>
        <span
          className="nv-font-sample text-[13px] text-[#D1D5DB] shrink-0 pl-2"
          style={{ fontFamily: `"${fontItem.family}", sans-serif` }}
        >
          Sample
        </span>
      </button>
    );
  };

  const portalBody =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={popoverRef}
            role="listbox"
            aria-label="Daftar Font"
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              left: coords.left,
              top: coords.top,
              width: coords.width,
            }}
            className="nv-font-picker-popover z-[9999] bg-[#2B2B2B] border border-[#454545] rounded-lg shadow-2xl overflow-hidden text-[#F2F2F2]"
          >
            {/* Search input */}
            <div className="p-2 border-b border-[#454545] space-y-1.5">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-[#A0A0A0] absolute left-2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  aria-label="Cari font"
                  placeholder="Cari font (mis. Roboto, Playfair, Mono)..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="nv-font-search w-full bg-[#1E1E1E] border border-[#454545] rounded pl-7 pr-6 py-1 text-xs text-[#F2F2F2] placeholder:text-[#707070] focus:border-[#2680EB] focus:outline-none"
                />
                {search && (
                  <button
                    type="button"
                    aria-label="Hapus pencarian font"
                    onClick={() => setSearch('')}
                    className="absolute right-1.5 p-0.5 text-[#A0A0A0] hover:text-white"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Category Filter Tabs */}
              <div className="flex items-center gap-1 flex-wrap">
                {(
                  [
                    { id: 'all', label: 'Semua' },
                    { id: 'Sans', label: 'Sans' },
                    { id: 'Serif', label: 'Serif' },
                    { id: 'Display', label: 'Display' },
                    { id: 'Mono', label: 'Mono' },
                    ...(hasSystemFonts ? [{ id: 'system' as const, label: 'Sistem' }] : []),
                    ...(hasCustomFonts ? [{ id: 'custom' as const, label: 'Kustom' }] : []),
                  ] as Array<{ id: FontFilterCategory; label: string }>
                ).map((tab) => {
                  const active = category === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setCategory(tab.id);
                        setShowAllRows(false);
                      }}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-medium border transition-colors ${
                        active
                          ? 'bg-[#FF9A00] border-[#FF9A00] text-[#1E1E1E]'
                          : 'bg-[#1E1E1E] border-[#454545] text-[#A0A0A0] hover:text-[#F2F2F2]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Local Computer Fonts Bar */}
              {onLoadLocalFonts && (
                <div className="pt-0.5 flex items-center justify-between gap-2 text-[10px]">
                  {localFontStatus === 'loading' ? (
                    <span className="inline-flex items-center gap-1.5 text-[#93C5FD]">
                      <Loader2 className="w-3 h-3 animate-spin" /> Memindai font komputer lokal...
                    </span>
                  ) : hasSystemFonts ? (
                    <>
                      <span className="text-[#34D399] inline-flex items-center gap-1 truncate">
                        <Monitor className="w-3 h-3 shrink-0" />
                        {systemFontCount > 0 ? `${systemFontCount} font komputer aktif` : 'Font komputer aktif'}
                      </span>
                      <button
                        type="button"
                        onClick={onLoadLocalFonts}
                        className="text-[#93C5FD] hover:text-white inline-flex items-center gap-1 shrink-0"
                        title="Pindai ulang font dari sistem lokal"
                      >
                        <RefreshCw className="w-2.5 h-2.5" /> Muat Ulang
                      </button>
                    </>
                  ) : localFontStatus === 'unsupported' ? (
                    <span className="text-[#9CA3AF] leading-tight">
                      Font komputer lokal otomatis di Chrome/Edge &amp; Desktop App (.exe).
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={onLoadLocalFonts}
                      className="w-full py-1 px-2 rounded bg-[#2680EB]/15 hover:bg-[#2680EB]/25 border border-[#2680EB]/40 text-[#93C5FD] hover:text-white font-medium inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Monitor className="w-3 h-3" />
                      {localFontStatus === 'denied'
                        ? 'Izinkan Ulang Font Komputer Lokal'
                        : 'Muat Semua Font Komputer Lokal'}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Font List */}
            <div className="max-h-64 overflow-y-auto divide-y divide-[#383838]/60">
              {!search.trim() && category === 'all' && recentEntries.length > 0 && (
                <div className="py-1 bg-[#232323]/60">
                  <div className="px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#A0A0A0] flex items-center gap-1">
                    <Clock className="w-2.5 h-2.5 text-[#FF9A00]" /> Baru Dipakai
                  </div>
                  {recentEntries.map((item) => renderFontRow(item, 'recent'))}
                </div>
              )}

              {filteredFonts.length === 0 ? (
                <div className="px-3 py-5 text-center text-xs text-[#A0A0A0]">
                  Tidak ada font yang cocok dengan &ldquo;{search}&rdquo;.
                </div>
              ) : (
                <div className="py-1">
                  {visibleFonts.map((item) => renderFontRow(item, 'all'))}
                  {visibleFonts.length < filteredFonts.length && (
                    <div className="px-2.5 py-2 text-center">
                      <button
                        type="button"
                        onClick={() => setShowAllRows(true)}
                        className="w-full py-1 rounded bg-[#1E1E1E] hover:bg-[#323232] border border-[#454545] text-[11px] text-[#93C5FD]"
                      >
                        Tampilkan semua ({filteredFonts.length} font)
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer: Font Manager */}
            {onOpenFontManager && (
              <div className="p-1.5 border-t border-[#454545] bg-[#202020]">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenFontManager();
                  }}
                  className="w-full py-1 px-2 rounded text-[11px] font-medium text-[#60A5FA] hover:bg-[#323232] flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Kelola &amp; Unggah Font (.TTF/.OTF)...
                </button>
              </div>
            )}
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        title={`${title}: ${value}`}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={() => setOpen((v) => !v)}
        className={
          compact
            ? 'bg-[#1E1E1E] border border-[#454545] hover:border-[#6B7280] rounded px-2 py-0.5 text-[11px] text-[#F2F2F2] flex items-center justify-between gap-1.5 min-w-[132px] max-w-[165px]'
            : 'w-full bg-[#141518] border border-[#32353D] hover:border-[#4B5563] rounded px-2.5 py-1.5 text-xs text-[#F3F4F6] flex items-center justify-between gap-2'
        }
      >
        <span
          className="truncate text-left"
          style={{ fontFamily: `"${value}", sans-serif` }}
        >
          {value}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-[#A0A0A0] shrink-0" />
      </button>
      {portalBody}
    </>
  );
};

interface FontSizeComboProps {
  value: number;
  onChange: (size: number) => void;
  id?: string;
  compact?: boolean;
  ariaLabel?: string;
}

export const FontSizeCombo: React.FC<FontSizeComboProps> = ({
  value,
  onChange,
  id,
  compact = false,
  ariaLabel = 'Ukuran Font (pt)',
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ left: number; top: number }>({ left: 12, top: 48 });
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (!open || !wrapRef.current || typeof window === 'undefined') return;
    const rect = wrapRef.current.getBoundingClientRect();
    const left = Math.max(8, Math.min(window.innerWidth - 92, rect.left));
    const spaceBelow = window.innerHeight - rect.bottom - 10;
    const top =
      spaceBelow >= 200 || rect.top < 220
        ? Math.min(window.innerHeight - 180, rect.bottom + 3)
        : Math.max(8, rect.top - 220);
    setCoords({ left, top });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (wrapRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onDown, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('mousedown', onDown, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className={`inline-flex items-stretch ${compact ? '' : 'w-full'}`}>
      <input
        id={id}
        aria-label={ariaLabel}
        type="number"
        min={6}
        max={300}
        value={Math.round(value)}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (Number.isFinite(n) && n >= 6) {
            onChange(Math.min(300, Math.max(6, n)));
          }
        }}
        className={
          compact
            ? 'w-12 bg-[#1E1E1E] border border-[#454545] rounded-l px-1.5 py-0.5 text-[11px] font-mono-num text-[#F2F2F2] focus:border-[#2680EB] focus:outline-none'
            : 'flex-1 min-w-0 bg-[#141518] border border-[#32353D] rounded-l px-2 py-1 text-xs font-mono-num text-white focus:border-[#2F80ED] focus:outline-none'
        }
      />
      <button
        type="button"
        aria-label="Preset Ukuran Font"
        aria-expanded={open}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={() => setOpen((v) => !v)}
        className={
          compact
            ? 'px-1 bg-[#2B2B2B] hover:bg-[#383838] border border-l-0 border-[#454545] rounded-r text-[#A0A0A0] hover:text-[#F2F2F2] flex items-center'
            : 'px-1.5 bg-[#25272C] hover:bg-[#32353D] border border-l-0 border-[#32353D] rounded-r text-[#9CA3AF] hover:text-white flex items-center'
        }
      >
        <ChevronDown className="w-3 h-3" />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            onMouseDown={(e) => e.stopPropagation()}
            style={{ position: 'fixed', left: coords.left, top: coords.top, width: 84 }}
            className="nv-font-picker-popover z-[9999] bg-[#2B2B2B] border border-[#454545] rounded-md shadow-2xl max-h-56 overflow-y-auto py-1 text-[#F2F2F2]"
          >
            {ILLUSTRATOR_FONT_SIZE_PRESETS.map((pt) => {
              const active = Math.round(value) === pt;
              return (
                <button
                  key={pt}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onChange(pt);
                    setOpen(false);
                  }}
                  className={`nv-font-row w-full text-left px-2.5 py-1 text-[11px] font-mono-num flex items-center justify-between ${
                    active ? 'nv-font-row-active bg-[#2680EB] text-white' : 'hover:bg-[#2680EB]/20'
                  }`}
                >
                  <span>{pt}</span>
                  <span className="text-[9px] opacity-70">pt</span>
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
};
