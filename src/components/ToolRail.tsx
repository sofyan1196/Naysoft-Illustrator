import React from 'react';
import {
  ArrowUpDown,
  Blend,
  Brush,
  Circle,
  Combine,
  Crop,
  Eraser,
  Grid3X3,
  Hand,
  Hexagon,
  Lasso,
  Layers2,
  Minus,
  MoveHorizontal,
  PaintBucket,
  Paintbrush,
  Pencil,
  Pipette,
  Ruler,
  Scaling,
  Scissors,
  Search,
  Slice,
  Spline,
  Square,
  SquareRoundCorner,
  Stamp,
  Star,
  Type,
  Wand2,
  Waves,
  AlignJustify,
} from 'lucide-react';
import { ToolId } from '../vector/types';

// Custom Adobe Illustrator-style toolbar icons for core vector tools
const AiSelectIcon = () => (
  <svg viewBox="0 0 16 16" className="w-4 h-4" fill="currentColor" aria-hidden="true">
    <path d="M3.5 1.5L3.5 13.2L6.6 10.3L8.8 14.8L10.4 14L8.2 9.5L12.3 9.5L3.5 1.5Z" />
  </svg>
);

const AiDirectSelectIcon = () => (
  <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" aria-hidden="true">
    <path d="M3.5 1.8L3.5 13L6.6 10.2L8.8 14.5L10.3 13.7L8.1 9.4L12.2 9.4L3.5 1.8Z" />
  </svg>
);

const AiGroupSelectIcon = () => (
  <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 1.8L3 12.2L5.8 9.6L7.8 13.5L9.2 12.8L7.2 8.9L11 8.9L3 1.8Z" />
    <path d="M12.5 9.5V14.5M10 12H15" strokeLinecap="round" />
  </svg>
);

const AiPenNibIcon = () => (
  <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <path d="M8 1.5L12.5 7.5L10.8 11.5H5.2L3.5 7.5L8 1.5Z" />
    <line x1="8" y1="1.5" x2="8" y2="7.5" />
    <circle cx="8" cy="8.2" r="0.9" fill="currentColor" stroke="none" />
    <rect x="4.8" y="11.5" width="6.4" height="3" rx="0.6" />
  </svg>
);

const AiCurvaturePenIcon = () => (
  <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <path d="M6.5 1.5L10.3 6.6L8.9 10H4.1L2.7 6.6L6.5 1.5Z" />
    <line x1="6.5" y1="1.5" x2="6.5" y2="6.6" />
    <rect x="3.9" y="10" width="5.2" height="2.4" rx="0.5" />
    <path d="M9.5 14C11.2 10.8 13.2 10.8 14.5 13.5" strokeWidth="1.4" />
  </svg>
);

const AiSpiralIcon = () => (
  <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" aria-hidden="true">
    <path d="M8 8.2C8 7.3 8.8 6.8 9.5 7.2C10.5 7.7 10.6 9.3 9.7 10.1C8.3 11.2 6.2 10.6 5.5 9C4.5 6.8 5.9 4.3 8.3 3.9C11.4 3.4 14 6 13.6 9.2C13.2 12.6 9.9 14.8 6.5 14C3.5 13.3 1.7 10.2 2.4 7" />
  </svg>
);

const AiRotateIcon = () => (
  <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12.8 7.6A4.9 4.9 0 1 1 8.8 3.2" />
    <polyline points="10.2,1.6 13,3.3 11.1,5.8" />
    <circle cx="8" cy="8.2" r="1.1" fill="currentColor" stroke="none" />
  </svg>
);

const AiRotateViewIcon = () => (
  <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="4" y="4.5" width="8" height="7" rx="1" transform="rotate(-15 8 8)" />
    <path d="M12.8 4.8A5.4 5.4 0 0 1 13.2 10.5" />
    <polyline points="11.3,10.2 13.3,10.9 14.3,9" />
  </svg>
);

interface ToolRailProps {
  activeTool: ToolId;
  onSelectTool: (tool: ToolId) => void;
  activeFill: string | null;
  activeStroke: string | null;
  activeColorTarget: 'fill' | 'stroke';
  onSetColorTarget: (target: 'fill' | 'stroke') => void;
  onSwapFillStroke: () => void;
  onResetColors: () => void;
  onClearActiveColor: () => void;
  hiddenTools?: ToolId[];
  onDoubleClickTool?: (tool: ToolId) => void;
}

const TOOL_GROUPS: Array<{
  title: string;
  items: Array<{ id: ToolId; label: string; icon: React.ReactNode }>;
}> = [
  {
    title: 'Seleksi',
    items: [
      { id: 'select', label: 'Selection Tool (V)', icon: <AiSelectIcon /> },
      { id: 'direct', label: 'Direct Selection Tool (A)', icon: <AiDirectSelectIcon /> },
      { id: 'groupSelect', label: 'Group Selection Tool (Shift+A)', icon: <AiGroupSelectIcon /> },
      { id: 'lasso', label: 'Lasso Tool Seleksi Bebas (Q)', icon: <Lasso className="w-4 h-4" /> },
      { id: 'magicWand', label: 'Magic Wand Seleksi Warna (Y)', icon: <Wand2 className="w-4 h-4" /> },
    ],
  },
  {
    title: 'Gambar',
    items: [
      { id: 'pen', label: 'Pen Tool Bezier (P)', icon: <AiPenNibIcon /> },
      { id: 'curvature', label: 'Curvature Tool (Shift+C / Shift+~)', icon: <AiCurvaturePenIcon /> },
      { id: 'pencil', label: 'Pencil Smooth Tool (N)', icon: <Pencil className="w-4 h-4" /> },
      { id: 'brush', label: 'Brush Tool (B)', icon: <Paintbrush className="w-4 h-4" /> },
      { id: 'blobBrush', label: 'Blob Brush Fill Stroke (Shift+B)', icon: <Brush className="w-4 h-4" /> },
    ],
  },
  {
    title: 'Bentuk',
    items: [
      { id: 'line', label: 'Line Segment Tool (\\)', icon: <Minus className="w-4 h-4 -rotate-45" /> },
      { id: 'rect', label: 'Rectangle Tool (M)', icon: <Square className="w-4 h-4" /> },
      { id: 'roundedRect', label: 'Rounded Rectangle Tool (Shift+N)', icon: <SquareRoundCorner className="w-4 h-4" /> },
      { id: 'ellipse', label: 'Ellipse Tool (L)', icon: <Circle className="w-4 h-4" /> },
      { id: 'polygon', label: 'Polygon Tool (G)', icon: <Hexagon className="w-4 h-4" /> },
      { id: 'star', label: 'Star Tool (S)', icon: <Star className="w-4 h-4" /> },
      { id: 'spiral', label: 'Spiral Tool (Shift+P)', icon: <AiSpiralIcon /> },
    ],
  },
  {
    title: 'Edit',
    items: [
      { id: 'scissors', label: 'Scissors Tool Potong Path (C)', icon: <Scissors className="w-4 h-4" /> },
      { id: 'knife', label: 'Knife Tool Potong Bebas (K)', icon: <Slice className="w-4 h-4" /> },
      { id: 'eraser', label: 'Eraser Tool Penghapus (Shift+E)', icon: <Eraser className="w-4 h-4" /> },
      { id: 'shapeBuilder', label: 'Shape Builder Tool (Shift+M)', icon: <Combine className="w-4 h-4" /> },
      { id: 'livePaint', label: 'Live Paint Tool (Shift+L)', icon: <PaintBucket className="w-4 h-4" /> },
      { id: 'width', label: 'Width Tool Ketebalan Variabel (Shift+W)', icon: <MoveHorizontal className="w-4 h-4" /> },
      { id: 'blend', label: 'Blend Tool Transisi Objek (W)', icon: <Layers2 className="w-4 h-4" /> },
      { id: 'rotate', label: 'Rotate Tool — Putar & Atur Pivot (R) · Klik 2× Dialog', icon: <AiRotateIcon /> },
      { id: 'freeTransform', label: 'Free Transform & Distort Tool (E)', icon: <Scaling className="w-4 h-4" /> },
      { id: 'liquify', label: 'Liquify Tools: Warp/Twirl/Bloat (Shift+R)', icon: <Waves className="w-4 h-4" /> },
    ],
  },
  {
    title: 'Teks',
    items: [
      { id: 'text', label: 'Type Tool (T)', icon: <Type className="w-4 h-4" /> },
      { id: 'areaType', label: 'Area Type Tool (Paragraf)', icon: <AlignJustify className="w-4 h-4" /> },
      { id: 'typeOnPath', label: 'Type on Path Tool (Shift+T)', icon: <Spline className="w-4 h-4 rotate-90" /> },
      { id: 'symbolSprayer', label: 'Symbol Sprayer Tool (Shift+S)', icon: <Stamp className="w-4 h-4" /> },
    ],
  },
  {
    title: 'Warna',
    items: [
      { id: 'gradient', label: 'Gradient Tool (U)', icon: <Blend className="w-4 h-4" /> },
      { id: 'gradientMesh', label: 'Gradient Mesh Tool (Shift+U)', icon: <Grid3X3 className="w-4 h-4" /> },
      { id: 'eyedropper', label: 'Eyedropper Tool (I)', icon: <Pipette className="w-4 h-4" /> },
      { id: 'measure', label: 'Measure & Dimension Tool (Shift+D)', icon: <Ruler className="w-4 h-4" /> },
      { id: 'artboard', label: 'Artboard Tool (Shift+O)', icon: <Crop className="w-4 h-4" /> },
      { id: 'hand', label: 'Hand Tool Pan (H)', icon: <Hand className="w-4 h-4" /> },
      { id: 'rotateView', label: 'Rotate View Kanvas (Shift+H)', icon: <AiRotateViewIcon /> },
      { id: 'zoom', label: 'Zoom Tool (Z)', icon: <Search className="w-4 h-4" /> },
    ],
  },
];

export const ToolRail: React.FC<ToolRailProps> = ({
  activeTool,
  onSelectTool,
  activeFill,
  activeStroke,
  activeColorTarget,
  onSetColorTarget,
  onSwapFillStroke,
  onResetColors,
  onClearActiveColor,
  hiddenTools = [],
  onDoubleClickTool,
}) => {
  const hiddenSet = new Set(hiddenTools);
  return (
    <aside
      data-tour="toolrail"
      aria-label="Alat Menggambar Vektor"
      className="w-12 sm:w-[70px] bg-[#1C1D21] border-r border-[#32353D] flex flex-col items-center py-2 justify-between shrink-0 select-none z-20 overflow-y-auto"
    >
      <div className="w-full px-1.5 space-y-2">
        {TOOL_GROUPS.map((grp, gIdx) => {
          const visibleItems = grp.items.filter((t) => !hiddenSet.has(t.id) || t.id === activeTool);
          if (visibleItems.length === 0) return null;
          return (
            <div key={grp.title} className={gIdx > 0 ? 'pt-1.5 border-t border-[#2A2D34]' : ''}>
              <div className="hidden sm:block text-[8px] uppercase tracking-wider text-[#6B7280] text-center mb-1 truncate">
                {grp.title}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {visibleItems.map((tool) => {
                  const isActive = activeTool === tool.id;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      aria-label={tool.label}
                      title={tool.label}
                      aria-pressed={isActive}
                      onClick={() => onSelectTool(tool.id)}
                      onDoubleClick={() => onDoubleClickTool?.(tool.id)}
                      className={`h-7 rounded flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2680EB] ${
                        isActive
                          ? 'bg-[#FF9A00] text-[#1E1E1E] shadow-sm'
                          : 'text-[#A0A0A0] hover:bg-[#323232] hover:text-[#F2F2F2]'
                      }`}
                    >
                      {tool.icon}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Classic Illustrator Fill / Stroke Box + None */}
      <div className="flex flex-col items-center gap-2 pt-3 border-t border-[#32353D] w-full px-1.5 mt-2">
        <div className="relative w-9 h-9">
          <button
            type="button"
            aria-label="Pilih Warna Stroke"
            title="Warna Stroke (X)"
            onClick={() => onSetColorTarget('stroke')}
            className={`absolute bottom-0 right-0 w-5 h-5 rounded-sm border-2 transition-transform ${
              activeColorTarget === 'stroke'
                ? 'border-[#2F80ED] z-10 scale-105'
                : 'border-[#6B7280] z-0'
            }`}
            style={{
              backgroundColor: activeStroke ?? 'transparent',
            }}
          >
            {!activeStroke && (
              <span className="block w-full h-[2px] bg-red-500 rotate-45 translate-y-[7px]" />
            )}
          </button>

          <button
            type="button"
            aria-label="Pilih Warna Fill"
            title="Warna Fill (X)"
            onClick={() => onSetColorTarget('fill')}
            className={`absolute top-0 left-0 w-5 h-5 rounded-sm border-2 transition-transform ${
              activeColorTarget === 'fill'
                ? 'border-[#2F80ED] z-10 scale-105'
                : 'border-[#9CA3AF] z-0'
            }`}
            style={{
              backgroundColor: activeFill ?? 'transparent',
            }}
          >
            {!activeFill && (
              <span className="block w-full h-[2px] bg-red-500 rotate-45 translate-y-[7px]" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Tukar Fill dan Stroke"
            title="Tukar Fill & Stroke (Shift+X)"
            onClick={onSwapFillStroke}
            className="p-1 rounded text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34]"
          >
            <ArrowUpDown className="w-3 h-3" />
          </button>
          <button
            type="button"
            aria-label="Reset Warna Default"
            title="Default Fill Putih & Stroke Hitam (D)"
            onClick={onResetColors}
            className="w-4 h-4 rounded-sm border border-[#6B7280] flex items-center justify-center hover:border-white"
          >
            <span className="w-2 h-2 bg-white block rounded-[1px]" />
          </button>
          <button
            type="button"
            aria-label="Hapus Warna Aktif (None)"
            title="Tanpa Warna / None (/)"
            onClick={onClearActiveColor}
            className="w-4 h-4 rounded-sm border border-[#6B7280] bg-[#141518] flex items-center justify-center hover:border-white overflow-hidden"
          >
            <span className="w-4 h-[1.5px] bg-red-500 -rotate-45 block" />
          </button>
        </div>
      </div>
    </aside>
  );
};
