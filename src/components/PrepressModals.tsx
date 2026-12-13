import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileCheck2,
  Info,
  Layers,
  Palette,
  Printer,
  Ruler,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_ICC_PROFILES,
  DEFAULT_SWATCHES,
  parseIccProfileBytes,
} from '../vector/colorManagement';
import {
  PRINT_PAPER_PRESETS,
  UNIT_LABELS,
  formatUnitValue,
  getPrintSettings,
  pxToUnit,
  runPreflightCheck,
  unitToPx,
} from '../vector/prepress';
import {
  Artboard,
  DocumentUnit,
  IccProfileInfo,
  PrintSettings,
  RenderingIntent,
  VectorDocument,
} from '../vector/types';

export type PrepressModalTab = 'setup' | 'color' | 'preflight';

interface PrintSetupPreflightModalProps {
  isOpen: boolean;
  initialTab?: PrepressModalTab;
  onClose: () => void;
  doc: VectorDocument;
  onUpdatePrintSettings: (next: PrintSettings) => void;
  onUpdateArtboard: (artboard: Artboard) => void;
  onImportIccProfile: (profile: IccProfileInfo) => void;
  onSelectObjectIds: (ids: string[]) => void;
  onOutlineAllTexts: () => void;
  onConvertOutOfGamutToProfile: () => void;
  onFixCutContourOverprint?: () => void;
  onOpenPrintReadyExport: () => void;
}

export const PrintSetupPreflightModal: React.FC<PrintSetupPreflightModalProps> = ({
  isOpen,
  initialTab = 'setup',
  onClose,
  doc,
  onUpdatePrintSettings,
  onUpdateArtboard,
  onImportIccProfile,
  onSelectObjectIds,
  onOutlineAllTexts,
  onConvertOutOfGamutToProfile,
  onFixCutContourOverprint,
  onOpenPrintReadyExport,
}) => {
  const [tab, setTab] = useState<PrepressModalTab>(initialTab);
  const [iccError, setIccError] = useState<string | null>(null);
  const iccFileRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setIccError(null);
    }
  }, [isOpen, initialTab]);

  const ps = useMemo(() => getPrintSettings(doc), [doc]);
  const allProfiles = useMemo(
    () => [...DEFAULT_ICC_PROFILES, ...(doc.customIccProfiles ?? [])],
    [doc.customIccProfiles]
  );
  const swatches = doc.swatches ?? DEFAULT_SWATCHES;
  const spotSwatches = useMemo(() => swatches.filter((s) => s.type === 'spot'), [swatches]);

  const preflight = useMemo(
    () => runPreflightCheck(doc, doc.customIccProfiles ?? []),
    [doc]
  );

  if (!isOpen) return null;

  const updatePs = (patch: Partial<PrintSettings>) => {
    onUpdatePrintSettings({ ...ps, ...patch });
  };

  const bleedDisplay = Number(pxToUnit(ps.bleedPx, ps.unit).toFixed(2));
  const safeDisplay = Number(pxToUnit(ps.safeMarginPx, ps.unit).toFixed(2));

  return (
    <div
      className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Setup Cetak, Warna ICC & Preflight"
    >
      <div className="bg-[#1C1D21] border border-[#32353D] rounded-xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#32353D] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Printer className="w-4 h-4 text-[#FF9A00]" />
            <div>
              <h2 className="text-sm font-semibold text-white">
                Produksi Cetak, Manajemen Warna ICC &amp; Preflight
              </h2>
              <p className="text-[11px] text-[#9CA3AF]">
                {doc.artboard.name} · {formatUnitValue(doc.artboard.width, ps.unit)} ×{' '}
                {formatUnitValue(doc.artboard.height, ps.unit)} {UNIT_LABELS[ps.unit]}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup dialog setup cetak"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 pt-2.5 border-b border-[#32353D] bg-[#17181C] flex gap-1.5">
          <button
            type="button"
            onClick={() => setTab('setup')}
            className={`px-3 py-2 text-xs font-medium rounded-t-md border-b-2 flex items-center gap-1.5 transition-colors ${
              tab === 'setup'
                ? 'border-[#2F80ED] text-white bg-[#1C1D21]'
                : 'border-transparent text-[#9CA3AF] hover:text-white'
            }`}
          >
            <Ruler className="w-3.5 h-3.5" /> Halaman, Unit &amp; Bleed
          </button>
          <button
            type="button"
            onClick={() => setTab('color')}
            className={`px-3 py-2 text-xs font-medium rounded-t-md border-b-2 flex items-center gap-1.5 transition-colors ${
              tab === 'color'
                ? 'border-[#2F80ED] text-white bg-[#1C1D21]'
                : 'border-transparent text-[#9CA3AF] hover:text-white'
            }`}
          >
            <Palette className="w-3.5 h-3.5" /> Profil ICC &amp; Separasi
          </button>
          <button
            type="button"
            onClick={() => setTab('preflight')}
            className={`px-3 py-2 text-xs font-medium rounded-t-md border-b-2 flex items-center gap-1.5 transition-colors ${
              tab === 'preflight'
                ? 'border-[#2F80ED] text-white bg-[#1C1D21]'
                : 'border-transparent text-[#9CA3AF] hover:text-white'
            }`}
          >
            <FileCheck2 className="w-3.5 h-3.5" /> Preflight Checker
            <span
              className={`ml-1 px-1.5 py-0.5 rounded text-[10px] font-mono-num ${
                preflight.errors > 0
                  ? 'bg-red-500/20 text-red-300'
                  : preflight.warnings > 0
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-emerald-500/20 text-emerald-300'
              }`}
            >
              {preflight.errors + preflight.warnings}
            </span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === 'setup' && (
            <>
              {/* Unit Selection */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-[#23252B] border border-[#32353D] rounded-lg p-3.5 space-y-2">
                  <label htmlFor="prepress-unit" className="block text-xs font-semibold text-white">
                    Satuan Ukuran Dokumen
                  </label>
                  <select
                    id="prepress-unit"
                    aria-label="Satuan Ukuran Dokumen"
                    value={ps.unit}
                    onChange={(e) => updatePs({ unit: e.target.value as DocumentUnit })}
                    className="w-full bg-[#141518] border border-[#32353D] rounded px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="px">Pixel (px)</option>
                    <option value="mm">Milimeter (mm)</option>
                    <option value="cm">Sentimeter (cm)</option>
                    <option value="in">Inci (in)</option>
                    <option value="pt">Point (pt)</option>
                    <option value="pica">Pica (pc)</option>
                  </select>
                  <p className="text-[11px] text-[#9CA3AF]">
                    Penggaris kanvas, Bleed, Safe Area, dan dimensi artboard otomatis dikonversi ke satuan ini.
                  </p>
                </div>

                {/* Bleed & Safe Area */}
                <div className="bg-[#23252B] border border-[#32353D] rounded-lg p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white">Margin Bleed &amp; Safe Area</span>
                    <button
                      type="button"
                      onClick={() =>
                        updatePs({
                          bleedPx: unitToPx(3, 'mm'),
                          safeMarginPx: unitToPx(5, 'mm'),
                          showBleed: true,
                          showSafeArea: true,
                          showCropMarks: true,
                        })
                      }
                      className="px-2 py-0.5 rounded bg-[#2F80ED] hover:bg-[#2563EB] text-[10px] text-white"
                    >
                      Standar Cetak 3mm
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="bleed-val" className="block text-[10px] text-[#9CA3AF] mb-1">
                        Bleed ({UNIT_LABELS[ps.unit]})
                      </label>
                      <input
                        id="bleed-val"
                        aria-label="Ukuran Bleed"
                        type="number"
                        min={0}
                        step={ps.unit === 'px' || ps.unit === 'pt' ? 1 : 0.5}
                        value={bleedDisplay}
                        onChange={(e) =>
                          updatePs({
                            bleedPx: Math.max(0, unitToPx(Number(e.target.value) || 0, ps.unit)),
                          })
                        }
                        className="w-full bg-[#141518] border border-[#32353D] rounded px-2 py-1 text-xs font-mono-num text-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="safe-val" className="block text-[10px] text-[#9CA3AF] mb-1">
                        Safe Area ({UNIT_LABELS[ps.unit]})
                      </label>
                      <input
                        id="safe-val"
                        aria-label="Margin Safe Area"
                        type="number"
                        min={0}
                        step={ps.unit === 'px' || ps.unit === 'pt' ? 1 : 0.5}
                        value={safeDisplay}
                        onChange={(e) =>
                          updatePs({
                            safeMarginPx: Math.max(0, unitToPx(Number(e.target.value) || 0, ps.unit)),
                          })
                        }
                        className="w-full bg-[#141518] border border-[#32353D] rounded px-2 py-1 text-xs font-mono-num text-white"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Marks Toggles */}
              <div className="bg-[#23252B] border border-[#32353D] rounded-lg p-3.5 space-y-2.5">
                <div className="text-xs font-semibold text-white">Tanda Produksi Kanvas &amp; Ekspor</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { key: 'showBleed' as const, label: 'Garis Bleed (Merah)' },
                    { key: 'showSafeArea' as const, label: 'Safe Area (Cyan)' },
                    { key: 'showCropMarks' as const, label: 'Crop Marks (Potong)' },
                    { key: 'showRegistrationMarks' as const, label: 'Registration Marks' },
                    { key: 'showColorBars' as const, label: 'CMYK Color Bars' },
                  ].map((opt) => (
                    <label
                      key={opt.key}
                      className="flex items-center gap-2 bg-[#18191D] border border-[#32353D] rounded px-2.5 py-2 text-[11px] text-[#E5E7EB] cursor-pointer hover:border-[#4B5563]"
                    >
                      <input
                        type="checkbox"
                        checked={ps[opt.key]}
                        onChange={(e) => updatePs({ [opt.key]: e.target.checked })}
                        className="accent-[#2F80ED]"
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Paper & Print Format Presets */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-white">
                  Preset Kertas &amp; Media Cetak (Terapkan ke Artboard Aktif)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {PRINT_PAPER_PRESETS.map((preset) => {
                    const activeMatch =
                      Math.abs(doc.artboard.width - preset.widthPx) <= 2 &&
                      Math.abs(doc.artboard.height - preset.heightPx) <= 2;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          onUpdateArtboard({
                            ...doc.artboard,
                            width: preset.widthPx,
                            height: preset.heightPx,
                          });
                          updatePs({
                            unit: preset.defaultUnit,
                            bleedPx: unitToPx(preset.recommendedBleedMm, 'mm'),
                            showBleed: preset.recommendedBleedMm > 0,
                          });
                        }}
                        className={`p-2.5 rounded-lg border text-left transition-colors ${
                          activeMatch
                            ? 'bg-[#2F80ED]/15 border-[#2F80ED] text-white'
                            : 'bg-[#23252B] border-[#32353D] text-[#D1D5DB] hover:border-[#4B5563]'
                        }`}
                      >
                        <div className="text-[10px] text-[#9CA3AF]">{preset.category}</div>
                        <div className="text-xs font-medium mt-0.5">{preset.name}</div>
                        <div className="text-[10px] font-mono-num text-[#60A5FA] mt-0.5">
                          {preset.widthPx} × {preset.heightPx} px · Bleed {preset.recommendedBleedMm}mm
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {tab === 'color' && (
            <>
              {/* ICC Profile & Rendering Intent */}
              <div className="bg-[#23252B] border border-[#32353D] rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h3 className="text-xs font-semibold text-white">Profil Warna ICC Dokumen</h3>
                    <p className="text-[11px] text-[#9CA3AF]">
                      Konversi sRGB ↔ CIE Lab ↔ CMYK terkalibrasi profil cetak + batas tinta TAC
                    </p>
                  </div>
                  <div>
                    <input
                      ref={iccFileRef}
                      type="file"
                      accept=".icc,.icm"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const buf = new Uint8Array(await file.arrayBuffer());
                          const parsed = parseIccProfileBytes(buf, file.name);
                          onImportIccProfile(parsed);
                          updatePs({ iccProfileId: parsed.id });
                          setIccError(null);
                        } catch (err) {
                          setIccError(
                            err instanceof Error ? err.message : 'Gagal membaca file profil ICC.'
                          );
                        }
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => iccFileRef.current?.click()}
                      className="px-2.5 py-1.5 rounded bg-[#141518] hover:bg-[#2A2D34] border border-[#3B3F4A] text-[11px] text-[#E5E7EB] flex items-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#FF9A00]" /> Impor File .ICC / .ICM
                    </button>
                  </div>
                </div>

                {iccError && (
                  <div className="p-2 rounded bg-red-950/60 border border-red-700/60 text-[11px] text-red-200">
                    {iccError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="icc-profile-select" className="block text-[11px] text-[#9CA3AF] mb-1">
                      Profil Warna Aktif
                    </label>
                    <select
                      id="icc-profile-select"
                      aria-label="Profil Warna ICC"
                      value={ps.iccProfileId}
                      onChange={(e) => updatePs({ iccProfileId: e.target.value })}
                      className="w-full bg-[#141518] border border-[#32353D] rounded px-2.5 py-1.5 text-xs text-white"
                    >
                      {allProfiles.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.colorSpace} · TAC {p.maxInkCoverage}%)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="rendering-intent" className="block text-[11px] text-[#9CA3AF] mb-1">
                      Rendering Intent
                    </label>
                    <select
                      id="rendering-intent"
                      aria-label="Rendering Intent"
                      value={ps.renderingIntent}
                      onChange={(e) => updatePs({ renderingIntent: e.target.value as RenderingIntent })}
                      className="w-full bg-[#141518] border border-[#32353D] rounded px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="relative-colorimetric">Relative Colorimetric (Standar Desain)</option>
                      <option value="perceptual">Perceptual (Ilustrasi / Foto)</option>
                      <option value="saturation">Saturation (Grafis / Logo Tegas)</option>
                      <option value="absolute-colorimetric">Absolute Colorimetric (Simulasi Kertas)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <label className="flex items-center justify-between gap-2 bg-[#18191D] border border-[#32353D] rounded-md px-3 py-2 cursor-pointer">
                    <div>
                      <div className="text-xs font-medium text-white">Soft Proofing (Simulasi Cetak)</div>
                      <div className="text-[10px] text-[#9CA3AF]">
                        Simulasi gamut kertas &amp; tinta CMYK langsung di kanvas
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      aria-label="Aktifkan Soft Proofing"
                      checked={ps.softProofing}
                      onChange={(e) => updatePs({ softProofing: e.target.checked })}
                      className="accent-[#2F80ED] w-4 h-4"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-2 bg-[#18191D] border border-[#32353D] rounded-md px-3 py-2 cursor-pointer">
                    <div>
                      <div className="text-xs font-medium text-white">Overprint Preview</div>
                      <div className="text-[10px] text-[#9CA3AF]">
                        Tampilkan tumpukan tinta overprint secara realistis
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      aria-label="Aktifkan Overprint Preview"
                      checked={ps.overprintPreview}
                      onChange={(e) => updatePs({ overprintPreview: e.target.checked })}
                      className="accent-[#2F80ED] w-4 h-4"
                    />
                  </label>
                </div>
              </div>

              {/* Color Separations Preview */}
              <div className="bg-[#23252B] border border-[#32353D] rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-semibold text-white flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-[#38BDF8]" /> Separations Preview (Pelat CMYK &amp; Spot)
                    </h3>
                    <p className="text-[11px] text-[#9CA3AF]">
                      Isolasi satu atau kombinasi pelat tinta untuk pemeriksaan film sablon / offset
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                    <input
                      type="checkbox"
                      aria-label="Aktifkan Separations Preview"
                      checked={ps.separations.enabled}
                      onChange={(e) =>
                        updatePs({
                          separations: { ...ps.separations, enabled: e.target.checked },
                        })
                      }
                      className="accent-[#2F80ED]"
                    />
                    Aktif
                  </label>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { key: 'c' as const, label: 'Cyan (C)', dot: '#00AEEF' },
                    { key: 'm' as const, label: 'Magenta (M)', dot: '#EC008C' },
                    { key: 'y' as const, label: 'Yellow (Y)', dot: '#FFF200' },
                    { key: 'k' as const, label: 'Black (K)', dot: '#231F20' },
                  ].map((plate) => (
                    <label
                      key={plate.key}
                      className={`flex items-center justify-between px-3 py-2 rounded border text-xs cursor-pointer ${
                        ps.separations[plate.key]
                          ? 'bg-[#18191D] border-[#4B5563] text-white'
                          : 'bg-[#141518] border-[#262830] text-[#6B7280]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-xs border border-white/20"
                          style={{ backgroundColor: plate.dot }}
                        />
                        {plate.label}
                      </span>
                      <input
                        type="checkbox"
                        checked={ps.separations[plate.key]}
                        onChange={(e) =>
                          updatePs({
                            separations: {
                              ...ps.separations,
                              enabled: true,
                              [plate.key]: e.target.checked,
                            },
                          })
                        }
                        className="accent-[#2F80ED]"
                      />
                    </label>
                  ))}
                </div>

                {spotSwatches.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <div className="text-[11px] font-medium text-[#D1D5DB]">Pelat Spot Color</div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {spotSwatches.map((sp) => {
                        const checked = ps.separations.spots[sp.id] ?? true;
                        return (
                          <label
                            key={sp.id}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#18191D] border border-[#32353D] text-[11px] text-[#E5E7EB] cursor-pointer"
                          >
                            <span className="flex items-center gap-1.5 truncate">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/30"
                                style={{ backgroundColor: sp.hex }}
                              />
                              <span className="truncate">{sp.name}</span>
                            </span>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                updatePs({
                                  separations: {
                                    ...ps.separations,
                                    enabled: true,
                                    spots: { ...ps.separations.spots, [sp.id]: e.target.checked },
                                  },
                                })
                              }
                              className="accent-[#2F80ED]"
                            />
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'preflight' && (
            <>
              {/* Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-[#23252B] border border-[#32353D] rounded-lg p-3">
                  <div className="text-[10px] text-[#9CA3AF]">Skor Siap Cetak</div>
                  <div
                    className={`text-xl font-bold font-mono-num mt-0.5 ${
                      preflight.score >= 85
                        ? 'text-emerald-400'
                        : preflight.score >= 60
                        ? 'text-amber-400'
                        : 'text-red-400'
                    }`}
                  >
                    {preflight.score}%
                  </div>
                </div>
                <div className="bg-[#23252B] border border-[#32353D] rounded-lg p-3">
                  <div className="text-[10px] text-[#9CA3AF]">Masalah Kritis</div>
                  <div className="text-xl font-bold font-mono-num text-red-400 mt-0.5">
                    {preflight.errors}
                  </div>
                </div>
                <div className="bg-[#23252B] border border-[#32353D] rounded-lg p-3">
                  <div className="text-[10px] text-[#9CA3AF]">Peringatan</div>
                  <div className="text-xl font-bold font-mono-num text-amber-400 mt-0.5">
                    {preflight.warnings}
                  </div>
                </div>
                <div className="bg-[#23252B] border border-[#32353D] rounded-lg p-3">
                  <div className="text-[10px] text-[#9CA3AF]">TAC Maksimum</div>
                  <div className="text-xl font-bold font-mono-num text-[#60A5FA] mt-0.5">
                    {preflight.maxDetectedInkPct}%
                  </div>
                </div>
              </div>

              {/* Spot Plates Detected */}
              {preflight.spotPlates.length > 0 && (
                <div className="bg-[#23252B] border border-[#32353D] rounded-lg px-3.5 py-2.5 flex items-center flex-wrap gap-2">
                  <span className="text-[11px] font-medium text-[#D1D5DB]">Pelat Spot Terpakai:</span>
                  {preflight.spotPlates.map((sp) => (
                    <span
                      key={sp.id}
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#141518] border border-[#32353D] text-[11px] text-white"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: sp.hex }}
                      />
                      {sp.name}
                    </span>
                  ))}
                </div>
              )}

              {/* Issues List */}
              {preflight.issues.length === 0 ? (
                <div className="bg-emerald-950/30 border border-emerald-700/50 rounded-lg p-5 flex items-center gap-3 text-emerald-200">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
                  <div>
                    <div className="text-sm font-semibold">Dokumen Lulus Preflight Cetak!</div>
                    <p className="text-xs text-emerald-200/80 mt-0.5">
                      Seluruh {preflight.checkedObjects} objek vektor siap diekspor ke PDF atau AI produksi.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {preflight.issues.map((issue) => (
                    <div
                      key={issue.id}
                      className={`rounded-lg border p-3.5 space-y-2 ${
                        issue.severity === 'error'
                          ? 'bg-red-950/25 border-red-700/50'
                          : issue.severity === 'warning'
                          ? 'bg-amber-950/25 border-amber-700/50'
                          : 'bg-[#23252B] border-[#32353D]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          {issue.severity === 'error' ? (
                            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                          ) : issue.severity === 'warning' ? (
                            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                          ) : (
                            <Info className="w-4 h-4 text-[#60A5FA] shrink-0 mt-0.5" />
                          )}
                          <div>
                            <div className="text-xs font-semibold text-white">{issue.title}</div>
                            <p className="text-[11px] text-[#D1D5DB] mt-0.5">{issue.detail}</p>
                            <p className="text-[11px] text-[#9CA3AF] mt-1">
                              <span className="text-white font-medium">Rekomendasi:</span>{' '}
                              {issue.recommendation}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {issue.objectIds.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectObjectIds(issue.objectIds);
                                onClose();
                              }}
                              className="px-2 py-1 rounded bg-[#141518] hover:bg-[#2A2D34] border border-[#32353D] text-[10px] text-[#E5E7EB] flex items-center gap-1"
                            >
                              <Eye className="w-3 h-3" /> Pilih ({issue.objectIds.length})
                            </button>
                          )}
                          {issue.fixAction === 'outlineFonts' && (
                            <button
                              type="button"
                              onClick={onOutlineAllTexts}
                              className="px-2.5 py-1 rounded bg-[#2F80ED] hover:bg-[#2563EB] text-[10px] font-medium text-white"
                            >
                              Outline Semua Teks
                            </button>
                          )}
                          {issue.fixAction === 'apply3mmBleed' && (
                            <button
                              type="button"
                              onClick={() =>
                                updatePs({
                                  bleedPx: unitToPx(3, 'mm'),
                                  showBleed: true,
                                  showCropMarks: true,
                                })
                              }
                              className="px-2.5 py-1 rounded bg-[#2F80ED] hover:bg-[#2563EB] text-[10px] font-medium text-white"
                            >
                              Aktifkan Bleed 3mm
                            </button>
                          )}
                          {issue.fixAction === 'convertGamut' && (
                            <button
                              type="button"
                              onClick={onConvertOutOfGamutToProfile}
                              className="px-2.5 py-1 rounded bg-[#2F80ED] hover:bg-[#2563EB] text-[10px] font-medium text-white"
                            >
                              Sesuaikan Gamut ICC
                            </button>
                          )}
                          {issue.fixAction === 'fixCutContourOverprint' && onFixCutContourOverprint && (
                            <button
                              type="button"
                              onClick={onFixCutContourOverprint}
                              className="px-2.5 py-1 rounded bg-[#E11D48] hover:bg-[#BE123C] text-[10px] font-medium text-white"
                            >
                              Aktifkan Overprint CutContour
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#32353D] bg-[#17181C] flex items-center justify-between gap-3">
          <div className="text-[11px] text-[#9CA3AF]">
            Profil: <span className="text-white">{ps.iccProfileId.toUpperCase()}</span> ·{' '}
            {ps.softProofing ? 'Soft Proof ON' : 'Soft Proof OFF'} ·{' '}
            {ps.separations.enabled ? 'Separasi Aktif' : 'Komposit Penuh'}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded bg-[#25272C] hover:bg-[#32353D] text-xs text-[#E5E7EB]"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPrintReadyExport();
              }}
              className="px-3.5 py-1.5 rounded bg-[#2F80ED] hover:bg-[#2563EB] text-xs font-medium text-white flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" /> Ekspor Siap Cetak...
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
