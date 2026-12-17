import {
  GradientFill,
  VectorObject,
} from './types';
import {
  HarmonyMode,
  generateColorHarmony,
  hexToHsb,
  hsbToHex,
  normalizeHex,
} from './colorManagement';

export type FloatingPanelId =
  | 'align'
  | 'appearance'
  | 'brushes'
  | 'color'
  | 'colorGuide'
  | 'gradient'
  | 'graphicStyles'
  | 'history'
  | 'navigator'
  | 'pathfinder'
  | 'stroke'
  | 'transform';

export type FloatingPanelsMap = Record<FloatingPanelId, boolean>;

export const DEFAULT_FLOATING_PANELS: FloatingPanelsMap = {
  align: false,
  appearance: false,
  brushes: false,
  color: false,
  colorGuide: false,
  gradient: false,
  graphicStyles: false,
  history: false,
  navigator: false,
  pathfinder: false,
  stroke: false,
  transform: false,
};

export interface FloatingPanelsState {
  open: FloatingPanelsMap;
  order: FloatingPanelId[];
}

export function createInitialFloatingPanelsState(): FloatingPanelsState {
  return {
    open: { ...DEFAULT_FLOATING_PANELS },
    order: [],
  };
}

export function toggleFloatingPanelState(
  state: FloatingPanelsState,
  panel: FloatingPanelId,
  forceOpen?: boolean
): FloatingPanelsState {
  const currentlyOpen = state.open[panel];
  const nextOpen = forceOpen !== undefined ? forceOpen : !currentlyOpen;
  if (nextOpen === currentlyOpen) {
    if (nextOpen) {
      // Bring already-open panel to the top of the stack when explicitly requested
      return {
        open: state.open,
        order: [panel, ...state.order.filter((id) => id !== panel)],
      };
    }
    return state;
  }
  const openMap: FloatingPanelsMap = { ...state.open, [panel]: nextOpen };
  const order = nextOpen
    ? [panel, ...state.order.filter((id) => id !== panel)]
    : state.order.filter((id) => id !== panel);
  return { open: openMap, order };
}

export function hasAnyOpenFloatingPanel(state: FloatingPanelsState): boolean {
  return state.order.some((id) => state.open[id]);
}

export interface StrokeUpdatePatch {
  stroke?: string | null;
  strokeWidth?: number;
  strokeDash?: 'solid' | 'dashed' | 'dotted';
  strokeDashArray?: number[] | null;
  strokeCap?: 'butt' | 'round' | 'square';
  strokeJoin?: 'miter' | 'round' | 'bevel';
  strokeMiterLimit?: number;
  strokeAlign?: 'center' | 'inside' | 'outside';
  arrowStart?: 'none' | 'triangle' | 'open' | 'diamond' | 'circle' | 'square';
  arrowEnd?: 'none' | 'triangle' | 'open' | 'diamond' | 'circle' | 'square';
  arrowScale?: number;
}

export function applyStrokePatchToObjects(
  objects: VectorObject[],
  selectedIds: string[],
  patch: StrokeUpdatePatch,
  fallbackStroke = '#000000'
): VectorObject[] {
  if (selectedIds.length === 0) return objects;
  const sel = new Set(selectedIds);
  let changed = false;
  const next = objects.map((obj) => {
    if (!sel.has(obj.id) || obj.type === 'image' || obj.type === 'symbol') {
      return obj;
    }
    const nextStroke =
      patch.stroke !== undefined
        ? patch.stroke
        : patch.strokeWidth !== undefined && patch.strokeWidth > 0
        ? obj.stroke ?? fallbackStroke
        : patch.strokeWidth === 0
        ? null
        : obj.stroke;

    const nextWidth =
      patch.strokeWidth !== undefined
        ? Math.max(0, patch.strokeWidth)
        : nextStroke
        ? Math.max(1, obj.strokeWidth || 1)
        : 0;

    const nextDashArray =
      patch.strokeDashArray === null
        ? undefined
        : patch.strokeDashArray !== undefined
        ? patch.strokeDashArray
        : patch.strokeDash === 'solid'
        ? undefined
        : obj.strokeDashArray;

    const updated: VectorObject = {
      ...obj,
      stroke: nextWidth <= 0 ? null : nextStroke,
      strokeWidth: nextStroke === null ? 0 : nextWidth,
      strokeDash: patch.strokeDash ?? obj.strokeDash,
      strokeDashArray: nextDashArray,
      strokeCap: patch.strokeCap ?? obj.strokeCap,
      strokeJoin: patch.strokeJoin ?? obj.strokeJoin,
      strokeMiterLimit:
        patch.strokeMiterLimit !== undefined
          ? Math.max(1, Math.min(500, patch.strokeMiterLimit))
          : obj.strokeMiterLimit,
      strokeAlign: patch.strokeAlign ?? obj.strokeAlign,
      arrowStart: patch.arrowStart ?? obj.arrowStart,
      arrowEnd: patch.arrowEnd ?? obj.arrowEnd,
      arrowScale:
        patch.arrowScale !== undefined
          ? Math.max(0.1, Math.min(10, patch.arrowScale))
          : obj.arrowScale,
      strokeSwatchId: patch.stroke !== undefined ? null : obj.strokeSwatchId,
    };
    changed = true;
    return updated;
  });
  return changed ? next : objects;
}

export function createGradientFromBase(
  mode: 'linear' | 'radial',
  existing?: GradientFill | null,
  baseColor?: string | null
): GradientFill {
  const start = normalizeHex(existing?.stops[0]?.color ?? baseColor ?? '#FF9A00');
  const end = normalizeHex(
    existing?.stops[existing.stops.length - 1]?.color ?? (start === '#1E1E1E' ? '#FF9A00' : '#1E293B')
  );
  return {
    type: mode,
    angle: existing?.angle ?? 135,
    stops:
      existing && existing.stops.length >= 2
        ? existing.stops.map((s) => ({ ...s }))
        : [
            { offset: 0, color: start },
            { offset: 100, color: end },
          ],
  };
}

export function reverseGradientStops(gradient: GradientFill): GradientFill {
  const reversed = [...gradient.stops]
    .reverse()
    .map((s) => ({ ...s, offset: Math.max(0, Math.min(100, 100 - s.offset)) }))
    .sort((a, b) => a.offset - b.offset);
  return {
    ...gradient,
    stops: reversed,
  };
}

export interface ColorGuidePalette {
  baseHex: string;
  harmony: string[];
  tints: string[];
  shades: string[];
}

export function buildColorGuidePalette(
  baseHexRaw: string,
  mode: HarmonyMode
): ColorGuidePalette {
  const baseHex = normalizeHex(baseHexRaw || '#FF9A00');
  const harmony = generateColorHarmony(baseHex, mode);
  const [h, s, b] = hexToHsb(baseHex);
  const tints = [80, 60, 40, 20].map((factor) =>
    hsbToHex(h, Math.round((s * factor) / 100), Math.min(100, Math.round(b + (100 - b) * (1 - factor / 100))))
  );
  const shades = [80, 60, 40, 20].map((factor) =>
    hsbToHex(h, Math.min(100, Math.round(s + (100 - s) * 0.15)), Math.max(6, Math.round((b * factor) / 100)))
  );
  return {
    baseHex,
    harmony,
    tints,
    shades,
  };
}
