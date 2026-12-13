import React, { useState } from 'react';
import { Move, RotateCw, Scaling, Sparkles, X } from 'lucide-react';
import type { TransformEachOptions } from '../vector/precisionTools';

interface TransformEachModalProps {
  isOpen: boolean;
  selectedCount: number;
  onClose: () => void;
  onApply: (options: TransformEachOptions) => void;
}

export const TransformEachModal: React.FC<TransformEachModalProps> = ({
  isOpen,
  selectedCount,
  onClose,
  onApply,
}) => {
  const [scaleXPercent, setScaleXPercent] = useState(100);
  const [scaleYPercent, setScaleYPercent] = useState(100);
  const [moveX, setMoveX] = useState(0);
  const [moveY, setMoveY] = useState(0);
  const [rotateDeg, setRotateDeg] = useState(0);
  const [reflectX, setReflectX] = useState(false);
  const [reflectY, setReflectY] = useState(false);
  const [randomize, setRandomize] = useState(false);

  if (!isOpen) return null;

  const buildOptions = (copy: boolean): TransformEachOptions => ({
    scaleXPercent,
    scaleYPercent,
    moveX,
    moveY,
    rotateDeg,
    reflectX,
    reflectY,
    randomize,
    seed: Date.now(),
    copy,
  });

  const handleReset = () => {
    setScaleXPercent(100);
    setScaleYPercent(100);
    setMoveX(0);
    setMoveY(0);
    setRotateDeg(0);
    setReflectX(false);
    setReflectY(false);
    setRandomize(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
      onMouseDown={onClose}
    >
      <div
        className="w-full max-w-md bg-[#1C1D22] border border-[#32353D] rounded-xl shadow-2xl overflow-hidden text-[#F3F4F6]"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#32353D] bg-[#17181C] flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Transform Each</h2>
            <p className="text-[11px] text-[#9CA3AF]">
              Ubah ukuran, geser, dan putar {selectedCount} objek terhadap pusat masing-masing.
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Scale */}
          <div className="p-3 rounded-lg bg-[#23252B] border border-[#32353D] space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#E5E7EB]">
              <Scaling className="w-3.5 h-3.5 text-[#38BDF8]" />
              Skala (Scale %)
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="text-[11px] text-[#9CA3AF] space-y-1">
                <span>Horizontal (%)</span>
                <input
                  type="number"
                  min={5}
                  max={500}
                  value={scaleXPercent}
                  onChange={(e) => setScaleXPercent(Number(e.target.value) || 100)}
                  className="w-full bg-[#141518] border border-[#32353D] rounded px-2.5 py-1.5 text-xs text-white font-mono-num"
                />
              </label>
              <label className="text-[11px] text-[#9CA3AF] space-y-1">
                <span>Vertikal (%)</span>
                <input
                  type="number"
                  min={5}
                  max={500}
                  value={scaleYPercent}
                  onChange={(e) => setScaleYPercent(Number(e.target.value) || 100)}
                  className="w-full bg-[#141518] border border-[#32353D] rounded px-2.5 py-1.5 text-xs text-white font-mono-num"
                />
              </label>
            </div>
          </div>

          {/* Move */}
          <div className="p-3 rounded-lg bg-[#23252B] border border-[#32353D] space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#E5E7EB]">
              <Move className="w-3.5 h-3.5 text-[#38BDF8]" />
              Geser (Move px)
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="text-[11px] text-[#9CA3AF] space-y-1">
                <span>Horizontal (X)</span>
                <input
                  type="number"
                  value={moveX}
                  onChange={(e) => setMoveX(Number(e.target.value) || 0)}
                  className="w-full bg-[#141518] border border-[#32353D] rounded px-2.5 py-1.5 text-xs text-white font-mono-num"
                />
              </label>
              <label className="text-[11px] text-[#9CA3AF] space-y-1">
                <span>Vertikal (Y)</span>
                <input
                  type="number"
                  value={moveY}
                  onChange={(e) => setMoveY(Number(e.target.value) || 0)}
                  className="w-full bg-[#141518] border border-[#32353D] rounded px-2.5 py-1.5 text-xs text-white font-mono-num"
                />
              </label>
            </div>
          </div>

          {/* Rotate & Options */}
          <div className="p-3 rounded-lg bg-[#23252B] border border-[#32353D] space-y-3">
            <div className="flex items-center justify-between gap-3">
              <label className="text-xs font-medium text-[#E5E7EB] flex items-center gap-1.5">
                <RotateCw className="w-3.5 h-3.5 text-[#38BDF8]" />
                Rotasi (Derajat)
              </label>
              <input
                type="number"
                value={rotateDeg}
                onChange={(e) => setRotateDeg(Number(e.target.value) || 0)}
                className="w-24 bg-[#141518] border border-[#32353D] rounded px-2.5 py-1 text-xs text-white font-mono-num text-right"
              />
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#D1D5DB]">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reflectX}
                  onChange={(e) => setReflectX(e.target.checked)}
                  className="accent-[#2F80ED]"
                />
                <span>Balik X</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reflectY}
                  onChange={(e) => setReflectY(e.target.checked)}
                  className="accent-[#2F80ED]"
                />
                <span>Balik Y</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={randomize}
                  onChange={(e) => setRandomize(e.target.checked)}
                  className="accent-[#2F80ED]"
                />
                <span className="flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-400" />
                  Acak Variasi
                </span>
              </label>
            </div>
          </div>
        </div>

        <div className="px-4 py-3 border-t border-[#32353D] bg-[#17181C] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-1.5 rounded-lg bg-[#23252B] hover:bg-[#2F323B] text-xs text-[#9CA3AF] hover:text-white"
          >
            Reset
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onApply(buildOptions(true));
                onClose();
              }}
              className="px-3 py-1.5 rounded-lg bg-[#25272C] hover:bg-[#32353D] border border-[#32353D] text-xs font-medium text-white"
            >
              Salin (Copy)
            </button>
            <button
              type="button"
              onClick={() => {
                onApply(buildOptions(false));
                onClose();
              }}
              className="px-4 py-1.5 rounded-lg bg-[#2F80ED] hover:bg-[#2563EB] text-xs font-medium text-white"
            >
              Terapkan
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
