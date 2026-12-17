import {
  clamp,
  convertObjectToPath,
  getMultiBounds,
  getObjectBounds,
  round2,
  uid,
} from './geometry';
import {
  AnchorPoint,
  BoundingBox,
  EnvelopeDistortConfig,
  LiquifyMode,
  VectorObject,
  VectorPath,
  VectorText,
  WarpPresetId,
} from './types';

export const WARP_PRESETS: Array<{ id: WarpPresetId; name: string }> = [
  { id: 'arc', name: 'Arc' },
  { id: 'arcLower', name: 'Arc Lower' },
  { id: 'arcUpper', name: 'Arc Upper' },
  { id: 'arch', name: 'Arch' },
  { id: 'bulge', name: 'Bulge' },
  { id: 'shellLower', name: 'Shell Lower' },
  { id: 'shellUpper', name: 'Shell Upper' },
  { id: 'flag', name: 'Flag' },
  { id: 'wave', name: 'Wave' },
  { id: 'fish', name: 'Fish' },
  { id: 'rise', name: 'Rise' },
  { id: 'fisheye', name: 'Fisheye' },
  { id: 'inflate', name: 'Inflate' },
  { id: 'squeeze', name: 'Squeeze' },
  { id: 'twist', name: 'Twist' },
];

export const LIQUIFY_MODES: Array<{ id: LiquifyMode; label: string; hint: string }> = [
  { id: 'warp', label: 'Warp', hint: 'Dorong & tarik kontur objek mengikuti arah sapuan kuas' },
  { id: 'twirl', label: 'Twirl', hint: 'Putar kurva secara spiral (tahan Alt untuk balik arah)' },
  { id: 'pucker', label: 'Pucker', hint: 'Tarik titik kurva mengerucut ke pusat kuas' },
  { id: 'bloat', label: 'Bloat', hint: 'Kembungkan titik ke luar menjauhi pusat kuas' },
  { id: 'scallop', label: 'Scallop', hint: 'Bentuk lekukan tepi kerang berirama di sekitar kuas' },
  { id: 'crystallize', label: 'Crystallize', hint: 'Pecahkan tepi menjadi gerigi runcing seperti kristal' },
  { id: 'wrinkle', label: 'Wrinkle', hint: 'Buat kerutan & lipatan mikro organik di sepanjang kurva' },
];

function splitBezierSegmentAtHalf(
  a: AnchorPoint,
  b: AnchorPoint
): [AnchorPoint, AnchorPoint, AnchorPoint] {
  if (!a.handleOut && !b.handleIn) {
    const mid: AnchorPoint = {
      x: round2((a.x + b.x) / 2),
      y: round2((a.y + b.y) / 2),
      smooth: false,
    };
    return [a, mid, b];
  }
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

  const nextA: AnchorPoint = {
    ...a,
    handleOut: { dx: round2(q0.x - p0.x), dy: round2(q0.y - p0.y) },
  };
  const mid: AnchorPoint = {
    x: m.x,
    y: m.y,
    handleIn: { dx: round2(r0.x - m.x), dy: round2(r0.y - m.y) },
    handleOut: { dx: round2(r1.x - m.x), dy: round2(r1.y - m.y) },
    smooth: true,
  };
  const nextB: AnchorPoint = {
    ...b,
    handleIn: { dx: round2(q2.x - p3.x), dy: round2(q2.y - p3.y) },
  };
  return [nextA, mid, nextB];
}

export function subdivideAnchorRing(
  pts: AnchorPoint[],
  closed: boolean,
  maxSegLen = 20,
  maxTotalPts = 220
): AnchorPoint[] {
  if (pts.length < 2) return pts;
  let current: AnchorPoint[] = pts.map((p) => ({
    ...p,
    handleIn: p.handleIn ? { ...p.handleIn } : undefined,
    handleOut: p.handleOut ? { ...p.handleOut } : undefined,
  }));

  for (let pass = 0; pass < 4; pass++) {
    if (current.length >= maxTotalPts) break;
    const out: AnchorPoint[] = [];
    let didSplit = false;
    const count = closed ? current.length : current.length - 1;

    for (let i = 0; i < current.length; i++) {
      out.push(current[i]);
      if (i < count && out.length < maxTotalPts) {
        const a = current[i];
        const b = current[(i + 1) % current.length];
        const chord = Math.hypot(b.x - a.x, b.y - a.y);
        const handleReach =
          Math.hypot(a.handleOut?.dx ?? 0, a.handleOut?.dy ?? 0) +
          Math.hypot(b.handleIn?.dx ?? 0, b.handleIn?.dy ?? 0);
        if (chord + handleReach * 0.35 > maxSegLen) {
          const [na, mid, nb] = splitBezierSegmentAtHalf(out[out.length - 1], b);
          out[out.length - 1] = na;
          out.push(mid);
          if (i + 1 < current.length) {
            current[i + 1] = nb;
          } else if (closed && out.length > 0) {
            out[0] = { ...out[0], handleIn: nb.handleIn };
          }
          didSplit = true;
        }
      }
    }
    current = out;
    if (!didSplit) break;
  }
  return current;
}

function bakeObjectRotationToPath(obj: VectorObject): VectorPath {
  const path = convertObjectToPath(obj);
  if (!obj.rotation) return { ...path, rotation: 0 };
  const b = getObjectBounds(obj);
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  const rad = (obj.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rotRing = (pts: AnchorPoint[]) =>
    pts.map((p) => ({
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

  return {
    ...path,
    rotation: 0,
    points: rotRing(path.points),
    holes: path.holes?.map(rotRing),
  };
}

function mapAnchorRing(
  pts: AnchorPoint[],
  mapper: (x: number, y: number) => { x: number; y: number }
): AnchorPoint[] {
  return pts.map((p) => {
    const mp = mapper(p.x, p.y);
    let handleIn: AnchorPoint['handleIn'];
    let handleOut: AnchorPoint['handleOut'];
    if (p.handleIn) {
      const mIn = mapper(p.x + p.handleIn.dx, p.y + p.handleIn.dy);
      handleIn = { dx: round2(mIn.x - mp.x), dy: round2(mIn.y - mp.y) };
    }
    if (p.handleOut) {
      const mOut = mapper(p.x + p.handleOut.dx, p.y + p.handleOut.dy);
      handleOut = { dx: round2(mOut.x - mp.x), dy: round2(mOut.y - mp.y) };
    }
    return {
      ...p,
      x: round2(mp.x),
      y: round2(mp.y),
      handleIn,
      handleOut,
    };
  });
}

function solveLinear8(A: number[][], b: number[]): number[] | null {
  const n = 8;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    }
    if (Math.abs(M[pivot][col]) < 1e-10) return null;
    const tmp = M[col];
    M[col] = M[pivot];
    M[pivot] = tmp;

    const div = M[col][col];
    for (let j = col; j <= n; j++) M[col][j] /= div;

    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      for (let j = col; j <= n; j++) {
        M[r][j] -= factor * M[col][j];
      }
    }
  }
  return M.map((row) => row[n]);
}

export type QuadCorners = [
  { x: number; y: number }, // Top-Left
  { x: number; y: number }, // Top-Right
  { x: number; y: number }, // Bottom-Right
  { x: number; y: number }, // Bottom-Left
];

export function boxToQuad(box: BoundingBox): QuadCorners {
  return [
    { x: box.x, y: box.y },
    { x: box.x + box.width, y: box.y },
    { x: box.x + box.width, y: box.y + box.height },
    { x: box.x, y: box.y + box.height },
  ];
}

export function createQuadMapper(
  srcBox: BoundingBox,
  dstQuad: QuadCorners
): (x: number, y: number) => { x: number; y: number } {
  const w = Math.max(1e-3, srcBox.width);
  const h = Math.max(1e-3, srcBox.height);
  const unitSrc = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
  ];

  const A: number[][] = [];
  const rhs: number[] = [];
  for (let i = 0; i < 4; i++) {
    const u = unitSrc[i].x;
    const v = unitSrc[i].y;
    const X = dstQuad[i].x;
    const Y = dstQuad[i].y;
    A.push([u, v, 1, 0, 0, 0, -u * X, -v * X]);
    rhs.push(X);
    A.push([0, 0, 0, u, v, 1, -u * Y, -v * Y]);
    rhs.push(Y);
  }

  const sol = solveLinear8(A, rhs);
  if (!sol) {
    return (x: number, y: number) => {
      const u = (x - srcBox.x) / w;
      const v = (y - srcBox.y) / h;
      const topX = dstQuad[0].x + (dstQuad[1].x - dstQuad[0].x) * u;
      const topY = dstQuad[0].y + (dstQuad[1].y - dstQuad[0].y) * u;
      const botX = dstQuad[3].x + (dstQuad[2].x - dstQuad[3].x) * u;
      const botY = dstQuad[3].y + (dstQuad[2].y - dstQuad[3].y) * u;
      return {
        x: topX + (botX - topX) * v,
        y: topY + (botY - topY) * v,
      };
    };
  }

  const [a, b, c, d, e, f, g, hh] = sol;
  return (x: number, y: number) => {
    const u = (x - srcBox.x) / w;
    const v = (y - srcBox.y) / h;
    const denom = g * u + hh * v + 1;
    if (Math.abs(denom) < 1e-4) {
      return { x, y };
    }
    return {
      x: (a * u + b * v + c) / denom,
      y: (d * u + e * v + f) / denom,
    };
  };
}

export function applyQuadTransform(
  obj: VectorObject,
  srcBox: BoundingBox,
  dstQuad: QuadCorners
): VectorObject {
  if (obj.type === 'text' || obj.type === 'image' || obj.type === 'symbol') return obj;
  const baked = bakeObjectRotationToPath(obj);
  const subPts = subdivideAnchorRing(baked.points, baked.closed, 24, 140);
  const subHoles = baked.holes?.map((h) => subdivideAnchorRing(h, true, 24, 120));
  const mapper = createQuadMapper(srcBox, dstQuad);
  const nextPts = mapAnchorRing(subPts, mapper);
  const nextHoles = subHoles?.map((h) => mapAnchorRing(h, mapper));

  let nextMesh = baked.gradientMesh ?? null;
  if (nextMesh) {
    nextMesh = {
      ...nextMesh,
      nodes: nextMesh.nodes.map((node) => {
        const mapped = mapper(node.x, node.y);
        return { ...node, x: round2(mapped.x), y: round2(mapped.y) };
      }),
    };
  }

  return {
    ...baked,
    points: nextPts,
    holes: nextHoles,
    gradientMesh: nextMesh,
  };
}

export function buildPerspectivePresetQuad(
  box: BoundingBox,
  preset: 'left' | 'right' | 'top' | 'bottom' | 'shearX' | 'shearY',
  ratio = 0.22
): QuadCorners {
  const [tl, tr, br, bl] = boxToQuad(box);
  const r = clamp(ratio, -0.45, 0.45);
  const dx = box.width * Math.abs(r);
  const dy = box.height * Math.abs(r);

  if (preset === 'top') {
    return [{ x: tl.x + dx, y: tl.y }, { x: tr.x - dx, y: tr.y }, br, bl];
  }
  if (preset === 'bottom') {
    return [tl, tr, { x: br.x - dx, y: br.y }, { x: bl.x + dx, y: bl.y }];
  }
  if (preset === 'left') {
    return [{ x: tl.x, y: tl.y + dy }, tr, br, { x: bl.x, y: bl.y - dy }];
  }
  if (preset === 'right') {
    return [tl, { x: tr.x, y: tr.y + dy }, { x: br.x, y: br.y - dy }, bl];
  }
  if (preset === 'shearX') {
    return [
      { x: tl.x + dx, y: tl.y },
      { x: tr.x + dx, y: tr.y },
      { x: br.x - dx, y: br.y },
      { x: bl.x - dx, y: bl.y },
    ];
  }
  return [
    { x: tl.x, y: tl.y - dy },
    { x: tr.x, y: tr.y + dy },
    { x: br.x, y: br.y + dy },
    { x: bl.x, y: bl.y - dy },
  ];
}

export function createDefaultEnvelopeMeshPoints(
  box: BoundingBox,
  rows = 3,
  cols = 3
): Array<{ x: number; y: number }> {
  const rCount = clamp(Math.round(rows), 2, 5);
  const cCount = clamp(Math.round(cols), 2, 5);
  const pts: Array<{ x: number; y: number }> = [];
  for (let r = 0; r < rCount; r++) {
    const v = r / (rCount - 1);
    for (let c = 0; c < cCount; c++) {
      const u = c / (cCount - 1);
      pts.push({
        x: round2(box.x + u * box.width),
        y: round2(box.y + v * box.height),
      });
    }
  }
  return pts;
}

function evalCatmullRom1D(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function evaluateEnvelopeMeshGrid(
  controlPoints: Array<{ x: number; y: number }>,
  rows: number,
  cols: number,
  uIn: number,
  vIn: number
): { x: number; y: number } {
  const u = clamp(uIn, -0.25, 1.25);
  const v = clamp(vIn, -0.25, 1.25);
  const getPt = (r: number, c: number) => {
    const rr = clamp(r, 0, rows - 1);
    const cc = clamp(c, 0, cols - 1);
    return controlPoints[rr * cols + cc] ?? { x: 0, y: 0 };
  };

  const uScaled = clamp(u, 0, 1) * (cols - 1);
  const vScaled = clamp(v, 0, 1) * (rows - 1);
  const cIdx = Math.min(cols - 2, Math.floor(uScaled));
  const rIdx = Math.min(rows - 2, Math.floor(vScaled));
  const tu = uScaled - cIdx;
  const tv = vScaled - rIdx;

  const rowX: number[] = [];
  const rowY: number[] = [];
  for (let dr = -1; dr <= 2; dr++) {
    const p0 = getPt(rIdx + dr, cIdx - 1);
    const p1 = getPt(rIdx + dr, cIdx);
    const p2 = getPt(rIdx + dr, cIdx + 1);
    const p3 = getPt(rIdx + dr, cIdx + 2);
    rowX.push(evalCatmullRom1D(p0.x, p1.x, p2.x, p3.x, tu));
    rowY.push(evalCatmullRom1D(p0.y, p1.y, p2.y, p3.y, tu));
  }

  return {
    x: evalCatmullRom1D(rowX[0], rowX[1], rowX[2], rowX[3], tv),
    y: evalCatmullRom1D(rowY[0], rowY[1], rowY[2], rowY[3], tv),
  };
}

export function evaluateWarpPresetNormalized(
  preset: WarpPresetId,
  uIn: number,
  vIn: number,
  bendPct: number,
  hDistortPct: number,
  vDistortPct: number,
  orientation: 'horizontal' | 'vertical' = 'horizontal',
  spanAspect = 1
): { u: number; v: number } {
  const u = orientation === 'vertical' ? vIn : uIn;
  const v = orientation === 'vertical' ? uIn : vIn;

  const b = clamp(bendPct, -100, 100) / 100;
  const hd = clamp(hDistortPct, -100, 100) / 100;
  const vd = clamp(vDistortPct, -100, 100) / 100;
  const safeAspect = Math.max(0.15, spanAspect);
  const bendScale = Math.max(1, Math.min(8, safeAspect * 0.9));

  const nx = u * 2 - 1; // [-1..1]
  const ny = v * 2 - 1; // [-1..1]

  let wx = nx;
  let wy = ny;

  switch (preset) {
    case 'arc': {
      if (Math.abs(b) > 1e-4) {
        const thetaMax = Math.abs(b) * (Math.PI * 0.5);
        const halfCross = 1 / safeAspect;
        const rMid = Math.max(halfCross * 1.15, 1 / thetaMax);
        const angle = nx * thetaMax;
        const sagittaShift = 0.5 * rMid * (1 - Math.cos(thetaMax));
        if (b > 0) {
          const r = rMid - ny * halfCross;
          wx = r * Math.sin(angle);
          wy = (rMid - r * Math.cos(angle) - sagittaShift) / halfCross;
        } else {
          const r = rMid + ny * halfCross;
          wx = r * Math.sin(angle);
          wy = (-rMid + r * Math.cos(angle) + sagittaShift) / halfCross;
        }
      }
      break;
    }
    case 'arcLower': {
      const bottomWeight = clamp((ny + 1) / 2, 0, 1);
      const archCurve = 1 - nx * nx;
      wy = ny + b * 0.95 * bendScale * archCurve * bottomWeight;
      break;
    }
    case 'arcUpper': {
      const topWeight = clamp((1 - ny) / 2, 0, 1);
      const archCurve = 1 - nx * nx;
      wy = ny - b * 0.95 * bendScale * archCurve * topWeight;
      break;
    }
    case 'arch': {
      wy = ny - b * 0.9 * bendScale * Math.cos((nx * Math.PI) / 2);
      break;
    }
    case 'bulge': {
      const factorY = 1 + b * 0.85 * (1 - nx * nx);
      const factorX = 1 + b * 0.35 * (1 - ny * ny);
      wx = nx * factorX;
      wy = ny * factorY;
      break;
    }
    case 'shellLower': {
      const bottomWeight = clamp((ny + 1) / 2, 0, 1);
      const dome = Math.cos((nx * Math.PI) / 2);
      wy = ny + b * 0.95 * bendScale * dome * bottomWeight;
      wx = nx * (1 + b * 0.3 * bottomWeight * (1 - Math.abs(nx) * 0.35));
      break;
    }
    case 'shellUpper': {
      const topWeight = clamp((1 - ny) / 2, 0, 1);
      const dome = Math.cos((nx * Math.PI) / 2);
      wy = ny - b * 0.95 * bendScale * dome * topWeight;
      wx = nx * (1 + b * 0.3 * topWeight * (1 - Math.abs(nx) * 0.35));
      break;
    }
    case 'flag': {
      wy = ny + b * 0.78 * bendScale * Math.sin(nx * Math.PI);
      break;
    }
    case 'wave': {
      wy = ny + b * 0.65 * bendScale * Math.sin(nx * Math.PI * 1.5);
      wx = nx + b * 0.12 * Math.sin(ny * Math.PI);
      break;
    }
    case 'fish': {
      const squeeze = 1 - Math.abs(nx) * 0.68 * b;
      wy = ny * Math.max(0.2, squeeze) + b * 0.25 * bendScale * Math.sin(nx * Math.PI);
      break;
    }
    case 'rise': {
      wy = ny - b * 0.78 * bendScale * ((nx + 1) / 2 - 0.5);
      break;
    }
    case 'fisheye': {
      const r = Math.hypot(nx, ny);
      if (r > 1e-4) {
        const factor = Math.pow(clamp(r / Math.SQRT2, 0, 1.4), 1 - b * 0.72) * Math.SQRT2 / r;
        const mix = 1 + (factor - 1) * clamp(Math.abs(b) * 1.2, 0, 1);
        wx = nx * mix;
        wy = ny * mix;
      }
      break;
    }
    case 'inflate': {
      const r2 = Math.max(0, 1 - 0.42 * (nx * nx + ny * ny));
      wx = nx * (1 + b * 0.75 * r2);
      wy = ny * (1 + b * 0.75 * r2);
      break;
    }
    case 'squeeze': {
      const midPinch = 1 - b * 0.75 * (1 - nx * nx);
      const xFlare = 1 + b * 0.28 * Math.abs(nx);
      wx = nx * xFlare;
      wy = ny * Math.max(0.12, midPinch);
      break;
    }
    case 'twist': {
      const r = Math.hypot(nx, ny);
      const falloff = Math.max(0, 1 - r * 0.38);
      const angle = b * 1.75 * falloff;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      wx = nx * cos - ny * sin;
      wy = nx * sin + ny * cos;
      break;
    }
  }

  wx = wx * (1 + vd * 0.35 * ny) + hd * 0.35 * ny;
  wy = wy * (1 + hd * 0.35 * nx) + vd * 0.25 * nx;

  const outU = (wx + 1) / 2;
  const outV = (wy + 1) / 2;

  return orientation === 'vertical'
    ? { u: outV, v: outU }
    : { u: outU, v: outV };
}

export function applyEnvelopeToObject(
  obj: VectorObject,
  config: Omit<EnvelopeDistortConfig, 'sourceBounds' | 'sourceObject'> & {
    sourceBounds?: BoundingBox;
    sourceObject?: VectorObject;
  }
): VectorObject {
  if (obj.type === 'text' || obj.type === 'image' || obj.type === 'symbol') return obj;

  const sourceObj = config.sourceObject ?? obj.envelope?.sourceObject ?? obj;
  const cleanSource: VectorObject = {
    ...sourceObj,
    envelope: null,
  };
  const sourceBounds =
    config.sourceBounds ?? obj.envelope?.sourceBounds ?? getObjectBounds(cleanSource);
  const w = Math.max(1e-3, sourceBounds.width);
  const h = Math.max(1e-3, sourceBounds.height);

  const baked = bakeObjectRotationToPath(cleanSource);
  const subPts = subdivideAnchorRing(baked.points, baked.closed, 16, 180);
  const subHoles = baked.holes?.map((ring) => subdivideAnchorRing(ring, true, 16, 140));

  const rows = clamp(Math.round(config.rows || 3), 2, 5);
  const cols = clamp(Math.round(config.cols || 3), 2, 5);
  const controlPoints =
    config.controlPoints && config.controlPoints.length === rows * cols
      ? config.controlPoints
      : createDefaultEnvelopeMeshPoints(sourceBounds, rows, cols);
  const orientation = config.orientation ?? 'horizontal';
  const spanAspect = orientation === 'vertical' ? h / w : w / h;

  const mapper =
    config.mode === 'mesh'
      ? (x: number, y: number) => {
          const u = (x - sourceBounds.x) / w;
          const v = (y - sourceBounds.y) / h;
          return evaluateEnvelopeMeshGrid(controlPoints, rows, cols, u, v);
        }
      : (x: number, y: number) => {
          const u = (x - sourceBounds.x) / w;
          const v = (y - sourceBounds.y) / h;
          const warped = evaluateWarpPresetNormalized(
            config.preset ?? 'arc',
            u,
            v,
            config.bend,
            config.hDistort,
            config.vDistort,
            orientation,
            spanAspect
          );
          return {
            x: sourceBounds.x + warped.u * w,
            y: sourceBounds.y + warped.v * h,
          };
        };

  const nextPts = mapAnchorRing(subPts, mapper);
  const nextHoles = subHoles?.map((ring) => mapAnchorRing(ring, mapper));

  let nextMesh = baked.gradientMesh ?? null;
  if (nextMesh) {
    nextMesh = {
      ...nextMesh,
      nodes: nextMesh.nodes.map((node) => {
        const mapped = mapper(node.x, node.y);
        return { ...node, x: round2(mapped.x), y: round2(mapped.y) };
      }),
    };
  }

  return {
    ...baked,
    points: nextPts,
    holes: nextHoles,
    gradientMesh: nextMesh,
    envelope: {
      mode: config.mode,
      preset: config.preset,
      orientation,
      bend: config.bend,
      hDistort: config.hDistort,
      vDistort: config.vDistort,
      rows,
      cols,
      controlPoints,
      sourceBounds,
      sourceObject: cleanSource,
    },
  };
}

export function applyEnvelopeWarpToObjects(
  objects: VectorObject[],
  selectedIds: string[],
  config: {
    preset: WarpPresetId;
    orientation?: 'horizontal' | 'vertical';
    bend: number;
    hDistort: number;
    vDistort: number;
  },
  outlineTextFn?: (textObj: VectorText, allObjects: VectorObject[]) => VectorPath[]
): { objects: VectorObject[]; newSelectedIds: string[] } {
  if (selectedIds.length === 0) {
    return { objects, newSelectedIds: selectedIds };
  }
  const selSet = new Set(selectedIds);
  const selectedTargets = objects.filter((o) => selSet.has(o.id) && o.type !== 'image' && o.type !== 'symbol');
  if (selectedTargets.length === 0) {
    return { objects, newSelectedIds: selectedIds };
  }

  // Compute unified bounds across the selection using stored unwarped sourceBounds if re-warping
  const sourceBoundsList = selectedTargets.map(
    (o) => o.envelope?.sourceBounds ?? getObjectBounds(o)
  );
  const unifiedBounds: BoundingBox | null =
    sourceBoundsList.length === 1
      ? sourceBoundsList[0]
      : sourceBoundsList.reduce<BoundingBox | null>((acc, b) => {
          if (!acc) return { ...b };
          const minX = Math.min(acc.x, b.x);
          const minY = Math.min(acc.y, b.y);
          const maxX = Math.max(acc.x + acc.width, b.x + b.width);
          const maxY = Math.max(acc.y + acc.height, b.y + b.height);
          return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
        }, null) ?? getMultiBounds(selectedTargets);

  const nextSelectedIds: string[] = [];
  const nextObjects: VectorObject[] = [];

  for (const o of objects) {
    if (!selSet.has(o.id) || o.type === 'image' || o.type === 'symbol') {
      nextObjects.push(o);
      continue;
    }

    if (o.type === 'text') {
      if (!outlineTextFn) {
        nextObjects.push(o);
        nextSelectedIds.push(o.id);
        continue;
      }
      const textBounds = getObjectBounds(o);
      const glyphPaths = outlineTextFn(o, objects);
      if (glyphPaths.length === 0) {
        nextObjects.push(o);
        nextSelectedIds.push(o.id);
        continue;
      }
      const warpGroupId = o.groupId ?? uid('warp_txt_grp');
      const targetBox = selectedTargets.length === 1 ? textBounds : unifiedBounds ?? textBounds;
      glyphPaths.forEach((glyph, gIdx) => {
        const cleanGlyph: VectorPath = {
          ...glyph,
          groupId: warpGroupId,
          envelope: null,
        };
        const warpedGlyph = applyEnvelopeToObject(cleanGlyph, {
          mode: 'warp',
          preset: config.preset,
          orientation: config.orientation ?? 'horizontal',
          bend: config.bend,
          hDistort: config.hDistort,
          vDistort: config.vDistort,
          rows: 3,
          cols: 3,
          controlPoints: [],
          sourceBounds: targetBox,
          sourceObject: cleanGlyph,
        });
        nextObjects.push({
          ...warpedGlyph,
          groupId: warpGroupId,
          metadata: {
            ...(warpedGlyph.metadata ?? {}),
            ...(gIdx === 0 ? { envelopeOriginText: { ...o, envelope: null } } : {}),
            envelopeTextBatchId: warpGroupId,
          },
        });
        nextSelectedIds.push(warpedGlyph.id);
      });
      continue;
    }

    const baseBounds =
      selectedTargets.length > 1
        ? unifiedBounds
        : o.envelope?.sourceBounds ?? getObjectBounds(o.envelope?.sourceObject ?? o);
    const warped = applyEnvelopeToObject(o, {
      mode: 'warp',
      preset: config.preset,
      orientation: config.orientation ?? 'horizontal',
      bend: config.bend,
      hDistort: config.hDistort,
      vDistort: config.vDistort,
      rows: o.envelope?.rows ?? 3,
      cols: o.envelope?.cols ?? 3,
      controlPoints: [],
      sourceBounds: baseBounds ?? undefined,
    });
    nextObjects.push(warped);
    nextSelectedIds.push(warped.id);
  }

  return {
    objects: nextObjects,
    newSelectedIds: nextSelectedIds,
  };
}

export function expandEnvelopeObject(obj: VectorObject): VectorObject {
  if (!obj.envelope) return obj;
  if (obj.metadata && ('envelopeOriginText' in obj.metadata || 'envelopeTextBatchId' in obj.metadata)) {
    const cleanMeta = { ...obj.metadata };
    delete cleanMeta.envelopeOriginText;
    delete cleanMeta.envelopeTextBatchId;
    return {
      ...obj,
      envelope: null,
      metadata: Object.keys(cleanMeta).length > 0 ? cleanMeta : undefined,
    };
  }
  return { ...obj, envelope: null };
}

export function releaseEnvelopeObject(obj: VectorObject): VectorObject {
  if (!obj.envelope) return obj;
  if (obj.envelope.sourceObject) {
    return {
      ...obj.envelope.sourceObject,
      id: obj.id,
      name: obj.name,
      layerId: obj.layerId,
      groupId: obj.groupId ?? null,
      envelope: null,
    };
  }
  return { ...obj, envelope: null };
}

export function releaseEnvelopeObjects(
  objects: VectorObject[],
  selectedIds: string[]
): { objects: VectorObject[]; newSelectedIds: string[] } {
  const selSet = new Set(selectedIds);
  const selectedTextBatches = new Set<string>();
  for (const o of objects) {
    if (selSet.has(o.id) && typeof o.metadata?.envelopeTextBatchId === 'string') {
      selectedTextBatches.add(o.metadata.envelopeTextBatchId);
    }
  }
  const emittedBatches = new Set<string>();
  const nextObjects: VectorObject[] = [];
  const nextSel: string[] = [];

  for (const o of objects) {
    const batchId =
      typeof o.metadata?.envelopeTextBatchId === 'string'
        ? o.metadata.envelopeTextBatchId
        : null;
    if (batchId && selectedTextBatches.has(batchId)) {
      if (o.metadata?.envelopeOriginText && !emittedBatches.has(batchId)) {
        emittedBatches.add(batchId);
        const orig = o.metadata.envelopeOriginText as VectorText;
        nextObjects.push({ ...orig, envelope: null });
        nextSel.push(orig.id);
      }
      continue;
    }
    if (selSet.has(o.id) && o.envelope) {
      const released = releaseEnvelopeObject(o);
      nextObjects.push(released);
      nextSel.push(released.id);
    } else {
      nextObjects.push(o);
      if (selSet.has(o.id)) nextSel.push(o.id);
    }
  }
  return { objects: nextObjects, newSelectedIds: nextSel };
}

function deformPointByLiquify(
  px: number,
  py: number,
  center: { x: number; y: number },
  delta: { x: number; y: number },
  radius: number,
  strength: number,
  mode: LiquifyMode,
  altInvert = false
): { x: number; y: number } {
  const dx = px - center.x;
  const dy = py - center.y;
  const dist = Math.hypot(dx, dy);
  if (dist >= radius || radius <= 1) return { x: px, y: py };

  const falloff = Math.pow(1 - dist / radius, 1.8);
  const angle = Math.atan2(dy, dx);

  switch (mode) {
    case 'warp': {
      return {
        x: px + delta.x * falloff * strength,
        y: py + delta.y * falloff * strength,
      };
    }
    case 'twirl': {
      const dir = altInvert ? -1 : 1;
      const rot = dir * strength * 0.42 * falloff;
      const cos = Math.cos(rot);
      const sin = Math.sin(rot);
      return {
        x: center.x + dx * cos - dy * sin,
        y: center.y + dx * sin + dy * cos,
      };
    }
    case 'pucker': {
      const pull = strength * 0.28 * falloff;
      return {
        x: px - dx * pull,
        y: py - dy * pull,
      };
    }
    case 'bloat': {
      const push = strength * 0.28 * falloff;
      return {
        x: px + dx * push,
        y: py + dy * push,
      };
    }
    case 'scallop': {
      if (dist < 1e-3) return { x: px, y: py };
      const nx = dx / dist;
      const ny = dy / dist;
      const wave = Math.sin(angle * 7) * 0.5 + 0.5;
      const disp = strength * radius * 0.16 * falloff * wave;
      return {
        x: px - nx * disp,
        y: py - ny * disp,
      };
    }
    case 'crystallize': {
      if (dist < 1e-3) return { x: px, y: py };
      const nx = dx / dist;
      const ny = dy / dist;
      const spike = Math.sin(angle * 9 + (px + py) * 0.08);
      const disp = strength * radius * 0.2 * falloff * spike;
      return {
        x: px + nx * disp,
        y: py + ny * disp,
      };
    }
    case 'wrinkle': {
      if (dist < 1e-3) return { x: px, y: py };
      const nx = dx / dist;
      const ny = dy / dist;
      const ripple = Math.sin(px * 0.32) * Math.cos(py * 0.32);
      const disp = strength * radius * 0.16 * falloff * ripple;
      return {
        x: px + nx * disp,
        y: py + ny * disp,
      };
    }
  }
}

function subdivideNearBrush(
  pts: AnchorPoint[],
  closed: boolean,
  center: { x: number; y: number },
  radius: number
): AnchorPoint[] {
  if (pts.length < 2) return pts;
  const maxAllowed = 260;
  let current: AnchorPoint[] = pts.map((p) => ({
    ...p,
    handleIn: p.handleIn ? { ...p.handleIn } : undefined,
    handleOut: p.handleOut ? { ...p.handleOut } : undefined,
  }));

  for (let pass = 0; pass < 3; pass++) {
    if (current.length >= maxAllowed) break;
    const out: AnchorPoint[] = [];
    let didSplit = false;
    const count = closed ? current.length : current.length - 1;
    const stepTarget = Math.max(8, radius * 0.22);

    for (let i = 0; i < current.length; i++) {
      out.push(current[i]);
      if (i < count && out.length < maxAllowed) {
        const a = current[i];
        const b = current[(i + 1) % current.length];
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const minDist = Math.min(
          Math.hypot(a.x - center.x, a.y - center.y),
          Math.hypot(b.x - center.x, b.y - center.y),
          Math.hypot(mx - center.x, my - center.y)
        );
        const segLen = Math.hypot(b.x - a.x, b.y - a.y);
        if (minDist <= radius * 1.25 && segLen > stepTarget) {
          const [na, mid, nb] = splitBezierSegmentAtHalf(out[out.length - 1], b);
          out[out.length - 1] = na;
          out.push(mid);
          if (i + 1 < current.length) {
            current[i + 1] = nb;
          } else if (closed && out.length > 0) {
            out[0] = { ...out[0], handleIn: nb.handleIn };
          }
          didSplit = true;
        }
      }
    }
    current = out;
    if (!didSplit) break;
  }
  return current;
}

export function applyLiquifyBrushStep(
  objects: VectorObject[],
  targetIds: string[] | undefined,
  center: { x: number; y: number },
  delta: { x: number; y: number },
  radius: number,
  intensityPct: number,
  mode: LiquifyMode,
  altInvert = false
): VectorObject[] {
  const r = Math.max(12, radius);
  const strength = clamp(intensityPct, 5, 100) / 100;
  let anyChanged = false;

  const nextObjects = objects.map((obj) => {
    if (!obj.visible || obj.locked || obj.type === 'text' || obj.type === 'image' || obj.type === 'symbol') return obj;
    if (targetIds && targetIds.length > 0 && !targetIds.includes(obj.id)) return obj;

    const b = getObjectBounds(obj);
    if (
      center.x + r < b.x - 4 ||
      center.x - r > b.x + b.width + 4 ||
      center.y + r < b.y - 4 ||
      center.y - r > b.y + b.height + 4
    ) {
      return obj;
    }

    anyChanged = true;
    const baked = bakeObjectRotationToPath(obj);
    const subPts = subdivideNearBrush(baked.points, baked.closed, center, r);
    const subHoles = baked.holes?.map((h) => subdivideNearBrush(h, true, center, r));

    const mapper = (x: number, y: number) =>
      deformPointByLiquify(x, y, center, delta, r, strength, mode, altInvert);

    const deformedPts = mapAnchorRing(subPts, mapper);
    const deformedHoles = subHoles?.map((h) => mapAnchorRing(h, mapper));

    return {
      ...baked,
      points: deformedPts,
      holes: deformedHoles,
      envelope: null,
    };
  });

  return anyChanged ? nextObjects : objects;
}
