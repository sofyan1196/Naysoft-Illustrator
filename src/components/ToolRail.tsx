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
  MousePointer,
  MousePointer2,
  MousePointerClick,
  MoveHorizontal,
  PaintBucket,
  Paintbrush,
  PenTool,
  Pencil,
  Pipette,
  RotateCw,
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
}

const TOOL_GROUPS: Array<{
  title: string;
  items: Array<{ id: ToolId; label: string; icon: React.ReactNode }>;
}> = [
  {
    title: 'Seleksi',
    items: [
      { id: 'select', label: 'Selection Tool (V)', icon: <MousePointer className="w-4 h-4" /> },
      { id: 'direct', label: 'Direct Selection Tool (A)', icon: <MousePointer2 className="w-4 h-4" /> },
      { id: 'groupSelect', label: 'Group Selection Tool (Shift+A)', icon: <MousePointerClick className="w-4 h-4" /> },
      { id: 'lasso', label: 'Lasso Tool Seleksi Bebas (Q)', icon: <Lasso className="w-4 h-4" /> },
      { id: 'magicWand', label: 'Magic Wand Seleksi Warna (Y)', icon: <Wand2 className="w-4 h-4" /> },
    ],
  },
  {
    title: 'Gambar',
    items: [
      { id: 'pen', label: 'Pen Tool Bezier (P)', icon: <PenTool className="w-4 h-4" /> },
      { id: 'curvature', label: 'Curvature Tool (Shift+~)', icon: <Spline className="w-4 h-4" /> },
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
      { id: 'spiral', label: 'Spiral Tool (Shift+P)', icon: <RotateCw className="w-4 h-4" /> },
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
      { id: 'rotateView', label: 'Rotate View Kanvas (Shift+H)', icon: <RotateCw className="w-4 h-4" /> },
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
                      className={`h-7 rounded flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F80ED] ${
                        isActive
                          ? 'bg-[#2F80ED] text-white shadow-sm'
                          : 'text-[#9CA3AF] hover:bg-[#2A2D34] hover:text-[#F3F4F6]'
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
            title="Warna Stroke"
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
            title="Warna Fill"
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
            title="Tukar Fill & Stroke (X)"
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
