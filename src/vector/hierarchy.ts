import { uid } from './geometry';
import { VectorGroup, VectorLayer, VectorObject } from './types';

export function getLayerMap(layers: VectorLayer[]): Map<string, VectorLayer> {
  return new Map(layers.map((l) => [l.id, l]));
}

export function getGroupMap(groups: VectorGroup[] = []): Map<string, VectorGroup> {
  return new Map(groups.map((g) => [g.id, g]));
}

/**
 * Returns chain of layers from root ancestor down to the target layer.
 */
export function getLayerAncestors(layers: VectorLayer[], layerId: string): VectorLayer[] {
  const map = getLayerMap(layers);
  const chain: VectorLayer[] = [];
  const seen = new Set<string>();
  let cur = map.get(layerId);
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    chain.unshift(cur);
    cur = cur.parentId ? map.get(cur.parentId) : undefined;
  }
  return chain;
}

export function getLayerDepth(layers: VectorLayer[], layerId: string): number {
  return Math.max(0, getLayerAncestors(layers, layerId).length - 1);
}

export function isLayerEffectivelyVisible(layers: VectorLayer[], layerId: string): boolean {
  const chain = getLayerAncestors(layers, layerId);
  if (chain.length === 0) return true;
  return chain.every((l) => l.visible);
}

export function isLayerEffectivelyLocked(layers: VectorLayer[], layerId: string): boolean {
  const chain = getLayerAncestors(layers, layerId);
  if (chain.length === 0) return false;
  return chain.some((l) => l.locked);
}

export function getDescendantLayerIds(layers: VectorLayer[], rootLayerId: string): string[] {
  const result: string[] = [rootLayerId];
  const queue: string[] = [rootLayerId];
  const seen = new Set<string>([rootLayerId]);
  while (queue.length > 0) {
    const pid = queue.shift()!;
    for (const l of layers) {
      if (l.parentId === pid && !seen.has(l.id)) {
        seen.add(l.id);
        result.push(l.id);
        queue.push(l.id);
      }
    }
  }
  return result;
}

/**
 * Returns chain of VectorGroup records from outermost ancestor down to `groupId`.
 */
export function getGroupAncestors(groups: VectorGroup[] = [], groupId?: string | null): VectorGroup[] {
  if (!groupId) return [];
  const map = getGroupMap(groups);
  const chain: VectorGroup[] = [];
  const seen = new Set<string>();
  let curId: string | null | undefined = groupId;
  while (curId && !seen.has(curId)) {
    seen.add(curId);
    const grp = map.get(curId);
    if (!grp) {
      // Legacy groupId without explicit VectorGroup entry
      chain.unshift({
        id: curId,
        name: `Grup ${curId.slice(-4)}`,
        layerId: 'layer_1',
        parentGroupId: null,
        visible: true,
        locked: false,
      });
      break;
    }
    chain.unshift(grp);
    curId = grp.parentGroupId ?? null;
  }
  return chain;
}

export function getGroupChainIds(groups: VectorGroup[] = [], groupId?: string | null): string[] {
  return getGroupAncestors(groups, groupId).map((g) => g.id);
}

export function isGroupEffectivelyVisible(groups: VectorGroup[] = [], groupId?: string | null): boolean {
  if (!groupId) return true;
  return getGroupAncestors(groups, groupId).every((g) => g.visible !== false);
}

export function isGroupEffectivelyLocked(groups: VectorGroup[] = [], groupId?: string | null): boolean {
  if (!groupId) return false;
  return getGroupAncestors(groups, groupId).some((g) => g.locked === true);
}

export function isObjectEffectivelyVisible(
  obj: VectorObject,
  layers: VectorLayer[],
  groups: VectorGroup[] = []
): boolean {
  return (
    obj.visible &&
    isLayerEffectivelyVisible(layers, obj.layerId) &&
    isGroupEffectivelyVisible(groups, obj.groupId)
  );
}

export function isObjectEffectivelyLocked(
  obj: VectorObject,
  layers: VectorLayer[],
  groups: VectorGroup[] = []
): boolean {
  return (
    obj.locked ||
    isLayerEffectivelyLocked(layers, obj.layerId) ||
    isGroupEffectivelyLocked(groups, obj.groupId)
  );
}

/**
 * Returns all descendant group IDs (including `rootGroupId` itself).
 */
export function getDescendantGroupIds(groups: VectorGroup[] = [], rootGroupId: string): string[] {
  const result: string[] = [rootGroupId];
  const queue: string[] = [rootGroupId];
  const seen = new Set<string>([rootGroupId]);
  while (queue.length > 0) {
    const pid = queue.shift()!;
    for (const g of groups) {
      if (g.parentGroupId === pid && !seen.has(g.id)) {
        seen.add(g.id);
        result.push(g.id);
        queue.push(g.id);
      }
    }
  }
  return result;
}

/**
 * Returns all object IDs belonging to `groupId` or any of its nested child groups.
 */
export function getObjectsInGroupTree(
  objects: VectorObject[],
  groups: VectorGroup[] = [],
  groupId: string
): VectorObject[] {
  const validGroupIds = new Set(getDescendantGroupIds(groups, groupId));
  return objects.filter((o) => o.groupId && validGroupIds.has(o.groupId));
}

/**
 * Determines which group ID should be selected when clicking an object,
 * taking into account nested groups and the current Isolation Mode (`isolatedGroupId`).
 * - If not isolated (`isolatedGroupId === null`), returns the outermost group ID.
 * - If isolated inside `isolatedGroupId`, returns the immediate child group below `isolatedGroupId`,
 *   or `null` if the object lives directly inside `isolatedGroupId`.
 */
export function resolveSelectableGroupForObject(
  obj: VectorObject,
  groups: VectorGroup[] = [],
  isolatedGroupId: string | null = null
): string | null {
  if (!obj.groupId) return null;
  const chain = getGroupChainIds(groups, obj.groupId);
  if (chain.length === 0) return null;

  if (!isolatedGroupId) {
    return chain[0];
  }

  const isoIdx = chain.indexOf(isolatedGroupId);
  if (isoIdx === -1) {
    // Object outside current isolation context
    return chain[0];
  }
  if (isoIdx + 1 < chain.length) {
    return chain[isoIdx + 1];
  }
  // Object is directly inside the isolated group
  return null;
}

/**
 * Ensures any legacy object.groupId has a corresponding VectorGroup record in `groups`.
 */
export function syncGroupsWithObjects(
  objects: VectorObject[],
  groups: VectorGroup[] = []
): VectorGroup[] {
  const existing = new Map(groups.map((g) => [g.id, { ...g }]));
  let seq = existing.size + 1;
  for (const obj of objects) {
    if (obj.groupId && !existing.has(obj.groupId)) {
      existing.set(obj.groupId, {
        id: obj.groupId,
        name: `Grup ${seq++}`,
        parentGroupId: null,
        layerId: obj.layerId,
        visible: true,
        locked: false,
        expanded: true,
      });
    }
  }
  return Array.from(existing.values());
}

/**
 * Creates a new parent group wrapping the selected objects (or selected groups),
 * preserving existing nested subgroups inside the new parent group.
 */
export function createNestedGroup(
  objects: VectorObject[],
  groups: VectorGroup[] = [],
  selectedIds: string[],
  activeLayerId: string,
  isolatedGroupId: string | null = null
): {
  objects: VectorObject[];
  groups: VectorGroup[];
  newGroupId: string | null;
} {
  if (selectedIds.length < 2) {
    return { objects, groups, newGroupId: null };
  }

  const syncedGroups = syncGroupsWithObjects(objects, groups);
  const selSet = new Set(selectedIds);
  const selectedObjs = objects.filter((o) => selSet.has(o.id));
  if (selectedObjs.length < 2) {
    return { objects, groups: syncedGroups, newGroupId: null };
  }

  const newGroupId = uid('grp');
  const firstLayerId = selectedObjs[0]?.layerId || activeLayerId;

  // Determine outermost groups among selected objects (relative to isolatedGroupId)
  const topGroupsToWrap = new Set<string>();
  const ungroupedToAssign = new Set<string>();

  for (const obj of selectedObjs) {
    if (!obj.groupId) {
      ungroupedToAssign.add(obj.id);
      continue;
    }
    const chain = getGroupChainIds(syncedGroups, obj.groupId);
    const isoIdx = isolatedGroupId ? chain.indexOf(isolatedGroupId) : -1;
    const topGroupId = isolatedGroupId && isoIdx >= 0 ? chain[isoIdx + 1] ?? null : chain[0] ?? null;
    if (topGroupId) {
      topGroupsToWrap.add(topGroupId);
    } else {
      ungroupedToAssign.add(obj.id);
    }
  }

  const newGroup: VectorGroup = {
    id: newGroupId,
    name: `Grup ${syncedGroups.length + 1}`,
    parentGroupId: isolatedGroupId ?? null,
    layerId: firstLayerId,
    visible: true,
    locked: false,
    expanded: true,
  };

  const nextGroups = syncedGroups.map((g) =>
    topGroupsToWrap.has(g.id)
      ? { ...g, parentGroupId: newGroupId }
      : g
  );
  nextGroups.push(newGroup);

  const nextObjects = objects.map((o) =>
    ungroupedToAssign.has(o.id)
      ? { ...o, groupId: newGroupId }
      : o
  );

  return {
    objects: nextObjects,
    groups: nextGroups,
    newGroupId,
  };
}

/**
 * Ungroups one level of nesting for the selected objects:
 * - If objects belong to a nested group chain, pops the top selectable group at the current
 *   isolation level, promoting child groups up to `parentGroupId` (or ungrouping direct objects).
 */
export function ungroupNestedSelection(
  objects: VectorObject[],
  groups: VectorGroup[] = [],
  selectedIds: string[],
  isolatedGroupId: string | null = null
): {
  objects: VectorObject[];
  groups: VectorGroup[];
  dissolvedGroupIds: string[];
} {
  const syncedGroups = syncGroupsWithObjects(objects, groups);
  const selSet = new Set(selectedIds);
  const targetGroupIds = new Set<string>();

  for (const obj of objects) {
    if (!selSet.has(obj.id) || !obj.groupId) continue;
    const topGroupId = resolveSelectableGroupForObject(obj, syncedGroups, isolatedGroupId);
    if (topGroupId) {
      targetGroupIds.add(topGroupId);
    } else if (isolatedGroupId && obj.groupId !== isolatedGroupId) {
      targetGroupIds.add(obj.groupId);
    } else if (!isolatedGroupId) {
      targetGroupIds.add(obj.groupId);
    }
  }

  if (targetGroupIds.size === 0) {
    return { objects, groups: syncedGroups, dissolvedGroupIds: [] };
  }

  const groupMap = getGroupMap(syncedGroups);
  let nextObjects = [...objects];
  let nextGroups = [...syncedGroups];

  for (const gid of targetGroupIds) {
    const grp = groupMap.get(gid);
    const promotedParentId = grp?.parentGroupId ?? null;

    // Objects directly in `gid` move up to `promotedParentId`
    nextObjects = nextObjects.map((o) =>
      o.groupId === gid ? { ...o, groupId: promotedParentId } : o
    );

    // Child groups whose parentGroupId was `gid` move up to `promotedParentId`
    nextGroups = nextGroups
      .filter((g) => g.id !== gid)
      .map((g) =>
        g.parentGroupId === gid ? { ...g, parentGroupId: promotedParentId } : g
      );
  }

  return {
    objects: nextObjects,
    groups: nextGroups,
    dissolvedGroupIds: Array.from(targetGroupIds),
  };
}

const SUBLAYER_COLORS = ['#38BDF8', '#A855F7', '#10B981', '#F59E0B', '#EC4899', '#2F80ED'];

export function createSublayerInList(
  layers: VectorLayer[],
  parentId: string,
  name?: string
): { layers: VectorLayer[]; newLayer: VectorLayer } {
  const parentIdx = layers.findIndex((l) => l.id === parentId);
  const siblingCount = layers.filter((l) => l.parentId === parentId).length;
  const newLayer: VectorLayer = {
    id: uid('sublayer'),
    name: name ?? `Sublayer ${siblingCount + 1}`,
    color: SUBLAYER_COLORS[(layers.length + siblingCount) % SUBLAYER_COLORS.length],
    visible: true,
    locked: false,
    parentId,
    expanded: true,
  };

  if (parentIdx === -1) {
    return { layers: [newLayer, ...layers], newLayer };
  }

  const nextLayers = layers.map((l) =>
    l.id === parentId ? { ...l, expanded: true } : l
  );
  // Insert right after parent in top-to-bottom UI ordering
  nextLayers.splice(parentIdx + 1, 0, newLayer);
  return { layers: nextLayers, newLayer };
}
