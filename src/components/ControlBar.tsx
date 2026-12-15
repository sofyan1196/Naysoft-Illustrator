import React from 'react';
import {
  Eye,
  Group,
  Magnet,
  Plus,
  Spline,
  Ungroup,
  X,
} from 'lucide-react';
import { ToolId, VectorDocument, VectorObject } from '../vector/types';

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
  onGroupSelected: () => void;
  onUngroupSelected: () => void;
  onConvertToPath: () => void;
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
  onGroupSelected,
  onUngroupSelected,
  onConvertToPath,
  outlineMode,
  onToggleOutline,
  smartGuides,
  onToggleSmartGuides,
}) => {
  const primary = selectedObjects.length === 1 ? selectedObjects[0] : null;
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
  const hasGroup = selectedObjects.some((o) => Boolean(o.groupId));

  return (
    <div data-tour="controlbar" className="controlbar-shell bg-[#18191D] border-b border-[#32353D] select-none shrink-0 z-20">
      {/* Document Tabs Bar (Illustrator Multi-Document Ribbon) */}
      <div className="controlbar-tabs h-8 bg-[#141518] border-b border-[#2A2D34] flex items-center px-2 gap-1 overflow-x-auto">
        {documents.map((d) => {
          const active = d.id === activeDocId;
          return (
            <div
              key={d.id}
              className={`group flex items-center gap-1.5 h-7 px-2.5 rounded-t-md border border-b-0 text-xs transition-colors shrink-0 ${
                active
                  ? 'controlbar-tab-active bg-[#1C1D21] border-[#32353D] text-white font-medium'
                  : 'controlbar-tab-idle bg-[#16171B] border-transparent text-[#9CA3AF] hover:text-[#E5E7EB] hover:bg-[#1A1B20]'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectDoc(d.id)}
                className="truncate max-w-[170px] text-left"
              >
                {d.title}
                {d.sourceFormat && d.sourceFormat !== 'Studio' ? ` (${d.sourceFormat})` : ''}
              </button>
              {documents.length > 1 && (
                <button
                  type="button"
                  aria-label={`Tutup tab ${d.title}`}
                  onClick={() => onCloseDoc(d.id)}
                  className="p-0.5 rounded hover:bg-[#2A2D34] text-[#9CA3AF] hover:text-white"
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
          className="h-6 w-6 rounded flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-[#25272C] shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Contextual Control Bar (Options Bar) */}
      <div className="controlbar-options hidden md:flex h-9 bg-[#1C1D21] px-3 items-center justify-between gap-3 text-xs overflow-x-auto">
        <div className="flex items-center gap-3">
          {/* Quick Fill */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-[#9CA3AF]">Fill:</span>
            <input
              aria-label="Control Bar Warna Fill"
              type="color"
              value={(displayFill ?? '#2F80ED').toLowerCase()}
              onChange={(e) => onChangeFill(e.target.value.toUpperCase())}
              className="w-5 h-5 rounded border border-[#32353D] bg-[#141518] p-0 cursor-pointer"
            />
            <button
              type="button"
              onClick={() => onChangeFill(displayFill ? null : '#2F80ED')}
              className="text-[11px] text-[#D1D5DB] hover:text-white px-1.5 py-0.5 rounded bg-[#25272C]"
            >
              {displayFill ? 'None' : 'Isi'}
            </button>
          </div>

          <div className="h-4 w-px bg-[#32353D]" />

          {/* Quick Stroke */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-[#9CA3AF]">Stroke:</span>
            <input
              aria-label="Control Bar Warna Stroke"
              type="color"
              value={displayStroke ?? '#0F172A'}
              onChange={(e) => onChangeStroke(e.target.value.toUpperCase())}
              className="w-5 h-5 rounded border border-[#32353D] bg-[#141518] p-0 cursor-pointer"
            />
            <input
              aria-label="Control Bar Ketebalan Stroke"
              type="number"
              min={0}
              max={60}
              step={0.5}
              value={displayStroke ? displayStrokeW : 0}
              onChange={(e) => onChangeStrokeWidth(Math.max(0, Number(e.target.value)))}
              className="w-12 bg-[#141518] border border-[#32353D] rounded px-1.5 py-0.5 text-[11px] font-mono-num text-white"
            />
            <span className="text-[10px] text-[#9CA3AF]">pt</span>
            <select
              aria-label="Gaya Garis Stroke"
              value={displayDash}
              onChange={(e) => onChangeStrokeDash(e.target.value as 'solid' | 'dashed' | 'dotted')}
              className="bg-[#141518] border border-[#32353D] rounded px-1.5 py-0.5 text-[11px] text-[#E5E7EB]"
            >
              <option value="solid">Solid</option>
              <option value="dashed">Putus-putus</option>
              <option value="dotted">Titik</option>
            </select>
          </div>

          <div className="h-4 w-px bg-[#32353D]" />

          {/* Opacity */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-[#9CA3AF]">Opacity:</span>
            <input
              aria-label="Control Bar Opasitas"
              type="number"
              min={0}
              max={100}
              value={displayOpacity}
              onChange={(e) => onChangeOpacity(Math.min(100, Math.max(0, Number(e.target.value))))}
              className="w-12 bg-[#141518] border border-[#32353D] rounded px-1.5 py-0.5 text-[11px] font-mono-num text-white"
            />
            <span className="text-[10px] text-[#9CA3AF]">%</span>
          </div>

          {/* Group / Expand Contextual Actions */}
          {selectedObjects.length >= 2 && (
            <>
              <div className="h-4 w-px bg-[#32353D]" />
              <button
                type="button"
                onClick={onGroupSelected}
                className="px-2 py-0.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[11px] text-[#E5E7EB] flex items-center gap-1"
              >
                <Group className="w-3 h-3" /> Group
              </button>
            </>
          )}
          {hasGroup && (
            <button
              type="button"
              onClick={onUngroupSelected}
              className="px-2 py-0.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[11px] text-[#E5E7EB] flex items-center gap-1"
            >
              <Ungroup className="w-3 h-3" /> Ungroup
            </button>
          )}
          {primary && primary.type !== 'path' && (
            <button
              type="button"
              onClick={onConvertToPath}
              className="px-2 py-0.5 rounded bg-[#25272C] hover:bg-[#32353D] text-[11px] text-[#E5E7EB] flex items-center gap-1"
            >
              <Spline className="w-3 h-3 text-[#FF9A00]" /> Expand ke Path
            </button>
          )}
        </div>

        {/* Right: Illustrator Smart Guides & Outline Mode Toggles */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            aria-pressed={smartGuides}
            onClick={onToggleSmartGuides}
            className={`px-2 py-0.5 rounded text-[11px] flex items-center gap-1 border transition-colors ${
              smartGuides
                ? 'bg-[#EC4899]/15 border-[#EC4899]/50 text-[#F472B6]'
                : 'bg-[#25272C] border-[#32353D] text-[#9CA3AF] hover:text-white'
            }`}
          >
            <Magnet className="w-3 h-3" /> Smart Guides
          </button>
          <button
            type="button"
            aria-pressed={outlineMode}
            onClick={onToggleOutline}
            className={`px-2 py-0.5 rounded text-[11px] flex items-center gap-1 border transition-colors ${
              outlineMode
                ? 'bg-[#2F80ED]/20 border-[#2F80ED] text-[#60A5FA]'
                : 'bg-[#25272C] border-[#32353D] text-[#9CA3AF] hover:text-white'
            }`}
          >
            <Eye className="w-3 h-3" /> Outline
          </button>
        </div>
      </div>
    </div>
  );
};
