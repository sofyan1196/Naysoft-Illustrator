import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { getMultiBounds, round2 } from '../vector/geometry';
import { formatUnitValue, UNIT_LABELS } from '../vector/prepress';
import { ArtboardItem, DocumentUnit, IccProfileInfo, ToolId, VectorObject } from '../vector/types';

export type StatusReadoutMode = 'tool' | 'colorProfile' | 'undos' | 'selection' | 'dateTime';

interface StatusBarProps {
  appVersion: string;
  appBuild: string;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  onFitArtboard: () => void;
  artboards: ArtboardItem[];
  activeArtboardId: string;
  onSelectArtboard: (id: string) => void;
  activeToolLabel: string;
  activeTool: ToolId;
  selectedObjects: VectorObject[];
  totalObjectsCount: number;
  cursorPos: { x: number; y: number };
  unit: DocumentUnit;
  onCycleUnit: () => void;
  activeIcc: IccProfileInfo;
  softProofing: boolean;
  outlineMode: boolean;
  drawMode: 'normal' | 'behind' | 'inside';
  undoCount: number;
  redoCount: number;
  onOpenPrintColorModal: () => void;
  onOpenAboutModal: () => void;
}

const ZOOM_PRESETS = [0.0625, 0.125, 0.25, 0.5, 0.6667, 1, 1.5, 2, 3, 4, 8, 16, 32, 64];

export const StatusBar: React.FC<StatusBarProps> = ({
  appVersion,
  appBuild,
  zoom,
  onZoomChange,
  onFitArtboard,
  artboards,
  activeArtboardId,
  onSelectArtboard,
  activeToolLabel,
  selectedObjects,
  totalObjectsCount,
  cursorPos,
  unit,
  onCycleUnit,
  activeIcc,
  softProofing,
  outlineMode,
  drawMode,
  undoCount,
  redoCount,
  onOpenPrintColorModal,
  onOpenAboutModal,
}) => {
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false);
  const [statusMode, setStatusMode] = useState<StatusReadoutMode>('tool');
  const zoomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!zoomMenuOpen) return;
    const onDown = (ev: MouseEvent) => {
      if (zoomRef.current && !zoomRef.current.contains(ev.target as Node)) {
        setZoomMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [zoomMenuOpen]);

  const selBounds = selectedObjects.length > 0 ? getMultiBounds(selectedObjects) : null;
  const unitLabel = UNIT_LABELS[unit];
  const activeAbIdx = Math.max(0, artboards.findIndex((ab) => ab.id === activeArtboardId));

  const statusText = (() => {
    switch (statusMode) {
      case 'colorProfile':
        return `${activeIcc.colorSpace} / ${outlineMode ? 'Outline' : softProofing ? 'Proof Preview' : 'Preview'} · ${activeIcc.name}`;
      case 'undos':
        return `Undo: ${undoCount} · Redo: ${redoCount}`;
      case 'selection':
        return selBounds
          ? `${selectedObjects.length} selected (${formatUnitValue(selBounds.width, unit)}×${formatUnitValue(selBounds.height, unit)} ${unitLabel})`
          : 'No selection';
      case 'dateTime':
        return new Date().toLocaleDateString('en-US', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
      case 'tool':
      default:
        return activeToolLabel;
    }
  })();

  return (
    <footer
      aria-label="Status Bar Dokumen"
      className="h-7 bg-[#202020] border-t border-[#454545] px-2.5 flex items-center justify-between text-[11px] text-[#A0A0A0] select-none shrink-0 gap-2 z-20"
    >
      <div className="flex items-center gap-2 min-w-0">
        {/* Interactive Zoom Preset Selector */}
        <div ref={zoomRef} className="relative shrink-0">
          <button
            type="button"
            aria-label="Pilih Level Zoom Kanvas"
            title="Klik untuk memilih tingkat pembesaran kanvas"
            onClick={() => setZoomMenuOpen((v) => !v)}
            className="h-5 px-1.5 rounded bg-[#1E1E1E] hover:bg-[#323232] border border-[#454545] text-[#F2F2F2] font-mono-num text-[11px] flex items-center gap-1 transition-colors"
          >
            <span>{Math.round(zoom * 100)}%</span>
            <ChevronDown className="w-3 h-3 opacity-70" />
          </button>
          {zoomMenuOpen && (
            <div
              role="menu"
              aria-label="Preset Level Zoom"
              className="footer-zoom-menu absolute left-0 bottom-full mb-1 w-40 bg-[#2B2B2B] border border-[#454545] rounded-md shadow-2xl py-1 z-50 max-h-64 overflow-y-auto"
            >
              <button
                type="button"
                onClick={() => {
                  setZoomMenuOpen(false);
                  onFitArtboard();
                }}
                className="w-full px-2.5 py-1 text-left text-[11px] text-[#F2F2F2] hover:bg-[#2680EB] hover:text-white flex items-center justify-between"
              >
                <span>Fit Artboard</span>
                <span className="text-[10px] opacity-65 font-mono-num">Ctrl+0</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoomMenuOpen(false);
                  onZoomChange(1);
                }}
                className="w-full px-2.5 py-1 text-left text-[11px] text-[#F2F2F2] hover:bg-[#2680EB] hover:text-white flex items-center justify-between"
              >
                <span>Actual Size</span>
                <span className="text-[10px] opacity-65 font-mono-num">100%</span>
              </button>
              <div className="my-1 border-t border-[#454545]" />
              {ZOOM_PRESETS.map((zVal) => {
                const pctLabel =
                  zVal === 0.0625
                    ? '6.25%'
                    : zVal === 0.125
                    ? '12.5%'
                    : zVal === 0.6667
                    ? '66.67%'
                    : `${Math.round(zVal * 100)}%`;
                const isCurrent = Math.abs(zoom - zVal) < 0.01;
                return (
                  <button
                    key={zVal}
                    type="button"
                    onClick={() => {
                      setZoomMenuOpen(false);
                      onZoomChange(zVal);
                    }}
                    className={`w-full px-2.5 py-1 text-left text-[11px] font-mono-num flex items-center justify-between hover:bg-[#2680EB] hover:text-white ${
                      isCurrent ? 'text-[#FF9A00] font-semibold' : 'text-[#F2F2F2]'
                    }`}
                  >
                    <span>{pctLabel}</span>
                    {isCurrent && <span className="text-[9px]">●</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Artboard Stepper Navigation */}
        <div className="hidden md:flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            aria-label="Artboard Pertama"
            title="Artboard Pertama"
            disabled={activeAbIdx <= 0}
            onClick={() => onSelectArtboard(artboards[0].id)}
            className="p-0.5 rounded hover:bg-[#323232] disabled:opacity-30 text-[#A0A0A0] hover:text-[#F2F2F2]"
          >
            <ChevronsLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Artboard Sebelumnya"
            title="Artboard Sebelumnya"
            disabled={activeAbIdx <= 0}
            onClick={() => onSelectArtboard(artboards[Math.max(0, activeAbIdx - 1)].id)}
            className="p-0.5 rounded hover:bg-[#323232] disabled:opacity-30 text-[#A0A0A0] hover:text-[#F2F2F2]"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <select
            aria-label="Pilih Artboard Aktif"
            value={activeArtboardId}
            onChange={(e) => onSelectArtboard(e.target.value)}
            className="bg-[#1E1E1E] border border-[#454545] rounded px-1.5 py-0.5 text-[11px] text-[#F2F2F2] font-mono-num max-w-[180px]"
          >
            {artboards.map((ab, idx) => (
              <option key={ab.id} value={ab.id}>
                {String(idx + 1).padStart(2, '0')} {ab.name} ({round2(ab.width)}×{round2(ab.height)})
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-label="Artboard Berikutnya"
            title="Artboard Berikutnya"
            disabled={activeAbIdx >= artboards.length - 1}
            onClick={() => onSelectArtboard(artboards[Math.min(artboards.length - 1, activeAbIdx + 1)].id)}
            className="p-0.5 rounded hover:bg-[#323232] disabled:opacity-30 text-[#A0A0A0] hover:text-[#F2F2F2]"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Artboard Terakhir"
            title="Artboard Terakhir"
            disabled={activeAbIdx >= artboards.length - 1}
            onClick={() => onSelectArtboard(artboards[artboards.length - 1].id)}
            className="p-0.5 rounded hover:bg-[#323232] disabled:opacity-30 text-[#A0A0A0] hover:text-[#F2F2F2]"
          >
            <ChevronsRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="hidden lg:block h-3.5 w-px bg-[#454545] shrink-0" />

        {/* Illustrator Status Menu Switcher + Readout */}
        <div className="flex items-center gap-1.5 min-w-0">
          <select
            aria-label="Mode Info Status Bar"
            title="Pilih informasi yang ditampilkan di Status Bar (ala Adobe Illustrator)"
            value={statusMode}
            onChange={(e) => setStatusMode(e.target.value as StatusReadoutMode)}
            className="bg-[#1E1E1E] border border-[#454545] rounded px-1 py-0.5 text-[10px] text-[#D1D5DB] shrink-0"
          >
            <option value="tool">Current Tool</option>
            <option value="colorProfile">Document Color Profile</option>
            <option value="undos">Number of Undos</option>
            <option value="selection">Selection</option>
            <option value="dateTime">Date and Time</option>
          </select>
          <span className="truncate pr-1 text-[#F2F2F2]">{statusText}</span>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0 font-mono-num">
        {drawMode !== 'normal' && (
          <span
            className="px-1.5 py-0.5 rounded text-[10px] font-sans font-medium bg-[#FF9A00]/15 text-[#FF9A00] border border-[#FF9A00]/45"
            title="Mode Menggambar aktif (Shift+D)"
          >
            {drawMode === 'inside' ? 'Draw Inside' : 'Draw Behind'}
          </span>
        )}
        {selBounds && (
          <span className="hidden xl:inline text-[#2680EB]" title="Koordinat & Ukuran Seleksi">
            Sel: {formatUnitValue(selBounds.x, unit)}, {formatUnitValue(selBounds.y, unit)} ·{' '}
            {formatUnitValue(selBounds.width, unit)}×{formatUnitValue(selBounds.height, unit)} {unitLabel}
          </span>
        )}
        <span className="hidden sm:inline">
          X: {formatUnitValue(cursorPos.x, unit)} · Y: {formatUnitValue(cursorPos.y, unit)}
          <button
            type="button"
            title="Klik untuk ganti unit (px / mm / cm / in / pt / pica)"
            onClick={onCycleUnit}
            className="ml-1 px-1 rounded hover:bg-[#323232] text-[#F2F2F2] transition-colors"
          >
            {unitLabel}
          </button>
        </span>
        <button
          type="button"
          onClick={onOpenPrintColorModal}
          className={`hidden xl:inline px-1.5 py-0.5 rounded text-[10px] border transition-colors ${
            softProofing
              ? 'border-[#FF9A00]/60 text-[#FF9A00] bg-[#FF9A00]/10'
              : 'border-[#454545] text-[#F2F2F2] bg-[#1E1E1E] hover:bg-[#323232]'
          }`}
          title={`${activeIcc.name} — Klik untuk pengaturan ICC & Soft Proofing`}
        >
          {activeIcc.colorSpace} / {outlineMode ? 'Outline' : softProofing ? 'Proof' : 'Preview'}
        </button>
        <span>{totalObjectsCount} objects</span>
        <button
          type="button"
          onClick={onOpenAboutModal}
          title="NAYSOFT VECTA — Klik untuk Info & Ekspor Logo"
          className="text-[#FF9A00] hover:text-[#FF5A1F] transition-colors font-medium"
        >
          v{appVersion} · Build {appBuild}
        </button>
      </div>
    </footer>
  );
};
