import { inflateSync, unzipSync, unzlibSync } from 'fflate';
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
  ArtboardItem,
  GradientFill,
  VectorDocument,
  VectorImage,
  VectorLayer,
  VectorObject,
  VectorPath,
  VectorText,
} from './types';
import { migrateVectorDocument } from './documentSerializer';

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
          ...migrateVectorDocument(parsed, title),
          sourceFormat: 'JSON',
        };
      }
    } catch {
      if (ext === 'json') {
        throw new Error('File JSON tidak valid atau bukan format proyek vektor.');
      }
    }
  }

  // 2. Check embedded lossless VektorAI payload inside .ai if allowed (supports single-line & chunked comments)
  if (!options.ignoreEmbeddedProject) {
    const marker = '%VEKTORAI_JSON:';
    const contMarker = '%VEKTORAI_JSON_CONT:';
    const idx = text.indexOf(marker);
    if (idx !== -1) {
      const firstLineEnd = text.indexOf('\n', idx);
      let rawJson = text
        .slice(idx + marker.length, firstLineEnd === -1 ? undefined : firstLineEnd)
        .trim();
      let scanPos = firstLineEnd === -1 ? text.length : firstLineEnd + 1;
      while (scanPos < text.length && text.startsWith(contMarker, scanPos)) {
        const nextLineEnd = text.indexOf('\n', scanPos);
        rawJson += text
          .slice(scanPos + contMarker.length, nextLineEnd === -1 ? undefined : nextLineEnd)
          .trim();
        scanPos = nextLineEnd === -1 ? text.length : nextLineEnd + 1;
      }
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

  // 3.5. AutoCAD DXF
  if (ext === 'dxf' || (text.includes('SECTION') && text.includes('ENTITIES'))) {
    return parseDxfDocument(typeof data === 'string' ? data : new TextDecoder().decode(bytes), title);
  }

  // 3.6. HPGL Plotter (.PLT)
  if (ext === 'plt' || (/\bIN\s*;/.test(text) && /\bP[UD]\s*[-0-9]/i.test(text))) {
    return parsePltToDocument(typeof data === 'string' ? data : new TextDecoder().decode(bytes), title);
  }

  // 3.7. Adobe Photoshop (.PSD)
  if (
    ext === 'psd' ||
    (bytes.length >= 4 && bytes[0] === 0x38 && bytes[1] === 0x42 && bytes[2] === 0x50 && bytes[3] === 0x53)
  ) {
    return parsePsdDocument(bytes, title);
  }

  // 3.8. CorelDRAW (.CDR)
  if (ext === 'cdr') {
    return parseCdrDocument(bytes, title);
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
    `Format file "${filename}" belum dikenali. Gunakan file .ai, .svg, .eps, .pdf, .dxf, .plt, .psd, .cdr, atau .json.`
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

function parsePdfObjectsIndex(
  bytes: Uint8Array,
  text: string
): Map<number, { dict: string; streamText: string | null }> {
  const map = new Map<number, { dict: string; streamText: string | null }>();
  const objHeaderRe = /(\d+)\s+\d+\s+obj\b/g;
  let m: RegExpExecArray | null;
  while ((m = objHeaderRe.exec(text)) !== null) {
    const objNum = parseInt(m[1], 10);
    let pos = m.index + m[0].length;
    while (pos < text.length && /\s/.test(text[pos])) pos++;

    let dict = '';
    if (text[pos] === '<' && text[pos + 1] === '<') {
      let depth = 1;
      const dStart = pos;
      pos += 2;
      while (pos < text.length && depth > 0) {
        if (text[pos] === '(') {
          pos++;
          while (pos < text.length) {
            if (text[pos] === '\\') {
              pos += 2;
              continue;
            }
            if (text[pos] === ')') {
              pos++;
              break;
            }
            pos++;
          }
          continue;
        }
        if (text[pos] === '<' && text[pos + 1] === '<') {
          depth++;
          pos += 2;
          continue;
        }
        if (text[pos] === '>' && text[pos + 1] === '>') {
          depth--;
          pos += 2;
          continue;
        }
        pos++;
      }
      dict = text.slice(dStart + 2, Math.max(dStart + 2, pos - 2));
    }

    while (pos < text.length && /\s/.test(text[pos])) pos++;
    let streamText: string | null = null;
    if (text.startsWith('stream', pos)) {
      pos += 6;
      if (text[pos] === '\r' && text[pos + 1] === '\n') pos += 2;
      else if (text[pos] === '\n' || text[pos] === '\r') pos += 1;
      const endStreamIdx = text.indexOf('endstream', pos);
      if (endStreamIdx !== -1) {
        const isSkipStream =
          /\/Subtype\s*\/XML|\/Type\s*\/Metadata|\/Subtype\s*\/Image|\/Filter\s*\/DCTDecode/.test(dict);
        if (!isSkipStream && endStreamIdx - pos < 10_000_000) {
          const decoded = decompressPdfStream(dict, bytes.subarray(pos, endStreamIdx));
          if (!decoded.trimStart().startsWith('<?xpacket') && !decoded.startsWith('%!PS-Adobe')) {
            streamText = decoded;
          }
        }
        pos = endStreamIdx + 9;
      }
    }

    const endObjIdx = text.indexOf('endobj', pos);
    if (endObjIdx !== -1) {
      objHeaderRe.lastIndex = endObjIdx + 6;
    }
    map.set(objNum, { dict, streamText });
  }
  return map;
}

function extractPdfBox(dictStr: string): [number, number, number, number] | null {
  const boxMatch =
    dictStr.match(/\/TrimBox\s*\[\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*\]/) ||
    dictStr.match(/\/CropBox\s*\[\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*\]/) ||
    dictStr.match(/\/MediaBox\s*\[\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*\]/) ||
    dictStr.match(/\/ArtBox\s*\[\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*\]/);
  if (!boxMatch) return null;
  return [
    parseFloat(boxMatch[1]),
    parseFloat(boxMatch[2]),
    parseFloat(boxMatch[3]),
    parseFloat(boxMatch[4]),
  ];
}

function parsePdfOrAiDocument(
  bytes: Uint8Array,
  text: string,
  title: string,
  sourceFormat: string
): VectorDocument {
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
  const pdfObjects = parsePdfObjectsIndex(bytes, text);

  // Build /OCG object number -> layer name map
  const ocgNameByObjNum = new Map<number, string>();
  for (const [num, entry] of pdfObjects.entries()) {
    if (/\/Type\s*\/OCG\b/.test(entry.dict)) {
      const nm = entry.dict.match(/\/Name\s*\(([^)]+)\)/);
      if (nm) ocgNameByObjNum.set(num, nm[1]);
    }
  }

  // Collect structured /Type /Page definitions
  const pageNodes: Array<{
    box: [number, number, number, number];
    streams: string[];
    mcLayerMap: Map<string, string>;
  }> = [];

  for (const [, entry] of pdfObjects.entries()) {
    if (!/\/Type\s*\/Page\b/.test(entry.dict) || /\/Type\s*\/Pages\b/.test(entry.dict)) continue;
    const box = extractPdfBox(entry.dict) ?? extractPdfBox(text) ?? [0, 0, 800, 600];

    // Map /Resources /Properties </MC0 38 0 R> -> OCG layer name
    const mcLayerMap = new Map<string, string>();
    const propMatch = entry.dict.match(/\/Properties\s*<<([\s\S]*?)>>/);
    if (propMatch) {
      const refRe = /\/([A-Za-z0-9_.-]+)\s+(\d+)\s+\d+\s+R/g;
      let rm: RegExpExecArray | null;
      while ((rm = refRe.exec(propMatch[1])) !== null) {
        const ocgName = ocgNameByObjNum.get(parseInt(rm[2], 10));
        if (ocgName) mcLayerMap.set(`/${rm[1]}`, ocgName);
      }
    }

    const contentNums: number[] = [];
    const arrMatch = entry.dict.match(/\/Contents\s*\[([^\]]+)\]/);
    if (arrMatch) {
      const rRe = /(\d+)\s+\d+\s+R/g;
      let cm: RegExpExecArray | null;
      while ((cm = rRe.exec(arrMatch[1])) !== null) contentNums.push(parseInt(cm[1], 10));
    } else {
      const singleMatch = entry.dict.match(/\/Contents\s+(\d+)\s+\d+\s+R/);
      if (singleMatch) contentNums.push(parseInt(singleMatch[1], 10));
    }

    const pageStreams: string[] = [];
    for (const cNum of contentNums) {
      const st = pdfObjects.get(cNum)?.streamText;
      if (st && /\b(m|l|c|re|f|S|B|BT|cm|rg|RG|k|K|scn|SCN|Do)\b/.test(st)) {
        pageStreams.push(st);
      }
    }
    pageNodes.push({ box, streams: pageStreams, mcLayerMap });
  }

  const objects: VectorObject[] = [];
  const artboards: ArtboardItem[] = [];
  const warnings: string[] = [];

  if (pageNodes.length > 0) {
    const parsedPages = pageNodes.map((pg) => {
      const [minX, minY, maxX, maxY] = pg.box;
      const w = Math.max(10, round2(maxX - minX));
      const h = Math.max(10, round2(maxY - minY));
      const pageObjs: VectorObject[] = [];
      for (const st of pg.streams) {
        pageObjs.push(
          ...interpretPdfContentStream(st, minX, minY, h, defaultLayerId, ensureLayer, pg.mcLayerMap)
        );
      }
      return { w, h, pageObjs };
    });

    const nonEmptyPages = parsedPages.filter((p) => p.pageObjs.length > 0);
    const activePages = nonEmptyPages.length > 0 ? nonEmptyPages : parsedPages.slice(0, 1);

    let offsetX = 0;
    activePages.forEach((pg, idx) => {
      const abId = `ab_${idx + 1}`;
      artboards.push({
        id: abId,
        name: `Artboard ${idx + 1}`,
        x: round2(offsetX),
        y: 0,
        width: pg.w,
        height: pg.h,
        background: '#FFFFFF',
      });
      if (offsetX === 0) {
        objects.push(...pg.pageObjs);
      } else {
        for (const o of pg.pageObjs) {
          if (o.type === 'path') {
            objects.push({
              ...o,
              points: o.points.map((pt) => ({ ...pt, x: round2(pt.x + offsetX) })),
              holes: o.holes?.map((hl) => hl.map((pt) => ({ ...pt, x: round2(pt.x + offsetX) }))),
            });
          } else if (o.type === 'text' || o.type === 'rect' || o.type === 'image') {
            objects.push({ ...o, x: round2(o.x + offsetX) });
          } else {
            objects.push(o);
          }
        }
      }
      offsetX += pg.w + 80;
    });
  } else {
    // Fallback stream scan if no structured /Type /Page dictionary found
    const globalBox = extractPdfBox(text) ?? [0, 0, 800, 600];
    const [boxMinX, boxMinY, boxMaxX, boxMaxY] = globalBox;
    const artWidth = Math.max(100, round2(boxMaxX - boxMinX));
    const artHeight = Math.max(100, round2(boxMaxY - boxMinY));
    artboards.push({
      id: 'ab_1',
      name: 'Artboard 1',
      x: 0,
      y: 0,
      width: artWidth,
      height: artHeight,
      background: '#FFFFFF',
    });

    for (const [, entry] of pdfObjects.entries()) {
      if (
        entry.streamText &&
        !/\/AIPrivateData|\/AIMetaData/.test(entry.dict) &&
        /\b(m|l|c|re|f|S|B|BT|cm|rg|RG|k|K|scn|SCN)\b/.test(entry.streamText)
      ) {
        objects.push(
          ...interpretPdfContentStream(entry.streamText, boxMinX, boxMinY, artHeight, defaultLayerId, ensureLayer)
        );
      }
    }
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

  const primaryAb = artboards[0] ?? {
    id: 'ab_1',
    name: 'Artboard 1',
    x: 0,
    y: 0,
    width: 800,
    height: 600,
    background: '#FFFFFF',
  };

  return {
    id: uid('doc'),
    title,
    artboard: {
      name: primaryAb.name,
      width: primaryAb.width,
      height: primaryAb.height,
      background: '#FFFFFF',
    },
    ...(artboards.length > 1 ? { artboards } : {}),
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
    // Number or operator (guard against unmatched ')', ']', '>' causing infinite loop)
    let j = i;
    while (j < n && !/[\s<>\[\]()/%]/.test(stream[j])) j++;
    if (j === i) {
      tokens.push(ch);
      i++;
    } else {
      tokens.push(stream.slice(i, j));
      i = j;
    }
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

function isPointInPolygonPts(px: number, py: number, pts: AnchorPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x;
    const yi = pts[i].y;
    const xj = pts[j].x;
    const yj = pts[j].y;
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi || 1e-9) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function getSubpathBox(pts: AnchorPoint[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY, area: (maxX - minX) * (maxY - minY) };
}

function interpretPdfContentStream(
  stream: string,
  boxMinX: number,
  boxMinY: number,
  artHeight: number,
  defaultLayerId: string,
  ensureLayer: (name: string) => string,
  mcLayerMap?: Map<string, string>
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
  let clipSubpaths: Array<{ points: AnchorPoint[]; closed: boolean }> = [];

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
    const valid = subpaths.filter((sp) => sp.points.length >= 2);
    if (valid.length === 0) {
      subpaths = [];
      return;
    }

    // Group interior subpaths as compound holes when painted together in one path
    const boxes = valid.map((sp) => getSubpathBox(sp.points));
    const holeParentIdx = new Array<number>(valid.length).fill(-1);
    if (valid.length > 1) {
      for (let i = 0; i < valid.length; i++) {
        let bestParent = -1;
        let bestArea = Infinity;
        const probe = valid[i].points[0];
        for (let j = 0; j < valid.length; j++) {
          if (i === j) continue;
          if (
            boxes[j].area > boxes[i].area * 1.05 &&
            boxes[i].minX >= boxes[j].minX - 1 &&
            boxes[i].maxX <= boxes[j].maxX + 1 &&
            boxes[i].minY >= boxes[j].minY - 1 &&
            boxes[i].maxY <= boxes[j].maxY + 1 &&
            isPointInPolygonPts(probe.x, probe.y, valid[j].points)
          ) {
            if (boxes[j].area < bestArea) {
              bestArea = boxes[j].area;
              bestParent = j;
            }
          }
        }
        holeParentIdx[i] = bestParent;
      }
    }

    for (let idx = 0; idx < valid.length; idx++) {
      if (holeParentIdx[idx] !== -1) continue;
      const sp = valid[idx];
      const holes = valid
        .map((cand, cIdx) => (holeParentIdx[cIdx] === idx ? cand.points : null))
        .filter((h): h is AnchorPoint[] => Boolean(h && h.length >= 2));

      const obj: VectorPath = {
        id: uid('ai_path'),
        type: 'path',
        name: `Path ${objects.length + 1}`,
        points: sp.points,
        ...(holes.length > 0 ? { holes, fillRule: 'evenodd' as const } : {}),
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
        clipSubpaths = [];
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
      case 'sc':
      case 'scn':
      case 'SC':
      case 'SCN': {
        const isStroke = tok === 'SC' || tok === 'SCN';
        const nums = operandStack
          .filter((op) => /^[-+]?(?:\d*\.\d+|\d+\.?)$/.test(op))
          .map((op) => parseFloat(op) || 0);
        let resolvedHex: string | null = null;
        if (nums.length >= 4) {
          const [c, m, y, k] = nums.slice(-4);
          resolvedHex = cmykToHex(c, m, y, k);
        } else if (nums.length === 3) {
          resolvedHex = rgb01ToHex(nums[0], nums[1], nums[2]);
        } else if (nums.length === 1) {
          const v = nums[0];
          resolvedHex = rgb01ToHex(v, v, v);
        }
        if (resolvedHex) {
          if (isStroke) state.stroke = resolvedHex;
          else state.fill = resolvedHex;
        }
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
      case 'W':
      case 'W*': {
        flushCurrSubpath();
        clipSubpaths = subpaths.map((sp) => ({ ...sp }));
        operandStack.length = 0;
        break;
      }
      case 'sh': {
        if (clipSubpaths.length > 0) {
          const saved = subpaths;
          subpaths = clipSubpaths;
          paintPath(true, false);
          subpaths = saved;
          clipSubpaths = [];
        }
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
        // Check if Adobe Illustrator /OCG layer name is referenced in dict or /Properties map
        const props = operandStack[operandStack.length - 1] ?? '';
        const titleMatch = props.match(/\/Title\s*\(([^)]+)\)/);
        if (titleMatch) {
          state.layerId = ensureLayer(titleMatch[1]);
        } else if (mcLayerMap && props.startsWith('/')) {
          const mappedName = mcLayerMap.get(props);
          if (mappedName) state.layerId = ensureLayer(mappedName);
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
        case 'eofill':
        case 'S':
        case 's':
        case 'stroke':
        case 'B':
        case 'b': {
          const doFill = ['f', 'F', 'fill', 'eofill', 'B', 'b'].includes(part);
          const doStroke = ['S', 's', 'stroke', 'B', 'b'].includes(part);
          const isClosed = closed || ['f', 's', 'b'].includes(part);
          if (points.length >= 2) {
            objects.push({
              id: uid('ps_path'),
              type: 'path',
              name: `Path ${objects.length + 1}`,
              points,
              closed: isClosed,
              fillRule: part === 'eofill' ? 'evenodd' : undefined,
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
        case 'gsave':
        case 'grestore': {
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
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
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
      stack[stack.length - 1].textContent += (stack[stack.length - 1].textContent ? '\n' : '') + textBetween.trim();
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
  const fnRegex = /(translate|scale|rotate|skewX|skewY|matrix)\s*\(([^)]+)\)/g;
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
    } else if (fn === 'skewX') {
      const rad = ((args[0] ?? 0) * Math.PI) / 180;
      next = [1, 0, Math.tan(rad), 1, 0, 0];
    } else if (fn === 'skewY') {
      const rad = ((args[0] ?? 0) * Math.PI) / 180;
      next = [1, Math.tan(rad), 0, 1, 0, 0];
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

interface CssRuleEntry {
  selector: string;
  specificity: number;
  order: number;
  declarations: Record<string, string>;
}

function parseCssStylesheet(cssText: string): CssRuleEntry[] {
  const cleaned = cssText.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules: CssRuleEntry[] = [];
  const blockRegex = /([^{}]+)\{([^}]*)\}/g;
  let m: RegExpExecArray | null;
  let order = 0;

  while ((m = blockRegex.exec(cleaned)) !== null) {
    const rawSelectors = m[1].split(',').map((s) => s.trim()).filter(Boolean);
    const declarations = parseInlineStyle(m[2]);
    if (Object.keys(declarations).length === 0) continue;

    for (const sel of rawSelectors) {
      let spec = 0;
      const ids = sel.match(/#[\w-]+/g);
      const classes = sel.match(/\.[\w-]+/g);
      if (ids) spec += ids.length * 100;
      if (classes) spec += classes.length * 10;
      const tagStripped = sel.replace(/#[\w-]+/g, '').replace(/\.[\w-]+/g, '').trim();
      if (tagStripped && tagStripped !== '*') spec += 1;
      rules.push({
        selector: sel,
        specificity: spec,
        order: order++,
        declarations,
      });
    }
  }
  return rules;
}

function matchesSimpleSelector(node: SvgNode, simpleSel: string): boolean {
  const token = simpleSel.trim();
  if (!token || token === '*') return true;
  let remaining = token;

  // Extract #id
  const idMatch = remaining.match(/#([\w-]+)/);
  if (idMatch) {
    if (node.attrs.id !== idMatch[1]) return false;
    remaining = remaining.replace(idMatch[0], '');
  }

  // Extract .class tokens
  const classList = (node.attrs.class ?? '').trim().split(/\s+/).filter(Boolean);
  const classMatches = remaining.match(/\.([\w-]+)/g);
  if (classMatches) {
    for (const cm of classMatches) {
      const cls = cm.slice(1);
      if (!classList.includes(cls)) return false;
      remaining = remaining.replace(cm, '');
    }
  }

  // Check tag name if remaining
  const tagName = remaining.trim().toLowerCase();
  if (tagName && node.tag.toLowerCase() !== tagName) {
    return false;
  }
  return true;
}

function resolveCssForNode(node: SvgNode, cssRules: CssRuleEntry[]): Record<string, string> {
  if (cssRules.length === 0) return {};
  const matched: CssRuleEntry[] = [];
  for (const rule of cssRules) {
    // Support simple or descendant selector (match last compound part against node)
    const parts = rule.selector.split(/\s+/).filter(Boolean);
    const lastPart = parts[parts.length - 1];
    if (lastPart && matchesSimpleSelector(node, lastPart)) {
      matched.push(rule);
    }
  }
  matched.sort((a, b) => a.specificity - b.specificity || a.order - b.order);
  const merged: Record<string, string> = {};
  for (const r of matched) {
    Object.assign(merged, r.declarations);
  }
  return merged;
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
      parentId: null,
      expanded: true,
    };
    layers.push(l);
    return l.id;
  };

  const defaultLayerId = ensureLayer('Layer 1');
  const objects: VectorObject[] = [];

  // Collect <style> CSS rules, <linearGradient>/<radialGradient>, <clipPath>, <mask>, and id registry
  const gradientDefs = new Map<string, GradientFill>();
  const clipDefs = new Map<string, SvgNode>();
  const maskDefs = new Map<string, SvgNode>();
  const nodeById = new Map<string, SvgNode>();
  const cssRules: CssRuleEntry[] = [];

  const collectDefsAndStyles = (node: SvgNode) => {
    const t = node.tag.toLowerCase();
    if (node.attrs.id) {
      nodeById.set(node.attrs.id, node);
    }
    if (t === 'style' && node.textContent) {
      cssRules.push(...parseCssStylesheet(node.textContent));
    }
    if (t === 'clippath' && node.attrs.id) {
      clipDefs.set(node.attrs.id, node);
    }
    if (t === 'mask' && node.attrs.id) {
      maskDefs.set(node.attrs.id, node);
    }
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
    for (const child of node.children) collectDefsAndStyles(child);
  };
  collectDefsAndStyles(root);

  interface InheritedStyle {
    fill: string | null;
    gradient: GradientFill | null;
    stroke: string | null;
    strokeGradient: GradientFill | null;
    strokeWidth: number;
    strokeDash: 'solid' | 'dashed' | 'dotted';
    opacity: number;
    mat: Mat2D;
    layerId: string;
    clipGroupId?: string | null;
  }

  const parseShapeNode = (
    node: SvgNode,
    mat: Mat2D,
    style: {
      fill: string | null;
      gradient: GradientFill | null;
      stroke: string | null;
      strokeGradient: GradientFill | null;
      strokeWidth: number;
      strokeDash: 'solid' | 'dashed' | 'dotted';
      opacity: number;
      layerId: string;
      clipGroupId?: string | null;
      isClipMask?: boolean;
      arrowStart?: 'none' | 'triangle';
      arrowEnd?: 'none' | 'triangle';
    }
  ): VectorObject[] => {
    const tag = node.tag.toLowerCase();
    const emitted: VectorObject[] = [];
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
          emitted.push({
            id: uid('svg_rect'),
            type: 'rect',
            name: node.attrs.id || `Rectangle ${objects.length + 1}`,
            x: p.x,
            y: p.y,
            width: round2(w),
            height: round2(h),
            rx: round2(rx),
            fill: style.fill,
            gradient: style.gradient,
            stroke: style.stroke,
            strokeGradient: style.strokeGradient,
            strokeWidth: style.strokeWidth,
            strokeDash: style.strokeDash,
            opacity: style.opacity,
            rotation: 0,
            visible: true,
            locked: false,
            layerId: style.layerId,
            clipGroupId: style.clipGroupId ?? null,
            isClipMask: style.isClipMask,
          });
        } else {
          emitted.push({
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
            fill: style.fill,
            gradient: style.gradient,
            stroke: style.stroke,
            strokeGradient: style.strokeGradient,
            strokeWidth: style.strokeWidth,
            strokeDash: style.strokeDash,
            opacity: style.opacity,
            rotation: 0,
            visible: true,
            locked: false,
            layerId: style.layerId,
            clipGroupId: style.clipGroupId ?? null,
            isClipMask: style.isClipMask,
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
        emitted.push({
          id: uid('svg_ell'),
          type: 'ellipse',
          name: node.attrs.id || `Ellipse ${objects.length + 1}`,
          cx: p.x,
          cy: p.y,
          rx: round2(rx * sx),
          ry: round2(ry * sy),
          fill: style.fill,
          gradient: style.gradient,
          stroke: style.stroke,
          strokeGradient: style.strokeGradient,
          strokeWidth: style.strokeWidth,
          strokeDash: style.strokeDash,
          opacity: style.opacity,
          rotation: 0,
          visible: true,
          locked: false,
          layerId: style.layerId,
          clipGroupId: style.clipGroupId ?? null,
          isClipMask: style.isClipMask,
        });
      }
    } else if (tag === 'line') {
      const x1 = parseFloat(node.attrs.x1 ?? '0') || 0;
      const y1 = parseFloat(node.attrs.y1 ?? '0') || 0;
      const x2 = parseFloat(node.attrs.x2 ?? '0') || 0;
      const y2 = parseFloat(node.attrs.y2 ?? '0') || 0;
      emitted.push({
        id: uid('svg_line'),
        type: 'path',
        name: node.attrs.id || `Line ${objects.length + 1}`,
        points: [transformPt(x1, y1), transformPt(x2, y2)],
        closed: false,
        fill: null,
        stroke: style.stroke ?? '#000000',
        strokeGradient: style.strokeGradient,
        strokeWidth: Math.max(1, style.strokeWidth),
        strokeDash: style.strokeDash,
        arrowStart: style.arrowStart,
        arrowEnd: style.arrowEnd,
        opacity: style.opacity,
        rotation: 0,
        visible: true,
        locked: false,
        layerId: style.layerId,
        clipGroupId: style.clipGroupId ?? null,
        isClipMask: style.isClipMask,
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
        emitted.push({
          id: uid('svg_poly'),
          type: 'path',
          name: node.attrs.id || `${tag === 'polygon' ? 'Polygon' : 'Polyline'} ${objects.length + 1}`,
          points: pts,
          closed: tag === 'polygon',
          fill: tag === 'polygon' ? style.fill : null,
          gradient: tag === 'polygon' ? style.gradient : null,
          stroke: style.stroke,
          strokeGradient: style.strokeGradient,
          strokeWidth: style.strokeWidth,
          strokeDash: style.strokeDash,
          arrowStart: style.arrowStart,
          arrowEnd: style.arrowEnd,
          opacity: style.opacity,
          rotation: 0,
          visible: true,
          locked: false,
          layerId: style.layerId,
          clipGroupId: style.clipGroupId ?? null,
          isClipMask: style.isClipMask,
        });
      }
    } else if (tag === 'path' && node.attrs.d) {
      const subpaths = svgPathToSubpaths(node.attrs.d);
      for (const sp of subpaths) {
        if (sp.points.length < 2) continue;
        emitted.push({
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
          fill: style.fill,
          gradient: style.gradient,
          stroke: style.stroke,
          strokeGradient: style.strokeGradient,
          strokeWidth: style.strokeWidth,
          strokeDash: style.strokeDash,
          arrowStart: style.arrowStart,
          arrowEnd: style.arrowEnd,
          opacity: style.opacity,
          rotation: 0,
          visible: true,
          locked: false,
          layerId: style.layerId,
          clipGroupId: style.clipGroupId ?? null,
          isClipMask: style.isClipMask,
        });
      }
    } else if (tag === 'image') {
      const href = node.attrs.href ?? node.attrs['xlink:href'] ?? '';
      const x = parseFloat(node.attrs.x ?? '0') || 0;
      const y = parseFloat(node.attrs.y ?? '0') || 0;
      const w = parseFloat(node.attrs.width ?? '100') || 100;
      const h = parseFloat(node.attrs.height ?? '100') || 100;
      if (href && w > 0 && h > 0) {
        const p = transformPt(x, y);
        const sx = Math.hypot(mat[0], mat[1]);
        const sy = Math.hypot(mat[2], mat[3]);
        emitted.push({
          id: uid('svg_img'),
          type: 'image',
          name: node.attrs.id || `Image ${objects.length + 1}`,
          x: p.x,
          y: p.y,
          width: round2(w * sx),
          height: round2(h * sy),
          href,
          embedMode: href.startsWith('data:') ? 'embedded' : 'linked',
          linkStatus: 'ok',
          sourceFilename: href.startsWith('data:') ? undefined : href.split('/').pop() || 'image',
          naturalWidth: Math.round(w),
          naturalHeight: Math.round(h),
          fill: null,
          stroke: null,
          strokeWidth: 0,
          opacity: style.opacity,
          rotation: 0,
          visible: true,
          locked: false,
          layerId: style.layerId,
          clipGroupId: style.clipGroupId ?? null,
        });
      }
    } else if (tag === 'text' && node.textContent.trim()) {
      const x = parseFloat(node.attrs.x ?? '0') || 0;
      const y = parseFloat(node.attrs.y ?? '0') || 0;
      const inline = parseInlineStyle(node.attrs.style);
      const css = resolveCssForNode(node, cssRules);
      const fs = parseFloat(inline['font-size'] ?? css['font-size'] ?? node.attrs['font-size'] ?? '24') || 24;
      const fw = inline['font-weight'] ?? css['font-weight'] ?? node.attrs['font-weight'] ?? '600';
      const ff = (inline['font-family'] ?? css['font-family'] ?? node.attrs['font-family'] ?? 'Plus Jakarta Sans')
        .replace(/["']/g, '')
        .split(',')[0]
        .trim();
      const p = transformPt(x, y);
      emitted.push({
        id: uid('svg_txt'),
        type: 'text',
        name: node.textContent.trim().slice(0, 24),
        x: p.x,
        y: p.y,
        text: node.textContent.trim(),
        fontSize: fs,
        fontFamily: ff || 'Plus Jakarta Sans',
        fontWeight: fw,
        fill: style.fill ?? '#000000',
        stroke: style.stroke,
        strokeWidth: style.strokeWidth,
        opacity: style.opacity,
        rotation: 0,
        visible: true,
        locked: false,
        layerId: style.layerId,
        clipGroupId: style.clipGroupId ?? null,
      });
    }
    return emitted;
  };

  const visitedUseIds = new Set<string>();

  const visit = (node: SvgNode, parent: InheritedStyle, depth: number, allowSymbolRoot = false) => {
    const tag = node.tag.toLowerCase();
    // Skip non-rendered <defs>, <clipPath>, <mask>, <style>, <linearGradient>, <radialGradient>, <symbol>
    if (
      tag === 'defs' ||
      tag === 'clippath' ||
      tag === 'mask' ||
      tag === 'style' ||
      tag === 'lineargradient' ||
      tag === 'radialgradient' ||
      (tag === 'symbol' && !allowSymbolRoot)
    ) {
      return;
    }

    const css = resolveCssForNode(node, cssRules);
    const inline = parseInlineStyle(node.attrs.style);
    const getProp = (name: string): string | undefined =>
      inline[name] ?? css[name] ?? node.attrs[name];

    const fillAttr = getProp('fill');
    const strokeAttr = getProp('stroke');
    const swAttr = getProp('stroke-width');
    const dashAttr = getProp('stroke-dasharray');
    const opAttr = getProp('opacity');
    const clipAttr = getProp('clip-path') ?? node.attrs['clip-path'];
    const maskAttr = getProp('mask') ?? node.attrs.mask;
    const markerStart = getProp('marker-start') ?? node.attrs['marker-start'];
    const markerEnd = getProp('marker-end') ?? node.attrs['marker-end'];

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

    let stroke = parent.stroke;
    let strokeGradient = parent.strokeGradient;
    if (strokeAttr !== undefined) {
      const urlMatch = strokeAttr.match(/url\(#([^)]+)\)/);
      if (urlMatch && gradientDefs.has(urlMatch[1])) {
        strokeGradient = gradientDefs.get(urlMatch[1]) ?? null;
        stroke = strokeGradient?.stops[0]?.color ?? '#111827';
      } else {
        strokeGradient = null;
        stroke = normalizeColor(strokeAttr);
      }
    }

    const strokeWidth = swAttr !== undefined ? parseFloat(swAttr) || 0 : parent.strokeWidth;
    const strokeDash: 'solid' | 'dashed' | 'dotted' = dashAttr && dashAttr !== 'none'
      ? dashAttr.startsWith('1 ') || dashAttr.startsWith('1,')
        ? 'dotted'
        : 'dashed'
      : dashAttr === 'none'
      ? 'solid'
      : parent.strokeDash;
    const opacity = opAttr !== undefined ? Math.min(1, Math.max(0, parseFloat(opAttr))) : parent.opacity;
    const mat = mulMat(parent.mat, parseSvgTransform(node.attrs.transform));

    let layerId = parent.layerId;
    if (tag === 'g' && depth === 1 && (node.attrs['inkscape:label'] || node.attrs.id)) {
      layerId = ensureLayer(node.attrs['inkscape:label'] || node.attrs.id);
    }

    // Resolve <clipPath> or <mask> referencing defs
    let activeClipGroupId = parent.clipGroupId ?? null;
    const refMatch = (clipAttr || maskAttr || '').match(/url\(#([^)]+)\)/);
    if (refMatch) {
      const refId = refMatch[1];
      const clipDef = clipDefs.get(refId) ?? maskDefs.get(refId);
      if (clipDef && clipDef.children.length > 0) {
        const newClipId = uid('svgclip');
        const maskNode = clipDef.children[0];
        const maskMat = mulMat(mat, parseSvgTransform(clipDef.attrs.transform));
        const maskObjects = parseShapeNode(maskNode, maskMat, {
          fill: null,
          gradient: null,
          stroke: null,
          strokeGradient: null,
          strokeWidth: 0,
          strokeDash: 'solid',
          opacity: 1,
          layerId,
          clipGroupId: newClipId,
          isClipMask: true,
        });
        if (maskObjects.length > 0) {
          objects.push(maskObjects[0]);
          activeClipGroupId = newClipId;
        }
      }
    }

    const nextStyle: InheritedStyle = {
      fill,
      gradient,
      stroke,
      strokeGradient,
      strokeWidth,
      strokeDash,
      opacity,
      mat,
      layerId,
      clipGroupId: activeClipGroupId,
    };

    // Handle <use href="#target" x="..." y="..." />
    if (tag === 'use') {
      const rawHref = node.attrs.href ?? node.attrs['xlink:href'] ?? '';
      const targetId = rawHref.replace(/^#/, '').trim();
      const targetNode = targetId ? nodeById.get(targetId) : undefined;
      if (targetNode && !visitedUseIds.has(targetId)) {
        visitedUseIds.add(targetId);
        const ux = parseFloat(node.attrs.x ?? '0') || 0;
        const uy = parseFloat(node.attrs.y ?? '0') || 0;
        const useMat = mulMat(mat, [1, 0, 0, 1, ux, uy]);
        const targetStyle: InheritedStyle = {
          ...nextStyle,
          mat: useMat,
        };
        visit(targetNode, targetStyle, depth + 1, true);
        visitedUseIds.delete(targetId);
      }
      return;
    }

    const shapes = parseShapeNode(node, mat, {
      ...nextStyle,
      arrowStart: markerStart ? 'triangle' : 'none',
      arrowEnd: markerEnd ? 'triangle' : 'none',
    });
    objects.push(...shapes);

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
      strokeGradient: null,
      strokeWidth: 1,
      strokeDash: 'solid',
      opacity: 1,
      mat: [1, 0, 0, 1, 0, 0],
      layerId: defaultLayerId,
      clipGroupId: null,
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

// ============================================================================
// 4. AutoCAD DXF ASCII PARSER
// ============================================================================

function dxfAciToHex(aci: number): string {
  switch (aci) {
    case 1:
      return '#EF4444';
    case 2:
      return '#EAB308';
    case 3:
      return '#22C55E';
    case 4:
      return '#06B6D4';
    case 5:
      return '#2563EB';
    case 6:
      return '#D946EF';
    case 30:
      return '#F97316';
    case 8:
    case 9:
      return '#6B7280';
    default:
      return '#111827';
  }
}

export function parseDxfDocument(rawText: string, title: string): VectorDocument {
  const rawLines = rawText.replace(/\r\n?/g, '\n').split('\n');
  const pairs: Array<{ code: number; value: string }> = [];
  for (let i = 0; i + 1 < rawLines.length; i += 2) {
    const code = parseInt(rawLines[i].trim(), 10);
    if (Number.isNaN(code)) continue;
    pairs.push({ code, value: rawLines[i + 1].trim() });
  }

  let section = '';
  let extMaxW = 0;
  let extMaxH = 0;
  let lastHeaderVar = '';

  const layersMap = new Map<string, VectorLayer>();
  const ensureLayer = (rawName: string): string => {
    const name = rawName.trim() || 'Layer 1';
    let existing = layersMap.get(name);
    if (!existing) {
      existing = {
        id: uid('dxf_layer'),
        name,
        color: LAYER_COLORS[layersMap.size % LAYER_COLORS.length],
        visible: true,
        locked: false,
      };
      layersMap.set(name, existing);
    }
    return existing.id;
  };

  type RawDxfEntity = {
    type: string;
    layer: string;
    aci: number;
    closed: boolean;
    x: number;
    y: number;
    x2: number;
    y2: number;
    radius: number;
    startDeg: number;
    endDeg: number;
    text: string;
    vertices: Array<{ x: number; y: number }>;
  };

  const entities: RawDxfEntity[] = [];
  let currEntity: RawDxfEntity | null = null;
  let inPolyline = false;
  let activePolyline: RawDxfEntity | null = null;
  let lwPendingX: number | null = null;

  const flushEntity = () => {
    if (!currEntity) return;
    if (currEntity.type === 'POLYLINE') {
      activePolyline = currEntity;
      inPolyline = true;
      currEntity = null;
      return;
    }
    if (currEntity.type === 'VERTEX' && inPolyline && activePolyline) {
      activePolyline.vertices.push({ x: currEntity.x, y: currEntity.y });
      currEntity = null;
      return;
    }
    if (currEntity.type === 'SEQEND' && inPolyline && activePolyline) {
      entities.push(activePolyline);
      activePolyline = null;
      inPolyline = false;
      currEntity = null;
      return;
    }
    if (['LINE', 'LWPOLYLINE', 'CIRCLE', 'ARC', 'TEXT', 'MTEXT'].includes(currEntity.type)) {
      entities.push(currEntity);
    }
    currEntity = null;
  };

  for (let i = 0; i < pairs.length; i++) {
    const { code, value } = pairs[i];
    if (code === 0 && value === 'SECTION') {
      flushEntity();
      const next = pairs[i + 1];
      if (next && next.code === 2) {
        section = next.value.toUpperCase();
        i++;
      }
      continue;
    }
    if (code === 0 && value === 'ENDSEC') {
      flushEntity();
      section = '';
      continue;
    }

    if (section === 'HEADER') {
      if (code === 9) {
        lastHeaderVar = value;
      } else if (lastHeaderVar === '$EXTMAX') {
        const num = parseFloat(value);
        if (code === 10 && Number.isFinite(num)) extMaxW = num;
        if (code === 20 && Number.isFinite(num)) extMaxH = num;
      }
      continue;
    }

    if (section === 'ENTITIES') {
      if (code === 0) {
        flushEntity();
        lwPendingX = null;
        currEntity = {
          type: value.toUpperCase(),
          layer: 'Layer 1',
          aci: 7,
          closed: false,
          x: 0,
          y: 0,
          x2: 0,
          y2: 0,
          radius: 10,
          startDeg: 0,
          endDeg: 360,
          text: '',
          vertices: [],
        };
        continue;
      }
      if (!currEntity) continue;
      if (code === 8) currEntity.layer = value || 'Layer 1';
      else if (code === 62) currEntity.aci = parseInt(value, 10) || 7;
      else if (code === 70) currEntity.closed = (parseInt(value, 10) & 1) === 1;
      else if (code === 1) currEntity.text = value;
      else {
        const num = parseFloat(value);
        if (!Number.isFinite(num)) continue;
        if (currEntity.type === 'LWPOLYLINE') {
          if (code === 10) lwPendingX = num;
          else if (code === 20 && lwPendingX !== null) {
            currEntity.vertices.push({ x: lwPendingX, y: num });
            lwPendingX = null;
          }
        } else {
          if (code === 10) currEntity.x = num;
          else if (code === 20) currEntity.y = num;
          else if (code === 11) currEntity.x2 = num;
          else if (code === 21) currEntity.y2 = num;
          else if (code === 40) currEntity.radius = num;
          else if (code === 50) currEntity.startDeg = num;
          else if (code === 51) currEntity.endDeg = num;
        }
      }
    }
  }
  flushEntity();

  // Determine bounding box for clean Y-up to Y-down inversion
  let maxX = extMaxW;
  let maxY = extMaxH;
  for (const ent of entities) {
    if (ent.type === 'LINE') {
      maxX = Math.max(maxX, ent.x, ent.x2);
      maxY = Math.max(maxY, ent.y, ent.y2);
    } else if (ent.type === 'CIRCLE' || ent.type === 'ARC') {
      maxX = Math.max(maxX, ent.x + ent.radius);
      maxY = Math.max(maxY, ent.y + ent.radius);
    } else if (ent.type === 'TEXT' || ent.type === 'MTEXT') {
      maxX = Math.max(maxX, ent.x);
      maxY = Math.max(maxY, ent.y);
    } else {
      for (const v of ent.vertices) {
        maxX = Math.max(maxX, v.x);
        maxY = Math.max(maxY, v.y);
      }
    }
  }

  const artW = Math.max(200, round2(extMaxW > 0 ? extMaxW : Math.max(900, maxX + 40)));
  const artH = Math.max(200, round2(extMaxH > 0 ? extMaxH : Math.max(640, maxY + 40)));
  const toCanvasY = (cadY: number) => round2(artH - cadY);

  const objects: VectorObject[] = [];
  for (const ent of entities) {
    const layerId = ensureLayer(ent.layer);
    const stroke = dxfAciToHex(ent.aci);

    if (ent.type === 'LINE') {
      objects.push({
        id: uid('dxf_line'),
        type: 'path',
        name: `DXF Line ${objects.length + 1}`,
        points: [
          { x: round2(ent.x), y: toCanvasY(ent.y) },
          { x: round2(ent.x2), y: toCanvasY(ent.y2) },
        ],
        closed: false,
        fill: null,
        stroke,
        strokeWidth: 1.5,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId,
      });
    } else if (ent.type === 'POLYLINE' || ent.type === 'LWPOLYLINE') {
      if (ent.vertices.length < 2) continue;
      objects.push({
        id: uid('dxf_poly'),
        type: 'path',
        name: `DXF Polyline ${objects.length + 1}`,
        points: ent.vertices.map((v) => ({ x: round2(v.x), y: toCanvasY(v.y) })),
        closed: ent.closed,
        fill: null,
        stroke,
        strokeWidth: 1.5,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId,
      });
    } else if (ent.type === 'CIRCLE') {
      objects.push({
        id: uid('dxf_circ'),
        type: 'ellipse',
        name: `DXF Circle ${objects.length + 1}`,
        cx: round2(ent.x),
        cy: toCanvasY(ent.y),
        rx: Math.max(1, round2(ent.radius)),
        ry: Math.max(1, round2(ent.radius)),
        fill: null,
        stroke,
        strokeWidth: 1.5,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId,
      });
    } else if (ent.type === 'ARC') {
      const s = (ent.startDeg * Math.PI) / 180;
      const eDeg = ent.endDeg <= ent.startDeg ? ent.endDeg + 360 : ent.endDeg;
      const eRad = (eDeg * Math.PI) / 180;
      const steps = 16;
      const pts: AnchorPoint[] = [];
      for (let k = 0; k <= steps; k++) {
        const a = s + ((eRad - s) * k) / steps;
        pts.push({
          x: round2(ent.x + Math.cos(a) * ent.radius),
          y: toCanvasY(ent.y + Math.sin(a) * ent.radius),
        });
      }
      objects.push({
        id: uid('dxf_arc'),
        type: 'path',
        name: `DXF Arc ${objects.length + 1}`,
        points: pts,
        closed: false,
        fill: null,
        stroke,
        strokeWidth: 1.5,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId,
      });
    } else if ((ent.type === 'TEXT' || ent.type === 'MTEXT') && ent.text.trim()) {
      objects.push({
        id: uid('dxf_txt'),
        type: 'text',
        name: ent.text.trim().slice(0, 24),
        x: round2(ent.x),
        y: toCanvasY(ent.y),
        text: ent.text.trim(),
        fontSize: Math.max(8, round2(ent.radius || 16)),
        fontFamily: 'Plus Jakarta Sans',
        fontWeight: '500',
        fill: stroke,
        stroke: null,
        strokeWidth: 0,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId,
      });
    }
  }

  const layers = Array.from(layersMap.values());
  if (layers.length === 0) {
    layers.push({
      id: uid('dxf_layer'),
      name: 'Layer 1',
      color: LAYER_COLORS[0],
      visible: true,
      locked: false,
    });
  }

  return {
    id: uid('doc'),
    title,
    artboard: {
      name: 'Artboard 1',
      width: artW,
      height: artH,
      background: '#FFFFFF',
    },
    layers,
    objects,
    sourceFormat: 'DXF',
  };
}

// ============================================================================
// HPGL Cutting Plotter (.PLT) Importer (40 plotter units = 1 mm)
// ============================================================================

const HPGL_PLOTTER_UNITS_PER_PX = (25.4 / 72) * 40;

export function parsePltToDocument(text: string, title: string): VectorDocument {
  const tokens = text
    .split(/[;\r\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  interface PltStroke {
    pen: number;
    pts: Array<{ x: number; y: number }>;
  }

  const strokes: PltStroke[] = [];
  let currentPen = 1;
  let penDown = false;
  let isRelative = false;
  let curX = 0;
  let curY = 0;
  let activeStroke: PltStroke | null = null;
  let ipBounds: { wUnits: number; hUnits: number } | null = null;

  const flushStroke = () => {
    if (activeStroke && activeStroke.pts.length >= 2) {
      strokes.push(activeStroke);
    }
    activeStroke = null;
  };

  const parseNums = (raw: string): number[] => {
    const matches = raw.match(/[-+]?(?:\d+\.?\d*|\.\d+)/g);
    return matches ? matches.map(Number).filter(Number.isFinite) : [];
  };

  for (const cmd of tokens) {
    const upper = cmd.slice(0, 2).toUpperCase();
    const argStr = cmd.slice(2);

    if (upper === 'IN') {
      flushStroke();
      penDown = false;
      isRelative = false;
      curX = 0;
      curY = 0;
    } else if (upper === 'PA') {
      isRelative = false;
      const nums = parseNums(argStr);
      for (let i = 0; i + 1 < nums.length; i += 2) {
        curX = nums[i];
        curY = nums[i + 1];
        if (penDown) {
          if (!activeStroke) activeStroke = { pen: currentPen, pts: [] };
          activeStroke.pts.push({ x: curX, y: curY });
        }
      }
    } else if (upper === 'PR') {
      isRelative = true;
      const nums = parseNums(argStr);
      for (let i = 0; i + 1 < nums.length; i += 2) {
        curX += nums[i];
        curY += nums[i + 1];
        if (penDown) {
          if (!activeStroke) activeStroke = { pen: currentPen, pts: [] };
          activeStroke.pts.push({ x: curX, y: curY });
        }
      }
    } else if (upper === 'SP') {
      flushStroke();
      const nums = parseNums(argStr);
      if (nums.length > 0 && nums[0] > 0) {
        currentPen = Math.floor(nums[0]);
      }
    } else if (upper === 'IP') {
      const nums = parseNums(argStr);
      if (nums.length >= 4 && nums[2] > nums[0] && nums[3] > nums[1]) {
        ipBounds = { wUnits: nums[2] - nums[0], hUnits: nums[3] - nums[1] };
      }
    } else if (upper === 'PU') {
      flushStroke();
      penDown = false;
      const nums = parseNums(argStr);
      for (let i = 0; i + 1 < nums.length; i += 2) {
        curX = isRelative ? curX + nums[i] : nums[i];
        curY = isRelative ? curY + nums[i + 1] : nums[i + 1];
      }
    } else if (upper === 'PD') {
      if (!penDown) {
        penDown = true;
        activeStroke = { pen: currentPen, pts: [{ x: curX, y: curY }] };
      } else if (!activeStroke) {
        activeStroke = { pen: currentPen, pts: [{ x: curX, y: curY }] };
      }
      const nums = parseNums(argStr);
      for (let i = 0; i + 1 < nums.length; i += 2) {
        curX = isRelative ? curX + nums[i] : nums[i];
        curY = isRelative ? curY + nums[i + 1] : nums[i + 1];
        activeStroke.pts.push({ x: curX, y: curY });
      }
    }
  }
  flushStroke();

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of strokes) {
    for (const p of s.pts) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
  }

  const hasPts = Number.isFinite(minX) && Number.isFinite(maxY);
  const shiftX = hasPts && minX < 0 ? -minX : 0;
  const shiftY = hasPts && minY < 0 ? -minY : 0;

  const artW = ipBounds
    ? Math.max(200, round2(ipBounds.wUnits / HPGL_PLOTTER_UNITS_PER_PX))
    : hasPts
    ? Math.max(200, round2((maxX + shiftX) / HPGL_PLOTTER_UNITS_PER_PX + 40))
    : 900;
  const artH = ipBounds
    ? Math.max(200, round2(ipBounds.hUnits / HPGL_PLOTTER_UNITS_PER_PX))
    : hasPts
    ? Math.max(200, round2((maxY + shiftY) / HPGL_PLOTTER_UNITS_PER_PX + 40))
    : 640;

  const layersMap = new Map<number, VectorLayer>();
  const ensurePenLayer = (pen: number): VectorLayer => {
    const found = layersMap.get(pen);
    if (found) return found;
    const layerName =
      pen === 1 ? 'CutContour (SP1)' : pen === 2 ? 'Crease (SP2)' : `Plotter SP${pen}`;
    const layerColor =
      pen === 1
        ? '#E11D48'
        : pen === 2
        ? '#0EA5E9'
        : LAYER_COLORS[(pen - 1) % LAYER_COLORS.length];
    const layer: VectorLayer = {
      id: pen === 1 ? 'layer_cutcontour' : uid(`plt_layer_${pen}`),
      name: layerName,
      color: layerColor,
      visible: true,
      locked: false,
    };
    layersMap.set(pen, layer);
    return layer;
  };

  const objects: VectorObject[] = [];
  for (let i = 0; i < strokes.length; i++) {
    const s = strokes[i];
    const layer = ensurePenLayer(s.pen);
    const canvasPts: AnchorPoint[] = s.pts.map((p) => ({
      x: round2((p.x + shiftX) / HPGL_PLOTTER_UNITS_PER_PX),
      y: round2(artH - (p.y + shiftY) / HPGL_PLOTTER_UNITS_PER_PX),
    }));

    let closed = false;
    if (canvasPts.length >= 3) {
      const first = canvasPts[0];
      const last = canvasPts[canvasPts.length - 1];
      if (Math.hypot(first.x - last.x, first.y - last.y) <= 1.2) {
        closed = true;
        canvasPts.pop();
      }
    }
    if (canvasPts.length < 2) continue;

    const isCut = s.pen === 1;
    const isCrease = s.pen === 2;
    objects.push({
      id: uid('plt_path'),
      type: 'path',
      name: isCut
        ? `CutContour ${objects.length + 1}`
        : isCrease
        ? `Crease ${objects.length + 1}`
        : `Plotter Path ${objects.length + 1}`,
      points: canvasPts,
      closed,
      fill: null,
      stroke: isCut ? '#E11D48' : isCrease ? '#0EA5E9' : '#111827',
      strokeSwatchId: isCut ? 'sw_spot_cut' : undefined,
      strokeWidth: isCut ? 0.72 : 1,
      strokeDash: isCrease ? 'dashed' : 'solid',
      overprintStroke: isCut ? true : undefined,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: layer.id,
      metadata: isCut
        ? { productionRole: 'CutContour', plotterPen: s.pen }
        : isCrease
        ? { productionRole: 'Crease', plotterPen: s.pen }
        : { plotterPen: s.pen },
    });
  }

  const layers = Array.from(layersMap.values());
  if (layers.length === 0) {
    layers.push({
      id: uid('plt_layer'),
      name: 'Plotter Layer 1',
      color: LAYER_COLORS[0],
      visible: true,
      locked: false,
    });
  }

  return {
    id: uid('doc'),
    title,
    artboard: {
      name: 'Artboard 1',
      width: artW,
      height: artH,
      background: '#FFFFFF',
    },
    layers,
    objects,
    sourceFormat: 'PLT',
  };
}

// ============================================================================
// 6. BINARY ADOBE PHOTOSHOP (.PSD) LAYER PARSER
// ============================================================================

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function encodeRgbaToBmpDataUrl(rgba: Uint8Array, width: number, height: number): string {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const pixelBytesLen = w * h * 4;
  const headerSize = 14 + 40;
  const buf = new ArrayBuffer(headerSize + pixelBytesLen);
  const view = new DataView(buf);
  const out = new Uint8Array(buf);

  // BITMAPFILEHEADER
  out[0] = 0x42; // 'B'
  out[1] = 0x4d; // 'M'
  view.setUint32(2, headerSize + pixelBytesLen, true);
  view.setUint32(10, headerSize, true);

  // BITMAPINFOHEADER
  view.setUint32(14, 40, true);
  view.setInt32(18, w, true);
  view.setInt32(22, -h, true); // top-down
  view.setUint16(26, 1, true);
  view.setUint16(28, 32, true); // 32-bit BGRA
  view.setUint32(30, 0, true); // BI_RGB
  view.setUint32(34, pixelBytesLen, true);

  for (let i = 0; i < w * h; i++) {
    const s = i * 4;
    const d = headerSize + s;
    out[d] = rgba[s + 2];     // B
    out[d + 1] = rgba[s + 1]; // G
    out[d + 2] = rgba[s];     // R
    out[d + 3] = rgba[s + 3]; // A
  }

  return `data:image/bmp;base64,${bytesToBase64(out)}`;
}

function decodePackBits(src: Uint8Array, expectedLen: number): Uint8Array {
  const out = new Uint8Array(expectedLen);
  let si = 0;
  let di = 0;
  while (si < src.length && di < expectedLen) {
    const n = src[si] > 127 ? src[si] - 256 : src[si];
    si++;
    if (n >= 0) {
      const count = n + 1;
      for (let k = 0; k < count && si < src.length && di < expectedLen; k++) {
        out[di++] = src[si++];
      }
    } else if (n !== -128) {
      const count = 1 - n;
      const val = si < src.length ? src[si++] : 0;
      for (let k = 0; k < count && di < expectedLen; k++) {
        out[di++] = val;
      }
    }
  }
  return out;
}

function decodePsdChannel(
  bytes: Uint8Array,
  offset: number,
  byteLength: number,
  width: number,
  height: number
): Uint8Array {
  const totalPixels = width * height;
  if (offset + 2 > bytes.length || byteLength < 2) {
    return new Uint8Array(totalPixels);
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const compression = view.getUint16(offset, false);
  const payloadStart = offset + 2;

  if (compression === 0) {
    const out = new Uint8Array(totalPixels);
    const copyLen = Math.min(totalPixels, Math.max(0, bytes.length - payloadStart));
    out.set(bytes.subarray(payloadStart, payloadStart + copyLen));
    return out;
  }

  if (compression === 1) {
    // RLE PackBits: first height * 2 bytes are row byte counts
    const rowCountsSize = height * 2;
    let rleCursor = payloadStart + rowCountsSize;
    const out = new Uint8Array(totalPixels);
    for (let y = 0; y < height; y++) {
      if (payloadStart + y * 2 + 2 > bytes.length) break;
      const rowBytes = view.getUint16(payloadStart + y * 2, false);
      const rowSlice = bytes.subarray(rleCursor, Math.min(bytes.length, rleCursor + rowBytes));
      const decodedRow = decodePackBits(rowSlice, width);
      out.set(decodedRow, y * width);
      rleCursor += rowBytes;
    }
    return out;
  }

  return new Uint8Array(totalPixels);
}

export function parsePsdDocument(bytes: Uint8Array, title: string): VectorDocument {
  if (bytes.length < 26) {
    throw new Error('File PSD terlalu pendek atau rusak.');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const sig = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (sig !== '8BPS') {
    throw new Error('Header file bukan Adobe Photoshop PSD (8BPS) yang valid.');
  }

  const version = view.getUint16(4, false);
  if (version !== 1) {
    throw new Error('Hanya file PSD standar (versi 1) yang didukung; PSB besar belum didukung.');
  }

  const docChannels = view.getUint16(12, false);
  const docHeight = Math.max(1, view.getUint32(14, false));
  const docWidth = Math.max(1, view.getUint32(18, false));
  const depth = view.getUint16(22, false);
  const colorMode = view.getUint16(24, false);

  const warnings: string[] = [];
  if (depth !== 8) {
    warnings.push(`Kedalaman warna PSD ${depth}-bit dideteksi; hasil terbaik pada 8-bit RGB.`);
  }
  if (colorMode !== 3) {
    warnings.push(`Mode warna PSD (${colorMode}) selain RGB dapat tampil berbeda saat diimpor.`);
  }

  let cursor = 26;
  // 1. Color Mode Data Section
  const colorModeLen = view.getUint32(cursor, false);
  cursor += 4 + colorModeLen;

  // 2. Image Resources Section
  const imgResourcesLen = view.getUint32(cursor, false);
  cursor += 4 + imgResourcesLen;

  const layers: VectorLayer[] = [];
  const objects: VectorObject[] = [];

  // 3. Layer and Mask Information Section
  if (cursor + 4 <= bytes.length) {
    const layerMaskLen = view.getUint32(cursor, false);
    const layerMaskEnd = Math.min(bytes.length, cursor + 4 + layerMaskLen);
    cursor += 4;

    if (layerMaskLen > 0 && cursor + 4 <= layerMaskEnd) {
      const layerInfoLen = view.getUint32(cursor, false);
      cursor += 4;

      if (layerInfoLen > 0 && cursor + 2 <= layerMaskEnd) {
        const rawCount = view.getInt16(cursor, false);
        const layerCount = Math.abs(rawCount);
        cursor += 2;

        interface PsdLayerMeta {
          top: number;
          left: number;
          bottom: number;
          right: number;
          channels: Array<{ id: number; dataLen: number }>;
          opacity: number;
          visible: boolean;
          name: string;
        }

        const parsedMeta: PsdLayerMeta[] = [];

        for (let i = 0; i < layerCount && cursor + 18 <= layerMaskEnd; i++) {
          const top = view.getInt32(cursor, false);
          const left = view.getInt32(cursor + 4, false);
          const bottom = view.getInt32(cursor + 8, false);
          const right = view.getInt32(cursor + 12, false);
          const numCh = view.getUint16(cursor + 16, false);
          cursor += 18;

          const channels: Array<{ id: number; dataLen: number }> = [];
          for (let c = 0; c < numCh && cursor + 6 <= layerMaskEnd; c++) {
            const chId = view.getInt16(cursor, false);
            const chLen = view.getUint32(cursor + 2, false);
            channels.push({ id: chId, dataLen: chLen });
            cursor += 6;
          }

          if (cursor + 16 > layerMaskEnd) break;
          // Blend mode sig (4) + key (4)
          cursor += 8;
          const opacity = bytes[cursor++];
          cursor++; // clipping
          const flags = bytes[cursor++];
          cursor++; // filler
          const extraLen = view.getUint32(cursor, false);
          cursor += 4;

          const extraEnd = Math.min(layerMaskEnd, cursor + extraLen);
          let layerName = `Layer PSD ${i + 1}`;

          if (cursor + 4 <= extraEnd) {
            const maskDataLen = view.getUint32(cursor, false);
            cursor += 4 + maskDataLen;
          }
          if (cursor + 4 <= extraEnd) {
            const blendRangesLen = view.getUint32(cursor, false);
            cursor += 4 + blendRangesLen;
          }
          if (cursor < extraEnd) {
            const nameLen = bytes[cursor];
            const pascalTotal = Math.ceil((1 + nameLen) / 4) * 4;
            if (nameLen > 0 && cursor + 1 + nameLen <= extraEnd) {
              layerName = bytesToLatin1(bytes.subarray(cursor + 1, cursor + 1 + nameLen)).trim() || layerName;
            }
            cursor += pascalTotal;
          }

          // Check Unicode name ('luni') inside additional layer info
          while (cursor + 12 <= extraEnd) {
            const tagSig = String.fromCharCode(
              bytes[cursor],
              bytes[cursor + 1],
              bytes[cursor + 2],
              bytes[cursor + 3]
            );
            if (tagSig !== '8BIM' && tagSig !== '8B64') break;
            const key = String.fromCharCode(
              bytes[cursor + 4],
              bytes[cursor + 5],
              bytes[cursor + 6],
              bytes[cursor + 7]
            );
            const dataLen = view.getUint32(cursor + 8, false);
            const dataStart = cursor + 12;
            if (key === 'luni' && dataStart + 4 <= extraEnd) {
              const charCount = view.getUint32(dataStart, false);
              let uni = '';
              for (let u = 0; u < charCount && dataStart + 4 + u * 2 + 2 <= extraEnd; u++) {
                uni += String.fromCharCode(view.getUint16(dataStart + 4 + u * 2, false));
              }
              if (uni.trim()) layerName = uni.trim();
            }
            cursor = dataStart + ((dataLen + 1) & ~1);
          }

          cursor = extraEnd;
          parsedMeta.push({
            top,
            left,
            bottom,
            right,
            channels,
            opacity,
            visible: (flags & 2) === 0,
            name: layerName,
          });
        }

        // Decode channel pixel data for each layer
        for (let i = 0; i < parsedMeta.length; i++) {
          const lm = parsedMeta[i];
          const lw = Math.max(0, lm.right - lm.left);
          const lh = Math.max(0, lm.bottom - lm.top);
          const chDataMap = new Map<number, Uint8Array>();

          for (const ch of lm.channels) {
            if (lw > 0 && lh > 0 && depth === 8 && colorMode === 3) {
              chDataMap.set(ch.id, decodePsdChannel(bytes, cursor, ch.dataLen, lw, lh));
            }
            cursor += ch.dataLen;
          }

          if (lw > 0 && lh > 0) {
            const rCh = chDataMap.get(0);
            const gCh = chDataMap.get(1);
            const bCh = chDataMap.get(2);
            const aCh = chDataMap.get(-1);
            const rgba = new Uint8Array(lw * lh * 4);
            for (let p = 0; p < lw * lh; p++) {
              rgba[p * 4] = rCh ? rCh[p] : 0;
              rgba[p * 4 + 1] = gCh ? gCh[p] : rCh ? rCh[p] : 0;
              rgba[p * 4 + 2] = bCh ? bCh[p] : rCh ? rCh[p] : 0;
              rgba[p * 4 + 3] = aCh ? aCh[p] : 255;
            }

            const layerId = uid('psd_layer');
            layers.push({
              id: layerId,
              name: lm.name,
              color: LAYER_COLORS[layers.length % LAYER_COLORS.length],
              visible: lm.visible,
              locked: false,
            });

            const imgObj: VectorImage = {
              id: uid('psd_img'),
              type: 'image',
              name: lm.name,
              x: lm.left,
              y: lm.top,
              width: lw,
              height: lh,
              href: encodeRgbaToBmpDataUrl(rgba, lw, lh),
              embedMode: 'embedded',
              linkStatus: 'ok',
              sourceFilename: `${lm.name}.bmp`,
              naturalWidth: lw,
              naturalHeight: lh,
              fill: null,
              stroke: null,
              strokeWidth: 0,
              opacity: round2(lm.opacity / 255),
              rotation: 0,
              visible: lm.visible,
              locked: false,
              layerId,
              metadata: { psdLayerIndex: i },
            };
            objects.push(imgObj);
          }
        }
      }
    }
    cursor = layerMaskEnd;
  }

  // Fallback: decode flattened composite Image Data if no layers were extracted
  if (objects.length === 0 && cursor + 2 <= bytes.length && depth === 8) {
    const compression = view.getUint16(cursor, false);
    cursor += 2;
    const totalPixels = docWidth * docHeight;
    const planeBytes = totalPixels;
    const chArrays: Uint8Array[] = [];

    if (compression === 0) {
      for (let c = 0; c < Math.min(4, docChannels); c++) {
        const arr = new Uint8Array(planeBytes);
        const avail = Math.min(planeBytes, Math.max(0, bytes.length - cursor));
        arr.set(bytes.subarray(cursor, cursor + avail));
        chArrays.push(arr);
        cursor += avail;
      }
    } else if (compression === 1) {
      const scanlineCount = docHeight * docChannels;
      const countsOffset = cursor;
      cursor += scanlineCount * 2;
      for (let c = 0; c < docChannels; c++) {
        const arr = new Uint8Array(planeBytes);
        for (let y = 0; y < docHeight; y++) {
          const rowIdx = c * docHeight + y;
          if (countsOffset + rowIdx * 2 + 2 > bytes.length) break;
          const rowLen = view.getUint16(countsOffset + rowIdx * 2, false);
          const decoded = decodePackBits(bytes.subarray(cursor, cursor + rowLen), docWidth);
          if (c < 4) arr.set(decoded, y * docWidth);
          cursor += rowLen;
        }
        if (c < 4) chArrays.push(arr);
      }
    }

    if (chArrays.length > 0) {
      const rgba = new Uint8Array(totalPixels * 4);
      const rCh = chArrays[0];
      const gCh = chArrays[1] ?? chArrays[0];
      const bCh = chArrays[2] ?? chArrays[0];
      const aCh = chArrays[3];
      for (let p = 0; p < totalPixels; p++) {
        rgba[p * 4] = rCh[p];
        rgba[p * 4 + 1] = gCh[p];
        rgba[p * 4 + 2] = bCh[p];
        rgba[p * 4 + 3] = aCh ? aCh[p] : 255;
      }
      const layerId = 'layer_1';
      layers.push({
        id: layerId,
        name: 'Composite PSD',
        color: LAYER_COLORS[0],
        visible: true,
        locked: false,
      });
      objects.push({
        id: uid('psd_comp'),
        type: 'image',
        name: title || 'Composite PSD',
        x: 0,
        y: 0,
        width: docWidth,
        height: docHeight,
        href: encodeRgbaToBmpDataUrl(rgba, docWidth, docHeight),
        embedMode: 'embedded',
        linkStatus: 'ok',
        sourceFilename: `${title}.bmp`,
        naturalWidth: docWidth,
        naturalHeight: docHeight,
        fill: null,
        stroke: null,
        strokeWidth: 0,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId,
      });
    }
  }

  if (layers.length === 0) {
    layers.push({
      id: 'layer_1',
      name: 'Layer 1',
      color: LAYER_COLORS[0],
      visible: true,
      locked: false,
    });
  }

  return {
    id: uid('doc'),
    title,
    artboard: {
      name: 'PSD Canvas',
      width: Math.max(100, docWidth),
      height: Math.max(100, docHeight),
      background: '#FFFFFF',
    },
    layers,
    objects,
    sourceFormat: 'PSD',
    importWarnings: warnings.length > 0 ? warnings : undefined,
  };
}

// ============================================================================
// 7. CORELDRAW (.CDR) CONTAINER PARSER (Honest ZIP/SVG inspection)
// ============================================================================

export function parseCdrDocument(bytes: Uint8Array, title: string): VectorDocument {
  // CorelDRAW X4+ uses ZIP container (starts with PK\x03\x04)
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b) {
    try {
      const entries = unzipSync(bytes);
      const names = Object.keys(entries);
      const svgEntry = names.find((n) => n.toLowerCase().endsWith('.svg'));
      if (svgEntry) {
        const svgText = new TextDecoder().decode(entries[svgEntry]);
        const parsed = parseSvgDocument(svgText, title);
        return {
          ...parsed,
          sourceFormat: 'CDR (SVG Package)',
        };
      }
      const previewEntry = names.find((n) => /\.(png|bmp|jpe?g)$/i.test(n));
      if (previewEntry) {
        const ext = previewEntry.split('.').pop()?.toLowerCase() ?? 'png';
        const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'bmp' ? 'image/bmp' : 'image/png';
        const dataUrl = `data:${mime};base64,${bytesToBase64(entries[previewEntry])}`;
        return {
          id: uid('doc'),
          title,
          artboard: { name: 'Artboard 1', width: 900, height: 640, background: '#FFFFFF' },
          layers: [{ id: 'layer_1', name: 'CDR Preview', color: LAYER_COLORS[0], visible: true, locked: false }],
          objects: [
            {
              id: uid('cdr_prev'),
              type: 'image',
              name: 'Pratinjau CDR',
              x: 150,
              y: 120,
              width: 600,
              height: 400,
              href: dataUrl,
              embedMode: 'embedded',
              linkStatus: 'ok',
              sourceFilename: previewEntry,
              naturalWidth: 600,
              naturalHeight: 400,
              fill: null,
              stroke: null,
              strokeWidth: 0,
              opacity: 1,
              rotation: 0,
              visible: true,
              locked: false,
              layerId: 'layer_1',
            },
          ],
          sourceFormat: 'CDR (Preview)',
          importWarnings: [
            'Kontainer .CDR tidak menyertakan vektor SVG terbuka; hanya gambar pratinjau yang dapat dimuat. Ekspor ke .SVG/.EPS/.PDF dari CorelDRAW untuk editing kurva penuh.',
          ],
        };
      }
    } catch {
      // fall through to explicit message
    }
  }

  throw new Error(
    'File .CDR menggunakan format biner proprietary CorelDRAW (RIFF/terkompresi) yang tidak memiliki spesifikasi vektor terbuka. Silakan ekspor dari CorelDRAW ke format .SVG, .EPS, .PDF, atau .AI terlebih dahulu agar kurva tetap 100% dapat diedit.'
  );
}


