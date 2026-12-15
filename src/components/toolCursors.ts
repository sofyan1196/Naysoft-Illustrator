import { ToolId } from '../vector/types';

function encodeSvgCursor(innerSvg: string, hotX: number, hotY: number, fallback: string): string {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'>${innerSvg}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${hotX} ${hotY}, ${fallback}`;
}

export function makeRotateCursor(deg: number): string {
  return encodeSvgCursor(
    `<g transform='rotate(${Math.round(deg)} 12 12)'><path d='M6 10.5A7 7 0 0 1 18 10.5' fill='none' stroke='#FFFFFF' stroke-width='3.2' stroke-linecap='round'/><path d='M6 10.5A7 7 0 0 1 18 10.5' fill='none' stroke='#111111' stroke-width='1.6' stroke-linecap='round'/><polygon points='3.5,11.5 6,6 9,10.5' fill='#111111' stroke='#FFFFFF' stroke-width='0.9'/><polygon points='20.5,11.5 18,6 15,10.5' fill='#111111' stroke='#FFFFFF' stroke-width='0.9'/></g>`,
    12,
    12,
    'grab'
  );
}

// Classic Adobe Illustrator fountain pen nib pointing top-left at (3, 2)
const PEN_NIB_BODY =
  `<path d='M3 2 L14.5 6.8 L12.2 12.2 L16.2 14.5 L14.2 16.5 L8.2 12.2 L6.8 14.5 Z' fill='#111111' stroke='#FFFFFF' stroke-width='1.35' stroke-linejoin='round'/>` +
  `<line x1='3.4' y1='2.4' x2='9.2' y2='8.2' stroke='#FFFFFF' stroke-width='1.1' stroke-linecap='round'/>` +
  `<circle cx='9.6' cy='8.6' r='1.2' fill='#FFFFFF'/>` +
  `<path d='M12.5 15.2 L15.2 12.5 L17.6 14.9 L14.9 17.6 Z' fill='#FFFFFF' stroke='#111111' stroke-width='1'/>`;

// Classic black arrow pointer (hotspot 4, 2)
const BLACK_POINTER_ARROW =
  `<path d='M4 2 L4 16 L7.6 12.6 L10.2 18 L12.4 17 L9.8 11.6 L14.5 11.6 Z' fill='#111111' stroke='#FFFFFF' stroke-width='1.35' stroke-linejoin='round'/>`;

// Classic white hollow arrow pointer (hotspot 4, 2)
const WHITE_POINTER_ARROW =
  `<path d='M4 2 L4 16 L7.6 12.6 L10.2 18 L12.4 17 L9.8 11.6 L14.5 11.6 Z' fill='#FFFFFF' stroke='#111111' stroke-width='1.35' stroke-linejoin='round'/>`;

export const TOOL_CURSORS = {
  select: encodeSvgCursor(BLACK_POINTER_ARROW, 4, 2, 'default'),
  selectHover: encodeSvgCursor(
    BLACK_POINTER_ARROW +
      `<rect x='15.5' y='15.5' width='5.5' height='5.5' fill='#111111' stroke='#FFFFFF' stroke-width='1'/>`,
    4,
    2,
    'default'
  ),
  direct: encodeSvgCursor(WHITE_POINTER_ARROW, 4, 2, 'default'),
  groupSelect: encodeSvgCursor(
    WHITE_POINTER_ARROW +
      `<path d='M17.5 13.5 V19.5 M14.5 16.5 H20.5' stroke='#FFFFFF' stroke-width='2.6' stroke-linecap='round'/>` +
      `<path d='M17.5 13.5 V19.5 M14.5 16.5 H20.5' stroke='#111111' stroke-width='1.2' stroke-linecap='round'/>`,
    4,
    2,
    'default'
  ),
  penStart: encodeSvgCursor(
    PEN_NIB_BODY +
      `<path d='M18.5 16 V21 M16 18.5 H21 M16.8 16.8 L20.2 20.2 M20.2 16.8 L16.8 20.2' stroke='#FFFFFF' stroke-width='2.1' stroke-linecap='round'/>` +
      `<path d='M18.5 16 V21 M16 18.5 H21 M16.8 16.8 L20.2 20.2 M20.2 16.8 L16.8 20.2' stroke='#111111' stroke-width='1' stroke-linecap='round'/>`,
    3,
    2,
    'crosshair'
  ),
  penDraw: encodeSvgCursor(PEN_NIB_BODY, 3, 2, 'crosshair'),
  penClose: encodeSvgCursor(
    PEN_NIB_BODY +
      `<circle cx='18.5' cy='18.5' r='3' fill='#FFFFFF' stroke='#111111' stroke-width='1.4'/>`,
    3,
    2,
    'crosshair'
  ),
  penConvert: encodeSvgCursor(
    PEN_NIB_BODY +
      `<path d='M15 20.5 L18.5 15.5 L21.5 20.5' fill='none' stroke='#FFFFFF' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'/>` +
      `<path d='M15 20.5 L18.5 15.5 L21.5 20.5' fill='none' stroke='#111111' stroke-width='1.3' stroke-linecap='round' stroke-linejoin='round'/>`,
    3,
    2,
    'crosshair'
  ),
  addAnchor: encodeSvgCursor(
    PEN_NIB_BODY +
      `<path d='M18.5 15.5 V21.5 M15.5 18.5 H21.5' stroke='#FFFFFF' stroke-width='2.6' stroke-linecap='round'/>` +
      `<path d='M18.5 15.5 V21.5 M15.5 18.5 H21.5' stroke='#111111' stroke-width='1.3' stroke-linecap='round'/>`,
    3,
    2,
    'crosshair'
  ),
  deleteAnchor: encodeSvgCursor(
    PEN_NIB_BODY +
      `<path d='M15.5 18.5 H21.5' stroke='#FFFFFF' stroke-width='2.6' stroke-linecap='round'/>` +
      `<path d='M15.5 18.5 H21.5' stroke='#111111' stroke-width='1.3' stroke-linecap='round'/>`,
    3,
    2,
    'crosshair'
  ),
  anchorPoint: encodeSvgCursor(
    `<path d='M4 16 L12 4 L20 16' fill='none' stroke='#FFFFFF' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'/>` +
      `<path d='M4 16 L12 4 L20 16' fill='none' stroke='#111111' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/>`,
    12,
    4,
    'crosshair'
  ),
  curvature: encodeSvgCursor(
    PEN_NIB_BODY +
      `<path d='M14.5 20.5 Q17.5 15.5 21 19' fill='none' stroke='#FFFFFF' stroke-width='2.6' stroke-linecap='round'/>` +
      `<path d='M14.5 20.5 Q17.5 15.5 21 19' fill='none' stroke='#111111' stroke-width='1.3' stroke-linecap='round'/>`,
    3,
    2,
    'crosshair'
  ),
  pencil: encodeSvgCursor(
    `<path d='M3 21 L4.8 14.8 L17.4 2.2 L21.8 6.6 L9.2 19.2 Z' fill='#FFFFFF' stroke='#111111' stroke-width='1.4' stroke-linejoin='round'/>` +
      `<path d='M15.4 4.2 L19.8 8.6' stroke='#111111' stroke-width='1.2'/>` +
      `<polygon points='3,21 4.1,17.2 6.8,19.9' fill='#111111'/>`,
    3,
    21,
    'crosshair'
  ),
  brush: encodeSvgCursor(
    `<path d='M18.8 2.4 L21.6 5.2 L11.5 15.3 L8.7 12.5 Z' fill='#111111' stroke='#FFFFFF' stroke-width='1.2' stroke-linejoin='round'/>` +
      `<path d='M8.5 12.8 C5.5 13 4.2 15.5 4.2 18 C4.2 19.5 3 20.8 2.5 21 C5.5 21.3 8.8 20.2 10.5 17.8 C11.4 16.5 11.4 15.3 11.2 15 Z' fill='#FFFFFF' stroke='#111111' stroke-width='1.35' stroke-linejoin='round'/>`,
    3,
    21,
    'crosshair'
  ),
  scissors: encodeSvgCursor(
    `<circle cx='7.5' cy='17.5' r='3.2' fill='#FFFFFF' stroke='#111111' stroke-width='1.4'/>` +
      `<circle cx='16.5' cy='17.5' r='3.2' fill='#FFFFFF' stroke='#111111' stroke-width='1.4'/>` +
      `<path d='M9.5 15 L17.5 3.5 M14.5 15 L6.5 3.5' stroke='#FFFFFF' stroke-width='2.8' stroke-linecap='round'/>` +
      `<path d='M9.5 15 L17.5 3.5 M14.5 15 L6.5 3.5' stroke='#111111' stroke-width='1.4' stroke-linecap='round'/>`,
    12,
    12,
    'crosshair'
  ),
  knife: encodeSvgCursor(
    `<path d='M3 21 L12 10 L14.5 12.5 L6.5 20.5 Z' fill='#FFFFFF' stroke='#111111' stroke-width='1.35' stroke-linejoin='round'/>` +
      `<path d='M12 10 L19.2 2.8 L21.5 5.1 L14.3 12.3 Z' fill='#111111' stroke='#FFFFFF' stroke-width='1.2' stroke-linejoin='round'/>`,
    3,
    21,
    'crosshair'
  ),
  eyedropper: encodeSvgCursor(
    `<path d='M3 21 L4.4 16.8 L13.8 7.4 L16.6 10.2 L7.2 19.6 Z' fill='#FFFFFF' stroke='#111111' stroke-width='1.4' stroke-linejoin='round'/>` +
      `<path d='M12.5 6.2 L17.8 11.5 M14.5 6.5 L17.8 3.2 C19 2 20.8 2.2 21.5 3.4 C22.1 4.5 21.8 5.9 20.8 6.8 L17.5 10.1 Z' fill='#111111' stroke='#FFFFFF' stroke-width='1.1' stroke-linejoin='round'/>`,
    3,
    21,
    'crosshair'
  ),
  lasso: encodeSvgCursor(
    `<ellipse cx='13' cy='9.5' rx='7.5' ry='5.2' fill='none' stroke='#FFFFFF' stroke-width='2.8'/>` +
      `<ellipse cx='13' cy='9.5' rx='7.5' ry='5.2' fill='none' stroke='#111111' stroke-width='1.4'/>` +
      `<path d='M9 14 C7.5 16.5 6 19 4 21' fill='none' stroke='#FFFFFF' stroke-width='2.8' stroke-linecap='round'/>` +
      `<path d='M9 14 C7.5 16.5 6 19 4 21' fill='none' stroke='#111111' stroke-width='1.4' stroke-linecap='round'/>`,
    4,
    21,
    'crosshair'
  ),
  magicWand: encodeSvgCursor(
    `<path d='M5 5 L19 19' stroke='#FFFFFF' stroke-width='3.2' stroke-linecap='round'/>` +
      `<path d='M5 5 L19 19' stroke='#111111' stroke-width='1.7' stroke-linecap='round'/>` +
      `<path d='M5 5 L8.5 8.5' stroke='#FFFFFF' stroke-width='1.4' stroke-linecap='round'/>` +
      `<path d='M5 1.5 V3 M5 7 V8.5 M1.5 5 H3 M7 5 H8.5 M2.5 2.5 L3.6 3.6 M7.5 2.5 L6.4 3.6 M2.5 7.5 L3.6 6.4' stroke='#111111' stroke-width='1.2' stroke-linecap='round'/>`,
    5,
    5,
    'crosshair'
  ),
  rotate: encodeSvgCursor(
    BLACK_POINTER_ARROW +
      `<path d='M14.5 16.5 A3.5 3.5 0 1 1 17.5 20.2' fill='none' stroke='#FFFFFF' stroke-width='2.5' stroke-linecap='round'/>` +
      `<path d='M14.5 16.5 A3.5 3.5 0 1 1 17.5 20.2' fill='none' stroke='#111111' stroke-width='1.3' stroke-linecap='round'/>` +
      `<polygon points='13.2,18.2 14.5,14.8 16.6,17.2' fill='#111111' stroke='#FFFFFF' stroke-width='0.6'/>`,
    4,
    2,
    'crosshair'
  ),
  freeTransform: encodeSvgCursor(
    BLACK_POINTER_ARROW +
      `<rect x='14.5' y='14.5' width='6.5' height='6.5' fill='#FFFFFF' stroke='#111111' stroke-width='1.3'/>` +
      `<rect x='13.5' y='13.5' width='2.2' height='2.2' fill='#111111'/>` +
      `<rect x='19.8' y='19.8' width='2.2' height='2.2' fill='#111111'/>`,
    4,
    2,
    'default'
  ),
  shapeBuilder: encodeSvgCursor(
    BLACK_POINTER_ARROW +
      `<path d='M17.5 14 V20 M14.5 17 H20.5' stroke='#FFFFFF' stroke-width='2.6' stroke-linecap='round'/>` +
      `<path d='M17.5 14 V20 M14.5 17 H20.5' stroke='#111111' stroke-width='1.3' stroke-linecap='round'/>`,
    4,
    2,
    'default'
  ),
  livePaint: encodeSvgCursor(
    `<path d='M6 12 L13 5 L19.5 11.5 L12.5 18.5 Z' fill='#FFFFFF' stroke='#111111' stroke-width='1.4' stroke-linejoin='round'/>` +
      `<path d='M11 6.5 L11 3.5' stroke='#111111' stroke-width='1.4' stroke-linecap='round'/>` +
      `<path d='M5 13 C3.2 15 3 17.5 4.2 18.8 C5.5 20 7 18.2 6.5 15.8 Z' fill='#111111' stroke='#FFFFFF' stroke-width='0.9'/>`,
    4,
    18,
    'pointer'
  ),
  width: encodeSvgCursor(
    BLACK_POINTER_ARROW +
      `<path d='M13.5 18.5 Q17.5 14 21.5 18.5 Q17.5 21 13.5 18.5 Z' fill='#FFFFFF' stroke='#111111' stroke-width='1.2'/>`,
    4,
    2,
    'default'
  ),
  blend: encodeSvgCursor(
    BLACK_POINTER_ARROW +
      `<rect x='13.5' y='15' width='4.2' height='4.2' fill='#FFFFFF' stroke='#111111' stroke-width='1.1'/>` +
      `<circle cx='19.3' cy='18.5' r='2.3' fill='#111111' stroke='#FFFFFF' stroke-width='0.9'/>`,
    4,
    2,
    'default'
  ),
  gradient: encodeSvgCursor(
    BLACK_POINTER_ARROW +
      `<rect x='14' y='16' width='7.5' height='4.5' fill='#FFFFFF' stroke='#111111' stroke-width='1.2'/>` +
      `<rect x='17.8' y='16.6' width='3.1' height='3.3' fill='#111111'/>`,
    4,
    2,
    'crosshair'
  ),
  gradientMesh: encodeSvgCursor(
    BLACK_POINTER_ARROW +
      `<path d='M14 15 H21 V21 H14 Z M17.5 15 V21 M14 18 H21' fill='#FFFFFF' stroke='#111111' stroke-width='1.1'/>`,
    4,
    2,
    'crosshair'
  ),
  symbolSprayer: encodeSvgCursor(
    `<rect x='9' y='9' width='8' height='11' rx='1.5' fill='#FFFFFF' stroke='#111111' stroke-width='1.4'/>` +
      `<rect x='11' y='5.5' width='4' height='3.5' fill='#111111'/>` +
      `<circle cx='5' cy='6.5' r='1.1' fill='#111111'/><circle cx='3' cy='9' r='1' fill='#111111'/><circle cx='6' cy='11' r='1' fill='#111111'/>`,
    4,
    8,
    'crosshair'
  ),
  artboard: encodeSvgCursor(
    BLACK_POINTER_ARROW +
      `<path d='M15.5 13.5 V20.5 M13.5 15.5 H20.5' stroke='#FFFFFF' stroke-width='2.4' stroke-linecap='round'/>` +
      `<path d='M15.5 13.5 V20.5 M13.5 15.5 H20.5' stroke='#111111' stroke-width='1.2' stroke-linecap='round'/>`,
    4,
    2,
    'crosshair'
  ),
  text: encodeSvgCursor(
    `<rect x='4.5' y='4.5' width='15' height='15' fill='none' stroke='#FFFFFF' stroke-width='2.2' stroke-dasharray='2.5 2'/>` +
      `<rect x='4.5' y='4.5' width='15' height='15' fill='none' stroke='#111111' stroke-width='1.1' stroke-dasharray='2.5 2'/>` +
      `<path d='M9.5 7.5 H14.5 M12 7.5 V16.5 M9.5 16.5 H14.5' fill='none' stroke='#FFFFFF' stroke-width='2.6' stroke-linecap='round'/>` +
      `<path d='M9.5 7.5 H14.5 M12 7.5 V16.5 M9.5 16.5 H14.5' fill='none' stroke='#111111' stroke-width='1.35' stroke-linecap='round'/>`,
    12,
    12,
    'text'
  ),
  areaType: encodeSvgCursor(
    `<circle cx='12' cy='12' r='8.2' fill='none' stroke='#FFFFFF' stroke-width='2.2' stroke-dasharray='2.5 2'/>` +
      `<circle cx='12' cy='12' r='8.2' fill='none' stroke='#111111' stroke-width='1.1' stroke-dasharray='2.5 2'/>` +
      `<path d='M9.5 7.5 H14.5 M12 7.5 V16.5 M9.5 16.5 H14.5' fill='none' stroke='#FFFFFF' stroke-width='2.6' stroke-linecap='round'/>` +
      `<path d='M9.5 7.5 H14.5 M12 7.5 V16.5 M9.5 16.5 H14.5' fill='none' stroke='#111111' stroke-width='1.35' stroke-linecap='round'/>`,
    12,
    12,
    'text'
  ),
  typeOnPath: encodeSvgCursor(
    `<path d='M9 5 H15 M12 5 V19 M9 19 H15' fill='none' stroke='#FFFFFF' stroke-width='2.6' stroke-linecap='round'/>` +
      `<path d='M9 5 H15 M12 5 V19 M9 19 H15' fill='none' stroke='#111111' stroke-width='1.3' stroke-linecap='round'/>` +
      `<path d='M4 15 Q12 10 20 15' fill='none' stroke='#111111' stroke-width='1.3' stroke-linecap='round'/>`,
    12,
    12,
    'text'
  ),
  verticalType: encodeSvgCursor(
    `<rect x='4.5' y='4.5' width='15' height='15' fill='none' stroke='#FFFFFF' stroke-width='2.2' stroke-dasharray='2.5 2'/>` +
      `<rect x='4.5' y='4.5' width='15' height='15' fill='none' stroke='#111111' stroke-width='1.1' stroke-dasharray='2.5 2'/>` +
      `<path d='M7.5 9.5 V14.5 M7.5 12 H16.5 M16.5 9.5 V14.5' fill='none' stroke='#FFFFFF' stroke-width='2.6' stroke-linecap='round'/>` +
      `<path d='M7.5 9.5 V14.5 M7.5 12 H16.5 M16.5 9.5 V14.5' fill='none' stroke='#111111' stroke-width='1.35' stroke-linecap='round'/>`,
    12,
    12,
    'text'
  ),
  reflect: encodeSvgCursor(
    BLACK_POINTER_ARROW +
      `<path d='M16.5 13.5 V21.5 M13 15.5 L15.5 17.5 L13 19.5 M20 15.5 L17.5 17.5 L20 19.5' fill='none' stroke='#FFFFFF' stroke-width='2.3' stroke-linecap='round' stroke-linejoin='round'/>` +
      `<path d='M16.5 13.5 V21.5 M13 15.5 L15.5 17.5 L13 19.5 M20 15.5 L17.5 17.5 L20 19.5' fill='none' stroke='#111111' stroke-width='1.15' stroke-linecap='round' stroke-linejoin='round'/>`,
    4,
    2,
    'crosshair'
  ),
  scaleTool: encodeSvgCursor(
    BLACK_POINTER_ARROW +
      `<rect x='13.5' y='14.5' width='7' height='7' fill='#FFFFFF' stroke='#111111' stroke-width='1.2'/>` +
      `<path d='M14.8 19.8 L19.2 15.8 M16.6 15.8 H19.2 V18.4' fill='none' stroke='#111111' stroke-width='1.15' stroke-linecap='round' stroke-linejoin='round'/>`,
    4,
    2,
    'nwse-resize'
  ),
  shear: encodeSvgCursor(
    BLACK_POINTER_ARROW +
      `<polygon points='15,15 21.5,15 19.5,21 13,21' fill='#FFFFFF' stroke='#111111' stroke-width='1.2' stroke-linejoin='round'/>`,
    4,
    2,
    'ew-resize'
  ),
  precisionCrosshair: encodeSvgCursor(
    `<path d='M12 3 V9 M12 15 V21 M3 12 H9 M15 12 H21' stroke='#FFFFFF' stroke-width='2.4' stroke-linecap='round'/>` +
      `<path d='M12 3 V9 M12 15 V21 M3 12 H9 M15 12 H21' stroke='#111111' stroke-width='1.15' stroke-linecap='round'/>` +
      `<circle cx='12' cy='12' r='1.3' fill='#111111' stroke='#FFFFFF' stroke-width='0.7'/>`,
    12,
    12,
    'crosshair'
  ),
} as const;

export function resolveCanvasToolCursor(
  activeTool: ToolId,
  options: {
    spacePressed: boolean;
    penState?: 'start' | 'draw' | 'close' | 'convert';
  }
): string | undefined {
  if (options.spacePressed || activeTool === 'hand' || activeTool === 'rotateView') {
    return undefined; // Let cursor-grab / cursor-grabbing classes handle pan/rotateView
  }
  if (activeTool === 'zoom') return undefined; // Let cursor-zoom-in class handle zoom
  if (activeTool === 'eraser' || activeTool === 'liquify') return 'none';
  if (activeTool === 'text') return TOOL_CURSORS.text;
  if (activeTool === 'areaType') return TOOL_CURSORS.areaType;
  if (activeTool === 'typeOnPath') return TOOL_CURSORS.typeOnPath;
  if (activeTool === 'verticalType') return TOOL_CURSORS.verticalType;

  switch (activeTool) {
    case 'select':
      return TOOL_CURSORS.select;
    case 'direct':
      return TOOL_CURSORS.direct;
    case 'groupSelect':
      return TOOL_CURSORS.groupSelect;
    case 'pen':
      return options.penState === 'close'
        ? TOOL_CURSORS.penClose
        : options.penState === 'convert'
        ? TOOL_CURSORS.penConvert
        : options.penState === 'draw'
        ? TOOL_CURSORS.penDraw
        : TOOL_CURSORS.penStart;
    case 'addAnchor':
      return TOOL_CURSORS.addAnchor;
    case 'deleteAnchor':
      return TOOL_CURSORS.deleteAnchor;
    case 'anchorPoint':
      return TOOL_CURSORS.anchorPoint;
    case 'curvature':
      return TOOL_CURSORS.curvature;
    case 'pencil':
    case 'smooth':
      return TOOL_CURSORS.pencil;
    case 'brush':
    case 'blobBrush':
      return TOOL_CURSORS.brush;
    case 'scissors':
      return TOOL_CURSORS.scissors;
    case 'knife':
      return TOOL_CURSORS.knife;
    case 'eyedropper':
      return TOOL_CURSORS.eyedropper;
    case 'lasso':
      return TOOL_CURSORS.lasso;
    case 'magicWand':
      return TOOL_CURSORS.magicWand;
    case 'rotate':
      return TOOL_CURSORS.rotate;
    case 'reflect':
      return TOOL_CURSORS.reflect;
    case 'scaleTool':
      return TOOL_CURSORS.scaleTool;
    case 'shear':
      return TOOL_CURSORS.shear;
    case 'freeTransform':
      return TOOL_CURSORS.freeTransform;
    case 'shapeBuilder':
      return TOOL_CURSORS.shapeBuilder;
    case 'livePaint':
      return TOOL_CURSORS.livePaint;
    case 'width':
      return TOOL_CURSORS.width;
    case 'blend':
      return TOOL_CURSORS.blend;
    case 'gradient':
      return TOOL_CURSORS.gradient;
    case 'gradientMesh':
      return TOOL_CURSORS.gradientMesh;
    case 'symbolSprayer':
      return TOOL_CURSORS.symbolSprayer;
    case 'artboard':
      return TOOL_CURSORS.artboard;
    case 'measure':
    case 'line':
    case 'arc':
    case 'rect':
    case 'roundedRect':
    case 'ellipse':
    case 'polygon':
    case 'star':
    case 'spiral':
    case 'rectGrid':
    case 'polarGrid':
      return TOOL_CURSORS.precisionCrosshair;
    default:
      return TOOL_CURSORS.select;
  }
}
