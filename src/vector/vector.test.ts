import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { zipSync, zlibSync } from 'fflate';
import {
  alignObjects,
  arrangeObjects,
  cmykToHex,
  computeWheelViewportUpdate,
  convertObjectToPath,
  createOffsetPath,
  createOffsetPaths,
  deleteAnchorPoint,
  flipObjects,
  getObjectBounds,
  getPointsBounds,
  getRotatedObjectAABB,
  insertAnchorPoint,
  joinSelectedPaths,
  openPath,
  pathToSvgD,
  pointsToSvgPath,
  reversePathDirection,
  rotateObjectAroundPivot,
  rotateObjectsAroundPivot,
  scaleObjectToBounds,
  simplifyPath,
  splitPathAtSegment,
  svgPathToSubpaths,
  toggleAnchorSmooth,
  translateObject,
  averageAnchorPoints,
  closePath,
  generateSpiralPath,
  invertSelection,
  selectAllTextObjects,
  selectSameFillColor,
  selectSameStrokeColor,
  roundCornerAtAnchor,
  translateSelectedAnchors,
  findObjectsMatchingStyle,
  findObjectsIntersectingPolygon,
} from './geometry';
import opentype from 'opentype.js';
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
  WARP_PRESETS,
  applyEnvelopeToObject,
  applyEnvelopeWarpToObjects,
  applyLiquifyBrushStep,
  applyQuadTransform,
  boxToQuad,
  buildPerspectivePresetQuad,
  createDefaultEnvelopeMeshPoints,
  expandEnvelopeObject,
  releaseEnvelopeObject,
  releaseEnvelopeObjects,
} from './distortion';
import {
  addMeshCol,
  addMeshRow,
  createGradientMeshFromObject,
  expandGradientMeshToPaths,
  generateGradientMeshPatches,
  removeMeshCol,
  removeMeshRow,
  updateMeshNode,
} from './gradientMesh';
import {
  encodeRgbaToTiff,
  exportToAi,
  exportToDxf,
  exportToEps,
  exportToJson,
  exportToPdf,
  exportToPdfX,
  exportToPlt,
  exportToSvg,
  isBaselinePdfSafeJpeg,
} from './fileExporters';
import {
  computeEan13CheckDigit,
  createVectorBarcodeOrQr,
  encodeCode128B,
  encodeEan13,
  encodeQrCode,
} from './barcodeQr';
import { parseVectorFile } from './fileParsers';
import { createStarterDocument, SAMPLE_FILES } from './samples';
import {
  applyGraphicStyleToObjects,
  captureGraphicStyleFromObject,
  createPatternFromSelection,
  createSymbolFromSelection,
  DEFAULT_GRAPHIC_STYLES,
  DEFAULT_SYMBOL_LIBRARY,
  expandPatternFillToObjects,
  expandSymbolInstance,
  instantiateSymbol,
  resolveSymbolItemsTransformed,
} from './assets';
import {
  applyStrokePatchToObjects,
  buildColorGuidePalette,
  createGradientFromBase,
  createInitialFloatingPanelsState,
  hasAnyOpenFloatingPanel,
  reverseGradientStops,
  toggleFloatingPanelState,
} from './windowPanels';
import { IMAGE_TRACE_PRESETS, computeEffectiveDpi, traceRasterBufferToPaths } from './imageTrace';
import { buildDocumentAssetManifest, migrateVectorDocument, serializeProjectDocument } from './documentSerializer';
import {
  SpatialQuadtree,
  boundsIntersect,
  computeViewportWorldBounds,
  cullObjectsToViewport,
  generateSyntheticBenchmarkObjects,
  runSpatialAndRenderBenchmark,
} from './spatialIndex';
import {
  createSnapshotRecord,
  loadHistoryDepth,
  parseWorkspacePayload,
  pruneSnapshotList,
  saveHistoryDepth,
} from './workspaceStorage';
import { executeWorkerRequest } from './workerHandler';
import {
  DEFAULT_FONT_LIBRARY,
  FONT_WEIGHT_OPTIONS,
  ILLUSTRATOR_FONT_SIZE_PRESETS,
  applyOpenTypeCase,
  classifyFontCategory,
  computePathTextGlyphPlacements,
  computeTextEditOverlayGeometry,
  computeThreadedTextLayout,
  convertTextToOutlines,
  countTextMatches,
  createTextOnPathFromObject,
  findAndReplaceInObjects,
  getRegisteredOpenTypeFontEntry,
  getThreadedTextDisplayText,
  hitTestTextCharIndex,
  isTypeTool,
  measureStringAdvance,
  mergeFontLibraries,
  parseFontBufferInfo,
  registerOpenTypeFontFromBase64,
  wrapAreaTextLines,
} from './typography';
import {
  applyPenDragHandles,
  commitPenDraftPoints,
  computePenRubberBandD,
  createEmptyPenDraftState,
  redoPenDraft,
  retractLastPenHandleOut,
  snapAngle45,
  undoPenDraft,
} from './penTool';
import { CURRENT_DOCUMENT_SCHEMA_VERSION, ToolId, VectorObject, VectorPath, VectorText } from './types';
import {
  applyTintToHex,
  buildSyntheticIccProfileBytes,
  cmykIccToHex,
  computeSeparationColor,
  DEFAULT_SWATCHES,
  evaluateIccLutTable,
  exportSwatchesToAse,
  extractPaletteColors,
  generateColorHarmony,
  grayscalePctToHex,
  hexToCmykIcc,
  hexToGrayscalePct,
  hexToHsb,
  hexToRgb255,
  hsbToHex,
  isOutOfGamut,
  normalizeHex,
  parseIccProfileBytes,
  parsePaletteFile,
  recolorObjectsPalette,
  rgb255ToHex,
  softProofHex,
  updateSwatchInDocument,
} from './colorManagement';
import {
  DEFAULT_PRINT_SETTINGS,
  pxToUnit,
  runPreflightCheck,
  unitToPx,
} from './prepress';
import {
  applyStepAndRepeat,
  autoNestObjectsToArtboard,
  createCutContourFromSelection,
  DIE_LINE_TEMPLATES,
  generateDieLinePackagingTemplate,
} from './printSign';
import {
  BUILTIN_PLUGINS,
  executePlugin,
  MARKETPLACE_PLUGINS,
  VektorPluginManifest,
} from './pluginApi';
import {
  applyIdempotentDelta,
  computeObjectDelta,
  pickCollabColor,
  sanitizeRoomId,
} from './collabSync';
import {
  buildFirestoreSafeId,
  isValidFirestoreDocId,
  prepareFirestoreDocumentPayload,
  stripUndefinedDeep,
} from './cloudWorkspace';
import {
  APP_BUILD,
  APP_VERSION,
  compareSemver,
  deriveBuildNumber,
  parseGitHubRepoSlug,
  pickWindowsInstallerAsset,
  resolveDesktopTitlebarLayout,
} from './appUpdater';
import {
  BRAND_INFO,
  buildBrandLogoSvg,
  buildIcoFromPngEntries,
} from './brandAssets';
import {
  applyDrawInsideInsertion,
  applyMoveTransformDialog,
  applyPowerDuplicateDelta,
  applyReflectTransformDialog,
  applyScaleTransformDialog,
  applyShearTransformDialog,
  computeSelectionDelta,
  cleanUpObjects,
  convertObjectsToTargetShape,
  createDimensionCalloutObjects,
  createUnifiedSilhouetteOutline,
  distributeObjects,
  executeOffsetPathObjects,
  formatDocumentTabTitle,
  generateContourSeries,
  getSelectionTypeLabel,
  pasteObjectsAtTarget,
  placeObjectsOnPath,
  scaleProportionalDimensions,
  selectSameFillAndStroke,
  selectSameOpacity,
  selectSameStrokeWeight,
  simplifyPathWithOptions,
  splitObjectsIntoGrid,
  transformEachObjects,
} from './precisionTools';
import {
  createNestedGroup,
  createSublayerInList,
  getGroupAncestors,
  isObjectEffectivelyLocked,
  isObjectEffectivelyVisible,
  resolveSelectableGroupForObject,
  ungroupNestedSelection,
} from './hierarchy';
import {
  applyLiveGeometryEffects,
  buildPerspectiveGridLines,
  buildStrokeAlignPaths,
  computeObjectArrowheads,
  createDefaultPerspectiveGrid,
  generate3DExtrudePaths,
  generateFreeformGradientPatches,
  generateRepeaterInstances,
  getEffectiveAppearance,
  snapPointToPerspectivePlane,
  syncPrimaryStyleFromAppearance,
} from './advancedEffects';
import {
  createMacroRecord,
  createMacroStep,
  executeMacroPlayback,
  generateVectorGraphObjects,
  parseMacrosJson,
  serializeMacrosJson,
} from './graphAndMacro';
import {
  DEFAULT_SMART_DESIGN_CONFIG,
  buildSmartCircularBadgeObjects,
  getSmartDesignDiameterPx,
  parseSmartDesignPrompt,
  renderSmartBadgePreviewSvg,
} from './smartDesign';
import {
  QUICK_COLORS_3D,
  computeDominantFabricHexFromRgba,
  computeGarmentDyeRgb,
  detectGarmentType3D,
  getCameraPresetForSide,
  getFabricMaterialParams,
  getGarmentPrintBox3D,
  getPanelForSide,
  getStudioBackdropConfig,
  hexToRgb,
  isLightHexColor,
  mapPlacementToPanelRect,
  resolveGarmentColorHex,
  stepTurntableAngle,
} from './mockup3d';
import { TOOL_CURSORS, resolveCanvasToolCursor } from '../components/toolCursors';
import {
  DEFAULT_SHORTCUTS,
  SHORTCUT_CATEGORIES,
  buildShortcutPresetMap,
  detectActivePreset,
  findShortcutConflicts,
  formatEventCombo,
  formatShortcutCheatSheetText,
  matchEventToShortcutAction,
  normalizeShortcutCombo,
} from './shortcuts';
import {
  BUILTIN_MOCKUP_TEMPLATES,
  CURATED_CITITEX_WEB_PRODUCTS,
  CititexOrderSlot,
  MOCKUP_SIDE_GROUPS,
  buildCititexAssetUrl,
  buildCititexExportFilename,
  buildEditableCanvasMockupObjects,
  computeArtworkPlacementRect,
  computeArtworkPrintCm,
  computeCititexProofLayout,
  computeMultiSideRowLayout,
  computeMultiSideSheetLayout,
  findRecommendedTemplateForSide,
  formatCititexProformaSummary,
  formatMultiSideCititexSummary,
  getCititexColorHex,
  getDefaultSideMeta,
  getPresetForMockupSide,
  getQuickPlacementPreset,
  inferMockupMetaFromFilename,
  isAllowedCititexAssetUrl,
  isLightGarmentColorName,
  mapCititexSideToMockupSide,
  mergeCititexCatalogWithSitemap,
  normalizeCititexImageRequestUrl,
  parseCititexSitemapXml,
} from './cititexMockup';
import {
  applyDefaultColorsToObjects,
  clampShapeSides,
  computeSelectionResizeBox,
  constrainDeltaAxis45,
  describeSelectionExpandability,
  expandSelectionObjects,
  findNearestSegmentIndexOnPath,
  generateArcPath,
  generatePolarGridPaths,
  generateRectGridPaths,
  ILLUSTRATOR_DEFAULT_FILL,
  ILLUSTRATOR_DEFAULT_STROKE,
  ILLUSTRATOR_DEFAULT_STROKE_WIDTH,
  ILLUSTRATOR_DEFAULT_TEXT_FILL,
  reflectObjectsAcrossAxis,
  resolveNewTextFill,
  resolveStrokePaint,
  scaleObjectsAroundPivot,
  shearObjectsAroundPivot,
  smoothVectorPath,
} from './illustratorTools';
import { DEFAULT_PATTERN_LIBRARY } from './assets';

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

import {
  applyPathfinder,
  computeSmartGuides,
  createCompoundShape,
  expandCompoundShape,
  simplifyAndSmoothPoints,
  updateCompoundShapeOp,
} from './pathfinder';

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

test('assets: symbols, graphic styles, pattern maker, and pattern expansion work end-to-end', () => {
  const doc = createStarterDocument();
  const rect = {
    id: 'as_rect',
    type: 'rect' as const,
    name: 'Tile Base',
    x: 40,
    y: 40,
    width: 60,
    height: 40,
    rx: 6,
    fill: '#4F46E5',
    stroke: '#1E1B4B',
    strokeWidth: 2,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: doc.layers[0].id,
  };

  // Symbol creation, instantiation, scaling & rotated expansion
  const symDef = createSymbolFromSelection([rect], ['as_rect'], 'Badge Uji', 'Lencana');
  assert.ok(symDef);
  assert.equal(symDef!.items.length, 1);
  const inst = instantiateSymbol(DEFAULT_SYMBOL_LIBRARY[0], 200, 200, doc.layers[0].id, 1.5, 45);
  assert.equal(inst.type, 'symbol');
  const resolved = resolveSymbolItemsTransformed(inst, DEFAULT_SYMBOL_LIBRARY[0]);
  assert.equal(resolved.length, DEFAULT_SYMBOL_LIBRARY[0].items.length);
  const expandedSym = expandSymbolInstance(inst, DEFAULT_SYMBOL_LIBRARY[0]);
  assert.equal(expandedSym.length, DEFAULT_SYMBOL_LIBRARY[0].items.length);
  assert.ok(expandedSym.every((o) => o.type !== 'symbol' && Boolean(o.groupId)));

  // Graphic style capture & apply
  const styled = applyGraphicStyleToObjects([rect], ['as_rect'], DEFAULT_GRAPHIC_STYLES[0]);
  assert.equal(styled[0].fill, DEFAULT_GRAPHIC_STYLES[0].fill);
  assert.ok(styled[0].effects?.dropShadow?.enabled);
  const captured = captureGraphicStyleFromObject(styled[0], 'Style Tersimpan');
  assert.equal(captured.fill, DEFAULT_GRAPHIC_STYLES[0].fill);

  // Pattern maker (grid & brick-row) + pattern fill expansion
  const gridPat = createPatternFromSelection([rect], ['as_rect'], {
    name: 'Pola Grid',
    tileType: 'grid',
    spacingX: 10,
    spacingY: 10,
    background: '#EEF2FF',
  });
  assert.ok(gridPat);
  assert.equal(gridPat!.tileWidth, 70);
  const brickPat = createPatternFromSelection([rect], ['as_rect'], {
    name: 'Pola Bata',
    tileType: 'brick-row',
    spacingX: 8,
    spacingY: 8,
  });
  assert.ok(brickPat && brickPat.items.length === 3);

  const bigBox = { ...rect, id: 'pat_target', x: 0, y: 0, width: 180, height: 140 };
  const expandedPat = expandPatternFillToObjects(bigBox, gridPat!, doc.layers[0].id);
  assert.ok(expandedPat.length >= 4, 'Expanding pattern fill should emit background + tiled objects');
});

test('imageTrace: computes effective DPI and traces raster buffers in color and bw modes', () => {
  // 300x300 px placed at 72x72 pt (1x1 inch) -> 300 DPI
  assert.equal(computeEffectiveDpi(300, 300, 72, 72), 300);
  assert.equal(computeEffectiveDpi(150, 300, 144, 72), 75);

  // Build synthetic 48x48 RGBA raster buffer: white background + centered 20x20 blue square
  const w = 48;
  const h = 48;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const inSquare = x >= 14 && x < 34 && y >= 14 && y < 34;
      data[idx] = inSquare ? 37 : 255;
      data[idx + 1] = inSquare ? 99 : 255;
      data[idx + 2] = inSquare ? 235 : 255;
      data[idx + 3] = 255;
    }
  }

  const colorTrace = traceRasterBufferToPaths(
    { width: w, height: h, data },
    { x: 100, y: 100, width: 120, height: 120 },
    {
      preset: 'logo',
      maxColors: 4,
      threshold: 128,
      pathTightness: 80,
      corners: 50,
      noiseMinArea: 4,
      ignoreWhite: true,
    },
    'layer_1'
  );
  assert.ok(colorTrace.paths.length >= 1, 'Color trace with ignoreWhite should produce at least 1 vector path');
  assert.ok(colorTrace.paths.every((p) => p.type === 'path' && p.closed));
  assert.ok(colorTrace.palette.length >= 1);

  const bwTrace = traceRasterBufferToPaths(
    { width: w, height: h, data },
    { x: 0, y: 0, width: 96, height: 96 },
    {
      preset: 'bw',
      maxColors: 2,
      threshold: 180,
      pathTightness: 75,
      corners: 40,
      noiseMinArea: 4,
      ignoreWhite: true,
    },
    'layer_1'
  );
  assert.ok(bwTrace.paths.length >= 1);
  assert.equal(bwTrace.paths[0].fill, '#111827');
});

test('gradientMesh: add/remove rows and cols plus Coons Bezier handle deformation', () => {
  const rect = {
    id: 'gm_rc',
    type: 'rect' as const,
    name: 'Mesh Box',
    x: 0,
    y: 0,
    width: 120,
    height: 120,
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
  let obj = createGradientMeshFromObject(rect, 2, 2);
  assert.equal(obj.gradientMesh?.rows, 2);
  assert.equal(obj.gradientMesh?.cols, 2);

  obj = addMeshRow(obj);
  assert.equal(obj.gradientMesh?.rows, 3);
  assert.equal(obj.gradientMesh?.nodes.length, 6);

  obj = addMeshCol(obj);
  assert.equal(obj.gradientMesh?.cols, 3);
  assert.equal(obj.gradientMesh?.nodes.length, 9);

  // Add Bezier curve handle on mn_0_0 and ensure Coons patch bends interior coordinates
  const straightPatches = generateGradientMeshPatches(obj.gradientMesh!, 4);
  const curvedObj = updateMeshNode(obj, 'mn_0_0', {
    handleRight: { dx: 20, dy: -30 },
  });
  const curvedPatches = generateGradientMeshPatches(curvedObj.gradientMesh!, 4);
  assert.notDeepEqual(curvedPatches[0].points, straightPatches[0].points);

  obj = removeMeshRow(obj);
  obj = removeMeshCol(obj);
  assert.equal(obj.gradientMesh?.rows, 2);
  assert.equal(obj.gradientMesh?.cols, 2);
});

test('documentSerializer: schemaVersion, assetManifest, and lossless .vektor.json round-trip migration', () => {
  const doc = createStarterDocument();
  doc.artboards = [
    { id: 'ab_1', name: 'Utama', x: 0, y: 0, width: 900, height: 640, background: '#FFFFFF' },
    { id: 'ab_2', name: 'Kedua', x: 960, y: 0, width: 400, height: 400, background: '#F8FAFC' },
  ];
  doc.guides = [{ id: 'g_1', orientation: 'vertical', pos: 450 }];

  const serialized = serializeProjectDocument(doc);
  assert.equal(serialized.schemaVersion, CURRENT_DOCUMENT_SCHEMA_VERSION);
  assert.ok(serialized.colorProfile);
  assert.ok((serialized.assetManifest?.fonts.length ?? 0) >= 1);

  const jsonStr = exportToJson(doc);
  const parsed = parseVectorFile(jsonStr, 'Proyek_Lengkap.vektor.json');
  assert.equal(parsed.schemaVersion, CURRENT_DOCUMENT_SCHEMA_VERSION);
  assert.equal(parsed.artboards?.length, 2);
  assert.equal(parsed.guides?.length, 1);

  // Legacy v1 document without schemaVersion/swatches/printSettings migrates cleanly
  const legacyV1 = {
    id: 'legacy_1',
    title: 'Dokumen Lama',
    artboard: { name: 'A4', width: 595, height: 842, background: '#FFFFFF' },
    layers: [],
    objects: [doc.objects[0]],
  };
  const migrated = migrateVectorDocument(legacyV1);
  assert.equal(migrated.schemaVersion, CURRENT_DOCUMENT_SCHEMA_VERSION);
  assert.equal(migrated.artboards?.length, 1);
  assert.ok((migrated.swatches?.length ?? 0) >= 4);
  assert.ok(migrated.printSettings);
  assert.ok(buildDocumentAssetManifest(migrated));
});

test('phase7 exchange: exportToPdfX emits OutputIntents, GTS_PDFX, and Info dictionary', () => {
  const doc = createStarterDocument();
  const pdfX1a = new TextDecoder().decode(exportToPdfX(doc, 'PDF/X-1a:2001', { includePrintMarks: true }));
  assert.ok(pdfX1a.startsWith('%PDF-1.4'));
  assert.ok(pdfX1a.includes('/OutputIntents'));
  assert.ok(pdfX1a.includes('/S /GTS_PDFX'));
  assert.ok(pdfX1a.includes('/GTS_PDFXVersion (PDF/X-1a:2001)'));
  assert.ok(pdfX1a.includes('/Trapped /False'));
  assert.ok(pdfX1a.includes('/Info '));

  const pdfX4 = new TextDecoder().decode(exportToPdfX(doc, 'PDF/X-4'));
  assert.ok(pdfX4.includes('/GTS_PDFXVersion (PDF/X-4)'));
  assert.ok(pdfX4.includes('/BleedBox'));
});

test('phase7 exchange: DXF R12 export and import round-trip preserves polylines, CAD entities, and layers', () => {
  const doc = createStarterDocument();
  const dxf = exportToDxf(doc);
  assert.ok(dxf.includes('$ACADVER\n1\nAC1009'));
  assert.ok(dxf.includes('POLYLINE'));
  assert.ok(dxf.includes('TEXT'));

  const imported = parseVectorFile(dxf, 'rencana_potong.dxf');
  assert.ok(imported.objects.length >= 2);
  assert.ok(imported.layers.length >= 1);

  // Explicit CAD entities: LWPOLYLINE, CIRCLE, ARC, LINE
  const cadSample = [
    '0', 'SECTION', '2', 'ENTITIES',
    '0', 'CIRCLE', '8', 'Cutting', '10', '100', '20', '200', '40', '40',
    '0', 'LINE', '8', 'Cutting', '10', '10', '20', '20', '11', '80', '21', '90',
    '0', 'LWPOLYLINE', '8', 'Frame', '70', '1',
    '10', '0', '20', '0', '10', '50', '20', '0', '10', '50', '20', '50', '10', '0', '20', '50',
    '0', 'ARC', '8', 'Detail', '10', '150', '20', '150', '40', '30', '50', '0', '51', '180',
    '0', 'ENDSEC', '0', 'EOF',
  ].join('\n');
  const parsedCad = parseVectorFile(cadSample, 'cad_entities.dxf');
  assert.equal(parsedCad.objects.length, 4);
  assert.ok(parsedCad.objects.some((o) => o.type === 'ellipse'));
  assert.ok(parsedCad.objects.some((o) => o.type === 'path' && o.closed));
  assert.ok(parsedCad.layers.some((l) => l.name === 'Cutting'));
});

test('phase7 exchange: encodeRgbaToTiff writes valid Little-Endian baseline RGBA TIFF 6.0', () => {
  const width = 3;
  const height = 2;
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i] = 255;
    rgba[i + 1] = 128;
    rgba[i + 2] = 64;
    rgba[i + 3] = 200;
  }
  const tiff = encodeRgbaToTiff(rgba, width, height);
  const expectedStripOffset = 8 + (2 + 10 * 12 + 4) + 8;
  assert.equal(tiff.length, expectedStripOffset + width * height * 4);
  assert.equal(tiff[0], 0x49);
  assert.equal(tiff[1], 0x49);
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  assert.equal(view.getUint16(2, true), 42);
  assert.equal(view.getUint32(4, true), 8);
  assert.equal(view.getUint16(8, true), 10);
  // Check pixel payload at stripOffset
  assert.equal(tiff[expectedStripOffset], 255);
  assert.equal(tiff[expectedStripOffset + 1], 128);
  assert.equal(tiff[expectedStripOffset + 2], 64);
  assert.equal(tiff[expectedStripOffset + 3], 200);
});

test('phase7 tools: generateSpiralPath produces open smooth Archimedean spiral', () => {
  const spiral = generateSpiralPath(300, 200, 100, 3, 'layer_1', '#2563EB', 3);
  assert.equal(spiral.type, 'path');
  assert.equal(spiral.closed, false);
  assert.equal(spiral.stroke, '#2563EB');
  assert.equal(spiral.strokeWidth, 3);
  assert.ok(spiral.points.length >= 25);
  assert.equal(spiral.points[0].x, 300);
  assert.equal(spiral.points[0].y, 200);
  assert.ok(spiral.points[Math.floor(spiral.points.length / 2)].smooth);
  const last = spiral.points[spiral.points.length - 1];
  const distFromCenter = Math.hypot(last.x - 300, last.y - 200);
  assert.ok(Math.abs(distFromCenter - 100) < 0.5);
});

test('phase7 selection: selectSameFillColor, selectSameStrokeColor, invertSelection & selectAllTextObjects respect locked/hidden layers', () => {
  const layers = [
    { id: 'l_vis', visible: true, locked: false },
    { id: 'l_hid', visible: false, locked: false },
    { id: 'l_lck', visible: true, locked: true },
  ];
  const baseRect = {
    type: 'rect' as const,
    x: 0,
    y: 0,
    width: 40,
    height: 40,
    rx: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
  };
  const objects = [
    { ...baseRect, id: 'r1', name: 'R1', fill: '#FF0000', stroke: '#111111', strokeWidth: 2, layerId: 'l_vis' },
    { ...baseRect, id: 'r2', name: 'R2', fill: '#ff0000', stroke: '#222222', strokeWidth: 2, layerId: 'l_vis' },
    { ...baseRect, id: 'r3', name: 'R3', fill: '#00FF00', stroke: '#111111', strokeWidth: 2, layerId: 'l_vis' },
    { ...baseRect, id: 'r_hid', name: 'RHid', fill: '#FF0000', stroke: '#111111', strokeWidth: 2, layerId: 'l_hid' },
    { ...baseRect, id: 'r_lck', name: 'RLck', fill: '#FF0000', stroke: '#111111', strokeWidth: 2, layerId: 'l_lck' },
    {
      id: 't1',
      type: 'text' as const,
      name: 'Label',
      x: 10,
      y: 80,
      text: 'Halo',
      fontSize: 18,
      fontFamily: 'Inter',
      fontWeight: '600',
      italic: false,
      textAlign: 'left' as const,
      fill: '#00FF00',
      stroke: null,
      strokeWidth: 0,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: 'l_vis',
    },
  ];

  assert.deepEqual(selectSameFillColor(objects, ['r1'], layers), ['r1', 'r2']);
  assert.deepEqual(selectSameStrokeColor(objects, ['r1'], layers), ['r1', 'r3']);
  assert.deepEqual(invertSelection(objects, ['r1', 'r2'], layers), ['r3', 't1']);
  assert.deepEqual(selectAllTextObjects(objects, layers), ['t1']);
});

test('phase8 spatialIndex: Quadtree queryRect matches brute-force scan exactly and culls offscreen objects', () => {
  const objs = generateSyntheticBenchmarkObjects(1200);
  // Tag an offscreen clip sibling pair to ensure clip groups stay intact
  objs[1198] = { ...objs[1198], clipGroupId: 'cg_keep', isClipMask: true };
  objs[0] = { ...objs[0], clipGroupId: 'cg_keep' };

  const qt = SpatialQuadtree.fromObjects(objs);
  assert.equal(qt.size, 1200);

  const queryBox = { x: 120, y: 120, width: 320, height: 260 };
  const qtIds = new Set(qt.queryRect(queryBox).map((e) => e.id));
  const linearIds = new Set(
    objs.filter((o) => boundsIntersect(getObjectBounds(o), queryBox)).map((o) => o.id)
  );
  assert.deepEqual(qtIds, linearIds);

  const ptHits = qt.queryPoint(24, 24, 2);
  assert.ok(ptHits.some((e) => e.id === 'bench_0'));

  const vp = computeViewportWorldBounds({ x: 0, y: 0 }, 1, 500, 400, 40);
  const culled = cullObjectsToViewport(objs, qt, vp, ['bench_999']);
  assert.ok(culled.length < objs.length, 'Offscreen objects should be culled');
  assert.ok(culled.some((o) => o.id === 'bench_999'), 'Selected offscreen object must stay retained');
  assert.ok(culled.some((o) => o.id === 'bench_1198'), 'Clip-mask sibling must stay retained');
});

test('phase8 benchmark: 100 to 10,000 objects Quadtree & viewport culling complete within interactive budget', () => {
  const rows = runSpatialAndRenderBenchmark([100, 1000, 5000, 10000]);
  assert.equal(rows.length, 4);
  const row10k = rows[3];
  assert.equal(row10k.objectCount, 10000);
  assert.ok(row10k.culledCount > 9000, '10,000-object grid should cull >90% offscreen objects');
  assert.ok(row10k.quadtreeQueryMs < 250, `Expected fast 50x Quadtree query on 10k objects, got ${row10k.quadtreeQueryMs}ms`);
});

test('phase8 storage: recovery snapshot creation, pruning, payload restoration & history depth clamping', () => {
  const doc = createStarterDocument();
  const s1 = createSnapshotRecord([doc], doc.id, 'auto');
  const s2 = createSnapshotRecord([doc], doc.id, 'manual', 'Versi Cetak Final');
  assert.equal(s2.label, 'Versi Cetak Final');
  assert.equal(s2.docCount, 1);
  assert.ok(s2.objectCount === doc.objects.length);

  const list = [s1, { ...s2, savedAt: s1.savedAt + 1000 }, { ...s1, id: 's3', savedAt: s1.savedAt + 500 }];
  const pruned = pruneSnapshotList(list, 2);
  assert.equal(pruned.length, 2);
  assert.equal(pruned[0].savedAt, s1.savedAt + 1000);

  const restored = parseWorkspacePayload(s2.payloadJson);
  assert.ok(restored);
  assert.equal(restored!.documents[0].title, doc.title);

  // History depth bounds clamping (10..500)
  assert.equal(saveHistoryDepth(9999), 500);
  assert.equal(saveHistoryDepth(2), 10);
  assert.equal(loadHistoryDepth(), 50); // Node test without localStorage defaults cleanly to 50
});

test('phase8 worker: executeWorkerRequest handles imageTrace, pathfinder, shapeBuilderRegions & exports cleanly', () => {
  const doc = createStarterDocument();

  const svgResp = executeWorkerRequest({
    id: 'w1',
    type: 'export',
    format: 'svg',
    doc,
  });
  assert.equal(svgResp.ok, true);
  if (svgResp.ok && svgResp.payload.type === 'export') {
    assert.ok(typeof svgResp.payload.data === 'string' && svgResp.payload.data.includes('<svg'));
  }

  const dxfResp = executeWorkerRequest({
    id: 'w2',
    type: 'export',
    format: 'dxf',
    doc,
  });
  assert.equal(dxfResp.ok, true);
  if (dxfResp.ok && dxfResp.payload.type === 'export') {
    assert.ok(typeof dxfResp.payload.data === 'string' && dxfResp.payload.data.includes('POLYLINE'));
  }

  const pdfxResp = executeWorkerRequest({
    id: 'w3',
    type: 'export',
    format: 'pdfx',
    doc,
    printOpts: { pdfxStandard: 'PDF/X-4', includeBleed: true },
  });
  assert.equal(pdfxResp.ok, true);
  if (pdfxResp.ok && pdfxResp.payload.type === 'export') {
    assert.ok(pdfxResp.payload.data instanceof Uint8Array);
  }

  // Pathfinder & shapeBuilderRegions via worker
  const rects = [
    {
      id: 'wp1',
      type: 'rect' as const,
      name: 'R1',
      x: 0,
      y: 0,
      width: 60,
      height: 60,
      rx: 0,
      fill: '#2F80ED',
      stroke: null,
      strokeWidth: 0,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: 'l1',
    },
    {
      id: 'wp2',
      type: 'rect' as const,
      name: 'R2',
      x: 30,
      y: 20,
      width: 60,
      height: 60,
      rx: 0,
      fill: '#10B981',
      stroke: null,
      strokeWidth: 0,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: 'l1',
    },
  ];
  const sbResp = executeWorkerRequest({
    id: 'w4',
    type: 'shapeBuilderRegions',
    objects: rects,
    selectedIds: ['wp1', 'wp2'],
  });
  assert.equal(sbResp.ok, true);
  if (sbResp.ok && sbResp.payload.type === 'shapeBuilderRegions') {
    assert.ok(sbResp.payload.result.length >= 2);
  }

  const pfResp = executeWorkerRequest({
    id: 'w5',
    type: 'pathfinder',
    objects: rects,
    selectedIds: ['wp1', 'wp2'],
    op: 'unite',
  });
  assert.equal(pfResp.ok, true);
  if (pfResp.ok && pfResp.payload.type === 'pathfinder') {
    assert.equal(pfResp.payload.result.objects.length, 1);
  }
});

test('phase9 iccLut: parses binary A2B0 (mft1) and B2A0 (mft2) CLUT tables and routes CMYK/Lab conversions', () => {
  const bytes = buildSyntheticIccProfileBytes('Studio Press LUT v2', {
    // Calibrated LUT: green region (nA < 0.55) maps cleanly to high C + high Y
    b2a0Transform: (_nL, nA, _nB) => (nA < 0.55 ? [0.85, 0.05, 0.95, 0.0] : [0.1, 0.85, 0.15, 0.05]),
    gridA2B0: 3,
    gridB2A0: 5,
  });
  const parsed = parseIccProfileBytes(bytes, 'studio_lut.icc');
  assert.equal(parsed.name, 'Studio Press LUT v2');
  assert.ok(parsed.lutData?.a2b0, 'Should extract A2B0 mft1 LUT');
  assert.ok(parsed.lutData?.b2a0, 'Should extract B2A0 mft2 LUT');
  assert.equal(parsed.lutData!.a2b0!.inChannels, 4);
  assert.equal(parsed.lutData!.b2a0!.inChannels, 3);
  assert.ok(parsed.description?.includes('LUT A2B0'));

  const directEval = evaluateIccLutTable(parsed.lutData!.b2a0!, [0.7, 0.2, 0.7]);
  assert.ok(directEval[0] > 0.8 && directEval[2] > 0.9);

  const lutCmyk = hexToCmykIcc('#00C853', parsed.id, 'relative-colorimetric', [parsed]);
  assert.ok(lutCmyk[0] >= 80 && lutCmyk[2] >= 90, `Expected B2A0 LUT green CMYK separation, got ${lutCmyk}`);

  const roundHex = cmykIccToHex(85, 5, 95, 0, parsed.id, 'relative-colorimetric', [parsed]);
  assert.ok(roundHex.startsWith('#') && roundHex.length === 7);
});

test('phase9 printSign: createCutContourFromSelection builds spot CutContour + DieCut overprint contours', () => {
  const doc = createStarterDocument();
  const res = createCutContourFromSelection(
    doc.objects,
    doc.objects.slice(0, 2).map((o) => o.id),
    doc.layers,
    {
      offsetMm: 2.5,
      strokeWidthPt: 0.72,
      uniteSelected: true,
      mode: 'kiss-and-die',
      dieOffsetMm: 3,
    }
  );
  assert.equal(res.contourIds.length, 2);
  assert.ok(res.layers.some((l) => l.name === 'CutContour'));
  const kiss = res.objects.find((o) => o.id === res.contourIds[0]);
  const die = res.objects.find((o) => o.id === res.contourIds[1]);
  assert.ok(kiss && kiss.stroke === '#E11D48' && kiss.strokeSwatchId === 'sw_spot_cut' && kiss.overprintStroke);
  assert.ok(die && die.stroke === '#EC008C' && die.strokeDash === 'dashed' && die.overprintStroke);
});

test('phase9 nesting: applyStepAndRepeat grid & autoNestObjectsToArtboard bin-packing fill sheets cleanly', () => {
  const sticker = {
    id: 'stk_1',
    type: 'rect' as const,
    name: 'Stiker Produk',
    x: 10,
    y: 10,
    width: 120,
    height: 80,
    rx: 8,
    fill: '#2F80ED',
    stroke: '#E11D48',
    strokeWidth: 1,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };

  const sr = applyStepAndRepeat([sticker], ['stk_1'], {
    rows: 2,
    cols: 3,
    gapXMm: 4,
    gapYMm: 4,
    staggerPct: 50,
    includeOriginal: true,
  });
  assert.equal(sr.copyCount, 6);
  assert.equal(sr.objects.length, 6);
  assert.equal(sr.placedIds.length, 6);

  const ab = { id: 'ab_1', name: 'A4', x: 0, y: 0, width: 595, height: 842, background: '#FFFFFF' };
  const nested = autoNestObjectsToArtboard([sticker], ['stk_1'], ab, {
    marginMm: 5,
    spacingMm: 3,
    copies: 0, // auto fill sheet
    allowRotate90: true,
    packMode: 'unit',
  });
  assert.ok(nested.placedCount >= 16, `Expected >=16 stickers nested on A4 sheet, got ${nested.placedCount}`);
  assert.ok(nested.utilizationPct > 20 && nested.utilizationPct <= 100);
});

test('phase9 dieLine: generates all 4 parametric structural packaging templates with CutContour, Crease & Bleed', () => {
  const baseLayers = [{ id: 'l1', name: 'Artwork', color: '#2F80ED', visible: true, locked: false }];
  for (const tpl of DIE_LINE_TEMPLATES) {
    const out = generateDieLinePackagingTemplate(
      tpl.id,
      tpl.defaultParams,
      [],
      baseLayers,
      { x: 40, y: 40 }
    );
    assert.ok(out.addedIds.length >= 3, `Template ${tpl.id} should create multiple Cut/Crease/Bleed objects`);
    assert.ok(out.objects.some((o) => o.metadata?.productionRole === 'CutContour' && o.overprintStroke));
    assert.ok(out.objects.some((o) => o.metadata?.productionRole === 'Crease' && o.strokeDash === 'dashed'));
    assert.ok(out.objects.some((o) => o.metadata?.productionRole === 'Bleed' && o.strokeDash === 'dotted'));
    assert.ok(out.recommendedArtboardPx.width > 100 && out.recommendedArtboardPx.height > 100);
  }
});

test('phase9 pluginApi: executes built-in production plugins and custom sandbox scripts atomically', () => {
  const doc = createStarterDocument();
  const ab = { id: 'ab_1', x: 0, y: 0, ...doc.artboard };
  const firstId = doc.objects[0].id;

  const stickerPlugin = BUILTIN_PLUGINS.find((p) => p.id === 'builtin_sticker_batch')!;
  const stickerRes = executePlugin(stickerPlugin, doc, [firstId], ab, doc.layers[0].id);
  assert.equal(stickerRes.ok, true);
  assert.ok(stickerRes.objects.length > doc.objects.length);
  assert.ok(stickerRes.objects.some((o) => o.strokeSwatchId === 'sw_spot_cut'));

  const palettePlugin = BUILTIN_PLUGINS.find((p) => p.id === 'builtin_palette_legend')!;
  const palRes = executePlugin(palettePlugin, doc, [firstId], ab, doc.layers[0].id);
  assert.equal(palRes.ok, true);
  assert.ok(palRes.objects.some((o) => o.type === 'text' && o.name.startsWith('Hex ')));

  const customPlugin: VektorPluginManifest = {
    id: 'cust_test',
    name: 'Test Custom Script',
    version: '1.0.0',
    author: 'Test',
    category: 'Kustom',
    description: 'Custom test',
    code: `const b = api.getObjectBounds(api.getSelectedObjects()[0]);
      const id = api.addRect({ x: b.x, y: b.y, width: 50, height: 50, fill: '#F59E0B', name: 'BadgeTest' });
      api.setSelection([id]);
      api.notify('Badge ok');`,
  };
  const customRes = executePlugin(customPlugin, doc, [firstId], ab, doc.layers[0].id);
  assert.equal(customRes.ok, true);
  assert.equal(customRes.notice, 'Badge ok');
  assert.equal(customRes.selectedIds.length, 1);

  const badPlugin: VektorPluginManifest = { ...customPlugin, code: `throw new Error('sintaks rusak');` };
  const badResExec = executePlugin(badPlugin, doc, [firstId], ab, doc.layers[0].id);
  assert.equal(badResExec.ok, false);
  assert.equal(badResExec.objects.length, doc.objects.length);
});

test('phase10 hpglPlt: exports CutContour/Crease/Artwork to .PLT with cutOnly filter and imports back cleanly', () => {
  const doc = createStarterDocument();
  const cutRes = createCutContourFromSelection(doc.objects, [doc.objects[0].id], doc.layers, {
    offsetMm: 2,
    strokeWidthPt: 0.72,
    uniteSelected: false,
    mode: 'kiss-cut',
  });
  const docWithCut = { ...doc, layers: cutRes.layers, objects: cutRes.objects };

  const fullPlt = exportToPlt(docWithCut, { cutOnly: false });
  assert.ok(fullPlt.startsWith('IN;'));
  assert.ok(fullPlt.includes('SP1;') && fullPlt.includes('SP3;'));

  const cutOnlyPlt = exportToPlt(docWithCut, { cutOnly: true });
  assert.ok(cutOnlyPlt.includes('SP1;'));
  assert.ok(!cutOnlyPlt.includes('SP3;'));

  const reparsed = parseVectorFile(cutOnlyPlt, 'stiker-cutting.plt');
  assert.equal(reparsed.sourceFormat, 'PLT');
  assert.ok(reparsed.objects.length >= 1);
  assert.equal(reparsed.objects[0].metadata?.productionRole, 'CutContour');
  assert.equal(reparsed.objects[0].overprintStroke, true);

  // Worker PLT route
  const workerRes = executeWorkerRequest({
    id: 'w_plt',
    type: 'export',
    format: 'plt',
    doc: docWithCut,
    printOpts: { pltCutOnly: true },
  });
  assert.equal(workerRes.ok, true);
  if (workerRes.ok && workerRes.payload.type === 'export') {
    assert.ok(typeof workerRes.payload.data === 'string' && workerRes.payload.data.includes('SP1;'));
  }
});

test('phase10 barcode: generates valid Code 128B and EAN-13 check digits as vector geometry', () => {
  // EAN-13 check digit verification: 400638133393 -> check digit 1
  const check = computeEan13CheckDigit('400638133393');
  assert.equal(check, 1); // Official EAN-13 sample 4006381333931
  const ean = encodeEan13('400638133393');
  assert.equal(ean.normalizedValue, '4006381333931');
  assert.equal(ean.modules.length, 95); // Standard EAN-13 always 95 modules (3 + 42 + 5 + 42 + 3)

  const c128 = encodeCode128B('VK-2026');
  assert.equal(c128.normalizedValue, 'VK-2026');
  // Start (11) + 7 chars (77) + Checksum (11) + Stop (13) = 112 modules
  assert.equal(c128.modules.length, 112);

  const vecRes = createVectorBarcodeOrQr({
    symbology: 'ean13',
    value: '400638133393',
    x: 40,
    y: 40,
    layerId: 'l1',
  });
  assert.equal(vecRes.normalizedValue, '4006381333931');
  assert.ok(vecRes.objects.some((o) => o.type === 'path' && o.fillRule === 'nonzero'));
  assert.ok(vecRes.objects.some((o) => o.type === 'text' && o.text.includes('006381') && o.text.includes('333931')));
});

test('phase10 qrCode: encodes ISO/IEC 18004 QR versions 1-4 with finder/timing patterns & compound vector path', () => {
  const qr1 = encodeQrCode('VEKTORAI');
  assert.equal(qr1.version, 1);
  assert.equal(qr1.size, 21);
  // Top-left 7x7 finder outer corners + inner 3x3 dark verification
  assert.equal(qr1.modules[0][0], true);
  assert.equal(qr1.modules[3][3], true);
  assert.equal(qr1.modules[1][1], false);
  // Timing pattern row 6 alternating
  assert.equal(qr1.modules[6][8], true);
  assert.equal(qr1.modules[6][9], false);

  const qr3 = encodeQrCode('https://vektorai.studio/kemasan/batch-2026-09');
  assert.ok(qr3.version >= 3 && qr3.size >= 29);

  const qrVec = createVectorBarcodeOrQr({
    symbology: 'qr',
    value: 'https://vektorai.studio',
    x: 20,
    y: 20,
    moduleSizePx: 5,
    layerId: 'l1',
  });
  const pathObj = qrVec.objects.find((o) => o.type === 'path');
  assert.ok(pathObj && pathObj.type === 'path');
  assert.equal(pathObj.fillRule, 'nonzero');
  assert.ok((pathObj.holes?.length ?? 0) > 20, 'QR should emit merged horizontal dark subpaths');
});

test('phase10 prepress: exempts CutContour from hairline stroke and catches missing overprint/fill', () => {
  const doc = createStarterDocument();
  const abLayer = doc.layers[0].id;
  // Valid CutContour hairline (0.25 pt, overprintStroke: true, fill: null) should NOT raise HAIRLINE_STROKE
  const cleanCutDoc = {
    ...doc,
    objects: [
      {
        id: 'cut_ok',
        type: 'rect' as const,
        name: 'CutContour Sticker',
        x: 60,
        y: 60,
        width: 120,
        height: 80,
        rx: 4,
        fill: null,
        stroke: '#E11D48',
        strokeSwatchId: 'sw_spot_cut',
        strokeWidth: 0.25,
        overprintStroke: true,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId: abLayer,
        metadata: { productionRole: 'CutContour' },
      },
    ],
  };
  const cleanReport = runPreflightCheck(cleanCutDoc);
  assert.equal(cleanReport.issues.some((i) => i.code === 'HAIRLINE_STROKE'), false);
  assert.equal(cleanReport.issues.some((i) => i.code === 'CUTCONTOUR_MISSING_OVERPRINT'), false);

  // Broken CutContour (overprintStroke: false) must trigger CUTCONTOUR_MISSING_OVERPRINT with 1-click fixAction
  const brokenCutDoc = {
    ...cleanCutDoc,
    objects: [
      {
        ...cleanCutDoc.objects[0],
        overprintStroke: false,
        fill: '#FFFFFF',
      },
    ],
  };
  const brokenReport = runPreflightCheck(brokenCutDoc);
  const cutIssue = brokenReport.issues.find((i) => i.code === 'CUTCONTOUR_MISSING_OVERPRINT');
  assert.ok(cutIssue, 'Expected CUTCONTOUR_MISSING_OVERPRINT issue');
  assert.equal(cutIssue?.fixAction, 'fixCutContourOverprint');
});

test('phase6 eps: exports valid PostScript Level 2 EPSF-3.0 and round-trips via parseVectorFile and worker', () => {
  const doc = createStarterDocument();
  const epsText = exportToEps(doc);
  assert.ok(epsText.startsWith('%!PS-Adobe-3.0 EPSF-3.0'));
  assert.ok(epsText.includes('%%BoundingBox:'));
  assert.ok(epsText.includes('%AI5_BeginLayer'));
  assert.ok(!epsText.includes('undefined'), 'EPS output must not contain undefined operators');
  assert.ok(epsText.includes('%%EOF'));

  const reimported = parseVectorFile(new TextEncoder().encode(epsText), 'roundtrip.eps');
  assert.equal(reimported.sourceFormat, 'EPS');
  assert.ok(reimported.objects.length >= 1, 'Expected parsed EPS paths/shapes');

  const workerRes = executeWorkerRequest({
    id: 'w_eps',
    type: 'export',
    format: 'eps',
    doc,
  });
  assert.equal(workerRes.ok, true);
  if (workerRes.ok && workerRes.payload.type === 'export') {
    assert.ok(typeof workerRes.payload.data === 'string' && workerRes.payload.data.includes('%!PS-Adobe-3.0 EPSF-3.0'));
  }
});

test('phase6 psd: decodes layered 8BPS RGB 8-bit PSD and composite flattened fallback into BMP VectorImage layers', () => {
  const pushU16 = (arr: number[], val: number) => {
    arr.push((val >> 8) & 0xff, val & 0xff);
  };
  const pushU32 = (arr: number[], val: number) => {
    arr.push((val >>> 24) & 0xff, (val >>> 16) & 0xff, (val >>> 8) & 0xff, val & 0xff);
  };
  const pushStr = (arr: number[], str: string) => {
    for (let i = 0; i < str.length; i++) arr.push(str.charCodeAt(i) & 0xff);
  };

  // 1) Layered 2x2 PSD
  const layered: number[] = [];
  pushStr(layered, '8BPS');
  pushU16(layered, 1); // version
  layered.push(0, 0, 0, 0, 0, 0); // reserved
  pushU16(layered, 3); // channels
  pushU32(layered, 2); // height
  pushU32(layered, 2); // width
  pushU16(layered, 8); // depth
  pushU16(layered, 3); // RGB mode
  pushU32(layered, 0); // Color Mode Data length
  pushU32(layered, 0); // Image Resources length

  // Layer record + channel pixels
  const layerRecord: number[] = [];
  pushU32(layerRecord, 0); // top
  pushU32(layerRecord, 0); // left
  pushU32(layerRecord, 2); // bottom
  pushU32(layerRecord, 2); // right
  pushU16(layerRecord, 4); // 4 channels (R, G, B, Alpha)
  for (const chId of [0, 1, 2, -1]) {
    const signedId = chId < 0 ? 0xffff : chId;
    pushU16(layerRecord, signedId);
    pushU32(layerRecord, 6); // 2 byte compression (0) + 4 pixels
  }
  pushStr(layerRecord, '8BIMnorm');
  layerRecord.push(200, 0, 0, 0); // opacity, clipping, flags=visible, filler
  pushU32(layerRecord, 12); // extraLen = 4 + 4 + 4
  pushU32(layerRecord, 0); // mask len
  pushU32(layerRecord, 0); // blend ranges len
  layerRecord.push(2, 'B'.charCodeAt(0), 'G'.charCodeAt(0), 0); // Pascal name padded to 4 bytes

  const channelBytes: number[] = [];
  for (const val of [255, 64, 32, 255]) {
    pushU16(channelBytes, 0); // raw compression
    channelBytes.push(val, val, val, val);
  }

  const layerInfoPayload = [0, 1, ...layerRecord, ...channelBytes];
  pushU32(layered, 4 + layerInfoPayload.length); // layerMaskLen
  pushU32(layered, layerInfoPayload.length); // layerInfoLen
  layered.push(...layerInfoPayload);

  const parsedLayered = parseVectorFile(new Uint8Array(layered), 'mockup.psd');
  assert.equal(parsedLayered.sourceFormat, 'PSD');
  assert.equal(parsedLayered.layers.length, 1);
  assert.equal(parsedLayered.layers[0].name, 'BG');
  assert.equal(parsedLayered.objects.length, 1);
  assert.equal(parsedLayered.objects[0].type, 'image');
  if (parsedLayered.objects[0].type === 'image') {
    assert.ok(parsedLayered.objects[0].href.startsWith('data:image/bmp;base64,'));
    assert.equal(parsedLayered.objects[0].width, 2);
    assert.equal(parsedLayered.objects[0].height, 2);
  }

  // 2) Flattened composite 2x2 PSD (no Layer & Mask data)
  const flat: number[] = [];
  pushStr(flat, '8BPS');
  pushU16(flat, 1);
  flat.push(0, 0, 0, 0, 0, 0);
  pushU16(flat, 3);
  pushU32(flat, 2);
  pushU32(flat, 2);
  pushU16(flat, 8);
  pushU16(flat, 3);
  pushU32(flat, 0); // Color Mode Data
  pushU32(flat, 0); // Image Resources
  pushU32(flat, 0); // Layer & Mask empty
  pushU16(flat, 0); // Composite compression=0 (raw)
  flat.push(255, 255, 255, 255, 0, 0, 0, 0, 128, 128, 128, 128);

  const parsedFlat = parseVectorFile(new Uint8Array(flat), 'flattened.psd');
  assert.equal(parsedFlat.sourceFormat, 'PSD');
  assert.equal(parsedFlat.layers[0].name, 'Composite PSD');
  assert.equal(parsedFlat.objects.length, 1);
});

test('phase6 cdr: extracts embedded SVG inside ZIP CDR packages and rejects raw proprietary RIFF CDR clearly', () => {
  const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect x="20" y="30" width="120" height="80" fill="#2F80ED" /></svg>`;
  const zippedCdr = zipSync({
    'content/riffData.cdr': new Uint8Array([0x52, 0x49, 0x46, 0x46]),
    'content/drawing.svg': new TextEncoder().encode(svgContent),
  });

  const parsedCdr = parseVectorFile(zippedCdr, 'kemasan.cdr');
  assert.equal(parsedCdr.sourceFormat, 'CDR (SVG Package)');
  assert.equal(parsedCdr.objects.length, 1);
  assert.equal(parsedCdr.objects[0].type, 'rect');

  const rawRiffCdr = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x20, 0x00, 0x00, 0x00, 0x43, 0x44, 0x52]);
  assert.throws(
    () => parseVectorFile(rawRiffCdr, 'binary.cdr'),
    /format biner proprietary CorelDRAW/i
  );
});

test('phase9 marketplace: executes all catalog marketplace plugins cleanly without errors', () => {
  assert.ok(MARKETPLACE_PLUGINS.length >= 4);
  const doc = createStarterDocument();
  const selIds = doc.objects.slice(0, 2).map((o) => o.id);
  const activeAb = doc.artboards?.[0] ?? {
    id: 'ab_1',
    name: doc.artboard.name,
    x: 0,
    y: 0,
    width: doc.artboard.width,
    height: doc.artboard.height,
    background: doc.artboard.background,
  };
  const layerId = doc.layers[0].id;
  for (const plugin of MARKETPLACE_PLUGINS) {
    const res = executePlugin(plugin, doc, selIds, activeAb, layerId);
    assert.equal(res.ok, true, `Plugin ${plugin.id} failed: ${res.error}`);
    assert.ok(res.notice.length > 0, `Plugin ${plugin.id} should return a notice`);
    assert.ok(res.objects.length >= 0);
  }
});

test('phase9 collabSync: computeObjectDelta and applyIdempotentDelta are idempotent and preserve concurrent additions', () => {
  const doc = createStarterDocument();
  const base = doc.objects.slice(0, 2);
  const addedRect = {
    ...base[0],
    id: 'collab_rect_new',
    name: 'Collab Rect',
  };
  const updatedFirst = {
    ...base[0],
    name: 'Edited Remote Name',
  };
  const next = [updatedFirst, addedRect];

  const delta = computeObjectDelta(base, next);
  assert.deepEqual(delta.deletes, [base[1].id]);
  assert.equal(delta.upserts.length, 2);

  // Applying the same delta twice must be idempotent without duplicating IDs
  const once = applyIdempotentDelta(base, delta.upserts, delta.deletes, delta.orderIds);
  const twice = applyIdempotentDelta(once, delta.upserts, delta.deletes, delta.orderIds);
  assert.equal(once.length, 2);
  assert.equal(twice.length, 2);
  assert.equal(twice[0].name, 'Edited Remote Name');
  assert.equal(twice[1].id, 'collab_rect_new');

  // Preserve a third object created concurrently by another peer
  const concurrent = { ...base[0], id: 'peer_c_shape', name: 'Concurrent Peer Shape' };
  const merged = applyIdempotentDelta(
    [...base, concurrent],
    delta.upserts,
    delta.deletes,
    delta.orderIds
  );
  assert.ok(merged.some((o) => o.id === 'peer_c_shape'));
  assert.equal(sanitizeRoomId('Ruang Tim #1!!'), 'Ruang-Tim--1--');
  assert.ok(pickCollabColor('user_123').startsWith('#'));
});

test('phase9 cloudWorkspace: stripUndefinedDeep and prepareFirestoreDocumentPayload sanitize nested payloads safely', () => {
  const cleaned = stripUndefinedDeep({
    a: 1,
    b: undefined,
    c: [1, undefined, { d: undefined, e: 'ok' }],
    f: Number.POSITIVE_INFINITY,
  });
  assert.equal('b' in cleaned, false);
  assert.deepEqual(cleaned.c, [1, { e: 'ok' }]);
  assert.equal(cleaned.f, 0);

  const safeId = buildFirestoreSafeId('proj', 'doc/invalid@id!');
  assert.equal(isValidFirestoreDocId(safeId), true);

  const doc = createStarterDocument();
  const prepared = prepareFirestoreDocumentPayload(doc);
  assert.equal(prepared.payload.schemaVersion, 2);
  assert.ok(prepared.byteSize > 0 && prepared.byteSize < 950_000);
});

test('phase11 precisionTools: distributeObjects supports edge/center distribution and fixed spacing', () => {
  const baseRect = (id: string, x: number, y: number, width: number, height: number) => ({
    id,
    name: id,
    type: 'rect' as const,
    x,
    y,
    width,
    height,
    rx: 0,
    fill: '#2F80ED',
    stroke: '#111827',
    strokeWidth: 1,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'layer_1',
  });

  const rects = [
    baseRect('r1', 0, 10, 20, 20),
    baseRect('r2', 30, 80, 20, 30),
    baseRect('r3', 100, 200, 20, 10),
  ];
  const ids = ['r1', 'r2', 'r3'];

  const spacedH = distributeObjects(rects, ids, 'space-h');
  assert.equal((spacedH[0] as any).x, 0);
  assert.equal((spacedH[1] as any).x, 50);
  assert.equal((spacedH[2] as any).x, 100);

  const fixedV = distributeObjects(rects, ['r1', 'r2'], 'space-v', undefined, false, 15);
  assert.equal((fixedV[0] as any).y, 10);
  assert.equal((fixedV[1] as any).y, 45);

  const leftDist = distributeObjects(
    [baseRect('a', 10, 0, 20, 20), baseRect('b', 25, 0, 20, 20), baseRect('c', 90, 0, 20, 20)],
    ['a', 'b', 'c'],
    'left'
  );
  assert.equal((leftDist[1] as any).x, 50);
});

test('phase11 precisionTools: transformEachObjects transforms around individual centers and supports copy mode', () => {
  const r1 = {
    id: 't1',
    name: 'Box 1',
    type: 'rect' as const,
    x: 0,
    y: 0,
    width: 20,
    height: 20,
    rx: 0,
    fill: '#2F80ED',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'layer_1',
  };
  const r2 = {
    ...r1,
    id: 't2',
    name: 'Box 2',
    x: 100,
    y: 0,
    width: 40,
    height: 20,
  };

  const scaled = transformEachObjects([r1, r2], ['t1', 't2'], {
    scaleXPercent: 50,
    scaleYPercent: 50,
    moveX: 0,
    moveY: 0,
    rotateDeg: 15,
    reflectX: false,
    reflectY: false,
  });

  const o1 = scaled.objects[0] as any;
  const o2 = scaled.objects[1] as any;
  // Centers (10,10) and (120,10) preserved independently
  assert.equal(o1.width, 10);
  assert.equal(o1.x + o1.width / 2, 10);
  assert.equal(o1.rotation, 15);
  assert.equal(o2.width, 20);
  assert.equal(o2.x + o2.width / 2, 120);

  const copied = transformEachObjects([r1, r2], ['t1', 't2'], {
    scaleXPercent: 100,
    scaleYPercent: 100,
    moveX: 25,
    moveY: 10,
    rotateDeg: 0,
    reflectX: false,
    reflectY: false,
    copy: true,
  });
  assert.equal(copied.objects.length, 4);
  assert.equal(copied.selectedIds.length, 2);
  assert.equal((copied.objects[0] as any).x, 0);
  assert.equal((copied.objects[2] as any).x, 25);
});

test('phase11 precisionTools: computeSelectionDelta and applyPowerDuplicateDelta repeat cumulative steps', () => {
  const before = [
    {
      id: 'p1',
      name: 'Step 0',
      type: 'rect' as const,
      x: 10,
      y: 20,
      width: 40,
      height: 20,
      rx: 0,
      fill: '#2F80ED',
      stroke: null,
      strokeWidth: 0,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: 'layer_1',
    },
  ];
  const after = [
    {
      ...before[0],
      x: 40,
      y: 35,
      rotation: 15,
    },
  ];

  const delta = computeSelectionDelta(before, after, ['p1']);
  assert.ok(delta);
  assert.equal(delta!.dx, 30);
  assert.equal(delta!.dy, 15);
  assert.equal(delta!.dRotation, 15);

  const dup = applyPowerDuplicateDelta(after, ['p1'], delta!);
  assert.equal(dup.objects.length, 2);
  assert.equal(dup.newIds.length, 1);
  const clone = dup.objects[1] as any;
  assert.equal(clone.x, 70);
  assert.equal(clone.y, 50);
  assert.equal(clone.rotation, 30);
});

test('phase11 precisionTools: generateContourSeries and createDimensionCalloutObjects build valid vector geometry', () => {
  const sourceRect = {
    id: 'src_rect',
    name: 'Logo Box',
    type: 'rect' as const,
    x: 100,
    y: 100,
    width: 80,
    height: 50,
    rx: 0,
    fill: '#0000FF',
    stroke: '#111827',
    strokeWidth: 2,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'layer_1',
  };

  const outward = generateContourSeries(sourceRect, {
    direction: 'outward',
    steps: 3,
    offsetPx: 10,
    endFillColor: '#FF0000',
  });
  assert.equal(outward.length, 3);
  // Outward contours ordered back-to-front (largest outer contour first)
  assert.equal(outward[0].fill, '#ff0000');
  const outerW = Math.max(...outward[0].points.map((p) => p.x)) - Math.min(...outward[0].points.map((p) => p.x));
  const innerW = Math.max(...outward[2].points.map((p) => p.x)) - Math.min(...outward[2].points.map((p) => p.x));
  assert.ok(outerW > innerW);

  const dimObjects = createDimensionCalloutObjects({ x: 0, y: 0 }, { x: 96, y: 0 }, 'in', 'layer_1');
  assert.equal(dimObjects.length, 6);
  const textObj = dimObjects.find((o) => o.type === 'text') as VectorText | undefined;
  assert.ok(textObj);
  assert.ok(textObj!.text.includes('in'));
  assert.equal(dimObjects.every((o) => o.groupId === textObj!.groupId), true);
});

test('workerHandler & fileExporters: EPS returns string, SVG respects transparentBg, PDF renders real Shading/ExtGState/PNG-SMask/outlineText', () => {
  const doc = createStarterDocument();

  // 1) EPS through workerHandler must return valid PostScript string
  const epsRes = executeWorkerRequest({
    id: 'w_eps',
    type: 'export',
    format: 'eps',
    doc,
  });
  assert.equal(epsRes.ok, true);
  if (epsRes.ok && epsRes.payload.type === 'export') {
    assert.equal(typeof epsRes.payload.data, 'string');
    assert.ok((epsRes.payload.data as string).startsWith('%!PS-Adobe-3.0 EPSF-3.0'));
  }

  // 2) Transparent SVG omits artboard background rect
  const svgNormal = exportToSvg(doc);
  const svgTransparent = exportToSvg(doc, undefined, { transparentBg: true });
  assert.ok(svgNormal.includes('width="900" height="640" fill="#FFFFFF"'));
  assert.ok(!svgTransparent.includes('width="900" height="640" fill="#FFFFFF"'));

  // 3) PDF ShadingType 2/3, ExtGState /ca /BM /Multiply, Font /F2, outlineTextInPdf, and real PNG /Image XObject
  const pngScanline = new Uint8Array([0, 255, 0, 0, 128, 0, 0, 255, 255, 0, 0, 255]); // 1px? wait: 1x2 RGBA
  // Build valid 2x1 RGBA PNG using fflate zlibSync
  const ihdr = new Uint8Array([
    0, 0, 0, 2, // w=2
    0, 0, 0, 1, // h=1
    8, 6, 0, 0, 0, // 8-bit RGBA
  ]);
  const rawRow = new Uint8Array([0, 255, 0, 0, 128, 0, 0, 255, 255]); // filter=0 + 2 RGBA pixels (one translucent!)
  void pngScanline;
  const idatData = zlibSync(rawRow);
  const makeChunk = (type: string, data: Uint8Array) => {
    const out = new Uint8Array(12 + data.length);
    out[0] = (data.length >>> 24) & 0xff;
    out[1] = (data.length >>> 16) & 0xff;
    out[2] = (data.length >>> 8) & 0xff;
    out[3] = data.length & 0xff;
    out[4] = type.charCodeAt(0);
    out[5] = type.charCodeAt(1);
    out[6] = type.charCodeAt(2);
    out[7] = type.charCodeAt(3);
    out.set(data, 8);
    return out;
  };
  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const c1 = makeChunk('IHDR', ihdr);
  const c2 = makeChunk('IDAT', idatData);
  const c3 = makeChunk('IEND', new Uint8Array(0));
  const pngBytes = new Uint8Array(sig.length + c1.length + c2.length + c3.length);
  let pOff = 0;
  for (const part of [sig, c1, c2, c3]) {
    pngBytes.set(part, pOff);
    pOff += part.length;
  }
  const pngB64 = Buffer.from(pngBytes).toString('base64');

  const richDoc = createStarterDocument();
  richDoc.objects.push(
    {
      id: 'rad_obj',
      type: 'ellipse',
      name: 'Orb',
      cx: 200,
      cy: 200,
      rx: 60,
      ry: 60,
      fill: '#EF4444',
      gradient: {
        type: 'radial',
        angle: 0,
        stops: [
          { offset: 0, color: '#FFFFFF' },
          { offset: 100, color: '#EF4444' },
        ],
      },
      stroke: null,
      strokeWidth: 0,
      opacity: 0.72,
      blendMode: 'multiply',
      rotation: 0,
      visible: true,
      locked: false,
      layerId: richDoc.layers[0].id,
    },
    {
      id: 'png_img',
      type: 'image',
      name: 'Sprite',
      x: 40,
      y: 40,
      width: 100,
      height: 50,
      href: `data:image/png;base64,${pngB64}`,
      embedMode: 'embedded',
      linkStatus: 'ok',
      naturalWidth: 2,
      naturalHeight: 1,
      fill: null,
      stroke: null,
      strokeWidth: 0,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: richDoc.layers[0].id,
    }
  );

  const pdfText = new TextDecoder().decode(exportToPdf(richDoc));
  assert.ok(pdfText.includes('/ShadingType 2'), 'Linear gradient should emit /ShadingType 2');
  assert.ok(pdfText.includes('/ShadingType 3'), 'Radial gradient should emit /ShadingType 3');
  assert.ok(pdfText.includes('/ca 0.72 /CA 0.72 /BM /Multiply'), 'ExtGState must encode opacity and blend mode');
  assert.ok(pdfText.includes('/Subtype /Image'), 'PNG image must emit real /Image XObject');
  assert.ok(pdfText.includes('/SMask'), 'Transparent PNG must emit alpha /SMask XObject');
  assert.ok(pdfText.includes('/F2'), 'Bold text should map to /F2 Helvetica-Bold');

  const pdfOutlined = new TextDecoder().decode(exportToPdf(richDoc, { outlineTextInPdf: true }));
  assert.ok(!pdfOutlined.includes(') Tj'), 'outlineTextInPdf must convert text glyphs to vector curves');
});

test('pathfinder curved Bezier recovery, divide, and minusBack work cleanly', () => {
  const c1 = {
    id: 'e1',
    type: 'ellipse' as const,
    name: 'Circle 1',
    cx: 100,
    cy: 100,
    rx: 60,
    ry: 60,
    fill: '#3B82F6',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const c2 = { ...c1, id: 'e2', name: 'Circle 2', cx: 150, fill: '#F97316' };

  const united = applyPathfinder([c1, c2], ['e1', 'e2'], 'unite');
  assert.equal(united.objects.length, 1);
  const unitedPath = united.objects[0];
  assert.equal(unitedPath.type, 'path');
  if (unitedPath.type === 'path') {
    assert.ok(unitedPath.points.some((pt) => Boolean(pt.handleOut)), 'Curved boolean must recover cubic Bezier handles');
    assert.ok(unitedPath.points.length < 40, 'Adaptive Bezier fitter must avoid dense 80-vertex polygon bloat');
  }

  const divided = applyPathfinder([c1, c2], ['e1', 'e2'], 'divide');
  assert.equal(divided.objects.length, 3, 'Two overlapping circles divide into 3 disjoint cells');

  const minusBack = applyPathfinder([c1, c2], ['e1', 'e2'], 'minusBack');
  assert.equal(minusBack.objects.length, 1);
  const mbBounds = getObjectBounds(minusBack.objects[0]);
  assert.ok(mbBounds.x >= 120 && mbBounds.x + mbBounds.width >= 208, 'minusBack keeps back/top-second shape c2 minus c1');
});

test('imageTrace centerline preset extracts single-stroke open skeleton paths', () => {
  const w = 64;
  const h = 32;
  const data = new Uint8ClampedArray(w * h * 4).fill(255);
  // Draw horizontal dark bar (thickness 6px) across center
  for (let y = 13; y <= 18; y++) {
    for (let x = 8; x <= 55; x++) {
      const idx = (y * w + x) * 4;
      data[idx] = 15;
      data[idx + 1] = 15;
      data[idx + 2] = 20;
      data[idx + 3] = 255;
    }
  }
  const res = traceRasterBufferToPaths(
    { width: w, height: h, data },
    { x: 0, y: 0, width: 128, height: 64 },
    {
      preset: 'centerline',
      threshold: 140,
      maxColors: 2,
      pathTightness: 85,
      corners: 50,
      noiseMinArea: 5,
      ignoreWhite: true,
    },
    'l1'
  );
  assert.ok(res.paths.length >= 1);
  assert.equal(res.paths[0].closed, false);
  assert.equal(res.paths[0].fill, null);
  assert.equal(res.paths[0].stroke, '#111827');
});

test('node editor & selection tools: roundCornerAtAnchor, translateSelectedAnchors, Magic Wand & Lasso', () => {
  const sq = {
    id: 'sq1',
    type: 'path' as const,
    name: 'Square',
    points: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ],
    closed: true,
    fill: '#3B82F6',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const rounded = roundCornerAtAnchor(sq, 1, 12);
  assert.equal(rounded.points.length, 5, 'Rounding one corner replaces vertex with 2 tangent arc points');
  assert.ok(Boolean(rounded.points[1].handleOut) && Boolean(rounded.points[2].handleIn));

  const moved = translateSelectedAnchors(sq, [1, 2], 15, -5);
  if (moved.type === 'path') {
    assert.equal(moved.points[0].x, 0);
    assert.equal(moved.points[1].x, 115);
    assert.equal(moved.points[1].y, -5);
    assert.equal(moved.points[2].x, 115);
    assert.equal(moved.points[2].y, 95);
  }

  const nearBlue = { ...sq, id: 'sq2', fill: '#3A80EC' };
  const orange = { ...sq, id: 'sq3', x: 300, points: [{ x: 300, y: 300 }, { x: 340, y: 300 }, { x: 340, y: 340 }], fill: '#F97316' };
  const magic = findObjectsMatchingStyle([sq, nearBlue, orange], sq, 30);
  assert.deepEqual(magic, ['sq1', 'sq2']);

  const lasso = findObjectsIntersectingPolygon(
    [sq, orange],
    [
      { x: -10, y: -10 },
      { x: 120, y: -10 },
      { x: 120, y: 120 },
      { x: -10, y: 120 },
    ]
  );
  assert.deepEqual(lasso, ['sq1']);
});

test('Appearance engine: multi-fill, multi-stroke, inside/outside strokeAlign & arrowheads work cleanly', () => {
  const pathObj = {
    id: 'app_1',
    type: 'path' as const,
    name: 'Arrow Line',
    points: [
      { x: 10, y: 50 },
      { x: 160, y: 50 },
    ],
    closed: false,
    fill: '#2F80ED',
    stroke: '#111827',
    strokeWidth: 4,
    strokeAlign: 'inside' as const,
    arrowStart: 'circle' as const,
    arrowEnd: 'triangle' as const,
    arrowScale: 1.5,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };

  const baseApp = getEffectiveAppearance(pathObj);
  assert.equal(baseApp.fills.length, 1);
  assert.equal(baseApp.strokes.length, 1);
  assert.equal(baseApp.strokes[0].strokeAlign, 'inside');
  assert.equal(baseApp.strokes[0].arrowEnd, 'triangle');

  const multiApp = {
    fills: [
      ...baseApp.fills,
      { id: 'f2', visible: true, fill: '#FF9A00', opacity: 0.4, blendMode: 'multiply' as const },
    ],
    strokes: [
      ...baseApp.strokes,
      {
        id: 's2',
        visible: true,
        stroke: '#EF4444',
        strokeWidth: 2,
        strokeAlign: 'outside' as const,
        arrowStart: 'none' as const,
        arrowEnd: 'open' as const,
      },
    ],
  };
  const synced = syncPrimaryStyleFromAppearance(pathObj, multiApp);
  assert.equal(synced.appearance?.fills.length, 2);
  assert.equal(synced.appearance?.strokes.length, 2);

  const alignInside = buildStrokeAlignPaths(synced, 6, 'inside');
  assert.equal(alignInside.strokeWidthEffective, 12);
  assert.equal(alignInside.useClip, true);

  const arrows = computeObjectArrowheads(synced, 4, 'circle', 'triangle', 1.5);
  assert.equal(arrows.length, 2);
  assert.equal(arrows[0].closed, true);
  assert.equal(arrows[1].points.length, 3);
});

test('Nested Groups & Sublayers: multi-level hierarchy, isolation drill-down, ungroup & lock/visibility inheritance', () => {
  const mkRect = (id: string, x: number) => ({
    id,
    type: 'rect' as const,
    name: id,
    x,
    y: 0,
    width: 40,
    height: 40,
    rx: 0,
    fill: '#3B82F6',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'layer_1',
  });
  const objs = [mkRect('a', 0), mkRect('b', 50), mkRect('c', 120)];

  // Group a + b -> innerGrp
  const g1 = createNestedGroup(objs, [], ['a', 'b'], 'layer_1', null);
  assert.ok(g1.newGroupId);
  assert.equal(g1.groups.length, 1);

  // Group innerGrp + c -> outerGrp
  const g2 = createNestedGroup(g1.objects, g1.groups, ['a', 'b', 'c'], 'layer_1', null);
  assert.ok(g2.newGroupId);
  assert.equal(g2.groups.length, 2);

  const objA = g2.objects.find((o) => o.id === 'a')!;
  const chain = getGroupAncestors(g2.groups, objA.groupId);
  assert.deepEqual(
    chain.map((g) => g.id),
    [g2.newGroupId, g1.newGroupId]
  );

  // Selection without isolation returns outer group; inside outer isolation returns inner group
  assert.equal(resolveSelectableGroupForObject(objA, g2.groups, null), g2.newGroupId);
  assert.equal(resolveSelectableGroupForObject(objA, g2.groups, g2.newGroupId), g1.newGroupId);
  assert.equal(resolveSelectableGroupForObject(objA, g2.groups, g1.newGroupId), null);

  // Ungroup top level preserves innerGrp
  const ungroupedOnce = ungroupNestedSelection(g2.objects, g2.groups, ['a', 'b', 'c'], null);
  assert.equal(ungroupedOnce.groups.length, 1);
  assert.equal(ungroupedOnce.objects.find((o) => o.id === 'c')?.groupId, null);
  assert.equal(ungroupedOnce.objects.find((o) => o.id === 'a')?.groupId, g1.newGroupId);

  // Sublayer visibility & lock inheritance
  const baseLayers = [
    { id: 'layer_1', name: 'Layer 1', color: '#2F80ED', visible: true, locked: false, parentId: null, expanded: true },
  ];
  const sub = createSublayerInList(baseLayers, 'layer_1', 'Sub Detail');
  assert.equal(sub.layers.length, 2);
  const subObj = { ...mkRect('sub_obj', 10), layerId: sub.newLayer.id };
  assert.equal(isObjectEffectivelyVisible(subObj, sub.layers, []), true);
  assert.equal(isObjectEffectivelyLocked(subObj, sub.layers, []), false);

  const hiddenParent = sub.layers.map((l) => (l.id === 'layer_1' ? { ...l, visible: false, locked: true } : l));
  assert.equal(isObjectEffectivelyVisible(subObj, hiddenParent, []), false);
  assert.equal(isObjectEffectivelyLocked(subObj, hiddenParent, []), true);
});

test('Full SVG import parses <style> CSS, <use>, <clipPath>, <mask>, <image>, and stroke="url(#grad)"', () => {
  const svgDoc = `
    <svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">
      <defs>
        <style>
          .brand { fill: #FF9A00; stroke: #1E293B; stroke-width: 3px; }
        </style>
        <linearGradient id="sg1" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#2F80ED" />
          <stop offset="100%" stop-color="#EC4899" />
        </linearGradient>
        <clipPath id="cp1">
          <rect x="20" y="20" width="100" height="100" />
        </clipPath>
        <mask id="mk1">
          <circle cx="200" cy="150" r="60" fill="#ffffff" />
        </mask>
        <rect id="reusable" x="0" y="0" width="50" height="30" class="brand" />
      </defs>
      <rect x="10" y="10" width="120" height="80" fill="none" stroke="url(#sg1)" stroke-width="5" clip-path="url(#cp1)" />
      <use href="#reusable" x="150" y="40" />
      <image href="data:image/png;base64,AAAA" x="40" y="140" width="120" height="90" mask="url(#mk1)" />
    </svg>
  `;
  const parsed = parseVectorFile(svgDoc, 'complex.svg');
  assert.ok(parsed.objects.length >= 4, 'Should emit clip/mask geometry + stroked rect + use clone + image');
  const stroked = parsed.objects.find((o) => Boolean(o.strokeGradient));
  assert.ok(stroked, 'stroke="url(#sg1)" should attach strokeGradient');
  const reused = parsed.objects.find((o) => o.type === 'rect' && o.x === 150 && o.y === 40);
  assert.ok(reused, '<use href="#reusable"> should instantiate cloned rect at x=150, y=40');
  assert.equal(reused?.fill, '#FF9A00', 'CSS .brand fill must cascade to cloned <use> object');
  const img = parsed.objects.find((o) => o.type === 'image');
  assert.ok(img?.clipGroupId, 'mask="url(#mk1)" should link image to clipping/mask group');
});

test('Recolor Artwork, Freeform Gradient, and Live Roughen/ZigZag/Offset Path effects work cleanly', () => {
  const shape = {
    id: 'rc_1',
    type: 'rect' as const,
    name: 'Card',
    x: 20,
    y: 20,
    width: 120,
    height: 80,
    rx: 8,
    fill: '#2F80ED',
    stroke: '#111827',
    strokeWidth: 2,
    freeformGradient: {
      enabled: true,
      points: [
        { id: 'fg1', x: 0.2, y: 0.2, color: '#2F80ED', radius: 0.7 },
        { id: 'fg2', x: 0.8, y: 0.8, color: '#FF9A00', radius: 0.7 },
      ],
    },
    effects: {
      liveOffsetPath: { enabled: true, offset: 6 },
      roughen: { enabled: true, size: 4, detail: 3, pointType: 'corner' as const },
      zigzag: { enabled: true, size: 3, ridges: 2, pointType: 'smooth' as const },
    },
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };

  const palette = extractPaletteColors([shape]);
  assert.ok(palette.some((p) => p.hex === '#2F80ED'));
  assert.ok(palette.some((p) => p.hex === '#FF9A00'));

  const recolored = recolorObjectsPalette([shape], ['rc_1'], {
    colorMap: { '#2F80ED': '#10B981' },
  });
  assert.equal(recolored[0].fill, '#10B981');
  assert.equal(recolored[0].freeformGradient?.points[0].color, '#10B981');

  const patches = generateFreeformGradientPatches(shape, shape.freeformGradient!, 4);
  assert.equal(patches.length, 16);

  const livePath = applyLiveGeometryEffects(shape);
  assert.equal(livePath.type, 'path');
  assert.ok(livePath.points.length >= 16, 'Live Offset + Roughen + ZigZag must subdivide & displace perimeter');
});

test('Pathfinder trim, merge, crop, outline and non-destructive Compound Shapes work end-to-end', () => {
  const mkBox = (id: string, x: number, fill: string) => ({
    id,
    type: 'rect' as const,
    name: id,
    x,
    y: 0,
    width: 100,
    height: 100,
    rx: 0,
    fill,
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  });
  const a = mkBox('pfa', 0, '#3B82F6');
  const bSame = mkBox('pfb', 50, '#3B82F6');
  const bDiff = mkBox('pfc', 50, '#EF4444');

  const trimmed = applyPathfinder([a, bDiff], ['pfa', 'pfc'], 'trim');
  assert.equal(trimmed.objects.length, 2, 'Trim clips hidden overlap under front shape');

  const merged = applyPathfinder([a, bSame], ['pfa', 'pfb'], 'merge');
  assert.equal(merged.objects.length, 1, 'Merge unites touching regions of identical fill color');

  const cropped = applyPathfinder([a, bDiff], ['pfa', 'pfc'], 'crop');
  assert.equal(cropped.objects.length, 1);
  const cropBounds = getObjectBounds(cropped.objects[0]);
  assert.ok(cropBounds.x >= 49 && cropBounds.width <= 52, 'Crop clips lower objects to top shape bounds');

  const outlined = applyPathfinder([a, bDiff], ['pfa', 'pfc'], 'outline');
  assert.ok(outlined.objects.length >= 1);
  assert.equal(outlined.objects[0].fill, null, 'Outline mode emits stroke-only edges');

  // Non-destructive Compound Shape
  const cs = createCompoundShape([a, bDiff], ['pfa', 'pfc'], 'unite');
  assert.equal(cs.objects.length, 1);
  const csObj = cs.objects[0];
  assert.equal(csObj.compoundShape?.op, 'unite');
  assert.ok(getObjectBounds(csObj).width >= 149);

  const switched = updateCompoundShapeOp(csObj, 'intersect');
  assert.equal(switched.compoundShape?.op, 'intersect');
  assert.ok(getObjectBounds(switched).width <= 52);

  const expanded = expandCompoundShape([switched], [switched.id]);
  assert.equal(expanded.objects[0].compoundShape, null);
});

test('Text Threading flows overflow text across linked Area Type frames & OpenType font helpers work', () => {
  const frame1: VectorText = {
    id: 'th_1',
    type: 'text',
    typeMode: 'area',
    name: 'Kolom 1',
    x: 0,
    y: 0,
    boxWidth: 110,
    boxHeight: 45,
    text: 'Satu Dua Tiga Empat Lima Enam Tujuh Delapan Sembilan Sepuluh',
    fontSize: 16,
    fontFamily: 'Plus Jakarta Sans',
    fontWeight: '400',
    lineHeight: 1.25,
    fill: '#111827',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
    nextThreadId: 'th_2',
    prevThreadId: null,
  };
  const frame2: VectorText = {
    ...frame1,
    id: 'th_2',
    name: 'Kolom 2',
    x: 150,
    boxHeight: 160,
    text: '',
    prevThreadId: 'th_1',
    nextThreadId: null,
  };

  const map = computeThreadedTextLayout([frame1, frame2]);
  const s1 = map.get('th_1')!;
  const s2 = map.get('th_2')!;
  assert.ok(s1.displayText.length > 0 && s1.displayText.length < frame1.text.length);
  assert.ok(s2.displayText.length > 0, 'Overflow text should automatically flow into Kolom 2');
  assert.equal(s1.hasOverflow, false);
  assert.equal(s2.hasOverflow, false);
  assert.equal(getThreadedTextDisplayText(frame2, [frame1, frame2]), s2.displayText);

  assert.equal(typeof parseFontBufferInfo, 'function');
});

test('Live Repeater, Perspective Grid, 3D Extrude, Vector Graph CSV, and Macro Recorder JSON round-trip', () => {
  const star = {
    id: 'st_1',
    type: 'rect' as const,
    name: 'Tile',
    x: 100,
    y: 100,
    width: 30,
    height: 30,
    rx: 4,
    fill: '#2F80ED',
    stroke: '#1E293B',
    strokeWidth: 1,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };

  const radial = generateRepeaterInstances(star, {
    enabled: true,
    mode: 'radial',
    count: 6,
    radius: 50,
    angleSpan: 360,
  });
  assert.equal(radial.length, 6);

  const gridRep = generateRepeaterInstances(star, {
    enabled: true,
    mode: 'grid',
    count: 6,
    rows: 2,
    cols: 3,
    spacingX: 40,
    spacingY: 40,
  });
  assert.equal(gridRep.length, 6);

  const mirrorRep = generateRepeaterInstances(star, {
    enabled: true,
    mode: 'mirror',
    count: 2,
    mirrorAxis: 'both',
    mirrorOffset: 10,
  });
  assert.equal(mirrorRep.length, 4);

  const extrude = generate3DExtrudePaths(star, {
    enabled: true,
    extrudeDepth: 24,
    rotateX: 20,
    rotateY: -25,
    rotateZ: 0,
    bevelSize: 4,
    shadingIntensity: 0.7,
  });
  assert.ok(extrude.length >= 5, '3D Extrude should generate bevel/side faces plus front face');

  const pGrid = createDefaultPerspectiveGrid(900, 640);
  const pLines = buildPerspectiveGridLines({ ...pGrid, enabled: true, preset: '2-point', gridDensity: 4 }, 900, 640);
  assert.ok(pLines.length > 10);
  const snapped = snapPointToPerspectivePlane(300, 350, { ...pGrid, enabled: true }, 900);
  assert.ok(Number.isFinite(snapped.x) && Number.isFinite(snapped.y));

  const chart = generateVectorGraphObjects(
    {
      type: 'bar',
      title: 'Penjualan',
      csvData: 'Bulan,A,B\nJan,10,20\nFeb,30,25',
      x: 40,
      y: 40,
      width: 360,
      height: 240,
    },
    'l1'
  );
  assert.ok(chart.objects.length >= 8);
  assert.ok(chart.group.id.startsWith('grp_chart'));

  const macro = createMacroRecord('Quick Duplicate & Flip', [
    createMacroStep('duplicate', 'Duplikat'),
    createMacroStep('flip', 'Balik H', { axis: 'horizontal' }),
  ]);
  const json = serializeMacrosJson([macro]);
  const parsedMacros = parseMacrosJson(json);
  assert.equal(parsedMacros.length, 1);
  assert.equal(parsedMacros[0].name, 'Quick Duplicate & Flip');
  assert.equal(parsedMacros[0].steps.length, 2);
});

test('GitHub Release updater compares semver, parses repository slugs, and selects Windows .exe installer', () => {
  assert.equal(compareSemver('v1.0.1', '1.0.0'), 1);
  assert.equal(compareSemver('1.0.0', 'v1.0.0'), 0);
  assert.equal(compareSemver('1.2.0', '1.10.0'), -1);

  assert.deepEqual(parseGitHubRepoSlug('sofyan1196/Naysoft-Illustrator'), {
    owner: 'sofyan1196',
    repo: 'Naysoft-Illustrator',
  });
  assert.deepEqual(parseGitHubRepoSlug('https://github.com/sofyan1196/Naysoft-Illustrator.git'), {
    owner: 'sofyan1196',
    repo: 'Naysoft-Illustrator',
  });
  assert.equal(parseGitHubRepoSlug('invalid slug'), null);

  const picked = pickWindowsInstallerAsset([
    { name: 'latest.yml', browser_download_url: 'https://example.com/latest.yml' },
    { name: 'NAYSOFT-VECTA-Setup-1.0.1.exe.blockmap', browser_download_url: 'https://example.com/setup.blockmap' },
    { name: 'NAYSOFT-VECTA-Portable-1.0.1-x64.exe', browser_download_url: 'https://example.com/portable.exe' },
    { name: 'NAYSOFT-VECTA-Setup-1.0.1.exe', browser_download_url: 'https://example.com/setup.exe' },
  ]);
  assert.equal(picked?.name, 'NAYSOFT-VECTA-Setup-1.0.1.exe');
  assert.equal(picked?.url, 'https://example.com/setup.exe');
});

test('NAYSOFT VECTA brand identity, SVG variants, and Windows .ICO builder produce valid assets', () => {
  assert.equal(BRAND_INFO.brandName, 'NAYSOFT');
  assert.equal(BRAND_INFO.productName, 'NAYSOFT VECTA');
  assert.equal(BRAND_INFO.developer, 'Sofyan Hadi');
  assert.equal(deriveBuildNumber('1.7.0'), '1700');
  assert.equal(deriveBuildNumber('v1.7.2-beta.1'), '1702');
  assert.equal(BRAND_INFO.version, '1.7.0');
  assert.equal(BRAND_INFO.build, '1700');
  assert.equal(APP_VERSION, '1.7.0');
  assert.equal(APP_BUILD, '1700');

  const iconDark = buildBrandLogoSvg('icon-dark');
  const iconLight = buildBrandLogoSvg('icon-light');
  const horizDark = buildBrandLogoSvg('horizontal-dark');
  const horizLight = buildBrandLogoSvg('horizontal-light');
  assert.ok(iconDark.includes('<svg') && iconDark.includes('#FF9A00'));
  assert.ok(iconLight.includes('#FFFFFF'));
  assert.ok(horizDark.includes('NAYSOFT') && horizDark.includes('DESIGN WITHOUT LIMITS.'));
  assert.ok(horizLight.includes('#252525'));

  const fakePng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const icoBytes = buildIcoFromPngEntries([
    { width: 32, height: 32, png: fakePng },
    { width: 256, height: 256, png: fakePng },
  ]);
  const view = new DataView(icoBytes.buffer);
  assert.equal(view.getUint16(0, true), 0);
  assert.equal(view.getUint16(2, true), 1);
  assert.equal(view.getUint16(4, true), 2);
  assert.equal(icoBytes[6], 32);
  assert.equal(icoBytes[22], 0); // 256 encoded as 0 per ICO spec
});

test('Illustrator-style rotation: rotateObjectAroundPivot orbits center, rotateObjectsAroundPivot skips locked, getRotatedObjectAABB & radial Ctrl+D', () => {
  // Rect centered at (200, 100) rotated +90 deg around pivot (100, 100)
  // Relative vector (100, 0) rotated +90 deg CW (screen coords) => (0, 100) => new center (100, 200)
  const petal = {
    id: 'rot_petal',
    type: 'rect' as const,
    name: 'Petal',
    x: 180,
    y: 80,
    width: 40,
    height: 40,
    rx: 0,
    fill: '#FF9A00',
    stroke: '#111827',
    strokeWidth: 1,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };

  const orbited = rotateObjectAroundPivot(petal, 90, 100, 100);
  const bOrb = getObjectBounds(orbited);
  assert.ok(Math.abs(bOrb.x + bOrb.width / 2 - 100) < 0.01);
  assert.ok(Math.abs(bOrb.y + bOrb.height / 2 - 200) < 0.01);
  assert.equal(orbited.rotation, 90);

  // Multi-object rotation respects locked status
  const lockedRect = { ...petal, id: 'rot_locked', x: 50, y: 50, locked: true };
  const multiOut = rotateObjectsAroundPivot(
    [petal, lockedRect],
    ['rot_petal', 'rot_locked'],
    45,
    { x: 100, y: 100 },
    (o) => o.locked
  );
  assert.equal(multiOut[0].rotation, 45);
  assert.equal(multiOut[1].rotation, 0);
  assert.equal((multiOut[1] as typeof lockedRect).x, 50);

  // Tight AABB for 45-deg rotated square 100x100 => ~141.42 x 141.42
  const sq45 = { ...petal, x: 100, y: 100, width: 100, height: 100, rotation: 45 };
  const aabb = getRotatedObjectAABB(sq45);
  assert.ok(Math.abs(aabb.width - Math.SQRT2 * 100) < 0.2);
  assert.ok(Math.abs(aabb.height - Math.SQRT2 * 100) < 0.2);

  // Power Duplicate (Ctrl+D) with pivot repeats radial rotation accurately
  const step1 = applyPowerDuplicateDelta([orbited], ['rot_petal'], {
    dx: 0,
    dy: 0,
    dRotation: 90,
    scaleX: 1,
    scaleY: 1,
    pivot: { x: 100, y: 100 },
  });
  assert.equal(step1.newIds.length, 1);
  const copy1 = step1.objects.find((o) => o.id === step1.newIds[0])!;
  const b1 = getObjectBounds(copy1);
  // Center (100, 200) rotated +90 deg around (100, 100) => (0, 100)
  assert.ok(Math.abs(b1.x + b1.width / 2 - 0) < 0.05);
  assert.ok(Math.abs(b1.y + b1.height / 2 - 100) < 0.05);
  assert.equal(copy1.rotation, 180);
});

test('Illustrator-style canvas cursors: distinct SVG cursors for Pen states, Selection, Direct, Eyedropper, Scissors, Pencil & Rotate', () => {
  const penStart = resolveCanvasToolCursor('pen', { spacePressed: false, penState: 'start' });
  const penDraw = resolveCanvasToolCursor('pen', { spacePressed: false, penState: 'draw' });
  const penClose = resolveCanvasToolCursor('pen', { spacePressed: false, penState: 'close' });
  assert.ok(penStart?.startsWith('url("data:image/svg+xml,'));
  assert.ok(penDraw?.startsWith('url("data:image/svg+xml,'));
  assert.ok(penClose?.startsWith('url("data:image/svg+xml,'));
  assert.notEqual(penStart, penDraw);
  assert.notEqual(penDraw, penClose);

  const distinctTools = [
    resolveCanvasToolCursor('select', { spacePressed: false }),
    resolveCanvasToolCursor('direct', { spacePressed: false }),
    resolveCanvasToolCursor('groupSelect', { spacePressed: false }),
    resolveCanvasToolCursor('curvature', { spacePressed: false }),
    resolveCanvasToolCursor('pencil', { spacePressed: false }),
    resolveCanvasToolCursor('brush', { spacePressed: false }),
    resolveCanvasToolCursor('scissors', { spacePressed: false }),
    resolveCanvasToolCursor('knife', { spacePressed: false }),
    resolveCanvasToolCursor('eyedropper', { spacePressed: false }),
    resolveCanvasToolCursor('lasso', { spacePressed: false }),
    resolveCanvasToolCursor('magicWand', { spacePressed: false }),
    resolveCanvasToolCursor('rotate', { spacePressed: false }),
    resolveCanvasToolCursor('freeTransform', { spacePressed: false }),
    resolveCanvasToolCursor('rect', { spacePressed: false }),
  ];
  assert.ok(distinctTools.every((c) => typeof c === 'string' && c.includes('data:image/svg+xml')));
  assert.equal(new Set(distinctTools).size, distinctTools.length, 'Every core tool should have a distinct cursor icon');
  assert.notEqual(TOOL_CURSORS.select, TOOL_CURSORS.selectHover);
  assert.equal(resolveCanvasToolCursor('pen', { spacePressed: true }), undefined);
  const penConvert = resolveCanvasToolCursor('pen', { spacePressed: false, penState: 'convert' });
  assert.ok(penConvert?.startsWith('url("data:image/svg+xml,'));
  assert.notEqual(penConvert, penDraw);
});

test('Pen Tool Adobe Illustrator mechanics: step-by-step Undo/Redo, smooth & Alt-cusp handles, retract handleOut, Shift 45° snap & cubic rubber-band', () => {
  // 1. Draft Undo/Redo steps cleanly point-by-point
  let draft = createEmptyPenDraftState();
  const p0 = { x: 100, y: 100, smooth: false };
  draft = commitPenDraftPoints(draft, [p0]);
  assert.equal(draft.points.length, 1);
  assert.equal(draft.undoStack.length, 1);

  const p1Smooth = applyPenDragHandles({ x: 240, y: 100 }, { x: 280, y: 140 });
  assert.equal(p1Smooth.smooth, true);
  assert.deepEqual(p1Smooth.handleOut, { dx: 40, dy: 40 });
  assert.deepEqual(p1Smooth.handleIn, { dx: -40, dy: -40 });
  draft = commitPenDraftPoints(draft, [p0, p1Smooth]);
  assert.equal(draft.points.length, 2);

  // 2. Retract last anchor handleOut (Illustrator corner click on last anchor)
  const retracted = retractLastPenHandleOut(draft.points);
  assert.equal(retracted[1].handleOut, undefined);
  assert.deepEqual(retracted[1].handleIn, { dx: -40, dy: -40 });
  assert.equal(retracted[1].smooth, false);
  draft = commitPenDraftPoints(draft, retracted);
  assert.equal(draft.points.length, 2);

  // 3. Alt+drag breaks symmetry while keeping handleIn intact
  const cuspDragged = applyPenDragHandles(draft.points[1], { x: 240, y: 40 }, { altKey: true });
  assert.equal(cuspDragged.smooth, false);
  assert.deepEqual(cuspDragged.handleIn, { dx: -40, dy: -40 });
  assert.deepEqual(cuspDragged.handleOut, { dx: 0, dy: -60 });

  // 4. Undo steps backward and Redo restores exact anchor state
  draft = undoPenDraft(draft); // restores p1Smooth with handleOut
  assert.deepEqual(draft.points[1].handleOut, { dx: 40, dy: 40 });
  draft = undoPenDraft(draft); // back to [p0]
  assert.equal(draft.points.length, 1);
  draft = undoPenDraft(draft); // back to []
  assert.equal(draft.points.length, 0);
  assert.equal(draft.undoStack.length, 0);
  assert.equal(draft.redoStack.length, 3);

  draft = redoPenDraft(draft); // [p0]
  assert.equal(draft.points.length, 1);
  draft = redoPenDraft(draft); // [p0, p1Smooth]
  assert.equal(draft.points.length, 2);
  assert.deepEqual(draft.points[1].handleOut, { dx: 40, dy: 40 });

  // 5. Cubic Bezier rubber-band curve reflects handleOut of last point & closing handleIn
  const curveRubber = computePenRubberBandD(draft.points, { x: 340, y: 200 });
  assert.ok(curveRubber?.startsWith('M 240 100 C 280 140, 340 200, 340 200'));

  // 6. Shift 45-degree angle snap & closing handle drag on P0
  const snapped = snapAngle45({ x: 100, y: 100 }, { x: 200, y: 112 });
  assert.equal(snapped.y, 100);
  const p0Close = applyPenDragHandles(p0, { x: 130, y: 70 }, { isClosingFirst: true });
  assert.deepEqual(p0Close.handleIn, { dx: -30, dy: 30 });
  assert.deepEqual(p0Close.handleOut, { dx: 30, dy: -30 });
});

test('WYSIWYG Adobe Illustrator Type Tool: caret geometry, multi-line & Area Type selection rects, hit-testing, and cursors', () => {
  // 1. Point Type single & multiline caret, baselineGuides, center alignment
  const pointText: VectorText = {
    id: 'txt_wysiwyg_1',
    type: 'text',
    typeMode: 'point',
    name: 'Lorem ipsum',
    x: 200,
    y: 120,
    text: 'NAYSOFT\n\nVECTOR',
    fontSize: 28,
    fontFamily: 'Plus Jakarta Sans',
    fontWeight: '600',
    lineHeight: 1.25,
    textAlign: 'left',
    fill: '#111827',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };

  // Caret on line 2 ('VECTOR', offset 9 + 3 = 12)
  const fixedMeasurer = (_lineIdx: number, _txt: string, col: number) => col * 16;
  const geomMid = computeTextEditOverlayGeometry(pointText, 12, 12, fixedMeasurer);
  assert.equal(geomMid.lines.length, 3);
  assert.equal(geomMid.baselineGuides.length, 3);
  assert.equal(geomMid.caret.lineIdx, 2);
  assert.equal(geomMid.caret.col, 3);
  assert.equal(geomMid.caret.x, 200 + 48);
  assert.ok(geomMid.caret.topY > 120 + 28); // Third line is below first line

  // Full selection across empty middle line creates 3 selection rects
  const geomAll = computeTextEditOverlayGeometry(pointText, 0, pointText.text.length, fixedMeasurer);
  assert.equal(geomAll.selectionRects.length, 3);
  assert.ok(geomAll.selectionRects[0].width >= 7 * 16);

  // Center-aligned Point Type shifts startX left by half totalWidth
  const centeredGeom = computeTextEditOverlayGeometry(
    { ...pointText, textAlign: 'center', text: 'ABCD' },
    2,
    4,
    fixedMeasurer
  );
  assert.equal(centeredGeom.lines[0].startX, 200 - 32);
  assert.equal(centeredGeom.caret.x, 200 + 32);

  // 2. Click-to-place-caret hit testing across lines & rotated text
  const hitLine0Col2 = hitTestTextCharIndex(
    pointText,
    { x: 200 + 31, y: 120 - 8 },
    fixedMeasurer
  );
  assert.equal(hitLine0Col2, 2);

  const hitLine2Col4 = hitTestTextCharIndex(
    pointText,
    { x: 200 + 64, y: 120 + 2 * 28 * 1.25 - 8 },
    fixedMeasurer
  );
  assert.equal(hitLine2Col4, 9 + 4);

  const rotatedText: VectorText = {
    ...pointText,
    text: 'ALPHA',
    rotation: 90,
  };
  const rotBounds = getObjectBounds(rotatedText);
  const rotCx = rotBounds.x + rotBounds.width / 2;
  const rotCy = rotBounds.y + rotBounds.height / 2;
  // Rotating end-of-word (+40px in X from center) by +90 deg maps to (rotCx, rotCy + 40)
  const hitRotatedEnd = hitTestTextCharIndex(
    rotatedText,
    { x: rotCx, y: rotCy + 80 },
    fixedMeasurer
  );
  assert.equal(hitRotatedEnd, 5);

  // 3. Area Type word wrapping maps wrapped line caret & omits Point Type baseline hairlines
  const areaText: VectorText = {
    ...pointText,
    id: 'txt_area_wysiwyg',
    typeMode: 'area',
    x: 100,
    y: 100,
    boxWidth: 160,
    boxHeight: 140,
    fontSize: 18,
    text: 'Lorem ipsum dolor sit amet consectetur',
  };
  const areaGeom = computeTextEditOverlayGeometry(areaText, 0, areaText.text.length);
  assert.ok(areaGeom.lines.length >= 2, 'Area text should wrap into multiple lines');
  assert.equal(areaGeom.baselineGuides.length, 0, 'Area Type uses frame border instead of Point Type baseline hairlines');
  assert.ok(areaGeom.selectionRects.length >= 2);
  assert.equal(areaGeom.caret.lineIdx, areaGeom.lines.length - 1);

  const areaLine2Hit = hitTestTextCharIndex(areaText, {
    x: areaGeom.lines[1].startX + 4,
    y: areaGeom.lines[1].baselineY - 6,
  });
  assert.ok(areaLine2Hit >= areaGeom.lines[1].startIdx && areaLine2Hit <= areaGeom.lines[1].endIdx);

  // 4. Text & Area Type Adobe Illustrator SVG cursors
  const textCursor = resolveCanvasToolCursor('text', { spacePressed: false });
  const areaCursor = resolveCanvasToolCursor('areaType', { spacePressed: false });
  assert.ok(textCursor?.includes('data:image/svg+xml'));
  assert.ok(areaCursor?.includes('data:image/svg+xml'));
  assert.notEqual(textCursor, areaCursor);
});

test('Adobe Illustrator defaults, text color resolution, Expand / Create Outlines, and tool helpers', () => {
  // 1. Default Illustrator color tokens & text color resolution
  assert.equal(ILLUSTRATOR_DEFAULT_FILL, '#FFFFFF');
  assert.equal(ILLUSTRATOR_DEFAULT_STROKE, '#000000');
  assert.equal(ILLUSTRATOR_DEFAULT_STROKE_WIDTH, 1);
  assert.equal(ILLUSTRATOR_DEFAULT_TEXT_FILL, '#000000');
  assert.equal(resolveNewTextFill('#FFFFFF'), '#000000');
  assert.equal(resolveNewTextFill(null), '#000000');
  assert.equal(resolveNewTextFill('#EF4444'), '#EF4444');
  assert.deepEqual(resolveStrokePaint(null, null, 0), { stroke: '#000000', strokeWidth: 1 });

  // 2. applyDefaultColorsToObjects (D shortcut parity)
  const sampleRect = {
    id: 'ai_rect_1',
    type: 'rect' as const,
    name: 'Box',
    x: 40,
    y: 40,
    width: 120,
    height: 80,
    rx: 0,
    fill: '#2F80ED',
    stroke: '#10B981',
    strokeWidth: 4,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const sampleText: VectorText = {
    id: 'ai_txt_1',
    type: 'text',
    typeMode: 'point',
    name: 'Judul',
    x: 100,
    y: 200,
    text: 'AI',
    fontSize: 32,
    fontFamily: 'Plus Jakarta Sans',
    fontWeight: '700',
    fill: '#2F80ED',
    stroke: '#FF0000',
    strokeWidth: 2,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const resetRes = applyDefaultColorsToObjects([sampleRect, sampleText], ['ai_rect_1', 'ai_txt_1']);
  assert.equal(resetRes[0].fill, '#FFFFFF');
  assert.equal(resetRes[0].stroke, '#000000');
  assert.equal(resetRes[0].strokeWidth, 1);
  assert.equal(resetRes[1].fill, '#000000');
  assert.equal(resetRes[1].stroke, null);
  assert.equal(resetRes[1].strokeWidth, 0);

  // 3. describeSelectionExpandability + unified expandSelectionObjects (Text + Symbol + Stroked Shape + Pattern)
  const expInfoText = describeSelectionExpandability([sampleText]);
  assert.equal(expInfoText.hasText, true);
  assert.equal(expInfoText.canCreateOutlines, true);
  assert.equal(expInfoText.canExpand, true);

  const symInst = instantiateSymbol(DEFAULT_SYMBOL_LIBRARY[0], 300, 300, 'l1', 1, 0);
  const patRect = { ...sampleRect, id: 'ai_pat_1', stroke: null, strokeWidth: 0, patternId: DEFAULT_PATTERN_LIBRARY[0].id };
  const unifiedExp = expandSelectionObjects(
    [sampleRect, sampleText, symInst, patRect],
    ['ai_rect_1', 'ai_txt_1', symInst.id, 'ai_pat_1'],
    { symbols: DEFAULT_SYMBOL_LIBRARY, patterns: DEFAULT_PATTERN_LIBRARY }
  );
  assert.ok(unifiedExp.newSelectedIds.length >= 6);
  assert.ok(unifiedExp.objects.every((o) => o.type !== 'text' && o.type !== 'symbol' && o.type !== 'rect'));
  assert.ok(unifiedExp.summary.includes('teks di-outline'));
  assert.ok(unifiedExp.summary.includes('simbol di-expand'));

  // 4. Selection Shift 45-degree constrain, proportional corner/center resize, Scissors nearest segment, and shape sides clamp
  assert.deepEqual(constrainDeltaAxis45(100, 12), { dx: 100.72, dy: 0 });
  const diag = constrainDeltaAxis45(50, 48);
  assert.ok(Math.abs(Math.abs(diag.dx) - Math.abs(diag.dy)) < 0.01);

  const startBox = { x: 100, y: 100, width: 200, height: 100 };
  const propCorner = computeSelectionResizeBox(startBox, 'se', { x: 400, y: 220 }, { shiftKey: true, altKey: false });
  assert.equal(propCorner.width, 300);
  assert.equal(propCorner.height, 150);

  const centerScale = computeSelectionResizeBox(startBox, 'se', { x: 350, y: 250 }, { shiftKey: false, altKey: true });
  assert.equal(centerScale.x, 50);
  assert.equal(centerScale.y, 50);
  assert.equal(centerScale.width, 300);
  assert.equal(centerScale.height, 200);

  const rectPath = convertObjectToPath(sampleRect);
  // Top edge y=40 between p0(40,40) and p1(160,40) -> segment 0; right edge x=160 -> segment 1
  assert.equal(findNearestSegmentIndexOnPath(rectPath, { x: 100, y: 41 }), 0);
  assert.equal(findNearestSegmentIndexOnPath(rectPath, { x: 159, y: 80 }), 1);

  assert.equal(clampShapeSides(2), 3);
  assert.equal(clampShapeSides(30), 24);
  assert.equal(clampShapeSides(7), 7);
});

test('Arc, Rectangular/Polar Grids, Smooth, Reflect, Scale, and Shear Adobe Illustrator tools', () => {
  // 1. Arc tool generates curved cubic Bezier arc (convex vs concave)
  const convexArc = generateArcPath(0, 0, 100, 80, { concave: false });
  const concaveArc = generateArcPath(0, 0, 100, 80, { concave: true });
  assert.equal(convexArc.type, 'path');
  assert.equal(convexArc.points.length, 2);
  assert.ok(convexArc.points[0].handleOut);
  assert.ok(convexArc.points[1].handleIn);
  assert.notDeepEqual(convexArc.points[0].handleOut, concaveArc.points[0].handleOut);

  // 2. Rectangular Grid (outer frame + rows-1 + cols-1 dividers)
  const rectGrid = generateRectGridPaths(10, 20, 200, 120, { rows: 3, cols: 4 });
  assert.equal(rectGrid.length, 1 + 2 + 3);
  assert.equal(rectGrid[0].closed, true);

  // 3. Polar Grid (concentric ellipses + radial spokes)
  const polarGrid = generatePolarGridPaths(200, 200, 100, 80, { rings: 3, radials: 6 });
  assert.equal(polarGrid.length, 3 + 6);
  assert.equal(polarGrid.filter((o) => o.type === 'ellipse').length, 3);
  assert.equal(polarGrid.filter((o) => o.type === 'path').length, 6);

  // 4. Smooth tool simplifies & refits noisy polyline path
  const noisyPath = {
    id: 'noisy_1',
    type: 'path' as const,
    name: 'Noisy',
    points: [
      { x: 0, y: 0 },
      { x: 25, y: 1 },
      { x: 50, y: -1 },
      { x: 75, y: 1 },
      { x: 100, y: 0 },
    ],
    closed: false,
    fill: null,
    stroke: '#000000',
    strokeWidth: 2,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const smoothed = smoothVectorPath(noisyPath, 4);
  assert.equal(smoothed.type, 'path');
  if (smoothed.type === 'path') {
    assert.ok(smoothed.points.length <= noisyPath.points.length);
  }

  // 5. Reflect across vertical axis (90 deg) through pivot (100, 0)
  const tri = {
    id: 'tr_tri',
    type: 'path' as const,
    name: 'Triangle',
    points: [
      { x: 120, y: 10 },
      { x: 140, y: 10 },
      { x: 130, y: 40 },
    ],
    closed: true,
    fill: '#FFFFFF',
    stroke: '#000000',
    strokeWidth: 1,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const reflected = reflectObjectsAcrossAxis([tri], ['tr_tri'], { x: 100, y: 0 }, 90);
  const r0 = reflected[0];
  assert.equal(r0.type, 'path');
  if (r0.type === 'path') {
    assert.equal(r0.points[0].x, 80);
    assert.equal(r0.points[0].y, 10);
    assert.equal(r0.points[1].x, 60);
  }

  // 6. Scale around pivot
  const scaled = scaleObjectsAroundPivot([tri], ['tr_tri'], 2, 0.5, { x: 100, y: 10 });
  const s0 = scaled[0];
  if (s0.type === 'path') {
    assert.equal(s0.points[0].x, 140);
    assert.equal(s0.points[2].y, 25);
  }

  // 7. Shear around pivot
  const sheared = shearObjectsAroundPivot([tri], ['tr_tri'], 0.5, 0, { x: 100, y: 10 });
  const sh0 = sheared[0];
  if (sh0.type === 'path') {
    assert.equal(sh0.points[2].x, 145);
    assert.equal(sh0.points[2].y, 40);
  }

  // 8. All newly added tools resolve valid canvas cursors
  for (const t of [
    'addAnchor',
    'deleteAnchor',
    'anchorPoint',
    'verticalType',
    'arc',
    'rectGrid',
    'polarGrid',
    'smooth',
    'reflect',
    'scaleTool',
    'shear',
  ] as const) {
    assert.ok(resolveCanvasToolCursor(t, { spacePressed: false }));
  }
});

test('typography: curated font library covers all categories, Illustrator presets, and active style forwarding', () => {
  assert.ok(DEFAULT_FONT_LIBRARY.length >= 20, 'Curated font library should include rich Illustrator-class choices');
  const categories = new Set(DEFAULT_FONT_LIBRARY.map((f) => f.category));
  assert.ok(categories.has('Sans'));
  assert.ok(categories.has('Serif'));
  assert.ok(categories.has('Display'));
  assert.ok(categories.has('Mono'));

  assert.ok(ILLUSTRATOR_FONT_SIZE_PRESETS.includes(12));
  assert.ok(ILLUSTRATOR_FONT_SIZE_PRESETS.includes(24));
  assert.ok(ILLUSTRATOR_FONT_SIZE_PRESETS.includes(72));
  assert.ok(FONT_WEIGHT_OPTIONS.some((w) => w.value === '500' && w.label === 'Medium'));

  assert.equal(isTypeTool('text'), true);
  assert.equal(isTypeTool('areaType'), true);
  assert.equal(isTypeTool('typeOnPath'), true);
  assert.equal(isTypeTool('verticalType'), true);
  assert.equal(isTypeTool('select'), false);

  const srcRect = {
    id: 'tp_src',
    type: 'rect' as const,
    name: 'Box',
    x: 20,
    y: 20,
    width: 200,
    height: 100,
    rx: 0,
    fill: '#FFFFFF',
    stroke: '#111827',
    strokeWidth: 1,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const pathTxt = createTextOnPathFromObject(srcRect, 'Sample Path', {
    fontFamily: 'Playfair Display',
    fontSize: 36,
    fontWeight: '700',
    fontStyle: 'italic',
    textAlign: 'center',
  });
  assert.ok(pathTxt);
  assert.equal(pathTxt.fontFamily, 'Playfair Display');
  assert.equal(pathTxt.fontSize, 36);
  assert.equal(pathTxt.fontWeight, '700');
  assert.equal(pathTxt.fontStyle, 'italic');
  assert.equal(pathTxt.textAlign, 'center');
});

test('typography: local system font classification and deduplicated library merging work cleanly', () => {
  assert.equal(classifyFontCategory('Cascadia Mono'), 'Mono');
  assert.equal(classifyFontCategory('Times New Roman'), 'Serif');
  assert.equal(classifyFontCategory('Bebas Display'), 'Display');
  assert.equal(classifyFontCategory('Segoe UI'), 'Sans');

  const merged = mergeFontLibraries(
    DEFAULT_FONT_LIBRARY,
    [
      { id: 'sys_arial', family: 'Arial', category: 'Sans' }, // duplicate of curated Arial
      { id: 'sys_calibri', family: 'Calibri', category: 'Sans' },
      { id: 'sys_bahnschrift', family: 'Bahnschrift', category: 'Sans' },
    ],
    [{ id: 'cust_1', family: 'Brand Custom Sans', category: 'Sans', custom: true }]
  );

  const arialMatches = merged.filter((f) => f.family.toLowerCase() === 'arial');
  assert.equal(arialMatches.length, 1);
  const sysIdxA = merged.findIndex((f) => f.family === 'Bahnschrift');
  const sysIdxB = merged.findIndex((f) => f.family === 'Calibri');
  assert.ok(sysIdxA > -1 && sysIdxB > sysIdxA, 'System fonts should be appended sorted alphabetically');
  assert.equal(merged[sysIdxA].isSystem, true);
  assert.ok(merged.some((f) => f.family === 'Brand Custom Sans' && f.custom));
});

test('precisionTools: proportional W/H lock and Move/Scale/Reflect/Shear transform dialogs', () => {
  const lockedW = scaleProportionalDimensions(200, 100, { width: 300 }, true);
  assert.deepEqual(lockedW, { width: 300, height: 150 });
  const lockedH = scaleProportionalDimensions(200, 100, { height: 50 }, true);
  assert.deepEqual(lockedH, { width: 100, height: 50 });
  const unlocked = scaleProportionalDimensions(200, 100, { width: 300 }, false);
  assert.deepEqual(unlocked, { width: 300, height: 100 });

  const baseRect = {
    id: 'tx_r1',
    type: 'rect' as const,
    name: 'Kotak',
    x: 100,
    y: 100,
    width: 100,
    height: 60,
    rx: 0,
    fill: '#2680EB',
    stroke: '#111827',
    strokeWidth: 4,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };

  // Move + Copy
  const movedCopy = applyMoveTransformDialog([baseRect], ['tx_r1'], { dx: 40, dy: -20, copy: true });
  assert.equal(movedCopy.objects.length, 2);
  assert.equal(movedCopy.selectedIds.length, 1);
  const movedClone = movedCopy.objects[1] as typeof baseRect;
  assert.equal(movedClone.x, 140);
  assert.equal(movedClone.y, 80);

  // Scale with Scale Strokes & Effects enabled around center
  const scaled = applyScaleTransformDialog([baseRect], ['tx_r1'], {
    uniform: true,
    uniformPct: 150,
    scaleXPct: 150,
    scaleYPct: 150,
    scaleStrokesAndEffects: true,
    pivot: { x: 150, y: 130 },
    copy: false,
  });
  const scaledRect = scaled.objects[0] as typeof baseRect;
  assert.equal(scaledRect.width, 150);
  assert.equal(scaledRect.height, 90);
  assert.equal(scaledRect.strokeWidth, 6);

  // Reflect Copy across vertical axis at x=250
  const reflectedCopy = applyReflectTransformDialog([baseRect], ['tx_r1'], {
    axis: 'vertical',
    angleDeg: 90,
    pivot: { x: 250, y: 130 },
    copy: true,
  });
  assert.equal(reflectedCopy.objects.length, 2);
  const reflectedBounds = getObjectBounds(reflectedCopy.objects[1]);
  assert.ok(Math.abs(reflectedBounds.x - 300) < 1, 'Reflected rect should sit symmetrically at x=300');

  // Shear across arbitrary angle converts cleanly without NaN
  const sheared = applyShearTransformDialog([baseRect], ['tx_r1'], {
    shearAngleDeg: 20,
    axis: 'angle',
    axisAngleDeg: 30,
    pivot: { x: 150, y: 130 },
    copy: false,
  });
  const shearedBounds = getObjectBounds(sheared.objects[0]);
  assert.ok(Number.isFinite(shearedBounds.width) && shearedBounds.width > 100);
});

test('precisionTools & exporters: Draw Inside clips inserted object while preserving container appearance', () => {
  const doc = createStarterDocument();
  const container = {
    id: 'di_box',
    type: 'rect' as const,
    name: 'Wadah',
    x: 50,
    y: 50,
    width: 200,
    height: 140,
    rx: 0,
    fill: '#FF9A00',
    stroke: '#111827',
    strokeWidth: 3,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: doc.layers[0].id,
  };
  const innerCircle = {
    id: 'di_circle',
    type: 'ellipse' as const,
    name: 'Isi Lingkaran',
    cx: 150,
    cy: 120,
    rx: 70,
    ry: 70,
    fill: '#2680EB',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: doc.layers[0].id,
  };

  const inserted = applyDrawInsideInsertion([container], [container, innerCircle], 'di_box');
  assert.ok(inserted);
  assert.equal(inserted.addedIds.length, 1);
  const updatedContainer = inserted.objects[0];
  const updatedChild = inserted.objects[1];
  assert.equal(updatedContainer.isClipMask, true);
  assert.equal(updatedContainer.preserveMaskAppearance, true);
  assert.equal(updatedChild.clipGroupId, inserted.clipGroupId);
  assert.equal(updatedChild.isClipMask, false);

  const svg = exportToSvg({ ...doc, objects: inserted.objects });
  assert.ok(svg.includes('<clipPath'), 'Exported SVG must emit clipPath for Draw Inside group');
  assert.ok(svg.includes('#FF9A00'), 'Exported SVG must preserve container fill when preserveMaskAppearance is true');
});

test('colorManagement: HSB / RGB / Hex / CMYK roundtrips for Color Picker modal', () => {
  assert.equal(normalizeHex('f50'), '#FF5500');
  assert.deepEqual(hexToRgb255('#FF5500'), [255, 85, 0]);
  assert.equal(rgb255ToHex(255, 85, 0), '#FF5500');
  const [h, s, b] = hexToHsb('#FF5500');
  assert.equal(h, 20);
  assert.equal(s, 100);
  assert.equal(b, 100);
  assert.equal(hsbToHex(h, s, b), '#FF5500');
});

test('precisionTools: Adobe Illustrator document tab formatting and Control Bar selection type labels', () => {
  assert.equal(
    formatDocumentTabTitle('Poster Geometris Nusantara', 1, 'CMYK', false, 'Studio'),
    'Poster Geometris Nusantara @ 100% (CMYK/Preview)'
  );
  assert.equal(
    formatDocumentTabTitle('Dewi - 6282332576344', 0.6667, 'RGB', true, 'AI'),
    'Dewi - 6282332576344.ai @ 66.67% (RGB/Outline)'
  );
  assert.equal(
    formatDocumentTabTitle('Divan.ai', 0.25, 'CMYK', false, 'AI'),
    'Divan.ai @ 25% (CMYK/Preview)'
  );

  assert.equal(getSelectionTypeLabel([], false, 0), 'No Selection');
  assert.equal(getSelectionTypeLabel([], true, 0), 'Characters');

  const sampleDoc = createStarterDocument();
  const rectObj = sampleDoc.objects.find((o) => o.type === 'rect');
  const textObj = sampleDoc.objects.find((o) => o.type === 'text');
  assert.ok(rectObj && textObj);

  assert.equal(getSelectionTypeLabel([textObj], false, 0), 'Characters');
  assert.equal(getSelectionTypeLabel([{ ...rectObj, groupId: undefined }], false, 0), 'Rectangle');
  assert.equal(getSelectionTypeLabel([{ ...rectObj, groupId: 'grp_1' }], false, 0), 'Group');
  assert.equal(
    getSelectionTypeLabel(
      [
        {
          id: 'p1',
          type: 'path',
          name: 'Curva',
          points: [
            { x: 0, y: 0 },
            { x: 10, y: 10 },
          ],
          closed: false,
          fill: null,
          stroke: '#000000',
          strokeWidth: 1,
          opacity: 1,
          rotation: 0,
          visible: true,
          locked: false,
          layerId: 'l1',
        },
      ],
      false,
      1
    ),
    'Anchor Point'
  );
  assert.equal(getSelectionTypeLabel([rectObj, textObj], false, 0), 'Mixed Objects');
});

test('windowPanels: floating panel ordering, stroke patching, gradient manipulation, and color guide', () => {
  let state = createInitialFloatingPanelsState();
  assert.equal(hasAnyOpenFloatingPanel(state), false);

  state = toggleFloatingPanelState(state, 'align');
  assert.equal(state.open.align, true);
  assert.deepEqual(state.order, ['align']);
  assert.equal(hasAnyOpenFloatingPanel(state), true);

  state = toggleFloatingPanelState(state, 'stroke');
  state = toggleFloatingPanelState(state, 'gradient');
  assert.deepEqual(state.order, ['gradient', 'stroke', 'align']);

  state = toggleFloatingPanelState(state, 'stroke');
  assert.equal(state.open.stroke, false);
  assert.deepEqual(state.order, ['gradient', 'align']);

  const sampleDoc = createStarterDocument();
  const rectObj = sampleDoc.objects.find((o) => o.type === 'rect');
  assert.ok(rectObj);

  const patched = applyStrokePatchToObjects([rectObj], [rectObj.id], {
    strokeWidth: 4.5,
    strokeCap: 'square',
    strokeJoin: 'bevel',
    strokeDash: 'dashed',
  }, '#FF9A00');
  assert.equal(patched[0].strokeWidth, 4.5);
  assert.equal(patched[0].strokeCap, 'square');
  assert.equal(patched[0].strokeJoin, 'bevel');
  assert.equal(patched[0].strokeDash, 'dashed');
  assert.ok(patched[0].stroke !== null);

  const cleared = applyStrokePatchToObjects(patched, [rectObj.id], { strokeWidth: 0 });
  assert.equal(cleared[0].stroke, null);
  assert.equal(cleared[0].strokeWidth, 0);

  const grad = createGradientFromBase('linear', null, '#FF9A00');
  assert.equal(grad.type, 'linear');
  assert.equal(grad.stops[0].color, '#FF9A00');
  const rev = reverseGradientStops(grad);
  assert.equal(rev.stops[0].color, grad.stops[1].color);

  const guide = buildColorGuidePalette('#FF9A00', 'triadic');
  assert.equal(guide.baseHex, '#FF9A00');
  assert.equal(guide.harmony.length, 5);
  assert.equal(guide.tints.length, 4);
  assert.equal(guide.shades.length, 4);
});

test('Adobe Illustrator Offset Path: Miter (with Miter Limit), Round, Bevel, Open Paths, Holes, Copies & Text', () => {
  const baseRect: VectorObject = {
    id: 'r_off_1',
    type: 'rect',
    name: 'Box',
    x: 100,
    y: 100,
    width: 120,
    height: 80,
    rx: 0,
    fill: '#FF9A00',
    stroke: '#111827',
    strokeWidth: 2,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };

  // 1. Rect +15px with Miter, Round, and Bevel joins
  const miterRect = createOffsetPath(baseRect, 15, { joins: 'miter', miterLimit: 4 })!;
  assert.ok(miterRect);
  assert.equal(miterRect.points.length, 4, 'Miter offset on sharp rect stays 4-corner rect');
  const bMiter = getObjectBounds(miterRect);
  assert.equal(bMiter.x, 85);
  assert.equal(bMiter.width, 150);

  const roundRect = createOffsetPath(baseRect, 15, { joins: 'round' })!;
  assert.ok(roundRect);
  assert.equal(roundRect.points.length, 8, 'Round offset on sharp rect creates 8 rounded corner anchors');
  assert.ok(roundRect.points.some((p) => p.handleOut || p.handleIn), 'Round offset corners have cubic handles');

  const bevelRect = createOffsetPath(baseRect, 15, { joins: 'bevel' })!;
  assert.ok(bevelRect);
  assert.equal(bevelRect.points.length, 8, 'Bevel offset on sharp rect creates 8-point chamfered octagon');
  assert.ok(bevelRect.points.every((p) => !p.handleOut && !p.handleIn), 'Bevel offset corners are sharp lines');

  // Extreme inward shrink collapses cleanly to null
  assert.equal(createOffsetPath(baseRect, -45, { joins: 'miter' }), null);

  // 2. Acute triangle Miter Limit fallback to Bevel
  const sharpTri: VectorPath = {
    id: 'tri_acute',
    type: 'path',
    name: 'Acute',
    points: [
      { x: 100, y: 200 },
      { x: 300, y: 180 },
      { x: 300, y: 220 },
    ],
    closed: true,
    fill: '#2680EB',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const miterHigh = createOffsetPath(sharpTri, 20, { joins: 'miter', miterLimit: 12 })!;
  const miterLow = createOffsetPath(sharpTri, 20, { joins: 'miter', miterLimit: 2 })!;
  const bHigh = getObjectBounds(miterHigh);
  const bLow = getObjectBounds(miterLow);
  assert.ok(bHigh.x < bLow.x - 20, 'High miterLimit extends acute spike farther than beveled low miterLimit');

  // 3. Open path bidirectional closed ribbon
  const openLine: VectorPath = {
    id: 'open_seg',
    type: 'path',
    name: 'Line',
    points: [
      { x: 50, y: 50 },
      { x: 150, y: 50 },
    ],
    closed: false,
    fill: null,
    stroke: '#111827',
    strokeWidth: 2,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const openFlat = createOffsetPath(openLine, 10, { joins: 'bevel' })!;
  assert.equal(openFlat.closed, true);
  assert.equal(Math.round(getObjectBounds(openFlat).width), 100);
  assert.equal(Math.round(getObjectBounds(openFlat).height), 20);

  const openRound = createOffsetPath(openLine, 10, { joins: 'round' })!;
  assert.equal(openRound.closed, true);
  assert.ok(getObjectBounds(openRound).width > 118, 'Round join open-path offset includes end semicircular caps');

  // 4. Compound path with hole: positive shrinks hole, negative enlarges hole
  const donut: VectorPath = {
    id: 'donut_off',
    type: 'path',
    name: 'Donut',
    points: [
      { x: 0, y: 0 },
      { x: 200, y: 0 },
      { x: 200, y: 200 },
      { x: 0, y: 200 },
    ],
    holes: [
      [
        { x: 60, y: 60 },
        { x: 60, y: 140 },
        { x: 140, y: 140 },
        { x: 140, y: 60 },
      ],
    ],
    closed: true,
    fill: '#FF9A00',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const donutExpand = createOffsetPath(donut, 10, { joins: 'miter' })!;
  assert.ok(donutExpand.holes && donutExpand.holes.length === 1);
  const expHoleW = getPointsBounds(donutExpand.holes![0]).width;
  assert.ok(expHoleW < 65, `Positive offset should shrink hole from 80 to ~60 (got ${expHoleW})`);

  const donutShrink = createOffsetPath(donut, -10, { joins: 'miter' })!;
  assert.ok(donutShrink.holes && donutShrink.holes.length === 1);
  const shrHoleW = getPointsBounds(donutShrink.holes![0]).width;
  assert.ok(shrHoleW > 95, `Negative offset should enlarge hole from 80 to ~100 (got ${shrHoleW})`);

  // 5. executeOffsetPathObjects: stacking order, multi-copies & text support
  const posRes = executeOffsetPathObjects([baseRect], [baseRect.id], 10, {
    joins: 'round',
    copies: 2,
  });
  assert.equal(posRes.newIds.length, 2);
  assert.equal(posRes.objects[posRes.objects.length - 1].id, baseRect.id, 'Positive offset places source on top');

  const negRes = executeOffsetPathObjects([baseRect], [baseRect.id], -8, {
    joins: 'miter',
    copies: 1,
  });
  assert.equal(negRes.objects[0].id, baseRect.id, 'Negative offset places inner copy on top');

  // 6. Live Offset Path effect applies Bevel join cleanly
  const liveBevelObj: VectorObject = {
    ...baseRect,
    effects: {
      liveOffsetPath: { enabled: true, offset: 12, joins: 'bevel', miterLimit: 4 },
    },
  };
  const liveGeom = applyLiveGeometryEffects(liveBevelObj);
  assert.equal(liveGeom.points.length, 8);
});

test('Adobe Illustrator Parity: Paste in Front/Back/Place, Simplify, Split Into Grid, Objects on Path, Clean Up, Select Same & Convert to Shape', () => {
  const makeBox = (id: string, x: number, y: number, fill = '#FF9A00', stroke = '#111827', sw = 2, opacity = 1): VectorObject => ({
    id,
    type: 'rect',
    name: id,
    x,
    y,
    width: 60,
    height: 40,
    rx: 0,
    fill,
    stroke,
    strokeWidth: sw,
    opacity,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  });

  // 1. Paste in Front / Paste in Back / Paste in Place / Paste Normal
  const stack: VectorObject[] = [makeBox('b0', 0, 0), makeBox('b1', 20, 20), makeBox('b2', 40, 40)];
  const clip = [makeBox('c0', 20, 20, '#2680EB')];

  const frontRes = pasteObjectsAtTarget(stack, clip, 'front', 'l1', ['b1']);
  assert.equal(frontRes.objects.length, 4);
  assert.equal(frontRes.objects[2].id, frontRes.newIds[0], 'Paste in Front inserts immediately above selected b1');
  assert.equal((frontRes.objects[2] as any).x, 20, 'Paste in Front keeps exact X coordinate');

  const backRes = pasteObjectsAtTarget(stack, clip, 'back', 'l1', ['b1']);
  assert.equal(backRes.objects[1].id, backRes.newIds[0], 'Paste in Back inserts immediately below selected b1');
  assert.equal(backRes.objects[2].id, 'b1');
  assert.equal((backRes.objects[1] as any).x, 20, 'Paste in Back keeps exact X coordinate');

  const normalRes = pasteObjectsAtTarget(stack, clip, 'normal', 'l1', ['b1']);
  assert.equal(normalRes.objects[3].id, normalRes.newIds[0], 'Normal Paste places on top');
  assert.equal((normalRes.objects[3] as any).x, 44, 'Normal Paste offsets +24px');

  // 2. Simplify Path with precision % and straightLines
  const wavy: VectorPath = {
    id: 'wavy_1',
    type: 'path',
    name: 'Wavy',
    closed: false,
    points: Array.from({ length: 16 }, (_, i) => ({
      x: i * 12,
      y: 100 + Math.sin(i * 0.7) * 6,
      smooth: true,
    })),
    fill: null,
    stroke: '#111827',
    strokeWidth: 2,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const simplifiedLo = simplifyPathWithOptions(wavy, {
    curvePrecisionPct: 25,
    angleThresholdDeg: 135,
    straightLines: false,
  });
  assert.ok(simplifiedLo.points.length < wavy.points.length, 'Simplify should reduce dense anchor points');

  const simplifiedStraight = simplifyPathWithOptions(wavy, {
    curvePrecisionPct: 70,
    angleThresholdDeg: 135,
    straightLines: true,
  });
  assert.ok(
    simplifiedStraight.points.every((p) => !p.handleIn && !p.handleOut),
    'Straight Lines option strips Bezier handles'
  );

  // 3. Split Into Grid (3x2 with gutter + guides)
  const bigBox = makeBox('grid_src', 100, 50);
  (bigBox as any).width = 220;
  (bigBox as any).height = 110;
  const gridRes = splitObjectsIntoGrid([bigBox], ['grid_src'], {
    rows: 2,
    cols: 2,
    rowGutter: 10,
    colGutter: 20,
    addGuides: true,
  });
  assert.equal(gridRes.newIds.length, 4);
  assert.equal((gridRes.objects[0] as any).width, 100);
  assert.equal((gridRes.objects[0] as any).height, 50);
  assert.equal((gridRes.objects[3] as any).x, 220);
  assert.equal((gridRes.objects[3] as any).y, 110);
  assert.ok(gridRes.guides.length >= 6);

  // 4. Clean Up (stray point, unpainted, empty text)
  const stray: VectorPath = {
    id: 'stray_1',
    type: 'path',
    name: 'Stray',
    points: [{ x: 10, y: 10 }],
    closed: false,
    fill: null,
    stroke: '#000000',
    strokeWidth: 1,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const unpainted = makeBox('unpainted_1', 0, 0, null as unknown as string, null as unknown as string, 0, 1);
  const emptyTxt: VectorText = {
    id: 'empty_txt',
    type: 'text',
    name: 'Empty',
    x: 0,
    y: 0,
    text: '   ',
    fontSize: 16,
    fontFamily: 'Inter',
    fontWeight: '400',
    fill: '#000000',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const validBox = makeBox('valid_1', 10, 10);
  const cleanRes = cleanUpObjects([stray, unpainted, emptyTxt, validBox], {
    strayPoints: true,
    unpaintedObjects: true,
    emptyTextPaths: true,
  });
  assert.equal(cleanRes.removedCount, 3);
  assert.deepEqual(cleanRes.objects.map((o) => o.id), ['valid_1']);

  // 5. Objects on Path (distributes items + repeat mode + tangent rotation)
  const spine: VectorPath = {
    id: 'spine_1',
    type: 'path',
    name: 'Spine',
    points: [
      { x: 0, y: 100 },
      { x: 200, y: 100 },
    ],
    closed: false,
    fill: null,
    stroke: '#111827',
    strokeWidth: 2,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const dot = makeBox('dot_1', 500, 500);
  const onPathRes = placeObjectsOnPath([spine, dot], ['spine_1', 'dot_1'], {
    followTangent: true,
    repeatCount: 5,
    keepSpine: true,
  });
  assert.equal(onPathRes.placedCount, 5);
  assert.equal(onPathRes.objects.length, 6); // 1 spine + 5 placed dots

  // 6. Select Same Fill & Stroke / Stroke Weight / Opacity & Convert to Shape
  const s1 = makeBox('s1', 0, 0, '#FF9A00', '#000000', 3, 0.8);
  const s2 = makeBox('s2', 80, 0, '#FF9A00', '#000000', 5, 0.8);
  const s3 = makeBox('s3', 160, 0, '#FF9A00', '#FFFFFF', 3, 1);
  assert.deepEqual(selectSameFillAndStroke([s1, s2, s3], ['s1']), ['s1', 's2']);
  assert.deepEqual(selectSameStrokeWeight([s1, s2, s3], ['s1']), ['s1', 's3']);
  assert.deepEqual(selectSameOpacity([s1, s2, s3], ['s1']), ['s1', 's2']);

  const convEll = convertObjectsToTargetShape([s1], ['s1'], 'ellipse');
  assert.equal(convEll.objects[0].type, 'ellipse');
  const convRound = convertObjectsToTargetShape(convEll.objects, ['s1'], 'roundedRect', 14);
  assert.equal(convRound.objects[0].type, 'rect');
  assert.equal((convRound.objects[0] as any).rx, 14);
});

test('createUnifiedSilhouetteOutline merges multi-color objects into 1 single-color outer outline behind artwork', () => {
  const redPart: VectorObject = {
    id: 'mc_red',
    type: 'rect',
    name: 'Red Part',
    x: 40,
    y: 40,
    width: 80,
    height: 80,
    rx: 0,
    fill: '#EF4444',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const bluePart: VectorObject = {
    id: 'mc_blue',
    type: 'ellipse',
    name: 'Blue Part',
    cx: 130,
    cy: 80,
    rx: 45,
    ry: 45,
    fill: '#2680EB',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const goldPart: VectorObject = {
    id: 'mc_gold',
    type: 'rect',
    name: 'Gold Part',
    x: 100,
    y: 95,
    width: 70,
    height: 55,
    rx: 8,
    fill: '#FF9A00',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };

  // 1. Hugging outer stroke (offset 0, single black stroke, grouped with intact multi-color fills)
  const strokeSil = executeOffsetPathObjects(
    [redPart, bluePart, goldPart],
    ['mc_red', 'mc_blue', 'mc_gold'],
    0,
    {
      uniteSilhouette: true,
      outlineStyle: 'stroke',
      outlineColor: '#111827',
      outlineStrokeWidth: 6,
      joins: 'round',
      groupResult: true,
    }
  );
  assert.equal(strokeSil.newIds.length, 1, 'Overlapping multi-color shapes unite into 1 outer outline path');
  assert.equal(strokeSil.objects.length, 4);
  assert.equal(strokeSil.objects[0].id, strokeSil.newIds[0], 'Unified outline is placed behind artwork');
  const outlinePath = strokeSil.objects[0] as VectorPath;
  assert.equal(outlinePath.fill, null);
  assert.equal(outlinePath.stroke, '#111827');
  assert.equal(outlinePath.strokeWidth, 6);
  assert.ok(strokeSil.groupId, 'Creates unified groupId');
  assert.ok(
    strokeSil.objects.every((o) => o.groupId === strokeSil.groupId),
    'Original multi-color objects and unified outline share 1 groupId'
  );
  // Original colors remain untouched
  assert.equal(strokeSil.objects.find((o) => o.id === 'mc_red')?.fill, '#EF4444');
  assert.equal(strokeSil.objects.find((o) => o.id === 'mc_blue')?.fill, '#2680EB');
  assert.equal(strokeSil.objects.find((o) => o.id === 'mc_gold')?.fill, '#FF9A00');

  // 2. Outward sticker backing (solid 1-color contour bridging slightly spaced shapes)
  const nearA: VectorObject = { ...redPart, id: 'near_a', x: 0, y: 0, width: 50, height: 50 };
  const nearB: VectorObject = { ...redPart, id: 'near_b', x: 56, y: 0, width: 50, height: 50, fill: '#10B981' };
  const stickerRes = createUnifiedSilhouetteOutline([nearA, nearB], ['near_a', 'near_b'], 10, {
    joins: 'round',
    outlineStyle: 'solid',
    outlineColor: '#FFFFFF',
    groupResult: false,
  });
  assert.equal(stickerRes.newIds.length, 1, 'Outward +10px offset bridges 6px gap into 1 continuous sticker border');
  const stickerPath = stickerRes.objects[0] as VectorPath;
  assert.equal(stickerPath.fill, '#FFFFFF');
  assert.equal(stickerPath.stroke, null);
  assert.equal(stickerRes.groupId, null);

  // 3. Open stroked line/pen path combined with closed shape expands stroke width cleanly
  const openStroke: VectorPath = {
    id: 'open_line',
    type: 'path',
    name: 'Open Line',
    points: [
      { x: 40, y: 120 },
      { x: 140, y: 120 },
    ],
    closed: false,
    fill: null,
    stroke: '#10B981',
    strokeWidth: 16,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const openUnion = createUnifiedSilhouetteOutline([redPart, openStroke], ['mc_red', 'open_line'], 0, {
    joins: 'round',
    outlineStyle: 'stroke',
    outlineColor: '#000000',
    outlineStrokeWidth: 4,
  });
  assert.equal(openUnion.newIds.length, 1, 'Open stroked path merges cleanly with closed shape into 1 silhouette');
});



test('Adobe Illustrator Parity: Paste in Front/Back/Place, Simplify, Split Into Grid, Objects on Path, Clean Up, Select Same & Convert to Shape', () => {
  const makeBox = (id: string, x: number, y: number, fill = '#FF9A00', stroke = '#111827', sw = 2, opacity = 1): VectorObject => ({
    id,
    type: 'rect',
    name: id,
    x,
    y,
    width: 60,
    height: 40,
    rx: 0,
    fill,
    stroke,
    strokeWidth: sw,
    opacity,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  });

  // 1. Paste in Front / Paste in Back / Paste in Place / Paste Normal
  const stack: VectorObject[] = [makeBox('b0', 0, 0), makeBox('b1', 20, 20), makeBox('b2', 40, 40)];
  const clip = [makeBox('c0', 20, 20, '#2680EB')];

  const frontRes = pasteObjectsAtTarget(stack, clip, 'front', 'l1', ['b1']);
  assert.equal(frontRes.objects.length, 4);
  assert.equal(frontRes.objects[2].id, frontRes.newIds[0], 'Paste in Front inserts immediately above selected b1');
  assert.equal((frontRes.objects[2] as any).x, 20, 'Paste in Front keeps exact X coordinate');

  const backRes = pasteObjectsAtTarget(stack, clip, 'back', 'l1', ['b1']);
  assert.equal(backRes.objects[1].id, backRes.newIds[0], 'Paste in Back inserts immediately below selected b1');
  assert.equal(backRes.objects[2].id, 'b1');
  assert.equal((backRes.objects[1] as any).x, 20, 'Paste in Back keeps exact X coordinate');

  const normalRes = pasteObjectsAtTarget(stack, clip, 'normal', 'l1', ['b1']);
  assert.equal(normalRes.objects[3].id, normalRes.newIds[0], 'Normal Paste places on top');
  assert.equal((normalRes.objects[3] as any).x, 44, 'Normal Paste offsets +24px');

  // 2. Simplify Path with precision % and straightLines
  const wavy: VectorPath = {
    id: 'wavy_1',
    type: 'path',
    name: 'Wavy',
    closed: false,
    points: Array.from({ length: 16 }, (_, i) => ({
      x: i * 12,
      y: 100 + Math.sin(i * 0.7) * 6,
      smooth: true,
    })),
    fill: null,
    stroke: '#111827',
    strokeWidth: 2,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const simplifiedLo = simplifyPathWithOptions(wavy, {
    curvePrecisionPct: 25,
    angleThresholdDeg: 135,
    straightLines: false,
  });
  assert.ok(simplifiedLo.points.length < wavy.points.length, 'Simplify should reduce dense anchor points');

  const simplifiedStraight = simplifyPathWithOptions(wavy, {
    curvePrecisionPct: 70,
    angleThresholdDeg: 135,
    straightLines: true,
  });
  assert.ok(
    simplifiedStraight.points.every((p) => !p.handleIn && !p.handleOut),
    'Straight Lines option strips Bezier handles'
  );

  // 3. Split Into Grid (3x2 with gutter + guides)
  const bigBox = makeBox('grid_src', 100, 50);
  (bigBox as any).width = 220;
  (bigBox as any).height = 110;
  const gridRes = splitObjectsIntoGrid([bigBox], ['grid_src'], {
    rows: 2,
    cols: 2,
    rowGutter: 10,
    colGutter: 20,
    addGuides: true,
  });
  assert.equal(gridRes.newIds.length, 4);
  assert.equal((gridRes.objects[0] as any).width, 100);
  assert.equal((gridRes.objects[0] as any).height, 50);
  assert.equal((gridRes.objects[3] as any).x, 220);
  assert.equal((gridRes.objects[3] as any).y, 110);
  assert.ok(gridRes.guides.length >= 6);

  // 4. Clean Up (stray point, unpainted, empty text)
  const stray: VectorPath = {
    id: 'stray_1',
    type: 'path',
    name: 'Stray',
    points: [{ x: 10, y: 10 }],
    closed: false,
    fill: null,
    stroke: '#000000',
    strokeWidth: 1,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const unpainted = makeBox('unpainted_1', 0, 0, null as unknown as string, null as unknown as string, 0, 1);
  const emptyTxt: VectorText = {
    id: 'empty_txt',
    type: 'text',
    name: 'Empty',
    x: 0,
    y: 0,
    text: '   ',
    fontSize: 16,
    fontFamily: 'Inter',
    fontWeight: '400',
    fill: '#000000',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const validBox = makeBox('valid_1', 10, 10);
  const cleanRes = cleanUpObjects([stray, unpainted, emptyTxt, validBox], {
    strayPoints: true,
    unpaintedObjects: true,
    emptyTextPaths: true,
  });
  assert.equal(cleanRes.removedCount, 3);
  assert.deepEqual(cleanRes.objects.map((o) => o.id), ['valid_1']);

  // 5. Objects on Path (distributes items + repeat mode + tangent rotation)
  const spine: VectorPath = {
    id: 'spine_1',
    type: 'path',
    name: 'Spine',
    points: [
      { x: 0, y: 100 },
      { x: 200, y: 100 },
    ],
    closed: false,
    fill: null,
    stroke: '#111827',
    strokeWidth: 2,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const dot = makeBox('dot_1', 500, 500);
  const onPathRes = placeObjectsOnPath([spine, dot], ['spine_1', 'dot_1'], {
    followTangent: true,
    repeatCount: 5,
    keepSpine: true,
  });
  assert.equal(onPathRes.placedCount, 5);
  assert.equal(onPathRes.objects.length, 6); // 1 spine + 5 placed dots

  // 6. Select Same Fill & Stroke / Stroke Weight / Opacity & Convert to Shape
  const s1 = makeBox('s1', 0, 0, '#FF9A00', '#000000', 3, 0.8);
  const s2 = makeBox('s2', 80, 0, '#FF9A00', '#000000', 5, 0.8);
  const s3 = makeBox('s3', 160, 0, '#FF9A00', '#FFFFFF', 3, 1);
  assert.deepEqual(selectSameFillAndStroke([s1, s2, s3], ['s1']), ['s1', 's2']);
  assert.deepEqual(selectSameStrokeWeight([s1, s2, s3], ['s1']), ['s1', 's3']);
  assert.deepEqual(selectSameOpacity([s1, s2, s3], ['s1']), ['s1', 's2']);

  const convEll = convertObjectsToTargetShape([s1], ['s1'], 'ellipse');
  assert.equal(convEll.objects[0].type, 'ellipse');
  const convRound = convertObjectsToTargetShape(convEll.objects, ['s1'], 'roundedRect', 14);
  assert.equal(convRound.objects[0].type, 'rect');
  assert.equal((convRound.objects[0] as any).rx, 14);
});

test('Adobe Illustrator CC Keyboard Shortcuts: complete tool & menu coverage, zero preset conflicts, normalization, and event matching', () => {
  // 1. Every single one of the 50 ToolIds must have a corresponding tool_<id> entry
  const allToolIds: ToolId[] = [
    'select', 'direct', 'groupSelect', 'lasso', 'magicWand',
    'pen', 'addAnchor', 'deleteAnchor', 'anchorPoint', 'curvature',
    'pencil', 'smooth', 'blobBrush', 'scissors', 'knife',
    'eraser', 'shapeBuilder', 'blend', 'line', 'arc',
    'rect', 'roundedRect', 'ellipse', 'polygon', 'star',
    'spiral', 'rectGrid', 'polarGrid', 'text', 'areaType',
    'typeOnPath', 'verticalType', 'gradient', 'eyedropper', 'artboard',
    'width', 'brush', 'livePaint', 'freeTransform', 'rotate',
    'reflect', 'scaleTool', 'shear', 'liquify', 'gradientMesh',
    'symbolSprayer', 'measure', 'hand', 'rotateView', 'zoom',
  ];
  const entryIds = new Set(DEFAULT_SHORTCUTS.map((s) => s.id));
  for (const toolId of allToolIds) {
    assert.ok(entryIds.has(`tool_${toolId}` as any), `Missing shortcut registry entry for tool_${toolId}`);
  }
  for (const cat of SHORTCUT_CATEGORIES) {
    assert.ok(
      DEFAULT_SHORTCUTS.some((s) => s.category === cat),
      `Missing shortcut entries in category ${cat}`
    );
  }

  // 2. Both presets have zero duplicate combo collisions
  const aiMap = buildShortcutPresetMap('illustrator_cc');
  assert.deepEqual(findShortcutConflicts(aiMap), {}, 'Adobe Illustrator CC preset must have zero conflicts');

  const classicMap = buildShortcutPresetMap('vecta_classic');
  assert.deepEqual(findShortcutConflicts(classicMap), {}, 'NAYSOFT VECTA Classic preset must have zero conflicts');

  assert.equal(detectActivePreset(aiMap), 'illustrator_cc');
  assert.equal(detectActivePreset(classicMap), 'vecta_classic');

  // 3. Exact Adobe Illustrator CC defaults
  assert.equal(aiMap.tool_scaleTool, 'S');
  assert.equal(aiMap.tool_gradient, 'G');
  assert.equal(aiMap.tool_gradientMesh, 'U');
  assert.equal(aiMap.tool_livePaint, 'K');
  assert.equal(aiMap.tool_rotateView, 'Shift+H');
  assert.equal(aiMap.tool_drawMode, 'Shift+D');
  assert.equal(aiMap.cmd_edit_keyboardShortcuts, 'Alt+Shift+Ctrl+K');
  assert.equal(aiMap.cmd_view_actualSize, 'Ctrl+1');
  assert.equal(aiMap.cmd_view_zoomIn, 'Ctrl+=');
  assert.equal(aiMap.cmd_view_zoomOut, 'Ctrl+-');
  assert.equal(aiMap.cmd_view_pixelPreview, 'Alt+Ctrl+Y');
  assert.equal(aiMap.cmd_view_overprint, 'Alt+Shift+Ctrl+Y');
  assert.equal(aiMap.cmd_view_rulers, 'Ctrl+R');
  assert.equal(aiMap.cmd_view_grid, "Ctrl+'");
  assert.equal(aiMap.cmd_view_snapGrid, "Shift+Ctrl+'");
  assert.equal(aiMap.cmd_view_snapPoint, "Alt+Ctrl+'");
  assert.equal(aiMap.cmd_file_docSetup, 'Alt+Ctrl+P');
  assert.equal(aiMap.cmd_object_compoundMake, 'Ctrl+8');
  assert.equal(aiMap.cmd_type_character, 'Ctrl+T');
  assert.equal(aiMap.cmd_type_glyphs, 'Alt+Shift+F11');

  // 4. Combo normalization & event formatting
  assert.equal(normalizeShortcutCombo('ctrl+shift+z'), 'Shift+Ctrl+Z');
  assert.equal(normalizeShortcutCombo('Ctrl+Alt+Shift+k'), 'Alt+Shift+Ctrl+K');
  assert.equal(normalizeShortcutCombo('Shift+Ctrl+"'), "Shift+Ctrl+'");
  assert.equal(normalizeShortcutCombo('ctrl+{'), 'Shift+Ctrl+[');
  assert.equal(normalizeShortcutCombo('delete'), 'Del');

  assert.equal(
    formatEventCombo({ key: '"', code: 'Quote', ctrlKey: true, metaKey: false, altKey: false, shiftKey: true }),
    "Shift+Ctrl+'"
  );
  assert.equal(
    formatEventCombo({ key: '+', code: 'Equal', ctrlKey: false, metaKey: false, altKey: false, shiftKey: true }),
    '='
  );

  // 5. Event matching (tools, menu commands, zoom/add-anchor aliases, custom overrides)
  assert.equal(
    matchEventToShortcutAction(
      { key: 's', code: 'KeyS', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false },
      aiMap
    ),
    'tool_scaleTool'
  );
  assert.equal(
    matchEventToShortcutAction(
      { key: 'g', code: 'KeyG', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false },
      aiMap
    ),
    'tool_gradient'
  );
  assert.equal(
    matchEventToShortcutAction(
      { key: 'u', code: 'KeyU', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false },
      aiMap
    ),
    'tool_gradientMesh'
  );
  assert.equal(
    matchEventToShortcutAction(
      { key: 'k', code: 'KeyK', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false },
      aiMap
    ),
    'tool_livePaint'
  );
  assert.equal(
    matchEventToShortcutAction(
      { key: 'K', code: 'KeyK', ctrlKey: true, metaKey: false, altKey: true, shiftKey: true },
      aiMap
    ),
    'cmd_edit_keyboardShortcuts'
  );
  assert.equal(
    matchEventToShortcutAction(
      { key: '+', code: 'Equal', ctrlKey: true, metaKey: false, altKey: false, shiftKey: true },
      aiMap
    ),
    'cmd_view_zoomIn'
  );
  assert.equal(
    matchEventToShortcutAction(
      { key: '+', code: 'Equal', ctrlKey: false, metaKey: false, altKey: false, shiftKey: true },
      aiMap
    ),
    'tool_addAnchor'
  );

  // 6. Custom override + conflict detection + cheat sheet export
  const customMap = { ...aiMap, tool_polygon: 'V' };
  assert.equal(detectActivePreset(customMap), 'custom');
  const conflicts = findShortcutConflicts(customMap);
  assert.ok(conflicts['V']?.includes('tool_select') && conflicts['V']?.includes('tool_polygon'));

  const cheatSheet = formatShortcutCheatSheetText(aiMap);
  assert.ok(cheatSheet.includes('[TOOLS]'));
  assert.ok(cheatSheet.includes('[VIEW]'));
  assert.ok(cheatSheet.includes('Alt+Shift+Ctrl+K'));
});

test('Cititex Mockup & Proforma Studio: filename inference, print cm sizing, placement math, and side-by-side proof layout', () => {
  // 1. Starter templates exist with valid SVG data URIs
  assert.ok(BUILTIN_MOCKUP_TEMPLATES.length >= 4);
  assert.ok(BUILTIN_MOCKUP_TEMPLATES.every((t) => t.imageDataUrl.startsWith('data:image/svg+xml')));

  // 2. Smart filename metadata inference
  const backNavy = inferMockupMetaFromFilename('NSA_7200-Navy_Belakang.jpg');
  assert.equal(backNavy.side, 'Belakang');
  assert.equal(backNavy.garmentColor, 'Navy');
  assert.equal(backNavy.cleanName, 'NSA 7200 Navy Belakang');

  const sleeveWhite = inferMockupMetaFromFilename('Kaoss_Putih_Left_Sleeve.png');
  assert.equal(sleeveWhite.side, 'Lengan Kiri');
  assert.equal(sleeveWhite.garmentColor, 'White');

  // 3. Print cm sizing preserves artwork aspect ratio inside Cititex print limits
  const a3Dims = computeArtworkPrintCm(350, 360, 29, 40);
  assert.equal(a3Dims.lebarCm, 29);
  assert.equal(a3Dims.panjangCm, 29.8);

  const logoDims = computeArtworkPrintCm(400, 200, 10, 10);
  assert.equal(logoDims.lebarCm, 10);
  assert.equal(logoDims.panjangCm, 5);

  // 4. Placement rect stays centered on print zone and maintains aspect ratio
  const chestPreset = getQuickPlacementPreset('full_front');
  const artRect = computeArtworkPlacementRect(800, 960, 1.5, chestPreset);
  assert.equal(artRect.width, 272); // 800 * 0.34
  assert.equal(Math.round(artRect.height), 181);
  assert.equal(Math.round(artRect.x + artRect.width / 2), 400);

  // 5. Cititex side-by-side proof layout matches non-overlapping Left Mockup + Right Artwork Proof
  const pairLayout = computeCititexProofLayout({
    outputWidth: 1600,
    outputHeight: 860,
    mockupAspect: 800 / 960,
    artworkAspect: 1,
    includeSpecStrip: true,
  });
  assert.ok(pairLayout.leftCardRect.x + pairLayout.leftCardRect.width < pairLayout.rightProofZoneRect.x);
  assert.ok(pairLayout.footerRect !== null);
  assert.ok(pairLayout.leftImageRect.width > 0 && pairLayout.rightArtworkRect.width > 0);

  // 6. Export filename & proforma spec formatting
  const spec = {
    side: 'Depan' as const,
    type: 'DTF A3' as const,
    lebarCm: 35,
    panjangCm: 36,
    note: 'DEPAN STANDARD',
    productName: 'NSA 7200 Navy 2XL',
    includeSpecStrip: false,
    proofBgHex: '#5E5E5E',
  };
  const summary = formatCititexProformaSummary(spec);
  assert.ok(summary.includes('Side: Depan') && summary.includes('35 cm') && summary.includes('NSA 7200 Navy 2XL'));
  assert.equal(
    buildCititexExportFilename('Desain Kelas 4A', spec, 'cititex_pair'),
    'cititex-proforma-desain-kelas-4a-depan-35x36cm.png'
  );
  assert.equal(
    buildCititexExportFilename('Desain Kelas 4A', spec, 'dtf_transparent'),
    'cetak-desain-kelas-4a-depan-35x36cm.png'
  );
});

test('Cititex Multi-Side, Celana & Bawa Kaos Sendiri (CMT): presets, template routing, sheet layout, and batch summary', () => {
  // 1. All requested apparel sides & pants templates exist
  const flatSides = MOCKUP_SIDE_GROUPS.flatMap((g) => g.sides.map((s) => s.side));
  for (const requiredSide of [
    'Depan',
    'Dada Kiri',
    'Dada Kanan',
    'Depan Bawah',
    'Depan Bawah Kiri',
    'Depan Bawah Kanan',
    'Belakang',
    'Belakang Bawah Kiri',
    'Belakang Bawah Kanan',
    'Lengan Kiri',
    'Lengan Kanan',
    'Label',
    'Celana Kiri',
    'Celana Kanan',
    'Celana Belakang',
  ] as const) {
    assert.ok(flatSides.includes(requiredSide), `Missing required side ${requiredSide}`);
  }
  assert.ok(BUILTIN_MOCKUP_TEMPLATES.some((t) => t.id === 'builtin_pants_black_front'));
  assert.ok(BUILTIN_MOCKUP_TEMPLATES.some((t) => t.id === 'builtin_pants_navy_back'));

  // 2. Filename inference for pants, neck label, right chest, front bottom left, right sleeve
  assert.equal(inferMockupMetaFromFilename('Celana_Training_Hitam_Depan.png').side, 'Celana Kiri');
  assert.equal(inferMockupMetaFromFilename('Shorts_Navy_Belakang.jpg').side, 'Celana Belakang');
  assert.equal(inferMockupMetaFromFilename('Mockup_Label_Leher_Putih.png').side, 'Label');
  assert.equal(inferMockupMetaFromFilename('Kaos_Dada_Kanan_Hitam.png').side, 'Dada Kanan');
  assert.equal(inferMockupMetaFromFilename('Kaos_Depan_Bawah_Kiri_Navy.png').side, 'Depan Bawah Kiri');
  assert.equal(inferMockupMetaFromFilename('Mockup_Right_Sleeve_Black.png').side, 'Lengan Kanan');

  // 3. Recommended template & placement preset routing per side
  assert.equal(
    findRecommendedTemplateForSide(BUILTIN_MOCKUP_TEMPLATES, 'Celana Kiri').id,
    'builtin_pants_black_front'
  );
  assert.equal(
    findRecommendedTemplateForSide(BUILTIN_MOCKUP_TEMPLATES, 'Belakang Bawah Kanan').id,
    'builtin_nsa_maroon_back'
  );
  const labelPreset = getQuickPlacementPreset(getPresetForMockupSide('Label'));
  assert.ok(labelPreset.centerY < 0.25 && labelPreset.widthRatio <= 0.12);
  const bottomRightPreset = getQuickPlacementPreset(getPresetForMockupSide('Depan Bawah Kanan'));
  assert.ok(bottomRightPreset.centerY > 0.65 && bottomRightPreset.centerX < 0.45);
  assert.equal(getDefaultSideMeta('Celana Kiri').defaultNote, 'CELANA PAHA KIRI');

  // 4. Customer's Own Garment (Bawa Kaos Sendiri / CMT) + Multi-Side Batch Summary
  const slots: CititexOrderSlot[] = [
    {
      id: 's1',
      templateId: 'builtin_nsa_black_front',
      placement: getQuickPlacementPreset('left_chest'),
      spec: {
        side: 'Dada Kiri',
        type: 'DTF Logo (10cm)',
        lebarCm: 9,
        panjangCm: 9,
        note: 'DADA KIRI',
        productName: '',
        includeSpecStrip: true,
        proofBgHex: '#5E5E5E',
        customerOwnGarment: true,
        garmentNote: 'Bawa Kaos Katun Hitam + Celana Training Customer',
      },
      sourceMode: 'artboard',
      sourceObjectIds: [],
      sourceArtboardId: 'ab_1',
    },
    {
      id: 's2',
      templateId: 'builtin_pants_black_front',
      placement: getQuickPlacementPreset('pants_left_thigh'),
      spec: {
        side: 'Celana Kiri',
        type: 'DTF Logo (10cm)',
        lebarCm: 10,
        panjangCm: 8,
        note: 'CELANA PAHA KIRI',
        productName: '',
        includeSpecStrip: true,
        proofBgHex: '#5E5E5E',
        customerOwnGarment: true,
        garmentNote: 'Bawa Kaos Katun Hitam + Celana Training Customer',
      },
      sourceMode: 'artboard',
      sourceObjectIds: [],
      sourceArtboardId: 'ab_1',
    },
  ];
  const multiText = formatMultiSideCititexSummary(slots);
  assert.ok(multiText.includes('#1 Side: Dada Kiri'));
  assert.ok(multiText.includes('#2 Side: Celana Kiri'));
  assert.ok(multiText.includes('Bawa Kaos/Bahan Sendiri (CMT)'));

  // 5. Multi-side sheet grid layout produces 2 non-overlapping columns for 5 slots
  const sheet = computeMultiSideSheetLayout(5, 1800);
  assert.equal(sheet.columns, 2);
  assert.equal(sheet.cellRects.length, 5);
  assert.ok(sheet.cellRects[0].x + sheet.cellRects[0].width < sheet.cellRects[1].x);
  assert.ok(sheet.cellRects[0].y + sheet.cellRects[0].height < sheet.cellRects[2].y);
  assert.equal(
    buildCititexExportFilename('Tim Futsal', slots[0].spec, 'multi_sheet'),
    'cititex-multi-sisi-tim-futsal.png'
  );
});

test('Cititex Web Catalog & SSRF Guard: strict allowlist, _next/image unwrap, sitemap parse & merge, and side mapping', () => {
  // 1. Strict SSRF allowlist rejects unsafe hosts, schemes, IPs, ports, and path traversal
  assert.equal(
    isAllowedCititexAssetUrl('https://cititex.com/master/api/v1/uploads/category/album/front/99-Black.jpg'),
    true
  );
  assert.equal(
    isAllowedCititexAssetUrl('https://cititex.com/api/uploads/category/album/front_side/87-Lilac.jpg'),
    true
  );
  assert.equal(
    isAllowedCititexAssetUrl('http://cititex.com/master/api/v1/uploads/category/album/front/99-Black.jpg'),
    false
  );
  assert.equal(isAllowedCititexAssetUrl('https://127.0.0.1/master/api/v1/uploads/a.jpg'), false);
  assert.equal(isAllowedCititexAssetUrl('https://169.254.169.254/latest/meta-data'), false);
  assert.equal(isAllowedCititexAssetUrl('https://evil.example.com/master/api/v1/uploads/a.jpg'), false);
  assert.equal(isAllowedCititexAssetUrl('https://cititex.com:8443/master/api/v1/uploads/a.jpg'), false);
  assert.equal(
    isAllowedCititexAssetUrl('https://cititex.com/master/api/v1/uploads/../../secret'),
    false
  );

  // 2. Next.js optimizer URL unwrap validates inner asset path
  assert.equal(
    normalizeCititexImageRequestUrl(
      'https://cititex.com/_next/image?url=%2Fmaster%2Fapi%2Fv1%2Fuploads%2Fcategory%2Falbum%2Ffront%2F99-Salmon.jpg&w=1920&q=75'
    ),
    'https://cititex.com/master/api/v1/uploads/category/album/front/99-Salmon.jpg'
  );
  assert.equal(
    normalizeCititexImageRequestUrl('https://cititex.com/_next/image?url=https%3A%2F%2Fevil.com%2Fx.png&w=64'),
    null
  );

  // 3. Asset URL builder, view mapping & color luminance helpers
  assert.equal(
    buildCititexAssetUrl(99, 'Royal Blue', 'back', 'master'),
    'https://cititex.com/master/api/v1/uploads/category/album/back/99-Royal%20Blue.jpg'
  );
  assert.equal(
    buildCititexAssetUrl(87, 'Lilac', 'front', 'thumb'),
    'https://cititex.com/api/uploads/category/album/front_side/87-Lilac.jpg'
  );
  assert.equal(mapCititexSideToMockupSide('front'), 'Depan');
  assert.equal(mapCititexSideToMockupSide('back'), 'Belakang');
  assert.equal(mapCititexSideToMockupSide('left'), 'Lengan Kiri');
  assert.equal(mapCititexSideToMockupSide('right'), 'Lengan Kanan');
  assert.equal(mapCititexSideToMockupSide('label'), 'Label');
  assert.equal(isLightGarmentColorName('White'), true);
  assert.equal(isLightGarmentColorName('Black'), false);
  assert.ok(getCititexColorHex('Navy').startsWith('#'));

  // 4. Sitemap XML parsing & catalog merging discovers live products + colors cleanly
  const sampleXml = `
    <urlset>
      <url><loc>https://cititex.com/id/product/new-states-apparel-premium-cotton-t-shirt-7200-99?color=Aqua%20Mint</loc></url>
      <url><loc>https://cititex.com/id/product/new-states-apparel-oversized-heavyweight-5500-150?color=Washed%20Black</loc></url>
      <url><loc>https://cititex.com/id/design</loc></url>
    </urlset>
  `;
  const parsed = parseCititexSitemapXml(sampleXml);
  assert.equal(parsed.length, 2);
  const merged = mergeCititexCatalogWithSitemap(parsed);
  assert.ok(merged.length >= CURATED_CITITEX_WEB_PRODUCTS.length + 1);
  const nsa7200 = merged.find((p) => p.id === 99)!;
  assert.ok(nsa7200.colors.includes('Aqua Mint'));
  const newProd = merged.find((p) => p.id === 150)!;
  assert.equal(newProd.name, 'NSA Oversized Heavyweight 5500');
  assert.deepEqual(newProd.colors, ['Washed Black']);
});

test('Cititex Row Lineup & Editable Canvas Builder: 4-side horizontal jejer + unlocked vector objects + aligned proof cards', () => {
  // 1. Horizontal single-row layout arranges 4 columns left-to-right on same Y with proof below each garment
  const rowLayout = computeMultiSideRowLayout(4, 1800, true);
  assert.equal(rowLayout.columns, 4);
  assert.equal(rowLayout.columnsRects.length, 4);
  for (let i = 0; i < 3; i++) {
    assert.ok(
      rowLayout.columnsRects[i].columnRect.x + rowLayout.columnsRects[i].columnRect.width <
        rowLayout.columnsRects[i + 1].columnRect.x,
      'Columns must be arranged strictly side-by-side in 1 horizontal row'
    );
    assert.equal(rowLayout.columnsRects[i].columnRect.y, rowLayout.columnsRects[i + 1].columnRect.y);
  }
  const col0 = rowLayout.columnsRects[0];
  assert.ok(col0.proofCardRect !== null && col0.proofArtworkZoneRect !== null);
  assert.ok(
    col0.proofCardRect!.y > col0.mockupCardRect.y + col0.mockupCardRect.height,
    'Artwork proof box must align directly beneath its garment mockup'
  );
  assert.equal(
    buildCititexExportFilename('Kaos Angkatan', {
      side: 'Depan',
      type: 'DTF A3',
      lebarCm: 29,
      panjangCm: 30,
      note: 'DEPAN',
      productName: 'NSA 7200 Black',
      includeSpecStrip: true,
      proofBgHex: '#5E5E5E',
    }, 'row_lineup'),
    'cititex-jejer-kaos-angkatan.png'
  );

  // 2. Editable Canvas Builder places unlocked garment photos, grouped vector artwork & proof cards
  const doc = createStarterDocument();
  const visibleArtwork = doc.objects.filter((o) => o.visible && !o.isClipMask);
  assert.ok(visibleArtwork.length >= 2);

  const templatesById: Record<string, (typeof BUILTIN_MOCKUP_TEMPLATES)[number]> = {};
  for (const t of BUILTIN_MOCKUP_TEMPLATES) templatesById[t.id] = t;

  const fourSides = ['Depan', 'Belakang', 'Lengan Kiri', 'Lengan Kanan'] as const;
  const slots: CititexOrderSlot[] = fourSides.map((side, idx) => {
    const tpl = findRecommendedTemplateForSide(BUILTIN_MOCKUP_TEMPLATES, side);
    return {
      id: `row_slot_${idx}`,
      templateId: tpl.id,
      placement: getQuickPlacementPreset(getPresetForMockupSide(side), tpl.defaultPlacement.blendMode),
      spec: {
        side,
        type: side === 'Depan' || side === 'Belakang' ? 'DTF A3' : 'DTF Logo (10cm)',
        lebarCm: side === 'Depan' || side === 'Belakang' ? 29 : 8,
        panjangCm: side === 'Depan' || side === 'Belakang' ? 30 : 8,
        note: getDefaultSideMeta(side).defaultNote,
        productName: 'NSA 7200 Black',
        includeSpecStrip: true,
        proofBgHex: '#5E5E5E',
      },
      sourceMode: 'artboard',
      sourceObjectIds: [],
      sourceArtboardId: doc.artboards![0].id,
    };
  });

  const sourceMap: Record<string, typeof visibleArtwork> = {};
  for (const s of slots) sourceMap[s.id] = visibleArtwork;

  const built = buildEditableCanvasMockupObjects({
    slots,
    templatesById,
    sourceObjectsBySlotId: sourceMap,
    origin: { x: 1000, y: 0 },
    layerId: doc.layers[0].id,
    includeProofCards: true,
    columnWidth: 340,
  });

  assert.ok(built.artboardWidth > 1400 && built.artboardHeight > 600);
  const garmentImgs = built.objects.filter((o) => o.type === 'image');
  assert.equal(garmentImgs.length, 4, 'Must insert 4 unlocked garment mockup images');
  assert.ok(garmentImgs.every((img) => img.locked === false));
  for (let i = 0; i < 3; i++) {
    assert.ok(garmentImgs[i].x < garmentImgs[i + 1].x, 'Garment images must sit side-by-side in 1 row');
  }

  // Must generate 8 groups (4 garment sablon groups + 4 artwork proof groups)
  assert.equal(built.groups.length, 8);
  assert.equal(built.artworkGroupIds.length, 8);
  const proofBgs = built.objects.filter((o) => o.type === 'rect' && o.name.startsWith('Latar Artwork Proof'));
  assert.equal(proofBgs.length, 4);
  assert.ok(proofBgs.every((bg, idx) => getObjectBounds(bg).y > garmentImgs[idx].y + garmentImgs[idx].height));

  // Verify every cloned artwork object is unlocked and positioned inside the new artboard bounds
  const clonedArtworkObjs = built.objects.filter((o) => Boolean(o.groupId));
  assert.equal(clonedArtworkObjs.length, visibleArtwork.length * 8);
  assert.ok(clonedArtworkObjs.every((o) => o.locked === false && o.visible === true));
  const sleeveArtBounds = getObjectBounds(
    clonedArtworkObjs.find((o) => o.name.startsWith('Sablon Lengan Kiri'))!
  );
  assert.ok(sleeveArtBounds.x > 1000 && sleeveArtBounds.x < 1000 + built.artboardWidth);
  const sleeveText = clonedArtworkObjs.find(
    (o) => o.type === 'text' && o.name.startsWith('Sablon Lengan Kiri')
  );
  assert.ok(sleeveText && sleeveText.type === 'text');
  assert.ok(
    sleeveText.fontSize < 4,
    `Sleeve cloned text fontSize must scale proportionally (<4pt), got ${sleeveText.fontSize}`
  );
});

test('Closed-circle Type on Path centers top/bottom/side presets symmetrically without seam clipping or inversion', () => {
  const cx = 300;
  const cy = 300;
  const r = 120;
  const circle: VectorObject = {
    id: 'circ_precision',
    type: 'ellipse',
    name: 'Lingkaran Stamp',
    cx,
    cy,
    rx: r,
    ry: r,
    fill: null,
    stroke: '#1E293B',
    strokeWidth: 1,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };

  const base = createTextOnPathFromObject(circle, 'ATAS MELINGKAR', {
    fontSize: 20,
    fill: '#0F172A',
  })!;
  assert.ok(base);
  assert.equal(base.pathClosed, true);

  // 1) Top (12:00) centered across seam (0%)
  const topRes = computePathTextGlyphPlacements({
    ...base,
    textAlign: 'center',
    pathStartOffset: 0,
    pathFlip: false,
    pathAlign: 'baseline',
    baselineShift: 0,
  });
  assert.equal(topRes.glyphs.length, 'ATAS MELINGKAR'.length);
  const topFirst = topRes.glyphs[0];
  const topLast = topRes.glyphs[topRes.glyphs.length - 1];
  const topMid = topRes.glyphs[Math.floor(topRes.glyphs.length / 2)];
  assert.ok(topFirst.x < cx && topLast.x > cx, 'Top centered text must straddle 12:00 cx');
  assert.ok(Math.abs((topFirst.x + topLast.x) / 2 - cx) < 18, 'Top arc must be horizontally symmetric around cx');
  assert.ok(topMid.y <= cy - r + 4, 'Top baseline must sit at top circle perimeter');
  assert.ok(Math.abs(topMid.angleDeg) < 10, 'Top middle glyph must be upright');

  // 2) Bottom Readable (6:00) at 50% flipped + ascender outside bottom arc
  const bottomRes = computePathTextGlyphPlacements({
    ...base,
    text: 'BAWAH PRESISI',
    textAlign: 'center',
    pathStartOffset: 50,
    pathFlip: true,
    pathAlign: 'ascender',
    baselineShift: 0,
  });
  assert.equal(bottomRes.glyphs.length, 'BAWAH PRESISI'.length);
  const botFirst = bottomRes.glyphs[0];
  const botLast = bottomRes.glyphs[bottomRes.glyphs.length - 1];
  const botMid = bottomRes.glyphs[Math.floor(bottomRes.glyphs.length / 2)];
  assert.ok(botFirst.x < cx && botLast.x > cx, 'Bottom readable text must flow left-to-right straddling cx');
  assert.ok(botFirst.x < botLast.x, 'First glyph B must sit left of last glyph I');
  assert.ok(Math.abs((botFirst.x + botLast.x) / 2 - cx) < 18, 'Bottom arc must be horizontally symmetric around cx');
  assert.ok(Math.abs(botMid.angleDeg) < 10, 'Bottom flipped glyph must be right-side up (~0 deg)');
  assert.ok(botMid.y > cy + r + 8, 'Bottom ascender-aligned glyph baseline must sit outside bottom edge');

  // 3) Right (3:00) at 25% & Left (9:00) at 75%
  const rightRes = computePathTextGlyphPlacements({
    ...base,
    text: 'KANAN',
    textAlign: 'center',
    pathStartOffset: 25,
    pathFlip: false,
    pathAlign: 'center',
  });
  const rightMid = rightRes.glyphs[Math.floor(rightRes.glyphs.length / 2)];
  assert.ok(rightMid.x > cx + r * 0.8 && Math.abs(rightMid.angleDeg - 90) < 15);

  const leftRes = computePathTextGlyphPlacements({
    ...base,
    text: 'KIRI',
    textAlign: 'center',
    pathStartOffset: 75,
    pathFlip: false,
    pathAlign: 'center',
  });
  const leftMid = leftRes.glyphs[Math.floor(leftRes.glyphs.length / 2)];
  assert.ok(leftMid.x < cx - r * 0.8 && Math.abs(leftMid.angleDeg + 90) < 15);
});

test('Electron desktop cititexProxy: enforces SSRF protection and handles catalog, probe, and image proxy routes', async () => {
  const req = createRequire(import.meta.url);
  const cititexProxy = req('../../electron/cititexProxy.cjs');

  assert.equal(
    cititexProxy.isAllowedCititexAssetUrl('https://cititex.com/master/api/v1/uploads/category/album/front/99-White.jpg'),
    true
  );
  assert.equal(
    cititexProxy.isAllowedCititexAssetUrl('https://cititex.com/master/api/v1/uploads/../../etc/passwd'),
    false
  );
  assert.equal(
    cititexProxy.isAllowedCititexAssetUrl('http://cititex.com/master/api/v1/uploads/category/album/front/99-White.jpg'),
    false
  );
  assert.equal(cititexProxy.isAllowedCititexAssetUrl('https://evil.example/99-White.jpg'), false);
  assert.equal(cititexProxy.isAllowedCititexAssetUrl('http://127.0.0.1:8080/secret'), false);

  assert.equal(
    cititexProxy.normalizeCititexImageRequestUrl(
      'https://cititex.com/_next/image?url=%2Fmaster%2Fapi%2Fv1%2Fuploads%2Fcategory%2Falbum%2Ffront%2F99-Black.jpg&w=828&q=75'
    ),
    'https://cititex.com/master/api/v1/uploads/category/album/front/99-Black.jpg'
  );
  assert.equal(
    cititexProxy.normalizeCititexImageRequestUrl('https://cititex.com/_next/image?url=https://evil.example/a.jpg'),
    null
  );

  const fakePng = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 1]);
  const fakeSitemap = `<?xml version="1.0" encoding="UTF-8"?>
    <urlset>
      <url><loc>https://cititex.com/id/product/new-states-apparel-premium-cotton-t-shirt-7200-99?color=Aqua+Sky</loc></url>
      <url><loc>https://cititex.com/id/product/gildan-softstyle-63000-201?color=Heather+Navy</loc></url>
    </urlset>`;

  const handler = cititexProxy.createCititexApiHandler({
    async httpsRequest(url: string, opts: { method?: string }) {
      if (url === 'https://cititex.com/sitemap.xml') {
        return { status: 200, headers: { 'content-type': 'text/xml' }, body: Buffer.from(fakeSitemap, 'utf-8') };
      }
      if (opts.method === 'HEAD') {
        const ok = url.includes('/front/') || url.includes('/back/');
        return {
          status: ok ? 200 : 404,
          headers: ok ? { 'content-type': 'image/jpeg' } : {},
          body: Buffer.alloc(0),
        };
      }
      if (url.includes('non-image')) {
        return { status: 200, headers: { 'content-type': 'text/html' }, body: Buffer.from('<html/>') };
      }
      return { status: 200, headers: { 'content-type': 'image/png' }, body: fakePng };
    },
  });

  function makeMockRes() {
    return {
      status: 0,
      headers: {} as Record<string, string>,
      body: Buffer.alloc(0) as Buffer,
      writeHead(code: number, hdrs: Record<string, string>) {
        this.status = code;
        this.headers = hdrs;
      },
      end(chunk?: Buffer | string) {
        if (chunk !== undefined) {
          this.body = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf-8');
        }
      },
    };
  }

  // 1) Catalog endpoint returns live merged products
  const catRes = makeMockRes();
  const catHandled = await handler({}, catRes, new URL('http://127.0.0.1/api/cititex/catalog'));
  assert.equal(catHandled, true);
  assert.equal(catRes.status, 200);
  const catJson = JSON.parse(catRes.body.toString('utf-8'));
  assert.equal(catJson.ok, true);
  assert.equal(catJson.source, 'live');
  assert.ok(catJson.products.some((p: { id: number }) => p.id === 201));

  // 2) Probe endpoint detects available sides cleanly
  const probeRes = makeMockRes();
  await handler({}, probeRes, new URL('http://127.0.0.1/api/cititex/product/99/probe?color=White'));
  assert.equal(probeRes.status, 200);
  const probeJson = JSON.parse(probeRes.body.toString('utf-8'));
  assert.deepEqual(probeJson.availableSides, ['front', 'back']);

  // 3) Image JSON & raw binary responses work cleanly
  const imgJsonRes = makeMockRes();
  await handler({}, imgJsonRes, new URL('http://127.0.0.1/api/cititex/image?productId=99&color=White&side=front'));
  assert.equal(imgJsonRes.status, 200);
  const imgJson = JSON.parse(imgJsonRes.body.toString('utf-8'));
  assert.equal(imgJson.ok, true);
  assert.equal(imgJson.mimeType, 'image/png');
  assert.ok(imgJson.dataUrl.startsWith('data:image/png;base64,'));

  const imgRawRes = makeMockRes();
  await handler({}, imgRawRes, new URL('http://127.0.0.1/api/cititex/image?format=raw&productId=99&color=White&side=front&variant=thumb'));
  assert.equal(imgRawRes.status, 200);
  assert.equal(imgRawRes.headers['Content-Type'], 'image/png');
  assert.deepEqual(imgRawRes.body, fakePng);

  // 4) SSRF non-cititex URL rejected with HTTP 400
  const ssrfRes = makeMockRes();
  await handler({}, ssrfRes, new URL('http://127.0.0.1/api/cititex/image?url=https%3A%2F%2Fevil.example%2Ftest.jpg'));
  assert.equal(ssrfRes.status, 400);
});

test('Text Expand Size Parity: fallback outlines keep realistic cap-height (~0.727*fontSize), OpenType fonts keep exact metrics, and Google font proxy enforces SSRF & caching', async () => {
  // 1) Fallback outlines on an unregistered font must draw caps at ~0.727 * fontSize (not 1.0 * fontSize)
  const fallbackTxt: VectorText = {
    id: 'txt_expand_fallback',
    type: 'text',
    typeMode: 'point',
    name: 'Fallback Caps',
    x: 100,
    y: 200,
    text: 'NUSANTARA VECTOR',
    fontSize: 30,
    fontFamily: 'Unregistered Test Sans',
    fontWeight: '400',
    fontStyle: 'normal',
    letterSpacing: 0,
    lineHeight: 1.25,
    textAlign: 'left',
    fill: '#111827',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };
  const fallbackOutlines = convertTextToOutlines(fallbackTxt);
  assert.ok(fallbackOutlines.length >= 14);
  let minY = Infinity;
  let maxY = -Infinity;
  let minX = Infinity;
  let maxX = -Infinity;
  for (const p of fallbackOutlines) {
    const b = getObjectBounds(p);
    minY = Math.min(minY, b.y);
    maxY = Math.max(maxY, b.y + b.height);
    minX = Math.min(minX, b.x);
    maxX = Math.max(maxX, b.x + b.width);
  }
  const fallbackH = maxY - minY;
  const fallbackW = maxX - minX;
  const preBounds = getObjectBounds(fallbackTxt);
  assert.ok(
    fallbackH >= 20 && fallbackH <= 23.5,
    `Fallback 30pt cap-height should be ~21.8px instead of inflating to 30px (got ${fallbackH})`
  );
  assert.ok(
    Math.abs(fallbackW - preBounds.width) < 12,
    `Expanded fallback width (${fallbackW}) should closely match pre-expand measured width (${preBounds.width})`
  );

  // 2) Real synthetic OpenType bold+italic font variant should NOT double-widen (1.05x) or double-slant (-0.2)
  const makeGlyphPath = (w: number, h: number) => {
    const p = new opentype.Path();
    p.moveTo(40, 0);
    p.lineTo(w, 0);
    p.lineTo(w, h);
    p.lineTo(40, h);
    p.close();
    return p;
  };
  const notdef = new opentype.Glyph({ name: '.notdef', unicode: 0, advanceWidth: 500, path: makeGlyphPath(300, 720) });
  const glyphA = new opentype.Glyph({ name: 'A', unicode: 65, advanceWidth: 680, path: makeGlyphPath(640, 720) });
  const glyphB = new opentype.Glyph({ name: 'B', unicode: 66, advanceWidth: 660, path: makeGlyphPath(620, 720) });
  const boldItalicFont = new opentype.Font({
    familyName: 'ExactVariantSans',
    styleName: 'Bold Italic',
    unitsPerEm: 1000,
    ascender: 800,
    descender: -200,
    glyphs: [notdef, glyphA, glyphB],
  });
  // Ensure OS/2 table reflects Bold (700) + Italic (bit 0)
  (boldItalicFont.tables as unknown as { os2: { usWeightClass: number; fsSelection: number } }).os2 = {
    usWeightClass: 700,
    fsSelection: 1,
  };
  const b64 = Buffer.from(boldItalicFont.toArrayBuffer()).toString('base64');
  const parsedFont = registerOpenTypeFontFromBase64('ExactVariantSans', b64, '700', 'italic');
  assert.ok(parsedFont);
  const entry = getRegisteredOpenTypeFontEntry('ExactVariantSans', '700', 'italic');
  assert.equal(entry?.weight, 700);
  assert.equal(entry?.style, 'italic');
  assert.equal(entry?.exactStyle, true);

  const otText: VectorText = {
    ...fallbackTxt,
    fontFamily: 'ExactVariantSans',
    fontWeight: '700',
    fontStyle: 'italic',
    text: 'AB',
    fontSize: 40,
  };
  // Expected width: A(680*0.04 = 27.2) + B glyph right edge (620*0.04 = 24.8) minus left margin(40*0.04 = 1.6) = 50.4 (no 1.05x widening and no -0.2 skew)
  const otOutlines = convertTextToOutlines(otText);
  assert.equal(otOutlines.length, 2);
  const otBox0 = getObjectBounds(otOutlines[0]);
  const otBox1 = getObjectBounds(otOutlines[1]);
  assert.ok(Math.abs(otBox0.height - 28.8) < 0.8, `Expected exact 720/1000*40 = 28.8px height, got ${otBox0.height}`);
  assert.ok(Math.abs(otBox1.x - (100 + 27.2 + 1.6)) < 1.0, `Expected un-widened Bold advance placement (got ${otBox1.x})`);
  assert.ok(Math.abs(measureStringAdvance('A', otText) - 27.2) < 0.5);

  // Center-aligned Point Type scaling preserves center anchor
  const centeredText: VectorText = {
    ...fallbackTxt,
    x: 200,
    y: 100,
    textAlign: 'center',
    fontSize: 20,
    text: 'TEST',
  };
  const oldCenterBox = getObjectBounds(centeredText);
  const scaledCenter = scaleObjectToBounds(centeredText, {
    x: oldCenterBox.x,
    y: oldCenterBox.y,
    width: oldCenterBox.width * 2,
    height: oldCenterBox.height * 2,
  }) as VectorText;
  assert.equal(scaledCenter.fontSize, 40);
  assert.ok(Math.abs(scaledCenter.x - (oldCenterBox.x + oldCenterBox.width)) < 1);

  // 3) electron/fontProxy.cjs tests (CSS parser, sanitizer, SSRF guard & cache)
  const require = createRequire(import.meta.url);
  const fontProxy = require('../../electron/fontProxy.cjs');
  assert.equal(fontProxy.sanitizeFontFamilyName('  Plus Jakarta Sans  '), 'Plus Jakarta Sans');
  assert.equal(fontProxy.sanitizeFontFamilyName('Plus Jakarta Sans!@#'), null);
  const cssSample = `
@font-face {
  font-family: 'Plus Jakarta Sans';
  font-style: italic;
  font-weight: 400;
  src: url(https://fonts.gstatic.com/s/plusjakartasans/v8/italic400.ttf) format('truetype');
}
@font-face {
  font-family: 'Plus Jakarta Sans';
  font-style: normal;
  font-weight: 700;
  src: url(https://fonts.gstatic.com/s/plusjakartasans/v8/regular700.ttf) format('truetype');
}
  `;
  assert.equal(
    fontProxy.selectBestGoogleFontTtfFromCss(cssSample, 400, 'italic')?.url,
    'https://fonts.gstatic.com/s/plusjakartasans/v8/italic400.ttf'
  );
  assert.equal(
    fontProxy.selectBestGoogleFontTtfFromCss(cssSample, 700, 'normal')?.url,
    'https://fonts.gstatic.com/s/plusjakartasans/v8/regular700.ttf'
  );

  let fetchCalls = 0;
  const fakeTtf = Buffer.from([0x00, 0x01, 0x00, 0x00, 0x00, 0x10, 0x01, 0x00]);
  const fontHandler = fontProxy.createFontApiHandler({
    httpsGet: async (targetUrl: string) => {
      fetchCalls += 1;
      if (targetUrl.includes('fonts.googleapis.com')) {
        return { status: 200, headers: {}, body: Buffer.from(cssSample, 'utf-8') };
      }
      return {
        status: 200,
        headers: { 'content-type': 'font/ttf' },
        body: fakeTtf,
      };
    },
  });

  const makeMockRes = () => ({
    status: 0,
    headers: {} as Record<string, string>,
    body: Buffer.alloc(0) as Buffer,
    writeHead(code: number, hdrs: Record<string, string>) {
      this.status = code;
      this.headers = hdrs;
    },
    end(chunk?: Buffer | string) {
      if (chunk !== undefined) {
        this.body = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf-8');
      }
    },
  });

  const fRes1 = makeMockRes();
  await fontHandler({}, fRes1, new URL('http://127.0.0.1/api/fonts/ttf?family=Plus%20Jakarta%20Sans&weight=700&style=normal'));
  assert.equal(fRes1.status, 200);
  assert.equal(fRes1.headers['Content-Type'], 'font/ttf');
  assert.deepEqual(fRes1.body, fakeTtf);
  const callsAfterFirst = fetchCalls;
  assert.ok(callsAfterFirst >= 2);

  const fRes2 = makeMockRes();
  await fontHandler({}, fRes2, new URL('http://127.0.0.1/api/fonts/ttf?family=Plus%20Jakarta%20Sans&weight=700&style=normal'));
  assert.equal(fRes2.status, 200);
  assert.equal(fetchCalls, callsAfterFirst, 'Second font request should hit in-memory cache');

  const fMissing = makeMockRes();
  await fontHandler({}, fMissing, new URL('http://127.0.0.1/api/fonts/ttf'));
  assert.equal(fMissing.status, 400);
});

test('Canvas Wheel Viewport & Shortcuts: Alt+Scroll zooms around cursor, Ctrl+Scroll pans horizontally, Ctrl+Shift+Q triggers Offset Path', () => {
  // 1) Alt + Scroll Up zooms in around cursor
  const zoomInRes = computeWheelViewportUpdate({
    deltaX: 0,
    deltaY: -120,
    altKey: true,
    ctrlKey: false,
    metaKey: false,
    cursorX: 400,
    cursorY: 300,
    zoom: 1,
    pan: { x: 100, y: 100 },
  });
  assert.equal(zoomInRes.zoom, 1.12);
  assert.ok(zoomInRes.pan.x < 100 && zoomInRes.pan.y < 100, 'Pan adjusts to keep cursor focal point anchored');

  // 2) Alt + Scroll Down zooms out
  const zoomOutRes = computeWheelViewportUpdate({
    deltaX: 0,
    deltaY: 120,
    altKey: true,
    ctrlKey: false,
    metaKey: false,
    cursorX: 400,
    cursorY: 300,
    zoom: 1,
    pan: { x: 100, y: 100 },
  });
  assert.ok((zoomOutRes.zoom ?? 1) < 1);

  // 3) Ctrl + Scroll Up/Down pans LEFT / RIGHT (horizontal only, pan.y unchanged)
  const panRightRes = computeWheelViewportUpdate({
    deltaX: 0,
    deltaY: 100,
    altKey: false,
    ctrlKey: true,
    metaKey: false,
    cursorX: 400,
    cursorY: 300,
    zoom: 1,
    pan: { x: 100, y: 200 },
  });
  assert.equal(panRightRes.zoom, undefined, 'Ctrl+Scroll must NOT change zoom');
  assert.equal(panRightRes.pan.x, 0);
  assert.equal(panRightRes.pan.y, 200);

  const panLeftRes = computeWheelViewportUpdate({
    deltaX: 0,
    deltaY: -100,
    altKey: false,
    ctrlKey: true,
    metaKey: false,
    cursorX: 400,
    cursorY: 300,
    zoom: 1,
    pan: { x: 100, y: 200 },
  });
  assert.equal(panLeftRes.pan.x, 200);
  assert.equal(panLeftRes.pan.y, 200);

  // 4) Plain scroll pans vertically & horizontally cleanly
  const normalPan = computeWheelViewportUpdate({
    deltaX: 15,
    deltaY: 45,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    cursorX: 400,
    cursorY: 300,
    zoom: 1,
    pan: { x: 100, y: 200 },
  });
  assert.equal(normalPan.zoom, undefined);
  assert.deepEqual(normalPan.pan, { x: 85, y: 155 });

  // 5) Ctrl+Shift+Q matches cmd_object_offsetPath cleanly
  const aiMap = buildShortcutPresetMap('illustrator_cc');
  assert.equal(aiMap.cmd_object_offsetPath, 'Shift+Ctrl+Q');
  assert.deepEqual(findShortcutConflicts(aiMap), {});
  assert.equal(
    matchEventToShortcutAction(
      { key: 'Q', code: 'KeyQ', ctrlKey: true, metaKey: false, altKey: false, shiftKey: true },
      aiMap
    ),
    'cmd_object_offsetPath'
  );
});

test('Warp Options: all 15 Illustrator presets, vertical orientation, Text auto-outline warp & release', () => {
  assert.equal(WARP_PRESETS.length, 15, 'Should expose all 15 Adobe Illustrator warp styles');

  const boxRect: VectorObject = {
    id: 'w_rect_1',
    type: 'rect',
    name: 'Rect',
    x: 100,
    y: 100,
    width: 200,
    height: 80,
    rx: 0,
    fill: '#2680EB',
    stroke: '#111827',
    strokeWidth: 2,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'layer_1',
  };

  for (const wp of WARP_PRESETS) {
    const warpedH = applyEnvelopeToObject(boxRect, {
      mode: 'warp',
      preset: wp.id,
      orientation: 'horizontal',
      bend: 50,
      hDistort: 10,
      vDistort: -10,
      rows: 3,
      cols: 3,
      controlPoints: [],
    });
    assert.equal(warpedH.type, 'path', `Preset ${wp.id} horizontal should produce path`);
    assert.equal(warpedH.envelope?.orientation, 'horizontal');

    const warpedV = applyEnvelopeToObject(boxRect, {
      mode: 'warp',
      preset: wp.id,
      orientation: 'vertical',
      bend: 50,
      hDistort: 0,
      vDistort: 0,
      rows: 3,
      cols: 3,
      controlPoints: [],
    });
    assert.equal(warpedV.type, 'path', `Preset ${wp.id} vertical should produce path`);
    assert.equal(warpedV.envelope?.orientation, 'vertical');
    if (warpedH.type === 'path' && warpedV.type === 'path') {
      assert.notDeepEqual(
        warpedH.points.map((p) => [p.x, p.y]),
        warpedV.points.map((p) => [p.x, p.y]),
        `Vertical orientation should deform differently from horizontal for ${wp.id}`
      );
    }
  }

  // Text warp + release round-trip
  const textObj: VectorText = {
    id: 'w_txt_1',
    type: 'text',
    typeMode: 'point',
    name: 'Judul',
    x: 120,
    y: 220,
    text: 'NAYSOFT',
    fontSize: 48,
    fontFamily: 'Inter',
    fontWeight: '700',
    fontStyle: 'normal',
    letterSpacing: 0,
    kerning: 0,
    lineHeight: 1.2,
    textAlign: 'left',
    textDecoration: 'none',
    fill: '#FFFFFF',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'layer_1',
  };

  const warpedTextRes = applyEnvelopeWarpToObjects(
    [textObj],
    [textObj.id],
    { preset: 'flag', orientation: 'horizontal', bend: 55, hDistort: 0, vDistort: 0 },
    convertTextToOutlines
  );
  assert.ok(warpedTextRes.objects.length >= 5, 'Text warp should outline and warp each glyph');
  assert.ok(
    warpedTextRes.objects.every(
      (o) => o.type === 'path' && o.envelope?.preset === 'flag' && Boolean(o.metadata?.envelopeTextBatchId)
    )
  );
  const firstBatchId = warpedTextRes.objects[0].groupId;
  assert.ok(firstBatchId, 'Warped text glyphs should share a group');

  const releasedTextRes = releaseEnvelopeObjects(
    warpedTextRes.objects,
    warpedTextRes.newSelectedIds
  );
  assert.equal(releasedTextRes.objects.length, 1);
  assert.equal(releasedTextRes.objects[0].type, 'text');
  assert.equal((releasedTextRes.objects[0] as VectorText).text, 'NAYSOFT');
  assert.equal(releasedTextRes.objects[0].envelope, null);
});

test('Control Bar Stroke Panel: applyStrokePatchToObjects updates text and shapes with dash arrays, miterLimit, and arrowheads', () => {
  const txt: VectorText = {
    id: 'str_txt',
    type: 'text',
    typeMode: 'point',
    name: 'Title',
    x: 40,
    y: 80,
    text: 'Lorem ipsum',
    fontSize: 36,
    fontFamily: 'Inter',
    fontWeight: '400',
    fontStyle: 'normal',
    letterSpacing: 0,
    kerning: 0,
    lineHeight: 1.2,
    textAlign: 'left',
    textDecoration: 'none',
    fill: '#E5E7EB',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
  };

  const patched = applyStrokePatchToObjects([txt], [txt.id], {
    strokeWidth: 4,
    strokeCap: 'round',
    strokeJoin: 'bevel',
    strokeMiterLimit: 8,
    strokeAlign: 'outside',
    strokeDash: 'dashed',
    strokeDashArray: [12, 4, 2, 4],
    arrowStart: 'circle',
    arrowEnd: 'triangle',
    arrowScale: 1.5,
  });

  const out = patched[0];
  assert.equal(out.stroke, '#000000');
  assert.equal(out.strokeWidth, 4);
  assert.equal(out.strokeCap, 'round');
  assert.equal(out.strokeJoin, 'bevel');
  assert.equal(out.strokeMiterLimit, 8);
  assert.equal(out.strokeAlign, 'outside');
  assert.equal(out.strokeDash, 'dashed');
  assert.deepEqual(out.strokeDashArray, [12, 4, 2, 4]);
  assert.equal(out.arrowStart, 'circle');
  assert.equal(out.arrowEnd, 'triangle');
  assert.equal(out.arrowScale, 1.5);
});

test('Precision Image Trace: Illustrator presets and smooth contour relaxation produce clean Bezier arcs & holes', () => {
  assert.ok(IMAGE_TRACE_PRESETS.default);
  assert.ok(IMAGE_TRACE_PRESETS.colors6);
  assert.ok(IMAGE_TRACE_PRESETS.highFidelityPhoto);
  assert.ok(IMAGE_TRACE_PRESETS.technicalDrawing);

  // Build synthetic 120x120 donut ring raster (anti-aliased red ring on white background)
  const size = 120;
  const data = new Uint8ClampedArray(size * size * 4);
  const cx = 60;
  const cy = 60;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const dist = Math.hypot(x - cx, y - cy);
      if (dist <= 46 && dist >= 20) {
        data[idx] = 225;
        data[idx + 1] = 29;
        data[idx + 2] = 72;
        data[idx + 3] = 255;
      } else {
        data[idx] = 255;
        data[idx + 1] = 255;
        data[idx + 2] = 255;
        data[idx + 3] = 255;
      }
    }
  }

  const res = traceRasterBufferToPaths(
    { width: size, height: size, data },
    { x: 0, y: 0, width: 240, height: 240 },
    {
      preset: 'colors6',
      ...IMAGE_TRACE_PRESETS.colors6.defaults,
    },
    'l1'
  );

  assert.equal(res.paths.length, 1, 'Donut ring should trace into 1 compound path (ignoring white)');
  const traced = res.paths[0];
  assert.ok(traced.holes && traced.holes.length === 1, 'Donut inner cutout should be preserved as a hole');
  assert.ok(
    traced.points.some((p) => p.smooth && (p.handleIn || p.handleOut)),
    'Traced circle should fit smooth cubic Bezier handles rather than jagged staircase corners'
  );
});

test('Image Trace logo preset resists anti-aliased fringe colors and preserves small features on downscaled targetBounds', () => {
  const size = 240;
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      // Red outer disc (r<=96), black outline ring (86..96), white crisp bar across center, with 1px anti-aliased border
      const dist = Math.hypot(x - 120, y - 120);
      const inBar = x >= 60 && x <= 180 && y >= 106 && y <= 134;
      const onBarEdge =
        (x === 59 || x === 181) && y >= 106 && y <= 134 ||
        (y === 105 || y === 135) && x >= 60 && x <= 180;
      if (inBar) {
        data[idx] = 255;
        data[idx + 1] = 255;
        data[idx + 2] = 255;
        data[idx + 3] = 255;
      } else if (onBarEdge) {
        // Gray/pink anti-aliased transition pixel
        data[idx] = 175;
        data[idx + 1] = 140;
        data[idx + 2] = 140;
        data[idx + 3] = 255;
      } else if (dist <= 96 && dist >= 84) {
        data[idx] = 15;
        data[idx + 1] = 15;
        data[idx + 2] = 15;
        data[idx + 3] = 255;
      } else if (dist < 84) {
        data[idx] = 230;
        data[idx + 1] = 35;
        data[idx + 2] = 25;
        data[idx + 3] = 255;
      } else {
        data[idx] = 255;
        data[idx + 1] = 255;
        data[idx + 2] = 255;
        data[idx + 3] = 255;
      }
    }
  }

  // Trace onto small targetBounds (width = 60, scaleX = 0.25) so pixel-space invariance is exercised
  const res = traceRasterBufferToPaths(
    { width: size, height: size, data },
    { x: 10, y: 20, width: 60, height: 60 },
    {
      preset: 'logo',
      ...IMAGE_TRACE_PRESETS.logo.defaults,
    },
    'l1'
  );

  assert.ok(res.paths.length >= 2, 'Logo trace should preserve distinct red disc and black border paths');
  assert.ok(
    res.colorCount <= 3,
    `Anti-aliased fringe pixels should not pollute palette (colorCount=${res.colorCount})`
  );
  for (const p of res.paths) {
    assert.ok(
      p.points.every((pt) => pt.x >= 9 && pt.x <= 71 && pt.y >= 19 && pt.y <= 81),
      'All traced anchor coordinates must map cleanly inside targetBounds'
    );
  }
});

test('Cititex buildEditableCanvasMockupObjects supports mockupOnly grid placement at exact pointer origin without proof cards', () => {
  const templatesById: Record<string, (typeof BUILTIN_MOCKUP_TEMPLATES)[number]> = {};
  for (const tpl of BUILTIN_MOCKUP_TEMPLATES) {
    templatesById[tpl.id] = tpl;
  }
  const tplList = BUILTIN_MOCKUP_TEMPLATES;
  const slots = Array.from({ length: 7 }, (_, idx) => {
    const tpl = tplList[idx % tplList.length];
    return {
      id: `slot_multi_${idx}`,
      templateId: tpl.id,
      placement: tpl.defaultPlacement,
      spec: {
        side: tpl.side,
        type: 'DTF A3' as const,
        lebarCm: 29,
        panjangCm: 30,
        note: 'MOCKUP ONLY',
        productName: tpl.name,
        includeSpecStrip: false,
        proofBgHex: '#5E5E5E',
      },
      sourceMode: 'artboard' as const,
      sourceObjectIds: [],
      sourceArtboardId: 'ab1',
    };
  });

  const built = buildEditableCanvasMockupObjects({
    slots,
    templatesById,
    sourceObjectsBySlotId: {},
    origin: { x: 420, y: 185 },
    layerId: 'l1',
    includeProofCards: false,
    mockupOnly: true,
    columnsPerRow: 5,
    padding: 0,
    columnWidth: 300,
  });

  assert.equal(built.objects.length, 7, 'mockupOnly should insert only the 7 garment images');
  assert.ok(built.objects.every((o) => o.type === 'image'));
  assert.equal(built.groups.length, 0, 'mockupOnly should not create sablon/proof groups');

  const firstImg = built.objects[0];
  assert.equal(firstImg.type, 'image');
  assert.ok(firstImg.x >= 420 && firstImg.y >= 185, 'First mockup starts at pointer origin');

  // Verify row wrapping at column 5 (index 5 wraps to row 2 below index 0)
  const sixthImg = built.objects[5];
  assert.equal(sixthImg.type, 'image');
  assert.ok(
    Math.abs(sixthImg.x - firstImg.x) < 2 && sixthImg.y > firstImg.y + firstImg.height,
    '6th mockup must wrap cleanly to second row below 1st mockup'
  );
});

test('exportToAi emits unified single canvas enclosing multi-artboard/off-artboard artwork, OCG layers, clip masks, no white blockers, and ends with %%EOF', () => {
  const doc = createStarterDocument();
  doc.artboards = [
    { id: 'ab_1', name: 'Utama', x: 0, y: 0, width: 900, height: 640, background: '#FFFFFF' },
    { id: 'ab_2', name: 'Mockup Jejer', x: 980, y: 0, width: 1200, height: 800, background: '#FFFFFF' },
  ];
  // Add an off-artboard / negative-coord object + a clipping mask pair
  doc.objects.push(
    {
      id: 'off_mask',
      type: 'rect',
      name: 'MaskBox',
      x: -220,
      y: 120,
      width: 140,
      height: 140,
      rx: 0,
      fill: '#000000',
      stroke: null,
      strokeWidth: 0,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: doc.layers[1].id,
      clipGroupId: 'cg_ai_test',
      isClipMask: true,
    },
    {
      id: 'off_child',
      type: 'rect',
      name: 'ClippedChild',
      x: -240,
      y: 100,
      width: 180,
      height: 180,
      rx: 0,
      fill: '#EF4444',
      stroke: null,
      strokeWidth: 0,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: doc.layers[1].id,
      clipGroupId: 'cg_ai_test',
      isClipMask: false,
    },
    {
      id: 'ab2_item',
      type: 'rect',
      name: 'RightBoardRect',
      x: 1100,
      y: 150,
      width: 300,
      height: 220,
      rx: 0,
      fill: '#10B981',
      stroke: null,
      strokeWidth: 0,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: doc.layers[2].id,
    }
  );

  const aiBytes = exportToAi(doc);
  const aiText = new TextDecoder().decode(aiBytes);

  // 1. Unified single PDF page (/Count 1) so Illustrator never shows multi-page PDF Import Options (Range 1-1)
  assert.ok(aiText.includes('/Count 1'), 'exportToAi must output single unified /Count 1 page');
  assert.ok(!aiText.includes('/Count 2'), 'exportToAi must not split into multi-page PDF');

  // 2. Strictly ends with %%EOF\n (within last 32 bytes) and %VEKTORAI_JSON is before xref
  assert.ok(aiText.endsWith('%%EOF\n'), 'File must strictly end with %%EOF\\n');
  const jsonIdx = aiText.indexOf('%VEKTORAI_JSON:');
  const xrefIdx = aiText.indexOf('\nxref\n');
  assert.ok(jsonIdx > 0 && xrefIdx > jsonIdx, '%VEKTORAI_JSON must appear before xref');

  // 3. PDF OCG layers + clip mask W n + Encoding /WinAnsiEncoding
  assert.ok(aiText.includes('/OCProperties'), 'Should include PDF /OCProperties for Illustrator layers');
  assert.ok(aiText.includes('/Type /OCG'), 'Should include /Type /OCG layer objects');
  assert.ok(aiText.includes('/WinAnsiEncoding'), 'Fonts should declare /WinAnsiEncoding');
  assert.ok(aiText.includes('W n'), 'Clipped object should emit W n clipping path');

  // 4. Parse raw PDF stream (ignoring embedded JSON) to ensure NO white #FFFFFF blocker box and ALL objects fit inside MediaBox
  const rawParsed = parseVectorFile(aiBytes, 'UnifiedTest.ai', { ignoreEmbeddedProject: true });
  assert.ok(rawParsed.artboard.width >= 2400, `Unified canvas width should cover [-256..2180], got ${rawParsed.artboard.width}`);
  assert.ok(rawParsed.objects.length >= doc.objects.length - 1);
  // None of the raw objects should be a 900x640 or 1200x800 pure #FFFFFF artboard blocker rectangle
  const hasWhiteArtboardBlocker = rawParsed.objects.some((o) => {
    if (o.type !== 'path' || o.fill?.toLowerCase() !== '#ffffff') return false;
    const xs = o.points.map((p) => p.x);
    const ys = o.points.map((p) => p.y);
    const w = Math.max(...xs) - Math.min(...xs);
    const h = Math.max(...ys) - Math.min(...ys);
    return (Math.abs(w - 900) < 2 && Math.abs(h - 640) < 2) || (Math.abs(w - 1200) < 2 && Math.abs(h - 800) < 2);
  });
  assert.ok(!hasWhiteArtboardBlocker, 'exportToAi must not emit solid #FFFFFF artboard background blocker rectangles');

  // 5. Multi-page exportToPdf still keeps 2 pages and filters objects per artboard
  const pdfBytes = exportToPdf(doc);
  const pdfText = new TextDecoder().decode(pdfBytes);
  assert.ok(pdfText.includes('/Count 2'), 'exportToPdf must keep /Count 2 for multi-artboard PDF');
});

test('exportToAi sniffs binary magic bytes for mislabeled PNG/JPEG/CMYK images and never emits invalid DCTDecode PNG streams', () => {
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c >>> 0;
  }
  const crc32 = (arr: Uint8Array) => {
    let c = 0xffffffff;
    for (let i = 0; i < arr.length; i++) c = crcTable[(c ^ arr[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const makePngChunk = (type: string, data: Uint8Array) => {
    const out = new Uint8Array(12 + data.length);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, data.length, false);
    for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    out.set(data, 8);
    dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)), false);
    return out;
  };
  const makeTestPng = (w: number, h: number, colorType: 2 | 6): Uint8Array => {
    const ihdr = new Uint8Array(13);
    const idv = new DataView(ihdr.buffer);
    idv.setUint32(0, w, false);
    idv.setUint32(4, h, false);
    ihdr[8] = 8;
    ihdr[9] = colorType;
    const bpp = colorType === 6 ? 4 : 3;
    const raw = new Uint8Array(h * (1 + w * bpp));
    for (let y = 0; y < h; y++) {
      const row = y * (1 + w * bpp);
      raw[row] = 0;
      for (let x = 0; x < w; x++) {
        raw[row + 1 + x * bpp] = 175;
        raw[row + 1 + x * bpp + 1] = 28;
        raw[row + 1 + x * bpp + 2] = 54;
        if (bpp === 4) raw[row + 1 + x * bpp + 3] = 210;
      }
    }
    const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const c1 = makePngChunk('IHDR', ihdr);
    const c2 = makePngChunk('IDAT', zlibSync(raw));
    const c3 = makePngChunk('IEND', new Uint8Array(0));
    const res = new Uint8Array(sig.length + c1.length + c2.length + c3.length);
    res.set(sig, 0);
    res.set(c1, sig.length);
    res.set(c2, sig.length + c1.length);
    res.set(c3, sig.length + c1.length + c2.length);
    return res;
  };
  const makeMinimalJpeg = (w: number, h: number, components: 1 | 3 | 4): Uint8Array => {
    // SOI + APP0 (valid 16-byte JFIF header) + SOF0 + SOS + EOI
    return new Uint8Array([
      0xff, 0xd8,
      0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
      0xff, 0xc0, 0x00, 0x0b, 0x08, (h >> 8) & 0xff, h & 0xff, (w >> 8) & 0xff, w & 0xff, components, 0x01, 0x11, 0x00,
      0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00,
      0xff, 0xd9,
    ]);
  };

  const toB64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64');
  // Cititex endpoints serve raw PNG bytes with MIME image/jpeg
  const mislabeledPngHref = `data:image/jpeg;base64,${toB64(makeTestPng(4, 4, 2))}`;
  const rgbaPngHref = `data:image/png;base64,${toB64(makeTestPng(4, 4, 6))}`;
  const cmykJpegHref = `data:image/jpeg;base64,${toB64(makeMinimalJpeg(12, 8, 4))}`;
  const grayJpegHref = `data:image/jpeg;base64,${toB64(makeMinimalJpeg(10, 6, 1))}`;

  const doc = createStarterDocument();
  doc.objects = [
    {
      id: 'img_cititex_png_as_jpg',
      type: 'image',
      name: 'Kaos Cyan',
      x: 20,
      y: 20,
      width: 120,
      height: 150,
      href: mislabeledPngHref,
      naturalWidth: 4,
      naturalHeight: 4,
      embedMode: 'embedded',
      linkStatus: 'ok',
      fill: null,
      stroke: null,
      strokeWidth: 0,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: doc.layers[0].id,
    },
    {
      id: 'img_rgba_png',
      type: 'image',
      name: 'Kaos Transparan',
      x: 160,
      y: 20,
      width: 120,
      height: 150,
      href: rgbaPngHref,
      naturalWidth: 4,
      naturalHeight: 4,
      embedMode: 'embedded',
      linkStatus: 'ok',
      fill: null,
      stroke: null,
      strokeWidth: 0,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: doc.layers[0].id,
    },
    {
      id: 'img_cmyk_jpg',
      type: 'image',
      name: 'CMYK Print Photo',
      x: 300,
      y: 20,
      width: 120,
      height: 80,
      href: cmykJpegHref,
      naturalWidth: 12,
      naturalHeight: 8,
      embedMode: 'embedded',
      linkStatus: 'ok',
      fill: null,
      stroke: null,
      strokeWidth: 0,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: doc.layers[0].id,
    },
    {
      id: 'img_gray_jpg',
      type: 'image',
      name: 'Gray Photo',
      x: 440,
      y: 20,
      width: 100,
      height: 60,
      href: grayJpegHref,
      naturalWidth: 10,
      naturalHeight: 6,
      embedMode: 'embedded',
      linkStatus: 'ok',
      fill: null,
      stroke: null,
      strokeWidth: 0,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: doc.layers[0].id,
    },
  ];

  const aiBytes = exportToAi(doc);
  const aiText = new TextDecoder().decode(aiBytes);

  // Every image should embed cleanly without fallback gray placeholder rect
  assert.ok(!aiText.includes('0.93 0.95 0.98 rg'), 'No fallback gray placeholder box should be emitted for valid sniffed images');
  assert.ok(aiText.includes('/Im1 Do') && aiText.includes('/Im2 Do') && aiText.includes('/Im3 Do') && aiText.includes('/Im4 Do'));

  // PNG (even mislabeled as image/jpeg) must embed as FlateDecode RGB XObject, never DCTDecode
  const flateCount = (aiText.match(/\/Filter \/FlateDecode/g) ?? []).length;
  assert.ok(flateCount >= 3, `Expected FlateDecode streams for 2 PNGs + 1 SMask, got ${flateCount}`);
  assert.ok(aiText.includes('/SMask '), 'RGBA PNG should attach a /SMask transparency stream');

  // JPEG color spaces must match SOF component count (CMYK with inverted Decode array & Gray)
  assert.ok(aiText.includes('/ColorSpace /DeviceCMYK /Decode [1 0 1 0 1 0 1 0]'));
  assert.ok(aiText.includes('/ColorSpace /DeviceGray'));
});

test('exportToAi chunks VEKTORAI_JSON safely, validates baseline JPEG headers past 3KB metadata, emits orphan layers & ProcSet, and keeps exact xref offsets', () => {
  const makeJpegHeader = (sofMarker: number, comps: number, appPadBytes = 0) => {
    const appLen = appPadBytes > 0 ? appPadBytes + 2 : 0;
    const total = 2 + (appPadBytes > 0 ? 2 + appLen : 0) + 11 + 2;
    const b = new Uint8Array(total);
    let p = 0;
    b[p++] = 0xff;
    b[p++] = 0xd8;
    if (appPadBytes > 0) {
      b[p++] = 0xff;
      b[p++] = 0xe2; // APP2 ICC-style marker
      b[p++] = (appLen >> 8) & 0xff;
      b[p++] = appLen & 0xff;
      p += appPadBytes;
    }
    b[p++] = 0xff;
    b[p++] = sofMarker;
    b[p++] = 0x00;
    b[p++] = 0x0b;
    b[p++] = 0x08; // 8-bit
    b[p++] = 0x00;
    b[p++] = 0x10; // h=16
    b[p++] = 0x00;
    b[p++] = 0x20; // w=32
    b[p++] = comps;
    b[p++] = 0x01;
    b[p++] = 0x11;
    b[p++] = 0x00;
    return b;
  };

  assert.equal(isBaselinePdfSafeJpeg(makeJpegHeader(0xc0, 3)), true);
  assert.equal(isBaselinePdfSafeJpeg(makeJpegHeader(0xc0, 1)), true);
  assert.equal(isBaselinePdfSafeJpeg(makeJpegHeader(0xc0, 3, 5000)), true, 'Must scan past 3KB APP metadata');
  assert.equal(isBaselinePdfSafeJpeg(makeJpegHeader(0xc2, 3)), false, 'Must reject progressive JPEG SOF2');
  assert.equal(isBaselinePdfSafeJpeg(makeJpegHeader(0xc0, 4)), false, 'Must reject 4-component CMYK JPEG');
  assert.equal(isBaselinePdfSafeJpeg(makeJpegHeader(0xc0, 4, 5000)), false, 'Must reject CMYK JPEG past 3KB APP metadata');
  assert.equal(isBaselinePdfSafeJpeg(makeJpegHeader(0xc9, 3)), false, 'Must reject arithmetic-coded JPEG SOF9');

  // Build valid 2x2 RGBA PNG formatted with MIME line breaks
  const makeCrc32 = (buf: Uint8Array) => {
    let c = 0xffffffff;
    for (const byte of buf) {
      c ^= byte;
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    return (c ^ 0xffffffff) >>> 0;
  };
  const makePngChunk = (type: string, data: Uint8Array) => {
    const out = new Uint8Array(12 + data.length);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, data.length);
    for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    out.set(data, 8);
    dv.setUint32(8 + data.length, makeCrc32(out.subarray(4, 8 + data.length)));
    return out;
  };
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, 2);
  dv.setUint32(4, 2);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const rawPx = new Uint8Array([0, 255, 80, 20, 255, 0, 120, 200, 200, 0, 10, 20, 30, 255, 200, 200, 200, 255]);
  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const c1 = makePngChunk('IHDR', ihdr);
  const c2 = makePngChunk('IDAT', zlibSync(rawPx));
  const c3 = makePngChunk('IEND', new Uint8Array(0));
  const pngBytes = new Uint8Array(sig.length + c1.length + c2.length + c3.length);
  let cursor = 0;
  for (const part of [sig, c1, c2, c3]) {
    pngBytes.set(part, cursor);
    cursor += part.length;
  }
  const b64Raw = Buffer.from(pngBytes).toString('base64');
  const wrappedB64 = b64Raw.replace(/(.{24})/g, '$1\n');
  const multiLinePngHref = `data:image/png;charset=utf-8;base64,${wrappedB64}`;

  const doc = createStarterDocument();
  doc.title = 'MultiMockupTest';
  doc.artboards = [
    { id: 'ab1', name: 'Artboard 1', x: 0, y: 0, width: 900, height: 640, background: '#FFFFFF' },
    { id: 'ab2', name: 'Mockup Jejer', x: 980, y: 0, width: 1884, height: 886, background: '#F3F4F6' },
  ];
  doc.activeArtboardId = 'ab2';
  doc.objects = [
    {
      id: 'img_above',
      type: 'image',
      name: 'Orange Top',
      x: 1100,
      y: -1000,
      width: 300,
      height: 360,
      naturalWidth: 2,
      naturalHeight: 2,
      href: multiLinePngHref,
      embedMode: 'embedded',
      linkStatus: 'ok',
      fill: null,
      stroke: null,
      strokeWidth: 0,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: 'orphan_layer_missing',
    },
    {
      id: 'img_zero',
      type: 'image',
      name: 'Zero Size Guard',
      x: 100,
      y: 100,
      width: 0,
      height: 0,
      naturalWidth: 2,
      naturalHeight: 2,
      href: multiLinePngHref,
      embedMode: 'embedded',
      linkStatus: 'ok',
      fill: null,
      stroke: null,
      strokeWidth: 0,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: doc.layers[0].id,
    },
    ...Array.from({ length: 12 }, (_, idx) => ({
      id: `rect_pad_${idx}`,
      type: 'rect' as const,
      name: `Metadata Padding Object With Long Name ${idx} ${'X'.repeat(240)}`,
      x: 1000 + idx * 40,
      y: 40,
      width: 30,
      height: 30,
      rx: 0,
      fill: '#2680EB',
      stroke: null,
      strokeWidth: 0,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: doc.layers[0].id,
    })),
  ];

  const aiBytes = exportToAi(doc);
  const aiText = new TextDecoder('latin1').decode(aiBytes);

  assert.ok(aiText.includes('/MediaBox [0 0 2864 1902]'), 'Unified AI MediaBox must enclose negative-Y artwork once with padding');
  assert.ok(aiText.includes('/ProcSet [/PDF /Text /ImageB /ImageC /ImageI]'));
  assert.ok(aiText.includes('/Im1 Do'), 'Multi-line base64 PNG on orphan layer must embed and draw cleanly');
  assert.ok(aiText.includes('Unassigned Objects'), 'Orphan layer objects must be preserved in an OCG layer');
  assert.ok(!aiText.includes('0 0 0 0'), 'Zero-size image must not emit degenerate CTM');

  const jsonStart = aiText.indexOf('%VEKTORAI_JSON:');
  const xrefIdx = aiText.indexOf('\nxref\n');
  assert.ok(jsonStart > 0 && xrefIdx > jsonStart);
  assert.ok(aiText.includes('%VEKTORAI_JSON_CONT:'), 'Large embedded project metadata must be chunked across comment lines');
  const commentLines = aiText.slice(jsonStart, xrefIdx).split('\n').filter(Boolean);
  for (const ln of commentLines) {
    assert.ok(ln.length <= 4000, `PDF comment line exceeded safe length: ${ln.length}`);
  }

  // Round-trip via parseVectorFile must reconstruct chunked %VEKTORAI_JSON_CONT cleanly
  const roundTripped = parseVectorFile(aiBytes, 'Chunked.ai');
  assert.equal(roundTripped.objects.length, doc.objects.length);
  assert.equal(roundTripped.objects[0].layerId, 'orphan_layer_missing');

  // Verify xref table offsets point precisely to each "N 0 obj"
  const xrefLines = aiText.slice(xrefIdx + 1).split('\n');
  const totalObjs = parseInt(xrefLines[1].split(' ')[1], 10);
  for (let n = 1; n < totalObjs; n++) {
    const off = parseInt(xrefLines[2 + n].slice(0, 10), 10);
    const slice = new TextDecoder('latin1').decode(aiBytes.subarray(off, off + 16));
    assert.ok(slice.startsWith(`${n} 0 obj\n`), `Bad xref offset for obj ${n}: ${slice}`);
  }
});

test('parseVectorFile handles real Adobe Illustrator PDF/AI files with AIPrivateData, empty/TrimBox pages, scn CMYK colors, OCG layers, and compound holes', () => {
  // 1. Synthetic Illustrator-style 2-page PDF: empty Page 1 + artwork Page 2 with TrimBox, /OCG, CMYK scn, compound O hole, and AIPrivateData blob with unmatched delimiters
  const emptyStream = '/OC /MC0 BDC\nEMC\n';
  const artStream = [
    '/OC /MC0 BDC',
    '/CS0 cs 0 0 0 1 scn',
    '10 10 m 90 10 l 90 90 l 10 90 l h',
    '30 30 m 70 30 l 70 70 l 30 70 l h',
    'f*',
    'EMC',
  ].join('\n');
  const privateBlob = '%%%AI8_BeginPrivateData\n<< (unmatched ) > ] >> ) ( broken tokens %!PS-Adobe\n';
  const syntheticPdf = [
    '%PDF-1.6',
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>\nendobj',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Properties << /MC0 7 0 R >> >> /Contents 5 0 R >>\nendobj',
    '4 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 120 120] /TrimBox [10 10 110 110] /Resources << /Properties << /MC0 7 0 R >> >> /Contents 6 0 R >>\nendobj',
    `5 0 obj\n<< /Length ${emptyStream.length} >>\nstream\n${emptyStream}\nendstream\nendobj`,
    `6 0 obj\n<< /Length ${artStream.length} >>\nstream\n${artStream}\nendstream\nendobj`,
    '7 0 obj\n<< /Type /OCG /Name (Desain Utama) >>\nendobj',
    `8 0 obj\n<< /Length ${privateBlob.length} >>\nstream\n${privateBlob}\nendstream\nendobj`,
    '%%EOF',
  ].join('\n');

  const parsedSyn = parseVectorFile(new TextEncoder().encode(syntheticPdf), 'illustrator_sample.ai');
  assert.equal(parsedSyn.artboard.width, 100);
  assert.equal(parsedSyn.artboard.height, 100);
  assert.ok(parsedSyn.layers.some((l) => l.name === 'Desain Utama'), 'Should extract /OCG layer name');
  assert.equal(parsedSyn.objects.length, 1, 'Outer contour and inner cutout should merge into 1 compound path with hole');
  const compound = parsedSyn.objects[0];
  assert.equal(compound.type, 'path');
  assert.equal(compound.fill, '#000000');
  if (compound.type === 'path') {
    assert.equal(compound.fillRule, 'evenodd');
    assert.equal(compound.holes?.length, 1);
  }

  // 2. Real Adobe Illustrator fixture est._gustian_8b7a1789.pdf when present in repository
  const fixturePath = resolve(process.cwd(), 'public/assets/aistudio/est._gustian_8b7a1789.pdf');
  if (existsSync(fixturePath)) {
    const raw = readFileSync(fixturePath);
    const parsedReal = parseVectorFile(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), 'est. gustian.ai');
    assert.ok(Math.abs(parsedReal.artboard.width - 267.36) < 0.2);
    assert.ok(Math.abs(parsedReal.artboard.height - 59.37) < 0.2);
    assert.equal(parsedReal.objects.length, 8, 'EST. 2012 should parse cleanly as 8 glyph paths');
    assert.ok(parsedReal.objects.every((o) => o.fill === '#000000'));
    assert.ok(
      parsedReal.objects.some((o) => o.type === 'path' && (o.holes?.length ?? 0) >= 1 && o.fillRule === 'evenodd'),
      'Digit 0 in EST. 2012 must preserve its inner counter hole'
    );
  }
});

test('Adobe Illustrator Shortcuts: Ctrl+X (Cut), Ctrl+Shift+V (Paste in Place), and Ctrl+S resolve reliably via physical Key codes', () => {
  const aiShortcuts = buildShortcutPresetMap('illustrator_cc');
  // Even under control/IME key chars, KeyX / KeyV / KeyS resolve cleanly
  assert.equal(
    matchEventToShortcutAction(
      { key: '\u0018', code: 'KeyX', ctrlKey: true, metaKey: false, altKey: false, shiftKey: false },
      aiShortcuts
    ),
    'cmd_edit_cut'
  );
  assert.equal(
    matchEventToShortcutAction(
      { key: 'v', code: 'KeyV', ctrlKey: true, metaKey: false, altKey: false, shiftKey: true },
      aiShortcuts
    ),
    'cmd_edit_pastePlace'
  );
  assert.equal(
    matchEventToShortcutAction(
      { key: '\u0013', code: 'KeyS', ctrlKey: true, metaKey: false, altKey: false, shiftKey: false },
      aiShortcuts
    ),
    'cmd_file_save'
  );
});

test('Paste in Place after Cut/Copy preserves exact coordinates, valid original layer, and group membership', () => {
  const layer1Obj: VectorObject = {
    id: 'r_orig_1',
    name: 'Cut Box',
    type: 'rect',
    x: 135,
    y: 210,
    width: 90,
    height: 50,
    rx: 4,
    fill: '#FF9A00',
    stroke: null,
    strokeWidth: 0,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'layer_art',
    groupId: 'grp_orig',
  };
  const layer1Obj2: VectorObject = {
    ...layer1Obj,
    id: 'r_orig_2',
    x: 245,
  };
  const remainingStack: VectorObject[] = [
    {
      ...layer1Obj,
      id: 'bg_obj',
      x: 10,
      y: 10,
      layerId: 'layer_bg',
      groupId: null,
    },
  ];

  // Paste in Place into active layer 'layer_bg' when 'layer_art' still exists in validLayerIds
  const placeRes = pasteObjectsAtTarget(
    remainingStack,
    [layer1Obj, layer1Obj2],
    'place',
    'layer_bg',
    [],
    ['layer_bg', 'layer_art']
  );
  assert.equal(placeRes.newIds.length, 2);
  const pastedA = placeRes.objects.find((o) => o.id === placeRes.newIds[0])!;
  const pastedB = placeRes.objects.find((o) => o.id === placeRes.newIds[1])!;
  assert.equal((pastedA as any).x, 135, 'Paste in Place must keep exact original X');
  assert.equal((pastedA as any).y, 210, 'Paste in Place must keep exact original Y');
  assert.equal(pastedA.layerId, 'layer_art', 'Paste in Place preserves original valid layer');
  assert.ok(pastedA.groupId && pastedA.groupId === pastedB.groupId, 'Grouped items keep shared remapped groupId');
  assert.notEqual(pastedA.groupId, 'grp_orig', 'Remapped groupId avoids collision');
});

test('Image Trace planar boundary sharing & speckle absorption yield zero-gap touching shapes without pinholes', () => {
  // 120x120 synthetic 2-color adjacent split disc (left #2563EB, right #F97316) + 2px internal noise speck
  const size = 120;
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const dist = Math.hypot(x - 60, y - 60);
      if (dist <= 46) {
        // S-curve divider so boundary is curved across junction vertices at top & bottom of disc
        const splitX = 60 + Math.sin((y - 60) * 0.08) * 10;
        const isSpeck = x >= 35 && x <= 36 && y >= 58 && y <= 58; // 2x1 noise speck inside blue half
        if (x < splitX && !isSpeck) {
          data[idx] = 37;
          data[idx + 1] = 99;
          data[idx + 2] = 235;
          data[idx + 3] = 255;
        } else {
          data[idx] = 249;
          data[idx + 1] = 115;
          data[idx + 2] = 22;
          data[idx + 3] = 255;
        }
      } else {
        data[idx] = 255;
        data[idx + 1] = 255;
        data[idx + 2] = 255;
        data[idx + 3] = 255;
      }
    }
  }

  const res = traceRasterBufferToPaths(
    { width: size, height: size, data },
    { x: 0, y: 0, width: 120, height: 120 },
    {
      preset: 'logo',
      ...IMAGE_TRACE_PRESETS.logo.defaults,
      noiseMinArea: 6,
    },
    'l1'
  );

  assert.equal(res.paths.length, 2, 'Touching left/right halves should yield 2 clean paths with zero pinhole paths');
  assert.ok(
    !res.paths[0].holes?.length && !res.paths[1].holes?.length,
    '2px speckle inside blue half must be absorbed into blue region rather than leaving a pinhole'
  );

  // Verify both paths share exact boundary coordinates along their touching S-curve seam
  const ptsA = res.paths[0].points;
  const ptsB = res.paths[1].points;
  let exactSharedAnchors = 0;
  for (const a of ptsA) {
    if (ptsB.some((b) => Math.abs(b.x - a.x) < 0.02 && Math.abs(b.y - a.y) < 0.02)) {
      exactSharedAnchors++;
    }
  }
  assert.ok(
    exactSharedAnchors >= 3,
    `Adjacent traced shapes must share exact boundary seam anchors (found ${exactSharedAnchors})`
  );
});

test('executeOffsetPathObjects applies custom solid fill or stroke outline color in regular Offset Path mode', () => {
  const rect: VectorObject = {
    id: 'rect_offset_col',
    type: 'rect',
    name: 'Box',
    x: 100,
    y: 100,
    width: 80,
    height: 50,
    rx: 0,
    fill: '#2680EB',
    stroke: '#111111',
    strokeWidth: 2,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
    groupId: null,
  };

  const solidRes = executeOffsetPathObjects([rect], [rect.id], 10, {
    joins: 'round',
    outlineStyle: 'solid',
    outlineColor: '#FF5A1F',
  });
  assert.equal(solidRes.newIds.length, 1);
  const solidOffsetObj = solidRes.objects.find((o) => o.id === solidRes.newIds[0])!;
  assert.equal(solidOffsetObj.fill, '#FF5A1F');
  assert.equal(solidOffsetObj.stroke, null);

  const strokeRes = executeOffsetPathObjects([rect], [rect.id], 12, {
    joins: 'bevel',
    outlineStyle: 'stroke',
    outlineColor: '#10B981',
    outlineStrokeWidth: 6,
  });
  assert.equal(strokeRes.newIds.length, 1);
  const strokeOffsetObj = strokeRes.objects.find((o) => o.id === strokeRes.newIds[0])!;
  assert.equal(strokeOffsetObj.fill, null);
  assert.equal(strokeOffsetObj.stroke, '#10B981');
  assert.equal(strokeOffsetObj.strokeWidth, 6);
});

test('executeMacroPlayback replays recorded style, transform dialogs, and offsetPath reliably and warns on empty selection', () => {
  const target: VectorObject = {
    id: 'm_rect',
    type: 'rect',
    name: 'Target Rect',
    x: 200,
    y: 200,
    width: 100,
    height: 60,
    rx: 0,
    fill: '#FFFFFF',
    stroke: '#000000',
    strokeWidth: 1,
    opacity: 1,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: 'l1',
    groupId: null,
  };
  const artboard = { name: 'Artboard 1', width: 800, height: 600, background: '#FFFFFF' };

  const macro = createMacroRecord('Kartu Aksi', [
    createMacroStep('style', 'Fill #FF9A00', { fill: '#FF9A00' }),
    createMacroStep('style', 'Opasitas 80%', { opacity: 0.8 }),
    createMacroStep('transform', 'Move', { kind: 'move', dx: 40, dy: -20, copy: false }),
    createMacroStep('transform', 'Scale 150%', {
      kind: 'scale',
      uniform: true,
      uniformPct: 150,
      scaleXPct: 150,
      scaleYPct: 150,
      scaleStrokesAndEffects: true,
      copy: false,
    }),
    createMacroStep('transform', 'Putar 30°', { angle: 30 }),
  ]);

  const emptyWarn = executeMacroPlayback([target], [], macro, artboard);
  assert.equal(emptyWarn.appliedSteps, 0);
  assert.ok(emptyWarn.warning && emptyWarn.warning.includes('Pilih minimal 1 objek'));

  const played = executeMacroPlayback([target], [target.id], macro, artboard);
  assert.equal(played.appliedSteps, 5);
  assert.equal(played.warning, null);
  const updated = played.objects.find((o) => o.id === target.id)! as Extract<VectorObject, { type: 'rect' }>;
  assert.equal(updated.fill, '#FF9A00');
  assert.equal(updated.opacity, 0.8);
  assert.ok(updated.width > 140, `Expected scaled width ~150, got ${updated.width}`);
  assert.equal(updated.rotation, 30);
});

test('resolveDesktopTitlebarLayout and Electron frameless chrome configuration match Adobe Illustrator desktop bar', () => {
  const winRestored = resolveDesktopTitlebarLayout({
    isDesktop: true,
    platform: 'win32',
    isMaximized: false,
  });
  assert.equal(winRestored.isDesktop, true);
  assert.equal(winRestored.showCaptionButtons, true);
  assert.equal(winRestored.showMacTrafficInset, false);
  assert.equal(winRestored.enableWindowDrag, true);
  assert.equal(winRestored.maximizeTitle, 'Maximize');

  const winMax = resolveDesktopTitlebarLayout({
    isDesktop: true,
    platform: 'win32',
    isMaximized: true,
  });
  assert.equal(winMax.maximizeTitle, 'Restore Down');

  const macLayout = resolveDesktopTitlebarLayout({
    isDesktop: true,
    platform: 'darwin',
    isMaximized: false,
  });
  assert.equal(macLayout.showCaptionButtons, false);
  assert.equal(macLayout.showMacTrafficInset, true);
  assert.equal(macLayout.enableWindowDrag, true);

  const webLayout = resolveDesktopTitlebarLayout({
    isDesktop: false,
    platform: 'win32',
    isMaximized: false,
  });
  assert.equal(webLayout.showCaptionButtons, false);
  assert.equal(webLayout.showMacTrafficInset, false);
  assert.equal(webLayout.enableWindowDrag, false);

  const mainCjs = readFileSync(resolve(process.cwd(), 'electron/main.cjs'), 'utf8');
  assert.ok(mainCjs.includes('frame: isMac ? true : false'));
  assert.ok(mainCjs.includes("titleBarStyle: 'hiddenInset'"));
  assert.ok(mainCjs.includes("'desktop:window-minimize'"));
  assert.ok(mainCjs.includes("'desktop:window-toggle-maximize'"));
  assert.ok(mainCjs.includes("'desktop:window-close'"));
  assert.ok(mainCjs.includes("'desktop:window-is-maximized'"));

  const preloadCjs = readFileSync(resolve(process.cwd(), 'electron/preload.cjs'), 'utf8');
  assert.ok(preloadCjs.includes('minimizeWindow'));
  assert.ok(preloadCjs.includes('toggleMaximizeWindow'));
  assert.ok(preloadCjs.includes('closeWindow'));
  assert.ok(preloadCjs.includes('onWindowStateChange'));
});

test('smartDesign parseSmartDesignPrompt parses Indonesian circular text, stamp, color, size, and ornament commands accurately', () => {
  const coffee = parseSmartDesignPrompt(
    "Buat tulisan bulat atas 'KOPI NUSANTARA', bawah 'EST. 2026', warna cokelat tua dengan garis lingkaran ganda"
  );
  assert.equal(coffee.config.topText, 'KOPI NUSANTARA');
  assert.equal(coffee.config.bottomText, 'EST. 2026');
  assert.equal(coffee.config.style, 'doubleCircle');
  assert.equal(coffee.config.primaryColor, '#5C3A21');
  assert.ok(coffee.summary.length >= 4);

  const stamp = parseSmartDesignPrompt(
    "Stempel bulat ukuran 5 cm teks atas 'TOKO ROTI MAKMUR', bawah 'JAKARTA', tengah 'LUNAS', warna merah marun tanpa bintang"
  );
  assert.equal(stamp.config.style, 'stamp');
  assert.equal(stamp.config.diameter, 5);
  assert.equal(stamp.config.unit, 'cm');
  assert.equal(stamp.config.topText, 'TOKO ROTI MAKMUR');
  assert.equal(stamp.config.bottomText, 'JAKARTA');
  assert.equal(stamp.config.centerText, 'LUNAS');
  assert.equal(stamp.config.centerSubtext, '');
  assert.equal(stamp.config.primaryColor, '#881337');
  assert.equal(stamp.config.ornament, 'none');
  assert.equal(stamp.config.bgFill, null);
  assert.equal(stamp.config.strokeWidth, 2);
  assert.ok(Math.abs(getSmartDesignDiameterPx(stamp.config) - 142) <= 2);

  const seal = parseSmartDesignPrompt(
    "Badge segel gerigi 'PREMIUM' 'ASLI 100%' warna #0F766E titik"
  );
  assert.equal(seal.config.style, 'scallop');
  assert.equal(seal.config.topText, 'PREMIUM');
  assert.equal(seal.config.bottomText, 'ASLI 100%');
  assert.equal(seal.config.primaryColor, '#0F766E');
  assert.equal(seal.config.ornament, 'dot');

  const arcOnly = parseSmartDesignPrompt(
    "Tulisan melengkung saja 'GRAND OPENING' warna biru navy tanpa lingkaran"
  );
  assert.equal(arcOnly.config.style, 'arcOnly');
  assert.equal(arcOnly.config.topText, 'GRAND OPENING');
  assert.equal(arcOnly.config.primaryColor, '#1E3A8A');
});

test('smartDesign buildSmartCircularBadgeObjects produces symmetric native Type-on-Path text, upright ornaments, and exportable SVG/AI', () => {
  const cx = 450;
  const cy = 320;
  const built = buildSmartCircularBadgeObjects(
    {
      ...DEFAULT_SMART_DESIGN_CONFIG,
      topText: 'KOPI NUSANTARA',
      bottomText: 'EST. 2026',
      centerText: 'KN',
      centerSubtext: 'ROASTERY',
      diameter: 300,
      unit: 'px',
      style: 'stamp',
      ornament: 'star',
      flipBottomReadable: true,
    },
    { x: cx, y: cy },
    'layer-1'
  );

  assert.equal(built.diameterPx, 300);
  assert.ok(built.objects.length >= 8);
  assert.ok(built.objects.every((o) => o.groupId === built.group.id && o.layerId === 'layer-1'));

  const textPaths = built.objects.filter(
    (o): o is Extract<VectorObject, { type: 'text' }> =>
      o.type === 'text' && o.typeMode === 'onPath'
  );
  assert.equal(textPaths.length, 2);

  const topTextObj = textPaths.find((o) => o.pathStartOffset === 0)!;
  const botTextObj = textPaths.find((o) => o.pathStartOffset === 50)!;
  assert.ok(topTextObj && botTextObj);
  assert.equal(topTextObj.showPathStroke, false);
  assert.equal(botTextObj.showPathStroke, false);
  assert.equal(topTextObj.pathFlip, false);
  assert.equal(botTextObj.pathFlip, true);

  // Verify top glyphs straddle 12:00 symmetrically and middle glyph is upright
  const topRes = computePathTextGlyphPlacements(topTextObj);
  const topFirst = topRes.glyphs[0];
  const topLast = topRes.glyphs[topRes.glyphs.length - 1];
  const topMid = topRes.glyphs[Math.floor(topRes.glyphs.length / 2)];
  assert.ok(topFirst.x < cx && topLast.x > cx);
  assert.ok(Math.abs((topFirst.x + topLast.x) / 2 - cx) < 16);
  assert.ok(Math.abs(topMid.angleDeg) < 12);

  // Verify bottom glyphs flow left-to-right upright at 6:00
  const botRes = computePathTextGlyphPlacements(botTextObj);
  const botFirst = botRes.glyphs[0];
  const botLast = botRes.glyphs[botRes.glyphs.length - 1];
  const botMid = botRes.glyphs[Math.floor(botRes.glyphs.length / 2)];
  assert.ok(botFirst.x < cx && botLast.x > cx);
  assert.ok(botFirst.x < botLast.x);
  assert.ok(Math.abs((botFirst.x + botLast.x) / 2 - cx) < 16);
  assert.ok(Math.abs(botMid.angleDeg) < 12);

  // Verify ornaments sit symmetrically left/right on the text channel circle
  const stars = built.objects.filter(
    (o): o is Extract<VectorObject, { type: 'polygon' }> => o.type === 'polygon' && o.isStar
  );
  assert.equal(stars.length, 2);
  assert.ok(Math.abs(stars[0].cx + stars[1].cx - 2 * cx) < 1);
  assert.ok(Math.abs(stars[0].cy - cy) < 1);
  assert.equal(stars[0].rotation, 0);

  // Verify live preview SVG & full document SVG/AI export
  const previewSvg = renderSmartBadgePreviewSvg({
    ...DEFAULT_SMART_DESIGN_CONFIG,
    style: 'scallop',
    topText: 'KUALITAS PREMIUM',
    bottomText: 'TERJAMIN',
  });
  assert.ok(previewSvg.startsWith('<svg ') && previewSvg.includes('</svg>'));
  assert.ok(previewSvg.includes('<path d="'));

  const doc = createStarterDocument();
  const realLayerId = doc.layers[0].id;
  doc.objects = [
    ...doc.objects,
    ...built.objects.map((o) => ({ ...o, layerId: realLayerId })),
  ];
  doc.groups = [...(doc.groups ?? []), { ...built.group, layerId: realLayerId }];
  const svgOut = exportToSvg(doc);
  assert.ok(svgOut.includes('ROASTERY') && svgOut.includes('KN'));
  const aiBytes = exportToAi(doc);
  const aiText = new TextDecoder('latin1').decode(aiBytes);
  assert.ok(aiText.startsWith('%PDF-') && aiText.trimEnd().endsWith('%%EOF'));
});

test('mockup3d helpers classify Cititex garments, match colors, sample photo RGB, and map UV panels cleanly', () => {
  assert.equal(detectGarmentType3D('New States Apparel Heavyweight 7280 Oversize'), 'oversize');
  assert.equal(detectGarmentType3D('Gildan Ultra Cotton Long Sleeve'), 'longsleeve');
  assert.equal(detectGarmentType3D('Sweater Hoodie Fleece Cititex'), 'hoodie');
  assert.equal(detectGarmentType3D('Polo Wangki Lacoste'), 'polo');
  assert.equal(detectGarmentType3D('NSA Softstyle 3600'), 'tshirt');

  assert.equal(resolveGarmentColorHex('Maroon', 'NSA 3600'), '#5E202B');
  assert.equal(resolveGarmentColorHex('Hitam', 'Gildan 76000'), '#1F2227');
  assert.equal(resolveGarmentColorHex('Navy', ''), '#243B67');
  assert.equal(resolveGarmentColorHex('', 'Kaos Putih Polos'), '#F3F4F6');
  assert.equal(resolveGarmentColorHex('#12ab34'), '#12AB34');

  assert.equal(getCameraPresetForSide('Depan'), 'front');
  assert.equal(getCameraPresetForSide('Belakang'), 'back');
  assert.equal(getCameraPresetForSide('Lengan Kiri'), 'sleeve_left');
  assert.equal(getCameraPresetForSide('Lengan Kanan'), 'sleeve_right');
  assert.equal(getPanelForSide('Dada Kiri'), 'front');
  assert.equal(getPanelForSide('Belakang Bawah'), 'back');

  assert.equal(isLightHexColor('#F3F4F6'), true);
  assert.equal(isLightHexColor('#1E2A44'), false);

  const placement = {
    centerX: 0.5,
    centerY: 0.42,
    widthRatio: 0.28,
    rotationDeg: 0,
    opacity: 1,
    blendMode: 'source-over' as const,
  };
  const frontRect = mapPlacementToPanelRect(placement, 1.5, 1024, 'front');
  assert.ok(frontRect.cx > 480 && frontRect.cx < 540);
  assert.ok(frontRect.cy > 200 && frontRect.cy < 600);
  assert.ok(Math.abs(frontRect.width / frontRect.height - 1.5) < 0.01);

  const sleeveRect = mapPlacementToPanelRect(placement, 1, 512, 'sleeve_left');
  assert.ok(sleeveRect.width > 60 && sleeveRect.width < 340);

  // Sample solid navy RGBA buffer
  const w = 16;
  const h = 16;
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    buf[i * 4] = 30;
    buf[i * 4 + 1] = 42;
    buf[i * 4 + 2] = 68;
    buf[i * 4 + 3] = 255;
  }
  assert.equal(computeDominantFabricHexFromRgba(buf, w, h), '#1E2A44');

  // Verify Pacdora studio presets, fabric finishes, and quick swatch dots
  assert.ok(QUICK_COLORS_3D.length >= 6);
  assert.equal(QUICK_COLORS_3D[0].name, 'Hitam');
  assert.equal(getFabricMaterialParams('heavy').bumpScale > getFabricMaterialParams('smooth').bumpScale, true);
  assert.equal(getStudioBackdropConfig('light').isLight, true);
  assert.equal(getStudioBackdropConfig('white').bgHex, 0xffffff);
  assert.equal(getStudioBackdropConfig('dark').isLight, false);

  // Verify photorealistic turntable wrap-around, dye math, and pocket-safe hoodie print box
  assert.equal(stepTurntableAngle('front', -1), 'quarter_right');
  assert.equal(stepTurntableAngle('quarter_right', 1), 'front');
  assert.deepEqual(hexToRgb('#243B67'), [36, 59, 103]);

  const blackFold = computeGarmentDyeRgb(120, [20, 22, 26], 'cotton');
  const blackHi = computeGarmentDyeRgb(225, [20, 22, 26], 'cotton');
  assert.ok(blackHi[0] > blackFold[0] && blackHi[0] < 95);
  assert.ok(blackFold[0] > 0);

  const whiteHi = computeGarmentDyeRgb(220, [243, 244, 246], 'cotton');
  assert.ok(whiteHi[0] > 235);

  const hoodieBox = getGarmentPrintBox3D('hoodie', 'front');
  assert.ok(hoodieBox.cy + hoodieBox.height / 2 < 0.62); // cleanly above kangaroo pocket
  const qLeftBox = getGarmentPrintBox3D('tshirt', 'quarter_left');
  assert.ok(qLeftBox.scaleX < 1 && qLeftBox.perspSkew < 0);
});



