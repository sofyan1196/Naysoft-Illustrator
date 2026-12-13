import { uid } from './geometry';
import { extractShapeBuilderRegions } from './shapeBuilder';
import { AnchorPoint, VectorObject, VectorPath } from './types';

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

export function isLivePaintObject(obj: VectorObject): boolean {
  return Boolean(obj.livePaintMeta);
}

/**
 * Converts 2+ selected vector shapes into a Live Paint Group made of independently
 * paintable planar faces (`livePaintMeta.role === 'face'`).
 */
export function buildLivePaintGroup(
  objects: VectorObject[],
  selectedIds: string[]
): { objects: VectorObject[]; newSelectedIds: string[]; groupId: string | null } {
  const candidates = objects.filter(
    (o) => selectedIds.includes(o.id) && o.type !== 'text' && !o.livePaintMeta
  );
  if (candidates.length < 2) {
    return { objects, newSelectedIds: selectedIds, groupId: null };
  }

  const candidateIds = candidates.map((c) => c.id);
  const regions = extractShapeBuilderRegions(objects, candidateIds);
  if (regions.length === 0) {
    return { objects, newSelectedIds: selectedIds, groupId: null };
  }

  const groupId = uid('lp');
  const firstIdx = objects.findIndex((o) => candidateIds.includes(o.id));
  const remaining = objects.filter((o) => !candidateIds.includes(o.id));

  const faceObjects: VectorPath[] = regions.map((r, idx) => ({
    id: uid('lpface'),
    type: 'path',
    name: `Live Paint Area ${idx + 1}`,
    points: r.points,
    holes: r.holes,
    fillRule: r.holes && r.holes.length > 0 ? 'evenodd' : undefined,
    closed: true,
    fill: r.styleRef.fill,
    gradient: null,
    stroke: r.styleRef.stroke ?? '#0F172A',
    strokeWidth: Math.max(1, r.styleRef.strokeWidth || 1.5),
    strokeCap: r.styleRef.strokeCap ?? 'round',
    strokeJoin: r.styleRef.strokeJoin ?? 'round',
    opacity: r.styleRef.opacity,
    rotation: 0,
    visible: true,
    locked: false,
    layerId: r.styleRef.layerId,
    groupId,
    livePaintMeta: {
      groupId,
      role: 'face',
      faceIndex: idx,
    },
  }));

  const insertAt = Math.min(remaining.length, Math.max(0, firstIdx));
  const nextObjects = [
    ...remaining.slice(0, insertAt),
    ...faceObjects,
    ...remaining.slice(insertAt),
  ];

  return {
    objects: nextObjects,
    newSelectedIds: faceObjects.map((f) => f.id),
    groupId,
  };
}

/**
 * Finds the top-most Live Paint face under `pt` (from any Live Paint group, or a specific `groupId`).
 */
export function hitTestLivePaintFace(
  objects: VectorObject[],
  pt: { x: number; y: number },
  groupId?: string
): VectorPath | null {
  for (let i = objects.length - 1; i >= 0; i--) {
    const obj = objects[i];
    if (
      obj.type !== 'path' ||
      !obj.visible ||
      obj.locked ||
      obj.livePaintMeta?.role !== 'face'
    ) {
      continue;
    }
    if (groupId && obj.livePaintMeta.groupId !== groupId) continue;
    if (!pointInRing(pt, obj.points)) continue;
    const inHole = (obj.holes ?? []).some((h) => pointInRing(pt, h));
    if (!inHole) return obj;
  }
  return null;
}

/**
 * Applies a fill color (or `null` to clear fill) onto a specific Live Paint face.
 */
export function paintLivePaintFace(
  objects: VectorObject[],
  faceId: string,
  fillColor: string | null
): VectorObject[] {
  let changed = false;
  const next = objects.map((o) => {
    if (o.id === faceId && o.livePaintMeta?.role === 'face') {
      changed = true;
      return {
        ...o,
        fill: fillColor,
        gradient: null,
      };
    }
    return o;
  });
  return changed ? next : objects;
}

/**
 * Expands a Live Paint Group back into ordinary independent vector paths.
 */
export function expandLivePaintGroup(
  objects: VectorObject[],
  groupId: string
): { objects: VectorObject[]; newSelectedIds: string[] } {
  const expandedIds: string[] = [];
  let changed = false;
  const next = objects.map((o) => {
    if (o.livePaintMeta?.groupId === groupId) {
      changed = true;
      expandedIds.push(o.id);
      return {
        ...o,
        livePaintMeta: null,
      };
    }
    return o;
  });
  return changed ? { objects: next, newSelectedIds: expandedIds } : { objects, newSelectedIds: [] };
}
