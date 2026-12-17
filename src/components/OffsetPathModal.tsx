import React, { useEffect, useState } from 'react';
import { Expand, Layers, X } from 'lucide-react';
import { DocumentUnit, OffsetJoinType, OffsetOutlineStyle } from '../vector/types';
import { pxToUnit, UNIT_LABELS, unitToPx } from '../vector/prepress';
import { round2 } from '../vector/geometry';

export type OffsetPathDialogMode = 'path' | 'effect';
export type OffsetPathDialogPreset = 'offset' | 'silhouette';

export interface OffsetPathDialogPayload {
  mode: OffsetPathDialogMode;
  offsetPx: number;
  joins: OffsetJoinType;
  miterLimit: number;
  copies: number;
  uniteSilhouette?: boolean;
  outlineStyle?: OffsetOutlineStyle;
  outlineColor?: string;
  outlineStrokeWidth?: number;
  groupResult?: boolean;
}

interface OffsetPathModalProps {
  open: boolean;
  mode: OffsetPathDialogMode;
  initialPreset?: OffsetPathDialogPreset;
  defaultUnit?: DocumentUnit;
  selectionCount: number;
  initialOffsetPx?: number;
  initialJoins?: OffsetJoinType;
  initialMiterLimit?: number;
  onPreview: (payload: OffsetPathDialogPayload | null) => void;
  onApply: (payload: OffsetPathDialogPayload) => void;
  onClose: () => void;
}

const JOIN_OPTIONS: Array<{
  id: OffsetJoinType;
  label: string;
  desc: string;
}> = [
  { id: 'miter', label: 'Miter', desc: 'Sudut runcing (Miter Limit)' },
  { id: 'round', label: 'Round', desc: 'Sudut membulat halus' },
  { id: 'bevel', label: 'Bevel', desc: 'Sudut terpotong datar' },
];

const JoinPreviewIcon: React.FC<{ join: OffsetJoinType; active: boolean }> = ({ join, active }) => {
  const strokeColor = active ? '#FF9A00' : '#A0A0A0';
  return (
    <svg width="20" height="16" viewBox="0 0 20 16" fill="none" aria-hidden="true">
      {join === 'miter' && (
        <>
          <path d="M3 13V4H17" stroke={strokeColor} strokeWidth="2.2" strokeLinejoin="miter" />
          <path d="M6.5 13V7.5H17" stroke="#6B7280" strokeWidth="1" strokeDasharray="2 1.5" />
        </>
      )}
      {join === 'round' && (
        <>
          <path
            d="M3 13V8C3 5.2 5.2 3 8 3H17"
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path d="M6.5 13V7.5H17" stroke="#6B7280" strokeWidth="1" strokeDasharray="2 1.5" />
        </>
      )}
      {join === 'bevel' && (
        <>
          <path d="M3 13V7L7 3H17" stroke={strokeColor} strokeWidth="2.2" strokeLinejoin="bevel" />
          <path d="M6.5 13V7.5H17" stroke="#6B7280" strokeWidth="1" strokeDasharray="2 1.5" />
        </>
      )}
    </svg>
  );
};

export const OffsetPathModal: React.FC<OffsetPathModalProps> = ({
  open,
  mode,
  initialPreset = 'offset',
  defaultUnit = 'px',
  selectionCount,
  initialOffsetPx = 12,
  initialJoins = 'miter',
  initialMiterLimit = 4,
  onPreview,
  onApply,
  onClose,
}) => {
  const normalizedInitUnit: DocumentUnit =
    defaultUnit === 'pica' ? 'pt' : defaultUnit;

  const [unit, setUnit] = useState<DocumentUnit>(normalizedInitUnit);
  const [offsetText, setOffsetText] = useState<string>(() =>
    String(round2(pxToUnit(initialPreset === 'silhouette' ? 0 : initialOffsetPx, normalizedInitUnit)))
  );
  const [joins, setJoins] = useState<OffsetJoinType>(
    initialPreset === 'silhouette' ? 'round' : initialJoins
  );
  const [miterLimitText, setMiterLimitText] = useState<string>(String(initialMiterLimit));
  const [copiesText, setCopiesText] = useState<string>('1');
  const [uniteSilhouette, setUniteSilhouette] = useState<boolean>(initialPreset === 'silhouette');
  const [outlineStyle, setOutlineStyle] = useState<OffsetOutlineStyle>(
    initialPreset === 'silhouette' ? 'stroke' : 'preserve'
  );
  const [outlineColor, setOutlineColor] = useState<string>('#000000');
  const [outlineStrokeWidthText, setOutlineStrokeWidthText] = useState<string>('4');
  const [groupResult, setGroupResult] = useState<boolean>(true);
  const [previewEnabled, setPreviewEnabled] = useState<boolean>(true);

  useEffect(() => {
    if (!open) return;
    const u: DocumentUnit = defaultUnit === 'pica' ? 'pt' : defaultUnit;
    const isSil = mode === 'path' && initialPreset === 'silhouette';
    setUnit(u);
    setOffsetText(String(round2(pxToUnit(isSil ? 0 : initialOffsetPx, u))));
    setJoins(isSil ? 'round' : initialJoins);
    setMiterLimitText(String(initialMiterLimit));
    setCopiesText('1');
    setUniteSilhouette(isSil);
    setOutlineStyle(isSil ? 'stroke' : 'preserve');
    setOutlineColor('#000000');
    setOutlineStrokeWidthText('4');
    setGroupResult(true);
  }, [open, mode, initialPreset, defaultUnit, initialOffsetPx, initialJoins, initialMiterLimit]);

  const parsedVal = Number(offsetText);
  const offsetPx = Number.isFinite(parsedVal) ? round2(unitToPx(parsedVal, unit)) : 0;
  const miterLimit = Math.max(1, Math.min(50, Number(miterLimitText) || 4));
  const copies = mode === 'effect' ? 1 : Math.max(1, Math.min(12, Math.round(Number(copiesText) || 1)));
  const outlineStrokeWidth = Math.max(0.5, Math.min(60, Number(outlineStrokeWidthText) || 4));

  const buildPayload = (): OffsetPathDialogPayload => ({
    mode,
    offsetPx,
    joins,
    miterLimit,
    copies,
    ...(mode === 'path' && uniteSilhouette
      ? {
          uniteSilhouette: true,
          outlineStyle: outlineStyle === 'preserve' ? 'stroke' : outlineStyle,
          outlineColor,
          outlineStrokeWidth,
          groupResult,
        }
      : mode === 'path' && outlineStyle !== 'preserve'
      ? {
          outlineStyle,
          outlineColor,
          outlineStrokeWidth,
        }
      : {}),
  });

  useEffect(() => {
    if (!open) return;
    const canRun = uniteSilhouette ? selectionCount > 0 : Math.abs(offsetPx) >= 0.05;
    if (previewEnabled && canRun) {
      onPreview(buildPayload());
    } else {
      onPreview(null);
    }
    return () => {
      onPreview(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    open,
    previewEnabled,
    mode,
    offsetPx,
    joins,
    miterLimit,
    copies,
    uniteSilhouette,
    outlineStyle,
    outlineColor,
    outlineStrokeWidth,
    groupResult,
  ]);

  if (!open) return null;

  const handleClose = () => {
    onPreview(null);
    onClose();
  };

  const handleUnitChange = (nextUnit: DocumentUnit) => {
    const converted = round2(pxToUnit(offsetPx, nextUnit));
    setUnit(nextUnit);
    setOffsetText(String(converted));
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    onApply(buildPayload());
  };

  return (
    <div
      className="fixed inset-0 bg-black/55 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Offset Path"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          handleClose();
        }
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="bg-[#252525] border border-[#454545] rounded-xl w-full max-w-sm shadow-2xl overflow-hidden text-xs text-[#F2F2F2]"
      >
        <div className="px-4 py-3 bg-[#202020] border-b border-[#454545] flex items-center justify-between">
          <div className="flex items-center gap-2">
            {mode === 'effect' ? (
              <Layers className="w-4 h-4 text-[#FF9A00]" />
            ) : (
              <Expand className="w-4 h-4 text-[#FF9A00]" />
            )}
            <div>
              <h2 className="text-sm font-semibold text-[#F2F2F2]">
                {mode === 'effect'
                  ? 'Offset Path (Live Effect)'
                  : uniteSilhouette
                  ? 'Outer Outline (1 Siluet)'
                  : 'Offset Path'}
              </h2>
              <p className="text-[10px] text-[#A0A0A0]">
                {selectionCount} objek ·{' '}
                {mode === 'effect'
                  ? 'Effect → Path → Offset Path (Non-Destruktif)'
                  : uniteSilhouette
                  ? 'Gabung objek multi-warna jadi 1 outline'
                  : 'Object → Path → Offset Path'}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup dialog Offset Path"
            onClick={handleClose}
            className="p-1 rounded text-[#A0A0A0] hover:text-white hover:bg-[#323232]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5">
          {/* Offset Distance + Unit */}
          <div className="space-y-1.5">
            <label className="block">
              <span className="block text-[11px] text-[#A0A0A0] mb-1">
                Offset ({offsetPx >= 0 ? `+${offsetPx}` : offsetPx} px)
              </span>
              <div className="flex items-center gap-2">
                <input
                  id="offset-path-distance"
                  aria-label="Offset Distance"
                  type="number"
                  step="any"
                  value={offsetText}
                  autoFocus
                  onChange={(e) => setOffsetText(e.target.value)}
                  className="flex-1 bg-[#1E1E1E] border border-[#454545] rounded px-2.5 py-1.5 font-mono-num text-white focus:outline-none focus:border-[#2680EB]"
                />
                <select
                  aria-label="Unit Offset Path"
                  value={unit}
                  onChange={(e) => handleUnitChange(e.target.value as DocumentUnit)}
                  className="bg-[#1E1E1E] border border-[#454545] rounded px-2 py-1.5 text-white"
                >
                  {(['px', 'pt', 'mm', 'cm', 'in'] as DocumentUnit[]).map((u) => (
                    <option key={u} value={u}>
                      {UNIT_LABELS[u]}
                    </option>
                  ))}
                </select>
              </div>
            </label>
            <div className="flex flex-wrap items-center gap-1 pt-0.5">
              {(uniteSilhouette ? [-6, 0, 6, 12, 20] : [-12, -6, 6, 12, 24]).map((presetPx) => {
                const isActive = Math.abs(offsetPx - presetPx) < 0.25;
                return (
                  <button
                    key={presetPx}
                    type="button"
                    onClick={() => setOffsetText(String(round2(pxToUnit(presetPx, unit))))}
                    className={`px-2 py-0.5 rounded text-[10px] font-mono-num border transition-colors ${
                      isActive
                        ? 'bg-[#FF9A00] text-[#1E1E1E] border-[#FF9A00] font-semibold'
                        : 'bg-[#1E1E1E] border-[#454545] text-[#D1D5DB] hover:border-[#6B7280]'
                    }`}
                  >
                    {presetPx > 0 ? `+${presetPx}` : presetPx}px
                  </button>
                );
              })}
            </div>
          </div>

          {/* Joins: Miter / Round / Bevel */}
          <div>
            <span className="block text-[11px] text-[#A0A0A0] mb-1.5">Joins (Sambungan Sudut)</span>
            <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Offset Path Joins">
              {JOIN_OPTIONS.map((opt) => {
                const active = joins === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    title={opt.desc}
                    onClick={() => setJoins(opt.id)}
                    className={`px-2 py-1.5 rounded border flex flex-col items-center gap-1 transition-colors ${
                      active
                        ? 'bg-[#FF9A00]/15 border-[#FF9A00] text-white'
                        : 'bg-[#1E1E1E] border-[#454545] text-[#A0A0A0] hover:text-white hover:border-[#6B7280]'
                    }`}
                  >
                    <JoinPreviewIcon join={opt.id} active={active} />
                    <span className="text-[11px] font-medium">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Miter Limit & Copies */}
          <div className={`grid gap-2.5 ${mode === 'path' ? 'grid-cols-2' : 'grid-cols-1'}`}>
            <label className="block">
              <span
                className={`block text-[11px] mb-1 ${
                  joins === 'miter' ? 'text-[#A0A0A0]' : 'text-[#6B7280]'
                }`}
              >
                Miter Limit
              </span>
              <input
                aria-label="Miter Limit"
                type="number"
                min={1}
                max={50}
                step={0.5}
                disabled={joins !== 'miter'}
                value={miterLimitText}
                onChange={(e) => setMiterLimitText(e.target.value)}
                className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-2.5 py-1.5 font-mono-num text-white disabled:opacity-40"
              />
            </label>

            {mode === 'path' && (
              <label className="block">
                <span className="block text-[11px] text-[#A0A0A0] mb-1">Copies (Cincin)</span>
                <input
                  aria-label="Offset Path Copies"
                  type="number"
                  min={1}
                  max={12}
                  step={1}
                  value={copiesText}
                  onChange={(e) => setCopiesText(e.target.value)}
                  className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-2.5 py-1.5 font-mono-num text-white"
                />
              </label>
            )}
          </div>

          {/* Appearance Color & Unified Outer Silhouette */}
          {mode === 'path' && (
            <div className="pt-2 border-t border-[#383838] space-y-2.5">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="flex items-center gap-2 text-[#F2F2F2] font-medium">
                  <input
                    type="checkbox"
                    aria-label="Gabung Siluet (1 Outline)"
                    checked={uniteSilhouette}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setUniteSilhouette(checked);
                      if (checked) {
                        if (joins === 'miter') setJoins('round');
                        if (outlineStyle === 'preserve') setOutlineStyle('stroke');
                      } else if (!checked) {
                        setOutlineStyle('preserve');
                      }
                    }}
                    className="accent-[#FF9A00]"
                  />
                  <span>Gabung Siluet (1 Outline Luar)</span>
                </span>
              </label>

              <div className="p-2.5 rounded-lg bg-[#1E1E1E] border border-[#3E3E3E] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] text-[#A0A0A0]">Warna &amp; Gaya Hasil Offset</span>
                </div>
                <div className={`grid gap-1.5 ${uniteSilhouette ? 'grid-cols-2' : 'grid-cols-3'}`}>
                  {!uniteSilhouette && (
                    <button
                      type="button"
                      onClick={() => setOutlineStyle('preserve')}
                      className={`py-1 px-1.5 rounded border text-[10.5px] font-medium transition-colors ${
                        outlineStyle === 'preserve'
                          ? 'bg-[#FF9A00]/15 border-[#FF9A00] text-white'
                          : 'bg-[#252525] border-[#454545] text-[#A0A0A0] hover:text-white'
                      }`}
                    >
                      Ikuti Asli
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setOutlineStyle('stroke')}
                    className={`py-1 px-1.5 rounded border text-[10.5px] font-medium transition-colors ${
                      outlineStyle === 'stroke'
                        ? 'bg-[#FF9A00]/15 border-[#FF9A00] text-white'
                        : 'bg-[#252525] border-[#454545] text-[#A0A0A0] hover:text-white'
                    }`}
                  >
                    Garis (Stroke)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOutlineStyle('solid');
                      if (uniteSilhouette && Math.abs(offsetPx) < 0.05) {
                        setOffsetText(String(round2(pxToUnit(10, unit))));
                      }
                    }}
                    className={`py-1 px-1.5 rounded border text-[10.5px] font-medium transition-colors ${
                      outlineStyle === 'solid'
                        ? 'bg-[#FF9A00]/15 border-[#FF9A00] text-white'
                        : 'bg-[#252525] border-[#454545] text-[#A0A0A0] hover:text-white'
                    }`}
                  >
                    {uniteSilhouette ? 'Blok Siluet' : 'Blok Warna (Fill)'}
                  </button>
                </div>

                {outlineStyle !== 'preserve' && (
                  <>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1.5 flex-1">
                        <span className="text-[10.5px] text-[#A0A0A0] whitespace-nowrap">Warna:</span>
                        <input
                          type="color"
                          aria-label="Warna Offset Path"
                          value={outlineColor}
                          onChange={(e) => setOutlineColor(e.target.value.toUpperCase())}
                          className="w-7 h-6 rounded bg-transparent border border-[#454545] cursor-pointer"
                        />
                        <span className="font-mono-num text-[10.5px] text-[#E5E7EB]">{outlineColor}</span>
                      </label>
                      <div className="flex items-center gap-1">
                        {['#000000', '#FFFFFF', '#FF9A00', '#2680EB', '#EF4444'].map((sw) => (
                          <button
                            key={sw}
                            type="button"
                            aria-label={`Pilih warna ${sw}`}
                            onClick={() => setOutlineColor(sw)}
                            className={`w-4 h-4 rounded-sm border ${
                              outlineColor.toUpperCase() === sw
                                ? 'border-[#FF9A00] scale-110'
                                : 'border-[#555555]'
                            }`}
                            style={{ backgroundColor: sw }}
                          />
                        ))}
                      </div>
                    </div>

                    {outlineStyle === 'stroke' && (
                      <label className="flex items-center justify-between gap-2">
                        <span className="text-[10.5px] text-[#A0A0A0]">Tebal Garis Outline (px)</span>
                        <input
                          type="number"
                          aria-label="Tebal Garis Outline"
                          min={0.5}
                          max={60}
                          step={0.5}
                          value={outlineStrokeWidthText}
                          onChange={(e) => setOutlineStrokeWidthText(e.target.value)}
                          className="w-20 bg-[#252525] border border-[#454545] rounded px-2 py-1 font-mono-num text-white text-right"
                        />
                      </label>
                    )}
                  </>
                )}

                {uniteSilhouette && (
                  <label className="flex items-center gap-2 cursor-pointer text-[10.5px] text-[#D1D5DB]">
                    <input
                      type="checkbox"
                      aria-label="Gabungkan dalam 1 Group"
                      checked={groupResult}
                      onChange={(e) => setGroupResult(e.target.checked)}
                      className="accent-[#FF9A00]"
                    />
                    <span>Satukan artwork &amp; outline jadi 1 Group (Ctrl+G)</span>
                  </label>
                )}
              </div>
            </div>
          )}

          {/* Preview Toggle */}
          <label className="flex items-center justify-between pt-2 border-t border-[#383838] cursor-pointer">
            <span className="flex items-center gap-2 text-[#D6D6D6]">
              <input
                type="checkbox"
                checked={previewEnabled}
                onChange={(e) => setPreviewEnabled(e.target.checked)}
                className="accent-[#FF9A00]"
              />
              <span>Preview langsung di kanvas</span>
            </span>
            <span className="text-[10px] text-[#8E8E8E]">
              {Math.abs(offsetPx) < 0.05
                ? 'Pas tepi (0 px)'
                : offsetPx > 0
                ? 'Keluar (+)'
                : 'Ke dalam (−)'}
            </span>
          </label>
        </div>

        <div className="px-4 py-2.5 bg-[#202020] border-t border-[#454545] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleClose}
            className="px-3 py-1.5 rounded bg-[#323232] hover:bg-[#3F3F3F] text-[#E5E7EB]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!uniteSilhouette && Math.abs(offsetPx) < 0.05 && mode === 'path'}
            className="px-4 py-1.5 rounded bg-[#FF9A00] hover:bg-[#FF5A1F] disabled:opacity-40 text-[#1E1E1E] font-semibold"
          >
            OK
          </button>
        </div>
      </form>
    </div>
  );
};
