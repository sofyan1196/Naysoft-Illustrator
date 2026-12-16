import React from 'react';
import {
  ArrowRight,
  Box,
  ChevronDown,
  ChevronUp,
  Copy,
  Expand,
  Eye,
  EyeOff,
  Layers,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { getEffectiveAppearance, syncPrimaryStyleFromAppearance } from '../vector/advancedEffects';
import {
  AppearanceConfig,
  AppearanceFillLayer,
  AppearanceStrokeLayer,
  ArrowheadType,
  BlendMode,
  EffectsConfig,
  FreeformGradientData,
  GradientFill,
  StrokeAlign,
  VectorObject,
} from '../vector/types';

interface AppearancePanelProps {
  primary: VectorObject;
  onUpdatePrimary: (updater: (obj: VectorObject) => VectorObject, label?: string) => void;
  onExpandAppearance?: () => void;
}

const ARROW_OPTIONS: Array<{ value: ArrowheadType; label: string }> = [
  { value: 'none', label: 'Tanpa Ujung' },
  { value: 'triangle', label: 'Panah Segitiga' },
  { value: 'open', label: 'Panah Terbuka' },
  { value: 'diamond', label: 'Berlian' },
  { value: 'circle', label: 'Lingkaran' },
  { value: 'square', label: 'Persegi' },
];

const BLEND_MODES: BlendMode[] = ['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten'];

export const AppearancePanel: React.FC<AppearancePanelProps> = ({
  primary,
  onUpdatePrimary,
  onExpandAppearance,
}) => {
  const appearance = getEffectiveAppearance(primary);
  const effects: EffectsConfig = primary.effects ?? {};

  const applyAppearance = (nextApp: AppearanceConfig, label = 'Ubah Appearance') => {
    onUpdatePrimary((obj) => syncPrimaryStyleFromAppearance(obj, nextApp), label);
  };

  const applyEffects = (patch: Partial<EffectsConfig>, label = 'Ubah Live Effect') => {
    onUpdatePrimary(
      (obj) => ({
        ...obj,
        effects: {
          ...(obj.effects ?? {}),
          ...patch,
        },
      }),
      label
    );
  };

  const addFillLayer = () => {
    const newFill: AppearanceFillLayer = {
      id: `fill_${Date.now().toString(36)}`,
      visible: true,
      fill: '#2F80ED',
      gradient: null,
      freeformGradient: null,
      patternId: null,
      opacity: 1,
      blendMode: 'normal',
    };
    applyAppearance({ ...appearance, fills: [...appearance.fills, newFill] }, 'Tambah Fill Appearance');
  };

  const addStrokeLayer = () => {
    const newStroke: AppearanceStrokeLayer = {
      id: `stroke_${Date.now().toString(36)}`,
      visible: true,
      stroke: '#111827',
      strokeGradient: null,
      strokeWidth: 2,
      strokeDash: 'solid',
      strokeCap: 'round',
      strokeJoin: 'round',
      strokeAlign: 'center',
      arrowStart: 'none',
      arrowEnd: 'none',
      arrowScale: 1,
      opacity: 1,
      blendMode: 'normal',
    };
    applyAppearance({ ...appearance, strokes: [...appearance.strokes, newStroke] }, 'Tambah Stroke Appearance');
  };

  const updateFillLayer = (idx: number, patch: Partial<AppearanceFillLayer>, label = 'Ubah Fill Appearance') => {
    const nextFills = appearance.fills.map((f, i) => (i === idx ? { ...f, ...patch } : f));
    applyAppearance({ ...appearance, fills: nextFills }, label);
  };

  const updateStrokeLayer = (idx: number, patch: Partial<AppearanceStrokeLayer>, label = 'Ubah Stroke Appearance') => {
    const nextStrokes = appearance.strokes.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    applyAppearance({ ...appearance, strokes: nextStrokes }, label);
  };

  const moveFill = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= appearance.fills.length) return;
    const arr = [...appearance.fills];
    const [item] = arr.splice(idx, 1);
    arr.splice(nextIdx, 0, item);
    applyAppearance({ ...appearance, fills: arr }, 'Urutkan Fill Appearance');
  };

  const moveStroke = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= appearance.strokes.length) return;
    const arr = [...appearance.strokes];
    const [item] = arr.splice(idx, 1);
    arr.splice(nextIdx, 0, item);
    applyAppearance({ ...appearance, strokes: arr }, 'Urutkan Stroke Appearance');
  };

  const defaultFreeform = (): FreeformGradientData => ({
    enabled: true,
    points: [
      { id: 'ff_1', x: 0.2, y: 0.25, color: '#2F80ED', radius: 0.7 },
      { id: 'ff_2', x: 0.8, y: 0.3, color: '#FF9A00', radius: 0.7 },
      { id: 'ff_3', x: 0.5, y: 0.82, color: '#10B981', radius: 0.75 },
    ],
  });

  const defaultGradient = (): GradientFill => ({
    type: 'linear',
    angle: 90,
    stops: [
      { offset: 0, color: '#2F80ED' },
      { offset: 100, color: '#8B5CF6' },
    ],
  });

  return (
    <div className="space-y-3 border border-[#32353D] rounded-lg bg-[#141518] p-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-[#38BDF8]" />
          <span className="text-[11px] font-semibold text-white">Appearance Engine</span>
        </div>
        {onExpandAppearance && (
          <button
            type="button"
            onClick={onExpandAppearance}
            className="px-2 py-0.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#38BDF8] inline-flex items-center gap-1 whitespace-nowrap"
            title="Expand multi-fill, stroke align, arrowheads, 3D, repeater, dan efek menjadi path vektor terpisah"
          >
            <Expand className="w-3 h-3" /> Expand
          </button>
        )}
      </div>

      {/* Multi-Fill Stack */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-medium text-[#9CA3AF]">
            Lapisan Fill ({appearance.fills.length})
          </span>
          <button
            type="button"
            onClick={addFillLayer}
            className="px-1.5 py-0.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB] inline-flex items-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3 h-3" /> Tambah Fill
          </button>
        </div>

        {appearance.fills.map((fl, idx) => {
          const fillMode = fl.freeformGradient?.enabled
            ? 'freeform'
            : fl.gradient
            ? 'gradient'
            : 'solid';
          return (
            <div
              key={fl.id}
              className="p-2 rounded bg-[#1C1D21] border border-[#2A2D34] space-y-1.5"
            >
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <button
                    type="button"
                    aria-label={fl.visible ? 'Sembunyikan Fill' : 'Tampilkan Fill'}
                    onClick={() => updateFillLayer(idx, { visible: !fl.visible })}
                    className="text-[#9CA3AF] hover:text-white"
                  >
                    {fl.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3 opacity-50" />}
                  </button>
                  <input
                    type="color"
                    aria-label={`Warna Fill ${idx + 1}`}
                    value={fl.fill ?? '#2F80ED'}
                    onChange={(e) =>
                      updateFillLayer(idx, {
                        fill: e.target.value,
                        gradient: null,
                        freeformGradient: null,
                      })
                    }
                    className="w-5 h-5 rounded border border-[#32353D] bg-transparent cursor-pointer"
                  />
                  <select
                    value={fillMode}
                    aria-label={`Tipe Fill ${idx + 1}`}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === 'solid') {
                        updateFillLayer(idx, {
                          fill: fl.fill ?? '#2F80ED',
                          gradient: null,
                          freeformGradient: null,
                        });
                      } else if (v === 'gradient') {
                        updateFillLayer(idx, {
                          gradient: fl.gradient ?? defaultGradient(),
                          freeformGradient: null,
                        });
                      } else {
                        updateFillLayer(idx, {
                          freeformGradient: fl.freeformGradient ?? defaultFreeform(),
                          gradient: null,
                        });
                      }
                    }}
                    className="bg-[#141518] border border-[#32353D] rounded px-1.5 py-0.5 text-[10px] text-[#E5E7EB]"
                  >
                    <option value="solid">Solid</option>
                    <option value="gradient">Gradien</option>
                    <option value="freeform">Freeform</option>
                  </select>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    aria-label="Naikkan Fill"
                    onClick={() => moveFill(idx, -1)}
                    disabled={idx === 0}
                    className="p-0.5 rounded text-[#9CA3AF] hover:text-white disabled:opacity-30"
                  >
                    <ChevronUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    aria-label="Turunkan Fill"
                    onClick={() => moveFill(idx, 1)}
                    disabled={idx === appearance.fills.length - 1}
                    className="p-0.5 rounded text-[#9CA3AF] hover:text-white disabled:opacity-30"
                  >
                    <ChevronDown className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Hapus Fill ${idx + 1}`}
                    onClick={() =>
                      applyAppearance(
                        { ...appearance, fills: appearance.fills.filter((_, i) => i !== idx) },
                        'Hapus Fill Appearance'
                      )
                    }
                    className="p-0.5 rounded text-[#9CA3AF] hover:text-red-400"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {fl.freeformGradient?.enabled && (
                <div className="pt-1 border-t border-[#2A2D34] space-y-1">
                  <div className="flex items-center justify-between text-[9px] text-[#9CA3AF]">
                    <span>Titik Freeform ({fl.freeformGradient.points.length})</span>
                    <button
                      type="button"
                      onClick={() => {
                        const pts = fl.freeformGradient?.points ?? [];
                        updateFillLayer(idx, {
                          freeformGradient: {
                            enabled: true,
                            points: [
                              ...pts,
                              {
                                id: `ff_${Date.now().toString(36)}`,
                                x: 0.5,
                                y: 0.5,
                                color: '#EC4899',
                                radius: 0.65,
                              },
                            ],
                          },
                        });
                      }}
                      className="text-[#38BDF8] hover:underline"
                    >
                      + Titik
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-1">
                    {fl.freeformGradient.points.map((pt, pIdx) => (
                      <div key={pt.id} className="flex items-center gap-1.5 text-[9px]">
                        <input
                          type="color"
                          value={pt.color}
                          onChange={(e) => {
                            const nextPts = fl.freeformGradient!.points.map((p, pi) =>
                              pi === pIdx ? { ...p, color: e.target.value } : p
                            );
                            updateFillLayer(idx, {
                              freeformGradient: { enabled: true, points: nextPts },
                            });
                          }}
                          className="w-4 h-4 rounded bg-transparent border border-[#32353D]"
                        />
                        <label className="text-[#9CA3AF] flex items-center gap-0.5">
                          X
                          <input
                            type="number"
                            min={0}
                            max={1}
                            step={0.05}
                            value={pt.x}
                            onChange={(e) => {
                              const nextPts = fl.freeformGradient!.points.map((p, pi) =>
                                pi === pIdx ? { ...p, x: Number(e.target.value) } : p
                              );
                              updateFillLayer(idx, {
                                freeformGradient: { enabled: true, points: nextPts },
                              });
                            }}
                            className="w-10 bg-[#141518] border border-[#32353D] rounded px-1 text-white tabular-nums"
                          />
                        </label>
                        <label className="text-[#9CA3AF] flex items-center gap-0.5">
                          Y
                          <input
                            type="number"
                            min={0}
                            max={1}
                            step={0.05}
                            value={pt.y}
                            onChange={(e) => {
                              const nextPts = fl.freeformGradient!.points.map((p, pi) =>
                                pi === pIdx ? { ...p, y: Number(e.target.value) } : p
                              );
                              updateFillLayer(idx, {
                                freeformGradient: { enabled: true, points: nextPts },
                              });
                            }}
                            className="w-10 bg-[#141518] border border-[#32353D] rounded px-1 text-white tabular-nums"
                          />
                        </label>
                        {fl.freeformGradient!.points.length > 2 && (
                          <button
                            type="button"
                            onClick={() => {
                              const nextPts = fl.freeformGradient!.points.filter((_, pi) => pi !== pIdx);
                              updateFillLayer(idx, {
                                freeformGradient: { enabled: true, points: nextPts },
                              });
                            }}
                            className="ml-auto text-[#9CA3AF] hover:text-red-400"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 text-[9px] text-[#9CA3AF]">
                <select
                  value={fl.blendMode}
                  onChange={(e) => updateFillLayer(idx, { blendMode: e.target.value as BlendMode })}
                  className="bg-[#141518] border border-[#32353D] rounded px-1 py-0.5 text-[9px] text-[#E5E7EB]"
                >
                  {BLEND_MODES.map((bm) => (
                    <option key={bm} value={bm}>
                      {bm}
                    </option>
                  ))}
                </select>
                <span className="tabular-nums">{Math.round((fl.opacity ?? 1) * 100)}%</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={fl.opacity ?? 1}
                  onChange={(e) => updateFillLayer(idx, { opacity: Number(e.target.value) })}
                  className="flex-1 accent-[#2F80ED]"
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Multi-Stroke Stack with Align & Arrowheads */}
      <div className="space-y-1.5 pt-2 border-t border-[#2A2D34]">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-medium text-[#9CA3AF]">
            Lapisan Stroke ({appearance.strokes.length})
          </span>
          <button
            type="button"
            onClick={addStrokeLayer}
            className="px-1.5 py-0.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#E5E7EB] inline-flex items-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3 h-3" /> Tambah Stroke
          </button>
        </div>

        {appearance.strokes.map((st, idx) => (
          <div
            key={st.id}
            className="p-2 rounded bg-[#1C1D21] border border-[#2A2D34] space-y-1.5"
          >
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  aria-label={st.visible ? 'Sembunyikan Stroke' : 'Tampilkan Stroke'}
                  onClick={() => updateStrokeLayer(idx, { visible: !st.visible })}
                  className="text-[#9CA3AF] hover:text-white"
                >
                  {st.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3 opacity-50" />}
                </button>
                <input
                  type="color"
                  aria-label={`Warna Stroke ${idx + 1}`}
                  value={st.stroke ?? '#111827'}
                  onChange={(e) =>
                    updateStrokeLayer(idx, { stroke: e.target.value, strokeGradient: null })
                  }
                  className="w-5 h-5 rounded border border-[#32353D] bg-transparent cursor-pointer"
                />
                <input
                  type="number"
                  min={0.25}
                  max={60}
                  step={0.5}
                  value={st.strokeWidth}
                  onChange={(e) =>
                    updateStrokeLayer(idx, { strokeWidth: Math.max(0.25, Number(e.target.value)) })
                  }
                  className="w-12 bg-[#141518] border border-[#32353D] rounded px-1 py-0.5 text-[10px] text-white tabular-nums"
                  title="Tebal Stroke (px)"
                />
                <button
                  type="button"
                  onClick={() =>
                    updateStrokeLayer(idx, {
                      strokeGradient: st.strokeGradient ? null : defaultGradient(),
                    })
                  }
                  className={`px-1.5 py-0.5 rounded text-[9px] whitespace-nowrap ${
                    st.strokeGradient
                      ? 'bg-[#2F80ED] text-white'
                      : 'bg-[#141518] border border-[#32353D] text-[#9CA3AF] hover:text-white'
                  }`}
                  title="Aktifkan Gradien pada Stroke"
                >
                  Grad
                </button>
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => moveStroke(idx, -1)}
                  disabled={idx === 0}
                  className="p-0.5 rounded text-[#9CA3AF] hover:text-white disabled:opacity-30"
                >
                  <ChevronUp className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => moveStroke(idx, 1)}
                  disabled={idx === appearance.strokes.length - 1}
                  className="p-0.5 rounded text-[#9CA3AF] hover:text-white disabled:opacity-30"
                >
                  <ChevronDown className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyAppearance(
                      { ...appearance, strokes: appearance.strokes.filter((_, i) => i !== idx) },
                      'Hapus Stroke Appearance'
                    )
                  }
                  className="p-0.5 rounded text-[#9CA3AF] hover:text-red-400"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>

            {st.strokeGradient && (
              <div className="flex items-center gap-1.5 text-[9px] text-[#9CA3AF]">
                <span>Grad Stroke:</span>
                <input
                  type="color"
                  value={st.strokeGradient.stops[0]?.color ?? '#2F80ED'}
                  onChange={(e) => {
                    const stops = [...st.strokeGradient!.stops];
                    stops[0] = { ...stops[0], color: e.target.value };
                    updateStrokeLayer(idx, { strokeGradient: { ...st.strokeGradient!, stops } });
                  }}
                  className="w-4 h-4 rounded bg-transparent border border-[#32353D]"
                />
                <input
                  type="color"
                  value={st.strokeGradient.stops[1]?.color ?? '#8B5CF6'}
                  onChange={(e) => {
                    const stops = [...st.strokeGradient!.stops];
                    stops[1] = { ...(stops[1] ?? { offset: 100 }), color: e.target.value };
                    updateStrokeLayer(idx, { strokeGradient: { ...st.strokeGradient!, stops } });
                  }}
                  className="w-4 h-4 rounded bg-transparent border border-[#32353D]"
                />
                <input
                  type="number"
                  min={0}
                  max={360}
                  value={st.strokeGradient.angle}
                  onChange={(e) =>
                    updateStrokeLayer(idx, {
                      strokeGradient: { ...st.strokeGradient!, angle: Number(e.target.value) },
                    })
                  }
                  className="w-11 bg-[#141518] border border-[#32353D] rounded px-1 text-white tabular-nums"
                  title="Sudut Gradien Stroke"
                />
              </div>
            )}

            {/* Stroke Align: Inside / Center / Outside */}
            <div className="flex items-center justify-between gap-1 text-[9px]">
              <span className="text-[#9CA3AF]">Posisi:</span>
              <div className="flex items-center gap-0.5 bg-[#141518] p-0.5 rounded border border-[#2A2D34]">
                {(['inside', 'center', 'outside'] as StrokeAlign[]).map((align) => (
                  <button
                    key={align}
                    type="button"
                    onClick={() => updateStrokeLayer(idx, { strokeAlign: align }, 'Ubah Posisi Stroke')}
                    className={`px-1.5 py-0.5 rounded capitalize whitespace-nowrap ${
                      (st.strokeAlign ?? 'center') === align
                        ? 'bg-[#2F80ED] text-white'
                        : 'text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {align}
                  </button>
                ))}
              </div>
            </div>

            {/* Arrowheads */}
            <div className="grid grid-cols-2 gap-1 text-[9px]">
              <label className="space-y-0.5">
                <span className="text-[#9CA3AF] flex items-center gap-0.5">
                  <ArrowRight className="w-2.5 h-2.5 rotate-180" /> Ujung Awal
                </span>
                <select
                  value={st.arrowStart ?? 'none'}
                  onChange={(e) =>
                    updateStrokeLayer(idx, { arrowStart: e.target.value as ArrowheadType }, 'Ubah Arrowhead Awal')
                  }
                  className="w-full bg-[#141518] border border-[#32353D] rounded px-1 py-0.5 text-[9px] text-[#E5E7EB]"
                >
                  {ARROW_OPTIONS.map((ao) => (
                    <option key={ao.value} value={ao.value}>
                      {ao.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-0.5">
                <span className="text-[#9CA3AF] flex items-center gap-0.5">
                  <ArrowRight className="w-2.5 h-2.5" /> Ujung Akhir
                </span>
                <select
                  value={st.arrowEnd ?? 'none'}
                  onChange={(e) =>
                    updateStrokeLayer(idx, { arrowEnd: e.target.value as ArrowheadType }, 'Ubah Arrowhead Akhir')
                  }
                  className="w-full bg-[#141518] border border-[#32353D] rounded px-1 py-0.5 text-[9px] text-[#E5E7EB]"
                >
                  {ARROW_OPTIONS.map((ao) => (
                    <option key={ao.value} value={ao.value}>
                      {ao.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        ))}
      </div>

      {/* Live Effects Stack: Glows, Roughen, ZigZag, Live Offset, Repeater, 3D Extrude */}
      <div className="space-y-2 pt-2 border-t border-[#2A2D34]">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#FF9A00]" />
          <span className="text-[10px] font-semibold text-white">Live Effects & Generator</span>
        </div>

        {/* Outer Glow & Inner Glow */}
        <div className="grid grid-cols-2 gap-1.5 text-[10px]">
          <button
            type="button"
            onClick={() =>
              applyEffects({
                outerGlow: effects.outerGlow?.enabled
                  ? { ...effects.outerGlow, enabled: false }
                  : { enabled: true, color: '#38BDF8', blur: 10, opacity: 0.8 },
              })
            }
            className={`px-2 py-1 rounded border text-left whitespace-nowrap ${
              effects.outerGlow?.enabled
                ? 'bg-[#2F80ED]/20 border-[#2F80ED] text-white'
                : 'bg-[#1C1D21] border-[#32353D] text-[#9CA3AF]'
            }`}
          >
            Outer Glow
          </button>
          <button
            type="button"
            onClick={() =>
              applyEffects({
                innerGlow: effects.innerGlow?.enabled
                  ? { ...effects.innerGlow, enabled: false }
                  : { enabled: true, color: '#FDE047', blur: 8, opacity: 0.75 },
              })
            }
            className={`px-2 py-1 rounded border text-left whitespace-nowrap ${
              effects.innerGlow?.enabled
                ? 'bg-[#2F80ED]/20 border-[#2F80ED] text-white'
                : 'bg-[#1C1D21] border-[#32353D] text-[#9CA3AF]'
            }`}
          >
            Inner Glow
          </button>
        </div>

        {effects.outerGlow?.enabled && (
          <div className="p-1.5 rounded bg-[#1C1D21] border border-[#2A2D34] flex items-center gap-1.5 text-[9px]">
            <span className="text-[#9CA3AF]">Outer:</span>
            <input
              type="color"
              value={effects.outerGlow.color}
              onChange={(e) =>
                applyEffects({ outerGlow: { ...effects.outerGlow!, color: e.target.value } })
              }
              className="w-4 h-4 rounded bg-transparent border border-[#32353D]"
            />
            <input
              type="range"
              min={1}
              max={32}
              value={effects.outerGlow.blur}
              onChange={(e) =>
                applyEffects({ outerGlow: { ...effects.outerGlow!, blur: Number(e.target.value) } })
              }
              className="flex-1 accent-[#2F80ED]"
            />
            <span className="tabular-nums text-white">{effects.outerGlow.blur}px</span>
          </div>
        )}

        {effects.innerGlow?.enabled && (
          <div className="p-1.5 rounded bg-[#1C1D21] border border-[#2A2D34] flex items-center gap-1.5 text-[9px]">
            <span className="text-[#9CA3AF]">Inner:</span>
            <input
              type="color"
              value={effects.innerGlow.color}
              onChange={(e) =>
                applyEffects({ innerGlow: { ...effects.innerGlow!, color: e.target.value } })
              }
              className="w-4 h-4 rounded bg-transparent border border-[#32353D]"
            />
            <input
              type="range"
              min={1}
              max={28}
              value={effects.innerGlow.blur}
              onChange={(e) =>
                applyEffects({ innerGlow: { ...effects.innerGlow!, blur: Number(e.target.value) } })
              }
              className="flex-1 accent-[#2F80ED]"
            />
            <span className="tabular-nums text-white">{effects.innerGlow.blur}px</span>
          </div>
        )}

        {/* Distortion Effects: Roughen, ZigZag, Live Offset */}
        <div className="grid grid-cols-3 gap-1 text-[10px]">
          <button
            type="button"
            onClick={() =>
              applyEffects({
                roughen: effects.roughen?.enabled
                  ? { ...effects.roughen, enabled: false }
                  : { enabled: true, size: 6, detail: 4, pointType: 'corner' },
              })
            }
            className={`px-1.5 py-1 rounded border whitespace-nowrap ${
              effects.roughen?.enabled
                ? 'bg-[#FF9A00]/20 border-[#FF9A00] text-white'
                : 'bg-[#1C1D21] border-[#32353D] text-[#9CA3AF]'
            }`}
          >
            Roughen
          </button>
          <button
            type="button"
            onClick={() =>
              applyEffects({
                zigzag: effects.zigzag?.enabled
                  ? { ...effects.zigzag, enabled: false }
                  : { enabled: true, size: 6, ridges: 4, pointType: 'corner' },
              })
            }
            className={`px-1.5 py-1 rounded border whitespace-nowrap ${
              effects.zigzag?.enabled
                ? 'bg-[#FF9A00]/20 border-[#FF9A00] text-white'
                : 'bg-[#1C1D21] border-[#32353D] text-[#9CA3AF]'
            }`}
          >
            ZigZag
          </button>
          <button
            type="button"
            onClick={() =>
              applyEffects({
                liveOffsetPath: effects.liveOffsetPath?.enabled
                  ? { ...effects.liveOffsetPath, enabled: false }
                  : {
                      enabled: true,
                      offset: effects.liveOffsetPath?.offset ?? 12,
                      joins: effects.liveOffsetPath?.joins ?? 'miter',
                      miterLimit: effects.liveOffsetPath?.miterLimit ?? 4,
                    },
              })
            }
            className={`px-1.5 py-1 rounded border whitespace-nowrap ${
              effects.liveOffsetPath?.enabled
                ? 'bg-[#FF9A00]/20 border-[#FF9A00] text-white'
                : 'bg-[#1C1D21] border-[#32353D] text-[#9CA3AF]'
            }`}
          >
            Offset Live
          </button>
        </div>

        {effects.roughen?.enabled && (
          <div className="p-1.5 rounded bg-[#1C1D21] border border-[#2A2D34] space-y-1 text-[9px] text-[#9CA3AF]">
            <div className="flex items-center gap-1.5">
              <span>Ukuran</span>
              <input
                type="range"
                min={1}
                max={24}
                value={effects.roughen.size}
                onChange={(e) =>
                  applyEffects({ roughen: { ...effects.roughen!, size: Number(e.target.value) } })
                }
                className="flex-1 accent-[#FF9A00]"
              />
              <span className="tabular-nums text-white">{effects.roughen.size}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span>Detail</span>
              <input
                type="range"
                min={1}
                max={12}
                value={effects.roughen.detail}
                onChange={(e) =>
                  applyEffects({ roughen: { ...effects.roughen!, detail: Number(e.target.value) } })
                }
                className="flex-1 accent-[#FF9A00]"
              />
              <span className="tabular-nums text-white">{effects.roughen.detail}</span>
            </div>
          </div>
        )}

        {effects.zigzag?.enabled && (
          <div className="p-1.5 rounded bg-[#1C1D21] border border-[#2A2D34] space-y-1 text-[9px] text-[#9CA3AF]">
            <div className="flex items-center gap-1.5">
              <span>Tinggi</span>
              <input
                type="range"
                min={1}
                max={28}
                value={effects.zigzag.size}
                onChange={(e) =>
                  applyEffects({ zigzag: { ...effects.zigzag!, size: Number(e.target.value) } })
                }
                className="flex-1 accent-[#FF9A00]"
              />
              <span className="tabular-nums text-white">{effects.zigzag.size}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span>Gerigi</span>
              <input
                type="range"
                min={1}
                max={14}
                value={effects.zigzag.ridges}
                onChange={(e) =>
                  applyEffects({ zigzag: { ...effects.zigzag!, ridges: Number(e.target.value) } })
                }
                className="flex-1 accent-[#FF9A00]"
              />
              <span className="tabular-nums text-white">{effects.zigzag.ridges}</span>
            </div>
          </div>
        )}

        {effects.liveOffsetPath?.enabled && (
          <div className="p-1.5 rounded bg-[#1C1D21] border border-[#2A2D34] space-y-1.5 text-[9px] text-[#9CA3AF]">
            <div className="flex items-center gap-1.5">
              <span>Offset (px)</span>
              <input
                aria-label="Live Offset Path jarak px"
                type="range"
                min={-60}
                max={80}
                value={effects.liveOffsetPath.offset}
                onChange={(e) =>
                  applyEffects({
                    liveOffsetPath: { ...effects.liveOffsetPath!, offset: Number(e.target.value) },
                  })
                }
                className="flex-1 accent-[#FF9A00]"
              />
              <span className="tabular-nums text-white">{effects.liveOffsetPath.offset}px</span>
            </div>
            <div className="flex items-center gap-1">
              <span>Joins</span>
              {(['miter', 'round', 'bevel'] as const).map((j) => {
                const activeJoin = (effects.liveOffsetPath?.joins ?? 'miter') === j;
                return (
                  <button
                    key={j}
                    type="button"
                    onClick={() =>
                      applyEffects({
                        liveOffsetPath: { ...effects.liveOffsetPath!, joins: j },
                      })
                    }
                    className={`flex-1 py-0.5 rounded border capitalize ${
                      activeJoin
                        ? 'bg-[#FF9A00]/20 border-[#FF9A00] text-white'
                        : 'bg-[#141518] border-[#32353D] text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {j}
                  </button>
                );
              })}
              <input
                aria-label="Live Offset Miter Limit"
                type="number"
                min={1}
                max={50}
                disabled={(effects.liveOffsetPath.joins ?? 'miter') !== 'miter'}
                value={effects.liveOffsetPath.miterLimit ?? 4}
                onChange={(e) =>
                  applyEffects({
                    liveOffsetPath: {
                      ...effects.liveOffsetPath!,
                      miterLimit: Math.max(1, Number(e.target.value) || 4),
                    },
                  })
                }
                title="Miter Limit"
                className="w-10 bg-[#141518] border border-[#32353D] rounded px-1 py-0.5 text-center font-mono-num text-white disabled:opacity-40"
              />
            </div>
          </div>
        )}

        {/* Live Repeater & 3D Extrude */}
        <div className="grid grid-cols-2 gap-1.5 text-[10px]">
          <button
            type="button"
            onClick={() =>
              applyEffects({
                repeater: effects.repeater?.enabled
                  ? { ...effects.repeater, enabled: false }
                  : {
                      enabled: true,
                      mode: 'radial',
                      count: 6,
                      radius: 64,
                      angleSpan: 360,
                      rows: 3,
                      cols: 3,
                      spacingX: 70,
                      spacingY: 70,
                      mirrorAxis: 'horizontal',
                      mirrorOffset: 18,
                    },
              }, 'Toggle Live Repeater')
            }
            className={`px-2 py-1 rounded border inline-flex items-center justify-center gap-1 whitespace-nowrap ${
              effects.repeater?.enabled
                ? 'bg-[#2F80ED]/20 border-[#2F80ED] text-white'
                : 'bg-[#1C1D21] border-[#32353D] text-[#9CA3AF]'
            }`}
          >
            <Copy className="w-3 h-3" /> Live Repeater
          </button>
          <button
            type="button"
            onClick={() =>
              applyEffects({
                extrude3d: effects.extrude3d?.enabled
                  ? { ...effects.extrude3d, enabled: false }
                  : {
                      enabled: true,
                      extrudeDepth: 28,
                      rotateX: 22,
                      rotateY: -26,
                      rotateZ: 0,
                      bevelSize: 3,
                      shadingIntensity: 0.7,
                    },
              }, 'Toggle 3D Extrude')
            }
            className={`px-2 py-1 rounded border inline-flex items-center justify-center gap-1 whitespace-nowrap ${
              effects.extrude3d?.enabled
                ? 'bg-[#2F80ED]/20 border-[#2F80ED] text-white'
                : 'bg-[#1C1D21] border-[#32353D] text-[#9CA3AF]'
            }`}
          >
            <Box className="w-3 h-3" /> 3D Extrude
          </button>
        </div>

        {effects.repeater?.enabled && (
          <div className="p-2 rounded bg-[#1C1D21] border border-[#2A2D34] space-y-1.5 text-[9px] text-[#9CA3AF]">
            <div className="flex items-center justify-between gap-1">
              <span>Mode Repeater</span>
              <select
                value={effects.repeater.mode}
                onChange={(e) =>
                  applyEffects({
                    repeater: {
                      ...effects.repeater!,
                      mode: e.target.value as 'radial' | 'grid' | 'mirror',
                    },
                  })
                }
                className="bg-[#141518] border border-[#32353D] rounded px-1.5 py-0.5 text-white"
              >
                <option value="radial">Radial</option>
                <option value="grid">Grid</option>
                <option value="mirror">Mirror</option>
              </select>
            </div>
            {effects.repeater.mode === 'radial' && (
              <div className="grid grid-cols-2 gap-1.5">
                <label className="space-y-0.5">
                  <span>Jumlah</span>
                  <input
                    type="number"
                    min={2}
                    max={36}
                    value={effects.repeater.count}
                    onChange={(e) =>
                      applyEffects({
                        repeater: { ...effects.repeater!, count: Number(e.target.value) },
                      })
                    }
                    className="w-full bg-[#141518] border border-[#32353D] rounded px-1 py-0.5 text-white tabular-nums"
                  />
                </label>
                <label className="space-y-0.5">
                  <span>Radius</span>
                  <input
                    type="number"
                    min={10}
                    max={300}
                    value={effects.repeater.radius}
                    onChange={(e) =>
                      applyEffects({
                        repeater: { ...effects.repeater!, radius: Number(e.target.value) },
                      })
                    }
                    className="w-full bg-[#141518] border border-[#32353D] rounded px-1 py-0.5 text-white tabular-nums"
                  />
                </label>
              </div>
            )}
            {effects.repeater.mode === 'grid' && (
              <div className="grid grid-cols-2 gap-1.5">
                <label className="space-y-0.5">
                  <span>Baris × Kolom</span>
                  <div className="flex gap-1">
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={effects.repeater.rows ?? 3}
                      onChange={(e) =>
                        applyEffects({
                          repeater: { ...effects.repeater!, rows: Number(e.target.value) },
                        })
                      }
                      className="w-1/2 bg-[#141518] border border-[#32353D] rounded px-1 py-0.5 text-white tabular-nums"
                    />
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={effects.repeater.cols ?? 3}
                      onChange={(e) =>
                        applyEffects({
                          repeater: { ...effects.repeater!, cols: Number(e.target.value) },
                        })
                      }
                      className="w-1/2 bg-[#141518] border border-[#32353D] rounded px-1 py-0.5 text-white tabular-nums"
                    />
                  </div>
                </label>
                <label className="space-y-0.5">
                  <span>Jarak X</span>
                  <input
                    type="number"
                    min={10}
                    max={400}
                    value={effects.repeater.spacingX ?? 70}
                    onChange={(e) =>
                      applyEffects({
                        repeater: { ...effects.repeater!, spacingX: Number(e.target.value) },
                      })
                    }
                    className="w-full bg-[#141518] border border-[#32353D] rounded px-1 py-0.5 text-white tabular-nums"
                  />
                </label>
              </div>
            )}
            {effects.repeater.mode === 'mirror' && (
              <div className="flex items-center justify-between gap-1.5">
                <span>Sumbu Cermin</span>
                <select
                  value={effects.repeater.mirrorAxis ?? 'horizontal'}
                  onChange={(e) =>
                    applyEffects({
                      repeater: {
                        ...effects.repeater!,
                        mirrorAxis: e.target.value as 'horizontal' | 'vertical' | 'both',
                      },
                    })
                  }
                  className="bg-[#141518] border border-[#32353D] rounded px-1.5 py-0.5 text-white"
                >
                  <option value="horizontal">Horizontal</option>
                  <option value="vertical">Vertikal</option>
                  <option value="both">Keduanya</option>
                </select>
              </div>
            )}
          </div>
        )}

        {effects.extrude3d?.enabled && (
          <div className="p-2 rounded bg-[#1C1D21] border border-[#2A2D34] space-y-1 text-[9px] text-[#9CA3AF]">
            <div className="grid grid-cols-2 gap-1.5">
              <label className="space-y-0.5">
                <span>Kedalaman 3D</span>
                <input
                  type="number"
                  min={4}
                  max={200}
                  value={effects.extrude3d.extrudeDepth}
                  onChange={(e) =>
                    applyEffects({
                      extrude3d: { ...effects.extrude3d!, extrudeDepth: Number(e.target.value) },
                    })
                  }
                  className="w-full bg-[#141518] border border-[#32353D] rounded px-1 py-0.5 text-white tabular-nums"
                />
              </label>
              <label className="space-y-0.5">
                <span>Bevel (px)</span>
                <input
                  type="number"
                  min={0}
                  max={16}
                  value={effects.extrude3d.bevelSize}
                  onChange={(e) =>
                    applyEffects({
                      extrude3d: { ...effects.extrude3d!, bevelSize: Number(e.target.value) },
                    })
                  }
                  className="w-full bg-[#141518] border border-[#32353D] rounded px-1 py-0.5 text-white tabular-nums"
                />
              </label>
            </div>
            <div className="grid grid-cols-3 gap-1">
              <label className="space-y-0.5">
                <span>Rot X</span>
                <input
                  type="number"
                  min={-75}
                  max={75}
                  value={effects.extrude3d.rotateX}
                  onChange={(e) =>
                    applyEffects({
                      extrude3d: { ...effects.extrude3d!, rotateX: Number(e.target.value) },
                    })
                  }
                  className="w-full bg-[#141518] border border-[#32353D] rounded px-1 py-0.5 text-white tabular-nums"
                />
              </label>
              <label className="space-y-0.5">
                <span>Rot Y</span>
                <input
                  type="number"
                  min={-75}
                  max={75}
                  value={effects.extrude3d.rotateY}
                  onChange={(e) =>
                    applyEffects({
                      extrude3d: { ...effects.extrude3d!, rotateY: Number(e.target.value) },
                    })
                  }
                  className="w-full bg-[#141518] border border-[#32353D] rounded px-1 py-0.5 text-white tabular-nums"
                />
              </label>
              <label className="space-y-0.5">
                <span>Rot Z</span>
                <input
                  type="number"
                  min={-180}
                  max={180}
                  value={effects.extrude3d.rotateZ}
                  onChange={(e) =>
                    applyEffects({
                      extrude3d: { ...effects.extrude3d!, rotateZ: Number(e.target.value) },
                    })
                  }
                  className="w-full bg-[#141518] border border-[#32353D] rounded px-1 py-0.5 text-white tabular-nums"
                />
              </label>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
