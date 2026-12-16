import React, { useEffect, useState } from 'react';
import {
  AlignCenterHorizontal,
  Grid2x2,
  Route,
  Sparkles,
  Spline,
  X,
} from 'lucide-react';
import {
  CleanUpOptions,
  ObjectsOnPathOptions,
  SimplifyPathOptions,
  SplitIntoGridOptions,
} from '../vector/precisionTools';

export type PathDialogKind =
  | 'simplify'
  | 'average'
  | 'splitGrid'
  | 'objectsOnPath'
  | 'cleanUp'
  | null;

export type PathDialogPayload =
  | { kind: 'simplify'; options: SimplifyPathOptions }
  | { kind: 'average'; axis: 'both' | 'horizontal' | 'vertical' }
  | { kind: 'splitGrid'; options: SplitIntoGridOptions }
  | { kind: 'objectsOnPath'; options: ObjectsOnPathOptions }
  | { kind: 'cleanUp'; options: CleanUpOptions };

interface PathPrecisionModalsProps {
  kind: PathDialogKind;
  selectionCount: number;
  simplifyPointStats?: { before: number; after: number };
  onPathItemCount?: number;
  onPathSpineName?: string;
  onPreview: (payload: PathDialogPayload | null) => void;
  onApply: (payload: PathDialogPayload) => void;
  onClose: () => void;
}

export const PathPrecisionModals: React.FC<PathPrecisionModalsProps> = ({
  kind,
  selectionCount,
  simplifyPointStats,
  onPathItemCount = 0,
  onPathSpineName,
  onPreview,
  onApply,
  onClose,
}) => {
  const [previewEnabled, setPreviewEnabled] = useState(true);

  // Simplify state
  const [curvePrecision, setCurvePrecision] = useState(72);
  const [angleThreshold, setAngleThreshold] = useState(135);
  const [straightLines, setStraightLines] = useState(false);

  // Average state
  const [avgAxis, setAvgAxis] = useState<'both' | 'horizontal' | 'vertical'>('both');

  // Split Into Grid state
  const [gridRows, setGridRows] = useState(3);
  const [gridCols, setGridCols] = useState(3);
  const [rowGutter, setRowGutter] = useState(12);
  const [colGutter, setColGutter] = useState(12);
  const [addGuides, setAddGuides] = useState(false);

  // Objects on Path state
  const [followTangent, setFollowTangent] = useState(true);
  const [rotationOffsetDeg, setRotationOffsetDeg] = useState(0);
  const [repeatCount, setRepeatCount] = useState(8);
  const [startOffsetPct, setStartOffsetPct] = useState(0);
  const [endMarginPct, setEndMarginPct] = useState(0);
  const [keepSpine, setKeepSpine] = useState(true);

  // Clean Up state
  const [cleanStray, setCleanStray] = useState(true);
  const [cleanUnpainted, setCleanUnpainted] = useState(true);
  const [cleanEmptyText, setCleanEmptyText] = useState(true);

  const buildPayload = (): PathDialogPayload | null => {
    if (!kind) return null;
    if (kind === 'simplify') {
      return {
        kind: 'simplify',
        options: {
          curvePrecisionPct: curvePrecision,
          angleThresholdDeg: angleThreshold,
          straightLines,
        },
      };
    }
    if (kind === 'average') {
      return { kind: 'average', axis: avgAxis };
    }
    if (kind === 'splitGrid') {
      return {
        kind: 'splitGrid',
        options: {
          rows: Math.max(1, Math.min(24, gridRows)),
          cols: Math.max(1, Math.min(24, gridCols)),
          rowGutter: Math.max(0, rowGutter),
          colGutter: Math.max(0, colGutter),
          addGuides,
        },
      };
    }
    if (kind === 'objectsOnPath') {
      return {
        kind: 'objectsOnPath',
        options: {
          followTangent,
          rotationOffsetDeg,
          repeatCount: onPathItemCount === 1 ? repeatCount : undefined,
          startOffsetPct,
          endMarginPct,
          keepSpine,
        },
      };
    }
    return {
      kind: 'cleanUp',
      options: {
        strayPoints: cleanStray,
        unpaintedObjects: cleanUnpainted,
        emptyTextPaths: cleanEmptyText,
      },
    };
  };

  useEffect(() => {
    if (!kind) return;
    if (kind === 'cleanUp') {
      onPreview(null);
      return;
    }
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
    curvePrecision,
    angleThreshold,
    straightLines,
    avgAxis,
    gridRows,
    gridCols,
    rowGutter,
    colGutter,
    addGuides,
    followTangent,
    rotationOffsetDeg,
    repeatCount,
    startOffsetPct,
    endMarginPct,
    keepSpine,
  ]);

  if (!kind) return null;

  const handleClose = () => {
    onPreview(null);
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = buildPayload();
    if (payload) onApply(payload);
  };

  const META: Record<
    Exclude<PathDialogKind, null>,
    { title: string; subtitle: string; icon: React.ReactNode }
  > = {
    simplify: {
      title: 'Simplify',
      subtitle: 'Object → Path → Simplify... · Kurangi titik anchor dengan presisi kurva',
      icon: <Spline className="w-4 h-4 text-[#FF9A00]" />,
    },
    average: {
      title: 'Average',
      subtitle: 'Alt+Ctrl+J · Sejajarkan titik anchor terpilih ke titik rata-rata',
      icon: <AlignCenterHorizontal className="w-4 h-4 text-[#FF9A00]" />,
    },
    splitGrid: {
      title: 'Split Into Grid',
      subtitle: 'Object → Path → Split Into Grid... · Bagi objek menjadi kisi sel presisi',
      icon: <Grid2x2 className="w-4 h-4 text-[#FF9A00]" />,
    },
    objectsOnPath: {
      title: 'Objects on Path',
      subtitle: 'Object → Path → Objects on Path · Tempel & sebar objek di sepanjang kurva',
      icon: <Route className="w-4 h-4 text-[#FF9A00]" />,
    },
    cleanUp: {
      title: 'Clean Up',
      subtitle: 'Object → Path → Clean Up... · Bersihkan titik liar, objek kosong & teks kosong',
      icon: <Sparkles className="w-4 h-4 text-[#FF9A00]" />,
    },
  };

  const meta = META[kind];

  return (
    <div
      className="fixed inset-0 bg-black/55 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={meta.title}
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
          <div className="flex items-center gap-2 min-w-0">
            {meta.icon}
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[#F2F2F2] truncate">{meta.title}</h2>
              <p className="text-[10px] text-[#A0A0A0] truncate">
                {selectionCount} objek · {meta.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label={`Tutup dialog ${meta.title}`}
            onClick={handleClose}
            className="p-1 rounded text-[#A0A0A0] hover:text-white hover:bg-[#323232] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5">
          {kind === 'simplify' && (
            <>
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-[#A0A0A0]">Simplify Curve (Presisi)</span>
                  <span className="font-mono-num text-[#FF9A00] font-semibold">
                    {curvePrecision}%
                  </span>
                </div>
                <input
                  aria-label="Simplify Curve Precision"
                  type="range"
                  min={0}
                  max={100}
                  value={curvePrecision}
                  onChange={(e) => setCurvePrecision(Number(e.target.value))}
                  className="w-full accent-[#FF9A00]"
                />
                <div className="flex justify-between text-[10px] text-[#8E8E8E] mt-0.5">
                  <span>Minimum Points</span>
                  <span>Maximum Precision</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-[#A0A0A0]">Corner Point Angle Threshold</span>
                  <span className="font-mono-num text-white">{angleThreshold}°</span>
                </div>
                <input
                  aria-label="Corner Angle Threshold"
                  type="range"
                  min={15}
                  max={175}
                  value={angleThreshold}
                  onChange={(e) => setAngleThreshold(Number(e.target.value))}
                  className="w-full accent-[#FF9A00]"
                />
              </div>

              <label className="flex items-center gap-2 text-[#D6D6D6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={straightLines}
                  onChange={(e) => setStraightLines(e.target.checked)}
                  className="accent-[#FF9A00]"
                />
                <span>Convert to Straight Lines (Garis lurus poligon)</span>
              </label>

              {simplifyPointStats && (
                <div className="px-3 py-2 rounded bg-[#1E1E1E] border border-[#383838] flex items-center justify-between text-[11px]">
                  <span className="text-[#A0A0A0]">Jumlah Titik Anchor:</span>
                  <span className="font-mono-num text-[#F2F2F2]">
                    {simplifyPointStats.before} pts →{' '}
                    <strong className="text-[#FF9A00]">{simplifyPointStats.after} pts</strong>
                  </span>
                </div>
              )}
            </>
          )}

          {kind === 'average' && (
            <div className="space-y-2">
              <span className="block text-[11px] text-[#A0A0A0]">Axis (Sumbu Perataan Anchor)</span>
              {(
                [
                  { id: 'horizontal', label: 'Horizontal Only (Sejajar Y / Rata Mendatar)' },
                  { id: 'vertical', label: 'Vertical Only (Sejajar X / Rata Tegak)' },
                  { id: 'both', label: 'Both (Pusatkan X & Y ke satu titik)' },
                ] as const
              ).map((opt) => (
                <label
                  key={opt.id}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded border cursor-pointer ${
                    avgAxis === opt.id
                      ? 'bg-[#FF9A00]/15 border-[#FF9A00] text-white'
                      : 'bg-[#1E1E1E] border-[#454545] text-[#D1D5DB]'
                  }`}
                >
                  <input
                    type="radio"
                    name="avg-axis"
                    checked={avgAxis === opt.id}
                    onChange={() => setAvgAxis(opt.id)}
                    className="accent-[#FF9A00]"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          )}

          {kind === 'splitGrid' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-[11px] text-[#A0A0A0] mb-1">Rows (Baris)</span>
                  <input
                    aria-label="Grid Rows"
                    type="number"
                    min={1}
                    max={24}
                    value={gridRows}
                    autoFocus
                    onChange={(e) => setGridRows(Math.max(1, Math.min(24, Number(e.target.value) || 1)))}
                    className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-2.5 py-1.5 font-mono-num text-white"
                  />
                </label>
                <label className="block">
                  <span className="block text-[11px] text-[#A0A0A0] mb-1">Columns (Kolom)</span>
                  <input
                    aria-label="Grid Columns"
                    type="number"
                    min={1}
                    max={24}
                    value={gridCols}
                    onChange={(e) => setGridCols(Math.max(1, Math.min(24, Number(e.target.value) || 1)))}
                    className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-2.5 py-1.5 font-mono-num text-white"
                  />
                </label>
                <label className="block">
                  <span className="block text-[11px] text-[#A0A0A0] mb-1">Row Gutter (px)</span>
                  <input
                    aria-label="Row Gutter px"
                    type="number"
                    min={0}
                    max={200}
                    value={rowGutter}
                    onChange={(e) => setRowGutter(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-2.5 py-1.5 font-mono-num text-white"
                  />
                </label>
                <label className="block">
                  <span className="block text-[11px] text-[#A0A0A0] mb-1">Column Gutter (px)</span>
                  <input
                    aria-label="Column Gutter px"
                    type="number"
                    min={0}
                    max={200}
                    value={colGutter}
                    onChange={(e) => setColGutter(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-2.5 py-1.5 font-mono-num text-white"
                  />
                </label>
              </div>
              <label className="flex items-center gap-2 text-[#D6D6D6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={addGuides}
                  onChange={(e) => setAddGuides(e.target.checked)}
                  className="accent-[#FF9A00]"
                />
                <span>Add Guides (Tambahkan garis bantu kisi)</span>
              </label>
            </>
          )}

          {kind === 'objectsOnPath' && (
            <>
              <div className="px-2.5 py-2 rounded bg-[#1E1E1E] border border-[#383838] text-[11px] text-[#D1D5DB]">
                Jalur Spine: <strong className="text-[#FF9A00]">{onPathSpineName || 'Path Terpilih'}</strong>{' '}
                · {onPathItemCount === 1 ? '1 objek (mode duplikasi)' : `${onPathItemCount} objek didistribusikan`}
              </div>

              {onPathItemCount === 1 && (
                <label className="block">
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="text-[#A0A0A0]">Jumlah Objek di Jalur (Repeat)</span>
                    <span className="font-mono-num text-[#FF9A00] font-semibold">{repeatCount}×</span>
                  </div>
                  <input
                    aria-label="Objects on Path Repeat Count"
                    type="range"
                    min={2}
                    max={32}
                    value={repeatCount}
                    onChange={(e) => setRepeatCount(Number(e.target.value))}
                    className="w-full accent-[#FF9A00]"
                  />
                </label>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="block text-[11px] text-[#A0A0A0] mb-1">Start Offset (%)</span>
                  <input
                    aria-label="Start Offset Percent"
                    type="number"
                    min={0}
                    max={90}
                    value={startOffsetPct}
                    onChange={(e) => setStartOffsetPct(Math.max(0, Math.min(90, Number(e.target.value) || 0)))}
                    className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-2 py-1.5 font-mono-num text-white"
                  />
                </label>
                <label className="block">
                  <span className="block text-[11px] text-[#A0A0A0] mb-1">End Margin (%)</span>
                  <input
                    aria-label="End Margin Percent"
                    type="number"
                    min={0}
                    max={90}
                    value={endMarginPct}
                    onChange={(e) => setEndMarginPct(Math.max(0, Math.min(90, Number(e.target.value) || 0)))}
                    className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-2 py-1.5 font-mono-num text-white"
                  />
                </label>
              </div>

              <label className="block">
                <span className="block text-[11px] text-[#A0A0A0] mb-1">Rotation Offset (°)</span>
                <input
                  aria-label="Rotation Offset Degrees"
                  type="number"
                  min={-180}
                  max={180}
                  value={rotationOffsetDeg}
                  onChange={(e) => setRotationOffsetDeg(Number(e.target.value) || 0)}
                  className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-2 py-1.5 font-mono-num text-white"
                />
              </label>

              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-[#D6D6D6] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={followTangent}
                    onChange={(e) => setFollowTangent(e.target.checked)}
                    className="accent-[#FF9A00]"
                  />
                  <span>Follow Path Tangent (Putar mengikuti arah kurva)</span>
                </label>
                <label className="flex items-center gap-2 text-[#D6D6D6] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={keepSpine}
                    onChange={(e) => setKeepSpine(e.target.checked)}
                    className="accent-[#FF9A00]"
                  />
                  <span>Keep Spine Path (Pertahankan garis jalur asli)</span>
                </label>
              </div>
            </>
          )}

          {kind === 'cleanUp' && (
            <div className="space-y-2">
              <span className="block text-[11px] text-[#A0A0A0]">Delete (Elemen yang dihapus):</span>
              <label className="flex items-center gap-2 text-[#D6D6D6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={cleanStray}
                  onChange={(e) => setCleanStray(e.target.checked)}
                  className="accent-[#FF9A00]"
                />
                <span>Stray Points (Titik anchor tunggal / garis 0px)</span>
              </label>
              <label className="flex items-center gap-2 text-[#D6D6D6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={cleanUnpainted}
                  onChange={(e) => setCleanUnpainted(e.target.checked)}
                  className="accent-[#FF9A00]"
                />
                <span>Unpainted Objects (Tanpa fill & tanpa stroke)</span>
              </label>
              <label className="flex items-center gap-2 text-[#D6D6D6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={cleanEmptyText}
                  onChange={(e) => setCleanEmptyText(e.target.checked)}
                  className="accent-[#FF9A00]"
                />
                <span>Empty Text Paths (Objek teks kosong)</span>
              </label>
            </div>
          )}

          {kind !== 'cleanUp' && (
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
            </label>
          )}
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
            className="px-4 py-1.5 rounded bg-[#FF9A00] hover:bg-[#FF5A1F] text-[#1E1E1E] font-semibold"
          >
            OK
          </button>
        </div>
      </form>
    </div>
  );
};
