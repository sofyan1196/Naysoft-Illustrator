import { round2 } from './geometry';
import { AnchorPoint } from './types';

export interface PenDraftHistoryState {
  points: AnchorPoint[];
  undoStack: AnchorPoint[][];
  redoStack: AnchorPoint[][];
}

export function cloneAnchorPoint(pt: AnchorPoint): AnchorPoint {
  return {
    x: pt.x,
    y: pt.y,
    smooth: pt.smooth,
    handleIn: pt.handleIn ? { dx: pt.handleIn.dx, dy: pt.handleIn.dy } : undefined,
    handleOut: pt.handleOut ? { dx: pt.handleOut.dx, dy: pt.handleOut.dy } : undefined,
  };
}

export function cloneAnchorPoints(points: AnchorPoint[]): AnchorPoint[] {
  return points.map(cloneAnchorPoint);
}

export function createEmptyPenDraftState(): PenDraftHistoryState {
  return {
    points: [],
    undoStack: [],
    redoStack: [],
  };
}

export function commitPenDraftPoints(
  state: PenDraftHistoryState,
  nextPoints: AnchorPoint[]
): PenDraftHistoryState {
  return {
    points: cloneAnchorPoints(nextPoints),
    undoStack: [...state.undoStack, cloneAnchorPoints(state.points)],
    redoStack: [],
  };
}

export function undoPenDraft(state: PenDraftHistoryState): PenDraftHistoryState {
  if (state.undoStack.length === 0) return state;
  const previous = state.undoStack[state.undoStack.length - 1];
  return {
    points: cloneAnchorPoints(previous),
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack, cloneAnchorPoints(state.points)],
  };
}

export function redoPenDraft(state: PenDraftHistoryState): PenDraftHistoryState {
  if (state.redoStack.length === 0) return state;
  const restored = state.redoStack[state.redoStack.length - 1];
  return {
    points: cloneAnchorPoints(restored),
    undoStack: [...state.undoStack, cloneAnchorPoints(state.points)],
    redoStack: state.redoStack.slice(0, -1),
  };
}

export function snapAngle45(
  origin: { x: number; y: number },
  target: { x: number; y: number }
): { x: number; y: number } {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.001) return { x: round2(origin.x), y: round2(origin.y) };
  const angle = Math.atan2(dy, dx);
  const step = Math.PI / 4; // 45 degrees
  const snappedAngle = Math.round(angle / step) * step;
  return {
    x: round2(origin.x + Math.cos(snappedAngle) * dist),
    y: round2(origin.y + Math.sin(snappedAngle) * dist),
  };
}

export function applyPenDragHandles(
  anchor: AnchorPoint,
  cursor: { x: number; y: number },
  options?: {
    altKey?: boolean;
    shiftKey?: boolean;
    isClosingFirst?: boolean;
    dragThreshold?: number;
  }
): AnchorPoint {
  const threshold = options?.dragThreshold ?? 2.5;
  const effectiveCursor = options?.shiftKey ? snapAngle45(anchor, cursor) : cursor;
  const dx = round2(effectiveCursor.x - anchor.x);
  const dy = round2(effectiveCursor.y - anchor.y);

  if (Math.hypot(dx, dy) <= threshold) {
    return cloneAnchorPoint(anchor);
  }

  if (options?.isClosingFirst) {
    const breakSym = Boolean(options.altKey);
    return {
      x: anchor.x,
      y: anchor.y,
      smooth: breakSym ? false : anchor.smooth ?? true,
      handleIn: { dx: round2(-dx), dy: round2(-dy) },
      handleOut: breakSym
        ? anchor.handleOut
          ? { ...anchor.handleOut }
          : undefined
        : { dx, dy },
    };
  }

  if (options?.altKey) {
    return {
      x: anchor.x,
      y: anchor.y,
      smooth: false,
      handleIn: anchor.handleIn ? { ...anchor.handleIn } : undefined,
      handleOut: { dx, dy },
    };
  }

  return {
    x: anchor.x,
    y: anchor.y,
    smooth: true,
    handleIn: { dx: round2(-dx), dy: round2(-dy) },
    handleOut: { dx, dy },
  };
}

export function retractLastPenHandleOut(points: AnchorPoint[]): AnchorPoint[] {
  if (points.length === 0) return points;
  return points.map((pt, idx) => {
    if (idx !== points.length - 1) return cloneAnchorPoint(pt);
    return {
      x: pt.x,
      y: pt.y,
      smooth: false,
      handleIn: pt.handleIn ? { ...pt.handleIn } : undefined,
      handleOut: undefined,
    };
  });
}

export function computePenRubberBandD(
  points: AnchorPoint[],
  cursor: { x: number; y: number } | null,
  options?: {
    shiftKey?: boolean;
    closeTarget?: boolean;
  }
): string | null {
  if (points.length === 0 || !cursor) return null;
  const last = points[points.length - 1];
  const first = points[0];
  const isClosing = Boolean(options?.closeTarget && points.length >= 2);
  const rawTarget = isClosing ? { x: first.x, y: first.y } : cursor;
  const target =
    !isClosing && options?.shiftKey ? snapAngle45(last, rawTarget) : rawTarget;

  const hasOut = Boolean(last.handleOut);
  const hasCloseIn = Boolean(isClosing && first.handleIn);

  if (hasOut || hasCloseIn) {
    const c1x = round2(last.x + (last.handleOut?.dx ?? 0));
    const c1y = round2(last.y + (last.handleOut?.dy ?? 0));
    const c2x = round2(target.x + (hasCloseIn ? first.handleIn?.dx ?? 0 : 0));
    const c2y = round2(target.y + (hasCloseIn ? first.handleIn?.dy ?? 0 : 0));
    return `M ${round2(last.x)} ${round2(last.y)} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${round2(
      target.x
    )} ${round2(target.y)}`;
  }

  return `M ${round2(last.x)} ${round2(last.y)} L ${round2(target.x)} ${round2(target.y)}`;
}

export function fitCurvatureAnchors(pts: AnchorPoint[], closed: boolean): AnchorPoint[] {
  if (pts.length < 2) return pts.map(cloneAnchorPoint);
  return pts.map((pt, i) => {
    const prev = i > 0 ? pts[i - 1] : closed ? pts[pts.length - 1] : null;
    const next = i < pts.length - 1 ? pts[i + 1] : closed ? pts[0] : null;
    if (!prev && !next) return { x: pt.x, y: pt.y, smooth: true };
    const ax = prev ? prev.x : pt.x;
    const ay = prev ? prev.y : pt.y;
    const bx = next ? next.x : pt.x;
    const by = next ? next.y : pt.y;
    const tx = round2((bx - ax) * 0.22);
    const ty = round2((by - ay) * 0.22);
    return {
      x: pt.x,
      y: pt.y,
      smooth: true,
      handleIn: prev ? { dx: -tx, dy: -ty } : undefined,
      handleOut: next ? { dx: tx, dy: ty } : undefined,
    };
  });
}
