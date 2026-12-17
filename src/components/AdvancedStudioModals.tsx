import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  Grid,
  HelpCircle,
  Palette,
  Play,
  RotateCcw,
  Square,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import {
  adjustHexHsb,
  extractPaletteColors,
} from '../vector/colorManagement';
import {
  DEFAULT_GRAPH_CSV,
  DEFAULT_GRAPH_PALETTE,
  GraphConfig,
  GraphType,
  parseGraphCsv,
  parseMacrosJson,
  serializeMacrosJson,
} from '../vector/graphAndMacro';
import {
  MacroActionStep,
  PerspectiveGridConfig,
  VectorMacro,
  VectorObject,
} from '../vector/types';

// ============================================================================
// 1. Recolor Artwork Modal
// ============================================================================

interface RecolorArtworkModalProps {
  isOpen: boolean;
  onClose: () => void;
  objects: VectorObject[];
  selectedIds: string[];
  onApplyRecolor: (
    colorMap: Record<string, string>,
    options: { hueShiftDeg: number; saturationScale: number; brightnessScale: number; selectedOnly: boolean }
  ) => void;
}

export const RecolorArtworkModal: React.FC<RecolorArtworkModalProps> = ({
  isOpen,
  onClose,
  objects,
  selectedIds,
  onApplyRecolor,
}) => {
  const [selectedOnly, setSelectedOnly] = useState(selectedIds.length > 0);
  const [hueShift, setHueShift] = useState(0);
  const [satScale, setSatScale] = useState(1);
  const [brightScale, setBrightScale] = useState(1);
  const [customMap, setCustomMap] = useState<Record<string, string>>({});

  useEffect(() => {
    if (isOpen) {
      setSelectedOnly(selectedIds.length > 0);
      setHueShift(0);
      setSatScale(1);
      setBrightScale(1);
      setCustomMap({});
    }
  }, [isOpen, selectedIds.length]);

  const extracted = useMemo(
    () =>
      extractPaletteColors(
        objects,
        selectedOnly && selectedIds.length > 0 ? selectedIds : undefined
      ),
    [objects, selectedOnly, selectedIds]
  );

  if (!isOpen) return null;

  const getMappedColor = (srcHex: string) => {
    const manual = customMap[srcHex];
    if (manual) return manual;
    return adjustHexHsb(srcHex, hueShift, satScale, brightScale);
  };

  const applyPresetPalette = (palette: string[]) => {
    const next: Record<string, string> = {};
    extracted.forEach((item, idx) => {
      next[item.hex] = palette[idx % palette.length];
    });
    setCustomMap(next);
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Recolor Artwork"
    >
      <div className="bg-[#1C1D21] border border-[#32353D] rounded-xl w-full max-w-xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-5 py-3.5 border-b border-[#32353D] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-[#FF9A00]" />
            <div>
              <h2 className="text-sm font-semibold text-white">Recolor Artwork (Ganti Palet Massal)</h2>
              <p className="text-[11px] text-[#9CA3AF]">
                Petakan ulang seluruh warna fill, stroke, dan gradien secara serentak
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup Recolor Artwork"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedOnly(true)}
                disabled={selectedIds.length === 0}
                className={`px-2.5 py-1 rounded whitespace-nowrap ${
                  selectedOnly && selectedIds.length > 0
                    ? 'bg-[#2F80ED] text-white'
                    : 'bg-[#141518] text-[#9CA3AF] disabled:opacity-40'
                }`}
              >
                Objek Terpilih ({selectedIds.length})
              </button>
              <button
                type="button"
                onClick={() => setSelectedOnly(false)}
                className={`px-2.5 py-1 rounded whitespace-nowrap ${
                  !selectedOnly || selectedIds.length === 0
                    ? 'bg-[#2F80ED] text-white'
                    : 'bg-[#141518] text-[#9CA3AF]'
                }`}
              >
                Seluruh Dokumen
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setCustomMap({});
                setHueShift(0);
                setSatScale(1);
                setBrightScale(1);
              }}
              className="px-2 py-1 rounded bg-[#25272C] hover:bg-[#32353D] text-[11px] text-[#E5E7EB] inline-flex items-center gap-1 whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>

          {/* Harmony Palettes */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-medium text-[#9CA3AF]">Preset Harmoni Cepat</span>
            <div className="grid grid-cols-3 gap-2">
              {[
                { name: 'Nordik Dingin', cols: ['#0F172A', '#38BDF8', '#0EA5E9', '#E2E8F0', '#1E293B'] },
                { name: 'Senja Hangat', cols: ['#9A3412', '#F97316', '#FACC15', '#FEF3C7', '#431407'] },
                { name: 'Botani Segar', cols: ['#064E3B', '#10B981', '#34D399', '#D1FAE5', '#065F46'] },
              ].map((pr) => (
                <button
                  key={pr.name}
                  type="button"
                  onClick={() => applyPresetPalette(pr.cols)}
                  className="p-2 rounded-lg bg-[#141518] border border-[#32353D] hover:border-[#2F80ED] text-left space-y-1"
                >
                  <div className="flex gap-0.5 h-2.5 rounded overflow-hidden">
                    {pr.cols.map((c) => (
                      <span key={c} className="flex-1" style={{ backgroundColor: c }} />
                    ))}
                  </div>
                  <span className="block text-[10px] text-[#E5E7EB] truncate">{pr.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Global HSB Sliders */}
          <div className="p-3 rounded-lg bg-[#141518] border border-[#32353D] space-y-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="w-24 text-[#9CA3AF]">Geser Hue</span>
              <input
                type="range"
                min={-180}
                max={180}
                value={hueShift}
                onChange={(e) => setHueShift(Number(e.target.value))}
                className="flex-1 accent-[#2F80ED]"
              />
              <span className="w-12 text-right font-mono-num text-white">{hueShift}°</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-24 text-[#9CA3AF]">Saturasi</span>
              <input
                type="range"
                min={0}
                max={2}
                step={0.05}
                value={satScale}
                onChange={(e) => setSatScale(Number(e.target.value))}
                className="flex-1 accent-[#2F80ED]"
              />
              <span className="w-12 text-right font-mono-num text-white">{Math.round(satScale * 100)}%</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-24 text-[#9CA3AF]">Kecerahan</span>
              <input
                type="range"
                min={0.2}
                max={1.8}
                step={0.05}
                value={brightScale}
                onChange={(e) => setBrightScale(Number(e.target.value))}
                className="flex-1 accent-[#2F80ED]"
              />
              <span className="w-12 text-right font-mono-num text-white">{Math.round(brightScale * 100)}%</span>
            </div>
          </div>

          {/* Extracted Swatches Table */}
          <div className="border border-[#32353D] rounded-lg divide-y divide-[#25272C] bg-[#141518] max-h-52 overflow-y-auto">
            {extracted.map((item) => {
              const targetHex = getMappedColor(item.hex);
              return (
                <div key={item.hex} className="px-3 py-2 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-5 h-5 rounded border border-white/20 shrink-0"
                      style={{ backgroundColor: item.hex }}
                    />
                    <span className="font-mono-num text-[#E5E7EB]">{item.hex}</span>
                    <span className="text-[10px] text-[#9CA3AF] tabular-nums">{item.count}×</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[#6B7280]">→</span>
                    <input
                      type="color"
                      aria-label={`Warna baru untuk ${item.hex}`}
                      value={targetHex}
                      onChange={(e) =>
                        setCustomMap((prev) => ({ ...prev, [item.hex]: e.target.value.toUpperCase() }))
                      }
                      className="w-6 h-6 rounded border border-[#32353D] bg-transparent cursor-pointer"
                    />
                    <span className="font-mono-num text-white w-16">{targetHex}</span>
                  </div>
                </div>
              );
            })}
            {extracted.length === 0 && (
              <div className="p-4 text-center text-xs text-[#9CA3AF]">
                Tidak ada warna aktif yang ditemukan pada cakupan ini.
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg bg-[#25272C] hover:bg-[#32353D] text-xs text-[#E5E7EB]"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={extracted.length === 0}
              onClick={() => {
                const finalMap: Record<string, string> = {};
                extracted.forEach((item) => {
                  finalMap[item.hex] = getMappedColor(item.hex);
                });
                onApplyRecolor(finalMap, {
                  hueShiftDeg: hueShift,
                  saturationScale: satScale,
                  brightnessScale: brightScale,
                  selectedOnly: selectedOnly && selectedIds.length > 0,
                });
                onClose();
              }}
              className="px-4 py-1.5 rounded-lg bg-[#FF9A00] hover:bg-[#e58a00] disabled:opacity-40 text-xs font-semibold text-[#111827] inline-flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" /> Terapkan Recolor
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. Graph Tool Modal (CSV -> Editable Vector Chart)
// ============================================================================

interface GraphToolModalProps {
  isOpen: boolean;
  onClose: () => void;
  artboardCenter: { x: number; y: number };
  onCreateGraph: (config: GraphConfig) => void;
}

export const GraphToolModal: React.FC<GraphToolModalProps> = ({
  isOpen,
  onClose,
  artboardCenter,
  onCreateGraph,
}) => {
  const [graphType, setGraphType] = useState<GraphType>('bar');
  const [title, setTitle] = useState('Pertumbuhan Penjualan 2026');
  const [csvData, setCsvData] = useState(DEFAULT_GRAPH_CSV);
  const [width, setWidth] = useState(460);
  const [height, setHeight] = useState(300);
  const [showLegend, setShowLegend] = useState(true);
  const [showValues, setShowValues] = useState(true);

  const previewParsed = useMemo(() => parseGraphCsv(csvData), [csvData]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Graph Tools Generator"
    >
      <div className="bg-[#1C1D21] border border-[#32353D] rounded-xl w-full max-w-lg shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#32353D] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#2F80ED]" />
            <div>
              <h2 className="text-sm font-semibold text-white">Graph Tools (Grafik Vektor CSV)</h2>
              <p className="text-[11px] text-[#9CA3AF]">
                Buat diagram vektor terkelompok dari data tabel atau CSV
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Graph Tools"
            className="p-1.5 rounded-md text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5 text-xs">
          <div className="grid grid-cols-5 gap-1.5">
            {(
              [
                { id: 'bar', label: 'Bar' },
                { id: 'stackedBar', label: 'Stacked' },
                { id: 'line', label: 'Line' },
                { id: 'pie', label: 'Pie' },
                { id: 'donut', label: 'Donut' },
              ] as Array<{ id: GraphType; label: string }>
            ).map((gt) => (
              <button
                key={gt.id}
                type="button"
                onClick={() => setGraphType(gt.id)}
                className={`py-1.5 rounded border text-center whitespace-nowrap ${
                  graphType === gt.id
                    ? 'bg-[#2F80ED] border-[#2F80ED] text-white font-semibold'
                    : 'bg-[#141518] border-[#32353D] text-[#9CA3AF] hover:text-white'
                }`}
              >
                {gt.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="col-span-2 space-y-1">
              <span className="text-[10px] text-[#9CA3AF]">Judul Grafik</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-[#141518] border border-[#32353D] rounded px-2.5 py-1.5 text-white"
              />
            </label>
            <div className="grid grid-cols-2 gap-1">
              <label className="space-y-1">
                <span className="text-[10px] text-[#9CA3AF]">Lebar</span>
                <input
                  type="number"
                  min={220}
                  max={1400}
                  value={width}
                  onChange={(e) => setWidth(Number(e.target.value))}
                  className="w-full bg-[#141518] border border-[#32353D] rounded px-2 py-1.5 text-white tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-[#9CA3AF]">Tinggi</span>
                <input
                  type="number"
                  min={160}
                  max={1000}
                  value={height}
                  onChange={(e) => setHeight(Number(e.target.value))}
                  className="w-full bg-[#141518] border border-[#32353D] rounded px-2 py-1.5 text-white tabular-nums"
                />
              </label>
            </div>
          </div>

          <label className="block space-y-1">
            <div className="flex items-center justify-between text-[10px] text-[#9CA3AF]">
              <span>Data CSV (Baris pertama = nama seri)</span>
              <span className="tabular-nums">
                {previewParsed.rows.length} baris · {previewParsed.headers.length} seri
              </span>
            </div>
            <textarea
              rows={5}
              value={csvData}
              onChange={(e) => setCsvData(e.target.value)}
              className="w-full bg-[#141518] border border-[#32353D] rounded p-2.5 font-mono text-[11px] text-[#E5E7EB]"
            />
          </label>

          <div className="flex items-center gap-4 text-xs text-[#E5E7EB]">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={showLegend}
                onChange={(e) => setShowLegend(e.target.checked)}
                className="accent-[#2F80ED]"
              />
              <span>Tampilkan Legenda</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={showValues}
                onChange={(e) => setShowValues(e.target.checked)}
                className="accent-[#2F80ED]"
              />
              <span>Tampilkan Label Nilai</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg bg-[#25272C] hover:bg-[#32353D] text-[#E5E7EB]"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => {
                onCreateGraph({
                  type: graphType,
                  title,
                  csvData,
                  x: artboardCenter.x - width / 2,
                  y: artboardCenter.y - height / 2,
                  width,
                  height,
                  palette: DEFAULT_GRAPH_PALETTE,
                  showLegend,
                  showValues,
                });
                onClose();
              }}
              className="px-4 py-1.5 rounded-lg bg-[#2F80ED] hover:bg-[#2563EB] text-white font-semibold"
            >
              Sisipkan Grafik ke Kanvas
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. Macro Recorder (Actions) Modal
// ============================================================================

interface MacroRecorderModalProps {
  isOpen: boolean;
  onClose: () => void;
  isRecording: boolean;
  recordingSteps: MacroActionStep[];
  macros: VectorMacro[];
  selectionCount: number;
  lastSavedMacroId?: string | null;
  onStartRecording: (name?: string) => void;
  onStopAndSaveRecording: (name: string) => void;
  onPlayMacro: (macro: VectorMacro) => void;
  onDeleteMacro: (id: string) => void;
  onImportMacros: (imported: VectorMacro[]) => void;
}

export const MacroRecorderModal: React.FC<MacroRecorderModalProps> = ({
  isOpen,
  onClose,
  isRecording,
  recordingSteps,
  macros,
  selectionCount,
  lastSavedMacroId = null,
  onStartRecording,
  onStopAndSaveRecording,
  onPlayMacro,
  onDeleteMacro,
  onImportMacros,
}) => {
  const [macroName, setMacroName] = useState(`Aksi Cepat ${macros.length + 1}`);
  const [showGuide, setShowGuide] = useState(true);
  const [playWarning, setPlayWarning] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setPlayWarning(null);
      if (!isRecording) {
        setMacroName(`Aksi Cepat ${macros.length + 1}`);
      }
    }
  }, [isOpen, isRecording, macros.length]);

  if (!isOpen) return null;

  const triggerDownloadJson = (data: VectorMacro[], filename: string) => {
    const json = serializeMacrosJson(data);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExport = () => {
    triggerDownloadJson(macros, 'naysoft-vecta-macros.json');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      const parsed = parseMacrosJson(txt);
      if (parsed.length > 0) onImportMacros(parsed);
    } catch {
      // Ignore malformed JSON silently
    }
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Macro Recorder"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#1C1D21] border border-[#32353D] rounded-xl w-full max-w-xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-3.5 border-b border-[#32353D] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Video className="w-4 h-4 text-[#EF4444]" />
            <div>
              <h2 className="text-sm font-semibold text-white">Macro Recorder (Script &amp; Actions)</h2>
              <p className="text-[11px] text-[#9CA3AF]">
                Rekam rangkaian transformasi, warna &amp; efek lalu putar ulang pada objek lain
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Macro Recorder"
            className="p-1.5 rounded-md text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5 text-xs overflow-y-auto">
          {/* In-App Tutorial & Storage Location Guide */}
          <div className="rounded-lg bg-[#23252B] border border-[#363A45] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              aria-expanded={showGuide}
              className="w-full px-3 py-2 flex items-center justify-between text-left hover:bg-[#2A2D35] transition-colors"
            >
              <span className="flex items-center gap-1.5 font-semibold text-[#FF9A00] text-[11px]">
                <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                Panduan Cepat &amp; Lokasi Penyimpanan Makro
              </span>
              {showGuide ? (
                <ChevronDown className="w-3.5 h-3.5 text-[#9CA3AF]" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-[#9CA3AF]" />
              )}
            </button>
            {showGuide && (
              <div className="px-3 pb-3 pt-1 text-[11px] text-[#D1D5DB] space-y-1.5 border-t border-[#32353D]/70">
                <ol className="list-decimal list-inside space-y-1 text-[#E5E7EB]">
                  <li>
                    <strong>Pilih objek di kanvas</strong> terlebih dahulu, lalu beri nama &amp; klik{' '}
                    <span className="text-[#FCA5A5] font-semibold">Rekam Aksi</span> (dialog akan mengecil jadi panel REC di atas kanvas).
                  </li>
                  <li>
                    <strong>Lakukan aksi yang ingin direkam:</strong> ubah warna Fill/Stroke, Opacity, Move/Putar/Skala/Balik, Align, Pathfinder, Offset Path, atau Efek.
                  </li>
                  <li>
                    Klik <span className="text-[#34D399] font-semibold">Stop &amp; Simpan</span> pada panel REC — hasil otomatis tersimpan di{' '}
                    <strong>Penyimpanan Lokal Aplikasi (Daftar Makro di bawah)</strong>. Gunakan tombol{' '}
                    <strong>Unduh .json</strong> jika ingin menyimpannya sebagai file ke komputer.
                  </li>
                  <li>
                    Untuk menjalankan: <strong>pilih objek target di kanvas</strong>, lalu klik tombol{' '}
                    <span className="text-[#60A5FA] font-semibold">Jalankan</span>.
                  </li>
                </ol>
              </div>
            )}
          </div>

          {/* Recorder Controls */}
          <div className="p-3 rounded-lg bg-[#141518] border border-[#32353D] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                aria-label="Nama Makro Baru"
                value={macroName}
                onChange={(e) => setMacroName(e.target.value)}
                placeholder="Nama makro baru..."
                className="flex-1 bg-[#1C1D21] border border-[#32353D] rounded px-2.5 py-1.5 text-white focus:outline-none focus:border-[#FF9A00]"
              />
              {!isRecording ? (
                <button
                  type="button"
                  onClick={() => {
                    onStartRecording(macroName);
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded bg-[#EF4444] hover:bg-[#DC2626] text-white font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <span className="w-2 h-2 rounded-full bg-white" /> Rekam Aksi
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onStopAndSaveRecording(macroName);
                    setMacroName(`Aksi Cepat ${macros.length + 2}`);
                  }}
                  className="px-3 py-1.5 rounded bg-[#10B981] hover:bg-[#059669] text-[#052E16] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Square className="w-3 h-3 fill-current" /> Stop &amp; Simpan ({recordingSteps.length})
                </button>
              )}
            </div>

            {isRecording && (
              <div className="text-[11px] text-[#FCA5A5] space-y-1">
                <div>
                  Perekaman aktif — tutup dialog atau gunakan kanvas untuk melakukan aksi (Style, Transform, Offset Path, Align, Pathfinder, Efek):
                </div>
                {recordingSteps.length > 0 ? (
                  <ul className="max-h-24 overflow-y-auto space-y-0.5 text-[#E5E7EB] bg-[#1C1D21] p-2 rounded">
                    {recordingSteps.map((s, idx) => (
                      <li key={s.id} className="truncate">
                        {idx + 1}. {s.label}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="text-[10.5px] text-[#9CA3AF] italic">
                    Belum ada langkah terekam. Tutup dialog sebentar (klik X) dan edit objek pada kanvas.
                  </div>
                )}
              </div>
            )}
          </div>

          {playWarning && (
            <div className="px-3 py-2 rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/40 text-[#FDE68A] text-[11px]">
              {playWarning}
            </div>
          )}

          {/* Saved Macros List */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-medium text-[#D1D5DB]">
                  Daftar Makro Tersimpan ({macros.length})
                </span>
                <span className="ml-2 text-[10px] text-[#9CA3AF]">
                  · {selectionCount > 0 ? `${selectionCount} objek siap dijalankan` : 'Pilih objek di kanvas sebelum Jalankan'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <label className="px-2 py-1 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB] cursor-pointer inline-flex items-center gap-1">
                  <Upload className="w-3 h-3" /> Impor JSON
                  <input type="file" accept=".json" className="hidden" onChange={handleImportFile} />
                </label>
                <button
                  type="button"
                  disabled={macros.length === 0}
                  onClick={handleExport}
                  className="px-2 py-1 rounded bg-[#25272C] hover:bg-[#32353D] disabled:opacity-40 text-[10px] text-[#E5E7EB] inline-flex items-center gap-1"
                >
                  <Download className="w-3 h-3" /> Ekspor Semua
                </button>
              </div>
            </div>

            <div className="border border-[#32353D] rounded-lg divide-y divide-[#25272C] bg-[#141518] max-h-56 overflow-y-auto">
              {macros.map((m) => {
                const isJustSaved = lastSavedMacroId === m.id;
                const safeFile = m.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'macro';
                return (
                  <div
                    key={m.id}
                    className={`px-3 py-2 flex items-center justify-between gap-2 ${
                      isJustSaved ? 'bg-[#10B981]/10' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-white truncate flex items-center gap-1.5">
                        <span className="truncate">{m.name}</span>
                        {isJustSaved && (
                          <span className="px-1.5 py-0.5 rounded bg-[#10B981]/20 text-[#34D399] text-[9px] font-semibold shrink-0">
                            Baru disimpan di Aplikasi
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-[#9CA3AF] truncate">
                        {m.steps.length} langkah: {m.steps.map((s) => s.label).join(' → ')}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (selectionCount === 0) {
                            setPlayWarning(
                              `Pilih minimal 1 objek di kanvas terlebih dahulu sebelum menjalankan "${m.name}".`
                            );
                            return;
                          }
                          setPlayWarning(null);
                          onPlayMacro(m);
                        }}
                        className="px-2.5 py-1 rounded bg-[#2F80ED] hover:bg-[#2563EB] text-white text-[11px] inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Play className="w-3 h-3" /> Jalankan
                      </button>
                      <button
                        type="button"
                        title="Simpan/Unduh makro ini sebagai file .json ke komputer"
                        aria-label={`Unduh ${m.name} JSON`}
                        onClick={() => triggerDownloadJson([m], `${safeFile}.macro.json`)}
                        className="p-1.5 rounded text-[#9CA3AF] hover:text-white hover:bg-[#25272C]"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Hapus makro ${m.name}`}
                        onClick={() => onDeleteMacro(m.id)}
                        className="p-1.5 rounded text-[#9CA3AF] hover:text-red-400 hover:bg-[#25272C]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
              {macros.length === 0 && (
                <div className="p-4 text-center text-[#9CA3AF]">
                  Belum ada makro tersimpan. Pilih objek di kanvas lalu klik <strong>Rekam Aksi</strong> untuk mulai merekam.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 4. Perspective Grid Controls Modal
// ============================================================================

interface PerspectiveGridModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: PerspectiveGridConfig;
  onChange: (next: PerspectiveGridConfig) => void;
}

export const PerspectiveGridModal: React.FC<PerspectiveGridModalProps> = ({
  isOpen,
  onClose,
  config,
  onChange,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Perspective Grid"
    >
      <div className="bg-[#1C1D21] border border-[#32353D] rounded-xl w-full max-w-md shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#32353D] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Grid className="w-4 h-4 text-[#38BDF8]" />
            <h2 className="text-sm font-semibold text-white">Perspective Grid</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Perspective Grid"
            className="p-1.5 rounded-md text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5 text-xs">
          <label className="flex items-center justify-between p-2.5 rounded-lg bg-[#141518] border border-[#32353D] cursor-pointer">
            <span className="font-medium text-white">Tampilkan & Aktifkan Snap Perspektif</span>
            <input
              type="checkbox"
              checked={config.enabled}
              onChange={(e) => onChange({ ...config, enabled: e.target.checked })}
              className="accent-[#2F80ED]"
            />
          </label>

          <div className="grid grid-cols-3 gap-1.5">
            {(['1-point', '2-point', '3-point'] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onChange({ ...config, preset, enabled: true })}
                className={`py-1.5 rounded border whitespace-nowrap ${
                  config.preset === preset
                    ? 'bg-[#2F80ED] border-[#2F80ED] text-white font-semibold'
                    : 'bg-[#141518] border-[#32353D] text-[#9CA3AF]'
                }`}
              >
                {preset.toUpperCase()}
              </button>
            ))}
          </div>

          <div className="space-y-1">
            <span className="text-[10px] text-[#9CA3AF]">Bidang Snap Aktif (Active Plane)</span>
            <div className="grid grid-cols-4 gap-1">
              {(
                [
                  { id: 'left', label: 'Kiri' },
                  { id: 'right', label: 'Kanan' },
                  { id: 'floor', label: 'Lantai' },
                  { id: 'none', label: 'Bebas' },
                ] as const
              ).map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => onChange({ ...config, activePlane: pl.id })}
                  className={`py-1 rounded border whitespace-nowrap ${
                    config.activePlane === pl.id
                      ? 'bg-[#FF9A00] border-[#FF9A00] text-[#111827] font-semibold'
                      : 'bg-[#141518] border-[#32353D] text-[#9CA3AF]'
                  }`}
                >
                  {pl.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="text-[10px] text-[#9CA3AF]">Garis Horizon Y (px)</span>
              <input
                type="number"
                value={config.horizonY}
                onChange={(e) => onChange({ ...config, horizonY: Number(e.target.value) })}
                className="w-full bg-[#141518] border border-[#32353D] rounded px-2.5 py-1.5 text-white tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] text-[#9CA3AF]">Kepadatan Grid</span>
              <input
                type="number"
                min={3}
                max={20}
                value={config.gridDensity}
                onChange={(e) => onChange({ ...config, gridDensity: Number(e.target.value) })}
                className="w-full bg-[#141518] border border-[#32353D] rounded px-2.5 py-1.5 text-white tabular-nums"
              />
            </label>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] text-[#9CA3AF]">Opasitas Grid</span>
            <input
              type="range"
              min={0.1}
              max={0.95}
              step={0.05}
              value={config.opacity ?? 0.75}
              onChange={(e) => onChange({ ...config, opacity: Number(e.target.value) })}
              className="flex-1 accent-[#2F80ED]"
            />
            <span className="font-mono-num text-white">{Math.round((config.opacity ?? 0.75) * 100)}%</span>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg bg-[#2F80ED] hover:bg-[#2563EB] text-white font-semibold"
            >
              Selesai
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
