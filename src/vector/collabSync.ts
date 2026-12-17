import type { ArtboardItem, VectorLayer, VectorObject } from './types.ts';

export interface CollabParticipant {
  clientId: string;
  userId: string;
  displayName: string;
  color: string;
  cursorX: number | null;
  cursorY: number | null;
  selectedIds: string[];
  tool: string;
  lastActiveAt: number;
}

export interface ObjectDelta {
  upserts: VectorObject[];
  deletes: string[];
  orderIds: string[];
}

export type CollabClientMessage =
  | {
      type: 'join';
      roomId: string;
      clientId: string;
      userId: string;
      displayName: string;
      color: string;
      initialSnapshot?: {
        objects: VectorObject[];
        layers: VectorLayer[];
        artboard: ArtboardItem;
      };
    }
  | {
      type: 'object:delta';
      roomId: string;
      clientId: string;
      upserts: VectorObject[];
      deletes: string[];
      orderIds?: string[];
      layers?: VectorLayer[];
      artboard?: ArtboardItem;
    }
  | {
      type: 'cursor:moved';
      roomId: string;
      clientId: string;
      x: number | null;
      y: number | null;
      selectedIds: string[];
      tool: string;
    }
  | {
      type: 'sync:request';
      roomId: string;
    }
  | {
      type: 'leave';
      roomId: string;
      clientId: string;
    };

export type CollabServerMessage =
  | {
      type: 'sync:full';
      roomId: string;
      seq: number;
      objects: VectorObject[];
      layers: VectorLayer[];
      artboard: ArtboardItem | null;
      participants: CollabParticipant[];
    }
  | {
      type: 'object:delta';
      roomId: string;
      sourceClientId: string;
      seq: number;
      upserts: VectorObject[];
      deletes: string[];
      orderIds?: string[];
      layers?: VectorLayer[];
      artboard?: ArtboardItem;
    }
  | {
      type: 'cursor:moved';
      roomId: string;
      sourceClientId: string;
      x: number | null;
      y: number | null;
      selectedIds: string[];
      tool: string;
    }
  | {
      type: 'user:joined';
      roomId: string;
      participant: CollabParticipant;
      participants: CollabParticipant[];
    }
  | {
      type: 'user:left';
      roomId: string;
      clientId: string;
      participants: CollabParticipant[];
    }
  | {
      type: 'error';
      message: string;
    };

export const COLLAB_PALETTE = [
  '#2F80ED',
  '#E11D48',
  '#10B981',
  '#F59E0B',
  '#8B5CF6',
  '#06B6D4',
  '#EC4899',
  '#F97316',
];

export function pickCollabColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return COLLAB_PALETTE[hash % COLLAB_PALETTE.length];
}

export function sanitizeRoomId(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64);
  return cleaned.length >= 2 ? cleaned : `room-${Date.now().toString(36)}`;
}

/**
 * Computes minimal delta (upserts, deletes, and z-order ID list) between two object snapshots.
 */
export function computeObjectDelta(
  prevObjects: VectorObject[],
  nextObjects: VectorObject[]
): ObjectDelta {
  const prevMap = new Map<string, string>();
  for (const obj of prevObjects) {
    prevMap.set(obj.id, JSON.stringify(obj));
  }

  const nextIds = new Set<string>();
  const upserts: VectorObject[] = [];
  for (const obj of nextObjects) {
    nextIds.add(obj.id);
    const serialized = JSON.stringify(obj);
    if (prevMap.get(obj.id) !== serialized) {
      upserts.push(obj);
    }
  }

  const deletes: string[] = [];
  for (const obj of prevObjects) {
    if (!nextIds.has(obj.id)) {
      deletes.push(obj.id);
    }
  }

  const orderIds = nextObjects.map((o) => o.id);
  return { upserts, deletes, orderIds };
}

/**
 * Applies upserts, deletes, and optional z-order idempotently without duplicating existing IDs.
 */
export function applyIdempotentDelta(
  currentObjects: VectorObject[],
  upserts: VectorObject[],
  deletes: string[],
  orderIds?: string[]
): VectorObject[] {
  const deleteSet = new Set(deletes);
  const byId = new Map<string, VectorObject>();
  const baseOrder: string[] = [];

  for (const obj of currentObjects) {
    if (!deleteSet.has(obj.id) && !byId.has(obj.id)) {
      byId.set(obj.id, obj);
      baseOrder.push(obj.id);
    }
  }

  for (const item of upserts) {
    if (!item || typeof item.id !== 'string' || deleteSet.has(item.id)) continue;
    const existed = byId.has(item.id);
    byId.set(item.id, item);
    if (!existed) {
      baseOrder.push(item.id);
    }
  }

  if (orderIds && orderIds.length > 0) {
    const result: VectorObject[] = [];
    const placed = new Set<string>();
    for (const id of orderIds) {
      if (placed.has(id)) continue;
      const obj = byId.get(id);
      if (obj) {
        result.push(obj);
        placed.add(id);
      }
    }
    // Preserve any objects added concurrently by another peer that weren't in sender's orderIds
    for (const id of baseOrder) {
      if (!placed.has(id)) {
        const obj = byId.get(id);
        if (obj) {
          result.push(obj);
          placed.add(id);
        }
      }
    }
    return result;
  }

  return baseOrder.map((id) => byId.get(id)!).filter(Boolean);
}
