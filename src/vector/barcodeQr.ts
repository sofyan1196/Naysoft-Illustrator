import { round2, uid } from './geometry';
import {
  AnchorPoint,
  BoundingBox,
  VectorObject,
  VectorPath,
  VectorRect,
  VectorText,
} from './types';

// ============================================================================
// Pure-Vector Barcode (Code 128B & EAN-13) + ISO/IEC 18004 QR Code Generator
// ============================================================================

export type BarcodeSymbology = 'code128' | 'ean13' | 'qr';

export interface BarcodeGenerationOptions {
  symbology: BarcodeSymbology;
  value: string;
  x: number;
  y: number;
  moduleSizePx?: number; // bar module width or QR cell size in px
  barHeightPx?: number; // linear barcode height in px
  foreground?: string;
  background?: string | null; // quiet-zone background fill (null for transparent)
  includeText?: boolean;
  layerId: string;
}

export interface BarcodeGenerationResult {
  objects: VectorObject[];
  normalizedValue: string;
  bounds: BoundingBox;
  qrSize?: number;
  qrVersion?: number;
}

// ----------------------------------------------------------------------------
// 1. CODE 128B (Full 107-symbol width table, values 0..106)
// ----------------------------------------------------------------------------

const CODE128_PATTERNS: readonly string[] = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];

export function encodeCode128B(rawText: string): { normalizedValue: string; modules: number[] } {
  const sanitized = (rawText || 'VEKTORAI-01')
    .split('')
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code <= 126;
    })
    .join('') || 'VEKTORAI-01';

  const startB = 104;
  const values: number[] = [startB];
  let checksum = startB;

  for (let i = 0; i < sanitized.length; i++) {
    const val = sanitized.charCodeAt(i) - 32;
    values.push(val);
    checksum += val * (i + 1);
  }
  values.push(checksum % 103);
  values.push(106); // Stop pattern

  const modules: number[] = [];
  for (const v of values) {
    const pat = CODE128_PATTERNS[v];
    for (let i = 0; i < pat.length; i++) {
      const w = Number(pat[i]);
      const bit = i % 2 === 0 ? 1 : 0;
      for (let k = 0; k < w; k++) modules.push(bit);
    }
  }
  return { normalizedValue: sanitized, modules };
}

// ----------------------------------------------------------------------------
// 2. EAN-13 (Mod-10 check digit + L/G/R parity encoding)
// ----------------------------------------------------------------------------

const EAN_L_CODES = [
  '0001101', '0011001', '0010011', '0111101', '0100011',
  '0110001', '0101111', '0111011', '0110111', '0001011',
] as const;

const EAN_G_CODES = [
  '0100111', '0110011', '0011011', '0100001', '0011101',
  '0111001', '0000101', '0010001', '0001001', '0010111',
] as const;

const EAN_R_CODES = [
  '1110010', '1100110', '1101100', '1000010', '1011100',
  '1001110', '1010000', '1000100', '1001000', '1110100',
] as const;

const EAN_PARITY_TABLE = [
  'LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG',
  'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL',
] as const;

export function computeEan13CheckDigit(first12: string): number {
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const d = Number(first12[i]) || 0;
    sum += i % 2 === 0 ? d : d * 3;
  }
  return (10 - (sum % 10)) % 10;
}

export function encodeEan13(rawDigits: string): {
  normalizedValue: string;
  modules: number[];
  isGuard: boolean[];
} {
  const onlyDigits = rawDigits.replace(/\D/g, '');
  const base12 = (onlyDigits + '899000000000').slice(0, 12);
  const check = computeEan13CheckDigit(base12);
  const ean13 = base12 + String(check);

  const firstDigit = Number(ean13[0]);
  const parity = EAN_PARITY_TABLE[firstDigit];
  const modules: number[] = [];
  const isGuard: boolean[] = [];

  const pushBits = (bits: string, guard: boolean) => {
    for (let i = 0; i < bits.length; i++) {
      modules.push(bits[i] === '1' ? 1 : 0);
      isGuard.push(guard);
    }
  };

  pushBits('101', true); // Left guard
  for (let i = 1; i <= 6; i++) {
    const d = Number(ean13[i]);
    pushBits(parity[i - 1] === 'L' ? EAN_L_CODES[d] : EAN_G_CODES[d], false);
  }
  pushBits('01010', true); // Center guard
  for (let i = 7; i <= 12; i++) {
    const d = Number(ean13[i]);
    pushBits(EAN_R_CODES[d], false);
  }
  pushBits('101', true); // Right guard

  return { normalizedValue: ean13, modules, isGuard };
}

// ----------------------------------------------------------------------------
// 3. ISO/IEC 18004 QR Code (Versions 1..5, Byte Mode, ECC Level M)
// ----------------------------------------------------------------------------

interface QrVersionSpec {
  version: number;
  size: number;
  dataCodewords: number;
  ecPerBlock: number;
  blocks: number;
  alignment: number[];
}

const QR_M_SPECS: readonly QrVersionSpec[] = [
  { version: 1, size: 21, dataCodewords: 16, ecPerBlock: 10, blocks: 1, alignment: [] },
  { version: 2, size: 25, dataCodewords: 28, ecPerBlock: 16, blocks: 1, alignment: [6, 18] },
  { version: 3, size: 29, dataCodewords: 44, ecPerBlock: 26, blocks: 1, alignment: [6, 22] },
  { version: 4, size: 33, dataCodewords: 64, ecPerBlock: 18, blocks: 2, alignment: [6, 26] },
  { version: 5, size: 37, dataCodewords: 86, ecPerBlock: 24, blocks: 2, alignment: [6, 30] },
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly: number[] = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return new Uint8Array(poly);
}

function rsComputeEc(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const work = new Uint8Array(data.length + ecCount);
  work.set(data, 0);
  for (let i = 0; i < data.length; i++) {
    const coef = work[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        work[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return work.slice(data.length);
}

function computeFormatBchM(mask: number): number {
  // EC level M indicator is 0b00
  const data = mask & 0x7;
  let d = data << 10;
  for (let i = 4; i >= 0; i--) {
    if (d & (1 << (i + 10))) {
      d ^= 0x537 << i;
    }
  }
  return ((data << 10) | d) ^ 0x5412;
}

export function encodeQrCode(rawText: string): {
  version: number;
  size: number;
  modules: boolean[][];
  normalizedValue: string;
} {
  const text = rawText.trim() || 'https://vektorai.studio';
  const payloadBytes = new TextEncoder().encode(text);

  let spec = QR_M_SPECS[QR_M_SPECS.length - 1];
  for (const s of QR_M_SPECS) {
    // Byte mode overhead: 4 mode bits + 8 count bits = 12 bits; max bytes = floor((dataCodewords*8 - 12)/8)
    const maxBytes = s.dataCodewords - 2;
    if (payloadBytes.length <= maxBytes) {
      spec = s;
      break;
    }
  }

  const maxPayload = spec.dataCodewords - 2;
  const trimmedBytes = payloadBytes.slice(0, maxPayload);
  const normalizedValue = new TextDecoder().decode(trimmedBytes);

  // Bitstream construction
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(trimmedBytes.length, 8);
  for (const b of trimmedBytes) pushBits(b, 8);

  const totalDataBits = spec.dataCodewords * 8;
  const termLen = Math.min(4, totalDataBits - bits.length);
  for (let i = 0; i < termLen; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataBytes = new Uint8Array(spec.dataCodewords);
  for (let i = 0; i < bits.length / 8; i++) {
    let byteVal = 0;
    for (let b = 0; b < 8; b++) {
      byteVal = (byteVal << 1) | bits[i * 8 + b];
    }
    dataBytes[i] = byteVal;
  }
  const padBytes = [0xec, 0x11];
  for (let i = bits.length / 8, p = 0; i < spec.dataCodewords; i++, p++) {
    dataBytes[i] = padBytes[p % 2];
  }

  // Split blocks & compute RS ECC + interleave
  const dataPerBlock = Math.floor(spec.dataCodewords / spec.blocks);
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  for (let b = 0; b < spec.blocks; b++) {
    const slice = dataBytes.slice(b * dataPerBlock, (b + 1) * dataPerBlock);
    dataBlocks.push(slice);
    ecBlocks.push(rsComputeEc(slice, spec.ecPerBlock));
  }

  const finalBits: number[] = [];
  for (let i = 0; i < dataPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) {
      const byteVal = dataBlocks[b][i];
      for (let k = 7; k >= 0; k--) finalBits.push((byteVal >> k) & 1);
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) {
      const byteVal = ecBlocks[b][i];
      for (let k = 7; k >= 0; k--) finalBits.push((byteVal >> k) & 1);
    }
  }

  const N = spec.size;
  const buildBaseMatrix = () => {
    const grid = Array.from({ length: N }, () => Array<boolean>(N).fill(false));
    const reserved = Array.from({ length: N }, () => Array<boolean>(N).fill(false));

    const placeFinder = (r0: number, c0: number) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr;
          const c = c0 + dc;
          if (r < 0 || r >= N || c < 0 || c >= N) continue;
          reserved[r][c] = true;
          if (dr === -1 || dr === 7 || dc === -1 || dc === 7) {
            grid[r][c] = false;
          } else {
            const onOuter = dr === 0 || dr === 6 || dc === 0 || dc === 6;
            const inInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
            grid[r][c] = onOuter || inInner;
          }
        }
      }
    };

    placeFinder(0, 0);
    placeFinder(0, N - 7);
    placeFinder(N - 7, 0);

    // Alignment patterns
    for (const rCenter of spec.alignment) {
      for (const cCenter of spec.alignment) {
        if (
          (rCenter <= 8 && cCenter <= 8) ||
          (rCenter <= 8 && cCenter >= N - 9) ||
          (rCenter >= N - 9 && cCenter <= 8)
        ) {
          continue;
        }
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const r = rCenter + dr;
            const c = cCenter + dc;
            reserved[r][c] = true;
            grid[r][c] =
              Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < N - 8; i++) {
      reserved[6][i] = true;
      grid[6][i] = i % 2 === 0;
      reserved[i][6] = true;
      grid[i][6] = i % 2 === 0;
    }

    // Reserve format areas & dark module
    for (let i = 0; i < 9; i++) {
      if (i !== 6) {
        reserved[8][i] = true;
        reserved[i][8] = true;
      }
    }
    for (let i = 0; i < 8; i++) {
      reserved[8][N - 1 - i] = true;
      reserved[N - 1 - i][8] = true;
    }
    reserved[4 * spec.version + 9][8] = true;
    grid[4 * spec.version + 9][8] = true;

    return { grid, reserved };
  };

  const evaluatePenalty = (m: boolean[][]): number => {
    let score = 0;
    // Rule 1: 5+ same-color run in row/col
    for (let r = 0; r < N; r++) {
      let run = 1;
      for (let c = 1; c < N; c++) {
        if (m[r][c] === m[r][c - 1]) {
          run++;
        } else {
          if (run >= 5) score += 3 + (run - 5);
          run = 1;
        }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    for (let c = 0; c < N; c++) {
      let run = 1;
      for (let r = 1; r < N; r++) {
        if (m[r][c] === m[r - 1][c]) {
          run++;
        } else {
          if (run >= 5) score += 3 + (run - 5);
          run = 1;
        }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    // Rule 2: 2x2 blocks
    for (let r = 0; r < N - 1; r++) {
      for (let c = 0; c < N - 1; c++) {
        const v = m[r][c];
        if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) {
          score += 3;
        }
      }
    }
    // Rule 4: dark ratio balance
    let dark = 0;
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) if (m[r][c]) dark++;
    }
    const pct = (dark * 100) / (N * N);
    score += Math.floor(Math.abs(pct - 50) / 5) * 10;
    return score;
  };

  const maskCondition = (mask: number, r: number, c: number): boolean => {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    }
  };

  let bestGrid: boolean[][] | null = null;
  let bestScore = Infinity;

  for (let mask = 0; mask < 8; mask++) {
    const { grid, reserved } = buildBaseMatrix();
    let bitIdx = 0;
    let upward = true;
    for (let col = N - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let step = 0; step < N; step++) {
        const r = upward ? N - 1 - step : step;
        for (let dc = 0; dc <= 1; dc++) {
          const c = col - dc;
          if (!reserved[r][c]) {
            const rawBit = bitIdx < finalBits.length ? finalBits[bitIdx] === 1 : false;
            bitIdx++;
            grid[r][c] = maskCondition(mask, r, c) ? !rawBit : rawBit;
          }
        }
      }
      upward = !upward;
    }

    // Write format info (15 bits, MSB=14 .. LSB=0)
    const fmt = computeFormatBchM(mask);
    const fmtBit = (idxFromLsb: number) => ((fmt >> idxFromLsb) & 1) === 1;

    for (let i = 0; i <= 5; i++) grid[8][i] = fmtBit(14 - i);
    grid[8][7] = fmtBit(8);
    grid[8][8] = fmtBit(7);
    grid[7][8] = fmtBit(6);
    for (let i = 0; i <= 5; i++) grid[5 - i][8] = fmtBit(5 - i);

    for (let i = 0; i < 7; i++) grid[N - 1 - i][8] = fmtBit(14 - i);
    for (let i = 0; i < 8; i++) grid[8][N - 8 + i] = fmtBit(7 - i);

    const sc = evaluatePenalty(grid);
    if (sc < bestScore) {
      bestScore = sc;
      bestGrid = grid;
    }
  }

  return {
    version: spec.version,
    size: N,
    modules: bestGrid ?? buildBaseMatrix().grid,
    normalizedValue,
  };
}

// ----------------------------------------------------------------------------
// 4. Studio Vector Object Builders (Group of crisp Rects / Compound VectorPath)
// ----------------------------------------------------------------------------

function rectRing(x: number, y: number, w: number, h: number): AnchorPoint[] {
  const x1 = round2(x);
  const y1 = round2(y);
  const x2 = round2(x + w);
  const y2 = round2(y + h);
  return [
    { x: x1, y: y1 },
    { x: x2, y: y1 },
    { x: x2, y: y2 },
    { x: x1, y: y2 },
  ];
}

export function createVectorBarcodeOrQr(opts: BarcodeGenerationOptions): BarcodeGenerationResult {
  const fg = opts.foreground || '#111827';
  const bg = opts.background === undefined ? '#FFFFFF' : opts.background;
  const includeText = opts.includeText ?? true;
  const groupId = uid('grp_bc');

  if (opts.symbology === 'qr') {
    const modPx = Math.max(1.5, opts.moduleSizePx ?? 5);
    const qr = encodeQrCode(opts.value);
    const quietModules = 2;
    const totalW = round2((qr.size + quietModules * 2) * modPx);
    const offsetX = round2(opts.x + quietModules * modPx);
    const offsetY = round2(opts.y + quietModules * modPx);

    // Merge contiguous horizontal dark modules per row into clean disjoint rectangles
    const subpaths: AnchorPoint[][] = [];
    for (let r = 0; r < qr.size; r++) {
      let c = 0;
      while (c < qr.size) {
        if (!qr.modules[r][c]) {
          c++;
          continue;
        }
        const startC = c;
        while (c < qr.size && qr.modules[r][c]) c++;
        const runLen = c - startC;
        subpaths.push(
          rectRing(offsetX + startC * modPx, offsetY + r * modPx, runLen * modPx, modPx)
        );
      }
    }

    const objects: VectorObject[] = [];
    if (bg) {
      const bgRect: VectorRect = {
        id: uid('qr_bg'),
        type: 'rect',
        name: `QR Quiet Zone`,
        x: round2(opts.x),
        y: round2(opts.y),
        width: totalW,
        height: totalW,
        rx: 2,
        fill: bg,
        stroke: '#E5E7EB',
        strokeWidth: 0.5,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId: opts.layerId,
        groupId,
      };
      objects.push(bgRect);
    }

    const qrPath: VectorPath = {
      id: uid('qr_vec'),
      type: 'path',
      name: `QR V${qr.version} (${qr.normalizedValue.slice(0, 18)})`,
      points: subpaths[0] ?? rectRing(offsetX, offsetY, modPx, modPx),
      holes: subpaths.slice(1),
      closed: true,
      fillRule: 'nonzero',
      fill: fg,
      stroke: null,
      strokeWidth: 0,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: opts.layerId,
      groupId,
      metadata: {
        barcodeSymbology: 'qr',
        barcodeValue: qr.normalizedValue,
        qrVersion: qr.version,
        qrSize: qr.size,
      },
    };
    objects.push(qrPath);

    return {
      objects,
      normalizedValue: qr.normalizedValue,
      bounds: { x: round2(opts.x), y: round2(opts.y), width: totalW, height: totalW },
      qrSize: qr.size,
      qrVersion: qr.version,
    };
  }

  // Linear Barcode (Code 128B or EAN-13)
  const modPx = Math.max(0.8, opts.moduleSizePx ?? 1.8);
  const barHeight = Math.max(20, opts.barHeightPx ?? 64);
  const quietX = round2(modPx * 8);
  const topPad = round2(modPx * 4);
  const textReserve = includeText ? 18 : topPad;

  const isEan = opts.symbology === 'ean13';
  const encoded = isEan
    ? encodeEan13(opts.value)
    : { ...encodeCode128B(opts.value), isGuard: [] as boolean[] };

  const totalW = round2(encoded.modules.length * modPx + quietX * 2);
  const totalH = round2(topPad + barHeight + (includeText ? 22 : topPad));
  const barsX0 = round2(opts.x + quietX);
  const barsY0 = round2(opts.y + topPad);

  const objects: VectorObject[] = [];
  if (bg) {
    const bgRect: VectorRect = {
      id: uid('bc_bg'),
      type: 'rect',
      name: `Barcode Card`,
      x: round2(opts.x),
      y: round2(opts.y),
      width: totalW,
      height: totalH,
      rx: 2,
      fill: bg,
      stroke: '#E5E7EB',
      strokeWidth: 0.5,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: opts.layerId,
      groupId,
    };
    objects.push(bgRect);
  }

  // Merge adjacent 1-bits sharing the same guard height into crisp VectorRect bars
  const subpaths: AnchorPoint[][] = [];
  let idx = 0;
  while (idx < encoded.modules.length) {
    if (encoded.modules[idx] === 0) {
      idx++;
      continue;
    }
    const guard = isEan ? Boolean(encoded.isGuard[idx]) : false;
    const startIdx = idx;
    while (
      idx < encoded.modules.length &&
      encoded.modules[idx] === 1 &&
      (isEan ? Boolean(encoded.isGuard[idx]) === guard : true)
    ) {
      idx++;
    }
    const h = guard ? barHeight + 7 : barHeight;
    subpaths.push(
      rectRing(barsX0 + startIdx * modPx, barsY0, (idx - startIdx) * modPx, h)
    );
  }

  const barsPath: VectorPath = {
    id: uid('bc_bars'),
    type: 'path',
    name: `${isEan ? 'EAN-13' : 'Code 128B'}: ${encoded.normalizedValue}`,
    points: subpaths[0] ?? rectRing(barsX0, barsY0, modPx, barHeight),
    holes: subpaths.slice(1),
    closed: true,
    fillRule: 'nonzero',
    fill: fg,
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: opts.layerId,
    groupId,
    metadata: {
      barcodeSymbology: opts.symbology,
      barcodeValue: encoded.normalizedValue,
    },
  };
  objects.push(barsPath);

  if (includeText) {
    const labelText = isEan
      ? `${encoded.normalizedValue[0]}  ${encoded.normalizedValue.slice(1, 7)}  ${encoded.normalizedValue.slice(7)}`
      : encoded.normalizedValue;
    const labelObj: VectorText = {
      id: uid('bc_txt'),
      type: 'text',
      name: `Label ${encoded.normalizedValue}`,
      x: round2(opts.x + totalW / 2),
      y: round2(barsY0 + barHeight + 14),
      text: labelText,
      fontSize: Math.max(9, Math.min(13, round2(modPx * 6.2))),
      fontFamily: 'JetBrains Mono',
      fontWeight: '600',
      textAlign: 'center',
      letterSpacing: 1,
      fill: fg,
      stroke: null,
      strokeWidth: 0,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: opts.layerId,
      groupId,
    };
    objects.push(labelObj);
  }

  return {
    objects,
    normalizedValue: encoded.normalizedValue,
    bounds: {
      x: round2(opts.x),
      y: round2(opts.y),
      width: totalW,
      height: round2(topPad + barHeight + textReserve),
    },
  };
}
