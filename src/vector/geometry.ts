import polygonClipping from 'polygon-clipping';
import type {
  AlignMode,
  AnchorPoint,
  ArrangeMode,
  Artboard,
  BoundingBox,
  OffsetJoinType,
  OffsetPathOptions,
  VectorObject,
  VectorPath,
  VectorText,
} from './types.ts';

export interface WheelViewportInput {
  deltaX: number;
  deltaY: number;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey?: boolean;
  cursorX: number;
  cursorY: number;
  zoom: number;
  pan: { x: number; y: number };
}

export function computeWheelViewportUpdate(input: WheelViewportInput): {
  zoom?: number;
  pan: { x: number; y: number };
} {
  const { deltaX, deltaY, altKey, ctrlKey, metaKey, shiftKey, cursorX, cursorY, zoom, pan } = input;
  if (altKey) {
    const primaryDelta = Math.abs(deltaY) >= Math.abs(deltaX) ? deltaY : deltaX;
    if (primaryDelta === 0) return { pan };
    const factor = primaryDelta < 0 ? 1.12 : 1 / 1.12;
    const nextZoom = Math.min(64, Math.max(0.05, +(zoom * factor).toFixed(3)));
    if (zoom > 0) {
      return {
        zoom: nextZoom,
        pan: {
          x: round2(cursorX - ((cursorX - pan.x) * nextZoom) / zoom),
          y: round2(cursorY - ((cursorY - pan.y) * nextZoom) / zoom),
        },
      };
    }
    return { zoom: nextZoom, pan };
  }

  if (ctrlKey || metaKey) {
    // Ctrl + Scroll pans horizontally (left/right), matching Adobe Illustrator Windows behavior
    const horizDelta = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY;
    return {
      pan: {
        x: round2(pan.x - horizDelta),
        y: pan.y,
      },
    };
  }

  if (shiftKey && Math.abs(deltaX) < 0.01) {
    return {
      pan: {
        x: round2(pan.x - deltaY),
        y: pan.y,
      },
    };
  }

  return {
    pan: {
      x: round2(pan.x - deltaX),
      y: round2(pan.y - deltaY),
    },
  };
}

export function uid(prefix = 'obj'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function snapVal(val: number, gridSize: number, enabled: boolean): number {
  if (!enabled || gridSize <= 0) return val;
  return Math.round(val / gridSize) * gridSize;
}

export function rgb01ToHex(r: number, g: number, b: number): string {
  const toByte = (v: number) =>
    clamp(Math.round(v * 255), 0, 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`.toUpperCase();
}

export function cmykToHex(c: number, m: number, y: number, k: number): string {
  const r = (1 - clamp(c, 0, 1)) * (1 - clamp(k, 0, 1));
  const g = (1 - clamp(m, 0, 1)) * (1 - clamp(k, 0, 1));
  const b = (1 - clamp(y, 0, 1)) * (1 - clamp(k, 0, 1));
  return rgb01ToHex(r, g, b);
}

export function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) / 255;
    const g = parseInt(clean[1] + clean[1], 16) / 255;
    const b = parseInt(clean[2] + clean[2], 16) / 255;
    return [r, g, b];
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    return [r, g, b];
  }
  return [0, 0, 0];
}

const NAMED_COLORS: Record<string, string> = {
  black: '#000000',
  white: '#FFFFFF',
  red: '#EF4444',
  green: '#22C55E',
  blue: '#3B82F6',
  yellow: '#EAB308',
  orange: '#F97316',
  purple: '#A855F7',
  pink: '#EC4899',
  cyan: '#06B6D4',
  magenta: '#D946EF',
  gray: '#6B7280',
  grey: '#6B7280',
  silver: '#D1D5DB',
  navy: '#1E3A8A',
  teal: '#14B8A6',
  maroon: '#7F1D1D',
  olive: '#65A30D',
  lime: '#84CC16',
  aqua: '#22D3EE',
};

export function normalizeColor(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === 'none' || trimmed === 'transparent' || trimmed === '') return null;
  if (trimmed.startsWith('url(')) return '#4B5563'; // gradient fallback
  if (NAMED_COLORS[trimmed]) return NAMED_COLORS[trimmed];
  if (trimmed.startsWith('#')) {
    if (trimmed.length === 4) {
      return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`.toUpperCase();
    }
    if (trimmed.length >= 7) {
      return trimmed.slice(0, 7).toUpperCase();
    }
    return trimmed.toUpperCase();
  }
  const rgbMatch = trimmed.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/);
  if (rgbMatch) {
    const r = clamp(Math.round(Number(rgbMatch[1])), 0, 255).toString(16).padStart(2, '0');
    const g = clamp(Math.round(Number(rgbMatch[2])), 0, 255).toString(16).padStart(2, '0');
    const b = clamp(Math.round(Number(rgbMatch[3])), 0, 255).toString(16).padStart(2, '0');
    return `#${r}${g}${b}`.toUpperCase();
  }
  return '#000000';
}

export function pointsToSvgPath(points: AnchorPoint[], closed: boolean): string {
  if (points.length === 0) return '';
  const parts: string[] = [`M ${round2(points[0].x)} ${round2(points[0].y)}`];

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    if (prev.handleOut || curr.handleIn) {
      const c1x = prev.x + (prev.handleOut?.dx ?? 0);
      const c1y = prev.y + (prev.handleOut?.dy ?? 0);
      const c2x = curr.x + (curr.handleIn?.dx ?? 0);
      const c2y = curr.y + (curr.handleIn?.dy ?? 0);
      parts.push(`C ${round2(c1x)} ${round2(c1y)}, ${round2(c2x)} ${round2(c2y)}, ${round2(curr.x)} ${round2(curr.y)}`);
    } else {
      parts.push(`L ${round2(curr.x)} ${round2(curr.y)}`);
    }
  }

  if (closed && points.length > 1) {
    const last = points[points.length - 1];
    const first = points[0];
    if (last.handleOut || first.handleIn) {
      const c1x = last.x + (last.handleOut?.dx ?? 0);
      const c1y = last.y + (last.handleOut?.dy ?? 0);
      const c2x = first.x + (first.handleIn?.dx ?? 0);
      const c2y = first.y + (first.handleIn?.dy ?? 0);
      parts.push(`C ${round2(c1x)} ${round2(c1y)}, ${round2(c2x)} ${round2(c2y)}, ${round2(first.x)} ${round2(first.y)}`);
    }
    parts.push('Z');
  }

  return parts.join(' ');
}

export function pathToSvgD(path: VectorPath): string {
  const outer = pointsToSvgPath(path.points, path.closed);
  if (!path.holes || path.holes.length === 0) return outer;
  const holeStrings = path.holes
    .filter((h) => h.length >= 2)
    .map((h) => pointsToSvgPath(h, true));
  return [outer, ...holeStrings].filter(Boolean).join(' ');
}

/**
 * Parses an SVG path `d` string into one or more subpath point arrays.
 * Supports M/m, L/l, H/h, V/v, C/c, S/s, Q/q, T/t, A/a, Z/z.
 */
export function svgPathToSubpaths(d: string): Array<{ points: AnchorPoint[]; closed: boolean }> {
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g);
  if (!tokens) return [];

  const subpaths: Array<{ points: AnchorPoint[]; closed: boolean }> = [];
  let current: AnchorPoint[] = [];
  let closed = false;

  let cx = 0;
  let cy = 0;
  let startX = 0;
  let startY = 0;
  let lastCmd = '';
  let lastCtrlX = 0;
  let lastCtrlY = 0;

  let i = 0;
  const isCmd = (t: string) => /^[a-zA-Z]$/.test(t);
  const nextNum = () => (i < tokens.length && !isCmd(tokens[i]) ? parseFloat(tokens[i++]) : 0);

  const flushSubpath = () => {
    if (current.length > 0) {
      // Remove duplicate closing vertex if coincident with start
      if (closed && current.length > 1) {
        const first = current[0];
        const last = current[current.length - 1];
        if (Math.hypot(last.x - first.x, last.y - first.y) < 0.01) {
          if (last.handleIn) {
            first.handleIn = last.handleIn;
          }
          current.pop();
        }
      }
      subpaths.push({ points: current, closed });
    }
    current = [];
    closed = false;
  };

  while (i < tokens.length) {
    let cmd = tokens[i];
    if (isCmd(cmd)) {
      i++;
    } else {
      cmd = lastCmd === 'M' ? 'L' : lastCmd === 'm' ? 'l' : lastCmd;
    }

    const rel = cmd === cmd.toLowerCase();
    const upper = cmd.toUpperCase();

    switch (upper) {
      case 'M': {
        flushSubpath();
        const x = nextNum() + (rel ? cx : 0);
        const y = nextNum() + (rel ? cy : 0);
        cx = x;
        cy = y;
        startX = x;
        startY = y;
        current.push({ x, y });
        lastCmd = cmd;
        while (i < tokens.length && !isCmd(tokens[i])) {
          const lx = nextNum() + (rel ? cx : 0);
          const ly = nextNum() + (rel ? cy : 0);
          cx = lx;
          cy = ly;
          current.push({ x: lx, y: ly });
          lastCmd = rel ? 'l' : 'L';
        }
        break;
      }
      case 'L': {
        while (i < tokens.length && !isCmd(tokens[i])) {
          const x = nextNum() + (rel ? cx : 0);
          const y = nextNum() + (rel ? cy : 0);
          cx = x;
          cy = y;
          current.push({ x, y });
        }
        lastCmd = cmd;
        break;
      }
      case 'H': {
        while (i < tokens.length && !isCmd(tokens[i])) {
          const x = nextNum() + (rel ? cx : 0);
          cx = x;
          current.push({ x, y: cy });
        }
        lastCmd = cmd;
        break;
      }
      case 'V': {
        while (i < tokens.length && !isCmd(tokens[i])) {
          const y = nextNum() + (rel ? cy : 0);
          cy = y;
          current.push({ x: cx, y });
        }
        lastCmd = cmd;
        break;
      }
      case 'C': {
        while (i < tokens.length && !isCmd(tokens[i])) {
          const x1 = nextNum() + (rel ? cx : 0);
          const y1 = nextNum() + (rel ? cy : 0);
          const x2 = nextNum() + (rel ? cx : 0);
          const y2 = nextNum() + (rel ? cy : 0);
          const x = nextNum() + (rel ? cx : 0);
          const y = nextNum() + (rel ? cy : 0);
          if (current.length > 0) {
            const prev = current[current.length - 1];
            prev.handleOut = { dx: x1 - prev.x, dy: y1 - prev.y };
          }
          current.push({
            x,
            y,
            handleIn: { dx: x2 - x, dy: y2 - y },
            smooth: true,
          });
          lastCtrlX = x2;
          lastCtrlY = y2;
          cx = x;
          cy = y;
        }
        lastCmd = cmd;
        break;
      }
      case 'S': {
        while (i < tokens.length && !isCmd(tokens[i])) {
          const x1 =
            lastCmd.toUpperCase() === 'C' || lastCmd.toUpperCase() === 'S'
              ? 2 * cx - lastCtrlX
              : cx;
          const y1 =
            lastCmd.toUpperCase() === 'C' || lastCmd.toUpperCase() === 'S'
              ? 2 * cy - lastCtrlY
              : cy;
          const x2 = nextNum() + (rel ? cx : 0);
          const y2 = nextNum() + (rel ? cy : 0);
          const x = nextNum() + (rel ? cx : 0);
          const y = nextNum() + (rel ? cy : 0);
          if (current.length > 0) {
            const prev = current[current.length - 1];
            prev.handleOut = { dx: x1 - prev.x, dy: y1 - prev.y };
          }
          current.push({
            x,
            y,
            handleIn: { dx: x2 - x, dy: y2 - y },
            smooth: true,
          });
          lastCtrlX = x2;
          lastCtrlY = y2;
          cx = x;
          cy = y;
          lastCmd = cmd;
        }
        break;
      }
      case 'Q': {
        while (i < tokens.length && !isCmd(tokens[i])) {
          const qx = nextNum() + (rel ? cx : 0);
          const qy = nextNum() + (rel ? cy : 0);
          const x = nextNum() + (rel ? cx : 0);
          const y = nextNum() + (rel ? cy : 0);
          // Degree-elevate quadratic to cubic Bezier
          const c1x = cx + (2 / 3) * (qx - cx);
          const c1y = cy + (2 / 3) * (qy - cy);
          const c2x = x + (2 / 3) * (qx - x);
          const c2y = y + (2 / 3) * (qy - y);
          if (current.length > 0) {
            const prev = current[current.length - 1];
            prev.handleOut = { dx: c1x - prev.x, dy: c1y - prev.y };
          }
          current.push({
            x,
            y,
            handleIn: { dx: c2x - x, dy: c2y - y },
            smooth: true,
          });
          lastCtrlX = qx;
          lastCtrlY = qy;
          cx = x;
          cy = y;
        }
        lastCmd = cmd;
        break;
      }
      case 'T': {
        while (i < tokens.length && !isCmd(tokens[i])) {
          const qx =
            lastCmd.toUpperCase() === 'Q' || lastCmd.toUpperCase() === 'T'
              ? 2 * cx - lastCtrlX
              : cx;
          const qy =
            lastCmd.toUpperCase() === 'Q' || lastCmd.toUpperCase() === 'T'
              ? 2 * cy - lastCtrlY
              : cy;
          const x = nextNum() + (rel ? cx : 0);
          const y = nextNum() + (rel ? cy : 0);
          const c1x = cx + (2 / 3) * (qx - cx);
          const c1y = cy + (2 / 3) * (qy - cy);
          const c2x = x + (2 / 3) * (qx - x);
          const c2y = y + (2 / 3) * (qy - y);
          if (current.length > 0) {
            const prev = current[current.length - 1];
            prev.handleOut = { dx: c1x - prev.x, dy: c1y - prev.y };
          }
          current.push({
            x,
            y,
            handleIn: { dx: c2x - x, dy: c2y - y },
            smooth: true,
          });
          lastCtrlX = qx;
          lastCtrlY = qy;
          cx = x;
          cy = y;
          lastCmd = cmd;
        }
        break;
      }
      case 'A': {
        // Approximate elliptical arc as smooth bezier/line segments
        while (i < tokens.length && !isCmd(tokens[i])) {
          const rx = Math.abs(nextNum());
          const ry = Math.abs(nextNum());
          const rot = (nextNum() * Math.PI) / 180;
          const largeArc = nextNum() !== 0;
          const sweep = nextNum() !== 0;
          const x = nextNum() + (rel ? cx : 0);
          const y = nextNum() + (rel ? cy : 0);

          if (rx === 0 || ry === 0) {
            current.push({ x, y });
          } else {
            const segments = approximateArcToCubic(cx, cy, rx, ry, rot, largeArc, sweep, x, y);
            for (const seg of segments) {
              if (current.length > 0) {
                const prev = current[current.length - 1];
                prev.handleOut = { dx: seg.c1x - prev.x, dy: seg.c1y - prev.y };
              }
              current.push({
                x: seg.x,
                y: seg.y,
                handleIn: { dx: seg.c2x - seg.x, dy: seg.c2y - seg.y },
                smooth: true,
              });
            }
          }
          cx = x;
          cy = y;
        }
        lastCmd = cmd;
        break;
      }
      case 'Z': {
        closed = true;
        cx = startX;
        cy = startY;
        lastCmd = cmd;
        break;
      }
      default: {
        // Skip unknown tokens safely
        i++;
        break;
      }
    }
  }

  flushSubpath();
  return subpaths;
}

function approximateArcToCubic(
  x1: number,
  y1: number,
  rxIn: number,
  ryIn: number,
  phi: number,
  fA: boolean,
  fS: boolean,
  x2: number,
  y2: number
) {
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);
  const dx2 = (x1 - x2) / 2;
  const dy2 = (y1 - y2) / 2;
  const x1p = cosPhi * dx2 + sinPhi * dy2;
  const y1p = -sinPhi * dx2 + cosPhi * dy2;

  let rx = rxIn;
  let ry = ryIn;
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lambda > 1) {
    const s = Math.sqrt(lambda);
    rx *= s;
    ry *= s;
  }

  const rx2 = rx * rx;
  const ry2 = ry * ry;
  const num = Math.max(0, rx2 * ry2 - rx2 * y1p * y1p - ry2 * x1p * x1p);
  const den = rx2 * y1p * y1p + ry2 * x1p * x1p || 1;
  const factor = (fA === fS ? -1 : 1) * Math.sqrt(num / den);
  const cxp = factor * ((rx * y1p) / ry);
  const cyp = factor * (-(ry * x1p) / rx);

  const cx = cosPhi * cxp - sinPhi * cyp + (x1 + x2) / 2;
  const cy = sinPhi * cxp + cosPhi * cyp + (y1 + y2) / 2;

  const angle = (ux: number, uy: number, vx: number, vy: number) => {
    const dot = ux * vx + uy * vy;
    const len = Math.sqrt((ux * ux + uy * uy) * (vx * vx + vy * vy)) || 1;
    const sign = ux * vy - uy * vx < 0 ? -1 : 1;
    return sign * Math.acos(clamp(dot / len, -1, 1));
  };

  const theta1 = angle(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dTheta = angle(
    (x1p - cxp) / rx,
    (y1p - cyp) / ry,
    (-x1p - cxp) / rx,
    (-y1p - cyp) / ry
  );
  if (!fS && dTheta > 0) dTheta -= Math.PI * 2;
  if (fS && dTheta < 0) dTheta += Math.PI * 2;

  const segCount = Math.max(1, Math.ceil(Math.abs(dTheta) / (Math.PI / 2)));
  const delta = dTheta / segCount;
  const t = (4 / 3) * Math.tan(delta / 4);

  const out: Array<{ c1x: number; c1y: number; c2x: number; c2y: number; x: number; y: number }> = [];
  for (let s = 0; s < segCount; s++) {
    const a1 = theta1 + s * delta;
    const a2 = a1 + delta;
    const cos1 = Math.cos(a1);
    const sin1 = Math.sin(a1);
    const cos2 = Math.cos(a2);
    const sin2 = Math.sin(a2);

    const p1x = cos1 - t * sin1;
    const p1y = sin1 + t * cos1;
    const p2x = cos2 + t * sin2;
    const p2y = sin2 - t * cos2;

    const mapPt = (px: number, py: number) => ({
      x: cx + cosPhi * rx * px - sinPhi * ry * py,
      y: cy + sinPhi * rx * px + cosPhi * ry * py,
    });

    const c1 = mapPt(p1x, p1y);
    const c2 = mapPt(p2x, p2y);
    const end = mapPt(cos2, sin2);
    out.push({ c1x: c1.x, c1y: c1.y, c2x: c2.x, c2y: c2.y, x: end.x, y: end.y });
  }
  return out;
}

export function getPolygonVertices(
  cx: number,
  cy: number,
  radius: number,
  sides: number,
  isStar: boolean,
  innerRadius?: number
): AnchorPoint[] {
  const pts: AnchorPoint[] = [];
  const count = isStar ? sides * 2 : sides;
  const rInner = innerRadius ?? radius * 0.45;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
    const r = isStar && i % 2 === 1 ? rInner : radius;
    pts.push({
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    });
  }
  return pts;
}

export function convertObjectToPath(obj: VectorObject): VectorPath {
  const base = {
    id: obj.id,
    name: obj.name,
    fill: obj.fill,
    gradient: obj.gradient ?? null,
    freeformGradient: obj.freeformGradient ?? null,
    patternId: obj.patternId ?? null,
    stroke: obj.stroke,
    strokeGradient: obj.strokeGradient ?? null,
    strokeWidth: obj.strokeWidth,
    strokeDash: obj.strokeDash,
    strokeCap: obj.strokeCap,
    strokeJoin: obj.strokeJoin,
    strokeAlign: obj.strokeAlign,
    arrowStart: obj.arrowStart,
    arrowEnd: obj.arrowEnd,
    arrowScale: obj.arrowScale,
    appearance: obj.appearance ?? null,
    blendMode: obj.blendMode,
    blendMeta: obj.blendMeta ?? null,
    effects: obj.effects,
    opacity: obj.opacity,
    rotation: obj.rotation,
    visible: obj.visible,
    locked: obj.locked,
    layerId: obj.layerId,
    groupId: obj.groupId,
    clipGroupId: obj.clipGroupId,
    isClipMask: obj.isClipMask,
    type: 'path' as const,
  };

  if (obj.type === 'path') return obj;
  if (obj.type === 'rect') {
    const { x, y, width, height, rx } = obj;
    const r = Math.min(Math.max(0, rx), width / 2, height / 2);
    if (r > 0.5) {
      const k = 0.5522847498 * r;
      return {
        ...base,
        closed: true,
        points: [
          { x: x + r, y, handleIn: { dx: -k, dy: 0 }, smooth: true },
          { x: x + width - r, y, handleOut: { dx: k, dy: 0 }, smooth: true },
          { x: x + width, y: y + r, handleIn: { dx: 0, dy: -k }, smooth: true },
          { x: x + width, y: y + height - r, handleOut: { dx: 0, dy: k }, smooth: true },
          { x: x + width - r, y: y + height, handleIn: { dx: k, dy: 0 }, smooth: true },
          { x: x + r, y: y + height, handleOut: { dx: -k, dy: 0 }, smooth: true },
          { x, y: y + height - r, handleIn: { dx: 0, dy: k }, smooth: true },
          { x, y: y + r, handleOut: { dx: 0, dy: -k }, smooth: true },
        ],
      };
    }
    return {
      ...base,
      closed: true,
      points: [
        { x, y },
        { x: x + width, y },
        { x: x + width, y: y + height },
        { x, y: y + height },
      ],
    };
  }
  if (obj.type === 'ellipse') {
    const { cx, cy, rx, ry } = obj;
    const k = 0.5522847498;
    const kx = rx * k;
    const ky = ry * k;
    return {
      ...base,
      closed: true,
      points: [
        { x: cx, y: cy - ry, handleIn: { dx: -kx, dy: 0 }, handleOut: { dx: kx, dy: 0 }, smooth: true },
        { x: cx + rx, y: cy, handleIn: { dx: 0, dy: -ky }, handleOut: { dx: 0, dy: ky }, smooth: true },
        { x: cx, y: cy + ry, handleIn: { dx: kx, dy: 0 }, handleOut: { dx: -kx, dy: 0 }, smooth: true },
        { x: cx - rx, y: cy, handleIn: { dx: 0, dy: ky }, handleOut: { dx: 0, dy: -ky }, smooth: true },
      ],
    };
  }
  if (obj.type === 'polygon') {
    return {
      ...base,
      closed: true,
      points: getPolygonVertices(obj.cx, obj.cy, obj.radius, obj.sides, obj.isStar, obj.innerRadius),
    };
  }
  if (obj.type === 'image' || obj.type === 'symbol') {
    const { x, y, width, height } = obj;
    return {
      ...base,
      closed: true,
      points: [
        { x, y },
        { x: x + width, y },
        { x: x + width, y: y + height },
        { x, y: y + height },
      ],
    };
  }
  // text fallback bounding box path
  const approxW = obj.text.length * obj.fontSize * 0.55;
  const approxH = obj.fontSize;
  return {
    ...base,
    closed: true,
    points: [
      { x: obj.x, y: obj.y - approxH },
      { x: obj.x + approxW, y: obj.y - approxH },
      { x: obj.x + approxW, y: obj.y },
      { x: obj.x, y: obj.y },
    ],
  };
}

let registeredTextWidthMeasurer: ((line: string, obj: VectorText) => number) | null = null;

export function setTextWidthMeasurer(
  fn: ((line: string, obj: VectorText) => number) | null
): void {
  registeredTextWidthMeasurer = fn;
}

export function getObjectBounds(obj: VectorObject): BoundingBox {
  if (obj.type === 'rect' || obj.type === 'image' || obj.type === 'symbol') {
    return { x: obj.x, y: obj.y, width: obj.width, height: obj.height };
  }
  if (obj.type === 'ellipse') {
    return {
      x: obj.cx - obj.rx,
      y: obj.cy - obj.ry,
      width: obj.rx * 2,
      height: obj.ry * 2,
    };
  }
  if (obj.type === 'polygon') {
    const pts = getPolygonVertices(obj.cx, obj.cy, obj.radius, obj.sides, obj.isStar, obj.innerRadius);
    return getPointsBounds(pts);
  }
  if (obj.type === 'text') {
    if (obj.typeMode === 'area') {
      return {
        x: obj.x,
        y: obj.y,
        width: Math.max(40, obj.boxWidth ?? 240),
        height: Math.max(30, obj.boxHeight ?? 120),
      };
    }
    if (obj.typeMode === 'onPath' && obj.pathPoints && obj.pathPoints.length >= 2) {
      const pb = getPointsBounds(obj.pathPoints);
      const pad = obj.fontSize * 0.65;
      return {
        x: round2(pb.x - pad),
        y: round2(pb.y - pad),
        width: round2(pb.width + pad * 2),
        height: round2(pb.height + pad * 2),
      };
    }
    const sx = Math.max(0.25, (obj.scaleX ?? 100) / 100);
    const sy = Math.max(0.25, (obj.scaleY ?? 100) / 100);
    if (obj.verticalText) {
      const chars = Math.max(1, obj.text.replace(/\n/g, '').length);
      const w = Math.max(20, obj.fontSize * sx * 1.15);
      const h = Math.max(obj.fontSize, chars * obj.fontSize * (obj.lineHeight ?? 1.2) * sy);
      return { x: obj.x, y: obj.y - obj.fontSize * 0.9, width: round2(w), height: round2(h) };
    }
    const lines = obj.text.split('\n');
    let measuredMaxW = 0;
    if (registeredTextWidthMeasurer) {
      for (const ln of lines) {
        measuredMaxW = Math.max(measuredMaxW, registeredTextWidthMeasurer(ln, obj));
      }
    }
    const maxChars = Math.max(1, ...lines.map((l) => l.length));
    const w = Math.max(12, measuredMaxW > 0 ? measuredMaxW : maxChars * obj.fontSize * 0.56 * sx);
    const lh = obj.fontSize * (obj.lineHeight ?? 1.25) * sy;
    const h = Math.max(obj.fontSize * 1.15 * sy, obj.fontSize * 1.15 * sy + (lines.length - 1) * lh);
    let bx = obj.x;
    if (obj.textAlign === 'center') bx = obj.x - w / 2;
    else if (obj.textAlign === 'right') bx = obj.x - w;
    return { x: round2(bx), y: round2(obj.y - obj.fontSize * 0.9 * sy), width: round2(w), height: round2(h) };
  }
  return getPointsBounds(obj.points);
}

export function getPointsBounds(points: AnchorPoint[]): BoundingBox {
  if (points.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const pt of points) {
    minX = Math.min(minX, pt.x);
    minY = Math.min(minY, pt.y);
    maxX = Math.max(maxX, pt.x);
    maxY = Math.max(maxY, pt.y);
    if (pt.handleIn) {
      minX = Math.min(minX, pt.x + pt.handleIn.dx);
      minY = Math.min(minY, pt.y + pt.handleIn.dy);
      maxX = Math.max(maxX, pt.x + pt.handleIn.dx);
      maxY = Math.max(maxY, pt.y + pt.handleIn.dy);
    }
    if (pt.handleOut) {
      minX = Math.min(minX, pt.x + pt.handleOut.dx);
      minY = Math.min(minY, pt.y + pt.handleOut.dy);
      maxX = Math.max(maxX, pt.x + pt.handleOut.dx);
      maxY = Math.max(maxY, pt.y + pt.handleOut.dy);
    }
  }
  return {
    x: minX,
    y: minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  };
}

export function getMultiBounds(objects: VectorObject[]): BoundingBox | null {
  if (objects.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const o of objects) {
    const b = getObjectBounds(o);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

function transformExtrasByAffine(
  obj: VectorObject,
  mapPt: (x: number, y: number) => { x: number; y: number }
): Pick<VectorObject, 'gradientMesh' | 'envelope'> {
  let gradientMesh = obj.gradientMesh ?? null;
  if (gradientMesh) {
    gradientMesh = {
      ...gradientMesh,
      nodes: gradientMesh.nodes.map((n) => {
        const mp = mapPt(n.x, n.y);
        return { ...n, x: round2(mp.x), y: round2(mp.y) };
      }),
    };
  }
  let envelope = obj.envelope ?? null;
  if (envelope) {
    envelope = {
      ...envelope,
      controlPoints: envelope.controlPoints.map((p) => {
        const mp = mapPt(p.x, p.y);
        return { x: round2(mp.x), y: round2(mp.y) };
      }),
      sourceBounds: envelope.sourceBounds
        ? (() => {
            const p0 = mapPt(envelope.sourceBounds!.x, envelope.sourceBounds!.y);
            const p1 = mapPt(
              envelope.sourceBounds!.x + envelope.sourceBounds!.width,
              envelope.sourceBounds!.y + envelope.sourceBounds!.height
            );
            return {
              x: round2(Math.min(p0.x, p1.x)),
              y: round2(Math.min(p0.y, p1.y)),
              width: round2(Math.abs(p1.x - p0.x)),
              height: round2(Math.abs(p1.y - p0.y)),
            };
          })()
        : undefined,
      sourceObject: envelope.sourceObject
        ? {
            ...envelope.sourceObject,
            ...(envelope.sourceObject.type === 'path'
              ? {
                  points: envelope.sourceObject.points.map((pt) => {
                    const mp = mapPt(pt.x, pt.y);
                    return { ...pt, x: round2(mp.x), y: round2(mp.y) };
                  }),
                }
              : {}),
          }
        : undefined,
    };
  }
  return { gradientMesh, envelope };
}

export function translateObject(obj: VectorObject, dx: number, dy: number): VectorObject {
  const extras = transformExtrasByAffine(obj, (x, y) => ({ x: x + dx, y: y + dy }));
  const compoundShape = obj.compoundShape
    ? {
        ...obj.compoundShape,
        sources: obj.compoundShape.sources.map((s) => translateObject(s, dx, dy)),
      }
    : obj.compoundShape;
  if (obj.type === 'rect' || obj.type === 'image' || obj.type === 'symbol') {
    return { ...obj, ...extras, compoundShape, x: obj.x + dx, y: obj.y + dy };
  }
  if (obj.type === 'ellipse') {
    return { ...obj, ...extras, compoundShape, cx: obj.cx + dx, cy: obj.cy + dy };
  }
  if (obj.type === 'polygon') {
    return { ...obj, ...extras, compoundShape, cx: obj.cx + dx, cy: obj.cy + dy };
  }
  if (obj.type === 'text') {
    return {
      ...obj,
      x: obj.x + dx,
      y: obj.y + dy,
      pathPoints: obj.pathPoints?.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })),
    };
  }
  return {
    ...obj,
    ...extras,
    compoundShape,
    points: obj.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })),
    holes: obj.holes?.map((ring) => ring.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy }))),
  };
}

/**
 * Returns the axis-aligned bounding box of an object taking its rotation into account.
 */
export function getRotatedObjectAABB(obj: VectorObject): BoundingBox {
  const b = getObjectBounds(obj);
  const rot = obj.rotation ?? 0;
  if (!rot || Math.abs(rot % 360) < 1e-4) return b;
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  const rad = (rot * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const corners = [
    { x: b.x, y: b.y },
    { x: b.x + b.width, y: b.y },
    { x: b.x + b.width, y: b.y + b.height },
    { x: b.x, y: b.y + b.height },
  ];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const c of corners) {
    const dx = c.x - cx;
    const dy = c.y - cy;
    const rx = cx + dx * cos - dy * sin;
    const ry = cy + dx * sin + dy * cos;
    minX = Math.min(minX, rx);
    minY = Math.min(minY, ry);
    maxX = Math.max(maxX, rx);
    maxY = Math.max(maxY, ry);
  }
  return {
    x: round2(minX),
    y: round2(minY),
    width: round2(Math.max(1, maxX - minX)),
    height: round2(Math.max(1, maxY - minY)),
  };
}

/**
 * Rotates a single VectorObject around an arbitrary pivot point (Adobe Illustrator style):
 * orbits the object's center around (pivotX, pivotY) and updates obj.rotation.
 */
export function rotateObjectAroundPivot(
  obj: VectorObject,
  deltaDeg: number,
  pivotX: number,
  pivotY: number
): VectorObject {
  const b = getObjectBounds(obj);
  const ocx = b.x + b.width / 2;
  const ocy = b.y + b.height / 2;
  const rad = (deltaDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const relX = ocx - pivotX;
  const relY = ocy - pivotY;
  const ncx = pivotX + relX * cos - relY * sin;
  const ncy = pivotY + relX * sin + relY * cos;
  const dx = ncx - ocx;
  const dy = ncy - ocy;
  const moved = Math.abs(dx) > 1e-6 || Math.abs(dy) > 1e-6 ? translateObject(obj, dx, dy) : obj;
  const nextRot = round2((((moved.rotation ?? 0) + deltaDeg) % 360 + 360) % 360);
  return {
    ...moved,
    rotation: nextRot,
  };
}

export function rotateObjectsAroundPivot(
  objects: VectorObject[],
  targetIds: string[],
  deltaDeg: number,
  pivot: { x: number; y: number },
  isLockedFn?: (obj: VectorObject) => boolean
): VectorObject[] {
  const idSet = new Set(targetIds);
  return objects.map((o) => {
    if (!idSet.has(o.id) || (isLockedFn && isLockedFn(o))) return o;
    return rotateObjectAroundPivot(o, deltaDeg, pivot.x, pivot.y);
  });
}

export function scaleObjectToBounds(obj: VectorObject, newBox: BoundingBox): VectorObject {
  const oldBox = getObjectBounds(obj);
  const sx = oldBox.width > 0.001 ? newBox.width / oldBox.width : 1;
  const sy = oldBox.height > 0.001 ? newBox.height / oldBox.height : 1;
  const extras = transformExtrasByAffine(obj, (x, y) => ({
    x: newBox.x + (x - oldBox.x) * sx,
    y: newBox.y + (y - oldBox.y) * sy,
  }));

  if (obj.type === 'rect' || obj.type === 'image' || obj.type === 'symbol') {
    return {
      ...obj,
      ...extras,
      x: newBox.x,
      y: newBox.y,
      width: Math.max(4, newBox.width),
      height: Math.max(4, newBox.height),
    };
  }
  if (obj.type === 'ellipse') {
    return {
      ...obj,
      ...extras,
      cx: newBox.x + newBox.width / 2,
      cy: newBox.y + newBox.height / 2,
      rx: Math.max(1, newBox.width / 2),
      ry: Math.max(1, newBox.height / 2),
    };
  }
  if (obj.type === 'polygon') {
    const avgScale = (sx + sy) / 2;
    return {
      ...obj,
      ...extras,
      cx: newBox.x + newBox.width / 2,
      cy: newBox.y + newBox.height / 2,
      radius: Math.max(4, obj.radius * avgScale),
      innerRadius: obj.innerRadius ? Math.max(2, obj.innerRadius * avgScale) : undefined,
    };
  }
  if (obj.type === 'text') {
    if (obj.typeMode === 'area') {
      return {
        ...obj,
        x: round2(newBox.x),
        y: round2(newBox.y),
        boxWidth: Math.max(40, round2(newBox.width)),
        boxHeight: Math.max(30, round2(newBox.height)),
      };
    }
    if (obj.typeMode === 'onPath' && obj.pathPoints && obj.pathPoints.length >= 2) {
      const pb = getPointsBounds(obj.pathPoints);
      const pad = obj.fontSize * 0.65;
      const targetPb = {
        x: newBox.x + pad,
        y: newBox.y + pad,
        width: Math.max(8, newBox.width - pad * 2),
        height: Math.max(8, newBox.height - pad * 2),
      };
      const psx = pb.width > 0.001 ? targetPb.width / pb.width : 1;
      const psy = pb.height > 0.001 ? targetPb.height / pb.height : 1;
      const scaledPts = obj.pathPoints.map((p) => ({
        ...p,
        x: round2(targetPb.x + (p.x - pb.x) * psx),
        y: round2(targetPb.y + (p.y - pb.y) * psy),
        handleIn: p.handleIn ? { dx: round2(p.handleIn.dx * psx), dy: round2(p.handleIn.dy * psy) } : undefined,
        handleOut: p.handleOut ? { dx: round2(p.handleOut.dx * psx), dy: round2(p.handleOut.dy * psy) } : undefined,
      }));
      return {
        ...obj,
        x: scaledPts[0].x,
        y: scaledPts[0].y,
        pathPoints: scaledPts,
      };
    }
    const oldHeight = Math.max(1, oldBox.height);
    const oldWidth = Math.max(1, oldBox.width);
    const newFontSize = Math.max(8, round2(obj.fontSize * sy));
    let nextX = newBox.x;
    if (obj.textAlign === 'center') nextX = newBox.x + newBox.width / 2;
    else if (obj.textAlign === 'right') nextX = newBox.x + newBox.width;
    const baselineOffsetRatio = clamp((obj.y - oldBox.y) / oldHeight, 0.35, 1.15);
    const curScaleX = obj.scaleX ?? 100;
    const stretchRatio = oldWidth > 1 && Math.abs(sx / sy - 1) > 0.02 ? sx / sy : 1;
    const nextScaleX =
      stretchRatio !== 1 ? clamp(round2(curScaleX * stretchRatio), 25, 400) : curScaleX;
    return {
      ...obj,
      x: round2(nextX),
      y: round2(newBox.y + newBox.height * baselineOffsetRatio),
      fontSize: newFontSize,
      scaleX: nextScaleX,
    };
  }
  return {
    ...obj,
    ...extras,
    points: obj.points.map((p) => ({
      ...p,
      x: newBox.x + (p.x - oldBox.x) * sx,
      y: newBox.y + (p.y - oldBox.y) * sy,
      handleIn: p.handleIn ? { dx: p.handleIn.dx * sx, dy: p.handleIn.dy * sy } : undefined,
      handleOut: p.handleOut ? { dx: p.handleOut.dx * sx, dy: p.handleOut.dy * sy } : undefined,
    })),
    holes: obj.holes?.map((ring) =>
      ring.map((p) => ({
        ...p,
        x: newBox.x + (p.x - oldBox.x) * sx,
        y: newBox.y + (p.y - oldBox.y) * sy,
        handleIn: p.handleIn ? { dx: p.handleIn.dx * sx, dy: p.handleIn.dy * sy } : undefined,
        handleOut: p.handleOut ? { dx: p.handleOut.dx * sx, dy: p.handleOut.dy * sy } : undefined,
      }))
    ),
  };
}

export function alignObjects(
  objects: VectorObject[],
  selectedIds: string[],
  mode: AlignMode,
  artboard: Artboard,
  referenceBox?: BoundingBox
): VectorObject[] {
  if (selectedIds.length === 0) return objects;
  const selected = objects.filter((o) => selectedIds.includes(o.id));
  if (selected.length === 0) return objects;

  const targetBox: BoundingBox =
    referenceBox ??
    (selected.length === 1
      ? { x: 0, y: 0, width: artboard.width, height: artboard.height }
      : (getMultiBounds(selected) ?? { x: 0, y: 0, width: artboard.width, height: artboard.height }));

  return objects.map((obj) => {
    if (!selectedIds.includes(obj.id)) return obj;
    const b = getObjectBounds(obj);
    let dx = 0;
    let dy = 0;
    switch (mode) {
      case 'left':
        dx = targetBox.x - b.x;
        break;
      case 'center':
        dx = targetBox.x + targetBox.width / 2 - (b.x + b.width / 2);
        break;
      case 'right':
        dx = targetBox.x + targetBox.width - (b.x + b.width);
        break;
      case 'top':
        dy = targetBox.y - b.y;
        break;
      case 'middle':
        dy = targetBox.y + targetBox.height / 2 - (b.y + b.height / 2);
        break;
      case 'bottom':
        dy = targetBox.y + targetBox.height - (b.y + b.height);
        break;
    }
    return translateObject(obj, dx, dy);
  });
}

export function flipObjects(
  objects: VectorObject[],
  selectedIds: string[],
  axis: 'horizontal' | 'vertical'
): VectorObject[] {
  const selected = objects.filter((o) => selectedIds.includes(o.id));
  const box = getMultiBounds(selected);
  if (!box) return objects;

  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;

  return objects.map((obj) => {
    if (!selectedIds.includes(obj.id)) return obj;
    const mirrorX = (x: number) => round2(2 * cx - x);
    const mirrorY = (y: number) => round2(2 * cy - y);
    const extras = transformExtrasByAffine(obj, (x, y) => ({
      x: axis === 'horizontal' ? mirrorX(x) : x,
      y: axis === 'vertical' ? mirrorY(y) : y,
    }));

    if (obj.type === 'path') {
      const flipPts = (pts: AnchorPoint[]) =>
        pts.map((p) => ({
          ...p,
          x: axis === 'horizontal' ? mirrorX(p.x) : p.x,
          y: axis === 'vertical' ? mirrorY(p.y) : p.y,
          handleIn: p.handleIn
            ? {
                dx: axis === 'horizontal' ? round2(-p.handleIn.dx) : p.handleIn.dx,
                dy: axis === 'vertical' ? round2(-p.handleIn.dy) : p.handleIn.dy,
              }
            : undefined,
          handleOut: p.handleOut
            ? {
                dx: axis === 'horizontal' ? round2(-p.handleOut.dx) : p.handleOut.dx,
                dy: axis === 'vertical' ? round2(-p.handleOut.dy) : p.handleOut.dy,
              }
            : undefined,
        }));
      return {
        ...obj,
        ...extras,
        rotation: obj.rotation ? round2(-obj.rotation) : 0,
        points: flipPts(obj.points),
        holes: obj.holes?.map(flipPts),
      };
    }

    if (obj.type === 'text' && obj.typeMode === 'onPath' && obj.pathPoints) {
      const flippedPts = obj.pathPoints.map((p) => ({
        ...p,
        x: axis === 'horizontal' ? mirrorX(p.x) : p.x,
        y: axis === 'vertical' ? mirrorY(p.y) : p.y,
        handleIn: p.handleIn
          ? {
              dx: axis === 'horizontal' ? round2(-p.handleIn.dx) : p.handleIn.dx,
              dy: axis === 'vertical' ? round2(-p.handleIn.dy) : p.handleIn.dy,
            }
          : undefined,
        handleOut: p.handleOut
          ? {
              dx: axis === 'horizontal' ? round2(-p.handleOut.dx) : p.handleOut.dx,
              dy: axis === 'vertical' ? round2(-p.handleOut.dy) : p.handleOut.dy,
            }
          : undefined,
      }));
      return {
        ...obj,
        x: flippedPts[0]?.x ?? obj.x,
        y: flippedPts[0]?.y ?? obj.y,
        pathPoints: flippedPts,
        pathFlip: !obj.pathFlip,
      };
    }

    const ob = getObjectBounds(obj);
    const ox = ob.x + ob.width / 2;
    const oy = ob.y + ob.height / 2;
    const dx = axis === 'horizontal' ? mirrorX(ox) - ox : 0;
    const dy = axis === 'vertical' ? mirrorY(oy) - oy : 0;
    const moved = translateObject(obj, dx, dy);
    return {
      ...moved,
      ...extras,
      rotation: moved.rotation ? round2((360 - moved.rotation) % 360) : 0,
    };
  });
}

export function toggleAnchorSmooth(path: VectorPath, pointIdx: number): VectorPath {
  const pts = path.points;
  const target = pts[pointIdx];
  if (!target) return path;

  const hasHandles = Boolean(target.handleIn || target.handleOut);
  if (hasHandles) {
    return {
      ...path,
      points: pts.map((p, idx) =>
        idx === pointIdx ? { x: p.x, y: p.y, smooth: false } : p
      ),
    };
  }

  const prev = pts[(pointIdx - 1 + pts.length) % pts.length];
  const next = pts[(pointIdx + 1) % pts.length];
  const tx = round2((next.x - prev.x) * 0.22);
  const ty = round2((next.y - prev.y) * 0.22);
  return {
    ...path,
    points: pts.map((p, idx) =>
      idx === pointIdx
        ? {
            ...p,
            smooth: true,
            handleIn: idx > 0 || path.closed ? { dx: -tx, dy: -ty } : undefined,
            handleOut: idx < pts.length - 1 || path.closed ? { dx: tx, dy: ty } : undefined,
          }
        : p
    ),
  };
}

export function deleteAnchorPoint(path: VectorPath, pointIdx: number): VectorPath {
  const minPts = path.closed ? 3 : 2;
  if (path.points.length <= minPts) return path;
  return {
    ...path,
    points: path.points.filter((_, idx) => idx !== pointIdx),
  };
}

export function insertAnchorPoint(path: VectorPath, segmentIdx: number): VectorPath {
  const pts = path.points;
  if (pts.length < 2) return path;
  const aIdx = segmentIdx % pts.length;
  const bIdx = (segmentIdx + 1) % pts.length;
  if (!path.closed && bIdx === 0) return path;

  const a = pts[aIdx];
  const b = pts[bIdx];

  const nextPts = pts.map((p) => ({ ...p }));
  let midAnchor: AnchorPoint;

  if (a.handleOut || b.handleIn) {
    // De Casteljau split at t = 0.5
    const p0 = { x: a.x, y: a.y };
    const p1 = { x: a.x + (a.handleOut?.dx ?? 0), y: a.y + (a.handleOut?.dy ?? 0) };
    const p2 = { x: b.x + (b.handleIn?.dx ?? 0), y: b.y + (b.handleIn?.dy ?? 0) };
    const p3 = { x: b.x, y: b.y };

    const q0 = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
    const q1 = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
    const q2 = { x: (p2.x + p3.x) / 2, y: (p2.y + p3.y) / 2 };

    const r0 = { x: (q0.x + q1.x) / 2, y: (q0.y + q1.y) / 2 };
    const r1 = { x: (q1.x + q2.x) / 2, y: (q1.y + q2.y) / 2 };
    const m = { x: round2((r0.x + r1.x) / 2), y: round2((r0.y + r1.y) / 2) };

    nextPts[aIdx].handleOut = { dx: round2(q0.x - p0.x), dy: round2(q0.y - p0.y) };
    nextPts[bIdx].handleIn = { dx: round2(q2.x - p3.x), dy: round2(q2.y - p3.y) };
    midAnchor = {
      x: m.x,
      y: m.y,
      handleIn: { dx: round2(r0.x - m.x), dy: round2(r0.y - m.y) },
      handleOut: { dx: round2(r1.x - m.x), dy: round2(r1.y - m.y) },
      smooth: true,
    };
  } else {
    midAnchor = {
      x: round2((a.x + b.x) / 2),
      y: round2((a.y + b.y) / 2),
      smooth: false,
    };
  }

  nextPts.splice(aIdx + 1, 0, midAnchor);
  return { ...path, points: nextPts };
}

export function arrangeObjects(
  objects: VectorObject[],
  selectedIds: string[],
  mode: ArrangeMode
): VectorObject[] {
  if (selectedIds.length === 0) return objects;
  const selSet = new Set(selectedIds);
  if (mode === 'front') {
    const nonSel = objects.filter((o) => !selSet.has(o.id));
    const sel = objects.filter((o) => selSet.has(o.id));
    return [...nonSel, ...sel];
  }
  if (mode === 'back') {
    const nonSel = objects.filter((o) => !selSet.has(o.id));
    const sel = objects.filter((o) => selSet.has(o.id));
    return [...sel, ...nonSel];
  }
  const next = [...objects];
  if (mode === 'forward') {
    for (let i = next.length - 2; i >= 0; i--) {
      if (selSet.has(next[i].id) && !selSet.has(next[i + 1].id)) {
        const tmp = next[i];
        next[i] = next[i + 1];
        next[i + 1] = tmp;
      }
    }
    return next;
  }
  // backward
  for (let i = 1; i < next.length; i++) {
    if (selSet.has(next[i].id) && !selSet.has(next[i - 1].id)) {
      const tmp = next[i];
      next[i] = next[i - 1];
      next[i - 1] = tmp;
    }
  }
  return next;
}

export function splitPathAtSegment(path: VectorPath, segmentIdx: number): VectorPath[] {
  const withMid = insertAnchorPoint(path, segmentIdx);
  if (withMid.points.length <= path.points.length) return [path];

  const splitIdx = (segmentIdx % path.points.length) + 1;
  const pts = withMid.points;

  if (path.closed) {
    // Open the closed path starting & ending at the newly cut point
    const splitPt = pts[splitIdx];
    const startPt: AnchorPoint = {
      x: splitPt.x,
      y: splitPt.y,
      handleOut: splitPt.handleOut,
      smooth: false,
    };
    const endPt: AnchorPoint = {
      x: splitPt.x,
      y: splitPt.y,
      handleIn: splitPt.handleIn,
      smooth: false,
    };
    const reordered: AnchorPoint[] = [
      startPt,
      ...pts.slice(splitIdx + 1),
      ...pts.slice(0, splitIdx),
      endPt,
    ];
    return [
      {
        ...path,
        closed: false,
        holes: undefined,
        points: reordered,
      },
    ];
  }

  // Open path: split into two separate open paths
  const splitPt = pts[splitIdx];
  const leftPts: AnchorPoint[] = [
    ...pts.slice(0, splitIdx),
    { x: splitPt.x, y: splitPt.y, handleIn: splitPt.handleIn, smooth: false },
  ];
  const rightPts: AnchorPoint[] = [
    { x: splitPt.x, y: splitPt.y, handleOut: splitPt.handleOut, smooth: false },
    ...pts.slice(splitIdx + 1),
  ];

  const first: VectorPath = {
    ...path,
    name: `${path.name} (Bagian 1)`,
    points: leftPts,
    closed: false,
  };
  const second: VectorPath = {
    ...path,
    id: uid('cut'),
    name: `${path.name} (Bagian 2)`,
    points: rightPts,
    closed: false,
  };
  return [first, second];
}

type PolyRing = [number, number][];
type PolyShape = PolyRing[];

function sampleOffsetPolyline(
  pts: AnchorPoint[],
  closed: boolean,
  curveSteps = 18
): Array<[number, number]> {
  if (pts.length < 2) return pts.map((p) => [p.x, p.y]);
  const out: Array<[number, number]> = [[pts[0].x, pts[0].y]];

  const pushSeg = (a: AnchorPoint, b: AnchorPoint, skipEnd: boolean) => {
    if (a.handleOut || b.handleIn) {
      const p0x = a.x;
      const p0y = a.y;
      const p1x = a.x + (a.handleOut?.dx ?? 0);
      const p1y = a.y + (a.handleOut?.dy ?? 0);
      const p2x = b.x + (b.handleIn?.dx ?? 0);
      const p2y = b.y + (b.handleIn?.dy ?? 0);
      const p3x = b.x;
      const p3y = b.y;
      for (let i = 1; i <= curveSteps; i++) {
        if (skipEnd && i === curveSteps) continue;
        const t = i / curveSteps;
        const u = 1 - t;
        const x =
          u * u * u * p0x + 3 * u * u * t * p1x + 3 * u * t * t * p2x + t * t * t * p3x;
        const y =
          u * u * u * p0y + 3 * u * u * t * p1y + 3 * u * t * t * p2y + t * t * t * p3y;
        out.push([x, y]);
      }
    } else if (!skipEnd) {
      out.push([b.x, b.y]);
    }
  };

  for (let i = 1; i < pts.length; i++) {
    pushSeg(pts[i - 1], pts[i], false);
  }
  if (closed) {
    pushSeg(pts[pts.length - 1], pts[0], true);
  }

  const deduped: Array<[number, number]> = [out[0]];
  for (let i = 1; i < out.length; i++) {
    const prev = deduped[deduped.length - 1];
    if (Math.hypot(out[i][0] - prev[0], out[i][1] - prev[1]) > 0.05) {
      deduped.push(out[i]);
    }
  }
  if (closed && deduped.length > 2) {
    const first = deduped[0];
    const last = deduped[deduped.length - 1];
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.05) {
      deduped.pop();
    }
  }
  return deduped;
}

function rotatePtsAroundCenter(
  pts: AnchorPoint[],
  cx: number,
  cy: number,
  deg: number
): AnchorPoint[] {
  if (!deg) return pts;
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return pts.map((p) => ({
    ...p,
    x: round2(cx + (p.x - cx) * cos - (p.y - cy) * sin),
    y: round2(cy + (p.x - cx) * sin + (p.y - cy) * cos),
    handleIn: p.handleIn
      ? {
          dx: round2(p.handleIn.dx * cos - p.handleIn.dy * sin),
          dy: round2(p.handleIn.dx * sin + p.handleIn.dy * cos),
        }
      : undefined,
    handleOut: p.handleOut
      ? {
          dx: round2(p.handleOut.dx * cos - p.handleOut.dy * sin),
          dy: round2(p.handleOut.dx * sin + p.handleOut.dy * cos),
        }
      : undefined,
  }));
}

function ringSignedAreaScreen(pts: Array<[number, number]>): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  return area;
}

function closePolyRing(ring: PolyRing): PolyRing {
  if (ring.length === 0) return ring;
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (Math.hypot(first[0] - last[0], first[1] - last[1]) > 1e-6) {
    return [...ring, [first[0], first[1]]];
  }
  return ring;
}

function buildOffsetJoinWedge(
  curr: [number, number],
  on1: [number, number],
  on2: [number, number],
  dist: number,
  joins: OffsetJoinType,
  miterLimit: number
): PolyShape | null {
  const pA: [number, number] = [curr[0] + on1[0] * dist, curr[1] + on1[1] * dist];
  const pB: [number, number] = [curr[0] + on2[0] * dist, curr[1] + on2[1] * dist];

  if (joins === 'bevel') {
    return [closePolyRing([curr, pA, pB])];
  }

  if (joins === 'round') {
    const a1 = Math.atan2(on1[1], on1[0]);
    const a2 = Math.atan2(on2[1], on2[0]);
    let delta = a2 - a1;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    const steps = Math.max(4, Math.min(20, Math.ceil((Math.abs(delta) / Math.PI) * 14)));
    const fan: PolyRing = [curr, pA];
    for (let s = 1; s < steps; s++) {
      const ang = a1 + (delta * s) / steps;
      fan.push([curr[0] + Math.cos(ang) * dist, curr[1] + Math.sin(ang) * dist]);
    }
    fan.push(pB);
    return [closePolyRing(fan)];
  }

  // Miter join respecting miterLimit
  const bx = on1[0] + on2[0];
  const by = on1[1] + on2[1];
  const bLen = Math.hypot(bx, by);
  if (bLen < 1e-4) {
    return [closePolyRing([curr, pA, pB])];
  }
  const mx = bx / bLen;
  const my = by / bLen;
  const dot = mx * on1[0] + my * on1[1];
  if (dot < 1e-4 || 1 / dot > Math.max(1, miterLimit)) {
    return [closePolyRing([curr, pA, pB])];
  }
  const miterLen = dist / dot;
  const tip: [number, number] = [curr[0] + mx * miterLen, curr[1] + my * miterLen];
  return [closePolyRing([curr, pA, tip, pB])];
}

function buildRingOffsetSlabs(
  pts: Array<[number, number]>,
  dist: number,
  expandOutward: boolean,
  joins: OffsetJoinType,
  miterLimit: number
): PolyShape[] {
  if (pts.length < 3) return [];
  const signedArea = ringSignedAreaScreen(pts);
  const dir = signedArea >= 0 ? 1 : -1;
  const sideSign = expandOutward ? 1 : -1;
  const pieces: PolyShape[] = [];
  const n = pts.length;

  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    if (len < 1e-4) continue;
    const nx = (sideSign * dir * dy) / len;
    const ny = (sideSign * -dir * dx) / len;
    pieces.push([
      closePolyRing([
        a,
        b,
        [b[0] + nx * dist, b[1] + ny * dist],
        [a[0] + nx * dist, a[1] + ny * dist],
      ]),
    ]);
  }

  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const d1x = curr[0] - prev[0];
    const d1y = curr[1] - prev[1];
    const l1 = Math.hypot(d1x, d1y);
    const d2x = next[0] - curr[0];
    const d2y = next[1] - curr[1];
    const l2 = Math.hypot(d2x, d2y);
    if (l1 < 1e-4 || l2 < 1e-4) continue;
    const u1x = d1x / l1;
    const u1y = d1y / l1;
    const u2x = d2x / l2;
    const u2y = d2y / l2;
    const cross = u1x * u2y - u1y * u2x;
    if (dir * cross * sideSign <= 1e-4) continue;

    const on1: [number, number] = [sideSign * dir * u1y, sideSign * -dir * u1x];
    const on2: [number, number] = [sideSign * dir * u2y, sideSign * -dir * u2x];
    const wedge = buildOffsetJoinWedge(curr, on1, on2, dist, joins, miterLimit);
    if (wedge) pieces.push(wedge);
  }

  return pieces;
}

function sanitizePolyShapeForClip(shape: PolyShape, scale = 100): PolyShape {
  return shape
    .map((ring) => {
      const cleaned: PolyRing = [];
      for (const pt of ring) {
        const x = Math.round(pt[0] * scale) / scale;
        const y = Math.round(pt[1] * scale) / scale;
        const prev = cleaned[cleaned.length - 1];
        if (!prev || prev[0] !== x || prev[1] !== y) {
          cleaned.push([x, y]);
        }
      }
      if (cleaned.length >= 2) {
        const first = cleaned[0];
        const last = cleaned[cleaned.length - 1];
        if (first[0] !== last[0] || first[1] !== last[1]) {
          cleaned.push([first[0], first[1]]);
        }
      }
      return cleaned;
    })
    .filter((r) => r.length >= 4);
}

function unionPolyShapes(shapes: PolyShape[]): PolyShape[] {
  const sanitized = shapes.map((s) => sanitizePolyShapeForClip(s, 100)).filter((s) => s.length > 0);
  if (sanitized.length === 0) return [];
  let acc: PolyShape[] = [sanitized[0]];
  for (let i = 1; i < sanitized.length; i++) {
    if (acc.length === 0) {
      acc = [sanitized[i]];
    } else {
      try {
        acc = polygonClipping.union(acc[0], ...acc.slice(1), sanitized[i]);
      } catch {
        try {
          const coarseAcc = acc.map((s) => sanitizePolyShapeForClip(s, 10)).filter((s) => s.length > 0);
          const coarseNext = sanitizePolyShapeForClip(sanitized[i], 10);
          if (coarseAcc.length > 0 && coarseNext.length > 0) {
            acc = polygonClipping.union(coarseAcc[0], ...coarseAcc.slice(1), coarseNext);
          }
        } catch {
          // Keep existing union accumulator if a degenerate micro-wedge fails
        }
      }
    }
  }
  return acc;
}

function cleanOffsetRingToAnchors(ring: PolyRing): AnchorPoint[] {
  if (ring.length < 3) return [];
  const first = ring[0];
  const last = ring[ring.length - 1];
  const trimmed =
    Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.05 ? ring.slice(0, -1) : ring;
  if (trimmed.length < 3) return [];
  return fitPolygonToCubicAnchors(
    trimmed.map(([x, y]) => ({ x, y })),
    true,
    { errorTolerance: 0.65, cornerAngleDeg: 22, maxCornerEdgePx: 26 }
  );
}

/**
 * Generates offset path(s) matching Adobe Illustrator Object -> Path -> Offset Path:
 * supports Miter (with Miter Limit), Round, and Bevel joins, positive outward & negative inward offsets,
 * open paths (bidirectional capsule/ribbon outline), curved Bezier spans, and compound holes.
 */
export function createOffsetPaths(
  obj: VectorObject,
  offsetPx: number,
  options: OffsetPathOptions = {}
): VectorPath[] {
  if (Math.abs(offsetPx) < 0.05) return [];
  const joins: OffsetJoinType = options.joins ?? 'miter';
  const miterLimit = Math.max(1, options.miterLimit ?? 4);
  const labelSuffix = `(Offset ${offsetPx > 0 ? '+' : ''}${round2(offsetPx)})`;

  if (obj.type === 'rect') {
    const d = offsetPx;
    const nextW = obj.width + d * 2;
    const nextH = obj.height + d * 2;
    if (nextW <= 0.5 || nextH <= 0.5) return [];
    const r = Math.min(Math.max(0, obj.rx), obj.width / 2, obj.height / 2);

    if (d > 0 && r <= 0.5 && joins === 'bevel') {
      return [
        {
          id: uid('offset'),
          type: 'path',
          name: `${obj.name} ${labelSuffix}`,
          points: [
            { x: round2(obj.x), y: round2(obj.y - d), smooth: false },
            { x: round2(obj.x + obj.width), y: round2(obj.y - d), smooth: false },
            { x: round2(obj.x + obj.width + d), y: round2(obj.y), smooth: false },
            { x: round2(obj.x + obj.width + d), y: round2(obj.y + obj.height), smooth: false },
            { x: round2(obj.x + obj.width), y: round2(obj.y + obj.height + d), smooth: false },
            { x: round2(obj.x), y: round2(obj.y + obj.height + d), smooth: false },
            { x: round2(obj.x - d), y: round2(obj.y + obj.height), smooth: false },
            { x: round2(obj.x - d), y: round2(obj.y), smooth: false },
          ],
          closed: true,
          fill: obj.fill,
          gradient: obj.gradient ?? null,
          freeformGradient: obj.freeformGradient ?? null,
          patternId: obj.patternId ?? null,
          stroke: obj.stroke,
          strokeGradient: obj.strokeGradient ?? null,
          strokeWidth: obj.strokeWidth,
          strokeDash: obj.strokeDash,
          strokeCap: obj.strokeCap,
          strokeJoin: obj.strokeJoin,
          strokeAlign: obj.strokeAlign,
          appearance: obj.appearance ?? null,
          blendMode: obj.blendMode,
          effects: obj.effects,
          opacity: obj.opacity,
          rotation: obj.rotation,
          visible: obj.visible,
          locked: obj.locked,
          layerId: obj.layerId,
          groupId: obj.groupId ?? null,
        },
      ];
    }

    const nextRx =
      d > 0 && r <= 0.5
        ? joins === 'round'
          ? d
          : 0
        : Math.max(0, r + d);

    return [
      convertObjectToPath({
        ...obj,
        id: uid('offset'),
        name: `${obj.name} ${labelSuffix}`,
        x: round2(obj.x - d),
        y: round2(obj.y - d),
        width: round2(nextW),
        height: round2(nextH),
        rx: round2(nextRx),
      }),
    ];
  }

  if (obj.type === 'ellipse') {
    const nextRx = obj.rx + offsetPx;
    const nextRy = obj.ry + offsetPx;
    if (nextRx <= 0.5 || nextRy <= 0.5) return [];
    return [
      convertObjectToPath({
        ...obj,
        id: uid('offset'),
        name: `${obj.name} ${labelSuffix}`,
        rx: round2(nextRx),
        ry: round2(nextRy),
      }),
    ];
  }

  const rawPath = convertObjectToPath(obj);
  const pathObj: VectorPath = (() => {
    if (!obj.rotation) return { ...rawPath, rotation: 0 };
    const b = getObjectBounds(obj);
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    return {
      ...rawPath,
      rotation: 0,
      points: rotatePtsAroundCenter(rawPath.points, cx, cy, obj.rotation),
      holes: rawPath.holes?.map((h) => rotatePtsAroundCenter(h, cx, cy, obj.rotation)),
    };
  })();

  const d = Math.abs(offsetPx);

  // Open paths: Adobe Illustrator offsets both sides and caps ends using selected Join style
  if (!pathObj.closed) {
    const polyPts = sampleOffsetPolyline(pathObj.points, false, 18);
    if (polyPts.length < 2) return [];
    const pieces: PolyShape[] = [];
    for (let i = 0; i < polyPts.length - 1; i++) {
      const a = polyPts[i];
      const b = polyPts[i + 1];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy);
      if (len < 1e-4) continue;
      const nx = (-dy / len) * d;
      const ny = (dx / len) * d;
      pieces.push([
        closePolyRing([
          [a[0] + nx, a[1] + ny],
          [b[0] + nx, b[1] + ny],
          [b[0] - nx, b[1] - ny],
          [a[0] - nx, a[1] - ny],
        ]),
      ]);
    }
    for (let i = 1; i < polyPts.length - 1; i++) {
      const prev = polyPts[i - 1];
      const curr = polyPts[i];
      const next = polyPts[i + 1];
      const d1x = curr[0] - prev[0];
      const d1y = curr[1] - prev[1];
      const l1 = Math.hypot(d1x, d1y);
      const d2x = next[0] - curr[0];
      const d2y = next[1] - curr[1];
      const l2 = Math.hypot(d2x, d2y);
      if (l1 < 1e-4 || l2 < 1e-4) continue;
      const u1x = d1x / l1;
      const u1y = d1y / l1;
      const u2x = d2x / l2;
      const u2y = d2y / l2;
      const cross = u1x * u2y - u1y * u2x;
      if (Math.abs(cross) < 1e-4) continue;
      const sign = cross > 0 ? -1 : 1;
      const wedge = buildOffsetJoinWedge(
        curr,
        [sign * -u1y, sign * u1x],
        [sign * -u2y, sign * u2x],
        d,
        joins,
        miterLimit
      );
      if (wedge) pieces.push(wedge);
    }
    if (joins === 'round') {
      for (const tip of [polyPts[0], polyPts[polyPts.length - 1]]) {
        const capRing: PolyRing = [];
        for (let s = 0; s < 16; s++) {
          const ang = (Math.PI * 2 * s) / 16;
          capRing.push([tip[0] + Math.cos(ang) * d, tip[1] + Math.sin(ang) * d]);
        }
        pieces.push([closePolyRing(capRing)]);
      }
    }
    const unioned = unionPolyShapes(pieces);
    const results: VectorPath[] = [];
    for (const poly of unioned) {
      if (ringSignedAreaScreen(poly[0]) === 0) continue;
      const outer = cleanOffsetRingToAnchors(poly[0]);
      if (outer.length < 3) continue;
      const holes = poly
        .slice(1)
        .map(cleanOffsetRingToAnchors)
        .filter((h) => h.length >= 3);
      results.push({
        ...pathObj,
        id: uid('offset'),
        name: `${obj.name} ${labelSuffix}`,
        closed: true,
        points: outer,
        holes: holes.length > 0 ? holes : undefined,
        fillRule: holes.length > 0 ? 'evenodd' : undefined,
        effects: undefined,
      });
    }
    return results;
  }

  // Closed paths (including curves & holes)
  const outerPts = sampleOffsetPolyline(pathObj.points, true, 18);
  if (outerPts.length < 3) return [];

  const holePolysPts = (pathObj.holes ?? [])
    .map((h) => sampleOffsetPolyline(h, true, 18))
    .filter((h) => h.length >= 3);

  const basePoly: PolyShape = [
    closePolyRing(outerPts),
    ...holePolysPts.map((h) => closePolyRing(h)),
  ];

  let resultPolys: PolyShape[] = [basePoly];
  if (offsetPx > 0) {
    const outerSlabs = buildRingOffsetSlabs(outerPts, d, true, joins, miterLimit);
    const holeSlabs = holePolysPts.flatMap((holePts) =>
      buildRingOffsetSlabs(holePts, d, false, joins, miterLimit)
    );
    resultPolys = unionPolyShapes([basePoly, ...outerSlabs, ...holeSlabs]);
  } else {
    const outerSlabs = buildRingOffsetSlabs(outerPts, d, false, joins, miterLimit);
    const holeSlabs = holePolysPts.flatMap((holePts) =>
      buildRingOffsetSlabs(holePts, d, true, joins, miterLimit)
    );
    const erodeUnion = unionPolyShapes([...outerSlabs, ...holeSlabs]);
    if (erodeUnion.length > 0) {
      resultPolys = polygonClipping.difference(basePoly, ...erodeUnion);
    }
  }

  const outPaths: VectorPath[] = [];
  for (let idx = 0; idx < resultPolys.length; idx++) {
    const poly = resultPolys[idx];
    if (!poly || poly.length === 0) continue;
    const outer = cleanOffsetRingToAnchors(poly[0]);
    if (outer.length < 3) continue;
    const holes = poly
      .slice(1)
      .map(cleanOffsetRingToAnchors)
      .filter((h) => h.length >= 3);
    outPaths.push({
      ...pathObj,
      id: uid('offset'),
      name:
        resultPolys.length > 1
          ? `${obj.name} ${labelSuffix} #${idx + 1}`
          : `${obj.name} ${labelSuffix}`,
      closed: true,
      points: outer,
      holes: holes.length > 0 ? holes : undefined,
      fillRule: holes.length > 0 ? 'evenodd' : undefined,
      effects: undefined,
    });
  }
  return outPaths;
}

export function createOffsetPath(
  obj: VectorObject,
  offsetPx: number,
  options: OffsetPathOptions = {}
): VectorPath | null {
  const res = createOffsetPaths(obj, offsetPx, options);
  if (res.length === 0) return null;
  if (res.length === 1) return res[0];
  // Return largest resulting ring for single-path callers
  return res.reduce((best, cur) => {
    const bBest = getPointsBounds(best.points);
    const bCur = getPointsBounds(cur.points);
    return bCur.width * bCur.height > bBest.width * bBest.height ? cur : best;
  });
}

function perpendicularDistance(
  p: { x: number; y: number },
  a: { x: number; y: number },
  b: { x: number; y: number }
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  return Math.abs(dy * p.x - dx * p.y + b.x * a.y - b.y * a.x) / Math.sqrt(lenSq);
}

function rdpAnchorSimplify(pts: AnchorPoint[], eps: number): AnchorPoint[] {
  if (pts.length <= 2) return pts;
  let maxDist = 0;
  let maxIdx = 0;
  const end = pts.length - 1;
  for (let i = 1; i < end; i++) {
    const d = perpendicularDistance(pts[i], pts[0], pts[end]);
    if (d > maxDist) {
      maxDist = d;
      maxIdx = i;
    }
  }
  if (maxDist > eps) {
    const left = rdpAnchorSimplify(pts.slice(0, maxIdx + 1), eps);
    const right = rdpAnchorSimplify(pts.slice(maxIdx), eps);
    return [...left.slice(0, -1), ...right];
  }
  return [pts[0], pts[end]];
}

export function simplifyPath(path: VectorPath, tolerance = 4): VectorPath {
  const minPts = path.closed ? 3 : 2;
  if (path.points.length <= minPts) return path;

  const workPts = path.closed ? [...path.points, path.points[0]] : path.points;
  let simplified = rdpAnchorSimplify(workPts, Math.max(0.5, tolerance));
  if (path.closed && simplified.length > 1) {
    simplified = simplified.slice(0, -1);
  }
  if (simplified.length < minPts) {
    simplified = path.points.slice(0, minPts);
  }

  const tension = 0.2;
  const refit: AnchorPoint[] = simplified.map((pt, i) => {
    const n = simplified.length;
    if (!path.closed && (i === 0 || i === n - 1)) {
      return { x: round2(pt.x), y: round2(pt.y), smooth: false };
    }
    const prev = simplified[(i - 1 + n) % n];
    const next = simplified[(i + 1) % n];
    const tx = round2((next.x - prev.x) * tension);
    const ty = round2((next.y - prev.y) * tension);
    return {
      x: round2(pt.x),
      y: round2(pt.y),
      smooth: true,
      handleIn: { dx: -tx, dy: -ty },
      handleOut: { dx: tx, dy: ty },
    };
  });

  return {
    ...path,
    points: refit,
  };
}

export function reversePathDirection(path: VectorPath): VectorPath {
  const reverseRing = (ring: AnchorPoint[]): AnchorPoint[] =>
    [...ring].reverse().map((p) => ({
      ...p,
      handleIn: p.handleOut ? { ...p.handleOut } : undefined,
      handleOut: p.handleIn ? { ...p.handleIn } : undefined,
    }));

  return {
    ...path,
    points: reverseRing(path.points),
    holes: path.holes?.map(reverseRing),
  };
}

export function closePath(path: VectorPath): VectorPath {
  if (path.closed) return path;
  if (path.points.length < 2) return path;
  const pts = [...path.points];
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (pts.length > 2 && Math.hypot(last.x - first.x, last.y - first.y) < 1) {
    pts[0] = {
      ...first,
      handleIn: last.handleIn ?? first.handleIn,
    };
    pts.pop();
  }
  return {
    ...path,
    points: pts,
    closed: true,
  };
}

export function openPath(path: VectorPath): VectorPath {
  if (!path.closed) return path;
  return {
    ...path,
    closed: false,
    holes: undefined,
  };
}

export function averageAnchorPoints(
  path: VectorPath,
  pointIndices?: number[],
  axis: 'both' | 'horizontal' | 'vertical' = 'both'
): VectorPath {
  const indices =
    pointIndices && pointIndices.length > 0
      ? pointIndices.filter((i) => i >= 0 && i < path.points.length)
      : path.points.map((_, i) => i);

  if (indices.length < 2) return path;
  const avgX = round2(indices.reduce((sum, idx) => sum + path.points[idx].x, 0) / indices.length);
  const avgY = round2(indices.reduce((sum, idx) => sum + path.points[idx].y, 0) / indices.length);
  const idxSet = new Set(indices);

  return {
    ...path,
    points: path.points.map((p, i) =>
      idxSet.has(i)
        ? {
            ...p,
            x: axis === 'vertical' ? p.x : avgX,
            y: axis === 'horizontal' ? p.y : avgY,
          }
        : p
    ),
  };
}

export function joinSelectedPaths(
  objects: VectorObject[],
  selectedIds: string[]
): { objects: VectorObject[]; newSelectedIds: string[] } {
  const selectedPaths = objects.filter(
    (o): o is VectorPath => selectedIds.includes(o.id) && o.type === 'path'
  );
  if (selectedPaths.length === 0) {
    return { objects, newSelectedIds: selectedIds };
  }

  // Single open path: close it
  if (selectedPaths.length === 1) {
    const single = selectedPaths[0];
    if (single.closed) return { objects, newSelectedIds: selectedIds };
    const closed = closePath(single);
    return {
      objects: objects.map((o) => (o.id === single.id ? closed : o)),
      newSelectedIds: [closed.id],
    };
  }

  // Multiple open paths: connect closest endpoints greedily
  const openPaths = selectedPaths.filter((p) => !p.closed && p.points.length >= 2);
  if (openPaths.length < 2) {
    return { objects, newSelectedIds: selectedIds };
  }

  const remaining = [...openPaths];
  const first = remaining.shift()!;
  let mergedPts: AnchorPoint[] = first.points.map((p) => ({ ...p }));

  while (remaining.length > 0) {
    const tail = mergedPts[mergedPts.length - 1];
    const head = mergedPts[0];
    let bestIdx = 0;
    let bestMode: 'tail-start' | 'tail-end' | 'head-start' | 'head-end' = 'tail-start';
    let bestDist = Infinity;

    remaining.forEach((cand, idx) => {
      const cStart = cand.points[0];
      const cEnd = cand.points[cand.points.length - 1];
      const dTS = Math.hypot(tail.x - cStart.x, tail.y - cStart.y);
      const dTE = Math.hypot(tail.x - cEnd.x, tail.y - cEnd.y);
      const dHS = Math.hypot(head.x - cStart.x, head.y - cStart.y);
      const dHE = Math.hypot(head.x - cEnd.x, head.y - cEnd.y);

      if (dTS < bestDist) {
        bestDist = dTS;
        bestIdx = idx;
        bestMode = 'tail-start';
      }
      if (dTE < bestDist) {
        bestDist = dTE;
        bestIdx = idx;
        bestMode = 'tail-end';
      }
      if (dHS < bestDist) {
        bestDist = dHS;
        bestIdx = idx;
        bestMode = 'head-start';
      }
      if (dHE < bestDist) {
        bestDist = dHE;
        bestIdx = idx;
        bestMode = 'head-end';
      }
    });

    const chosen = remaining.splice(bestIdx, 1)[0];
    const revChosen = reversePathDirection(chosen).points;

    if (bestMode === 'tail-start') {
      const pts = chosen.points.map((p) => ({ ...p }));
      if (Math.hypot(tail.x - pts[0].x, tail.y - pts[0].y) < 1.5) {
        mergedPts[mergedPts.length - 1] = {
          ...tail,
          handleOut: pts[0].handleOut ?? tail.handleOut,
        };
        mergedPts.push(...pts.slice(1));
      } else {
        mergedPts.push(...pts);
      }
    } else if (bestMode === 'tail-end') {
      if (Math.hypot(tail.x - revChosen[0].x, tail.y - revChosen[0].y) < 1.5) {
        mergedPts[mergedPts.length - 1] = {
          ...tail,
          handleOut: revChosen[0].handleOut ?? tail.handleOut,
        };
        mergedPts.push(...revChosen.slice(1));
      } else {
        mergedPts.push(...revChosen);
      }
    } else if (bestMode === 'head-end') {
      const pts = chosen.points.map((p) => ({ ...p }));
      if (Math.hypot(head.x - pts[pts.length - 1].x, head.y - pts[pts.length - 1].y) < 1.5) {
        mergedPts[0] = {
          ...head,
          handleIn: pts[pts.length - 1].handleIn ?? head.handleIn,
        };
        mergedPts = [...pts.slice(0, -1), ...mergedPts];
      } else {
        mergedPts = [...pts, ...mergedPts];
      }
    } else {
      // head-start
      if (Math.hypot(head.x - revChosen[revChosen.length - 1].x, head.y - revChosen[revChosen.length - 1].y) < 1.5) {
        mergedPts[0] = {
          ...head,
          handleIn: revChosen[revChosen.length - 1].handleIn ?? head.handleIn,
        };
        mergedPts = [...revChosen.slice(0, -1), ...mergedPts];
      } else {
        mergedPts = [...revChosen, ...mergedPts];
      }
    }
  }

  const joinedIds = new Set(openPaths.map((p) => p.id));
  const joinedPath: VectorPath = {
    ...first,
    id: uid('join'),
    name: `${first.name} (Gabung)`,
    points: mergedPts,
    closed: false,
  };

  const firstIdx = objects.findIndex((o) => joinedIds.has(o.id));
  const cleaned = objects.filter((o) => !joinedIds.has(o.id));
  const insertAt = Math.min(cleaned.length, Math.max(0, firstIdx));
  const nextObjects = [
    ...cleaned.slice(0, insertAt),
    joinedPath,
    ...cleaned.slice(insertAt),
  ];

  return {
    objects: nextObjects,
    newSelectedIds: [joinedPath.id],
  };
}

// ============================================================================
// Selection Filters & Spiral Tool Geometry
// ============================================================================

export function selectSameFillColor(
  objects: VectorObject[],
  selectedIds: string[],
  layers?: { id: string; visible: boolean; locked: boolean }[]
): string[] {
  const layerMap = new Map(layers?.map((l) => [l.id, l]) ?? []);
  const isSelectable = (o: VectorObject) => {
    const l = layerMap.get(o.layerId);
    return o.visible && !o.locked && (l ? l.visible && !l.locked : true);
  };
  const seed = objects.find((o) => selectedIds.includes(o.id));
  if (!seed) return selectedIds;
  const targetFill = seed.fill ? normalizeColor(seed.fill) : null;
  return objects
    .filter((o) => {
      if (!isSelectable(o)) return false;
      const f = o.fill ? normalizeColor(o.fill) : null;
      return f === targetFill;
    })
    .map((o) => o.id);
}

export function selectSameStrokeColor(
  objects: VectorObject[],
  selectedIds: string[],
  layers?: { id: string; visible: boolean; locked: boolean }[]
): string[] {
  const layerMap = new Map(layers?.map((l) => [l.id, l]) ?? []);
  const isSelectable = (o: VectorObject) => {
    const l = layerMap.get(o.layerId);
    return o.visible && !o.locked && (l ? l.visible && !l.locked : true);
  };
  const seed = objects.find((o) => selectedIds.includes(o.id));
  if (!seed) return selectedIds;
  const targetStroke = seed.stroke ? normalizeColor(seed.stroke) : null;
  return objects
    .filter((o) => {
      if (!isSelectable(o)) return false;
      const s = o.stroke ? normalizeColor(o.stroke) : null;
      return s === targetStroke;
    })
    .map((o) => o.id);
}

export function invertSelection(
  objects: VectorObject[],
  selectedIds: string[],
  layers?: { id: string; visible: boolean; locked: boolean }[]
): string[] {
  const sel = new Set(selectedIds);
  const layerMap = new Map(layers?.map((l) => [l.id, l]) ?? []);
  return objects
    .filter((o) => {
      const l = layerMap.get(o.layerId);
      const selectable = o.visible && !o.locked && (l ? l.visible && !l.locked : true);
      return selectable && !sel.has(o.id);
    })
    .map((o) => o.id);
}

export function selectAllTextObjects(
  objects: VectorObject[],
  layers?: { id: string; visible: boolean; locked: boolean }[]
): string[] {
  const layerMap = new Map(layers?.map((l) => [l.id, l]) ?? []);
  return objects
    .filter((o) => {
      if (o.type !== 'text') return false;
      const l = layerMap.get(o.layerId);
      return o.visible && !o.locked && (l ? l.visible && !l.locked : true);
    })
    .map((o) => o.id);
}

export function generateSpiralPath(
  cx: number,
  cy: number,
  maxRadius: number,
  turns = 3.25,
  layerId = 'layer_1',
  stroke: string | null = '#111827',
  strokeWidth = 2.5
): VectorPath {
  const rMax = Math.max(12, maxRadius);
  const steps = Math.max(24, Math.round(turns * 16));
  const totalAngle = turns * Math.PI * 2;
  const rawPts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * totalAngle;
    const r = t * rMax;
    rawPts.push({
      x: round2(cx + Math.cos(angle) * r),
      y: round2(cy + Math.sin(angle) * r),
    });
  }
  const points: AnchorPoint[] = rawPts.map((pt, i) => {
    if (i === 0 || i === rawPts.length - 1) {
      return { x: pt.x, y: pt.y, smooth: false };
    }
    const prev = rawPts[i - 1];
    const next = rawPts[i + 1];
    const tx = round2((next.x - prev.x) * 0.2);
    const ty = round2((next.y - prev.y) * 0.2);
    return {
      x: pt.x,
      y: pt.y,
      smooth: true,
      handleIn: { dx: -tx, dy: -ty },
      handleOut: { dx: tx, dy: ty },
    };
  });
  return {
    id: uid('spiral'),
    type: 'path',
    name: 'Spiral',
    points,
    closed: false,
    fill: null,
    stroke: stroke ?? '#111827',
    strokeWidth: Math.max(1, strokeWidth),
    strokeCap: 'round',
    strokeJoin: 'round',
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId,
  };
}

// ============================================================================
// Adaptive Cubic Bezier Curve Recovery, Corner Rounding, Multi-Anchor & Selection
// ============================================================================

export interface BezierFitOptions {
  errorTolerance?: number;
  cornerAngleDeg?: number;
  maxCornerEdgePx?: number;
}

interface Pt2D {
  x: number;
  y: number;
}

function normVec(x: number, y: number): Pt2D {
  const len = Math.hypot(x, y);
  if (len < 1e-8) return { x: 1, y: 0 };
  return { x: x / len, y: y / len };
}

function evalCubicPt(p0: Pt2D, c1: Pt2D, c2: Pt2D, p3: Pt2D, t: number): Pt2D {
  const u = 1 - t;
  const uu = u * u;
  const tt = t * t;
  return {
    x: uu * u * p0.x + 3 * uu * t * c1.x + 3 * u * tt * c2.x + tt * t * p3.x,
    y: uu * u * p0.y + 3 * uu * t * c1.y + 3 * u * tt * c2.y + tt * t * p3.y,
  };
}

function generateBezierHandles(
  pts: Pt2D[],
  u: number[],
  tHat1: Pt2D,
  tHat2: Pt2D
): { c1: Pt2D; c2: Pt2D } {
  const first = pts[0];
  const last = pts[pts.length - 1];
  const n = pts.length;
  const c00 = { x: 0, y: 0 };
  let a00 = 0;
  let a01 = 0;
  let a11 = 0;
  let x0 = 0;
  let x1 = 0;

  for (let i = 0; i < n; i++) {
    const t = u[i];
    const omt = 1 - t;
    const b0 = omt * omt * omt;
    const b1 = 3 * omt * omt * t;
    const b2 = 3 * omt * t * t;
    const b3 = t * t * t;

    const a1x = tHat1.x * b1;
    const a1y = tHat1.y * b1;
    const a2x = tHat2.x * b2;
    const a2y = tHat2.y * b2;

    a00 += a1x * a1x + a1y * a1y;
    a01 += a1x * a2x + a1y * a2y;
    a11 += a2x * a2x + a2y * a2y;

    const tmpX = pts[i].x - (first.x * (b0 + b1) + last.x * (b2 + b3));
    const tmpY = pts[i].y - (first.y * (b0 + b1) + last.y * (b2 + b3));
    x0 += a1x * tmpX + a1y * tmpY;
    x1 += a2x * tmpX + a2y * tmpY;
  }

  const det = a00 * a11 - a01 * a01;
  const chord = Math.hypot(last.x - first.x, last.y - first.y);
  let alphaL = chord / 3;
  let alphaR = chord / 3;

  if (Math.abs(det) > 1e-6) {
    const candL = (a11 * x0 - a01 * x1) / det;
    const candR = (a00 * x1 - a01 * x0) / det;
    if (candL > 1e-3 && candR > 1e-3 && candL < chord * 1.8 && candR < chord * 1.8) {
      alphaL = candL;
      alphaR = candR;
    }
  }

  void c00;
  return {
    c1: { x: first.x + tHat1.x * alphaL, y: first.y + tHat1.y * alphaL },
    c2: { x: last.x + tHat2.x * alphaR, y: last.y + tHat2.y * alphaR },
  };
}

function fitCubicSpanRecursive(
  pts: Pt2D[],
  tHat1: Pt2D,
  tHat2: Pt2D,
  maxErr: number,
  depth = 0
): Array<{ p0: Pt2D; c1?: Pt2D; c2?: Pt2D; p3: Pt2D }> {
  const n = pts.length;
  if (n <= 1) return [];
  if (n === 2) {
    const chord = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    if (chord < 0.05) return [];
    const midDevCheck = Math.abs(tHat1.x * (pts[1].y - pts[0].y) - tHat1.y * (pts[1].x - pts[0].x));
    if (midDevCheck < 0.05) {
      return [{ p0: pts[0], p3: pts[1] }];
    }
    return [
      {
        p0: pts[0],
        c1: { x: pts[0].x + (tHat1.x * chord) / 3, y: pts[0].y + (tHat1.y * chord) / 3 },
        c2: { x: pts[1].x + (tHat2.x * chord) / 3, y: pts[1].y + (tHat2.y * chord) / 3 },
        p3: pts[1],
      },
    ];
  }

  // Compute chord-length parameterization
  const u: number[] = [0];
  let totalLen = 0;
  for (let i = 1; i < n; i++) {
    totalLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    u.push(totalLen);
  }
  if (totalLen < 0.05) return [];
  for (let i = 1; i < n; i++) u[i] /= totalLen;

  // Check if nearly collinear (keep clean straight line segment without redundant handles)
  const dxLine = pts[n - 1].x - pts[0].x;
  const dyLine = pts[n - 1].y - pts[0].y;
  const lineLen = Math.hypot(dxLine, dyLine);
  if (lineLen > 0.05) {
    let maxLineErr = 0;
    for (let i = 1; i < n - 1; i++) {
      const d = Math.abs(dyLine * (pts[i].x - pts[0].x) - dxLine * (pts[i].y - pts[0].y)) / lineLen;
      if (d > maxLineErr) maxLineErr = d;
    }
    if (maxLineErr <= Math.min(0.25, maxErr * 0.35)) {
      return [{ p0: pts[0], p3: pts[n - 1] }];
    }
  }

  const { c1, c2 } = generateBezierHandles(pts, u, tHat1, tHat2);
  let worstErr = 0;
  let splitIdx = Math.floor(n / 2);
  for (let i = 1; i < n - 1; i++) {
    const q = evalCubicPt(pts[0], c1, c2, pts[n - 1], u[i]);
    const err = Math.hypot(pts[i].x - q.x, pts[i].y - q.y);
    if (err > worstErr) {
      worstErr = err;
      splitIdx = i;
    }
  }

  if (worstErr <= maxErr || depth >= 5 || n <= 3) {
    return [{ p0: pts[0], c1, c2, p3: pts[n - 1] }];
  }

  const splitIndex = clamp(splitIdx, 1, n - 2);
  const tCenter = normVec(
    pts[splitIndex + 1].x - pts[splitIndex - 1].x,
    pts[splitIndex + 1].y - pts[splitIndex - 1].y
  );
  const left = fitCubicSpanRecursive(pts.slice(0, splitIndex + 1), tHat1, { x: -tCenter.x, y: -tCenter.y }, maxErr, depth + 1);
  const right = fitCubicSpanRecursive(pts.slice(splitIndex), tCenter, tHat2, maxErr, depth + 1);
  return [...left, ...right];
}

/**
 * Recovers crisp corner vertices and smooth cubic Bezier handles from dense polyline points
 * (e.g. polygon-clipping output or rasterized contours).
 */
export function fitPolygonToCubicAnchors(
  rawPts: Array<{ x: number; y: number }>,
  closed: boolean,
  options: BezierFitOptions = {}
): AnchorPoint[] {
  const deduped: Pt2D[] = [];
  for (const pt of rawPts) {
    const last = deduped[deduped.length - 1];
    if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 0.05) {
      deduped.push({ x: pt.x, y: pt.y });
    }
  }
  if (closed && deduped.length > 1) {
    const first = deduped[0];
    const last = deduped[deduped.length - 1];
    if (Math.hypot(first.x - last.x, first.y - last.y) < 0.05) {
      deduped.pop();
    }
  }

  const n = deduped.length;
  if (n < (closed ? 3 : 2)) {
    return deduped.map((p) => ({ x: round2(p.x), y: round2(p.y) }));
  }

  // Collapse exact collinear interior vertices along long straight edges first
  const errTol = Math.max(0.25, options.errorTolerance ?? 1.1);
  const cornerRad = ((options.cornerAngleDeg ?? 38) * Math.PI) / 180;
  const maxSmoothSegLen = options.maxCornerEdgePx ?? 24;

  const isCorner = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (!closed && (i === 0 || i === n - 1)) {
      isCorner[i] = 1;
      continue;
    }
    const prev = deduped[(i - 1 + n) % n];
    const curr = deduped[i];
    const next = deduped[(i + 1) % n];
    const v1x = curr.x - prev.x;
    const v1y = curr.y - prev.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);
    if (l1 < 1e-4 || l2 < 1e-4) continue;
    const dot = clamp((v1x * v2x + v1y * v2y) / (l1 * l2), -1, 1);
    const turn = Math.acos(dot);
    if (turn >= cornerRad || l1 >= maxSmoothSegLen || l2 >= maxSmoothSegLen) {
      isCorner[i] = 1;
    }
  }

  let cornerIndices: number[] = [];
  for (let i = 0; i < n; i++) {
    if (isCorner[i]) cornerIndices.push(i);
  }

  // Pure smooth closed loop (circle/ellipse/organic blob with no sharp corners): pick 4 cardinal split points
  if (closed && cornerIndices.length === 0) {
    const q = Math.max(1, Math.floor(n / 4));
    cornerIndices = [0, q, q * 2, q * 3].filter((idx, idxPos, arr) => idx < n && arr.indexOf(idx) === idxPos);
    if (cornerIndices.length < 2) cornerIndices = [0];
  } else if (!closed && cornerIndices.length === 0) {
    cornerIndices = [0, n - 1];
  }

  // Fast path: if every vertex is a sharp corner (e.g., rectangle or star), keep exact vertices cleanly
  if (cornerIndices.length === n) {
    return deduped.map((p) => ({ x: round2(p.x), y: round2(p.y), smooth: false }));
  }

  const anchors: AnchorPoint[] = [];
  const spanCount = closed ? cornerIndices.length : cornerIndices.length - 1;

  for (let s = 0; s < spanCount; s++) {
    const startIdx = cornerIndices[s];
    const endIdx = cornerIndices[(s + 1) % cornerIndices.length];
    const spanPts: Pt2D[] = [];
    let cur = startIdx;
    let safety = 0;
    while (safety++ <= n + 1) {
      spanPts.push(deduped[cur]);
      if (cur === endIdx && spanPts.length > 1) break;
      cur = (cur + 1) % n;
    }
    if (spanPts.length < 2) continue;

    const tStart =
      !isCorner[startIdx] && closed
        ? normVec(
            deduped[(startIdx + 1) % n].x - deduped[(startIdx - 1 + n) % n].x,
            deduped[(startIdx + 1) % n].y - deduped[(startIdx - 1 + n) % n].y
          )
        : normVec(spanPts[1].x - spanPts[0].x, spanPts[1].y - spanPts[0].y);

    const endM1 = spanPts[spanPts.length - 2];
    const endP = spanPts[spanPts.length - 1];
    const tEnd =
      !isCorner[endIdx] && closed
        ? normVec(
            deduped[(endIdx - 1 + n) % n].x - deduped[(endIdx + 1) % n].x,
            deduped[(endIdx - 1 + n) % n].y - deduped[(endIdx + 1) % n].y
          )
        : normVec(endM1.x - endP.x, endM1.y - endP.y);

    const segs = fitCubicSpanRecursive(spanPts, tStart, tEnd, errTol, 0);
    for (let k = 0; k < segs.length; k++) {
      const seg = segs[k];
      if (anchors.length === 0) {
        anchors.push({
          x: round2(seg.p0.x),
          y: round2(seg.p0.y),
          smooth: !isCorner[startIdx],
          handleOut: seg.c1
            ? { dx: round2(seg.c1.x - seg.p0.x), dy: round2(seg.c1.y - seg.p0.y) }
            : undefined,
        });
      } else if (seg.c1) {
        anchors[anchors.length - 1] = {
          ...anchors[anchors.length - 1],
          handleOut: { dx: round2(seg.c1.x - seg.p0.x), dy: round2(seg.c1.y - seg.p0.y) },
        };
      }

      const isLastSegInSpan = k === segs.length - 1;
      const isFinalClosedPt = closed && s === spanCount - 1 && isLastSegInSpan;
      if (isFinalClosedPt) {
        if (seg.c2) {
          anchors[0] = {
            ...anchors[0],
            handleIn: { dx: round2(seg.c2.x - anchors[0].x), dy: round2(seg.c2.y - anchors[0].y) },
          };
        }
      } else {
        anchors.push({
          x: round2(seg.p3.x),
          y: round2(seg.p3.y),
          smooth: isLastSegInSpan ? !isCorner[endIdx] : true,
          handleIn: seg.c2
            ? { dx: round2(seg.c2.x - seg.p3.x), dy: round2(seg.c2.y - seg.p3.y) }
            : undefined,
        });
      }
    }
  }

  return anchors.length >= (closed ? 3 : 2)
    ? anchors
    : deduped.map((p) => ({ x: round2(p.x), y: round2(p.y) }));
}

/**
 * Illustrator-style Live Corner Rounding on an individual vertex of a VectorPath.
 * Replaces vertex at pointIdx with two tangent points bridged by a circular cubic Bezier arc.
 */
export function roundCornerAtAnchor(
  path: VectorPath,
  pointIdx: number,
  radius: number
): VectorPath {
  const n = path.points.length;
  if (n < 3 || pointIdx < 0 || pointIdx >= n || radius <= 0.25) return path;
  if (!path.closed && (pointIdx === 0 || pointIdx === n - 1)) return path;

  const prev = path.points[(pointIdx - 1 + n) % n];
  const curr = path.points[pointIdx];
  const next = path.points[(pointIdx + 1) % n];

  const v1x = prev.x - curr.x;
  const v1y = prev.y - curr.y;
  const v2x = next.x - curr.x;
  const v2y = next.y - curr.y;
  const len1 = Math.hypot(v1x, v1y);
  const len2 = Math.hypot(v2x, v2y);
  if (len1 < 1 || len2 < 1) return path;

  const u1x = v1x / len1;
  const u1y = v1y / len1;
  const u2x = v2x / len2;
  const u2y = v2y / len2;

  const dot = clamp(u1x * u2x + u1y * u2y, -0.999, 0.999);
  const theta = Math.acos(dot);
  if (theta < 0.08 || Math.PI - theta < 0.08) return path;

  const tanHalf = Math.tan(theta / 2);
  const maxTrim = Math.min(len1, len2) * 0.45;
  const trimDist = clamp(radius / Math.max(0.05, tanHalf), 0.5, maxTrim);
  const effRadius = trimDist * tanHalf;
  // Circular arc cubic handle factor for subtended sweep angle alpha = PI - theta
  const sweep = Math.PI - theta;
  const kappa = (4 / 3) * Math.tan(sweep / 4);
  const handleLen = effRadius * kappa;

  const pInX = round2(curr.x + u1x * trimDist);
  const pInY = round2(curr.y + u1y * trimDist);
  const pOutX = round2(curr.x + u2x * trimDist);
  const pOutY = round2(curr.y + u2y * trimDist);

  const ptIn: AnchorPoint = {
    x: pInX,
    y: pInY,
    smooth: false,
    handleIn: curr.handleIn,
    handleOut: { dx: round2(-u1x * handleLen), dy: round2(-u1y * handleLen) },
  };
  const ptOut: AnchorPoint = {
    x: pOutX,
    y: pOutY,
    smooth: false,
    handleIn: { dx: round2(-u2x * handleLen), dy: round2(-u2y * handleLen) },
    handleOut: curr.handleOut,
  };

  const nextPts = [
    ...path.points.slice(0, pointIdx),
    ptIn,
    ptOut,
    ...path.points.slice(pointIdx + 1),
  ];
  return { ...path, points: nextPts };
}

/**
 * Translates a subset of anchor vertices on a VectorPath without disturbing unselected points.
 */
export function translateSelectedAnchors(
  obj: VectorObject,
  pointIndices: number[],
  dx: number,
  dy: number
): VectorObject {
  if (obj.type !== 'path' || pointIndices.length === 0) return obj;
  const idxSet = new Set(pointIndices);
  return {
    ...obj,
    points: obj.points.map((pt, idx) =>
      idxSet.has(idx)
        ? { ...pt, x: round2(pt.x + dx), y: round2(pt.y + dy) }
        : pt
    ),
  };
}

function colorDistanceRgb(hexA: string, hexB: string): number {
  const [r1, g1, b1] = hexToRgb01(hexA);
  const [r2, g2, b2] = hexToRgb01(hexB);
  // Return distance in 0..255 scale per channel average (max 441)
  return Math.hypot((r1 - r2) * 255, (g1 - g2) * 255, (b1 - b2) * 255);
}

/**
 * Magic Wand Tool (Y): selects all visible/unlocked objects matching seed fill/stroke within tolerance.
 */
export function findObjectsMatchingStyle(
  objects: VectorObject[],
  seedObj: VectorObject,
  tolerance = 32,
  layers?: { id: string; visible: boolean; locked: boolean }[]
): string[] {
  const layerMap = new Map(layers?.map((l) => [l.id, l]) ?? []);
  const seedFill = seedObj.fill ? normalizeColor(seedObj.fill) : null;
  const seedStroke = seedObj.stroke ? normalizeColor(seedObj.stroke) : null;

  return objects
    .filter((o) => {
      const l = layerMap.get(o.layerId);
      if (!o.visible || o.locked || (l && (!l.visible || l.locked))) return false;
      const oFill = o.fill ? normalizeColor(o.fill) : null;
      if (seedFill && oFill) {
        return colorDistanceRgb(seedFill, oFill) <= tolerance;
      }
      if (!seedFill && !oFill && seedStroke) {
        const oStroke = o.stroke ? normalizeColor(o.stroke) : null;
        return oStroke ? colorDistanceRgb(seedStroke, oStroke) <= tolerance : false;
      }
      return seedFill === oFill;
    })
    .map((o) => o.id);
}

function pointInFreehandPoly(pt: { x: number; y: number }, poly: Array<{ x: number; y: number }>): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi || 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Lasso Tool (Q): selects visible/unlocked objects whose center, vertices, or corners fall inside lasso polygon.
 */
export function findObjectsIntersectingPolygon(
  objects: VectorObject[],
  poly: Array<{ x: number; y: number }>,
  layers?: { id: string; visible: boolean; locked: boolean }[]
): string[] {
  if (poly.length < 3) return [];
  const layerMap = new Map(layers?.map((l) => [l.id, l]) ?? []);

  return objects
    .filter((o) => {
      const l = layerMap.get(o.layerId);
      if (!o.visible || o.locked || (l && (!l.visible || l.locked))) return false;
      const b = getObjectBounds(o);
      const probes: Array<{ x: number; y: number }> = [
        { x: b.x + b.width / 2, y: b.y + b.height / 2 },
        { x: b.x, y: b.y },
        { x: b.x + b.width, y: b.y },
        { x: b.x + b.width, y: b.y + b.height },
        { x: b.x, y: b.y + b.height },
      ];
      if (o.type === 'path') {
        for (const p of o.points) probes.push({ x: p.x, y: p.y });
      }
      return probes.some((pt) => pointInFreehandPoly(pt, poly));
    })
    .map((o) => o.id);
}


