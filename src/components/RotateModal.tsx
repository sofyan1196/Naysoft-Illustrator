import React, { useEffect, useState } from 'react';
import { Copy, RotateCw, Target, X } from 'lucide-react';
import { round2 } from '../vector/geometry';

interface RotateModalProps {
  isOpen: boolean;
  selectionCount: number;
  defaultCenter: { x: number; y: number } | null;
  customPivot: { x: number; y: number } | null;
  onResetPivot: () => void;
  onPreview: (angleDeg: number | null, pivot: { x: number; y: number } | null) => void;
  onApply: (angleDeg: number, pivot: { x: number; y: number }, copy: boolean) => void;
  onClose: () => void;
}

const ANGLE_PRESETS = [-90, -45, 15, 30, 45, 90, 180];

export const RotateModal: React.FC<RotateModalProps> = ({
  isOpen,
  selectionCount,
  defaultCenter,
  customPivot,
  onResetPivot,
  onPreview,
  onApply,
  onClose,
}) => {
  const [angleInput, setAngleInput] = useState<string>('30');
  const [previewEnabled, setPreviewEnabled] = useState<boolean>(true);

  const activePivot = customPivot ?? defaultCenter;
  const parsedAngle = Number(angleInput);
  const validAngle = Number.isFinite(parsedAngle) ? parsedAngle : 0;

  useEffect(() => {
    if (!isOpen) return;
    if (previewEnabled && activePivot) {
      onPreview(validAngle, activePivot);
    } else {
      onPreview(null, null);
    }
    return () => {
      onPreview(null, null);
    };
  }, [isOpen, previewEnabled, validAngle, activePivot, onPreview]);

  if (!isOpen || !activePivot) return null;

  const handleClose = () => {
    onPreview(null, null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 bg-black/55 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Putar Objek (Rotate)"
    >
      <div className="bg-[#252525] border border-[#454545] rounded-xl w-full max-w-sm shadow-2xl overflow-hidden text-xs text-[#F2F2F2]">
        <div className="px-4 py-3 bg-[#202020] border-b border-[#454545] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <RotateCw className="w-4 h-4 text-[#FF9A00]" />
            <div>
              <h2 className="text-sm font-semibold text-[#F2F2F2]">Rotate (Putar Objek)</h2>
              <p className="text-[11px] text-[#A0A0A0]">
                {selectionCount} objek terpilih · Presisi ala Adobe Illustrator
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup dialog Rotate"
            onClick={handleClose}
            className="p-1 rounded text-[#A0A0A0] hover:text-white hover:bg-[#323232]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="rotate-modal-angle" className="block text-[11px] text-[#A0A0A0] font-medium">
              Sudut Rotasi (Angle °)
            </label>
            <div className="flex items-center gap-2">
              <input
                id="rotate-modal-angle"
                type="number"
                step={1}
                value={angleInput}
                autoFocus
                onChange={(e) => setAngleInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    onApply(validAngle, activePivot, false);
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    handleClose();
                  }
                }}
                className="flex-1 bg-[#1E1E1E] border border-[#454545] rounded px-2.5 py-1.5 text-sm font-mono-num text-[#F2F2F2] focus:border-[#2680EB] focus:outline-none"
              />
              <span className="text-[#A0A0A0] font-mono-num">°</span>
            </div>
            <div className="flex flex-wrap gap-1 pt-1">
              {ANGLE_PRESETS.map((deg) => (
                <button
                  key={deg}
                  type="button"
                  onClick={() => setAngleInput(String(deg))}
                  className={`px-2 py-1 rounded text-[11px] font-mono-num border transition-colors ${
                    validAngle === deg
                      ? 'bg-[#FF9A00] border-[#FF9A00] text-[#1E1E1E] font-semibold'
                      : 'bg-[#1E1E1E] border-[#454545] text-[#F2F2F2] hover:bg-[#323232]'
                  }`}
                >
                  {deg > 0 ? `+${deg}°` : `${deg}°`}
                </button>
              ))}
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-[#1E1E1E] border border-[#454545] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Target className="w-3.5 h-3.5 text-[#2680EB] shrink-0" />
              <div className="truncate">
                <div className="text-[11px] text-[#F2F2F2] font-medium">
                  {customPivot ? 'Pivot Kustom Aktif' : 'Pivot Pusat Seleksi'}
                </div>
                <div className="text-[10px] text-[#A0A0A0] font-mono-num">
                  X: {round2(activePivot.x)} · Y: {round2(activePivot.y)}
                </div>
              </div>
            </div>
            {customPivot && (
              <button
                type="button"
                onClick={onResetPivot}
                className="px-2 py-1 rounded bg-[#2B2B2B] hover:bg-[#323232] border border-[#454545] text-[10px] text-[#F2F2F2] shrink-0"
              >
                Reset Pusat
              </button>
            )}
          </div>

          <label className="flex items-center gap-2 text-[11px] text-[#F2F2F2] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={previewEnabled}
              onChange={(e) => setPreviewEnabled(e.target.checked)}
              className="rounded border-[#454545] accent-[#FF9A00]"
            />
            <span>Pratinjau langsung di kanvas (Preview)</span>
          </label>
        </div>

        <div className="px-4 py-3 bg-[#202020] border-t border-[#454545] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleClose}
            className="px-3 py-1.5 rounded bg-[#323232] hover:bg-[#3B3B3B] border border-[#454545] text-[#F2F2F2]"
          >
            Batal
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onApply(validAngle, activePivot, true)}
              title="Duplikat & putar objek lalu tekan Ctrl+D untuk mengulang pola melingkar"
              className="px-3 py-1.5 rounded bg-[#2B2B2B] hover:bg-[#323232] border border-[#2680EB]/60 text-[#60A5FA] font-medium flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" /> Salin (Copy)
            </button>
            <button
              type="button"
              onClick={() => onApply(validAngle, activePivot, false)}
              className="px-4 py-1.5 rounded bg-[#FF9A00] hover:bg-[#FF5A1F] text-[#1E1E1E] font-semibold"
            >
              OK
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
