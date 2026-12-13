import {
  convertObjectToPath,
  getObjectBounds,
  getPolygonVertices,
  hexToRgb01,
  pathToSvgD,
  pointsToSvgPath,
  round2,
} from './geometry';
import { ArtboardItem, VectorDocument, VectorObject } from './types';
import { buildVariableWidthOutline } from './variableStroke';
import { generateBrushShapes } from './brushEngine';
import { generateGradientMeshPatches } from './gradientMesh';
import {
  applyOpenTypeCase,
  computePathTextGlyphPlacements,
  getEffectiveTextDecoration,
  wrapAreaTextLines,
} from './typography';
import { getPrintSettings } from './prepress';
import { getIccProfile } from './colorManagement';
import { serializeProjectDocument } from './documentSerializer';
import {
  expandPatternFillToObjects,
  getDocPatterns,
  getDocSymbols,
  resolveSymbolItemsTransformed,
} from './assets';
import { PatternSwatch, SymbolDefinition } from './types';

export interface PrintExportOptions {
  includePrintMarks?: boolean;
  includeBleed?: boolean;
  pdfxStandard?: 'PDF/X-1a:2001' | 'PDF/X-4';
  pltCutOnly?: boolean;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function gradAngleToCoords(angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const x1 = round2(50 - Math.cos(rad) * 50);
  const y1 = round2(50 - Math.sin(rad) * 50);
  const x2 = round2(50 + Math.cos(rad) * 50);
  const y2 = round2(50 + Math.sin(rad) * 50);
  return { x1, y1, x2, y2 };
}

function hasObjectEffects(obj: VectorObject): boolean {
  return Boolean(
    obj.effects?.dropShadow?.enabled || (obj.effects?.blur && obj.effects.blur > 0)
  );
}

function objectGeometryOnlySvg(obj: VectorObject): string {
  const bounds = getObjectBounds(obj);
  const cx = round2(bounds.x + bounds.width / 2);
  const cy = round2(bounds.y + bounds.height / 2);
  const transformAttr = obj.rotation ? ` transform="rotate(${round2(obj.rotation)} ${cx} ${cy})"` : '';

  if (obj.type === 'rect') {
    const rxAttr = obj.rx > 0 ? ` rx="${round2(obj.rx)}"` : '';
    return `<rect x="${round2(obj.x)}" y="${round2(obj.y)}" width="${round2(obj.width)}" height="${round2(obj.height)}"${rxAttr}${transformAttr} />`;
  }
  if (obj.type === 'ellipse') {
    return `<ellipse cx="${round2(obj.cx)}" cy="${round2(obj.cy)}" rx="${round2(obj.rx)}" ry="${round2(obj.ry)}"${transformAttr} />`;
  }
  if (obj.type === 'polygon') {
    const pts = getPolygonVertices(obj.cx, obj.cy, obj.radius, obj.sides, obj.isStar, obj.innerRadius);
    const ptsStr = pts.map((p) => `${round2(p.x)},${round2(p.y)}`).join(' ');
    return `<polygon points="${ptsStr}"${transformAttr} />`;
  }
  if (obj.type === 'path') {
    const ruleVal = obj.fillRule ?? (obj.holes && obj.holes.length > 0 ? 'evenodd' : undefined);
    const rule = ruleVal ? ` clip-rule="${ruleVal}"` : '';
    return `<path d="${pathToSvgD(obj)}"${rule}${transformAttr} />`;
  }
  return '';
}

function objectToSvgElement(
  obj: VectorObject,
  symbols: SymbolDefinition[] = [],
  patterns: PatternSwatch[] = []
): string {
  if (!obj.visible || obj.isClipMask) return '';
  const bounds = getObjectBounds(obj);
  const cx = round2(bounds.x + bounds.width / 2);
  const cy = round2(bounds.y + bounds.height / 2);
  const transformAttr = obj.rotation ? ` transform="rotate(${round2(obj.rotation)} ${cx} ${cy})"` : '';
  const hasPattern = Boolean(obj.patternId && patterns.some((p) => p.id === obj.patternId));
  const fillVal = hasPattern
    ? `url(#pat_${obj.patternId})`
    : obj.gradient
    ? `url(#grad_${obj.id})`
    : obj.fill ?? 'none';
  const fillAttr = ` fill="${fillVal}"`;
  const fillRuleVal =
    obj.type === 'path'
      ? obj.fillRule ?? (obj.holes && obj.holes.length > 0 ? 'evenodd' : undefined)
      : undefined;
  const fillRuleAttr = fillRuleVal ? ` fill-rule="${fillRuleVal}"` : '';
  const dashAttr =
    obj.strokeDash === 'dashed'
      ? ` stroke-dasharray="${round2(Math.max(4, obj.strokeWidth * 3))} ${round2(Math.max(3, obj.strokeWidth * 2))}"`
      : obj.strokeDash === 'dotted'
      ? ` stroke-dasharray="1 ${round2(Math.max(3, obj.strokeWidth * 2))}"`
      : '';
  const capAttr = obj.strokeCap ? ` stroke-linecap="${obj.strokeCap}"` : '';
  const joinAttr = obj.strokeJoin ? ` stroke-linejoin="${obj.strokeJoin}"` : '';
  const strokeAttr = obj.stroke
    ? ` stroke="${obj.stroke}" stroke-width="${round2(obj.strokeWidth)}"${dashAttr}${capAttr}${joinAttr}`
    : '';
  const opAttr = obj.opacity < 1 ? ` opacity="${round2(obj.opacity)}"` : '';
  const blendAttr =
    obj.blendMode && obj.blendMode !== 'normal' ? ` style="mix-blend-mode:${obj.blendMode}"` : '';
  const filterAttr = hasObjectEffects(obj) ? ` filter="url(#fx_${obj.id})"` : '';
  const clipAttr =
    obj.clipGroupId && !obj.isClipMask ? ` clip-path="url(#clip_${obj.clipGroupId})"` : '';

  if (obj.type === 'image') {
    const crop = obj.cropRect ?? { x: 0, y: 0, width: 1, height: 1 };
    const safeW = Math.max(0.05, crop.width);
    const safeH = Math.max(0.05, crop.height);
    const fullW = obj.width / safeW;
    const fullH = obj.height / safeH;
    const imgX = obj.x - crop.x * fullW;
    const imgY = obj.y - crop.y * fullH;
    const hasCrop = crop.x > 0.002 || crop.y > 0.002 || crop.width < 0.998 || crop.height < 0.998;
    const imgClipAttr = hasCrop
      ? ` clip-path="url(#imgcrop_${obj.id})"`
      : clipAttr;
    if (obj.embedMode === 'linked' && obj.linkStatus === 'missing') {
      return `    <g id="${escapeXml(obj.name)}"${opAttr}${transformAttr}><rect x="${round2(obj.x)}" y="${round2(obj.y)}" width="${round2(obj.width)}" height="${round2(obj.height)}" fill="#FEF2F2" stroke="#EF4444" stroke-width="1.5" stroke-dasharray="5 3" /><text x="${cx}" y="${cy}" text-anchor="middle" font-size="11" fill="#B91C1C">Missing Link: ${escapeXml(obj.sourceFilename || obj.name)}</text></g>`;
    }
    return `    <image id="${escapeXml(obj.name)}" href="${escapeXml(obj.href)}" x="${round2(imgX)}" y="${round2(imgY)}" width="${round2(fullW)}" height="${round2(fullH)}" preserveAspectRatio="none"${opAttr}${blendAttr}${filterAttr}${imgClipAttr}${transformAttr} />`;
  }

  if (obj.type === 'symbol') {
    const symDef = symbols.find((s) => s.id === obj.symbolId);
    if (!symDef) return '';
    const resolved = resolveSymbolItemsTransformed(obj, symDef);
    const inner = resolved.map((it) => objectToSvgElement(it, symbols, patterns)).filter(Boolean).join('\n');
    return `    <g id="${escapeXml(obj.name)}" data-symbol-id="${escapeXml(obj.symbolId)}"${opAttr}${blendAttr}${filterAttr}${clipAttr}${transformAttr}>\n${inner}\n    </g>`;
  }

  // Brush stroke or Variable Width stroke serialization
  if (obj.type !== 'text' && obj.brushMeta) {
    const shapes = generateBrushShapes(obj);
    const hasFill = Boolean(obj.fill || obj.gradient);
    const parts: string[] = [];
    if (hasFill) {
      const fillCommon = `id="${escapeXml(obj.name)}_fill"${fillAttr}${fillRuleAttr}${opAttr}${blendAttr}${filterAttr}${clipAttr}${transformAttr}`;
      const d = pathToSvgD(convertObjectToPath(obj));
      parts.push(`      <path ${fillCommon} d="${d}" />`);
    }
    shapes.forEach((s, idx) => {
      const bFill = s.fill ?? obj.stroke ?? '#111827';
      parts.push(
        `      <path id="${escapeXml(obj.name)}_b${idx}" fill="${bFill}"${s.holes ? ' fill-rule="evenodd"' : ''}${opAttr}${blendAttr}${filterAttr}${clipAttr}${transformAttr} d="${pathToSvgD(s)}" />`
      );
    });
    return `    <g id="${escapeXml(obj.name)}">\n${parts.join('\n')}\n    </g>`;
  }

  if (obj.type !== 'text' && obj.widthProfile && obj.widthProfile.length > 0 && obj.stroke) {
    const varOut = buildVariableWidthOutline(obj);
    if (varOut) {
      const hasFill = Boolean(obj.fill || obj.gradient);
      const parts: string[] = [];
      if (hasFill) {
        const fillCommon = `id="${escapeXml(obj.name)}_fill"${fillAttr}${fillRuleAttr}${opAttr}${blendAttr}${filterAttr}${clipAttr}${transformAttr}`;
        parts.push(`      <path ${fillCommon} d="${pathToSvgD(convertObjectToPath(obj))}" />`);
      }
      parts.push(
        `      <path id="${escapeXml(obj.name)}_width" fill="${obj.stroke}"${varOut.holes ? ' fill-rule="evenodd"' : ''}${opAttr}${blendAttr}${filterAttr}${clipAttr}${transformAttr} d="${varOut.svgD}" />`
      );
      return `    <g id="${escapeXml(obj.name)}">\n${parts.join('\n')}\n    </g>`;
    }
  }

  if (obj.type !== 'text' && obj.gradientMesh) {
    const patches = generateGradientMeshPatches(obj.gradientMesh, 5);
    const patchEls = patches
      .map((patch) => {
        const ptsStr = patch.points.map((p) => `${round2(p.x)},${round2(p.y)}`).join(' ');
        const opPatch = patch.opacity < 1 ? ` opacity="${round2(patch.opacity)}"` : '';
        return `        <polygon points="${ptsStr}" fill="${patch.fill}" stroke="${patch.fill}" stroke-width="0.35"${opPatch} />`;
      })
      .join('\n');
    const strokeOverlay =
      obj.stroke && obj.strokeWidth > 0
        ? `\n      <path fill="none"${strokeAttr} d="${pathToSvgD(convertObjectToPath(obj))}" />`
        : '';
    return `    <g id="${escapeXml(obj.name)}"${opAttr}${blendAttr}${filterAttr}${clipAttr}${transformAttr}>\n      <g clip-path="url(#meshclip_${obj.id})">\n${patchEls}\n      </g>${strokeOverlay}\n    </g>`;
  }

  const common = `id="${escapeXml(obj.name)}"${fillAttr}${fillRuleAttr}${strokeAttr}${opAttr}${blendAttr}${filterAttr}${clipAttr}${transformAttr}`;

  if (obj.type === 'rect') {
    const rxAttr = obj.rx > 0 ? ` rx="${round2(obj.rx)}"` : '';
    return `    <rect ${common} x="${round2(obj.x)}" y="${round2(obj.y)}" width="${round2(obj.width)}" height="${round2(obj.height)}"${rxAttr} />`;
  }
  if (obj.type === 'ellipse') {
    return `    <ellipse ${common} cx="${round2(obj.cx)}" cy="${round2(obj.cy)}" rx="${round2(obj.rx)}" ry="${round2(obj.ry)}" />`;
  }
  if (obj.type === 'polygon') {
    const pts = getPolygonVertices(obj.cx, obj.cy, obj.radius, obj.sides, obj.isStar, obj.innerRadius);
    const ptsStr = pts.map((p) => `${round2(p.x)},${round2(p.y)}`).join(' ');
    return `    <polygon ${common} points="${ptsStr}" />`;
  }
  if (obj.type === 'text') {
    const styleAttr = obj.fontStyle && obj.fontStyle !== 'normal' ? ` font-style="${obj.fontStyle}"` : '';
    const lsVal = (obj.letterSpacing ?? 0) + (obj.kerning ?? 0);
    const lsAttr = lsVal ? ` letter-spacing="${round2(lsVal)}"` : '';
    const decVal = getEffectiveTextDecoration(obj);
    const decAttr = decVal !== 'none' ? ` text-decoration="${decVal}"` : '';
    const variantAttr = obj.openTypeCase === 'small-caps' ? ` font-variant="small-caps"` : '';
    const tabularAttr = obj.openTypeTabularNums ? ` font-variant-numeric="tabular-nums"` : '';
    const sx = (obj.scaleX ?? 100) / 100;
    const sy = (obj.scaleY ?? 100) / 100;
    const scaleAttr =
      Math.abs(sx - 1) > 0.005 || Math.abs(sy - 1) > 0.005
        ? ` transform="translate(${round2(obj.x)}, ${round2(obj.y)}) scale(${round2(sx)}, ${round2(sy)}) translate(${round2(-obj.x)}, ${round2(-obj.y)})"`
        : '';
    const bShiftAttr = obj.baselineShift ? ` baseline-shift="${round2(obj.baselineShift)}"` : '';

    if (obj.typeMode === 'onPath' && obj.pathPoints && obj.pathPoints.length >= 2) {
      const pathStrokeOverlay = obj.showPathStroke
        ? `\n      <path d="${pointsToSvgPath(obj.pathPoints, Boolean(obj.pathClosed))}" fill="none" stroke="rgba(148,163,184,0.35)" stroke-width="1" stroke-dasharray="3 3" />`
        : '';
      if (obj.pathFlip) {
        const { glyphs } = computePathTextGlyphPlacements(obj);
        const glyphTags = glyphs
          .map(
            (gp) =>
              `<text x="${gp.x}" y="${gp.y}" text-anchor="middle" transform="rotate(${gp.angleDeg} ${gp.x} ${gp.y})" font-family="${escapeXml(obj.fontFamily)}" font-size="${round2(obj.fontSize * gp.scaleFactor)}" font-weight="${escapeXml(obj.fontWeight)}"${styleAttr}${decAttr}>${escapeXml(gp.char)}</text>`
          )
          .join('\n      ');
        return `    <g ${common}>${pathStrokeOverlay}\n      ${glyphTags}\n    </g>`;
      }
      const displayStr = applyOpenTypeCase(obj.text, obj.openTypeCase).replace(/\n/g, ' ');
      const anchor = obj.textAlign === 'center' ? 'middle' : obj.textAlign === 'right' ? 'end' : 'start';
      const offsetAttr = `${round2(obj.pathStartOffset ?? 0)}%`;
      return `    <g id="${escapeXml(obj.name)}">${pathStrokeOverlay}\n      <text ${common} font-family="${escapeXml(obj.fontFamily)}" font-size="${round2(obj.fontSize)}" font-weight="${escapeXml(obj.fontWeight)}"${styleAttr}${lsAttr}${decAttr}${variantAttr}${tabularAttr}${bShiftAttr} text-anchor="${anchor}"><textPath href="#textpath_${obj.id}" startOffset="${offsetAttr}">${escapeXml(displayStr)}</textPath></text>\n    </g>`;
    }

    if (obj.verticalText) {
      const displayStr = applyOpenTypeCase(obj.text, obj.openTypeCase).replace(/\n/g, ' ');
      const stepY = round2(obj.fontSize * (obj.lineHeight ?? 1.2));
      const tspans = Array.from(displayStr)
        .map((ch, idx) => `<tspan x="${round2(obj.x)}" y="${round2(obj.y + idx * stepY)}">${escapeXml(ch)}</tspan>`)
        .join('');
      return `    <text ${common} font-family="${escapeXml(obj.fontFamily)}" font-size="${round2(obj.fontSize)}" font-weight="${escapeXml(obj.fontWeight)}"${styleAttr}${lsAttr}${decAttr}${variantAttr}${tabularAttr}${bShiftAttr}${scaleAttr}>${tspans}</text>`;
    }

    if (obj.typeMode === 'area') {
      const boxW = Math.max(40, obj.boxWidth ?? 260);
      const { lines } = wrapAreaTextLines(obj);
      const anchor = obj.textAlign === 'center' ? 'middle' : obj.textAlign === 'right' ? 'end' : 'start';
      const alignAttr = anchor !== 'start' ? ` text-anchor="${anchor}"` : '';
      const tspans = lines
        .map((ln) => {
          const lx =
            obj.textAlign === 'center'
              ? obj.x + boxW / 2
              : obj.textAlign === 'right'
              ? obj.x + boxW
              : obj.x + ln.indentX;
          const ly = obj.y + obj.fontSize * 0.92 + ln.yOffset;
          return `<tspan x="${round2(lx)}" y="${round2(ly)}">${escapeXml(ln.text || ' ')}</tspan>`;
        })
        .join('');
      return `    <text ${common} font-family="${escapeXml(obj.fontFamily)}" font-size="${round2(obj.fontSize)}" font-weight="${escapeXml(obj.fontWeight)}"${styleAttr}${lsAttr}${alignAttr}${decAttr}${variantAttr}${tabularAttr}${bShiftAttr}${scaleAttr}>${tspans}</text>`;
    }

    const anchor =
      obj.textAlign === 'center' ? 'middle' : obj.textAlign === 'right' ? 'end' : 'start';
    const alignAttr = anchor !== 'start' ? ` text-anchor="${anchor}"` : '';
    const displayStr = applyOpenTypeCase(obj.text, obj.openTypeCase);
    const textLines = displayStr.split('\n');
    if (textLines.length <= 1) {
      return `    <text ${common} x="${round2(obj.x)}" y="${round2(obj.y)}" font-family="${escapeXml(obj.fontFamily)}" font-size="${round2(obj.fontSize)}" font-weight="${escapeXml(obj.fontWeight)}"${styleAttr}${lsAttr}${alignAttr}${decAttr}${variantAttr}${tabularAttr}${bShiftAttr}${scaleAttr}>${escapeXml(displayStr)}</text>`;
    }
    const lh = round2(obj.fontSize * (obj.lineHeight ?? 1.25));
    const tspans = textLines
      .map(
        (ln, i) =>
          `<tspan x="${round2(obj.x)}" dy="${i === 0 ? 0 : lh}">${escapeXml(ln || ' ')}</tspan>`
      )
      .join('');
    return `    <text ${common} x="${round2(obj.x)}" y="${round2(obj.y)}" font-family="${escapeXml(obj.fontFamily)}" font-size="${round2(obj.fontSize)}" font-weight="${escapeXml(obj.fontWeight)}"${styleAttr}${lsAttr}${alignAttr}${decAttr}${variantAttr}${tabularAttr}${bShiftAttr}${scaleAttr}>${tspans}</text>`;
  }
  const d = pathToSvgD(obj);
  return `    <path ${common} d="${d}" />`;
}

function buildSvgPrintMarks(ab: ArtboardItem, bleedPx: number): string[] {
  const { x: abX, y: abY, width, height } = ab;
  const markLen = 14;
  const offset = Math.max(4, bleedPx + 3);
  const strokeReg = '#111827';
  const lines: string[] = [`  <g id="PrintMarks" data-print-marks="true">`];

  // Bleed guide box
  if (bleedPx > 0) {
    lines.push(
      `    <rect x="${round2(abX - bleedPx)}" y="${round2(abY - bleedPx)}" width="${round2(width + bleedPx * 2)}" height="${round2(height + bleedPx * 2)}" fill="none" stroke="#EF4444" stroke-width="0.6" stroke-dasharray="3 2" />`
    );
  }

  // 4-corner Crop Marks
  const corners = [
    { x: abX, y: abY, sx: -1, sy: -1 },
    { x: abX + width, y: abY, sx: 1, sy: -1 },
    { x: abX, y: abY + height, sx: -1, sy: 1 },
    { x: abX + width, y: abY + height, sx: 1, sy: 1 },
  ];
  for (const c of corners) {
    lines.push(
      `    <line x1="${round2(c.x + c.sx * offset)}" y1="${round2(c.y)}" x2="${round2(c.x + c.sx * (offset + markLen))}" y2="${round2(c.y)}" stroke="${strokeReg}" stroke-width="0.5" />`
    );
    lines.push(
      `    <line x1="${round2(c.x)}" y1="${round2(c.y + c.sy * offset)}" x2="${round2(c.x)}" y2="${round2(c.y + c.sy * (offset + markLen))}" stroke="${strokeReg}" stroke-width="0.5" />`
    );
  }

  // 4-edge Registration Marks
  const regCenters = [
    { cx: abX + width / 2, cy: abY - offset - 7 },
    { cx: abX + width / 2, cy: abY + height + offset + 7 },
    { cx: abX - offset - 7, cy: abY + height / 2 },
    { cx: abX + width + offset + 7, cy: abY + height / 2 },
  ];
  for (const rc of regCenters) {
    lines.push(
      `    <circle cx="${round2(rc.cx)}" cy="${round2(rc.cy)}" r="4" fill="none" stroke="${strokeReg}" stroke-width="0.5" />`
    );
    lines.push(
      `    <line x1="${round2(rc.cx - 6)}" y1="${round2(rc.cy)}" x2="${round2(rc.cx + 6)}" y2="${round2(rc.cy)}" stroke="${strokeReg}" stroke-width="0.5" />`
    );
    lines.push(
      `    <line x1="${round2(rc.cx)}" y1="${round2(rc.cy - 6)}" x2="${round2(rc.cx)}" y2="${round2(rc.cy + 6)}" stroke="${strokeReg}" stroke-width="0.5" />`
    );
  }

  // CMYK + Step Wedge Color Bars on Top Margin
  const barColors = ['#00AEEF', '#EC008C', '#FFF200', '#231F20', '#52525B', '#A1A1AA', '#D4D4D8'];
  const barY = abY - offset - 11;
  barColors.forEach((col, i) => {
    lines.push(
      `    <rect x="${round2(abX + 12 + i * 11)}" y="${round2(barY)}" width="9" height="7" fill="${col}" stroke="#111827" stroke-width="0.3" />`
    );
  });

  lines.push(`  </g>`);
  return lines;
}

export function exportToSvg(
  doc: VectorDocument,
  targetArtboard?: ArtboardItem,
  options?: PrintExportOptions
): string {
  const activeAb = targetArtboard ?? { id: 'ab_1', x: 0, y: 0, ...doc.artboard };
  const { width, height, background, x: abX, y: abY } = activeAb;
  const ps = getPrintSettings(doc);
  const withMarks = Boolean(options?.includePrintMarks);
  const bleedPx = withMarks || options?.includeBleed ? Math.max(0, ps.bleedPx) : 0;
  const markPad = withMarks ? Math.max(26, bleedPx + 22) : bleedPx;
  const vbX = round2(abX - markPad);
  const vbY = round2(abY - markPad);
  const vbW = round2(width + markPad * 2);
  const vbH = round2(height + markPad * 2);

  const allSymbols = getDocSymbols(doc);
  const allPatterns = getDocPatterns(doc);

  const gradObjs = doc.objects.filter((o) => o.visible && o.gradient);
  const fxObjs = doc.objects.filter((o) => o.visible && hasObjectEffects(o));
  const clipMasks = doc.objects.filter((o) => o.visible && o.isClipMask && o.clipGroupId);
  const meshObjs = doc.objects.filter((o) => o.visible && !o.isClipMask && o.gradientMesh);
  const croppedImgs = doc.objects.filter(
    (o) =>
      o.visible &&
      o.type === 'image' &&
      o.cropRect &&
      (o.cropRect.x > 0.002 ||
        o.cropRect.y > 0.002 ||
        o.cropRect.width < 0.998 ||
        o.cropRect.height < 0.998)
  );
  const usedPatterns = allPatterns.filter((pat) =>
    doc.objects.some((o) => o.visible && o.patternId === pat.id)
  );
  const pathTextObjs = doc.objects.filter(
    (o) => o.visible && o.type === 'text' && o.typeMode === 'onPath' && o.pathPoints && o.pathPoints.length >= 2
  );

  const lines: string[] = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" width="${vbW}" height="${vbH}">`,
  ];

  if (
    gradObjs.length > 0 ||
    fxObjs.length > 0 ||
    clipMasks.length > 0 ||
    meshObjs.length > 0 ||
    croppedImgs.length > 0 ||
    usedPatterns.length > 0 ||
    pathTextObjs.length > 0
  ) {
    lines.push(`  <defs>`);
    for (const pat of usedPatterns) {
      lines.push(
        `    <pattern id="pat_${pat.id}" patternUnits="userSpaceOnUse" width="${round2(pat.tileWidth)}" height="${round2(pat.tileHeight)}">`
      );
      if (pat.background) {
        lines.push(
          `      <rect x="0" y="0" width="${round2(pat.tileWidth)}" height="${round2(pat.tileHeight)}" fill="${pat.background}" />`
        );
      }
      for (const item of pat.items) {
        const el = objectToSvgElement(item, allSymbols, []);
        if (el) lines.push(el);
      }
      lines.push(`    </pattern>`);
    }
    for (const o of gradObjs) {
      const g = o.gradient!;
      if (g.type === 'radial') {
        lines.push(`    <radialGradient id="grad_${o.id}" cx="50%" cy="50%" r="50%">`);
        for (const s of g.stops) {
          lines.push(`      <stop offset="${s.offset}%" stop-color="${s.color}" />`);
        }
        lines.push(`    </radialGradient>`);
      } else {
        const c = gradAngleToCoords(g.angle);
        lines.push(`    <linearGradient id="grad_${o.id}" x1="${c.x1}%" y1="${c.y1}%" x2="${c.x2}%" y2="${c.y2}%">`);
        for (const s of g.stops) {
          lines.push(`      <stop offset="${s.offset}%" stop-color="${s.color}" />`);
        }
        lines.push(`    </linearGradient>`);
      }
    }
    for (const o of fxObjs) {
      lines.push(`    <filter id="fx_${o.id}" x="-30%" y="-30%" width="160%" height="160%">`);
      if (o.effects?.blur && o.effects.blur > 0) {
        lines.push(`      <feGaussianBlur stdDeviation="${round2(o.effects.blur)}" />`);
      }
      if (o.effects?.dropShadow?.enabled) {
        const ds = o.effects.dropShadow;
        lines.push(
          `      <feDropShadow dx="${round2(ds.dx)}" dy="${round2(ds.dy)}" stdDeviation="${round2(ds.blur)}" flood-color="${ds.color}" flood-opacity="${round2(ds.opacity)}" />`
        );
      }
      lines.push(`    </filter>`);
    }
    for (const mask of clipMasks) {
      const geom = objectGeometryOnlySvg(mask);
      if (geom) {
        lines.push(`    <clipPath id="clip_${mask.clipGroupId}">${geom}</clipPath>`);
      }
    }
    for (const mo of meshObjs) {
      const geom = objectGeometryOnlySvg({ ...mo, rotation: 0 });
      if (geom) {
        lines.push(`    <clipPath id="meshclip_${mo.id}">${geom}</clipPath>`);
      }
    }
    for (const imgObj of croppedImgs) {
      if (imgObj.type === 'image') {
        lines.push(
          `    <clipPath id="imgcrop_${imgObj.id}"><rect x="${round2(imgObj.x)}" y="${round2(imgObj.y)}" width="${round2(imgObj.width)}" height="${round2(imgObj.height)}" /></clipPath>`
        );
      }
    }
    for (const ptObj of pathTextObjs) {
      if (ptObj.type === 'text' && ptObj.pathPoints) {
        lines.push(
          `    <path id="textpath_${ptObj.id}" d="${pointsToSvgPath(ptObj.pathPoints, Boolean(ptObj.pathClosed))}" />`
        );
      }
    }
    lines.push(`  </defs>`);
  }

  lines.push(
    `  <rect x="${round2(abX - bleedPx)}" y="${round2(abY - bleedPx)}" width="${round2(width + bleedPx * 2)}" height="${round2(height + bleedPx * 2)}" fill="${background}" />`
  );

  for (const layer of doc.layers) {
    if (!layer.visible) continue;
    const layerObjs = doc.objects.filter((o) => o.layerId === layer.id);
    if (layerObjs.length === 0) continue;
    lines.push(`  <g id="${escapeXml(layer.name)}">`);
    for (const obj of layerObjs) {
      const el = objectToSvgElement(obj, allSymbols, allPatterns);
      if (el) lines.push(el);
    }
    lines.push(`  </g>`);
  }

  if (withMarks) {
    lines.push(...buildSvgPrintMarks(activeAb, bleedPx));
  }

  lines.push(`</svg>`);
  return lines.join('\n');
}

export function exportToJson(doc: VectorDocument): string {
  return JSON.stringify(serializeProjectDocument(doc), null, 2);
}

/**
 * Generates a genuine PDF 1.4-compatible Adobe Illustrator (.ai) file
 * containing valid PDF vector drawing operators, MediaBox/TrimBox/BleedBox/ArtBox,
 * overprint ExtGState, print marks, and layer markers.
 */
export function exportToAi(doc: VectorDocument, options?: PrintExportOptions): Uint8Array {
  return buildPdfDocument(doc, true, options);
}

export function exportToPdf(doc: VectorDocument, options?: PrintExportOptions): Uint8Array {
  return buildPdfDocument(doc, false, options);
}

export function exportToPdfX(
  doc: VectorDocument,
  standard: 'PDF/X-1a:2001' | 'PDF/X-4' = 'PDF/X-1a:2001',
  options?: PrintExportOptions
): Uint8Array {
  return buildPdfDocument(doc, false, {
    ...options,
    includeBleed: true,
    pdfxStandard: standard,
  });
}

function buildPageStream(
  doc: VectorDocument,
  ab: ArtboardItem,
  markPad: number,
  bleedPx: number,
  includeMarks: boolean
): string {
  const { width, height, background, x: abX, y: abY } = ab;
  const pageW = width + markPad * 2;
  const pageH = height + markPad * 2;
  const streamLines: string[] = [];

  const toPdfX = (x: number) => round2(x - abX + markPad);
  const toPdfY = (y: number) => round2(pageH - (y - abY + markPad));

  const [bgr, bgg, bgb] = hexToRgb01(background || '#FFFFFF');
  streamLines.push(`${round2(bgr)} ${round2(bgg)} ${round2(bgb)} rg`);
  streamLines.push(
    `${round2(markPad - bleedPx)} ${round2(markPad - bleedPx)} ${round2(width + bleedPx * 2)} ${round2(height + bleedPx * 2)} re f`
  );

  const drawSubpath = (pts: { x: number; y: number; handleIn?: { dx: number; dy: number }; handleOut?: { dx: number; dy: number } }[], closed: boolean) => {
    if (pts.length < 2) return;
    streamLines.push(`${toPdfX(pts[0].x)} ${toPdfY(pts[0].y)} m`);
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      if (prev.handleOut || curr.handleIn) {
        const x1 = prev.x + (prev.handleOut?.dx ?? 0);
        const y1 = prev.y + (prev.handleOut?.dy ?? 0);
        const x2 = curr.x + (curr.handleIn?.dx ?? 0);
        const y2 = curr.y + (curr.handleIn?.dy ?? 0);
        streamLines.push(
          `${toPdfX(x1)} ${toPdfY(y1)} ${toPdfX(x2)} ${toPdfY(y2)} ${toPdfX(curr.x)} ${toPdfY(curr.y)} c`
        );
      } else {
        streamLines.push(`${toPdfX(curr.x)} ${toPdfY(curr.y)} l`);
      }
    }
    if (closed) {
      const last = pts[pts.length - 1];
      const first = pts[0];
      if (last.handleOut || first.handleIn) {
        const x1 = last.x + (last.handleOut?.dx ?? 0);
        const y1 = last.y + (last.handleOut?.dy ?? 0);
        const x2 = first.x + (first.handleIn?.dx ?? 0);
        const y2 = first.y + (first.handleIn?.dy ?? 0);
        streamLines.push(
          `${toPdfX(x1)} ${toPdfY(y1)} ${toPdfX(x2)} ${toPdfY(y2)} ${toPdfX(first.x)} ${toPdfY(first.y)} c`
        );
      }
      streamLines.push('h');
    }
  };

  const allSymbols = getDocSymbols(doc);
  const allPatterns = getDocPatterns(doc);

  const emitPdfShape = (obj: VectorObject) => {
    const effectiveFill = obj.gradient?.stops[0]?.color ?? obj.fill;
    if (effectiveFill) {
      const [r, g, b] = hexToRgb01(effectiveFill);
      streamLines.push(`${round2(r)} ${round2(g)} ${round2(b)} rg`);
    }
    if (obj.stroke) {
      const [r, g, b] = hexToRgb01(obj.stroke);
      streamLines.push(`${round2(r)} ${round2(g)} ${round2(b)} RG`);
      streamLines.push(`${round2(Math.max(0.25, obj.strokeWidth))} w`);
      if (obj.strokeDash === 'dashed') {
        streamLines.push(`[${round2(Math.max(4, obj.strokeWidth * 3))} ${round2(Math.max(3, obj.strokeWidth * 2))}] 0 d`);
      } else if (obj.strokeDash === 'dotted') {
        streamLines.push(`[1 ${round2(Math.max(3, obj.strokeWidth * 2))}] 0 d`);
      }
    }

    if (obj.type === 'symbol') {
      const symDef = allSymbols.find((s) => s.id === obj.symbolId);
      if (symDef) {
        for (const child of resolveSymbolItemsTransformed(obj, symDef)) {
          streamLines.push('q');
          emitPdfShape(child);
          streamLines.push('Q');
        }
      }
      return;
    }

    if (obj.type === 'image') {
      const isMissing = obj.embedMode === 'linked' && obj.linkStatus === 'missing';
      streamLines.push(isMissing ? '0.99 0.94 0.94 rg 0.93 0.27 0.27 RG 1 w' : '0.93 0.95 0.98 rg 0.58 0.64 0.72 RG 0.8 w');
      streamLines.push(`${toPdfX(obj.x)} ${toPdfY(obj.y + obj.height)} ${round2(obj.width)} ${round2(obj.height)} re B`);
      return;
    }

    if (obj.patternId) {
      const pat = allPatterns.find((p) => p.id === obj.patternId);
      if (pat) {
        const clipPathObj = convertObjectToPath(obj);
        if (clipPathObj.points.length >= 3) {
          streamLines.push('q');
          drawSubpath(clipPathObj.points, clipPathObj.closed);
          streamLines.push('W n');
          const tiled = expandPatternFillToObjects(obj, pat, obj.layerId);
          for (const tObj of tiled) {
            streamLines.push('q');
            emitPdfShape({ ...tObj, patternId: null });
            streamLines.push('Q');
          }
          streamLines.push('Q');
          if (obj.stroke && obj.strokeWidth > 0) {
            drawSubpath(clipPathObj.points, clipPathObj.closed);
            streamLines.push('S');
          }
          return;
        }
      }
    }

    if (obj.type === 'text') {
      const escPdf = (s: string) =>
        s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
      if (obj.typeMode === 'onPath' && obj.pathPoints && obj.pathPoints.length >= 2) {
        const { glyphs } = computePathTextGlyphPlacements(obj);
        for (const gp of glyphs) {
          const rad = (-gp.angleDeg * Math.PI) / 180;
          const cos = round2(Math.cos(rad));
          const sin = round2(Math.sin(rad));
          streamLines.push('BT');
          streamLines.push(`/F1 ${round2(obj.fontSize * gp.scaleFactor)} Tf`);
          streamLines.push(`${cos} ${sin} ${round2(-sin)} ${cos} ${toPdfX(gp.x)} ${toPdfY(gp.y)} Tm`);
          streamLines.push(`(${escPdf(gp.char)}) Tj`);
          streamLines.push('ET');
        }
      } else if (obj.verticalText) {
        const displayStr = applyOpenTypeCase(obj.text, obj.openTypeCase).replace(/\n/g, ' ');
        const stepY = obj.fontSize * (obj.lineHeight ?? 1.2);
        Array.from(displayStr).forEach((ch, idx) => {
          streamLines.push('BT');
          streamLines.push(`/F1 ${round2(obj.fontSize)} Tf`);
          streamLines.push(`1 0 0 1 ${toPdfX(obj.x)} ${toPdfY(obj.y + idx * stepY - (obj.baselineShift ?? 0))} Tm`);
          streamLines.push(`(${escPdf(ch)}) Tj`);
          streamLines.push('ET');
        });
      } else if (obj.typeMode === 'area') {
        const boxW = Math.max(40, obj.boxWidth ?? 260);
        const { lines } = wrapAreaTextLines(obj);
        for (const ln of lines) {
          const lx =
            obj.textAlign === 'center'
              ? obj.x + Math.max(0, (boxW - ln.lineWidth) / 2)
              : obj.textAlign === 'right'
              ? obj.x + Math.max(0, boxW - ln.lineWidth)
              : obj.x + ln.indentX;
          const ly = obj.y + obj.fontSize * 0.92 + ln.yOffset - (obj.baselineShift ?? 0);
          streamLines.push('BT');
          streamLines.push(`/F1 ${round2(obj.fontSize)} Tf`);
          streamLines.push(`1 0 0 1 ${toPdfX(lx)} ${toPdfY(ly)} Tm`);
          streamLines.push(`(${escPdf(ln.text)}) Tj`);
          streamLines.push('ET');
        }
      } else {
        const displayStr = applyOpenTypeCase(obj.text, obj.openTypeCase);
        const textLines = displayStr.split('\n');
        const lh = obj.fontSize * (obj.lineHeight ?? 1.25);
        textLines.forEach((line, idx) => {
          streamLines.push('BT');
          streamLines.push(`/F1 ${round2(obj.fontSize)} Tf`);
          streamLines.push(`1 0 0 1 ${toPdfX(obj.x)} ${toPdfY(obj.y + idx * lh - (obj.baselineShift ?? 0))} Tm`);
          streamLines.push(`(${escPdf(line)}) Tj`);
          streamLines.push('ET');
        });
      }
    } else if (obj.brushMeta) {
      if (effectiveFill) {
        const fillPath = convertObjectToPath(obj);
        if (fillPath.points.length >= 2) {
          drawSubpath(fillPath.points, fillPath.closed);
          streamLines.push('f*');
        }
      }
      const brushColor = obj.stroke ?? obj.fill ?? '#111827';
      const [br, bg, bb] = hexToRgb01(brushColor);
      streamLines.push(`${round2(br)} ${round2(bg)} ${round2(bb)} rg`);
      for (const bs of generateBrushShapes(obj)) {
        if (bs.points.length >= 3) {
          drawSubpath(bs.points, true);
          streamLines.push(bs.holes && bs.holes.length > 0 ? 'f*' : 'f');
        }
      }
    } else if (obj.widthProfile && obj.widthProfile.length > 0 && obj.stroke) {
      if (effectiveFill) {
        const fillPath = convertObjectToPath(obj);
        if (fillPath.points.length >= 2) {
          drawSubpath(fillPath.points, fillPath.closed);
          streamLines.push('f*');
        }
      }
      const varOut = buildVariableWidthOutline(obj);
      if (varOut && varOut.points.length >= 3) {
        const [sr, sg, sb] = hexToRgb01(obj.stroke);
        streamLines.push(`${round2(sr)} ${round2(sg)} ${round2(sb)} rg`);
        drawSubpath(varOut.points, true);
        if (varOut.holes) {
          for (const hole of varOut.holes) drawSubpath(hole, true);
        }
        streamLines.push(varOut.holes && varOut.holes.length > 0 ? 'f*' : 'f');
      }
    } else if (obj.gradientMesh) {
      const clipPathObj = convertObjectToPath(obj);
      if (clipPathObj.points.length >= 3) {
        streamLines.push('q');
        drawSubpath(clipPathObj.points, clipPathObj.closed);
        if (clipPathObj.holes) {
          for (const hole of clipPathObj.holes) drawSubpath(hole, true);
        }
        streamLines.push('W n');
        const patches = generateGradientMeshPatches(obj.gradientMesh, 4);
        for (const patch of patches) {
          const [pr, pg, pb] = hexToRgb01(patch.fill);
          streamLines.push(`${round2(pr)} ${round2(pg)} ${round2(pb)} rg`);
          drawSubpath(patch.points, true);
          streamLines.push('f');
        }
        streamLines.push('Q');
      }
      if (obj.stroke && obj.strokeWidth > 0 && clipPathObj.points.length >= 2) {
        drawSubpath(clipPathObj.points, clipPathObj.closed);
        streamLines.push('S');
      }
    } else {
      const pathObj = convertObjectToPath(obj);
      if (pathObj.points.length >= 2) {
        drawSubpath(pathObj.points, pathObj.closed);
        if (pathObj.holes) {
          for (const hole of pathObj.holes) {
            drawSubpath(hole, true);
          }
        }
        const useEvenOdd =
          pathObj.fillRule === 'evenodd' ||
          (pathObj.fillRule !== 'nonzero' && Boolean(pathObj.holes && pathObj.holes.length > 0));
        const hasFill = Boolean(effectiveFill);
        const hasStroke = Boolean(obj.stroke) && obj.strokeWidth > 0;
        if (hasFill && hasStroke) streamLines.push(useEvenOdd ? 'B*' : 'B');
        else if (hasFill) streamLines.push(useEvenOdd ? 'f*' : 'f');
        else if (hasStroke) streamLines.push('S');
        else streamLines.push('n');
      }
    }
  };

  for (const layer of doc.layers) {
    if (!layer.visible) continue;
    const layerObjs = doc.objects.filter((o) => o.layerId === layer.id);
    if (layerObjs.length === 0) continue;

    streamLines.push(`%Layer: ${layer.name.replace(/[\r\n]/g, ' ')}`);

    for (const obj of layerObjs) {
      if (!obj.visible || obj.isClipMask) continue;
      streamLines.push('q');
      if (obj.overprintFill || obj.overprintStroke) {
        streamLines.push('/GSop gs');
      }

      if (obj.rotation) {
        const b = getObjectBounds(obj);
        const cx = toPdfX(b.x + b.width / 2);
        const cy = toPdfY(b.y + b.height / 2);
        const rad = (-obj.rotation * Math.PI) / 180;
        const cos = round2(Math.cos(rad));
        const sin = round2(Math.sin(rad));
        streamLines.push(`1 0 0 1 ${cx} ${cy} cm`);
        streamLines.push(`${cos} ${sin} ${round2(-sin)} ${cos} 0 0 cm`);
        streamLines.push(`1 0 0 1 ${round2(-cx)} ${round2(-cy)} cm`);
      }

      emitPdfShape(obj);
      streamLines.push('Q');
    }
  }

  if (includeMarks) {
    streamLines.push('%PrintMarks');
    streamLines.push('q 0 0 0 RG 0.5 w');
    const offset = Math.max(4, bleedPx + 3);
    const markLen = 14;
    const corners = [
      { x: abX, y: abY, sx: -1, sy: -1 },
      { x: abX + width, y: abY, sx: 1, sy: -1 },
      { x: abX, y: abY + height, sx: -1, sy: 1 },
      { x: abX + width, y: abY + height, sx: 1, sy: 1 },
    ];
    for (const c of corners) {
      streamLines.push(`${toPdfX(c.x + c.sx * offset)} ${toPdfY(c.y)} m ${toPdfX(c.x + c.sx * (offset + markLen))} ${toPdfY(c.y)} l S`);
      streamLines.push(`${toPdfX(c.x)} ${toPdfY(c.y + c.sy * offset)} m ${toPdfX(c.x)} ${toPdfY(c.y + c.sy * (offset + markLen))} l S`);
    }
    const barColors = ['#00AEEF', '#EC008C', '#FFF200', '#231F20'];
    const barY = abY - offset - 11;
    barColors.forEach((col, i) => {
      const [cr, cg, cb] = hexToRgb01(col);
      streamLines.push(`${round2(cr)} ${round2(cg)} ${round2(cb)} rg`);
      streamLines.push(`${toPdfX(abX + 12 + i * 11)} ${toPdfY(barY + 7)} 9 7 re f`);
    });
    void pageW;
    streamLines.push('Q');
  }

  return streamLines.join('\n');
}

function buildPdfDocument(
  doc: VectorDocument,
  includeAiProject: boolean,
  options?: PrintExportOptions
): Uint8Array {
  const pages: ArtboardItem[] =
    doc.artboards && doc.artboards.length > 0
      ? doc.artboards
      : [{ id: 'ab_1', x: 0, y: 0, ...doc.artboard }];

  const ps = getPrintSettings(doc);
  const includeMarks = Boolean(options?.includePrintMarks);
  const bleedPx = includeMarks || options?.includeBleed ? Math.max(0, ps.bleedPx) : 0;
  const markPad = includeMarks ? Math.max(26, bleedPx + 22) : bleedPx;
  const pdfxStandard = options?.pdfxStandard;
  const icc = getIccProfile(ps.iccProfileId, doc.customIccProfiles);

  const objects: string[] = [];
  // 1: Catalog, 2: Pages, 3: Font, 4: ExtGState (/GSop for Overprint)
  const fontObjNum = 3;
  const gsOpObjNum = 4;
  const pageObjNums: number[] = [];
  const pageEntries: string[] = [];

  let nextNum = 5;
  for (const ab of pages) {
    const pageNum = nextNum++;
    const contentNum = nextNum++;
    pageObjNums.push(pageNum);
    const stream = buildPageStream(doc, ab, markPad, bleedPx, includeMarks);
    const mediaW = round2(ab.width + markPad * 2);
    const mediaH = round2(ab.height + markPad * 2);
    const trimBox = `[${round2(markPad)} ${round2(markPad)} ${round2(markPad + ab.width)} ${round2(markPad + ab.height)}]`;
    const bleedBox = `[${round2(markPad - bleedPx)} ${round2(markPad - bleedPx)} ${round2(markPad + ab.width + bleedPx)} ${round2(markPad + ab.height + bleedPx)}]`;
    pageEntries.push(
      `${pageNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${mediaW} ${mediaH}] /TrimBox ${trimBox} /BleedBox ${bleedBox} /ArtBox ${trimBox} /Resources << /Font << /F1 ${fontObjNum} 0 R >> /ExtGState << /GSop ${gsOpObjNum} 0 R >> >> /Contents ${contentNum} 0 R >>\nendobj\n`,
      `${contentNum} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`
    );
  }

  let infoObjNum: number | null = null;
  const extraObjects: string[] = [];
  let outputIntentClause = '';
  if (pdfxStandard) {
    const escStr = (s: string) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
    infoObjNum = nextNum++;
    extraObjects.push(
      `${infoObjNum} 0 obj\n<< /Title (${escStr(doc.title)}) /Creator (VektorAI Studio) /Producer (VektorAI Studio PDF/X Engine) /GTS_PDFXVersion (${pdfxStandard}) /Trapped /False >>\nendobj\n`
    );
    outputIntentClause = ` /OutputIntents [<< /Type /OutputIntent /S /GTS_PDFX /OutputConditionIdentifier (${escStr(icc.name)}) /Info (${escStr(icc.name)} - ${icc.colorSpace}) /RegistryName (http://www.color.org) >>]`;
  }

  objects.push(
    `1 0 obj\n<< /Type /Catalog /Pages 2 0 R${outputIntentClause} >>\nendobj\n`,
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pages.length} >>\nendobj\n`,
    `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`,
    `4 0 obj\n<< /Type /ExtGState /OP true /op true /OPM 1 >>\nendobj\n`,
    ...pageEntries,
    ...extraObjects
  );

  let pdf = `%PDF-1.4\n%Adobe Illustrator Compatible Document (VektorAI Studio${pdfxStandard ? ` ${pdfxStandard}` : ''})\n`;
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  const infoTrailer = infoObjNum ? ` /Info ${infoObjNum} 0 R` : '';
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R${infoTrailer} >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  if (includeAiProject) {
    const encodedProject = encodeURIComponent(JSON.stringify(doc));
    pdf += `%VEKTORAI_JSON:${encodedProject}\n`;
  }

  return new TextEncoder().encode(pdf);
}

// ============================================================================
// AutoCAD DXF R12 Vector Exporter
// ============================================================================

function samplePathRingForDxf(
  pts: Array<{ x: number; y: number; handleIn?: { dx: number; dy: number }; handleOut?: { dx: number; dy: number } }>,
  closed: boolean,
  stepsPerCurve = 10
): Array<{ x: number; y: number }> {
  if (pts.length === 0) return [];
  if (pts.length === 1) return [{ x: pts[0].x, y: pts[0].y }];
  const out: Array<{ x: number; y: number }> = [{ x: pts[0].x, y: pts[0].y }];
  const segCount = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < segCount; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    if (a.handleOut || b.handleIn) {
      const p0x = a.x;
      const p0y = a.y;
      const p1x = a.x + (a.handleOut?.dx ?? 0);
      const p1y = a.y + (a.handleOut?.dy ?? 0);
      const p2x = b.x + (b.handleIn?.dx ?? 0);
      const p2y = b.y + (b.handleIn?.dy ?? 0);
      const p3x = b.x;
      const p3y = b.y;
      for (let s = 1; s <= stepsPerCurve; s++) {
        const t = s / stepsPerCurve;
        const u = 1 - t;
        const x =
          u * u * u * p0x +
          3 * u * u * t * p1x +
          3 * u * t * t * p2x +
          t * t * t * p3x;
        const y =
          u * u * u * p0y +
          3 * u * u * t * p1y +
          3 * u * t * t * p2y +
          t * t * t * p3y;
        out.push({ x: round2(x), y: round2(y) });
      }
    } else {
      out.push({ x: round2(b.x), y: round2(b.y) });
    }
  }
  return out;
}

function hexToDxfAci(hex?: string | null): number {
  if (!hex) return 7;
  const clean = hex.replace('#', '');
  if (clean.length < 6) return 7;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (r > 180 && g < 90 && b < 90) return 1; // Red
  if (r > 180 && g > 180 && b < 90) return 2; // Yellow
  if (r < 90 && g > 170 && b < 90) return 3; // Green
  if (r < 90 && g > 170 && b > 170) return 4; // Cyan
  if (r < 90 && g < 120 && b > 170) return 5; // Blue
  if (r > 170 && g < 90 && b > 170) return 6; // Magenta
  if (r > 200 && g > 110 && b < 80) return 30; // Orange
  return 7; // White/Black contrast
}

export function exportToDxf(doc: VectorDocument): string {
  const abH = doc.artboard.height || 640;
  const abW = doc.artboard.width || 900;
  const layerMap = new Map(doc.layers.map((l) => [l.id, l.name.replace(/[^a-zA-Z0-9_-]/g, '_') || 'Layer_1']));
  const lines: string[] = [
    '0',
    'SECTION',
    '2',
    'HEADER',
    '9',
    '$ACADVER',
    '1',
    'AC1009',
    '9',
    '$EXTMIN',
    '10',
    '0.0',
    '20',
    '0.0',
    '9',
    '$EXTMAX',
    '10',
    String(round2(abW)),
    '20',
    String(round2(abH)),
    '0',
    'ENDSEC',
    '0',
    'SECTION',
    '2',
    'TABLES',
    '0',
    'TABLE',
    '2',
    'LAYER',
    '70',
    String(doc.layers.length),
  ];

  for (const layer of doc.layers) {
    const lname = layerMap.get(layer.id) ?? 'Layer_1';
    lines.push('0', 'LAYER', '2', lname, '70', layer.visible ? '0' : '1', '62', String(hexToDxfAci(layer.color)), '6', 'CONTINUOUS');
  }

  lines.push('0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES');

  const emitPolyline = (
    pts: Array<{ x: number; y: number }>,
    closed: boolean,
    layerName: string,
    aci: number
  ) => {
    if (pts.length < 2) return;
    const body = closed && pts.length > 2 ? pts.slice(0, -1) : pts;
    lines.push('0', 'POLYLINE', '8', layerName, '62', String(aci), '66', '1', '70', closed ? '1' : '0');
    for (const p of body) {
      lines.push('0', 'VERTEX', '8', layerName, '10', String(round2(p.x)), '20', String(round2(abH - p.y)), '30', '0.0');
    }
    lines.push('0', 'SEQEND', '8', layerName);
  };

  for (const obj of doc.objects) {
    if (!obj.visible || obj.isClipMask) continue;
    const layerName = layerMap.get(obj.layerId) ?? 'Layer_1';
    const aci = hexToDxfAci(obj.stroke ?? obj.fill);

    if (obj.type === 'text') {
      lines.push(
        '0',
        'TEXT',
        '8',
        layerName,
        '62',
        String(aci),
        '10',
        String(round2(obj.x)),
        '20',
        String(round2(abH - obj.y)),
        '30',
        '0.0',
        '40',
        String(round2(obj.fontSize || 16)),
        '1',
        obj.text.replace(/[\r\n]+/g, ' ')
      );
      continue;
    }

    if (obj.type === 'image' || obj.type === 'symbol') {
      continue;
    }

    const pathObj = convertObjectToPath(obj);
    const outerPts = samplePathRingForDxf(pathObj.points, pathObj.closed);
    emitPolyline(outerPts, pathObj.closed, layerName, aci);
    if (pathObj.holes) {
      for (const hole of pathObj.holes) {
        emitPolyline(samplePathRingForDxf(hole, true), true, layerName, aci);
      }
    }
  }

  lines.push('0', 'ENDSEC', '0', 'EOF');
  return lines.join('\n') + '\n';
}

// ============================================================================
// Baseline 32-bit RGBA TIFF Binary Encoder (Uncompressed Little-Endian)
// ============================================================================

export function encodeRgbaToTiff(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number
): Uint8Array {
  const w = Math.max(1, Math.floor(width));
  const h = Math.max(1, Math.floor(height));
  const pixelBytesLen = w * h * 4;
  const entryCount = 10;
  const ifdOffset = 8;
  const ifdSize = 2 + entryCount * 12 + 4;
  const bitsOffset = ifdOffset + ifdSize; // 4 x uint16 = 8 bytes
  const stripOffset = bitsOffset + 8;
  const totalSize = stripOffset + pixelBytesLen;

  const buf = new ArrayBuffer(totalSize);
  const view = new DataView(buf);
  const out = new Uint8Array(buf);

  // TIFF Header: "II" + 42 + IFD offset
  out[0] = 0x49;
  out[1] = 0x49;
  view.setUint16(2, 42, true);
  view.setUint32(4, ifdOffset, true);

  let pos = ifdOffset;
  view.setUint16(pos, entryCount, true);
  pos += 2;

  const writeTag = (tag: number, type: number, count: number, valueOrOffset: number) => {
    view.setUint16(pos, tag, true);
    view.setUint16(pos + 2, type, true);
    view.setUint32(pos + 4, count, true);
    if (type === 3 && count === 1) {
      view.setUint16(pos + 8, valueOrOffset, true);
      view.setUint16(pos + 10, 0, true);
    } else {
      view.setUint32(pos + 8, valueOrOffset, true);
    }
    pos += 12;
  };

  // Tags must be in ascending tag ID order per TIFF 6.0 spec
  writeTag(256, 4, 1, w); // ImageWidth (LONG)
  writeTag(257, 4, 1, h); // ImageLength (LONG)
  writeTag(258, 3, 4, bitsOffset); // BitsPerSample (SHORT x 4)
  writeTag(259, 3, 1, 1); // Compression = 1 (None)
  writeTag(262, 3, 1, 2); // PhotometricInterpretation = 2 (RGB)
  writeTag(273, 4, 1, stripOffset); // StripOffsets
  writeTag(277, 3, 1, 4); // SamplesPerPixel = 4
  writeTag(278, 4, 1, h); // RowsPerStrip
  writeTag(279, 4, 1, pixelBytesLen); // StripByteCounts
  writeTag(338, 3, 1, 2); // ExtraSamples = 2 (Unassociated alpha)

  view.setUint32(pos, 0, true); // Next IFD = 0

  // Write BitsPerSample = [8, 8, 8, 8]
  for (let i = 0; i < 4; i++) {
    view.setUint16(bitsOffset + i * 2, 8, true);
  }

  // Copy pixel RGBA data
  out.set(rgba.subarray(0, pixelBytesLen), stripOffset);
  return out;
}

// ============================================================================
// HPGL Cutting Plotter (.PLT) Exporter (40 plotter units = 1 mm)
// ============================================================================

export const HPGL_UNITS_PER_MM = 40;
export const HPGL_UNITS_PER_PX = (25.4 / 72) * HPGL_UNITS_PER_MM; // ~14.111111 units/px

function getPltPenForObject(obj: VectorObject): { pen: number; isProductionContour: boolean } {
  const role = typeof obj.metadata?.productionRole === 'string' ? obj.metadata.productionRole : '';
  if (
    obj.strokeSwatchId === 'sw_spot_cut' ||
    role === 'CutContour' ||
    role === 'DieCut' ||
    /^(cutcontour|diecut)/i.test(obj.name)
  ) {
    return { pen: 1, isProductionContour: true };
  }
  if (role === 'Crease' || /^crease/i.test(obj.name)) {
    return { pen: 2, isProductionContour: true };
  }
  return { pen: 3, isProductionContour: false };
}

/**
 * Exports vector contours to HPGL (.plt) commands for vinyl cutters & plotters
 * (Roland, Mimaki, Graphtec).
 * SP1 = CutContour / DieCut, SP2 = Crease, SP3 = Artwork Contours.
 */
export function exportToPlt(doc: VectorDocument, options: { cutOnly?: boolean } = {}): string {
  const abW = Math.max(10, doc.artboard.width || 900);
  const abH = Math.max(10, doc.artboard.height || 640);
  const layerMap = new Map(doc.layers.map((l) => [l.id, l]));
  const cmds: string[] = [
    'IN;',
    `IP0,0,${Math.round(abW * HPGL_UNITS_PER_PX)},${Math.round(abH * HPGL_UNITS_PER_PX)};`,
  ];

  const toHpglX = (px: number) => Math.round(px * HPGL_UNITS_PER_PX);
  const toHpglY = (px: number) => Math.round((abH - px) * HPGL_UNITS_PER_PX);

  let activePen = -1;

  const emitRing = (pts: Array<{ x: number; y: number }>, closed: boolean) => {
    if (pts.length < 2) return;
    const x0 = toHpglX(pts[0].x);
    const y0 = toHpglY(pts[0].y);
    cmds.push(`PU${x0},${y0};`);
    const pairs: string[] = [];
    for (let i = 1; i < pts.length; i++) {
      pairs.push(`${toHpglX(pts[i].x)},${toHpglY(pts[i].y)}`);
    }
    if (closed && pts.length >= 2) {
      const last = pts[pts.length - 1];
      if (Math.abs(last.x - pts[0].x) > 0.05 || Math.abs(last.y - pts[0].y) > 0.05) {
        pairs.push(`${x0},${y0}`);
      }
    }
    if (pairs.length > 0) {
      cmds.push(`PD${pairs.join(',')};`);
    }
  };

  for (const obj of doc.objects) {
    const layer = layerMap.get(obj.layerId);
    if (!obj.visible || (layer && !layer.visible) || obj.isClipMask) continue;
    if (obj.type === 'image' || obj.type === 'symbol') continue;

    const { pen, isProductionContour } = getPltPenForObject(obj);
    if (options.cutOnly && !isProductionContour) continue;

    if (pen !== activePen) {
      cmds.push(`SP${pen};`);
      activePen = pen;
    }

    const pathObj = convertObjectToPath(obj);
    emitRing(samplePathRingForDxf(pathObj.points, pathObj.closed), pathObj.closed);
    if (pathObj.holes) {
      for (const hole of pathObj.holes) {
        emitRing(samplePathRingForDxf(hole, true), true);
      }
    }
  }

  cmds.push('PU0,0;');
  cmds.push('SP0;');
  return cmds.join('\n') + '\n';
}

// ============================================================================
// Encapsulated PostScript (.EPS) Exporter (PostScript Level 2 / EPSF-3.0)
// ============================================================================

function escapePsString(str: string): string {
  return str
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[\r\n]+/g, ' ');
}

export function exportToEps(doc: VectorDocument, options: PrintExportOptions = {}): string {
  const abW = Math.max(10, doc.artboard.width || 900);
  const abH = Math.max(10, doc.artboard.height || 640);
  const ps = getPrintSettings(doc);
  const bleedPx = options.includeBleed ? Math.max(0, ps.bleedPx) : 0;
  const minX = round2(-bleedPx);
  const minY = round2(-bleedPx);
  const maxX = round2(abW + bleedPx);
  const maxY = round2(abH + bleedPx);

  const lines: string[] = [
    '%!PS-Adobe-3.0 EPSF-3.0',
    `%%BoundingBox: ${Math.floor(minX)} ${Math.floor(minY)} ${Math.ceil(maxX)} ${Math.ceil(maxY)}`,
    `%%HiResBoundingBox: ${minX} ${minY} ${maxX} ${maxY}`,
    '%%Creator: VektorAI Studio',
    `%%Title: ${escapePsString(doc.title || 'VektorAI Export')}`,
    '%%LanguageLevel: 2',
    '%%Pages: 1',
    '%%EndComments',
    '%%BeginProlog',
    '/m { moveto } bind def',
    '/l { lineto } bind def',
    '/c { curveto } bind def',
    '%%EndProlog',
    '%%BeginSetup',
    '%%EndSetup',
  ];

  const py = (y: number) => round2(abH - y);
  const layerMap = new Map(doc.layers.map((l) => [l.id, l]));

  // Artboard background
  const bg = doc.artboard.background && doc.artboard.background !== 'transparent'
    ? hexToRgb01(doc.artboard.background)
    : null;
  if (bg) {
    lines.push('gsave');
    lines.push(`${bg[0]} ${bg[1]} ${bg[2]} setrgbcolor`);
    lines.push(`newpath 0 0 moveto ${round2(abW)} 0 lineto ${round2(abW)} ${round2(abH)} lineto 0 ${round2(abH)} lineto closepath fill`);
    lines.push('grestore');
  }

  let currentLayerId = '';

  const emitPathGeometry = (pathObj: ReturnType<typeof convertObjectToPath>) => {
    const emitSubpath = (pts: typeof pathObj.points, closed: boolean) => {
      if (pts.length === 0) return;
      lines.push(`${round2(pts[0].x)} ${py(pts[0].y)} moveto`);
      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1];
        const curr = pts[i];
        if (prev.handleOut || curr.handleIn) {
          const c1x = round2(prev.x + (prev.handleOut?.dx ?? 0));
          const c1y = py(prev.y + (prev.handleOut?.dy ?? 0));
          const c2x = round2(curr.x + (curr.handleIn?.dx ?? 0));
          const c2y = py(curr.y + (curr.handleIn?.dy ?? 0));
          lines.push(`${c1x} ${c1y} ${c2x} ${c2y} ${round2(curr.x)} ${py(curr.y)} curveto`);
        } else {
          lines.push(`${round2(curr.x)} ${py(curr.y)} lineto`);
        }
      }
      if (closed && pts.length > 1) {
        const last = pts[pts.length - 1];
        const first = pts[0];
        if (last.handleOut || first.handleIn) {
          const c1x = round2(last.x + (last.handleOut?.dx ?? 0));
          const c1y = py(last.y + (last.handleOut?.dy ?? 0));
          const c2x = round2(first.x + (first.handleIn?.dx ?? 0));
          const c2y = py(first.y + (first.handleIn?.dy ?? 0));
          lines.push(`${c1x} ${c1y} ${c2x} ${c2y} ${round2(first.x)} ${py(first.y)} curveto`);
        }
        lines.push('closepath');
      }
    };

    lines.push('newpath');
    emitSubpath(pathObj.points, pathObj.closed);
    if (pathObj.holes) {
      for (const hole of pathObj.holes) {
        emitSubpath(hole, true);
      }
    }
  };

  for (const obj of doc.objects) {
    const layer = layerMap.get(obj.layerId);
    if (!obj.visible || (layer && !layer.visible) || obj.isClipMask) continue;
    if (obj.type === 'image' || obj.type === 'symbol') continue;

    if (layer && layer.id !== currentLayerId) {
      currentLayerId = layer.id;
      lines.push(`%AI5_BeginLayer 1 1 1 1 0 0 0 0 0 0 (${escapePsString(layer.name)}) Ln`);
    }

    if (obj.type === 'text') {
      const fillHex = obj.fill ?? obj.gradient?.stops[0]?.color ?? '#111827';
      const [r, g, b] = hexToRgb01(fillHex);
      lines.push('gsave');
      lines.push(`${r} ${g} ${b} setrgbcolor`);
      lines.push(`/Helvetica findfont ${round2(obj.fontSize || 16)} scalefont setfont`);
      lines.push(`${round2(obj.x)} ${py(obj.y)} moveto (${escapePsString(obj.text)}) show`);
      lines.push('grestore');
      continue;
    }

    const fillHex = obj.fill ?? obj.gradient?.stops[0]?.color ?? null;
    const strokeHex = obj.stroke;
    const hasFill = Boolean(fillHex);
    const hasStroke = Boolean(strokeHex && obj.strokeWidth > 0);
    if (!hasFill && !hasStroke) continue;

    const pathObj = convertObjectToPath(obj);
    const b = getObjectBounds(obj);
    const cx = round2(b.x + b.width / 2);
    const cy = py(b.y + b.height / 2);

    lines.push('gsave');
    if (obj.rotation) {
      lines.push(`${cx} ${cy} translate ${round2(-obj.rotation)} rotate ${-cx} ${-cy} translate`);
    }

    emitPathGeometry(pathObj);

    if (hasFill && fillHex) {
      const [r, g, b] = hexToRgb01(fillHex);
      lines.push('gsave');
      lines.push(`${r} ${g} ${b} setrgbcolor`);
      const useEvenOdd = pathObj.fillRule === 'evenodd' || Boolean(pathObj.holes && pathObj.holes.length > 0);
      lines.push(useEvenOdd ? 'eofill' : 'fill');
      lines.push('grestore');
    }

    if (hasStroke && strokeHex) {
      const [r, g, b] = hexToRgb01(strokeHex);
      lines.push(`${r} ${g} ${b} setrgbcolor`);
      lines.push(`${round2(obj.strokeWidth)} setlinewidth`);
      const cap = obj.strokeCap === 'round' ? 1 : obj.strokeCap === 'square' ? 2 : 0;
      const join = obj.strokeJoin === 'round' ? 1 : obj.strokeJoin === 'bevel' ? 2 : 0;
      lines.push(`${cap} setlinecap ${join} setlinejoin`);
      if (obj.strokeDash === 'dashed') {
        lines.push(`[${round2(obj.strokeWidth * 3)} ${round2(obj.strokeWidth * 2)}] 0 setdash`);
      } else if (obj.strokeDash === 'dotted') {
        lines.push(`[${round2(obj.strokeWidth)} ${round2(obj.strokeWidth * 2)}] 0 setdash`);
      }
      lines.push('stroke');
    }

    lines.push('grestore');
  }

  lines.push('showpage');
  lines.push('%%EOF');
  return lines.join('\n') + '\n';
}


