import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Code2,
  Grid2X2,
  Layers,
  Play,
  Plus,
  QrCode,
  Scissors,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CutContourOptions,
  DIE_LINE_TEMPLATES,
  DieLineTemplateId,
  NestingOptions,
  StepAndRepeatOptions,
} from '../vector/printSign';
import {
  BarcodeSymbology,
  createVectorBarcodeOrQr,
} from '../vector/barcodeQr';
import {
  BUILTIN_PLUGINS,
  MARKETPLACE_PLUGINS,
  SAMPLE_CUSTOM_PLUGIN_CODE,
  VektorPluginManifest,
} from '../vector/pluginApi';
import { pxToUnit } from '../vector/prepress';
import { ArtboardItem } from '../vector/types';
import { pathToSvgD, uid } from '../vector/geometry';

export type PrintSignTab = 'cutContour' | 'nesting' | 'dieline' | 'barcode';

interface PrintSignModalProps {
  isOpen: boolean;
  initialTab?: PrintSignTab;
  onClose: () => void;
  hasSelection: boolean;
  selectionCount: number;
  activeArtboard: ArtboardItem;
  onApplyCutContour: (opts: CutContourOptions) => void;
  onApplyStepAndRepeat: (opts: StepAndRepeatOptions) => void;
  onApplyAutoNesting: (opts: NestingOptions) => void;
  onGenerateDieLine: (
    templateId: DieLineTemplateId,
    params: { widthMm: number; depthMm: number; heightMm: number; bleedMm: number; glueTabMm: number },
    resizeArtboard: boolean
  ) => void;
  onGenerateBarcodeQr?: (params: {
    symbology: BarcodeSymbology;
    value: string;
    moduleSizePx: number;
    barHeightPx: number;
    includeText: boolean;
    includeQuietBg: boolean;
  }) => void;
}

export const PrintSignModal: React.FC<PrintSignModalProps> = ({
  isOpen,
  initialTab = 'cutContour',
  onClose,
  hasSelection,
  selectionCount,
  activeArtboard,
  onApplyCutContour,
  onApplyStepAndRepeat,
  onApplyAutoNesting,
  onGenerateDieLine,
  onGenerateBarcodeQr,
}) => {
  const [tab, setTab] = useState<PrintSignTab>(initialTab);

  // CutContour state
  const [cutOffsetMm, setCutOffsetMm] = useState<number>(2.5);
  const [cutStrokePt, setCutStrokePt] = useState<number>(0.72);
  const [cutUnite, setCutUnite] = useState<boolean>(true);
  const [cutMode, setCutMode] = useState<'kiss-cut' | 'kiss-and-die'>('kiss-cut');
  const [dieOffsetMm, setDieOffsetMm] = useState<number>(3.0);

  // Nesting / Step-and-Repeat state
  const [repeatSubMode, setRepeatSubMode] = useState<'grid' | 'nest'>('grid');
  const [rows, setRows] = useState<number>(3);
  const [cols, setCols] = useState<number>(3);
  const [gapXMm, setGapXMm] = useState<number>(4);
  const [gapYMm, setGapYMm] = useState<number>(4);
  const [staggerPct, setStaggerPct] = useState<number>(0);

  const [nestMarginMm, setNestMarginMm] = useState<number>(5);
  const [nestSpacingMm, setNestSpacingMm] = useState<number>(3);
  const [nestCopies, setNestCopies] = useState<number>(0);
  const [nestRotate90, setNestRotate90] = useState<boolean>(true);
  const [nestPackMode, setNestPackMode] = useState<'unit' | 'items'>('unit');

  // Die-line packaging state
  const [dieTemplateId, setDieTemplateId] = useState<DieLineTemplateId>('tuck_box');
  const [dlWidthMm, setDlWidthMm] = useState<number>(60);
  const [dlDepthMm, setDlDepthMm] = useState<number>(35);
  const [dlHeightMm, setDlHeightMm] = useState<number>(95);
  const [dlBleedMm, setDlBleedMm] = useState<number>(3);
  const [dlGlueMm, setDlGlueMm] = useState<number>(12);
  const [dlResizeArtboard, setDlResizeArtboard] = useState<boolean>(true);

  // Barcode & QR state
  const [bcSymbology, setBcSymbology] = useState<BarcodeSymbology>('qr');
  const [bcValue, setBcValue] = useState<string>('https://vektorai.studio/produk-01');
  const [bcModulePx, setBcModulePx] = useState<number>(5);
  const [bcHeightPx, setBcHeightPx] = useState<number>(64);
  const [bcIncludeText, setBcIncludeText] = useState<boolean>(true);
  const [bcIncludeBg, setBcIncludeBg] = useState<boolean>(true);

  const bcPreview = useMemo(() => {
    if (tab !== 'barcode') return null;
    return createVectorBarcodeOrQr({
      symbology: bcSymbology,
      value: bcValue,
      x: 0,
      y: 0,
      moduleSizePx: bcSymbology === 'qr' ? 4 : 1.8,
      barHeightPx: 48,
      foreground: '#111827',
      background: '#FFFFFF',
      includeText: bcIncludeText,
      layerId: 'preview',
    });
  }, [tab, bcSymbology, bcValue, bcIncludeText]);

  useEffect(() => {
    if (isOpen) setTab(initialTab);
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const abWidthMm = Math.round(pxToUnit(activeArtboard.width, 'mm'));
  const abHeightMm = Math.round(pxToUnit(activeArtboard.height, 'mm'));

  const handleSelectDieTemplate = (id: DieLineTemplateId) => {
    setDieTemplateId(id);
    const meta = DIE_LINE_TEMPLATES.find((t) => t.id === id);
    if (meta) {
      setDlWidthMm(meta.defaultParams.widthMm);
      setDlDepthMm(meta.defaultParams.depthMm);
      setDlHeightMm(meta.defaultParams.heightMm);
      setDlBleedMm(meta.defaultParams.bleedMm);
      setDlGlueMm(meta.defaultParams.glueTabMm);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Produksi Stiker, Nesting & Die-Line Kemasan"
    >
      <div className="bg-[#1C1D21] border border-[#32353D] rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#32353D] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Scissors className="w-4 h-4 text-[#E11D48]" />
            <div>
              <h2 className="text-sm font-semibold text-white">
                Print, Cutting Sign &amp; Packaging Studio
              </h2>
              <p className="text-[11px] text-[#9CA3AF] font-mono-num">
                Artboard: {abWidthMm} × {abHeightMm} mm · {selectionCount} objek terpilih
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="p-1.5 rounded-md text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-2.5 border-b border-[#32353D] flex items-center gap-1 bg-[#17181C]">
          <button
            type="button"
            onClick={() => setTab('cutContour')}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
              tab === 'cutContour'
                ? 'border-[#E11D48] text-white'
                : 'border-transparent text-[#9CA3AF] hover:text-white'
            }`}
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>CutContour (Sticker)</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('nesting')}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
              tab === 'nesting'
                ? 'border-[#2F80ED] text-white'
                : 'border-transparent text-[#9CA3AF] hover:text-white'
            }`}
          >
            <Grid2X2 className="w-3.5 h-3.5" />
            <span>Step-and-Repeat &amp; Nesting</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('dieline')}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
              tab === 'dieline'
                ? 'border-[#10B981] text-white'
                : 'border-transparent text-[#9CA3AF] hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>Die-Line Kemasan</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('barcode')}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
              tab === 'barcode'
                ? 'border-[#F59E0B] text-white'
                : 'border-transparent text-[#9CA3AF] hover:text-white'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Barcode &amp; QR Vektor</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs text-[#E5E7EB]">
          {tab === 'cutContour' && (
            <div className="space-y-4">
              {!hasSelection && (
                <div className="p-3 rounded-lg bg-[#331E0B]/50 border border-[#FF9A00]/40 text-[#FCD34D]">
                  Pilih minimal satu objek di kanvas untuk membuat kontur potong stiker (CutContour).
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#9CA3AF]">Mode Pemotongan</span>
                  <select
                    value={cutMode}
                    onChange={(e) => setCutMode(e.target.value as 'kiss-cut' | 'kiss-and-die')}
                    className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2.5 py-2 text-xs text-white"
                  >
                    <option value="kiss-cut">Kiss-Cut Saja (Spot CutContour)</option>
                    <option value="kiss-and-die">Kiss-Cut + Die-Cut Luar (Sheet/Die)</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#9CA3AF]">Offset Kontur Stiker (mm)</span>
                  <input
                    type="number"
                    min={0}
                    max={25}
                    step={0.5}
                    value={cutOffsetMm}
                    onChange={(e) => setCutOffsetMm(Math.max(0, Number(e.target.value)))}
                    className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2.5 py-2 text-xs text-white font-mono-num"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#9CA3AF]">Tebal Garis CutContour (pt)</span>
                  <input
                    type="number"
                    min={0.25}
                    max={3}
                    step={0.1}
                    value={cutStrokePt}
                    onChange={(e) => setCutStrokePt(Math.max(0.25, Number(e.target.value)))}
                    className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2.5 py-2 text-xs text-white font-mono-num"
                  />
                </label>
                {cutMode === 'kiss-and-die' && (
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#9CA3AF]">Jarak Tambahan Die-Cut Luar (mm)</span>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      step={0.5}
                      value={dieOffsetMm}
                      onChange={(e) => setDieOffsetMm(Math.max(0.5, Number(e.target.value)))}
                      className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2.5 py-2 text-xs text-white font-mono-num"
                    />
                  </label>
                )}
              </div>

              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={cutUnite}
                  onChange={(e) => setCutUnite(e.target.checked)}
                  className="rounded border-[#32353D] bg-[#141518]"
                />
                <span>Gabungkan siluet beberapa objek terpilih menjadi 1 kontur luar utuh</span>
              </label>

              <div className="p-3 rounded-lg bg-[#141518] border border-[#32353D] text-[11px] text-[#9CA3AF] space-y-1">
                <div className="flex items-center gap-2 text-[#F3F4F6] font-medium">
                  <Layers className="w-3.5 h-3.5 text-[#E11D48]" />
                  <span>Layer &amp; Spot Plate Otomatis</span>
                </div>
                <p>
                  Garis ditempatkan pada layer khusus <strong className="text-white">CutContour</strong> memakai Spot Swatch{' '}
                  <strong className="text-[#FB7185]">CutContour (#E11D48)</strong> dengan atribut{' '}
                  <strong className="text-white">Overprint Stroke</strong> sehingga dikenali mesin RIP plotter (Roland/Mimaki/Graphtec) dan PDF/X.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 rounded-md bg-[#25272C] hover:bg-[#32353D] text-xs"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    onApplyCutContour({
                      offsetMm: cutOffsetMm,
                      strokeWidthPt: cutStrokePt,
                      uniteSelected: cutUnite,
                      mode: cutMode,
                      dieOffsetMm,
                    });
                    onClose();
                  }}
                  className="px-4 py-1.5 rounded-md bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-40 text-white text-xs font-medium"
                >
                  Buat CutContour Sekarang
                </button>
              </div>
            </div>
          )}

          {tab === 'nesting' && (
            <div className="space-y-4">
              {!hasSelection && (
                <div className="p-3 rounded-lg bg-[#331E0B]/50 border border-[#FF9A00]/40 text-[#FCD34D]">
                  Pilih minimal satu objek atau grup stiker/label sebelum menjalankan Step-and-Repeat atau Auto-Nesting.
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRepeatSubMode('grid')}
                  className={`p-2.5 rounded-lg border text-left transition-colors ${
                    repeatSubMode === 'grid'
                      ? 'bg-[#2F80ED]/15 border-[#2F80ED] text-white'
                      : 'bg-[#141518] border-[#32353D] text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  <div className="font-medium">Step-and-Repeat Matriks</div>
                  <div className="text-[11px] opacity-80">Susun baris × kolom presisi + stagger label</div>
                </button>
                <button
                  type="button"
                  onClick={() => setRepeatSubMode('nest')}
                  className={`p-2.5 rounded-lg border text-left transition-colors ${
                    repeatSubMode === 'nest'
                      ? 'bg-[#2F80ED]/15 border-[#2F80ED] text-white'
                      : 'bg-[#141518] border-[#32353D] text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  <div className="font-medium">Auto-Nesting Artboard</div>
                  <div className="text-[11px] opacity-80">Penuhi lembar cetak &amp; rotasi hemat bahan</div>
                </button>
              </div>

              {repeatSubMode === 'grid' ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <label className="block space-y-1">
                      <span className="text-[11px] text-[#9CA3AF]">Jumlah Baris</span>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={rows}
                        onChange={(e) => setRows(Math.max(1, Number(e.target.value)))}
                        className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2.5 py-2 text-xs text-white font-mono-num"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-[#9CA3AF]">Jumlah Kolom</span>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={cols}
                        onChange={(e) => setCols(Math.max(1, Number(e.target.value)))}
                        className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2.5 py-2 text-xs text-white font-mono-num"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-[#9CA3AF]">Stagger Baris Ganjil (%)</span>
                      <input
                        type="number"
                        min={-50}
                        max={50}
                        step={5}
                        value={staggerPct}
                        onChange={(e) => setStaggerPct(Number(e.target.value))}
                        className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2.5 py-2 text-xs text-white font-mono-num"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-[#9CA3AF]">Jarak Horizontal (mm)</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        value={gapXMm}
                        onChange={(e) => setGapXMm(Math.max(0, Number(e.target.value)))}
                        className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2.5 py-2 text-xs text-white font-mono-num"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-[#9CA3AF]">Jarak Vertikal (mm)</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        value={gapYMm}
                        onChange={(e) => setGapYMm(Math.max(0, Number(e.target.value)))}
                        className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2.5 py-2 text-xs text-white font-mono-num"
                      />
                    </label>
                  </div>
                  <p className="text-[11px] text-[#9CA3AF]">
                    Total salinan matriks: <strong className="text-white font-mono-num">{rows * cols}</strong> unit pada kanvas.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <label className="block space-y-1">
                      <span className="text-[11px] text-[#9CA3AF]">Margin Tepi (mm)</span>
                      <input
                        type="number"
                        min={0}
                        max={40}
                        step={1}
                        value={nestMarginMm}
                        onChange={(e) => setNestMarginMm(Math.max(0, Number(e.target.value)))}
                        className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2.5 py-2 text-xs text-white font-mono-num"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-[#9CA3AF]">Spasi Potong (mm)</span>
                      <input
                        type="number"
                        min={0}
                        max={40}
                        step={0.5}
                        value={nestSpacingMm}
                        onChange={(e) => setNestSpacingMm(Math.max(0, Number(e.target.value)))}
                        className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2.5 py-2 text-xs text-white font-mono-num"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-[#9CA3AF]">Salinan (0 = Penuhi)</span>
                      <input
                        type="number"
                        min={0}
                        max={250}
                        value={nestCopies}
                        onChange={(e) => setNestCopies(Math.max(0, Number(e.target.value)))}
                        className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2.5 py-2 text-xs text-white font-mono-num"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-[#9CA3AF]">Mode Kemas</span>
                      <select
                        value={nestPackMode}
                        onChange={(e) => setNestPackMode(e.target.value as 'unit' | 'items')}
                        className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2 py-2 text-xs text-white"
                      >
                        <option value="unit">Kesatuan Seleksi</option>
                        <option value="items">Pisah Tiap Objek</option>
                      </select>
                    </label>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={nestRotate90}
                      onChange={(e) => setNestRotate90(e.target.checked)}
                      className="rounded border-[#32353D] bg-[#141518]"
                    />
                    <span>Izinkan rotasi otomatis 90° demi efisiensi area cetak</span>
                  </label>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 rounded-md bg-[#25272C] hover:bg-[#32353D] text-xs"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    if (repeatSubMode === 'grid') {
                      onApplyStepAndRepeat({
                        rows,
                        cols,
                        gapXMm,
                        gapYMm,
                        staggerPct,
                        includeOriginal: true,
                      });
                    } else {
                      onApplyAutoNesting({
                        marginMm: nestMarginMm,
                        spacingMm: nestSpacingMm,
                        copies: nestCopies,
                        allowRotate90: nestRotate90,
                        packMode: nestPackMode,
                      });
                    }
                    onClose();
                  }}
                  className="px-4 py-1.5 rounded-md bg-[#2F80ED] hover:bg-[#2563EB] disabled:opacity-40 text-white text-xs font-medium"
                >
                  {repeatSubMode === 'grid' ? 'Terapkan Step-and-Repeat' : 'Jalankan Auto-Nesting'}
                </button>
              </div>
            </div>
          )}

          {tab === 'dieline' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {DIE_LINE_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectDieTemplate(tpl.id)}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      dieTemplateId === tpl.id
                        ? 'bg-[#10B981]/15 border-[#10B981] text-white'
                        : 'bg-[#141518] border-[#32353D] text-[#D1D5DB] hover:border-[#4B5563]'
                    }`}
                  >
                    <div className="font-medium text-xs">{tpl.name}</div>
                    <div className="text-[11px] text-[#9CA3AF] mt-0.5">{tpl.subtitle}</div>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#9CA3AF]">Lebar (mm)</span>
                  <input
                    type="number"
                    min={20}
                    max={400}
                    value={dlWidthMm}
                    onChange={(e) => setDlWidthMm(Math.max(20, Number(e.target.value)))}
                    className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2 py-1.5 text-xs text-white font-mono-num"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#9CA3AF]">
                    {dieTemplateId === 'hangtag_sticker' ? 'Sudut/Tebal (mm)' : 'Dalam/Sisi (mm)'}
                  </span>
                  <input
                    type="number"
                    min={10}
                    max={300}
                    value={dlDepthMm}
                    onChange={(e) => setDlDepthMm(Math.max(10, Number(e.target.value)))}
                    className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2 py-1.5 text-xs text-white font-mono-num"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#9CA3AF]">Tinggi (mm)</span>
                  <input
                    type="number"
                    min={20}
                    max={400}
                    value={dlHeightMm}
                    onChange={(e) => setDlHeightMm(Math.max(20, Number(e.target.value)))}
                    className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2 py-1.5 text-xs text-white font-mono-num"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#9CA3AF]">Bleed (mm)</span>
                  <input
                    type="number"
                    min={0}
                    max={15}
                    step={0.5}
                    value={dlBleedMm}
                    onChange={(e) => setDlBleedMm(Math.max(0, Number(e.target.value)))}
                    className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2 py-1.5 text-xs text-white font-mono-num"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#9CA3AF]">Tab Lem (mm)</span>
                  <input
                    type="number"
                    min={6}
                    max={30}
                    value={dlGlueMm}
                    onChange={(e) => setDlGlueMm(Math.max(6, Number(e.target.value)))}
                    className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2 py-1.5 text-xs text-white font-mono-num"
                  />
                </label>
              </div>

              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={dlResizeArtboard}
                  onChange={(e) => setDlResizeArtboard(e.target.checked)}
                  className="rounded border-[#32353D] bg-[#141518]"
                />
                <span>Perbesar ukuran artboard otomatis bila jaring kemasan melebihi kanvas</span>
              </label>

              <div className="flex flex-wrap items-center gap-4 p-2.5 rounded-lg bg-[#141518] border border-[#32353D] text-[11px]">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block w-4 h-0.5 bg-[#E11D48]" /> CutContour (Potong Penuh)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block w-4 h-0.5 border-b border-dashed border-[#0EA5E9]" /> Crease (Garis Lipat)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block w-4 h-0.5 border-b border-dotted border-[#10B981]" /> Bleed Area
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 rounded-md bg-[#25272C] hover:bg-[#32353D] text-xs"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onGenerateDieLine(
                      dieTemplateId,
                      {
                        widthMm: dlWidthMm,
                        depthMm: dlDepthMm,
                        heightMm: dlHeightMm,
                        bleedMm: dlBleedMm,
                        glueTabMm: dlGlueMm,
                      },
                      dlResizeArtboard
                    );
                    onClose();
                  }}
                  className="px-4 py-1.5 rounded-md bg-[#10B981] hover:bg-[#059669] text-white text-xs font-medium"
                >
                  Buat Template Die-Line
                </button>
              </div>
            </div>
          )}

          {tab === 'barcode' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'qr', title: 'QR Code (ISO 18004)', sub: 'URL / SKU / Teks UTF-8' },
                    { id: 'code128', title: 'Code 128B', sub: 'Logistik & Nomor Seri' },
                    { id: 'ean13', title: 'EAN-13 Retail', sub: '12/13 Digit Kemasan' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setBcSymbology(item.id);
                      if (item.id === 'ean13') {
                        setBcValue((v) => (/^\d{12,13}$/.test(v.replace(/\D/g, '')) ? v : '8992761142018'));
                        setBcModulePx(1.8);
                      } else if (item.id === 'code128') {
                        setBcModulePx(1.8);
                        if (bcValue.startsWith('http')) setBcValue('VK-PACK-2026-01');
                      } else {
                        setBcModulePx(5);
                      }
                    }}
                    className={`p-2.5 rounded-lg border text-left transition-colors ${
                      bcSymbology === item.id
                        ? 'bg-[#F59E0B]/15 border-[#F59E0B] text-white'
                        : 'bg-[#141518] border-[#32353D] text-[#D1D5DB] hover:border-[#4B5563]'
                    }`}
                  >
                    <div className="font-medium text-xs">{item.title}</div>
                    <div className="text-[10px] text-[#9CA3AF] mt-0.5">{item.sub}</div>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-[11px] text-[#9CA3AF]">
                    {bcSymbology === 'ean13'
                      ? 'Nomor EAN-13 (12 digit otomatis hitung cek digit ke-13)'
                      : bcSymbology === 'code128'
                      ? 'Kode Alfanumerik (ASCII)'
                      : 'Teks / URL / Data QR Code'}
                  </span>
                  <input
                    type="text"
                    value={bcValue}
                    onChange={(e) => setBcValue(e.target.value)}
                    placeholder={bcSymbology === 'ean13' ? '8992761142018' : 'https://vektorai.studio'}
                    className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2.5 py-2 text-xs text-white font-mono-num"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-[#9CA3AF]">
                    {bcSymbology === 'qr' ? 'Ukuran Modul (px)' : 'Lebar Batang Dasar (px)'}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={14}
                    step={0.5}
                    value={bcModulePx}
                    onChange={(e) => setBcModulePx(Math.max(1, Number(e.target.value)))}
                    className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2.5 py-2 text-xs text-white font-mono-num"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                {bcSymbology !== 'qr' && (
                  <>
                    <label className="flex items-center gap-2 text-xs">
                      <span className="text-[#9CA3AF]">Tinggi Batang (px):</span>
                      <input
                        type="number"
                        min={24}
                        max={220}
                        value={bcHeightPx}
                        onChange={(e) => setBcHeightPx(Math.max(24, Number(e.target.value)))}
                        className="w-20 bg-[#141518] border border-[#32353D] rounded-md px-2 py-1 text-xs text-white font-mono-num"
                      />
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={bcIncludeText}
                        onChange={(e) => setBcIncludeText(e.target.checked)}
                        className="rounded border-[#32353D] bg-[#141518]"
                      />
                      <span>Tampilkan angka/teks kode</span>
                    </label>
                  </>
                )}
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={bcIncludeBg}
                    onChange={(e) => setBcIncludeBg(e.target.checked)}
                    className="rounded border-[#32353D] bg-[#141518]"
                  />
                  <span>Sertakan kartu latar putih (Quiet Zone)</span>
                </label>
              </div>

              {bcPreview && (
                <div className="p-4 rounded-lg bg-[#141518] border border-[#32353D] flex flex-col items-center gap-2">
                  <svg
                    width={Math.min(280, Math.max(110, bcPreview.bounds.width))}
                    height={Math.min(130, Math.max(70, bcPreview.bounds.height))}
                    viewBox={`0 0 ${bcPreview.bounds.width} ${bcPreview.bounds.height}`}
                    className="bg-white rounded p-1"
                  >
                    {bcPreview.objects.map((o) => {
                      if (o.type === 'rect') {
                        return (
                          <rect
                            key={o.id}
                            x={o.x}
                            y={o.y}
                            width={o.width}
                            height={o.height}
                            fill={o.fill ?? 'none'}
                          />
                        );
                      }
                      if (o.type === 'path') {
                        return (
                          <path
                            key={o.id}
                            d={pathToSvgD(o)}
                            fill={o.fill ?? '#111827'}
                            fillRule={o.fillRule ?? 'nonzero'}
                          />
                        );
                      }
                      if (o.type === 'text') {
                        return (
                          <text
                            key={o.id}
                            x={o.x}
                            y={o.y}
                            textAnchor="middle"
                            fontSize={o.fontSize}
                            fontFamily={o.fontFamily}
                            fontWeight={o.fontWeight}
                            fill={o.fill ?? '#111827'}
                          >
                            {o.text}
                          </text>
                        );
                      }
                      return null;
                    })}
                  </svg>
                  <div className="text-[11px] text-[#9CA3AF] font-mono-num">
                    Data tervalidasi: <span className="text-white">{bcPreview.normalizedValue}</span>
                    {bcPreview.qrVersion ? ` · QR Versi ${bcPreview.qrVersion} (${bcPreview.qrSize}×${bcPreview.qrSize})` : ''}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 rounded-md bg-[#25272C] hover:bg-[#32353D] text-xs"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={!onGenerateBarcodeQr}
                  onClick={() => {
                    onGenerateBarcodeQr?.({
                      symbology: bcSymbology,
                      value: bcValue,
                      moduleSizePx: bcModulePx,
                      barHeightPx: bcHeightPx,
                      includeText: bcIncludeText,
                      includeQuietBg: bcIncludeBg,
                    });
                    onClose();
                  }}
                  className="px-4 py-1.5 rounded-md bg-[#F59E0B] hover:bg-[#D97706] text-black text-xs font-semibold"
                >
                  Buat Barcode / QR di Kanvas
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// Plugin & Automation Manager Modal
// =========================================================================

interface PluginManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  customPlugins: VektorPluginManifest[];
  onSaveCustomPlugin: (plugin: VektorPluginManifest) => void;
  onDeleteCustomPlugin: (id: string) => void;
  onRunPlugin: (plugin: VektorPluginManifest) => { ok: boolean; notice: string };
}

export const PluginManagerModal: React.FC<PluginManagerModalProps> = ({
  isOpen,
  onClose,
  customPlugins,
  onSaveCustomPlugin,
  onDeleteCustomPlugin,
  onRunPlugin,
}) => {
  const [selectedId, setSelectedId] = useState<string>(BUILTIN_PLUGINS[0].id);
  const [viewMode, setViewMode] = useState<'installed' | 'marketplace'>('installed');
  const [editingNew, setEditingNew] = useState<boolean>(false);
  const [draftName, setDraftName] = useState<string>('Plugin Bingkai Otomatis');
  const [draftDesc, setDraftDesc] = useState<string>('Membuat bingkai pembatas rapi di sekitar objek terpilih.');
  const [draftCode, setDraftCode] = useState<string>(SAMPLE_CUSTOM_PLUGIN_CODE);
  const [statusFeedback, setStatusFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const allPlugins = [...BUILTIN_PLUGINS, ...customPlugins];
  const selectedPlugin =
    allPlugins.find((p) => p.id === selectedId) ??
    MARKETPLACE_PLUGINS.find((p) => p.id === selectedId) ??
    BUILTIN_PLUGINS[0];

  useEffect(() => {
    if (isOpen) setStatusFeedback(null);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCreateNew = () => {
    setViewMode('installed');
    setEditingNew(true);
    setDraftName('Otomasi Kustom Baru');
    setDraftDesc('Skrip otomasi NAYSOFT VECTA API');
    setDraftCode(SAMPLE_CUSTOM_PLUGIN_CODE);
    setStatusFeedback(null);
  };

  const handleSaveAndRunDraft = (runAfter: boolean) => {
    const newManifest: VektorPluginManifest = {
      id: editingNew || selectedPlugin.builtin ? uid('plugin') : selectedPlugin.id,
      name: draftName.trim() || 'Plugin Kustom',
      version: '1.0.0',
      author: 'Pengguna Studio',
      category: 'Kustom',
      builtin: false,
      description: draftDesc.trim() || 'Skrip otomasi NAYSOFT VECTA API',
      code: draftCode,
    };
    onSaveCustomPlugin(newManifest);
    setEditingNew(false);
    setSelectedId(newManifest.id);
    if (runAfter) {
      const res = onRunPlugin(newManifest);
      setStatusFeedback({ ok: res.ok, text: res.notice });
    } else {
      setStatusFeedback({ ok: true, text: `Plugin "${newManifest.name}" disimpan.` });
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Manajer Plugin & Otomasi Vektor"
    >
      <div className="bg-[#1C1D21] border border-[#32353D] rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#32353D] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Code2 className="w-4 h-4 text-[#FF9A00]" />
            <div>
              <h2 className="text-sm font-semibold text-white">
                Plugin API, Otomasi &amp; Katalog Ekstensi
              </h2>
              <p className="text-[11px] text-[#9CA3AF]">
                Jalankan plugin bawaan, pasang ekstensi dari katalog, atau tulis skrip JavaScript (Undo/Redo atomik)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-md text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12">
          {/* Left sidebar list */}
          <div className="md:col-span-5 border-b md:border-b-0 md:border-r border-[#32353D] p-3 overflow-y-auto space-y-2 bg-[#17181C]">
            <div className="grid grid-cols-2 gap-1 bg-[#141518] p-1 rounded-lg border border-[#2A2D34]">
              <button
                type="button"
                onClick={() => setViewMode('installed')}
                className={`py-1 rounded text-[11px] font-medium transition-colors ${
                  viewMode === 'installed' ? 'bg-[#2A2D34] text-white' : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                Terpasang ({allPlugins.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('marketplace');
                  setEditingNew(false);
                }}
                className={`py-1 rounded text-[11px] font-medium transition-colors ${
                  viewMode === 'marketplace' ? 'bg-[#2A2D34] text-white' : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                Katalog ({MARKETPLACE_PLUGINS.length})
              </button>
            </div>

            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                {viewMode === 'installed' ? 'Daftar Plugin Aktif' : 'Katalog Ekstensi Siap Pasang'}
              </span>
              <button
                type="button"
                onClick={handleCreateNew}
                className="px-2 py-1 rounded bg-[#2F80ED]/20 hover:bg-[#2F80ED]/30 text-[#60A5FA] text-[11px] flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Buat Skrip
              </button>
            </div>

            {viewMode === 'marketplace' &&
              MARKETPLACE_PLUGINS.map((ext) => {
                const alreadyInstalled = customPlugins.some(
                  (c) => c.id === ext.id || c.name === ext.name
                );
                return (
                  <div
                    key={ext.id}
                    onClick={() => {
                      setEditingNew(false);
                      setSelectedId(ext.id);
                      setStatusFeedback(null);
                    }}
                    className={`p-2.5 rounded-lg border cursor-pointer transition-colors ${
                      selectedPlugin.id === ext.id
                        ? 'bg-[#25272C] border-[#FF9A00]/70 text-white'
                        : 'bg-[#1C1D21] border-[#32353D] text-[#D1D5DB] hover:border-[#4B5563]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">{ext.name}</div>
                        <div className="text-[10px] text-[#9CA3AF] mt-0.5 line-clamp-2">
                          {ext.description}
                        </div>
                      </div>
                      <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-[#141518] border border-[#32353D] text-[#38BDF8]">
                        {ext.category}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-[10px] text-[#6B7280]">
                        {ext.author} · v{ext.version}
                      </span>
                      <button
                        type="button"
                        disabled={alreadyInstalled}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSaveCustomPlugin({ ...ext, builtin: false });
                          setViewMode('installed');
                          setSelectedId(ext.id);
                          setDraftName(ext.name);
                          setDraftDesc(ext.description);
                          setDraftCode(ext.code);
                          setStatusFeedback({
                            ok: true,
                            text: `Ekstensi "${ext.name}" berhasil dipasang ke daftar plugin.`,
                          });
                        }}
                        className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 disabled:bg-[#25272C] disabled:text-[#6B7280] text-white text-[11px] font-medium"
                      >
                        {alreadyInstalled ? 'Terpasang' : 'Pasang'}
                      </button>
                    </div>
                  </div>
                );
              })}

            {viewMode === 'installed' &&
              allPlugins.map((plg) => {
                const active = !editingNew && selectedPlugin.id === plg.id;
                return (
                  <div
                    key={plg.id}
                    onClick={() => {
                      setEditingNew(false);
                      setSelectedId(plg.id);
                      setDraftName(plg.name);
                      setDraftDesc(plg.description);
                      setDraftCode(plg.code);
                      setStatusFeedback(null);
                    }}
                    className={`p-2.5 rounded-lg border cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#25272C] border-[#FF9A00]/70 text-white'
                        : 'bg-[#1C1D21] border-[#32353D] text-[#D1D5DB] hover:border-[#4B5563]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">{plg.name}</div>
                        <div className="text-[10px] text-[#9CA3AF] mt-0.5 line-clamp-2">
                          {plg.description}
                        </div>
                      </div>
                      <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-[#141518] border border-[#32353D] text-[#FF9A00]">
                        {plg.category}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-[10px] text-[#6B7280]">
                        {plg.builtin ? 'Bawaan Studio' : 'Plugin Kustom'} · v{plg.version}
                      </span>
                      <div className="flex items-center gap-1">
                        {!plg.builtin && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteCustomPlugin(plg.id);
                              setSelectedId(BUILTIN_PLUGINS[0].id);
                            }}
                            title="Hapus plugin kustom"
                            className="p-1 rounded text-[#9CA3AF] hover:text-red-400"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const res = onRunPlugin(plg);
                            setStatusFeedback({ ok: res.ok, text: res.notice });
                          }}
                          className="px-2 py-1 rounded bg-[#2F80ED] hover:bg-[#2563EB] text-white text-[11px] font-medium flex items-center gap-1"
                        >
                          <Play className="w-3 h-3" /> Jalankan
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>

          {/* Right editor / inspector */}
          <div className="md:col-span-7 p-4 overflow-y-auto flex flex-col gap-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#F3F4F6] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#FF9A00]" />
                {editingNew
                  ? 'Editor Plugin Baru'
                  : selectedPlugin.builtin
                  ? `Kode Sumber: ${selectedPlugin.name}`
                  : `Edit Plugin: ${selectedPlugin.name}`}
              </span>
              {!editingNew && selectedPlugin.builtin && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingNew(true);
                    setDraftName(`${selectedPlugin.name} (Salinan)`);
                    setDraftDesc(selectedPlugin.description);
                    setDraftCode(selectedPlugin.code);
                  }}
                  className="text-[11px] text-[#60A5FA] hover:underline"
                >
                  Duplikat ke Kustom
                </button>
              )}
            </div>

            {(editingNew || !selectedPlugin.builtin) ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#9CA3AF]">Nama Plugin</span>
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2.5 py-1.5 text-xs text-white"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#9CA3AF]">Deskripsi Singkat</span>
                  <input
                    type="text"
                    value={draftDesc}
                    onChange={(e) => setDraftDesc(e.target.value)}
                    className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2.5 py-1.5 text-xs text-white"
                  />
                </label>
              </div>
            ) : (
              <p className="text-[11px] text-[#9CA3AF] bg-[#141518] border border-[#32353D] rounded-md px-3 py-2">
                {selectedPlugin.description}
              </p>
            )}

            <label className="flex-1 flex flex-col gap-1 min-h-[210px]">
              <span className="text-[11px] text-[#9CA3AF]">Skrip JavaScript (`api` sandbox)</span>
              <textarea
                value={editingNew || !selectedPlugin.builtin ? draftCode : selectedPlugin.code}
                readOnly={!editingNew && Boolean(selectedPlugin.builtin)}
                onChange={(e) => setDraftCode(e.target.value)}
                spellCheck={false}
                className="flex-1 min-h-[210px] w-full bg-[#111216] border border-[#32353D] rounded-lg p-3 font-mono text-[11px] text-[#E5E7EB] leading-relaxed focus:outline-none focus:border-[#FF9A00]"
              />
            </label>

            <div className="p-2.5 rounded-lg bg-[#141518] border border-[#32353D] text-[10px] text-[#9CA3AF] font-mono">
              API: api.getObjects() · api.getSelectedObjects() · api.addRect() · api.addEllipse() · api.addText() · api.updateObject(id, patch) · api.createCutContour(ids, offsetMm) · api.stepAndRepeat(ids, rows, cols) · api.hexToCmyk(hex) · api.notify(msg)
            </div>

            {statusFeedback && (
              <div
                className={`px-3 py-2 rounded-md border text-[11px] ${
                  statusFeedback.ok
                    ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#6EE7B7]'
                    : 'bg-red-900/30 border-red-700/50 text-red-300'
                }`}
              >
                {statusFeedback.text}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-md bg-[#25272C] hover:bg-[#32353D] text-xs"
              >
                Tutup
              </button>
              {editingNew || !selectedPlugin.builtin ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleSaveAndRunDraft(false)}
                    className="px-3 py-1.5 rounded-md bg-[#25272C] hover:bg-[#32353D] border border-[#3B3F4A] text-white text-xs"
                  >
                    Simpan
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveAndRunDraft(true)}
                    className="px-4 py-1.5 rounded-md bg-[#FF9A00] hover:bg-[#FF5A1F] text-[#1E1E1E] text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5" /> Simpan &amp; Jalankan
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const res = onRunPlugin(selectedPlugin);
                    setStatusFeedback({ ok: res.ok, text: res.notice });
                  }}
                  className="px-4 py-1.5 rounded-md bg-[#2F80ED] hover:bg-[#2563EB] text-white text-xs font-medium flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5" /> Jalankan Plugin
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
