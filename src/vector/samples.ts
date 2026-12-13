import { exportToAi } from './fileExporters';
import { VectorDocument } from './types';

export function createStarterDocument(): VectorDocument {
  return {
    id: 'doc_starter',
    title: 'Poster Geometris Nusantara',
    artboard: {
      name: 'Artboard 1',
      width: 900,
      height: 640,
      background: '#FFFFFF',
    },
    artboards: [
      {
        id: 'ab_1',
        name: 'Artboard 1',
        x: 0,
        y: 0,
        width: 900,
        height: 640,
        background: '#FFFFFF',
      },
    ],
    activeArtboardId: 'ab_1',
    guides: [],
    showGuides: true,
    guidesLocked: false,
    layers: [
      { id: 'layer_bg', name: 'Latar & Langit', color: '#2F80ED', visible: true, locked: false },
      { id: 'layer_geo', name: 'Bentuk Utama', color: '#F59E0B', visible: true, locked: false },
      { id: 'layer_type', name: 'Tipografi', color: '#10B981', visible: true, locked: false },
    ],
    objects: [
      {
        id: 'obj_sky',
        type: 'rect',
        name: 'Kanvas Langit',
        x: 60,
        y: 50,
        width: 780,
        height: 540,
        rx: 20,
        fill: '#0F172A',
        stroke: null,
        strokeWidth: 0,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId: 'layer_bg',
      },
      {
        id: 'obj_sun',
        type: 'ellipse',
        name: 'Matahari Senja',
        cx: 450,
        cy: 265,
        rx: 130,
        ry: 130,
        fill: '#F97316',
        gradient: {
          type: 'linear',
          angle: 180,
          stops: [
            { offset: 0, color: '#FDE047' },
            { offset: 55, color: '#F97316' },
            { offset: 100, color: '#DC2626' },
          ],
        },
        stroke: '#FDBA74',
        strokeWidth: 3,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId: 'layer_geo',
      },
      {
        id: 'obj_hill_back',
        type: 'path',
        name: 'Gunung Belakang',
        points: [
          { x: 60, y: 440 },
          { x: 240, y: 270, handleIn: { dx: -70, dy: 45 }, handleOut: { dx: 70, dy: -45 }, smooth: true },
          { x: 470, y: 390, handleIn: { dx: -80, dy: 0 }, handleOut: { dx: 80, dy: 0 }, smooth: true },
          { x: 680, y: 250, handleIn: { dx: -65, dy: 30 }, handleOut: { dx: 65, dy: -30 }, smooth: true },
          { x: 840, y: 420 },
          { x: 840, y: 590 },
          { x: 60, y: 590 },
        ],
        closed: true,
        fill: '#1E293B',
        stroke: '#334155',
        strokeWidth: 2,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId: 'layer_geo',
      },
      {
        id: 'obj_hill_front',
        type: 'path',
        name: 'Lembah Depan',
        points: [
          { x: 60, y: 495 },
          { x: 310, y: 380, handleIn: { dx: -95, dy: 0 }, handleOut: { dx: 95, dy: 0 }, smooth: true },
          { x: 585, y: 470, handleIn: { dx: -90, dy: 0 }, handleOut: { dx: 90, dy: 0 }, smooth: true },
          { x: 840, y: 395 },
          { x: 840, y: 590 },
          { x: 60, y: 590 },
        ],
        closed: true,
        fill: '#0D9488',
        stroke: null,
        strokeWidth: 0,
        opacity: 0.92,
        rotation: 0,
        visible: true,
        locked: false,
        layerId: 'layer_geo',
      },
      {
        id: 'obj_star_1',
        type: 'polygon',
        name: 'Bintang Utara',
        cx: 215,
        cy: 155,
        radius: 26,
        innerRadius: 11,
        sides: 5,
        isStar: true,
        fill: '#FDE047',
        stroke: null,
        strokeWidth: 0,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId: 'layer_geo',
      },
      {
        id: 'obj_hex_badge',
        type: 'polygon',
        name: 'Segienam Aksen',
        cx: 710,
        cy: 155,
        radius: 34,
        sides: 6,
        isStar: false,
        fill: null,
        stroke: '#38BDF8',
        strokeWidth: 3,
        opacity: 0.9,
        rotation: 15,
        visible: true,
        locked: false,
        layerId: 'layer_geo',
      },
      {
        id: 'obj_title',
        type: 'text',
        name: 'Judul Karya',
        x: 110,
        y: 545,
        text: 'NUSANTARA VECTOR 2026',
        fontSize: 30,
        fontFamily: 'Plus Jakarta Sans',
        fontWeight: '700',
        fill: '#F8FAFC',
        stroke: null,
        strokeWidth: 0,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId: 'layer_type',
      },
    ],
    sourceFormat: 'Studio',
  };
}

export interface BuiltInSample {
  id: string;
  filename: string;
  label: string;
  format: string;
  description: string;
  getBytes: () => Uint8Array;
}

export const SAMPLE_FILES: BuiltInSample[] = [
  {
    id: 'sample_ai_logo',
    filename: 'Lencana_Studio.ai',
    label: 'Lencana Studio (.AI)',
    format: 'AI (PDF Stream)',
    description: 'File Adobe Illustrator (.ai) dengan stream vektor PDF & multi-layer.',
    getBytes: () => {
      const sampleDoc: VectorDocument = {
        id: 'sample_ai',
        title: 'Lencana Studio',
        artboard: { name: 'Artboard 1', width: 800, height: 600, background: '#FFFFFF' },
        layers: [
          { id: 'l1', name: 'Bingkai Lencana', color: '#2F80ED', visible: true, locked: false },
          { id: 'l2', name: 'Ikon & Kurva', color: '#F59E0B', visible: true, locked: false },
        ],
        objects: [
          {
            id: 's1',
            type: 'rect',
            name: 'Kartu Dasar',
            x: 140,
            y: 90,
            width: 520,
            height: 420,
            rx: 28,
            fill: '#18181B',
            stroke: '#F59E0B',
            strokeWidth: 4,
            opacity: 1,
            rotation: 0,
            visible: true,
            locked: false,
            layerId: 'l1',
          },
          {
            id: 's2',
            type: 'ellipse',
            name: 'Lingkaran Emas',
            cx: 400,
            cy: 265,
            rx: 105,
            ry: 105,
            fill: '#F59E0B',
            stroke: '#FEF3C7',
            strokeWidth: 4,
            opacity: 1,
            rotation: 0,
            visible: true,
            locked: false,
            layerId: 'l2',
          },
          {
            id: 's3',
            type: 'path',
            name: 'Kurva Sayap',
            points: [
              { x: 245, y: 270 },
              { x: 400, y: 175, handleIn: { dx: -70, dy: 0 }, handleOut: { dx: 70, dy: 0 }, smooth: true },
              { x: 555, y: 270 },
              { x: 400, y: 345, handleIn: { dx: 80, dy: 0 }, handleOut: { dx: -80, dy: 0 }, smooth: true },
            ],
            closed: true,
            fill: '#2563EB',
            stroke: '#FFFFFF',
            strokeWidth: 3,
            opacity: 0.92,
            rotation: 0,
            visible: true,
            locked: false,
            layerId: 'l2',
          },
          {
            id: 's4',
            type: 'text',
            name: 'Label Merek',
            x: 248,
            y: 445,
            text: 'STUDIO KREATIF .AI',
            fontSize: 28,
            fontFamily: 'Plus Jakarta Sans',
            fontWeight: '700',
            fill: '#FFFFFF',
            stroke: null,
            strokeWidth: 0,
            opacity: 1,
            rotation: 0,
            visible: true,
            locked: false,
            layerId: 'l2',
          },
        ],
      };
      return exportToAi(sampleDoc);
    },
  },
  {
    id: 'sample_svg_icon',
    filename: 'Arsitektur_Geometri.svg',
    label: 'Arsitektur Geometri (.SVG)',
    format: 'SVG',
    description: 'File vektor SVG dengan path Bezier, bentuk primitif, dan grup layer.',
    getBytes: () =>
      new TextEncoder().encode(`<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
  <g id="Latar">
    <rect id="Latar Gelap" x="80" y="60" width="640" height="480" rx="24" fill="#111827" />
  </g>
  <g id="Ilustrasi">
    <circle id="Orbit Luar" cx="400" cy="290" r="145" fill="none" stroke="#38BDF8" stroke-width="4" />
    <path id="Kubah Kurva" d="M 270 360 C 270 210, 530 210, 530 360 Z" fill="#F97316" stroke="#FED7AA" stroke-width="3" />
    <polygon id="Pilar Tengah" points="400,190 445,360 355,360" fill="#FACC15" />
    <text id="Judul" x="265" y="455" font-size="28" font-weight="700" fill="#F9FAFB">ARSITEKTUR VEKTOR</text>
  </g>
</svg>`),
  },
  {
    id: 'sample_eps_legacy',
    filename: 'Ilustrasi_Klasik.eps',
    label: 'Ilustrasi Klasik (.EPS)',
    format: 'EPS / Legacy AI',
    description: 'File PostScript EPS/AI klasik dengan koordinat Bezier PostScript.',
    getBytes: () =>
      new TextEncoder().encode(`%!PS-Adobe-3.0 EPSF-3.0
%%BoundingBox: 0 0 800 600
%%Title: Ilustrasi Klasik
%AI5_BeginLayer (Bentuk Klasik) Ln
0.12 0.16 0.23 rg
100 100 m 700 100 l 700 500 l 100 500 l h f
0.96 0.62 0.04 rg
1.00 1.00 1.00 RG
3 w
240 280 m
240 420 560 420 560 280 c
560 170 240 170 240 280 c
h B
0.22 0.74 0.97 rg
340 280 m 400 370 l 460 280 l 400 190 l h f
%%EOF`),
  },
];
