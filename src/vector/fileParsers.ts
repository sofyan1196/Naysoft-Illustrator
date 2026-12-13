import { inflateSync, unzlibSync } from 'fflate';
import {
  cmykToHex,
  normalizeColor,
  rgb01ToHex,
  round2,
  svgPathToSubpaths,
  uid,
} from './geometry';
import {
  AnchorPoint,
  Artboard,
  GradientFill,
  VectorDocument,
  VectorLayer,
  VectorObject,
  VectorPath,
  VectorText,
} from './types';

export interface ParseOptions {
  ignoreEmbeddedProject?: boolean;
}

const LAYER_COLORS = ['#2F80ED', '#F59E0B', '#10B981', '#EC4899', '#8B5CF6', '#06B6D4'];

function bytesToLatin1(bytes: Uint8Array): string {
  let out = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    out += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return out;
}

function latin1ToBytes(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    out[i] = str.charCodeAt(i) & 0xff;
  }
  return out;
}

/**
 * Main entry point: detects and parses .ai, .svg, .eps, .pdf, or .json files.
 */
export function parseVectorFile(
  data: ArrayBuffer | Uint8Array | string,
  filename: string,
  options: ParseOptions = {}
): VectorDocument {
  const bytes =
    typeof data === 'string'
      ? new TextEncoder().encode(data)
      : data instanceof Uint8Array
      ? data
      : new Uint8Array(data);

  const text = typeof data === 'string' ? data : bytesToLatin1(bytes);
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  const title = filename.replace(/\.[^.]+$/, '') || 'Dokumen Tanpa Judul';

  // 1. Check JSON project format
  const trimmed = text.trimStart();
  if (ext === 'json' || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(typeof data === 'string' ? data : new TextDecoder().decode(bytes));
      if (parsed && parsed.artboard && Array.isArray(parsed.objects)) {
        return {
          id: parsed.id || uid('doc'),
          title: parsed.title || title,
          artboard: parsed.artboard,
          layers:
            Array.isArray(parsed.layers) && parsed.layers.length > 0
              ? parsed.layers
              : [{ id: 'layer_1', name: 'Layer 1', color: LAYER_COLORS[0], visible: true, locked: false }],
          objects: parsed.objects,
          sourceFormat: 'JSON',
        };
      }
    } catch {
      if (ext === 'json') {
        throw new Error('File JSON tidak valid atau bukan format proyek vektor.');
      }
    }
  }

  // 2. Check embedded lossless VektorAI payload inside .ai if allowed
  if (!options.ignoreEmbeddedProject) {
    const marker = '%VEKTORAI_JSON:';
    const idx = text.indexOf(marker);
    if (idx !== -1) {
      const lineEnd = text.indexOf('\n', idx);
      const rawJson = text.slice(idx + marker.length, lineEnd === -1 ? undefined : lineEnd).trim();
      try {
        const doc = JSON.parse(decodeURIComponent(rawJson));
        if (doc && doc.artboard && Array.isArray(doc.objects)) {
          return {
            ...doc,
            title: title || doc.title,
            sourceFormat: ext === 'pdf' ? 'PDF' : 'AI',
          };
        }
      } catch {
        // Fall through to full PDF/PostScript parser
      }
    }
  }

  // 3. SVG
  if (ext === 'svg' || trimmed.startsWith('<svg') || trimmed.includes('<svg')) {
    return parseSvgDocument(typeof data === 'string' ? data : new TextDecoder().decode(bytes), title);
  }

  // 4. PDF-based .ai or .pdf
  if (text.includes('%PDF-')) {
    return parsePdfOrAiDocument(bytes, text, title, ext === 'pdf' ? 'PDF' : 'AI');
  }

  // 5. Legacy PostScript .ai or .eps
  if (
    ext === 'ai' ||
    ext === 'eps' ||
    text.includes('%!PS-Adobe') ||
    text.includes('%AI') ||
    /\b(moveto|lineto|curveto|setrgbcolor)\b/.test(text)
  ) {
    return parsePostScriptAiDocument(text, title, ext === 'eps' ? 'EPS' : 'AI (Legacy)');
  }

  throw new Error(
    `Format file "${filename}" belum dikenali. Gunakan file .ai, .svg, .eps, .pdf, atau .json.`
  );
}

// ============================================================================
// 1. PDF-COMPATIBLE .AI & .PDF PARSER (handles FlateDecode & Content Streams)
// ============================================================================

type Mat2D = [number, number, number, number, number, number];

function mulMat(a: Mat2D, b: Mat2D): Mat2D {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

function applyMat(m: Mat2D, x: number, y: number): { x: number; y: number } {
  return {
    x: m[0] * x + m[2] * y + m[4],
    y: m[1] * x + m[3] * y + m[5],
  };
}

interface PdfGraphicsState {
  ctm: Mat2D;
  fill: string | null;
  stroke: string | null;
  strokeWidth: number;
  opacity: number;
  layerId: string;
}

function decompressPdfStream(dictStr: string, rawStream: Uint8Array): string {
  const isFlate = /\/Filter\s*(\[[^\]]*\/FlateDecode|\/FlateDecode)/.test(dictStr);
  if (!isFlate) {
    return bytesToLatin1(rawStream);
  }

  // Trim trailing/leading CR/LF from raw binary slice
  let start = 0;
  if (rawStream[0] === 0x0d && rawStream[1] === 0x0a) start = 2;
  else if (rawStream[0] === 0x0a || rawStream[0] === 0x0d) start = 1;

  let end = rawStream.length;
  if (end > start && rawStream[end - 1] === 0x0a) end--;
  if (end > start && rawStream[end - 1] === 0x0d) end--;

  const slice = rawStream.subarray(start, end);
  try {
    return new TextDecoder('latin1').decode(unzlibSync(slice));
  } catch {
    try {
      return new TextDecoder('latin1').decode(inflateSync(slice));
    } catch {
      return bytesToLatin1(rawStream);
    }
  }
}

function parsePdfOrAiDocument(
  bytes: Uint8Array,
  text: string,
  title: string,
  sourceFormat: string
): VectorDocument {
  // Detect Artboard / MediaBox / CropBox / ArtBox
  let boxMinX = 0;
  let boxMinY = 0;
  let boxMaxX = 800;
  let boxMaxY = 600;

  const boxMatch =
    text.match(/\/ArtBox\s*\[\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*\]/) ||
    text.match(/\/CropBox\s*\[\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*\]/) ||
    text.match(/\/MediaBox\s*\[\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*\]/);

  if (boxMatch) {
    boxMinX = parseFloat(boxMatch[1]);
    boxMinY = parseFloat(boxMatch[2]);
    boxMaxX = parseFloat(boxMatch[3]);
    boxMaxY = parseFloat(boxMatch[4]);
  }

  const artWidth = Math.max(100, round2(boxMaxX - boxMinX));
  const artHeight = Math.max(100, round2(boxMaxY - boxMinY));

  const layers: VectorLayer[] = [];
  const layerMap = new Map<string, VectorLayer>();
  const ensureLayer = (name: string): string => {
    const clean = name.trim() || 'Layer 1';
    const existing = layerMap.get(clean);
    if (existing) return existing.id;
    const layer: VectorLayer = {
      id: `layer_${layers.length + 1}`,
      name: clean,
      color: LAYER_COLORS[layers.length % LAYER_COLORS.length],
      visible: true,
      locked: false,
    };
    layers.push(layer);
    layerMap.set(clean, layer);
    return layer.id;
  };

  const defaultLayerId = ensureLayer('Layer 1');

  // Extract all streams in the PDF/AI file
  const streams: string[] = [];
  const streamRegex = /<<([\s\S]*?)>>\s*stream\r?\n/g;
  let match: RegExpExecArray | null;
  while ((match = streamRegex.exec(text)) !== null) {
    const dictStr = match[1];
    const dataStart = match.index + match[0].length;
    const endIdx = text.indexOf('endstream', dataStart);
    if (endIdx === -1) continue;

    // Skip non-drawing metadata streams like XMP XML or ICC profiles
    if (/\/Subtype\s*\/XML|\/Type\s*\/Metadata/.test(dictStr)) continue;
    if (/\/Filter\s*\/DCTDecode|\/Subtype\s*\/Image/.test(dictStr)) continue;

    const rawSlice = bytes.subarray(dataStart, endIdx);
    const decoded = decompressPdfStream(dictStr, rawSlice);
    // Keep streams that look like PDF/AI content streams (contain drawing operators)
    if (/\b(m|l|c|re|f|S|B|BT|cm|rg|RG|k|K)\b/.test(decoded) && !decoded.trimStart().startsWith('<?xpacket')) {
      streams.push(decoded);
    }
  }

  const objects: VectorObject[] = [];
  const warnings: string[] = [];

  for (const streamText of streams) {
    const parsedObjs = interpretPdfContentStream(
      streamText,
      boxMinX,
      boxMinY,
      artHeight,
      defaultLayerId,
      ensureLayer
    );
    objects.push(...parsedObjs);
  }

  // Fallback: if no PDF vector streams yielded objects, check if Illustrator private PS data exists
  if (objects.length === 0 && (text.includes('%AI') || /\b(moveto|curveto|Xa)\b/.test(text))) {
    const legacy = parsePostScriptAiDocument(text, title, sourceFormat);
    if (legacy.objects.length > 0) {
      return legacy;
    }
  }

  if (objects.length === 0) {
    warnings.push(
      'File berhasil dibuka, namun hanya berisi objek raster/XMP atau tidak memiliki path vektor yang terdeteksi.'
    );
  }

  return {
    id: uid('doc'),
    title,
    artboard: {
      name: 'Artboard 1',
      width: artWidth,
      height: artHeight,
      background: '#FFFFFF',
    },
    layers,
    objects,
    sourceFormat,
    importWarnings: warnings.length > 0 ? warnings : undefined,
  };
}

function tokenizePdfStream(stream: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  const n = stream.length;

  while (i < n) {
    const ch = stream[i];
    // Whitespace
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    // Comment
    if (ch === '%') {
      // Check Illustrator layer comment hint e.g. %AI5_BeginLayer ... or %Layer: Name
      const nl = stream.indexOf('\n', i);
      const comment = stream.slice(i, nl === -1 ? n : nl);
      if (comment.startsWith('%Layer:')) {
        tokens.push(comment);
      }
      i = nl === -1 ? n : nl + 1;
      continue;
    }
    // Literal string (...)
    if (ch === '(') {
      let depth = 1;
      let str = '(';
      i++;
      while (i < n && depth > 0) {
        if (stream[i] === '\\' && i + 1 < n) {
          str += stream[i] + stream[i + 1];
          i += 2;
          continue;
        }
        if (stream[i] === '(') depth++;
        else if (stream[i] === ')') depth--;
        str += stream[i];
        i++;
      }
      tokens.push(str);
      continue;
    }
    // Dictionary << ... >>
    if (ch === '<' && stream[i + 1] === '<') {
      let depth = 1;
      let dict = '<<';
      i += 2;
      while (i < n && depth > 0) {
        if (stream[i] === '<' && stream[i + 1] === '<') {
          depth++;
          dict += '<<';
          i += 2;
          continue;
        }
        if (stream[i] === '>' && stream[i + 1] === '>') {
          depth--;
          dict += '>>';
          i += 2;
          continue;
        }
        dict += stream[i];
        i++;
      }
      tokens.push(dict);
      continue;
    }
    // Array [...]
    if (ch === '[') {
      let depth = 1;
      let arr = '[';
      i++;
      while (i < n && depth > 0) {
        if (stream[i] === '[') depth++;
        else if (stream[i] === ']') depth--;
        arr += stream[i];
        i++;
      }
      tokens.push(arr);
      continue;
    }
    // Hex string <...>
    if (ch === '<') {
      const end = stream.indexOf('>', i);
      if (end === -1) break;
      tokens.push(stream.slice(i, end + 1));
      i = end + 1;
      continue;
    }
    // Name /Foo
    if (ch === '/') {
      let j = i + 1;
      while (j < n && !/[\s<>\[\]()/%]/.test(stream[j])) j++;
      tokens.push(stream.slice(i, j));
      i = j;
      continue;
    }
    // Number or operator
    let j = i;
    while (j < n && !/[\s<>\[\]()/%]/.test(stream[j])) j++;
    tokens.push(stream.slice(i, j));
    i = j;
  }

  return tokens;
}

function unescapePdfString(tok: string): string {
  if (tok.startsWith('(') && tok.endsWith(')')) {
    return tok
      .slice(1, -1)
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\r')
      .replace(/\\t/g, '\t')
      .replace(/\\([()\\])/g, '$1');
  }
  return tok;
}

function interpretPdfContentStream(
  stream: string,
  boxMinX: number,
  boxMinY: number,
  artHeight: number,
  defaultLayerId: string,
  ensureLayer: (name: string) => string
): VectorObject[] {
  const tokens = tokenizePdfStream(stream);
  const objects: VectorObject[] = [];

  const stack: PdfGraphicsState[] = [];
  let state: PdfGraphicsState = {
    ctm: [1, 0, 0, 1, 0, 0],
    fill: '#000000',
    stroke: null,
    strokeWidth: 1,
    opacity: 1,
    layerId: defaultLayerId,
  };

  let subpaths: Array<{ points: AnchorPoint[]; closed: boolean }> = [];
  let currPoints: AnchorPoint[] = [];
  let currClosed = false;
  let currX = 0;
  let currY = 0;

  let inText = false;
  let textMatrix: Mat2D = [1, 0, 0, 1, 0, 0];
  let fontSize = 18;

  const operandStack: string[] = [];

  const toArtboard = (px: number, py: number) => {
    const t = applyMat(state.ctm, px, py);
    return {
      x: round2(t.x - boxMinX),
      y: round2(artHeight - (t.y - boxMinY)),
    };
  };

  const toArtboardVec = (dx: number, dy: number) => {
    const p0 = applyMat(state.ctm, 0, 0);
    const p1 = applyMat(state.ctm, dx, dy);
    return {
      dx: round2(p1.x - p0.x),
      dy: round2(-(p1.y - p0.y)),
    };
  };

  const flushCurrSubpath = () => {
    if (currPoints.length > 0) {
      if (currClosed && currPoints.length > 1) {
        const first = currPoints[0];
        const last = currPoints[currPoints.length - 1];
        if (Math.hypot(last.x - first.x, last.y - first.y) < 0.05) {
          if (last.handleIn) first.handleIn = last.handleIn;
          currPoints.pop();
        }
      }
      subpaths.push({ points: currPoints, closed: currClosed });
      currPoints = [];
      currClosed = false;
    }
  };

  const paintPath = (doFill: boolean, doStroke: boolean) => {
    flushCurrSubpath();
    for (let idx = 0; idx < subpaths.length; idx++) {
      const sp = subpaths[idx];
      if (sp.points.length < 2) continue;
      const obj: VectorPath = {
        id: uid('ai_path'),
        type: 'path',
        name: `Path ${objects.length + 1}`,
        points: sp.points,
        closed: sp.closed,
        fill: doFill ? state.fill : null,
        stroke: doStroke ? state.stroke ?? '#000000' : null,
        strokeWidth: doStroke ? Math.max(0.5, round2(state.strokeWidth)) : 0,
        opacity: state.opacity,
        rotation: 0,
        visible: true,
        locked: false,
        layerId: state.layerId,
      };
      objects.push(obj);
    }
    subpaths = [];
  };

  const popNum = () => parseFloat(operandStack.pop() ?? '0') || 0;

  for (const tok of tokens) {
    if (tok.startsWith('%Layer:')) {
      state.layerId = ensureLayer(tok.slice('%Layer:'.length).trim());
      continue;
    }

    // Check if operand (number, string, array, dict, name)
    if (
      /^[-+]?(?:\d*\.\d+|\d+\.?)$/.test(tok) ||
      tok.startsWith('/') ||
      tok.startsWith('(') ||
      tok.startsWith('[') ||
      tok.startsWith('<')
    ) {
      operandStack.push(tok);
      continue;
    }

    switch (tok) {
      case 'q': {
        stack.push({ ...state, ctm: [...state.ctm] as Mat2D });
        operandStack.length = 0;
        break;
      }
      case 'Q': {
        const prev = stack.pop();
        if (prev) state = prev;
        operandStack.length = 0;
        break;
      }
      case 'cm': {
        const f = popNum();
        const e = popNum();
        const d = popNum();
        const c = popNum();
        const b = popNum();
        const a = popNum();
        state.ctm = mulMat(state.ctm, [a, b, c, d, e, f]);
        operandStack.length = 0;
        break;
      }
      case 'w': {
        state.strokeWidth = Math.max(0.25, popNum());
        operandStack.length = 0;
        break;
      }
      case 'rg': {
        const b = popNum();
        const g = popNum();
        const r = popNum();
        state.fill = rgb01ToHex(r, g, b);
        operandStack.length = 0;
        break;
      }
      case 'RG': {
        const b = popNum();
        const g = popNum();
        const r = popNum();
        state.stroke = rgb01ToHex(r, g, b);
        operandStack.length = 0;
        break;
      }
      case 'k': {
        const k = popNum();
        const y = popNum();
        const m = popNum();
        const c = popNum();
        state.fill = cmykToHex(c, m, y, k);
        operandStack.length = 0;
        break;
      }
      case 'K': {
        const k = popNum();
        const y = popNum();
        const m = popNum();
        const c = popNum();
        state.stroke = cmykToHex(c, m, y, k);
        operandStack.length = 0;
        break;
      }
      case 'g': {
        const gray = popNum();
        state.fill = rgb01ToHex(gray, gray, gray);
        operandStack.length = 0;
        break;
      }
      case 'G': {
        const gray = popNum();
        state.stroke = rgb01ToHex(gray, gray, gray);
        operandStack.length = 0;
        break;
      }
      case 'm': {
        flushCurrSubpath();
        const y = popNum();
        const x = popNum();
        currX = x;
        currY = y;
        const p = toArtboard(x, y);
        currPoints.push({ x: p.x, y: p.y });
        operandStack.length = 0;
        break;
      }
      case 'l': {
        const y = popNum();
        const x = popNum();
        currX = x;
        currY = y;
        const p = toArtboard(x, y);
        currPoints.push({ x: p.x, y: p.y });
        operandStack.length = 0;
        break;
      }
      case 'c': {
        const y3 = popNum();
        const x3 = popNum();
        const y2 = popNum();
        const x2 = popNum();
        const y1 = popNum();
        const x1 = popNum();
        if (currPoints.length > 0) {
          const prev = currPoints[currPoints.length - 1];
          prev.handleOut = toArtboardVec(x1 - currX, y1 - currY);
        }
        const p3 = toArtboard(x3, y3);
        currPoints.push({
          x: p3.x,
          y: p3.y,
          handleIn: toArtboardVec(x2 - x3, y2 - y3),
          smooth: true,
        });
        currX = x3;
        currY = y3;
        operandStack.length = 0;
        break;
      }
      case 'v': {
        const y3 = popNum();
        const x3 = popNum();
        const y2 = popNum();
        const x2 = popNum();
        const p3 = toArtboard(x3, y3);
        currPoints.push({
          x: p3.x,
          y: p3.y,
          handleIn: toArtboardVec(x2 - x3, y2 - y3),
          smooth: true,
        });
        currX = x3;
        currY = y3;
        operandStack.length = 0;
        break;
      }
      case 'y': {
        const y3 = popNum();
        const x3 = popNum();
        const y1 = popNum();
        const x1 = popNum();
        if (currPoints.length > 0) {
          const prev = currPoints[currPoints.length - 1];
          prev.handleOut = toArtboardVec(x1 - currX, y1 - currY);
        }
        const p3 = toArtboard(x3, y3);
        currPoints.push({ x: p3.x, y: p3.y });
        currX = x3;
        currY = y3;
        operandStack.length = 0;
        break;
      }
      case 're': {
        flushCurrSubpath();
        const h = popNum();
        const w = popNum();
        const y = popNum();
        const x = popNum();
        const p1 = toArtboard(x, y);
        const p2 = toArtboard(x + w, y);
        const p3 = toArtboard(x + w, y + h);
        const p4 = toArtboard(x, y + h);
        subpaths.push({
          points: [p1, p2, p3, p4],
          closed: true,
        });
        operandStack.length = 0;
        break;
      }
      case 'h': {
        currClosed = true;
        operandStack.length = 0;
        break;
      }
      case 'f':
      case 'F':
      case 'f*': {
        paintPath(true, false);
        operandStack.length = 0;
        break;
      }
      case 'S': {
        paintPath(false, true);
        operandStack.length = 0;
        break;
      }
      case 's': {
        currClosed = true;
        paintPath(false, true);
        operandStack.length = 0;
        break;
      }
      case 'B':
      case 'B*': {
        paintPath(true, true);
        operandStack.length = 0;
        break;
      }
      case 'b':
      case 'b*': {
        currClosed = true;
        paintPath(true, true);
        operandStack.length = 0;
        break;
      }
      case 'n': {
        subpaths = [];
        currPoints = [];
        currClosed = false;
        operandStack.length = 0;
        break;
      }
      case 'BDC': {
        // Check if Adobe Illustrator /OCG layer name is referenced in dict
        const props = operandStack[operandStack.length - 1] ?? '';
        const titleMatch = props.match(/\/Title\s*\(([^)]+)\)/);
        if (titleMatch) {
          state.layerId = ensureLayer(titleMatch[1]);
        }
        operandStack.length = 0;
        break;
      }
      case 'BT': {
        inText = true;
        textMatrix = [1, 0, 0, 1, 0, 0];
        operandStack.length = 0;
        break;
      }
      case 'ET': {
        inText = false;
        operandStack.length = 0;
        break;
      }
      case 'Tf': {
        fontSize = Math.max(6, popNum());
        operandStack.length = 0;
        break;
      }
      case 'Tm': {
        if (inText) {
          const f = popNum();
          const e = popNum();
          const d = popNum();
          const c = popNum();
          const b = popNum();
          const a = popNum();
          textMatrix = [a, b, c, d, e, f];
        }
        operandStack.length = 0;
        break;
      }
      case 'Td':
      case 'TD': {
        if (inText) {
          const ty = popNum();
          const tx = popNum();
          textMatrix = mulMat(textMatrix, [1, 0, 0, 1, tx, ty]);
        }
        operandStack.length = 0;
        break;
      }
      case 'Tj': {
        if (inText && operandStack.length > 0) {
          const str = unescapePdfString(operandStack.pop() ?? '');
          if (str.trim()) {
            const combined = mulMat(state.ctm, textMatrix);
            const pos = {
              x: round2(combined[4] - boxMinX),
              y: round2(artHeight - (combined[5] - boxMinY)),
            };
            const scaleY = Math.hypot(combined[2], combined[3]) || 1;
            const tObj: VectorText = {
              id: uid('ai_txt'),
              type: 'text',
              name: str.slice(0, 24),
              x: pos.x,
              y: pos.y,
              text: str,
              fontSize: round2(fontSize * scaleY),
              fontFamily: 'Plus Jakarta Sans',
              fontWeight: '600',
              fill: state.fill ?? '#000000',
              stroke: null,
              strokeWidth: 0,
              opacity: state.opacity,
              rotation: 0,
              visible: true,
              locked: false,
              layerId: state.layerId,
            };
            objects.push(tObj);
          }
        }
        operandStack.length = 0;
        break;
      }
      case 'TJ': {
        if (inText && operandStack.length > 0) {
          const rawArr = operandStack.pop() ?? '';
          const parts = [...rawArr.matchAll(/\((?:\\.|[^\\)])*\)/g)].map((m) =>
            unescapePdfString(m[0])
          );
          const str = parts.join('');
          if (str.trim()) {
            const combined = mulMat(state.ctm, textMatrix);
            const pos = {
              x: round2(combined[4] - boxMinX),
              y: round2(artHeight - (combined[5] - boxMinY)),
            };
            const scaleY = Math.hypot(combined[2], combined[3]) || 1;
            objects.push({
              id: uid('ai_txt'),
              type: 'text',
              name: str.slice(0, 24),
              x: pos.x,
              y: pos.y,
              text: str,
              fontSize: round2(fontSize * scaleY),
              fontFamily: 'Plus Jakarta Sans',
              fontWeight: '600',
              fill: state.fill ?? '#000000',
              stroke: null,
              strokeWidth: 0,
              opacity: state.opacity,
              rotation: 0,
              visible: true,
              locked: false,
              layerId: state.layerId,
            });
          }
        }
        operandStack.length = 0;
        break;
      }
      default: {
        operandStack.length = 0;
        break;
      }
    }
  }

  return objects;
}

// ============================================================================
// 2. LEGACY POSTSCRIPT .AI (v3-v8) & .EPS PARSER
// ============================================================================

function parsePostScriptAiDocument(
  text: string,
  title: string,
  sourceFormat: string
): VectorDocument {
  let minX = 0;
  let minY = 0;
  let maxX = 800;
  let maxY = 600;

  const bbMatch =
    text.match(/%%HiResBoundingBox:\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)/) ||
    text.match(/%%BoundingBox:\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)/);

  if (bbMatch) {
    minX = parseFloat(bbMatch[1]);
    minY = parseFloat(bbMatch[2]);
    maxX = parseFloat(bbMatch[3]);
    maxY = parseFloat(bbMatch[4]);
  }

  const artWidth = Math.max(100, round2(maxX - minX));
  const artHeight = Math.max(100, round2(maxY - minY));

  const layers: VectorLayer[] = [
    { id: 'layer_1', name: 'Layer 1', color: LAYER_COLORS[0], visible: true, locked: false },
  ];
  let currentLayerId = 'layer_1';

  const objects: VectorObject[] = [];
  let points: AnchorPoint[] = [];
  let closed = false;
  let fill: string | null = '#000000';
  let stroke: string | null = null;
  let strokeWidth = 1;
  let currX = 0;
  let currY = 0;

  const toArt = (px: number, py: number) => ({
    x: round2(px - minX),
    y: round2(artHeight - (py - minY)),
  });

  const lines = text.split(/\r?\n/);
  const nums: number[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Illustrator Layer name comment: %AI5_BeginLayer ... (Layer Name) Ln
    if (line.startsWith('%AI') || line.startsWith('%%')) {
      const lnMatch = line.match(/\(([^)]+)\)\s*Ln/);
      if (lnMatch) {
        const layerName = lnMatch[1].trim();
        const existing = layers.find((l) => l.name === layerName);
        if (existing) {
          currentLayerId = existing.id;
        } else {
          const newLayer: VectorLayer = {
            id: `layer_${layers.length + 1}`,
            name: layerName,
            color: LAYER_COLORS[layers.length % LAYER_COLORS.length],
            visible: true,
            locked: false,
          };
          layers.push(newLayer);
          currentLayerId = newLayer.id;
        }
      }
      continue;
    }
    if (line.startsWith('%')) continue;

    // Layer name line: (Name) Ln
    const lnLine = line.match(/^\(([^)]+)\)\s*Ln$/);
    if (lnLine) {
      const layerName = lnLine[1].trim();
      const existing = layers.find((l) => l.name === layerName);
      if (existing) {
        currentLayerId = existing.id;
      } else {
        const newLayer: VectorLayer = {
          id: `layer_${layers.length + 1}`,
          name: layerName,
          color: LAYER_COLORS[layers.length % LAYER_COLORS.length],
          visible: true,
          locked: false,
        };
        layers.push(newLayer);
        currentLayerId = newLayer.id;
      }
      continue;
    }

    const parts = line.split(/\s+/);
    for (const part of parts) {
      if (/^[-+]?(?:\d*\.\d+|\d+\.?)$/.test(part)) {
        nums.push(parseFloat(part));
        continue;
      }

      const pop = () => nums.pop() ?? 0;
      switch (part) {
        case 'Xa':
        case 'rg':
        case 'setrgbcolor': {
          const b = pop();
          const g = pop();
          const r = pop();
          fill = rgb01ToHex(r, g, b);
          if (part === 'setrgbcolor') stroke = fill;
          nums.length = 0;
          break;
        }
        case 'XA':
        case 'RG': {
          const b = pop();
          const g = pop();
          const r = pop();
          stroke = rgb01ToHex(r, g, b);
          nums.length = 0;
          break;
        }
        case 'k':
        case 'setcmykcolor': {
          const k = pop();
          const y = pop();
          const m = pop();
          const c = pop();
          fill = cmykToHex(c, m, y, k);
          nums.length = 0;
          break;
        }
        case 'K': {
          const k = pop();
          const y = pop();
          const m = pop();
          const c = pop();
          stroke = cmykToHex(c, m, y, k);
          nums.length = 0;
          break;
        }
        case 'g': {
          const gray = pop();
          fill = rgb01ToHex(gray, gray, gray);
          nums.length = 0;
          break;
        }
        case 'G': {
          const gray = pop();
          stroke = rgb01ToHex(gray, gray, gray);
          nums.length = 0;
          break;
        }
        case 'w':
        case 'setlinewidth': {
          strokeWidth = Math.max(0.25, pop());
          nums.length = 0;
          break;
        }
        case 'm':
        case 'moveto': {
          points = [];
          closed = false;
          const y = pop();
          const x = pop();
          currX = x;
          currY = y;
          points.push(toArt(x, y));
          nums.length = 0;
          break;
        }
        case 'l':
        case 'L':
        case 'lineto': {
          const y = pop();
          const x = pop();
          currX = x;
          currY = y;
          points.push(toArt(x, y));
          nums.length = 0;
          break;
        }
        case 'c':
        case 'C':
        case 'curveto': {
          const y3 = pop();
          const x3 = pop();
          const y2 = pop();
          const x2 = pop();
          const y1 = pop();
          const x1 = pop();
          if (points.length > 0) {
            const prev = points[points.length - 1];
            prev.handleOut = { dx: round2(x1 - currX), dy: round2(-(y1 - currY)) };
          }
          const p3 = toArt(x3, y3);
          points.push({
            ...p3,
            handleIn: { dx: round2(x2 - x3), dy: round2(-(y2 - y3)) },
            smooth: true,
          });
          currX = x3;
          currY = y3;
          nums.length = 0;
          break;
        }
        case 'closepath':
        case 'h': {
          closed = true;
          nums.length = 0;
          break;
        }
        case 'f':
        case 'F':
        case 'fill':
        case 'S':
        case 's':
        case 'stroke':
        case 'B':
        case 'b': {
          const doFill = ['f', 'F', 'fill', 'B', 'b'].includes(part);
          const doStroke = ['S', 's', 'stroke', 'B', 'b'].includes(part);
          const isClosed = closed || ['f', 's', 'b'].includes(part);
          if (points.length >= 2) {
            objects.push({
              id: uid('ps_path'),
              type: 'path',
              name: `Path ${objects.length + 1}`,
              points,
              closed: isClosed,
              fill: doFill ? fill : null,
              stroke: doStroke ? stroke ?? '#000000' : null,
              strokeWidth: doStroke ? strokeWidth : 0,
              opacity: 1,
              rotation: 0,
              visible: true,
              locked: false,
              layerId: currentLayerId,
            });
          }
          points = [];
          closed = false;
          nums.length = 0;
          break;
        }
        case 'N':
        case 'n':
        case 'newpath': {
          points = [];
          closed = false;
          nums.length = 0;
          break;
        }
        default: {
          nums.length = 0;
          break;
        }
      }
    }
  }

  return {
    id: uid('doc'),
    title,
    artboard: {
      name: 'Artboard 1',
      width: artWidth,
      height: artHeight,
      background: '#FFFFFF',
    },
    layers,
    objects,
    sourceFormat,
  };
}

// ============================================================================
// 3. PURE TYPESCRIPT SVG PARSER (Browser & Node.js compatible)
// ============================================================================

interface SvgNode {
  tag: string;
  attrs: Record<string, string>;
  children: SvgNode[];
  textContent: string;
}

function parseXmlTagAttrs(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = attrRegex.exec(raw)) !== null) {
    attrs[m[1]] = m[2] ?? m[3] ?? '';
  }
  return attrs;
}

function parseSimpleXml(xml: string): SvgNode | null {
  const cleaned = xml
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  const stack: SvgNode[] = [];
  let root: SvgNode | null = null;
  const tagRegex = /<(\/?)([\w:-]+)([^>]*)(\/?)>/g;
  let lastIdx = 0;
  let m: RegExpExecArray | null;

  while ((m = tagRegex.exec(cleaned)) !== null) {
    const textBetween = cleaned.slice(lastIdx, m.index);
    if (stack.length > 0 && textBetween.trim()) {
      stack[stack.length - 1].textContent += textBetween.trim();
    }
    lastIdx = m.index + m[0].length;

    const isClose = m[1] === '/';
    const tag = m[2];
    const rawAttr = m[3];
    const isSelfClose = m[4] === '/' || rawAttr.trimEnd().endsWith('/');
    const attrStr = isSelfClose ? rawAttr.replace(/\/\s*$/, '') : rawAttr;

    if (isClose) {
      if (stack.length > 0) stack.pop();
    } else {
      const node: SvgNode = {
        tag,
        attrs: parseXmlTagAttrs(attrStr),
        children: [],
        textContent: '',
      };
      if (stack.length > 0) {
        stack[stack.length - 1].children.push(node);
      } else {
        root = node;
      }
      if (!isSelfClose) {
        stack.push(node);
      }
    }
  }

  return root;
}

function parseSvgTransform(str: string | undefined): Mat2D {
  let m: Mat2D = [1, 0, 0, 1, 0, 0];
  if (!str) return m;
  const fnRegex = /(translate|scale|rotate|matrix)\s*\(([^)]+)\)/g;
  let match: RegExpExecArray | null;
  while ((match = fnRegex.exec(str)) !== null) {
    const fn = match[1];
    const args = match[2]
      .trim()
      .split(/[\s,]+/)
      .map((v) => parseFloat(v) || 0);
    let next: Mat2D = [1, 0, 0, 1, 0, 0];
    if (fn === 'translate') {
      next = [1, 0, 0, 1, args[0] ?? 0, args[1] ?? 0];
    } else if (fn === 'scale') {
      const sx = args[0] ?? 1;
      const sy = args[1] ?? sx;
      next = [sx, 0, 0, sy, 0, 0];
    } else if (fn === 'rotate') {
      const rad = ((args[0] ?? 0) * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const cx = args[1] ?? 0;
      const cy = args[2] ?? 0;
      next = mulMat(
        [1, 0, 0, 1, cx, cy],
        mulMat([cos, sin, -sin, cos, 0, 0], [1, 0, 0, 1, -cx, -cy])
      );
    } else if (fn === 'matrix' && args.length >= 6) {
      next = [args[0], args[1], args[2], args[3], args[4], args[5]];
    }
    m = mulMat(m, next);
  }
  return m;
}

function parseInlineStyle(styleStr: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!styleStr) return out;
  for (const part of styleStr.split(';')) {
    const idx = part.indexOf(':');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim().toLowerCase();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = val;
  }
  return out;
}

function parseSvgDocument(svgText: string, title: string): VectorDocument {
  const root = parseSimpleXml(svgText);
  if (!root || root.tag.toLowerCase() !== 'svg') {
    throw new Error('File SVG tidak valid atau elemen <svg> tidak ditemukan.');
  }

  let vbX = 0;
  let vbY = 0;
  let width = parseFloat(root.attrs.width ?? '') || 800;
  let height = parseFloat(root.attrs.height ?? '') || 600;

  if (root.attrs.viewBox) {
    const vb = root.attrs.viewBox
      .trim()
      .split(/[\s,]+/)
      .map(parseFloat);
    if (vb.length === 4 && vb.every((n) => !Number.isNaN(n))) {
      vbX = vb[0];
      vbY = vb[1];
      width = vb[2] || width;
      height = vb[3] || height;
    }
  }

  const layers: VectorLayer[] = [];
  const ensureLayer = (name: string): string => {
    const existing = layers.find((l) => l.name === name);
    if (existing) return existing.id;
    const l: VectorLayer = {
      id: `layer_${layers.length + 1}`,
      name,
      color: LAYER_COLORS[layers.length % LAYER_COLORS.length],
      visible: true,
      locked: false,
    };
    layers.push(l);
    return l.id;
  };

  const defaultLayerId = ensureLayer('Layer 1');
  const objects: VectorObject[] = [];

  // Collect <linearGradient> and <radialGradient> defs
  const gradientDefs = new Map<string, GradientFill>();
  const collectGradients = (node: SvgNode) => {
    const t = node.tag.toLowerCase();
    if ((t === 'lineargradient' || t === 'radialgradient') && node.attrs.id) {
      const stops = node.children
        .filter((c) => c.tag.toLowerCase() === 'stop')
        .map((c, idx, arr) => {
          const inlineStop = parseInlineStyle(c.attrs.style);
          const color = normalizeColor(inlineStop['stop-color'] ?? c.attrs['stop-color'] ?? '#000000') ?? '#000000';
          const rawOff = (c.attrs.offset ?? String((idx / Math.max(1, arr.length - 1)) * 100)).replace('%', '');
          let offset = parseFloat(rawOff);
          if (!Number.isFinite(offset)) offset = 0;
          if (offset <= 1 && !String(c.attrs.offset).includes('%') && rawOff !== '100') offset *= 100;
          return { offset: Math.round(offset), color };
        });
      if (stops.length >= 2) {
        let angle = 90;
        if (t === 'lineargradient') {
          const x1 = parseFloat((node.attrs.x1 ?? '0').replace('%', '')) || 0;
          const y1 = parseFloat((node.attrs.y1 ?? '0').replace('%', '')) || 0;
          const x2 = parseFloat((node.attrs.x2 ?? '100').replace('%', '')) || 100;
          const y2 = parseFloat((node.attrs.y2 ?? '0').replace('%', '')) || 0;
          angle = Math.round(((Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI + 90 + 360) % 360);
        }
        gradientDefs.set(node.attrs.id, {
          type: t === 'radialgradient' ? 'radial' : 'linear',
          angle,
          stops,
        });
      }
    }
    for (const child of node.children) collectGradients(child);
  };
  collectGradients(root);

  interface InheritedStyle {
    fill: string | null;
    gradient: GradientFill | null;
    stroke: string | null;
    strokeWidth: number;
    strokeDash: 'solid' | 'dashed' | 'dotted';
    opacity: number;
    mat: Mat2D;
    layerId: string;
  }

  const visit = (node: SvgNode, parent: InheritedStyle, depth: number) => {
    const inline = parseInlineStyle(node.attrs.style);
    const fillAttr = inline.fill ?? node.attrs.fill;
    const strokeAttr = inline.stroke ?? node.attrs.stroke;
    const swAttr = inline['stroke-width'] ?? node.attrs['stroke-width'];
    const dashAttr = inline['stroke-dasharray'] ?? node.attrs['stroke-dasharray'];
    const opAttr = inline.opacity ?? node.attrs.opacity;

    let fill = parent.fill;
    let gradient = parent.gradient;
    if (fillAttr !== undefined) {
      const urlMatch = fillAttr.match(/url\(#([^)]+)\)/);
      if (urlMatch && gradientDefs.has(urlMatch[1])) {
        gradient = gradientDefs.get(urlMatch[1]) ?? null;
        fill = gradient?.stops[0]?.color ?? '#3B82F6';
      } else {
        gradient = null;
        fill = normalizeColor(fillAttr);
      }
    }

    const stroke = strokeAttr !== undefined ? normalizeColor(strokeAttr) : parent.stroke;
    const strokeWidth = swAttr !== undefined ? parseFloat(swAttr) || 0 : parent.strokeWidth;
    const strokeDash: 'solid' | 'dashed' | 'dotted' = dashAttr
      ? dashAttr.startsWith('1 ') || dashAttr.startsWith('1,')
        ? 'dotted'
        : 'dashed'
      : parent.strokeDash;
    const opacity = opAttr !== undefined ? Math.min(1, Math.max(0, parseFloat(opAttr))) : parent.opacity;
    const mat = mulMat(parent.mat, parseSvgTransform(node.attrs.transform));

    let layerId = parent.layerId;
    if (node.tag === 'g' && depth === 1 && (node.attrs['inkscape:label'] || node.attrs.id)) {
      layerId = ensureLayer(node.attrs['inkscape:label'] || node.attrs.id);
    }

    const nextStyle: InheritedStyle = {
      fill,
      gradient,
      stroke,
      strokeWidth,
      strokeDash,
      opacity,
      mat,
      layerId,
    };
    const tag = node.tag.toLowerCase();

    const transformPt = (x: number, y: number) => {
      const p = applyMat(mat, x, y);
      return { x: round2(p.x - vbX), y: round2(p.y - vbY) };
    };
    const transformVec = (dx: number, dy: number) => {
      const p0 = applyMat(mat, 0, 0);
      const p1 = applyMat(mat, dx, dy);
      return { dx: round2(p1.x - p0.x), dy: round2(p1.y - p0.y) };
    };

    const isIdentityRotScale =
      Math.abs(mat[0] - 1) < 0.001 &&
      Math.abs(mat[1]) < 0.001 &&
      Math.abs(mat[2]) < 0.001 &&
      Math.abs(mat[3] - 1) < 0.001;

    if (tag === 'rect') {
      const x = parseFloat(node.attrs.x ?? '0') || 0;
      const y = parseFloat(node.attrs.y ?? '0') || 0;
      const w = parseFloat(node.attrs.width ?? '0') || 0;
      const h = parseFloat(node.attrs.height ?? '0') || 0;
      const rx = parseFloat(node.attrs.rx ?? node.attrs.ry ?? '0') || 0;
      if (w > 0 && h > 0) {
        if (isIdentityRotScale) {
          const p = transformPt(x, y);
          objects.push({
            id: uid('svg_rect'),
            type: 'rect',
            name: node.attrs.id || `Rectangle ${objects.length + 1}`,
            x: p.x,
            y: p.y,
            width: round2(w),
            height: round2(h),
            rx: round2(rx),
            fill,
            gradient,
            stroke,
            strokeWidth,
            strokeDash,
            opacity,
            rotation: 0,
            visible: true,
            locked: false,
            layerId,
          });
        } else {
          objects.push({
            id: uid('svg_path'),
            type: 'path',
            name: node.attrs.id || `Path ${objects.length + 1}`,
            points: [
              transformPt(x, y),
              transformPt(x + w, y),
              transformPt(x + w, y + h),
              transformPt(x, y + h),
            ],
            closed: true,
            fill,
            gradient,
            stroke,
            strokeWidth,
            strokeDash,
            opacity,
            rotation: 0,
            visible: true,
            locked: false,
            layerId,
          });
        }
      }
    } else if (tag === 'circle' || tag === 'ellipse') {
      const cx = parseFloat(node.attrs.cx ?? '0') || 0;
      const cy = parseFloat(node.attrs.cy ?? '0') || 0;
      const rx =
        tag === 'circle'
          ? parseFloat(node.attrs.r ?? '0') || 0
          : parseFloat(node.attrs.rx ?? '0') || 0;
      const ry =
        tag === 'circle'
          ? rx
          : parseFloat(node.attrs.ry ?? '0') || 0;
      if (rx > 0 && ry > 0) {
        const p = transformPt(cx, cy);
        const sx = Math.hypot(mat[0], mat[1]);
        const sy = Math.hypot(mat[2], mat[3]);
        objects.push({
          id: uid('svg_ell'),
          type: 'ellipse',
          name: node.attrs.id || `Ellipse ${objects.length + 1}`,
          cx: p.x,
          cy: p.y,
          rx: round2(rx * sx),
          ry: round2(ry * sy),
          fill,
          gradient,
          stroke,
          strokeWidth,
          strokeDash,
          opacity,
          rotation: 0,
          visible: true,
          locked: false,
          layerId,
        });
      }
    } else if (tag === 'line') {
      const x1 = parseFloat(node.attrs.x1 ?? '0') || 0;
      const y1 = parseFloat(node.attrs.y1 ?? '0') || 0;
      const x2 = parseFloat(node.attrs.x2 ?? '0') || 0;
      const y2 = parseFloat(node.attrs.y2 ?? '0') || 0;
      objects.push({
        id: uid('svg_line'),
        type: 'path',
        name: node.attrs.id || `Line ${objects.length + 1}`,
        points: [transformPt(x1, y1), transformPt(x2, y2)],
        closed: false,
        fill: null,
        stroke: stroke ?? '#000000',
        strokeWidth: Math.max(1, strokeWidth),
        strokeDash,
        opacity,
        rotation: 0,
        visible: true,
        locked: false,
        layerId,
      });
    } else if (tag === 'polygon' || tag === 'polyline') {
      const nums = (node.attrs.points ?? '')
        .trim()
        .split(/[\s,]+/)
        .map(parseFloat)
        .filter((n) => !Number.isNaN(n));
      const pts: AnchorPoint[] = [];
      for (let i = 0; i + 1 < nums.length; i += 2) {
        pts.push(transformPt(nums[i], nums[i + 1]));
      }
      if (pts.length >= 2) {
        objects.push({
          id: uid('svg_poly'),
          type: 'path',
          name: node.attrs.id || `${tag === 'polygon' ? 'Polygon' : 'Polyline'} ${objects.length + 1}`,
          points: pts,
          closed: tag === 'polygon',
          fill: tag === 'polygon' ? fill : null,
          gradient: tag === 'polygon' ? gradient : null,
          stroke,
          strokeWidth,
          strokeDash,
          opacity,
          rotation: 0,
          visible: true,
          locked: false,
          layerId,
        });
      }
    } else if (tag === 'path' && node.attrs.d) {
      const subpaths = svgPathToSubpaths(node.attrs.d);
      for (const sp of subpaths) {
        if (sp.points.length < 2) continue;
        objects.push({
          id: uid('svg_path'),
          type: 'path',
          name: node.attrs.id || `Path ${objects.length + 1}`,
          points: sp.points.map((pt) => {
            const np = transformPt(pt.x, pt.y);
            return {
              x: np.x,
              y: np.y,
              handleIn: pt.handleIn ? transformVec(pt.handleIn.dx, pt.handleIn.dy) : undefined,
              handleOut: pt.handleOut ? transformVec(pt.handleOut.dx, pt.handleOut.dy) : undefined,
              smooth: pt.smooth,
            };
          }),
          closed: sp.closed,
          fill,
          gradient,
          stroke,
          strokeWidth,
          strokeDash,
          opacity,
          rotation: 0,
          visible: true,
          locked: false,
          layerId,
        });
      }
    } else if (tag === 'text' && node.textContent.trim()) {
      const x = parseFloat(node.attrs.x ?? '0') || 0;
      const y = parseFloat(node.attrs.y ?? '0') || 0;
      const fs = parseFloat(inline['font-size'] ?? node.attrs['font-size'] ?? '24') || 24;
      const p = transformPt(x, y);
      objects.push({
        id: uid('svg_txt'),
        type: 'text',
        name: node.textContent.trim().slice(0, 24),
        x: p.x,
        y: p.y,
        text: node.textContent.trim(),
        fontSize: fs,
        fontFamily: 'Plus Jakarta Sans',
        fontWeight: inline['font-weight'] ?? node.attrs['font-weight'] ?? '600',
        fill: fill ?? '#000000',
        stroke,
        strokeWidth,
        opacity,
        rotation: 0,
        visible: true,
        locked: false,
        layerId,
      });
    }

    for (const child of node.children) {
      visit(child, nextStyle, depth + 1);
    }
  };

  visit(
    root,
    {
      fill: '#000000',
      gradient: null,
      stroke: null,
      strokeWidth: 1,
      strokeDash: 'solid',
      opacity: 1,
      mat: [1, 0, 0, 1, 0, 0],
      layerId: defaultLayerId,
    },
    0
  );

  return {
    id: uid('doc'),
    title,
    artboard: {
      name: 'Artboard 1',
      width: Math.max(100, round2(width)),
      height: Math.max(100, round2(height)),
      background: '#FFFFFF',
    },
    layers,
    objects,
    sourceFormat: 'SVG',
  };
}
