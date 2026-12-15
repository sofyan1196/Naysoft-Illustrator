import { expandPatternFillToObjects, expandSymbolInstance } from './assets';
import { expandAppearance } from './boolean';
import { convertObjectToPath, round2 } from './geometry';
import {
  BoundingBox,
  PatternSwatch,
  SymbolDefinition,
  VectorObject,
  VectorPath,
} from './types';
import { convertTextToOutlines } from './typography';

export const ILLUSTRATOR_DEFAULT_FILL = '#FFFFFF';
export const ILLUSTRATOR_DEFAULT_STROKE = '#000000';
export const ILLUSTRATOR_DEFAULT_STROKE_WIDTH = 1;
export const ILLUSTRATOR_DEFAULT_TEXT_FILL = '#000000';

/**
 * Normalizes a CSS hex color string to uppercase `#RRGGBB` if valid.
 */
function normalizeHex(hex: string | null | undefined): string {
  if (!hex) return '';
  const trimmed = hex.trim().toUpperCase();
  if (/^#[0-9A-F]{3}$/.test(trimmed)) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`;
  }
  return trimmed;
}

/**
 * In Adobe Illustrator, newly placed Type / Area Type / Type on Path objects
 * always start with Black (#000000) fill when the current active Fill is empty (None)
 * or the default white artboard color (#FFFFFF), preventing invisible white text
 * or unexpected blue defaults. Any deliberate color swatch chosen by the user is preserved.
 */
export function resolveNewTextFill(activeFill: string | null | undefined): string {
  const norm = normalizeHex(activeFill);
  if (!norm || norm === '#FFFFFF') {
    return ILLUSTRATOR_DEFAULT_TEXT_FILL;
  }
  return activeFill as string;
}

/**
 * For stroke-first tools (Pen, Curvature, Line, Spiral, Pencil, Brush, Width),
 * resolves a visible stroke paint & minimum 1pt stroke width using Illustrator defaults.
 */
export function resolveStrokePaint(
  activeStroke: string | null | undefined,
  activeFill: string | null | undefined,
  activeStrokeWidth: number
): { stroke: string; strokeWidth: number } {
  const stroke = activeStroke || activeFill || ILLUSTRATOR_DEFAULT_STROKE;
  return {
    stroke,
    strokeWidth: Math.max(ILLUSTRATOR_DEFAULT_STROKE_WIDTH, activeStrokeWidth || 0),
  };
}

/**
 * Applies Adobe Illustrator's `D` (Default Fill & Stroke) colors directly to selected objects:
 * - Shapes / Paths: White Fill (#FFFFFF), Black Stroke (#000000), 1pt
 * - Text objects: Black Fill (#000000), No Stroke
 */
export function applyDefaultColorsToObjects(
  objects: VectorObject[],
  selectedIds: string[]
): VectorObject[] {
  if (selectedIds.length === 0) return objects;
  const sel = new Set(selectedIds);
  return objects.map((obj) => {
    if (!sel.has(obj.id)) return obj;
    if (obj.type === 'text') {
      return {
        ...obj,
        fill: ILLUSTRATOR_DEFAULT_TEXT_FILL,
        fillSwatchId: null,
        gradient: null,
        patternId: null,
        freeformGradient: null,
        stroke: null,
        strokeSwatchId: null,
        strokeGradient: null,
        strokeWidth: 0,
      };
    }
    if (obj.type === 'image' || obj.type === 'symbol') {
      return obj;
    }
    return {
      ...obj,
      fill: ILLUSTRATOR_DEFAULT_FILL,
      fillSwatchId: null,
      gradient: null,
      patternId: null,
      freeformGradient: null,
      gradientMesh: null,
      stroke: ILLUSTRATOR_DEFAULT_STROKE,
      strokeSwatchId: null,
      strokeGradient: null,
      strokeWidth: ILLUSTRATOR_DEFAULT_STROKE_WIDTH,
    };
  });
}

export interface SelectionExpandabilityInfo {
  hasText: boolean;
  hasSymbol: boolean;
  hasLiveEffects: boolean;
  hasPatternOrMesh: boolean;
  hasStrokeToOutline: boolean;
  hasPrimitive: boolean;
  canCreateOutlines: boolean;
  canExpand: boolean;
  canExpandAppearance: boolean;
  primaryLabel: 'Expand Appearance' | 'Expand';
}

/**
 * Inspects currently selected objects to determine which Adobe Illustrator
 * Create Outlines / Expand / Expand Appearance commands apply.
 */
export function describeSelectionExpandability(
  selectedObjects: VectorObject[]
): SelectionExpandabilityInfo {
  let hasText = false;
  let hasSymbol = false;
  let hasLiveEffects = false;
  let hasPatternOrMesh = false;
  let hasStrokeToOutline = false;
  let hasPrimitive = false;

  for (const obj of selectedObjects) {
    if (obj.type === 'text') hasText = true;
    if (obj.type === 'symbol') hasSymbol = true;
    if (obj.type === 'rect' || obj.type === 'ellipse' || obj.type === 'polygon') {
      hasPrimitive = true;
    }
    if (
      Boolean(obj.effects?.dropShadow?.enabled) ||
      Boolean(obj.effects?.outerGlow?.enabled) ||
      Boolean(obj.effects?.innerGlow?.enabled) ||
      Boolean(obj.effects?.roughen?.enabled) ||
      Boolean(obj.effects?.zigzag?.enabled) ||
      Boolean(obj.effects?.liveOffsetPath?.enabled) ||
      Boolean(obj.effects?.repeater?.enabled) ||
      Boolean(obj.effects?.extrude3d?.enabled) ||
      Boolean(obj.blendMeta) ||
      Boolean(obj.livePaintMeta) ||
      Boolean(obj.envelope) ||
      Boolean(obj.compoundShape) ||
      Boolean(obj.brushMeta) ||
      Boolean(obj.widthProfile && obj.widthProfile.length > 0) ||
      Boolean(
        obj.appearance &&
          (obj.appearance.fills.length > 1 ||
            obj.appearance.strokes.length > 1 ||
            obj.appearance.strokes.some((s) => s.arrowStart !== 'none' || s.arrowEnd !== 'none'))
      )
    ) {
      hasLiveEffects = true;
    }
    if (Boolean(obj.patternId) || Boolean(obj.gradientMesh) || Boolean(obj.freeformGradient?.enabled)) {
      hasPatternOrMesh = true;
    }
    if (Boolean(obj.stroke && obj.strokeWidth > 0)) {
      hasStrokeToOutline = true;
    }
  }

  const canExpand =
    selectedObjects.length > 0 &&
    selectedObjects.some((o) => o.type !== 'image');

  return {
    hasText,
    hasSymbol,
    hasLiveEffects,
    hasPatternOrMesh,
    hasStrokeToOutline,
    hasPrimitive,
    canCreateOutlines: hasText,
    canExpand,
    canExpandAppearance: hasLiveEffects,
    primaryLabel: hasLiveEffects ? 'Expand Appearance' : 'Expand',
  };
}

/**
 * Unified Adobe Illustrator `Object -> Expand...` / `Expand Appearance`:
 * - Text -> Glyph vector outlines (`convertTextToOutlines`, plus outlined text stroke if present)
 * - Symbol -> Grouped editable shapes (`expandSymbolInstance`)
 * - Pattern Fill -> Clipped / tiled pattern objects (`expandPatternFillToObjects`)
 * - Effects, Multi-Appearance, Blend, Live Paint, Brush, Width Profile, Envelopes, Gradient Mesh,
 *   Compound Shapes, Fill+Stroke / Stroke-only, and Primitive shapes -> Vector Bezier paths (`expandAppearance`)
 */
export function expandSelectionObjects(
  objects: VectorObject[],
  selectedIds: string[],
  opts?: {
    symbols?: SymbolDefinition[];
    patterns?: PatternSwatch[];
  }
): { objects: VectorObject[]; newSelectedIds: string[]; summary: string } {
  if (selectedIds.length === 0) {
    return { objects, newSelectedIds: selectedIds, summary: '' };
  }

  const symbols = opts?.symbols ?? [];
  const patterns = opts?.patterns ?? [];
  const selSet = new Set(selectedIds);
  const stage1Selected: string[] = [];
  let changed = false;
  let outlinedTextCount = 0;
  let expandedSymbolCount = 0;
  let expandedPatternCount = 0;

  // Step 1: Expand Text -> Glyph Outlines, Symbols -> Vector Shapes, Pattern Fills -> Tiled Vector Groups
  const stage1Objects: VectorObject[] = [];
  for (const obj of objects) {
    if (!selSet.has(obj.id)) {
      stage1Objects.push(obj);
      continue;
    }

    if (obj.type === 'text') {
      const glyphs = convertTextToOutlines(obj, objects);
      if (glyphs.length > 0) {
        changed = true;
        outlinedTextCount += 1;
        for (const g of glyphs) {
          stage1Objects.push(g);
          stage1Selected.push(g.id);
        }
        continue;
      }
    }

    if (obj.type === 'symbol') {
      const sym = symbols.find((s) => s.id === obj.symbolId) ?? symbols[0];
      if (sym) {
        const expanded = expandSymbolInstance(obj, sym);
        if (expanded.length > 0) {
          changed = true;
          expandedSymbolCount += 1;
          for (const ex of expanded) {
            stage1Objects.push(ex);
            stage1Selected.push(ex.id);
          }
          continue;
        }
      }
    }

    if (obj.patternId && obj.type !== 'image' && obj.type !== 'symbol') {
      const pat = patterns.find((p) => p.id === obj.patternId);
      if (pat) {
        const patItems = expandPatternFillToObjects(obj, pat, obj.layerId);
        if (patItems.length > 0) {
          changed = true;
          expandedPatternCount += 1;
          for (const pi of patItems) {
            stage1Objects.push(pi);
            stage1Selected.push(pi.id);
          }
          if (obj.stroke && obj.strokeWidth > 0) {
            const strokeOnly = convertObjectToPath({
              ...obj,
              fill: null,
              gradient: null,
              patternId: null,
              freeformGradient: null,
            });
            stage1Objects.push(strokeOnly);
            stage1Selected.push(strokeOnly.id);
          }
          continue;
        }
      }
    }

    stage1Objects.push(obj);
    stage1Selected.push(obj.id);
  }

  // Step 2: Expand Remaining Appearances, Effects, Envelopes, Gradient Meshes, Brushes, Strokes, & Primitives
  const stage2TargetIds = stage1Objects
    .filter((o) => stage1Selected.includes(o.id) && o.type !== 'image' && o.type !== 'symbol')
    .map((o) => o.id);

  // Avoid running outline-stroke twice on already expanded glyph outlines unless glyphs actually have a stroke
  const appRes =
    stage2TargetIds.length > 0
      ? expandAppearance(stage1Objects, stage2TargetIds)
      : { objects: stage1Objects, newSelectedIds: stage1Selected };

  const finalObjects = appRes.objects;
  const finalSelectedSet = new Set([...stage1Selected, ...appRes.newSelectedIds]);
  const finalSelectedIds = finalObjects
    .filter((o) => finalSelectedSet.has(o.id))
    .map((o) => o.id);

  const stage2Changed = appRes.objects !== stage1Objects;
  if (!changed && !stage2Changed) {
    return { objects, newSelectedIds: selectedIds, summary: '' };
  }

  const parts: string[] = [];
  if (outlinedTextCount > 0) parts.push(`${outlinedTextCount} teks di-outline`);
  if (expandedSymbolCount > 0) parts.push(`${expandedSymbolCount} simbol di-expand`);
  if (expandedPatternCount > 0) parts.push(`${expandedPatternCount} pola di-expand`);
  const summary =
    parts.length > 0
      ? `Expand selesai (${parts.join(', ')}) menjadi ${finalSelectedIds.length} objek vektor.`
      : `Expand selesai menjadi ${finalSelectedIds.length} objek path vektor independen.`;

  return {
    objects: finalObjects,
    newSelectedIds: finalSelectedIds,
    summary,
  };
}

/**
 * Constrains a delta `(dx, dy)` to the nearest 45° / 90° Illustrator axis
 * when `Shift` is held during Move or Anchor dragging.
 */
export function constrainDeltaAxis45(dx: number, dy: number): { dx: number; dy: number } {
  const dist = Math.hypot(dx, dy);
  if (dist < 0.001) return { dx: 0, dy: 0 };
  const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
  return {
    dx: round2(Math.cos(angle) * dist),
    dy: round2(Math.sin(angle) * dist),
  };
}

/**
 * Adobe Illustrator Bounding Box Resize:
 * - Corner drag + Shift = true proportional scaling using dominant axis
 * - Alt = scale symmetrically from bounding box center
 * - Alt + Shift = proportional center-anchored scaling
 */
export function computeSelectionResizeBox(
  startBox: BoundingBox,
  handle: string,
  effPt: { x: number; y: number },
  opts: { shiftKey: boolean; altKey: boolean }
): BoundingBox {
  const minSize = 4;
  const oldCx = startBox.x + startBox.width / 2;
  const oldCy = startBox.y + startBox.height / 2;
  const hasE = handle.includes('e');
  const hasW = handle.includes('w');
  const hasS = handle.includes('s');
  const hasN = handle.includes('n');
  const isCorner = (hasE || hasW) && (hasN || hasS);

  if (opts.altKey) {
    let halfW = startBox.width / 2;
    let halfH = startBox.height / 2;
    if (hasE) halfW = Math.max(minSize / 2, effPt.x - oldCx);
    if (hasW) halfW = Math.max(minSize / 2, oldCx - effPt.x);
    if (hasS) halfH = Math.max(minSize / 2, effPt.y - oldCy);
    if (hasN) halfH = Math.max(minSize / 2, oldCy - effPt.y);

    if (opts.shiftKey && isCorner && startBox.width > 0 && startBox.height > 0) {
      const scale = Math.max(
        (halfW * 2) / startBox.width,
        (halfH * 2) / startBox.height
      );
      halfW = Math.max(minSize / 2, (startBox.width * scale) / 2);
      halfH = Math.max(minSize / 2, (startBox.height * scale) / 2);
    }

    return {
      x: round2(oldCx - halfW),
      y: round2(oldCy - halfH),
      width: round2(halfW * 2),
      height: round2(halfH * 2),
    };
  }

  let nx = startBox.x;
  let ny = startBox.y;
  let nw = startBox.width;
  let nh = startBox.height;

  if (hasE) nw = Math.max(minSize, effPt.x - startBox.x);
  if (hasS) nh = Math.max(minSize, effPt.y - startBox.y);
  if (hasW) {
    const right = startBox.x + startBox.width;
    nx = Math.min(right - minSize, effPt.x);
    nw = right - nx;
  }
  if (hasN) {
    const bottom = startBox.y + startBox.height;
    ny = Math.min(bottom - minSize, effPt.y);
    nh = bottom - ny;
  }

  if (opts.shiftKey && isCorner && startBox.width > 0 && startBox.height > 0) {
    const scale = Math.max(nw / startBox.width, nh / startBox.height);
    const propW = Math.max(minSize, startBox.width * scale);
    const propH = Math.max(minSize, startBox.height * scale);
    if (hasW) nx = startBox.x + startBox.width - propW;
    if (hasN) ny = startBox.y + startBox.height - propH;
    nw = propW;
    nh = propH;
  }

  return {
    x: round2(nx),
    y: round2(ny),
    width: round2(nw),
    height: round2(nh),
  };
}

/**
 * Finds the nearest segment index `[0 .. points.length - 1]` on a `VectorPath`
 * to a canvas point `pt`, allowing single-click Scissors Tool (`C`) cuts
 * on both Bezier paths and auto-converted primitive shapes.
 */
export function findNearestSegmentIndexOnPath(
  path: VectorPath,
  pt: { x: number; y: number }
): number {
  const n = path.points.length;
  if (n < 2) return 0;
  const segCount = path.closed ? n : n - 1;
  let bestIdx = 0;
  let bestDistSq = Infinity;

  for (let i = 0; i < segCount; i++) {
    const a = path.points[i];
    const b = path.points[(i + 1) % n];
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const lenSq = vx * vx + vy * vy;
    const t =
      lenSq > 1e-6
        ? Math.max(0, Math.min(1, ((pt.x - a.x) * vx + (pt.y - a.y) * vy) / lenSq))
        : 0;
    const px = a.x + t * vx;
    const py = a.y + t * vy;
    const distSq = (pt.x - px) ** 2 + (pt.y - py) ** 2;
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      bestIdx = i;
    }
  }

  return bestIdx;
}

export function clampShapeSides(sides: number): number {
  return Math.max(3, Math.min(24, Math.round(sides)));
}
