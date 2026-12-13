import { migrateVectorDocument } from './documentSerializer';
import { VectorDocument } from './types';

export const WORKSPACE_LOCAL_STORAGE_KEY = 'vektorai_workspace_v1';
export const HISTORY_DEPTH_STORAGE_KEY = 'vektorai_history_depth_v1';
export const SESSION_DIRTY_KEY = 'vektorai_session_dirty_v1';
export const HISTORY_DEPTH_OPTIONS = [25, 50, 100, 200, 500] as const;

const IDB_NAME = 'vektorai_studio_db';
const IDB_VERSION = 1;
const STORE_WORKSPACE = 'workspace';
const STORE_SNAPSHOTS = 'snapshots';
const MAX_SNAPSHOTS = 12;

export interface WorkspacePayload {
  documents: VectorDocument[];
  activeDocId: string;
  savedAt: number;
}

export interface RecoverySnapshot {
  id: string;
  label: string;
  reason: 'auto' | 'manual' | 'crash-guard';
  savedAt: number;
  docCount: number;
  objectCount: number;
  activeDocTitle: string;
  payloadJson: string;
}

export function loadHistoryDepth(): number {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 50;
    const raw = Number(window.localStorage.getItem(HISTORY_DEPTH_STORAGE_KEY));
    if (Number.isFinite(raw) && raw >= 10 && raw <= 500) {
      return Math.round(raw);
    }
  } catch {
    // ignore storage read error
  }
  return 50;
}

export function saveHistoryDepth(depth: number): number {
  const clamped = Math.min(500, Math.max(10, Math.round(depth)));
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(HISTORY_DEPTH_STORAGE_KEY, String(clamped));
    }
  } catch {
    // ignore storage write error
  }
  return clamped;
}

export function markSessionDirty(dirty: boolean): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (dirty) {
      window.localStorage.setItem(SESSION_DIRTY_KEY, 'true');
    } else {
      window.localStorage.removeItem(SESSION_DIRTY_KEY);
    }
  } catch {
    // ignore storage error
  }
}

export function wasPreviousSessionUnclean(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    return window.localStorage.getItem(SESSION_DIRTY_KEY) === 'true';
  } catch {
    return false;
  }
}

export function parseWorkspacePayload(
  rawJson: string
): { documents: VectorDocument[]; activeDocId: string } | null {
  try {
    const parsed = JSON.parse(rawJson) as {
      documents?: VectorDocument[];
      activeDocId?: string;
    };
    if (!Array.isArray(parsed.documents) || parsed.documents.length === 0) {
      return null;
    }
    const normalized = parsed.documents.map((d) => migrateVectorDocument(d, d.title));
    const activeDocId =
      parsed.activeDocId && normalized.some((d) => d.id === parsed.activeDocId)
        ? parsed.activeDocId
        : normalized[0].id;
    return { documents: normalized, activeDocId };
  } catch {
    return null;
  }
}

export function createSnapshotRecord(
  documents: VectorDocument[],
  activeDocId: string,
  reason: RecoverySnapshot['reason'] = 'auto',
  customLabel?: string
): RecoverySnapshot {
  const savedAt = Date.now();
  const activeDoc = documents.find((d) => d.id === activeDocId) ?? documents[0];
  const objectCount = documents.reduce((sum, d) => sum + (d.objects?.length ?? 0), 0);
  const label =
    customLabel?.trim() ||
    (reason === 'manual'
      ? `Snapshot Manual — ${activeDoc?.title ?? 'Dokumen'}`
      : reason === 'crash-guard'
      ? `Pemulihan Sesi — ${activeDoc?.title ?? 'Dokumen'}`
      : `Autosave — ${activeDoc?.title ?? 'Dokumen'}`);

  return {
    id: `snap_${savedAt}_${Math.random().toString(36).slice(2, 6)}`,
    label,
    reason,
    savedAt,
    docCount: documents.length,
    objectCount,
    activeDocTitle: activeDoc?.title ?? 'Tanpa Judul',
    payloadJson: JSON.stringify({ documents, activeDocId, savedAt }),
  };
}

export function pruneSnapshotList(
  snapshots: RecoverySnapshot[],
  maxCount = MAX_SNAPSHOTS
): RecoverySnapshot[] {
  return [...snapshots]
    .sort((a, b) => b.savedAt - a.savedAt)
    .slice(0, Math.max(1, maxCount));
}

function openStudioDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_WORKSPACE)) {
          db.createObjectStore(STORE_WORKSPACE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_SNAPSHOTS)) {
          const snapStore = db.createObjectStore(STORE_SNAPSHOTS, { keyPath: 'id' });
          snapStore.createIndex('savedAt', 'savedAt', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveWorkspaceToIndexedDb(
  documents: VectorDocument[],
  activeDocId: string
): Promise<{ ok: boolean; backend: 'indexeddb' | 'localstorage'; savedAt: number }> {
  const savedAt = Date.now();
  const payload = { id: 'current', documents, activeDocId, savedAt };
  const serialized = JSON.stringify({ documents, activeDocId, savedAt });

  // Mirror compact workspaces (< 2.5 MB) to localStorage for instant sync boot
  if (serialized.length < 2_500_000) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(WORKSPACE_LOCAL_STORAGE_KEY, serialized);
      }
    } catch {
      // ignore localStorage quota overflow; IndexedDB handles larger workspaces
    }
  }

  const db = await openStudioDb();
  if (!db) {
    return { ok: true, backend: 'localstorage', savedAt };
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_WORKSPACE, 'readwrite');
      tx.objectStore(STORE_WORKSPACE).put(payload);
      tx.oncomplete = () => {
        db.close();
        resolve({ ok: true, backend: 'indexeddb', savedAt });
      };
      tx.onerror = () => {
        db.close();
        resolve({ ok: false, backend: 'localstorage', savedAt });
      };
    } catch {
      db.close();
      resolve({ ok: false, backend: 'localstorage', savedAt });
    }
  });
}

export async function loadWorkspaceFromIndexedDb(): Promise<WorkspacePayload | null> {
  const db = await openStudioDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_WORKSPACE, 'readonly');
      const req = tx.objectStore(STORE_WORKSPACE).get('current');
      req.onsuccess = () => {
        const res = req.result as (WorkspacePayload & { id: string }) | undefined;
        db.close();
        if (!res || !Array.isArray(res.documents) || res.documents.length === 0) {
          resolve(null);
          return;
        }
        const normalized = res.documents.map((d) => migrateVectorDocument(d, d.title));
        const activeDocId = normalized.some((d) => d.id === res.activeDocId)
          ? res.activeDocId
          : normalized[0].id;
        resolve({ documents: normalized, activeDocId, savedAt: res.savedAt ?? Date.now() });
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function listRecoverySnapshots(): Promise<RecoverySnapshot[]> {
  const db = await openStudioDb();
  if (!db) return [];

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readonly');
      const req = tx.objectStore(STORE_SNAPSHOTS).getAll();
      req.onsuccess = () => {
        db.close();
        const rows = Array.isArray(req.result) ? (req.result as RecoverySnapshot[]) : [];
        resolve(pruneSnapshotList(rows, MAX_SNAPSHOTS));
      };
      req.onerror = () => {
        db.close();
        resolve([]);
      };
    } catch {
      db.close();
      resolve([]);
    }
  });
}

export async function saveRecoverySnapshot(
  documents: VectorDocument[],
  activeDocId: string,
  reason: RecoverySnapshot['reason'] = 'auto',
  customLabel?: string
): Promise<RecoverySnapshot | null> {
  const record = createSnapshotRecord(documents, activeDocId, reason, customLabel);
  const db = await openStudioDb();
  if (!db) return record;

  const existing = await listRecoverySnapshots();
  const nextList = pruneSnapshotList([record, ...existing], MAX_SNAPSHOTS);
  const keepIds = new Set(nextList.map((s) => s.id));

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readwrite');
      const store = tx.objectStore(STORE_SNAPSHOTS);
      store.put(record);
      for (const old of existing) {
        if (!keepIds.has(old.id)) {
          store.delete(old.id);
        }
      }
      tx.oncomplete = () => {
        db.close();
        resolve(record);
      };
      tx.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function deleteRecoverySnapshot(snapshotId: string): Promise<void> {
  const db = await openStudioDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readwrite');
      tx.objectStore(STORE_SNAPSHOTS).delete(snapshotId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}
