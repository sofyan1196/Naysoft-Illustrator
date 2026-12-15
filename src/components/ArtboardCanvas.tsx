import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TOOL_CURSORS, makeRotateCursor, resolveCanvasToolCursor } from './toolCursors';
import {
  convertObjectToPath,
  deleteAnchorPoint,
  findObjectsIntersectingPolygon,
  findObjectsMatchingStyle,
  generateSpiralPath,
  getMultiBounds,
  getObjectBounds,
  getPolygonVertices,
  getRotatedObjectAABB,
  insertAnchorPoint,
  pathToSvgD,
  pointsToSvgPath,
  rotateObjectsAroundPivot,
  round2,
  scaleObjectToBounds,
  snapVal,
  splitPathAtSegment,
  toggleAnchorSmooth,
  translateObject,
  translateSelectedAnchors,
  uid,
} from '../vector/geometry';
import { eraseWithBrushStroke, knifeSliceObjects } from '../vector/boolean';
import { createBlendGroup } from '../vector/blend';
import { createBrushStrokeMeta, generateBrushShapes } from '../vector/brushEngine';
import {
  applyEnvelopeToObject,
  applyLiquifyBrushStep,
  applyQuadTransform,
  boxToQuad,
  QuadCorners,
} from '../vector/distortion';
import {
  createGradientMeshFromObject,
  generateGradientMeshPatches,
  updateMeshNode,
} from '../vector/gradientMesh';
import { buildLivePaintGroup, hitTestLivePaintFace, paintLivePaintFace } from '../vector/livePaint';
import { applyPathfinder, computeSmartGuides, simplifyAndSmoothPoints } from '../vector/pathfinder';
import {
  applyShapeBuilderAction,
  extractShapeBuilderRegions,
  hitTestShapeBuilderRegion,
} from '../vector/shapeBuilder';
import {
  buildVariableWidthOutline,
  findClosestPointOnObjectPath,
  removeWidthPoint,
  samplePathWithArcLength,
  upsertWidthPoint,
} from '../vector/variableStroke';
import {
  applyOpenTypeCase,
  computePathTextGlyphPlacements,
  computeThreadedTextLayout,
  createTextOnPathFromObject,
  getEffectiveTextDecoration,
  measureStringAdvance,
  wrapAreaTextLines,
} from '../vector/typography';
import {
  DEFAULT_SWATCHES,
  computeSeparationColor,
  softProofHex,
} from '../vector/colorManagement';
import {
  DEFAULT_PRINT_SETTINGS,
  UNIT_LABELS,
  formatUnitValue,
} from '../vector/prepress';
import {
  DEFAULT_PATTERN_LIBRARY,
  DEFAULT_SYMBOL_LIBRARY,
  instantiateSymbol,
  resolveSymbolItemsTransformed,
} from '../vector/assets';
import {
  getGroupAncestors,
  getGroupChainIds,
  getObjectsInGroupTree,
  isObjectEffectivelyLocked,
  isObjectEffectivelyVisible,
  resolveSelectableGroupForObject,
} from '../vector/hierarchy';
import {
  applyLiveGeometryEffects,
  buildPerspectiveGridLines,
  buildStrokeAlignPaths,
  computeObjectArrowheads,
  generate3DExtrudePaths,
  generateFreeformGradientPatches,
  generateRepeaterInstances,
  getEffectiveAppearance,
  hasGeometryDistortionEffects,
  snapPointToPerspectivePlane,
} from '../vector/advancedEffects';
import {
  SpatialQuadtree,
  computeViewportWorldBounds,
  cullObjectsToViewport,
} from '../vector/spatialIndex';
import {
  AnchorPoint,
  ArrangeMode,
  Artboard,
  ArtboardItem,
  BoundingBox,
  BrushPreset,
  ColorSwatch,
  FreeTransformMode,
  GradientFill,
  IccProfileInfo,
  LiquifyMode,
  PatternSwatch,
  PerspectiveGridConfig,
  PrintSettings,
  RulerGuide,
  SmartGuide,
  SymbolDefinition,
  ToolId,
  VectorGroup,
  VectorLayer,
  VectorObject,
  VectorPath,
} from '../vector/types';
import type { CollabParticipant } from '../vector/collabSync';
import { createDimensionCalloutObjects } from '../vector/precisionTools';

interface ArtboardCanvasProps {
  artboard: Artboard;
  artboards: ArtboardItem[];
  activeArtboardId: string;
  guides: RulerGuide[];
  showGuides: boolean;
  guidesLocked: boolean;
  layers: VectorLayer[];
  groups?: VectorGroup[];
  objects: VectorObject[];
  selectedIds: string[];
  activeLayerId: string;
  activeTool: ToolId;
  activeFill: string | null;
  activeStroke: string | null;
  activeStrokeWidth: number;
  eraserSize: number;
  eraserShape: 'circle' | 'square';
  activeBrushPreset: BrushPreset;
  zoom: number;
  pan: { x: number; y: number };
  viewRotationDeg?: number;
  onViewRotationChange?: (deg: number) => void;
  perspectiveGrid?: PerspectiveGridConfig;
  showGrid: boolean;
  snapToGrid: boolean;
  snapToPixel?: boolean;
  snapToPoint?: boolean;
  pixelPreview?: boolean;
  showRulers: boolean;
  outlineMode: boolean;
  smartGuidesEnabled: boolean;
  onZoomChange: (zoom: number) => void;
  onPanChange: (pan: { x: number; y: number }) => void;
  onSelectIds: (ids: string[]) => void;
  onSelectArtboard: (id: string) => void;
  onCommitObjects: (nextObjects: VectorObject[], nextSelectedIds?: string[]) => void;
  onPreviewObjects: (nextObjects: VectorObject[]) => void;
  onUpdateArtboard: (artboard: Artboard) => void;
  onUpdateArtboards: (artboards: ArtboardItem[], activeId?: string) => void;
  onAddGuide: (orientation: 'horizontal' | 'vertical', pos: number) => void;
  onMoveGuide: (id: string, pos: number) => void;
  onDeleteGuide: (id: string) => void;
  onSampleColor: (fill: string | null, stroke: string | null, obj?: VectorObject) => void;
  onCursorMove: (pos: { x: number; y: number }) => void;
  onSwitchTool: (tool: ToolId) => void;
  onDropFiles: (files: FileList) => void;
  onGroupSelected: () => void;
  onUngroupSelected: () => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onArrange: (mode: ArrangeMode) => void;
  onFlipSelected: (axis: 'horizontal' | 'vertical') => void;
  onMakeClippingMask: () => void;
  onReleaseClippingMask: () => void;
  onOffsetPath: (offsetPx: number) => void;
  onNotify?: (msg: string) => void;
  selectedAnchor: { objectId: string; pointIdx: number } | null;
  onSelectAnchor: (anchor: { objectId: string; pointIdx: number } | null) => void;
  selectedAnchors?: Array<{ objectId: string; pointIdx: number }>;
  onSelectAnchors?: (anchors: Array<{ objectId: string; pointIdx: number }>) => void;
  isolatedGroupId?: string | null;
  onIsolateGroup?: (groupId: string | null) => void;
  magicWandTolerance?: number;
  freeTransformMode: FreeTransformMode;
  liquifyMode: LiquifyMode;
  liquifyRadius: number;
  liquifyIntensity: number;
  selectedMeshNodeId: string | null;
  onSelectMeshNode: (nodeId: string | null) => void;
  printSettings?: PrintSettings;
  swatches?: ColorSwatch[];
  customIccProfiles?: IccProfileInfo[];
  symbols?: SymbolDefinition[];
  patterns?: PatternSwatch[];
  activeSymbolId?: string;
  onOpenImageTraceForSelection?: () => void;
  onViewportCountChange?: (visibleCount: number) => void;
  remoteParticipants?: CollabParticipant[];
  localCollabClientId?: string | null;
  rotatePivot?: { x: number; y: number } | null;
  onChangeRotatePivot?: (pivot: { x: number; y: number } | null) => void;
  onOpenRotateDialog?: (pivot?: { x: number; y: number }) => void;
  onCommitRotateCopy?: (
    objects: VectorObject[],
    newIds: string[],
    deltaDeg: number,
    pivot: { x: number; y: number }
  ) => void;
}

type DragMode =
  | { type: 'none' }
  | { type: 'pan'; startClientX: number; startClientY: number; startPanX: number; startPanY: number }
  | { type: 'rotateView'; startX: number; startY: number; startAngle: number; initialRotation: number }
  | { type: 'marquee'; startX: number; startY: number; currX: number; currY: number }
  | { type: 'lasso'; points: Array<{ x: number; y: number }> }
  | {
      type: 'move';
      startX: number;
      startY: number;
      initialObjects: VectorObject[];
    }
  | {
      type: 'resize';
      handle: string;
      startBox: BoundingBox;
      boxRotation?: number;
      initialObjects: VectorObject[];
    }
  | {
      type: 'rotate';
      cx: number;
      cy: number;
      startAngle: number;
      startPt: { x: number; y: number };
      initialObjects: VectorObject[];
      baseObjects?: VectorObject[];
      clonedIds?: string[];
      altCopy?: boolean;
      singleInitialRotation?: number | null;
    }
  | {
      type: 'rotateToolPending';
      startClientX: number;
      startClientY: number;
      startPt: { x: number; y: number };
      pivot: { x: number; y: number };
      altKey: boolean;
      initialObjects: VectorObject[];
    }
  | {
      type: 'draw';
      tool: 'rect' | 'roundedRect' | 'ellipse' | 'polygon' | 'star' | 'line' | 'spiral';
      startX: number;
      startY: number;
      currX: number;
      currY: number;
      shiftKey: boolean;
      altKey: boolean;
    }
  | {
      type: 'cornerRadius';
      objectId: string;
      rectX: number;
      rectY: number;
      rectW: number;
      rectH: number;
      corner: 'nw' | 'ne' | 'se' | 'sw';
      initialObjects: VectorObject[];
    }
  | {
      type: 'pencil';
      points: Array<{ x: number; y: number }>;
    }
  | {
      type: 'artboardResize';
      artboardId: string;
      handle: string;
      startAb: ArtboardItem;
      startX: number;
      startY: number;
    }
  | {
      type: 'artboardMove';
      artboardId: string;
      startX: number;
      startY: number;
      initialArtboards: ArtboardItem[];
    }
  | {
      type: 'artboardDraw';
      startX: number;
      startY: number;
      currX: number;
      currY: number;
    }
  | {
      type: 'rulerGuide';
      guideId: string | null;
      orientation: 'horizontal' | 'vertical';
      pos: number;
    }
  | {
      type: 'gradientBar';
      objectId: string;
      startX: number;
      startY: number;
      currX: number;
      currY: number;
      initialObjects: VectorObject[];
    }
  | {
      type: 'anchor';
      objectId: string;
      pointIdx: number;
      kind: 'point' | 'in' | 'out';
      startPt: { x: number; y: number };
      initialObjects: VectorObject[];
    }
  | {
      type: 'penDrag';
      pointIdx: number;
    }
  | {
      type: 'knife';
      points: Array<{ x: number; y: number }>;
    }
  | {
      type: 'eraser';
      points: Array<{ x: number; y: number }>;
    }
  | {
      type: 'shapeBuilder';
      pickedIds: string[];
      trail: Array<{ x: number; y: number }>;
      altKey: boolean;
    }
  | {
      type: 'brush';
      points: Array<{ x: number; y: number }>;
    }
  | {
      type: 'blobBrush';
      points: Array<{ x: number; y: number }>;
    }
  | {
      type: 'widthEdit';
      objectId: string;
      pointId?: string;
      t: number;
      nx: number;
      ny: number;
      cx: number;
      cy: number;
      side: 'both' | 'left' | 'right';
      initialObjects: VectorObject[];
    }
  | {
      type: 'freeQuad';
      srcBox: BoundingBox;
      startQuad: QuadCorners;
      startPt: { x: number; y: number };
      cornerIdx: -1 | 0 | 1 | 2 | 3;
      edge?: 'n' | 'e' | 's' | 'w';
      initialObjects: VectorObject[];
    }
  | {
      type: 'liquify';
      lastPt: { x: number; y: number };
      workingObjects: VectorObject[];
      altKey: boolean;
    }
  | {
      type: 'meshNode';
      objectId: string;
      nodeId: string;
      initialObjects: VectorObject[];
    }
  | {
      type: 'envelopeNode';
      objectId: string;
      pointIdx: number;
      initialObjects: VectorObject[];
    }
  | {
      type: 'areaType';
      startX: number;
      startY: number;
      currX: number;
      currY: number;
    }
  | {
      type: 'symbolSpray';
      workingObjects: VectorObject[];
      lastPt: { x: number; y: number };
      createdIds: string[];
    }
  | {
      type: 'measure';
      startX: number;
      startY: number;
      currX: number;
      currY: number;
    };

const GRID_SIZE = 20;

function gradAngleToCoords(angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x1: `${round2(50 - Math.cos(rad) * 50)}%`,
    y1: `${round2(50 - Math.sin(rad) * 50)}%`,
    x2: `${round2(50 + Math.cos(rad) * 50)}%`,
    y2: `${round2(50 + Math.sin(rad) * 50)}%`,
  };
}

export const ArtboardCanvas: React.FC<ArtboardCanvasProps> = ({
  artboard,
  artboards,
  activeArtboardId,
  guides,
  showGuides,
  guidesLocked,
  layers,
  groups = [],
  objects,
  selectedIds,
  activeLayerId,
  activeTool,
  activeFill,
  activeStroke,
  activeStrokeWidth,
  eraserSize,
  eraserShape,
  activeBrushPreset,
  zoom,
  pan,
  viewRotationDeg = 0,
  onViewRotationChange,
  perspectiveGrid,
  showGrid,
  snapToGrid,
  snapToPixel = false,
  snapToPoint = false,
  pixelPreview = false,
  showRulers,
  outlineMode,
  smartGuidesEnabled,
  onZoomChange,
  onPanChange,
  onSelectIds,
  onSelectArtboard,
  onCommitObjects,
  onPreviewObjects,
  onUpdateArtboard,
  onUpdateArtboards,
  onAddGuide,
  onMoveGuide,
  onDeleteGuide,
  onSampleColor,
  onCursorMove,
  onSwitchTool,
  onDropFiles,
  onGroupSelected,
  onUngroupSelected,
  onDuplicateSelected,
  onDeleteSelected,
  onArrange,
  onFlipSelected,
  onMakeClippingMask,
  onReleaseClippingMask,
  onOffsetPath,
  onNotify,
  selectedAnchor,
  onSelectAnchor,
  selectedAnchors = [],
  onSelectAnchors,
  isolatedGroupId = null,
  onIsolateGroup,
  magicWandTolerance = 32,
  freeTransformMode,
  liquifyMode,
  liquifyRadius,
  liquifyIntensity,
  selectedMeshNodeId,
  onSelectMeshNode,
  printSettings: printSettingsProp,
  swatches: swatchesProp,
  customIccProfiles = [],
  symbols: symbolsProp,
  patterns: patternsProp,
  activeSymbolId,
  onOpenImageTraceForSelection,
  onViewportCountChange,
  remoteParticipants = [],
  localCollabClientId = null,
  rotatePivot = null,
  onChangeRotatePivot,
  onOpenRotateDialog,
  onCommitRotateCopy,
}) => {
  const printSettings = printSettingsProp ?? DEFAULT_PRINT_SETTINGS;
  const swatches = swatchesProp ?? DEFAULT_SWATCHES;
  const symbols = symbolsProp ?? DEFAULT_SYMBOL_LIBRARY;
  const patterns = patternsProp ?? DEFAULT_PATTERN_LIBRARY;
  const resolveDisplayHex = useCallback(
    (hex: string | null | undefined, swatchId?: string | null): string => {
      if (!hex) return 'none';
      const sw = swatchId ? swatches.find((s) => s.id === swatchId) ?? null : null;
      if (printSettings.separations.enabled) {
        return computeSeparationColor(
          hex,
          printSettings.separations,
          printSettings.iccProfileId,
          printSettings.renderingIntent,
          customIccProfiles,
          sw
        );
      }
      if (printSettings.softProofing) {
        return softProofHex(
          hex,
          printSettings.iccProfileId,
          printSettings.renderingIntent,
          customIccProfiles
        );
      }
      return hex;
    },
    [printSettings, swatches, customIccProfiles]
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({
    width: 1200,
    height: 800,
  });
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const syncSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setContainerSize({ width: rect.width, height: rect.height });
      }
    };
    syncSize();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(syncSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const [drag, setDrag] = useState<DragMode>({ type: 'none' });
  const [penPoints, setPenPoints] = useState<AnchorPoint[]>([]);
  const [penCursor, setPenCursor] = useState<{ x: number; y: number } | null>(null);
  const [hoverPt, setHoverPt] = useState<{ x: number; y: number } | null>(null);
  const [hoveredRegionId, setHoveredRegionId] = useState<string | null>(null);
  const [hoveredLiveFaceId, setHoveredLiveFaceId] = useState<string | null>(null);
  const [widthHover, setWidthHover] = useState<{
    objectId: string;
    t: number;
    x: number;
    y: number;
    nx: number;
    ny: number;
    leftWidth: number;
    rightWidth: number;
  } | null>(null);
  const [blendFirstId, setBlendFirstId] = useState<string | null>(null);
  const [liveFreeQuad, setLiveFreeQuad] = useState<{
    srcBox: BoundingBox;
    quad: QuadCorners;
    initialObjects: VectorObject[];
  } | null>(null);
  const [activeGuides, setActiveGuides] = useState<SmartGuide[]>([]);
  const [pointSnapTarget, setPointSnapTarget] = useState<{ x: number; y: number } | null>(null);
  const [spacePressed, setSpacePressed] = useState(false);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [editingTextValue, setEditingTextValue] = useState('');
  const [fileDragOver, setFileDragOver] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const [hudBadge, setHudBadge] = useState<{ clientX: number; clientY: number; label: string } | null>(null);
  const [rotateGuide, setRotateGuide] = useState<{
    cx: number;
    cy: number;
    startPt: { x: number; y: number };
    currPt: { x: number; y: number };
    delta: number;
    snapped: boolean;
    altCopy: boolean;
  } | null>(null);
  const rotateLastDeltaRef = useRef<number>(0);
  const [lastMeasure, setLastMeasure] = useState<{
    p1: { x: number; y: number };
    p2: { x: number; y: number };
  } | null>(null);

  const activeAb = useMemo(
    () =>
      artboards.find((a) => a.id === activeArtboardId) ??
      artboards[0] ?? {
        id: 'ab_1',
        x: 0,
        y: 0,
        ...artboard,
      },
    [artboards, activeArtboardId, artboard]
  );

  const visibleObjects = useMemo(
    () => objects.filter((o) => isObjectEffectivelyVisible(o, layers, groups)),
    [objects, layers, groups]
  );

  const boundsCacheRef = useRef(new WeakMap<VectorObject, BoundingBox>());
  const spatialIndex = useMemo(
    () => SpatialQuadtree.fromObjects(visibleObjects, boundsCacheRef.current),
    [visibleObjects]
  );
  const viewportWorldBounds = useMemo(() => {
    const pad =
      Math.abs(viewRotationDeg % 360) > 0.1
        ? Math.max(containerSize.width, containerSize.height) / Math.max(0.1, zoom)
        : 260;
    return computeViewportWorldBounds(pan, zoom, containerSize.width, containerSize.height, pad);
  }, [pan, zoom, containerSize.width, containerSize.height, viewRotationDeg]);
  const culledVisibleObjects = useMemo(
    () => cullObjectsToViewport(visibleObjects, spatialIndex, viewportWorldBounds, selectedIds),
    [visibleObjects, spatialIndex, viewportWorldBounds, selectedIds]
  );

  useEffect(() => {
    onViewportCountChange?.(culledVisibleObjects.length);
  }, [culledVisibleObjects.length, onViewportCountChange]);

  const selectedObjects = useMemo(
    () => objects.filter((o) => selectedIds.includes(o.id)),
    [objects, selectedIds]
  );

  const shapeBuilderRegions = useMemo(
    () =>
      activeTool === 'shapeBuilder' ||
      (activeTool === 'livePaint' && selectedObjects.filter((o) => o.type !== 'text' && !o.livePaintMeta).length >= 2)
        ? extractShapeBuilderRegions(objects, selectedIds)
        : [],
    [activeTool, objects, selectedIds, selectedObjects]
  );

  const selectionBox = useMemo(() => {
    if (selectedObjects.length === 0) return null;
    if (selectedObjects.length === 1) return getObjectBounds(selectedObjects[0]);
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const o of selectedObjects) {
      const b = getRotatedObjectAABB(o);
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.width);
      maxY = Math.max(maxY, b.y + b.height);
    }
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }, [selectedObjects]);

  const selectionBoxRotation = useMemo(
    () => (selectedObjects.length === 1 ? selectedObjects[0].rotation ?? 0 : 0),
    [selectedObjects]
  );

  const selectionPivot = useMemo(() => {
    if (rotatePivot) return rotatePivot;
    if (!selectionBox) return null;
    return {
      x: round2(selectionBox.x + selectionBox.width / 2),
      y: round2(selectionBox.y + selectionBox.height / 2),
    };
  }, [rotatePivot, selectionBox]);

  const findNearestVertex = useCallback(
    (pt: { x: number; y: number }): { x: number; y: number } | null => {
      const threshold = 10 / Math.max(0.1, zoom);
      let bestDist = threshold;
      let bestPt: { x: number; y: number } | null = null;
      for (const o of culledVisibleObjects.slice(0, 150)) {
        const candidates: Array<{ x: number; y: number }> = [];
        if (o.type === 'path') {
          for (const p of o.points) candidates.push({ x: p.x, y: p.y });
        } else if (o.type === 'polygon') {
          const verts = getPolygonVertices(o.cx, o.cy, o.radius, o.sides, o.isStar, o.innerRadius);
          candidates.push(...verts, { x: o.cx, y: o.cy });
        } else {
          const ob = getObjectBounds(o);
          candidates.push(
            { x: ob.x, y: ob.y },
            { x: ob.x + ob.width, y: ob.y },
            { x: ob.x, y: ob.y + ob.height },
            { x: ob.x + ob.width, y: ob.y + ob.height },
            { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 }
          );
        }
        for (const c of candidates) {
          const d = Math.hypot(c.x - pt.x, c.y - pt.y);
          if (d < bestDist) {
            bestDist = d;
            bestPt = c;
          }
        }
      }
      return bestPt;
    },
    [culledVisibleObjects, zoom]
  );

  const toArtboardCoords = useCallback(
    (clientX: number, clientY: number, applySnap = false) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      let ux = clientX - rect.left;
      let uy = clientY - rect.top;
      if (viewRotationDeg) {
        const cx = containerSize.width / 2;
        const cy = containerSize.height / 2;
        const rad = (-viewRotationDeg * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const dx = ux - cx;
        const dy = uy - cy;
        ux = cx + dx * cos - dy * sin;
        uy = cy + dx * sin + dy * cos;
      }
      const rawX = (ux - pan.x) / zoom;
      const rawY = (uy - pan.y) / zoom;
      let snappedX = applySnap
        ? snapToGrid
          ? snapVal(rawX, GRID_SIZE, true)
          : snapToPixel
          ? Math.round(rawX)
          : rawX
        : rawX;
      let snappedY = applySnap
        ? snapToGrid
          ? snapVal(rawY, GRID_SIZE, true)
          : snapToPixel
          ? Math.round(rawY)
          : rawY
        : rawY;
      if (applySnap && !snapToGrid && !snapToPixel && perspectiveGrid?.enabled && perspectiveGrid.activePlane !== 'none') {
        const snappedPersp = snapPointToPerspectivePlane(snappedX, snappedY, perspectiveGrid, activeAb.width);
        snappedX = snappedPersp.x;
        snappedY = snappedPersp.y;
      }
      return {
        x: round2(snappedX),
        y: round2(snappedY),
      };
    },
    [pan, zoom, snapToGrid, snapToPixel, viewRotationDeg, containerSize.width, containerSize.height, perspectiveGrid, activeAb.width]
  );

  const fitCurvatureAnchors = (pts: AnchorPoint[], closed: boolean): AnchorPoint[] => {
    if (pts.length < 2) return pts;
    return pts.map((pt, i) => {
      const prev = i > 0 ? pts[i - 1] : closed ? pts[pts.length - 1] : null;
      const next = i < pts.length - 1 ? pts[i + 1] : closed ? pts[0] : null;
      if (!prev && !next) return { x: pt.x, y: pt.y, smooth: true };
      const ax = prev ? prev.x : pt.x;
      const ay = prev ? prev.y : pt.y;
      const bx = next ? next.x : pt.x;
      const by = next ? next.y : pt.y;
      const tx = round2((bx - ax) * 0.22);
      const ty = round2((by - ay) * 0.22);
      return {
        x: pt.x,
        y: pt.y,
        smooth: true,
        handleIn: prev ? { dx: -tx, dy: -ty } : undefined,
        handleOut: next ? { dx: tx, dy: ty } : undefined,
      };
    });
  };

  const finishPenPath = useCallback(
    (closed: boolean) => {
      if (penPoints.length >= 2) {
        const finalPts =
          activeTool === 'curvature' ? fitCurvatureAnchors(penPoints, closed) : penPoints;
        const newPath: VectorPath = {
          id: uid('path'),
          type: 'path',
          name: `${activeTool === 'curvature' ? 'Curvature' : 'Path'} ${objects.length + 1}`,
          points: finalPts,
          closed,
          fill: closed ? activeFill : null,
          stroke: activeStroke ?? '#111827',
          strokeWidth: Math.max(1, activeStrokeWidth),
          opacity: 1,
          rotation: 0,
          visible: true,
          locked: false,
          layerId: activeLayerId,
        };
        onCommitObjects([...objects, newPath], [newPath.id]);
      }
      setPenPoints([]);
      setPenCursor(null);
    },
    [penPoints, activeTool, objects, activeFill, activeStroke, activeStrokeWidth, activeLayerId, onCommitObjects]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        setSpacePressed(true);
      }
      if ((activeTool === 'pen' || activeTool === 'curvature') && penPoints.length > 0) {
        if (e.key === 'Enter') {
          e.preventDefault();
          finishPenPath(false);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          setPenPoints([]);
          setPenCursor(null);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [activeTool, penPoints.length, finishPenPath]);

  useEffect(() => {
    if (activeTool !== 'pen' && activeTool !== 'curvature' && penPoints.length > 0) {
      setPenPoints([]);
      setPenCursor(null);
    }
    if (activeTool !== 'blend' && blendFirstId) {
      setBlendFirstId(null);
    }
    if (activeTool !== 'shapeBuilder' && activeTool !== 'livePaint' && hoveredRegionId) {
      setHoveredRegionId(null);
    }
    if (activeTool !== 'livePaint' && hoveredLiveFaceId) {
      setHoveredLiveFaceId(null);
    }
    if (activeTool !== 'width' && widthHover) {
      setWidthHover(null);
    }
    if (activeTool !== 'freeTransform' && liveFreeQuad) {
      setLiveFreeQuad(null);
    }
  }, [
    activeTool,
    penPoints.length,
    blendFirstId,
    hoveredRegionId,
    hoveredLiveFaceId,
    widthHover,
    liveFreeQuad,
  ]);

  useEffect(() => {
    setLiveFreeQuad(null);
  }, [selectedIds]);

  const isObjectLocked = (obj: VectorObject) => isObjectEffectivelyLocked(obj, layers, groups);

  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    setContextMenu(null);
    if (editingTextId) return;
    if (e.button === 2) return;

    if (e.button === 1 || spacePressed || activeTool === 'hand') {
      setDrag({
        type: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
      });
      return;
    }

    if (activeTool === 'rotateView') {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const cx = rect.left + containerSize.width / 2;
      const cy = rect.top + containerSize.height / 2;
      const startAngle = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI;
      setDrag({
        type: 'rotateView',
        startX: e.clientX,
        startY: e.clientY,
        startAngle,
        initialRotation: viewRotationDeg,
      });
      return;
    }

    const pt = toArtboardCoords(
      e.clientX,
      e.clientY,
      activeTool !== 'select' && activeTool !== 'groupSelect' && activeTool !== 'zoom'
    );

    if (activeTool === 'zoom') {
      const factor = e.altKey ? 0.67 : 1.5;
      const nextZoom = Math.min(64, Math.max(0.05, +(zoom * factor).toFixed(3)));
      const rect = containerRef.current?.getBoundingClientRect();
      if (rect && zoom > 0) {
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;
        onPanChange({
          x: round2(cx - ((cx - pan.x) * nextZoom) / zoom),
          y: round2(cy - ((cy - pan.y) * nextZoom) / zoom),
        });
      }
      onZoomChange(nextZoom);
      return;
    }

    if (activeTool === 'pen' || activeTool === 'curvature') {
      if (penPoints.length >= 2) {
        const first = penPoints[0];
        if (Math.hypot(pt.x - first.x, pt.y - first.y) <= 10 / zoom) {
          finishPenPath(true);
          return;
        }
      }
      const nextRaw = [...penPoints, { x: pt.x, y: pt.y }];
      if (activeTool === 'curvature') {
        setPenPoints(fitCurvatureAnchors(nextRaw, false));
        return;
      }
      setPenPoints(nextRaw);
      setDrag({ type: 'penDrag', pointIdx: nextRaw.length - 1 });
      return;
    }

    if (activeTool === 'pencil') {
      setDrag({ type: 'pencil', points: [{ x: pt.x, y: pt.y }] });
      return;
    }

    if (activeTool === 'knife') {
      setDrag({ type: 'knife', points: [{ x: pt.x, y: pt.y }] });
      return;
    }

    if (activeTool === 'eraser') {
      setDrag({ type: 'eraser', points: [{ x: pt.x, y: pt.y }] });
      return;
    }

    if (activeTool === 'brush') {
      setDrag({ type: 'brush', points: [{ x: pt.x, y: pt.y }] });
      return;
    }

    if (activeTool === 'blobBrush') {
      setDrag({ type: 'blobBrush', points: [{ x: pt.x, y: pt.y }] });
      return;
    }

    if (activeTool === 'width') {
      const candidates =
        selectedObjects.filter((o) => o.type !== 'text' && !isObjectLocked(o)).length > 0
          ? selectedObjects.filter((o) => o.type !== 'text' && !isObjectLocked(o))
          : visibleObjects.filter((o) => o.type !== 'text' && !isObjectLocked(o));
      let bestObj: VectorObject | null = null;
      let bestHit: ReturnType<typeof findClosestPointOnObjectPath> = null;
      for (const cand of candidates) {
        const b = getObjectBounds(cand);
        const cx = b.x + b.width / 2;
        const cy = b.y + b.height / 2;
        let localPt = pt;
        if (cand.rotation) {
          const rad = (-cand.rotation * Math.PI) / 180;
          const cos = Math.cos(rad);
          const sin = Math.sin(rad);
          const dx = pt.x - cx;
          const dy = pt.y - cy;
          localPt = { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos };
        }
        const hit = findClosestPointOnObjectPath(cand, localPt);
        if (hit && hit.dist <= 28 / zoom && (!bestHit || hit.dist < bestHit.dist)) {
          bestHit = hit;
          bestObj = cand;
        }
      }
      if (bestObj && bestHit) {
        onSelectIds([bestObj.id]);
        const targetId = bestObj.id;
        const baseSw = bestObj.stroke && bestObj.strokeWidth > 0 ? bestObj.strokeWidth : Math.max(4, activeStrokeWidth || 4);
        const seededObjects = objects.map((o) => {
          if (o.id !== targetId) return o;
          return {
            ...o,
            stroke: o.stroke ?? activeStroke ?? '#111827',
            strokeWidth: baseSw,
          };
        });
        setDrag({
          type: 'widthEdit',
          objectId: targetId,
          t: bestHit.t,
          nx: bestHit.nx,
          ny: bestHit.ny,
          cx: bestHit.x,
          cy: bestHit.y,
          side: 'both',
          initialObjects: seededObjects,
        });
        return;
      }
      onSelectIds([]);
      return;
    }

    if (activeTool === 'livePaint') {
      const paintColor = e.altKey ? null : activeFill ?? '#2F80ED';
      const hitFace = hitTestLivePaintFace(objects, pt);
      if (hitFace) {
        const painted = paintLivePaintFace(objects, hitFace.id, paintColor);
        if (painted !== objects) {
          onCommitObjects(painted, [hitFace.id]);
        }
        return;
      }
      // Auto-convert 2+ selected overlapping objects into a Live Paint Group on first click
      if (shapeBuilderRegions.length > 0) {
        const converted = buildLivePaintGroup(objects, selectedIds);
        if (converted.groupId) {
          const newFace = hitTestLivePaintFace(converted.objects, pt, converted.groupId);
          if (newFace) {
            const painted = paintLivePaintFace(converted.objects, newFace.id, paintColor);
            onCommitObjects(painted, [newFace.id]);
            onNotify?.('Live Paint Group dibuat dan area berhasil diwarnai.');
          } else {
            onCommitObjects(converted.objects, converted.newSelectedIds);
            onNotify?.('Live Paint Group dibuat — klik area tertutup untuk mewarnai.');
          }
          return;
        }
      }
      onNotify?.('Pilih minimal 2 objek yang saling bertumpuk lalu klik area untuk Live Paint.');
      return;
    }

    if (activeTool === 'shapeBuilder') {
      if (shapeBuilderRegions.length > 0) {
        const hit = hitTestShapeBuilderRegion(shapeBuilderRegions, pt);
        setDrag({
          type: 'shapeBuilder',
          pickedIds: hit ? [hit.id] : [],
          trail: [{ x: pt.x, y: pt.y }],
          altKey: e.altKey,
        });
        return;
      }
      if (!e.shiftKey) {
        onSelectIds([]);
      }
      setDrag({ type: 'marquee', startX: pt.x, startY: pt.y, currX: pt.x, currY: pt.y });
      return;
    }

    if (activeTool === 'text') {
      const newTextId = uid('txt');
      const newText: VectorObject = {
        id: newTextId,
        type: 'text',
        typeMode: 'point',
        name: 'Teks Baru',
        x: pt.x,
        y: pt.y,
        text: 'Teks Baru',
        fontSize: 28,
        fontFamily: 'Plus Jakarta Sans',
        fontWeight: '600',
        fill: activeFill ?? '#111827',
        stroke: null,
        strokeWidth: 0,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId: activeLayerId,
      };
      onCommitObjects([...objects, newText], [newTextId]);
      onSwitchTool('select');
      setEditingTextId(newTextId);
      setEditingTextValue('Teks Baru');
      return;
    }

    if (activeTool === 'areaType') {
      setDrag({
        type: 'areaType',
        startX: pt.x,
        startY: pt.y,
        currX: pt.x,
        currY: pt.y,
      });
      return;
    }

    if (activeTool === 'typeOnPath') {
      onNotify?.('Klik objek kurva atau bentuk vektor (lingkaran/path/kotak) untuk menulis teks di sepanjang path.');
      return;
    }

    if (activeTool === 'measure') {
      const snappedStart = snapToPoint ? findNearestVertex(pt) : null;
      const sx = snappedStart ? snappedStart.x : pt.x;
      const sy = snappedStart ? snappedStart.y : pt.y;
      setLastMeasure({ p1: { x: sx, y: sy }, p2: { x: sx, y: sy } });
      setDrag({
        type: 'measure',
        startX: sx,
        startY: sy,
        currX: sx,
        currY: sy,
      });
      return;
    }

    if (activeTool === 'symbolSprayer') {
      const symDef =
        symbols.find((s) => s.id === activeSymbolId) ?? symbols[0] ?? DEFAULT_SYMBOL_LIBRARY[0];
      if (!symDef) return;
      const firstInst = instantiateSymbol(symDef, pt.x, pt.y, activeLayerId, 1, 0);
      const nextWorking = [...objects, firstInst];
      onPreviewObjects(nextWorking);
      setDrag({
        type: 'symbolSpray',
        workingObjects: nextWorking,
        lastPt: { x: pt.x, y: pt.y },
        createdIds: [firstInst.id],
      });
      return;
    }

    if (
      activeTool === 'rect' ||
      activeTool === 'roundedRect' ||
      activeTool === 'ellipse' ||
      activeTool === 'polygon' ||
      activeTool === 'star' ||
      activeTool === 'line' ||
      activeTool === 'spiral'
    ) {
      setDrag({
        type: 'draw',
        tool: activeTool,
        startX: pt.x,
        startY: pt.y,
        currX: pt.x,
        currY: pt.y,
        shiftKey: e.shiftKey,
        altKey: e.altKey,
      });
      return;
    }

    if (activeTool === 'artboard') {
      const hitAb = [...artboards]
        .reverse()
        .find((ab) => pt.x >= ab.x && pt.x <= ab.x + ab.width && pt.y >= ab.y && pt.y <= ab.y + ab.height);
      if (hitAb) {
        onSelectArtboard(hitAb.id);
        setDrag({
          type: 'artboardMove',
          artboardId: hitAb.id,
          startX: pt.x,
          startY: pt.y,
          initialArtboards: artboards,
        });
      } else {
        setDrag({
          type: 'artboardDraw',
          startX: pt.x,
          startY: pt.y,
          currX: pt.x,
          currY: pt.y,
        });
      }
      return;
    }

    if (activeTool === 'gradient' && selectedObjects.length === 1) {
      const target = selectedObjects[0];
      setDrag({
        type: 'gradientBar',
        objectId: target.id,
        startX: pt.x,
        startY: pt.y,
        currX: pt.x,
        currY: pt.y,
        initialObjects: objects,
      });
      return;
    }

    if (activeTool === 'liquify') {
      const targetIds =
        selectedIds.length > 0
          ? selectedIds
          : visibleObjects
              .filter(
                (o) => o.type !== 'text' && o.type !== 'image' && o.type !== 'symbol' && !isObjectLocked(o)
              )
              .map((o) => o.id);
      const next = applyLiquifyBrushStep(
        objects,
        targetIds,
        pt,
        { x: 0, y: 0 },
        liquifyRadius,
        liquifyIntensity,
        liquifyMode,
        e.altKey
      );
      if (next !== objects) {
        onPreviewObjects(next);
      }
      setDrag({
        type: 'liquify',
        lastPt: pt,
        workingObjects: next,
        altKey: e.altKey,
      });
      return;
    }

    if (activeTool === 'lasso') {
      if (!e.shiftKey) {
        onSelectIds([]);
        onSelectAnchor(null);
        onSelectAnchors?.([]);
      }
      setDrag({ type: 'lasso', points: [{ x: pt.x, y: pt.y }] });
      return;
    }

    if (activeTool === 'rotate') {
      if (selectedIds.length > 0 && selectionPivot) {
        setDrag({
          type: 'rotateToolPending',
          startClientX: e.clientX,
          startClientY: e.clientY,
          startPt: pt,
          pivot: selectionPivot,
          altKey: e.altKey,
          initialObjects: objects,
        });
      }
      return;
    }

    if (activeTool === 'select' || activeTool === 'groupSelect' || activeTool === 'direct' || activeTool === 'freeTransform') {
      if (!e.shiftKey) {
        onSelectIds([]);
        onSelectAnchor(null);
        onSelectAnchors?.([]);
      }
      setDrag({
        type: 'marquee',
        startX: pt.x,
        startY: pt.y,
        currX: pt.x,
        currY: pt.y,
      });
    }
  };

  const handleObjectMouseDown = (e: React.MouseEvent, obj: VectorObject) => {
    setContextMenu(null);

    if (activeTool === 'shapeBuilder') {
      if (shapeBuilderRegions.length > 0) {
        // Let canvas handler run planar hit-testing across all overlapping regions
        return;
      }
      e.stopPropagation();
      if (obj.type === 'text' || obj.type === 'image' || obj.type === 'symbol') return;
      const nextSel = Array.from(new Set([...selectedIds, obj.id]));
      onSelectIds(nextSel);
      if (nextSel.length < 2) {
        onNotify?.('Pilih minimal 2 objek yang saling bertumpuk untuk Shape Builder.');
      }
      return;
    }

    if (activeTool === 'blend') {
      e.stopPropagation();
      if (obj.type === 'text' || obj.type === 'image' || obj.type === 'symbol' || obj.blendMeta?.role === 'step') return;
      if (!blendFirstId || blendFirstId === obj.id) {
        setBlendFirstId(obj.id);
        onSelectIds([obj.id]);
        onNotify?.('Objek awal Blend dipilih — klik objek kedua untuk membuat transisi Live Blend.');
        return;
      }
      const res = createBlendGroup(objects, [blendFirstId, obj.id], { mode: 'steps', steps: 5 });
      if (res.blendId) {
        onCommitObjects(res.objects, res.newSelectedIds);
        onNotify?.('Live Blend berhasil dibuat! Edit objek awal/akhir atau atur langkah di Inspector.');
      }
      setBlendFirstId(null);
      return;
    }

    if (activeTool === 'gradientMesh') {
      e.stopPropagation();
      if (isObjectLocked(obj) || obj.type === 'text' || obj.type === 'image' || obj.type === 'symbol') return;
      onSelectIds([obj.id]);
      if (!obj.gradientMesh) {
        const meshed = createGradientMeshFromObject(obj, 3, 3);
        onCommitObjects(
          objects.map((o) => (o.id === obj.id ? meshed : o)),
          [obj.id]
        );
        onSelectMeshNode('mn_1_1');
        onNotify?.('Gradient Mesh 3×3 dibuat — seret simpul pada kanvas atau ubah warnanya di Inspector.');
      }
      return;
    }

    if (activeTool === 'typeOnPath') {
      e.stopPropagation();
      if (isObjectLocked(obj)) return;
      if (obj.type === 'text') {
        onSelectIds([obj.id]);
        setEditingTextId(obj.id);
        setEditingTextValue(obj.text);
        return;
      }
      const pathText = createTextOnPathFromObject(obj, 'Teks Mengikuti Kurva', {
        fill: activeFill ?? '#111827',
        fontFamily: 'Plus Jakarta Sans',
        fontSize: 22,
      });
      if (pathText) {
        onCommitObjects([...objects, pathText], [pathText.id]);
        onSwitchTool('select');
        setEditingTextId(pathText.id);
        setEditingTextValue(pathText.text);
        onNotify?.('Type on Path dibuat — atur Start Offset, Flip, dan Align di Panel Tipografi.');
      }
      return;
    }

    if (
      spacePressed ||
      (activeTool !== 'select' &&
        activeTool !== 'groupSelect' &&
        activeTool !== 'direct' &&
        activeTool !== 'lasso' &&
        activeTool !== 'magicWand' &&
        activeTool !== 'freeTransform' &&
        activeTool !== 'rotate' &&
        activeTool !== 'eyedropper' &&
        activeTool !== 'scissors' &&
        activeTool !== 'gradient')
    ) {
      return;
    }
    e.stopPropagation();

    if (isolatedGroupId && !getGroupChainIds(groups, obj.groupId).includes(isolatedGroupId)) {
      return;
    }

    const pt = toArtboardCoords(e.clientX, e.clientY, false);

    if (activeTool === 'lasso') {
      if (!e.shiftKey) {
        onSelectIds([]);
        onSelectAnchor(null);
        onSelectAnchors?.([]);
      }
      setDrag({ type: 'lasso', points: [{ x: pt.x, y: pt.y }] });
      return;
    }

    if (activeTool === 'magicWand') {
      if (isObjectLocked(obj)) return;
      const pool = isolatedGroupId
        ? getObjectsInGroupTree(objects, groups, isolatedGroupId)
        : objects;
      const matched = findObjectsMatchingStyle(pool, obj, magicWandTolerance, layers);
      const nextSel = e.shiftKey
        ? Array.from(new Set([...selectedIds, ...matched]))
        : matched;
      onSelectIds(nextSel);
      onNotify?.(`Magic Wand memilih ${nextSel.length} objek dengan warna serupa (toleransi ${magicWandTolerance}).`);
      return;
    }

    if (activeTool === 'eyedropper') {
      onSampleColor(obj.fill, obj.stroke, obj);
      return;
    }

    if (isObjectLocked(obj)) return;

    // Clicking an intermediate blend step selects its editable endpoints
    if (obj.blendMeta?.role === 'step') {
      const pairIds = objects
        .filter(
          (o) =>
            o.blendMeta?.blendId === obj.blendMeta?.blendId &&
            (o.blendMeta?.role === 'start' || o.blendMeta?.role === 'end')
        )
        .map((o) => o.id);
      if (pairIds.length > 0) {
        onSelectIds(pairIds);
      }
      return;
    }

    if (activeTool === 'scissors') {
      if (obj.type === 'image' || obj.type === 'symbol' || obj.type === 'text') return;
      const pathObj = obj.type === 'path' ? obj : convertObjectToPath(obj);
      onCommitObjects(
        objects.map((o) => (o.id === obj.id ? pathObj : o)),
        [pathObj.id]
      );
      return;
    }

    if (activeTool === 'gradient') {
      onSelectIds([obj.id]);
      setDrag({
        type: 'gradientBar',
        objectId: obj.id,
        startX: pt.x,
        startY: pt.y,
        currX: pt.x,
        currY: pt.y,
        initialObjects: objects,
      });
      return;
    }

    if (activeTool === 'direct' || activeTool === 'freeTransform') {
      onSelectIds([obj.id]);
      return;
    }

    if (activeTool === 'rotate') {
      if (selectedIds.length === 0) {
        onSelectIds([obj.id]);
        return;
      }
      const fallbackBounds = getObjectBounds(obj);
      const activePiv = selectionPivot ?? {
        x: fallbackBounds.x + fallbackBounds.width / 2,
        y: fallbackBounds.y + fallbackBounds.height / 2,
      };
      setDrag({
        type: 'rotateToolPending',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPt: pt,
        pivot: activePiv,
        altKey: e.altKey,
        initialObjects: objects,
      });
      return;
    }

    // Nested group-aware selection (inside Group Isolation mode, selects subgroup or individual member)
    const targetGroupId = resolveSelectableGroupForObject(obj, groups, isolatedGroupId);
    const groupSiblings = targetGroupId
      ? getObjectsInGroupTree(objects, groups, targetGroupId)
          .filter((o) => !isObjectLocked(o))
          .map((o) => o.id)
      : [obj.id];

    let nextSelected = selectedIds;
    if (activeTool === 'groupSelect') {
      if (e.shiftKey) {
        nextSelected = selectedIds.includes(obj.id)
          ? selectedIds.filter((id) => id !== obj.id)
          : [...selectedIds, obj.id];
      } else if (targetGroupId && selectedIds.length === 1 && selectedIds[0] === obj.id) {
        nextSelected = groupSiblings;
      } else if (!selectedIds.includes(obj.id) || selectedIds.length > 1) {
        nextSelected = [obj.id];
      }
    } else if (e.shiftKey) {
      const already = groupSiblings.every((id) => selectedIds.includes(id));
      nextSelected = already
        ? selectedIds.filter((id) => !groupSiblings.includes(id))
        : Array.from(new Set([...selectedIds, ...groupSiblings]));
    } else if (!selectedIds.includes(obj.id)) {
      nextSelected = groupSiblings;
    }
    onSelectIds(nextSelected);

    if (e.button === 2) return;

    setDrag({
      type: 'move',
      startX: pt.x,
      startY: pt.y,
      initialObjects: objects,
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const pt = toArtboardCoords(e.clientX, e.clientY, snapToGrid && drag.type !== 'none');
    onCursorMove(pt);

    if (activeTool === 'eraser' || activeTool === 'liquify') {
      setHoverPt(pt);
    } else if (hoverPt) {
      setHoverPt(null);
    }

    if (activeTool === 'shapeBuilder' && shapeBuilderRegions.length > 0 && drag.type === 'none') {
      const hit = hitTestShapeBuilderRegion(shapeBuilderRegions, pt);
      setHoveredRegionId(hit ? hit.id : null);
    }

    if (activeTool === 'livePaint' && drag.type === 'none') {
      const hitFace = hitTestLivePaintFace(objects, pt);
      setHoveredLiveFaceId(hitFace ? hitFace.id : null);
      if (!hitFace && shapeBuilderRegions.length > 0) {
        const regHit = hitTestShapeBuilderRegion(shapeBuilderRegions, pt);
        setHoveredRegionId(regHit ? regHit.id : null);
      } else if (hoveredRegionId) {
        setHoveredRegionId(null);
      }
    }

    if (activeTool === 'width' && drag.type === 'none') {
      const candidates =
        selectedObjects.filter((o) => o.type !== 'text' && !isObjectLocked(o)).length > 0
          ? selectedObjects.filter((o) => o.type !== 'text' && !isObjectLocked(o))
          : visibleObjects.filter((o) => o.type !== 'text' && !isObjectLocked(o));
      let bestObj: VectorObject | null = null;
      let bestHit: ReturnType<typeof findClosestPointOnObjectPath> = null;
      for (const cand of candidates) {
        const b = getObjectBounds(cand);
        const cx = b.x + b.width / 2;
        const cy = b.y + b.height / 2;
        let localPt = pt;
        if (cand.rotation) {
          const rad = (-cand.rotation * Math.PI) / 180;
          const cos = Math.cos(rad);
          const sin = Math.sin(rad);
          const dx = pt.x - cx;
          const dy = pt.y - cy;
          localPt = { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos };
        }
        const hit = findClosestPointOnObjectPath(cand, localPt);
        if (hit && hit.dist <= 24 / zoom && (!bestHit || hit.dist < bestHit.dist)) {
          bestHit = hit;
          bestObj = cand;
        }
      }
      if (bestObj && bestHit) {
        setWidthHover({
          objectId: bestObj.id,
          t: bestHit.t,
          x: bestHit.x,
          y: bestHit.y,
          nx: bestHit.nx,
          ny: bestHit.ny,
          leftWidth: bestHit.leftWidth,
          rightWidth: bestHit.rightWidth,
        });
      } else if (widthHover) {
        setWidthHover(null);
      }
    }

    if (activeTool === 'pen' || activeTool === 'curvature') {
      setPenCursor(pt);
    }

    if (drag.type === 'none') return;

    if (drag.type === 'pan') {
      onPanChange({
        x: drag.startPanX + (e.clientX - drag.startClientX),
        y: drag.startPanY + (e.clientY - drag.startClientY),
      });
      return;
    }

    if (drag.type === 'rotateView') {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const cx = rect.left + containerSize.width / 2;
      const cy = rect.top + containerSize.height / 2;
      const curAngle = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI;
      let delta = curAngle - drag.startAngle;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      let nextDeg = drag.initialRotation + delta;
      if (e.shiftKey) {
        nextDeg = Math.round(nextDeg / 15) * 15;
      }
      nextDeg = (((nextDeg + 180) % 360) + 360) % 360 - 180;
      const rounded = round2(nextDeg);
      onViewRotationChange?.(rounded);
      setHudBadge({
        clientX: e.clientX,
        clientY: e.clientY,
        label: `Rotasi Kanvas: ${Math.round(rounded)}°`,
      });
      return;
    }

    if (drag.type === 'penDrag') {
      const anchor = penPoints[drag.pointIdx];
      if (!anchor) return;
      const dx = pt.x - anchor.x;
      const dy = pt.y - anchor.y;
      if (Math.hypot(dx, dy) > 3) {
        setPenPoints((prev) =>
          prev.map((p, idx) =>
            idx === drag.pointIdx
              ? { ...p, handleOut: { dx, dy }, handleIn: { dx: -dx, dy: -dy }, smooth: true }
              : p
          )
        );
      }
      return;
    }

    if (
      drag.type === 'pencil' ||
      drag.type === 'knife' ||
      drag.type === 'eraser' ||
      drag.type === 'brush' ||
      drag.type === 'blobBrush' ||
      drag.type === 'lasso'
    ) {
      const last = drag.points[drag.points.length - 1];
      if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 3) {
        setDrag({ ...drag, points: [...drag.points, { x: pt.x, y: pt.y }] });
      }
      return;
    }

    if (drag.type === 'symbolSpray') {
      const dist = Math.hypot(pt.x - drag.lastPt.x, pt.y - drag.lastPt.y);
      if (dist >= 44) {
        const symDef =
          symbols.find((s) => s.id === activeSymbolId) ?? symbols[0] ?? DEFAULT_SYMBOL_LIBRARY[0];
        if (symDef) {
          const idx = drag.createdIds.length;
          const jitterScale = round2(0.85 + ((idx * 37) % 30) / 100);
          const jitterRot = ((idx * 53) % 31) - 15;
          const inst = instantiateSymbol(symDef, pt.x, pt.y, activeLayerId, jitterScale, jitterRot);
          const nextWorking = [...drag.workingObjects, inst];
          onPreviewObjects(nextWorking);
          setDrag({
            type: 'symbolSpray',
            workingObjects: nextWorking,
            lastPt: { x: pt.x, y: pt.y },
            createdIds: [...drag.createdIds, inst.id],
          });
        }
      }
      return;
    }

    if (drag.type === 'widthEdit') {
      const target = drag.initialObjects.find((o) => o.id === drag.objectId);
      if (!target) return;
      let localPt = pt;
      if (target.rotation) {
        const b = getObjectBounds(target);
        const rcx = b.x + b.width / 2;
        const rcy = b.y + b.height / 2;
        const rad = (-target.rotation * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const dx = pt.x - rcx;
        const dy = pt.y - rcy;
        localPt = { x: rcx + dx * cos - dy * sin, y: rcy + dx * sin + dy * cos };
      }
      const distPx = Math.max(0.5, round2(Math.hypot(localPt.x - drag.cx, localPt.y - drag.cy)));
      const signedProj = (localPt.x - drag.cx) * drag.nx + (localPt.y - drag.cy) * drag.ny;
      const existingPt = drag.pointId
        ? target.widthProfile?.find((wp) => wp.id === drag.pointId)
        : undefined;
      const prevLeft = existingPt?.widthLeft ?? Math.max(1, target.strokeWidth / 2);
      const prevRight = existingPt?.widthRight ?? Math.max(1, target.strokeWidth / 2);

      let nextLeft = distPx;
      let nextRight = distPx;
      if (e.altKey) {
        if (drag.side === 'left' || (drag.side === 'both' && signedProj >= 0)) {
          nextLeft = distPx;
          nextRight = prevRight;
        } else {
          nextLeft = prevLeft;
          nextRight = distPx;
        }
      }

      const nextProfile = upsertWidthPoint(
        target.widthProfile,
        drag.t,
        nextLeft,
        nextRight,
        drag.pointId
      );
      const next = drag.initialObjects.map((o) =>
        o.id === drag.objectId ? { ...o, widthProfile: nextProfile } : o
      );
      onPreviewObjects(next);
      setHudBadge({
        clientX: e.clientX,
        clientY: e.clientY,
        label: `Lebar: ${round2(nextLeft + nextRight)} px`,
      });
      return;
    }

    if (drag.type === 'shapeBuilder') {
      const hit = hitTestShapeBuilderRegion(shapeBuilderRegions, pt);
      const nextPicked =
        hit && !drag.pickedIds.includes(hit.id) ? [...drag.pickedIds, hit.id] : drag.pickedIds;
      setHoveredRegionId(hit ? hit.id : null);
      const last = drag.trail[drag.trail.length - 1];
      const nextTrail =
        !last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 3
          ? [...drag.trail, { x: pt.x, y: pt.y }]
          : drag.trail;
      setDrag({ ...drag, pickedIds: nextPicked, trail: nextTrail, altKey: e.altKey });
      return;
    }

    if (drag.type === 'rulerGuide') {
      const pos = drag.orientation === 'horizontal' ? pt.y : pt.x;
      setDrag({ ...drag, pos });
      if (drag.guideId) {
        onMoveGuide(drag.guideId, round2(pos));
      }
      setHudBadge({
        clientX: e.clientX,
        clientY: e.clientY,
        label: `${drag.orientation === 'horizontal' ? 'Y' : 'X'}: ${Math.round(pos)} px`,
      });
      return;
    }

    if (drag.type === 'artboardMove') {
      const dx = round2(pt.x - drag.startX);
      const dy = round2(pt.y - drag.startY);
      const nextAbs = drag.initialArtboards.map((ab) =>
        ab.id === drag.artboardId
          ? {
              ...ab,
              x: round2(ab.x + dx),
              y: round2(ab.y + dy),
            }
          : ab
      );
      onUpdateArtboards(nextAbs, drag.artboardId);
      setHudBadge({ clientX: e.clientX, clientY: e.clientY, label: `ΔX: ${Math.round(dx)} · ΔY: ${Math.round(dy)}` });
      return;
    }

    if (drag.type === 'artboardDraw') {
      setDrag({ ...drag, currX: pt.x, currY: pt.y });
      const w = Math.abs(pt.x - drag.startX);
      const h = Math.abs(pt.y - drag.startY);
      setHudBadge({ clientX: e.clientX, clientY: e.clientY, label: `Artboard: ${Math.round(w)} × ${Math.round(h)}` });
      return;
    }

    if (drag.type === 'artboardResize') {
      const dx = pt.x - drag.startX;
      const dy = pt.y - drag.startY;
      let nx = drag.startAb.x;
      let ny = drag.startAb.y;
      let nw = drag.startAb.width;
      let nh = drag.startAb.height;
      if (drag.handle.includes('e')) nw = Math.max(120, round2(drag.startAb.width + dx));
      if (drag.handle.includes('s')) nh = Math.max(120, round2(drag.startAb.height + dy));
      if (drag.handle.includes('w')) {
        const right = drag.startAb.x + drag.startAb.width;
        nx = Math.min(right - 120, round2(drag.startAb.x + dx));
        nw = round2(right - nx);
      }
      if (drag.handle.includes('n')) {
        const bottom = drag.startAb.y + drag.startAb.height;
        ny = Math.min(bottom - 120, round2(drag.startAb.y + dy));
        nh = round2(bottom - ny);
      }
      const nextAbs = artboards.map((ab) =>
        ab.id === drag.artboardId ? { ...ab, x: nx, y: ny, width: nw, height: nh } : ab
      );
      onUpdateArtboards(nextAbs, drag.artboardId);
      setHudBadge({ clientX: e.clientX, clientY: e.clientY, label: `W: ${Math.round(nw)} · H: ${Math.round(nh)}` });
      return;
    }

    if (drag.type === 'gradientBar') {
      const dx = pt.x - drag.startX;
      const dy = pt.y - drag.startY;
      setDrag({ ...drag, currX: pt.x, currY: pt.y });
      if (Math.hypot(dx, dy) > 4) {
        const angle = Math.round(((Math.atan2(dy, dx) * 180) / Math.PI + 90 + 360) % 360);
        const next = drag.initialObjects.map((o) => {
          if (o.id !== drag.objectId) return o;
          const baseGrad = o.gradient ?? {
            type: 'linear' as const,
            angle,
            stops: [
              { offset: 0, color: o.fill ?? '#2F80ED' },
              { offset: 100, color: '#F97316' },
            ],
          };
          return { ...o, gradient: { ...baseGrad, angle } };
        });
        onPreviewObjects(next);
        setHudBadge({ clientX: e.clientX, clientY: e.clientY, label: `Gradien: ${angle}°` });
      }
      return;
    }

    if (drag.type === 'cornerRadius') {
      const maxR = Math.min(drag.rectW, drag.rectH) / 2;
      let dist = 0;
      if (drag.corner === 'nw') {
        dist = Math.min(pt.x - drag.rectX, pt.y - drag.rectY);
      } else if (drag.corner === 'ne') {
        dist = Math.min(drag.rectX + drag.rectW - pt.x, pt.y - drag.rectY);
      } else if (drag.corner === 'se') {
        dist = Math.min(drag.rectX + drag.rectW - pt.x, drag.rectY + drag.rectH - pt.y);
      } else {
        dist = Math.min(pt.x - drag.rectX, drag.rectY + drag.rectH - pt.y);
      }
      const nextRx = Math.round(Math.max(0, Math.min(maxR, dist)));
      onPreviewObjects(
        drag.initialObjects.map((o) =>
          o.id === drag.objectId && o.type === 'rect' ? { ...o, rx: nextRx } : o
        )
      );
      setHudBadge({ clientX: e.clientX, clientY: e.clientY, label: `R: ${nextRx} px` });
      return;
    }

    if (drag.type === 'marquee') {
      setDrag({ ...drag, currX: pt.x, currY: pt.y });
      return;
    }

    if (drag.type === 'measure') {
      let cx = pt.x;
      let cy = pt.y;
      if (snapToPoint) {
        const snapV = findNearestVertex(pt);
        if (snapV) {
          cx = snapV.x;
          cy = snapV.y;
          setPointSnapTarget(snapV);
        } else {
          setPointSnapTarget(null);
        }
      }
      if (e.shiftKey) {
        const dx = cx - drag.startX;
        const dy = cy - drag.startY;
        const dist = Math.hypot(dx, dy);
        const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
        cx = round2(drag.startX + Math.cos(angle) * dist);
        cy = round2(drag.startY + Math.sin(angle) * dist);
      }
      const dx = cx - drag.startX;
      const dy = cy - drag.startY;
      const distPx = Math.hypot(dx, dy);
      const deg = round2(((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360);
      const unitLbl = UNIT_LABELS[printSettings.unit];
      setDrag({ ...drag, currX: cx, currY: cy });
      setLastMeasure({ p1: { x: drag.startX, y: drag.startY }, p2: { x: cx, y: cy } });
      setHudBadge({
        clientX: e.clientX,
        clientY: e.clientY,
        label: `D: ${formatUnitValue(distPx, printSettings.unit)} ${unitLbl} · ΔX: ${formatUnitValue(Math.abs(dx), printSettings.unit)} · ΔY: ${formatUnitValue(Math.abs(dy), printSettings.unit)} · ${deg}°`,
      });
      return;
    }

    if (drag.type === 'areaType') {
      setDrag({ ...drag, currX: pt.x, currY: pt.y });
      const w = Math.max(120, Math.abs(pt.x - drag.startX));
      const h = Math.max(60, Math.abs(pt.y - drag.startY));
      setHudBadge({
        clientX: e.clientX,
        clientY: e.clientY,
        label: `Area Teks: ${Math.round(w)} × ${Math.round(h)}`,
      });
      return;
    }

    if (drag.type === 'draw') {
      let cx = pt.x;
      let cy = pt.y;
      if (e.shiftKey) {
        if (drag.tool === 'line') {
          const dx = pt.x - drag.startX;
          const dy = pt.y - drag.startY;
          const dist = Math.hypot(dx, dy);
          const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
          cx = round2(drag.startX + Math.cos(angle) * dist);
          cy = round2(drag.startY + Math.sin(angle) * dist);
        } else {
          const dx = pt.x - drag.startX;
          const dy = pt.y - drag.startY;
          const size = Math.max(Math.abs(dx), Math.abs(dy));
          cx = drag.startX + (dx >= 0 ? size : -size);
          cy = drag.startY + (dy >= 0 ? size : -size);
        }
      }
      setDrag({ ...drag, currX: cx, currY: cy, shiftKey: e.shiftKey, altKey: e.altKey });
      const dispW = e.altKey && drag.tool !== 'line' ? Math.abs(cx - drag.startX) * 2 : Math.abs(cx - drag.startX);
      const dispH = e.altKey && drag.tool !== 'line' ? Math.abs(cy - drag.startY) * 2 : Math.abs(cy - drag.startY);
      setHudBadge({ clientX: e.clientX, clientY: e.clientY, label: `W: ${Math.round(dispW)} · H: ${Math.round(dispH)}` });
      return;
    }

    if (drag.type === 'move') {
      const rawPt = toArtboardCoords(e.clientX, e.clientY, false);
      let dx = rawPt.x - drag.startX;
      let dy = rawPt.y - drag.startY;
      let snappedVertex: { x: number; y: number } | null = null;

      if (snapToGrid) {
        dx = snapVal(dx, GRID_SIZE, true);
        dy = snapVal(dy, GRID_SIZE, true);
        setActiveGuides([]);
      } else {
        const movedSel = drag.initialObjects
          .filter((o) => selectedIds.includes(o.id))
          .map((o) => translateObject(o, dx, dy));
        const movingBox = getMultiBounds(movedSel);
        if (movingBox && snapToPoint) {
          const threshold = 9 / zoom;
          const movingAnchors = [
            { x: movingBox.x, y: movingBox.y },
            { x: movingBox.x + movingBox.width, y: movingBox.y },
            { x: movingBox.x, y: movingBox.y + movingBox.height },
            { x: movingBox.x + movingBox.width, y: movingBox.y + movingBox.height },
            { x: movingBox.x + movingBox.width / 2, y: movingBox.y + movingBox.height / 2 },
          ];
          const targetPts: Array<{ x: number; y: number }> = [];
          const others = culledVisibleObjects.filter((o) => !selectedIds.includes(o.id)).slice(0, 120);
          for (const o of others) {
            if (o.type === 'path') {
              for (const p of o.points) targetPts.push({ x: p.x, y: p.y });
            } else if (o.type === 'polygon') {
              const verts = getPolygonVertices(o.cx, o.cy, o.radius, o.sides, o.isStar, o.innerRadius);
              for (const v of verts) targetPts.push(v);
              targetPts.push({ x: o.cx, y: o.cy });
            } else {
              const ob = getObjectBounds(o);
              targetPts.push(
                { x: ob.x, y: ob.y },
                { x: ob.x + ob.width, y: ob.y },
                { x: ob.x, y: ob.y + ob.height },
                { x: ob.x + ob.width, y: ob.y + ob.height },
                { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 }
              );
            }
          }
          let bestDist = threshold;
          let bestDx = 0;
          let bestDy = 0;
          for (const mp of movingAnchors) {
            for (const tp of targetPts) {
              const dist = Math.hypot(tp.x - mp.x, tp.y - mp.y);
              if (dist < bestDist) {
                bestDist = dist;
                bestDx = tp.x - mp.x;
                bestDy = tp.y - mp.y;
                snappedVertex = tp;
              }
            }
          }
          if (snappedVertex) {
            dx += bestDx;
            dy += bestDy;
          }
        }

        if (!snappedVertex && smartGuidesEnabled && movingBox) {
          let others = drag.initialObjects.filter((o) => !selectedIds.includes(o.id));
          if (others.length > 80) {
            const pad = 420 / Math.max(0.2, zoom);
            const nearbyIds = new Set(
              spatialIndex
                .queryRect({
                  x: movingBox.x - pad,
                  y: movingBox.y - pad,
                  width: movingBox.width + pad * 2,
                  height: movingBox.height + pad * 2,
                })
                .map((e) => e.id)
            );
            others = others.filter((o) => nearbyIds.has(o.id));
          }
          const activeAb = artboards.find((a) => a.id === activeArtboardId) ?? artboard;
          const snap = computeSmartGuides(
            movingBox,
            others,
            activeAb,
            6 / zoom,
            showGuides ? guides : []
          );
          dx += snap.dx;
          dy += snap.dy;
          setActiveGuides(snap.guides);
        } else {
          setActiveGuides([]);
        }

        if (!snappedVertex && snapToPixel && movingBox) {
          dx = Math.round(movingBox.x + dx) - movingBox.x;
          dy = Math.round(movingBox.y + dy) - movingBox.y;
        }
      }
      setPointSnapTarget(snappedVertex);

      const next = drag.initialObjects.map((o) =>
        selectedIds.includes(o.id) && !isObjectLocked(o) ? translateObject(o, dx, dy) : o
      );
      setHudBadge({ clientX: e.clientX, clientY: e.clientY, label: `ΔX: ${Math.round(dx)} · ΔY: ${Math.round(dy)}` });
      onPreviewObjects(next);
      return;
    }

    if (drag.type === 'resize') {
      const b = drag.startBox;
      const rot = drag.boxRotation ?? 0;
      const oldCx = b.x + b.width / 2;
      const oldCy = b.y + b.height / 2;
      let effPt = pt;
      if (rot) {
        const rad = (-rot * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const dx = pt.x - oldCx;
        const dy = pt.y - oldCy;
        effPt = {
          x: oldCx + dx * cos - dy * sin,
          y: oldCy + dx * sin + dy * cos,
        };
      }

      let nx = b.x;
      let ny = b.y;
      let nw = b.width;
      let nh = b.height;

      if (drag.handle.includes('e')) nw = Math.max(4, effPt.x - b.x);
      if (drag.handle.includes('s')) nh = Math.max(4, effPt.y - b.y);
      if (drag.handle.includes('w')) {
        const right = b.x + b.width;
        nx = Math.min(right - 4, effPt.x);
        nw = right - nx;
      }
      if (drag.handle.includes('n')) {
        const bottom = b.y + b.height;
        ny = Math.min(bottom - 4, effPt.y);
        nh = bottom - ny;
      }

      if (e.shiftKey && drag.handle.length === 2 && b.height > 0) {
        const aspect = b.width / b.height;
        const propH = Math.max(4, nw / aspect);
        if (drag.handle.includes('n')) {
          ny = b.y + b.height - propH;
        }
        nh = propH;
      }

      let finalBoxX = nx;
      let finalBoxY = ny;
      if (rot) {
        const dLocalCx = nx + nw / 2 - oldCx;
        const dLocalCy = ny + nh / 2 - oldCy;
        const rad = (rot * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const newWorldCx = oldCx + dLocalCx * cos - dLocalCy * sin;
        const newWorldCy = oldCy + dLocalCx * sin + dLocalCy * cos;
        finalBoxX = newWorldCx - nw / 2;
        finalBoxY = newWorldCy - nh / 2;
      }

      const sx = b.width > 0 ? nw / b.width : 1;
      const sy = b.height > 0 ? nh / b.height : 1;

      const next = drag.initialObjects.map((o) => {
        if (!selectedIds.includes(o.id) || isObjectLocked(o)) return o;
        const ob = getObjectBounds(o);
        return scaleObjectToBounds(o, {
          x: finalBoxX + (ob.x - b.x) * sx,
          y: finalBoxY + (ob.y - b.y) * sy,
          width: Math.max(2, ob.width * sx),
          height: Math.max(2, ob.height * sy),
        });
      });
      setHudBadge({ clientX: e.clientX, clientY: e.clientY, label: `W: ${Math.round(nw)} · H: ${Math.round(nh)}` });
      onPreviewObjects(next);
      return;
    }

    if (drag.type === 'rotateToolPending') {
      const movedPx = Math.hypot(e.clientX - drag.startClientX, e.clientY - drag.startClientY);
      if (movedPx < 4) return;
      const startAngle = (Math.atan2(drag.startPt.y - drag.pivot.y, drag.startPt.x - drag.pivot.x) * 180) / Math.PI;
      let baseObjects = drag.initialObjects;
      let clonedIds: string[] | undefined;
      if (drag.altKey) {
        const clones: VectorObject[] = [];
        const newIds: string[] = [];
        for (const o of drag.initialObjects) {
          if (selectedIds.includes(o.id) && !isObjectLocked(o)) {
            const cid = uid('rotdup');
            newIds.push(cid);
            clones.push({ ...o, id: cid, name: `${o.name} Salinan`, groupId: null });
          }
        }
        if (newIds.length > 0) {
          baseObjects = [...drag.initialObjects, ...clones];
          clonedIds = newIds;
        }
      }
      const singleInitRot =
        selectedObjects.length === 1 ? selectedObjects[0].rotation ?? 0 : null;
      rotateLastDeltaRef.current = 0;
      setDrag({
        type: 'rotate',
        cx: drag.pivot.x,
        cy: drag.pivot.y,
        startAngle,
        startPt: drag.startPt,
        initialObjects: drag.initialObjects,
        baseObjects,
        clonedIds,
        altCopy: Boolean(clonedIds && clonedIds.length > 0),
        singleInitialRotation: singleInitRot,
      });
      return;
    }

    if (drag.type === 'rotate') {
      const angle = (Math.atan2(pt.y - drag.cy, pt.x - drag.cx) * 180) / Math.PI;
      let delta = angle - drag.startAngle;
      while (delta > 180) delta -= 360;
      while (delta < -180) delta += 360;
      if (e.shiftKey) {
        if (drag.singleInitialRotation !== null && drag.singleInitialRotation !== undefined) {
          const snappedTotal = Math.round((drag.singleInitialRotation + delta) / 45) * 45;
          delta = snappedTotal - drag.singleInitialRotation;
        } else {
          delta = Math.round(delta / 45) * 45;
        }
      }
      delta = round2(delta);
      rotateLastDeltaRef.current = delta;
      const targetIds = drag.clonedIds && drag.clonedIds.length > 0 ? drag.clonedIds : selectedIds;
      const sourceObjs = drag.baseObjects ?? drag.initialObjects;
      const next = rotateObjectsAroundPivot(
        sourceObjs,
        targetIds,
        delta,
        { x: drag.cx, y: drag.cy },
        isObjectLocked
      );
      setRotateGuide({
        cx: drag.cx,
        cy: drag.cy,
        startPt: drag.startPt,
        currPt: pt,
        delta,
        snapped: e.shiftKey,
        altCopy: Boolean(drag.altCopy),
      });
      const displayDeg =
        drag.singleInitialRotation !== null && drag.singleInitialRotation !== undefined
          ? round2((((drag.singleInitialRotation + delta) % 360) + 360) % 360)
          : round2(delta);
      setHudBadge({
        clientX: e.clientX,
        clientY: e.clientY,
        label: `${displayDeg}°${e.shiftKey ? ' · Snap 45°' : ''}${drag.altCopy ? ' · Salin' : ''}`,
      });
      onPreviewObjects(next);
      return;
    }

    if (drag.type === 'anchor') {
      const next = drag.initialObjects.map((o) => {
        if (o.id !== drag.objectId || o.type !== 'path') return o;
        if (drag.kind === 'point') {
          const dx = pt.x - drag.startPt.x;
          const dy = pt.y - drag.startPt.y;
          const multiForObj = selectedAnchors
            .filter((a) => a.objectId === drag.objectId)
            .map((a) => a.pointIdx);
          const targetIndices = multiForObj.includes(drag.pointIdx)
            ? multiForObj
            : [drag.pointIdx];
          return translateSelectedAnchors(o, targetIndices, dx, dy);
        }
        const pts = o.points.map((p, idx) => {
          if (idx !== drag.pointIdx) return p;
          const dx = pt.x - p.x;
          const dy = pt.y - p.y;
          const breakSym = e.altKey;
          const keepSym = p.smooth && !breakSym;
          if (drag.kind === 'in') {
            return {
              ...p,
              smooth: breakSym ? false : p.smooth,
              handleIn: { dx, dy },
              handleOut: keepSym ? { dx: -dx, dy: -dy } : p.handleOut,
            };
          }
          return {
            ...p,
            smooth: breakSym ? false : p.smooth,
            handleOut: { dx, dy },
            handleIn: keepSym ? { dx: -dx, dy: -dy } : p.handleIn,
          };
        });
        return { ...o, points: pts };
      });
      onPreviewObjects(next);
      return;
    }

    if (drag.type === 'freeQuad') {
      const dx = pt.x - drag.startPt.x;
      const dy = pt.y - drag.startPt.y;
      const nextQuad: QuadCorners = [
        { ...drag.startQuad[0] },
        { ...drag.startQuad[1] },
        { ...drag.startQuad[2] },
        { ...drag.startQuad[3] },
      ];
      const effectiveMode: FreeTransformMode = e.altKey ? 'distort' : freeTransformMode;

      if (drag.edge) {
        if (drag.edge === 'n') {
          nextQuad[0].x = round2(drag.startQuad[0].x + dx);
          nextQuad[1].x = round2(drag.startQuad[1].x + dx);
          if (effectiveMode !== 'shear') {
            nextQuad[0].y = round2(drag.startQuad[0].y + dy);
            nextQuad[1].y = round2(drag.startQuad[1].y + dy);
          }
        } else if (drag.edge === 's') {
          nextQuad[2].x = round2(drag.startQuad[2].x + dx);
          nextQuad[3].x = round2(drag.startQuad[3].x + dx);
          if (effectiveMode !== 'shear') {
            nextQuad[2].y = round2(drag.startQuad[2].y + dy);
            nextQuad[3].y = round2(drag.startQuad[3].y + dy);
          }
        } else if (drag.edge === 'w') {
          nextQuad[0].y = round2(drag.startQuad[0].y + dy);
          nextQuad[3].y = round2(drag.startQuad[3].y + dy);
          if (effectiveMode !== 'shear') {
            nextQuad[0].x = round2(drag.startQuad[0].x + dx);
            nextQuad[3].x = round2(drag.startQuad[3].x + dx);
          }
        } else if (drag.edge === 'e') {
          nextQuad[1].y = round2(drag.startQuad[1].y + dy);
          nextQuad[2].y = round2(drag.startQuad[2].y + dy);
          if (effectiveMode !== 'shear') {
            nextQuad[1].x = round2(drag.startQuad[1].x + dx);
            nextQuad[2].x = round2(drag.startQuad[2].x + dx);
          }
        }
      } else if (drag.cornerIdx !== -1) {
        const ci = drag.cornerIdx as 0 | 1 | 2 | 3;
        if (effectiveMode === 'perspective') {
          const oppH = ([1, 0, 3, 2] as const)[ci];
          const oppV = ([3, 2, 1, 0] as const)[ci];
          if (Math.abs(dx) >= Math.abs(dy)) {
            nextQuad[ci].x = round2(drag.startQuad[ci].x + dx);
            nextQuad[oppH].x = round2(drag.startQuad[oppH].x - dx);
          } else {
            nextQuad[ci].y = round2(drag.startQuad[ci].y + dy);
            nextQuad[oppV].y = round2(drag.startQuad[oppV].y - dy);
          }
        } else if (effectiveMode === 'shear') {
          const pairH = ([1, 0, 3, 2] as const)[ci];
          const pairV = ([3, 2, 1, 0] as const)[ci];
          if (Math.abs(dx) >= Math.abs(dy)) {
            nextQuad[ci].x = round2(drag.startQuad[ci].x + dx);
            nextQuad[pairH].x = round2(drag.startQuad[pairH].x + dx);
          } else {
            nextQuad[ci].y = round2(drag.startQuad[ci].y + dy);
            nextQuad[pairV].y = round2(drag.startQuad[pairV].y + dy);
          }
        } else if (effectiveMode === 'free') {
          const anchorIdx = ([2, 3, 0, 1] as const)[ci];
          const anchor = drag.startQuad[anchorIdx];
          const oldW = Math.max(4, drag.startQuad[ci].x - anchor.x);
          const oldH = Math.max(4, drag.startQuad[ci].y - anchor.y);
          const newW = pt.x - anchor.x;
          const newH = pt.y - anchor.y;
          const sx = newW / oldW;
          const sy = newH / oldH;
          for (let i = 0; i < 4; i++) {
            nextQuad[i] = {
              x: round2(anchor.x + (drag.startQuad[i].x - anchor.x) * sx),
              y: round2(anchor.y + (drag.startQuad[i].y - anchor.y) * sy),
            };
          }
        } else {
          nextQuad[ci] = { x: round2(pt.x), y: round2(pt.y) };
        }
      }

      setLiveFreeQuad({
        srcBox: drag.srcBox,
        quad: nextQuad,
        initialObjects: drag.initialObjects,
      });
      const next = drag.initialObjects.map((o) =>
        selectedIds.includes(o.id) && o.type !== 'text' && !isObjectLocked(o)
          ? applyQuadTransform(o, drag.srcBox, nextQuad)
          : o
      );
      onPreviewObjects(next);
      setHudBadge({
        clientX: e.clientX,
        clientY: e.clientY,
        label: `Free Transform (${effectiveMode.toUpperCase()})`,
      });
      return;
    }

    if (drag.type === 'liquify') {
      const dx = pt.x - drag.lastPt.x;
      const dy = pt.y - drag.lastPt.y;
      if (Math.hypot(dx, dy) < 2 && liquifyMode === 'warp') return;
      const targetIds =
        selectedIds.length > 0
          ? selectedIds
          : visibleObjects
              .filter(
                (o) => o.type !== 'text' && o.type !== 'image' && o.type !== 'symbol' && !isObjectLocked(o)
              )
              .map((o) => o.id);
      const next = applyLiquifyBrushStep(
        drag.workingObjects,
        targetIds,
        pt,
        { x: dx, y: dy },
        liquifyRadius,
        liquifyIntensity,
        liquifyMode,
        e.altKey || drag.altKey
      );
      if (next !== drag.workingObjects) {
        onPreviewObjects(next);
      }
      setDrag({ ...drag, lastPt: pt, workingObjects: next });
      return;
    }

    if (drag.type === 'meshNode') {
      const next = drag.initialObjects.map((o) =>
        o.id === drag.objectId ? updateMeshNode(o, drag.nodeId, { x: pt.x, y: pt.y }) : o
      );
      onPreviewObjects(next);
      setHudBadge({
        clientX: e.clientX,
        clientY: e.clientY,
        label: `Simpul Mesh: ${Math.round(pt.x)}, ${Math.round(pt.y)}`,
      });
      return;
    }

    if (drag.type === 'envelopeNode') {
      const next = drag.initialObjects.map((o) => {
        if (o.id !== drag.objectId || !o.envelope) return o;
        const nextPts = o.envelope.controlPoints.map((cp, idx) =>
          idx === drag.pointIdx ? { x: round2(pt.x), y: round2(pt.y) } : cp
        );
        return applyEnvelopeToObject(o, {
          ...o.envelope,
          mode: 'mesh',
          controlPoints: nextPts,
        });
      });
      onPreviewObjects(next);
      setHudBadge({
        clientX: e.clientX,
        clientY: e.clientY,
        label: `Envelope Grid: ${Math.round(pt.x)}, ${Math.round(pt.y)}`,
      });
      return;
    }
  };

  const handleMouseUp = () => {
    setActiveGuides([]);
    setHudBadge(null);
    if (drag.type === 'none') return;

    if (drag.type === 'symbolSpray') {
      onCommitObjects(drag.workingObjects, drag.createdIds);
      onNotify?.(`${drag.createdIds.length} instance simbol disemprotkan ke kanvas.`);
      setDrag({ type: 'none' });
      return;
    }

    if (drag.type === 'pencil') {
      if (drag.points.length >= 2) {
        const smoothPts = simplifyAndSmoothPoints(drag.points, 3.5);
        const newPath: VectorPath = {
          id: uid('pencil'),
          type: 'path',
          name: `Kurva Pensil ${objects.length + 1}`,
          points: smoothPts,
          closed: false,
          fill: null,
          stroke: activeStroke ?? activeFill ?? '#111827',
          strokeWidth: Math.max(2, activeStrokeWidth),
          strokeCap: 'round',
          strokeJoin: 'round',
          opacity: 1,
          rotation: 0,
          visible: true,
          locked: false,
          layerId: activeLayerId,
        };
        onCommitObjects([...objects, newPath], [newPath.id]);
      }
      setDrag({ type: 'none' });
      return;
    }

    if (drag.type === 'brush') {
      if (drag.points.length >= 2) {
        const smoothPts = simplifyAndSmoothPoints(drag.points, 3.5);
        const meta = createBrushStrokeMeta(activeBrushPreset);
        const newPath: VectorPath = {
          id: uid('brush'),
          type: 'path',
          name: `${activeBrushPreset.name} ${objects.length + 1}`,
          points: smoothPts,
          closed: false,
          fill: null,
          stroke: activeStroke ?? activeFill ?? '#111827',
          strokeWidth: Math.max(2, activeBrushPreset.size),
          strokeCap: 'round',
          strokeJoin: 'round',
          brushMeta: meta,
          opacity: 1,
          rotation: 0,
          visible: true,
          locked: false,
          layerId: activeLayerId,
        };
        onCommitObjects([...objects, newPath], [newPath.id]);
      }
      setDrag({ type: 'none' });
      return;
    }

    if (drag.type === 'blobBrush') {
      if (drag.points.length >= 2) {
        const smoothPts = simplifyAndSmoothPoints(drag.points, 3.2);
        const blobFill = activeFill ?? activeStroke ?? '#2F80ED';
        const brushW = Math.max(6, activeBrushPreset.size || activeStrokeWidth || 12);
        const seedPath: VectorPath = {
          id: uid('blob_seed'),
          type: 'path',
          name: `Blob ${objects.length + 1}`,
          points: smoothPts,
          closed: false,
          fill: null,
          stroke: blobFill,
          strokeWidth: brushW,
          strokeCap: 'round',
          strokeJoin: 'round',
          widthProfile: [
            { id: 'w0', t: 0, widthLeft: brushW / 2, widthRight: brushW / 2 },
            { id: 'w1', t: 1, widthLeft: brushW / 2, widthRight: brushW / 2 },
          ],
          opacity: 1,
          rotation: 0,
          visible: true,
          locked: false,
          layerId: activeLayerId,
        };
        const outline = buildVariableWidthOutline(seedPath);
        if (outline && outline.points.length >= 3) {
          const blobShape: VectorPath = {
            id: uid('blob'),
            type: 'path',
            name: `Blob Brush ${objects.length + 1}`,
            points: outline.points,
            holes: outline.holes,
            closed: true,
            fill: blobFill,
            stroke: null,
            strokeWidth: 0,
            opacity: 1,
            rotation: 0,
            visible: true,
            locked: false,
            layerId: activeLayerId,
          };
          const blobBox = getObjectBounds(blobShape);
          const matchingIds = objects
            .filter((o) => {
              if (o.layerId !== activeLayerId || !o.visible || o.locked) return false;
              if (o.type === 'text' || o.type === 'image' || o.type === 'symbol') return false;
              if ((o.fill ?? '').toLowerCase() !== blobFill.toLowerCase()) return false;
              const b = getObjectBounds(o);
              return (
                b.x <= blobBox.x + blobBox.width + 2 &&
                b.x + b.width >= blobBox.x - 2 &&
                b.y <= blobBox.y + blobBox.height + 2 &&
                b.y + b.height >= blobBox.y - 2
              );
            })
            .map((o) => o.id);

          const withNew = [...objects, blobShape];
          if (matchingIds.length > 0) {
            const merged = applyPathfinder(withNew, [...matchingIds, blobShape.id], 'unite');
            if (merged.objects !== withNew && merged.newSelectedIds.length > 0) {
              onCommitObjects(merged.objects, merged.newSelectedIds);
              setDrag({ type: 'none' });
              return;
            }
          }
          onCommitObjects(withNew, [blobShape.id]);
        }
      }
      setDrag({ type: 'none' });
      return;
    }

    if (drag.type === 'knife') {
      if (drag.points.length >= 2) {
        const targetIds = selectedIds.length > 0 ? selectedIds : undefined;
        let res = knifeSliceObjects(objects, drag.points, targetIds);
        if (res.objects === objects && targetIds) {
          res = knifeSliceObjects(objects, drag.points, undefined);
        }
        if (res.objects !== objects) {
          onCommitObjects(res.objects, res.newSelectedIds.length > 0 ? res.newSelectedIds : undefined);
          onNotify?.('Objek berhasil dipotong dengan Knife Tool.');
        }
      }
      setDrag({ type: 'none' });
      return;
    }

    if (drag.type === 'eraser') {
      if (drag.points.length >= 1) {
        const targetIds = selectedIds.length > 0 ? selectedIds : undefined;
        let res = eraseWithBrushStroke(objects, drag.points, eraserSize, eraserShape, targetIds);
        if (res.objects === objects && targetIds) {
          res = eraseWithBrushStroke(objects, drag.points, eraserSize, eraserShape, undefined);
        }
        if (res.objects !== objects) {
          onCommitObjects(res.objects, res.newSelectedIds.length > 0 ? res.newSelectedIds : undefined);
        }
      }
      setDrag({ type: 'none' });
      return;
    }

    if (drag.type === 'shapeBuilder') {
      if (drag.pickedIds.length > 0) {
        const res = applyShapeBuilderAction(
          objects,
          selectedIds,
          shapeBuilderRegions,
          drag.pickedIds,
          drag.altKey ? 'erase' : 'merge'
        );
        if (res.objects !== objects) {
          onCommitObjects(res.objects, res.newSelectedIds);
        }
      }
      setDrag({ type: 'none' });
      return;
    }

    if (drag.type === 'lasso') {
      if (drag.points.length >= 3) {
        const pool = isolatedGroupId
          ? getObjectsInGroupTree(visibleObjects, groups, isolatedGroupId)
          : visibleObjects;
        const hits = findObjectsIntersectingPolygon(pool, drag.points, layers);
        onSelectIds(hits);
      }
      setDrag({ type: 'none' });
      return;
    }

    if (drag.type === 'marquee') {
      const x1 = Math.min(drag.startX, drag.currX);
      const y1 = Math.min(drag.startY, drag.currY);
      const x2 = Math.max(drag.startX, drag.currX);
      const y2 = Math.max(drag.startY, drag.currY);
      if (x2 - x1 > 4 || y2 - y1 > 4) {
        // Multi-anchor marquee selection when Direct Selection (A) has a path selected
        if (activeTool === 'direct' && singleSelected && singleSelected.type === 'path') {
          const matchedAnchors = singleSelected.points
            .map((p, idx) => ({ p, idx }))
            .filter(({ p }) => p.x >= x1 && p.x <= x2 && p.y >= y1 && p.y <= y2)
            .map(({ idx }) => ({ objectId: singleSelected.id, pointIdx: idx }));
          if (matchedAnchors.length > 0) {
            onSelectAnchors?.(matchedAnchors);
            onSelectAnchor(matchedAnchors[0]);
            setDrag({ type: 'none' });
            return;
          }
        }
        const queryHits = spatialIndex.queryRect({
          x: x1,
          y: y1,
          width: x2 - x1,
          height: y2 - y1,
        });
        const visibleById = new Map(visibleObjects.map((o) => [o.id, o]));
        const hits = queryHits
          .map((entry) => visibleById.get(entry.id))
          .filter(
            (o): o is VectorObject =>
              Boolean(
                o &&
                  !isObjectLocked(o) &&
                  (!isolatedGroupId || getGroupChainIds(groups, o.groupId).includes(isolatedGroupId))
              )
          )
          .map((o) => o.id);
        onSelectIds(hits);
      }
      setDrag({ type: 'none' });
      return;
    }

    if (drag.type === 'measure') {
      const dist = Math.hypot(drag.currX - drag.startX, drag.currY - drag.startY);
      if (dist >= 2) {
        setLastMeasure({
          p1: { x: drag.startX, y: drag.startY },
          p2: { x: drag.currX, y: drag.currY },
        });
      } else {
        setLastMeasure(null);
      }
      setPointSnapTarget(null);
      setDrag({ type: 'none' });
      return;
    }

    if (drag.type === 'areaType') {
      const x = Math.min(drag.startX, drag.currX);
      const y = Math.min(drag.startY, drag.currY);
      const rawW = Math.abs(drag.currX - drag.startX);
      const rawH = Math.abs(drag.currY - drag.startY);
      const boxWidth = Math.max(180, round2(rawW > 12 ? rawW : 260));
      const boxHeight = Math.max(80, round2(rawH > 12 ? rawH : 120));
      const defaultParagraph = 'Teks paragraf dalam bingkai Area Type membungkus baris secara otomatis.';
      const newAreaId = uid('area');
      const areaObj: VectorObject = {
        id: newAreaId,
        type: 'text',
        typeMode: 'area',
        name: 'Area Teks',
        x,
        y,
        boxWidth,
        boxHeight,
        text: defaultParagraph,
        fontSize: 18,
        fontFamily: 'Plus Jakarta Sans',
        fontWeight: '400',
        lineHeight: 1.35,
        paragraphSpacing: 8,
        firstLineIndent: 0,
        textAlign: 'left',
        fill: activeFill ?? '#111827',
        stroke: null,
        strokeWidth: 0,
        opacity: 1,
        rotation: 0,
        visible: true,
        locked: false,
        layerId: activeLayerId,
      };
      onCommitObjects([...objects, areaObj], [newAreaId]);
      onSwitchTool('select');
      setEditingTextId(newAreaId);
      setEditingTextValue(defaultParagraph);
      setDrag({ type: 'none' });
      return;
    }

    if (drag.type === 'draw') {
      const halfW = Math.abs(drag.currX - drag.startX);
      const halfH = Math.abs(drag.currY - drag.startY);
      const x = drag.altKey ? drag.startX - halfW : Math.min(drag.startX, drag.currX);
      const y = drag.altKey ? drag.startY - halfH : Math.min(drag.startY, drag.currY);
      const w = drag.altKey ? halfW * 2 : halfW;
      const h = drag.altKey ? halfH * 2 : halfH;

      if (w >= 4 || h >= 4) {
        let newObj: VectorObject | null = null;
        if (drag.tool === 'rect' || drag.tool === 'roundedRect') {
          const rw = Math.max(4, w);
          const rh = Math.max(4, h);
          newObj = {
            id: uid('rect'),
            type: 'rect',
            name: `${drag.tool === 'roundedRect' ? 'Rounded Rect' : 'Rectangle'} ${objects.length + 1}`,
            x,
            y,
            width: rw,
            height: rh,
            rx: drag.tool === 'roundedRect' ? Math.min(18, Math.round(Math.min(rw, rh) / 4)) : 0,
            fill: activeFill,
            stroke: activeStroke,
            strokeWidth: activeStrokeWidth,
            opacity: 1,
            rotation: 0,
            visible: true,
            locked: false,
            layerId: activeLayerId,
          };
        } else if (drag.tool === 'ellipse') {
          newObj = {
            id: uid('ell'),
            type: 'ellipse',
            name: `Ellipse ${objects.length + 1}`,
            cx: x + w / 2,
            cy: y + h / 2,
            rx: Math.max(2, w / 2),
            ry: Math.max(2, h / 2),
            fill: activeFill,
            stroke: activeStroke,
            strokeWidth: activeStrokeWidth,
            opacity: 1,
            rotation: 0,
            visible: true,
            locked: false,
            layerId: activeLayerId,
          };
        } else if (drag.tool === 'polygon' || drag.tool === 'star') {
          const isStar = drag.tool === 'star';
          const r = Math.max(8, Math.max(w, h) / 2);
          newObj = {
            id: uid(isStar ? 'star' : 'poly'),
            type: 'polygon',
            name: `${isStar ? 'Star' : 'Polygon'} ${objects.length + 1}`,
            cx: x + w / 2,
            cy: y + h / 2,
            radius: r,
            innerRadius: isStar ? round2(r * 0.45) : undefined,
            sides: isStar ? 5 : 6,
            isStar,
            fill: activeFill,
            stroke: activeStroke,
            strokeWidth: activeStrokeWidth,
            opacity: 1,
            rotation: 0,
            visible: true,
            locked: false,
            layerId: activeLayerId,
          };
        } else if (drag.tool === 'line') {
          newObj = {
            id: uid('line'),
            type: 'path',
            name: `Line ${objects.length + 1}`,
            points: [
              { x: drag.startX, y: drag.startY },
              { x: drag.currX, y: drag.currY },
            ],
            closed: false,
            fill: null,
            stroke: activeStroke ?? activeFill ?? '#111827',
            strokeWidth: Math.max(2, activeStrokeWidth),
            opacity: 1,
            rotation: 0,
            visible: true,
            locked: false,
            layerId: activeLayerId,
          };
        } else if (drag.tool === 'spiral') {
          const radius = Math.hypot(drag.currX - drag.startX, drag.currY - drag.startY);
          newObj = generateSpiralPath(
            drag.startX,
            drag.startY,
            radius,
            3.25,
            activeLayerId,
            activeStroke ?? activeFill ?? '#111827',
            Math.max(2, activeStrokeWidth)
          );
        }

        if (newObj) {
          onCommitObjects([...objects, newObj], [newObj.id]);
        }
      }
      setDrag({ type: 'none' });
      return;
    }

    if (drag.type === 'rulerGuide') {
      if (!drag.guideId) {
        onAddGuide(drag.orientation, round2(drag.pos));
      }
      setDrag({ type: 'none' });
      return;
    }

    if (drag.type === 'artboardDraw') {
      const x = round2(Math.min(drag.startX, drag.currX));
      const y = round2(Math.min(drag.startY, drag.currY));
      const w = round2(Math.abs(drag.currX - drag.startX));
      const h = round2(Math.abs(drag.currY - drag.startY));
      if (w >= 60 && h >= 60) {
        const newAb: ArtboardItem = {
          id: uid('ab'),
          name: `Artboard ${artboards.length + 1}`,
          x,
          y,
          width: w,
          height: h,
          background: '#FFFFFF',
        };
        onUpdateArtboards([...artboards, newAb], newAb.id);
      }
      setDrag({ type: 'none' });
      return;
    }

    if (drag.type === 'liquify') {
      if (JSON.stringify(drag.workingObjects) !== JSON.stringify(objects) || drag.workingObjects !== objects) {
        onCommitObjects(drag.workingObjects);
      }
      setDrag({ type: 'none' });
      return;
    }

    if (drag.type === 'freeQuad') {
      setLiveFreeQuad(null);
      if (JSON.stringify(drag.initialObjects) !== JSON.stringify(objects)) {
        onCommitObjects(objects);
      }
      setDrag({ type: 'none' });
      return;
    }

    if (drag.type === 'rotateToolPending') {
      onChangeRotatePivot?.(drag.startPt);
      if (drag.altKey) {
        onOpenRotateDialog?.(drag.startPt);
      } else {
        onNotify?.(`Titik pivot rotasi ditempatkan di (${round2(drag.startPt.x)}, ${round2(drag.startPt.y)}). Seret untuk memutar atau Alt+Klik untuk dialog sudut.`);
      }
      setDrag({ type: 'none' });
      return;
    }

    if (drag.type === 'rotate') {
      setRotateGuide(null);
      if (drag.altCopy && drag.clonedIds && drag.clonedIds.length > 0) {
        if (onCommitRotateCopy) {
          onCommitRotateCopy(objects, drag.clonedIds, rotateLastDeltaRef.current, {
            x: drag.cx,
            y: drag.cy,
          });
        } else {
          onCommitObjects(objects, drag.clonedIds);
        }
      } else if (JSON.stringify(drag.initialObjects) !== JSON.stringify(objects)) {
        onCommitObjects(objects);
      }
      setDrag({ type: 'none' });
      return;
    }

    if (
      drag.type === 'move' ||
      drag.type === 'resize' ||
      drag.type === 'anchor' ||
      drag.type === 'cornerRadius' ||
      drag.type === 'gradientBar' ||
      drag.type === 'widthEdit' ||
      drag.type === 'meshNode' ||
      drag.type === 'envelopeNode'
    ) {
      if (JSON.stringify(drag.initialObjects) !== JSON.stringify(objects)) {
        onCommitObjects(objects);
      }
      setPointSnapTarget(null);
      setDrag({ type: 'none' });
      return;
    }

    setPointSnapTarget(null);
    setDrag({ type: 'none' });
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      const nextZoom = Math.min(64, Math.max(0.05, +(zoom * factor).toFixed(3)));
      const rect = containerRef.current?.getBoundingClientRect();
      if (rect && zoom > 0) {
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;
        onPanChange({
          x: round2(cx - ((cx - pan.x) * nextZoom) / zoom),
          y: round2(cy - ((cy - pan.y) * nextZoom) / zoom),
        });
      }
      onZoomChange(nextZoom);
    } else {
      onPanChange({
        x: pan.x - e.deltaX,
        y: pan.y - e.deltaY,
      });
    }
  };

  const commitInlineText = () => {
    if (!editingTextId) return;
    const trimmed = editingTextValue.trim() || 'Teks';
    const next = objects.map((o) =>
      o.id === editingTextId && o.type === 'text' ? { ...o, text: trimmed, name: trimmed.slice(0, 24) } : o
    );
    onCommitObjects(next);
    setEditingTextId(null);
  };

  const penCursorState: 'start' | 'draw' | 'close' =
    activeTool === 'pen' &&
    penPoints.length >= 2 &&
    penCursor &&
    Math.hypot(penCursor.x - penPoints[0].x, penCursor.y - penPoints[0].y) <= 10 / Math.max(0.1, zoom)
      ? 'close'
      : penPoints.length > 0
      ? 'draw'
      : 'start';

  const customToolCursor = useMemo(
    () => resolveCanvasToolCursor(activeTool, { spacePressed, penState: penCursorState }),
    [activeTool, spacePressed, penCursorState]
  );

  const cursorClass =
    spacePressed || activeTool === 'hand' || activeTool === 'rotateView'
      ? 'cursor-grab active:cursor-grabbing'
      : activeTool === 'zoom'
      ? 'cursor-zoom-in'
      : activeTool === 'eraser' || activeTool === 'liquify'
      ? 'cursor-none'
      : activeTool === 'text' || activeTool === 'areaType'
      ? 'cursor-text'
      : 'cursor-default';

  const hasEffects = (obj: VectorObject) =>
    Boolean(
      obj.effects?.dropShadow?.enabled ||
        obj.effects?.outerGlow?.enabled ||
        obj.effects?.innerGlow?.enabled ||
        (obj.effects?.blur && obj.effects.blur > 0)
    );

  const threadedLayout = useMemo(() => computeThreadedTextLayout(objects), [objects]);
  const objectById = useMemo(() => new Map(objects.map((o) => [o.id, o])), [objects]);

  const renderMaskGeometry = (obj: VectorObject) => {
    const b = getObjectBounds(obj);
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    const transform = obj.rotation ? `rotate(${obj.rotation} ${cx} ${cy})` : undefined;
    if (obj.type === 'rect') {
      return <rect x={obj.x} y={obj.y} width={obj.width} height={obj.height} rx={obj.rx} transform={transform} />;
    }
    if (obj.type === 'ellipse') {
      return <ellipse cx={obj.cx} cy={obj.cy} rx={obj.rx} ry={obj.ry} transform={transform} />;
    }
    if (obj.type === 'polygon') {
      const pts = getPolygonVertices(obj.cx, obj.cy, obj.radius, obj.sides, obj.isStar, obj.innerRadius);
      return <polygon points={pts.map((p) => `${p.x},${p.y}`).join(' ')} transform={transform} />;
    }
    if (obj.type === 'path') {
      const clipRuleVal = obj.fillRule ?? (obj.holes?.length ? 'evenodd' : undefined);
      return (
        <path
          d={pathToSvgD(obj)}
          clipRule={clipRuleVal}
          transform={transform}
        />
      );
    }
    return null;
  };

  const renderVectorShapePrimitive = (
    target: VectorObject,
    attrs: React.SVGAttributes<SVGElement>,
    key?: string
  ) => {
    if (target.type === 'rect') {
      return (
        <rect
          key={key}
          x={target.x}
          y={target.y}
          width={target.width}
          height={target.height}
          rx={target.rx}
          {...(attrs as React.SVGAttributes<SVGRectElement>)}
        />
      );
    }
    if (target.type === 'ellipse') {
      return (
        <ellipse
          key={key}
          cx={target.cx}
          cy={target.cy}
          rx={target.rx}
          ry={target.ry}
          {...(attrs as React.SVGAttributes<SVGEllipseElement>)}
        />
      );
    }
    if (target.type === 'polygon') {
      const pts = getPolygonVertices(
        target.cx,
        target.cy,
        target.radius,
        target.sides,
        target.isStar,
        target.innerRadius
      );
      return (
        <polygon
          key={key}
          points={pts.map((p) => `${p.x},${p.y}`).join(' ')}
          {...(attrs as React.SVGAttributes<SVGPolygonElement>)}
        />
      );
    }
    if (target.type === 'path') {
      return (
        <path
          key={key}
          d={pathToSvgD(target)}
          fillRule={target.fillRule ?? (target.holes && target.holes.length > 0 ? 'evenodd' : undefined)}
          {...(attrs as React.SVGAttributes<SVGPathElement>)}
        />
      );
    }
    return null;
  };

  const renderObject = (obj: VectorObject, styleIdOverride?: string): React.ReactNode => {
    const styleId = styleIdOverride ?? obj.id;
    const b = getObjectBounds(obj);
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    const transform = obj.rotation ? `rotate(${obj.rotation} ${cx} ${cy})` : undefined;

    const dashArray =
      obj.strokeDash === 'dashed'
        ? `${Math.max(4, obj.strokeWidth * 3)} ${Math.max(3, obj.strokeWidth * 2)}`
        : obj.strokeDash === 'dotted'
        ? `1 ${Math.max(3, obj.strokeWidth * 2)}`
        : undefined;

    const isMaskObj = Boolean(obj.isClipMask);
    const isSelected = selectedIds.includes(obj.id);

    const displayFillHex = obj.fill ? resolveDisplayHex(obj.fill, obj.fillSwatchId) : null;
    const displayStrokeHex = obj.stroke ? resolveDisplayHex(obj.stroke, obj.strokeSwatchId) : null;

    const hasActivePattern = Boolean(obj.patternId && patterns.some((p) => p.id === obj.patternId));
    const fillProp =
      outlineMode || isMaskObj
        ? 'none'
        : hasActivePattern
        ? `url(#pat_${obj.patternId})`
        : obj.gradient
        ? `url(#grad_${styleId})`
        : displayFillHex ?? 'none';

    const strokeProp = outlineMode
      ? '#E2E8F0'
      : isMaskObj
      ? isSelected
        ? '#06B6D4'
        : 'transparent'
      : obj.strokeGradient
      ? `url(#sgrad_${styleId})`
      : displayStrokeHex ?? 'none';
    const strokeWidthProp = outlineMode
      ? 1 / zoom
      : isMaskObj
      ? 1.25 / zoom
      : obj.stroke || obj.strokeGradient
      ? obj.strokeWidth
      : 0;

    const hasOverprint =
      printSettings.overprintPreview && Boolean(obj.overprintFill || obj.overprintStroke);

    const dimmedByIsolation = Boolean(
      isolatedGroupId && !getGroupChainIds(groups, obj.groupId).includes(isolatedGroupId)
    );

    const commonProps = {
      fill: fillProp,
      stroke: strokeProp,
      strokeWidth: strokeWidthProp,
      strokeDasharray: outlineMode ? undefined : isMaskObj ? `${4 / zoom} ${3 / zoom}` : dashArray,
      strokeLinecap: obj.strokeCap ?? 'round',
      strokeLinejoin: obj.strokeJoin ?? 'round',
      opacity: (outlineMode ? 0.95 : obj.opacity) * (dimmedByIsolation ? 0.18 : 1),
      transform,
      filter: !outlineMode && !isMaskObj && hasEffects(obj) ? `url(#fx_${styleId})` : undefined,
      clipPath: !isMaskObj && obj.clipGroupId ? `url(#clip_${obj.clipGroupId})` : undefined,
      onMouseDown: (e: React.MouseEvent) => handleObjectMouseDown(e, obj),
      onContextMenu: (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (!selectedIds.includes(obj.id)) {
          onSelectIds([obj.id]);
        }
        const rect = containerRef.current?.getBoundingClientRect();
        if (rect) {
          setContextMenu({ x: e.clientX - rect.left, y: e.clientY - rect.top });
        }
      },
      onDoubleClick: (e: React.MouseEvent) => {
        e.stopPropagation();
        const nextIsoGroup = resolveSelectableGroupForObject(obj, groups, isolatedGroupId);
        if (nextIsoGroup && obj.type !== 'text') {
          onIsolateGroup?.(nextIsoGroup);
          onSelectIds([obj.id]);
          onNotify?.('Masuk Mode Isolasi Grup — klik ganda ruang kosong atau tekan Esc untuk keluar.');
          return;
        }
        if (obj.type === 'text') {
          setEditingTextId(obj.id);
          setEditingTextValue(obj.text);
        } else if (obj.type === 'image') {
          onSelectIds([obj.id]);
          onOpenImageTraceForSelection?.();
        } else if (obj.type !== 'path' && obj.type !== 'symbol') {
          const converted = convertObjectToPath(obj);
          onCommitObjects(objects.map((o) => (o.id === obj.id ? converted : o)), [obj.id]);
          onSwitchTool('direct');
        }
      },
      style: {
        cursor:
          activeTool === 'select'
            ? TOOL_CURSORS.selectHover
            : activeTool === 'groupSelect'
            ? TOOL_CURSORS.groupSelect
            : undefined,
        pointerEvents: dimmedByIsolation ? ('none' as const) : undefined,
        mixBlendMode:
          !outlineMode && !isMaskObj
            ? hasOverprint
              ? ('multiply' as const)
              : obj.blendMode && obj.blendMode !== 'normal'
              ? obj.blendMode
              : undefined
            : undefined,
      },
    };

    if (!outlineMode && !isMaskObj && obj.effects?.repeater?.enabled && !styleIdOverride) {
      const instances = generateRepeaterInstances(obj, obj.effects.repeater);
      if (instances.length > 0) {
        return (
          <g
            key={obj.id}
            opacity={commonProps.opacity}
            filter={commonProps.filter}
            clipPath={commonProps.clipPath}
            onMouseDown={commonProps.onMouseDown}
            onContextMenu={commonProps.onContextMenu}
            onDoubleClick={commonProps.onDoubleClick}
            style={commonProps.style}
          >
            {instances.map((inst) =>
              renderObject(
                { ...inst, opacity: 1, clipGroupId: null, effects: undefined },
                obj.id
              )
            )}
          </g>
        );
      }
    }

    if (
      !outlineMode &&
      !isMaskObj &&
      obj.type !== 'text' &&
      obj.type !== 'image' &&
      obj.type !== 'symbol' &&
      obj.effects?.extrude3d?.enabled
    ) {
      const extrudeFaces = generate3DExtrudePaths(obj, obj.effects.extrude3d);
      if (extrudeFaces.length > 0) {
        return (
          <g
            key={obj.id}
            opacity={commonProps.opacity}
            transform={commonProps.transform}
            filter={commonProps.filter}
            clipPath={commonProps.clipPath}
            onMouseDown={commonProps.onMouseDown}
            onContextMenu={commonProps.onContextMenu}
            onDoubleClick={commonProps.onDoubleClick}
            style={commonProps.style}
          >
            {extrudeFaces.map((face) => (
              <path
                key={face.id}
                d={pathToSvgD(face)}
                fill={face.fill ? resolveDisplayHex(face.fill, obj.fillSwatchId) : 'none'}
                stroke={face.stroke ? resolveDisplayHex(face.stroke, obj.strokeSwatchId) : 'none'}
                strokeWidth={face.strokeWidth}
                strokeLinejoin="round"
              />
            ))}
          </g>
        );
      }
    }

    if (
      !outlineMode &&
      !isMaskObj &&
      obj.type !== 'text' &&
      obj.type !== 'image' &&
      obj.type !== 'symbol' &&
      obj.brushMeta
    ) {
      const brushShapes = generateBrushShapes(obj);
      if (brushShapes.length > 0) {
        const hasFill = Boolean(obj.fill || obj.gradient || hasActivePattern);
        const convertedFill = hasFill ? convertObjectToPath(obj) : null;
        return (
          <g
            key={obj.id}
            opacity={commonProps.opacity}
            transform={commonProps.transform}
            filter={commonProps.filter}
            clipPath={commonProps.clipPath}
            onMouseDown={commonProps.onMouseDown}
            onContextMenu={commonProps.onContextMenu}
            onDoubleClick={commonProps.onDoubleClick}
            style={commonProps.style}
          >
            {convertedFill && (
              <path
                d={pathToSvgD(convertedFill)}
                fill={fillProp}
                fillRule={convertedFill.fillRule ?? (convertedFill.holes?.length ? 'evenodd' : undefined)}
                stroke="none"
              />
            )}
            {brushShapes.map((bs) => {
              const rawBrushHex = bs.fill ?? obj.stroke ?? '#111827';
              const displayBrushHex = resolveDisplayHex(rawBrushHex, obj.strokeSwatchId) ?? rawBrushHex;
              return (
                <path
                  key={bs.id}
                  d={pathToSvgD(bs)}
                  fill={displayBrushHex}
                  fillRule={bs.holes?.length ? 'evenodd' : undefined}
                  stroke="none"
                />
              );
            })}
          </g>
        );
      }
    }

    if (
      !outlineMode &&
      !isMaskObj &&
      obj.type !== 'text' &&
      obj.type !== 'image' &&
      obj.type !== 'symbol' &&
      obj.widthProfile &&
      obj.widthProfile.length > 0 &&
      obj.stroke &&
      obj.strokeWidth > 0
    ) {
      const varOut = buildVariableWidthOutline(obj);
      if (varOut) {
        const hasFill = Boolean(obj.fill || obj.gradient || hasActivePattern);
        const convertedFill = hasFill ? convertObjectToPath(obj) : null;
        return (
          <g
            key={obj.id}
            opacity={commonProps.opacity}
            transform={commonProps.transform}
            filter={commonProps.filter}
            clipPath={commonProps.clipPath}
            onMouseDown={commonProps.onMouseDown}
            onContextMenu={commonProps.onContextMenu}
            onDoubleClick={commonProps.onDoubleClick}
            style={commonProps.style}
          >
            {convertedFill && (
              <path
                d={pathToSvgD(convertedFill)}
                fill={fillProp}
                fillRule={convertedFill.fillRule ?? (convertedFill.holes?.length ? 'evenodd' : undefined)}
                stroke="none"
              />
            )}
            <path
              d={varOut.svgD}
              fill={displayStrokeHex ?? obj.stroke}
              fillRule={varOut.holes?.length ? 'evenodd' : undefined}
              stroke="none"
            />
          </g>
        );
      }
    }

    if (
      !outlineMode &&
      !isMaskObj &&
      obj.type !== 'text' &&
      obj.type !== 'image' &&
      obj.type !== 'symbol' &&
      obj.gradientMesh
    ) {
      const patches = generateGradientMeshPatches(obj.gradientMesh, 5);
      return (
        <g
          key={obj.id}
          opacity={commonProps.opacity}
          transform={commonProps.transform}
          filter={commonProps.filter}
          clipPath={commonProps.clipPath}
          onMouseDown={commonProps.onMouseDown}
          onContextMenu={commonProps.onContextMenu}
          onDoubleClick={commonProps.onDoubleClick}
          style={commonProps.style}
        >
          <g clipPath={`url(#meshclip_${obj.id})`}>
            {patches.map((patch, pIdx) => {
              const patchDisplayHex = resolveDisplayHex(patch.fill, obj.fillSwatchId) ?? patch.fill;
              return (
                <polygon
                  key={pIdx}
                  points={patch.points.map((pt) => `${pt.x},${pt.y}`).join(' ')}
                  fill={patchDisplayHex}
                  fillOpacity={patch.opacity}
                  stroke={patchDisplayHex}
                  strokeWidth={0.4}
                />
              );
            })}
          </g>
          {obj.stroke && obj.strokeWidth > 0 && (
            <path
              d={pathToSvgD(convertObjectToPath(obj))}
              fill="none"
              stroke={strokeProp}
              strokeWidth={strokeWidthProp}
              strokeDasharray={commonProps.strokeDasharray}
              strokeLinecap={commonProps.strokeLinecap}
              strokeLinejoin={commonProps.strokeLinejoin}
            />
          )}
        </g>
      );
    }

    if (obj.type === 'image') {
      const isMissing = obj.embedMode === 'linked' && obj.linkStatus === 'missing';
      const crop = obj.cropRect;
      const hasCrop =
        Boolean(crop) &&
        (crop!.x > 0.001 || crop!.y > 0.001 || crop!.width < 0.999 || crop!.height < 0.999);
      const cropScaleX = hasCrop ? 1 / Math.max(0.05, crop!.width) : 1;
      const cropScaleY = hasCrop ? 1 / Math.max(0.05, crop!.height) : 1;
      const fullW = obj.width * cropScaleX;
      const fullH = obj.height * cropScaleY;
      const imgX = hasCrop ? obj.x - crop!.x * fullW : obj.x;
      const imgY = hasCrop ? obj.y - crop!.y * fullH : obj.y;

      return (
        <g
          key={obj.id}
          opacity={commonProps.opacity}
          transform={commonProps.transform}
          filter={commonProps.filter}
          clipPath={commonProps.clipPath}
          onMouseDown={commonProps.onMouseDown}
          onContextMenu={commonProps.onContextMenu}
          onDoubleClick={commonProps.onDoubleClick}
          style={commonProps.style}
        >
          {outlineMode ? (
            <g>
              <rect
                x={obj.x}
                y={obj.y}
                width={obj.width}
                height={obj.height}
                fill="none"
                stroke="#E2E8F0"
                strokeWidth={1 / zoom}
              />
              <line
                x1={obj.x}
                y1={obj.y}
                x2={obj.x + obj.width}
                y2={obj.y + obj.height}
                stroke="#64748B"
                strokeWidth={0.8 / zoom}
              />
              <line
                x1={obj.x + obj.width}
                y1={obj.y}
                x2={obj.x}
                y2={obj.y + obj.height}
                stroke="#64748B"
                strokeWidth={0.8 / zoom}
              />
            </g>
          ) : isMissing || !obj.href ? (
            <g>
              <rect
                x={obj.x}
                y={obj.y}
                width={obj.width}
                height={obj.height}
                fill="rgba(239, 68, 68, 0.12)"
                stroke="#EF4444"
                strokeWidth={1.5 / zoom}
                strokeDasharray={`${5 / zoom} ${3 / zoom}`}
              />
              <text
                x={obj.x + obj.width / 2}
                y={obj.y + obj.height / 2}
                textAnchor="middle"
                fontSize={12}
                fontWeight="600"
                fill="#EF4444"
              >
                LINK GAMBAR HILANG
              </text>
            </g>
          ) : (
            <g clipPath={`url(#imgcrop_${obj.id})`}>
              <image
                href={obj.href}
                x={imgX}
                y={imgY}
                width={fullW}
                height={fullH}
                preserveAspectRatio="none"
              />
            </g>
          )}
          {!outlineMode && obj.stroke && obj.strokeWidth > 0 && (
            <rect
              x={obj.x}
              y={obj.y}
              width={obj.width}
              height={obj.height}
              fill="none"
              stroke={strokeProp}
              strokeWidth={strokeWidthProp}
            />
          )}
        </g>
      );
    }

    if (obj.type === 'symbol') {
      const symDef = symbols.find((s) => s.id === obj.symbolId) ?? DEFAULT_SYMBOL_LIBRARY[0];
      const symItems = symDef ? resolveSymbolItemsTransformed(obj, symDef) : [];
      return (
        <g
          key={obj.id}
          opacity={commonProps.opacity}
          transform={commonProps.transform}
          filter={commonProps.filter}
          clipPath={commonProps.clipPath}
          onMouseDown={commonProps.onMouseDown}
          onContextMenu={commonProps.onContextMenu}
          onDoubleClick={commonProps.onDoubleClick}
          style={commonProps.style}
        >
          {symItems.map((it) => {
            const ib = getObjectBounds(it);
            const icx = ib.x + ib.width / 2;
            const icy = ib.y + ib.height / 2;
            const irot = it.rotation ? `rotate(${it.rotation} ${icx} ${icy})` : undefined;
            const iFill = outlineMode ? 'none' : it.fill ? resolveDisplayHex(it.fill, it.fillSwatchId) : 'none';
            const iStroke = outlineMode ? '#E2E8F0' : it.stroke ? resolveDisplayHex(it.stroke, it.strokeSwatchId) : 'none';
            const iSw = outlineMode ? 1 / zoom : it.stroke ? it.strokeWidth : 0;
            if (it.type === 'rect') {
              return (
                <rect
                  key={it.id}
                  x={it.x}
                  y={it.y}
                  width={it.width}
                  height={it.height}
                  rx={it.rx}
                  fill={iFill}
                  stroke={iStroke}
                  strokeWidth={iSw}
                  transform={irot}
                />
              );
            }
            if (it.type === 'ellipse') {
              return (
                <ellipse
                  key={it.id}
                  cx={it.cx}
                  cy={it.cy}
                  rx={it.rx}
                  ry={it.ry}
                  fill={iFill}
                  stroke={iStroke}
                  strokeWidth={iSw}
                  transform={irot}
                />
              );
            }
            if (it.type === 'polygon') {
              const pts = getPolygonVertices(it.cx, it.cy, it.radius, it.sides, it.isStar, it.innerRadius);
              return (
                <polygon
                  key={it.id}
                  points={pts.map((p) => `${p.x},${p.y}`).join(' ')}
                  fill={iFill}
                  stroke={iStroke}
                  strokeWidth={iSw}
                  transform={irot}
                />
              );
            }
            if (it.type === 'path') {
              return (
                <path
                  key={it.id}
                  d={pathToSvgD(it)}
                  fill={iFill}
                  fillRule={it.fillRule ?? (it.holes?.length ? 'evenodd' : undefined)}
                  stroke={iStroke}
                  strokeWidth={iSw}
                  strokeLinecap={it.strokeCap ?? 'round'}
                  strokeLinejoin={it.strokeJoin ?? 'round'}
                  transform={irot}
                />
              );
            }
            if (it.type === 'text') {
              return (
                <text
                  key={it.id}
                  x={it.x}
                  y={it.y}
                  fontFamily={it.fontFamily}
                  fontSize={it.fontSize}
                  fontWeight={it.fontWeight}
                  fill={iFill}
                  transform={irot}
                >
                  {it.text}
                </text>
              );
            }
            return null;
          })}
        </g>
      );
    }

    if (obj.type === 'rect' || obj.type === 'ellipse' || obj.type === 'polygon') {
      // Handled by unified shape + appearance + distortion renderer below unless outline/mask
      if (outlineMode || isMaskObj) {
        return renderVectorShapePrimitive(obj, { ...commonProps }, obj.id);
      }
    }
    if (obj.type === 'text') {
      const lsVal = (obj.letterSpacing ?? 0) + (obj.kerning ?? 0);
      const decVal = getEffectiveTextDecoration(obj);
      const sx = Math.max(0.25, (obj.scaleX ?? 100) / 100);
      const sy = Math.max(0.25, (obj.scaleY ?? 100) / 100);
      const hasScale = Math.abs(sx - 1) > 0.005 || Math.abs(sy - 1) > 0.005;
      const bShift = obj.baselineShift ?? 0;
      const textExtraStyle: React.CSSProperties = {
        ...commonProps.style,
        fontVariantCaps: obj.openTypeCase === 'small-caps' ? 'small-caps' : 'normal',
        fontVariantNumeric: obj.openTypeTabularNums ? 'tabular-nums' : 'normal',
      };
      const scaleTransform = hasScale
        ? `translate(${obj.x}, ${obj.y}) scale(${sx}, ${sy}) translate(${-obj.x}, ${-obj.y})`
        : undefined;
      const combinedTransform = [transform, scaleTransform].filter(Boolean).join(' ') || undefined;

      if (obj.typeMode === 'onPath' && obj.pathPoints && obj.pathPoints.length >= 2) {
        const useGlyphMode = Boolean(obj.pathFlip || (obj.pathAlign && obj.pathAlign !== 'baseline') || Math.abs(bShift) > 0.1 || hasScale);
        const { glyphs } = useGlyphMode ? computePathTextGlyphPlacements(obj) : { glyphs: [] };
        const displayStr = applyOpenTypeCase(obj.text, obj.openTypeCase).replace(/\n/g, ' ');
        const anchor = obj.textAlign === 'center' ? 'middle' : obj.textAlign === 'right' ? 'end' : 'start';
        const showGuidePath = obj.showPathStroke || isSelected || outlineMode;

        return (
          <g
            key={obj.id}
            opacity={commonProps.opacity}
            transform={transform}
            filter={commonProps.filter}
            clipPath={commonProps.clipPath}
            onMouseDown={commonProps.onMouseDown}
            onContextMenu={commonProps.onContextMenu}
            onDoubleClick={commonProps.onDoubleClick}
            style={textExtraStyle}
          >
            {showGuidePath && (
              <path
                d={pointsToSvgPath(obj.pathPoints, Boolean(obj.pathClosed))}
                fill="none"
                stroke={isSelected ? '#38BDF8' : 'rgba(148, 163, 184, 0.5)'}
                strokeWidth={(isSelected ? 1.5 : 1) / zoom}
                strokeDasharray={`${4 / zoom} ${3 / zoom}`}
              />
            )}
            {useGlyphMode ? (
              glyphs.map((gp, gi) => (
                <text
                  key={gi}
                  x={gp.x}
                  y={gp.y}
                  textAnchor="middle"
                  transform={`rotate(${gp.angleDeg} ${gp.x} ${gp.y}) scale(${sx}, ${sy})`}
                  fontFamily={obj.fontFamily}
                  fontSize={round2(obj.fontSize * gp.scaleFactor)}
                  fontWeight={obj.fontWeight}
                  fontStyle={obj.fontStyle ?? 'normal'}
                  textDecoration={decVal}
                  fill={fillProp}
                  stroke={strokeProp}
                  strokeWidth={strokeWidthProp}
                >
                  {gp.char}
                </text>
              ))
            ) : (
              <text
                fontFamily={obj.fontFamily}
                fontSize={obj.fontSize}
                fontWeight={obj.fontWeight}
                fontStyle={obj.fontStyle ?? 'normal'}
                letterSpacing={lsVal}
                textAnchor={anchor}
                textDecoration={decVal}
                fill={fillProp}
                stroke={strokeProp}
                strokeWidth={strokeWidthProp}
              >
                <textPath href={`#textpath_${obj.id}`} startOffset={`${obj.pathStartOffset ?? 0}%`}>
                  {displayStr}
                </textPath>
              </text>
            )}
          </g>
        );
      }

      if (obj.verticalText) {
        const displayStr = applyOpenTypeCase(obj.text, obj.openTypeCase).replace(/\n/g, ' ');
        const stepY = obj.fontSize * (obj.lineHeight ?? 1.2);
        return (
          <text
            key={obj.id}
            x={obj.x}
            y={obj.y - bShift}
            fontFamily={obj.fontFamily}
            fontSize={obj.fontSize}
            fontWeight={obj.fontWeight}
            fontStyle={obj.fontStyle ?? 'normal'}
            letterSpacing={lsVal}
            textDecoration={decVal}
            {...commonProps}
            transform={combinedTransform}
            style={textExtraStyle}
          >
            {Array.from(displayStr).map((ch, idx) => (
              <tspan key={idx} x={obj.x} y={round2(obj.y - bShift + idx * stepY)}>
                {ch}
              </tspan>
            ))}
          </text>
        );
      }

      if (obj.typeMode === 'area') {
        const boxW = Math.max(40, obj.boxWidth ?? 260);
        const boxH = Math.max(30, obj.boxHeight ?? 120);
        const threadSlice = threadedLayout.get(obj.id);
        const { lines } = wrapAreaTextLines(
          threadSlice ? { ...obj, text: threadSlice.displayText } : obj
        );
        const showFrame = isSelected || outlineMode || Boolean(obj.prevThreadId || obj.nextThreadId);
        const anchor = obj.textAlign === 'center' ? 'middle' : obj.textAlign === 'right' ? 'end' : 'start';
        const nextThreadFrame = obj.nextThreadId ? objectById.get(obj.nextThreadId) : undefined;
        const nextFrameCenter =
          nextThreadFrame && nextThreadFrame.type === 'text'
            ? {
                x: nextThreadFrame.x + 8,
                y: nextThreadFrame.y + 16,
              }
            : null;
        return (
          <g
            key={obj.id}
            opacity={commonProps.opacity}
            transform={transform}
            filter={commonProps.filter}
            clipPath={commonProps.clipPath}
            onMouseDown={commonProps.onMouseDown}
            onContextMenu={commonProps.onContextMenu}
            onDoubleClick={commonProps.onDoubleClick}
            style={textExtraStyle}
          >
            <rect
              x={obj.x}
              y={obj.y}
              width={boxW}
              height={boxH}
              fill="transparent"
              stroke={showFrame ? (isSelected ? '#38BDF8' : '#64748B') : 'none'}
              strokeWidth={1 / zoom}
              strokeDasharray={`${4 / zoom} ${3 / zoom}`}
            />
            {nextFrameCenter && (
              <g className="pointer-events-none">
                <line
                  x1={obj.x + boxW - 6}
                  y1={obj.y + boxH - 12}
                  x2={nextFrameCenter.x}
                  y2={nextFrameCenter.y}
                  stroke="#38BDF8"
                  strokeWidth={1.25 / zoom}
                  strokeDasharray={`${4 / zoom} ${2 / zoom}`}
                />
                <circle
                  cx={obj.x + boxW - 6}
                  cy={obj.y + boxH - 12}
                  r={3.2 / zoom}
                  fill="#38BDF8"
                />
              </g>
            )}
            {threadSlice?.hasOverflow && (
              <g className="pointer-events-none">
                <rect
                  x={obj.x + boxW - 12 / zoom}
                  y={obj.y + boxH - 12 / zoom}
                  width={10 / zoom}
                  height={10 / zoom}
                  fill="#EF4444"
                  rx={1.5 / zoom}
                />
                <text
                  x={obj.x + boxW - 7 / zoom}
                  y={obj.y + boxH - 4 / zoom}
                  textAnchor="middle"
                  fontSize={9 / zoom}
                  fontWeight="700"
                  fill="#FFFFFF"
                >
                  +
                </text>
              </g>
            )}
            <text
              fontFamily={obj.fontFamily}
              fontSize={obj.fontSize}
              fontWeight={obj.fontWeight}
              fontStyle={obj.fontStyle ?? 'normal'}
              letterSpacing={lsVal}
              textDecoration={decVal}
              fill={fillProp}
              stroke={strokeProp}
              strokeWidth={strokeWidthProp}
              transform={scaleTransform}
            >
              {lines.map((ln, idx) => {
                const baselineY = round2(obj.y + obj.fontSize * 0.92 + ln.yOffset - bShift);
                if (obj.textAlign === 'justify' && !ln.isParaEnd && ln.text.includes(' ')) {
                  const words = ln.text.split(' ');
                  const wordsW = words.reduce((acc, w) => acc + measureStringAdvance(w, obj), 0);
                  const gap = Math.max(obj.fontSize * 0.25, (boxW - ln.indentX - wordsW) / Math.max(1, words.length - 1));
                  let cxWord = obj.x + ln.indentX;
                  return words.map((word, wIdx) => {
                    const wx = round2(cxWord);
                    cxWord += measureStringAdvance(word, obj) + gap;
                    return (
                      <tspan key={`${idx}_${wIdx}`} x={wx} y={baselineY} textAnchor="start">
                        {word}
                      </tspan>
                    );
                  });
                }
                const lx =
                  obj.textAlign === 'center'
                    ? obj.x + boxW / 2
                    : obj.textAlign === 'right'
                    ? obj.x + boxW
                    : obj.x + ln.indentX;
                return (
                  <tspan key={idx} x={round2(lx)} y={baselineY} textAnchor={anchor}>
                    {ln.text || ' '}
                  </tspan>
                );
              })}
            </text>
          </g>
        );
      }

      const displayStr = applyOpenTypeCase(obj.text, obj.openTypeCase);
      const lines = displayStr.split('\n');
      const lh = obj.fontSize * (obj.lineHeight ?? 1.25);
      const anchor =
        obj.textAlign === 'center' ? 'middle' : obj.textAlign === 'right' ? 'end' : 'start';
      return (
        <text
          key={obj.id}
          x={obj.x}
          y={obj.y - bShift}
          fontFamily={obj.fontFamily}
          fontSize={obj.fontSize}
          fontWeight={obj.fontWeight}
          fontStyle={obj.fontStyle ?? 'normal'}
          letterSpacing={lsVal}
          textAnchor={anchor}
          textDecoration={decVal}
          {...commonProps}
          transform={combinedTransform}
          style={textExtraStyle}
        >
          {lines.length <= 1
            ? displayStr
            : lines.map((ln, idx) => (
                <tspan key={idx} x={obj.x} dy={idx === 0 ? 0 : lh}>
                  {ln || ' '}
                </tspan>
              ))}
        </text>
      );
    }

    if (outlineMode || isMaskObj) {
      return renderVectorShapePrimitive(obj, { ...commonProps }, obj.id);
    }

    const hasDistort = hasGeometryDistortionEffects(obj);
    const geomTarget = hasDistort ? applyLiveGeometryEffects(obj) : obj;
    const app = getEffectiveAppearance(obj);
    const needsStackRenderer =
      hasDistort ||
      Boolean(obj.appearance && (obj.appearance.fills.length > 1 || obj.appearance.strokes.length > 1)) ||
      app.fills.some((f) => f.visible && Boolean(f.freeformGradient?.enabled)) ||
      app.strokes.some(
        (s) =>
          s.visible &&
          (Boolean(s.strokeGradient) ||
            (s.strokeAlign && s.strokeAlign !== 'center') ||
            (s.arrowStart && s.arrowStart !== 'none') ||
            (s.arrowEnd && s.arrowEnd !== 'none'))
      );

    if (!needsStackRenderer) {
      return renderVectorShapePrimitive(geomTarget, { ...commonProps }, obj.id);
    }

    const unrotatedTarget = { ...geomTarget, rotation: 0 };

    return (
      <g
        key={obj.id}
        opacity={commonProps.opacity}
        transform={transform}
        filter={commonProps.filter}
        clipPath={commonProps.clipPath}
        onMouseDown={commonProps.onMouseDown}
        onContextMenu={commonProps.onContextMenu}
        onDoubleClick={commonProps.onDoubleClick}
        style={commonProps.style}
      >
        {app.fills.length === 0 && app.strokes.length === 0 &&
          renderVectorShapePrimitive(geomTarget, { fill: 'transparent', stroke: 'none' })}
        {app.fills.map((fl) => {
          if (!fl.visible) return null;
          if (fl.freeformGradient?.enabled) {
            const ffPatches = generateFreeformGradientPatches(unrotatedTarget, fl.freeformGradient, 9);
            return (
              <g
                key={fl.id}
                clipPath={`url(#selfclip_${styleId})`}
                opacity={fl.opacity ?? 1}
                style={fl.blendMode && fl.blendMode !== 'normal' ? { mixBlendMode: fl.blendMode } : undefined}
              >
                {ffPatches.map((patch, pIdx) => {
                  const pHex = resolveDisplayHex(patch.fill, obj.fillSwatchId) ?? patch.fill;
                  return (
                    <polygon
                      key={pIdx}
                      points={patch.points.map((pt) => `${pt.x},${pt.y}`).join(' ')}
                      fill={pHex}
                      stroke={pHex}
                      strokeWidth={0.5}
                    />
                  );
                })}
              </g>
            );
          }
          const layerPat = Boolean(fl.patternId && patterns.some((p) => p.id === fl.patternId));
          const layerFill = layerPat
            ? `url(#pat_${fl.patternId})`
            : fl.gradient
            ? obj.appearance
              ? `url(#appfill_${styleId}_${fl.id})`
              : `url(#grad_${styleId})`
            : fl.fill
            ? resolveDisplayHex(fl.fill, obj.fillSwatchId)
            : 'none';
          return renderVectorShapePrimitive(
            geomTarget,
            {
              fill: layerFill,
              fillOpacity: fl.opacity ?? 1,
              stroke: 'none',
              style: fl.blendMode && fl.blendMode !== 'normal' ? { mixBlendMode: fl.blendMode } : undefined,
            },
            fl.id
          );
        })}
        {app.strokes.map((sl) => {
          if (!sl.visible || (!sl.stroke && !sl.strokeGradient) || sl.strokeWidth <= 0) return null;
          const { strokeWidthEffective, useClip } = buildStrokeAlignPaths(
            geomTarget,
            sl.strokeWidth,
            sl.strokeAlign ?? 'center'
          );
          const layerStroke = sl.strokeGradient
            ? obj.appearance
              ? `url(#appstroke_${styleId}_${sl.id})`
              : `url(#sgrad_${styleId})`
            : sl.stroke
            ? resolveDisplayHex(sl.stroke, obj.strokeSwatchId)
            : 'none';
          const sDash =
            sl.strokeDash === 'dashed'
              ? `${Math.max(4, sl.strokeWidth * 3)} ${Math.max(3, sl.strokeWidth * 2)}`
              : sl.strokeDash === 'dotted'
              ? `1 ${Math.max(3, sl.strokeWidth * 2)}`
              : undefined;
          const strokeEl = renderVectorShapePrimitive(
            geomTarget,
            {
              fill: 'none',
              stroke: layerStroke,
              strokeWidth: strokeWidthEffective,
              strokeOpacity: sl.opacity ?? 1,
              strokeDasharray: sDash,
              strokeLinecap: sl.strokeCap ?? 'round',
              strokeLinejoin: sl.strokeJoin ?? 'round',
              style: sl.blendMode && sl.blendMode !== 'normal' ? { mixBlendMode: sl.blendMode } : undefined,
            },
            `${sl.id}_path`
          );
          const arrows = computeObjectArrowheads(
            geomTarget,
            sl.strokeWidth,
            sl.arrowStart ?? 'none',
            sl.arrowEnd ?? 'none',
            sl.arrowScale ?? 1
          );
          return (
            <g key={sl.id}>
              {useClip ? <g clipPath={`url(#selfclip_${styleId})`}>{strokeEl}</g> : strokeEl}
              {arrows.map((ah, aIdx) => (
                <path
                  key={`${sl.id}_ah_${aIdx}`}
                  d={pointsToSvgPath(ah.points, ah.closed)}
                  fill={ah.filled ? layerStroke : 'none'}
                  stroke={ah.filled ? 'none' : layerStroke}
                  strokeWidth={sl.strokeWidth}
                  strokeLinecap={sl.strokeCap ?? 'round'}
                  strokeLinejoin={sl.strokeJoin ?? 'round'}
                />
              ))}
            </g>
          );
        })}
      </g>
    );
  };

  const rulerTicksX = useMemo(() => {
    const ticks: number[] = [];
    const step = zoom < 0.2 ? 500 : zoom < 0.5 ? 200 : zoom >= 4 ? 25 : 100;
    for (let v = 0; v <= Math.max(activeAb.width, 1600); v += step) ticks.push(v);
    return ticks;
  }, [activeAb.width, zoom]);

  const rulerTicksY = useMemo(() => {
    const ticks: number[] = [];
    const step = zoom < 0.2 ? 500 : zoom < 0.5 ? 200 : zoom >= 4 ? 25 : 100;
    for (let v = 0; v <= Math.max(activeAb.height, 1200); v += step) ticks.push(v);
    return ticks;
  }, [activeAb.height, zoom]);

  const singleSelected = selectedObjects.length === 1 ? selectedObjects[0] : null;
  const gradObjects = useMemo(
    () => culledVisibleObjects.filter((o) => Boolean(o.gradient)),
    [culledVisibleObjects]
  );
  const strokeGradObjects = useMemo(
    () => culledVisibleObjects.filter((o) => Boolean(o.strokeGradient)),
    [culledVisibleObjects]
  );
  const appearanceGradDefs = useMemo(() => {
    const defs: Array<{ id: string; grad: GradientFill }> = [];
    for (const o of culledVisibleObjects) {
      if (!o.appearance) continue;
      for (const fl of o.appearance.fills) {
        if (fl.gradient) defs.push({ id: `appfill_${o.id}_${fl.id}`, grad: fl.gradient });
      }
      for (const sl of o.appearance.strokes) {
        if (sl.strokeGradient) defs.push({ id: `appstroke_${o.id}_${sl.id}`, grad: sl.strokeGradient });
      }
    }
    return defs;
  }, [culledVisibleObjects]);
  const selfClipObjects = useMemo(
    () =>
      culledVisibleObjects.filter((o) => {
        if (o.type === 'text' || o.type === 'image' || o.type === 'symbol') return false;
        const app = getEffectiveAppearance(o);
        return (
          app.fills.some((f) => f.visible && Boolean(f.freeformGradient?.enabled)) ||
          app.strokes.some((s) => s.visible && s.strokeAlign === 'inside')
        );
      }),
    [culledVisibleObjects]
  );
  const fxObjects = useMemo(
    () => culledVisibleObjects.filter((o) => hasEffects(o)),
    [culledVisibleObjects]
  );
  const clipMaskObjects = useMemo(
    () => culledVisibleObjects.filter((o) => Boolean(o.isClipMask && o.clipGroupId)),
    [culledVisibleObjects]
  );
  const meshObjects = useMemo(
    () =>
      culledVisibleObjects.filter((o) =>
        Boolean(o.gradientMesh && o.type !== 'text' && o.type !== 'image' && o.type !== 'symbol')
      ),
    [culledVisibleObjects]
  );
  const imageObjects = useMemo(
    () =>
      culledVisibleObjects.filter((o): o is Extract<VectorObject, { type: 'image' }> => o.type === 'image'),
    [culledVisibleObjects]
  );
  const pathTextObjects = useMemo(
    () =>
      culledVisibleObjects.filter(
        (o) => o.type === 'text' && o.typeMode === 'onPath' && o.pathPoints && o.pathPoints.length >= 2
      ),
    [culledVisibleObjects]
  );

  const renderGradientDefElement = (defId: string, g: GradientFill) => {
    if (g.type === 'radial') {
      return (
        <radialGradient key={defId} id={defId} cx="50%" cy="50%" r="50%">
          {g.stops.map((s, idx) => (
            <stop key={idx} offset={`${s.offset}%`} stopColor={resolveDisplayHex(s.color, null)} />
          ))}
        </radialGradient>
      );
    }
    const coords = gradAngleToCoords(g.angle);
    return (
      <linearGradient key={defId} id={defId} {...coords}>
        {g.stops.map((s, idx) => (
          <stop key={idx} offset={`${s.offset}%`} stopColor={resolveDisplayHex(s.color, null)} />
        ))}
      </linearGradient>
    );
  };

  return (
    <div
      ref={containerRef}
      data-testid="artboard-canvas"
      data-object-count={objects.length}
      data-selected-count={selectedIds.length}
      data-artboard-count={artboards.length}
      data-guide-count={guides.length}
      data-outline-mode={outlineMode ? 'true' : 'false'}
      data-pixel-preview={pixelPreview ? 'true' : 'false'}
      data-soft-proofing={printSettings.softProofing ? 'true' : 'false'}
      data-overprint-preview={printSettings.overprintPreview ? 'true' : 'false'}
      data-separations={printSettings.separations.enabled ? 'active' : 'off'}
      data-unit={printSettings.unit}
      onMouseDown={handleCanvasMouseDown}
      onDoubleClick={() => {
        if (isolatedGroupId) {
          const chain = getGroupAncestors(groups, isolatedGroupId);
          onIsolateGroup?.(chain.length > 1 ? chain[chain.length - 2].id : null);
        }
      }}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onWheel={handleWheel}
      onContextMenu={(e) => e.preventDefault()}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setFileDragOver(true);
        }
      }}
      onDragLeave={() => setFileDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setFileDragOver(false);
        if (e.dataTransfer.files.length > 0) {
          onDropFiles(e.dataTransfer.files);
        }
      }}
      style={customToolCursor ? { cursor: customToolCursor } : undefined}
      className={`relative flex-1 bg-[#141518] overflow-hidden select-none ${cursorClass}`}
    >
      {/* Top & Left Interactive Precision Rulers (Drag from ruler to create Guides) */}
      {showRulers && (
        <>
          <div
            data-testid="top-ruler"
            title="Seret ke bawah dari penggaris untuk membuat Guide Horizontal"
            onMouseDown={(e) => {
              e.stopPropagation();
              const pt = toArtboardCoords(e.clientX, e.clientY, false);
              setDrag({ type: 'rulerGuide', guideId: null, orientation: 'horizontal', pos: pt.y });
            }}
            className="absolute top-0 left-5 right-0 h-5 bg-[#1C1D21] border-b border-[#32353D] z-20 cursor-ns-resize overflow-hidden"
          >
            {rulerTicksX.map((v) => (
              <div
                key={v}
                style={{ left: pan.x + v * zoom - 20 }}
                className="absolute top-0 h-full border-l border-[#4B5563] pl-1 text-[9px] font-mono-num text-[#9CA3AF] pointer-events-none"
              >
                {formatUnitValue(v, printSettings.unit)}
              </div>
            ))}
          </div>
          <div
            data-testid="left-ruler"
            title="Seret ke kanan dari penggaris untuk membuat Guide Vertikal"
            onMouseDown={(e) => {
              e.stopPropagation();
              const pt = toArtboardCoords(e.clientX, e.clientY, false);
              setDrag({ type: 'rulerGuide', guideId: null, orientation: 'vertical', pos: pt.x });
            }}
            className="absolute top-5 left-0 bottom-0 w-5 bg-[#1C1D21] border-r border-[#32353D] z-20 cursor-ew-resize overflow-hidden"
          >
            {rulerTicksY.map((v) => (
              <div
                key={v}
                style={{ top: pan.y + v * zoom - 20 }}
                className="absolute left-0 w-full border-t border-[#4B5563] pt-0.5 text-[8px] font-mono-num text-[#9CA3AF] leading-none pointer-events-none"
              >
                {formatUnitValue(v, printSettings.unit)}
              </div>
            ))}
          </div>
          <div className="absolute top-0 left-0 w-5 h-5 bg-[#1C1D21] border-r border-b border-[#32353D] z-20 pointer-events-none flex items-center justify-center text-[7px] font-mono-num text-[#9CA3AF]">
            {UNIT_LABELS[printSettings.unit]}
          </div>
        </>
      )}

      {fileDragOver && (
        <div className="absolute inset-4 rounded-xl border-2 border-dashed border-[#2F80ED] bg-[#2F80ED]/10 z-40 flex items-center justify-center pointer-events-none">
          <div className="bg-[#1C1D21] border border-[#2F80ED] px-5 py-3 rounded-lg text-sm font-medium text-white shadow-xl">
            Lepaskan file .AI, .SVG, .EPS, .PDF, atau Gambar .PNG/.JPG ke kanvas
          </div>
        </div>
      )}

      {/* Transformed & Rotatable Pasteboard Layer */}
      <div
        style={{
          transform: viewRotationDeg ? `rotate(${viewRotationDeg}deg)` : undefined,
          transformOrigin: `${containerSize.width / 2}px ${containerSize.height / 2}px`,
        }}
        className="absolute inset-0"
      >
      <div
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
          width: activeAb.width,
          height: activeAb.height,
        }}
        className="absolute top-0 left-0"
      >
        <svg
          width={activeAb.width}
          height={activeAb.height}
          viewBox={`0 0 ${activeAb.width} ${activeAb.height}`}
          shapeRendering={pixelPreview ? 'crispEdges' : undefined}
          className="block overflow-visible"
        >
          <defs>
            <pattern id="studio-grid" width={GRID_SIZE} height={GRID_SIZE} patternUnits="userSpaceOnUse">
              <path
                d={`M ${GRID_SIZE} 0 L 0 0 0 ${GRID_SIZE}`}
                fill="none"
                stroke="rgba(100,116,139,0.22)"
                strokeWidth={1 / zoom}
              />
            </pattern>
            {pixelPreview && zoom >= 2.5 && (
              <pattern id="studio-pixel-grid" width={1} height={1} patternUnits="userSpaceOnUse">
                <path
                  d="M 1 0 L 0 0 0 1"
                  fill="none"
                  stroke="rgba(148,163,184,0.28)"
                  strokeWidth={0.5 / zoom}
                />
              </pattern>
            )}
            {gradObjects.map((o) => renderGradientDefElement(`grad_${o.id}`, o.gradient!))}
            {strokeGradObjects.map((o) => renderGradientDefElement(`sgrad_${o.id}`, o.strokeGradient!))}
            {appearanceGradDefs.map((entry) => renderGradientDefElement(entry.id, entry.grad))}
            {fxObjects.map((o) => {
              const eff = o.effects ?? {};
              const hasBlur = Boolean(eff.blur && eff.blur > 0);
              const hasDs = Boolean(eff.dropShadow?.enabled);
              const hasOg = Boolean(eff.outerGlow?.enabled);
              const hasIg = Boolean(eff.innerGlow?.enabled);
              return (
                <filter key={`fx_${o.id}`} id={`fx_${o.id}`} x="-40%" y="-40%" width="180%" height="180%">
                  {hasBlur && <feGaussianBlur in="SourceGraphic" stdDeviation={eff.blur} result="blurred" />}
                  {hasDs && (
                    <feDropShadow
                      dx={eff.dropShadow!.dx}
                      dy={eff.dropShadow!.dy}
                      stdDeviation={eff.dropShadow!.blur}
                      floodColor={eff.dropShadow!.color}
                      floodOpacity={eff.dropShadow!.opacity}
                      result="ds"
                    />
                  )}
                  {hasOg && (
                    <>
                      <feGaussianBlur in="SourceAlpha" stdDeviation={eff.outerGlow!.blur} result="ogBlur" />
                      <feFlood floodColor={eff.outerGlow!.color} floodOpacity={eff.outerGlow!.opacity} result="ogColor" />
                      <feComposite in="ogColor" in2="ogBlur" operator="in" result="ogFinal" />
                    </>
                  )}
                  {hasIg && (
                    <>
                      <feGaussianBlur in="SourceAlpha" stdDeviation={eff.innerGlow!.blur} result="igBlur" />
                      <feComposite in="SourceAlpha" in2="igBlur" operator="out" result="igEdge" />
                      <feFlood floodColor={eff.innerGlow!.color} floodOpacity={eff.innerGlow!.opacity} result="igColor" />
                      <feComposite in="igColor" in2="igEdge" operator="in" result="igRaw" />
                      <feComposite in="igRaw" in2="SourceAlpha" operator="in" result="igFinal" />
                    </>
                  )}
                  {(hasOg || hasIg) && (
                    <feMerge>
                      {hasOg && <feMergeNode in="ogFinal" />}
                      {hasDs ? <feMergeNode in="ds" /> : <feMergeNode in={hasBlur ? 'blurred' : 'SourceGraphic'} />}
                      {hasIg && <feMergeNode in="igFinal" />}
                    </feMerge>
                  )}
                </filter>
              );
            })}
            {clipMaskObjects.map((mask) => (
              <clipPath key={`clip_${mask.clipGroupId}`} id={`clip_${mask.clipGroupId}`}>
                {renderMaskGeometry(mask)}
              </clipPath>
            ))}
            {meshObjects.map((mo) => (
              <clipPath key={`meshclip_${mo.id}`} id={`meshclip_${mo.id}`}>
                {renderMaskGeometry({ ...mo, rotation: 0 })}
              </clipPath>
            ))}
            {selfClipObjects.map((so) => {
              const target = hasGeometryDistortionEffects(so) ? applyLiveGeometryEffects(so) : so;
              return (
                <clipPath key={`selfclip_${so.id}`} id={`selfclip_${so.id}`}>
                  {renderMaskGeometry({ ...target, rotation: 0 })}
                </clipPath>
              );
            })}
            {patterns.map((pat) => (
              <pattern
                key={pat.id}
                id={`pat_${pat.id}`}
                patternUnits="userSpaceOnUse"
                width={pat.tileWidth}
                height={pat.tileHeight}
              >
                {pat.background && (
                  <rect x={0} y={0} width={pat.tileWidth} height={pat.tileHeight} fill={pat.background} />
                )}
                {pat.items.map((it) => {
                  const ib = getObjectBounds(it);
                  const icx = ib.x + ib.width / 2;
                  const icy = ib.y + ib.height / 2;
                  const irot = it.rotation ? `rotate(${it.rotation} ${icx} ${icy})` : undefined;
                  const pFill = it.fill ? resolveDisplayHex(it.fill, it.fillSwatchId) : 'none';
                  const pStroke = it.stroke ? resolveDisplayHex(it.stroke, it.strokeSwatchId) : 'none';
                  if (it.type === 'rect') {
                    return (
                      <rect
                        key={it.id}
                        x={it.x}
                        y={it.y}
                        width={it.width}
                        height={it.height}
                        rx={it.rx}
                        fill={pFill}
                        stroke={pStroke}
                        strokeWidth={it.strokeWidth}
                        transform={irot}
                      />
                    );
                  }
                  if (it.type === 'ellipse') {
                    return (
                      <ellipse
                        key={it.id}
                        cx={it.cx}
                        cy={it.cy}
                        rx={it.rx}
                        ry={it.ry}
                        fill={pFill}
                        stroke={pStroke}
                        strokeWidth={it.strokeWidth}
                        transform={irot}
                      />
                    );
                  }
                  if (it.type === 'polygon') {
                    const pts = getPolygonVertices(it.cx, it.cy, it.radius, it.sides, it.isStar, it.innerRadius);
                    return (
                      <polygon
                        key={it.id}
                        points={pts.map((p) => `${p.x},${p.y}`).join(' ')}
                        fill={pFill}
                        stroke={pStroke}
                        strokeWidth={it.strokeWidth}
                        transform={irot}
                      />
                    );
                  }
                  if (it.type === 'path') {
                    return (
                      <path
                        key={it.id}
                        d={pathToSvgD(it)}
                        fill={pFill}
                        fillRule={it.fillRule ?? 'evenodd'}
                        stroke={pStroke}
                        strokeWidth={it.strokeWidth}
                        transform={irot}
                      />
                    );
                  }
                  return null;
                })}
              </pattern>
            ))}
            {imageObjects.map((im) => (
              <clipPath key={`imgcrop_${im.id}`} id={`imgcrop_${im.id}`}>
                <rect x={im.x} y={im.y} width={im.width} height={im.height} />
              </clipPath>
            ))}
            {pathTextObjects.map((ptObj) =>
              ptObj.type === 'text' && ptObj.pathPoints ? (
                <path
                  key={`tpath_${ptObj.id}`}
                  id={`textpath_${ptObj.id}`}
                  d={pointsToSvgPath(ptObj.pathPoints, Boolean(ptObj.pathClosed))}
                />
              ) : null
            )}
          </defs>

          {/* Render All Artboards on Pasteboard */}
          {artboards.map((ab, idx) => {
            const isAbActive = ab.id === activeAb.id;
            return (
              <g key={ab.id}>
                <rect
                  x={ab.x}
                  y={ab.y}
                  width={ab.width}
                  height={ab.height}
                  fill={outlineMode ? '#1A1B1F' : ab.background}
                  stroke={
                    activeTool === 'artboard' && isAbActive
                      ? '#2F80ED'
                      : outlineMode
                      ? '#475569'
                      : isAbActive
                      ? 'rgba(24,24,27,0.45)'
                      : 'rgba(24,24,27,0.28)'
                  }
                  strokeWidth={(activeTool === 'artboard' && isAbActive ? 2 : 1) / zoom}
                  style={{ filter: 'drop-shadow(0 10px 28px rgba(0,0,0,0.28))' }}
                />
                {(artboards.length > 1 || activeTool === 'artboard') && (
                  <text
                    x={ab.x}
                    y={ab.y - 8 / zoom}
                    fontSize={11 / zoom}
                    fontFamily="Inter, sans-serif"
                    fontWeight={isAbActive ? '600' : '500'}
                    fill={isAbActive ? '#60A5FA' : '#9CA3AF'}
                    style={{ cursor: 'pointer' }}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      onSelectArtboard(ab.id);
                    }}
                  >
                    {`${String(idx + 1).padStart(2, '0')} ${ab.name}`}
                  </text>
                )}
                {showGrid && (
                  <rect
                    x={ab.x}
                    y={ab.y}
                    width={ab.width}
                    height={ab.height}
                    fill="url(#studio-grid)"
                    className="pointer-events-none"
                  />
                )}
                {pixelPreview && zoom >= 2.5 && (
                  <rect
                    x={ab.x}
                    y={ab.y}
                    width={ab.width}
                    height={ab.height}
                    fill="url(#studio-pixel-grid)"
                    className="pointer-events-none"
                  />
                )}
              </g>
            );
          })}

          {culledVisibleObjects.map((o) => renderObject(o))}

          {/* Perspective Grid Overlay */}
          {perspectiveGrid?.enabled && (
            <g className="pointer-events-none" opacity={perspectiveGrid.opacity ?? 0.45}>
              {buildPerspectiveGridLines(perspectiveGrid, activeAb.width, activeAb.height).map((ln, idx) => (
                <line
                  key={`pgrid_${idx}`}
                  x1={ln.x1}
                  y1={ln.y1}
                  x2={ln.x2}
                  y2={ln.y2}
                  stroke={
                    ln.plane === 'horizon'
                      ? '#F59E0B'
                      : ln.plane === 'left'
                      ? '#38BDF8'
                      : ln.plane === 'right'
                      ? '#F97316'
                      : ln.plane === 'vertical'
                      ? '#14B8A6'
                      : '#10B981'
                  }
                  strokeWidth={(ln.plane === 'horizon' ? 1.5 : 0.9) / zoom}
                  strokeDasharray={ln.plane === 'horizon' ? `${6 / zoom} ${4 / zoom}` : undefined}
                />
              ))}
            </g>
          )}

          {/* Print Production Overlays (Bleed, Safe Area, Crop Marks, Registration Marks, Color Bars) */}
          {!outlineMode &&
            artboards.map((ab) => {
              const bleed = Math.max(0, printSettings.bleedPx);
              const safe = Math.max(0, printSettings.safeMarginPx);
              const markOffset = Math.max(4, bleed + 3);
              const markLen = 14 / zoom;
              const strokeW = 1 / zoom;
              const corners = [
                { x: ab.x, y: ab.y, sx: -1, sy: -1 },
                { x: ab.x + ab.width, y: ab.y, sx: 1, sy: -1 },
                { x: ab.x, y: ab.y + ab.height, sx: -1, sy: 1 },
                { x: ab.x + ab.width, y: ab.y + ab.height, sx: 1, sy: 1 },
              ];
              const regPts = [
                { cx: ab.x + ab.width / 2, cy: ab.y - markOffset - 8 / zoom },
                { cx: ab.x + ab.width / 2, cy: ab.y + ab.height + markOffset + 8 / zoom },
                { cx: ab.x - markOffset - 8 / zoom, cy: ab.y + ab.height / 2 },
                { cx: ab.x + ab.width + markOffset + 8 / zoom, cy: ab.y + ab.height / 2 },
              ];
              return (
                <g key={`print_${ab.id}`} className="pointer-events-none">
                  {printSettings.showBleed && bleed > 0 && (
                    <rect
                      data-testid={`bleed-box-${ab.id}`}
                      x={ab.x - bleed}
                      y={ab.y - bleed}
                      width={ab.width + bleed * 2}
                      height={ab.height + bleed * 2}
                      fill="none"
                      stroke="#EF4444"
                      strokeWidth={1.25 / zoom}
                      strokeDasharray={`${5 / zoom} ${3 / zoom}`}
                    />
                  )}
                  {printSettings.showSafeArea && safe > 0 && ab.width > safe * 2 && ab.height > safe * 2 && (
                    <rect
                      data-testid={`safe-box-${ab.id}`}
                      x={ab.x + safe}
                      y={ab.y + safe}
                      width={ab.width - safe * 2}
                      height={ab.height - safe * 2}
                      fill="none"
                      stroke="#06B6D4"
                      strokeWidth={1 / zoom}
                      strokeDasharray={`${4 / zoom} ${3 / zoom}`}
                    />
                  )}
                  {printSettings.showCropMarks &&
                    corners.map((c, idx) => (
                      <g key={`crop_${idx}`} stroke="#E5E7EB" strokeWidth={strokeW}>
                        <line
                          x1={c.x + c.sx * markOffset}
                          y1={c.y}
                          x2={c.x + c.sx * (markOffset + markLen)}
                          y2={c.y}
                        />
                        <line
                          x1={c.x}
                          y1={c.y + c.sy * markOffset}
                          x2={c.x}
                          y2={c.y + c.sy * (markOffset + markLen)}
                        />
                      </g>
                    ))}
                  {printSettings.showRegistrationMarks &&
                    regPts.map((rp, idx) => (
                      <g key={`reg_${idx}`} stroke="#E5E7EB" strokeWidth={strokeW}>
                        <circle cx={rp.cx} cy={rp.cy} r={4.5 / zoom} fill="none" />
                        <line x1={rp.cx - 7 / zoom} y1={rp.cy} x2={rp.cx + 7 / zoom} y2={rp.cy} />
                        <line x1={rp.cx} y1={rp.cy - 7 / zoom} x2={rp.cx} y2={rp.cy + 7 / zoom} />
                      </g>
                    ))}
                  {printSettings.showColorBars && (
                    <g>
                      {['#00AEEF', '#EC008C', '#FFF200', '#231F20', '#52525B', '#A1A1AA', '#D4D4D8'].map(
                        (col, idx) => (
                          <rect
                            key={idx}
                            x={ab.x + 12 + idx * (12 / zoom)}
                            y={ab.y - markOffset - 13 / zoom}
                            width={10 / zoom}
                            height={7 / zoom}
                            fill={col}
                            stroke="#0F172A"
                            strokeWidth={0.5 / zoom}
                          />
                        )
                      )}
                    </g>
                  )}
                </g>
              );
            })}

          {/* Smart Guides (Magenta Illustrator alignment guides) */}
          {activeGuides.map((g, idx) =>
            g.orientation === 'vertical' ? (
              <line
                key={idx}
                x1={g.pos}
                y1={g.start}
                x2={g.pos}
                y2={g.end}
                stroke="#EC4899"
                strokeWidth={1.25 / zoom}
                className="pointer-events-none"
              />
            ) : (
              <line
                key={idx}
                x1={g.start}
                y1={g.pos}
                x2={g.end}
                y2={g.pos}
                stroke="#EC4899"
                strokeWidth={1.25 / zoom}
                className="pointer-events-none"
              />
            )
          )}

          {pointSnapTarget && (
            <g className="pointer-events-none">
              <circle
                cx={pointSnapTarget.x}
                cy={pointSnapTarget.y}
                r={5 / zoom}
                fill="none"
                stroke="#06B6D4"
                strokeWidth={1.5 / zoom}
              />
              <circle cx={pointSnapTarget.x} cy={pointSnapTarget.y} r={2 / zoom} fill="#06B6D4" />
            </g>
          )}

          {/* Live Pencil Freehand Stroke Preview */}
          {drag.type === 'pencil' && drag.points.length > 1 && (
            <polyline
              points={drag.points.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="none"
              stroke="#2F80ED"
              strokeWidth={2 / zoom}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="pointer-events-none"
            />
          )}

          {/* Live Brush / Blob Brush Stroke Preview */}
          {(drag.type === 'brush' || drag.type === 'blobBrush') && drag.points.length > 1 && (
            <polyline
              points={drag.points.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="none"
              stroke={drag.type === 'blobBrush' ? activeFill ?? activeStroke ?? '#2F80ED' : activeStroke ?? activeFill ?? '#2F80ED'}
              strokeWidth={
                drag.type === 'blobBrush'
                  ? Math.max(6, activeBrushPreset.size || activeStrokeWidth || 12)
                  : Math.max(2, activeBrushPreset.size * 0.45)
              }
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.55}
              className="pointer-events-none"
            />
          )}

          {/* Live Shape Drawing Preview */}
          {drag.type === 'draw' && (() => {
            const halfW = Math.abs(drag.currX - drag.startX);
            const halfH = Math.abs(drag.currY - drag.startY);
            const px = drag.altKey ? drag.startX - halfW : Math.min(drag.startX, drag.currX);
            const py = drag.altKey ? drag.startY - halfH : Math.min(drag.startY, drag.currY);
            const pw = drag.altKey ? halfW * 2 : halfW;
            const ph = drag.altKey ? halfH * 2 : halfH;
            return (
              <g className="pointer-events-none">
                {(drag.tool === 'rect' || drag.tool === 'roundedRect') && (
                  <rect
                    x={px}
                    y={py}
                    width={pw}
                    height={ph}
                    rx={drag.tool === 'roundedRect' ? Math.min(18, Math.round(Math.min(pw, ph) / 4)) : 0}
                    fill={activeFill ?? 'none'}
                    stroke="#2F80ED"
                    strokeWidth={1.5 / zoom}
                    strokeDasharray={`${4 / zoom} ${4 / zoom}`}
                  />
                )}
                {drag.tool === 'ellipse' && (
                  <ellipse
                    cx={px + pw / 2}
                    cy={py + ph / 2}
                    rx={pw / 2}
                    ry={ph / 2}
                    fill={activeFill ?? 'none'}
                    stroke="#2F80ED"
                    strokeWidth={1.5 / zoom}
                    strokeDasharray={`${4 / zoom} ${4 / zoom}`}
                  />
                )}
                {(drag.tool === 'polygon' || drag.tool === 'star') && (
                  <polygon
                    points={getPolygonVertices(
                      px + pw / 2,
                      py + ph / 2,
                      Math.max(8, Math.max(pw, ph) / 2),
                      drag.tool === 'star' ? 5 : 6,
                      drag.tool === 'star'
                    )
                      .map((p) => `${p.x},${p.y}`)
                      .join(' ')}
                    fill={activeFill ?? 'none'}
                    stroke="#2F80ED"
                    strokeWidth={1.5 / zoom}
                  />
                )}
                {drag.tool === 'line' && (
                  <line
                    x1={drag.startX}
                    y1={drag.startY}
                    x2={drag.currX}
                    y2={drag.currY}
                    stroke="#2F80ED"
                    strokeWidth={2 / zoom}
                  />
                )}
                {drag.tool === 'spiral' && (
                  <path
                    d={pointsToSvgPath(
                      generateSpiralPath(
                        drag.startX,
                        drag.startY,
                        Math.max(12, Math.hypot(drag.currX - drag.startX, drag.currY - drag.startY))
                      ).points,
                      false
                    )}
                    fill="none"
                    stroke="#2F80ED"
                    strokeWidth={1.5 / zoom}
                  />
                )}
              </g>
            );
          })()}

          {/* Live Pen & Curvature Tool Preview */}
          {(activeTool === 'pen' || activeTool === 'curvature') && penPoints.length > 0 && (
            <g className="pointer-events-none">
              <path
                d={pointsToSvgPath(penPoints, false)}
                fill="none"
                stroke="#2F80ED"
                strokeWidth={1.5 / zoom}
              />
              {penCursor && (
                <line
                  x1={penPoints[penPoints.length - 1].x}
                  y1={penPoints[penPoints.length - 1].y}
                  x2={penCursor.x}
                  y2={penCursor.y}
                  stroke="#2F80ED"
                  strokeWidth={1 / zoom}
                  strokeDasharray={`${4 / zoom} ${3 / zoom}`}
                />
              )}
              {penPoints.map((pt, idx) => (
                <g key={idx}>
                  {pt.handleOut && (
                    <line
                      x1={pt.x}
                      y1={pt.y}
                      x2={pt.x + pt.handleOut.dx}
                      y2={pt.y + pt.handleOut.dy}
                      stroke="#2F80ED"
                      strokeWidth={1 / zoom}
                    />
                  )}
                  <rect
                    x={pt.x - 4 / zoom}
                    y={pt.y - 4 / zoom}
                    width={8 / zoom}
                    height={8 / zoom}
                    rx={activeTool === 'curvature' ? 4 / zoom : 0}
                    fill={idx === 0 ? '#FF9A00' : '#FFFFFF'}
                    stroke="#2F80ED"
                    strokeWidth={1.5 / zoom}
                  />
                </g>
              ))}
            </g>
          )}

          {/* Marquee Selection Box */}
          {drag.type === 'marquee' && (
            <rect
              x={Math.min(drag.startX, drag.currX)}
              y={Math.min(drag.startY, drag.currY)}
              width={Math.abs(drag.currX - drag.startX)}
              height={Math.abs(drag.currY - drag.startY)}
              fill="rgba(47, 128, 237, 0.12)"
              stroke="#2F80ED"
              strokeWidth={1 / zoom}
              strokeDasharray={`${4 / zoom} ${3 / zoom}`}
              className="pointer-events-none"
            />
          )}

          {/* Lasso Freehand Selection Path */}
          {drag.type === 'lasso' && drag.points.length > 1 && (
            <polyline
              points={drag.points.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="rgba(56, 189, 248, 0.12)"
              stroke="#06B6D4"
              strokeWidth={1.5 / zoom}
              strokeDasharray={`${4 / zoom} ${3 / zoom}`}
              className="pointer-events-none"
            />
          )}

          {/* Area Type Frame Drag Preview */}
          {drag.type === 'areaType' && (
            <rect
              x={Math.min(drag.startX, drag.currX)}
              y={Math.min(drag.startY, drag.currY)}
              width={Math.max(120, Math.abs(drag.currX - drag.startX))}
              height={Math.max(60, Math.abs(drag.currY - drag.startY))}
              fill="rgba(56, 189, 248, 0.08)"
              stroke="#38BDF8"
              strokeWidth={1.5 / zoom}
              strokeDasharray={`${5 / zoom} ${3 / zoom}`}
              className="pointer-events-none"
            />
          )}

          {/* Ruler Guides (Cyan Illustrator Guides) */}
          {showGuides &&
            guides.map((rg) =>
              rg.orientation === 'horizontal' ? (
                <g key={rg.id}>
                  <line
                    x1={-5000}
                    y1={rg.pos}
                    x2={5000}
                    y2={rg.pos}
                    stroke="#06B6D4"
                    strokeWidth={1 / zoom}
                    strokeDasharray={`${5 / zoom} ${3 / zoom}`}
                    className="pointer-events-none"
                  />
                  {!guidesLocked && (
                    <line
                      x1={-5000}
                      y1={rg.pos}
                      x2={5000}
                      y2={rg.pos}
                      stroke="transparent"
                      strokeWidth={8 / zoom}
                      style={{ cursor: 'ns-resize' }}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        setDrag({
                          type: 'rulerGuide',
                          guideId: rg.id,
                          orientation: 'horizontal',
                          pos: rg.pos,
                        });
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        onDeleteGuide(rg.id);
                      }}
                    />
                  )}
                </g>
              ) : (
                <g key={rg.id}>
                  <line
                    x1={rg.pos}
                    y1={-5000}
                    x2={rg.pos}
                    y2={5000}
                    stroke="#06B6D4"
                    strokeWidth={1 / zoom}
                    strokeDasharray={`${5 / zoom} ${3 / zoom}`}
                    className="pointer-events-none"
                  />
                  {!guidesLocked && (
                    <line
                      x1={rg.pos}
                      y1={-5000}
                      x2={rg.pos}
                      y2={5000}
                      stroke="transparent"
                      strokeWidth={8 / zoom}
                      style={{ cursor: 'ew-resize' }}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        setDrag({
                          type: 'rulerGuide',
                          guideId: rg.id,
                          orientation: 'vertical',
                          pos: rg.pos,
                        });
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        onDeleteGuide(rg.id);
                      }}
                    />
                  )}
                </g>
              )
            )}

          {drag.type === 'rulerGuide' && !drag.guideId && (
            drag.orientation === 'horizontal' ? (
              <line
                x1={-5000}
                y1={drag.pos}
                x2={5000}
                y2={drag.pos}
                stroke="#22D3EE"
                strokeWidth={1.5 / zoom}
                className="pointer-events-none"
              />
            ) : (
              <line
                x1={drag.pos}
                y1={-5000}
                x2={drag.pos}
                y2={5000}
                stroke="#22D3EE"
                strokeWidth={1.5 / zoom}
                className="pointer-events-none"
              />
            )
          )}

          {/* New Artboard Draw Preview */}
          {drag.type === 'artboardDraw' && (
            <rect
              x={Math.min(drag.startX, drag.currX)}
              y={Math.min(drag.startY, drag.currY)}
              width={Math.abs(drag.currX - drag.startX)}
              height={Math.abs(drag.currY - drag.startY)}
              fill="rgba(47, 128, 237, 0.1)"
              stroke="#2F80ED"
              strokeWidth={2 / zoom}
              strokeDasharray={`${6 / zoom} ${4 / zoom}`}
              className="pointer-events-none"
            />
          )}

          {/* Artboard Interactive Tool Handles on Active Artboard */}
          {activeTool === 'artboard' && (
            <g>
              <rect
                x={activeAb.x}
                y={activeAb.y}
                width={activeAb.width}
                height={activeAb.height}
                fill="none"
                stroke="#2F80ED"
                strokeWidth={2 / zoom}
                strokeDasharray={`${6 / zoom} ${4 / zoom}`}
                className="pointer-events-none"
              />
              {[
                { key: 'nw', x: activeAb.x, y: activeAb.y, cursor: 'nwse-resize' },
                { key: 'n', x: activeAb.x + activeAb.width / 2, y: activeAb.y, cursor: 'ns-resize' },
                { key: 'ne', x: activeAb.x + activeAb.width, y: activeAb.y, cursor: 'nesw-resize' },
                { key: 'e', x: activeAb.x + activeAb.width, y: activeAb.y + activeAb.height / 2, cursor: 'ew-resize' },
                { key: 'se', x: activeAb.x + activeAb.width, y: activeAb.y + activeAb.height, cursor: 'nwse-resize' },
                { key: 's', x: activeAb.x + activeAb.width / 2, y: activeAb.y + activeAb.height, cursor: 'ns-resize' },
                { key: 'sw', x: activeAb.x, y: activeAb.y + activeAb.height, cursor: 'nesw-resize' },
                { key: 'w', x: activeAb.x, y: activeAb.y + activeAb.height / 2, cursor: 'ew-resize' },
              ].map((h) => (
                <rect
                  key={h.key}
                  x={h.x - 5 / zoom}
                  y={h.y - 5 / zoom}
                  width={10 / zoom}
                  height={10 / zoom}
                  fill="#2F80ED"
                  stroke="#FFFFFF"
                  strokeWidth={1.5 / zoom}
                  style={{ cursor: h.cursor }}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    const p = toArtboardCoords(e.clientX, e.clientY, false);
                    setDrag({
                      type: 'artboardResize',
                      artboardId: activeAb.id,
                      handle: h.key,
                      startAb: activeAb,
                      startX: p.x,
                      startY: p.y,
                    });
                  }}
                />
              ))}
            </g>
          )}

          {/* Selection Bounding Box, Outer Corner Rotate Zones & Resize Handles (Adobe Illustrator Style) */}
          {(activeTool === 'select' || activeTool === 'groupSelect') && selectionBox && (() => {
            const boxCx = selectionBox.x + selectionBox.width / 2;
            const boxCy = selectionBox.y + selectionBox.height / 2;
            const rotTransform = selectionBoxRotation
              ? `rotate(${selectionBoxRotation} ${boxCx} ${boxCy})`
              : undefined;
            const singleInitRot = selectedObjects.length === 1 ? selectedObjects[0].rotation ?? 0 : null;
            const cornerZones = [
              { key: 'nw', x: selectionBox.x - 11 / zoom, y: selectionBox.y - 11 / zoom, cursorDeg: -45 },
              { key: 'ne', x: selectionBox.x + selectionBox.width + 11 / zoom, y: selectionBox.y - 11 / zoom, cursorDeg: 45 },
              { key: 'se', x: selectionBox.x + selectionBox.width + 11 / zoom, y: selectionBox.y + selectionBox.height + 11 / zoom, cursorDeg: 135 },
              { key: 'sw', x: selectionBox.x - 11 / zoom, y: selectionBox.y + selectionBox.height + 11 / zoom, cursorDeg: -135 },
            ];
            return (
              <g transform={rotTransform}>
                <rect
                  x={selectionBox.x}
                  y={selectionBox.y}
                  width={selectionBox.width}
                  height={selectionBox.height}
                  fill="none"
                  stroke="#2680EB"
                  strokeWidth={1.5 / zoom}
                  className="pointer-events-none"
                />
                {/* Outer corner invisible rotate hit zones (just outside all 4 corners like Adobe Illustrator) */}
                {cornerZones.map((cz) => (
                  <rect
                    key={`rot_${cz.key}`}
                    data-testid={`bbox-rotate-${cz.key}`}
                    x={cz.x - 9 / zoom}
                    y={cz.y - 9 / zoom}
                    width={18 / zoom}
                    height={18 / zoom}
                    fill="transparent"
                    style={{ cursor: makeRotateCursor(cz.cursorDeg + selectionBoxRotation) }}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      const pt = toArtboardCoords(e.clientX, e.clientY, false);
                      rotateLastDeltaRef.current = 0;
                      setDrag({
                        type: 'rotate',
                        cx: boxCx,
                        cy: boxCy,
                        startAngle: (Math.atan2(pt.y - boxCy, pt.x - boxCx) * 180) / Math.PI,
                        startPt: pt,
                        initialObjects: objects,
                        singleInitialRotation: singleInitRot,
                      });
                    }}
                  />
                ))}

                {[
                  { key: 'nw', x: selectionBox.x, y: selectionBox.y, cursor: 'nwse-resize' },
                  { key: 'n', x: selectionBox.x + selectionBox.width / 2, y: selectionBox.y, cursor: 'ns-resize' },
                  { key: 'ne', x: selectionBox.x + selectionBox.width, y: selectionBox.y, cursor: 'nesw-resize' },
                  { key: 'e', x: selectionBox.x + selectionBox.width, y: selectionBox.y + selectionBox.height / 2, cursor: 'ew-resize' },
                  { key: 'se', x: selectionBox.x + selectionBox.width, y: selectionBox.y + selectionBox.height, cursor: 'nwse-resize' },
                  { key: 's', x: selectionBox.x + selectionBox.width / 2, y: selectionBox.y + selectionBox.height, cursor: 'ns-resize' },
                  { key: 'sw', x: selectionBox.x, y: selectionBox.y + selectionBox.height, cursor: 'nesw-resize' },
                  { key: 'w', x: selectionBox.x, y: selectionBox.y + selectionBox.height / 2, cursor: 'ew-resize' },
                ].map((h) => (
                  <rect
                    key={h.key}
                    x={h.x - 4 / zoom}
                    y={h.y - 4 / zoom}
                    width={8 / zoom}
                    height={8 / zoom}
                    fill="#FFFFFF"
                    stroke="#2680EB"
                    strokeWidth={1.5 / zoom}
                    style={{ cursor: h.cursor }}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      setDrag({
                        type: 'resize',
                        handle: h.key,
                        startBox: selectionBox,
                        boxRotation: selectionBoxRotation,
                        initialObjects: objects,
                      });
                    }}
                  />
                ))}
              </g>
            );
          })()}

          {/* Dedicated Rotate Tool (R) Pivot Target & Active Lever Overlay */}
          {activeTool === 'rotate' && selectionBox && selectionPivot && (() => {
            const boxCx = selectionBox.x + selectionBox.width / 2;
            const boxCy = selectionBox.y + selectionBox.height / 2;
            const rotTransform = selectionBoxRotation
              ? `rotate(${selectionBoxRotation} ${boxCx} ${boxCy})`
              : undefined;
            return (
              <g className="pointer-events-none">
                <rect
                  x={selectionBox.x}
                  y={selectionBox.y}
                  width={selectionBox.width}
                  height={selectionBox.height}
                  fill="none"
                  stroke="#2680EB"
                  strokeWidth={1.3 / zoom}
                  transform={rotTransform}
                />
                {rotateGuide && (
                  <>
                    <line
                      x1={rotateGuide.cx}
                      y1={rotateGuide.cy}
                      x2={rotateGuide.startPt.x}
                      y2={rotateGuide.startPt.y}
                      stroke="#A0A0A0"
                      strokeWidth={1 / zoom}
                      strokeDasharray={`${4 / zoom} ${3 / zoom}`}
                    />
                    <line
                      x1={rotateGuide.cx}
                      y1={rotateGuide.cy}
                      x2={rotateGuide.currPt.x}
                      y2={rotateGuide.currPt.y}
                      stroke="#FF9A00"
                      strokeWidth={1.3 / zoom}
                      strokeDasharray={`${4 / zoom} ${3 / zoom}`}
                    />
                  </>
                )}
                {/* Adobe Illustrator style Cyan/Blue Crosshair Pivot Target */}
                <g data-testid="rotate-pivot-target">
                  <circle
                    cx={selectionPivot.x}
                    cy={selectionPivot.y}
                    r={6 / zoom}
                    fill="rgba(38, 128, 235, 0.14)"
                    stroke="#00D2FF"
                    strokeWidth={1.5 / zoom}
                  />
                  <line
                    x1={selectionPivot.x - 10 / zoom}
                    y1={selectionPivot.y}
                    x2={selectionPivot.x + 10 / zoom}
                    y2={selectionPivot.y}
                    stroke="#2680EB"
                    strokeWidth={1.4 / zoom}
                  />
                  <line
                    x1={selectionPivot.x}
                    y1={selectionPivot.y - 10 / zoom}
                    x2={selectionPivot.x}
                    y2={selectionPivot.y + 10 / zoom}
                    stroke="#2680EB"
                    strokeWidth={1.4 / zoom}
                  />
                  <circle
                    cx={selectionPivot.x}
                    cy={selectionPivot.y}
                    r={1.8 / zoom}
                    fill="#FF9A00"
                  />
                </g>
              </g>
            );
          })()}

          {/* Center Pivot Crosshair during Bounding Box Rotation */}
          {activeTool !== 'rotate' && rotateGuide && (
            <g className="pointer-events-none">
              <line
                x1={rotateGuide.cx - 8 / zoom}
                y1={rotateGuide.cy}
                x2={rotateGuide.cx + 8 / zoom}
                y2={rotateGuide.cy}
                stroke="#2680EB"
                strokeWidth={1.3 / zoom}
              />
              <line
                x1={rotateGuide.cx}
                y1={rotateGuide.cy - 8 / zoom}
                x2={rotateGuide.cx}
                y2={rotateGuide.cy + 8 / zoom}
                stroke="#2680EB"
                strokeWidth={1.3 / zoom}
              />
              <circle
                cx={rotateGuide.cx}
                cy={rotateGuide.cy}
                r={4 / zoom}
                fill="none"
                stroke="#2680EB"
                strokeWidth={1.3 / zoom}
              />
            </g>
          )}

          {/* Live Corner Radius Widgets (Illustrator style on selected rectangle) */}
          {(activeTool === 'select' || activeTool === 'groupSelect') && singleSelected && singleSelected.type === 'rect' && singleSelected.width > 24 && singleSelected.height > 24 && (() => {
            const offset = Math.max(11 / zoom, Math.min(singleSelected.rx + 7 / zoom, Math.min(singleSelected.width, singleSelected.height) / 2 - 4 / zoom));
            const corners: Array<{ id: 'nw' | 'ne' | 'se' | 'sw'; cx: number; cy: number }> = [
              { id: 'nw', cx: singleSelected.x + offset, cy: singleSelected.y + offset },
              { id: 'ne', cx: singleSelected.x + singleSelected.width - offset, cy: singleSelected.y + offset },
              { id: 'se', cx: singleSelected.x + singleSelected.width - offset, cy: singleSelected.y + singleSelected.height - offset },
              { id: 'sw', cx: singleSelected.x + offset, cy: singleSelected.y + singleSelected.height - offset },
            ];
            return (
              <g>
                {corners.map((c) => (
                  <g
                    key={c.id}
                    style={{ cursor: 'pointer' }}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      setDrag({
                        type: 'cornerRadius',
                        objectId: singleSelected.id,
                        rectX: singleSelected.x,
                        rectY: singleSelected.y,
                        rectW: singleSelected.width,
                        rectH: singleSelected.height,
                        corner: c.id,
                        initialObjects: objects,
                      });
                    }}
                  >
                    <circle
                      cx={c.cx}
                      cy={c.cy}
                      r={4.5 / zoom}
                      fill="#FFFFFF"
                      stroke="#2F80ED"
                      strokeWidth={1.4 / zoom}
                    />
                    <circle cx={c.cx} cy={c.cy} r={1.5 / zoom} fill="#2F80ED" />
                  </g>
                ))}
              </g>
            );
          })()}

          {/* Direct Selection Anchor Points, Segment Hit Targets & Bezier Handles */}
          {activeTool === 'direct' && singleSelected && singleSelected.type === 'path' && (
            <g>
              <path
                d={pointsToSvgPath(singleSelected.points, singleSelected.closed)}
                fill="none"
                stroke="#2F80ED"
                strokeWidth={1 / zoom}
                className="pointer-events-none"
              />
              {/* Double-click path segments to insert anchor point */}
              {singleSelected.points.map((pt, idx) => {
                const nextIdx = (idx + 1) % singleSelected.points.length;
                if (!singleSelected.closed && nextIdx === 0) return null;
                const nextPt = singleSelected.points[nextIdx];
                const segD = pointsToSvgPath([pt, nextPt], false);
                return (
                  <path
                    key={`seg_${idx}`}
                    d={segD}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={10 / zoom}
                    style={{ cursor: 'copy' }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      const updated = insertAnchorPoint(singleSelected, idx);
                      onCommitObjects(objects.map((o) => (o.id === singleSelected.id ? updated : o)));
                      onSelectAnchor({ objectId: singleSelected.id, pointIdx: idx + 1 });
                    }}
                  />
                );
              })}
              {singleSelected.points.map((pt, idx) => {
                const isAnchorSel =
                  (selectedAnchor?.objectId === singleSelected.id && selectedAnchor.pointIdx === idx) ||
                  selectedAnchors.some((a) => a.objectId === singleSelected.id && a.pointIdx === idx);
                return (
                  <g key={idx}>
                    {pt.handleIn && (
                      <>
                        <line
                          x1={pt.x}
                          y1={pt.y}
                          x2={pt.x + pt.handleIn.dx}
                          y2={pt.y + pt.handleIn.dy}
                          stroke="#60A5FA"
                          strokeWidth={1 / zoom}
                        />
                        <circle
                          cx={pt.x + pt.handleIn.dx}
                          cy={pt.y + pt.handleIn.dy}
                          r={3.5 / zoom}
                          fill="#2F80ED"
                          stroke="#FFFFFF"
                          strokeWidth={1 / zoom}
                          style={{ cursor: 'pointer' }}
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            const startPt = toArtboardCoords(e.clientX, e.clientY, false);
                            onSelectAnchor({ objectId: singleSelected.id, pointIdx: idx });
                            setDrag({
                              type: 'anchor',
                              objectId: singleSelected.id,
                              pointIdx: idx,
                              kind: 'in',
                              startPt,
                              initialObjects: objects,
                            });
                          }}
                        />
                      </>
                    )}
                    {pt.handleOut && (
                      <>
                        <line
                          x1={pt.x}
                          y1={pt.y}
                          x2={pt.x + pt.handleOut.dx}
                          y2={pt.y + pt.handleOut.dy}
                          stroke="#60A5FA"
                          strokeWidth={1 / zoom}
                        />
                        <circle
                          cx={pt.x + pt.handleOut.dx}
                          cy={pt.y + pt.handleOut.dy}
                          r={3.5 / zoom}
                          fill="#2F80ED"
                          stroke="#FFFFFF"
                          strokeWidth={1 / zoom}
                          style={{ cursor: 'pointer' }}
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            const startPt = toArtboardCoords(e.clientX, e.clientY, false);
                            onSelectAnchor({ objectId: singleSelected.id, pointIdx: idx });
                            setDrag({
                              type: 'anchor',
                              objectId: singleSelected.id,
                              pointIdx: idx,
                              kind: 'out',
                              startPt,
                              initialObjects: objects,
                            });
                          }}
                        />
                      </>
                    )}
                    <rect
                      x={pt.x - 4 / zoom}
                      y={pt.y - 4 / zoom}
                      width={8 / zoom}
                      height={8 / zoom}
                      fill={isAnchorSel ? '#2F80ED' : '#FFFFFF'}
                      stroke={isAnchorSel ? '#FFFFFF' : '#2F80ED'}
                      strokeWidth={1.5 / zoom}
                      style={{ cursor: 'move' }}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        const startPt = toArtboardCoords(e.clientX, e.clientY, false);
                        if (e.shiftKey) {
                          const exists = selectedAnchors.some(
                            (a) => a.objectId === singleSelected.id && a.pointIdx === idx
                          );
                          const nextList = exists
                            ? selectedAnchors.filter(
                                (a) => !(a.objectId === singleSelected.id && a.pointIdx === idx)
                              )
                            : [...selectedAnchors, { objectId: singleSelected.id, pointIdx: idx }];
                          onSelectAnchors?.(nextList);
                        } else if (
                          !selectedAnchors.some(
                            (a) => a.objectId === singleSelected.id && a.pointIdx === idx
                          )
                        ) {
                          onSelectAnchors?.([{ objectId: singleSelected.id, pointIdx: idx }]);
                        }
                        onSelectAnchor({ objectId: singleSelected.id, pointIdx: idx });
                        setDrag({
                          type: 'anchor',
                          objectId: singleSelected.id,
                          pointIdx: idx,
                          kind: 'point',
                          startPt,
                          initialObjects: objects,
                        });
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        const updated = toggleAnchorSmooth(singleSelected, idx);
                        onCommitObjects(objects.map((o) => (o.id === singleSelected.id ? updated : o)));
                      }}
                    />
                  </g>
                );
              })}
            </g>
          )}

          {/* Scissors Tool (C) Interactive Segment Cut Targets */}
          {activeTool === 'scissors' &&
            visibleObjects
              .filter((o): o is VectorPath => o.type === 'path' && !isObjectLocked(o))
              .map((pathObj) =>
                pathObj.points.map((pt, idx) => {
                  const nextIdx = (idx + 1) % pathObj.points.length;
                  if (!pathObj.closed && nextIdx === 0) return null;
                  const nextPt = pathObj.points[nextIdx];
                  const segD = pointsToSvgPath([pt, nextPt], false);
                  return (
                    <path
                      key={`cut_${pathObj.id}_${idx}`}
                      d={segD}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={12 / zoom}
                      style={{ cursor: 'crosshair' }}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        const cutParts = splitPathAtSegment(pathObj, idx);
                        const nextList = objects.flatMap((o) =>
                          o.id === pathObj.id ? cutParts : [o]
                        );
                        onCommitObjects(nextList, cutParts.map((p) => p.id));
                      }}
                    />
                  );
                })
              )}

          {/* Interactive Gradient Annotator Bar (Gradient Tool U) */}
          {activeTool === 'gradient' && singleSelected && (() => {
            const b = getObjectBounds(singleSelected);
            const cx = b.x + b.width / 2;
            const cy = b.y + b.height / 2;
            const angle = singleSelected.gradient?.angle ?? 90;
            const rad = ((angle - 90) * Math.PI) / 180;
            const len = Math.max(40, Math.min(b.width, b.height) * 0.45);
            const x1 = cx - Math.cos(rad) * len;
            const y1 = cy - Math.sin(rad) * len;
            const x2 = cx + Math.cos(rad) * len;
            const y2 = cy + Math.sin(rad) * len;
            const stops = singleSelected.gradient?.stops ?? [];
            const c1 = stops[0]?.color ?? singleSelected.fill ?? '#2F80ED';
            const c2 = stops[stops.length - 1]?.color ?? '#F97316';
            return (
              <g className="pointer-events-none">
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="#FFFFFF"
                  strokeWidth={2.5 / zoom}
                />
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="#2F80ED"
                  strokeWidth={1.2 / zoom}
                />
                <circle
                  cx={x1}
                  cy={y1}
                  r={5 / zoom}
                  fill={c1}
                  stroke="#FFFFFF"
                  strokeWidth={1.5 / zoom}
                />
                <circle
                  cx={x2}
                  cy={y2}
                  r={5 / zoom}
                  fill={c2}
                  stroke="#FF9A00"
                  strokeWidth={1.5 / zoom}
                />
              </g>
            );
          })()}

          {/* Shape Builder Live Planar Region Highlights & Drag Trail */}
          {activeTool === 'shapeBuilder' && shapeBuilderRegions.length > 0 && (
            <g className="pointer-events-none">
              {shapeBuilderRegions.map((reg) => {
                const isPicked = drag.type === 'shapeBuilder' && drag.pickedIds.includes(reg.id);
                const isHovered = hoveredRegionId === reg.id;
                const isErase = drag.type === 'shapeBuilder' && drag.altKey;
                return (
                  <path
                    key={reg.id}
                    d={reg.svgD}
                    fillRule={reg.holes?.length ? 'evenodd' : undefined}
                    fill={
                      isPicked
                        ? isErase
                          ? 'rgba(239, 68, 68, 0.35)'
                          : 'rgba(47, 128, 237, 0.35)'
                        : isHovered
                        ? 'rgba(56, 189, 248, 0.25)'
                        : 'transparent'
                    }
                    stroke={isPicked ? (isErase ? '#EF4444' : '#2F80ED') : isHovered ? '#38BDF8' : 'rgba(56, 189, 248, 0.45)'}
                    strokeWidth={(isPicked || isHovered ? 2 : 1) / zoom}
                    strokeDasharray={isPicked || isHovered ? undefined : `${3 / zoom} ${2 / zoom}`}
                  />
                );
              })}
              {drag.type === 'shapeBuilder' && drag.trail.length > 1 && (
                <polyline
                  points={drag.trail.map((p) => `${p.x},${p.y}`).join(' ')}
                  fill="none"
                  stroke={drag.altKey ? '#EF4444' : '#2F80ED'}
                  strokeWidth={2.5 / zoom}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </g>
          )}

          {/* Knife Tool Live Slice Line */}
          {drag.type === 'knife' && drag.points.length > 1 && (
            <polyline
              points={drag.points.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="none"
              stroke="#EF4444"
              strokeWidth={2 / zoom}
              strokeDasharray={`${5 / zoom} ${3 / zoom}`}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="pointer-events-none"
            />
          )}

          {/* Eraser Tool Brush Trail & Live Cursor Preview */}
          {drag.type === 'eraser' && drag.points.length >= 1 && (
            <polyline
              points={drag.points.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="none"
              stroke="rgba(239, 68, 68, 0.38)"
              strokeWidth={eraserSize * 2}
              strokeLinecap={eraserShape === 'circle' ? 'round' : 'square'}
              strokeLinejoin={eraserShape === 'circle' ? 'round' : 'miter'}
              className="pointer-events-none"
            />
          )}
          {activeTool === 'eraser' && hoverPt && (
            eraserShape === 'circle' ? (
              <circle
                cx={hoverPt.x}
                cy={hoverPt.y}
                r={eraserSize}
                fill="rgba(239, 68, 68, 0.14)"
                stroke="#EF4444"
                strokeWidth={1.5 / zoom}
                className="pointer-events-none"
              />
            ) : (
              <rect
                x={hoverPt.x - eraserSize}
                y={hoverPt.y - eraserSize}
                width={eraserSize * 2}
                height={eraserSize * 2}
                fill="rgba(239, 68, 68, 0.14)"
                stroke="#EF4444"
                strokeWidth={1.5 / zoom}
                className="pointer-events-none"
              />
            )
          )}

          {/* Blend Tool First Object Highlight & Live Blend Spine */}
          {activeTool === 'blend' && blendFirstId && (() => {
            const firstObj = objects.find((o) => o.id === blendFirstId);
            if (!firstObj) return null;
            const b = getObjectBounds(firstObj);
            return (
              <rect
                x={b.x - 4 / zoom}
                y={b.y - 4 / zoom}
                width={b.width + 8 / zoom}
                height={b.height + 8 / zoom}
                fill="none"
                stroke="#FF9A00"
                strokeWidth={2 / zoom}
                strokeDasharray={`${5 / zoom} ${3 / zoom}`}
                className="pointer-events-none"
              />
            );
          })()}
          {(() => {
            const selBlendId = selectedObjects.find((o) => Boolean(o.blendMeta))?.blendMeta?.blendId;
            if (!selBlendId) return null;
            const sObj = objects.find((o) => o.blendMeta?.blendId === selBlendId && o.blendMeta.role === 'start');
            const eObj = objects.find((o) => o.blendMeta?.blendId === selBlendId && o.blendMeta.role === 'end');
            if (!sObj || !eObj) return null;
            const sb = getObjectBounds(sObj);
            const eb = getObjectBounds(eObj);
            return (
              <line
                x1={sb.x + sb.width / 2}
                y1={sb.y + sb.height / 2}
                x2={eb.x + eb.width / 2}
                y2={eb.y + eb.height / 2}
                stroke="#38BDF8"
                strokeWidth={1.5 / zoom}
                strokeDasharray={`${5 / zoom} ${3 / zoom}`}
                className="pointer-events-none"
              />
            );
          })()}
          {/* Width Tool (Shift+W) Interactive Width Handles & Hover Spine Marker */}
          {activeTool === 'width' && (() => {
            const targetObjs =
              selectedObjects.filter((o) => o.type !== 'text' && !isObjectLocked(o)).length > 0
                ? selectedObjects.filter((o) => o.type !== 'text' && !isObjectLocked(o))
                : widthHover
                ? objects.filter((o) => o.id === widthHover.objectId)
                : [];
            return (
              <g>
                {targetObjs.map((tObj) => {
                  const conv = convertObjectToPath(tObj);
                  const spine = samplePathWithArcLength(conv.points, conv.closed, 16);
                  if (spine.length < 2) return null;
                  const b = getObjectBounds(tObj);
                  const rcx = b.x + b.width / 2;
                  const rcy = b.y + b.height / 2;
                  const rotTransform = tObj.rotation ? `rotate(${tObj.rotation} ${rcx} ${rcy})` : undefined;
                  const profile = tObj.widthProfile ?? [];
                  return (
                    <g key={`wh_${tObj.id}`} transform={rotTransform}>
                      <path
                        d={pathToSvgD(conv)}
                        fill="none"
                        stroke="#06B6D4"
                        strokeWidth={1 / zoom}
                        strokeDasharray={`${3 / zoom} ${2 / zoom}`}
                        className="pointer-events-none"
                      />
                      {profile.map((wp) => {
                        const sIdx = Math.min(
                          spine.length - 1,
                          Math.max(0, Math.round(wp.t * (spine.length - 1)))
                        );
                        const s = spine[sIdx];
                        const lx = s.x + s.nx * wp.widthLeft;
                        const ly = s.y + s.ny * wp.widthLeft;
                        const rx = s.x - s.nx * wp.widthRight;
                        const ry = s.y - s.ny * wp.widthRight;
                        const startHandleDrag = (e: React.MouseEvent, side: 'left' | 'right') => {
                          e.stopPropagation();
                          if (e.altKey) {
                            const nextProfile = removeWidthPoint(tObj.widthProfile, wp.id);
                            onCommitObjects(
                              objects.map((o) =>
                                o.id === tObj.id ? { ...o, widthProfile: nextProfile } : o
                              )
                            );
                            return;
                          }
                          setDrag({
                            type: 'widthEdit',
                            objectId: tObj.id,
                            pointId: wp.id,
                            t: wp.t,
                            nx: s.nx,
                            ny: s.ny,
                            cx: s.x,
                            cy: s.y,
                            side,
                            initialObjects: objects,
                          });
                        };
                        return (
                          <g key={wp.id}>
                            <line
                              x1={lx}
                              y1={ly}
                              x2={rx}
                              y2={ry}
                              stroke="#22D3EE"
                              strokeWidth={1.25 / zoom}
                              className="pointer-events-none"
                            />
                            <circle
                              cx={s.x}
                              cy={s.y}
                              r={3 / zoom}
                              fill="#22D3EE"
                              stroke="#0F172A"
                              strokeWidth={1 / zoom}
                              className="pointer-events-none"
                            />
                            <circle
                              cx={lx}
                              cy={ly}
                              r={4.5 / zoom}
                              fill="#FFFFFF"
                              stroke="#06B6D4"
                              strokeWidth={1.5 / zoom}
                              style={{ cursor: 'pointer' }}
                              onMouseDown={(e) => startHandleDrag(e, 'left')}
                            />
                            <circle
                              cx={rx}
                              cy={ry}
                              r={4.5 / zoom}
                              fill="#FFFFFF"
                              stroke="#06B6D4"
                              strokeWidth={1.5 / zoom}
                              style={{ cursor: 'pointer' }}
                              onMouseDown={(e) => startHandleDrag(e, 'right')}
                            />
                          </g>
                        );
                      })}
                      {widthHover && widthHover.objectId === tObj.id && (
                        <g className="pointer-events-none">
                          <line
                            x1={widthHover.x + widthHover.nx * widthHover.leftWidth}
                            y1={widthHover.y + widthHover.ny * widthHover.leftWidth}
                            x2={widthHover.x - widthHover.nx * widthHover.rightWidth}
                            y2={widthHover.y - widthHover.ny * widthHover.rightWidth}
                            stroke="#FF9A00"
                            strokeWidth={1.5 / zoom}
                          />
                          <circle
                            cx={widthHover.x}
                            cy={widthHover.y}
                            r={3.5 / zoom}
                            fill="#FF9A00"
                            stroke="#FFFFFF"
                            strokeWidth={1 / zoom}
                          />
                        </g>
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })()}

          {/* Live Paint Tool (Shift+L) Face & Candidate Region Highlights */}
          {activeTool === 'livePaint' && (
            <g className="pointer-events-none">
              {visibleObjects
                .filter((o): o is VectorPath => o.type === 'path' && o.livePaintMeta?.role === 'face')
                .map((face) => {
                  const isHover = hoveredLiveFaceId === face.id;
                  return (
                    <path
                      key={`lph_${face.id}`}
                      d={pathToSvgD(face)}
                      fillRule={face.holes?.length ? 'evenodd' : undefined}
                      fill={isHover ? 'rgba(56, 189, 248, 0.25)' : 'none'}
                      stroke={isHover ? '#FF9A00' : 'rgba(56, 189, 248, 0.45)'}
                      strokeWidth={(isHover ? 2.5 : 1) / zoom}
                    />
                  );
                })}
              {shapeBuilderRegions.map((reg) => {
                const isHover = hoveredRegionId === reg.id;
                return (
                  <path
                    key={`lp_cand_${reg.id}`}
                    d={reg.svgD}
                    fillRule={reg.holes?.length ? 'evenodd' : undefined}
                    fill={isHover ? 'rgba(255, 154, 0, 0.22)' : 'none'}
                    stroke={isHover ? '#FF9A00' : 'rgba(56, 189, 248, 0.5)'}
                    strokeWidth={(isHover ? 2 : 1) / zoom}
                    strokeDasharray={isHover ? undefined : `${3 / zoom} ${2 / zoom}`}
                  />
                );
              })}
            </g>
          )}

          {/* Free Transform & Perspective Quad Cage Overlay (E) */}
          {activeTool === 'freeTransform' && selectionBox && (() => {
            const activeQuad = liveFreeQuad ? liveFreeQuad.quad : boxToQuad(selectionBox);
            const quadBaseBox = liveFreeQuad ? liveFreeQuad.srcBox : selectionBox;
            const quadInitial = liveFreeQuad ? liveFreeQuad.initialObjects : objects;
            const edges: Array<{ key: 'n' | 'e' | 's' | 'w'; x: number; y: number; cursor: string }> = [
              { key: 'n', x: (activeQuad[0].x + activeQuad[1].x) / 2, y: (activeQuad[0].y + activeQuad[1].y) / 2, cursor: 'ew-resize' },
              { key: 'e', x: (activeQuad[1].x + activeQuad[2].x) / 2, y: (activeQuad[1].y + activeQuad[2].y) / 2, cursor: 'ns-resize' },
              { key: 's', x: (activeQuad[2].x + activeQuad[3].x) / 2, y: (activeQuad[2].y + activeQuad[3].y) / 2, cursor: 'ew-resize' },
              { key: 'w', x: (activeQuad[3].x + activeQuad[0].x) / 2, y: (activeQuad[3].y + activeQuad[0].y) / 2, cursor: 'ns-resize' },
            ];
            return (
              <g>
                <polygon
                  points={activeQuad.map((q) => `${q.x},${q.y}`).join(' ')}
                  fill="rgba(56, 189, 248, 0.06)"
                  stroke="#FF9A00"
                  strokeWidth={1.6 / zoom}
                  strokeDasharray={`${5 / zoom} ${3 / zoom}`}
                  className="pointer-events-none"
                />
                {edges.map((ed) => (
                  <rect
                    key={ed.key}
                    x={ed.x - 3.5 / zoom}
                    y={ed.y - 3.5 / zoom}
                    width={7 / zoom}
                    height={7 / zoom}
                    fill="#FF9A00"
                    stroke="#FFFFFF"
                    strokeWidth={1.2 / zoom}
                    style={{ cursor: ed.cursor }}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      const pt = toArtboardCoords(e.clientX, e.clientY, false);
                      setDrag({
                        type: 'freeQuad',
                        srcBox: quadBaseBox,
                        startQuad: activeQuad,
                        startPt: pt,
                        cornerIdx: -1,
                        edge: ed.key,
                        initialObjects: quadInitial,
                      });
                    }}
                  />
                ))}
                {/* Outer corner rotate zones for Free Transform Tool (E) just like Illustrator */}
                {activeQuad.map((corner, cIdx) => {
                  const center = {
                    x: (activeQuad[0].x + activeQuad[2].x) / 2,
                    y: (activeQuad[0].y + activeQuad[2].y) / 2,
                  };
                  const vx = corner.x - center.x;
                  const vy = corner.y - center.y;
                  const len = Math.max(1, Math.hypot(vx, vy));
                  const ox = corner.x + (vx / len) * (13 / zoom);
                  const oy = corner.y + (vy / len) * (13 / zoom);
                  const cDeg = [-45, 45, 135, -135][cIdx] ?? 0;
                  return (
                    <rect
                      key={`ft_rot_${cIdx}`}
                      x={ox - 9 / zoom}
                      y={oy - 9 / zoom}
                      width={18 / zoom}
                      height={18 / zoom}
                      fill="transparent"
                      style={{ cursor: makeRotateCursor(cDeg) }}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        const pt = toArtboardCoords(e.clientX, e.clientY, false);
                        rotateLastDeltaRef.current = 0;
                        setDrag({
                          type: 'rotate',
                          cx: center.x,
                          cy: center.y,
                          startAngle: (Math.atan2(pt.y - center.y, pt.x - center.x) * 180) / Math.PI,
                          startPt: pt,
                          initialObjects: quadInitial,
                          singleInitialRotation: selectedObjects.length === 1 ? selectedObjects[0].rotation ?? 0 : null,
                        });
                      }}
                    />
                  );
                })}
                {activeQuad.map((corner, cIdx) => (
                  <rect
                    key={cIdx}
                    data-testid={`ft-corner-${cIdx}`}
                    x={corner.x - 5 / zoom}
                    y={corner.y - 5 / zoom}
                    width={10 / zoom}
                    height={10 / zoom}
                    fill="#FFFFFF"
                    stroke="#FF9A00"
                    strokeWidth={1.8 / zoom}
                    style={{ cursor: 'crosshair' }}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      const pt = toArtboardCoords(e.clientX, e.clientY, false);
                      setDrag({
                        type: 'freeQuad',
                        srcBox: quadBaseBox,
                        startQuad: activeQuad,
                        startPt: pt,
                        cornerIdx: cIdx as 0 | 1 | 2 | 3,
                        initialObjects: quadInitial,
                      });
                    }}
                  />
                ))}
              </g>
            );
          })()}

          {/* Envelope Mesh Interactive Lattice Handles */}
          {singleSelected?.envelope?.mode === 'mesh' && (() => {
            const env = singleSelected.envelope;
            const pts = env.controlPoints;
            const lines: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
            for (let r = 0; r < env.rows; r++) {
              for (let c = 0; c < env.cols; c++) {
                const p = pts[r * env.cols + c];
                if (!p) continue;
                if (c + 1 < env.cols) {
                  const pr = pts[r * env.cols + c + 1];
                  if (pr) lines.push({ x1: p.x, y1: p.y, x2: pr.x, y2: pr.y });
                }
                if (r + 1 < env.rows) {
                  const pb = pts[(r + 1) * env.cols + c];
                  if (pb) lines.push({ x1: p.x, y1: p.y, x2: pb.x, y2: pb.y });
                }
              }
            }
            return (
              <g>
                {lines.map((ln, idx) => (
                  <line
                    key={idx}
                    x1={ln.x1}
                    y1={ln.y1}
                    x2={ln.x2}
                    y2={ln.y2}
                    stroke="#2680EB"
                    strokeWidth={1.25 / zoom}
                    strokeDasharray={`${4 / zoom} ${2 / zoom}`}
                    className="pointer-events-none"
                  />
                ))}
                {pts.map((cp, idx) => (
                  <circle
                    key={idx}
                    data-testid={`envelope-node-${idx}`}
                    cx={cp.x}
                    cy={cp.y}
                    r={5 / zoom}
                    fill="#FFFFFF"
                    stroke="#2680EB"
                    strokeWidth={1.8 / zoom}
                    style={{ cursor: 'move' }}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      setDrag({
                        type: 'envelopeNode',
                        objectId: singleSelected.id,
                        pointIdx: idx,
                        initialObjects: objects,
                      });
                    }}
                  />
                ))}
              </g>
            );
          })()}

          {/* Gradient Mesh Interactive Wireframe & Color Nodes (Shift+U) */}
          {singleSelected?.gradientMesh && (activeTool === 'gradientMesh' || activeTool === 'select') && (() => {
            const gm = singleSelected.gradientMesh;
            const b = getObjectBounds(singleSelected);
            const rcx = b.x + b.width / 2;
            const rcy = b.y + b.height / 2;
            const rotTransform = singleSelected.rotation ? `rotate(${singleSelected.rotation} ${rcx} ${rcy})` : undefined;
            const getNode = (r: number, c: number) => gm.nodes.find((n) => n.row === r && n.col === c);
            const lines: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
            for (let r = 0; r < gm.rows; r++) {
              for (let c = 0; c < gm.cols; c++) {
                const n = getNode(r, c);
                if (!n) continue;
                if (c + 1 < gm.cols) {
                  const nr = getNode(r, c + 1);
                  if (nr) lines.push({ x1: n.x, y1: n.y, x2: nr.x, y2: nr.y });
                }
                if (r + 1 < gm.rows) {
                  const nb = getNode(r + 1, c);
                  if (nb) lines.push({ x1: n.x, y1: n.y, x2: nb.x, y2: nb.y });
                }
              }
            }
            return (
              <g transform={rotTransform}>
                {lines.map((ln, idx) => (
                  <line
                    key={idx}
                    x1={ln.x1}
                    y1={ln.y1}
                    x2={ln.x2}
                    y2={ln.y2}
                    stroke="#F97316"
                    strokeWidth={1.25 / zoom}
                    strokeDasharray={`${3 / zoom} ${2 / zoom}`}
                    className="pointer-events-none"
                  />
                ))}
                {gm.nodes.map((node) => {
                  const isSelNode = selectedMeshNodeId === node.id;
                  return (
                    <circle
                      key={node.id}
                      data-testid={`mesh-node-${node.id}`}
                      cx={node.x}
                      cy={node.y}
                      r={(isSelNode ? 6.5 : 5) / zoom}
                      fill={node.color}
                      stroke={isSelNode ? '#FFFFFF' : '#111827'}
                      strokeWidth={(isSelNode ? 2.4 : 1.5) / zoom}
                      style={{ cursor: 'move' }}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        onSelectMeshNode(node.id);
                        setDrag({
                          type: 'meshNode',
                          objectId: singleSelected.id,
                          nodeId: node.id,
                          initialObjects: objects,
                        });
                      }}
                    />
                  );
                })}
              </g>
            );
          })()}

          {/* Liquify Brush Live Cursor Preview (Shift+R) */}
          {activeTool === 'liquify' && hoverPt && (
            <g className="pointer-events-none">
              <circle
                cx={hoverPt.x}
                cy={hoverPt.y}
                r={liquifyRadius}
                fill="rgba(255, 154, 0, 0.08)"
                stroke="#FF9A00"
                strokeWidth={1.6 / zoom}
                strokeDasharray={`${5 / zoom} ${3 / zoom}`}
              />
              <circle
                cx={hoverPt.x}
                cy={hoverPt.y}
                r={Math.max(2, (liquifyRadius * liquifyIntensity) / 140)}
                fill="none"
                stroke="#38BDF8"
                strokeWidth={1.2 / zoom}
              />
            </g>
          )}

          {/* Measure & Dimension Tool Interactive Overlay */}
          {activeTool === 'measure' && lastMeasure && (() => {
            const { p1, p2 } = lastMeasure;
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const distPx = Math.hypot(dx, dy);
            if (distPx < 1) return null;
            const midX = (p1.x + p2.x) / 2;
            const midY = (p1.y + p2.y) / 2;
            const unitLbl = UNIT_LABELS[printSettings.unit];
            const distTxt = `${formatUnitValue(distPx, printSettings.unit)} ${unitLbl}`;
            return (
              <g className="pointer-events-none">
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p1.y}
                  stroke="#38BDF8"
                  strokeOpacity={0.4}
                  strokeWidth={1 / zoom}
                  strokeDasharray={`${3 / zoom} ${3 / zoom}`}
                />
                <line
                  x1={p2.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke="#38BDF8"
                  strokeOpacity={0.4}
                  strokeWidth={1 / zoom}
                  strokeDasharray={`${3 / zoom} ${3 / zoom}`}
                />
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke="#06B6D4"
                  strokeWidth={1.8 / zoom}
                />
                <circle cx={p1.x} cy={p1.y} r={4 / zoom} fill="#06B6D4" stroke="#FFFFFF" strokeWidth={1.2 / zoom} />
                <circle cx={p2.x} cy={p2.y} r={4 / zoom} fill="#06B6D4" stroke="#FFFFFF" strokeWidth={1.2 / zoom} />
                <g transform={`translate(${midX}, ${midY - 14 / zoom}) scale(${1 / zoom})`}>
                  <rect x={-44} y={-11} width={88} height={20} rx={4} fill="#0F172A" stroke="#06B6D4" strokeWidth={1} />
                  <text
                    x={0}
                    y={3}
                    textAnchor="middle"
                    fill="#E0F2FE"
                    fontSize={10}
                    fontWeight="600"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {distTxt}
                  </text>
                </g>
              </g>
            );
          })()}

          {/* Remote Real-Time Collaborator Selections & Live Cursors */}
          {remoteParticipants
            ?.filter((p) => p.clientId !== localCollabClientId)
            .map((p) => {
              const remoteSelectedObjs =
                p.selectedIds.length > 0
                  ? objects.filter((o) => p.selectedIds.includes(o.id))
                  : [];
              const remoteBounds =
                remoteSelectedObjs.length > 0 ? getMultiBounds(remoteSelectedObjs) : null;
              return (
                <g key={p.clientId} pointerEvents="none">
                  {remoteBounds && (
                    <rect
                      x={remoteBounds.x - 2 / zoom}
                      y={remoteBounds.y - 2 / zoom}
                      width={remoteBounds.width + 4 / zoom}
                      height={remoteBounds.height + 4 / zoom}
                      fill="none"
                      stroke={p.color}
                      strokeWidth={1.5 / zoom}
                      strokeDasharray={`${4 / zoom} ${3 / zoom}`}
                    />
                  )}
                  {p.cursorX !== null && p.cursorY !== null && (
                    <g transform={`translate(${p.cursorX}, ${p.cursorY}) scale(${1 / zoom})`}>
                      <path
                        d="M 0 0 L 0 16 L 4.5 12.2 L 8.2 19 L 10.6 17.8 L 6.9 11 L 12.2 11 Z"
                        fill={p.color}
                        stroke="#FFFFFF"
                        strokeWidth={1.2}
                        strokeLinejoin="round"
                      />
                      <rect
                        x={12}
                        y={14}
                        rx={4}
                        width={Math.max(54, p.displayName.length * 6.5 + 14)}
                        height={18}
                        fill={p.color}
                      />
                      <text
                        x={19}
                        y={26}
                        fill="#FFFFFF"
                        fontSize={10}
                        fontWeight="600"
                        fontFamily="Plus Jakarta Sans, sans-serif"
                      >
                        {p.displayName}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
        </svg>

        {editingTextId && (() => {
          const tObj = objects.find((o) => o.id === editingTextId);
          if (!tObj || tObj.type !== 'text') return null;
          const isArea = tObj.typeMode === 'area';
          const isPath = tObj.typeMode === 'onPath';
          const b = getObjectBounds(tObj);
          const editX = isPath ? b.x + b.width * 0.15 : tObj.x;
          const editY = isPath ? b.y + b.height / 2 - 18 : isArea ? tObj.y : tObj.y - tObj.fontSize;
          if (isArea || tObj.text.includes('\n')) {
            return (
              <textarea
                aria-label="Edit Teks Kanvas"
                value={editingTextValue}
                onChange={(e) => setEditingTextValue(e.target.value)}
                onBlur={commitInlineText}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    commitInlineText();
                  }
                  if (e.key === 'Escape') setEditingTextId(null);
                }}
                autoFocus
                rows={isArea ? 4 : 2}
                style={{
                  left: editX,
                  top: editY,
                  width: isArea ? Math.max(180, tObj.boxWidth ?? 240) : 260,
                  fontSize: Math.min(28, Math.max(13, tObj.fontSize)),
                  fontFamily: tObj.fontFamily,
                  fontWeight: tObj.fontWeight,
                }}
                className="absolute bg-[#141518]/95 text-white border border-[#2F80ED] rounded px-2 py-1 focus:outline-none shadow-xl resize"
              />
            );
          }
          return (
            <input
              aria-label="Edit Teks Kanvas"
              value={editingTextValue}
              onChange={(e) => setEditingTextValue(e.target.value)}
              onBlur={commitInlineText}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitInlineText();
                if (e.key === 'Escape') setEditingTextId(null);
              }}
              autoFocus
              style={{
                left: editX,
                top: editY,
                fontSize: Math.min(36, Math.max(14, tObj.fontSize)),
                fontFamily: tObj.fontFamily,
                fontWeight: tObj.fontWeight,
              }}
              className="absolute bg-[#141518]/95 text-white border border-[#2F80ED] rounded px-2 py-0.5 focus:outline-none min-w-[160px] shadow-xl"
            />
          );
        })()}
      </div>
      </div>

      {/* Right-Click Context Menu */}
      {contextMenu && (
        <div
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute z-40 w-56 bg-[#23252B] border border-[#32353D] rounded-lg shadow-2xl py-1.5 text-xs text-[#E5E7EB]"
        >
          <button
            type="button"
            onClick={() => {
              setContextMenu(null);
              onDuplicateSelected();
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#2F80ED] hover:text-white"
          >
            Duplikat (Ctrl+D)
          </button>
          {selectedIds.length >= 2 && (
            <>
              <button
                type="button"
                onClick={() => {
                  setContextMenu(null);
                  onGroupSelected();
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[#2F80ED] hover:text-white"
              >
                Group (Ctrl+G)
              </button>
              <button
                type="button"
                onClick={() => {
                  setContextMenu(null);
                  onMakeClippingMask();
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[#2F80ED] hover:text-white"
              >
                Buat Clipping Mask (Ctrl+7)
              </button>
            </>
          )}
          {selectedObjects.some((o) => Boolean(o.groupId)) && (
            <button
              type="button"
              onClick={() => {
                setContextMenu(null);
                onUngroupSelected();
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-[#2F80ED] hover:text-white"
            >
              Ungroup (Ctrl+Shift+G)
            </button>
          )}
          {selectedObjects.some((o) => Boolean(o.clipGroupId)) && (
            <button
              type="button"
              onClick={() => {
                setContextMenu(null);
                onReleaseClippingMask();
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-[#2F80ED] hover:text-white"
            >
              Lepas Clipping Mask (Ctrl+Alt+7)
            </button>
          )}
          {selectedIds.length === 1 && (
            <button
              type="button"
              onClick={() => {
                setContextMenu(null);
                onOffsetPath(12);
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-[#2F80ED] hover:text-white"
            >
              Offset Path (+12 px)
            </button>
          )}
          <div className="my-1 border-t border-[#32353D]" />
          <button
            type="button"
            onClick={() => {
              setContextMenu(null);
              onFlipSelected('horizontal');
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#2F80ED] hover:text-white"
          >
            Balik Horizontal (Flip H)
          </button>
          <button
            type="button"
            onClick={() => {
              setContextMenu(null);
              onFlipSelected('vertical');
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#2F80ED] hover:text-white"
          >
            Balik Vertikal (Flip V)
          </button>
          <div className="my-1 border-t border-[#32353D]" />
          <button
            type="button"
            onClick={() => {
              setContextMenu(null);
              onArrange('front');
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#2F80ED] hover:text-white"
          >
            Paling Depan (Bring to Front)
          </button>
          <button
            type="button"
            onClick={() => {
              setContextMenu(null);
              onArrange('forward');
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#2F80ED] hover:text-white"
          >
            Majukan 1 Tingkat
          </button>
          <button
            type="button"
            onClick={() => {
              setContextMenu(null);
              onArrange('backward');
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#2F80ED] hover:text-white"
          >
            Mundurkan 1 Tingkat
          </button>
          <button
            type="button"
            onClick={() => {
              setContextMenu(null);
              onArrange('back');
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#2F80ED] hover:text-white"
          >
            Paling Belakang (Send to Back)
          </button>
          <div className="my-1 border-t border-[#32353D]" />
          <button
            type="button"
            onClick={() => {
              setContextMenu(null);
              onDeleteSelected();
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-red-600 hover:text-white text-red-300"
          >
            Hapus Objek (Del)
          </button>
        </div>
      )}

      {/* Live Illustrator Measurement HUD near Cursor */}
      {hudBadge && (() => {
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect) return null;
        return (
          <div
            style={{
              left: Math.min(rect.width - 140, Math.max(8, hudBadge.clientX - rect.left + 16)),
              top: Math.min(rect.height - 32, Math.max(8, hudBadge.clientY - rect.top + 16)),
            }}
            className="absolute z-40 px-2 py-1 rounded bg-[#141518]/95 border border-[#3B3F4A] text-[10px] font-mono-num text-[#F3F4F6] shadow-lg pointer-events-none whitespace-nowrap"
          >
            {hudBadge.label}
          </div>
        );
      })()}

      {isolatedGroupId && (() => {
        const ancestors = getGroupAncestors(groups, isolatedGroupId);
        return (
          <div
            onMouseDown={(e) => e.stopPropagation()}
            className="absolute top-7 left-1/2 -translate-x-1/2 z-40 bg-[#1C1D21]/95 border border-[#FF9A00]/60 rounded-lg px-3 py-1.5 text-xs text-[#F3F4F6] shadow-xl flex items-center gap-2 whitespace-nowrap"
          >
            <button
              type="button"
              onClick={() => onIsolateGroup?.(null)}
              className="text-[#9CA3AF] hover:text-white transition-colors"
            >
              Kanvas
            </button>
            {ancestors.map((anc, idx) => {
              const isLast = idx === ancestors.length - 1;
              return (
                <React.Fragment key={anc.id}>
                  <span className="text-[#6B7280]">&gt;</span>
                  <button
                    type="button"
                    onClick={() => onIsolateGroup?.(anc.id)}
                    className={
                      isLast
                        ? 'text-[#FF9A00] font-semibold'
                        : 'text-[#D1D5DB] hover:text-white'
                    }
                  >
                    {anc.name}
                  </button>
                </React.Fragment>
              );
            })}
            <button
              type="button"
              onClick={() => onIsolateGroup?.(null)}
              className="ml-1 px-2 py-0.5 rounded bg-[#25272C] hover:bg-[#32353D] border border-[#3B3F4A] text-[11px] text-white"
            >
              Keluar (Esc)
            </button>
          </div>
        );
      })()}

      {Math.abs(viewRotationDeg) > 0.1 && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute top-7 right-3 z-40 bg-[#1C1D21]/95 border border-[#2F80ED]/60 rounded-lg px-2.5 py-1 text-[11px] text-[#E5E7EB] shadow-xl flex items-center gap-2 whitespace-nowrap"
        >
          <span className="font-mono-num text-[#60A5FA]">Kanvas {round2(viewRotationDeg)}°</span>
          <button
            type="button"
            onClick={() => onViewRotationChange?.(0)}
            className="px-1.5 py-0.5 rounded bg-[#25272C] hover:bg-[#2F80ED] text-white text-[10px]"
          >
            Reset 0°
          </button>
        </div>
      )}

      {(activeTool === 'pen' || activeTool === 'curvature') && penPoints.length > 0 && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-[#1C1D21]/95 border border-[#32353D] rounded-lg px-3 py-1.5 text-xs text-[#E5E7EB] shadow-lg pointer-events-none">
          Klik titik awal oranye untuk menutup {activeTool === 'curvature' ? 'kurva mulus' : 'path'} · Tekan Enter untuk selesai · Esc untuk batal
        </div>
      )}

      {activeTool === 'measure' && lastMeasure && Math.hypot(lastMeasure.p2.x - lastMeasure.p1.x, lastMeasure.p2.y - lastMeasure.p1.y) >= 4 && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-[#1C1D21]/95 border border-[#06B6D4]/60 rounded-lg px-3 py-1.5 text-xs text-[#E5E7EB] shadow-xl flex items-center gap-3 z-40"
        >
          <span className="font-mono-num text-[#38BDF8]">
            {formatUnitValue(
              Math.hypot(lastMeasure.p2.x - lastMeasure.p1.x, lastMeasure.p2.y - lastMeasure.p1.y),
              printSettings.unit
            )}{' '}
            {UNIT_LABELS[printSettings.unit]} ·{' '}
            {round2(
              ((Math.atan2(lastMeasure.p2.y - lastMeasure.p1.y, lastMeasure.p2.x - lastMeasure.p1.x) * 180) / Math.PI +
                360) %
                360
            )}
            °
          </span>
          <button
            type="button"
            onClick={() => {
              const callout = createDimensionCalloutObjects(
                lastMeasure.p1,
                lastMeasure.p2,
                printSettings.unit,
                activeLayerId
              );
              if (callout.length > 0) {
                onCommitObjects([...objects, ...callout], callout.map((c) => c.id));
                onNotify?.('Garis Dimensi CAD ditambahkan ke kanvas!');
              }
            }}
            className="px-2.5 py-1 rounded bg-[#0891B2] hover:bg-[#0E7490] text-white text-[11px] font-medium"
          >
            Buat Garis Dimensi
          </button>
          <button
            type="button"
            onClick={() => setLastMeasure(null)}
            className="px-2 py-1 rounded bg-[#25272C] hover:bg-[#32353D] text-[11px] text-[#9CA3AF]"
          >
            Bersihkan
          </button>
        </div>
      )}
    </div>
  );
};
