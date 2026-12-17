import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  FileImage,
  FileText,
  Film,
  FolderOpen,
  Globe,
  Link2,
  Link2Off,
  Palette,
  Printer,
  RectangleHorizontal,
  RectangleVertical,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import { PrintExportOptions } from '../vector/fileExporters';
import { UNIT_LABELS, pxToUnit, unitToPx } from '../vector/prepress';
import { SAMPLE_FILES } from '../vector/samples';
import { Artboard, DocumentUnit } from '../vector/types';

interface OpenFileModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoadFile: (bytes: Uint8Array, filename: string) => void;
  errorMsg: string | null;
  onOpenShowcaseGallery?: () => void;
}

export const OpenFileModal: React.FC<OpenFileModalProps> = ({
  isOpen,
  onClose,
  onLoadFile,
  errorMsg,
  onOpenShowcaseGallery,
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
              Mendukung file .AI, .SVG, .EPS, .PDF, .DXF, .PLT, .PSD (Layer), .CDR (SVG Package), &amp; .JSON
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
              Seret file .AI, .SVG, .EPS, .PDF, .DXF, .PLT, atau .PSD ke sini
            </p>
            <p className="text-xs text-[#9CA3AF] mt-1 mb-4">
              Semua path Bezier, layer, warna RGB/CMYK, layer PSD, dan teks akan dikonversi ke kanvas yang bisa diedit
            </p>
            <input
              ref={inputRef}
              type="file"
              accept=".ai,.svg,.eps,.pdf,.dxf,.plt,.psd,.cdr,.json,image/svg+xml,application/pdf,application/postscript,application/dxf,image/vnd.adobe.photoshop"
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
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h3 className="text-xs font-semibold text-[#D1D5DB]">
                Atau Uji Coba dengan Contoh File Bawaan
              </h3>
              {onOpenShowcaseGallery && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenShowcaseGallery();
                  }}
                  className="text-xs font-medium text-[#60A5FA] hover:text-white transition-colors"
                >
                  Lihat Galeri 6 Karya Studio →
                </button>
              )}
            </div>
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

export type ExportFormatId =
  | 'ai'
  | 'svg'
  | 'eps'
  | 'pdf'
  | 'pdfx'
  | 'dxf'
  | 'plt'
  | 'png'
  | 'jpg'
  | 'tiff'
  | 'json';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  artboardWidth?: number;
  artboardHeight?: number;
  onExport: (
    format: ExportFormatId,
    scale?: number,
    printOpts?: PrintExportOptions
  ) => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  title,
  artboardWidth = 800,
  artboardHeight = 600,
  onExport,
}) => {
  const [dpi, setDpi] = useState<72 | 150 | 300 | 600>(150);
  const [useCustomSize, setUseCustomSize] = useState(false);
  const [customWidthPx, setCustomWidthPx] = useState(Math.round(artboardWidth * 2));
  const [customHeightPx, setCustomHeightPx] = useState(Math.round(artboardHeight * 2));
  const [lockAspect, setLockAspect] = useState(true);
  const [transparentBg, setTransparentBg] = useState(true);
  const [includePrintMarks, setIncludePrintMarks] = useState(false);
  const [outlineTextInPdf, setOutlineTextInPdf] = useState(false);
  const [pdfxStandard, setPdfxStandard] = useState<'PDF/X-1a:2001' | 'PDF/X-4'>('PDF/X-1a:2001');
  const [pltCutOnly, setPltCutOnly] = useState(false);
  if (!isOpen) return null;

  const effectiveScale = +(dpi / 72).toFixed(4);
  const outWidthPx = useCustomSize
    ? Math.max(1, Math.round(customWidthPx))
    : Math.max(1, Math.round(artboardWidth * effectiveScale));
  const outHeightPx = useCustomSize
    ? Math.max(1, Math.round(customHeightPx))
    : Math.max(1, Math.round(artboardHeight * effectiveScale));

  const printOpts: PrintExportOptions = {
    includePrintMarks,
    includeBleed: includePrintMarks,
    pltCutOnly,
    outlineTextInPdf,
    dpi,
  };

  const rasterOpts: PrintExportOptions = {
    ...printOpts,
    transparentBg,
    dpi,
    customWidthPx: useCustomSize ? outWidthPx : undefined,
    customHeightPx: useCustomSize ? outHeightPx : undefined,
  };

  const handleWidthChange = (nextW: number) => {
    const clamped = Math.max(1, Math.round(nextW || 1));
    setCustomWidthPx(clamped);
    if (lockAspect && artboardWidth > 0) {
      setCustomHeightPx(Math.max(1, Math.round((clamped * artboardHeight) / artboardWidth)));
    }
  };

  const handleHeightChange = (nextH: number) => {
    const clamped = Math.max(1, Math.round(nextH || 1));
    setCustomHeightPx(clamped);
    if (lockAspect && artboardHeight > 0) {
      setCustomWidthPx(Math.max(1, Math.round((clamped * artboardWidth) / artboardHeight)));
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Ekspor Karya Vektor"
    >
      <div className="bg-[#1C1D21] border border-[#32353D] rounded-xl w-full max-w-xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-[#32353D] flex items-center justify-between shrink-0">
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

        <div className="p-5 space-y-2.5 overflow-y-auto">
          <div className="rounded-lg bg-[#18191D] border border-[#32353D] p-2.5 space-y-2">
            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <div className="flex items-center gap-2.5">
                <Printer className="w-4 h-4 text-[#FF9A00]" />
                <div>
                  <div className="text-xs font-medium text-white">
                    Mode Siap Cetak (Bleed + Crop Marks + Registration + Color Bars)
                  </div>
                  <div className="text-[10px] text-[#9CA3AF]">
                    Menambahkan margin bleed &amp; tanda potong ke PDF, PDF/X, AI, dan SVG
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
            <label className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#2A2D34] cursor-pointer">
              <span className="text-[11px] text-[#D1D5DB]">
                Konversi Teks ke Kurva Outline di PDF / PDF-X / AI
              </span>
              <input
                type="checkbox"
                aria-label="Konversi Teks ke Kurva Outline"
                checked={outlineTextInPdf}
                onChange={(e) => setOutlineTextInPdf(e.target.checked)}
                className="accent-[#2F80ED] w-3.5 h-3.5"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() => {
              onExport('ai', effectiveScale, printOpts);
              onClose();
            }}
            className="w-full p-3 rounded-lg bg-[#23252B] hover:bg-[#2B2E36] border border-[#32353D] hover:border-[#FF9A00]/60 flex items-center justify-between text-left transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-md bg-[#331E0B] border border-[#FF9A00]/50 flex items-center justify-center text-[#FF9A00] font-bold text-xs">
                Ai
              </div>
              <div>
                <div className="text-sm font-medium text-white">Adobe Illustrator (.ai)</div>
                <div className="text-xs text-[#9CA3AF]">
                  Kanvas tunggal utuh + Layer OCG, tanpa terpotong halaman (TrimBox &amp; Overprint)
                </div>
              </div>
            </div>
            <Download className="w-4 h-4 text-[#9CA3AF]" />
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                onExport('svg', effectiveScale, printOpts);
                onClose();
              }}
              className="p-3 rounded-lg bg-[#23252B] hover:bg-[#2B2E36] border border-[#32353D] hover:border-[#2F80ED]/60 flex items-center justify-between text-left transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-md bg-[#17253B] border border-[#2F80ED]/40 flex items-center justify-center text-[#60A5FA] font-bold text-[11px] shrink-0">
                  SVG
                </div>
                <div>
                  <div className="text-xs font-medium text-white">Vektor SVG (.svg)</div>
                  <div className="text-[10px] text-[#9CA3AF]">Standar web &amp; editor vektor</div>
                </div>
              </div>
              <Download className="w-3.5 h-3.5 text-[#9CA3AF]" />
            </button>

            <button
              type="button"
              onClick={() => {
                onExport('eps', effectiveScale, printOpts);
                onClose();
              }}
              className="p-3 rounded-lg bg-[#23252B] hover:bg-[#2B2E36] border border-[#32353D] hover:border-[#FF9A00]/60 flex items-center justify-between text-left transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-md bg-[#331E0B] border border-[#FF9A00]/40 flex items-center justify-center text-[#FF9A00] font-bold text-[11px] shrink-0">
                  EPS
                </div>
                <div>
                  <div className="text-xs font-medium text-white">PostScript (.eps)</div>
                  <div className="text-[10px] text-[#9CA3AF]">EPSF-3.0 untuk Illustrator &amp; Corel</div>
                </div>
              </div>
              <Download className="w-3.5 h-3.5 text-[#9CA3AF]" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                onExport('pdf', effectiveScale, printOpts);
                onClose();
              }}
              className="p-3 rounded-lg bg-[#23252B] hover:bg-[#2B2E36] border border-[#32353D] hover:border-rose-500/60 flex items-center justify-between text-left transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-md bg-[#2E161B] border border-rose-500/40 flex items-center justify-center text-rose-400 font-bold text-[11px] shrink-0">
                  PDF
                </div>
                <div>
                  <div className="text-xs font-medium text-white">Vektor PDF (.pdf)</div>
                  <div className="text-[10px] text-[#9CA3AF]">Gradien, opacity &amp; multi-halaman</div>
                </div>
              </div>
              <Download className="w-3.5 h-3.5 text-[#9CA3AF]" />
            </button>

            <div className="p-3 rounded-lg bg-[#23252B] border border-[#32353D] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-9 h-9 rounded-md bg-[#33181E] border border-rose-400/50 flex items-center justify-center text-rose-300 font-bold text-[10px] shrink-0">
                  PDF/X
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-white truncate">Cetak PDF/X</div>
                  <select
                    aria-label="Standar PDF/X"
                    value={pdfxStandard}
                    onChange={(e) => setPdfxStandard(e.target.value as 'PDF/X-1a:2001' | 'PDF/X-4')}
                    className="mt-0.5 bg-[#141518] border border-[#32353D] rounded px-1.5 py-0.5 text-[10px] text-[#E5E7EB]"
                  >
                    <option value="PDF/X-1a:2001">PDF/X-1a</option>
                    <option value="PDF/X-4">PDF/X-4</option>
                  </select>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onExport('pdfx', effectiveScale, { ...printOpts, pdfxStandard });
                  onClose();
                }}
                className="px-2.5 py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-[11px] font-medium text-white shrink-0"
              >
                Unduh
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                onExport('dxf');
                onClose();
              }}
              className="p-3 rounded-lg bg-[#23252B] hover:bg-[#2B2E36] border border-[#32353D] hover:border-amber-500/50 flex items-center justify-between text-left transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-md bg-[#2A2112] border border-amber-500/40 flex items-center justify-center text-amber-400 font-bold text-[11px] shrink-0">
                  DXF
                </div>
                <div>
                  <div className="text-xs font-medium text-white">AutoCAD CAD (.dxf)</div>
                  <div className="text-[10px] text-[#9CA3AF]">R12 POLYLINE untuk CNC &amp; Laser</div>
                </div>
              </div>
              <Download className="w-3.5 h-3.5 text-[#9CA3AF]" />
            </button>

            <div className="p-3 rounded-lg bg-[#23252B] border border-[#32353D] flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-md bg-[#2F1520] border border-[#E11D48]/50 flex items-center justify-center text-[#FB7185] font-bold text-[11px] shrink-0">
                    PLT
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-white truncate">Plotter HPGL (.plt)</div>
                    <div className="text-[10px] text-[#9CA3AF] truncate">Roland / Mimaki / Graphtec</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onExport('plt', effectiveScale, printOpts);
                    onClose();
                  }}
                  className="px-2.5 py-1.5 rounded bg-[#E11D48] hover:bg-[#BE123C] text-[11px] font-medium text-white shrink-0"
                >
                  Unduh
                </button>
              </div>
              <label className="flex items-center gap-1.5 text-[10px] text-[#D1D5DB] cursor-pointer">
                <input
                  type="checkbox"
                  checked={pltCutOnly}
                  onChange={(e) => setPltCutOnly(e.target.checked)}
                  className="accent-[#E11D48] w-3 h-3"
                />
                <span>Hanya garis CutContour &amp; Crease</span>
              </label>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-[#23252B] border border-[#32353D] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-md bg-[#132A23] border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
                  <FileImage className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-medium text-white">Gambar Raster (PNG / JPG / TIFF)</div>
                  <div className="text-[11px] text-[#9CA3AF] font-mono-num">
                    Output: {outWidthPx} × {outHeightPx} px · {dpi} DPI
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onExport('png', effectiveScale, rasterOpts);
                    onClose();
                  }}
                  className="px-2.5 py-1.5 rounded bg-[#2F80ED] hover:bg-[#2563EB] text-xs font-medium text-white"
                >
                  PNG
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onExport('jpg', effectiveScale, { ...rasterOpts, transparentBg: false });
                    onClose();
                  }}
                  className="px-2.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white"
                >
                  JPG
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onExport('tiff', effectiveScale, rasterOpts);
                    onClose();
                  }}
                  className="px-2.5 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white"
                >
                  TIFF
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#32353D] text-[11px]">
              <div className="flex items-center gap-1.5">
                <span className="text-[#9CA3AF] shrink-0">DPI:</span>
                {([72, 150, 300, 600] as const).map((presetDpi) => (
                  <button
                    key={presetDpi}
                    type="button"
                    onClick={() => {
                      setDpi(presetDpi);
                      setUseCustomSize(false);
                    }}
                    className={`px-2 py-0.5 rounded font-mono-num border ${
                      dpi === presetDpi && !useCustomSize
                        ? 'bg-[#2F80ED]/25 border-[#2F80ED] text-white'
                        : 'bg-[#141518] border-[#32353D] text-[#D1D5DB]'
                    }`}
                  >
                    {presetDpi}
                  </button>
                ))}
              </div>
              <label className="flex items-center justify-end gap-1.5 text-[#D1D5DB] cursor-pointer">
                <input
                  type="checkbox"
                  aria-label="Latar Transparan PNG/TIFF"
                  checked={transparentBg}
                  onChange={(e) => setTransparentBg(e.target.checked)}
                  className="accent-[#2F80ED] w-3.5 h-3.5"
                />
                <span>Latar Transparan (PNG/TIFF)</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <label className="flex items-center gap-1.5 text-[#D1D5DB] cursor-pointer">
                <input
                  type="checkbox"
                  aria-label="Ukuran Piksel Kustom"
                  checked={useCustomSize}
                  onChange={(e) => setUseCustomSize(e.target.checked)}
                  className="accent-[#2F80ED] w-3.5 h-3.5"
                />
                <span>Dimensi Kustom (px)</span>
              </label>
              {useCustomSize && (
                <div className="flex items-center gap-1.5">
                  <input
                    aria-label="Lebar Ekspor (px)"
                    type="number"
                    min={1}
                    max={16000}
                    value={customWidthPx}
                    onChange={(e) => handleWidthChange(Number(e.target.value))}
                    className="w-20 bg-[#141518] border border-[#32353D] rounded px-2 py-0.5 font-mono-num text-white"
                  />
                  <span className="text-[#9CA3AF]">×</span>
                  <input
                    aria-label="Tinggi Ekspor (px)"
                    type="number"
                    min={1}
                    max={16000}
                    value={customHeightPx}
                    onChange={(e) => handleHeightChange(Number(e.target.value))}
                    className="w-20 bg-[#141518] border border-[#32353D] rounded px-2 py-0.5 font-mono-num text-white"
                  />
                  <label className="flex items-center gap-1 text-[10px] text-[#9CA3AF] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={lockAspect}
                      onChange={(e) => setLockAspect(e.target.checked)}
                      className="accent-[#2F80ED]"
                    />
                    Kunci Rasio
                  </label>
                </div>
              )}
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
                <div className="text-sm font-medium text-white">Proyek Studio (.vektor.json)</div>
                <div className="text-xs text-[#9CA3AF]">Simpan struktur dokumen lossless skema v2</div>
              </div>
            </div>
            <Download className="w-4 h-4 text-[#9CA3AF]" />
          </button>
        </div>
      </div>
    </div>
  );
};

type NewDocCategory = 'mobile' | 'web' | 'print' | 'film' | 'art';

interface IllustratorDocPreset {
  id: string;
  category: NewDocCategory;
  name: string;
  widthPx: number;
  heightPx: number;
  unit: DocumentUnit;
  bleedMm: number;
  colorMode: 'rgb' | 'cmyk';
  rasterPpi: 72 | 150 | 300;
}

const mm2px = (mm: number) => Math.round((mm / 25.4) * 72);

const ILLUSTRATOR_DOC_PRESETS: IllustratorDocPreset[] = [
  // Mobile
  { id: 'mob_iphone', category: 'mobile', name: 'iPhone 16 Pro', widthPx: 1206, heightPx: 2622, unit: 'px', bleedMm: 0, colorMode: 'rgb', rasterPpi: 72 },
  { id: 'mob_android', category: 'mobile', name: 'Android Compact', widthPx: 1080, heightPx: 2400, unit: 'px', bleedMm: 0, colorMode: 'rgb', rasterPpi: 72 },
  { id: 'mob_ipad', category: 'mobile', name: 'iPad Pro 13"', widthPx: 2064, heightPx: 2752, unit: 'px', bleedMm: 0, colorMode: 'rgb', rasterPpi: 72 },
  { id: 'mob_ig_story', category: 'mobile', name: 'IG / TikTok Story', widthPx: 1080, heightPx: 1920, unit: 'px', bleedMm: 0, colorMode: 'rgb', rasterPpi: 72 },
  // Web
  { id: 'web_common', category: 'web', name: 'Web Common', widthPx: 1366, heightPx: 768, unit: 'px', bleedMm: 0, colorMode: 'rgb', rasterPpi: 72 },
  { id: 'web_large', category: 'web', name: 'Web Large (1920)', widthPx: 1920, heightPx: 1080, unit: 'px', bleedMm: 0, colorMode: 'rgb', rasterPpi: 72 },
  { id: 'web_macbook', category: 'web', name: 'Desktop 1440', widthPx: 1440, heightPx: 900, unit: 'px', bleedMm: 0, colorMode: 'rgb', rasterPpi: 72 },
  { id: 'web_social_sq', category: 'web', name: 'Social Square', widthPx: 1080, heightPx: 1080, unit: 'px', bleedMm: 0, colorMode: 'rgb', rasterPpi: 72 },
  // Print
  { id: 'prt_a4', category: 'print', name: 'A4', widthPx: mm2px(210), heightPx: mm2px(297), unit: 'mm', bleedMm: 3, colorMode: 'cmyk', rasterPpi: 300 },
  { id: 'prt_a3', category: 'print', name: 'A3', widthPx: mm2px(297), heightPx: mm2px(420), unit: 'mm', bleedMm: 3, colorMode: 'cmyk', rasterPpi: 300 },
  { id: 'prt_a5', category: 'print', name: 'A5', widthPx: mm2px(148), heightPx: mm2px(210), unit: 'mm', bleedMm: 3, colorMode: 'cmyk', rasterPpi: 300 },
  { id: 'prt_f4', category: 'print', name: 'F4 / Folio', widthPx: mm2px(215), heightPx: mm2px(330), unit: 'mm', bleedMm: 3, colorMode: 'cmyk', rasterPpi: 300 },
  { id: 'prt_letter', category: 'print', name: 'US Letter', widthPx: 612, heightPx: 792, unit: 'pt', bleedMm: 3, colorMode: 'cmyk', rasterPpi: 300 },
  { id: 'prt_card', category: 'print', name: 'Kartu Nama', widthPx: mm2px(90), heightPx: mm2px(55), unit: 'mm', bleedMm: 3, colorMode: 'cmyk', rasterPpi: 300 },
  { id: 'prt_banner', category: 'print', name: 'Spanduk 300×100cm', widthPx: mm2px(750), heightPx: mm2px(250), unit: 'cm', bleedMm: 5, colorMode: 'cmyk', rasterPpi: 150 },
  // Film & Video
  { id: 'vid_fhd', category: 'film', name: 'HDTV 1080p', widthPx: 1920, heightPx: 1080, unit: 'px', bleedMm: 0, colorMode: 'rgb', rasterPpi: 72 },
  { id: 'vid_4k', category: 'film', name: '4K UHD', widthPx: 3840, heightPx: 2160, unit: 'px', bleedMm: 0, colorMode: 'rgb', rasterPpi: 72 },
  { id: 'vid_yt', category: 'film', name: 'YouTube Thumbnail', widthPx: 1280, heightPx: 720, unit: 'px', bleedMm: 0, colorMode: 'rgb', rasterPpi: 72 },
  // Art & Illustration
  { id: 'art_poster', category: 'art', name: 'Poster Studio', widthPx: 900, heightPx: 640, unit: 'px', bleedMm: 3, colorMode: 'rgb', rasterPpi: 300 },
  { id: 'art_2048', category: 'art', name: 'Kanvas Ilustrasi 2K', widthPx: 2048, heightPx: 2048, unit: 'px', bleedMm: 0, colorMode: 'rgb', rasterPpi: 300 },
  { id: 'art_postcard', category: 'art', name: 'Postcard 6×4 in', widthPx: 432, heightPx: 288, unit: 'in', bleedMm: 3, colorMode: 'cmyk', rasterPpi: 300 },
  { id: 'art_a4_l', category: 'art', name: 'A4 Landscape', widthPx: mm2px(297), heightPx: mm2px(210), unit: 'mm', bleedMm: 3, colorMode: 'rgb', rasterPpi: 300 },
];

export interface NewDocCreateOptions {
  artboardCount?: number;
  colorMode?: 'rgb' | 'cmyk';
  rasterPpi?: 72 | 150 | 300;
}

interface NewDocModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (
    title: string,
    artboard: Artboard,
    unit?: DocumentUnit,
    bleedPx?: number,
    options?: NewDocCreateOptions
  ) => void;
}

export const NewDocModal: React.FC<NewDocModalProps> = ({ isOpen, onClose, onCreate }) => {
  const [category, setCategory] = useState<NewDocCategory>('art');
  const [selectedPresetId, setSelectedPresetId] = useState<string>('art_poster');
  const [title, setTitle] = useState('Untitled-1');
  const [unit, setUnit] = useState<DocumentUnit>('px');
  const [widthPx, setWidthPx] = useState(900);
  const [heightPx, setHeightPx] = useState(640);
  const [artboardCount, setArtboardCount] = useState(1);
  const [bleedMm, setBleedMm] = useState(3);
  const [bleedLocked, setBleedLocked] = useState(true);
  const [colorMode, setColorMode] = useState<'rgb' | 'cmyk'>('rgb');
  const [rasterPpi, setRasterPpi] = useState<72 | 150 | 300>(300);
  const [background, setBackground] = useState('#FFFFFF');

  if (!isOpen) return null;

  const isLandscape = widthPx >= heightPx;
  const displayW = Number(pxToUnit(widthPx, unit).toFixed(unit === 'px' || unit === 'pt' ? 0 : 1));
  const displayH = Number(pxToUnit(heightPx, unit).toFixed(unit === 'px' || unit === 'pt' ? 0 : 1));
  const visiblePresets = ILLUSTRATOR_DOC_PRESETS.filter((p) => p.category === category);

  const selectPreset = (p: IllustratorDocPreset) => {
    setSelectedPresetId(p.id);
    setWidthPx(p.widthPx);
    setHeightPx(p.heightPx);
    setUnit(p.unit);
    setBleedMm(p.bleedMm);
    setColorMode(p.colorMode);
    setRasterPpi(p.rasterPpi);
  };

  const setOrientation = (landscape: boolean) => {
    if (landscape && widthPx < heightPx) {
      setWidthPx(heightPx);
      setHeightPx(widthPx);
    } else if (!landscape && widthPx > heightPx) {
      setWidthPx(heightPx);
      setHeightPx(widthPx);
    }
  };

  const categories: Array<{ id: NewDocCategory; label: string; icon: React.ReactNode }> = [
    { id: 'mobile', label: 'Mobile', icon: <Smartphone className="w-3.5 h-3.5" /> },
    { id: 'web', label: 'Web', icon: <Globe className="w-3.5 h-3.5" /> },
    { id: 'print', label: 'Print', icon: <Printer className="w-3.5 h-3.5" /> },
    { id: 'film', label: 'Film & Video', icon: <Film className="w-3.5 h-3.5" /> },
    { id: 'art', label: 'Art & Illustration', icon: <Palette className="w-3.5 h-3.5" /> },
  ];

  return (
    <div
      className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Buat Dokumen Baru"
    >
      <div className="bg-[#1C1D21] border border-[#32353D] rounded-xl w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header + Category Tabs */}
        <div className="px-5 pt-3.5 pb-2.5 border-b border-[#32353D] flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">New Document</h2>
            <button
              type="button"
              aria-label="Tutup dialog dokumen baru"
              onClick={onClose}
              className="p-1.5 rounded-md text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {categories.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setCategory(cat.id);
                    const first = ILLUSTRATOR_DOC_PRESETS.find((p) => p.category === cat.id);
                    if (first) selectPreset(first);
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#2680EB] text-white'
                      : 'bg-[#23252B] text-[#9CA3AF] hover:text-white hover:bg-[#2D3038]'
                  }`}
                >
                  {cat.icon}
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2-Pane Body: Preset Cards Grid (Left) + Preset Details Sidebar (Right) */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onCreate(
              title.trim() || 'Untitled-1',
              {
                name: 'Artboard 1',
                width: Math.max(100, Math.round(widthPx)),
                height: Math.max(100, Math.round(heightPx)),
                background,
              },
              unit,
              unitToPx(bleedMm, 'mm'),
              {
                artboardCount: Math.min(8, Math.max(1, artboardCount)),
                colorMode,
                rasterPpi,
              }
            );
            onClose();
          }}
          className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12"
        >
          {/* Left Pane: Blank Document Presets */}
          <div className="md:col-span-7 p-5 overflow-y-auto border-b md:border-b-0 md:border-r border-[#32353D] bg-[#17181C]">
            <div className="text-[11px] font-semibold text-[#9CA3AF] uppercase tracking-wider mb-3">
              Blank Document Presets — {categories.find((c) => c.id === category)?.label}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {visiblePresets.map((p) => {
                const isSelected = selectedPresetId === p.id;
                const aspect = p.widthPx / Math.max(1, p.heightPx);
                const boxW = aspect >= 1 ? 54 : Math.max(24, Math.round(54 * aspect));
                const boxH = aspect >= 1 ? Math.max(24, Math.round(54 / aspect)) : 54;
                const pW = Number(pxToUnit(p.widthPx, p.unit).toFixed(p.unit === 'px' || p.unit === 'pt' ? 0 : 1));
                const pH = Number(pxToUnit(p.heightPx, p.unit).toFixed(p.unit === 'px' || p.unit === 'pt' ? 0 : 1));
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => selectPreset(p)}
                    className={`p-3 rounded-lg border text-left flex flex-col items-center justify-between gap-2.5 transition-colors ${
                      isSelected
                        ? 'bg-[#2680EB]/15 border-[#2680EB] text-white'
                        : 'bg-[#23252B] border-[#32353D] text-[#D1D5DB] hover:border-[#4B5563]'
                    }`}
                  >
                    <div className="h-16 flex items-center justify-center w-full">
                      <div
                        style={{ width: `${boxW}px`, height: `${boxH}px` }}
                        className={`border rounded-[2px] flex items-center justify-center text-[9px] font-mono-num ${
                          isSelected
                            ? 'bg-white text-[#1E1E1E] border-[#2680EB]'
                            : 'bg-[#F3F4F6]/90 text-[#374151] border-[#6B7280]'
                        }`}
                      >
                        {p.colorMode.toUpperCase()}
                      </div>
                    </div>
                    <div className="w-full text-center">
                      <div className="text-xs font-medium truncate">{p.name}</div>
                      <div className="text-[10px] text-[#9CA3AF] font-mono-num">
                        {pW} × {pH} {UNIT_LABELS[p.unit]}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Pane: Preset Details */}
          <div className="md:col-span-5 p-5 flex flex-col justify-between gap-4 bg-[#1C1D21] overflow-y-auto">
            <div className="space-y-3.5">
              <div className="text-xs font-semibold text-white">Preset Details</div>

              <div>
                <label htmlFor="new-doc-title" className="block text-[11px] text-[#9CA3AF] mb-1">
                  Name
                </label>
                <input
                  id="new-doc-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-[#141518] border border-[#32353D] rounded-md px-3 py-1.5 text-xs text-white focus:border-[#2F80ED] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="new-doc-w" className="block text-[11px] text-[#9CA3AF] mb-1">
                    Width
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
                    Height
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
                  <label htmlFor="new-doc-unit" className="block text-[11px] text-[#9CA3AF] mb-1">
                    Units
                  </label>
                  <select
                    id="new-doc-unit"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as DocumentUnit)}
                    className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2 py-1.5 text-xs text-white"
                  >
                    <option value="px">Pixels (px)</option>
                    <option value="pt">Points (pt)</option>
                    <option value="mm">Millimeters (mm)</option>
                    <option value="cm">Centimeters (cm)</option>
                    <option value="in">Inches (in)</option>
                    <option value="pica">Picas (pc)</option>
                  </select>
                </div>
              </div>

              {/* Orientation & Artboards */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="block text-[11px] text-[#9CA3AF] mb-1">Orientation</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Orientation Portrait"
                      aria-pressed={!isLandscape}
                      onClick={() => setOrientation(false)}
                      className={`flex-1 py-1.5 rounded border flex items-center justify-center gap-1 text-[11px] ${
                        !isLandscape
                          ? 'bg-[#2680EB] border-[#2680EB] text-white'
                          : 'bg-[#141518] border-[#32353D] text-[#9CA3AF] hover:text-white'
                      }`}
                    >
                      <RectangleVertical className="w-3.5 h-3.5" /> Portrait
                    </button>
                    <button
                      type="button"
                      aria-label="Orientation Landscape"
                      aria-pressed={isLandscape}
                      onClick={() => setOrientation(true)}
                      className={`flex-1 py-1.5 rounded border flex items-center justify-center gap-1 text-[11px] ${
                        isLandscape
                          ? 'bg-[#2680EB] border-[#2680EB] text-white'
                          : 'bg-[#141518] border-[#32353D] text-[#9CA3AF] hover:text-white'
                      }`}
                    >
                      <RectangleHorizontal className="w-3.5 h-3.5" /> Landscape
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="new-doc-artboards" className="block text-[11px] text-[#9CA3AF] mb-1">
                    Artboards
                  </label>
                  <input
                    id="new-doc-artboards"
                    type="number"
                    min={1}
                    max={8}
                    value={artboardCount}
                    onChange={(e) => setArtboardCount(Math.min(8, Math.max(1, Number(e.target.value) || 1)))}
                    className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2.5 py-1.5 text-xs font-mono-num text-white focus:border-[#2F80ED] focus:outline-none"
                  />
                </div>
              </div>

              {/* Bleed (Linked T/B/L/R) */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="new-doc-bleed" className="text-[11px] text-[#9CA3AF]">
                    Bleed (Top / Bottom / Left / Right · mm)
                  </label>
                  <button
                    type="button"
                    onClick={() => setBleedLocked((v) => !v)}
                    title="Tautkan nilai Bleed"
                    className="p-0.5 rounded text-[#9CA3AF] hover:text-white"
                  >
                    {bleedLocked ? <Link2 className="w-3.5 h-3.5 text-[#60A5FA]" /> : <Link2Off className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['Top', 'Bottom', 'Left', 'Right'] as const).map((side, idx) => (
                    <input
                      key={side}
                      id={idx === 0 ? 'new-doc-bleed' : undefined}
                      aria-label={`Bleed ${side} mm`}
                      type="number"
                      min={0}
                      max={25}
                      step={0.5}
                      value={bleedMm}
                      onChange={(e) => setBleedMm(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full bg-[#141518] border border-[#32353D] rounded px-2 py-1 text-xs font-mono-num text-white"
                    />
                  ))}
                </div>
              </div>

              {/* Advanced Options: Color Mode, Raster Effects, Background */}
              <div className="pt-2 border-t border-[#32353D] grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="new-doc-colormode" className="block text-[11px] text-[#9CA3AF] mb-1">
                    Color Mode
                  </label>
                  <select
                    id="new-doc-colormode"
                    value={colorMode}
                    onChange={(e) => setColorMode(e.target.value as 'rgb' | 'cmyk')}
                    className="w-full bg-[#141518] border border-[#32353D] rounded px-2 py-1.5 text-xs text-white"
                  >
                    <option value="rgb">RGB Color</option>
                    <option value="cmyk">CMYK Color</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="new-doc-ppi" className="block text-[11px] text-[#9CA3AF] mb-1">
                    Raster Effects
                  </label>
                  <select
                    id="new-doc-ppi"
                    value={rasterPpi}
                    onChange={(e) => setRasterPpi(Number(e.target.value) as 72 | 150 | 300)}
                    className="w-full bg-[#141518] border border-[#32353D] rounded px-2 py-1.5 text-xs text-white"
                  >
                    <option value={300}>High (300 ppi)</option>
                    <option value={150}>Medium (150 ppi)</option>
                    <option value={72}>Screen (72 ppi)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="new-doc-bg" className="block text-[11px] text-[#9CA3AF] mb-1">
                    Background
                  </label>
                  <input
                    id="new-doc-bg"
                    type="color"
                    value={background}
                    onChange={(e) => setBackground(e.target.value)}
                    className="w-full h-[30px] bg-[#141518] border border-[#32353D] rounded p-0.5 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#32353D] flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-md bg-[#25272C] hover:bg-[#32353D] text-xs font-medium text-[#D1D5DB]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-md bg-[#2680EB] hover:bg-[#1D6FE0] text-xs font-semibold text-white"
              >
                Create
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
