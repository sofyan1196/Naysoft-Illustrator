import React from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  Expand,
  Eye,
  Group,
  Magnet,
  Plus,
  Spline,
  Type,
  Ungroup,
  X,
} from 'lucide-react';
import { AlignMode, ToolId, VectorDocument, VectorObject } from '../vector/types';
import { getMultiBounds, round2 } from '../vector/geometry';
import { describeSelectionExpandability } from '../vector/illustratorTools';

interface ControlBarProps {
  documents: VectorDocument[];
  activeDocId: string;
  onSelectDoc: (id: string) => void;
  onCloseDoc: (id: string) => void;
  onNewDoc: () => void;
  activeTool: ToolId;
  selectedObjects: VectorObject[];
  activeFill: string | null;
  activeStroke: string | null;
  activeStrokeWidth: number;
  onChangeFill: (hex: string | null) => void;
  onChangeStroke: (hex: string | null) => void;
  onChangeStrokeWidth: (w: number) => void;
  onChangeStrokeDash: (dash: 'solid' | 'dashed' | 'dotted') => void;
  onChangeOpacity: (op: number) => void;
  onUpdateSelectedBounds?: (patch: { x?: number; y?: number; width?: number; height?: number }) => void;
  onChangeRotation?: (deg: number) => void;
  onAlignSelected?: (mode: AlignMode) => void;
  onGroupSelected: () => void;
  onUngroupSelected: () => void;
  onConvertToPath: () => void;
  onCreateTextOutlines?: () => void;
  onExpandAppearance?: () => void;
  onOutlineStroke?: () => void;
  outlineMode: boolean;
  onToggleOutline: () => void;
  smartGuides: boolean;
  onToggleSmartGuides: () => void;
}

export const ControlBar: React.FC<ControlBarProps> = ({
  documents,
  activeDocId,
  onSelectDoc,
  onCloseDoc,
  onNewDoc,
  activeTool,
  selectedObjects,
  activeFill,
  activeStroke,
  activeStrokeWidth,
  onChangeFill,
  onChangeStroke,
  onChangeStrokeWidth,
  onChangeStrokeDash,
  onChangeOpacity,
  onUpdateSelectedBounds,
  onChangeRotation,
  onAlignSelected,
  onGroupSelected,
  onUngroupSelected,
  onConvertToPath,
  onCreateTextOutlines,
  onExpandAppearance,
  onOutlineStroke,
  outlineMode,
  onToggleOutline,
  smartGuides,
  onToggleSmartGuides,
}) => {
  const primary = selectedObjects.length === 1 ? selectedObjects[0] : null;
  const selBounds = selectedObjects.length > 0 ? getMultiBounds(selectedObjects) : null;
  const expandInfo = describeSelectionExpandability(selectedObjects);
  const displayFill =
    activeTool === 'livePaint'
      ? activeFill
      : selectedObjects.length > 0
      ? selectedObjects[0].fill
      : activeFill;
  const displayStroke = selectedObjects.length > 0 ? selectedObjects[0].stroke : activeStroke;
  const displayStrokeW =
    selectedObjects.length > 0 ? selectedObjects[0].strokeWidth : activeStrokeWidth;
  const displayDash = selectedObjects.length > 0 ? selectedObjects[0].strokeDash ?? 'solid' : 'solid';
  const displayOpacity = selectedObjects.length > 0 ? Math.round(selectedObjects[0].opacity * 100) : 100;
  const displayRotation = selectedObjects.length > 0 ? round2(selectedObjects[0].rotation) : 0;
  const hasGroup = selectedObjects.some((o) => Boolean(o.groupId));

  return (
    <div
      data-tour="controlbar"
      className="controlbar-shell bg-[#202020] border-b border-[#454545] select-none shrink-0 z-20"
    >
      {/* Document Tabs Bar */}
      <div className="controlbar-tabs h-8 bg-[#1E1E1E] border-b border-[#454545] flex items-center px-2 gap-1 overflow-x-auto">
        {documents.map((d) => {
          const active = d.id === activeDocId;
          return (
            <div
              key={d.id}
              className={`group flex items-center gap-1.5 h-7 px-2.5 rounded-t border border-b-0 text-xs transition-colors shrink-0 ${
                active
                  ? 'controlbar-tab-active bg-[#252525] border-[#454545] text-[#F2F2F2] font-medium'
                  : 'controlbar-tab-idle bg-[#1E1E1E] border-transparent text-[#A0A0A0] hover:text-[#F2F2F2] hover:bg-[#2B2B2B]'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectDoc(d.id)}
                className="truncate max-w-[170px] text-left whitespace-nowrap"
              >
                {d.title}
                {d.sourceFormat && d.sourceFormat !== 'Studio' ? ` (${d.sourceFormat})` : ''}
              </button>
              {documents.length > 1 && (
                <button
                  type="button"
                  aria-label={`Tutup tab ${d.title}`}
                  onClick={() => onCloseDoc(d.id)}
                  className="p-0.5 rounded hover:bg-[#323232] text-[#A0A0A0] hover:text-[#F2F2F2]"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}

        <button
          type="button"
          aria-label="Tab Dokumen Baru"
          title="Buat Dokumen Baru (Ctrl+N)"
          onClick={onNewDoc}
          className="h-6 w-6 rounded flex items-center justify-center text-[#A0A0A0] hover:text-[#F2F2F2] hover:bg-[#323232] shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Contextual Control Bar (X, Y, W, H, Rotation, Fill, Stroke, Opacity, Alignment) */}
      <div className="controlbar-options hidden md:flex h-9 bg-[#252525] px-3 items-center justify-between gap-3 text-xs overflow-x-auto">
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Position & Transform when object(s) selected */}
          {selBounds && onUpdateSelectedBounds && (
            <>
              <div className="flex items-center gap-1.5">
                <label className="flex items-center gap-1 text-[11px] text-[#A0A0A0]">
                  <span>X:</span>
                  <input
                    aria-label="Control Bar Posisi X"
                    type="number"
                    value={round2(selBounds.x)}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) onUpdateSelectedBounds({ x: val });
                    }}
                    className="w-14 bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 text-[11px] font-mono-num text-[#F2F2F2] focus:border-[#2680EB] focus:outline-none"
                  />
                </label>
                <label className="flex items-center gap-1 text-[11px] text-[#A0A0A0]">
                  <span>Y:</span>
                  <input
                    aria-label="Control Bar Posisi Y"
                    type="number"
                    value={round2(selBounds.y)}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) onUpdateSelectedBounds({ y: val });
                    }}
                    className="w-14 bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 text-[11px] font-mono-num text-[#F2F2F2] focus:border-[#2680EB] focus:outline-none"
                  />
                </label>
                <label className="flex items-center gap-1 text-[11px] text-[#A0A0A0]">
                  <span>W:</span>
                  <input
                    aria-label="Control Bar Lebar W"
                    type="number"
                    min={2}
                    value={round2(selBounds.width)}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) onUpdateSelectedBounds({ width: Math.max(2, val) });
                    }}
                    className="w-14 bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 text-[11px] font-mono-num text-[#F2F2F2] focus:border-[#2680EB] focus:outline-none"
                  />
                </label>
                <label className="flex items-center gap-1 text-[11px] text-[#A0A0A0]">
                  <span>H:</span>
                  <input
                    aria-label="Control Bar Tinggi H"
                    type="number"
                    min={2}
                    value={round2(selBounds.height)}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) onUpdateSelectedBounds({ height: Math.max(2, val) });
                    }}
                    className="w-14 bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 text-[11px] font-mono-num text-[#F2F2F2] focus:border-[#2680EB] focus:outline-none"
                  />
                </label>
                {onChangeRotation && (
                  <label className="hidden xl:flex items-center gap-1 text-[11px] text-[#A0A0A0]">
                    <span>Rot:</span>
                    <input
                      aria-label="Control Bar Rotasi"
                      type="number"
                      value={displayRotation}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (Number.isFinite(val)) onChangeRotation(val);
                      }}
                      className="w-12 bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 text-[11px] font-mono-num text-[#F2F2F2] focus:border-[#2680EB] focus:outline-none"
                    />
                    <span className="text-[10px]">°</span>
                  </label>
                )}
              </div>
              <div className="h-4 w-px bg-[#454545]" />
            </>
          )}

          {/* Quick Fill */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-[#A0A0A0]">Fill:</span>
            <input
              aria-label="Control Bar Warna Fill"
              type="color"
              value={(displayFill ?? '#FFFFFF').toLowerCase()}
              onChange={(e) => onChangeFill(e.target.value.toUpperCase())}
              className="w-5 h-5 rounded border border-[#454545] bg-[#1E1E1E] p-0 cursor-pointer"
            />
            <button
              type="button"
              onClick={() => onChangeFill(displayFill ? null : '#FFFFFF')}
              className="text-[11px] text-[#F2F2F2] hover:text-white px-1.5 py-0.5 rounded bg-[#323232] border border-[#454545] whitespace-nowrap"
            >
              {displayFill ? 'None' : 'Isi'}
            </button>
          </div>

          <div className="h-4 w-px bg-[#454545]" />

          {/* Quick Stroke */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-[#A0A0A0]">Stroke:</span>
            <input
              aria-label="Control Bar Warna Stroke"
              type="color"
              value={(displayStroke ?? '#000000').toLowerCase()}
              onChange={(e) => onChangeStroke(e.target.value.toUpperCase())}
              className="w-5 h-5 rounded border border-[#454545] bg-[#1E1E1E] p-0 cursor-pointer"
            />
            <input
              aria-label="Control Bar Ketebalan Stroke"
              type="number"
              min={0}
              max={60}
              step={0.5}
              value={displayStroke ? displayStrokeW : 0}
              onChange={(e) => onChangeStrokeWidth(Math.max(0, Number(e.target.value)))}
              className="w-12 bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 text-[11px] font-mono-num text-[#F2F2F2] focus:border-[#2680EB] focus:outline-none"
            />
            <span className="text-[10px] text-[#A0A0A0]">pt</span>
            <select
              aria-label="Gaya Garis Stroke"
              value={displayDash}
              onChange={(e) => onChangeStrokeDash(e.target.value as 'solid' | 'dashed' | 'dotted')}
              className="bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 text-[11px] text-[#F2F2F2]"
            >
              <option value="solid">Solid</option>
              <option value="dashed">Dashed</option>
              <option value="dotted">Dotted</option>
            </select>
          </div>

          <div className="h-4 w-px bg-[#454545]" />

          {/* Opacity */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-[#A0A0A0]">Opacity:</span>
            <input
              aria-label="Control Bar Opasitas"
              type="number"
              min={0}
              max={100}
              value={displayOpacity}
              onChange={(e) => onChangeOpacity(Math.min(100, Math.max(0, Number(e.target.value))))}
              className="w-12 bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 text-[11px] font-mono-num text-[#F2F2F2] focus:border-[#2680EB] focus:outline-none"
            />
            <span className="text-[10px] text-[#A0A0A0]">%</span>
          </div>

          {/* Quick Alignment Buttons */}
          {selectedObjects.length > 0 && onAlignSelected && (
            <>
              <div className="h-4 w-px bg-[#454545]" />
              <div className="hidden 2xl:flex items-center gap-0.5" role="group" aria-label="Perataan Objek Cepat">
                <button
                  type="button"
                  title="Align Left"
                  onClick={() => onAlignSelected('left')}
                  className="p-1 rounded hover:bg-[#323232] text-[#A0A0A0] hover:text-[#F2F2F2]"
                >
                  <AlignStartVertical className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Align Horizontal Center"
                  onClick={() => onAlignSelected('center')}
                  className="p-1 rounded hover:bg-[#323232] text-[#A0A0A0] hover:text-[#F2F2F2]"
                >
                  <AlignCenterVertical className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Align Right"
                  onClick={() => onAlignSelected('right')}
                  className="p-1 rounded hover:bg-[#323232] text-[#A0A0A0] hover:text-[#F2F2F2]"
                >
                  <AlignEndVertical className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Align Top"
                  onClick={() => onAlignSelected('top')}
                  className="p-1 rounded hover:bg-[#323232] text-[#A0A0A0] hover:text-[#F2F2F2]"
                >
                  <AlignStartHorizontal className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Align Vertical Center"
                  onClick={() => onAlignSelected('middle')}
                  className="p-1 rounded hover:bg-[#323232] text-[#A0A0A0] hover:text-[#F2F2F2]"
                >
                  <AlignCenterHorizontal className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Align Bottom"
                  onClick={() => onAlignSelected('bottom')}
                  className="p-1 rounded hover:bg-[#323232] text-[#A0A0A0] hover:text-[#F2F2F2]"
                >
                  <AlignEndHorizontal className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          )}

          {/* Group / Expand Contextual Actions */}
          {selectedObjects.length >= 2 && (
            <>
              <div className="h-4 w-px bg-[#454545]" />
              <button
                type="button"
                onClick={onGroupSelected}
                className="px-2 py-0.5 rounded bg-[#323232] hover:bg-[#3A3A3A] border border-[#454545] text-[11px] text-[#F2F2F2] flex items-center gap-1 whitespace-nowrap"
              >
                <Group className="w-3 h-3" /> Group
              </button>
            </>
          )}
          {hasGroup && (
            <button
              type="button"
              onClick={onUngroupSelected}
              className="px-2 py-0.5 rounded bg-[#323232] hover:bg-[#3A3A3A] border border-[#454545] text-[11px] text-[#F2F2F2] flex items-center gap-1 whitespace-nowrap"
            >
              <Ungroup className="w-3 h-3" /> Ungroup
            </button>
          )}
          {expandInfo.hasText && onCreateTextOutlines && (
            <button
              type="button"
              title="Ubah Teks menjadi Path Kurva (Ctrl+Shift+O)"
              onClick={onCreateTextOutlines}
              className="px-2 py-0.5 rounded bg-[#323232] hover:bg-[#3A3A3A] border border-[#454545] text-[11px] text-[#F2F2F2] flex items-center gap-1 whitespace-nowrap"
            >
              <Type className="w-3 h-3 text-[#FF9A00]" /> Create Outlines
            </button>
          )}
          {expandInfo.canExpand && onExpandAppearance && (
            <button
              type="button"
              title="Object → Expand / Expand Appearance"
              onClick={onExpandAppearance}
              className="px-2 py-0.5 rounded bg-[#323232] hover:bg-[#3A3A3A] border border-[#454545] text-[11px] text-[#F2F2F2] flex items-center gap-1 whitespace-nowrap"
            >
              <Expand className="w-3 h-3 text-[#38BDF8]" /> {expandInfo.primaryLabel}
            </button>
          )}
          {expandInfo.hasStrokeToOutline && onOutlineStroke && (
            <button
              type="button"
              title="Ubah Garis Stroke menjadi Bentuk Tertutup (Outline Stroke)"
              onClick={onOutlineStroke}
              className="hidden xl:flex px-2 py-0.5 rounded bg-[#323232] hover:bg-[#3A3A3A] border border-[#454545] text-[11px] text-[#F2F2F2] items-center gap-1 whitespace-nowrap"
            >
              Outline Stroke
            </button>
          )}
          {primary && primary.type !== 'path' && primary.type !== 'text' && (
            <button
              type="button"
              title="Konversi Bentuk ke Path Bezier"
              onClick={onConvertToPath}
              className="hidden xl:flex px-2 py-0.5 rounded bg-[#323232] hover:bg-[#3A3A3A] border border-[#454545] text-[11px] text-[#F2F2F2] items-center gap-1 whitespace-nowrap"
            >
              <Spline className="w-3 h-3 text-[#FF9A00]" /> Convert to Path
            </button>
          )}
        </div>

        {/* Right: Smart Guides & Outline Mode Toggles */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            aria-pressed={smartGuides}
            onClick={onToggleSmartGuides}
            className={`px-2 py-0.5 rounded text-[11px] flex items-center gap-1 border transition-colors whitespace-nowrap ${
              smartGuides
                ? 'bg-[#2680EB]/15 border-[#2680EB]/60 text-[#60A5FA]'
                : 'bg-[#323232] border-[#454545] text-[#A0A0A0] hover:text-[#F2F2F2]'
            }`}
          >
            <Magnet className="w-3 h-3" /> Smart Guides
          </button>
          <button
            type="button"
            aria-pressed={outlineMode}
            onClick={onToggleOutline}
            className={`px-2 py-0.5 rounded text-[11px] flex items-center gap-1 border transition-colors whitespace-nowrap ${
              outlineMode
                ? 'bg-[#FF9A00]/15 border-[#FF9A00]/60 text-[#FF9A00]'
                : 'bg-[#323232] border-[#454545] text-[#A0A0A0] hover:text-[#F2F2F2]'
            }`}
          >
            <Eye className="w-3 h-3" /> Outline
          </button>
        </div>
      </div>
    </div>
  );
};
