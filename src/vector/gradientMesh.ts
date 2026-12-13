import {
  clamp,
  convertObjectToPath,
  getObjectBounds,
  round2,
  uid,
} from './geometry';
import {
  GradientMeshData,
  GradientMeshNode,
  VectorObject,
  VectorPath,
} from './types';

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) || 0;
    const g = parseInt(clean[1] + clean[1], 16) || 0;
    const b = parseInt(clean[2] + clean[2], 16) || 0;
    return [r, g, b];
  }
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return [r, g, b];
}

function rgbTupleToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function lightenHex(hex: string, ratio: number): string {
  const [r, g, b] = hexToRgbTuple(hex);
  return rgbTupleToHex(
    r + (255 - r) * ratio,
    g + (255 - g) * ratio,
    b + (255 - b) * ratio
  );
}

function darkenHex(hex: string, ratio: number): string {
  const [r, g, b] = hexToRgbTuple(hex);
  return rgbTupleToHex(r * (1 - ratio), g * (1 - ratio), b * (1 - ratio));
}

export function createGradientMeshFromObject(
  obj: VectorObject,
  rows = 3,
  cols = 3
): VectorObject {
  if (obj.type === 'text' || obj.type === 'image' || obj.type === 'symbol') return obj;
  const rCount = clamp(Math.round(rows), 2, 6);
  const cCount = clamp(Math.round(cols), 2, 6);
  const b = getObjectBounds(obj);
  const baseColor = obj.gradient?.stops[0]?.color ?? obj.fill ?? '#2F80ED';
  const secondaryColor =
    obj.gradient?.stops[obj.gradient.stops.length - 1]?.color ?? darkenHex(baseColor, 0.35);
  const highlightColor = lightenHex(baseColor, 0.55);

  const nodes: GradientMeshNode[] = [];
  for (let r = 0; r < rCount; r++) {
    const v = r / (rCount - 1);
    for (let c = 0; c < cCount; c++) {
      const u = c / (cCount - 1);
      const isCenter =
        r > 0 && r < rCount - 1 && c > 0 && c < cCount - 1;
      const isHighlight = (u <= 0.5 && v <= 0.5 && isCenter) || (r === 0 && c === 0);
      const nodeColor = isHighlight
        ? highlightColor
        : r === rCount - 1 || c === cCount - 1
        ? secondaryColor
        : baseColor;
      nodes.push({
        id: `mn_${r}_${c}`,
        row: r,
        col: c,
        x: round2(b.x + u * b.width),
        y: round2(b.y + v * b.height),
        color: nodeColor,
        opacity: 1,
      });
    }
  }

  return {
    ...obj,
    gradient: null,
    gradientMesh: {
      rows: rCount,
      cols: cCount,
      nodes,
    },
  };
}

export function updateMeshNode(
  obj: VectorObject,
  nodeId: string,
  patch: Partial<Pick<GradientMeshNode, 'x' | 'y' | 'color' | 'opacity'>>
): VectorObject {
  if (!obj.gradientMesh) return obj;
  return {
    ...obj,
    gradientMesh: {
      ...obj.gradientMesh,
      nodes: obj.gradientMesh.nodes.map((n) =>
        n.id === nodeId
          ? {
              ...n,
              ...patch,
              x: patch.x !== undefined ? round2(patch.x) : n.x,
              y: patch.y !== undefined ? round2(patch.y) : n.y,
              opacity: patch.opacity !== undefined ? clamp(patch.opacity, 0, 1) : n.opacity,
            }
          : n
      ),
    },
  };
}

export interface MeshPatchQuad {
  points: Array<{ x: number; y: number }>;
  fill: string;
  opacity: number;
}

function getNodeAt(mesh: GradientMeshData, row: number, col: number): GradientMeshNode {
  return (
    mesh.nodes.find((n) => n.row === row && n.col === col) ??
    mesh.nodes[0] ?? { id: 'mn_0_0', row: 0, col: 0, x: 0, y: 0, color: '#2F80ED', opacity: 1 }
  );
}

function bilerpColor(
  c00: string,
  c10: string,
  c01: string,
  c11: string,
  u: number,
  v: number
): string {
  const [r00, g00, b00] = hexToRgbTuple(c00);
  const [r10, g10, b10] = hexToRgbTuple(c10);
  const [r01, g01, b01] = hexToRgbTuple(c01);
  const [r11, g11, b11] = hexToRgbTuple(c11);

  const w00 = (1 - u) * (1 - v);
  const w10 = u * (1 - v);
  const w01 = (1 - u) * v;
  const w11 = u * v;

  return rgbTupleToHex(
    r00 * w00 + r10 * w10 + r01 * w01 + r11 * w11,
    g00 * w00 + g10 * w10 + g01 * w01 + g11 * w11,
    b00 * w00 + b10 * w10 + b01 * w01 + b11 * w11
  );
}

function bilerpPoint(
  p00: { x: number; y: number },
  p10: { x: number; y: number },
  p01: { x: number; y: number },
  p11: { x: number; y: number },
  u: number,
  v: number
): { x: number; y: number } {
  const w00 = (1 - u) * (1 - v);
  const w10 = u * (1 - v);
  const w01 = (1 - u) * v;
  const w11 = u * v;
  return {
    x: round2(p00.x * w00 + p10.x * w10 + p01.x * w01 + p11.x * w11),
    y: round2(p00.y * w00 + p10.y * w10 + p01.y * w01 + p11.y * w11),
  };
}

export function generateGradientMeshPatches(
  mesh: GradientMeshData,
  subdivisions = 6
): MeshPatchQuad[] {
  const steps = clamp(Math.round(subdivisions), 2, 12);
  const patches: MeshPatchQuad[] = [];
  // Slight pad (1.5%) in u/v prevents subpixel hairline seams between adjacent quads
  const pad = 0.015;

  for (let r = 0; r < mesh.rows - 1; r++) {
    for (let c = 0; c < mesh.cols - 1; c++) {
      const n00 = getNodeAt(mesh, r, c);
      const n10 = getNodeAt(mesh, r, c + 1);
      const n01 = getNodeAt(mesh, r + 1, c);
      const n11 = getNodeAt(mesh, r + 1, c + 1);

      for (let sr = 0; sr < steps; sr++) {
        const v0 = Math.max(0, sr / steps - pad);
        const v1 = Math.min(1, (sr + 1) / steps + pad);
        const vc = (sr + 0.5) / steps;
        for (let sc = 0; sc < steps; sc++) {
          const u0 = Math.max(0, sc / steps - pad);
          const u1 = Math.min(1, (sc + 1) / steps + pad);
          const uc = (sc + 0.5) / steps;

          const q00 = bilerpPoint(n00, n10, n01, n11, u0, v0);
          const q10 = bilerpPoint(n00, n10, n01, n11, u1, v0);
          const q11 = bilerpPoint(n00, n10, n01, n11, u1, v1);
          const q01 = bilerpPoint(n00, n10, n01, n11, u0, v1);

          const fill = bilerpColor(n00.color, n10.color, n01.color, n11.color, uc, vc);
          const opacity = round2(
            n00.opacity * (1 - uc) * (1 - vc) +
              n10.opacity * uc * (1 - vc) +
              n01.opacity * (1 - uc) * vc +
              n11.opacity * uc * vc
          );

          patches.push({
            points: [q00, q10, q11, q01],
            fill,
            opacity,
          });
        }
      }
    }
  }

  return patches;
}

export function expandGradientMeshToPaths(obj: VectorObject): VectorPath[] {
  if (!obj.gradientMesh || obj.type === 'text' || obj.type === 'image' || obj.type === 'symbol') {
    return obj.type === 'path' ? [obj] : [convertObjectToPath(obj)];
  }

  const clipGroupId = uid('meshclip');
  const baseMaskPath = convertObjectToPath({
    ...obj,
    gradientMesh: null,
  });

  const clipMask: VectorPath = {
    ...baseMaskPath,
    id: uid('mask'),
    name: `${obj.name} Mesh Clip`,
    fill: null,
    gradient: null,
    stroke: null,
    strokeWidth: 0,
    isClipMask: true,
    clipGroupId,
    gradientMesh: null,
  };

  const patches = generateGradientMeshPatches(obj.gradientMesh, 4);
  const patchPaths: VectorPath[] = patches.map((patch, idx) => ({
    id: uid('mp'),
    type: 'path',
    name: `${obj.name} Mesh #${idx + 1}`,
    points: patch.points.map((p) => ({ x: p.x, y: p.y })),
    closed: true,
    fill: patch.fill,
    gradient: null,
    stroke: null,
    strokeWidth: 0,
    opacity: round2(patch.opacity * obj.opacity),
    rotation: 0,
    visible: obj.visible,
    locked: obj.locked,
    layerId: obj.layerId,
    groupId: obj.groupId ?? null,
    clipGroupId,
    isClipMask: false,
  }));

  return [clipMask, ...patchPaths];
}
