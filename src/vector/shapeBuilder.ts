import polygonClipping from 'polygon-clipping';
import { cleanRingToAnchors, Polygon, polygonToVectorPath, Ring, ringAreaAbs } from './boolean';
import { getPointsBounds, pointsToSvgPath, round2, uid } from './geometry';
import { flattenObjectToPolygon } from './pathfinder';
import { AnchorPoint, BoundingBox, VectorObject, VectorPath } from './types';

export interface ShapeBuilderRegion {
  id: string;
  polygon: Polygon;
  points: AnchorPoint[];
  holes?: AnchorPoint[][];
  svgD: string;
  bounds: BoundingBox;
  centroid: { x: number; y: number };
  styleRef: VectorObject;
  sourceIds: string[];
}

function ringCentroid(ring: Ring): { x: number; y: number } {
  if (ring.length === 0) return { x: 0, y: 0 };
  let sx = 0;
  let sy = 0;
  const count = ring.length > 1 ? ring.length - 1 : ring.length;
  for (let i = 0; i < count; i++) {
    sx += ring[i][0];
    sy += ring[i][1];
  }
  return { x: round2(sx / count), y: round2(sy / count) };
}

function pointInRing(pt: { x: number; y: number }, ring: AnchorPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i].x;
    const yi = ring[i].y;
    const xj = ring[j].x;
    const yj = ring[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi || 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function hitTestShapeBuilderRegion(
  regions: ShapeBuilderRegion[],
  pt: { x: number; y: number }
): ShapeBuilderRegion | null {
  for (let i = regions.length - 1; i >= 0; i--) {
    const r = regions[i];
    if (
      pt.x < r.bounds.x ||
      pt.x > r.bounds.x + r.bounds.width ||
      pt.y < r.bounds.y ||
      pt.y > r.bounds.y + r.bounds.height
    ) {
      continue;
    }
    if (!pointInRing(pt, r.points)) continue;
    const inHole = (r.holes ?? []).some((h) => pointInRing(pt, h));
    if (!inHole) return r;
  }
  return null;
}

interface RawCell {
  polygon: Polygon;
  styleRef: VectorObject;
  sourceIds: string[];
}

/**
 * Decomposes overlapping selected objects into atomic disjoint planar regions
 * so the Shape Builder Tool can merge or erase individual regions cleanly.
 */
export function extractShapeBuilderRegions(
  objects: VectorObject[],
  selectedIds: string[]
): ShapeBuilderRegion[] {
  const selected = objects.filter((o) => selectedIds.includes(o.id) && o.type !== 'text');
  if (selected.length < 2) return [];

  // Limit planar decomposition to reasonable selection size for real-time speed
  const candidates = selected.slice(0, 10);
  let cells: RawCell[] = [];

  for (const obj of candidates) {
    const poly = flattenObjectToPolygon(obj);
    if (poly.length === 0 || ringAreaAbs(poly[0]) < 4) continue;

    if (cells.length === 0) {
      cells.push({ polygon: poly, styleRef: obj, sourceIds: [obj.id] });
      continue;
    }

    const nextCells: RawCell[] = [];
    let newRemainder: Polygon[] = [poly];

    for (const cell of cells) {
      // Intersect existing cell with incoming polygon
      const inter = polygonClipping.intersection(cell.polygon, poly);
      const validInter = inter.filter((p) => ringAreaAbs(p[0]) > 4);

      if (validInter.length === 0) {
        nextCells.push(cell);
        continue;
      }

      // 1) Shared intersection sub-cells inherit top-most object's style & both sourceIds
      for (const ip of validInter) {
        nextCells.push({
          polygon: ip,
          styleRef: obj,
          sourceIds: Array.from(new Set([...cell.sourceIds, obj.id])),
        });
      }

      // 2) Remainder of existing cell minus incoming poly
      const diffCell = polygonClipping.difference(cell.polygon, poly);
      for (const dp of diffCell) {
        if (ringAreaAbs(dp[0]) > 4) {
          nextCells.push({
            polygon: dp,
            styleRef: cell.styleRef,
            sourceIds: cell.sourceIds,
          });
        }
      }

      // 3) Subtract existing cell from incoming poly remainder
      const nextRem: Polygon[] = [];
      for (const rem of newRemainder) {
        const diffNew = polygonClipping.difference(rem, cell.polygon);
        for (const dn of diffNew) {
          if (ringAreaAbs(dn[0]) > 4) nextRem.push(dn);
        }
      }
      newRemainder = nextRem;
    }

    for (const rem of newRemainder) {
      if (ringAreaAbs(rem[0]) > 4) {
        nextCells.push({
          polygon: rem,
          styleRef: obj,
          sourceIds: [obj.id],
        });
      }
    }

    cells = nextCells;
  }

  return cells
    .map<ShapeBuilderRegion | null>((cell, idx) => {
      const outer = cleanRingToAnchors(cell.polygon[0]);
      if (outer.length < 3) return null;
      const holes = cell.polygon
        .slice(1)
        .map(cleanRingToAnchors)
        .filter((h) => h.length >= 3);
      const svgParts = [pointsToSvgPath(outer, true), ...holes.map((h) => pointsToSvgPath(h, true))];
      return {
        id: `sb_${idx}_${cell.sourceIds.join('_')}`,
        polygon: cell.polygon,
        points: outer,
        holes: holes.length > 0 ? holes : undefined,
        svgD: svgParts.join(' '),
        bounds: getPointsBounds(outer),
        centroid: ringCentroid(cell.polygon[0]),
        styleRef: cell.styleRef,
        sourceIds: cell.sourceIds,
      };
    })
    .filter((r): r is ShapeBuilderRegion => r !== null);
}

/**
 * Applies a Shape Builder merge (drag across picked regions) or erase (Alt+drag/click)
 * onto the document objects array while preserving untouched objects & layer order.
 */
export function applyShapeBuilderAction(
  objects: VectorObject[],
  selectedIds: string[],
  regions: ShapeBuilderRegion[],
  pickedRegionIds: string[],
  action: 'merge' | 'erase'
): { objects: VectorObject[]; newSelectedIds: string[] } {
  if (pickedRegionIds.length === 0 || regions.length === 0) {
    return { objects, newSelectedIds: selectedIds };
  }

  const pickedSet = new Set(pickedRegionIds);
  const pickedRegions = regions.filter((r) => pickedSet.has(r.id));
  if (pickedRegions.length === 0) {
    return { objects, newSelectedIds: selectedIds };
  }

  const unpickedRegions = regions.filter((r) => !pickedSet.has(r.id));
  const selectedSet = new Set(selectedIds.filter((id) => {
    const obj = objects.find((o) => o.id === id);
    return obj && obj.type !== 'text' && obj.type !== 'image' && obj.type !== 'symbol';
  }));
  const firstSelIdx = objects.findIndex((o) => selectedSet.has(o.id));
  const remainingObjects = objects.filter((o) => !selectedSet.has(o.id));

  const createdPaths: VectorPath[] = [];

  for (const r of unpickedRegions) {
    const p = polygonToVectorPath(r.polygon, r.styleRef, `${r.styleRef.name} (Bagian)`, 'sb');
    if (p) createdPaths.push(p);
  }

  const newlyFocusedIds: string[] = [];

  if (action === 'merge') {
    const polys = pickedRegions.map((r) => r.polygon);
    let merged: Polygon[] = [polys[0]];
    for (let i = 1; i < polys.length; i++) {
      merged = polygonClipping.union(merged[0], ...merged.slice(1), polys[i]);
    }
    const styleRef = pickedRegions[0].styleRef;
    merged.forEach((poly, idx) => {
      if (ringAreaAbs(poly[0]) <= 4) return;
      const p = polygonToVectorPath(
        poly,
        styleRef,
        merged.length > 1 ? `${styleRef.name} (Shape ${idx + 1})` : `${styleRef.name} (Shape Builder)`,
        'sb'
      );
      if (p) {
        createdPaths.push(p);
        newlyFocusedIds.push(p.id);
      }
    });
  } else {
    // Erase: keep unpicked regions selected so user can continue editing
    newlyFocusedIds.push(...createdPaths.map((p) => p.id));
  }

  const insertAt = Math.min(remainingObjects.length, Math.max(0, firstSelIdx));
  const nextObjects = [
    ...remainingObjects.slice(0, insertAt),
    ...createdPaths,
    ...remainingObjects.slice(insertAt),
  ];

  return {
    objects: nextObjects,
    newSelectedIds: newlyFocusedIds.length > 0 ? newlyFocusedIds : createdPaths.map((p) => p.id),
  };
}
