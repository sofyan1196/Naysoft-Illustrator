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
  patch: Partial<
    Pick<
      GradientMeshNode,
      'x' | 'y' | 'color' | 'opacity' | 'handleLeft' | 'handleRight' | 'handleUp' | 'handleDown'
    >
  >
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

function mixColors(hexA: string, hexB: string, t: number): string {
  const [r0, g0, b0] = hexToRgbTuple(hexA);
  const [r1, g1, b1] = hexToRgbTuple(hexB);
  return rgbTupleToHex(r0 + (r1 - r0) * t, g0 + (g1 - g0) * t, b0 + (b1 - b0) * t);
}

function reindexMeshNodes(nodes: GradientMeshNode[], rows: number, cols: number): GradientMeshNode[] {
  return nodes
    .slice()
    .sort((a, b) => (a.row !== b.row ? a.row - b.row : a.col - b.col))
    .map((n, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      return {
        ...n,
        id: `mn_${r}_${c}`,
        row: r,
        col: c,
      };
    })
    .slice(0, rows * cols);
}

export function addMeshRow(obj: VectorObject): VectorObject {
  const mesh = obj.gradientMesh;
  if (!mesh || mesh.rows >= 8) return obj;
  const insertAfter = Math.floor((mesh.rows - 2) / 2);
  const newNodes: GradientMeshNode[] = [];
  for (let r = 0; r < mesh.rows; r++) {
    for (let c = 0; c < mesh.cols; c++) {
      newNodes.push(getNodeAt(mesh, r, c));
    }
    if (r === insertAfter) {
      for (let c = 0; c < mesh.cols; c++) {
        const a = getNodeAt(mesh, r, c);
        const b = getNodeAt(mesh, r + 1, c);
        newNodes.push({
          id: `mn_new_${c}`,
          row: r + 1,
          col: c,
          x: round2((a.x + b.x) / 2),
          y: round2((a.y + b.y) / 2),
          color: mixColors(a.color, b.color, 0.5),
          opacity: round2((a.opacity + b.opacity) / 2),
        });
      }
    }
  }
  const nextRows = mesh.rows + 1;
  return {
    ...obj,
    gradientMesh: {
      rows: nextRows,
      cols: mesh.cols,
      nodes: reindexMeshNodes(
        newNodes.map((n, i) => ({
          ...n,
          row: Math.floor(i / mesh.cols),
          col: i % mesh.cols,
        })),
        nextRows,
        mesh.cols
      ),
    },
  };
}

export function removeMeshRow(obj: VectorObject): VectorObject {
  const mesh = obj.gradientMesh;
  if (!mesh || mesh.rows <= 2) return obj;
  const removeIdx = Math.floor(mesh.rows / 2);
  const kept = mesh.nodes
    .filter((n) => n.row !== removeIdx)
    .map((n) => ({
      ...n,
      row: n.row > removeIdx ? n.row - 1 : n.row,
    }));
  const nextRows = mesh.rows - 1;
  return {
    ...obj,
    gradientMesh: {
      rows: nextRows,
      cols: mesh.cols,
      nodes: reindexMeshNodes(kept, nextRows, mesh.cols),
    },
  };
}

export function addMeshCol(obj: VectorObject): VectorObject {
  const mesh = obj.gradientMesh;
  if (!mesh || mesh.cols >= 8) return obj;
  const insertAfter = Math.floor((mesh.cols - 2) / 2);
  const nextCols = mesh.cols + 1;
  const newNodes: GradientMeshNode[] = [];
  for (let r = 0; r < mesh.rows; r++) {
    let outCol = 0;
    for (let c = 0; c < mesh.cols; c++) {
      const curr = getNodeAt(mesh, r, c);
      newNodes.push({ ...curr, row: r, col: outCol++ });
      if (c === insertAfter) {
        const next = getNodeAt(mesh, r, c + 1);
        newNodes.push({
          id: `mn_new_${r}_${outCol}`,
          row: r,
          col: outCol++,
          x: round2((curr.x + next.x) / 2),
          y: round2((curr.y + next.y) / 2),
          color: mixColors(curr.color, next.color, 0.5),
          opacity: round2((curr.opacity + next.opacity) / 2),
        });
      }
    }
  }
  return {
    ...obj,
    gradientMesh: {
      rows: mesh.rows,
      cols: nextCols,
      nodes: reindexMeshNodes(newNodes, mesh.rows, nextCols),
    },
  };
}

export function removeMeshCol(obj: VectorObject): VectorObject {
  const mesh = obj.gradientMesh;
  if (!mesh || mesh.cols <= 2) return obj;
  const removeIdx = Math.floor(mesh.cols / 2);
  const nextCols = mesh.cols - 1;
  const kept = mesh.nodes
    .filter((n) => n.col !== removeIdx)
    .map((n) => ({
      ...n,
      col: n.col > removeIdx ? n.col - 1 : n.col,
    }));
  return {
    ...obj,
    gradientMesh: {
      rows: mesh.rows,
      cols: nextCols,
      nodes: reindexMeshNodes(kept, mesh.rows, nextCols),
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

function evalCubicEdge(
  p0: { x: number; y: number },
  h0: { dx: number; dy: number } | undefined,
  p1: { x: number; y: number },
  h1: { dx: number; dy: number } | undefined,
  t: number
): { x: number; y: number } {
  if (!h0 && !h1) {
    return {
      x: p0.x + (p1.x - p0.x) * t,
      y: p0.y + (p1.y - p0.y) * t,
    };
  }
  const c1x = p0.x + (h0?.dx ?? (p1.x - p0.x) / 3);
  const c1y = p0.y + (h0?.dy ?? (p1.y - p0.y) / 3);
  const c2x = p1.x + (h1?.dx ?? (p0.x - p1.x) / 3);
  const c2y = p1.y + (h1?.dy ?? (p0.y - p1.y) / 3);
  const mt = 1 - t;
  return {
    x: mt * mt * mt * p0.x + 3 * mt * mt * t * c1x + 3 * mt * t * t * c2x + t * t * t * p1.x,
    y: mt * mt * mt * p0.y + 3 * mt * mt * t * c1y + 3 * mt * t * t * c2y + t * t * t * p1.y,
  };
}

function evalCoonsPatchPoint(
  n00: GradientMeshNode,
  n10: GradientMeshNode,
  n01: GradientMeshNode,
  n11: GradientMeshNode,
  u: number,
  v: number
): { x: number; y: number } {
  const hasHandles = Boolean(
    n00.handleRight ||
      n10.handleLeft ||
      n01.handleRight ||
      n11.handleLeft ||
      n00.handleDown ||
      n01.handleUp ||
      n10.handleDown ||
      n11.handleUp
  );
  if (!hasHandles) {
    const w00 = (1 - u) * (1 - v);
    const w10 = u * (1 - v);
    const w01 = (1 - u) * v;
    const w11 = u * v;
    return {
      x: round2(n00.x * w00 + n10.x * w10 + n01.x * w01 + n11.x * w11),
      y: round2(n00.y * w00 + n10.y * w10 + n01.y * w01 + n11.y * w11),
    };
  }

  const top = evalCubicEdge(n00, n00.handleRight, n10, n10.handleLeft, u);
  const bottom = evalCubicEdge(n01, n01.handleRight, n11, n11.handleLeft, u);
  const left = evalCubicEdge(n00, n00.handleDown, n01, n01.handleUp, v);
  const right = evalCubicEdge(n10, n10.handleDown, n11, n11.handleUp, v);

  const w00 = (1 - u) * (1 - v);
  const w10 = u * (1 - v);
  const w01 = (1 - u) * v;
  const w11 = u * v;
  const biX = n00.x * w00 + n10.x * w10 + n01.x * w01 + n11.x * w11;
  const biY = n00.y * w00 + n10.y * w10 + n01.y * w01 + n11.y * w11;

  return {
    x: round2(top.x * (1 - v) + bottom.x * v + left.x * (1 - u) + right.x * u - biX),
    y: round2(top.y * (1 - v) + bottom.y * v + left.y * (1 - u) + right.y * u - biY),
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

          const q00 = evalCoonsPatchPoint(n00, n10, n01, n11, u0, v0);
          const q10 = evalCoonsPatchPoint(n00, n10, n01, n11, u1, v0);
          const q11 = evalCoonsPatchPoint(n00, n10, n01, n11, u1, v1);
          const q01 = evalCoonsPatchPoint(n00, n10, n01, n11, u0, v1);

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
