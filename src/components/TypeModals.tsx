import React, { useMemo, useState } from 'react';
import { Check, Loader2, Monitor, Plus, RefreshCw, Replace, Search, Trash2, Type, Upload, X } from 'lucide-react';
import { LocalFontStatus, countTextMatches, parseFontBufferInfo } from '../vector/typography';
import { FontEntry, VectorObject } from '../vector/types';

interface FindReplaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  objects: VectorObject[];
  selectedIds: string[];
  onSelectObjectId: (id: string) => void;
  onReplaceAll: (
    query: string,
    replacement: string,
    options: { matchCase: boolean; wholeWord: boolean; selectedOnly: boolean }
  ) => number;
}

export const FindReplaceModal: React.FC<FindReplaceModalProps> = ({
  isOpen,
  onClose,
  objects,
  selectedIds,
  onSelectObjectId,
  onReplaceAll,
}) => {
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [matchCase, setMatchCase] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [matchCursor, setMatchCursor] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const matchSummary = useMemo(
    () =>
      countTextMatches(objects, findQuery, {
        matchCase,
        wholeWord,
        targetObjectIds: selectedOnly ? selectedIds : undefined,
      }),
    [objects, findQuery, matchCase, wholeWord, selectedOnly, selectedIds]
  );

  if (!isOpen) return null;

  const handleFindNext = () => {
    if (matchSummary.matchedObjectIds.length === 0) {
      setStatusMsg('Tidak ada teks yang cocok.');
      return;
    }
    const idx = matchCursor % matchSummary.matchedObjectIds.length;
    const targetId = matchSummary.matchedObjectIds[idx];
    onSelectObjectId(targetId);
    setMatchCursor(idx + 1);
    setStatusMsg(
      `Menyorot objek teks ${idx + 1} dari ${matchSummary.matchedObjectIds.length} (${matchSummary.totalMatches} kecocokan).`
    );
  };

  const handleReplaceAllClick = () => {
    if (!findQuery) return;
    const replaced = onReplaceAll(findQuery, replaceQuery, {
      matchCase,
      wholeWord,
      selectedOnly,
    });
    if (replaced > 0) {
      setStatusMsg(`Berhasil mengganti ${replaced} kemunculan teks.`);
    } else {
      setStatusMsg('Tidak ada teks yang cocok untuk diganti.');
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Cari & Ganti Teks"
    >
      <div className="bg-[#1C1D21] border border-[#32353D] rounded-xl w-full max-w-md shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#32353D] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-[#2F80ED]" />
            <h2 className="text-sm font-semibold text-white">Cari & Ganti Teks (Ctrl+F)</h2>
          </div>
          <button
            type="button"
            aria-label="Tutup dialog Cari & Ganti Teks"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label htmlFor="find-text-input" className="block text-[11px] font-medium text-[#9CA3AF] mb-1">
              Cari Teks
            </label>
            <input
              id="find-text-input"
              type="text"
              autoFocus
              placeholder="Masukkan kata atau frasa..."
              value={findQuery}
              onChange={(e) => {
                setFindQuery(e.target.value);
                setMatchCursor(0);
                setStatusMsg(null);
              }}
              className="w-full bg-[#141518] border border-[#32353D] rounded-lg px-3 py-2 text-xs text-white focus:border-[#2F80ED] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="replace-text-input" className="block text-[11px] font-medium text-[#9CA3AF] mb-1">
              Ganti Dengan
            </label>
            <input
              id="replace-text-input"
              type="text"
              placeholder="Teks pengganti..."
              value={replaceQuery}
              onChange={(e) => setReplaceQuery(e.target.value)}
              className="w-full bg-[#141518] border border-[#32353D] rounded-lg px-3 py-2 text-xs text-white focus:border-[#2F80ED] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5 pt-1">
            <label className="flex items-center gap-2 text-xs text-[#E5E7EB] cursor-pointer">
              <input
                type="checkbox"
                checked={matchCase}
                onChange={(e) => setMatchCase(e.target.checked)}
                className="accent-[#2F80ED]"
              />
              <span>Cocokkan Huruf Besar/Kecil (Match Case)</span>
            </label>
            <label className="flex items-center gap-2 text-xs text-[#E5E7EB] cursor-pointer">
              <input
                type="checkbox"
                checked={wholeWord}
                onChange={(e) => setWholeWord(e.target.checked)}
                className="accent-[#2F80ED]"
              />
              <span>Kata Utuh Saja (Whole Word)</span>
            </label>
            <label className="flex items-center gap-2 text-xs text-[#E5E7EB] cursor-pointer">
              <input
                type="checkbox"
                checked={selectedOnly}
                disabled={selectedIds.length === 0}
                onChange={(e) => setSelectedOnly(e.target.checked)}
                className="accent-[#2F80ED] disabled:opacity-40"
              />
              <span className={selectedIds.length === 0 ? 'text-[#6B7280]' : ''}>
                Hanya pada Objek Terpilih ({selectedIds.length})
              </span>
            </label>
          </div>

          <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#141518] border border-[#32353D] text-[11px]">
            <span className="text-[#9CA3AF]">Kecocokan ditemukan:</span>
            <span className="font-mono-num text-white font-semibold">
              {findQuery
                ? `${matchSummary.totalMatches} di ${matchSummary.matchedObjectIds.length} objek`
                : '0'}
            </span>
          </div>

          {statusMsg && (
            <p className="text-[11px] text-[#38BDF8] bg-[#2F80ED]/10 border border-[#2F80ED]/30 rounded px-2.5 py-1.5">
              {statusMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleFindNext}
              disabled={!findQuery || matchSummary.matchedObjectIds.length === 0}
              className="px-3 py-1.5 rounded-lg bg-[#25272C] hover:bg-[#32353D] disabled:opacity-40 text-xs text-[#E5E7EB]"
            >
              Temukan Berikutnya
            </button>
            <button
              type="button"
              onClick={handleReplaceAllClick}
              disabled={!findQuery || matchSummary.totalMatches === 0}
              className="px-3.5 py-1.5 rounded-lg bg-[#2F80ED] hover:bg-[#2563EB] disabled:opacity-40 text-xs font-medium text-white inline-flex items-center gap-1.5"
            >
              <Replace className="w-3.5 h-3.5" /> Ganti Semua
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface FontManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  allFonts: FontEntry[];
  hasTextSelection: boolean;
  activeFontFamily?: string;
  systemFontCount?: number;
  localFontStatus?: LocalFontStatus;
  onLoadLocalFonts?: () => void;
  onAddFont: (font: Omit<FontEntry, 'id' | 'custom'>) => void;
  onDeleteCustomFont: (id: string) => void;
  onApplyFontToSelection: (family: string) => void;
}

export const FontManagerModal: React.FC<FontManagerModalProps> = ({
  isOpen,
  onClose,
  allFonts,
  hasTextSelection,
  activeFontFamily,
  systemFontCount = 0,
  localFontStatus = 'idle',
  onLoadLocalFonts,
  onAddFont,
  onDeleteCustomFont,
  onApplyFontToSelection,
}) => {
  const [familyInput, setFamilyInput] = useState('');
  const [categoryInput, setCategoryInput] = useState<FontEntry['category']>('Sans');
  const [googleUrlInput, setGoogleUrlInput] = useState('');
  const [searchFilter, setSearchFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'system' | 'custom'>('all');
  const [showAllFonts, setShowAllFonts] = useState(false);
  const [previewSample, setPreviewSample] = useState('Nusantara Vektor 2026');
  const [fontUploadNotice, setFontUploadNotice] = useState<string | null>(null);

  const filteredFonts = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    return allFonts.filter((f) => {
      if (sourceFilter === 'system' && !f.isSystem) return false;
      if (sourceFilter === 'custom' && !f.custom) return false;
      if (q && !f.family.toLowerCase().includes(q) && !f.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [allFonts, searchFilter, sourceFilter]);

  const visibleFonts = useMemo(() => {
    if (showAllFonts || searchFilter.trim().length > 0 || filteredFonts.length <= 160) {
      return filteredFonts;
    }
    return filteredFonts.slice(0, 160);
  }, [filteredFonts, showAllFonts, searchFilter]);

  if (!isOpen) return null;

  const handleUploadFontFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const info = parseFontBufferInfo(buf, file.name);
      onAddFont({
        family: info.family,
        category: info.category,
        opentypeBase64: info.base64,
      });
      setFontUploadNotice(
        `Font "${info.family}" (${info.glyphsCount} glyph) dimuat — siap dipakai untuk teks & Convert to Outlines.`
      );
    } catch {
      setFontUploadNotice('Gagal membaca file font. Pastikan format .ttf, .otf, atau .woff valid.');
    }
    e.target.value = '';
  };

  const handleSubmitAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = familyInput.trim();
    if (!cleaned) return;
    const autoUrl =
      googleUrlInput.trim() ||
      `https://fonts.googleapis.com/css2?family=${encodeURIComponent(cleaned).replace(/%20/g, '+')}:ital,wght@0,400;0,600;0,700;1,400&display=swap`;
    onAddFont({
      family: cleaned,
      category: categoryInput,
      googleUrl: autoUrl,
    });
    setFamilyInput('');
    setGoogleUrlInput('');
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Manajemen & Pratinjau Font"
    >
      <div className="bg-[#1C1D21] border border-[#32353D] rounded-xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-5 py-3.5 border-b border-[#32353D] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Type className="w-4 h-4 text-[#FF9A00]" />
            <div>
              <h2 className="text-sm font-semibold text-white">Manajemen & Pratinjau Font</h2>
              <p className="text-[11px] text-[#9CA3AF]">
                Kelola koleksi font studio, muat Google Fonts, dan lihat pratinjau langsung
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup Manajemen Font"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Preview & Filter Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="font-search-input" className="block text-[10px] text-[#9CA3AF] mb-1">
                Cari Font
              </label>
              <input
                id="font-search-input"
                type="text"
                placeholder="Filter nama atau kategori (Sans, Serif...)"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="w-full bg-[#141518] border border-[#32353D] rounded px-2.5 py-1.5 text-xs text-white focus:border-[#2F80ED] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="font-sample-input" className="block text-[10px] text-[#9CA3AF] mb-1">
                Teks Pratinjau Langsung
              </label>
              <input
                id="font-sample-input"
                type="text"
                value={previewSample}
                onChange={(e) => setPreviewSample(e.target.value)}
                className="w-full bg-[#141518] border border-[#32353D] rounded px-2.5 py-1.5 text-xs text-white focus:border-[#2F80ED] focus:outline-none"
              />
            </div>
          </div>

          {/* Local System Computer Fonts Scanner */}
          {onLoadLocalFonts && (
            <div className="p-3 rounded-lg bg-[#141518] border border-[#32353D] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Monitor className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" />
                  <span className="text-[11px] font-semibold text-white">
                    Font Terinstal di Komputer Lokal
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#25272C] text-[#93C5FD] font-mono-num">
                    {systemFontCount} terdeteksi
                  </span>
                </div>
                <p className="text-[10px] text-[#9CA3AF] mt-0.5">
                  {localFontStatus === 'denied'
                    ? 'Izin akses font lokal ditolak browser. Klik tombol di kanan lalu pilih Izinkan (Allow), atau gunakan aplikasi Desktop (.exe).'
                    : localFontStatus === 'unsupported'
                      ? 'Browser ini membatasi API Local Fonts. Gunakan Chrome/Edge, aplikasi Desktop Windows (.exe), atau unggah .TTF/.OTF di bawah.'
                      : 'Ambil semua font yang terpasang di Windows / macOS / Linux langsung ke daftar font editor.'}
                </p>
              </div>
              <button
                type="button"
                disabled={localFontStatus === 'loading'}
                onClick={onLoadLocalFonts}
                className="px-3 py-1.5 rounded-lg bg-[#25272C] hover:bg-[#32353D] border border-[#454545] disabled:opacity-50 text-xs font-medium text-white inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
              >
                {localFontStatus === 'loading' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#60A5FA]" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5 text-[#60A5FA]" />
                )}
                {systemFontCount > 0 ? 'Pindai Ulang Font Lokal' : 'Muat Font Komputer'}
              </button>
            </div>
          )}

          {/* Source Filter Pills */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `Semua (${allFonts.length})` },
                  { id: 'system', label: `Font Komputer (${allFonts.filter((f) => f.isSystem).length})` },
                  { id: 'custom', label: `Kustom (${allFonts.filter((f) => f.custom).length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSourceFilter(tab.id);
                    setShowAllFonts(false);
                  }}
                  className={`px-2 py-1 rounded text-[10px] font-medium border transition-colors ${
                    sourceFilter === tab.id
                      ? 'bg-[#2680EB] border-[#2680EB] text-white'
                      : 'bg-[#141518] border-[#32353D] text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="text-[10px] text-[#9CA3AF] font-mono-num">
              {filteredFonts.length} font cocok
            </span>
          </div>

          {/* Font Library List with Live Preview */}
          <div className="border border-[#32353D] rounded-lg divide-y divide-[#25272C] bg-[#141518] max-h-64 overflow-y-auto">
            {visibleFonts.map((f) => {
              const isActive = activeFontFamily === f.family;
              return (
                <div
                  key={f.id}
                  className={`px-3 py-2.5 flex items-center justify-between gap-3 hover:bg-[#1E2026] ${
                    isActive ? 'bg-[#2F80ED]/10' : ''
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-white truncate">{f.family}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#25272C] text-[#9CA3AF]">
                        {f.category}
                      </span>
                      {f.isSystem && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#10B981]/15 text-[#34D399]">
                          Komputer
                        </span>
                      )}
                      {f.custom && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#2F80ED]/20 text-[#60A5FA]">
                          Kustom
                        </span>
                      )}
                    </div>
                    <p
                      className="text-sm text-[#E5E7EB] truncate mt-0.5"
                      style={{ fontFamily: `"${f.family}", sans-serif` }}
                    >
                      {previewSample || 'Abcdef 123 — Desain Vektor'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {hasTextSelection && (
                      <button
                        type="button"
                        onClick={() => onApplyFontToSelection(f.family)}
                        className={`px-2.5 py-1 rounded text-[11px] inline-flex items-center gap-1 ${
                          isActive
                            ? 'bg-[#2F80ED] text-white'
                            : 'bg-[#25272C] hover:bg-[#32353D] text-[#E5E7EB]'
                        }`}
                      >
                        {isActive && <Check className="w-3 h-3" />}
                        {isActive ? 'Dipakai' : 'Terapkan'}
                      </button>
                    )}
                    {f.custom && (
                      <button
                        type="button"
                        aria-label={`Hapus font ${f.family}`}
                        onClick={() => onDeleteCustomFont(f.id)}
                        className="p-1.5 rounded text-[#9CA3AF] hover:text-red-400 hover:bg-[#25272C]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {visibleFonts.length < filteredFonts.length && (
              <div className="p-2.5 text-center">
                <button
                  type="button"
                  onClick={() => setShowAllFonts(true)}
                  className="px-3 py-1 rounded bg-[#25272C] hover:bg-[#32353D] text-[11px] text-[#93C5FD]"
                >
                  Tampilkan semua ({filteredFonts.length} font)
                </button>
              </div>
            )}
            {filteredFonts.length === 0 && (
              <div className="p-4 text-center text-xs text-[#9CA3AF]">
                Tidak ada font yang cocok dengan pencarian.
              </div>
            )}
          </div>

          {/* Upload Local OpenType / TrueType Font File (.ttf / .otf / .woff) */}
          <div className="p-3.5 rounded-lg bg-[#141518] border border-[#32353D] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <span className="block text-[11px] font-semibold text-white">
                Muat File Font Asli (.ttf / .otf / .woff)
              </span>
              <span className="block text-[10px] text-[#9CA3AF]">
                Konversi teks ke kurva (Create Outlines) akan membaca glyph vektor asli dari font yang diunggah.
              </span>
              {fontUploadNotice && (
                <span className="block text-[10px] text-[#38BDF8] mt-1">{fontUploadNotice}</span>
              )}
            </div>
            <label className="px-3 py-1.5 rounded-lg bg-[#2F80ED] hover:bg-[#2563EB] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap">
              <Upload className="w-3.5 h-3.5" /> Unggah .TTF / .OTF
              <input
                type="file"
                accept=".ttf,.otf,.woff"
                className="hidden"
                onChange={handleUploadFontFile}
              />
            </label>
          </div>

          {/* Add Google / Local Font Form */}
          <form
            onSubmit={handleSubmitAdd}
            className="p-3.5 rounded-lg bg-[#141518] border border-[#32353D] space-y-2.5"
          >
            <span className="block text-[11px] font-semibold text-[#E5E7EB]">
              Tambah Font Baru (Google Fonts / Sistem Lokal)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="sm:col-span-2">
                <label htmlFor="add-font-family" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                  Nama Font Family
                </label>
                <input
                  id="add-font-family"
                  type="text"
                  placeholder="Contoh: Poppins, Oswald, Merriweather"
                  value={familyInput}
                  onChange={(e) => setFamilyInput(e.target.value)}
                  className="w-full bg-[#1C1D21] border border-[#32353D] rounded px-2.5 py-1.5 text-xs text-white focus:border-[#2F80ED] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="add-font-cat" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                  Kategori
                </label>
                <select
                  id="add-font-cat"
                  value={categoryInput}
                  onChange={(e) => setCategoryInput(e.target.value as FontEntry['category'])}
                  className="w-full bg-[#1C1D21] border border-[#32353D] rounded px-2 py-1.5 text-xs text-[#E5E7EB]"
                >
                  <option value="Sans">Sans</option>
                  <option value="Serif">Serif</option>
                  <option value="Display">Display</option>
                  <option value="Mono">Mono</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="add-font-url" className="block text-[10px] text-[#9CA3AF] mb-0.5">
                URL Stylesheet CSS (Opsional — otomatis pakai Google Fonts jika kosong)
              </label>
              <input
                id="add-font-url"
                type="url"
                placeholder="https://fonts.googleapis.com/css2?family=..."
                value={googleUrlInput}
                onChange={(e) => setGoogleUrlInput(e.target.value)}
                className="w-full bg-[#1C1D21] border border-[#32353D] rounded px-2.5 py-1.5 text-xs text-white focus:border-[#2F80ED] focus:outline-none"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!familyInput.trim()}
                className="px-3.5 py-1.5 rounded-lg bg-[#FF9A00] hover:bg-[#e58a00] disabled:opacity-40 text-xs font-semibold text-[#111827] inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah ke Pustaka Font
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

interface GlyphsModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeFontFamily: string;
  hasTextSelection: boolean;
  onInsertGlyph: (glyph: string) => void;
}

const GLYPH_CATEGORIES: Array<{
  id: string;
  label: string;
  glyphs: Array<{ char: string; name: string; code: string }>;
}> = [
  {
    id: 'punctuation',
    label: 'Tanda Baca',
    glyphs: [
      { char: '—', name: 'Em Dash', code: 'U+2014' },
      { char: '–', name: 'En Dash', code: 'U+2013' },
      { char: '…', name: 'Ellipsis', code: 'U+2026' },
      { char: '«', name: 'Left Guillemet', code: 'U+00AB' },
      { char: '»', name: 'Right Guillemet', code: 'U+00BB' },
      { char: '“', name: 'Left Double Quote', code: 'U+201C' },
      { char: '”', name: 'Right Double Quote', code: 'U+201D' },
      { char: '‘', name: 'Left Single Quote', code: 'U+2018' },
      { char: '’', name: 'Right Single Quote', code: 'U+2019' },
      { char: '•', name: 'Bullet', code: 'U+2022' },
      { char: '§', name: 'Section', code: 'U+00A7' },
      { char: '¶', name: 'Pilcrow', code: 'U+00B6' },
      { char: '†', name: 'Dagger', code: 'U+2020' },
      { char: '‡', name: 'Double Dagger', code: 'U+2021' },
      { char: '©', name: 'Copyright', code: 'U+00A9' },
      { char: '®', name: 'Registered', code: 'U+00AE' },
      { char: '™', name: 'Trademark', code: 'U+2122' },
      { char: '°', name: 'Degree', code: 'U+00B0' },
    ],
  },
  {
    id: 'currency',
    label: 'Mata Uang',
    glyphs: [
      { char: '$', name: 'Dollar', code: 'U+0024' },
      { char: '€', name: 'Euro', code: 'U+20AC' },
      { char: '£', name: 'Pound', code: 'U+00A3' },
      { char: '¥', name: 'Yen', code: 'U+00A5' },
      { char: '₩', name: 'Won', code: 'U+20A9' },
      { char: '₹', name: 'Rupee', code: 'U+20B9' },
      { char: '฿', name: 'Baht', code: 'U+0E3F' },
      { char: '¢', name: 'Cent', code: 'U+00A2' },
    ],
  },
  {
    id: 'math',
    label: 'Matematika',
    glyphs: [
      { char: '±', name: 'Plus-Minus', code: 'U+00B1' },
      { char: '×', name: 'Multiply', code: 'U+00D7' },
      { char: '÷', name: 'Divide', code: 'U+00F7' },
      { char: '≠', name: 'Not Equal', code: 'U+2260' },
      { char: '≈', name: 'Approx', code: 'U+2248' },
      { char: '≤', name: 'Less or Equal', code: 'U+2264' },
      { char: '≥', name: 'Greater or Equal', code: 'U+2265' },
      { char: '∞', name: 'Infinity', code: 'U+221E' },
      { char: '√', name: 'Square Root', code: 'U+221A' },
      { char: 'π', name: 'Pi', code: 'U+03C0' },
      { char: '∑', name: 'Sigma', code: 'U+2211' },
      { char: 'Δ', name: 'Delta', code: 'U+0394' },
      { char: '‰', name: 'Per Mille', code: 'U+2030' },
      { char: '№', name: 'Numero', code: 'U+2116' },
    ],
  },
  {
    id: 'arrows',
    label: 'Panah',
    glyphs: [
      { char: '→', name: 'Right Arrow', code: 'U+2192' },
      { char: '←', name: 'Left Arrow', code: 'U+2190' },
      { char: '↑', name: 'Up Arrow', code: 'U+2191' },
      { char: '↓', name: 'Down Arrow', code: 'U+2193' },
      { char: '↔', name: 'Left Right', code: 'U+2194' },
      { char: '↗', name: 'North East', code: 'U+2197' },
      { char: '↘', name: 'South East', code: 'U+2198' },
      { char: '➜', name: 'Heavy Arrow', code: 'U+279C' },
      { char: '➤', name: 'Arrowhead', code: 'U+27A4' },
      { char: '↺', name: 'Counterclockwise', code: 'U+21BA' },
      { char: '↻', name: 'Clockwise', code: 'U+21BB' },
      { char: '✓', name: 'Checkmark', code: 'U+2713' },
    ],
  },
  {
    id: 'ornaments',
    label: 'Geometri & Simbol',
    glyphs: [
      { char: '★', name: 'Filled Star', code: 'U+2605' },
      { char: '☆', name: 'Outline Star', code: 'U+2606' },
      { char: '✦', name: 'Four-Point Star', code: 'U+2726' },
      { char: '◆', name: 'Diamond', code: 'U+25C6' },
      { char: '◇', name: 'White Diamond', code: 'U+25C7' },
      { char: '●', name: 'Black Circle', code: 'U+25CF' },
      { char: '○', name: 'White Circle', code: 'U+25CB' },
      { char: '◎', name: 'Bullseye', code: 'U+25CE' },
      { char: '■', name: 'Black Square', code: 'U+25A0' },
      { char: '▲', name: 'Triangle Up', code: 'U+25B2' },
      { char: '♥', name: 'Heart', code: 'U+2665' },
      { char: '☀', name: 'Sun', code: 'U+2600' },
      { char: '⚡', name: 'Zap', code: 'U+26A1' },
      { char: '✂', name: 'Scissors', code: 'U+2702' },
    ],
  },
];

export const GlyphsModal: React.FC<GlyphsModalProps> = ({
  isOpen,
  onClose,
  activeFontFamily,
  hasTextSelection,
  onInsertGlyph,
}) => {
  const [catId, setCatId] = useState<string>('all');
  const [recentGlyphs, setRecentGlyphs] = useState<string[]>(['—', '•', '©', '™', '→', '✦']);

  const displayedGlyphs = useMemo(() => {
    if (catId === 'all') return GLYPH_CATEGORIES.flatMap((c) => c.glyphs);
    return GLYPH_CATEGORIES.find((c) => c.id === catId)?.glyphs ?? [];
  }, [catId]);

  if (!isOpen) return null;

  const handlePickGlyph = (char: string) => {
    setRecentGlyphs((prev) => [char, ...prev.filter((g) => g !== char)].slice(0, 12));
    onInsertGlyph(char);
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Panel Glyphs"
    >
      <div className="bg-[#1E1E1E] border border-[#454545] rounded-xl w-full max-w-xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-4 py-3 border-b border-[#383838] flex items-center justify-between shrink-0 bg-[#252525]">
          <div className="flex items-center gap-2">
            <Type className="w-4 h-4 text-[#FF9A00]" />
            <div>
              <h2 className="text-xs font-semibold text-[#F2F2F2]">Glyphs ({activeFontFamily})</h2>
              <p className="text-[11px] text-[#A0A0A0]">
                {hasTextSelection
                  ? 'Klik glyph untuk menyisipkan ke teks terpilih'
                  : 'Klik glyph untuk membuat objek teks baru di kanvas'}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup Glyphs"
            onClick={onClose}
            className="p-1.5 rounded text-[#A0A0A0] hover:text-white hover:bg-[#323232]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto">
          {recentGlyphs.length > 0 && (
            <div>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#A0A0A0] mb-1.5">
                Baru Digunakan
              </span>
              <div className="flex flex-wrap gap-1">
                {recentGlyphs.map((g) => (
                  <button
                    key={`rec_${g}`}
                    type="button"
                    onClick={() => handlePickGlyph(g)}
                    style={{ fontFamily: activeFontFamily }}
                    className="w-8 h-8 rounded bg-[#2B2B2B] hover:bg-[#2680EB] border border-[#454545] hover:border-[#2680EB] text-sm text-[#F2F2F2] hover:text-white flex items-center justify-center transition-colors"
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1 border-b border-[#383838] pb-2">
            <button
              type="button"
              onClick={() => setCatId('all')}
              className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                catId === 'all'
                  ? 'bg-[#2680EB] text-white'
                  : 'bg-[#2B2B2B] text-[#D1D5DB] hover:bg-[#383838]'
              }`}
            >
              Semua
            </button>
            {GLYPH_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCatId(c.id)}
                className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                  catId === c.id
                    ? 'bg-[#2680EB] text-white'
                    : 'bg-[#2B2B2B] text-[#D1D5DB] hover:bg-[#383838]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-8 sm:grid-cols-10 gap-1.5">
            {displayedGlyphs.map((item) => (
              <button
                key={`${item.code}_${item.name}`}
                type="button"
                title={`${item.name} (${item.code})`}
                onClick={() => handlePickGlyph(item.char)}
                style={{ fontFamily: activeFontFamily }}
                className="h-10 rounded bg-[#141518] hover:bg-[#2680EB] border border-[#383838] hover:border-[#2680EB] text-base text-[#F2F2F2] hover:text-white flex flex-col items-center justify-center transition-colors"
              >
                <span>{item.char}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

