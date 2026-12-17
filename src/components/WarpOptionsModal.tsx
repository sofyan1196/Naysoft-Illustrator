import React, { useEffect, useRef, useState } from 'react';
import { GripHorizontal, RotateCcw, Sparkles, X } from 'lucide-react';
import { WARP_PRESETS } from '../vector/distortion';
import { WarpPresetId } from '../vector/types';

export interface WarpDialogValues {
  preset: WarpPresetId;
  orientation: 'horizontal' | 'vertical';
  bend: number;
  hDistort: number;
  vDistort: number;
}

interface WarpOptionsModalProps {
  isOpen: boolean;
  initialValues?: Partial<WarpDialogValues>;
  selectionCount: number;
  hasTextSelection: boolean;
  onPreview: (values: WarpDialogValues | null) => void;
  onApply: (values: WarpDialogValues) => void;
  onClose: () => void;
}

const WARP_MINI_ICON_PATH: Record<WarpPresetId, string> = {
  arc: 'M3 12 Q12 4 21 12 L21 18 Q12 10 3 18 Z',
  arcLower: 'M3 7 L21 7 L21 17 Q12 11 3 17 Z',
  arcUpper: 'M3 11 Q12 4 21 11 L21 17 L3 17 Z',
  arch: 'M3 12 Q12 5 21 12 L21 18 Q12 11 3 18 Z',
  bulge: 'M3 8 Q12 4 21 8 L21 16 Q12 20 3 16 Z',
  shellLower: 'M3 7 L21 7 Q22 18 12 18 Q2 18 3 7 Z',
  shellUpper: 'M3 17 Q2 6 12 6 Q22 6 21 17 Z',
  flag: 'M3 9 Q7.5 4 12 9 T21 9 L21 16 Q16.5 21 12 16 T3 16 Z',
  wave: 'M3 9 Q6 5 9 9 T15 9 T21 9 L21 16 Q18 20 15 16 T9 16 T3 16 Z',
  fish: 'M3 7 Q12 13 21 10 L21 14 Q12 11 3 17 Z',
  rise: 'M3 12 L21 6 L21 13 L3 19 Z',
  fisheye: 'M4 8 Q12 3 20 8 Q23 12 20 16 Q12 21 4 16 Q1 12 4 8 Z',
  inflate: 'M4 7 Q12 3 20 7 L20 17 Q12 21 4 17 Z',
  squeeze: 'M3 6 Q12 11 21 6 L21 18 Q12 13 3 18 Z',
  twist: 'M4 7 Q14 5 18 12 Q10 19 6 17 Q10 11 4 7 Z',
};

export const WarpOptionsModal: React.FC<WarpOptionsModalProps> = ({
  isOpen,
  initialValues,
  selectionCount,
  hasTextSelection,
  onPreview,
  onApply,
  onClose,
}) => {
  const [preset, setPreset] = useState<WarpPresetId>(initialValues?.preset ?? 'arc');
  const [orientation, setOrientation] = useState<'horizontal' | 'vertical'>(
    initialValues?.orientation ?? 'horizontal'
  );
  const [bend, setBend] = useState<number>(initialValues?.bend ?? 50);
  const [hDistort, setHDistort] = useState<number>(initialValues?.hDistort ?? 0);
  const [vDistort, setVDistort] = useState<number>(initialValues?.vDistort ?? 0);
  const [previewEnabled, setPreviewEnabled] = useState<boolean>(true);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dialogRef = useRef<HTMLFormElement | null>(null);
  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    minDx: number;
    maxDx: number;
    minDy: number;
    maxDy: number;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setPreset(initialValues?.preset ?? 'arc');
    setOrientation(initialValues?.orientation ?? 'horizontal');
    setBend(initialValues?.bend ?? 50);
    setHDistort(initialValues?.hDistort ?? 0);
    setVDistort(initialValues?.vDistort ?? 0);
    setPreviewEnabled(true);
    setOffset({ x: 0, y: 0 });
    setIsDragging(false);
  }, [
    isOpen,
    initialValues?.preset,
    initialValues?.orientation,
    initialValues?.bend,
    initialValues?.hDistort,
    initialValues?.vDistort,
  ]);

  useEffect(() => {
    if (!isDragging) return;
    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag) return;
      const rawDx = e.clientX - drag.startX;
      const rawDy = e.clientY - drag.startY;
      const clampedDx = Math.min(drag.maxDx, Math.max(drag.minDx, rawDx));
      const clampedDy = Math.min(drag.maxDy, Math.max(drag.minDy, rawDy));
      setOffset({
        x: drag.origX + clampedDx,
        y: drag.origY + clampedDy,
      });
    };
    const stopDragging = () => {
      setIsDragging(false);
      dragStateRef.current = null;
    };
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', stopDragging);
    window.addEventListener('pointercancel', stopDragging);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', stopDragging);
      window.removeEventListener('pointercancel', stopDragging);
    };
  }, [isDragging]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onPreview(null);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, onPreview]);

  useEffect(() => {
    if (!isOpen) return;
    if (previewEnabled) {
      onPreview({ preset, orientation, bend, hDistort, vDistort });
    } else {
      onPreview(null);
    }
    return () => {
      onPreview(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, previewEnabled, preset, orientation, bend, hDistort, vDistort]);

  if (!isOpen) return null;

  const handleClose = () => {
    onPreview(null);
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onApply({ preset, orientation, bend, hDistort, vDistort });
  };

  const handleHeaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button, input, select, a')) return;
    const rect = dialogRef.current?.getBoundingClientRect();
    const minDx = rect ? -(rect.left + rect.width - 100) : -window.innerWidth;
    const maxDx = rect ? window.innerWidth - 100 - rect.left : window.innerWidth;
    const minDy = rect ? 8 - rect.top : -window.innerHeight;
    const maxDy = rect ? window.innerHeight - 48 - rect.top : window.innerHeight;
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
      minDx,
      maxDx,
      minDy,
      maxDy,
    };
    setIsDragging(true);
  };

  return (
    <div
      role="dialog"
      aria-label="Warp Options"
      className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center p-4"
    >
      <form
        ref={dialogRef}
        onSubmit={handleSubmit}
        style={{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0)` }}
        className="pointer-events-auto w-full max-w-md bg-[#262626] border border-[#454545] rounded-md shadow-2xl overflow-hidden text-[#F2F2F2] text-xs"
      >
        <div
          onPointerDown={handleHeaderPointerDown}
          title="Geser pop-up untuk melihat preview di kanvas"
          className={`px-3.5 py-2.5 bg-[#1E1E1E] border-b border-[#383838] flex items-center justify-between select-none ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <div className="flex items-center gap-2">
            <GripHorizontal className="w-3.5 h-3.5 text-[#707070] shrink-0" />
            <Sparkles className="w-4 h-4 text-[#FF9A00] shrink-0" />
            <div>
              <h2 className="text-[12px] font-semibold leading-tight">Warp Options</h2>
              <p className="text-[10px] text-[#9CA3AF]">
                Effect → Warp · {selectionCount} objek{hasTextSelection ? ' (Teks di-outline otomatis)' : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup Warp Options"
            onClick={handleClose}
            className="p-1 rounded text-[#A0A0A0] hover:text-white hover:bg-[#323232] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-3.5 space-y-3.5">
          {/* Style Grid + Selector */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="warp-style-select" className="text-[11px] font-medium text-[#D1D5DB]">
                Style:
              </label>
              <select
                id="warp-style-select"
                aria-label="Warp Style"
                value={preset}
                onChange={(e) => setPreset(e.target.value as WarpPresetId)}
                className="w-52 bg-[#1A1A1A] border border-[#454545] rounded px-2 py-1 text-[11px] text-white focus:border-[#2680EB] focus:outline-none"
              >
                {WARP_PRESETS.map((wp) => (
                  <option key={wp.id} value={wp.id}>
                    {wp.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-5 gap-1 bg-[#1A1A1A] p-1.5 rounded border border-[#383838]">
              {WARP_PRESETS.map((wp) => {
                const active = preset === wp.id;
                return (
                  <button
                    key={wp.id}
                    type="button"
                    title={wp.name}
                    aria-label={`Warp Preset ${wp.name}`}
                    onClick={() => setPreset(wp.id)}
                    className={`flex flex-col items-center justify-center py-1 px-1 rounded border transition-colors ${
                      active
                        ? 'bg-[#2680EB]/25 border-[#2680EB] text-white'
                        : 'bg-[#232323] border-transparent text-[#A0A0A0] hover:border-[#454545] hover:text-white'
                    }`}
                  >
                    <svg width="24" height="20" viewBox="0 0 24 24" className="mb-0.5">
                      <path
                        d={WARP_MINI_ICON_PATH[wp.id]}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span className="text-[9px] truncate w-full text-center leading-tight">
                      {wp.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Horizontal / Vertical Orientation */}
          <div className="flex items-center justify-between bg-[#1E1E1E] px-2.5 py-1.5 rounded border border-[#383838]">
            <span className="text-[11px] text-[#D1D5DB]">Orientation:</span>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 cursor-pointer text-[11px]">
                <input
                  type="radio"
                  name="warp-orientation"
                  checked={orientation === 'horizontal'}
                  onChange={() => setOrientation('horizontal')}
                  className="accent-[#2680EB]"
                />
                Horizontal
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer text-[11px]">
                <input
                  type="radio"
                  name="warp-orientation"
                  checked={orientation === 'vertical'}
                  onChange={() => setOrientation('vertical')}
                  className="accent-[#2680EB]"
                />
                Vertical
              </label>
            </div>
          </div>

          {/* Bend & Distortion Sliders */}
          <div className="space-y-2.5 bg-[#1E1E1E] p-2.5 rounded border border-[#383838]">
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <label htmlFor="warp-bend-num" className="text-[#D1D5DB]">
                  Bend:
                </label>
                <div className="flex items-center gap-1">
                  <input
                    id="warp-bend-num"
                    aria-label="Warp Bend Percentage"
                    type="number"
                    min={-100}
                    max={100}
                    value={bend}
                    onChange={(e) => setBend(Math.max(-100, Math.min(100, Number(e.target.value) || 0)))}
                    className="w-14 bg-[#141518] border border-[#454545] rounded px-1.5 py-0.5 text-[11px] font-mono-num text-right text-white"
                  />
                  <span className="text-[10px] text-[#9CA3AF]">%</span>
                </div>
              </div>
              <input
                aria-label="Slider Warp Bend"
                type="range"
                min={-100}
                max={100}
                value={bend}
                onChange={(e) => setBend(Number(e.target.value))}
                className="w-full accent-[#2680EB]"
              />
            </div>

            <div className="pt-1 border-t border-[#2E2E2E] space-y-2">
              <div className="text-[10px] uppercase tracking-wider text-[#9CA3AF]">Distortion</div>
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <label htmlFor="warp-hdist-num" className="text-[#D1D5DB]">
                    Horizontal:
                  </label>
                  <div className="flex items-center gap-1">
                    <input
                      id="warp-hdist-num"
                      aria-label="Warp Horizontal Distortion"
                      type="number"
                      min={-100}
                      max={100}
                      value={hDistort}
                      onChange={(e) =>
                        setHDistort(Math.max(-100, Math.min(100, Number(e.target.value) || 0)))
                      }
                      className="w-14 bg-[#141518] border border-[#454545] rounded px-1.5 py-0.5 text-[11px] font-mono-num text-right text-white"
                    />
                    <span className="text-[10px] text-[#9CA3AF]">%</span>
                  </div>
                </div>
                <input
                  aria-label="Slider Warp Horizontal Distortion"
                  type="range"
                  min={-100}
                  max={100}
                  value={hDistort}
                  onChange={(e) => setHDistort(Number(e.target.value))}
                  className="w-full accent-[#2680EB]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <label htmlFor="warp-vdist-num" className="text-[#D1D5DB]">
                    Vertical:
                  </label>
                  <div className="flex items-center gap-1">
                    <input
                      id="warp-vdist-num"
                      aria-label="Warp Vertical Distortion"
                      type="number"
                      min={-100}
                      max={100}
                      value={vDistort}
                      onChange={(e) =>
                        setVDistort(Math.max(-100, Math.min(100, Number(e.target.value) || 0)))
                      }
                      className="w-14 bg-[#141518] border border-[#454545] rounded px-1.5 py-0.5 text-[11px] font-mono-num text-right text-white"
                    />
                    <span className="text-[10px] text-[#9CA3AF]">%</span>
                  </div>
                </div>
                <input
                  aria-label="Slider Warp Vertical Distortion"
                  type="range"
                  min={-100}
                  max={100}
                  value={vDistort}
                  onChange={(e) => setVDistort(Number(e.target.value))}
                  className="w-full accent-[#2680EB]"
                />
              </div>
            </div>
          </div>

          {/* Preview + Actions */}
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-[#E5E7EB]">
                <input
                  type="checkbox"
                  checked={previewEnabled}
                  onChange={(e) => setPreviewEnabled(e.target.checked)}
                  className="accent-[#2680EB]"
                />
                Preview
              </label>
              <button
                type="button"
                onClick={() => {
                  setBend(50);
                  setHDistort(0);
                  setVDistort(0);
                  setOrientation('horizontal');
                }}
                className="flex items-center gap-1 text-[10px] text-[#9CA3AF] hover:text-white"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="px-3 py-1 rounded bg-[#323232] hover:bg-[#3E3E3E] border border-[#454545] text-[#E5E7EB]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1 rounded bg-[#2680EB] hover:bg-[#1D6FD1] text-white font-medium"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};
