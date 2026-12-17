import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlignJustify,
  Blend,
  Brush,
  ChevronsLeft,
  ChevronsRight,
  Circle,
  Combine,
  Crop,
  Eraser,
  Grid3X3,
  Hand,
  Hexagon,
  Lasso,
  Layers2,
  LayoutGrid,
  Maximize,
  Minus,
  MoreHorizontal,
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
} from 'lucide-react';
import { ColorSwatch, ToolId } from '../vector/types';
import { DEFAULT_SWATCHES } from '../vector/colorManagement';
import type { ShortcutActionId } from '../vector/shortcuts';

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

const AiAddAnchorIcon = () => (
  <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <path d="M6.5 1.5L10.3 6.6L8.9 10H4.1L2.7 6.6L6.5 1.5Z" />
    <line x1="6.5" y1="1.5" x2="6.5" y2="6.6" />
    <rect x="3.9" y="10" width="5.2" height="2.4" rx="0.5" />
    <path d="M12.5 9.5V14.5M10 12H15" strokeWidth="1.5" />
  </svg>
);

const AiDeleteAnchorIcon = () => (
  <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <path d="M6.5 1.5L10.3 6.6L8.9 10H4.1L2.7 6.6L6.5 1.5Z" />
    <line x1="6.5" y1="1.5" x2="6.5" y2="6.6" />
    <rect x="3.9" y="10" width="5.2" height="2.4" rx="0.5" />
    <path d="M10 12H15" strokeWidth="1.5" />
  </svg>
);

const AiAnchorPointIcon = () => (
  <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="2.5,12.5 8,3.5 13.5,12.5" />
  </svg>
);

const AiSmoothIcon = () => (
  <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 13L11.5 2.5L14 5L5.5 15L2 15.5L3 13Z" />
    <path d="M9.5 13.5C11 11.5 12.8 11.5 14.2 13.5" />
  </svg>
);

const AiArcIcon = () => (
  <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
    <path d="M3 13C3 7.2 7.2 3 13 3" />
    <rect x="2" y="12" width="2.2" height="2.2" fill="currentColor" stroke="none" />
    <rect x="12" y="2" width="2.2" height="2.2" fill="currentColor" stroke="none" />
  </svg>
);

const AiRectGridIcon = () => (
  <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
    <rect x="2.2" y="2.2" width="11.6" height="11.6" rx="0.5" />
    <line x1="6.1" y1="2.2" x2="6.1" y2="13.8" />
    <line x1="9.9" y1="2.2" x2="9.9" y2="13.8" />
    <line x1="2.2" y1="6.1" x2="13.8" y2="6.1" />
    <line x1="2.2" y1="9.9" x2="13.8" y2="9.9" />
  </svg>
);

const AiPolarGridIcon = () => (
  <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.15" aria-hidden="true">
    <circle cx="8" cy="8" r="6" />
    <circle cx="8" cy="8" r="3.4" />
    <line x1="8" y1="2" x2="8" y2="14" />
    <line x1="2" y1="8" x2="14" y2="8" />
    <line x1="3.8" y1="3.8" x2="12.2" y2="12.2" />
    <line x1="12.2" y1="3.8" x2="3.8" y2="12.2" />
  </svg>
);

const AiVerticalTypeIcon = () => (
  <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 3.5H11M8 3.5V10.5" />
    <path d="M12.5 3.5V13.5M10.5 11.5L12.5 13.8L14.5 11.5" />
  </svg>
);

const AiReflectIcon = () => (
  <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" aria-hidden="true">
    <line x1="8" y1="2" x2="8" y2="14" strokeDasharray="2 1.5" />
    <polygon points="6.2,4.2 6.2,11.8 2,11.8" fill="currentColor" stroke="none" />
    <polygon points="9.8,4.2 9.8,11.8 14,11.8" />
  </svg>
);

const AiScaleIcon = () => (
  <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <rect x="2.2" y="8.2" width="5.5" height="5.5" fill="currentColor" fillOpacity="0.25" />
    <rect x="2.2" y="2.3" width="11.5" height="11.5" />
    <path d="M8.5 7.5L12 4M9.5 4H12V6.5" />
  </svg>
);

const AiShearIcon = () => (
  <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <polygon points="5,3.5 13.5,3.5 11,11.5 2.5,11.5" />
    <path d="M5 13.8H12.5M10.8 12.2L12.8 13.8L10.8 15" />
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
  onOpenColorPicker?: (target: 'fill' | 'stroke') => void;
  swatches?: ColorSwatch[];
  onChangeColorHex?: (hex: string | null, target: 'fill' | 'stroke') => void;
  drawMode?: 'normal' | 'behind' | 'inside';
  drawInsideEligible?: boolean;
  onToggleDrawMode?: () => void;
  onToggleScreenMode?: () => void;
  onApplySolidColor?: () => void;
  onApplyGradientColor?: () => void;
  onOpenToolbarSettings?: () => void;
  shortcuts?: Partial<Record<ShortcutActionId, string>>;
}

interface ToolDef {
  id: ToolId;
  label: string;
  shortName: string;
  shortcut?: string;
  hint: string;
  icon: React.ReactNode;
}

const TOOL_DEFS: Record<ToolId, ToolDef> = {
  select: {
    id: 'select',
    label: 'Selection Tool (V)',
    shortName: 'Selection Tool',
    shortcut: 'V',
    hint: 'Pilih, geser, ubah ukuran, dan putar objek.',
    icon: <AiSelectIcon />,
  },
  direct: {
    id: 'direct',
    label: 'Direct Selection Tool (A)',
    shortName: 'Direct Selection Tool',
    shortcut: 'A',
    hint: 'Pilih dan geser titik anchor maupun handle kurva Bezier.',
    icon: <AiDirectSelectIcon />,
  },
  groupSelect: {
    id: 'groupSelect',
    label: 'Group Selection Tool (Shift+A)',
    shortName: 'Group Selection Tool',
    shortcut: 'Shift+A',
    hint: 'Pilih objek di dalam grup bertingkat tanpa ungroup.',
    icon: <AiGroupSelectIcon />,
  },
  magicWand: {
    id: 'magicWand',
    label: 'Magic Wand Seleksi Warna (Y)',
    shortName: 'Magic Wand Tool',
    shortcut: 'Y',
    hint: 'Pilih semua objek dengan warna fill atau stroke serupa.',
    icon: <Wand2 className="w-4 h-4" />,
  },
  lasso: {
    id: 'lasso',
    label: 'Lasso Tool Seleksi Bebas (Q)',
    shortName: 'Lasso Tool',
    shortcut: 'Q',
    hint: 'Gambar area seleksi bebas untuk memilih objek atau anchor.',
    icon: <Lasso className="w-4 h-4" />,
  },
  pen: {
    id: 'pen',
    label: 'Pen Tool Bezier (P)',
    shortName: 'Pen Tool',
    shortcut: 'P',
    hint: 'Klik untuk sudut tajam, seret untuk kurva Bezier presisi.',
    icon: <AiPenNibIcon />,
  },
  addAnchor: {
    id: 'addAnchor',
    label: 'Add Anchor Point Tool (+)',
    shortName: 'Add Anchor Point',
    shortcut: '+',
    hint: 'Klik tepat pada segmen path untuk menyisipkan titik anchor baru.',
    icon: <AiAddAnchorIcon />,
  },
  deleteAnchor: {
    id: 'deleteAnchor',
    label: 'Delete Anchor Point Tool (-)',
    shortName: 'Delete Anchor Point',
    shortcut: '-',
    hint: 'Klik titik anchor pada path untuk menghapusnya tanpa memutus path.',
    icon: <AiDeleteAnchorIcon />,
  },
  anchorPoint: {
    id: 'anchorPoint',
    label: 'Anchor Point Tool (Shift+C)',
    shortName: 'Anchor Point Tool',
    shortcut: 'Shift+C',
    hint: 'Klik anchor halus jadi sudut; seret sudut untuk handle kurva; seret handle untuk sudut cusp.',
    icon: <AiAnchorPointIcon />,
  },
  curvature: {
    id: 'curvature',
    label: 'Curvature Tool (Shift+~)',
    shortName: 'Curvature Tool',
    shortcut: 'Shift+~',
    hint: 'Gambar kurva halus otomatis hanya dengan menempatkan titik.',
    icon: <AiCurvaturePenIcon />,
  },
  pencil: {
    id: 'pencil',
    label: 'Pencil Smooth Tool (N)',
    shortName: 'Pencil Tool',
    shortcut: 'N',
    hint: 'Gambar sketsa path bebas dengan perataan otomatis.',
    icon: <Pencil className="w-4 h-4" />,
  },
  smooth: {
    id: 'smooth',
    label: 'Smooth Tool Haluskan Path',
    shortName: 'Smooth Tool',
    shortcut: 'Shift+V',
    hint: 'Seret melintasi path terseleksi untuk mengurangi titik berlebih & memperhalus kurva.',
    icon: <AiSmoothIcon />,
  },
  brush: {
    id: 'brush',
    label: 'Brush Tool (B)',
    shortName: 'Paintbrush Tool',
    shortcut: 'B',
    hint: 'Goresan kuas artistik atau kaligrafi sepanjang path.',
    icon: <Paintbrush className="w-4 h-4" />,
  },
  blobBrush: {
    id: 'blobBrush',
    label: 'Blob Brush Fill Stroke (Shift+B)',
    shortName: 'Blob Brush Tool',
    shortcut: 'Shift+B',
    hint: 'Lukis bentuk fill tertutup yang langsung menyatu.',
    icon: <Brush className="w-4 h-4" />,
  },
  line: {
    id: 'line',
    label: 'Line Segment Tool (\\)',
    shortName: 'Line Segment Tool',
    shortcut: '\\',
    hint: 'Buat segmen garis lurus; tahan Shift untuk kelipatan 45°.',
    icon: <Minus className="w-4 h-4 -rotate-45" />,
  },
  arc: {
    id: 'arc',
    label: 'Arc Tool Kurva Busur',
    shortName: 'Arc Tool',
    shortcut: 'Shift+J',
    hint: 'Seret untuk kurva busur seperempat elips; tahan Alt untuk membalik arah lengkungan.',
    icon: <AiArcIcon />,
  },
  rect: {
    id: 'rect',
    label: 'Rectangle Tool (M)',
    shortName: 'Rectangle Tool',
    shortcut: 'M',
    hint: 'Seret untuk kotak; tahan Shift untuk persegi simetris.',
    icon: <Square className="w-4 h-4" />,
  },
  roundedRect: {
    id: 'roundedRect',
    label: 'Rounded Rectangle Tool (Shift+N)',
    shortName: 'Rounded Rectangle',
    shortcut: 'Shift+N',
    hint: 'Buat persegi dengan sudut membulat yang dapat diatur.',
    icon: <SquareRoundCorner className="w-4 h-4" />,
  },
  ellipse: {
    id: 'ellipse',
    label: 'Ellipse Tool (L)',
    shortName: 'Ellipse Tool',
    shortcut: 'L',
    hint: 'Seret untuk elips; tahan Shift untuk lingkaran sempurna.',
    icon: <Circle className="w-4 h-4" />,
  },
  polygon: {
    id: 'polygon',
    label: 'Polygon Tool',
    shortName: 'Polygon Tool',
    hint: 'Buat segi banyak; tekan Panah Atas/Bawah untuk jumlah sisi.',
    icon: <Hexagon className="w-4 h-4" />,
  },
  star: {
    id: 'star',
    label: 'Star Tool',
    shortName: 'Star Tool',
    hint: 'Buat bentuk bintang; tekan Panah Atas/Bawah untuk titik.',
    icon: <Star className="w-4 h-4" />,
  },
  spiral: {
    id: 'spiral',
    label: 'Spiral Tool (Shift+P)',
    shortName: 'Spiral Tool',
    shortcut: 'Shift+P',
    hint: 'Buat kurva spiral logaritmik dengan putaran mulus.',
    icon: <AiSpiralIcon />,
  },
  rectGrid: {
    id: 'rectGrid',
    label: 'Rectangular Grid Tool',
    shortName: 'Rectangular Grid',
    shortcut: 'Shift+G',
    hint: 'Seret untuk membuat tabel grid baris dan kolom vektor.',
    icon: <AiRectGridIcon />,
  },
  polarGrid: {
    id: 'polarGrid',
    label: 'Polar Grid Tool',
    shortName: 'Polar Grid Tool',
    shortcut: 'Shift+Y',
    hint: 'Seret untuk membuat lingkaran konsentris dan garis radial polar.',
    icon: <AiPolarGridIcon />,
  },
  scissors: {
    id: 'scissors',
    label: 'Scissors Tool Potong Path (C)',
    shortName: 'Scissors Tool',
    shortcut: 'C',
    hint: 'Klik tepat pada segmen path untuk membelahnya di titik itu.',
    icon: <Scissors className="w-4 h-4" />,
  },
  knife: {
    id: 'knife',
    label: 'Knife Tool Potong Bebas',
    shortName: 'Knife Tool',
    hint: 'Iris bentuk vektor secara bebas menjadi beberapa bagian.',
    icon: <Slice className="w-4 h-4" />,
  },
  eraser: {
    id: 'eraser',
    label: 'Eraser Tool Penghapus (Shift+E)',
    shortName: 'Eraser Tool',
    shortcut: 'Shift+E',
    hint: 'Hapus area objek vektor dengan goresan kuas presisi.',
    icon: <Eraser className="w-4 h-4" />,
  },
  shapeBuilder: {
    id: 'shapeBuilder',
    label: 'Shape Builder Tool (Shift+M)',
    shortName: 'Shape Builder Tool',
    shortcut: 'Shift+M',
    hint: 'Seret untuk gabung bidang; tahan Alt+Klik untuk memotong.',
    icon: <Combine className="w-4 h-4" />,
  },
  livePaint: {
    id: 'livePaint',
    label: 'Live Paint Bucket (K)',
    shortName: 'Live Paint Bucket',
    shortcut: 'K',
    hint: 'Warnai tiap ruang tertutup antar path secara interaktif.',
    icon: <PaintBucket className="w-4 h-4" />,
  },
  width: {
    id: 'width',
    label: 'Width Tool Ketebalan Variabel (Shift+W)',
    shortName: 'Width Tool',
    shortcut: 'Shift+W',
    hint: 'Tarik titik di sepanjang stroke untuk menebal-tipiskan garis.',
    icon: <MoveHorizontal className="w-4 h-4" />,
  },
  blend: {
    id: 'blend',
    label: 'Blend Tool Transisi Objek (W)',
    shortName: 'Blend Tool',
    shortcut: 'W',
    hint: 'Buat transisi bentuk dan warna otomatis di antara dua objek.',
    icon: <Layers2 className="w-4 h-4" />,
  },
  rotate: {
    id: 'rotate',
    label: 'Rotate Tool — Putar & Atur Pivot (R) · Klik 2× Dialog',
    shortName: 'Rotate Tool',
    shortcut: 'R',
    hint: 'Klik untuk pindah pivot, seret untuk memutar. Klik 2× untuk dialog.',
    icon: <AiRotateIcon />,
  },
  reflect: {
    id: 'reflect',
    label: 'Reflect Tool — Cermin & Atur Pivot (O)',
    shortName: 'Reflect Tool',
    shortcut: 'O',
    hint: 'Klik untuk atur sumbu pivot, seret garis cermin untuk membalik objek (Alt+Seret salin).',
    icon: <AiReflectIcon />,
  },
  scaleTool: {
    id: 'scaleTool',
    label: 'Scale Tool — Skala dari Pivot (S)',
    shortName: 'Scale Tool',
    shortcut: 'S',
    hint: 'Klik untuk atur pivot, seret untuk ubah skala objek (Shift proporsional, Alt salin).',
    icon: <AiScaleIcon />,
  },
  shear: {
    id: 'shear',
    label: 'Shear Tool — Miringkan dari Pivot',
    shortName: 'Shear Tool',
    shortcut: 'Shift+Q',
    hint: 'Klik untuk atur pivot, seret untuk memiringkan/skew objek secara interaktif.',
    icon: <AiShearIcon />,
  },
  freeTransform: {
    id: 'freeTransform',
    label: 'Free Transform & Distort Tool (E)',
    shortName: 'Free Transform Tool',
    shortcut: 'E',
    hint: 'Skala, miringkan, atau distorsi perspektif objek terseleksi.',
    icon: <Scaling className="w-4 h-4" />,
  },
  liquify: {
    id: 'liquify',
    label: 'Liquify Tools: Warp/Twirl/Bloat (Shift+R)',
    shortName: 'Liquify / Warp Tool',
    shortcut: 'Shift+R',
    hint: 'Bentuk ulang kontur vektor dengan dorongan kuas Warp/Twirl.',
    icon: <Waves className="w-4 h-4" />,
  },
  text: {
    id: 'text',
    label: 'Type Tool (T)',
    shortName: 'Type Tool',
    shortcut: 'T',
    hint: 'Klik untuk Point Type, atau seret untuk bingkai teks.',
    icon: <Type className="w-4 h-4" />,
  },
  areaType: {
    id: 'areaType',
    label: 'Area Type Tool (Paragraf)',
    shortName: 'Area Type Tool',
    hint: 'Alirkan teks paragraf multi-baris di dalam kotak teks.',
    icon: <AlignJustify className="w-4 h-4" />,
  },
  typeOnPath: {
    id: 'typeOnPath',
    label: 'Type on Path Tool (Shift+T)',
    shortName: 'Type on Path Tool',
    shortcut: 'Shift+T',
    hint: 'Tempelkan aliran huruf mengikuti kontur kurva path.',
    icon: <Spline className="w-4 h-4 rotate-90" />,
  },
  verticalType: {
    id: 'verticalType',
    label: 'Vertical Type Tool',
    shortName: 'Vertical Type Tool',
    shortcut: 'Shift+I',
    hint: 'Klik pada kanvas untuk menulis teks vektor tersusun vertikal ke bawah.',
    icon: <AiVerticalTypeIcon />,
  },
  symbolSprayer: {
    id: 'symbolSprayer',
    label: 'Symbol Sprayer Tool (Shift+S)',
    shortName: 'Symbol Sprayer Tool',
    shortcut: 'Shift+S',
    hint: 'Sebarkan instance simbol pustaka ke kanvas secara cepat.',
    icon: <Stamp className="w-4 h-4" />,
  },
  gradient: {
    id: 'gradient',
    label: 'Gradient Tool (G)',
    shortName: 'Gradient Tool',
    shortcut: 'G',
    hint: 'Tarik garis di atas objek untuk mengatur arah & sudut gradasi.',
    icon: <Blend className="w-4 h-4" />,
  },
  gradientMesh: {
    id: 'gradientMesh',
    label: 'Mesh Tool / Gradient Mesh (U)',
    shortName: 'Mesh Tool',
    shortcut: 'U',
    hint: 'Tambahkan grid warna multi-titik untuk shading realistis.',
    icon: <Grid3X3 className="w-4 h-4" />,
  },
  eyedropper: {
    id: 'eyedropper',
    label: 'Eyedropper Tool (I)',
    shortName: 'Eyedropper Tool',
    shortcut: 'I',
    hint: 'Ambil sampel warna fill, stroke, dan gaya dari objek lain.',
    icon: <Pipette className="w-4 h-4" />,
  },
  measure: {
    id: 'measure',
    label: 'Measure & Dimension Tool',
    shortName: 'Measure Tool',
    hint: 'Ukur jarak, sudut, serta buat garis dimensi teknis.',
    icon: <Ruler className="w-4 h-4" />,
  },
  artboard: {
    id: 'artboard',
    label: 'Artboard Tool (Shift+O)',
    shortName: 'Artboard Tool',
    shortcut: 'Shift+O',
    hint: 'Tambah, geser, atau ubah ukuran artboard di kanvas.',
    icon: <Crop className="w-4 h-4" />,
  },
  hand: {
    id: 'hand',
    label: 'Hand Tool Pan (H)',
    shortName: 'Hand Tool',
    shortcut: 'H',
    hint: 'Geser tampilan kanvas (atau tahan Spasi kapan saja).',
    icon: <Hand className="w-4 h-4" />,
  },
  rotateView: {
    id: 'rotateView',
    label: 'Rotate View Kanvas (Shift+H)',
    shortName: 'Rotate View Tool',
    shortcut: 'Shift+H',
    hint: 'Putar sudut pandang kanvas tanpa memutar objek asli.',
    icon: <AiRotateViewIcon />,
  },
  zoom: {
    id: 'zoom',
    label: 'Zoom Tool (Z)',
    shortName: 'Zoom Tool',
    shortcut: 'Z',
    hint: 'Klik perbesar, Alt+Klik perkecil, atau seret Zoom Wilayah.',
    icon: <Search className="w-4 h-4" />,
  },
};

// Classic Adobe Illustrator Essentials Classic 2-column flyout slot arrangement
const ILLUSTRATOR_SLOTS: Array<{
  sectionBreak?: boolean;
  slotId: string;
  tools: ToolId[];
}> = [
  { slotId: 'select', tools: ['select'] },
  { slotId: 'direct', tools: ['direct', 'groupSelect'] },
  { slotId: 'magicWand', tools: ['magicWand'] },
  { slotId: 'lasso', tools: ['lasso'] },

  { sectionBreak: true, slotId: 'pen', tools: ['pen', 'addAnchor', 'deleteAnchor', 'anchorPoint'] },
  { slotId: 'curvature', tools: ['curvature'] },
  { slotId: 'text', tools: ['text', 'areaType', 'typeOnPath', 'verticalType'] },
  { slotId: 'line', tools: ['line', 'arc', 'spiral', 'rectGrid', 'polarGrid'] },
  { slotId: 'shape', tools: ['rect', 'roundedRect', 'ellipse', 'polygon', 'star'] },
  { slotId: 'brush', tools: ['brush'] },
  { slotId: 'blobBrush', tools: ['blobBrush'] },
  { slotId: 'pencil', tools: ['pencil', 'smooth'] },

  { sectionBreak: true, slotId: 'eraser', tools: ['eraser', 'scissors', 'knife'] },
  { slotId: 'rotate', tools: ['rotate', 'reflect'] },
  { slotId: 'scaleTool', tools: ['scaleTool', 'shear'] },
  { slotId: 'freeTransform', tools: ['freeTransform', 'liquify'] },
  { slotId: 'width', tools: ['width'] },
  { slotId: 'shapeBuilder', tools: ['shapeBuilder', 'livePaint'] },

  { sectionBreak: true, slotId: 'gradient', tools: ['gradient', 'gradientMesh'] },
  { slotId: 'eyedropper', tools: ['eyedropper', 'measure'] },
  { slotId: 'blend', tools: ['blend'] },
  { slotId: 'symbolSprayer', tools: ['symbolSprayer'] },

  { sectionBreak: true, slotId: 'artboard', tools: ['artboard'] },
  { slotId: 'hand', tools: ['hand', 'rotateView'] },
  { slotId: 'zoom', tools: ['zoom'] },
];

// Full Expanded Groups (all-visible mode)
const EXPANDED_GROUPS: Array<{ title: string; tools: ToolId[] }> = [
  { title: 'Seleksi', tools: ['select', 'direct', 'groupSelect', 'lasso', 'magicWand'] },
  {
    title: 'Gambar',
    tools: ['pen', 'addAnchor', 'deleteAnchor', 'anchorPoint', 'curvature', 'pencil', 'smooth', 'brush', 'blobBrush'],
  },
  {
    title: 'Bentuk',
    tools: ['line', 'arc', 'spiral', 'rectGrid', 'polarGrid', 'rect', 'roundedRect', 'ellipse', 'polygon', 'star'],
  },
  {
    title: 'Edit',
    tools: [
      'scissors',
      'knife',
      'eraser',
      'shapeBuilder',
      'livePaint',
      'width',
      'blend',
      'rotate',
      'reflect',
      'scaleTool',
      'shear',
      'freeTransform',
      'liquify',
    ],
  },
  { title: 'Teks', tools: ['text', 'areaType', 'typeOnPath', 'verticalType', 'symbolSprayer'] },
  { title: 'Warna', tools: ['gradient', 'gradientMesh', 'eyedropper', 'measure', 'artboard', 'hand', 'rotateView', 'zoom'] },
];

const TOOLBAR_MODE_KEY = 'vektorai_toolrail_mode';
const TOOLBAR_COLS_KEY = 'vektorai_toolrail_cols';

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
  onOpenColorPicker,
  swatches = DEFAULT_SWATCHES,
  onChangeColorHex,
  drawMode = 'normal',
  drawInsideEligible = false,
  onToggleDrawMode,
  onToggleScreenMode,
  onApplySolidColor,
  onApplyGradientColor,
  onOpenToolbarSettings,
  shortcuts,
}) => {
  const getToolDef = (id: ToolId): ToolDef => {
    const base = TOOL_DEFS[id];
    const override = shortcuts ? shortcuts[`tool_${id}` as ShortcutActionId] : undefined;
    if (override === undefined) return base;
    const sc = override.trim();
    return {
      ...base,
      shortcut: sc || undefined,
      label: sc ? `${base.shortName} (${sc})` : base.shortName,
    };
  };

  const getShortcutLabel = (actionId: ShortcutActionId, fallback: string) => {
    const val = shortcuts?.[actionId];
    return val !== undefined ? val.trim() || fallback : fallback;
  };

  const hiddenSet = useMemo(() => new Set(hiddenTools), [hiddenTools]);
  const [layoutMode, setLayoutMode] = useState<'grouped' | 'all'>(() => {
    try {
      const saved = localStorage.getItem(TOOLBAR_MODE_KEY);
      return saved === 'all' ? 'all' : 'grouped';
    } catch {
      return 'grouped';
    }
  });
  const [cols, setCols] = useState<1 | 2>(() => {
    try {
      const saved = localStorage.getItem(TOOLBAR_COLS_KEY);
      return saved === '1' ? 1 : 2;
    } catch {
      return 2;
    }
  });

  // Track last active tool per flyout slot
  const [slotActiveTool, setSlotActiveTool] = useState<Record<string, ToolId>>(() => {
    const map: Record<string, ToolId> = {};
    for (const s of ILLUSTRATOR_SLOTS) {
      map[s.slotId] = s.tools[0];
    }
    return map;
  });

  // Sync slotActiveTool whenever activeTool changes externally (shortcut / menu)
  useEffect(() => {
    const slot = ILLUSTRATOR_SLOTS.find((s) => s.tools.includes(activeTool));
    if (slot) {
      setSlotActiveTool((prev) => (prev[slot.slotId] === activeTool ? prev : { ...prev, [slot.slotId]: activeTool }));
    }
  }, [activeTool]);

  const [flyout, setFlyout] = useState<{
    slotId: string;
    tools: ToolId[];
    top: number;
    left: number;
  } | null>(null);

  const [hoverCard, setHoverCard] = useState<{
    tool: ToolDef;
    top: number;
    left: number;
  } | null>(null);

  const hoverTimerRef = useRef<number | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const flyoutRef = useRef<HTMLDivElement | null>(null);
  const colorPopoverRef = useRef<HTMLDivElement | null>(null);
  const colorFooterRef = useRef<HTMLDivElement | null>(null);
  const [toolColorPopover, setToolColorPopover] = useState<{
    target: 'fill' | 'stroke';
    top: number;
    left: number;
  } | null>(null);

  const openToolColorPopover = (target: 'fill' | 'stroke', anchorEl?: HTMLElement | null) => {
    const rect = (anchorEl ?? colorFooterRef.current)?.getBoundingClientRect();
    const estH = 220;
    const top = rect
      ? Math.max(40, Math.min(rect.top - 40, window.innerHeight - estH - 12))
      : Math.max(40, window.innerHeight - estH - 24);
    const left = rect ? rect.right + 8 : 72;
    setToolColorPopover((prev) =>
      prev && prev.target === target ? null : { target, top, left }
    );
  };

  useEffect(() => {
    if (!toolColorPopover) return;
    const onDown = (e: MouseEvent) => {
      const targetNode = e.target as Node;
      if (
        colorPopoverRef.current &&
        !colorPopoverRef.current.contains(targetNode) &&
        colorFooterRef.current &&
        !colorFooterRef.current.contains(targetNode)
      ) {
        setToolColorPopover(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setToolColorPopover(null);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [toolColorPopover]);

  useEffect(() => {
    try {
      localStorage.setItem(TOOLBAR_MODE_KEY, layoutMode);
    } catch {
      // ignore storage errors
    }
  }, [layoutMode]);

  useEffect(() => {
    try {
      localStorage.setItem(TOOLBAR_COLS_KEY, String(cols));
    } catch {
      // ignore storage errors
    }
  }, [cols]);

  useEffect(() => {
    if (!flyout) return;
    const onPointerDown = (e: PointerEvent) => {
      if (flyoutRef.current && !flyoutRef.current.contains(e.target as Node)) {
        setFlyout(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFlyout(null);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [flyout]);

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
      if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    };
  }, []);

  const openFlyoutForElement = (slotId: string, tools: ToolId[], el: HTMLElement) => {
    if (tools.length <= 1) return;
    const rect = el.getBoundingClientRect();
    const estimatedHeight = tools.length * 32 + 16;
    const top = Math.max(36, Math.min(rect.top, window.innerHeight - estimatedHeight - 12));
    setHoverCard(null);
    setFlyout({
      slotId,
      tools,
      top,
      left: rect.right + 6,
    });
  };

  const scheduleHoverCard = (tool: ToolDef, el: HTMLElement) => {
    if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
    const rect = el.getBoundingClientRect();
    hoverTimerRef.current = window.setTimeout(() => {
      if (flyout) return;
      const top = Math.max(36, Math.min(rect.top, window.innerHeight - 92));
      setHoverCard({ tool, top, left: rect.right + 8 });
    }, 320);
  };

  const clearHoverCard = () => {
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setHoverCard(null);
  };

  // Group slots into sections split on sectionBreak
  const groupedSections = useMemo(() => {
    const sections: Array<Array<{ slotId: string; tools: ToolId[]; primary: ToolId }>> = [];
    let current: Array<{ slotId: string; tools: ToolId[]; primary: ToolId }> = [];
    for (const slot of ILLUSTRATOR_SLOTS) {
      const visible = slot.tools.filter((id) => !hiddenSet.has(id) || id === activeTool);
      if (visible.length === 0) continue;
      if (slot.sectionBreak && current.length > 0) {
        sections.push(current);
        current = [];
      }
      const preferred = slotActiveTool[slot.slotId];
      const primary = visible.includes(activeTool)
        ? activeTool
        : preferred && visible.includes(preferred)
        ? preferred
        : visible[0];
      current.push({ slotId: slot.slotId, tools: visible, primary });
    }
    if (current.length > 0) sections.push(current);
    return sections;
  }, [activeTool, hiddenSet, slotActiveTool]);

  return (
    <aside
      data-tour="toolrail"
      aria-label="Alat Menggambar Vektor"
      className={`${
        cols === 1 ? 'w-10' : 'w-10 sm:w-[64px]'
      } bg-[#1E1E1E] border-r border-[#454545] flex flex-col items-center shrink-0 select-none z-30 h-full overflow-hidden transition-[width] duration-150`}
    >
      {/* Top Toolbar Handle: Illustrator 1-Col / 2-Col Collapse (« / ») + View All Toggle */}
      <div className="w-full px-1 py-1 border-b border-[#383838] flex items-center justify-between gap-0.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            setFlyout(null);
            setCols((c) => (c === 2 ? 1 : 2));
          }}
          aria-label={cols === 2 ? 'Ciutkan Toolbar 1 Kolom' : 'Lebarkan Toolbar 2 Kolom'}
          title={cols === 2 ? 'Toolbar 1 Kolom («)' : 'Toolbar 2 Kolom (»)'}
          className="hidden sm:flex h-5 flex-1 rounded items-center justify-center text-[#A0A0A0] hover:text-[#F2F2F2] hover:bg-[#323232] transition-colors"
        >
          {cols === 2 ? (
            <ChevronsLeft className="w-3.5 h-3.5" />
          ) : (
            <ChevronsRight className="w-3.5 h-3.5" />
          )}
        </button>
        <button
          type="button"
          onClick={() => {
            setFlyout(null);
            setLayoutMode((prev) => (prev === 'grouped' ? 'all' : 'grouped'));
          }}
          aria-label={layoutMode === 'grouped' ? 'Tampilkan Semua Alat' : 'Mode Grup Flyout Ai'}
          title={
            layoutMode === 'grouped'
              ? 'Mode Grup Flyout Ai (Klik untuk tampilkan seluruh alat sekaligus)'
              : 'Mode Semua Alat (Klik untuk kembali ke Grup Flyout Ai)'
          }
          className={`h-5 w-5 rounded flex items-center justify-center transition-colors shrink-0 ${
            layoutMode === 'all'
              ? 'bg-[#2680EB]/25 text-[#60A5FA]'
              : 'text-[#A0A0A0] hover:text-[#F2F2F2] hover:bg-[#323232]'
          }`}
        >
          <LayoutGrid className="w-3 h-3" />
        </button>
      </div>

      {/* Scrollable Tool Grid */}
      <div className="w-full flex-1 min-h-0 overflow-y-auto px-1 py-1.5 space-y-1.5">
        {layoutMode === 'grouped'
          ? groupedSections.map((section, sIdx) => (
              <div key={`sec-${sIdx}`} className={sIdx > 0 ? 'pt-1.5 border-t border-[#323232]' : ''}>
                <div className={`grid gap-0.5 ${cols === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
                  {section.map((slot) => {
                    const tool = getToolDef(slot.primary);
                    const isActive = slot.tools.includes(activeTool);
                    const hasFlyout = slot.tools.length > 1;
                    return (
                      <div key={slot.slotId} className="relative">
                        <button
                          type="button"
                          aria-label={tool.label}
                          title={hasFlyout ? `${tool.label} · Klik kanan untuk sub-alat` : tool.label}
                          aria-pressed={isActive}
                          aria-haspopup={hasFlyout ? 'menu' : undefined}
                          onClick={() => {
                            setFlyout(null);
                            onSelectTool(tool.id);
                          }}
                          onDoubleClick={() => onDoubleClickTool?.(tool.id)}
                          onContextMenu={(e) => {
                            if (!hasFlyout) return;
                            e.preventDefault();
                            openFlyoutForElement(slot.slotId, slot.tools, e.currentTarget);
                          }}
                          onPointerDown={(e) => {
                            if (!hasFlyout) return;
                            const targetEl = e.currentTarget;
                            longPressTimerRef.current = window.setTimeout(() => {
                              openFlyoutForElement(slot.slotId, slot.tools, targetEl);
                            }, 360);
                          }}
                          onPointerUp={() => {
                            if (longPressTimerRef.current) {
                              window.clearTimeout(longPressTimerRef.current);
                              longPressTimerRef.current = null;
                            }
                          }}
                          onPointerLeave={() => {
                            if (longPressTimerRef.current) {
                              window.clearTimeout(longPressTimerRef.current);
                              longPressTimerRef.current = null;
                            }
                            clearHoverCard();
                          }}
                          onMouseEnter={(e) => scheduleHoverCard(tool, e.currentTarget)}
                          className={`w-full h-[26px] rounded-[3px] flex items-center justify-center relative transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2680EB] ${
                            isActive
                              ? 'bg-[#121212] text-white shadow-inner ring-1 ring-[#FF9A00]/80'
                              : 'text-[#B5B5B5] hover:bg-[#323232] hover:text-[#F2F2F2]'
                          }`}
                        >
                          {tool.icon}
                          {hasFlyout && (
                            <span
                              role="button"
                              tabIndex={-1}
                              aria-label={`Buka sub-alat ${tool.shortName}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                const parentBtn = e.currentTarget.parentElement;
                                if (parentBtn) {
                                  if (flyout?.slotId === slot.slotId) {
                                    setFlyout(null);
                                  } else {
                                    openFlyoutForElement(slot.slotId, slot.tools, parentBtn);
                                  }
                                }
                              }}
                              className="absolute bottom-[1px] right-[1px] w-2 h-2 flex items-end justify-end opacity-75 hover:opacity-100"
                            >
                              <svg viewBox="0 0 6 6" className="w-1.5 h-1.5 fill-current" aria-hidden="true">
                                <polygon points="6,1 6,6 1,6" />
                              </svg>
                            </span>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          : EXPANDED_GROUPS.map((grp, gIdx) => {
              const visibleItems = grp.tools
                .filter((id) => !hiddenSet.has(id) || id === activeTool)
                .map((id) => getToolDef(id));
              if (visibleItems.length === 0) return null;
              return (
                <div key={grp.title} className={gIdx > 0 ? 'pt-1.5 border-t border-[#323232]' : ''}>
                  {cols === 2 && (
                    <div className="hidden sm:block text-[8px] uppercase tracking-wider text-[#7A7A7A] text-center mb-1 truncate">
                      {grp.title}
                    </div>
                  )}
                  <div className={`grid gap-0.5 ${cols === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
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
                          onMouseEnter={(e) => scheduleHoverCard(tool, e.currentTarget)}
                          onMouseLeave={clearHoverCard}
                          className={`h-[26px] rounded-[3px] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2680EB] ${
                            isActive
                              ? 'bg-[#121212] text-white shadow-inner ring-1 ring-[#FF9A00]/80'
                              : 'text-[#B5B5B5] hover:bg-[#323232] hover:text-[#F2F2F2]'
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

        {/* Edit Toolbar (...) Illustrator Button */}
        {onOpenToolbarSettings && (
          <div className="pt-1 border-t border-[#323232] flex justify-center">
            <button
              type="button"
              aria-label="Edit Toolbar (...)"
              title="Edit Toolbar — Tampilkan/Sembunyikan Alat (...)"
              onClick={onOpenToolbarSettings}
              className="w-full h-5 rounded-[3px] flex items-center justify-center text-[#A0A0A0] hover:text-[#F2F2F2] hover:bg-[#323232] transition-colors"
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Pinned Classic Illustrator Fill / Stroke Box + Color/Gradient/None + Draw Mode + Screen Mode */}
      <div
        ref={colorFooterRef}
        className="toolrail-color-footer flex flex-col items-center gap-1.5 py-2 border-t border-[#454545] w-full px-1 shrink-0 bg-[#202020]"
      >
        {/* Classic Fill / Stroke Square with Top-Right Swap & Bottom-Left Default */}
        <div className="relative w-9 h-9">
          {/* Swap Fill & Stroke (Top-Right corner like Illustrator) */}
          <button
            type="button"
            aria-label="Tukar Fill dan Stroke"
            title="Tukar Fill & Stroke (Shift+X)"
            onClick={onSwapFillStroke}
            className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-[2px] flex items-center justify-center text-[#A0A0A0] hover:text-[#F2F2F2] hover:bg-[#323232] transition-colors z-20"
          >
            <svg viewBox="0 0 14 14" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4.2 3.2H9.6C10.5 3.2 11 3.7 11 4.6V9.8" />
              <polyline points="5.9,1.6 3.8,3.2 5.9,4.8" />
              <polyline points="9.4,8.1 11,10.2 12.6,8.1" />
            </svg>
          </button>

          {/* Default Fill/Stroke (Bottom-Left corner like Illustrator) */}
          <button
            type="button"
            aria-label="Reset Warna Default"
            title="Default Fill Putih & Stroke Hitam (D)"
            onClick={onResetColors}
            className="absolute -bottom-0.5 -left-0.5 w-3.5 h-3.5 rounded-[2px] flex items-center justify-center hover:bg-[#323232] transition-colors z-20"
          >
            <svg viewBox="0 0 16 16" className="w-3 h-3" aria-hidden="true">
              <rect x="6" y="6" width="8" height="8" rx="0.8" fill="none" stroke="#111111" strokeWidth="2.2" />
              <rect x="6" y="6" width="8" height="8" rx="0.8" fill="none" stroke="#A0A0A0" strokeWidth="0.7" />
              <rect x="2" y="2" width="8" height="8" rx="0.8" fill="#FFFFFF" stroke="#525252" strokeWidth="1" />
            </svg>
          </button>

          {/* Stroke Square (Hollow Frame like Adobe Illustrator) */}
          <button
            type="button"
            aria-label="Pilih Warna Stroke"
            title="Warna Stroke (X) — Klik untuk pilih warna cepat, klik 2× untuk Color Picker lengkap"
            onClick={(e) => {
              if (activeColorTarget === 'stroke') {
                openToolColorPopover('stroke', e.currentTarget);
              } else {
                onSetColorTarget('stroke');
                openToolColorPopover('stroke', e.currentTarget);
              }
            }}
            onDoubleClick={() => {
              setToolColorPopover(null);
              onOpenColorPicker?.('stroke');
            }}
            className={`absolute bottom-0.5 right-0.5 w-[19px] h-[19px] rounded-[2px] flex items-center justify-center overflow-hidden transition-colors ${
              activeColorTarget === 'stroke'
                ? 'z-10 ring-1 ring-[#F2F2F2] shadow-[0_0_0_1px_rgba(0,0,0,0.85)]'
                : 'ring-1 ring-[#707070] z-0 hover:ring-[#A0A0A0]'
            }`}
            style={{
              backgroundColor: activeStroke ?? '#FFFFFF',
            }}
          >
            {!activeStroke && (
              <svg viewBox="0 0 20 20" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
                <line x1="2" y1="18" x2="18" y2="2" stroke="#EF4444" strokeWidth="2.4" />
              </svg>
            )}
            <span className="toolrail-stroke-cutout relative w-2 h-2 rounded-[1px] bg-[#202020] ring-1 ring-[#454545]/70 pointer-events-none" />
          </button>

          {/* Fill Square (Solid Foreground Swatch) */}
          <button
            type="button"
            aria-label="Pilih Warna Fill"
            title="Warna Fill (X) — Klik untuk pilih warna cepat, klik 2× untuk Color Picker lengkap"
            onClick={(e) => {
              if (activeColorTarget === 'fill') {
                openToolColorPopover('fill', e.currentTarget);
              } else {
                onSetColorTarget('fill');
                openToolColorPopover('fill', e.currentTarget);
              }
            }}
            onDoubleClick={() => {
              setToolColorPopover(null);
              onOpenColorPicker?.('fill');
            }}
            className={`absolute top-0.5 left-0.5 w-[19px] h-[19px] rounded-[2px] overflow-hidden transition-colors ${
              activeColorTarget === 'fill'
                ? 'z-10 ring-1 ring-[#F2F2F2] shadow-[0_0_0_1px_rgba(0,0,0,0.85)]'
                : 'ring-1 ring-[#A0A0A0] z-0 hover:ring-[#F2F2F2]'
            }`}
            style={{
              backgroundColor: activeFill ?? '#FFFFFF',
            }}
          >
            {!activeFill && (
              <svg viewBox="0 0 20 20" className="w-full h-full pointer-events-none" aria-hidden="true">
                <line x1="2" y1="18" x2="18" y2="2" stroke="#EF4444" strokeWidth="2.4" />
              </svg>
            )}
          </button>
        </div>

        {/* Illustrator Color (,) | Gradient (.) | None (/) 3-Square Strip */}
        <div className={`flex items-center ${cols === 1 ? 'gap-0.5' : 'gap-1'}`}>
          <button
            type="button"
            aria-label="Terapkan Warna Solid (,)"
            title="Color — Pilih / Terapkan Warna Solid (,)"
            onClick={(e) => {
              onApplySolidColor?.();
              openToolColorPopover(activeColorTarget, e.currentTarget);
            }}
            className="w-3.5 h-3.5 rounded-[2px] border border-[#707070] hover:border-[#F2F2F2] transition-colors"
            style={{
              backgroundColor:
                (activeColorTarget === 'stroke' ? activeStroke : activeFill) ?? '#2680EB',
            }}
          />
          <button
            type="button"
            aria-label="Terapkan Gradien (.)"
            title="Gradient — Terapkan Gradien Linear (.)"
            onClick={() => {
              setToolColorPopover(null);
              onApplyGradientColor?.();
            }}
            className="w-3.5 h-3.5 rounded-[2px] border border-[#707070] hover:border-[#F2F2F2] transition-colors"
            style={{
              background: 'linear-gradient(135deg, #FFFFFF 0%, #323232 100%)',
            }}
          />
          <button
            type="button"
            aria-label="Hapus Warna Aktif (None)"
            title="None — Tanpa Warna (/)"
            onClick={() => {
              setToolColorPopover(null);
              onClearActiveColor();
            }}
            className="w-3.5 h-3.5 rounded-[2px] border border-[#707070] bg-white flex items-center justify-center hover:border-[#F2F2F2] overflow-hidden"
          >
            <svg viewBox="0 0 16 16" className="w-full h-full" aria-hidden="true">
              <line x1="2" y1="14" x2="14" y2="2" stroke="#EF4444" strokeWidth="2.2" />
            </svg>
          </button>
        </div>

        {/* Draw Mode (Shift+D) & Change Screen Mode (F) */}
        <div
          className={`w-full pt-1 border-t border-[#323232] flex items-center justify-center ${
            cols === 1 ? 'flex-col gap-0.5' : 'gap-1'
          }`}
        >
          <button
            type="button"
            aria-label={`Draw Mode: ${
              drawMode === 'inside' ? 'Draw Inside' : drawMode === 'behind' ? 'Draw Behind' : 'Draw Normal'
            }`}
            title={
              drawMode === 'inside'
                ? 'Draw Inside Aktif — Objek baru otomatis masuk ke dalam batas bentuk wadah (Shift+D untuk keluar)'
                : drawMode === 'behind'
                ? drawInsideEligible
                  ? 'Draw Behind Aktif — Klik lagi / Shift+D untuk Draw Inside (1 bentuk terseleksi)'
                  : 'Draw Behind Aktif — Klik lagi / Shift+D untuk Draw Normal'
                : drawInsideEligible
                ? 'Draw Normal — Shift+D untuk Draw Behind / Draw Inside'
                : 'Draw Normal — Klik untuk ubah ke Draw Behind (Shift+D)'
            }
            onClick={() => onToggleDrawMode?.()}
            className={`w-6 h-5 rounded-[3px] flex items-center justify-center transition-colors ${
              drawMode === 'inside'
                ? 'bg-[#FF9A00]/25 text-[#FF9A00] ring-1 ring-[#FF9A00]/75'
                : drawMode === 'behind'
                ? 'bg-[#2680EB]/25 text-[#60A5FA] ring-1 ring-[#2680EB]/60'
                : 'text-[#A0A0A0] hover:text-[#F2F2F2] hover:bg-[#323232]'
            }`}
          >
            <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
              {drawMode === 'inside' ? (
                <>
                  <rect x="2.5" y="2.5" width="11" height="11" rx="1.2" strokeDasharray="2 1.5" />
                  <circle cx="8" cy="8" r="3.2" fill="currentColor" fillOpacity="0.45" />
                </>
              ) : drawMode === 'behind' ? (
                <>
                  <rect x="6" y="6" width="7" height="7" rx="1" fill="currentColor" fillOpacity="0.3" />
                  <rect x="3" y="3" width="7" height="7" rx="1" fill="#202020" />
                </>
              ) : (
                <>
                  <rect x="3" y="3" width="7" height="7" rx="1" />
                  <rect x="6" y="6" width="7" height="7" rx="1" fill="currentColor" fillOpacity="0.28" />
                </>
              )}
            </svg>
          </button>
          <button
            type="button"
            aria-label="Ubah Mode Layar (Screen Mode)"
            title={`Change Screen Mode — Normal / Full Screen (${getShortcutLabel('tool_screenMode', 'F')})`}
            onClick={() => onToggleScreenMode?.()}
            className="w-6 h-5 rounded-[3px] flex items-center justify-center text-[#A0A0A0] hover:text-[#F2F2F2] hover:bg-[#323232] transition-colors"
          >
            <Maximize className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Floating Flyout Sub-Tool Drawer (Portaled above Rulers & Canvas HUDs) */}
      {flyout &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={flyoutRef}
            role="menu"
            aria-label="Sub-alat Toolbar"
            style={{ top: flyout.top, left: flyout.left }}
            className="nv-tool-portal-flyout fixed z-[9999] min-w-[215px] bg-[#2B2B2B] border border-[#454545] rounded-md shadow-2xl p-1 space-y-0.5 select-none"
          >
            {flyout.tools.map((tid) => {
              const def = getToolDef(tid);
              const selected = activeTool === tid;
              return (
                <button
                  key={tid}
                  type="button"
                  role="menuitem"
                  aria-label={def.label}
                  onClick={() => {
                    setSlotActiveTool((prev) => ({ ...prev, [flyout.slotId]: tid }));
                    onSelectTool(tid);
                    setFlyout(null);
                  }}
                  onDoubleClick={() => {
                    onDoubleClickTool?.(tid);
                    setFlyout(null);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded text-xs flex items-center justify-between gap-3 transition-colors ${
                    selected
                      ? 'bg-[#FF9A00] text-[#1E1E1E] font-medium'
                      : 'text-[#F2F2F2] hover:bg-[#2680EB] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 flex items-center justify-center shrink-0">{def.icon}</span>
                    <span>{def.shortName}</span>
                  </span>
                  {def.shortcut && (
                    <span className={`text-[10px] font-mono ${selected ? 'text-[#1E1E1E]/80' : 'text-[#A0A0A0]'}`}>
                      {def.shortcut}
                    </span>
                  )}
                </button>
              );
            })}
          </div>,
          document.body
        )}

      {/* Non-blocking Adobe Illustrator Hover Tool Card (Portaled above Rulers & Canvas) */}
      {hoverCard &&
        !flyout &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{ top: hoverCard.top, left: hoverCard.left }}
            className="nv-tool-portal-card fixed z-[9999] w-56 pointer-events-none bg-[#252525]/95 backdrop-blur-sm border border-[#454545] rounded-md shadow-xl p-2.5 text-left select-none"
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="nv-tool-card-title text-[11px] font-semibold text-[#F2F2F2] truncate">
                {hoverCard.tool.shortName}
              </span>
              {hoverCard.tool.shortcut && (
                <span className="nv-tool-card-kbd text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#1E1E1E] border border-[#454545] text-[#FF9A00] shrink-0">
                  {hoverCard.tool.shortcut}
                </span>
              )}
            </div>
            <p className="nv-tool-card-hint text-[10px] text-[#A0A0A0] leading-snug">{hoverCard.tool.hint}</p>
          </div>,
          document.body
        )}
      {/* Bottom-Left ToolRail Quick Fill/Stroke Swatch & Color Picker Popover */}
      {toolColorPopover &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={colorPopoverRef}
            role="dialog"
            aria-label={toolColorPopover.target === 'fill' ? 'Toolbar Warna Fill' : 'Toolbar Warna Stroke'}
            style={{ top: toolColorPopover.top, left: toolColorPopover.left }}
            className="fixed z-[9999] w-56 bg-[#2B2B2B] border border-[#454545] rounded-lg shadow-2xl p-2.5 text-xs text-[#F2F2F2] select-none"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold text-white">
                {toolColorPopover.target === 'fill' ? 'Fill Swatches' : 'Stroke Swatches'}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onChangeColorHex?.(null, toolColorPopover.target);
                    setToolColorPopover(null);
                  }}
                  className="px-1.5 py-0.5 rounded bg-[#1E1E1E] hover:bg-red-600/80 border border-[#454545] text-[10px] text-[#E5E7EB]"
                >
                  None
                </button>
                {onOpenColorPicker && (
                  <button
                    type="button"
                    onClick={() => {
                      const t = toolColorPopover.target;
                      setToolColorPopover(null);
                      onOpenColorPicker(t);
                    }}
                    className="px-1.5 py-0.5 rounded bg-[#1E1E1E] hover:bg-[#2680EB] border border-[#454545] text-[10px] text-[#E5E7EB]"
                  >
                    Picker...
                  </button>
                )}
                <input
                  aria-label={`Pemilih Warna Kustom Toolbar ${toolColorPopover.target}`}
                  type="color"
                  value={
                    ((toolColorPopover.target === 'fill' ? activeFill : activeStroke) ?? '#FFFFFF').toLowerCase()
                  }
                  onChange={(e) => {
                    const hex = e.target.value.toUpperCase();
                    onChangeColorHex?.(hex, toolColorPopover.target);
                  }}
                  className="w-6 h-5 rounded border border-[#454545] bg-[#1E1E1E] p-0 cursor-pointer"
                />
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1">
              {swatches.slice(0, 21).map((sw) => (
                <button
                  key={sw.id}
                  type="button"
                  aria-label={`Toolbar Swatch ${sw.name}`}
                  title={`${sw.name} (${sw.hex})`}
                  onClick={() => {
                    onChangeColorHex?.(sw.hex, toolColorPopover.target);
                    setToolColorPopover(null);
                  }}
                  className="w-6 h-6 rounded-[3px] border border-white/15 hover:scale-110 transition-transform"
                  style={{ backgroundColor: sw.hex }}
                />
              ))}
            </div>
          </div>,
          document.body
        )}
    </aside>
  );
};
