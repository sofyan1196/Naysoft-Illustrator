import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Pipette, SwatchBook, X } from 'lucide-react';
import {
  DEFAULT_SWATCHES,
  cmykIccToHex,
  hexToCmykIcc,
  hexToHsb,
  hexToRgb255,
  hsbToHex,
  isOutOfGamut,
  normalizeHex,
  rgb255ToHex,
  softProofHex,
} from '../vector/colorManagement';
import { clamp } from '../vector/geometry';
import { ColorSwatch, IccProfileInfo, RenderingIntent } from '../vector/types';

interface ColorPickerModalProps {
  isOpen: boolean;
  target: 'fill' | 'stroke';
  initialColor: string | null;
  iccProfileId?: string;
  renderingIntent?: RenderingIntent;
  customIccProfiles?: IccProfileInfo[];
  swatches?: ColorSwatch[];
  onApply: (hex: string, target: 'fill' | 'stroke') => void;
  onClose: () => void;
}

export const ColorPickerModal: React.FC<ColorPickerModalProps> = ({
  isOpen,
  target,
  initialColor,
  iccProfileId = 'fogra39',
  renderingIntent = 'relative-colorimetric',
  customIccProfiles = [],
  swatches = DEFAULT_SWATCHES,
  onApply,
  onClose,
}) => {
  const baselineHex = useMemo(
    () => normalizeHex(initialColor || (target === 'fill' ? '#FFFFFF' : '#000000')),
    [initialColor, target]
  );

  const [hsb, setHsb] = useState<[number, number, number]>(() => hexToHsb(baselineHex));
  const [hexDraft, setHexDraft] = useState<string>(baselineHex.replace('#', ''));
  const [showSwatches, setShowSwatches] = useState(false);

  const fieldRef = useRef<HTMLDivElement | null>(null);
  const hueRef = useRef<HTMLDivElement | null>(null);
  const draggingFieldRef = useRef(false);
  const draggingHueRef = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    setHsb(hexToHsb(baselineHex));
    setHexDraft(baselineHex.replace('#', ''));
    setShowSwatches(false);
  }, [isOpen, baselineHex]);

  const currentHex = useMemo(() => hsbToHex(hsb[0], hsb[1], hsb[2]), [hsb]);
  const [rVal, gVal, bVal] = useMemo(() => hexToRgb255(currentHex), [currentHex]);
  const [cVal, mVal, yVal, kVal] = useMemo(
    () => hexToCmykIcc(currentHex, iccProfileId, renderingIntent, customIccProfiles),
    [currentHex, iccProfileId, renderingIntent, customIccProfiles]
  );
  const outOfGamut = useMemo(
    () => isOutOfGamut(currentHex, iccProfileId, renderingIntent, customIccProfiles),
    [currentHex, iccProfileId, renderingIntent, customIccProfiles]
  );
  const closestGamutHex = useMemo(
    () => softProofHex(currentHex, iccProfileId, renderingIntent, customIccProfiles),
    [currentHex, iccProfileId, renderingIntent, customIccProfiles]
  );

  const commitHex = (rawHex: string) => {
    const norm = normalizeHex(rawHex);
    setHsb(hexToHsb(norm));
    setHexDraft(norm.replace('#', ''));
  };

  const commitHsb = (h: number, s: number, b: number) => {
    const nextH = ((Math.round(h) % 360) + 360) % 360;
    const nextS = clamp(Math.round(s), 0, 100);
    const nextB = clamp(Math.round(b), 0, 100);
    setHsb([nextH, nextS, nextB]);
    setHexDraft(hsbToHex(nextH, nextS, nextB).replace('#', ''));
  };

  const updateFieldFromPointer = (clientX: number, clientY: number) => {
    const el = fieldRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const s = clamp(((clientX - rect.left) / Math.max(1, rect.width)) * 100, 0, 100);
    const b = clamp((1 - (clientY - rect.top) / Math.max(1, rect.height)) * 100, 0, 100);
    commitHsb(hsb[0], s, b);
  };

  const updateHueFromPointer = (clientY: number) => {
    const el = hueRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const t = clamp((clientY - rect.top) / Math.max(1, rect.height), 0, 1);
    const nextH = Math.round((1 - t) * 359);
    commitHsb(nextH, hsb[1], hsb[2]);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onMove = (e: PointerEvent) => {
      if (draggingFieldRef.current) {
        updateFieldFromPointer(e.clientX, e.clientY);
      } else if (draggingHueRef.current) {
        updateHueFromPointer(e.clientY);
      }
    };
    const onUp = () => {
      draggingFieldRef.current = false;
      draggingHueRef.current = false;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  });

  if (!isOpen) return null;

  const pureHueHex = hsbToHex(hsb[0], 100, 100);

  return (
    <div
      className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Color Picker (Pemilih Warna)"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#252525] border border-[#454545] rounded-xl w-full max-w-[540px] shadow-2xl overflow-hidden text-xs text-[#F2F2F2]">
        <div className="px-4 py-2.5 bg-[#202020] border-b border-[#454545] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Pipette className="w-4 h-4 text-[#FF9A00]" />
            <div>
              <h2 className="text-sm font-semibold text-[#F2F2F2]">
                Color Picker ({target === 'fill' ? 'Fill' : 'Stroke'})
              </h2>
              <p className="text-[10px] text-[#A0A0A0]">
                HSB, RGB, Hex &amp; CMYK ICC · Klik ganda kotak Fill/Stroke
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup Color Picker"
            onClick={onClose}
            className="p-1 rounded text-[#A0A0A0] hover:text-white hover:bg-[#323232]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 flex flex-col sm:flex-row gap-4">
          {/* Left: 2D Saturation/Brightness Spectrum + Vertical Hue Slider */}
          <div className="flex gap-2.5 shrink-0">
            {!showSwatches ? (
              <div
                ref={fieldRef}
                role="slider"
                aria-label="Spektrum Saturasi dan Kecerahan"
                aria-valuetext={`Saturasi ${hsb[1]}%, Kecerahan ${hsb[2]}%`}
                tabIndex={0}
                onPointerDown={(e) => {
                  draggingFieldRef.current = true;
                  updateFieldFromPointer(e.clientX, e.clientY);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight') commitHsb(hsb[0], hsb[1] + 4, hsb[2]);
                  else if (e.key === 'ArrowLeft') commitHsb(hsb[0], hsb[1] - 4, hsb[2]);
                  else if (e.key === 'ArrowUp') commitHsb(hsb[0], hsb[1], hsb[2] + 4);
                  else if (e.key === 'ArrowDown') commitHsb(hsb[0], hsb[1], hsb[2] - 4);
                }}
                className="relative w-[228px] h-[228px] rounded border border-[#454545] cursor-crosshair overflow-hidden select-none"
                style={{ backgroundColor: pureHueHex }}
              >
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{ background: 'linear-gradient(to right, #FFFFFF, rgba(255,255,255,0))' }}
                />
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{ background: 'linear-gradient(to top, #000000, rgba(0,0,0,0))' }}
                />
                <span
                  className="absolute w-3.5 h-3.5 -ml-[7px] -mt-[7px] rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.85)] pointer-events-none"
                  style={{
                    left: `${hsb[1]}%`,
                    top: `${100 - hsb[2]}%`,
                  }}
                />
              </div>
            ) : (
              <div className="w-[228px] h-[228px] rounded border border-[#454545] bg-[#1E1E1E] p-2 overflow-y-auto grid grid-cols-5 gap-1.5 content-start">
                {swatches.map((sw) => (
                  <button
                    key={sw.id}
                    type="button"
                    aria-label={`Swatch ${sw.name}`}
                    title={`${sw.name} (${sw.hex})`}
                    onClick={() => commitHex(sw.hex)}
                    className={`h-8 rounded border transition-transform hover:scale-105 ${
                      normalizeHex(sw.hex) === currentHex
                        ? 'border-[#FF9A00] ring-2 ring-[#FF9A00]/60'
                        : 'border-black/50'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                ))}
              </div>
            )}

            {/* Vertical Hue Strip */}
            <div
              ref={hueRef}
              role="slider"
              aria-label="Penggeser Hue"
              aria-valuemin={0}
              aria-valuemax={359}
              aria-valuenow={hsb[0]}
              tabIndex={0}
              onPointerDown={(e) => {
                draggingHueRef.current = true;
                updateHueFromPointer(e.clientY);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowUp') commitHsb(hsb[0] + 5, hsb[1], hsb[2]);
                else if (e.key === 'ArrowDown') commitHsb(hsb[0] - 5, hsb[1], hsb[2]);
              }}
              className="relative w-6 h-[228px] rounded border border-[#454545] cursor-ns-resize select-none"
              style={{
                background:
                  'linear-gradient(to bottom, #ff0000 0%, #ff00ff 17%, #0000ff 33%, #00ffff 50%, #00ff00 67%, #ffff00 83%, #ff0000 100%)',
              }}
            >
              <span
                className="absolute -left-1 -right-1 h-1.5 -mt-[3px] border border-white bg-black/50 rounded-sm pointer-events-none"
                style={{ top: `${(1 - hsb[0] / 359) * 100}%` }}
              />
            </div>
          </div>

          {/* Right: New/Current Split + Gamut Warning + HSB/RGB/Hex/CMYK Inputs */}
          <div className="flex-1 min-w-0 space-y-2.5">
            <div className="flex items-start gap-2.5">
              {/* Split New / Current Box */}
              <div className="w-16 rounded border border-[#454545] overflow-hidden shrink-0">
                <div className="text-[9px] text-center bg-[#1E1E1E] text-[#A0A0A0] py-0.5">Baru</div>
                <div className="h-7" style={{ backgroundColor: currentHex }} title={`Warna Baru: ${currentHex}`} />
                <button
                  type="button"
                  aria-label="Kembalikan ke Warna Sebelumnya"
                  title={`Klik untuk reset ke warna awal (${baselineHex})`}
                  onClick={() => commitHex(baselineHex)}
                  className="w-full h-7 block border-t border-black/30"
                  style={{ backgroundColor: baselineHex }}
                />
                <div className="text-[9px] text-center bg-[#1E1E1E] text-[#A0A0A0] py-0.5">Awal</div>
              </div>

              {/* Out of Gamut Alert + Swatches Switch */}
              <div className="flex-1 space-y-1.5">
                {outOfGamut && (
                  <button
                    type="button"
                    aria-label="Sesuaikan ke Gamut Cetak CMYK"
                    title="Di luar gamut cetak CMYK — klik untuk koreksi ke warna cetak terdekat"
                    onClick={() => commitHex(closestGamutHex)}
                    className="w-full px-2 py-1 rounded bg-[#2B2B2B] hover:bg-[#323232] border border-[#F59E0B]/50 flex items-center justify-between gap-1.5 text-[10px] text-[#FCD34D]"
                  >
                    <span className="flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      Luar Gamut CMYK
                    </span>
                    <span
                      className="w-4 h-4 rounded-sm border border-black/40 shrink-0"
                      style={{ backgroundColor: closestGamutHex }}
                    />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowSwatches((v) => !v)}
                  className={`w-full px-2 py-1.5 rounded border text-[11px] flex items-center justify-center gap-1.5 transition-colors ${
                    showSwatches
                      ? 'bg-[#2680EB] border-[#2680EB] text-white'
                      : 'bg-[#1E1E1E] hover:bg-[#323232] border-[#454545] text-[#F2F2F2]'
                  }`}
                >
                  <SwatchBook className="w-3.5 h-3.5" />
                  {showSwatches ? 'Spektrum Warna' : 'Color Swatches'}
                </button>
              </div>
            </div>

            {/* HSB & RGB Dual Column */}
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
              <label className="flex items-center justify-between gap-1.5 text-[11px]">
                <span className="text-[#A0A0A0] w-5">H:</span>
                <input
                  aria-label="Color Picker Hue"
                  type="number"
                  min={0}
                  max={359}
                  value={hsb[0]}
                  onChange={(e) => commitHsb(Number(e.target.value) || 0, hsb[1], hsb[2])}
                  className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 font-mono-num text-[11px] text-white"
                />
                <span className="text-[#6B7280] text-[10px]">°</span>
              </label>
              <label className="flex items-center justify-between gap-1.5 text-[11px]">
                <span className="text-[#A0A0A0] w-5">R:</span>
                <input
                  aria-label="Color Picker Red"
                  type="number"
                  min={0}
                  max={255}
                  value={rVal}
                  onChange={(e) => commitHex(rgb255ToHex(Number(e.target.value) || 0, gVal, bVal))}
                  className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 font-mono-num text-[11px] text-white"
                />
              </label>

              <label className="flex items-center justify-between gap-1.5 text-[11px]">
                <span className="text-[#A0A0A0] w-5">S:</span>
                <input
                  aria-label="Color Picker Saturation"
                  type="number"
                  min={0}
                  max={100}
                  value={hsb[1]}
                  onChange={(e) => commitHsb(hsb[0], Number(e.target.value) || 0, hsb[2])}
                  className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 font-mono-num text-[11px] text-white"
                />
                <span className="text-[#6B7280] text-[10px]">%</span>
              </label>
              <label className="flex items-center justify-between gap-1.5 text-[11px]">
                <span className="text-[#A0A0A0] w-5">G:</span>
                <input
                  aria-label="Color Picker Green"
                  type="number"
                  min={0}
                  max={255}
                  value={gVal}
                  onChange={(e) => commitHex(rgb255ToHex(rVal, Number(e.target.value) || 0, bVal))}
                  className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 font-mono-num text-[11px] text-white"
                />
              </label>

              <label className="flex items-center justify-between gap-1.5 text-[11px]">
                <span className="text-[#A0A0A0] w-5">B:</span>
                <input
                  aria-label="Color Picker Brightness"
                  type="number"
                  min={0}
                  max={100}
                  value={hsb[2]}
                  onChange={(e) => commitHsb(hsb[0], hsb[1], Number(e.target.value) || 0)}
                  className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 font-mono-num text-[11px] text-white"
                />
                <span className="text-[#6B7280] text-[10px]">%</span>
              </label>
              <label className="flex items-center justify-between gap-1.5 text-[11px]">
                <span className="text-[#A0A0A0] w-5">B:</span>
                <input
                  aria-label="Color Picker Blue"
                  type="number"
                  min={0}
                  max={255}
                  value={bVal}
                  onChange={(e) => commitHex(rgb255ToHex(rVal, gVal, Number(e.target.value) || 0))}
                  className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 font-mono-num text-[11px] text-white"
                />
              </label>
            </div>

            {/* Hex + CMYK Grid */}
            <div className="pt-1 border-t border-[#32353D] space-y-2">
              <label className="flex items-center gap-2 text-[11px]">
                <span className="text-[#A0A0A0] font-mono">#</span>
                <input
                  aria-label="Color Picker Hex"
                  type="text"
                  maxLength={7}
                  value={hexDraft}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/[^0-9a-fA-F#]/g, '').replace('#', '');
                    setHexDraft(clean.toUpperCase());
                    if (clean.length === 6) {
                      setHsb(hexToHsb(`#${clean}`));
                    }
                  }}
                  onBlur={() => commitHex(hexDraft)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      commitHex(hexDraft);
                    }
                  }}
                  className="flex-1 bg-[#1E1E1E] border border-[#454545] rounded px-2 py-1 font-mono-num text-xs text-white uppercase focus:border-[#2680EB] focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { label: 'C', val: cVal, onSet: (v: number) => commitHex(cmykIccToHex(v, mVal, yVal, kVal, iccProfileId, renderingIntent, customIccProfiles)) },
                  { label: 'M', val: mVal, onSet: (v: number) => commitHex(cmykIccToHex(cVal, v, yVal, kVal, iccProfileId, renderingIntent, customIccProfiles)) },
                  { label: 'Y', val: yVal, onSet: (v: number) => commitHex(cmykIccToHex(cVal, mVal, v, kVal, iccProfileId, renderingIntent, customIccProfiles)) },
                  { label: 'K', val: kVal, onSet: (v: number) => commitHex(cmykIccToHex(cVal, mVal, yVal, v, iccProfileId, renderingIntent, customIccProfiles)) },
                ].map((ch) => (
                  <label key={ch.label} className="block text-[10px]">
                    <span className="block text-[#A0A0A0] mb-0.5">{ch.label}%</span>
                    <input
                      aria-label={`Color Picker ${ch.label}`}
                      type="number"
                      min={0}
                      max={100}
                      value={ch.val}
                      onChange={(e) => ch.onSet(clamp(Number(e.target.value) || 0, 0, 100))}
                      className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 font-mono-num text-[11px] text-white"
                    />
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="px-4 py-2.5 bg-[#202020] border-t border-[#454545] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded bg-[#323232] hover:bg-[#3B3B3B] border border-[#454545] text-[#F2F2F2]"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => onApply(currentHex, target)}
            className="px-4 py-1.5 rounded bg-[#FF9A00] hover:bg-[#FF5A1F] text-[#1E1E1E] font-semibold"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
};
