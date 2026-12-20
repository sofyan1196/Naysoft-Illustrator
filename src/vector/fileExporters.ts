import { unzlibSync, zlibSync } from 'fflate';
import {
  convertObjectToPath,
  getObjectBounds,
  getPolygonVertices,
  hexToRgb01,
  pathToSvgD,
  pointsToSvgPath,
  round2,
} from './geometry';
import { ArtboardItem, BlendMode, GradientFill, VectorDocument, VectorImage, VectorObject } from './types';
import { buildVariableWidthOutline } from './variableStroke';
import { generateBrushShapes } from './brushEngine';
import { generateGradientMeshPatches } from './gradientMesh';
import {
  applyOpenTypeCase,
  computePathTextGlyphPlacements,
  computeThreadedTextLayout,
  convertTextToOutlines,
  getEffectiveTextDecoration,
  ThreadedTextSlice,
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
import {
  applyLiveGeometryEffects,
  buildStrokeAlignPaths,
  computeObjectArrowheads,
  generate3DExtrudePaths,
  generateFreeformGradientPatches,
  generateRepeaterInstances,
  getEffectiveAppearance,
  hasGeometryDistortionEffects,
} from './advancedEffects';
import { isLayerEffectivelyVisible } from './hierarchy';
import { PatternSwatch, SymbolDefinition } from './types';

export interface PrintExportOptions {
  includePrintMarks?: boolean;
  includeBleed?: boolean;
  pdfxStandard?: 'PDF/X-1a:2001' | 'PDF/X-4';
  pltCutOnly?: boolean;
  transparentBg?: boolean;
  outlineTextInPdf?: boolean;
  dpi?: number;
  customWidthPx?: number;
  customHeightPx?: number;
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
    obj.effects?.dropShadow?.enabled ||
      obj.effects?.outerGlow?.enabled ||
      obj.effects?.innerGlow?.enabled ||
      (obj.effects?.blur && obj.effects.blur > 0)
  );
}

function hasAdvancedAppearance(obj: VectorObject): boolean {
  if (obj.type === 'text' || obj.type === 'image' || obj.type === 'symbol') return false;
  if (obj.freeformGradient?.enabled || obj.strokeGradient) return true;
  if (obj.strokeAlign && obj.strokeAlign !== 'center') return true;
  if ((obj.arrowStart && obj.arrowStart !== 'none') || (obj.arrowEnd && obj.arrowEnd !== 'none')) {
    return true;
  }
  if (obj.appearance) {
    if (obj.appearance.fills.length > 1 || obj.appearance.strokes.length > 1) return true;
    if (obj.appearance.fills.some((f) => f.freeformGradient?.enabled || f.blendMode !== 'normal' || (f.opacity ?? 1) < 0.999)) {
      return true;
    }
    if (
      obj.appearance.strokes.some(
        (s) =>
          Boolean(s.strokeGradient) ||
          (s.strokeAlign && s.strokeAlign !== 'center') ||
          (s.arrowStart && s.arrowStart !== 'none') ||
          (s.arrowEnd && s.arrowEnd !== 'none') ||
          s.blendMode !== 'normal' ||
          (s.opacity ?? 1) < 0.999
      )
    ) {
      return true;
    }
  }
  return false;
}

function needsSelfClip(obj: VectorObject): boolean {
  if (obj.freeformGradient?.enabled || obj.strokeAlign === 'inside') return true;
  if (obj.appearance) {
    if (obj.appearance.fills.some((f) => f.visible && f.freeformGradient?.enabled)) return true;
    if (obj.appearance.strokes.some((s) => s.visible && s.strokeAlign === 'inside')) return true;
  }
  return false;
}

function emitSvgGradientDef(
  id: string,
  g: GradientFill,
  lines: string[]
): void {
  if (g.type === 'radial') {
    lines.push(`    <radialGradient id="${id}" cx="50%" cy="50%" r="50%">`);
    for (const s of g.stops) {
      lines.push(`      <stop offset="${s.offset}%" stop-color="${s.color}" />`);
    }
    lines.push(`    </radialGradient>`);
  } else {
    const c = gradAngleToCoords(g.angle);
    lines.push(`    <linearGradient id="${id}" x1="${c.x1}%" y1="${c.y1}%" x2="${c.x2}%" y2="${c.y2}%">`);
    for (const s of g.stops) {
      lines.push(`      <stop offset="${s.offset}%" stop-color="${s.color}" />`);
    }
    lines.push(`    </linearGradient>`);
  }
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
  patterns: PatternSwatch[] = [],
  threadLayout?: Map<string, ThreadedTextSlice>
): string {
  if (!obj.visible || (obj.isClipMask && !obj.preserveMaskAppearance)) return '';

  if (obj.effects?.repeater?.enabled) {
    const instances = generateRepeaterInstances(obj, obj.effects.repeater);
    const inner = instances
      .map((inst) => objectToSvgElement(inst, symbols, patterns, threadLayout))
      .filter(Boolean)
      .join('\n');
    return inner ? `    <g id="${escapeXml(obj.name)}_Repeater">\n${inner}\n    </g>` : '';
  }

  if (obj.effects?.extrude3d?.enabled) {
    const faces = generate3DExtrudePaths(obj, obj.effects.extrude3d);
    const inner = faces
      .map((face) => objectToSvgElement(face, symbols, patterns, threadLayout))
      .filter(Boolean)
      .join('\n');
    return inner ? `    <g id="${escapeXml(obj.name)}_3D">\n${inner}\n    </g>` : '';
  }

  if (hasGeometryDistortionEffects(obj)) {
    const livePath = applyLiveGeometryEffects(obj);
    const cleanEffects = obj.effects
      ? { ...obj.effects, liveOffsetPath: undefined, roughen: undefined, zigzag: undefined }
      : undefined;
    return objectToSvgElement(
      {
        ...livePath,
        id: obj.id,
        name: obj.name,
        fill: obj.fill,
        gradient: obj.gradient,
        freeformGradient: obj.freeformGradient,
        patternId: obj.patternId,
        stroke: obj.stroke,
        strokeGradient: obj.strokeGradient,
        strokeWidth: obj.strokeWidth,
        strokeDash: obj.strokeDash,
        strokeCap: obj.strokeCap,
        strokeJoin: obj.strokeJoin,
        strokeAlign: obj.strokeAlign,
        arrowStart: obj.arrowStart,
        arrowEnd: obj.arrowEnd,
        arrowScale: obj.arrowScale,
        appearance: obj.appearance,
        blendMode: obj.blendMode,
        effects: cleanEffects,
        opacity: obj.opacity,
        rotation: obj.rotation,
      },
      symbols,
      patterns,
      threadLayout
    );
  }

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
  const strokeVal = obj.strokeGradient ? `url(#sgrad_${obj.id})` : obj.stroke;
  const strokeAttr = strokeVal
    ? ` stroke="${strokeVal}" stroke-width="${round2(obj.strokeWidth)}"${dashAttr}${capAttr}${joinAttr}`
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
    const inner = resolved.map((it) => objectToSvgElement(it, symbols, patterns, threadLayout)).filter(Boolean).join('\n');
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

  // Advanced multi-fill, multi-stroke, freeform gradient, strokeAlign (inside/outside), or arrowheads
  if (hasAdvancedAppearance(obj)) {
    const appearance = getEffectiveAppearance(obj);
    const d = pathToSvgD(convertObjectToPath(obj));
    const parts: string[] = [];

    const visibleStrokes = appearance.strokes.filter((s) => s.visible && (s.stroke || s.strokeGradient) && s.strokeWidth > 0);
    const visibleFills = appearance.fills.filter((f) => f.visible && (f.fill || f.gradient || f.freeformGradient?.enabled || f.patternId));

    const renderStrokeLayer = (st: (typeof visibleStrokes)[number], idx: number) => {
      const sAlign = st.strokeAlign ?? 'center';
      const { strokeWidthEffective, useClip } = buildStrokeAlignPaths(obj, st.strokeWidth, sAlign);
      const sColor = st.strokeGradient
        ? `url(#appstroke_${obj.id}_${st.id})`
        : st.stroke ?? '#111827';
      const sDash =
        st.strokeDash === 'dashed'
          ? ` stroke-dasharray="${round2(Math.max(4, st.strokeWidth * 3))} ${round2(Math.max(3, st.strokeWidth * 2))}"`
          : st.strokeDash === 'dotted'
          ? ` stroke-dasharray="1 ${round2(Math.max(3, st.strokeWidth * 2))}"`
          : '';
      const stOp = st.opacity ?? 1;
      const sOp = stOp < 1 ? ` stroke-opacity="${round2(stOp)}"` : '';
      const sBlend = st.blendMode !== 'normal' ? ` style="mix-blend-mode:${st.blendMode}"` : '';
      const sClip = useClip ? ` clip-path="url(#selfclip_${obj.id})"` : '';
      parts.push(
        `      <path id="${escapeXml(obj.name)}_s${idx}" fill="none" stroke="${sColor}" stroke-width="${round2(strokeWidthEffective)}" stroke-linecap="${st.strokeCap ?? 'round'}" stroke-linejoin="${st.strokeJoin ?? 'round'}"${sDash}${sOp}${sBlend}${sClip} d="${d}" />`
      );
    };

    // 1. Outside strokes sit behind fills
    visibleStrokes.forEach((st, idx) => {
      if (st.strokeAlign === 'outside') renderStrokeLayer(st, idx);
    });

    // 2. Fill layers stack
    visibleFills.forEach((fl, idx) => {
      const flOp = fl.opacity ?? 1;
      const fOp = flOp < 1 ? ` opacity="${round2(flOp)}"` : '';
      const fBlend = fl.blendMode !== 'normal' ? ` style="mix-blend-mode:${fl.blendMode}"` : '';
      if (fl.freeformGradient?.enabled) {
        const patches = generateFreeformGradientPatches(obj, fl.freeformGradient, 8);
        const polys = patches
          .map((patch) => {
            const ptsStr = patch.points.map((p) => `${round2(p.x)},${round2(p.y)}`).join(' ');
            return `        <polygon points="${ptsStr}" fill="${patch.fill}" stroke="${patch.fill}" stroke-width="0.4" />`;
          })
          .join('\n');
        parts.push(`      <g clip-path="url(#selfclip_${obj.id})"${fOp}${fBlend}>\n${polys}\n      </g>`);
      } else {
        const fVal =
          fl.patternId && patterns.some((p) => p.id === fl.patternId)
            ? `url(#pat_${fl.patternId})`
            : fl.gradient
            ? `url(#appfill_${obj.id}_${fl.id})`
            : fl.fill ?? 'none';
        parts.push(
          `      <path id="${escapeXml(obj.name)}_f${idx}" fill="${fVal}"${fillRuleAttr}${fOp}${fBlend} d="${d}" />`
        );
      }
    });

    // 3. Center & Inside strokes + Arrowheads sit above fills
    visibleStrokes.forEach((st, idx) => {
      if (st.strokeAlign !== 'outside') renderStrokeLayer(st, idx);
      const arrows = computeObjectArrowheads(
        obj,
        st.strokeWidth,
        st.arrowStart ?? 'none',
        st.arrowEnd ?? 'none',
        st.arrowScale ?? 1
      );
      const arrowColor = st.stroke ?? '#111827';
      arrows.forEach((arr, ai) => {
        const arrD = pointsToSvgPath(arr.points, arr.closed);
        if (arr.filled) {
          parts.push(`      <path id="${escapeXml(obj.name)}_arr_${idx}_${ai}" fill="${arrowColor}" d="${arrD}" />`);
        } else {
          parts.push(`      <path id="${escapeXml(obj.name)}_arr_${idx}_${ai}" fill="none" stroke="${arrowColor}" stroke-width="${round2(st.strokeWidth)}" stroke-linecap="round" stroke-linejoin="round" d="${arrD}" />`);
        }
      });
    });

    return `    <g id="${escapeXml(obj.name)}"${opAttr}${blendAttr}${filterAttr}${clipAttr}${transformAttr}>\n${parts.join('\n')}\n    </g>`;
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
      if (
        obj.pathFlip ||
        (obj.pathAlign && obj.pathAlign !== 'baseline') ||
        (obj.pathClosed && obj.textAlign === 'center')
      ) {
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
      const effectiveText = threadLayout?.get(obj.id)?.displayText ?? obj.text;
      const { lines } = wrapAreaTextLines({ ...obj, text: effectiveText });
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
  const threadLayout = computeThreadedTextLayout(doc.objects);

  const gradObjs = doc.objects.filter((o) => o.visible && o.gradient);
  const strokeGradObjs = doc.objects.filter((o) => o.visible && o.strokeGradient);
  const appGradObjs = doc.objects.filter((o) => o.visible && o.appearance);
  const fxObjs = doc.objects.filter((o) => o.visible && hasObjectEffects(o));
  const clipMasks = doc.objects.filter((o) => o.visible && o.isClipMask && o.clipGroupId);
  const selfClipObjs = doc.objects.filter((o) => o.visible && !o.isClipMask && needsSelfClip(o));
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
    doc.objects.some(
      (o) =>
        o.visible &&
        (o.patternId === pat.id ||
          o.appearance?.fills.some((f) => f.visible && f.patternId === pat.id))
    )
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
    strokeGradObjs.length > 0 ||
    appGradObjs.length > 0 ||
    fxObjs.length > 0 ||
    clipMasks.length > 0 ||
    selfClipObjs.length > 0 ||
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
        const el = objectToSvgElement(item, allSymbols, [], threadLayout);
        if (el) lines.push(el);
      }
      lines.push(`    </pattern>`);
    }
    for (const o of gradObjs) {
      if (o.gradient) emitSvgGradientDef(`grad_${o.id}`, o.gradient, lines);
    }
    for (const o of strokeGradObjs) {
      if (o.strokeGradient) emitSvgGradientDef(`sgrad_${o.id}`, o.strokeGradient, lines);
    }
    for (const o of appGradObjs) {
      if (!o.appearance) continue;
      for (const fl of o.appearance.fills) {
        if (fl.gradient) emitSvgGradientDef(`appfill_${o.id}_${fl.id}`, fl.gradient, lines);
      }
      for (const st of o.appearance.strokes) {
        if (st.strokeGradient) emitSvgGradientDef(`appstroke_${o.id}_${st.id}`, st.strokeGradient, lines);
      }
    }
    for (const o of fxObjs) {
      lines.push(`    <filter id="fx_${o.id}" x="-40%" y="-40%" width="180%" height="180%">`);
      if (o.effects?.blur && o.effects.blur > 0) {
        lines.push(`      <feGaussianBlur stdDeviation="${round2(o.effects.blur)}" />`);
      }
      if (o.effects?.dropShadow?.enabled) {
        const ds = o.effects.dropShadow;
        lines.push(
          `      <feDropShadow dx="${round2(ds.dx)}" dy="${round2(ds.dy)}" stdDeviation="${round2(ds.blur)}" flood-color="${ds.color}" flood-opacity="${round2(ds.opacity)}" />`
        );
      }
      if (o.effects?.outerGlow?.enabled) {
        const og = o.effects.outerGlow;
        lines.push(`      <feGaussianBlur in="SourceAlpha" stdDeviation="${round2(og.blur)}" result="og_blur" />`);
        lines.push(`      <feFlood flood-color="${og.color}" flood-opacity="${round2(og.opacity)}" result="og_color" />`);
        lines.push(`      <feComposite in="og_color" in2="og_blur" operator="in" result="og_glow" />`);
        lines.push(`      <feMerge><feMergeNode in="og_glow" /><feMergeNode in="SourceGraphic" /></feMerge>`);
      }
      if (o.effects?.innerGlow?.enabled) {
        const ig = o.effects.innerGlow;
        lines.push(`      <feFlood flood-color="${ig.color}" flood-opacity="${round2(ig.opacity)}" result="ig_color" />`);
        lines.push(`      <feComposite in="ig_color" in2="SourceAlpha" operator="out" result="ig_inv" />`);
        lines.push(`      <feGaussianBlur in="ig_inv" stdDeviation="${round2(ig.blur)}" result="ig_blur" />`);
        lines.push(`      <feComposite in="ig_blur" in2="SourceAlpha" operator="in" result="ig_clipped" />`);
        lines.push(`      <feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="ig_clipped" /></feMerge>`);
      }
      lines.push(`    </filter>`);
    }
    for (const mask of clipMasks) {
      const geom = objectGeometryOnlySvg(mask);
      if (geom) {
        lines.push(`    <clipPath id="clip_${mask.clipGroupId}">${geom}</clipPath>`);
      }
    }
    for (const scObj of selfClipObjs) {
      const baseGeom = hasGeometryDistortionEffects(scObj)
        ? applyLiveGeometryEffects(scObj)
        : scObj;
      const geom = objectGeometryOnlySvg({ ...baseGeom, rotation: 0 });
      if (geom) {
        lines.push(`    <clipPath id="selfclip_${scObj.id}">${geom}</clipPath>`);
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

  if (!options?.transparentBg && background && background !== 'transparent') {
    lines.push(
      `  <rect x="${round2(abX - bleedPx)}" y="${round2(abY - bleedPx)}" width="${round2(width + bleedPx * 2)}" height="${round2(height + bleedPx * 2)}" fill="${background}" />`
    );
  }

  for (const layer of doc.layers) {
    if (!isLayerEffectivelyVisible(doc.layers, layer.id)) continue;
    const layerObjs = doc.objects.filter((o) => o.layerId === layer.id);
    if (layerObjs.length === 0) continue;
    lines.push(`  <g id="${escapeXml(layer.name)}">`);
    for (const obj of layerObjs) {
      const el = objectToSvgElement(obj, allSymbols, allPatterns, threadLayout);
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

// ============================================================================
// PDF 1.4 / PDF/X-1a / Adobe Illustrator Exporter Engine
// ============================================================================

interface PdfExtraObj {
  num: number;
  head: string;
  binary?: Uint8Array;
  tail?: string;
}

class PdfResourceCollector {
  private nextObjNum = 10; // 1=Catalog, 2=Pages, 3..8=Fonts, 9=/GSop
  readonly extraObjs: PdfExtraObj[] = [];
  readonly extGStates = new Map<string, { name: string; objNum: number }>();
  readonly shadings: Array<{ name: string; objNum: number }> = [];
  readonly images = new Map<string, { name: string; objNum: number }>();

  allocAscii(body: string): number {
    const num = this.nextObjNum++;
    this.extraObjs.push({ num, head: `${num} 0 obj\n${body}\nendobj\n` });
    return num;
  }

  allocBinaryStream(dictHead: string, bytes: Uint8Array): number {
    const num = this.nextObjNum++;
    this.extraObjs.push({
      num,
      head: `${num} 0 obj\n${dictHead}\nstream\n`,
      binary: bytes,
      tail: `\nendstream\nendobj\n`,
    });
    return num;
  }

  registerExtGState(opacity: number, blendMode?: BlendMode): string {
    const op = round2(Math.min(1, Math.max(0, opacity)));
    const bmPdf =
      blendMode === 'multiply'
        ? '/Multiply'
        : blendMode === 'screen'
        ? '/Screen'
        : blendMode === 'overlay'
        ? '/Overlay'
        : blendMode === 'darken'
        ? '/Darken'
        : blendMode === 'lighten'
        ? '/Lighten'
        : '/Normal';
    const key = `${op}_${bmPdf}`;
    const existing = this.extGStates.get(key);
    if (existing) return existing.name;
    const name = `GS${this.extGStates.size + 1}`;
    const bmClause = bmPdf !== '/Normal' ? ` /BM ${bmPdf}` : '';
    const objNum = this.allocAscii(`<< /Type /ExtGState /ca ${op} /CA ${op}${bmClause} >>`);
    this.extGStates.set(key, { name, objNum });
    return name;
  }

  private buildStopsFunction(grad: GradientFill): number {
    const sorted = [...grad.stops]
      .sort((a, b) => a.offset - b.offset)
      .map((s) => ({
        t: Math.min(1, Math.max(0, s.offset / 100)),
        rgb: hexToRgb01(s.color),
      }));
    if (sorted.length === 0) {
      return this.allocAscii(`<< /FunctionType 2 /Domain [0 1] /C0 [0 0 0] /C1 [1 1 1] /N 1 >>`);
    }
    if (sorted.length === 1) {
      const [r, g, b] = sorted[0].rgb.map(round2);
      return this.allocAscii(`<< /FunctionType 2 /Domain [0 1] /C0 [${r} ${g} ${b}] /C1 [${r} ${g} ${b}] /N 1 >>`);
    }
    if (sorted.length === 2) {
      const c0 = sorted[0].rgb.map(round2).join(' ');
      const c1 = sorted[1].rgb.map(round2).join(' ');
      return this.allocAscii(`<< /FunctionType 2 /Domain [0 1] /C0 [${c0}] /C1 [${c1}] /N 1 >>`);
    }

    // Ensure normalized coverage [0..1] for PDF FunctionType 3 stitching
    const fnNums: number[] = [];
    const bounds: number[] = [];
    const encode: number[] = [];
    for (let i = 0; i < sorted.length - 1; i++) {
      const c0 = sorted[i].rgb.map(round2).join(' ');
      const c1 = sorted[i + 1].rgb.map(round2).join(' ');
      const segNum = this.allocAscii(`<< /FunctionType 2 /Domain [0 1] /C0 [${c0}] /C1 [${c1}] /N 1 >>`);
      fnNums.push(segNum);
      if (i > 0) {
        const prevB = bounds[bounds.length - 1] ?? 0;
        const bVal = Math.max(prevB + 0.001, Math.min(0.999, round2(sorted[i].t)));
        bounds.push(bVal);
      }
      encode.push(0, 1);
    }
    return this.allocAscii(
      `<< /FunctionType 3 /Domain [0 1] /Functions [${fnNums.map((n) => `${n} 0 R`).join(' ')}] /Bounds [${bounds.join(' ')}] /Encode [${encode.join(' ')}] >>`
    );
  }

  registerShading(
    grad: GradientFill,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    cx: number,
    cy: number,
    r: number
  ): string {
    const fnNum = this.buildStopsFunction(grad);
    const name = `Sh${this.shadings.length + 1}`;
    const dict =
      grad.type === 'radial'
        ? `<< /ShadingType 3 /ColorSpace /DeviceRGB /Coords [${round2(cx)} ${round2(cy)} 0 ${round2(cx)} ${round2(cy)} ${Math.max(1, round2(r))}] /Function ${fnNum} 0 R /Extend [true true] >>`
        : `<< /ShadingType 2 /ColorSpace /DeviceRGB /Coords [${round2(x1)} ${round2(y1)} ${round2(x2)} ${round2(y2)}] /Function ${fnNum} 0 R /Extend [true true] >>`;
    const objNum = this.allocAscii(dict);
    this.shadings.push({ name, objNum });
    return name;
  }

  registerImage(img: VectorImage): string | null {
    if (!img.href || !img.href.startsWith('data:image/')) return null;
    const cached = this.images.get(img.href);
    if (cached) return cached.name;

    const decoded = decodeImageDataUrl(img.href);
    if (!decoded) return null;

    if (decoded.mime === 'jpeg') {
      const info = parseJpegInfo(decoded.bytes);
      const w = info?.width ?? Math.max(1, img.naturalWidth || Math.round(img.width));
      const h = info?.height ?? Math.max(1, img.naturalHeight || Math.round(img.height));
      const comps = info?.components ?? 3;
      const colorSpaceClause =
        comps === 1
          ? '/ColorSpace /DeviceGray'
          : comps === 4
          ? '/ColorSpace /DeviceCMYK /Decode [1 0 1 0 1 0 1 0]'
          : '/ColorSpace /DeviceRGB';
      const objNum = this.allocBinaryStream(
        `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} ${colorSpaceClause} /BitsPerComponent 8 /Filter /DCTDecode /Length ${decoded.bytes.length} >>`,
        decoded.bytes
      );
      const name = `Im${this.images.size + 1}`;
      this.images.set(img.href, { name, objNum });
      return name;
    }

    if (decoded.mime === 'png') {
      const parsedPng = decodePngToRgbAndAlpha(decoded.bytes);
      if (!parsedPng) return null;
      const rgbCompressed = zlibSync(parsedPng.rgb);
      let sMaskClause = '';
      if (parsedPng.alpha) {
        const alphaCompressed = zlibSync(parsedPng.alpha);
        const sMaskObjNum = this.allocBinaryStream(
          `<< /Type /XObject /Subtype /Image /Width ${parsedPng.width} /Height ${parsedPng.height} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${alphaCompressed.length} >>`,
          alphaCompressed
        );
        sMaskClause = ` /SMask ${sMaskObjNum} 0 R`;
      }
      const objNum = this.allocBinaryStream(
        `<< /Type /XObject /Subtype /Image /Width ${parsedPng.width} /Height ${parsedPng.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode${sMaskClause} /Length ${rgbCompressed.length} >>`,
        rgbCompressed
      );
      const name = `Im${this.images.size + 1}`;
      this.images.set(img.href, { name, objNum });
      return name;
    }

    return null;
  }
}

function decodeBase64ToBytes(b64: string): Uint8Array | null {
  try {
    const clean = b64.replace(/\s+/g, '');
    const binStr = atob(clean);
    const out = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) out[i] = binStr.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function decodeImageDataUrl(href: string): { mime: 'png' | 'jpeg'; bytes: Uint8Array } | null {
  const m = href.match(/^data:image\/[^;]+(?:;[^;,=]+=[^;,]+)*;base64,([\s\S]+)$/i);
  if (!m) return null;
  const bytes = decodeBase64ToBytes(m[1]);
  if (!bytes || bytes.length < 8) return null;
  // Sniff actual magic bytes instead of trusting data URL header (e.g. PNG served with image/jpeg Content-Type)
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { mime: 'png', bytes };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: 'jpeg', bytes };
  }
  return null;
}

function parseJpegInfo(
  bytes: Uint8Array
): { width: number; height: number; components: number; isProgressive: boolean; marker: number } | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let i = 2;
  while (i + 3 < bytes.length) {
    if (bytes[i] !== 0xff) {
      i++;
      continue;
    }
    while (i < bytes.length && bytes[i] === 0xff) i++;
    if (i >= bytes.length) break;
    const marker = bytes[i];
    i++;
    if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd8) || marker === 0x01) {
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) break;
    if (i + 1 >= bytes.length) break;
    const len = (bytes[i] << 8) | bytes[i + 1];
    if (len < 2 || i + len > bytes.length) break;
    if (
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf)
    ) {
      if (i + 7 >= bytes.length) break;
      const h = (bytes[i + 3] << 8) | bytes[i + 4];
      const w = (bytes[i + 5] << 8) | bytes[i + 6];
      const components = bytes[i + 7] || 3;
      if (w > 0 && h > 0) {
        return {
          width: w,
          height: h,
          components,
          isProgressive: marker === 0xc2 || marker === 0xca,
          marker,
        };
      }
    }
    i += len;
  }
  return null;
}

/**
 * Checks whether raw JPEG bytes are strictly baseline sequential DCT (SOF0 = 0xC0)
 * with 1 (Grayscale) or 3 (RGB/YCbCr) components so Adobe Illustrator's /DCTDecode
 * parser decodes every image reliably without aborting page content streams.
 */
export function isBaselinePdfSafeJpeg(bytes: Uint8Array): boolean {
  const info = parseJpegInfo(bytes);
  if (!info) return false;
  return info.marker === 0xc0 && (info.components === 1 || info.components === 3);
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function decodePngToRgbAndAlpha(
  bytes: Uint8Array
): { width: number; height: number; rgb: Uint8Array; alpha: Uint8Array | null } | null {
  // Check 8-byte PNG signature
  if (
    bytes.length < 33 ||
    bytes[0] !== 137 ||
    bytes[1] !== 80 ||
    bytes[2] !== 78 ||
    bytes[3] !== 71
  ) {
    return null;
  }
  let width = 0;
  let height = 0;
  let bitDepth = 8;
  let colorType = 2;
  let interlace = 0;
  let plte: Uint8Array | null = null;
  let trns: Uint8Array | null = null;
  const idatChunks: Uint8Array[] = [];

  let pos = 8;
  while (pos + 12 <= bytes.length) {
    const len =
      ((bytes[pos] << 24) | (bytes[pos + 1] << 16) | (bytes[pos + 2] << 8) | bytes[pos + 3]) >>> 0;
    const type = String.fromCharCode(bytes[pos + 4], bytes[pos + 5], bytes[pos + 6], bytes[pos + 7]);
    const dataStart = pos + 8;
    const dataEnd = dataStart + len;
    if (dataEnd > bytes.length) break;
    const chunk = bytes.subarray(dataStart, dataEnd);

    if (type === 'IHDR' && chunk.length >= 13) {
      width = ((chunk[0] << 24) | (chunk[1] << 16) | (chunk[2] << 8) | chunk[3]) >>> 0;
      height = ((chunk[4] << 24) | (chunk[5] << 16) | (chunk[6] << 8) | chunk[7]) >>> 0;
      bitDepth = chunk[8];
      colorType = chunk[9];
      interlace = chunk[12];
    } else if (type === 'PLTE') {
      plte = chunk;
    } else if (type === 'tRNS') {
      trns = chunk;
    } else if (type === 'IDAT') {
      idatChunks.push(chunk);
    } else if (type === 'IEND') {
      break;
    }
    pos = dataEnd + 4;
  }

  if (width === 0 || height === 0 || interlace !== 0 || bitDepth !== 8 || idatChunks.length === 0) {
    return null;
  }

  const totalIdat = idatChunks.reduce((acc, c) => acc + c.length, 0);
  const idatAll = new Uint8Array(totalIdat);
  let off = 0;
  for (const c of idatChunks) {
    idatAll.set(c, off);
    off += c.length;
  }

  let raw: Uint8Array;
  try {
    raw = unzlibSync(idatAll);
  } catch {
    return null;
  }

  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 4 ? 2 : 1;
  const stride = width * bpp;
  if (raw.length < height * (stride + 1)) return null;

  const pixels = new Uint8Array(width * height * bpp);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    const filter = raw[rowStart];
    const dstRow = y * stride;
    const prevRow = (y - 1) * stride;
    for (let x = 0; x < stride; x++) {
      const val = raw[rowStart + 1 + x];
      const a = x >= bpp ? pixels[dstRow + x - bpp] : 0;
      const b = y > 0 ? pixels[prevRow + x] : 0;
      const c = y > 0 && x >= bpp ? pixels[prevRow + x - bpp] : 0;
      let recon = val;
      if (filter === 1) recon = (val + a) & 0xff;
      else if (filter === 2) recon = (val + b) & 0xff;
      else if (filter === 3) recon = (val + Math.floor((a + b) / 2)) & 0xff;
      else if (filter === 4) recon = (val + paethPredictor(a, b, c)) & 0xff;
      pixels[dstRow + x] = recon;
    }
  }

  const pxCount = width * height;
  const rgb = new Uint8Array(pxCount * 3);
  const alpha = new Uint8Array(pxCount);
  let hasTransparency = false;

  for (let i = 0; i < pxCount; i++) {
    if (colorType === 6) {
      rgb[i * 3] = pixels[i * 4];
      rgb[i * 3 + 1] = pixels[i * 4 + 1];
      rgb[i * 3 + 2] = pixels[i * 4 + 2];
      const al = pixels[i * 4 + 3];
      alpha[i] = al;
      if (al < 255) hasTransparency = true;
    } else if (colorType === 2) {
      rgb[i * 3] = pixels[i * 3];
      rgb[i * 3 + 1] = pixels[i * 3 + 1];
      rgb[i * 3 + 2] = pixels[i * 3 + 2];
      alpha[i] = 255;
    } else if (colorType === 4) {
      const g = pixels[i * 2];
      rgb[i * 3] = g;
      rgb[i * 3 + 1] = g;
      rgb[i * 3 + 2] = g;
      const al = pixels[i * 2 + 1];
      alpha[i] = al;
      if (al < 255) hasTransparency = true;
    } else if (colorType === 3 && plte) {
      const idx = pixels[i];
      const pOff = idx * 3;
      rgb[i * 3] = pOff < plte.length ? plte[pOff] : 0;
      rgb[i * 3 + 1] = pOff + 1 < plte.length ? plte[pOff + 1] : 0;
      rgb[i * 3 + 2] = pOff + 2 < plte.length ? plte[pOff + 2] : 0;
      const al = trns && idx < trns.length ? trns[idx] : 255;
      alpha[i] = al;
      if (al < 255) hasTransparency = true;
    } else {
      const g = pixels[i];
      rgb[i * 3] = g;
      rgb[i * 3 + 1] = g;
      rgb[i * 3 + 2] = g;
      alpha[i] = 255;
    }
  }

  return { width, height, rgb, alpha: hasTransparency ? alpha : null };
}

function selectPdfFontKey(fontFamily?: string, fontWeight?: string, fontStyle?: string): string {
  const fam = (fontFamily || '').toLowerCase();
  const isMono = fam.includes('mono') || fam.includes('courier') || fam.includes('code');
  const isSerif =
    !isMono &&
    (fam.includes('serif') || fam.includes('times') || fam.includes('georgia') || fam.includes('playfair'));
  if (isMono) return '/F6';
  if (isSerif) return '/F5';
  const weightNum = Number(fontWeight);
  const isBold = fontWeight === 'bold' || (!Number.isNaN(weightNum) && weightNum >= 600);
  const isItalic = fontStyle === 'italic';
  if (isBold && isItalic) return '/F4';
  if (isBold) return '/F2';
  if (isItalic) return '/F3';
  return '/F1';
}

function isWhiteOrTransparentBg(bg?: string): boolean {
  if (!bg) return true;
  const norm = bg.trim().toLowerCase();
  return norm === 'transparent' || norm === '#fff' || norm === '#ffffff' || norm === 'white';
}

function getExportObjectBounds(obj: VectorObject): { x: number; y: number; width: number; height: number } {
  const b = getObjectBounds(obj);
  if (!obj.rotation) return b;
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  const rad = (obj.rotation * Math.PI) / 180;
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
    if (rx < minX) minX = rx;
    if (ry < minY) minY = ry;
    if (rx > maxX) maxX = rx;
    if (ry > maxY) maxY = ry;
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

function objectIntersectsPageBounds(
  objBounds: { x: number; y: number; width: number; height: number },
  px: number,
  py: number,
  pw: number,
  ph: number
): boolean {
  return (
    objBounds.x + objBounds.width >= px &&
    objBounds.x <= px + pw &&
    objBounds.y + objBounds.height >= py &&
    objBounds.y <= py + ph
  );
}

function rotateAnchorPoints(
  pts: Array<{ x: number; y: number; handleIn?: { dx: number; dy: number }; handleOut?: { dx: number; dy: number } }>,
  cx: number,
  cy: number,
  angleDeg: number
) {
  if (!angleDeg) return pts;
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rotPt = (x: number, y: number) => {
    const dx = x - cx;
    const dy = y - cy;
    return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos };
  };
  const rotVec = (v?: { dx: number; dy: number }) =>
    v ? { dx: v.dx * cos - v.dy * sin, dy: v.dx * sin + v.dy * cos } : undefined;
  return pts.map((p) => {
    const np = rotPt(p.x, p.y);
    return {
      x: np.x,
      y: np.y,
      handleIn: rotVec(p.handleIn),
      handleOut: rotVec(p.handleOut),
    };
  });
}

function escapePdfLiteralString(str: string): string {
  const mapped = str
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2014/g, '--')
    .replace(/\u2013/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '\x95')
    .replace(/\u2122/g, '\x99');
  let out = '';
  for (let i = 0; i < mapped.length; i++) {
    const ch = mapped[i];
    const code = mapped.charCodeAt(i);
    if (ch === '\\') out += '\\\\';
    else if (ch === '(') out += '\\(';
    else if (ch === ')') out += '\\)';
    else if (code >= 0x20 && code <= 0x7e) out += ch;
    else if (code >= 0x80 && code <= 0xff) out += `\\${code.toString(8).padStart(3, '0')}`;
    else if (ch === '\n' || ch === '\r' || ch === '\t') out += ' ';
    else out += '?';
  }
  return out;
}

interface PdfPageStreamContext {
  includeAiProject: boolean;
  sourceArtboards: ArtboardItem[];
  filterToPageBounds: boolean;
  layerOcgMap: Map<string, { resName: string; objNum: number }>;
}

function buildPageStream(
  doc: VectorDocument,
  ab: ArtboardItem,
  markPad: number,
  bleedPx: number,
  includeMarks: boolean,
  collector: PdfResourceCollector,
  options?: PrintExportOptions,
  context?: PdfPageStreamContext
): string {
  const { width, height, background, x: abX, y: abY } = ab;
  const pageW = width + markPad * 2;
  const pageH = height + markPad * 2;
  const streamLines: string[] = [];

  const toPdfX = (x: number) => round2(x - abX + markPad);
  const toPdfY = (y: number) => round2(pageH - (y - abY + markPad));

  if (context?.includeAiProject) {
    // In .ai files, default #FFFFFF artboard backgrounds should NOT emit solid white blocker rects
    if (!options?.transparentBg) {
      for (const srcAb of context.sourceArtboards) {
        if (!isWhiteOrTransparentBg(srcAb.background)) {
          const [bgr, bgg, bgb] = hexToRgb01(srcAb.background);
          streamLines.push(`${round2(bgr)} ${round2(bgg)} ${round2(bgb)} rg`);
          streamLines.push(
            `${toPdfX(srcAb.x - bleedPx)} ${toPdfY(srcAb.y + srcAb.height + bleedPx)} ${round2(srcAb.width + bleedPx * 2)} ${round2(srcAb.height + bleedPx * 2)} re f`
          );
        }
      }
    }
  } else if (!options?.transparentBg && background !== 'transparent') {
    const [bgr, bgg, bgb] = hexToRgb01(background || '#FFFFFF');
    streamLines.push(`${round2(bgr)} ${round2(bgg)} ${round2(bgb)} rg`);
    streamLines.push(
      `${round2(markPad - bleedPx)} ${round2(markPad - bleedPx)} ${round2(width + bleedPx * 2)} ${round2(height + bleedPx * 2)} re f`
    );
  }

  const drawSubpath = (
    pts: { x: number; y: number; handleIn?: { dx: number; dy: number }; handleOut?: { dx: number; dy: number } }[],
    closed: boolean
  ) => {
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
  const threadLayout = computeThreadedTextLayout(doc.objects);

  const emitPdfShape = (obj: VectorObject) => {
    if (obj.effects?.repeater?.enabled) {
      for (const inst of generateRepeaterInstances(obj, obj.effects.repeater)) {
        streamLines.push('q');
        emitPdfShape(inst);
        streamLines.push('Q');
      }
      return;
    }
    if (obj.effects?.extrude3d?.enabled) {
      for (const face of generate3DExtrudePaths(obj, obj.effects.extrude3d)) {
        streamLines.push('q');
        emitPdfShape(face);
        streamLines.push('Q');
      }
      return;
    }
    if (hasGeometryDistortionEffects(obj)) {
      const livePath = applyLiveGeometryEffects(obj);
      const cleanEffects = obj.effects
        ? { ...obj.effects, liveOffsetPath: undefined, roughen: undefined, zigzag: undefined }
        : undefined;
      emitPdfShape({
        ...livePath,
        id: obj.id,
        fill: obj.fill,
        gradient: obj.gradient,
        freeformGradient: obj.freeformGradient,
        patternId: obj.patternId,
        stroke: obj.stroke,
        strokeGradient: obj.strokeGradient,
        strokeWidth: obj.strokeWidth,
        strokeDash: obj.strokeDash,
        strokeCap: obj.strokeCap,
        strokeJoin: obj.strokeJoin,
        strokeAlign: obj.strokeAlign,
        arrowStart: obj.arrowStart,
        arrowEnd: obj.arrowEnd,
        arrowScale: obj.arrowScale,
        appearance: obj.appearance,
        effects: cleanEffects,
      });
      return;
    }

    const effectiveFill = obj.gradient?.stops[0]?.color ?? obj.fill;
    if (effectiveFill) {
      const [r, g, b] = hexToRgb01(effectiveFill);
      streamLines.push(`${round2(r)} ${round2(g)} ${round2(b)} rg`);
    }
    const effectiveStroke = obj.strokeGradient?.stops[0]?.color ?? obj.stroke;
    if (effectiveStroke) {
      const [r, g, b] = hexToRgb01(effectiveStroke);
      streamLines.push(`${round2(r)} ${round2(g)} ${round2(b)} RG`);
      streamLines.push(`${round2(Math.max(0.25, obj.strokeWidth))} w`);
      const cap = obj.strokeCap === 'round' ? 1 : obj.strokeCap === 'square' ? 2 : 0;
      const join = obj.strokeJoin === 'round' ? 1 : obj.strokeJoin === 'bevel' ? 2 : 0;
      streamLines.push(`${cap} J ${join} j`);
      if (obj.strokeDash === 'dashed') {
        streamLines.push(
          `[${round2(Math.max(4, obj.strokeWidth * 3))} ${round2(Math.max(3, obj.strokeWidth * 2))}] 0 d`
        );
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
      if (!Number.isFinite(obj.width) || !Number.isFinite(obj.height) || obj.width <= 0.01 || obj.height <= 0.01) {
        return;
      }
      const isMissing = obj.embedMode === 'linked' && obj.linkStatus === 'missing';
      const imName = !isMissing ? collector.registerImage(obj) : null;
      if (imName) {
        const crop = obj.cropRect ?? { x: 0, y: 0, width: 1, height: 1 };
        const safeW = Math.max(0.05, crop.width);
        const safeH = Math.max(0.05, crop.height);
        const fullW = obj.width / safeW;
        const fullH = obj.height / safeH;
        const imgX = obj.x - crop.x * fullW;
        const imgY = obj.y - crop.y * fullH;
        streamLines.push('q');
        streamLines.push(
          `${toPdfX(obj.x)} ${toPdfY(obj.y + obj.height)} ${round2(obj.width)} ${round2(obj.height)} re W n`
        );
        streamLines.push(
          `${round2(fullW)} 0 0 ${round2(fullH)} ${toPdfX(imgX)} ${toPdfY(imgY + fullH)} cm`
        );
        streamLines.push(`/${imName} Do`);
        streamLines.push('Q');
      } else {
        streamLines.push(
          isMissing
            ? '0.99 0.94 0.94 rg 0.93 0.27 0.27 RG 1 w'
            : '0.93 0.95 0.98 rg 0.58 0.64 0.72 RG 0.8 w'
        );
        streamLines.push(
          `${toPdfX(obj.x)} ${toPdfY(obj.y + obj.height)} ${round2(obj.width)} ${round2(obj.height)} re B`
        );
      }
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
      if (options?.outlineTextInPdf) {
        const outlinePaths = convertTextToOutlines(obj, doc.objects);
        for (const op of outlinePaths) {
          emitPdfShape({
            ...op,
            fill: effectiveFill ?? op.fill,
            stroke: obj.stroke,
            strokeWidth: obj.strokeWidth,
            gradient: obj.gradient,
          });
        }
        return;
      }

      const fontKey = selectPdfFontKey(obj.fontFamily, obj.fontWeight, obj.fontStyle);
      const escPdf = escapePdfLiteralString;
      if (obj.typeMode === 'onPath' && obj.pathPoints && obj.pathPoints.length >= 2) {
        const { glyphs } = computePathTextGlyphPlacements(obj);
        for (const gp of glyphs) {
          const rad = (-gp.angleDeg * Math.PI) / 180;
          const cos = round2(Math.cos(rad));
          const sin = round2(Math.sin(rad));
          streamLines.push('BT');
          streamLines.push(`${fontKey} ${round2(obj.fontSize * gp.scaleFactor)} Tf`);
          streamLines.push(`${cos} ${sin} ${round2(-sin)} ${cos} ${toPdfX(gp.x)} ${toPdfY(gp.y)} Tm`);
          streamLines.push(`(${escPdf(gp.char)}) Tj`);
          streamLines.push('ET');
        }
      } else if (obj.verticalText) {
        const displayStr = applyOpenTypeCase(obj.text, obj.openTypeCase).replace(/\n/g, ' ');
        const stepY = obj.fontSize * (obj.lineHeight ?? 1.2);
        Array.from(displayStr).forEach((ch, idx) => {
          streamLines.push('BT');
          streamLines.push(`${fontKey} ${round2(obj.fontSize)} Tf`);
          streamLines.push(
            `1 0 0 1 ${toPdfX(obj.x)} ${toPdfY(obj.y + idx * stepY - (obj.baselineShift ?? 0))} Tm`
          );
          streamLines.push(`(${escPdf(ch)}) Tj`);
          streamLines.push('ET');
        });
      } else if (obj.typeMode === 'area') {
        const boxW = Math.max(40, obj.boxWidth ?? 260);
        const effectiveText = threadLayout.get(obj.id)?.displayText ?? obj.text;
        const { lines } = wrapAreaTextLines({ ...obj, text: effectiveText });
        for (const ln of lines) {
          const lx =
            obj.textAlign === 'center'
              ? obj.x + Math.max(0, (boxW - ln.lineWidth) / 2)
              : obj.textAlign === 'right'
              ? obj.x + Math.max(0, boxW - ln.lineWidth)
              : obj.x + ln.indentX;
          const ly = obj.y + obj.fontSize * 0.92 + ln.yOffset - (obj.baselineShift ?? 0);
          streamLines.push('BT');
          streamLines.push(`${fontKey} ${round2(obj.fontSize)} Tf`);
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
          streamLines.push(`${fontKey} ${round2(obj.fontSize)} Tf`);
          streamLines.push(
            `1 0 0 1 ${toPdfX(obj.x)} ${toPdfY(obj.y + idx * lh - (obj.baselineShift ?? 0))} Tm`
          );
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
        const useEvenOdd =
          pathObj.fillRule === 'evenodd' ||
          (pathObj.fillRule !== 'nonzero' && Boolean(pathObj.holes && pathObj.holes.length > 0));
        const appearance = getEffectiveAppearance(obj);

        if (hasAdvancedAppearance(obj)) {
          const visibleStrokes = appearance.strokes.filter(
            (s) => s.visible && (s.stroke || s.strokeGradient) && s.strokeWidth > 0
          );
          const visibleFills = appearance.fills.filter(
            (f) => f.visible && (f.fill || f.gradient || f.freeformGradient?.enabled)
          );

          const drawPdfStrokeLayer = (st: (typeof visibleStrokes)[number]) => {
            const sCol = st.strokeGradient?.stops[0]?.color ?? st.stroke ?? '#111827';
            const [sr, sg, sb] = hexToRgb01(sCol);
            const { strokeWidthEffective, useClip } = buildStrokeAlignPaths(
              obj,
              st.strokeWidth,
              st.strokeAlign ?? 'center'
            );
            streamLines.push('q');
            if (useClip) {
              drawSubpath(pathObj.points, pathObj.closed);
              streamLines.push(useEvenOdd ? 'W* n' : 'W n');
            }
            streamLines.push(`${round2(sr)} ${round2(sg)} ${round2(sb)} RG`);
            streamLines.push(`${round2(Math.max(0.25, strokeWidthEffective))} w`);
            drawSubpath(pathObj.points, pathObj.closed);
            if (pathObj.holes) {
              for (const hole of pathObj.holes) drawSubpath(hole, true);
            }
            streamLines.push('S');
            streamLines.push('Q');
          };

          for (const st of visibleStrokes) {
            if (st.strokeAlign === 'outside') drawPdfStrokeLayer(st);
          }

          for (const fl of visibleFills) {
            if (fl.freeformGradient?.enabled && pathObj.points.length >= 3) {
              streamLines.push('q');
              drawSubpath(pathObj.points, pathObj.closed);
              streamLines.push(useEvenOdd ? 'W* n' : 'W n');
              for (const patch of generateFreeformGradientPatches(obj, fl.freeformGradient, 6)) {
                const [pr, pg, pb] = hexToRgb01(patch.fill);
                streamLines.push(`${round2(pr)} ${round2(pg)} ${round2(pb)} rg`);
                drawSubpath(patch.points, true);
                streamLines.push('f');
              }
              streamLines.push('Q');
            } else {
              const fc = fl.gradient?.stops[0]?.color ?? fl.fill;
              if (fc) {
                const [fr, fg, fb] = hexToRgb01(fc);
                streamLines.push(`${round2(fr)} ${round2(fg)} ${round2(fb)} rg`);
                drawSubpath(pathObj.points, pathObj.closed);
                if (pathObj.holes) {
                  for (const hole of pathObj.holes) drawSubpath(hole, true);
                }
                streamLines.push(useEvenOdd ? 'f*' : 'f');
              }
            }
          }

          for (const st of visibleStrokes) {
            if (st.strokeAlign !== 'outside') drawPdfStrokeLayer(st);
            const arrows = computeObjectArrowheads(
              obj,
              st.strokeWidth,
              st.arrowStart ?? 'none',
              st.arrowEnd ?? 'none',
              st.arrowScale ?? 1
            );
            const aCol = st.stroke ?? '#111827';
            const [ar, ag, ab] = hexToRgb01(aCol);
            for (const arr of arrows) {
              streamLines.push(`${round2(ar)} ${round2(ag)} ${round2(ab)} rg ${round2(ar)} ${round2(ag)} ${round2(ab)} RG ${round2(Math.max(0.5, st.strokeWidth))} w`);
              drawSubpath(arr.points, arr.closed);
              streamLines.push(arr.filled ? 'f' : 'S');
            }
          }
          return;
        }

        const hasStroke = Boolean(effectiveStroke) && obj.strokeWidth > 0;

        if (obj.gradient && obj.gradient.stops.length > 0) {
          const b = getObjectBounds(obj);
          const cx = b.x + b.width / 2;
          const cy = b.y + b.height / 2;
          const rad = ((obj.gradient.angle - 90) * Math.PI) / 180;
          const x1 = cx - Math.cos(rad) * (b.width / 2);
          const y1 = cy - Math.sin(rad) * (b.height / 2);
          const x2 = cx + Math.cos(rad) * (b.width / 2);
          const y2 = cy + Math.sin(rad) * (b.height / 2);
          const shName = collector.registerShading(
            obj.gradient,
            toPdfX(x1),
            toPdfY(y1),
            toPdfX(x2),
            toPdfY(y2),
            toPdfX(cx),
            toPdfY(cy),
            Math.max(b.width, b.height) / 2
          );

          streamLines.push('q');
          drawSubpath(pathObj.points, pathObj.closed);
          if (pathObj.holes) {
            for (const hole of pathObj.holes) drawSubpath(hole, true);
          }
          streamLines.push(useEvenOdd ? 'W* n' : 'W n');
          streamLines.push(`/${shName} sh`);
          streamLines.push('Q');

          if (hasStroke) {
            drawSubpath(pathObj.points, pathObj.closed);
            if (pathObj.holes) {
              for (const hole of pathObj.holes) drawSubpath(hole, true);
            }
            streamLines.push('S');
          }
        } else {
          drawSubpath(pathObj.points, pathObj.closed);
          if (pathObj.holes) {
            for (const hole of pathObj.holes) {
              drawSubpath(hole, true);
            }
          }
          const hasFill = Boolean(effectiveFill);
          if (hasFill && hasStroke) streamLines.push(useEvenOdd ? 'B*' : 'B');
          else if (hasFill) streamLines.push(useEvenOdd ? 'f*' : 'f');
          else if (hasStroke) streamLines.push('S');
          else streamLines.push('n');
        }
      }
    }
  };

  const clipMaskMap = new Map<string, VectorObject>();
  for (const o of doc.objects) {
    if (o.visible && o.isClipMask && o.clipGroupId) {
      clipMaskMap.set(o.clipGroupId, o);
    }
  }

  const emitLayerBatch = (batchName: string, layerObjs: VectorObject[], ocgEntry?: { resName: string; objNum: number }) => {
    if (layerObjs.length === 0) return;
    streamLines.push(`%Layer: ${batchName.replace(/[\r\n]/g, ' ')}`);
    if (ocgEntry) {
      streamLines.push(`/OC /${ocgEntry.resName} BDC`);
    }

    for (const obj of layerObjs) {
      streamLines.push('q');
      if (obj.clipGroupId && !obj.isClipMask) {
        const mask = clipMaskMap.get(obj.clipGroupId);
        if (mask) {
          const maskPath = convertObjectToPath(mask);
          if (maskPath.points.length >= 2) {
            const mb = getObjectBounds(mask);
            const mcx = mb.x + mb.width / 2;
            const mcy = mb.y + mb.height / 2;
            const rotPts = rotateAnchorPoints(maskPath.points, mcx, mcy, mask.rotation || 0);
            drawSubpath(rotPts, maskPath.closed);
            if (maskPath.holes) {
              for (const hole of maskPath.holes) {
                drawSubpath(rotateAnchorPoints(hole, mcx, mcy, mask.rotation || 0), true);
              }
            }
            const maskEvenOdd =
              maskPath.fillRule === 'evenodd' || Boolean(maskPath.holes && maskPath.holes.length > 0);
            streamLines.push(maskEvenOdd ? 'W* n' : 'W n');
          }
        }
      }
      if (obj.overprintFill || obj.overprintStroke) {
        streamLines.push('/GSop gs');
      }
      if (obj.opacity < 0.999 || (obj.blendMode && obj.blendMode !== 'normal')) {
        const gsName = collector.registerExtGState(obj.opacity, obj.blendMode);
        streamLines.push(`/${gsName} gs`);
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

    if (ocgEntry) {
      streamLines.push('EMC');
    }
  };

  const knownLayerIds = new Set(doc.layers.map((l) => l.id));
  const shouldIncludeObjectOnPage = (o: VectorObject) => {
    if (!o.visible || (o.isClipMask && !o.preserveMaskAppearance)) {
      return false;
    }
    if (context?.filterToPageBounds) {
      return objectIntersectsPageBounds(
        getExportObjectBounds(o),
        abX - bleedPx - 2,
        abY - bleedPx - 2,
        width + bleedPx * 2 + 4,
        height + bleedPx * 2 + 4
      );
    }
    return true;
  };

  for (const layer of doc.layers) {
    if (!isLayerEffectivelyVisible(doc.layers, layer.id)) continue;
    const layerObjs = doc.objects.filter((o) => o.layerId === layer.id && shouldIncludeObjectOnPage(o));
    emitLayerBatch(layer.name, layerObjs, context?.layerOcgMap.get(layer.id));
  }

  // Emit any visible objects whose layerId is not present in doc.layers (matches canvas behavior)
  const orphanObjs = doc.objects.filter((o) => !knownLayerIds.has(o.layerId) && shouldIncludeObjectOnPage(o));
  if (orphanObjs.length > 0) {
    emitLayerBatch('Unassigned Objects', orphanObjs, context?.layerOcgMap.get('__orphan__'));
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
      streamLines.push(
        `${toPdfX(c.x + c.sx * offset)} ${toPdfY(c.y)} m ${toPdfX(c.x + c.sx * (offset + markLen))} ${toPdfY(c.y)} l S`
      );
      streamLines.push(
        `${toPdfX(c.x)} ${toPdfY(c.y + c.sy * offset)} m ${toPdfX(c.x)} ${toPdfY(c.y + c.sy * (offset + markLen))} l S`
      );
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
  const sourcePages: ArtboardItem[] =
    doc.artboards && doc.artboards.length > 0
      ? doc.artboards
      : [{ id: 'ab_1', x: 0, y: 0, ...doc.artboard }];

  const visibleObjects = doc.objects.filter(
    (o) =>
      o.visible &&
      isLayerEffectivelyVisible(doc.layers, o.layerId) &&
      !(o.isClipMask && !o.preserveMaskAppearance)
  );

  // For .ai exports, build ONE unified canvas page enclosing all artboards AND all visible objects
  // so Adobe Illustrator opens everything directly without a multi-page "PDF Import Options (1 of N)" cutoff.
  let pages: ArtboardItem[] = sourcePages;
  if (includeAiProject) {
    let minX = Math.min(...sourcePages.map((p) => p.x));
    let minY = Math.min(...sourcePages.map((p) => p.y));
    let maxX = Math.max(...sourcePages.map((p) => p.x + p.width));
    let maxY = Math.max(...sourcePages.map((p) => p.y + p.height));

    const pad = 16;
    let expandedMinX = false;
    let expandedMinY = false;
    let expandedMaxX = false;
    let expandedMaxY = false;
    for (const obj of visibleObjects) {
      const ob = getExportObjectBounds(obj);
      if (
        !Number.isFinite(ob.x) ||
        !Number.isFinite(ob.y) ||
        !Number.isFinite(ob.width) ||
        !Number.isFinite(ob.height)
      ) {
        continue;
      }
      if (ob.x < minX) {
        minX = ob.x;
        expandedMinX = true;
      }
      if (ob.y < minY) {
        minY = ob.y;
        expandedMinY = true;
      }
      if (ob.x + ob.width > maxX) {
        maxX = ob.x + ob.width;
        expandedMaxX = true;
      }
      if (ob.y + ob.height > maxY) {
        maxY = ob.y + ob.height;
        expandedMaxY = true;
      }
    }
    if (expandedMinX) minX -= pad;
    if (expandedMinY) minY -= pad;
    if (expandedMaxX) maxX += pad;
    if (expandedMaxY) maxY += pad;

    pages = [
      {
        id: 'ab_unified',
        name: doc.title || 'Canvas',
        x: round2(minX),
        y: round2(minY),
        width: Math.max(10, round2(maxX - minX)),
        height: Math.max(10, round2(maxY - minY)),
        background: sourcePages.length === 1 ? sourcePages[0].background : 'transparent',
      },
    ];
  }

  const ps = getPrintSettings(doc);
  const includeMarks = Boolean(options?.includePrintMarks);
  const bleedPx = includeMarks || options?.includeBleed ? Math.max(0, ps.bleedPx) : 0;
  const markPad = includeMarks ? Math.max(26, bleedPx + 22) : bleedPx;
  const pdfxStandard = options?.pdfxStandard;
  const icc = getIccProfile(ps.iccProfileId, doc.customIccProfiles);

  const collector = new PdfResourceCollector();
  const encoder = new TextEncoder();

  // Allocate Optional Content Groups (/OCG) for layers so Adobe Illustrator shows separate layers
  const layerOcgMap = new Map<string, { resName: string; objNum: number }>();
  const layerOcgEntries: Array<{ resName: string; objNum: number }> = [];
  const knownLayerIdsForOcg = new Set(doc.layers.map((l) => l.id));
  for (const layer of doc.layers) {
    if (!isLayerEffectivelyVisible(doc.layers, layer.id)) continue;
    const hasObjs = visibleObjects.some((o) => o.layerId === layer.id);
    if (!hasObjs) continue;
    const resName = `OC${layerOcgEntries.length + 1}`;
    const objNum = collector.allocAscii(`<< /Type /OCG /Name (${escapePdfLiteralString(layer.name)}) >>`);
    const entry = { resName, objNum };
    layerOcgMap.set(layer.id, entry);
    layerOcgEntries.push(entry);
  }
  if (visibleObjects.some((o) => !knownLayerIdsForOcg.has(o.layerId))) {
    const resName = `OC${layerOcgEntries.length + 1}`;
    const objNum = collector.allocAscii(`<< /Type /OCG /Name (Unassigned Objects) >>`);
    const entry = { resName, objNum };
    layerOcgMap.set('__orphan__', entry);
    layerOcgEntries.push(entry);
  }

  const streamContext: PdfPageStreamContext = {
    includeAiProject,
    sourceArtboards: sourcePages,
    filterToPageBounds: !includeAiProject && pages.length > 1,
    layerOcgMap,
  };

  // Fixed numbers 1..9:
  // 1: Catalog, 2: Pages, 3: /F1 Helvetica, 4: /F2 Helvetica-Bold,
  // 5: /F3 Helvetica-Oblique, 6: /F4 Helvetica-BoldOblique,
  // 7: /F5 Times-Roman, 8: /F6 Courier, 9: /GSop Overprint ExtGState
  const rawPageStreams = pages.map((ab) => ({
    ab,
    stream: buildPageStream(doc, ab, markPad, bleedPx, includeMarks, collector, options, streamContext),
  }));

  const extGsDictEntries = [
    `/GSop 9 0 R`,
    ...[...collector.extGStates.values()].map((e) => `/${e.name} ${e.objNum} 0 R`),
  ].join(' ');
  const shadingDictClause =
    collector.shadings.length > 0
      ? ` /Shading << ${collector.shadings.map((s) => `/${s.name} ${s.objNum} 0 R`).join(' ')} >>`
      : '';
  const xObjectDictClause =
    collector.images.size > 0
      ? ` /XObject << ${[...collector.images.values()].map((im) => `/${im.name} ${im.objNum} 0 R`).join(' ')} >>`
      : '';
  const propertiesDictClause =
    layerOcgEntries.length > 0
      ? ` /Properties << ${layerOcgEntries.map((l) => `/${l.resName} ${l.objNum} 0 R`).join(' ')} >>`
      : '';

  const fontDict = `/Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R /F5 7 0 R /F6 8 0 R >>`;
  const pageObjNums: number[] = [];
  const pageEntries: PdfExtraObj[] = [];

  for (const { ab, stream } of rawPageStreams) {
    const streamBytes = encoder.encode(stream);
    const contentNum = collector.allocAscii(`<< /Length ${streamBytes.length} >>\nstream\n${stream}\nendstream`);
    const pageNum = collector.allocAscii(''); // reserve number first
    collector.extraObjs.pop(); // replace placeholder cleanly
    pageObjNums.push(pageNum);
    const mediaW = round2(ab.width + markPad * 2);
    const mediaH = round2(ab.height + markPad * 2);
    const trimBox = `[${round2(markPad)} ${round2(markPad)} ${round2(markPad + ab.width)} ${round2(markPad + ab.height)}]`;
    const bleedBox = `[${round2(markPad - bleedPx)} ${round2(markPad - bleedPx)} ${round2(markPad + ab.width + bleedPx)} ${round2(markPad + ab.height + bleedPx)}]`;
    pageEntries.push({
      num: pageNum,
      head: `${pageNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${mediaW} ${mediaH}] /TrimBox ${trimBox} /BleedBox ${bleedBox} /ArtBox ${trimBox} /Resources << /ProcSet [/PDF /Text /ImageB /ImageC /ImageI] ${fontDict} /ExtGState << ${extGsDictEntries} >>${shadingDictClause}${xObjectDictClause}${propertiesDictClause} >> /Contents ${contentNum} 0 R >>\nendobj\n`,
    });
  }

  const escInfoStr = escapePdfLiteralString;
  const infoObjNum = collector.allocAscii(
    pdfxStandard
      ? `<< /Title (${escInfoStr(doc.title)}) /Creator (NAYSOFT VECTA) /Producer (NAYSOFT VECTA PDF/X Engine) /GTS_PDFXVersion (${pdfxStandard}) /Trapped /False >>`
      : `<< /Title (${escInfoStr(doc.title)}) /Creator (NAYSOFT VECTA) /Producer (NAYSOFT VECTA Vector Engine) >>`
  );
  const outputIntentClause = pdfxStandard
    ? ` /OutputIntents [<< /Type /OutputIntent /S /GTS_PDFX /OutputConditionIdentifier (${escInfoStr(icc.name)}) /Info (${escInfoStr(icc.name)} - ${icc.colorSpace}) /RegistryName (http://www.color.org) >>]`
    : '';
  const ocPropertiesClause =
    layerOcgEntries.length > 0
      ? ` /OCProperties << /OCGs [${layerOcgEntries.map((l) => `${l.objNum} 0 R`).join(' ')}] /D << /Order [${layerOcgEntries.map((l) => `${l.objNum} 0 R`).join(' ')}] /ON [${layerOcgEntries.map((l) => `${l.objNum} 0 R`).join(' ')}] >> >>`
      : '';

  const fixedObjs: PdfExtraObj[] = [
    {
      num: 1,
      head: `1 0 obj\n<< /Type /Catalog /Pages 2 0 R${outputIntentClause}${ocPropertiesClause} >>\nendobj\n`,
    },
    {
      num: 2,
      head: `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pages.length} >>\nendobj\n`,
    },
    { num: 3, head: `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n` },
    { num: 4, head: `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n` },
    { num: 5, head: `5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>\nendobj\n` },
    { num: 6, head: `6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-BoldOblique /Encoding /WinAnsiEncoding >>\nendobj\n` },
    { num: 7, head: `7 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>\nendobj\n` },
    { num: 8, head: `8 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>\nendobj\n` },
    { num: 9, head: `9 0 obj\n<< /Type /ExtGState /OP true /op true /OPM 1 >>\nendobj\n` },
  ];

  const allObjs = [...fixedObjs, ...collector.extraObjs, ...pageEntries].sort((a, b) => a.num - b.num);
  const chunks: Uint8Array[] = [];
  let byteOffset = 0;

  const pushText = (txt: string) => {
    const b = encoder.encode(txt);
    chunks.push(b);
    byteOffset += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    byteOffset += b.length;
  };

  pushText(
    `%PDF-1.4\n%Adobe Illustrator Compatible Document (NAYSOFT VECTA${pdfxStandard ? ` ${pdfxStandard}` : ''})\n`
  );

  const offsets = new Map<number, number>();
  for (const obj of allObjs) {
    offsets.set(obj.num, byteOffset);
    pushText(obj.head);
    if (obj.binary) pushBytes(obj.binary);
    if (obj.tail) pushText(obj.tail);
  }

  // Emit lossless project comment BEFORE xref using chunked lines so Adobe Illustrator never hits
  // PDF single-line comment buffer limits on documents containing large embedded mockup images.
  if (includeAiProject) {
    const encodedProject = encodeURIComponent(JSON.stringify(doc));
    const CHUNK_LEN = 3900;
    if (encodedProject.length <= CHUNK_LEN) {
      pushText(`%VEKTORAI_JSON:${encodedProject}\n`);
    } else {
      pushText(`%VEKTORAI_JSON:${encodedProject.slice(0, CHUNK_LEN)}\n`);
      for (let off = CHUNK_LEN; off < encodedProject.length; off += CHUNK_LEN) {
        pushText(`%VEKTORAI_JSON_CONT:${encodedProject.slice(off, off + CHUNK_LEN)}\n`);
      }
    }
  }

  const maxObjNum = allObjs.length > 0 ? allObjs[allObjs.length - 1].num : 0;
  const xrefOffset = byteOffset;
  let xrefStr = `xref\n0 ${maxObjNum + 1}\n0000000000 65535 f \n`;
  for (let n = 1; n <= maxObjNum; n++) {
    const offVal = offsets.get(n) ?? 0;
    xrefStr += `${String(offVal).padStart(10, '0')} 00000 n \n`;
  }
  const infoTrailer = infoObjNum ? ` /Info ${infoObjNum} 0 R` : '';
  xrefStr += `trailer\n<< /Size ${maxObjNum + 1} /Root 1 0 R${infoTrailer} >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  pushText(xrefStr);

  const out = new Uint8Array(byteOffset);
  let cursor = 0;
  for (const ch of chunks) {
    out.set(ch, cursor);
    cursor += ch.length;
  }
  return out;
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
    if (!obj.visible || (obj.isClipMask && !obj.preserveMaskAppearance)) continue;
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
    if (!obj.visible || (layer && !layer.visible) || (obj.isClipMask && !obj.preserveMaskAppearance)) continue;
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
    '%%Creator: NAYSOFT VECTA',
    `%%Title: ${escapePsString(doc.title || 'NAYSOFT VECTA Export')}`,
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
    if (!obj.visible || (layer && !layer.visible) || (obj.isClipMask && !obj.preserveMaskAppearance)) continue;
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


