import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CircleDot,
  Image as ImageIcon,
  Loader2,
  RotateCcw,
  Sparkles,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { parseVectorFile } from '../vector/fileParsers';
import {
  DEFAULT_SMART_DESIGN_CONFIG,
  SMART_DESIGN_PRESETS,
  SMART_DESIGN_STYLE_LABELS,
  SmartDesignConfig,
  SmartDesignOrnament,
  SmartDesignStyle,
  SmartDesignUnit,
  buildSmartCircularBadgeObjects,
  getSmartDesignDiameterPx,
  parseSmartDesignPrompt,
  renderSmartBadgePreviewSvg,
} from '../vector/smartDesign';

interface AiVectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertSvg: (svgCode: string, title: string) => void;
  onInsertSmartDesign?: (config: SmartDesignConfig) => void;
}

type ModalTab = 'smart-badge' | 'ai-svg';

const STYLE_PRESETS = [
  'Flat Minimalis',
  'Ikon Geometris',
  'Maskot Esports',
  'Line Art',
  'Isometrik',
] as const;

const BADGE_STYLE_ORDER: SmartDesignStyle[] = [
  'doubleCircle',
  'singleCircle',
  'stamp',
  'scallop',
  'arcOnly',
];

const ORNAMENT_OPTIONS: Array<{ id: SmartDesignOrnament; label: string }> = [
  { id: 'star', label: 'Bintang' },
  { id: 'dot', label: 'Titik' },
  { id: 'none', label: 'Polos' },
];

export const AiVectorModal: React.FC<AiVectorModalProps> = ({
  isOpen,
  onClose,
  onInsertSvg,
  onInsertSmartDesign,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState<ModalTab>('smart-badge');

  // Tab 1: Smart Circular Text & Badge state
  const [badgePrompt, setBadgePrompt] = useState<string>(SMART_DESIGN_PRESETS[0].prompt);
  const [badgeConfig, setBadgeConfig] = useState<SmartDesignConfig>({
    ...DEFAULT_SMART_DESIGN_CONFIG,
    ...SMART_DESIGN_PRESETS[0].config,
  });
  const [detectedSummary, setDetectedSummary] = useState<string[]>([]);

  // Tab 2: Gemini SVG Generator state
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState<string>(STYLE_PRESETS[0]);
  const [paletteCount, setPaletteCount] = useState<number>(5);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [svgCode, setSvgCode] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
  }, [isOpen]);

  const badgePreviewSvg = useMemo(
    () => renderSmartBadgePreviewSvg(badgeConfig),
    [badgeConfig]
  );

  const badgePreviewUrl = useMemo(
    () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(badgePreviewSvg)}`,
    [badgePreviewSvg]
  );

  const badgeStats = useMemo(() => {
    const built = buildSmartCircularBadgeObjects(badgeConfig, { x: 0, y: 0 }, 'preview');
    return {
      diameterPx: built.diameterPx,
      objectCount: built.objects.length,
    };
  }, [badgeConfig]);

  const previewUrl = useMemo(() => {
    if (!svgCode) return null;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgCode)}`;
  }, [svgCode]);

  const parsedStats = useMemo(() => {
    if (!svgCode) return null;
    try {
      const bytes = new TextEncoder().encode(svgCode);
      const parsed = parseVectorFile(bytes, 'ai-vector.svg');
      return { objectCount: parsed.objects.length };
    } catch {
      return null;
    }
  }, [svgCode]);

  if (!isOpen) return null;

  const updateBadge = <K extends keyof SmartDesignConfig>(
    key: K,
    value: SmartDesignConfig[K]
  ) => {
    setBadgeConfig((prev) => ({ ...prev, [key]: value }));
  };

  const handleApplyBadgePrompt = () => {
    const { config: parsed, summary } = parseSmartDesignPrompt(badgePrompt);
    setBadgeConfig(parsed);
    setDetectedSummary(summary);
  };

  const handleSelectBadgePreset = (presetId: string) => {
    const preset = SMART_DESIGN_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setBadgePrompt(preset.prompt);
    setBadgeConfig({
      ...DEFAULT_SMART_DESIGN_CONFIG,
      ...preset.config,
    });
    const { summary } = parseSmartDesignPrompt(preset.prompt, preset.config);
    setDetectedSummary(summary);
  };

  const handleResetBadge = () => {
    setBadgePrompt(SMART_DESIGN_PRESETS[0].prompt);
    setBadgeConfig({
      ...DEFAULT_SMART_DESIGN_CONFIG,
      ...SMART_DESIGN_PRESETS[0].config,
    });
    setDetectedSummary([]);
  };

  const handleInsertBadge = () => {
    if (onInsertSmartDesign) {
      onInsertSmartDesign(badgeConfig);
    } else {
      onInsertSvg(badgePreviewSvg, badgeConfig.title || badgeConfig.topText || 'Tulisan Bulat');
    }
    onClose();
  };

  const handlePickReference = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
        setImageName(file.name);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed && !imageDataUrl) {
      setErrorMsg('Isi deskripsi ilustrasi atau unggah gambar referensi terlebih dahulu.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai/vectorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed || 'Vektorisasi objek utama dari gambar referensi secara bersih',
          style,
          colorLimit: paletteCount,
          referenceImageBase64: imageDataUrl ?? undefined,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        svg?: string;
        error?: string;
      };
      if (!res.ok || !payload.svg) {
        throw new Error(
          payload.error ||
            `Gagal menghasilkan vektor AI (HTTP ${res.status}). Pastikan GEMINI_API_KEY aktif di server.`
        );
      }
      setSvgCode(payload.svg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghubungi layanan AI.');
    } finally {
      setLoading(false);
    }
  };

  const handleInsert = () => {
    if (!svgCode) return;
    const shortTitle =
      prompt.trim().slice(0, 32) || (imageName ? `AI_${imageName}` : 'Ilustrasi AI');
    onInsertSvg(svgCode, shortTitle);
    onClose();
  };

  const canInsertBadge = Boolean(
    badgeConfig.topText.trim() ||
      badgeConfig.bottomText.trim() ||
      badgeConfig.centerText.trim() ||
      badgeConfig.centerSubtext.trim()
  );

  const diameterPx = getSmartDesignDiameterPx(badgeConfig);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AI Vector Studio"
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-[#1C1D21] border border-[#32353D] rounded-xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden text-[#F3F4F6]">
        {/* Header */}
        <div className="px-5 py-3 border-b border-[#32353D] bg-[#23252B] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#2F80ED]/20 border border-[#2F80ED]/50 flex items-center justify-center text-[#60A5FA]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">AI Vector Studio</h2>
              <p className="text-[11px] text-[#9CA3AF]">
                Buat tulisan bulat &amp; stempel presisi otomatis dari perintah teks, atau generate SVG dengan AI
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup AI Vector Studio"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-[#32353D]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div
          role="tablist"
          aria-label="Mode AI Vector Studio"
          className="px-5 pt-2.5 border-b border-[#32353D] bg-[#1F2126] flex items-center gap-2 shrink-0"
        >
          <button
            id="tab-smart-badge"
            type="button"
            role="tab"
            aria-selected={activeTab === 'smart-badge'}
            onClick={() => setActiveTab('smart-badge')}
            className={`px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 border-b-2 transition-colors ${
              activeTab === 'smart-badge'
                ? 'border-[#FF9A00] text-white'
                : 'border-transparent text-[#9CA3AF] hover:text-[#E5E7EB]'
            }`}
          >
            <CircleDot className="w-3.5 h-3.5 text-[#FF9A00]" />
            Tulisan Bulat &amp; Badge
          </button>
          <button
            id="tab-ai-svg"
            type="button"
            role="tab"
            aria-selected={activeTab === 'ai-svg'}
            onClick={() => setActiveTab('ai-svg')}
            className={`px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 border-b-2 transition-colors ${
              activeTab === 'ai-svg'
                ? 'border-[#2F80ED] text-white'
                : 'border-transparent text-[#9CA3AF] hover:text-[#E5E7EB]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#60A5FA]" />
            Generate SVG (AI)
          </button>
        </div>

        {activeTab === 'smart-badge' ? (
          <div
            role="tabpanel"
            aria-labelledby="tab-smart-badge"
            className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-12 gap-4"
          >
            {/* Left controls */}
            <div className="md:col-span-6 space-y-2.5">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="smart-badge-prompt"
                    className="text-[11px] font-medium text-[#D1D5DB]"
                  >
                    Ketik Perintah (Otomatis &amp; Tanpa API Key)
                  </label>
                  <button
                    type="button"
                    onClick={handleResetBadge}
                    className="text-[10px] text-[#9CA3AF] hover:text-white flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset
                  </button>
                </div>
                <textarea
                  id="smart-badge-prompt"
                  rows={3}
                  value={badgePrompt}
                  onChange={(e) => setBadgePrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                      e.preventDefault();
                      handleApplyBadgePrompt();
                    }
                  }}
                  placeholder="Contoh: Stempel bulat ukuran 5 cm teks atas 'TOKO ROTI MAKMUR', bawah 'JAKARTA', tengah 'LUNAS', warna merah marun"
                  className="w-full bg-[#141518] border border-[#32353D] rounded-lg px-3 py-2 text-xs text-white placeholder-[#6B7280] focus:border-[#FF9A00] focus:outline-none resize-none"
                />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1">
                    {SMART_DESIGN_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectBadgePreset(preset.id)}
                        className="px-2 py-1 rounded text-[10px] bg-[#23252B] border border-[#32353D] text-[#D1D5DB] hover:border-[#FF9A00]/60 hover:text-white transition-colors"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyBadgePrompt}
                    className="px-3 py-1.5 rounded-md bg-[#2F80ED] hover:bg-[#2563EB] text-[11px] font-semibold text-white flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    <Wand2 className="w-3.5 h-3.5" /> Terapkan Perintah
                  </button>
                </div>
              </div>

              {/* Parsed Detection Feedback */}
              {detectedSummary.length > 0 && (
                <div className="px-2.5 py-2 rounded-lg bg-[#141518] border border-[#2F80ED]/35 text-[10px] text-[#BFDBFE] flex flex-wrap gap-x-3 gap-y-1">
                  <span className="font-semibold text-[#60A5FA]">Terbaca:</span>
                  {detectedSummary.map((item, i) => (
                    <span key={i}>{item}</span>
                  ))}
                </div>
              )}

              {/* Text Fields */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="badge-top-text" className="block text-[10px] text-[#9CA3AF] mb-1">
                    Teks Atas (Melingkar)
                  </label>
                  <input
                    id="badge-top-text"
                    type="text"
                    value={badgeConfig.topText}
                    onChange={(e) => updateBadge('topText', e.target.value)}
                    placeholder="KOPI NUSANTARA"
                    className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2.5 py-1.5 text-xs text-white focus:border-[#FF9A00] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="badge-bottom-text" className="block text-[10px] text-[#9CA3AF] mb-1">
                    Teks Bawah (Melingkar)
                  </label>
                  <input
                    id="badge-bottom-text"
                    type="text"
                    value={badgeConfig.bottomText}
                    onChange={(e) => updateBadge('bottomText', e.target.value)}
                    placeholder="EST. 2026"
                    className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2.5 py-1.5 text-xs text-white focus:border-[#FF9A00] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="badge-center-text" className="block text-[10px] text-[#9CA3AF] mb-1">
                    Teks Tengah / Inisial
                  </label>
                  <input
                    id="badge-center-text"
                    type="text"
                    value={badgeConfig.centerText}
                    onChange={(e) => updateBadge('centerText', e.target.value)}
                    placeholder="KN"
                    className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2.5 py-1.5 text-xs text-white focus:border-[#FF9A00] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="badge-center-sub" className="block text-[10px] text-[#9CA3AF] mb-1">
                    Subteks Tengah
                  </label>
                  <input
                    id="badge-center-sub"
                    type="text"
                    value={badgeConfig.centerSubtext}
                    onChange={(e) => updateBadge('centerSubtext', e.target.value)}
                    placeholder="ROASTERY"
                    className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2.5 py-1.5 text-xs text-white focus:border-[#FF9A00] focus:outline-none"
                  />
                </div>
              </div>

              {/* Frame Style */}
              <div>
                <span className="block text-[10px] text-[#9CA3AF] mb-1">Gaya Bingkai</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {BADGE_STYLE_ORDER.map((s) => {
                    const active = badgeConfig.style === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => updateBadge('style', s)}
                        className={`px-2 py-1.5 rounded-md text-[10px] border transition-colors ${
                          active
                            ? 'bg-[#FF9A00]/20 border-[#FF9A00] text-white font-medium'
                            : 'bg-[#23252B] border-[#32353D] text-[#D1D5DB] hover:bg-[#2A2D34]'
                        }`}
                      >
                        {SMART_DESIGN_STYLE_LABELS[s]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Size, Unit, Ornament */}
              <div className="grid grid-cols-12 gap-2.5 items-end">
                <div className="col-span-4">
                  <label htmlFor="badge-diameter" className="block text-[10px] text-[#9CA3AF] mb-1">
                    Diameter ({diameterPx} px)
                  </label>
                  <input
                    id="badge-diameter"
                    type="number"
                    min={badgeConfig.unit === 'px' ? 90 : badgeConfig.unit === 'cm' ? 2 : 20}
                    max={badgeConfig.unit === 'px' ? 1200 : badgeConfig.unit === 'cm' ? 40 : 400}
                    step={badgeConfig.unit === 'cm' ? 0.5 : 1}
                    value={badgeConfig.diameter}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val) && val > 0) {
                        updateBadge('diameter', val);
                      }
                    }}
                    className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2 py-1.5 text-xs text-white font-mono-num focus:border-[#FF9A00] focus:outline-none"
                  />
                </div>
                <div className="col-span-3">
                  <label htmlFor="badge-unit" className="block text-[10px] text-[#9CA3AF] mb-1">
                    Satuan
                  </label>
                  <select
                    id="badge-unit"
                    value={badgeConfig.unit}
                    onChange={(e) => {
                      const nextUnit = e.target.value as SmartDesignUnit;
                      const px = getSmartDesignDiameterPx(badgeConfig);
                      const converted =
                        nextUnit === 'cm'
                          ? Math.max(2, Math.round((px / 28.3465) * 10) / 10)
                          : nextUnit === 'mm'
                          ? Math.max(20, Math.round(px / 2.83465))
                          : px;
                      setBadgeConfig((prev) => ({ ...prev, unit: nextUnit, diameter: converted }));
                    }}
                    className="w-full bg-[#141518] border border-[#32353D] rounded-md px-2 py-1.5 text-xs text-white focus:border-[#FF9A00] focus:outline-none"
                  >
                    <option value="px">px</option>
                    <option value="cm">cm</option>
                    <option value="mm">mm</option>
                  </select>
                </div>
                <div className="col-span-5">
                  <span className="block text-[10px] text-[#9CA3AF] mb-1">Ornamen Kiri/Kanan</span>
                  <div className="grid grid-cols-3 gap-1">
                    {ORNAMENT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateBadge('ornament', opt.id)}
                        className={`py-1.5 rounded text-[10px] border transition-colors ${
                          badgeConfig.ornament === opt.id
                            ? 'bg-[#2F80ED]/20 border-[#2F80ED] text-white font-medium'
                            : 'bg-[#23252B] border-[#32353D] text-[#D1D5DB] hover:bg-[#2A2D34]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Colors */}
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label htmlFor="badge-primary-color" className="block text-[10px] text-[#9CA3AF] mb-1">
                    Warna Utama
                  </label>
                  <div className="flex items-center gap-1.5 bg-[#141518] border border-[#32353D] rounded-md px-2 py-1">
                    <input
                      id="badge-primary-color"
                      type="color"
                      value={badgeConfig.primaryColor}
                      onChange={(e) => updateBadge('primaryColor', e.target.value)}
                      className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                    />
                    <span className="text-[10px] font-mono-num text-[#E5E7EB]">
                      {badgeConfig.primaryColor.toUpperCase()}
                    </span>
                  </div>
                </div>
                <div>
                  <label htmlFor="badge-accent-color" className="block text-[10px] text-[#9CA3AF] mb-1">
                    Warna Aksen
                  </label>
                  <div className="flex items-center gap-1.5 bg-[#141518] border border-[#32353D] rounded-md px-2 py-1">
                    <input
                      id="badge-accent-color"
                      type="color"
                      value={badgeConfig.accentColor}
                      onChange={(e) => updateBadge('accentColor', e.target.value)}
                      className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                    />
                    <span className="text-[10px] font-mono-num text-[#E5E7EB]">
                      {badgeConfig.accentColor.toUpperCase()}
                    </span>
                  </div>
                </div>
                <div>
                  <span className="block text-[10px] text-[#9CA3AF] mb-1">Latar Belakang</span>
                  <div className="flex items-center gap-1 bg-[#141518] border border-[#32353D] rounded-md px-1.5 py-1">
                    <input
                      aria-label="Warna Latar Badge"
                      type="color"
                      value={badgeConfig.bgFill ?? '#FFFFFF'}
                      onChange={(e) => updateBadge('bgFill', e.target.value)}
                      className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateBadge('bgFill', badgeConfig.bgFill ? null : '#FBF6EF')
                      }
                      className="flex-1 text-[10px] text-[#D1D5DB] hover:text-white truncate"
                    >
                      {badgeConfig.bgFill ? 'Isi' : 'Transparan'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Typography & Stroke Sliders */}
              <div className="grid grid-cols-3 gap-2.5 pt-0.5">
                <div>
                  <div className="flex justify-between text-[10px] text-[#9CA3AF] mb-0.5">
                    <span>Garis</span>
                    <span className="font-mono-num text-[#E5E7EB]">{badgeConfig.strokeWidth}px</span>
                  </div>
                  <input
                    aria-label="Ketebalan Garis Bingkai"
                    type="range"
                    min={1}
                    max={12}
                    step={0.5}
                    value={badgeConfig.strokeWidth}
                    onChange={(e) => updateBadge('strokeWidth', Number(e.target.value))}
                    className="w-full accent-[#FF9A00]"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[10px] text-[#9CA3AF] mb-0.5">
                    <span>Huruf</span>
                    <span className="font-mono-num text-[#E5E7EB]">{badgeConfig.fontSize}px</span>
                  </div>
                  <input
                    aria-label="Ukuran Huruf Melingkar"
                    type="range"
                    min={8}
                    max={44}
                    step={1}
                    value={badgeConfig.fontSize}
                    onChange={(e) => updateBadge('fontSize', Number(e.target.value))}
                    className="w-full accent-[#FF9A00]"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[10px] text-[#9CA3AF] mb-0.5">
                    <span>Spasi</span>
                    <span className="font-mono-num text-[#E5E7EB]">{badgeConfig.letterSpacing}</span>
                  </div>
                  <input
                    aria-label="Jarak Antar Huruf"
                    type="range"
                    min={0}
                    max={12}
                    step={0.5}
                    value={badgeConfig.letterSpacing}
                    onChange={(e) => updateBadge('letterSpacing', Number(e.target.value))}
                    className="w-full accent-[#FF9A00]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-[#D1D5DB] pt-0.5">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={badgeConfig.uppercase}
                    onChange={(e) => updateBadge('uppercase', e.target.checked)}
                    className="accent-[#FF9A00]"
                  />
                  Kapital otomatis
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={badgeConfig.flipBottomReadable}
                    onChange={(e) => updateBadge('flipBottomReadable', e.target.checked)}
                    className="accent-[#FF9A00]"
                  />
                  Teks bawah mudah dibaca
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={badgeConfig.autoFitText}
                    onChange={(e) => updateBadge('autoFitText', e.target.checked)}
                    className="accent-[#FF9A00]"
                  />
                  Pas-kan otomatis
                </label>
              </div>
            </div>

            {/* Right live preview */}
            <div className="md:col-span-6 flex flex-col gap-2.5">
              <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
                <span className="flex items-center gap-1.5">
                  <CircleDot className="w-3.5 h-3.5 text-[#FF9A00]" /> Pratinjau Presisi Langsung
                </span>
                <span className="font-mono-num text-[#60A5FA]">
                  Ø {badgeStats.diameterPx} px · {badgeStats.objectCount} elemen vektor
                </span>
              </div>

              <div
                className="flex-1 min-h-[280px] rounded-xl border border-[#32353D] flex items-center justify-center p-4 overflow-hidden bg-white"
                style={{
                  backgroundImage:
                    'linear-gradient(45deg, #f3f4f6 25%, transparent 25%), linear-gradient(-45deg, #f3f4f6 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f3f4f6 75%), linear-gradient(-45deg, transparent 75%, #f3f4f6 75%)',
                  backgroundSize: '20px 20px',
                  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                }}
              >
                <img
                  src={badgePreviewUrl}
                  alt="Pratinjau Tulisan Bulat Presisi"
                  className="w-[300px] h-[300px] max-w-full max-h-[300px] object-contain"
                />
              </div>

              <p className="text-[11px] text-[#9CA3AF] leading-relaxed">
                Hasil disisipkan sebagai <strong className="text-[#E5E7EB]">grup objek vektor asli</strong> (lingkaran &amp; teks melingkar tetap bisa diedit teks, warna, maupun ukurannya di kanvas dan siap ekspor .AI / .SVG / .PDF).
              </p>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg text-xs text-[#D1D5DB] hover:bg-[#32353D]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={!canInsertBadge}
                  onClick={handleInsertBadge}
                  className="px-4 py-2 rounded-lg bg-[#FF9A00] hover:bg-[#F59E0B] disabled:opacity-40 text-xs font-semibold text-[#111827] transition-colors"
                >
                  Sisipkan ke Kanvas
                </button>
              </div>
            </div>
          </div>
        ) : (
          <form
            role="tabpanel"
            aria-labelledby="tab-ai-svg"
            onSubmit={handleGenerate}
            className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-12 gap-5"
          >
            <div className="md:col-span-6 space-y-4">
              <div>
                <label htmlFor="ai-vector-prompt" className="block text-[11px] font-medium text-[#D1D5DB] mb-1.5">
                  Deskripsi Ilustrasi / Ikon
                </label>
                <textarea
                  id="ai-vector-prompt"
                  rows={4}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Contoh: Logo kedai kopi minimalis dengan cangkir geometris, biji kopi, dan uap melengkung..."
                  className="w-full bg-[#141518] border border-[#32353D] rounded-lg px-3 py-2 text-xs text-white placeholder-[#6B7280] focus:border-[#2F80ED] focus:outline-none resize-none"
                />
              </div>

              <div>
                <span className="block text-[11px] font-medium text-[#D1D5DB] mb-1.5">
                  Gaya Visual
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {STYLE_PRESETS.map((preset) => {
                    const active = style === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setStyle(preset)}
                        className={`px-2.5 py-1 rounded-md text-[11px] border transition-colors ${
                          active
                            ? 'bg-[#2F80ED]/20 border-[#2F80ED] text-white font-medium'
                            : 'bg-[#23252B] border-[#32353D] text-[#D1D5DB] hover:bg-[#2A2D34]'
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-[#D1D5DB]">Jumlah Warna Palet</span>
                  <span className="font-mono-num text-[#60A5FA]">{paletteCount} warna</span>
                </div>
                <input
                  aria-label="Jumlah Warna Palet AI"
                  type="range"
                  min={2}
                  max={12}
                  value={paletteCount}
                  onChange={(e) => setPaletteCount(Number(e.target.value))}
                  className="w-full accent-[#2F80ED]"
                />
              </div>

              <div>
                <span className="block text-[11px] font-medium text-[#D1D5DB] mb-1.5">
                  Referensi Gambar (Opsional)
                </span>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handlePickReference}
                />
                {imageDataUrl ? (
                  <div className="p-2 rounded-lg bg-[#141518] border border-[#32353D] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src={imageDataUrl}
                        alt="Referensi"
                        className="w-10 h-10 rounded object-cover border border-[#32353D] shrink-0"
                      />
                      <span className="text-[11px] text-[#E5E7EB] truncate">{imageName || 'Referensi.png'}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setImageDataUrl(null);
                        setImageName('');
                      }}
                      className="px-2 py-1 rounded bg-[#25272C] hover:bg-red-600/80 text-[10px] text-[#D1D5DB] hover:text-white shrink-0"
                    >
                      Hapus
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="w-full py-2 px-3 rounded-lg bg-[#23252B] hover:bg-[#2A2D34] border border-dashed border-[#3E424D] text-xs text-[#D1D5DB] flex items-center justify-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#60A5FA]" /> Unggah Gambar Referensi...
                  </button>
                )}
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-950/60 border border-red-700/70 text-xs text-red-200 leading-relaxed"
                >
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-[#2F80ED] hover:bg-[#2563EB] disabled:opacity-60 text-xs font-semibold text-white flex items-center justify-center gap-2 transition-colors"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Menghasilkan Vektor...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" /> Generate Vektor (AI)
                  </>
                )}
              </button>
            </div>

            <div className="md:col-span-6 flex flex-col gap-3">
              <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
                <span className="flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-[#FF9A00]" /> Pratinjau Vektor Langsung
                </span>
                {parsedStats && (
                  <span className="font-mono-num text-[#60A5FA]">
                    {parsedStats.objectCount} objek SVG
                  </span>
                )}
              </div>

              <div className="flex-1 min-h-[260px] rounded-xl bg-white border border-[#32353D] flex items-center justify-center p-4 overflow-hidden">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Hasil SVG AI"
                    className="max-w-full max-h-64 object-contain"
                  />
                ) : (
                  <div className="text-center text-xs text-slate-500 max-w-[220px] space-y-1.5">
                    <Sparkles className="w-6 h-6 mx-auto text-slate-400" />
                    <p>Hasil SVG siap-edit akan muncul di sini setelah Anda menekan Generate.</p>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg text-xs text-[#D1D5DB] hover:bg-[#32353D]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={!svgCode}
                  onClick={handleInsert}
                  className="px-4 py-2 rounded-lg bg-[#FF9A00] hover:bg-[#F59E0B] disabled:opacity-40 text-xs font-semibold text-[#111827] transition-colors"
                >
                  Sisipkan ke Kanvas
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
