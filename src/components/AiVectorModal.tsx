import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image as ImageIcon, Loader2, Sparkles, Upload, X } from 'lucide-react';
import { parseVectorFile } from '../vector/fileParsers';

interface AiVectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertSvg: (svgCode: string, title: string) => void;
}

const STYLE_PRESETS = [
  'Flat Minimalis',
  'Ikon Geometris',
  'Maskot Esports',
  'Line Art',
  'Isometrik',
] as const;

export const AiVectorModal: React.FC<AiVectorModalProps> = ({
  isOpen,
  onClose,
  onInsertSvg,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AI Vector Studio"
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-[#1C1D21] border border-[#32353D] rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden text-[#F3F4F6]">
        <div className="px-5 py-3.5 border-b border-[#32353D] bg-[#23252B] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#2F80ED]/20 border border-[#2F80ED]/50 flex items-center justify-center text-[#60A5FA]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">AI Vector Studio (Generate SVG)</h2>
              <p className="text-[11px] text-[#9CA3AF]">
                Buat aset vektor path Bezier murni dari deskripsi teks atau gambar referensi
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

        <form onSubmit={handleGenerate} className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-12 gap-5">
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
      </div>
    </div>
  );
};
