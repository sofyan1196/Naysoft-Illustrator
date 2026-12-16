import React, { useEffect, useState } from 'react';
import { Copy, FlipHorizontal2, Move, Scaling, SlidersHorizontal, Target, X } from 'lucide-react';
import { round2 } from '../vector/geometry';

export type TransformDialogKind = 'move' | 'scale' | 'reflect' | 'shear';

export type TransformDialogPayload =
  | { kind: 'move'; dx: number; dy: number }
  | {
      kind: 'scale';
      uniform: boolean;
      uniformPct: number;
      scaleXPct: number;
      scaleYPct: number;
      scaleStrokesAndEffects: boolean;
    }
  | { kind: 'reflect'; axis: 'horizontal' | 'vertical' | 'angle'; angleDeg: number }
  | { kind: 'shear'; shearAngleDeg: number; axis: 'horizontal' | 'vertical' | 'angle'; axisAngleDeg: number };

interface TransformDialogsProps {
  kind: TransformDialogKind | null;
  selectionCount: number;
  pivot: { x: number; y: number } | null;
  onPreview: (payload: TransformDialogPayload | null) => void;
  onApply: (payload: TransformDialogPayload, copy: boolean) => void;
  onClose: () => void;
}

const DIALOG_META: Record<TransformDialogKind, { title: string; subtitle: string }> = {
  move: { title: 'Move (Geser Presisi)', subtitle: 'Shift+Ctrl+M · Geser objek berdasar jarak & sudut' },
  scale: { title: 'Scale (Skala Presisi)', subtitle: 'Skala seragam atau non-seragam mengelilingi pivot' },
  reflect: { title: 'Reflect (Cerminkan Objek)', subtitle: 'O · Cerminkan objek melintasi sumbu horizontal/vertikal/sudut' },
  shear: { title: 'Shear (Miringkan / Skew)', subtitle: 'Miringkan objek terhadap sumbu sudut pilihan' },
};

export const TransformDialogs: React.FC<TransformDialogsProps> = ({
  kind,
  selectionCount,
  pivot,
  onPreview,
  onApply,
  onClose,
}) => {
  const [previewEnabled, setPreviewEnabled] = useState(true);

  // Move state
  const [moveDx, setMoveDx] = useState<string>('24');
  const [moveDy, setMoveDy] = useState<string>('0');

  // Scale state
  const [scaleUniform, setScaleUniform] = useState(true);
  const [scaleUniformPct, setScaleUniformPct] = useState<string>('120');
  const [scaleXPct, setScaleXPct] = useState<string>('120');
  const [scaleYPct, setScaleYPct] = useState<string>('100');
  const [scaleStrokes, setScaleStrokes] = useState(true);

  // Reflect state
  const [reflectAxis, setReflectAxis] = useState<'horizontal' | 'vertical' | 'angle'>('vertical');
  const [reflectAngle, setReflectAngle] = useState<string>('45');

  // Shear state
  const [shearAngle, setShearAngle] = useState<string>('15');
  const [shearAxis, setShearAxis] = useState<'horizontal' | 'vertical' | 'angle'>('horizontal');
  const [shearAxisAngle, setShearAxisAngle] = useState<string>('0');

  const dxNum = Number.isFinite(Number(moveDx)) ? Number(moveDx) : 0;
  const dyNum = Number.isFinite(Number(moveDy)) ? Number(moveDy) : 0;
  const distNum = round2(Math.hypot(dxNum, dyNum));
  const moveAngleNum = round2((Math.atan2(-dyNum, dxNum) * 180) / Math.PI);

  const buildPayload = (): TransformDialogPayload | null => {
    if (!kind) return null;
    if (kind === 'move') return { kind: 'move', dx: dxNum, dy: dyNum };
    if (kind === 'scale') {
      return {
        kind: 'scale',
        uniform: scaleUniform,
        uniformPct: Number(scaleUniformPct) || 100,
        scaleXPct: Number(scaleXPct) || 100,
        scaleYPct: Number(scaleYPct) || 100,
        scaleStrokesAndEffects: scaleStrokes,
      };
    }
    if (kind === 'reflect') {
      return {
        kind: 'reflect',
        axis: reflectAxis,
        angleDeg: Number(reflectAngle) || 0,
      };
    }
    return {
      kind: 'shear',
      shearAngleDeg: Number(shearAngle) || 0,
      axis: shearAxis,
      axisAngleDeg: Number(shearAxisAngle) || 0,
    };
  };

  useEffect(() => {
    if (!kind) return;
    if (previewEnabled) {
      onPreview(buildPayload());
    } else {
      onPreview(null);
    }
    return () => {
      onPreview(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    kind,
    previewEnabled,
    moveDx,
    moveDy,
    scaleUniform,
    scaleUniformPct,
    scaleXPct,
    scaleYPct,
    scaleStrokes,
    reflectAxis,
    reflectAngle,
    shearAngle,
    shearAxis,
    shearAxisAngle,
  ]);

  if (!kind) return null;

  const meta = DIALOG_META[kind];
  const handleClose = () => {
    onPreview(null);
    onClose();
  };

  const renderIcon = () => {
    if (kind === 'move') return <Move className="w-4 h-4 text-[#FF9A00]" />;
    if (kind === 'scale') return <Scaling className="w-4 h-4 text-[#FF9A00]" />;
    if (kind === 'reflect') return <FlipHorizontal2 className="w-4 h-4 text-[#FF9A00]" />;
    return <SlidersHorizontal className="w-4 h-4 text-[#FF9A00]" />;
  };

  const submit = (copy: boolean) => {
    const payload = buildPayload();
    if (payload) onApply(payload, copy);
  };

  return (
    <div
      className="fixed inset-0 bg-black/55 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={meta.title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="bg-[#252525] border border-[#454545] rounded-xl w-full max-w-sm shadow-2xl overflow-hidden text-xs text-[#F2F2F2]">
        <div className="px-4 py-3 bg-[#202020] border-b border-[#454545] flex items-center justify-between">
          <div className="flex items-center gap-2">
            {renderIcon()}
            <div>
              <h2 className="text-sm font-semibold text-[#F2F2F2]">{meta.title}</h2>
              <p className="text-[10px] text-[#A0A0A0]">
                {selectionCount} objek · {meta.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label={`Tutup dialog ${meta.title}`}
            onClick={handleClose}
            className="p-1 rounded text-[#A0A0A0] hover:text-white hover:bg-[#323232]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5">
          {kind === 'move' && (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="block text-[11px] text-[#A0A0A0] mb-1">Horizontal (dx px)</span>
                  <input
                    aria-label="Move Horizontal px"
                    type="number"
                    value={moveDx}
                    autoFocus
                    onChange={(e) => setMoveDx(e.target.value)}
                    className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-2 py-1.5 font-mono-num text-white"
                  />
                </label>
                <label className="block">
                  <span className="block text-[11px] text-[#A0A0A0] mb-1">Vertikal (dy px)</span>
                  <input
                    aria-label="Move Vertical px"
                    type="number"
                    value={moveDy}
                    onChange={(e) => setMoveDy(e.target.value)}
                    className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-2 py-1.5 font-mono-num text-white"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="block text-[11px] text-[#A0A0A0] mb-1">Jarak (Distance px)</span>
                  <input
                    aria-label="Move Distance px"
                    type="number"
                    min={0}
                    value={distNum}
                    onChange={(e) => {
                      const d = Math.max(0, Number(e.target.value) || 0);
                      const rad = (moveAngleNum * Math.PI) / 180;
                      setMoveDx(String(round2(Math.cos(rad) * d)));
                      setMoveDy(String(round2(-Math.sin(rad) * d)));
                    }}
                    className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-2 py-1.5 font-mono-num text-white"
                  />
                </label>
                <label className="block">
                  <span className="block text-[11px] text-[#A0A0A0] mb-1">Sudut (Angle °)</span>
                  <input
                    aria-label="Move Angle deg"
                    type="number"
                    value={moveAngleNum}
                    onChange={(e) => {
                      const ang = Number(e.target.value) || 0;
                      const rad = (ang * Math.PI) / 180;
                      setMoveDx(String(round2(Math.cos(rad) * distNum)));
                      setMoveDy(String(round2(-Math.sin(rad) * distNum)));
                    }}
                    className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-2 py-1.5 font-mono-num text-white"
                  />
                </label>
              </div>
            </>
          )}

          {kind === 'scale' && (
            <>
              <div className="space-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="scale-mode"
                    checked={scaleUniform}
                    onChange={() => setScaleUniform(true)}
                    className="accent-[#FF9A00]"
                  />
                  <span className="font-medium">Seragam (Uniform)</span>
                </label>
                <div className="pl-5 flex items-center gap-2">
                  <input
                    aria-label="Scale Uniform Persen"
                    type="number"
                    min={5}
                    max={2000}
                    disabled={!scaleUniform}
                    value={scaleUniformPct}
                    autoFocus
                    onChange={(e) => setScaleUniformPct(e.target.value)}
                    className="flex-1 bg-[#1E1E1E] border border-[#454545] rounded px-2 py-1.5 font-mono-num text-white disabled:opacity-45"
                  />
                  <span className="text-[#A0A0A0]">%</span>
                </div>
                {scaleUniform && (
                  <div className="pl-5 flex flex-wrap gap-1">
                    {[50, 75, 125, 150, 200].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setScaleUniformPct(String(pct))}
                        className={`px-2 py-0.5 rounded text-[10px] font-mono-num border ${
                          Number(scaleUniformPct) === pct
                            ? 'bg-[#FF9A00] border-[#FF9A00] text-[#1E1E1E] font-semibold'
                            : 'bg-[#1E1E1E] border-[#454545] text-[#D1D5DB] hover:bg-[#323232]'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                )}

                <label className="flex items-center gap-2 cursor-pointer pt-1">
                  <input
                    type="radio"
                    name="scale-mode"
                    checked={!scaleUniform}
                    onChange={() => setScaleUniform(false)}
                    className="accent-[#FF9A00]"
                  />
                  <span className="font-medium">Non-Seragam (Non-Uniform)</span>
                </label>
                <div className="pl-5 grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="block text-[10px] text-[#A0A0A0] mb-0.5">Horizontal (%)</span>
                    <input
                      aria-label="Scale Horizontal Persen"
                      type="number"
                      min={5}
                      max={2000}
                      disabled={scaleUniform}
                      value={scaleXPct}
                      onChange={(e) => setScaleXPct(e.target.value)}
                      className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-2 py-1 font-mono-num text-white disabled:opacity-45"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[10px] text-[#A0A0A0] mb-0.5">Vertikal (%)</span>
                    <input
                      aria-label="Scale Vertical Persen"
                      type="number"
                      min={5}
                      max={2000}
                      disabled={scaleUniform}
                      value={scaleYPct}
                      onChange={(e) => setScaleYPct(e.target.value)}
                      className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-2 py-1 font-mono-num text-white disabled:opacity-45"
                    />
                  </label>
                </div>
              </div>

              <label className="flex items-center gap-2 text-[11px] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={scaleStrokes}
                  onChange={(e) => setScaleStrokes(e.target.checked)}
                  className="accent-[#FF9A00]"
                />
                <span>Skala Ketebalan Stroke &amp; Efek</span>
              </label>
            </>
          )}

          {kind === 'reflect' && (
            <div className="space-y-2">
              <div className="text-[11px] text-[#A0A0A0] font-medium">Sumbu Pencerminan (Axis)</div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="reflect-axis"
                  checked={reflectAxis === 'horizontal'}
                  onChange={() => setReflectAxis('horizontal')}
                  className="accent-[#FF9A00]"
                />
                <span>Horizontal (Atas ↔ Bawah)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="reflect-axis"
                  checked={reflectAxis === 'vertical'}
                  onChange={() => setReflectAxis('vertical')}
                  className="accent-[#FF9A00]"
                />
                <span>Vertikal (Kiri ↔ Kanan)</span>
              </label>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="reflect-axis"
                    checked={reflectAxis === 'angle'}
                    onChange={() => setReflectAxis('angle')}
                    className="accent-[#FF9A00]"
                  />
                  <span>Sudut (°):</span>
                </label>
                <input
                  aria-label="Reflect Angle Deg"
                  type="number"
                  disabled={reflectAxis !== 'angle'}
                  value={reflectAngle}
                  onChange={(e) => setReflectAngle(e.target.value)}
                  className="w-24 bg-[#1E1E1E] border border-[#454545] rounded px-2 py-1 font-mono-num text-white disabled:opacity-45"
                />
              </div>
            </div>
          )}

          {kind === 'shear' && (
            <div className="space-y-3">
              <label className="block">
                <span className="block text-[11px] text-[#A0A0A0] mb-1">Sudut Kemiringan (Shear Angle °)</span>
                <input
                  aria-label="Shear Angle Deg"
                  type="number"
                  min={-85}
                  max={85}
                  value={shearAngle}
                  autoFocus
                  onChange={(e) => setShearAngle(e.target.value)}
                  className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-2.5 py-1.5 font-mono-num text-white"
                />
              </label>
              <div className="space-y-1.5">
                <div className="text-[11px] text-[#A0A0A0] font-medium">Sumbu (Axis)</div>
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="shear-axis"
                      checked={shearAxis === 'horizontal'}
                      onChange={() => setShearAxis('horizontal')}
                      className="accent-[#FF9A00]"
                    />
                    <span>Horizontal</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="shear-axis"
                      checked={shearAxis === 'vertical'}
                      onChange={() => setShearAxis('vertical')}
                      className="accent-[#FF9A00]"
                    />
                    <span>Vertikal</span>
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="shear-axis"
                      checked={shearAxis === 'angle'}
                      onChange={() => setShearAxis('angle')}
                      className="accent-[#FF9A00]"
                    />
                    <span>Sudut (°):</span>
                  </label>
                  <input
                    aria-label="Shear Axis Angle Deg"
                    type="number"
                    disabled={shearAxis !== 'angle'}
                    value={shearAxisAngle}
                    onChange={(e) => setShearAxisAngle(e.target.value)}
                    className="w-24 bg-[#1E1E1E] border border-[#454545] rounded px-2 py-1 font-mono-num text-white disabled:opacity-45"
                  />
                </div>
              </div>
            </div>
          )}

          {pivot && kind !== 'move' && (
            <div className="p-2 rounded bg-[#1E1E1E] border border-[#454545] flex items-center gap-2 text-[10px] text-[#A0A0A0]">
              <Target className="w-3.5 h-3.5 text-[#2680EB] shrink-0" />
              <span className="font-mono-num">
                Pivot Seleksi: X {round2(pivot.x)} · Y {round2(pivot.y)}
              </span>
            </div>
          )}

          <label className="flex items-center gap-2 text-[11px] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={previewEnabled}
              onChange={(e) => setPreviewEnabled(e.target.checked)}
              className="accent-[#FF9A00]"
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
              onClick={() => submit(true)}
              className="px-3 py-1.5 rounded bg-[#2B2B2B] hover:bg-[#323232] border border-[#2680EB]/60 text-[#60A5FA] font-medium flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" /> Salin (Copy)
            </button>
            <button
              type="button"
              onClick={() => submit(false)}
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
