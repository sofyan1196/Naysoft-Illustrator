import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowLeftRight,
  FlipHorizontal2,
  FlipVertical2,
  Link2,
  Paintbrush,
  Palette,
  PenLine,
  Plus,
  RotateCw,
  Scaling,
  Sliders,
  Sparkles,
  Trash2,
  Unlink2,
  Wand2,
  X,
} from 'lucide-react';
import {
  AlignMode,
  BrushPreset,
  ColorSwatch,
  GradientFill,
  GraphicStyleItem,
  IccProfileInfo,
  PrintSettings,
  ToolId,
  VectorObject,
} from '../vector/types';
import {
  HarmonyMode,
  cmykIccToHex,
  grayscalePctToHex,
  hexToCmykIcc,
  hexToGrayscalePct,
  hexToHsb,
  hexToRgb255,
  hsbToHex,
  isOutOfGamut,
  normalizeHex,
  rgb255ToHex,
} from '../vector/colorManagement';
import {
  getObjectBounds,
  round2,
  scaleObjectToBounds,
  translateObject,
  uid,
} from '../vector/geometry';
import { DistributeMode, scaleProportionalDimensions } from '../vector/precisionTools';
import { WIDTH_PROFILE_PRESETS } from '../vector/variableStroke';
import {
  FloatingPanelId,
  applyStrokePatchToObjects,
  buildColorGuidePalette,
  createGradientFromBase,
  reverseGradientStops,
} from '../vector/windowPanels';

const PANEL_GRADIENT_PRESETS: Array<{ name: string; gradient: GradientFill }> = [
  {
    name: 'Amber Glow',
    gradient: {
      type: 'linear',
      angle: 135,
      stops: [
        { offset: 0, color: '#FDE047' },
        { offset: 50, color: '#FF9A00' },
        { offset: 100, color: '#FF5A1F' },
      ],
    },
  },
  {
    name: 'Samudra',
    gradient: {
      type: 'linear',
      angle: 135,
      stops: [
        { offset: 0, color: '#38BDF8' },
        { offset: 100, color: '#1D4ED8' },
      ],
    },
  },
  {
    name: 'Zamrud',
    gradient: {
      type: 'linear',
      angle: 135,
      stops: [
        { offset: 0, color: '#34D399' },
        { offset: 100, color: '#0F766E' },
      ],
    },
  },
  {
    name: 'Carbon Steel',
    gradient: {
      type: 'linear',
      angle: 90,
      stops: [
        { offset: 0, color: '#E2E8F0' },
        { offset: 50, color: '#64748B' },
        { offset: 100, color: '#1E293B' },
      ],
    },
  },
  {
    name: 'Krom Radial',
    gradient: {
      type: 'radial',
      angle: 0,
      stops: [
        { offset: 0, color: '#FFFFFF' },
        { offset: 55, color: '#94A3B8' },
        { offset: 100, color: '#1E293B' },
      ],
    },
  },
];

export interface WindowFloatingPanelProps {
  panelId: FloatingPanelId;
  onClose: () => void;
  objects: VectorObject[];
  selectedIds: string[];
  activeColorTarget: 'fill' | 'stroke';
  onChangeColorTarget: (target: 'fill' | 'stroke') => void;
  activeFill: string | null;
  activeStroke: string | null;
  activeStrokeWidth: number;
  onChangeActiveFill: (hex: string | null) => void;
  onChangeActiveStroke: (hex: string | null) => void;
  onChangeActiveStrokeWidth: (w: number) => void;
  onCommitObjects: (next: VectorObject[], nextSelectedIds?: string[], label?: string) => void;
  onAlign: (mode: AlignMode, toArtboard?: boolean) => void;
  onDistribute: (mode: DistributeMode, toArtboard?: boolean, fixedSpacingPx?: number) => void;
  onFlip: (axis: 'horizontal' | 'vertical') => void;
  onApplySwatch: (hex: string) => void;
  onAddColorSwatch: (sw: ColorSwatch) => void;
  onApplyGradientPreset: (gradient: GradientFill) => void;
  graphicStyles: GraphicStyleItem[];
  onApplyGraphicStyle: (style: GraphicStyleItem) => void;
  onSaveGraphicStyleFromSelection: (name: string) => void;
  onOutlineStroke: () => void;
  onApplyWidthProfilePreset: (presetId: string) => void;
  onResetWidthProfile: () => void;
  activeBrushPreset: BrushPreset;
  allBrushPresets: BrushPreset[];
  onChangeBrushPreset: (preset: BrushPreset) => void;
  onApplyBrushToSelected: (preset: BrushPreset) => void;
  onDetachBrush: () => void;
  onSelectTool: (tool: ToolId) => void;
  onOpenRecolorModal: () => void;
  onOpenPrintSetup: (tab?: 'setup' | 'color' | 'preflight') => void;
  printSettings: PrintSettings;
  customIccProfiles: IccProfileInfo[];
}

const PanelFrame: React.FC<{
  panelId: FloatingPanelId;
  title: string;
  shortcut?: string;
  icon: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ panelId, title, shortcut, icon, onClose, children }) => (
  <section
    data-testid={`floating-panel-${panelId}`}
    aria-label={`Panel ${title}`}
    className="shrink-0 bg-[#1E1E1E] border border-[#454545] rounded shadow-[0_10px_28px_rgba(0,0,0,0.55)] overflow-hidden"
  >
    <div className="px-2.5 py-1.5 bg-[#252525] border-b border-[#383838] flex items-center justify-between gap-2">
      <div className="flex items-center gap-1.5 min-w-0">
        <span className="text-[#FF9A00] shrink-0">{icon}</span>
        <span className="text-[11px] font-semibold text-[#F2F2F2] truncate">{title}</span>
        {shortcut && (
          <span className="text-[9.5px] text-[#8E8E8E] font-mono-num shrink-0">{shortcut}</span>
        )}
      </div>
      <button
        type="button"
        aria-label={`Tutup Panel ${title}`}
        onClick={onClose}
        className="p-0.5 rounded text-[#A0A0A0] hover:text-white hover:bg-[#323232] shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
    <div className="p-2.5 max-h-80 overflow-y-auto">{children}</div>
  </section>
);

export const WindowFloatingPanel: React.FC<WindowFloatingPanelProps> = (props) => {
  const {
    panelId,
    onClose,
    objects,
    selectedIds,
    activeColorTarget,
    onChangeColorTarget,
    activeFill,
    activeStroke,
    activeStrokeWidth,
    onChangeActiveFill,
    onChangeActiveStroke,
    onChangeActiveStrokeWidth,
    onCommitObjects,
    onAlign,
    onDistribute,
    onFlip,
    onApplySwatch,
    onAddColorSwatch,
    onApplyGradientPreset,
    graphicStyles,
    onApplyGraphicStyle,
    onSaveGraphicStyleFromSelection,
    onOutlineStroke,
    onApplyWidthProfilePreset,
    onResetWidthProfile,
    activeBrushPreset,
    allBrushPresets,
    onChangeBrushPreset,
    onApplyBrushToSelected,
    onDetachBrush,
    onSelectTool,
    onOpenRecolorModal,
    onOpenPrintSetup,
    printSettings,
    customIccProfiles,
  } = props;

  const selectedObjs = objects.filter((o) => selectedIds.includes(o.id));
  const refObj = selectedObjs[0] ?? null;

  // Align panel state
  const [alignToArtboard, setAlignToArtboard] = useState(true);
  const [distributeGapPx, setDistributeGapPx] = useState('');

  // Color panel state
  const [colorModel, setColorModel] = useState<'hsb' | 'rgb' | 'cmyk' | 'grayscale'>('hsb');

  // Color Guide state
  const [harmonyMode, setHarmonyMode] = useState<HarmonyMode>('triadic');
  const [guideBaseHex, setGuideBaseHex] = useState<string>(() =>
    normalizeHex(activeFill ?? activeStroke ?? '#FF9A00')
  );

  // Gradient panel state (persists draft when no object selected)
  const [draftGradient, setDraftGradient] = useState<GradientFill>(() =>
    createGradientFromBase('linear', refObj?.gradient ?? null, refObj?.fill ?? activeFill ?? '#FF9A00')
  );

  useEffect(() => {
    if (refObj?.gradient) {
      setDraftGradient(refObj.gradient);
    }
  }, [refObj?.id, refObj?.gradient]);

  // Graphic Style state
  const [newStyleName, setNewStyleName] = useState('');

  // Transform state
  const [lockRatio, setLockRatio] = useState(true);

  if (panelId === 'align') {
    const useArtboard = alignToArtboard || selectedObjs.length <= 1;
    const parsedGap =
      distributeGapPx.trim() !== '' && Number.isFinite(Number(distributeGapPx))
        ? Number(distributeGapPx)
        : undefined;

    return (
      <PanelFrame
        panelId="align"
        title="Align"
        shortcut="Shift+F7"
        icon={<AlignCenterHorizontal className="w-3.5 h-3.5" />}
        onClose={onClose}
      >
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] text-[#A0A0A0]">Align To:</span>
            <button
              type="button"
              aria-label="Mode Referensi Align Panel"
              onClick={() => setAlignToArtboard((v) => !v)}
              className="px-2 py-0.5 rounded bg-[#2B2B2B] hover:bg-[#383838] border border-[#454545] text-[10.5px] text-[#F2F2F2]"
            >
              {useArtboard ? 'Artboard' : 'Selection'}
            </button>
          </div>

          <div>
            <div className="text-[10px] font-medium text-[#A0A0A0] mb-1">Align Objects</div>
            <div className="grid grid-cols-6 gap-1 bg-[#141518] p-1 rounded border border-[#323232]">
              {(
                [
                  ['left', 'Horizontal Align Left', <AlignStartVertical key="l" className="w-3.5 h-3.5" />],
                  ['center', 'Horizontal Align Center', <AlignCenterVertical key="c" className="w-3.5 h-3.5" />],
                  ['right', 'Horizontal Align Right', <AlignEndVertical key="r" className="w-3.5 h-3.5" />],
                  ['top', 'Vertical Align Top', <AlignStartHorizontal key="t" className="w-3.5 h-3.5" />],
                  ['middle', 'Vertical Align Center', <AlignCenterHorizontal key="m" className="w-3.5 h-3.5" />],
                  ['bottom', 'Vertical Align Bottom', <AlignEndHorizontal key="b" className="w-3.5 h-3.5" />],
                ] as const
              ).map(([mode, title, iconNode]) => (
                <button
                  key={mode}
                  type="button"
                  title={title}
                  aria-label={title}
                  disabled={selectedObjs.length === 0}
                  onClick={() => onAlign(mode, useArtboard)}
                  className="p-1.5 rounded hover:bg-[#2B2B2B] disabled:opacity-35 text-[#F2F2F2] flex justify-center transition-colors"
                >
                  {iconNode}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-[10px] text-[#A0A0A0] mb-1">
              <span>Distribute Objects &amp; Spacing</span>
              <div className="flex items-center gap-1">
                <input
                  aria-label="Distribute Spacing px"
                  type="number"
                  placeholder="Auto"
                  value={distributeGapPx}
                  onChange={(e) => setDistributeGapPx(e.target.value)}
                  className="w-12 bg-[#141518] border border-[#383838] rounded px-1 py-0.5 text-[10px] font-mono-num text-[#F2F2F2]"
                />
                <span>px</span>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-1 bg-[#141518] p-1 rounded border border-[#323232]">
              {(
                [
                  ['left', 'Distribute Left'],
                  ['center', 'Distribute H Center'],
                  ['right', 'Distribute Right'],
                  ['space-h', 'Distribute Space H'],
                  ['top', 'Distribute Top'],
                  ['middle', 'Distribute V Center'],
                  ['bottom', 'Distribute Bottom'],
                  ['space-v', 'Distribute Space V'],
                ] as const
              ).map(([mode, title]) => (
                <button
                  key={mode}
                  type="button"
                  title={title}
                  disabled={selectedObjs.length < 2}
                  onClick={() => onDistribute(mode, useArtboard && parsedGap === undefined, parsedGap)}
                  className="py-1 px-1 rounded hover:bg-[#2B2B2B] disabled:opacity-35 text-[9.5px] text-[#D1D5DB] truncate"
                >
                  {mode === 'space-h'
                    ? 'Gap H'
                    : mode === 'space-v'
                    ? 'Gap V'
                    : mode.charAt(0).toUpperCase() + mode.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {selectedObjs.length === 0 && (
            <p className="text-[10px] text-[#8E8E8E]">
              Pilih 1 objek untuk meratakan ke Artboard, atau 2+ objek untuk perataan &amp; distribusi.
            </p>
          )}
        </div>
      </PanelFrame>
    );
  }

  if (panelId === 'stroke') {
    const effectiveColor = refObj ? refObj.stroke : activeStroke;
    const effectiveWidth = refObj ? (refObj.stroke ? refObj.strokeWidth : 0) : activeStrokeWidth;
    const effectiveDash = refObj?.strokeDash ?? 'solid';
    const effectiveCap = refObj?.strokeCap ?? 'round';
    const effectiveJoin = refObj?.strokeJoin ?? 'round';

    const updateStroke = (patch: {
      stroke?: string | null;
      strokeWidth?: number;
      strokeDash?: 'solid' | 'dashed' | 'dotted';
      strokeCap?: 'butt' | 'round' | 'square';
      strokeJoin?: 'miter' | 'round' | 'bevel';
    }) => {
      if (patch.stroke !== undefined) {
        onChangeActiveStroke(patch.stroke);
      } else if (patch.strokeWidth !== undefined && patch.strokeWidth > 0 && !activeStroke) {
        onChangeActiveStroke('#000000');
      }
      if (patch.strokeWidth !== undefined) {
        onChangeActiveStrokeWidth(Math.max(0, patch.strokeWidth));
      }
      if (selectedIds.length > 0) {
        const next = applyStrokePatchToObjects(
          objects,
          selectedIds,
          patch,
          activeStroke ?? '#000000'
        );
        if (next !== objects) {
          onCommitObjects(next, undefined, 'Ubah Properti Stroke');
        }
      }
    };

    return (
      <PanelFrame
        panelId="stroke"
        title="Stroke"
        shortcut="Ctrl+F10"
        icon={<PenLine className="w-3.5 h-3.5" />}
        onClose={onClose}
      >
        <div className="space-y-2.5">
          {/* Weight & Color */}
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="fp-stroke-weight" className="text-[11px] text-[#D1D5DB]">
              Weight
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="fp-stroke-weight"
                aria-label="Stroke Weight pt"
                type="number"
                min={0}
                max={100}
                step={0.5}
                value={effectiveWidth}
                onChange={(e) => updateStroke({ strokeWidth: Math.max(0, Number(e.target.value)) })}
                className="w-14 bg-[#141518] border border-[#383838] rounded px-1.5 py-1 text-[11px] font-mono-num text-white"
              />
              <span className="text-[10px] text-[#A0A0A0]">pt</span>
              <input
                aria-label="Stroke Color Picker"
                type="color"
                value={effectiveColor ?? '#000000'}
                onChange={(e) =>
                  updateStroke({
                    stroke: e.target.value.toUpperCase(),
                    strokeWidth: Math.max(1, effectiveWidth || 1),
                  })
                }
                className="w-6 h-6 rounded border border-[#383838] bg-[#141518] p-0.5 cursor-pointer"
              />
              <button
                type="button"
                title="Hapus Stroke (None)"
                onClick={() => updateStroke({ stroke: null, strokeWidth: 0 })}
                className="px-1.5 py-1 rounded bg-[#2B2B2B] hover:bg-[#383838] text-[10px] text-[#D1D5DB]"
              >
                None
              </button>
            </div>
          </div>

          {/* Quick Weight Presets */}
          <div className="grid grid-cols-6 gap-1">
            {[0.5, 1, 2, 4, 8, 12].map((pt) => (
              <button
                key={pt}
                type="button"
                onClick={() =>
                  updateStroke({
                    strokeWidth: pt,
                    stroke: effectiveColor ?? activeStroke ?? '#000000',
                  })
                }
                className={`py-0.5 rounded text-[10px] font-mono-num border transition-colors ${
                  Math.abs(effectiveWidth - pt) < 0.01
                    ? 'bg-[#FF9A00] text-[#111111] border-[#FF9A00] font-semibold'
                    : 'bg-[#141518] text-[#D1D5DB] border-[#383838] hover:border-[#606060]'
                }`}
              >
                {pt}
              </button>
            ))}
          </div>

          {/* Cap & Join */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="text-[10px] text-[#A0A0A0] mb-1">Cap</div>
              <div className="grid grid-cols-3 gap-1 bg-[#141518] p-0.5 rounded border border-[#383838]">
                {(['butt', 'round', 'square'] as const).map((cap) => (
                  <button
                    key={cap}
                    type="button"
                    aria-label={`Stroke Cap ${cap}`}
                    onClick={() => updateStroke({ strokeCap: cap })}
                    className={`py-1 rounded text-[10px] capitalize ${
                      effectiveCap === cap
                        ? 'bg-[#2680EB] text-white font-medium'
                        : 'text-[#A0A0A0] hover:text-white'
                    }`}
                  >
                    {cap}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#A0A0A0] mb-1">Corner (Join)</div>
              <div className="grid grid-cols-3 gap-1 bg-[#141518] p-0.5 rounded border border-[#383838]">
                {(['miter', 'round', 'bevel'] as const).map((join) => (
                  <button
                    key={join}
                    type="button"
                    aria-label={`Stroke Join ${join}`}
                    onClick={() => updateStroke({ strokeJoin: join })}
                    className={`py-1 rounded text-[10px] capitalize ${
                      effectiveJoin === join
                        ? 'bg-[#2680EB] text-white font-medium'
                        : 'text-[#A0A0A0] hover:text-white'
                    }`}
                  >
                    {join}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Dash Pattern & Width Profile */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="fp-stroke-dash" className="block text-[10px] text-[#A0A0A0] mb-1">
                Line Style
              </label>
              <select
                id="fp-stroke-dash"
                value={effectiveDash}
                onChange={(e) =>
                  updateStroke({ strokeDash: e.target.value as 'solid' | 'dashed' | 'dotted' })
                }
                className="w-full bg-[#141518] border border-[#383838] rounded px-1.5 py-1 text-[10.5px] text-[#F2F2F2]"
              >
                <option value="solid">Solid Line</option>
                <option value="dashed">Dashed Line</option>
                <option value="dotted">Dotted Line</option>
              </select>
            </div>
            <div>
              <label htmlFor="fp-width-profile" className="block text-[10px] text-[#A0A0A0] mb-1">
                Profile
              </label>
              <select
                id="fp-width-profile"
                value=""
                disabled={selectedObjs.length === 0}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === '__uniform__') onResetWidthProfile();
                  else if (v) onApplyWidthProfilePreset(v);
                }}
                className="w-full bg-[#141518] border border-[#383838] rounded px-1.5 py-1 text-[10.5px] text-[#F2F2F2] disabled:opacity-45"
              >
                <option value="">
                  {refObj?.widthProfile?.length ? 'Custom Profile' : 'Uniform'}
                </option>
                <option value="__uniform__">Uniform</option>
                {WIDTH_PROFILE_PRESETS.map((wp) => (
                  <option key={wp.id} value={wp.id}>
                    {wp.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#323232]">
            <span className="text-[10px] text-[#8E8E8E]">
              {selectedObjs.length > 0
                ? `${selectedObjs.length} objek terpilih`
                : 'Default stroke aktif (objek baru)'}
            </span>
            <button
              type="button"
              disabled={selectedObjs.length === 0}
              onClick={onOutlineStroke}
              className="px-2 py-1 rounded bg-[#2B2B2B] hover:bg-[#383838] disabled:opacity-35 text-[10px] text-[#F2F2F2]"
            >
              Outline Stroke
            </button>
          </div>
        </div>
      </PanelFrame>
    );
  }

  if (panelId === 'gradient') {
    const activeGrad = refObj?.gradient ?? draftGradient;
    const isSolid = selectedObjs.length > 0 && !refObj?.gradient;

    const commitGradient = (nextGrad: GradientFill, label = 'Ubah Gradien') => {
      setDraftGradient(nextGrad);
      onApplyGradientPreset(nextGrad);
      if (selectedIds.length > 0) {
        onCommitObjects(
          objects.map((o) =>
            selectedIds.includes(o.id) && o.type !== 'image' && o.type !== 'symbol'
              ? {
                  ...o,
                  fill: nextGrad.stops[0]?.color ?? o.fill,
                  gradient: nextGrad,
                  patternId: null,
                }
              : o
          ),
          undefined,
          label
        );
      }
    };

    const switchFillMode = (mode: 'solid' | 'linear' | 'radial') => {
      if (mode === 'solid') {
        const solidHex = activeGrad.stops[0]?.color ?? activeFill ?? '#FF9A00';
        onChangeActiveFill(solidHex);
        if (selectedIds.length > 0) {
          onCommitObjects(
            objects.map((o) =>
              selectedIds.includes(o.id)
                ? { ...o, gradient: null, patternId: null, fill: solidHex }
                : o
            ),
            undefined,
            'Fill Solid'
          );
        }
        return;
      }
      const nextG = createGradientFromBase(mode, activeGrad, refObj?.fill ?? activeFill);
      commitGradient(nextG, `Gradien ${mode === 'linear' ? 'Linear' : 'Radial'}`);
    };

    const previewCss =
      activeGrad.type === 'radial'
        ? `radial-gradient(circle, ${activeGrad.stops.map((s) => `${s.color} ${s.offset}%`).join(', ')})`
        : `linear-gradient(90deg, ${activeGrad.stops.map((s) => `${s.color} ${s.offset}%`).join(', ')})`;

    return (
      <PanelFrame
        panelId="gradient"
        title="Gradient"
        shortcut="Ctrl+F9"
        icon={<Sliders className="w-3.5 h-3.5" />}
        onClose={onClose}
      >
        <div className="space-y-2.5">
          {/* Type & Reverse */}
          <div className="flex items-center justify-between gap-1.5">
            <div className="grid grid-cols-3 gap-0.5 bg-[#141518] p-0.5 rounded border border-[#383838] flex-1 text-[10px]">
              <button
                type="button"
                onClick={() => switchFillMode('solid')}
                className={`py-1 rounded ${isSolid ? 'bg-[#323232] text-white' : 'text-[#A0A0A0]'}`}
              >
                Solid
              </button>
              <button
                type="button"
                onClick={() => switchFillMode('linear')}
                className={`py-1 rounded ${
                  !isSolid && activeGrad.type === 'linear' ? 'bg-[#FF9A00] text-[#111111] font-semibold' : 'text-[#A0A0A0]'
                }`}
              >
                Linear
              </button>
              <button
                type="button"
                onClick={() => switchFillMode('radial')}
                className={`py-1 rounded ${
                  !isSolid && activeGrad.type === 'radial' ? 'bg-[#FF9A00] text-[#111111] font-semibold' : 'text-[#A0A0A0]'
                }`}
              >
                Radial
              </button>
            </div>
            <button
              type="button"
              title="Balik Arah Gradien"
              aria-label="Reverse Gradient"
              onClick={() => commitGradient(reverseGradientStops(activeGrad), 'Balik Gradien')}
              className="p-1.5 rounded bg-[#2B2B2B] hover:bg-[#383838] border border-[#454545] text-[#F2F2F2]"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Gradient Annotator Bar */}
          <div
            className="h-6 rounded border border-[#454545] relative overflow-hidden cursor-pointer"
            style={{ background: previewCss }}
            title="Pratinjau Slider Gradien — klik Apply ke objek"
            onClick={() => commitGradient(activeGrad, 'Terapkan Gradien')}
          />

          {/* Angle Controls for Linear */}
          {activeGrad.type === 'linear' && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] text-[#A0A0A0]">
                <span>Angle</span>
                <span className="font-mono-num text-[#F2F2F2]">{activeGrad.angle}°</span>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  aria-label="Gradient Angle"
                  type="range"
                  min={0}
                  max={360}
                  value={activeGrad.angle}
                  onChange={(e) =>
                    commitGradient({ ...activeGrad, angle: Number(e.target.value) })
                  }
                  className="flex-1 accent-[#FF9A00]"
                />
                {[0, 45, 90, 135].map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    onClick={() => commitGradient({ ...activeGrad, angle: deg })}
                    className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono-num border ${
                      activeGrad.angle === deg
                        ? 'bg-[#2680EB] text-white border-[#2680EB]'
                        : 'bg-[#141518] text-[#A0A0A0] border-[#383838]'
                    }`}
                  >
                    {deg}°
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Stops Editor */}
          <div className="space-y-1.5 bg-[#141518] p-2 rounded border border-[#323232]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-medium text-[#A0A0A0]">
                Color Stops ({activeGrad.stops.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  const nextStops = [
                    ...activeGrad.stops,
                    { offset: 50, color: '#FF9A00' },
                  ].sort((a, b) => a.offset - b.offset);
                  commitGradient({ ...activeGrad, stops: nextStops }, 'Tambah Stop Gradien');
                }}
                className="px-1.5 py-0.5 rounded bg-[#2B2B2B] hover:bg-[#383838] text-[9.5px] text-[#F2F2F2] flex items-center gap-0.5"
              >
                <Plus className="w-2.5 h-2.5" /> Add Stop
              </button>
            </div>
            {activeGrad.stops.map((st, idx) => (
              <div key={idx} className="flex items-center gap-1.5">
                <input
                  aria-label={`Gradient Stop ${idx + 1} Color`}
                  type="color"
                  value={normalizeHex(st.color)}
                  onChange={(e) => {
                    const col = e.target.value.toUpperCase();
                    const stops = activeGrad.stops.map((item, i) =>
                      i === idx ? { ...item, color: col } : item
                    );
                    commitGradient({ ...activeGrad, stops });
                  }}
                  className="w-6 h-5 rounded border border-[#383838] bg-[#1E1E1E] p-0.5 cursor-pointer shrink-0"
                />
                <input
                  aria-label={`Gradient Stop ${idx + 1} Location`}
                  type="number"
                  min={0}
                  max={100}
                  value={st.offset}
                  onChange={(e) => {
                    const off = Math.min(100, Math.max(0, Number(e.target.value)));
                    const stops = activeGrad.stops
                      .map((item, i) => (i === idx ? { ...item, offset: off } : item))
                      .sort((a, b) => a.offset - b.offset);
                    commitGradient({ ...activeGrad, stops });
                  }}
                  className="w-12 bg-[#1E1E1E] border border-[#383838] rounded px-1 py-0.5 text-[10px] font-mono-num text-white"
                />
                <span className="text-[10px] text-[#A0A0A0]">%</span>
                {activeGrad.stops.length > 2 && (
                  <button
                    type="button"
                    aria-label={`Delete Stop ${idx + 1}`}
                    onClick={() => {
                      const stops = activeGrad.stops.filter((_, i) => i !== idx);
                      commitGradient({ ...activeGrad, stops });
                    }}
                    className="ml-auto p-0.5 rounded hover:bg-red-600/80 text-[#8E8E8E] hover:text-white"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Preset Swatches */}
          <div className="space-y-1">
            <div className="text-[10px] text-[#A0A0A0]">Gradient Presets</div>
            <div className="grid grid-cols-5 gap-1.5">
              {PANEL_GRADIENT_PRESETS.map((gp) => {
                const bg =
                  gp.gradient.type === 'radial'
                    ? `radial-gradient(circle, ${gp.gradient.stops.map((s) => `${s.color} ${s.offset}%`).join(', ')})`
                    : `linear-gradient(${gp.gradient.angle}deg, ${gp.gradient.stops.map((s) => `${s.color} ${s.offset}%`).join(', ')})`;
                return (
                  <button
                    key={gp.name}
                    type="button"
                    title={gp.name}
                    aria-label={`Preset Gradien ${gp.name}`}
                    onClick={() => commitGradient(gp.gradient, `Gradien: ${gp.name}`)}
                    className="h-6 rounded border border-[#454545] hover:border-[#FF9A00]"
                    style={{ background: bg }}
                  />
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#323232]">
            <button
              type="button"
              onClick={() => onSelectTool('gradient')}
              className="px-2 py-1 rounded bg-[#2B2B2B] hover:bg-[#383838] text-[10px] text-[#F2F2F2]"
            >
              Gradient Tool (G)
            </button>
            <button
              type="button"
              disabled={selectedObjs.length === 0}
              onClick={() => commitGradient(activeGrad, 'Terapkan Gradien')}
              className="px-2.5 py-1 rounded bg-[#FF9A00] hover:bg-[#FFB033] disabled:opacity-35 text-[10px] font-semibold text-[#111111]"
            >
              Apply to Selection
            </button>
          </div>
        </div>
      </PanelFrame>
    );
  }

  if (panelId === 'color') {
    const targetIsStroke = activeColorTarget === 'stroke';
    const rawColor = targetIsStroke
      ? refObj?.stroke ?? activeStroke ?? '#000000'
      : refObj?.fill ?? activeFill ?? '#FFFFFF';
    const activeHex = normalizeHex(rawColor);
    const [r255, g255, b255] = hexToRgb255(activeHex);
    const [cPct, mPct, yPct, kPct] = hexToCmykIcc(
      activeHex,
      printSettings.iccProfileId,
      printSettings.renderingIntent,
      customIccProfiles
    );
    const [hDeg, sPct, brPct] = hexToHsb(activeHex);
    const grayPct = hexToGrayscalePct(activeHex);
    const gamutWarn = isOutOfGamut(
      activeHex,
      printSettings.iccProfileId,
      printSettings.renderingIntent,
      customIccProfiles
    );

    const applyColor = (nextHex: string) => {
      onApplySwatch(nextHex);
    };

    return (
      <PanelFrame
        panelId="color"
        title="Color"
        shortcut="F6"
        icon={<Palette className="w-3.5 h-3.5" />}
        onClose={onClose}
      >
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                title="Target Fill"
                aria-label="Pilih Target Fill"
                onClick={() => onChangeColorTarget('fill')}
                className={`w-6 h-6 rounded border ${
                  !targetIsStroke ? 'ring-2 ring-[#FF9A00] border-white' : 'border-[#555555]'
                }`}
                style={{ backgroundColor: refObj?.fill ?? activeFill ?? 'transparent' }}
              />
              <button
                type="button"
                title="Target Stroke"
                aria-label="Pilih Target Stroke"
                onClick={() => onChangeColorTarget('stroke')}
                className={`w-6 h-6 rounded border-4 bg-[#1E1E1E] ${
                  targetIsStroke ? 'ring-2 ring-[#FF9A00]' : ''
                }`}
                style={{ borderColor: refObj?.stroke ?? activeStroke ?? '#000000' }}
              />
              <span className="text-[10.5px] font-medium text-[#D1D5DB]">
                {targetIsStroke ? 'Stroke' : 'Fill'}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <input
                aria-label="Panel Color Hex"
                type="text"
                value={activeHex}
                onChange={(e) => {
                  const v = e.target.value.trim();
                  if (/^#?[0-9a-fA-F]{6}$/.test(v)) applyColor(normalizeHex(v));
                }}
                className="w-16 bg-[#141518] border border-[#383838] rounded px-1.5 py-0.5 text-[10.5px] font-mono-num text-[#F2F2F2]"
              />
              {gamutWarn && (
                <button
                  type="button"
                  title="Out of CMYK Gamut"
                  onClick={() => onOpenPrintSetup('color')}
                  className="p-1 rounded bg-amber-500/20 text-amber-300"
                >
                  <AlertTriangle className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-0.5 bg-[#141518] p-0.5 rounded border border-[#383838] text-[9.5px]">
            {(['hsb', 'rgb', 'cmyk', 'grayscale'] as const).map((cm) => (
              <button
                key={cm}
                type="button"
                onClick={() => setColorModel(cm)}
                className={`py-0.5 rounded uppercase ${
                  colorModel === cm ? 'bg-[#2680EB] text-white font-semibold' : 'text-[#A0A0A0]'
                }`}
              >
                {cm === 'grayscale' ? 'Gray' : cm}
              </button>
            ))}
          </div>

          {colorModel === 'hsb' && (
            <div className="space-y-1.5 text-[10px]">
              {[
                { lbl: 'H', val: hDeg, max: 360, unit: '°', idx: 0 },
                { lbl: 'S', val: sPct, max: 100, unit: '%', idx: 1 },
                { lbl: 'B', val: brPct, max: 100, unit: '%', idx: 2 },
              ].map((ch) => (
                <div key={ch.lbl} className="grid grid-cols-[14px_1fr_32px] items-center gap-1.5">
                  <span className="font-bold text-[#A0A0A0]">{ch.lbl}</span>
                  <input
                    aria-label={`Color ${ch.lbl}`}
                    type="range"
                    min={0}
                    max={ch.max}
                    value={ch.val}
                    onChange={(e) => {
                      const next: [number, number, number] = [hDeg, sPct, brPct];
                      next[ch.idx] = Number(e.target.value);
                      applyColor(hsbToHex(next[0], next[1], next[2]));
                    }}
                    className="w-full accent-[#FF9A00]"
                  />
                  <span className="font-mono-num text-right text-[#D1D5DB]">
                    {ch.val}
                    {ch.unit}
                  </span>
                </div>
              ))}
            </div>
          )}

          {colorModel === 'rgb' && (
            <div className="space-y-1.5 text-[10px]">
              {[
                { lbl: 'R', val: r255, col: '#EF4444', idx: 0 },
                { lbl: 'G', val: g255, col: '#22C55E', idx: 1 },
                { lbl: 'B', val: b255, col: '#3B82F6', idx: 2 },
              ].map((ch) => (
                <div key={ch.lbl} className="grid grid-cols-[14px_1fr_32px] items-center gap-1.5">
                  <span className="font-bold" style={{ color: ch.col }}>
                    {ch.lbl}
                  </span>
                  <input
                    aria-label={`Color ${ch.lbl}`}
                    type="range"
                    min={0}
                    max={255}
                    value={ch.val}
                    onChange={(e) => {
                      const next: [number, number, number] = [r255, g255, b255];
                      next[ch.idx] = Number(e.target.value);
                      applyColor(rgb255ToHex(next[0], next[1], next[2]));
                    }}
                    className="w-full accent-[#2680EB]"
                  />
                  <span className="font-mono-num text-right text-[#D1D5DB]">{ch.val}</span>
                </div>
              ))}
            </div>
          )}

          {colorModel === 'cmyk' && (
            <div className="space-y-1.5 text-[10px]">
              {[
                { lbl: 'C', val: cPct, col: '#00AEEF', idx: 0 },
                { lbl: 'M', val: mPct, col: '#EC008C', idx: 1 },
                { lbl: 'Y', val: yPct, col: '#EAB308', idx: 2 },
                { lbl: 'K', val: kPct, col: '#9CA3AF', idx: 3 },
              ].map((ch) => (
                <div key={ch.lbl} className="grid grid-cols-[14px_1fr_32px] items-center gap-1.5">
                  <span className="font-bold" style={{ color: ch.col }}>
                    {ch.lbl}
                  </span>
                  <input
                    aria-label={`Color ${ch.lbl}`}
                    type="range"
                    min={0}
                    max={100}
                    value={ch.val}
                    onChange={(e) => {
                      const next: [number, number, number, number] = [cPct, mPct, yPct, kPct];
                      next[ch.idx] = Number(e.target.value);
                      applyColor(
                        cmykIccToHex(
                          next[0],
                          next[1],
                          next[2],
                          next[3],
                          printSettings.iccProfileId,
                          printSettings.renderingIntent,
                          customIccProfiles
                        )
                      );
                    }}
                    className="w-full accent-[#2680EB]"
                  />
                  <span className="font-mono-num text-right text-[#D1D5DB]">{ch.val}%</span>
                </div>
              ))}
            </div>
          )}

          {colorModel === 'grayscale' && (
            <div className="grid grid-cols-[20px_1fr_32px] items-center gap-1.5 text-[10px]">
              <span className="font-bold text-[#D1D5DB]">K%</span>
              <input
                aria-label="Color Grayscale K"
                type="range"
                min={0}
                max={100}
                value={grayPct}
                onChange={(e) => applyColor(grayscalePctToHex(Number(e.target.value)))}
                className="w-full accent-[#2680EB]"
              />
              <span className="font-mono-num text-right text-[#D1D5DB]">{grayPct}%</span>
            </div>
          )}

          {/* Quick Chips */}
          <div className="flex items-center gap-1.5 pt-1 border-t border-[#323232]">
            <button
              type="button"
              onClick={() => {
                if (targetIsStroke) {
                  onChangeActiveStroke(null);
                  if (selectedIds.length > 0) {
                    onCommitObjects(
                      applyStrokePatchToObjects(objects, selectedIds, { stroke: null, strokeWidth: 0 }),
                      undefined,
                      'Hapus Stroke'
                    );
                  }
                } else {
                  onChangeActiveFill(null);
                  if (selectedIds.length > 0) {
                    onCommitObjects(
                      objects.map((o) => (selectedIds.includes(o.id) ? { ...o, fill: null, gradient: null } : o)),
                      undefined,
                      'Hapus Fill'
                    );
                  }
                }
              }}
              className="px-2 py-0.5 rounded bg-[#2B2B2B] hover:bg-[#383838] text-[9.5px] text-[#D1D5DB]"
            >
              None
            </button>
            <button
              type="button"
              title="Black #000000"
              onClick={() => applyColor('#000000')}
              className="w-5 h-5 rounded bg-black border border-[#555555]"
            />
            <button
              type="button"
              title="White #FFFFFF"
              onClick={() => applyColor('#FFFFFF')}
              className="w-5 h-5 rounded bg-white border border-[#555555]"
            />
            <button
              type="button"
              title="Naysoft Orange #FF9A00"
              onClick={() => applyColor('#FF9A00')}
              className="w-5 h-5 rounded bg-[#FF9A00] border border-[#555555]"
            />
          </div>
        </div>
      </PanelFrame>
    );
  }

  if (panelId === 'colorGuide') {
    const activeBase = normalizeHex(
      (activeColorTarget === 'fill' ? refObj?.fill ?? activeFill : refObj?.stroke ?? activeStroke) ??
        guideBaseHex
    );
    const palette = buildColorGuidePalette(guideBaseHex, harmonyMode);

    return (
      <PanelFrame
        panelId="colorGuide"
        title="Color Guide"
        shortcut="Shift+F3"
        icon={<Wand2 className="w-3.5 h-3.5" />}
        onClose={onClose}
      >
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5">
            <input
              aria-label="Color Guide Base Color"
              type="color"
              value={palette.baseHex}
              onChange={(e) => setGuideBaseHex(e.target.value.toUpperCase())}
              className="w-7 h-7 rounded border border-[#383838] bg-[#141518] p-0.5 cursor-pointer shrink-0"
            />
            <select
              aria-label="Harmony Rule"
              value={harmonyMode}
              onChange={(e) => setHarmonyMode(e.target.value as HarmonyMode)}
              className="flex-1 min-w-0 bg-[#141518] border border-[#383838] rounded px-1.5 py-1 text-[10.5px] text-[#F2F2F2]"
            >
              <option value="triadic">Triadic</option>
              <option value="complementary">Complementary</option>
              <option value="analogous">Analogous</option>
              <option value="split">Split Complementary</option>
              <option value="tetradic">Tetradic</option>
              <option value="monochromatic">Monochromatic</option>
            </select>
            <button
              type="button"
              title="Set Base Color from Active Fill/Stroke"
              onClick={() => setGuideBaseHex(activeBase)}
              className="px-1.5 py-1 rounded bg-[#2B2B2B] hover:bg-[#383838] text-[9.5px] text-[#D1D5DB] shrink-0"
            >
              Sync
            </button>
          </div>

          <div>
            <div className="text-[10px] text-[#A0A0A0] mb-1">Harmony Rule Colors</div>
            <div className="grid grid-cols-5 gap-1">
              {palette.harmony.map((hx, idx) => (
                <button
                  key={`${hx}_${idx}`}
                  type="button"
                  title={`${hx} — klik untuk terapkan`}
                  aria-label={`Color Guide Harmoni ${hx}`}
                  onClick={() => onApplySwatch(hx)}
                  className="h-7 rounded border border-[#454545] hover:scale-105 transition-transform"
                  style={{ backgroundColor: hx }}
                />
              ))}
            </div>
          </div>

          <div>
            <div className="text-[10px] text-[#A0A0A0] mb-1">Shades &amp; Tints</div>
            <div className="grid grid-cols-9 gap-0.5 rounded overflow-hidden border border-[#383838]">
              {[...palette.shades.slice().reverse(), palette.baseHex, ...palette.tints].map(
                (hx, idx) => (
                  <button
                    key={`${hx}_${idx}`}
                    type="button"
                    title={hx}
                    onClick={() => onApplySwatch(hx)}
                    className="h-6 hover:opacity-85 transition-opacity"
                    style={{ backgroundColor: hx }}
                  />
                )
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-[#323232]">
            <button
              type="button"
              onClick={() => {
                palette.harmony.forEach((hx) => {
                  onAddColorSwatch({
                    id: uid('sw_cg'),
                    name: `Guide ${hx}`,
                    hex: hx,
                    cmyk: hexToCmykIcc(
                      hx,
                      printSettings.iccProfileId,
                      printSettings.renderingIntent,
                      customIccProfiles
                    ),
                    type: 'global',
                  });
                });
              }}
              className="px-2 py-1 rounded bg-[#2B2B2B] hover:bg-[#383838] text-[10px] text-[#F2F2F2]"
            >
              + Save Group
            </button>
            <button
              type="button"
              disabled={selectedObjs.length === 0}
              onClick={onOpenRecolorModal}
              className="px-2 py-1 rounded bg-[#FF9A00] hover:bg-[#FFB033] disabled:opacity-35 text-[10px] font-semibold text-[#111111]"
            >
              Recolor Artwork...
            </button>
          </div>
        </div>
      </PanelFrame>
    );
  }

  if (panelId === 'graphicStyles') {
    return (
      <PanelFrame
        panelId="graphicStyles"
        title="Graphic Styles"
        shortcut="Shift+F5"
        icon={<Sparkles className="w-3.5 h-3.5" />}
        onClose={onClose}
      >
        <div className="space-y-2.5">
          <div className="grid grid-cols-3 gap-1.5">
            {graphicStyles.map((gs) => {
              const bgStyle = gs.gradient
                ? gs.gradient.type === 'radial'
                  ? `radial-gradient(circle, ${gs.gradient.stops.map((s) => `${s.color} ${s.offset}%`).join(', ')})`
                  : `linear-gradient(${gs.gradient.angle}deg, ${gs.gradient.stops.map((s) => `${s.color} ${s.offset}%`).join(', ')})`
                : gs.fill ?? 'transparent';
              return (
                <button
                  key={gs.id}
                  type="button"
                  aria-label={`Panel Terapkan Gaya ${gs.name}`}
                  onClick={() => onApplyGraphicStyle(gs)}
                  className="p-1.5 rounded border border-[#383838] bg-[#141518] hover:border-[#FF9A00] flex flex-col items-center gap-1 transition-colors"
                >
                  <div
                    className="w-8 h-8 rounded"
                    style={{
                      background: bgStyle,
                      border: gs.stroke
                        ? `${Math.min(4, Math.max(1, gs.strokeWidth))}px solid ${gs.stroke}`
                        : '1px dashed #4B5563',
                      opacity: gs.opacity,
                    }}
                  />
                  <span className="text-[9px] text-[#D1D5DB] truncate w-full text-center">
                    {gs.name}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 pt-1 border-t border-[#323232]">
            <input
              aria-label="Nama Graphic Style Baru"
              type="text"
              placeholder="Nama gaya baru..."
              value={newStyleName}
              onChange={(e) => setNewStyleName(e.target.value)}
              className="flex-1 min-w-0 bg-[#141518] border border-[#383838] rounded px-1.5 py-1 text-[10px] text-white"
            />
            <button
              type="button"
              disabled={selectedObjs.length === 0}
              onClick={() => {
                onSaveGraphicStyleFromSelection(newStyleName);
                setNewStyleName('');
              }}
              className="px-2 py-1 rounded bg-[#2680EB] hover:bg-[#1E6ED0] disabled:opacity-35 text-[10px] font-medium text-white shrink-0"
            >
              + Save
            </button>
          </div>
          {selectedObjs.length === 0 && (
            <p className="text-[9.5px] text-[#8E8E8E]">
              Pilih objek untuk menerapkan atau menyimpan Graphic Style baru.
            </p>
          )}
        </div>
      </PanelFrame>
    );
  }

  if (panelId === 'transform') {
    const primary = selectedObjs[0] ?? null;
    const b = primary ? getObjectBounds(primary) : null;
    return (
      <PanelFrame
        panelId="transform"
        title="Transform"
        shortcut="Shift+F8"
        icon={<Scaling className="w-3.5 h-3.5" />}
        onClose={onClose}
      >
        {primary && b ? (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
              <label className="space-y-0.5">
                <span className="text-[9.5px] text-[#A0A0A0]">X (px)</span>
                <input
                  aria-label="Transform X"
                  type="number"
                  value={round2(b.x)}
                  onChange={(e) => {
                    const nx = Number(e.target.value);
                    if (!Number.isFinite(nx)) return;
                    const dx = nx - b.x;
                    onCommitObjects(
                      objects.map((o) => (o.id === primary.id ? translateObject(o, dx, 0) : o)),
                      undefined,
                      'Transform X'
                    );
                  }}
                  className="w-full bg-[#141518] border border-[#383838] rounded px-1.5 py-1 font-mono-num text-white"
                />
              </label>
              <label className="space-y-0.5">
                <span className="text-[9.5px] text-[#A0A0A0]">Y (px)</span>
                <input
                  aria-label="Transform Y"
                  type="number"
                  value={round2(b.y)}
                  onChange={(e) => {
                    const ny = Number(e.target.value);
                    if (!Number.isFinite(ny)) return;
                    const dy = ny - b.y;
                    onCommitObjects(
                      objects.map((o) => (o.id === primary.id ? translateObject(o, 0, dy) : o)),
                      undefined,
                      'Transform Y'
                    );
                  }}
                  className="w-full bg-[#141518] border border-[#383838] rounded px-1.5 py-1 font-mono-num text-white"
                />
              </label>
              <label className="space-y-0.5">
                <span className="text-[9.5px] text-[#A0A0A0]">W (px)</span>
                <input
                  aria-label="Transform W"
                  type="number"
                  min={2}
                  value={round2(b.width)}
                  onChange={(e) => {
                    const nw = Math.max(2, Number(e.target.value));
                    if (!Number.isFinite(nw)) return;
                    const scaled = scaleProportionalDimensions(b.width, b.height, { width: nw }, lockRatio);
                    const nextBox = { ...b, width: scaled.width, height: scaled.height };
                    onCommitObjects(
                      objects.map((o) => (o.id === primary.id ? scaleObjectToBounds(o, nextBox) : o)),
                      undefined,
                      'Transform Width'
                    );
                  }}
                  className="w-full bg-[#141518] border border-[#383838] rounded px-1.5 py-1 font-mono-num text-white"
                />
              </label>
              <label className="space-y-0.5">
                <span className="text-[9.5px] text-[#A0A0A0]">H (px)</span>
                <input
                  aria-label="Transform H"
                  type="number"
                  min={2}
                  value={round2(b.height)}
                  onChange={(e) => {
                    const nh = Math.max(2, Number(e.target.value));
                    if (!Number.isFinite(nh)) return;
                    const scaled = scaleProportionalDimensions(b.width, b.height, { height: nh }, lockRatio);
                    const nextBox = { ...b, width: scaled.width, height: scaled.height };
                    onCommitObjects(
                      objects.map((o) => (o.id === primary.id ? scaleObjectToBounds(o, nextBox) : o)),
                      undefined,
                      'Transform Height'
                    );
                  }}
                  className="w-full bg-[#141518] border border-[#383838] rounded px-1.5 py-1 font-mono-num text-white"
                />
              </label>
            </div>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setLockRatio((v) => !v)}
                className={`px-2 py-1 rounded border text-[10px] flex items-center gap-1 ${
                  lockRatio
                    ? 'bg-[#2680EB]/20 border-[#2680EB] text-[#93C5FD]'
                    : 'bg-[#141518] border-[#383838] text-[#A0A0A0]'
                }`}
              >
                {lockRatio ? <Link2 className="w-3 h-3" /> : <Unlink2 className="w-3 h-3" />}
                Ratio
              </button>
              <div className="flex items-center gap-1">
                <RotateCw className="w-3 h-3 text-[#A0A0A0]" />
                <input
                  aria-label="Transform Angle"
                  type="number"
                  value={round2(primary.rotation)}
                  onChange={(e) => {
                    const rot = Number(e.target.value);
                    if (!Number.isFinite(rot)) return;
                    onCommitObjects(
                      objects.map((o) =>
                        selectedIds.includes(o.id) ? { ...o, rotation: rot } : o
                      ),
                      undefined,
                      'Transform Rotation'
                    );
                  }}
                  className="w-14 bg-[#141518] border border-[#383838] rounded px-1.5 py-1 text-[10.5px] font-mono-num text-white"
                />
                <span className="text-[10px] text-[#A0A0A0]">°</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[#323232]">
              <button
                type="button"
                onClick={() => onFlip('horizontal')}
                className="py-1 rounded bg-[#2B2B2B] hover:bg-[#383838] text-[10px] text-[#F2F2F2] flex items-center justify-center gap-1"
              >
                <FlipHorizontal2 className="w-3 h-3" /> Flip H
              </button>
              <button
                type="button"
                onClick={() => onFlip('vertical')}
                className="py-1 rounded bg-[#2B2B2B] hover:bg-[#383838] text-[10px] text-[#F2F2F2] flex items-center justify-center gap-1"
              >
                <FlipVertical2 className="w-3 h-3" /> Flip V
              </button>
            </div>
          </div>
        ) : (
          <p className="text-[10.5px] text-[#8E8E8E]">
            Pilih objek pada kanvas untuk mengedit koordinat X, Y, W, H, dan rotasi presisi.
          </p>
        )}
      </PanelFrame>
    );
  }

  // Brushes panel (F5)
  return (
    <PanelFrame
      panelId="brushes"
      title="Brushes"
      shortcut="F5"
      icon={<Paintbrush className="w-3.5 h-3.5" />}
      onClose={onClose}
    >
      <div className="space-y-2">
        <div className="space-y-1 max-h-40 overflow-y-auto">
          {allBrushPresets.map((bp) => {
            const isAct = bp.id === activeBrushPreset.id;
            return (
              <button
                key={bp.id}
                type="button"
                onClick={() => {
                  onChangeBrushPreset(bp);
                  if (selectedObjs.length > 0) onApplyBrushToSelected(bp);
                }}
                className={`w-full px-2 py-1.5 rounded border text-left flex items-center justify-between gap-2 text-[10.5px] ${
                  isAct
                    ? 'bg-[#2B2B2B] border-[#FF9A00] text-white'
                    : 'bg-[#141518] border-[#383838] text-[#D1D5DB] hover:border-[#606060]'
                }`}
              >
                <span className="truncate">{bp.name}</span>
                <span className="text-[9.5px] font-mono-num text-[#A0A0A0] shrink-0">
                  {bp.size}pt · {bp.type}
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-[#323232]">
          <button
            type="button"
            onClick={() => onSelectTool('brush')}
            className="px-2 py-1 rounded bg-[#FF9A00] hover:bg-[#FFB033] text-[10px] font-semibold text-[#111111]"
          >
            Brush Tool (B)
          </button>
          <button
            type="button"
            disabled={selectedObjs.length === 0}
            onClick={onDetachBrush}
            className="px-2 py-1 rounded bg-[#2B2B2B] hover:bg-[#383838] disabled:opacity-35 text-[10px] text-[#D1D5DB]"
          >
            Remove Brush
          </button>
        </div>
      </div>
    </PanelFrame>
  );
};
