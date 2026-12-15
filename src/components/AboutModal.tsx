import React, { useState } from 'react';
import { Check, Download, Info, Layers, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import {
  BRAND_INFO,
  BrandLogoVariant,
  buildBrandLogoSvg,
  exportBrandLogoIco,
  renderBrandLogoPngBytes,
} from '../vector/brandAssets';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
  appVersion?: string;
}

function triggerBinaryDownload(bytes: Uint8Array | string, filename: string, mime: string) {
  const blob =
    typeof bytes === 'string'
      ? new Blob([bytes], { type: mime })
      : new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
          type: mime,
        });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const AboutModal: React.FC<AboutModalProps> = ({
  isOpen,
  onClose,
  appVersion = BRAND_INFO.version,
}) => {
  const [tab, setTab] = useState<'about' | 'brand'>('about');
  const [logoVariant, setLogoVariant] = useState<BrandLogoVariant>('horizontal-dark');
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  const isLightPreview = logoVariant === 'icon-light' || logoVariant === 'horizontal-light';
  const isHorizontal = logoVariant === 'horizontal-dark' || logoVariant === 'horizontal-light';

  const handleExportSvg = () => {
    const svg = buildBrandLogoSvg(logoVariant);
    triggerBinaryDownload(svg, `naysoft-vecta-${logoVariant}.svg`, 'image/svg+xml;charset=utf-8');
    setExportNotice(`Logo SVG (${logoVariant}) berhasil diunduh.`);
  };

  const handleExportPng = async () => {
    const w = isHorizontal ? 1040 : 512;
    const h = isHorizontal ? 256 : 512;
    const png = await renderBrandLogoPngBytes(logoVariant, w, h);
    triggerBinaryDownload(png, `naysoft-vecta-${logoVariant}.png`, 'image/png');
    setExportNotice(`Logo PNG transparan (${w}×${h}px) berhasil diunduh.`);
  };

  const handleExportIco = async () => {
    const ico = await exportBrandLogoIco(isLightPreview ? 'icon-light' : 'icon-dark');
    triggerBinaryDownload(ico, 'naysoft-vecta-icon.ico', 'image/x-icon');
    setExportNotice('Ikon aplikasi Windows (.ico) multi-ukuran berhasil diunduh.');
  };

  return (
    <div
      className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="About Naysoft Vecta"
      onClick={onClose}
    >
      <div
        className="bg-[#252525] border border-[#454545] rounded-xl w-full max-w-2xl shadow-2xl overflow-hidden text-xs text-[#F2F2F2]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="px-6 py-4 bg-[#1E1E1E] border-b border-[#454545] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandLogo variant="icon" theme="dark" size={36} />
            <div>
              <h2 className="text-base font-bold text-[#F2F2F2] tracking-tight">
                {BRAND_INFO.productName}
              </h2>
              <p className="text-[11px] text-[#A0A0A0]">{BRAND_INFO.category}</p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Tutup About Naysoft Vecta"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#A0A0A0] hover:text-[#F2F2F2] hover:bg-[#323232]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation tabs */}
        <div className="px-6 pt-3 pb-0 bg-[#202020] border-b border-[#454545] flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('about')}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'about'
                ? 'border-[#FF9A00] text-[#FF9A00]'
                : 'border-transparent text-[#A0A0A0] hover:text-[#F2F2F2]'
            }`}
          >
            <Info className="w-3.5 h-3.5" /> About Naysoft Vecta
          </button>
          <button
            type="button"
            onClick={() => setTab('brand')}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'brand'
                ? 'border-[#FF9A00] text-[#FF9A00]'
                : 'border-transparent text-[#A0A0A0] hover:text-[#F2F2F2]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" /> Logo &amp; Ekspor Aset (SVG / PNG / ICO)
          </button>
        </div>

        {tab === 'about' ? (
          <div className="p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#454545]">
              <BrandLogo variant="horizontal" theme="dark" size={44} showTagline />
              <div className="text-left sm:text-right font-mono-num">
                <div className="text-xs font-semibold text-[#FF9A00]">
                  Version: {appVersion}
                </div>
                <div className="text-[11px] text-[#A0A0A0]">Build: {BRAND_INFO.build}</div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-sm font-semibold text-[#F2F2F2]">
                {BRAND_INFO.category}
              </div>
              <p className="text-xs text-[#A0A0A0] leading-relaxed">
                {BRAND_INFO.aboutDescription}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 p-4 rounded-lg bg-[#1E1E1E] border border-[#454545]">
              <div className="flex items-center justify-between">
                <span className="text-[#A0A0A0]">Brand</span>
                <span className="font-semibold text-[#F2F2F2]">{BRAND_INFO.brandName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#A0A0A0]">Product</span>
                <span className="font-semibold text-[#FF9A00]">{BRAND_INFO.productName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#A0A0A0]">Developer</span>
                <span className="font-semibold text-[#F2F2F2]">{BRAND_INFO.developer}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#A0A0A0]">Version / Build</span>
                <span className="font-mono-num text-[#F2F2F2]">
                  {appVersion} · {BRAND_INFO.build}
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-[#454545] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#A0A0A0]">
              <span>{BRAND_INFO.developerCredit}</span>
              <span>{BRAND_INFO.copyright}</span>
            </div>
          </div>
        ) : (
          <div className="p-6 space-y-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'horizontal-dark', label: 'Horizontal Gelap' },
                  { id: 'horizontal-light', label: 'Horizontal Terang' },
                  { id: 'icon-dark', label: 'App Icon Gelap' },
                  { id: 'icon-light', label: 'App Icon Terang' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setLogoVariant(item.id);
                    setExportNotice(null);
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    logoVariant === item.id
                      ? 'bg-[#FF9A00] text-[#1E1E1E] font-semibold'
                      : 'bg-[#323232] text-[#A0A0A0] hover:text-[#F2F2F2]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div
              className={`h-44 rounded-lg border border-[#454545] flex items-center justify-center p-6 ${
                isLightPreview ? 'bg-[#F2F2F2]' : 'bg-[#1E1E1E]'
              }`}
            >
              <BrandLogo
                variant={isHorizontal ? 'horizontal' : 'icon'}
                theme={isLightPreview ? 'light' : 'dark'}
                size={isHorizontal ? 52 : 84}
                showTagline={isHorizontal}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-[11px] text-[#A0A0A0]">
                Simbol geometris orisinal N/V milik {BRAND_INFO.productName} — siap ekspor vektor &amp; ikon desktop.
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportSvg}
                  className="px-3 py-1.5 rounded-md bg-[#323232] hover:bg-[#454545] border border-[#454545] text-[#F2F2F2] font-medium flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 text-[#FF9A00]" /> Export SVG
                </button>
                <button
                  type="button"
                  onClick={() => void handleExportPng()}
                  className="px-3 py-1.5 rounded-md bg-[#323232] hover:bg-[#454545] border border-[#454545] text-[#F2F2F2] font-medium flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 text-[#FF9A00]" /> Export PNG
                </button>
                <button
                  type="button"
                  onClick={() => void handleExportIco()}
                  className="px-3 py-1.5 rounded-md bg-[#FF9A00] hover:bg-[#FF5A1F] text-[#1E1E1E] font-semibold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" /> Export ICO
                </button>
              </div>
            </div>

            {exportNotice && (
              <div className="px-3 py-2 rounded-md bg-[#1E1E1E] border border-[#454545] text-[11px] text-[#F2F2F2] flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-[#FF9A00] shrink-0" />
                <span>{exportNotice}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
