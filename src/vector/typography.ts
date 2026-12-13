import {
  clamp,
  convertObjectToPath,
  getObjectBounds,
  round2,
  uid,
} from './geometry';
import { getGlyphAdvanceRatio, getGlyphDefinition } from './glyphOutlines';
import {
  AnchorPoint,
  FontEntry,
  VectorObject,
  VectorPath,
  VectorText,
} from './types';
import { samplePathWithArcLength } from './variableStroke';

export const DEFAULT_FONT_LIBRARY: FontEntry[] = [
  {
    id: 'font_jakarta',
    family: 'Plus Jakarta Sans',
    category: 'Sans',
    googleUrl: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:ital,wght@0,400;0,600;0,700;0,800;1,400;1,700&display=swap',
  },
  {
    id: 'font_inter',
    family: 'Inter',
    category: 'Sans',
    googleUrl: 'https://fonts.googleapis.com/css2?family=Inter:ital,wght@0,400;0,600;0,700;0,800;1,400&display=swap',
  },
  {
    id: 'font_playfair',
    family: 'Playfair Display',
    category: 'Serif',
    googleUrl: 'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;0,700;0,800;1,400&display=swap',
  },
  {
    id: 'font_bebas',
    family: 'Bebas Neue',
    category: 'Display',
    googleUrl: 'https://fonts.googleapis.com/css2?family=Bebas+Neue&display=swap',
  },
  {
    id: 'font_montserrat',
    family: 'Montserrat',
    category: 'Sans',
    googleUrl: 'https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,400;0,600;0,700;0,800;1,400&display=swap',
  },
  {
    id: 'font_georgia',
    family: 'Georgia',
    category: 'Serif',
  },
  {
    id: 'font_courier',
    family: 'Courier New',
    category: 'Mono',
  },
  {
    id: 'font_impact',
    family: 'Impact',
    category: 'Display',
  },
  {
    id: 'font_trebuchet',
    family: 'Trebuchet MS',
    category: 'Sans',
  },
];

export function ensureGoogleFontStylesheet(font: FontEntry): void {
  if (typeof document === 'undefined' || !font.googleUrl) return;
  const id = `vektorai_font_${font.id}`;
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = font.googleUrl;
  document.head.appendChild(link);
}

export function applyOpenTypeCase(
  text: string,
  openTypeCase: VectorText['openTypeCase'] = 'normal'
): string {
  if (openTypeCase === 'uppercase') return text.toUpperCase();
  if (openTypeCase === 'lowercase') return text.toLowerCase();
  return text;
}

export function hasUnderlineDecoration(obj: VectorText): boolean {
  return obj.textDecoration === 'underline' || obj.textDecoration === 'underline line-through';
}

export function hasStrikethroughDecoration(obj: VectorText): boolean {
  return (
    Boolean(obj.strikethrough) ||
    obj.textDecoration === 'line-through' ||
    obj.textDecoration === 'underline line-through'
  );
}

export function getEffectiveTextDecoration(obj: VectorText): string {
  const u = hasUnderlineDecoration(obj);
  const s = hasStrikethroughDecoration(obj);
  if (u && s) return 'underline line-through';
  if (u) return 'underline';
  if (s) return 'line-through';
  return 'none';
}

export function measureCharAdvance(ch: string, obj: VectorText): number {
  const sx = Math.max(0.25, (obj.scaleX ?? 100) / 100);
  const isSmallCaps = obj.openTypeCase === 'small-caps';
  const weightFactor = Number(obj.fontWeight) >= 700 ? 1.05 : 1;
  const base =
    obj.openTypeTabularNums && ch >= '0' && ch <= '9'
      ? 0.62
      : getGlyphAdvanceRatio(ch, isSmallCaps);
  return obj.fontSize * base * sx * weightFactor + (obj.letterSpacing ?? 0) + (obj.kerning ?? 0);
}

export function measureStringAdvance(str: string, obj: VectorText): number {
  if (!str) return 0;
  let total = 0;
  const chars = Array.from(str);
  for (let i = 0; i < chars.length; i++) {
    total += measureCharAdvance(chars[i], obj);
  }
  return Math.max(0, total - (obj.letterSpacing ?? 0) - (obj.kerning ?? 0));
}

export interface WrappedAreaLine {
  text: string;
  isParaStart: boolean;
  isParaEnd: boolean;
  indentX: number;
  yOffset: number;
  lineWidth: number;
}

export function wrapAreaTextLines(obj: VectorText): {
  lines: WrappedAreaLine[];
  totalHeight: number;
} {
  const boxW = Math.max(40, obj.boxWidth ?? 260);
  const lh = obj.fontSize * (obj.lineHeight ?? 1.25);
  const paraSpacing = obj.paragraphSpacing ?? 0;
  const firstIndent = obj.firstLineIndent ?? 0;
  const transformed = applyOpenTypeCase(obj.text, obj.openTypeCase);
  const rawParagraphs = transformed.split('\n');

  const lines: WrappedAreaLine[] = [];
  let currentY = 0;

  rawParagraphs.forEach((para, pIdx) => {
    const words = para.split(/\s+/).filter((w) => w.length > 0);
    if (words.length === 0) {
      lines.push({
        text: '',
        isParaStart: true,
        isParaEnd: true,
        indentX: firstIndent,
        yOffset: round2(currentY),
        lineWidth: 0,
      });
      currentY += lh + paraSpacing;
      return;
    }

    let currentLine = '';
    let isFirstLineOfPara = true;
    const paraStartIdx = lines.length;

    const pushLine = (lineStr: string, isEnd: boolean) => {
      const indent = isFirstLineOfPara ? firstIndent : 0;
      lines.push({
        text: lineStr,
        isParaStart: isFirstLineOfPara,
        isParaEnd: isEnd,
        indentX: indent,
        yOffset: round2(currentY),
        lineWidth: round2(measureStringAdvance(lineStr, obj)),
      });
      isFirstLineOfPara = false;
      currentY += lh + (isEnd ? paraSpacing : 0);
    };

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      const indent = isFirstLineOfPara ? firstIndent : 0;
      const availW = Math.max(24, boxW - indent);
      const wWidth = measureStringAdvance(candidate, obj);
      if (wWidth <= availW || !currentLine) {
        if (measureStringAdvance(word, obj) > availW && !currentLine) {
          // Break overly long single word cleanly by character
          let chunk = '';
          for (const ch of Array.from(word)) {
            const nextChunk = chunk + ch;
            if (chunk && measureStringAdvance(nextChunk, obj) > availW) {
              pushLine(chunk, false);
              chunk = ch;
            } else {
              chunk = nextChunk;
            }
          }
          currentLine = chunk;
        } else {
          currentLine = candidate;
        }
      } else {
        pushLine(currentLine, false);
        currentLine = word;
      }
    }

    if (currentLine || lines.length === paraStartIdx) {
      pushLine(currentLine, true);
    } else if (lines.length > paraStartIdx) {
      lines[lines.length - 1].isParaEnd = true;
      currentY += paraSpacing;
    }

    if (pIdx === rawParagraphs.length - 1 && lines.length > 0) {
      // Remove trailing paragraph spacing after last paragraph
      currentY -= paraSpacing;
    }
  });

  return {
    lines,
    totalHeight: round2(Math.max(lh, currentY)),
  };
}

export interface PathTextGlyphPlacement {
  char: string;
  x: number;
  y: number;
  angleDeg: number;
  advance: number;
  scaleFactor: number;
}

export function computePathTextGlyphPlacements(obj: VectorText): {
  glyphs: PathTextGlyphPlacement[];
  pathLength: number;
} {
  const pts = obj.pathPoints ?? [];
  if (pts.length < 2) return { glyphs: [], pathLength: 0 };

  const spine = samplePathWithArcLength(pts, Boolean(obj.pathClosed), 36);
  if (spine.length < 2) return { glyphs: [], pathLength: 0 };
  const cumLengths: number[] = [0];
  for (let i = 1; i < spine.length; i++) {
    cumLengths.push(
      cumLengths[i - 1] + Math.hypot(spine[i].x - spine[i - 1].x, spine[i].y - spine[i - 1].y)
    );
  }
  const totalLen = cumLengths[cumLengths.length - 1];
  if (totalLen <= 0.1) return { glyphs: [], pathLength: 0 };

  const sampleAtArc = (arcLen: number) => {
    const wrapped = obj.pathClosed
      ? ((arcLen % totalLen) + totalLen) % totalLen
      : clamp(arcLen, 0, totalLen);

    let lo = 0;
    let hi = spine.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (cumLengths[mid] <= wrapped) lo = mid;
      else hi = mid;
    }
    const a = spine[lo];
    const b = spine[hi];
    const span = Math.max(0.0001, cumLengths[hi] - cumLengths[lo]);
    const t = clamp((wrapped - cumLengths[lo]) / span, 0, 1);
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    const tx = a.tx + (b.tx - a.tx) * t;
    const ty = a.ty + (b.ty - a.ty) * t;
    const tLen = Math.hypot(tx, ty) || 1;
    const utx = tx / tLen;
    const uty = ty / tLen;
    const nx = -uty;
    const ny = utx;
    return { x, y, tx: utx, ty: uty, nx, ny };
  };

  const transformedText = applyOpenTypeCase(obj.text, obj.openTypeCase).replace(/\n/g, ' ');
  const chars = Array.from(transformedText);
  if (chars.length === 0) return { glyphs: [], pathLength: totalLen };

  const totalTextW = measureStringAdvance(transformedText, obj);
  const startOffsetFrac = clamp((obj.pathStartOffset ?? 0) / 100, 0, 1);
  let startDist = startOffsetFrac * totalLen;

  if (obj.textAlign === 'center') {
    startDist = startOffsetFrac * totalLen + Math.max(0, (totalLen * (1 - startOffsetFrac) - totalTextW) / 2);
  } else if (obj.textAlign === 'right') {
    startDist = Math.max(0, totalLen - totalTextW - startOffsetFrac * 10);
  }

  let alignNormalShift = 0;
  if (obj.pathAlign === 'center') alignNormalShift = obj.fontSize * 0.34;
  else if (obj.pathAlign === 'ascender') alignNormalShift = obj.fontSize * 0.78;
  else if (obj.pathAlign === 'descender') alignNormalShift = -obj.fontSize * 0.22;

  const baselineShift = obj.baselineShift ?? 0;
  const flipSign = obj.pathFlip ? -1 : 1;
  const normalOffset = flipSign * (alignNormalShift - baselineShift);

  const glyphs: PathTextGlyphPlacement[] = [];
  let cursorDist = startDist;

  for (const ch of chars) {
    const adv = measureCharAdvance(ch, obj);
    const centerArc = obj.pathFlip ? totalLen - (cursorDist + adv * 0.45) : cursorDist + adv * 0.45;
    if (!obj.pathClosed && (centerArc < -obj.fontSize * 0.5 || centerArc > totalLen + obj.fontSize * 0.5)) {
      cursorDist += adv;
      continue;
    }

    const sample = sampleAtArc(centerArc);
    const dirSign = obj.pathFlip ? -1 : 1;
    const tx = sample.tx * dirSign;
    const ty = sample.ty * dirSign;
    const nx = -ty;
    const ny = tx;

    const angleDeg = round2((Math.atan2(ty, tx) * 180) / Math.PI);
    const gx = round2(sample.x + nx * normalOffset);
    const gy = round2(sample.y + ny * normalOffset);
    const isSmallCapLower = obj.openTypeCase === 'small-caps' && ch >= 'a' && ch <= 'z';

    glyphs.push({
      char: isSmallCapLower ? ch.toUpperCase() : ch,
      x: gx,
      y: gy,
      angleDeg,
      advance: adv,
      scaleFactor: isSmallCapLower ? 0.74 : 1,
    });

    cursorDist += adv;
  }

  return { glyphs, pathLength: round2(totalLen) };
}

function rotatePtAround(x: number, y: number, cx: number, cy: number, deg: number) {
  if (!deg) return { x, y };
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: round2(cx + (x - cx) * cos - (y - cy) * sin),
    y: round2(cy + (x - cx) * sin + (y - cy) * cos),
  };
}

export function createTextOnPathFromObject(
  sourceObj: VectorObject,
  initialText = 'Teks Mengikuti Kurva Path',
  style?: { fill?: string | null; fontFamily?: string; fontSize?: number }
): VectorText | null {
  if (sourceObj.type === 'text') return null;
  const pathObj = convertObjectToPath(sourceObj);
  if (pathObj.points.length < 2) return null;

  const b = getObjectBounds(sourceObj);
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  const bakedPoints: AnchorPoint[] = pathObj.points.map((pt) => {
    const rp = rotatePtAround(pt.x, pt.y, cx, cy, sourceObj.rotation);
    const rotVec = (v?: { dx: number; dy: number }) => {
      if (!v || !sourceObj.rotation) return v;
      const r = rotatePtAround(v.dx, v.dy, 0, 0, sourceObj.rotation);
      return { dx: r.x, dy: r.y };
    };
    return {
      ...pt,
      x: rp.x,
      y: rp.y,
      handleIn: rotVec(pt.handleIn),
      handleOut: rotVec(pt.handleOut),
    };
  });

  return {
    id: uid('tpath'),
    type: 'text',
    typeMode: 'onPath',
    name: `Teks di Path (${sourceObj.name})`,
    x: bakedPoints[0].x,
    y: bakedPoints[0].y,
    text: initialText,
    fontSize: style?.fontSize ?? 22,
    fontFamily: style?.fontFamily ?? 'Plus Jakarta Sans',
    fontWeight: '600',
    fontStyle: 'normal',
    letterSpacing: 1,
    lineHeight: 1.25,
    textAlign: 'left',
    textDecoration: 'none',
    openTypeCase: 'normal',
    scaleX: 100,
    scaleY: 100,
    baselineShift: 0,
    kerning: 0,
    pathPoints: bakedPoints,
    pathClosed: pathObj.closed,
    pathStartOffset: 0,
    pathFlip: false,
    pathAlign: 'baseline',
    showPathStroke: true,
    fill: style?.fill ?? '#111827',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: sourceObj.layerId,
    groupId: null,
  };
}

/**
 * Convert Text to Outlines (Ctrl+Shift+O):
 * Turns any VectorText (Point Type, Area Type, Vertical Text, or Type on Path)
 * into editable compound VectorPath glyphs with inner counter holes preserved.
 */
export function convertTextToOutlines(obj: VectorText): VectorPath[] {
  const mode = obj.typeMode ?? 'point';
  const sx = Math.max(0.25, (obj.scaleX ?? 100) / 100);
  const sy = Math.max(0.25, (obj.scaleY ?? 100) / 100);
  const italicSkew = obj.fontStyle === 'italic' ? -0.2 : 0;
  const isSmallCaps = obj.openTypeCase === 'small-caps';
  const bShift = obj.baselineShift ?? 0;
  const outlineGroupId = uid('outlines');

  const glyphPaths: VectorPath[] = [];

  const emitGlyphAt = (
    ch: string,
    baselineX: number,
    baselineY: number,
    angleDeg = 0,
    charScale = 1
  ) => {
    const { def, scale } = getGlyphDefinition(ch, isSmallCaps);
    if (def.outer.length === 0) return;

    const effScale = charScale * scale;
    const glyphW = obj.fontSize * sx * effScale;
    const glyphH = obj.fontSize * sy * effScale;
    const originY = baselineY - bShift - glyphH;

    const mapPoint = (nx: number, ny: number): AnchorPoint => {
      const localX = nx * glyphW + (1 - ny) * glyphH * italicSkew;
      const localY = ny * glyphH;
      const wx = baselineX + localX;
      const wy = originY + localY;
      if (!angleDeg) return { x: round2(wx), y: round2(wy) };
      const r = rotatePtAround(wx, wy, baselineX, baselineY, angleDeg);
      return { x: r.x, y: r.y };
    };

    const outerRings = def.outer.map((ring) => ring.map(([nx, ny]) => mapPoint(nx, ny)));
    const holeRings = (def.holes ?? []).map((ring) => ring.map(([nx, ny]) => mapPoint(nx, ny)));

    outerRings.forEach((outerPts, subIdx) => {
      if (outerPts.length < 3) return;
      const attachedHoles = subIdx === 0 && holeRings.length > 0 ? holeRings : undefined;
      glyphPaths.push({
        id: uid('glyph'),
        type: 'path',
        name: `${ch} (Outline)`,
        points: outerPts,
        holes: attachedHoles,
        fillRule: attachedHoles ? 'evenodd' : undefined,
        closed: true,
        fill: obj.fill ?? '#111827',
        gradient: obj.gradient ?? null,
        stroke: obj.stroke,
        strokeWidth: obj.strokeWidth,
        strokeDash: obj.strokeDash,
        strokeCap: obj.strokeCap,
        strokeJoin: obj.strokeJoin,
        blendMode: obj.blendMode,
        effects: obj.effects,
        opacity: obj.opacity,
        rotation: 0,
        visible: obj.visible,
        locked: obj.locked,
        layerId: obj.layerId,
        groupId: outlineGroupId,
      });
    });
  };

  const emitDecorationBar = (x1: number, y: number, width: number, thickness: number, label: string) => {
    if (width <= 1) return;
    glyphPaths.push({
      id: uid('tbar'),
      type: 'path',
      name: `${label} (Outline)`,
      points: [
        { x: round2(x1), y: round2(y) },
        { x: round2(x1 + width), y: round2(y) },
        { x: round2(x1 + width), y: round2(y + thickness) },
        { x: round2(x1), y: round2(y + thickness) },
      ],
      closed: true,
      fill: obj.fill ?? '#111827',
      gradient: obj.gradient ?? null,
      stroke: null,
      strokeWidth: 0,
      opacity: obj.opacity,
      rotation: 0,
      visible: obj.visible,
      locked: obj.locked,
      layerId: obj.layerId,
      groupId: outlineGroupId,
    });
  };

  if (mode === 'onPath' && obj.pathPoints && obj.pathPoints.length >= 2) {
    const { glyphs } = computePathTextGlyphPlacements(obj);
    for (const gp of glyphs) {
      const halfW = gp.advance * 0.42;
      const rad = (gp.angleDeg * Math.PI) / 180;
      const bx = gp.x - Math.cos(rad) * halfW;
      const by = gp.y - Math.sin(rad) * halfW;
      emitGlyphAt(gp.char, bx, by, gp.angleDeg, 1);
    }
  } else if (obj.verticalText) {
    const transformed = applyOpenTypeCase(obj.text, obj.openTypeCase).replace(/\n/g, ' ');
    const chars = Array.from(transformed);
    const stepY = obj.fontSize * (obj.lineHeight ?? 1.2) * sy;
    chars.forEach((ch, idx) => {
      emitGlyphAt(ch, obj.x, obj.y + idx * stepY, 0, 1);
    });
  } else if (mode === 'area') {
    const boxW = Math.max(40, obj.boxWidth ?? 260);
    const { lines } = wrapAreaTextLines(obj);
    const underlineOn = hasUnderlineDecoration(obj);
    const strikeOn = hasStrikethroughDecoration(obj);

    for (const ln of lines) {
      let startX = obj.x + ln.indentX;
      if (obj.textAlign === 'center') {
        startX = obj.x + Math.max(0, (boxW - ln.lineWidth) / 2);
      } else if (obj.textAlign === 'right') {
        startX = obj.x + Math.max(0, boxW - ln.lineWidth);
      }

      const baselineY = obj.y + obj.fontSize * 0.92 + ln.yOffset;
      let cursorX = startX;

      if (obj.textAlign === 'justify' && !ln.isParaEnd && ln.text.includes(' ')) {
        const words = ln.text.split(' ');
        const wordsW = words.reduce((acc, w) => acc + measureStringAdvance(w, obj), 0);
        const gaps = Math.max(1, words.length - 1);
        const spaceGap = Math.max(obj.fontSize * 0.25, (boxW - ln.indentX - wordsW) / gaps);
        for (let wi = 0; wi < words.length; wi++) {
          for (const ch of Array.from(words[wi])) {
            emitGlyphAt(ch, cursorX, baselineY, 0, 1);
            cursorX += measureCharAdvance(ch, obj);
          }
          if (wi < words.length - 1) cursorX += spaceGap;
        }
      } else {
        for (const ch of Array.from(ln.text)) {
          emitGlyphAt(ch, cursorX, baselineY, 0, 1);
          cursorX += measureCharAdvance(ch, obj);
        }
      }

      if (underlineOn) {
        emitDecorationBar(startX, baselineY - bShift + obj.fontSize * 0.12, ln.lineWidth, Math.max(1.5, obj.fontSize * 0.07), 'Underline');
      }
      if (strikeOn) {
        emitDecorationBar(startX, baselineY - bShift - obj.fontSize * 0.34, ln.lineWidth, Math.max(1.5, obj.fontSize * 0.07), 'Strikethrough');
      }
    }
  } else {
    // Point Type
    const transformed = applyOpenTypeCase(obj.text, obj.openTypeCase);
    const lines = transformed.split('\n');
    const lh = obj.fontSize * (obj.lineHeight ?? 1.25);
    const underlineOn = hasUnderlineDecoration(obj);
    const strikeOn = hasStrikethroughDecoration(obj);

    lines.forEach((ln, idx) => {
      const lineW = measureStringAdvance(ln, obj);
      let startX = obj.x;
      if (obj.textAlign === 'center') startX = obj.x - lineW / 2;
      else if (obj.textAlign === 'right') startX = obj.x - lineW;
      const baselineY = obj.y + idx * lh;
      let cursorX = startX;
      for (const ch of Array.from(ln)) {
        emitGlyphAt(ch, cursorX, baselineY, 0, 1);
        cursorX += measureCharAdvance(ch, obj);
      }
      if (underlineOn) {
        emitDecorationBar(startX, baselineY - bShift + obj.fontSize * 0.12, lineW, Math.max(1.5, obj.fontSize * 0.07), 'Underline');
      }
      if (strikeOn) {
        emitDecorationBar(startX, baselineY - bShift - obj.fontSize * 0.34, lineW, Math.max(1.5, obj.fontSize * 0.07), 'Strikethrough');
      }
    });
  }

  // Apply object rotation around overall bounds center if rotated
  if (obj.rotation && glyphPaths.length > 0) {
    const b = getObjectBounds(obj);
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    return glyphPaths.map((gp) => ({
      ...gp,
      points: gp.points.map((p) => {
        const rp = rotatePtAround(p.x, p.y, cx, cy, obj.rotation);
        return { ...p, x: rp.x, y: rp.y };
      }),
      holes: gp.holes?.map((ring) =>
        ring.map((p) => {
          const rp = rotatePtAround(p.x, p.y, cx, cy, obj.rotation);
          return { ...p, x: rp.x, y: rp.y };
        })
      ),
    }));
  }

  // Fallback empty box if text was whitespace only
  if (glyphPaths.length === 0) {
    const b = getObjectBounds(obj);
    return [
      {
        id: uid('glyph'),
        type: 'path',
        name: `${obj.name} (Outline)`,
        points: [
          { x: b.x, y: b.y },
          { x: b.x + b.width, y: b.y },
          { x: b.x + b.width, y: b.y + b.height },
          { x: b.x, y: b.y + b.height },
        ],
        closed: true,
        fill: obj.fill,
        stroke: obj.stroke,
        strokeWidth: obj.strokeWidth,
        opacity: obj.opacity,
        rotation: obj.rotation,
        visible: obj.visible,
        locked: obj.locked,
        layerId: obj.layerId,
        groupId: obj.groupId ?? null,
      },
    ];
  }

  return glyphPaths;
}

export interface FindReplaceOptions {
  matchCase?: boolean;
  wholeWord?: boolean;
  targetObjectIds?: string[];
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function countTextMatches(
  objects: VectorObject[],
  query: string,
  options: FindReplaceOptions = {}
): { totalMatches: number; matchedObjectIds: string[] } {
  if (!query) return { totalMatches: 0, matchedObjectIds: [] };
  const flags = options.matchCase ? 'g' : 'gi';
  const pattern = options.wholeWord ? `\\b${escapeRegExp(query)}\\b` : escapeRegExp(query);
  const re = new RegExp(pattern, flags);
  const targetSet = options.targetObjectIds ? new Set(options.targetObjectIds) : null;

  let totalMatches = 0;
  const matchedObjectIds: string[] = [];

  for (const obj of objects) {
    if (obj.type !== 'text') continue;
    if (targetSet && !targetSet.has(obj.id)) continue;
    const matches = obj.text.match(re);
    if (matches && matches.length > 0) {
      totalMatches += matches.length;
      matchedObjectIds.push(obj.id);
    }
  }

  return { totalMatches, matchedObjectIds };
}

export function findAndReplaceInObjects(
  objects: VectorObject[],
  query: string,
  replacement: string,
  options: FindReplaceOptions = {}
): { objects: VectorObject[]; replacedCount: number; modifiedIds: string[] } {
  if (!query) return { objects, replacedCount: 0, modifiedIds: [] };
  const flags = options.matchCase ? 'g' : 'gi';
  const pattern = options.wholeWord ? `\\b${escapeRegExp(query)}\\b` : escapeRegExp(query);
  const re = new RegExp(pattern, flags);
  const targetSet = options.targetObjectIds ? new Set(options.targetObjectIds) : null;

  let replacedCount = 0;
  const modifiedIds: string[] = [];

  const nextObjects = objects.map((obj) => {
    if (obj.type !== 'text') return obj;
    if (targetSet && !targetSet.has(obj.id)) return obj;
    const hits = obj.text.match(re);
    if (!hits || hits.length === 0) return obj;

    replacedCount += hits.length;
    modifiedIds.push(obj.id);
    const nextText = obj.text.replace(re, replacement);
    return {
      ...obj,
      text: nextText,
      name: nextText.split('\n')[0]?.slice(0, 24) || 'Teks',
    };
  });

  return {
    objects: modifiedIds.length > 0 ? nextObjects : objects,
    replacedCount,
    modifiedIds,
  };
}
