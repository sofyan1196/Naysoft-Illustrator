import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Grid,
  Image as ImageIcon,
  Layers,
  Sparkles,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { createPatternFromSelection } from '../vector/assets';
import { getMultiBounds, pathToSvgD, round2 } from '../vector/geometry';
import {
  IMAGE_TRACE_PRESETS,
  ImageTraceOptions,
  ImageTracePreset,
  ImageTraceResult,
  RasterBuffer,
  createSampleLogoRasterDataUrl,
  loadRasterBufferFromUrl,
} from '../vector/imageTrace';
import { runWorkerTask } from '../vector/workerClient';
import {
  PatternSwatch,
  PatternTileType,
  VectorImage,
  VectorObject,
  VectorPath,
} from '../vector/types';

interface ImageTraceModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetImage: VectorImage | null;
  layerId: string;
  artboardCenter: { x: number; y: number };
  initialPreset?: ImageTracePreset;
  onApplyTrace: (paths: VectorPath[], replaceImageId?: string) => void;
}

export const ImageTraceModal: React.FC<ImageTraceModalProps> = ({
  isOpen,
  onClose,
  targetImage,
  layerId,
  artboardCenter,
  initialPreset = 'logo',
  onApplyTrace,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [sourceName, setSourceName] = useState<string>('Gambar Raster');
  const [rasterBuffer, setRasterBuffer] = useState<RasterBuffer | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 220, h: 220 });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [replaceSource, setReplaceSource] = useState<boolean>(true);
  const [traceViewMode, setTraceViewMode] = useState<'result' | 'outlines'>('result');
  const [options, setOptions] = useState<ImageTraceOptions>({
    preset: initialPreset,
    ...IMAGE_TRACE_PRESETS[initialPreset].defaults,
  });

  const loadImageUrl = (url: string, name: string) => {
    setLoadError(null);
    setSourceUrl(url);
    setSourceName(name);
    loadRasterBufferFromUrl(url, 1400)
      .then(({ buffer, naturalWidth, naturalHeight }) => {
        setRasterBuffer(buffer);
        setNaturalSize({ w: naturalWidth, h: naturalHeight });
      })
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : 'Gagal membaca gambar.');
        setRasterBuffer(null);
      });
  };

  useEffect(() => {
    if (!isOpen) return;
    if (initialPreset && IMAGE_TRACE_PRESETS[initialPreset]) {
      setOptions({
        preset: initialPreset,
        ...IMAGE_TRACE_PRESETS[initialPreset].defaults,
      });
    }
    if (targetImage && targetImage.href && targetImage.linkStatus !== 'missing') {
      setReplaceSource(true);
      loadImageUrl(targetImage.href, targetImage.sourceFilename ?? targetImage.name);
    } else if (!sourceUrl) {
      const sample = createSampleLogoRasterDataUrl();
      if (sample) {
        setReplaceSource(false);
        loadImageUrl(sample, 'Contoh Logo NAYSOFT VECTA.png');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, targetImage?.id, initialPreset]);

  const targetBounds = useMemo(() => {
    if (targetImage) {
      return {
        x: targetImage.x,
        y: targetImage.y,
        width: targetImage.width,
        height: targetImage.height,
      };
    }
    const maxW = 260;
    const ratio = naturalSize.h / Math.max(1, naturalSize.w);
    const w = maxW;
    const h = Math.max(40, round2(maxW * ratio));
    return {
      x: round2(artboardCenter.x - w / 2),
      y: round2(artboardCenter.y - h / 2),
      width: w,
      height: h,
    };
  }, [targetImage, naturalSize, artboardCenter]);

  const [traceResult, setTraceResult] = useState<ImageTraceResult | null>(null);

  useEffect(() => {
    if (!isOpen || !rasterBuffer) {
      setTraceResult(null);
      return;
    }
    let cancelled = false;
    runWorkerTask<{ type: 'imageTrace'; result: ImageTraceResult }>({
      type: 'imageTrace',
      raster: rasterBuffer,
      targetBounds,
      options,
      layerId,
    })
      .then(({ payload }) => {
        if (!cancelled) {
          setTraceResult(payload.result);
        }
      })
      .catch(() => {
        // ignore aborted trace task
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, rasterBuffer, targetBounds, options, layerId]);

  if (!isOpen) return null;

  const handlePresetChange = (preset: ImageTracePreset) => {
    setOptions({
      preset,
      ...IMAGE_TRACE_PRESETS[preset].defaults,
    });
  };

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        loadImageUrl(reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleLoadSample = () => {
    const sample = createSampleLogoRasterDataUrl();
    if (sample) {
      setReplaceSource(false);
      loadImageUrl(sample, 'Contoh Logo NAYSOFT VECTA.png');
    }
  };

  const handleApply = () => {
    if (!traceResult || traceResult.paths.length === 0) return;
    onApplyTrace(
      traceResult.paths,
      targetImage && replaceSource ? targetImage.id : undefined
    );
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Image Trace (Konversi Raster ke Vektor)"
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
    >
      <div className="bg-[#1C1D21] border border-[#32353D] rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden text-[#F3F4F6]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#32353D] flex items-center justify-between bg-[#23252B]">
          <div className="flex items-center gap-2.5">
            <Wand2 className="w-5 h-5 text-[#FF9A00]" />
            <div>
              <h2 className="text-sm font-semibold">Image Trace — Raster ke Vektor</h2>
              <p className="text-[11px] text-[#9CA3AF]">
                Sumber: {sourceName} ({naturalSize.w} × {naturalSize.h} px)
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup Image Trace"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-[#32353D]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Controls Column */}
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleUploadFile}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex-1 py-2 px-3 rounded-lg bg-[#2A2D34] hover:bg-[#343841] border border-[#3E424D] text-xs font-medium flex items-center justify-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5 text-[#60A5FA]" /> Pilih PNG/JPG...
              </button>
              <button
                type="button"
                onClick={handleLoadSample}
                className="py-2 px-3 rounded-lg bg-[#23252B] hover:bg-[#2F333C] border border-[#32353D] text-xs text-[#D1D5DB]"
              >
                Contoh Logo
              </button>
            </div>

            {loadError && (
              <div className="p-2.5 rounded-lg bg-red-950/50 border border-red-700/60 text-xs text-red-200">
                {loadError}
              </div>
            )}

            <div>
              <label htmlFor="trace-preset-select" className="block text-[11px] font-medium text-[#9CA3AF] mb-1.5">
                Preset Tracing (Adobe Illustrator Style)
              </label>
              <select
                id="trace-preset-select"
                aria-label="Preset Tracing"
                value={options.preset}
                onChange={(e) => handlePresetChange(e.target.value as ImageTracePreset)}
                className="w-full mb-2 bg-[#141518] border border-[#32353D] rounded-lg px-2.5 py-1.5 text-xs text-white focus:border-[#2F80ED] focus:outline-none"
              >
                {(Object.keys(IMAGE_TRACE_PRESETS) as ImageTracePreset[]).map((key) => (
                  <option key={key} value={key}>
                    {IMAGE_TRACE_PRESETS[key].label}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-3 gap-1.5">
                {(['colors6', 'colors3', 'colors16', 'bw', 'highFidelityPhoto', 'silhouettes'] as ImageTracePreset[]).map((key) => {
                  const active = options.preset === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handlePresetChange(key)}
                      className={`px-2 py-1.5 rounded-lg text-left border transition-colors ${
                        active
                          ? 'bg-[#2F80ED]/20 border-[#2F80ED] text-white'
                          : 'bg-[#23252B] border-[#32353D] text-[#D1D5DB] hover:bg-[#2A2D34]'
                      }`}
                    >
                      <div className="text-[11px] font-medium truncate">{IMAGE_TRACE_PRESETS[key].label}</div>
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[11px] text-[#9CA3AF]">
                {IMAGE_TRACE_PRESETS[options.preset].description}
              </p>
            </div>

            <div className="space-y-3 bg-[#141518] p-3.5 rounded-lg border border-[#32353D]">
              {(options.preset === 'bw' ||
                options.preset === 'default' ||
                options.preset === 'silhouettes' ||
                options.preset === 'sketchedArt' ||
                options.preset === 'lineart' ||
                options.preset === 'technicalDrawing' ||
                options.preset === 'centerline') && (
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-[#D1D5DB]">Threshold (Ambang Batas)</span>
                    <span className="font-mono-num text-[#60A5FA]">{options.threshold}</span>
                  </div>
                  <input
                    aria-label="Threshold Image Trace"
                    type="range"
                    min={15}
                    max={240}
                    value={options.threshold}
                    onChange={(e) =>
                      setOptions((prev) => ({ ...prev, threshold: Number(e.target.value) }))
                    }
                    className="w-full accent-[#2F80ED]"
                  />
                </div>
              )}

              {options.preset !== 'bw' &&
                options.preset !== 'default' &&
                options.preset !== 'silhouettes' &&
                options.preset !== 'sketchedArt' &&
                options.preset !== 'lineart' &&
                options.preset !== 'technicalDrawing' &&
                options.preset !== 'centerline' && (
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-[#D1D5DB]">Jumlah Warna (Colors)</span>
                    <span className="font-mono-num text-[#60A5FA]">{options.maxColors}</span>
                  </div>
                  <input
                    aria-label="Jumlah Warna Image Trace"
                    type="range"
                    min={2}
                    max={24}
                    value={options.maxColors}
                    onChange={(e) =>
                      setOptions((prev) => ({ ...prev, maxColors: Number(e.target.value) }))
                    }
                    className="w-full accent-[#2F80ED]"
                  />
                </div>
              )}

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-[#D1D5DB]">Presisi Path (Paths)</span>
                  <span className="font-mono-num text-[#60A5FA]">{options.pathTightness}%</span>
                </div>
                <input
                  aria-label="Presisi Path"
                  type="range"
                  min={10}
                  max={100}
                  value={options.pathTightness}
                  onChange={(e) =>
                    setOptions((prev) => ({ ...prev, pathTightness: Number(e.target.value) }))
                  }
                  className="w-full accent-[#2F80ED]"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-[#D1D5DB]">Ketajaman Sudut (Corners)</span>
                  <span className="font-mono-num text-[#60A5FA]">{options.corners}%</span>
                </div>
                <input
                  aria-label="Ketajaman Sudut"
                  type="range"
                  min={0}
                  max={100}
                  value={options.corners}
                  onChange={(e) =>
                    setOptions((prev) => ({ ...prev, corners: Number(e.target.value) }))
                  }
                  className="w-full accent-[#2F80ED]"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-[#D1D5DB]">Filter Noise (Area Min px²)</span>
                  <span className="font-mono-num text-[#60A5FA]">{options.noiseMinArea} px</span>
                </div>
                <input
                  aria-label="Filter Noise"
                  type="range"
                  min={1}
                  max={60}
                  value={options.noiseMinArea}
                  onChange={(e) =>
                    setOptions((prev) => ({ ...prev, noiseMinArea: Number(e.target.value) }))
                  }
                  className="w-full accent-[#2F80ED]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[#E5E7EB] pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={options.ignoreWhite}
                  onChange={(e) =>
                    setOptions((prev) => ({ ...prev, ignoreWhite: e.target.checked }))
                  }
                  className="accent-[#2F80ED]"
                />
                Abaikan Latar Putih (Ignore White)
              </label>

              <label className="flex items-center gap-2 text-xs text-[#E5E7EB] cursor-pointer">
                <input
                  type="checkbox"
                  checked={options.snapCurvesToLines ?? true}
                  onChange={(e) =>
                    setOptions((prev) => ({ ...prev, snapCurvesToLines: e.target.checked }))
                  }
                  className="accent-[#2F80ED]"
                />
                Snap Curves to Lines (Garis Lurus Rapi)
              </label>

              {targetImage && (
                <label className="flex items-center gap-2 text-xs text-[#E5E7EB] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={replaceSource}
                    onChange={(e) => setReplaceSource(e.target.checked)}
                    className="accent-[#2F80ED]"
                  />
                  Ganti Gambar Asal dengan Hasil Vektor
                </label>
              )}
            </div>
          </div>

          {/* Preview Column */}
          <div className="md:col-span-7 flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3 flex-1 min-h-[260px]">
              <div className="bg-[#141518] border border-[#32353D] rounded-lg p-3 flex flex-col">
                <div className="text-[11px] font-medium text-[#9CA3AF] mb-2 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5" /> Gambar Raster Asli
                </div>
                <div className="flex-1 rounded bg-[#23252B] flex items-center justify-center overflow-hidden p-2">
                  {sourceUrl ? (
                    <img
                      src={sourceUrl}
                      alt="Pratinjau Raster Asli"
                      className="max-w-full max-h-56 object-contain"
                    />
                  ) : (
                    <span className="text-xs text-[#6B7280]">Belum ada gambar</span>
                  )}
                </div>
              </div>

              <div className="bg-[#141518] border border-[#32353D] rounded-lg p-3 flex flex-col">
                <div className="text-[11px] font-medium text-[#9CA3AF] mb-2 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#FF9A00]" /> Hasil Vektor
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setTraceViewMode((m) => (m === 'result' ? 'outlines' : 'result'))}
                      className="px-1.5 py-0.5 rounded bg-[#23252B] hover:bg-[#32353D] border border-[#3E424D] text-[10px] text-[#E5E7EB]"
                    >
                      {traceViewMode === 'result' ? 'Outlines' : 'Result'}
                    </button>
                    {traceResult && (
                      <span className="font-mono-num text-[10px] text-[#60A5FA]">
                        {traceResult.paths.length} path
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex-1 rounded bg-white flex items-center justify-center overflow-hidden p-2">
                  {traceResult && traceResult.paths.length > 0 ? (
                    <svg
                      viewBox={`${targetBounds.x} ${targetBounds.y} ${targetBounds.width} ${targetBounds.height}`}
                      className="w-full h-full max-h-56"
                    >
                      {traceResult.paths.map((p) => (
                        <path
                          key={p.id}
                          d={pathToSvgD(p)}
                          fill={traceViewMode === 'outlines' ? 'none' : p.closed ? (p.fill ?? 'none') : 'none'}
                          fillRule={p.fillRule ?? 'evenodd'}
                          stroke={traceViewMode === 'outlines' ? '#2563EB' : p.stroke ?? 'none'}
                          strokeWidth={
                            traceViewMode === 'outlines'
                              ? Math.max(0.6, targetBounds.width / 320)
                              : p.strokeWidth ?? (p.closed ? 0 : 1.5)
                          }
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      ))}
                    </svg>
                  ) : (
                    <span className="text-xs text-slate-500">Tidak ada kontur terdeteksi</span>
                  )}
                </div>
              </div>
            </div>

            {/* Trace Stats & Palette */}
            {traceResult && (
              <div className="bg-[#141518] border border-[#32353D] rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-4">
                  <span>
                    Path: <strong className="text-white font-mono-num">{traceResult.paths.length}</strong>
                  </span>
                  <span>
                    Titik Anchor:{' '}
                    <strong className="text-white font-mono-num">{traceResult.anchorCount}</strong>
                  </span>
                  <span>
                    Warna: <strong className="text-white font-mono-num">{traceResult.colorCount}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {traceResult.palette.slice(0, 12).map((hex) => (
                    <span
                      key={hex}
                      title={hex}
                      className="w-4 h-4 rounded-sm border border-white/20 inline-block"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#32353D] bg-[#23252B] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs text-[#D1D5DB] hover:bg-[#32353D]"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={!traceResult || traceResult.paths.length === 0}
            onClick={handleApply}
            className="px-4 py-1.5 rounded-lg text-xs font-medium bg-[#2F80ED] hover:bg-[#2563EB] text-white disabled:opacity-40 flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5" /> Vektorisasi ke Kanvas
          </button>
        </div>
      </div>
    </div>
  );
};

interface PatternMakerModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedObjects: VectorObject[];
  onCreatePattern: (pattern: PatternSwatch, applyToSelection: boolean) => void;
}

export const PatternMakerModal: React.FC<PatternMakerModalProps> = ({
  isOpen,
  onClose,
  selectedObjects,
  onCreatePattern,
}) => {
  const [name, setName] = useState('Pola Kustom Baru');
  const [tileType, setTileType] = useState<PatternTileType>('grid');
  const [spacingX, setSpacingX] = useState(12);
  const [spacingY, setSpacingY] = useState(12);
  const [useBg, setUseBg] = useState(false);
  const [bgColor, setBgColor] = useState('#F8FAFC');
  const [applyNow, setApplyNow] = useState(true);

  useEffect(() => {
    if (isOpen) {
      setName(`Pola ${selectedObjects[0]?.name ?? 'Baru'}`);
    }
  }, [isOpen, selectedObjects]);

  const previewPattern = useMemo(() => {
    if (!isOpen || selectedObjects.length === 0) return null;
    const ids = selectedObjects.map((o) => o.id);
    return createPatternFromSelection(selectedObjects, ids, {
      name,
      tileType,
      spacingX,
      spacingY,
      background: useBg ? bgColor : null,
    });
  }, [isOpen, selectedObjects, name, tileType, spacingX, spacingY, useBg, bgColor]);

  if (!isOpen) return null;

  const handleSave = () => {
    if (!previewPattern) return;
    onCreatePattern(previewPattern, applyNow);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pattern Maker (Pembuat Pola Seamless)"
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
    >
      <div className="bg-[#1C1D21] border border-[#32353D] rounded-xl shadow-2xl w-full max-w-xl overflow-hidden text-[#F3F4F6]">
        <div className="px-5 py-3.5 border-b border-[#32353D] flex items-center justify-between bg-[#23252B]">
          <div className="flex items-center gap-2">
            <Grid className="w-4 h-4 text-[#FF9A00]" />
            <h2 className="text-sm font-semibold">Pattern Maker — Pembuat Pola Seamless</h2>
          </div>
          <button
            type="button"
            aria-label="Tutup Pattern Maker"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-[#32353D]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!previewPattern ? (
            <div className="p-4 rounded-lg bg-[#141518] border border-[#32353D] text-xs text-[#9CA3AF] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#60A5FA]" />
              Pilih minimal satu objek vektor di kanvas untuk dijadikan tile pola.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#9CA3AF] mb-1">Nama Pola</label>
                  <input
                    aria-label="Nama Pola"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded bg-[#141518] border border-[#32353D] text-xs text-white focus:border-[#2F80ED] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#9CA3AF] mb-1">Susunan Tile</label>
                  <select
                    aria-label="Susunan Tile Pola"
                    value={tileType}
                    onChange={(e) => setTileType(e.target.value as PatternTileType)}
                    className="w-full px-2.5 py-1.5 rounded bg-[#141518] border border-[#32353D] text-xs text-white focus:border-[#2F80ED] focus:outline-none"
                  >
                    <option value="grid">Grid Standar</option>
                    <option value="brick-row">Bata (Brick by Row)</option>
                    <option value="hex">Heksagonal Rapat</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 bg-[#141518] p-3 rounded-lg border border-[#32353D]">
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-[#D1D5DB]">Jarak Horizontal</span>
                    <span className="font-mono-num text-[#60A5FA]">{spacingX} px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={80}
                    value={spacingX}
                    onChange={(e) => setSpacingX(Number(e.target.value))}
                    className="w-full accent-[#2F80ED]"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-[#D1D5DB]">Jarak Vertikal</span>
                    <span className="font-mono-num text-[#60A5FA]">{spacingY} px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={80}
                    value={spacingY}
                    onChange={(e) => setSpacingY(Number(e.target.value))}
                    className="w-full accent-[#2F80ED]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useBg}
                    onChange={(e) => setUseBg(e.target.checked)}
                    className="accent-[#2F80ED]"
                  />
                  Warna Latar Tile
                  {useBg && (
                    <input
                      type="color"
                      value={bgColor}
                      onChange={(e) => setBgColor(e.target.value.toUpperCase())}
                      className="w-6 h-5 bg-transparent border-0 cursor-pointer"
                    />
                  )}
                </label>
                <span className="text-[11px] text-[#9CA3AF] font-mono-num">
                  Tile: {previewPattern.tileWidth} × {previewPattern.tileHeight} px
                </span>
              </div>

              {/* Live Pattern Tile Preview */}
              <div className="bg-white rounded-lg border border-[#32353D] h-44 overflow-hidden">
                <svg viewBox="0 0 360 176" className="w-full h-full">
                  <defs>
                    <pattern
                      id="pat_modal_preview"
                      patternUnits="userSpaceOnUse"
                      width={previewPattern.tileWidth}
                      height={previewPattern.tileHeight}
                    >
                      {previewPattern.background && (
                        <rect
                          x={0}
                          y={0}
                          width={previewPattern.tileWidth}
                          height={previewPattern.tileHeight}
                          fill={previewPattern.background}
                        />
                      )}
                      {previewPattern.items.map((it) => {
                        const b = getMultiBounds([it]);
                        const cx = b ? b.x + b.width / 2 : 0;
                        const cy = b ? b.y + b.height / 2 : 0;
                        const rot = it.rotation ? `rotate(${it.rotation} ${cx} ${cy})` : undefined;
                        if (it.type === 'rect') {
                          return (
                            <rect
                              key={it.id}
                              x={it.x}
                              y={it.y}
                              width={it.width}
                              height={it.height}
                              rx={it.rx}
                              fill={it.fill ?? 'none'}
                              stroke={it.stroke ?? 'none'}
                              strokeWidth={it.strokeWidth}
                              transform={rot}
                            />
                          );
                        }
                        if (it.type === 'ellipse') {
                          return (
                            <ellipse
                              key={it.id}
                              cx={it.cx}
                              cy={it.cy}
                              rx={it.rx}
                              ry={it.ry}
                              fill={it.fill ?? 'none'}
                              stroke={it.stroke ?? 'none'}
                              strokeWidth={it.strokeWidth}
                              transform={rot}
                            />
                          );
                        }
                        if (it.type === 'path') {
                          return (
                            <path
                              key={it.id}
                              d={pathToSvgD(it)}
                              fill={it.fill ?? 'none'}
                              fillRule={it.fillRule ?? 'evenodd'}
                              stroke={it.stroke ?? 'none'}
                              strokeWidth={it.strokeWidth}
                              transform={rot}
                            />
                          );
                        }
                        return null;
                      })}
                    </pattern>
                  </defs>
                  <rect x={0} y={0} width={360} height={176} fill="url(#pat_modal_preview)" />
                </svg>
              </div>

              <label className="flex items-center gap-2 text-xs text-[#E5E7EB] cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyNow}
                  onChange={(e) => setApplyNow(e.target.checked)}
                  className="accent-[#2F80ED]"
                />
                Terapkan pola ini sebagai fill pada objek terpilih
              </label>
            </>
          )}
        </div>

        <div className="px-5 py-3 border-t border-[#32353D] bg-[#23252B] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs text-[#D1D5DB] hover:bg-[#32353D]"
          >
            Tutup
          </button>
          <button
            type="button"
            disabled={!previewPattern}
            onClick={handleSave}
            className="px-4 py-1.5 rounded-lg text-xs font-medium bg-[#2F80ED] hover:bg-[#2563EB] text-white disabled:opacity-40"
          >
            Simpan Pola ke Aset
          </button>
        </div>
      </div>
    </div>
  );
};
