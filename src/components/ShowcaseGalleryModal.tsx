import React, { useMemo, useState } from 'react';
import { BookOpen, Compass, Layers, Play, X } from 'lucide-react';
import { getPolygonVertices, pathToSvgD, pointsToSvgPath } from '../vector/geometry';
import { SHOWCASE_ARTWORKS, ShowcaseArtwork, ShowcaseCategory } from '../vector/samples';
import { GradientFill, VectorDocument, VectorObject } from '../vector/types';

interface ShowcaseGalleryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenArtwork: (doc: VectorDocument, startTourAfter?: boolean) => void;
}

const CATEGORIES: Array<'Semua' | ShowcaseCategory> = [
  'Semua',
  'Ilustrasi',
  'Logo & Merek',
  'Kemasan & Cetak',
  'UI & Ornamen',
];

function strokeDashAttr(dash?: 'solid' | 'dashed' | 'dotted'): string | undefined {
  if (dash === 'dashed') return '6 4';
  if (dash === 'dotted') return '2 4';
  return undefined;
}

function renderGradientDef(id: string, grad: GradientFill): React.ReactNode {
  if (grad.type === 'radial') {
    return (
      <radialGradient key={id} id={id} cx="50%" cy="50%" r="55%">
        {grad.stops.map((s, idx) => (
          <stop key={idx} offset={`${s.offset}%`} stopColor={s.color} />
        ))}
      </radialGradient>
    );
  }
  const rad = ((grad.angle ?? 180) - 90) * (Math.PI / 180);
  const x1 = 50 - Math.cos(rad) * 50;
  const y1 = 50 - Math.sin(rad) * 50;
  const x2 = 50 + Math.cos(rad) * 50;
  const y2 = 50 + Math.sin(rad) * 50;
  return (
    <linearGradient key={id} id={id} x1={`${x1}%`} y1={`${y1}%`} x2={`${x2}%`} y2={`${y2}%`}>
      {grad.stops.map((s, idx) => (
        <stop key={idx} offset={`${s.offset}%`} stopColor={s.color} />
      ))}
    </linearGradient>
  );
}

const VectorArtworkThumbnail: React.FC<{ doc: VectorDocument; prefix: string }> = ({ doc, prefix }) => {
  const { width, height, background } = doc.artboard;

  const gradients = useMemo(() => {
    const defs: React.ReactNode[] = [];
    for (const obj of doc.objects) {
      if (obj.gradient && obj.visible) {
        defs.push(renderGradientDef(`${prefix}_grad_${obj.id}`, obj.gradient));
      }
    }
    return defs;
  }, [doc.objects, prefix]);

  const renderObject = (obj: VectorObject): React.ReactNode => {
    if (!obj.visible) return null;
    const fillVal = obj.gradient ? `url(#${prefix}_grad_${obj.id})` : obj.fill ?? 'none';
    const strokeVal = obj.stroke ?? 'none';
    const strokeWidth = obj.stroke ? obj.strokeWidth : 0;
    const dash = strokeDashAttr(obj.strokeDash);

    if (obj.type === 'rect') {
      const cx = obj.x + obj.width / 2;
      const cy = obj.y + obj.height / 2;
      return (
        <rect
          key={obj.id}
          x={obj.x}
          y={obj.y}
          width={obj.width}
          height={obj.height}
          rx={obj.rx}
          fill={fillVal}
          stroke={strokeVal}
          strokeWidth={strokeWidth}
          strokeDasharray={dash}
          opacity={obj.opacity}
          transform={obj.rotation ? `rotate(${obj.rotation} ${cx} ${cy})` : undefined}
        />
      );
    }

    if (obj.type === 'ellipse') {
      return (
        <ellipse
          key={obj.id}
          cx={obj.cx}
          cy={obj.cy}
          rx={obj.rx}
          ry={obj.ry}
          fill={fillVal}
          stroke={strokeVal}
          strokeWidth={strokeWidth}
          strokeDasharray={dash}
          opacity={obj.opacity}
          transform={obj.rotation ? `rotate(${obj.rotation} ${obj.cx} ${obj.cy})` : undefined}
        />
      );
    }

    if (obj.type === 'polygon') {
      const pts = getPolygonVertices(obj.cx, obj.cy, obj.radius, obj.sides, obj.isStar, obj.innerRadius);
      const d = pointsToSvgPath(pts, true);
      return (
        <path
          key={obj.id}
          d={d}
          fill={fillVal}
          stroke={strokeVal}
          strokeWidth={strokeWidth}
          strokeDasharray={dash}
          opacity={obj.opacity}
          transform={obj.rotation ? `rotate(${obj.rotation} ${obj.cx} ${obj.cy})` : undefined}
        />
      );
    }

    if (obj.type === 'path') {
      return (
        <path
          key={obj.id}
          d={pathToSvgD(obj)}
          fill={fillVal}
          stroke={strokeVal}
          strokeWidth={strokeWidth}
          strokeLinecap={obj.strokeCap ?? 'round'}
          strokeLinejoin={obj.strokeJoin ?? 'round'}
          strokeDasharray={dash}
          fillRule={obj.fillRule ?? 'evenodd'}
          opacity={obj.opacity}
        />
      );
    }

    if (obj.type === 'text') {
      return (
        <text
          key={obj.id}
          x={obj.x}
          y={obj.y}
          fill={obj.fill ?? '#111827'}
          fontSize={obj.fontSize}
          fontFamily={obj.fontFamily}
          fontWeight={obj.fontWeight}
          fontStyle={obj.fontStyle ?? 'normal'}
          opacity={obj.opacity}
        >
          {obj.text}
        </text>
      );
    }

    return null;
  };

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-full block"
      role="img"
      aria-label={`Pratinjau vektor ${doc.title}`}
    >
      <defs>{gradients}</defs>
      <rect x={0} y={0} width={width} height={height} fill={background || '#FFFFFF'} />
      {doc.objects.map(renderObject)}
    </svg>
  );
};

export const ShowcaseGalleryModal: React.FC<ShowcaseGalleryModalProps> = ({
  isOpen,
  onClose,
  onOpenArtwork,
}) => {
  const [category, setCategory] = useState<'Semua' | ShowcaseCategory>('Semua');

  const items = useMemo(() => {
    const base =
      category === 'Semua'
        ? SHOWCASE_ARTWORKS
        : SHOWCASE_ARTWORKS.filter((item) => item.category === category);
    return base.map((item) => ({
      artwork: item,
      doc: item.createDocument(),
    }));
  }, [category]);

  if (!isOpen) return null;

  const handleOpen = (artwork: ShowcaseArtwork, startTourAfter = false) => {
    const freshDoc = artwork.createDocument();
    onOpenArtwork(freshDoc, startTourAfter);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Galeri Karya VektorAI Studio"
      onClick={onClose}
    >
      <div
        className="bg-[#1C1D21] border border-[#32353D] rounded-xl w-full max-w-5xl max-h-[88vh] shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#32353D] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#25272C] border border-[#3B3F4A] flex items-center justify-center text-[#FF9A00] shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-white truncate">
                Galeri Hasil Karya VektorAI Studio
              </h2>
              <p className="text-xs text-[#9CA3AF] truncate">
                Setiap karya bersifat vektor 100% — klik untuk membuka di kanvas dan mengedit layer, kurva Bezier, serta warnanya.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup galeri karya"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="px-6 py-3 border-b border-[#2A2D34] bg-[#18191D] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#141518] border border-[#2A2D34] rounded-lg">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  category === cat
                    ? 'bg-[#2F80ED] text-white'
                    : 'text-[#9CA3AF] hover:text-white hover:bg-[#23252B]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <span className="text-xs text-[#9CA3AF] font-mono-num">
            {items.length} karya tersedia
          </span>
        </div>

        {/* Showcase Grid */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map(({ artwork, doc }) => (
            <article
              key={artwork.id}
              className="bg-[#23252B] border border-[#32353D] hover:border-[#4B5563] rounded-xl overflow-hidden flex flex-col transition-colors"
            >
              <div className="aspect-[4/3] bg-[#141518] border-b border-[#32353D] overflow-hidden relative group">
                <VectorArtworkThumbnail doc={doc} prefix={artwork.id} />
                <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 p-3">
                  <button
                    type="button"
                    onClick={() => handleOpen(artwork, false)}
                    className="px-3.5 py-2 rounded-lg bg-[#2F80ED] hover:bg-[#2563EB] text-xs font-medium text-white inline-flex items-center gap-1.5 shadow-lg whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" /> Buka di Kanvas
                  </button>
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="text-[11px] text-[#9CA3AF] flex items-center gap-1.5 flex-wrap">
                    <span className="text-[#FF9A00] font-medium">{artwork.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">{doc.objects.length} objek</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">{doc.layers.length} layer</span>
                  </div>
                  <h3 className="text-sm font-semibold text-white leading-snug">
                    {artwork.title}
                  </h3>
                  <p className="text-xs text-[#9CA3AF] leading-relaxed line-clamp-2">
                    {artwork.description}
                  </p>
                  <div className="text-[11px] text-[#6B7280] pt-0.5 truncate" title={artwork.techniques}>
                    {artwork.techniques}
                  </div>
                </div>

                <div className="pt-2 border-t border-[#32353D] flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpen(artwork, false)}
                    className="flex-1 px-3 py-1.5 rounded-md bg-[#2F80ED] hover:bg-[#2563EB] text-xs font-medium text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <Layers className="w-3.5 h-3.5" /> Edit di Kanvas
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpen(artwork, true)}
                    title="Muat karya ini dan jalankan tur tutorial interaktif"
                    className="px-2.5 py-1.5 rounded-md bg-[#2A2D34] hover:bg-[#32353D] border border-[#3B3F4A] text-xs font-medium text-[#E5E7EB] inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                  >
                    <Compass className="w-3.5 h-3.5 text-[#38BDF8]" /> Tur
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
};
