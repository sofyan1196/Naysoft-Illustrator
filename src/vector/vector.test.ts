import test from 'node:test';
import assert from 'node:assert/strict';
import { zlibSync } from 'fflate';
import {
  alignObjects,
  arrangeObjects,
  cmykToHex,
  convertObjectToPath,
  createOffsetPath,
  deleteAnchorPoint,
  flipObjects,
  getObjectBounds,
  insertAnchorPoint,
  joinSelectedPaths,
  openPath,
  pathToSvgD,
  pointsToSvgPath,
  reversePathDirection,
  simplifyPath,
  splitPathAtSegment,
  svgPathToSubpaths,
  toggleAnchorSmooth,
  translateObject,
  averageAnchorPoints,
  closePath,
} from './geometry';
import {
  expandAppearance,
  eraseWithBrushStroke,
  knifeSliceObjects,
  makeCompoundPath,
  outlineStroke,
  releaseCompoundPath,
} from './boolean';
import { applyShapeBuilderAction, extractShapeBuilderRegions } from './shapeBuilder';
import {
  createBlendGroup,
  recomputeBlends,
  releaseBlendGroup,
  reverseBlendSpine,
  updateBlendOptions,
} from './blend';
import {
  buildVariableWidthOutline,
  buildWidthProfileFromPreset,
  evaluateWidthAtT,
  findClosestPointOnObjectPath,
  removeWidthPoint,
  upsertWidthPoint,
} from './variableStroke';
import {
  createBrushStrokeMeta,
  DEFAULT_BRUSH_PRESETS,
  generateBrushShapes,
} from './brushEngine';
import {
  buildLivePaintGroup,
  expandLivePaintGroup,
  hitTestLivePaintFace,
  paintLivePaintFace,
} from './livePaint';
import {
  applyEnvelopeToObject,
  applyLiquifyBrushStep,
  applyQuadTransform,
  boxToQuad,
  buildPerspectivePresetQuad,
  createDefaultEnvelopeMeshPoints,
  expandEnvelopeObject,
  releaseEnvelopeObject,
} from './distortion';
import {
  createGradientMeshFromObject,
  expandGradientMeshToPaths,
  generateGradientMeshPatches,
  updateMeshNode,
} from './gradientMesh';
import { exportToAi, exportToPdf, exportToSvg } from './fileExporters';
import { parseVectorFile } from './fileParsers';
import { createStarterDocument, SAMPLE_FILES } from './samples';
import {
  applyOpenTypeCase,
  computePathTextGlyphPlacements,
  convertTextToOutlines,
  countTextMatches,
  createTextOnPathFromObject,
  findAndReplaceInObjects,
  wrapAreaTextLines,
} from './typography';
import { VectorText } from './types';
import {
  applyTintToHex,
  cmykIccToHex,
  computeSeparationColor,
  DEFAULT_SWATCHES,
  exportSwatchesToAse,
  generateColorHarmony,
  grayscalePctToHex,
  hexToCmykIcc,
  hexToGrayscalePct,
  hexToHsb,
  hsbToHex,
  isOutOfGamut,
  parseIccProfileBytes,
  parsePaletteFile,
  softProofHex,
  updateSwatchInDocument,
} from './colorManagement';
import {
  DEFAULT_PRINT_SETTINGS,
  pxToUnit,
  runPreflightCheck,
  unitToPx,
} from './prepress';

test('svgPathToSubpaths parses cubic Bezier and line commands accurately', () => {
  const subpaths = svgPathToSubpaths('M 10 20 L 110 20 C 130 20, 130 80, 110 80 Z');
  assert.equal(subpaths.length, 1);
  assert.equal(subpaths[0].closed, true);
  assert.equal(subpaths[0].points.length, 3);
  assert.equal(subpaths[0].points[0].x, 10);
  assert.equal(subpaths[0].points[1].handleOut?.dx, 20);
  assert.equal(subpaths[0].points[2].handleIn?.dx, 20);

  const d = pointsToSvgPath(subpaths[0].points, true);
  assert.ok(d.includes('M 10 20'));
  assert.ok(d.includes('C 130 20'));
  assert.ok(d.endsWith('Z'));
});

test('cmykToHex converts pure cyan and pure yellow accurately', () => {
  assert.equal(cmykToHex(1, 0, 0, 0), '#00FFFF');
  assert.equal(cmykToHex(0, 0, 1, 0), '#FFFF00');
  assert.equal(cmykToHex(0, 0, 0, 1), '#000000');
});

test('convertObjectToPath and alignObjects transform objects deterministically', () => {
  const doc = createStarterDocument();
  const rect = doc.objects.find((o) => o.type === 'rect')!;
  const path = convertObjectToPath(rect);
  assert.equal(path.type, 'path');
  assert.equal(path.points.length, rect.type === 'rect' && rect.rx > 0 ? 8 : 4);
  assert.equal(path.closed, true);

  if (rect.type === 'rect') {
    const sharpPath = convertObjectToPath({ ...rect, rx: 0 });
    assert.equal(sharpPath.points.length, 4);
  }

  const aligned = alignObjects(doc.objects, [rect.id], 'center', doc.artboard);
  const alignedRect = aligned.find((o) => o.id === rect.id)!;
  const bounds = getObjectBounds(alignedRect);
  assert.equal(Math.round(bounds.x + bounds.width / 2), doc.artboard.width / 2);
});

test('exportToAi round-trips via real PDF stream parser even when ignoring embedded JSON', () => {
  const doc = createStarterDocument();
  const aiBytes = exportToAi(doc);

  // 1. Lossless round-trip
  const lossless = parseVectorFile(aiBytes, 'Poster.ai');
  assert.equal(lossless.objects.length, doc.objects.length);
  assert.equal(lossless.layers.length, doc.layers.length);

  // 2. Raw PDF operator stream parse (without embedded JSON)
  const rawParsed = parseVectorFile(aiBytes, 'Poster_Raw.ai', { ignoreEmbeddedProject: true });
  assert.equal(rawParsed.artboard.width, doc.artboard.width);
  assert.equal(rawParsed.artboard.height, doc.artboard.height);
  assert.ok(rawParsed.objects.length >= doc.objects.length);
  assert.ok(rawParsed.objects.some((o) => o.type === 'text' && o.text.includes('NUSANTARA')));
  assert.ok(rawParsed.layers.some((l) => l.name === 'Bentuk Utama'));
});

test('parseVectorFile decompresses FlateDecode PDF-based .ai streams', () => {
  const streamContent = `
0.95 0.35 0.15 rg
0 0 0 RG
2 w
100 100 200 150 re B
BT
/F1 24 Tf
1 0 0 1 120 300 Tm
(Flate AI Test) Tj
ET
`.trim();
  const compressed = zlibSync(new TextEncoder().encode(streamContent));
  const header = `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 600 400] /Contents 4 0 R >> endobj\n4 0 obj << /Length ${compressed.length} /Filter /FlateDecode >>\nstream\n`;
  const footer = `\nendstream\nendobj\n%%EOF`;
  const headBytes = new TextEncoder().encode(header);
  const footBytes = new TextEncoder().encode(footer);
  const full = new Uint8Array(headBytes.length + compressed.length + footBytes.length);
  full.set(headBytes, 0);
  full.set(compressed, headBytes.length);
  full.set(footBytes, headBytes.length + compressed.length);

  const parsed = parseVectorFile(full, 'Compressed_Illustrator.ai');
  assert.equal(parsed.artboard.width, 600);
  assert.equal(parsed.artboard.height, 400);
  assert.equal(parsed.objects.length, 2);
  assert.equal(parsed.objects[0].type, 'path');
  assert.equal(parsed.objects[1].type, 'text');
  if (parsed.objects[1].type === 'text') {
    assert.equal(parsed.objects[1].text, 'Flate AI Test');
  }
});

test('parseVectorFile parses SVG and EPS samples cleanly', () => {
  for (const sample of SAMPLE_FILES) {
    const doc = parseVectorFile(sample.getBytes(), sample.filename);
    assert.ok(doc.objects.length >= 3, `${sample.filename} should contain vector objects`);
    assert.ok(doc.layers.length >= 1, `${sample.filename} should contain layers`);
  }

  const starter = createStarterDocument();
  const svgStr = exportToSvg(starter);
  const reParsedSvg = parseVectorFile(svgStr, 'export.svg');
  assert.equal(reParsedSvg.artboard.width, starter.artboard.width);
  assert.ok(reParsedSvg.objects.length >= starter.objects.length);
  const sun = reParsedSvg.objects.find((o) => o.name === 'Matahari Senja');
  assert.ok(sun?.gradient, 'SVG export/import should preserve linearGradient');
  assert.equal(sun?.gradient?.stops.length, 3);
});

import { applyPathfinder, computeSmartGuides, simplifyAndSmoothPoints } from './pathfinder';

test('applyPathfinder unites and subtracts overlapping rectangles accurately', () => {
  const rectA = {
    id: 'r1',
    type: 'rect' as const,
    name: 'Rect A',
    x: 100,
    y: 100,
    width: 100,
    height: 100,
    rx: 0,
    fill: '#2F80ED',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const rectB = {
    ...rectA,
    id: 'r2',
    name: 'Rect B',
    x: 150,
    y: 100,
    fill: '#F97316',
  };

  const united = applyPathfinder([rectA, rectB], ['r1', 'r2'], 'unite');
  assert.equal(united.objects.length, 1);
  assert.equal(united.objects[0].type, 'path');
  const unitedBounds = getObjectBounds(united.objects[0]);
  assert.equal(Math.round(unitedBounds.width), 150);

  const minus = applyPathfinder([rectA, rectB], ['r1', 'r2'], 'minus');
  assert.equal(minus.objects.length, 1);
  const minusBounds = getObjectBounds(minus.objects[0]);
  assert.equal(Math.round(minusBounds.width), 50);
});

test('simplifyAndSmoothPoints fits smooth Bezier handles on freehand strokes', () => {
  const raw = Array.from({ length: 20 }, (_, i) => ({
    x: i * 10,
    y: Math.sin(i * 0.4) * 30 + 100,
  }));
  const smoothed = simplifyAndSmoothPoints(raw, 3);
  assert.ok(smoothed.length < raw.length);
  assert.ok(smoothed.some((p) => Boolean(p.handleOut)));
});

test('computeSmartGuides snaps to artboard center within threshold', () => {
  const res = computeSmartGuides(
    { x: 397, y: 100, width: 100, height: 100 },
    [],
    { name: 'Artboard 1', width: 900, height: 640, background: '#FFFFFF' },
    5
  );
  // center of moving box is 447, artboard center is 450 -> dx = +3
  assert.equal(res.dx, 3);
  assert.ok(res.guides.some((g) => g.orientation === 'vertical' && g.pos === 450));
});

test('flipObjects mirrors path points and handles accurately', () => {
  const path = {
    id: 'p1',
    type: 'path' as const,
    name: 'Triangle',
    points: [
      { x: 100, y: 100, handleOut: { dx: 20, dy: 0 } },
      { x: 200, y: 100 },
      { x: 100, y: 200 },
    ],
    closed: true,
    fill: '#2F80ED',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const flipped = flipObjects([path], ['p1'], 'horizontal');
  const out = flipped[0];
  assert.equal(out.type, 'path');
  if (out.type === 'path') {
    // Center x is 150, so x=100 mirrors to x=200 and handleOut.dx=+20 mirrors to -20
    assert.equal(out.points[0].x, 200);
    assert.equal(out.points[0].handleOut?.dx, -20);
    assert.equal(out.points[1].x, 100);
  }
});

test('toggleAnchorSmooth, insertAnchorPoint, and deleteAnchorPoint update Bezier path cleanly', () => {
  const basePath = {
    id: 'p2',
    type: 'path' as const,
    name: 'Poly',
    points: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ],
    closed: true,
    fill: null,
    stroke: '#000',
    strokeWidth: 2,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const smoothed = toggleAnchorSmooth(basePath, 1);
  assert.equal(smoothed.points[1].smooth, true);
  assert.ok(smoothed.points[1].handleIn && smoothed.points[1].handleOut);

  const inserted = insertAnchorPoint(smoothed, 0);
  assert.equal(inserted.points.length, 5);

  const deleted = deleteAnchorPoint(inserted, 1);
  assert.equal(deleted.points.length, 4);
});

test('exportToPdf produces valid PDF 1.4 bytes parseable by parseVectorFile', () => {
  const doc = createStarterDocument();
  const pdfBytes = exportToPdf(doc);
  const text = new TextDecoder().decode(pdfBytes);
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(!text.includes('%VEKTORAI_JSON:'));
  const parsed = parseVectorFile(pdfBytes, 'Poster.pdf');
  assert.equal(parsed.artboard.width, doc.artboard.width);
  assert.ok(parsed.objects.length >= doc.objects.length);
});

test('applyPathfinder minus punches real compound path holes when inner shape is inside outer', () => {
  const outer = {
    id: 'outer',
    type: 'rect' as const,
    name: 'Outer',
    x: 0,
    y: 0,
    width: 200,
    height: 200,
    rx: 0,
    fill: '#2F80ED',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const inner = {
    ...outer,
    id: 'inner',
    name: 'Inner',
    x: 50,
    y: 50,
    width: 100,
    height: 100,
  };
  const res = applyPathfinder([outer, inner], ['outer', 'inner'], 'minus');
  assert.equal(res.objects.length, 1);
  const compound = res.objects[0];
  assert.equal(compound.type, 'path');
  if (compound.type === 'path') {
    assert.ok(compound.holes && compound.holes.length === 1, 'Expected 1 interior cutout hole');
    const d = pathToSvgD(compound);
    assert.equal(d.split('Z').length - 1, 2, 'Compound path SVG d should contain outer + hole closed rings');
  }
});

test('splitPathAtSegment splits open path into two and opens closed path', () => {
  const openLine = {
    id: 'line1',
    type: 'path' as const,
    name: 'Line',
    points: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ],
    closed: false,
    fill: null,
    stroke: '#000',
    strokeWidth: 2,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const splitOpen = splitPathAtSegment(openLine, 0);
  assert.equal(splitOpen.length, 2);
  assert.equal(splitOpen[0].points[1].x, 50);
  assert.equal(splitOpen[1].points[0].x, 50);

  const closedBox = {
    ...openLine,
    id: 'box1',
    closed: true,
    points: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ],
  };
  const splitClosed = splitPathAtSegment(closedBox, 0);
  assert.equal(splitClosed.length, 1);
  assert.equal(splitClosed[0].closed, false);
  assert.equal(splitClosed[0].points[0].x, 50);
});

test('createOffsetPath expands and contracts shapes symmetrically', () => {
  const rect = {
    id: 'r_off',
    type: 'rect' as const,
    name: 'Box',
    x: 100,
    y: 100,
    width: 100,
    height: 80,
    rx: 0,
    fill: '#2F80ED',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const expanded = createOffsetPath(rect, 15)!;
  const eb = getObjectBounds(expanded);
  assert.equal(Math.round(eb.width), 130);
  assert.equal(Math.round(eb.height), 110);
});

test('arrangeObjects supports front, forward, backward, and back z-ordering', () => {
  const mk = (id: string) => ({
    id,
    type: 'rect' as const,
    name: id,
    x: 0,
    y: 0,
    width: 10,
    height: 10,
    rx: 0,
    fill: '#000',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  });
  const list = [mk('a'), mk('b'), mk('c')];
  assert.deepEqual(arrangeObjects(list, ['a'], 'forward').map((o) => o.id), ['b', 'a', 'c']);
  assert.deepEqual(arrangeObjects(list, ['a'], 'front').map((o) => o.id), ['b', 'c', 'a']);
  assert.deepEqual(arrangeObjects(list, ['c'], 'backward').map((o) => o.id), ['a', 'c', 'b']);
  assert.deepEqual(arrangeObjects(list, ['c'], 'back').map((o) => o.id), ['c', 'a', 'b']);
});

test('exportToSvg outputs clipPath & filter effects, and exportToPdf outputs multi-page PDF for multi-artboards', () => {
  const doc = createStarterDocument();
  doc.artboards = [
    { id: 'ab_1', name: 'Artboard 1', x: 0, y: 0, width: 900, height: 640, background: '#FFFFFF' },
    { id: 'ab_2', name: 'Artboard 2', x: 960, y: 0, width: 500, height: 500, background: '#F8FAFC' },
  ];
  doc.objects[0] = {
    ...doc.objects[0],
    clipGroupId: 'cg_1',
    isClipMask: true,
  };
  doc.objects[1] = {
    ...doc.objects[1],
    clipGroupId: 'cg_1',
    isClipMask: false,
    effects: {
      dropShadow: { enabled: true, dx: 4, dy: 6, blur: 8, color: '#000000', opacity: 0.4 },
    },
  };

  const svg = exportToSvg(doc);
  assert.ok(svg.includes('<clipPath id="clip_cg_1">'));
  assert.ok(svg.includes('clip-path="url(#clip_cg_1)"'));
  assert.ok(svg.includes('<feDropShadow'));

  const pdfBytes = exportToPdf(doc);
  const pdfText = new TextDecoder().decode(pdfBytes);
  assert.ok(pdfText.includes('/Count 2'));
});

test('makeCompoundPath creates multi-hole compound path with nonzero/evenodd fillRule and releaseCompoundPath restores subpaths', () => {
  const outer = {
    id: 'c_outer',
    type: 'rect' as const,
    name: 'Outer',
    x: 0,
    y: 0,
    width: 300,
    height: 300,
    rx: 0,
    fill: '#1D4ED8',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const hole1 = { ...outer, id: 'c_h1', name: 'Hole 1', x: 40, y: 40, width: 80, height: 80 };
  const hole2 = { ...outer, id: 'c_h2', name: 'Hole 2', x: 160, y: 160, width: 80, height: 80 };

  const made = makeCompoundPath([outer, hole1, hole2], ['c_outer', 'c_h1', 'c_h2'], 'nonzero');
  assert.equal(made.objects.length, 1);
  const comp = made.objects[0];
  assert.equal(comp.type, 'path');
  if (comp.type === 'path') {
    assert.equal(comp.holes?.length, 2);
    assert.equal(comp.fillRule, 'nonzero');
  }

  // SVG & PDF must honor fillRule: 'nonzero'
  const testDoc = createStarterDocument();
  testDoc.objects = [{ ...comp, layerId: testDoc.layers[0].id }];
  const svgOut = exportToSvg(testDoc);
  assert.ok(svgOut.includes('fill-rule="nonzero"'));
  const pdfOut = new TextDecoder().decode(exportToPdf(testDoc));
  assert.ok(/\bf\n/.test(pdfOut), 'Expected nonzero PDF fill operator f');

  const released = releaseCompoundPath(made.objects, made.newSelectedIds);
  assert.equal(released.objects.length, 3);
  assert.equal(released.newSelectedIds.length, 3);
});

test('outlineStroke converts open line and closed rect strokes into closed filled shapes', () => {
  const openLine = {
    id: 'ol_1',
    type: 'path' as const,
    name: 'Line',
    points: [
      { x: 20, y: 50 },
      { x: 120, y: 50 },
    ],
    closed: false,
    fill: null,
    stroke: '#EF4444',
    strokeWidth: 20,
    strokeCap: 'square' as const,
    strokeJoin: 'miter' as const,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const outlinedLine = outlineStroke(openLine);
  assert.ok(outlinedLine, 'Open line outlineStroke should return a closed path');
  assert.equal(outlinedLine!.closed, true);
  assert.equal(outlinedLine!.fill, '#EF4444');
  assert.equal(outlinedLine!.stroke, null);
  const bLine = getObjectBounds(outlinedLine!);
  // Length 100 + 2 * 10 square cap = 120, height = 20
  assert.equal(Math.round(bLine.width), 120);
  assert.equal(Math.round(bLine.height), 20);

  const closedRect = {
    id: 'ol_rect',
    type: 'rect' as const,
    name: 'Stroked Box',
    x: 100,
    y: 100,
    width: 100,
    height: 100,
    rx: 0,
    fill: null,
    stroke: '#10B981',
    strokeWidth: 16,
    strokeJoin: 'miter' as const,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const outlinedRect = outlineStroke(closedRect);
  assert.ok(outlinedRect);
  assert.equal(outlinedRect!.closed, true);
  assert.equal(outlinedRect!.holes?.length, 1, 'Closed stroked rect should produce outer + inner hole');
});

test('expandAppearance expands live blend steps, drop shadow, and fill+stroke objects into independent paths', () => {
  const a = {
    id: 'ea_1',
    type: 'rect' as const,
    name: 'Start',
    x: 20,
    y: 20,
    width: 40,
    height: 40,
    rx: 0,
    fill: '#3B82F6',
    stroke: '#1E293B',
    strokeWidth: 6,
    effects: {
      dropShadow: { enabled: true, dx: 5, dy: 8, blur: 4, color: '#000000', opacity: 0.5 },
    },
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const b = { ...a, id: 'ea_2', name: 'End', x: 200, fill: '#EC4899', effects: undefined };
  const blended = createBlendGroup([a, b], ['ea_1', 'ea_2'], { mode: 'steps', steps: 3 });
  assert.equal(blended.objects.length, 5);

  const expanded = expandAppearance(blended.objects, ['ea_1']);
  // Start has shadow + fill + outline stroke (3), 3 blend steps each have fill + outline (6), End has fill + outline (2) = 11
  assert.ok(expanded.objects.length >= 9);
  assert.ok(expanded.objects.every((o) => !o.blendMeta), 'Expanded objects should no longer carry blendMeta');
  assert.ok(expanded.objects.every((o) => o.type === 'path'));
});

test('extractShapeBuilderRegions and applyShapeBuilderAction merge and erase overlapping regions', () => {
  const r1 = {
    id: 'sb_1',
    type: 'rect' as const,
    name: 'Left',
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    rx: 0,
    fill: '#3B82F6',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const r2 = { ...r1, id: 'sb_2', name: 'Right', x: 50, fill: '#F59E0B' };
  const regions = extractShapeBuilderRegions([r1, r2], ['sb_1', 'sb_2']);
  // Left-only [0..50], intersection [50..100], right-only [100..150] -> 3 planar cells
  assert.equal(regions.length, 3);

  const leftAndMid = regions.filter((r) => r.centroid.x < 100).map((r) => r.id);
  const merged = applyShapeBuilderAction([r1, r2], ['sb_1', 'sb_2'], regions, leftAndMid, 'merge');
  // 1 unpicked right-only [100..150] + 1 merged [0..100] = 2 objects
  assert.equal(merged.objects.length, 2);

  const midRegion = regions.find((r) => r.centroid.x > 50 && r.centroid.x < 100)!;
  const erased = applyShapeBuilderAction([r1, r2], ['sb_1', 'sb_2'], regions, [midRegion.id], 'erase');
  assert.equal(erased.objects.length, 2);
});

test('knifeSliceObjects splits closed rectangle and open line along cut polyline', () => {
  const box = {
    id: 'kn_box',
    type: 'rect' as const,
    name: 'Box',
    x: 100,
    y: 100,
    width: 100,
    height: 100,
    rx: 0,
    fill: '#8B5CF6',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const slicedBox = knifeSliceObjects(
    [box],
    [
      { x: 80, y: 150 },
      { x: 220, y: 150 },
    ]
  );
  assert.equal(slicedBox.objects.length, 2);
  assert.equal(slicedBox.newSelectedIds.length, 2);

  const openPathObj = {
    id: 'kn_line',
    type: 'path' as const,
    name: 'Open Line',
    points: [
      { x: 0, y: 50 },
      { x: 200, y: 50 },
    ],
    closed: false,
    fill: null,
    stroke: '#000',
    strokeWidth: 2,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const slicedLine = knifeSliceObjects(
    [openPathObj],
    [
      { x: 100, y: 0 },
      { x: 100, y: 100 },
    ]
  );
  assert.equal(slicedLine.objects.length, 2);
});

test('eraseWithBrushStroke punches interior holes and erases edges with circle & square brush', () => {
  const bigBox = {
    id: 'er_box',
    type: 'rect' as const,
    name: 'Canvas',
    x: 0,
    y: 0,
    width: 200,
    height: 200,
    rx: 0,
    fill: '#0EA5E9',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const punched = eraseWithBrushStroke([bigBox], [{ x: 100, y: 100 }], 16, 'circle');
  assert.equal(punched.objects.length, 1);
  const res = punched.objects[0];
  assert.equal(res.type, 'path');
  if (res.type === 'path') {
    assert.equal(res.holes?.length, 1, 'Circular eraser inside rect should create 1 hole');
  }

  const squareCut = eraseWithBrushStroke(
    [bigBox],
    [
      { x: 100, y: -10 },
      { x: 100, y: 210 },
    ],
    12,
    'square'
  );
  assert.equal(squareCut.objects.length, 2, 'Square eraser bisecting rect should split it into 2 parts');
});

test('createBlendGroup, live recomputeBlends, updateBlendOptions, reverseBlendSpine, and releaseBlendGroup work end-to-end', () => {
  const s1 = {
    id: 'bl_s1',
    type: 'rect' as const,
    name: 'Square',
    x: 0,
    y: 0,
    width: 40,
    height: 40,
    rx: 0,
    fill: '#FF0000',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const s2 = { ...s1, id: 'bl_s2', name: 'EndSquare', x: 200, y: 0, fill: '#0000FF' };

  const created = createBlendGroup([s1, s2], ['bl_s1', 'bl_s2'], { mode: 'steps', steps: 4 });
  assert.ok(created.blendId);
  assert.equal(created.objects.length, 6); // start + 4 steps + end
  const firstStep = created.objects[1];
  assert.equal(firstStep.blendMeta?.role, 'step');
  const midBoundsBefore = getObjectBounds(created.objects[2]);

  // Move start object and verify recomputeBlends shifts intermediate steps live
  const movedObjects = created.objects.map((o) => (o.id === 'bl_s1' ? translateObject(o, 0, 100) : o));
  const recomputed = recomputeBlends(movedObjects);
  assert.equal(recomputed.length, 6);
  const midBoundsAfter = getObjectBounds(recomputed[2]);
  assert.ok(midBoundsAfter.y > midBoundsBefore.y + 20, 'Blend steps should shift Y dynamically when start moves');

  // Update mode to Specified Distance & Smooth Color
  const byDist = updateBlendOptions(recomputed, created.blendId!, {
    mode: 'distance',
    steps: 4,
    distancePx: 50,
  });
  assert.ok(byDist.length >= 3);

  const smooth = updateBlendOptions(byDist, created.blendId!, {
    mode: 'smooth',
    steps: 4,
  });
  assert.ok(smooth.length >= 8);

  const reversed = reverseBlendSpine(smooth, created.blendId!);
  assert.equal(reversed[0].blendMeta?.reverse, true);

  const released = releaseBlendGroup(reversed, created.blendId!);
  assert.equal(released.objects.length, 2);
  assert.ok(released.objects.every((o) => !o.blendMeta));
});

test('Advanced path editing: simplifyPath, joinSelectedPaths, averageAnchorPoints, reversePathDirection, closePath, openPath', () => {
  const denseOpen = {
    id: 'pe_1',
    type: 'path' as const,
    name: 'Dense',
    points: [
      { x: 0, y: 0 },
      { x: 20, y: 0.2 },
      { x: 40, y: 0.1 },
      { x: 60, y: 0 },
      { x: 80, y: 50 },
      { x: 100, y: 100 },
    ],
    closed: false,
    fill: null,
    stroke: '#000',
    strokeWidth: 2,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const simplified = simplifyPath(denseOpen, 3);
  assert.ok(simplified.points.length < denseOpen.points.length);

  const closed = closePath(denseOpen);
  assert.equal(closed.closed, true);
  const opened = openPath(closed);
  assert.equal(opened.closed, false);

  const bezier = {
    ...denseOpen,
    id: 'pe_bez',
    points: [
      { x: 0, y: 0, handleOut: { dx: 25, dy: 0 } },
      { x: 100, y: 0, handleIn: { dx: -25, dy: 0 } },
    ],
  };
  const rev = reversePathDirection(bezier);
  assert.equal(rev.points[0].x, 100);
  assert.equal(rev.points[0].handleOut?.dx, -25);
  assert.equal(rev.points[1].x, 0);
  assert.equal(rev.points[1].handleIn?.dx, 25);

  const avg = averageAnchorPoints(bezier, [0, 1], 'horizontal');
  assert.equal(avg.points[0].x, 50);
  assert.equal(avg.points[1].x, 50);

  const segA = {
    ...denseOpen,
    id: 'j_a',
    points: [
      { x: 0, y: 0 },
      { x: 50, y: 0 },
    ],
  };
  const segB = {
    ...denseOpen,
    id: 'j_b',
    points: [
      { x: 50, y: 0 },
      { x: 100, y: 50 },
    ],
  };
  const joined = joinSelectedPaths([segA, segB], ['j_a', 'j_b']);
  assert.equal(joined.objects.length, 1);
  const jp = joined.objects[0];
  assert.equal(jp.type, 'path');
  if (jp.type === 'path') {
    assert.equal(jp.points.length, 3);
    assert.equal(jp.closed, false);
  }
});

test('variableStroke: width profile presets, interpolation, upsert/remove, outlineStroke & SVG/PDF export', () => {
  const profile = buildWidthProfileFromPreset('lens', 10);
  assert.equal(profile.length, 5);
  const wMid = evaluateWidthAtT(profile, 10, 0.5);
  const wEnd = evaluateWidthAtT(profile, 10, 0);
  assert.ok(wMid.left > wEnd.left * 3, 'Lens profile should bulge at t=0.5 compared to endpoints');

  const updated = upsertWidthPoint(profile, 0.25, 18, 6, profile[1].id);
  const wAsym = evaluateWidthAtT(updated, 10, 0.25);
  assert.equal(wAsym.left, 18);
  assert.equal(wAsym.right, 6);

  const removed = removeWidthPoint(updated, updated[0].id);
  assert.equal(removed.length, 4);

  const pathObj = {
    id: 'vs_1',
    type: 'path' as const,
    name: 'Tapered Curve',
    points: [
      { x: 20, y: 100, handleOut: { dx: 60, dy: -60 } },
      { x: 220, y: 100, handleIn: { dx: -60, dy: -60 } },
    ],
    closed: false,
    fill: null,
    stroke: '#2F80ED',
    strokeWidth: 10,
    strokeCap: 'round' as const,
    widthProfile: updated,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };

  const hit = findClosestPointOnObjectPath(pathObj, { x: 120, y: 55 });
  assert.ok(hit && hit.t > 0.3 && hit.t < 0.7);

  const varOutline = buildVariableWidthOutline(pathObj);
  assert.ok(varOutline && varOutline.points.length >= 6);
  const outlined = outlineStroke(pathObj);
  assert.ok(outlined && outlined.closed && outlined.fill === '#2F80ED');
  assert.equal(outlined!.widthProfile, undefined);

  const testDoc = createStarterDocument();
  testDoc.objects = [{ ...pathObj, layerId: testDoc.layers[0].id }];
  const svgOut = exportToSvg(testDoc);
  assert.ok(svgOut.includes('_width'));
  const pdfOut = exportToPdf(testDoc);
  assert.ok(pdfOut.length > 100);
});

test('brushEngine: generates shapes for all 5 brush types deterministically, expands & exports cleanly', () => {
  const basePath = {
    id: 'br_1',
    type: 'path' as const,
    name: 'Stroke',
    points: [
      { x: 20, y: 60 },
      { x: 120, y: 40 },
      { x: 220, y: 90 },
    ],
    closed: false,
    fill: null,
    stroke: '#EC4899',
    strokeWidth: 16,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };

  for (const preset of DEFAULT_BRUSH_PRESETS) {
    const meta = createBrushStrokeMeta(preset, 4242);
    const obj = { ...basePath, brushMeta: meta };
    const shapes = generateBrushShapes(obj);
    assert.ok(shapes.length >= 1, `Brush type ${preset.type} (${preset.name}) should generate >= 1 path`);
    assert.ok(shapes.every((s) => s.closed && s.fill === '#EC4899'));
  }

  // Deterministic scatter check with identical seed
  const scatterPreset = DEFAULT_BRUSH_PRESETS.find((p) => p.type === 'scatter')!;
  const scatterObj = { ...basePath, brushMeta: createBrushStrokeMeta(scatterPreset, 777) };
  const sA = generateBrushShapes(scatterObj);
  const sB = generateBrushShapes(scatterObj);
  assert.equal(sA.length, sB.length);
  assert.deepEqual(sA[0].points, sB[0].points);

  // Expand Appearance converts brush stroke into editable paths without brushMeta
  const expanded = expandAppearance([scatterObj], ['br_1']);
  assert.equal(expanded.objects.length, sA.length);
  assert.ok(expanded.objects.every((o) => !o.brushMeta));

  // Export SVG & PDF contain brush shapes
  const doc = createStarterDocument();
  doc.objects = [{ ...scatterObj, layerId: doc.layers[0].id }];
  const svgOut = exportToSvg(doc);
  assert.ok(svgOut.includes('_b0'));
  const pdfOut = exportToPdf(doc);
  assert.ok(pdfOut.length > 100);
});

test('livePaint: builds planar face group, hit-tests & paints faces independently, and expands to paths', () => {
  const c1 = {
    id: 'lp_1',
    type: 'rect' as const,
    name: 'Left',
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    rx: 0,
    fill: '#E2E8F0',
    stroke: '#0F172A',
    strokeWidth: 2,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const c2 = { ...c1, id: 'lp_2', name: 'Right', x: 50 };

  const groupRes = buildLivePaintGroup([c1, c2], ['lp_1', 'lp_2']);
  assert.ok(groupRes.groupId);
  assert.equal(groupRes.objects.length, 3, 'Two overlapping rects should split into 3 Live Paint faces');
  assert.ok(groupRes.objects.every((o) => o.livePaintMeta?.role === 'face'));

  // Paint middle intersection face (around x=75, y=50) without changing outer faces
  const midFace = hitTestLivePaintFace(groupRes.objects, { x: 75, y: 50 });
  assert.ok(midFace);
  const painted = paintLivePaintFace(groupRes.objects, midFace!.id, '#F59E0B');
  const midAfter = painted.find((o) => o.id === midFace!.id)!;
  const leftAfter = hitTestLivePaintFace(painted, { x: 25, y: 50 })!;
  assert.equal(midAfter.fill, '#F59E0B');
  assert.equal(leftAfter.fill, '#E2E8F0');

  // Clear fill with null & expand group
  const cleared = paintLivePaintFace(painted, midFace!.id, null);
  assert.equal(cleared.find((o) => o.id === midFace!.id)!.fill, null);

  const expanded = expandLivePaintGroup(cleared, groupRes.groupId!);
  assert.equal(expanded.newSelectedIds.length, 3);
  assert.ok(expanded.objects.every((o) => !o.livePaintMeta));
});

test('distortion: Free Transform quad homography & perspective preset taper top corners inward', () => {
  const rect = {
    id: 'ft_rect',
    type: 'rect' as const,
    name: 'Box',
    x: 100,
    y: 100,
    width: 200,
    height: 100,
    rx: 0,
    fill: '#2F80ED',
    stroke: '#0F172A',
    strokeWidth: 2,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const box = getObjectBounds(rect);
  const idQuad = boxToQuad(box);
  assert.equal(idQuad[0].x, 100);
  assert.equal(idQuad[1].x, 300);

  const perspQuad = buildPerspectivePresetQuad(box, 'top', 0.25);
  // Top-left shifts inward (+50) and top-right shifts inward (-50)
  assert.equal(perspQuad[0].x, 150);
  assert.equal(perspQuad[1].x, 250);
  assert.equal(perspQuad[2].x, 300);
  assert.equal(perspQuad[3].x, 100);

  const transformed = applyQuadTransform(rect, box, perspQuad);
  assert.equal(transformed.type, 'path');
  if (transformed.type === 'path') {
    assert.equal(transformed.closed, true);
    const topPts = transformed.points.filter((p) => Math.abs(p.y - 100) < 1);
    const botPts = transformed.points.filter((p) => Math.abs(p.y - 200) < 1);
    const topMinX = Math.min(...topPts.map((p) => p.x));
    const topMaxX = Math.max(...topPts.map((p) => p.x));
    const botMinX = Math.min(...botPts.map((p) => p.x));
    const botMaxX = Math.max(...botPts.map((p) => p.x));
    assert.ok(Math.abs(topMinX - 150) < 1, `Expected top min x ~150, got ${topMinX}`);
    assert.ok(Math.abs(topMaxX - 250) < 1, `Expected top max x ~250, got ${topMaxX}`);
    assert.ok(Math.abs(botMinX - 100) < 1, `Expected bottom min x ~100, got ${botMinX}`);
    assert.ok(Math.abs(botMaxX - 300) < 1, `Expected bottom max x ~300, got ${botMaxX}`);
  }
});

test('distortion: Envelope Warp, Lattice Mesh, Expand & Release restore source shape', () => {
  const rect = {
    id: 'env_1',
    type: 'rect' as const,
    name: 'Banner',
    x: 50,
    y: 50,
    width: 200,
    height: 80,
    rx: 0,
    fill: '#F59E0B',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };

  const warped = applyEnvelopeToObject(rect, {
    mode: 'warp',
    preset: 'arc',
    bend: 50,
    hDistort: 0,
    vDistort: 0,
    rows: 3,
    cols: 3,
    controlPoints: [],
  });
  assert.equal(warped.type, 'path');
  assert.ok(warped.envelope, 'Warped object should keep envelope metadata');
  const warpedBounds = getObjectBounds(warped);
  assert.ok(warpedBounds.height > 80, 'Arc warp should curve shape height beyond original 80px');

  // Switch to interactive 3x3 mesh and deform center node downward
  const baseBounds = warped.envelope!.sourceBounds!;
  const meshPts = createDefaultEnvelopeMeshPoints(baseBounds, 3, 3);
  assert.equal(meshPts.length, 9);
  meshPts[4] = { ...meshPts[4], y: meshPts[4].y + 40 };
  const meshed = applyEnvelopeToObject(warped, {
    mode: 'mesh',
    bend: 0,
    hDistort: 0,
    vDistort: 0,
    rows: 3,
    cols: 3,
    controlPoints: meshPts,
  });
  assert.equal(meshed.envelope?.mode, 'mesh');

  const released = releaseEnvelopeObject(meshed);
  assert.equal(released.envelope, null);
  const relBounds = getObjectBounds(released);
  assert.ok(Math.abs(relBounds.width - 200) < 1 && Math.abs(relBounds.height - 80) < 1);

  const expanded = expandEnvelopeObject(meshed);
  assert.equal(expanded.envelope, null);
  assert.equal(expanded.type, 'path');
});

test('liquify: all 7 brush modes subdivide and deform paths cleanly, including Twirl altInvert', () => {
  const baseRect = {
    id: 'lq_1',
    type: 'rect' as const,
    name: 'Gel',
    x: 100,
    y: 100,
    width: 160,
    height: 160,
    rx: 0,
    fill: '#10B981',
    stroke: '#0F172A',
    strokeWidth: 2,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };

  const modes = ['warp', 'twirl', 'pucker', 'bloat', 'scallop', 'crystallize', 'wrinkle'] as const;
  for (const mode of modes) {
    const outArr = applyLiquifyBrushStep(
      [baseRect],
      ['lq_1'],
      { x: 100, y: 180 },
      { x: 35, y: 0 },
      70,
      65,
      mode
    );
    const out = outArr[0];
    assert.equal(out.type, 'path', `Mode ${mode} should yield an editable path`);
    if (out.type === 'path') {
      assert.ok(out.points.length > 4, `Mode ${mode} should subdivide boundary points near brush`);
    }
  }

  const twirlCW = applyLiquifyBrushStep(
    [baseRect],
    ['lq_1'],
    { x: 100, y: 180 },
    { x: 0, y: 0 },
    80,
    70,
    'twirl',
    false
  )[0];
  const twirlCCW = applyLiquifyBrushStep(
    [baseRect],
    ['lq_1'],
    { x: 100, y: 180 },
    { x: 0, y: 0 },
    80,
    70,
    'twirl',
    true
  )[0];
  if (twirlCW.type === 'path' && twirlCCW.type === 'path') {
    assert.notDeepEqual(twirlCW.points, twirlCCW.points, 'Alt+Twirl should rotate in opposite direction');
  }
});

test('gradientMesh: creates 3x3 mesh, updates node color/pos, renders patches, expands, and exports SVG/PDF', () => {
  const ellipse = {
    id: 'gm_1',
    type: 'ellipse' as const,
    name: 'Orb',
    cx: 150,
    cy: 150,
    rx: 80,
    ry: 80,
    fill: '#2F80ED',
    stroke: '#0F172A',
    strokeWidth: 2,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };

  const meshed = createGradientMeshFromObject(ellipse, 3, 3);
  assert.ok(meshed.gradientMesh);
  assert.equal(meshed.gradientMesh!.nodes.length, 9);

  const edited = updateMeshNode(meshed, 'mn_1_1', { color: '#EC4899', opacity: 0.9, x: 165, y: 140 });
  const centerNode = edited.gradientMesh!.nodes.find((n) => n.id === 'mn_1_1')!;
  assert.equal(centerNode.color, '#EC4899');
  assert.equal(centerNode.x, 165);

  const patches = generateGradientMeshPatches(edited.gradientMesh!, 4);
  assert.equal(patches.length, 2 * 2 * 4 * 4);
  assert.ok(patches.some((p) => p.fill !== '#2F80ED'));

  const expanded = expandGradientMeshToPaths(edited);
  assert.ok(expanded.length > 5);
  assert.equal(expanded[0].isClipMask, true);
  const clipGroupId = expanded[0].clipGroupId;
  assert.ok(clipGroupId);
  assert.ok(expanded.slice(1).every((p) => p.clipGroupId === clipGroupId));

  // SVG & PDF exporters emit meshclip_ and W n clipping operators
  const doc = createStarterDocument();
  doc.objects = [{ ...edited, layerId: doc.layers[0].id }];
  const svgOut = exportToSvg(doc);
  assert.ok(svgOut.includes('id="meshclip_gm_1"'), 'SVG export must emit <clipPath id="meshclip_...">');
  assert.ok(svgOut.includes('clip-path="url(#meshclip_gm_1)"'));

  const pdfOut = new TextDecoder().decode(exportToPdf(doc));
  assert.ok(pdfOut.includes('W n'), 'PDF export must emit clipping operator W n for Gradient Mesh');
});

test('typography: Area Type wraps text cleanly and honors indent and paragraph spacing', () => {
  const areaObj: VectorText = {
    id: 'txt_area_1',
    type: 'text',
    typeMode: 'area',
    name: 'Paragraf',
    x: 40,
    y: 40,
    boxWidth: 160,
    boxHeight: 140,
    text: 'VektorAI Studio merangkai tipografi presisi untuk desain poster profesional\nParagraf kedua dimulai di sini',
    fontSize: 16,
    fontFamily: 'Plus Jakarta Sans',
    fontWeight: '400',
    fontStyle: 'normal',
    letterSpacing: 0,
    kerning: 0,
    lineHeight: 1.25,
    paragraphSpacing: 12,
    firstLineIndent: 16,
    textAlign: 'justify',
    textDecoration: 'none',
    fill: '#111827',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };

  const { lines, totalHeight } = wrapAreaTextLines(areaObj);
  assert.ok(lines.length >= 4, 'Long paragraph must wrap across multiple lines within 160px box');
  assert.equal(lines[0].isParaStart, true);
  assert.equal(lines[0].indentX, 16);
  assert.equal(lines[1].indentX, 0);
  assert.ok(lines.some((l) => l.isParaEnd && l.text.includes('profesional')));
  assert.ok(totalHeight > 80);

  const bounds = getObjectBounds(areaObj);
  assert.equal(bounds.width, 160);
  assert.equal(bounds.height, 140);
});

test('typography: Type on Path attaches to ellipse/path and computes offset, flip, and SVG/PDF export', () => {
  const circle = {
    id: 'ell_path_1',
    type: 'ellipse' as const,
    name: 'Lingkaran',
    cx: 250,
    cy: 250,
    rx: 100,
    ry: 100,
    fill: null,
    stroke: '#1E293B',
    strokeWidth: 1,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };

  const textOnPath = createTextOnPathFromObject(circle, 'VEKTOR STUDIO 2026', {
    fontSize: 20,
    fill: '#0F172A',
  });
  assert.ok(textOnPath);
  assert.equal(textOnPath!.typeMode, 'onPath');
  assert.ok((textOnPath!.pathPoints?.length ?? 0) >= 4);

  const basePlacements = computePathTextGlyphPlacements(textOnPath!);
  assert.ok(basePlacements.glyphs.length >= 10);
  assert.ok(basePlacements.pathLength > 500);

  const offsetPlacements = computePathTextGlyphPlacements({
    ...textOnPath!,
    pathStartOffset: 25,
  });
  assert.notEqual(
    offsetPlacements.glyphs[0].x,
    basePlacements.glyphs[0].x,
    'Start offset must shift glyph starting position along curve'
  );

  const flippedPlacements = computePathTextGlyphPlacements({
    ...textOnPath!,
    pathFlip: true,
  });
  assert.ok(
    Math.abs(flippedPlacements.glyphs[0].angleDeg - basePlacements.glyphs[0].angleDeg) > 10,
    'Flip path must reverse glyph tangent orientation'
  );

  // Verify SVG (<textPath> + small-caps) and PDF (Tm rotation matrix)
  const doc = createStarterDocument();
  doc.objects = [
    { ...textOnPath!, openTypeCase: 'small-caps', layerId: doc.layers[0].id },
  ];
  const svgOut = exportToSvg(doc);
  assert.ok(svgOut.includes('<textPath href="#textpath_'), 'SVG export must emit <textPath>');
  assert.ok(svgOut.includes('font-variant="small-caps"'), 'SVG export must emit small-caps font-variant');

  const pdfOut = new TextDecoder().decode(exportToPdf(doc));
  assert.ok(pdfOut.includes('Tm'), 'PDF export must emit rotated glyph text matrices Tm for Type on Path');
});

test('typography: Convert Text to Outlines produces compound vector paths with counter holes and Find/Replace works', () => {
  assert.equal(applyOpenTypeCase('Halo Dunia', 'uppercase'), 'HALO DUNIA');
  assert.equal(applyOpenTypeCase('Halo Dunia', 'lowercase'), 'halo dunia');

  const sampleText: VectorText = {
    id: 'txt_out_1',
    type: 'text',
    typeMode: 'point',
    name: 'Logo',
    x: 60,
    y: 120,
    text: 'AB O8',
    fontSize: 48,
    fontFamily: 'Plus Jakarta Sans',
    fontWeight: '700',
    fontStyle: 'italic',
    letterSpacing: 2,
    kerning: 1,
    lineHeight: 1.2,
    textAlign: 'left',
    textDecoration: 'underline line-through',
    strikethrough: true,
    scaleX: 110,
    scaleY: 100,
    baselineShift: 4,
    fill: '#1D4ED8',
    stroke: '#0F172A',
    strokeWidth: 1,
    opacity: 1,
    rotation: 15,
    visible: true,
    locked: false,
    layerId: 'l1',
  };

  const outlines = convertTextToOutlines(sampleText);
  // A, B, O, 8 have holes + underline bar + strikethrough bar
  assert.ok(outlines.length >= 6, 'Convert Text to Outlines should generate glyphs plus decoration bars');
  assert.ok(outlines.every((p) => p.type === 'path' && p.closed));
  const pathsWithHoles = outlines.filter((p) => p.holes && p.holes.length > 0);
  assert.ok(pathsWithHoles.length >= 4, 'Glyphs A, B, O, 8 should preserve inner compound holes');
  assert.ok(pathsWithHoles.every((p) => p.fillRule === 'evenodd'));

  // Vertical text outlines
  const vOutlines = convertTextToOutlines({
    ...sampleText,
    verticalText: true,
    text: 'VAI',
    textDecoration: 'none',
    strikethrough: false,
    rotation: 0,
  });
  assert.equal(vOutlines.length, 3);
  assert.ok(getObjectBounds(vOutlines[2]).y > getObjectBounds(vOutlines[0]).y);

  // Find & Replace across objects
  const t2: VectorText = {
    ...sampleText,
    id: 'txt_fr_2',
    text: 'Promo Vektor 2025 dan vektor lama',
  };
  const countCase = countTextMatches([sampleText, t2], 'Vektor', { matchCase: true, wholeWord: true });
  assert.equal(countCase.totalMatches, 1);

  const replaced = findAndReplaceInObjects([sampleText, t2], 'Vektor', 'Studio', {
    matchCase: false,
    wholeWord: true,
  });
  assert.equal(replaced.replacedCount, 2);
  const updatedT2 = replaced.objects.find((o) => o.id === 'txt_fr_2') as VectorText;
  assert.equal(updatedT2.text, 'Promo Studio 2025 dan Studio lama');
});

test('colorManagement: ICC Lab/CMYK conversion, soft proofing, gamut detection, and binary ICC parser', () => {
  // Neon green is out-of-gamut on Coated/Uncoated CMYK press profiles
  assert.equal(isOutOfGamut('#00FF00', 'fogra39', 'relative-colorimetric'), true);
  assert.equal(isOutOfGamut('#334155', 'fogra39', 'relative-colorimetric'), false);

  const proofedNeon = softProofHex('#00FF00', 'uncoated', 'relative-colorimetric');
  assert.notEqual(proofedNeon, '#00FF00', 'Soft proofing should compress out-of-gamut neon green');

  const cmyk = hexToCmykIcc('#2F80ED', 'fogra39', 'relative-colorimetric');
  assert.equal(cmyk.length, 4);
  assert.ok(cmyk[0] > 40 && cmyk[3] >= 0, 'Brand blue should carry substantial cyan ink');
  const roundHex = cmykIccToHex(cmyk[0], cmyk[1], cmyk[2], cmyk[3], 'fogra39');
  assert.ok(roundHex.startsWith('#') && roundHex.length === 7);

  // HSB, Grayscale & Tint utilities
  const [h, s, b] = hexToHsb('#FF0000');
  assert.equal(h, 0);
  assert.equal(s, 100);
  assert.equal(b, 100);
  assert.equal(hsbToHex(120, 100, 100), '#00FF00');
  assert.equal(grayscalePctToHex(100), '#000000');
  assert.equal(hexToGrayscalePct('#FFFFFF'), 0);
  assert.equal(applyTintToHex('#000000', 50), '#808080');

  const triadic = generateColorHarmony('#2F80ED', 'triadic');
  assert.equal(triadic.length, 5);
  assert.equal(new Set(triadic).size, 5);

  // Synthetic valid ICC v2 binary with 'acsp' signature, CMYK/Lab & 'desc' tag
  const buf = new Uint8Array(200);
  const view = new DataView(buf.buffer);
  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) buf[offset + i] = str.charCodeAt(i);
  };
  view.setUint32(0, 200, false);
  writeAscii(16, 'CMYK');
  writeAscii(20, 'Lab ');
  writeAscii(36, 'acsp');
  view.setUint32(128, 1, false); // 1 tag
  writeAscii(132, 'desc');
  view.setUint32(136, 150, false); // tag offset
  view.setUint32(140, 40, false); // tag size
  writeAscii(150, 'desc');
  view.setUint32(158, 14, false); // string len incl null
  writeAscii(162, 'Custom Offset');

  const parsedIcc = parseIccProfileBytes(buf, 'custom_offset.icc');
  assert.equal(parsedIcc.colorSpace, 'CMYK');
  assert.equal(parsedIcc.pcs, 'Lab');
  assert.equal(parsedIcc.name, 'Custom Offset');

  assert.throws(() => parseIccProfileBytes(new Uint8Array(64), 'bad.icc'));
});

test('colorManagement: global swatch live propagation, .ASE round-trip, and CMYK/Spot plate separations', () => {
  const doc = createStarterDocument();
  doc.swatches = [...DEFAULT_SWATCHES];
  const rect = {
    id: 'sw_rect',
    type: 'rect' as const,
    name: 'Brand Box',
    x: 20,
    y: 20,
    width: 100,
    height: 100,
    rx: 0,
    fill: '#2F80ED',
    fillSwatchId: 'sw_global_blue',
    fillTint: 50,
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: doc.layers[0].id,
  };
  doc.objects = [rect];

  const updatedDoc = updateSwatchInDocument(doc, {
    id: 'sw_global_blue',
    name: 'Global Brand Red',
    hex: '#FF0000',
    cmyk: [0, 99, 98, 0],
    type: 'global',
  });
  const linkedObj = updatedDoc.objects.find((o) => o.id === 'sw_rect')!;
  assert.equal(linkedObj.fill, applyTintToHex('#FF0000', 50));

  // Binary .ASE export & parse round-trip
  const aseBytes = exportSwatchesToAse(DEFAULT_SWATCHES.slice(0, 6));
  const parsedSwatches = parsePaletteFile(aseBytes, 'studio.ase');
  assert.equal(parsedSwatches.length, 6);
  assert.equal(parsedSwatches[0].name, DEFAULT_SWATCHES[0].name);
  assert.equal(parsedSwatches[4].type, 'global');

  // Separations preview: single C plate renders grayscale film; disabled spot renders paper white
  const cyanPlate = computeSeparationColor('#00AEEF', {
    enabled: true,
    c: true,
    m: false,
    y: false,
    k: false,
    spots: {},
  });
  assert.equal(cyanPlate.slice(1, 3), cyanPlate.slice(3, 5), 'Single plate separation should render grayscale film');

  const cutSpot = DEFAULT_SWATCHES.find((s) => s.id === 'sw_spot_cut')!;
  const hiddenSpot = computeSeparationColor(
    cutSpot.hex,
    { enabled: true, c: true, m: true, y: true, k: true, spots: { [cutSpot.id]: false } },
    'fogra39',
    'relative-colorimetric',
    [],
    cutSpot
  );
  assert.equal(hiddenSpot, '#FFFFFF');
});

test('prepress: unit conversions, preflight checks, and print marks SVG/PDF export', () => {
  // 25.4 mm == 72 pt == 1 inch
  assert.ok(Math.abs(unitToPx(25.4, 'mm') - 72) < 0.01);
  assert.ok(Math.abs(pxToUnit(72, 'mm') - 25.4) < 0.01);
  assert.ok(Math.abs(unitToPx(1, 'in') - 72) < 0.01);
  assert.ok(Math.abs(unitToPx(1, 'pica') - 12) < 0.01);

  const doc = createStarterDocument();
  doc.printSettings = {
    ...DEFAULT_PRINT_SETTINGS,
    unit: 'mm',
    bleedPx: 0,
    showBleed: false,
  };
  // Force an edge-bleeding shape + hairline stroke + out-of-gamut neon fill alongside live text
  doc.objects.push({
    id: 'pf_edge',
    type: 'rect',
    name: 'Edge Banner',
    x: 0,
    y: 0,
    width: 120,
    height: 80,
    rx: 0,
    fill: '#00FF00',
    stroke: '#111827',
    strokeWidth: 0.2,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: doc.layers[0].id,
  });

  const report = runPreflightCheck(doc);
  assert.ok(report.errors >= 1, 'Starter document with live text should flag LIVE_FONT_NOT_OUTLINED');
  assert.ok(report.issues.some((i) => i.code === 'LIVE_FONT_NOT_OUTLINED'));
  assert.ok(report.issues.some((i) => i.code === 'INSUFFICIENT_BLEED'));
  assert.ok(report.issues.some((i) => i.code === 'OUT_OF_GAMUT_COLOR'));
  assert.ok(report.issues.some((i) => i.code === 'HAIRLINE_STROKE'));
  assert.ok(report.score < 100);

  // Print marks SVG & PDF export
  doc.printSettings.bleedPx = unitToPx(3, 'mm');
  const svgPrint = exportToSvg(doc, undefined, { includePrintMarks: true, includeBleed: true });
  assert.ok(svgPrint.includes('data-print-marks="true"'));
  assert.ok(svgPrint.includes('id="PrintMarks"'));

  const pdfPrint = new TextDecoder().decode(
    exportToPdf(doc, { includePrintMarks: true, includeBleed: true })
  );
  assert.ok(pdfPrint.includes('/BleedBox'));
  assert.ok(pdfPrint.includes('/TrimBox'));
  assert.ok(pdfPrint.includes('/GSop'));
});





