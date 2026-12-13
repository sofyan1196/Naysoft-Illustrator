import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  FileCode2,
  FileImage,
  FileText,
  FolderOpen,
  Printer,
  Upload,
  X,
} from 'lucide-react';
import { PrintExportOptions } from '../vector/fileExporters';
import { PRINT_PAPER_PRESETS, UNIT_LABELS, pxToUnit, unitToPx } from '../vector/prepress';
import { SAMPLE_FILES } from '../vector/samples';
import { Artboard, DocumentUnit } from '../vector/types';

interface OpenFileModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoadFile: (bytes: Uint8Array, filename: string) => void;
  errorMsg: string | null;
}

export const OpenFileModal: React.FC<OpenFileModalProps> = ({
  isOpen,
  onClose,
  onLoadFile,
  errorMsg,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  if (!isOpen) return null;

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    const buf = await file.arrayBuffer();
    onLoadFile(new Uint8Array(buf), file.name);
  };

  const downloadSample = (filename: string, bytes: Uint8Array) => {
    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Buka File Vektor"
    >
      <div className="bg-[#1C1D21] border border-[#32353D] rounded-xl w-full max-w-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#32353D] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">
              Buka File Adobe Illustrator & Vektor
            </h2>
            <p className="text-xs text-[#9CA3AF] mt-0.5">
              Mendukung file .AI (PDF-stream & Legacy PostScript), .SVG, .EPS, .PDF, dan .JSON
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup dialog buka file"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-950/60 border border-red-700/60 text-xs text-red-200 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Drag & Drop Upload Box */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              void handleFiles(e.dataTransfer.files);
            }}
            className={`border-2 border-dashed rounded-xl p-6 text-center transition-colors ${
              dragging
                ? 'border-[#2F80ED] bg-[#2F80ED]/10'
                : 'border-[#3B3F4A] bg-[#141518]/60 hover:border-[#525866]'
            }`}
          >
            <Upload className="w-8 h-8 text-[#FF9A00] mx-auto mb-2.5" />
            <p className="text-sm font-medium text-[#F3F4F6]">
              Seret file .AI, .SVG, .EPS, atau .PDF ke sini
            </p>
            <p className="text-xs text-[#9CA3AF] mt-1 mb-4">
              Semua path Bezier, layer, warna RGB/CMYK, dan teks akan dikonversi ke kanvas yang bisa diedit
            </p>
            <input
              ref={inputRef}
              type="file"
              accept=".ai,.svg,.eps,.pdf,.json,image/svg+xml,application/pdf,application/postscript"
              onChange={(e) => void handleFiles(e.target.files)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="px-4 py-2 rounded-lg bg-[#2F80ED] hover:bg-[#2563EB] text-xs font-medium text-white inline-flex items-center gap-2 transition-colors"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              Pilih File dari Komputer
            </button>
          </div>

          {/* Built-in Sample Files */}
          <div>
            <h3 className="text-xs font-semibold text-[#D1D5DB] mb-2.5">
              Atau Uji Coba dengan Contoh File Bawaan
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {SAMPLE_FILES.map((sample) => (
                <div
                  key={sample.id}
                  className="bg-[#23252B] border border-[#32353D] rounded-lg p-3 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-semibold text-white truncate">
                        {sample.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9CA3AF] leading-relaxed">
                      {sample.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={`Buka contoh ${sample.filename}`}
                      onClick={() => onLoadFile(sample.getBytes(), sample.filename)}
                      className="flex-1 px-2.5 py-1.5 rounded bg-[#2F80ED] hover:bg-[#2563EB] text-[11px] font-medium text-white transition-colors"
                    >
                      Muat Contoh
                    </button>
                    <button
                      type="button"
                      aria-label={`Unduh contoh ${sample.filename}`}
                      title={`Unduh ${sample.filename}`}
                      onClick={() => downloadSample(sample.filename, sample.getBytes())}
                      className="p-1.5 rounded bg-[#2A2D34] hover:bg-[#32353D] text-[#D1D5DB]"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  onExport: (
    format: 'ai' | 'svg' | 'pdf' | 'png' | 'json',
    scale?: number,
    printOpts?: PrintExportOptions
  ) => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  title,
  onExport,
}) => {
  const [pngScale, setPngScale] = useState(2);
  const [includePrintMarks, setIncludePrintMarks] = useState(false);
  if (!isOpen) return null;

  const printOpts: PrintExportOptions = {
    includePrintMarks,
    includeBleed: includePrintMarks,
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Ekspor Karya Vektor"
    >
      <div className="bg-[#1C1D21] border border-[#32353D] rounded-xl w-full max-w-lg shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#32353D] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">Ekspor Dokumen</h2>
            <p className="text-xs text-[#9CA3AF] mt-0.5 truncate max-w-xs">{title}</p>
          </div>
          <button
            type="button"
            aria-label="Tutup dialog ekspor"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <label className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#18191D] border border-[#32353D] cursor-pointer">
            <div className="flex items-center gap-2.5">
              <Printer className="w-4 h-4 text-[#FF9A00]" />
              <div>
                <div className="text-xs font-medium text-white">
                  Mode Siap Cetak (Bleed + Crop Marks + Registration + Color Bars)
                </div>
                <div className="text-[10px] text-[#9CA3AF]">
                  Menambahkan margin bleed &amp; tanda potong ke PDF, AI, dan SVG
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              aria-label="Mode Siap Cetak"
              checked={includePrintMarks}
              onChange={(e) => setIncludePrintMarks(e.target.checked)}
              className="accent-[#2F80ED] w-4 h-4"
            />
          </label>

          <button
            type="button"
            onClick={() => {
              onExport('ai', 2, printOpts);
              onClose();
            }}
            className="w-full p-3.5 rounded-lg bg-[#23252B] hover:bg-[#2B2E36] border border-[#32353D] hover:border-[#FF9A00]/60 flex items-center justify-between text-left transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-md bg-[#331E0B] border border-[#FF9A00]/50 flex items-center justify-center text-[#FF9A00] font-bold text-xs">
                Ai
              </div>
              <div>
                <div className="text-sm font-medium text-white">Adobe Illustrator (.ai)</div>
                <div className="text-xs text-[#9CA3AF]">
                  Format PDF-kompatibel dengan layer, TrimBox, BleedBox, &amp; Overprint
                </div>
              </div>
            </div>
            <Download className="w-4 h-4 text-[#9CA3AF]" />
          </button>

          <button
            type="button"
            onClick={() => {
              onExport('svg', 2, printOpts);
              onClose();
            }}
            className="w-full p-3.5 rounded-lg bg-[#23252B] hover:bg-[#2B2E36] border border-[#32353D] hover:border-[#2F80ED]/60 flex items-center justify-between text-left transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-md bg-[#17253B] border border-[#2F80ED]/40 flex items-center justify-center text-[#60A5FA]">
                <FileCode2 className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-medium text-white">Scalable Vector Graphics (.svg)</div>
                <div className="text-xs text-[#9CA3AF]">
                  Standar web &amp; cetak vektor dengan grup layer terpisah
                </div>
              </div>
            </div>
            <Download className="w-4 h-4 text-[#9CA3AF]" />
          </button>

          <button
            type="button"
            onClick={() => {
              onExport('pdf', 2, printOpts);
              onClose();
            }}
            className="w-full p-3.5 rounded-lg bg-[#23252B] hover:bg-[#2B2E36] border border-[#32353D] hover:border-rose-500/60 flex items-center justify-between text-left transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-md bg-[#2E161B] border border-rose-500/40 flex items-center justify-center text-rose-400 font-bold text-[11px]">
                PDF
              </div>
              <div>
                <div className="text-sm font-medium text-white">Dokumen Vektor PDF (.pdf)</div>
                <div className="text-xs text-[#9CA3AF]">
                  Siap cetak PDF 1.4 dengan kurva Bezier, BleedBox, &amp; tanda potong
                </div>
              </div>
            </div>
            <Download className="w-4 h-4 text-[#9CA3AF]" />
          </button>

          <div className="p-3.5 rounded-lg bg-[#23252B] border border-[#32353D] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-md bg-[#132A23] border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                <FileImage className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-medium text-white">Gambar Raster PNG (.png)</div>
                <div className="text-xs text-[#9CA3AF]">Ekspor resolusi tinggi dari artboard</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Skala Ekspor PNG"
                value={pngScale}
                onChange={(e) => setPngScale(Number(e.target.value))}
                className="bg-[#141518] border border-[#32353D] rounded px-2 py-1 text-xs font-mono-num text-white"
              >
                <option value={1}>1x</option>
                <option value={2}>2x</option>
                <option value={3}>3x</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  onExport('png', pngScale);
                  onClose();
                }}
                className="px-3 py-1.5 rounded bg-[#2F80ED] hover:bg-[#2563EB] text-xs font-medium text-white"
              >
                Unduh
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onExport('json');
              onClose();
            }}
            className="w-full p-3 rounded-lg bg-[#23252B] hover:bg-[#2B2E36] border border-[#32353D] flex items-center justify-between text-left transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-md bg-[#25272C] flex items-center justify-center text-[#9CA3AF]">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-medium text-white">Proyek Studio (.json)</div>
                <div className="text-xs text-[#9CA3AF]">Simpan struktur dokumen mentah</div>
              </div>
            </div>
            <Download className="w-4 h-4 text-[#9CA3AF]" />
          </button>
        </div>
      </div>
    </div>
  );
};

interface NewDocModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (title: string, artboard: Artboard, unit?: DocumentUnit, bleedPx?: number) => void;
}

export const NewDocModal: React.FC<NewDocModalProps> = ({ isOpen, onClose, onCreate }) => {
  const [title, setTitle] = useState('Karya Vektor Baru');
  const [unit, setUnit] = useState<DocumentUnit>('px');
  const [widthPx, setWidthPx] = useState(900);
  const [heightPx, setHeightPx] = useState(640);
  const [bleedMm, setBleedMm] = useState(3);
  const [background, setBackground] = useState('#FFFFFF');

  if (!isOpen) return null;

  const displayW = Number(pxToUnit(widthPx, unit).toFixed(unit === 'px' || unit === 'pt' ? 0 : 1));
  const displayH = Number(pxToUnit(heightPx, unit).toFixed(unit === 'px' || unit === 'pt' ? 0 : 1));

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Buat Dokumen Baru"
    >
      <div className="bg-[#1C1D21] border border-[#32353D] rounded-xl w-full max-w-lg shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#32353D] flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Dokumen Baru (Digital &amp; Percetakan)</h2>
          <button
            type="button"
            aria-label="Tutup dialog dokumen baru"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onCreate(
              title.trim() || 'Dokumen Baru',
              {
                name: 'Artboard 1',
                width: Math.max(100, Math.round(widthPx)),
                height: Math.max(100, Math.round(heightPx)),
                background,
              },
              unit,
              unitToPx(bleedMm, 'mm')
            );
            onClose();
          }}
          className="p-5 space-y-4"
        >
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label htmlFor="new-doc-title" className="block text-xs font-medium text-[#D1D5DB] mb-1">
                Nama Dokumen
              </label>
              <input
                id="new-doc-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-[#141518] border border-[#32353D] rounded-md px-3 py-1.5 text-xs text-white focus:border-[#2F80ED] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="new-doc-unit" className="block text-xs font-medium text-[#D1D5DB] mb-1">
                Satuan
              </label>
              <select
                id="new-doc-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value as DocumentUnit)}
                className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2.5 py-1.5 text-xs text-white"
              >
                <option value="px">px</option>
                <option value="mm">mm</option>
                <option value="cm">cm</option>
                <option value="in">in</option>
                <option value="pt">pt</option>
                <option value="pica">pica</option>
              </select>
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
              Preset Kertas &amp; Media Cetak
            </span>
            <div className="grid grid-cols-3 gap-1.5 max-h-40 overflow-y-auto pr-0.5">
              {PRINT_PAPER_PRESETS.slice(0, 9).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setWidthPx(p.widthPx);
                    setHeightPx(p.heightPx);
                    setUnit(p.defaultUnit);
                    setBleedMm(p.recommendedBleedMm);
                  }}
                  className={`p-2 rounded-md border text-left transition-colors ${
                    Math.abs(widthPx - p.widthPx) <= 2 && Math.abs(heightPx - p.heightPx) <= 2
                      ? 'bg-[#2F80ED]/15 border-[#2F80ED] text-white'
                      : 'bg-[#23252B] border-[#32353D] text-[#D1D5DB] hover:border-[#4B5563]'
                  }`}
                >
                  <div className="text-[11px] font-medium truncate">{p.name}</div>
                  <div className="text-[10px] text-[#9CA3AF] font-mono-num">
                    {p.widthPx} × {p.heightPx} px
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2.5">
            <div>
              <label htmlFor="new-doc-w" className="block text-[11px] text-[#9CA3AF] mb-1">
                Lebar ({UNIT_LABELS[unit]})
              </label>
              <input
                id="new-doc-w"
                type="number"
                min={10}
                step={unit === 'px' || unit === 'pt' ? 1 : 0.1}
                value={displayW}
                onChange={(e) => setWidthPx(Math.max(100, unitToPx(Number(e.target.value) || 0, unit)))}
                className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2 py-1.5 text-xs font-mono-num text-white focus:border-[#2F80ED] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="new-doc-h" className="block text-[11px] text-[#9CA3AF] mb-1">
                Tinggi ({UNIT_LABELS[unit]})
              </label>
              <input
                id="new-doc-h"
                type="number"
                min={10}
                step={unit === 'px' || unit === 'pt' ? 1 : 0.1}
                value={displayH}
                onChange={(e) => setHeightPx(Math.max(100, unitToPx(Number(e.target.value) || 0, unit)))}
                className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2 py-1.5 text-xs font-mono-num text-white focus:border-[#2F80ED] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="new-doc-bleed" className="block text-[11px] text-[#9CA3AF] mb-1">
                Bleed (mm)
              </label>
              <input
                id="new-doc-bleed"
                type="number"
                min={0}
                max={25}
                value={bleedMm}
                onChange={(e) => setBleedMm(Math.max(0, Number(e.target.value)))}
                className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2 py-1.5 text-xs font-mono-num text-white focus:border-[#2F80ED] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="new-doc-bg" className="block text-[11px] text-[#9CA3AF] mb-1">
                Latar
              </label>
              <input
                id="new-doc-bg"
                type="color"
                value={background}
                onChange={(e) => setBackground(e.target.value)}
                className="w-full h-[30px] bg-[#141518] border border-[#32353D] rounded-md p-0.5 cursor-pointer"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-md bg-[#25272C] hover:bg-[#32353D] text-xs font-medium text-[#D1D5DB]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-md bg-[#2F80ED] hover:bg-[#2563EB] text-xs font-medium text-white"
            >
              Buat Artboard
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
