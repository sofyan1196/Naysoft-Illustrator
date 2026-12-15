import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { migrateVectorDocument } from './documentSerializer';
import { sanitizeRoomId } from './collabSync';
import {
  getFirebaseDb,
  handleFirestoreError,
  OperationType,
} from './firebaseClient';
import type {
  Artboard,
  ColorSwatch,
  GraphicStyleItem,
  SymbolDefinition,
  VectorDocument,
  VectorObject,
} from './types';

export type CloudVisibility = 'private' | 'shared';

export interface CloudProjectRecord {
  id: string;
  ownerId: string;
  ownerName: string;
  title: string;
  schemaVersion: number;
  artboardSummary: string;
  objectCount: number;
  layerCount: number;
  collabRoomId: string;
  visibility: CloudVisibility;
  documentPayload: Record<string, unknown>;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CloudVersionRecord {
  id: string;
  projectId: string;
  ownerId: string;
  label: string;
  reason: 'manual' | 'cloud-sync' | 'restore';
  objectCount: number;
  documentPayload: Record<string, unknown>;
  createdAtMs: number;
}

export type SharedAssetType = 'symbol' | 'swatch_palette' | 'graphic_style';

export interface SharedCloudAssetRecord {
  id: string;
  ownerId: string;
  authorName: string;
  assetType: SharedAssetType;
  name: string;
  category: string;
  visibility: 'public' | 'private';
  tags: string[];
  payload: Record<string, unknown>;
  downloads: number;
  createdAtMs: number;
  updatedAtMs: number;
}

function toMillis(val: unknown): number {
  if (!val) return Date.now();
  if (typeof val === 'number') return val;
  if (typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return Date.now();
}

export function isValidFirestoreDocId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

export function buildFirestoreSafeId(prefix: string, seed?: string): string {
  const cleanSeed = (seed || `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 80);
  const candidate = `${prefix}_${cleanSeed}`;
  return candidate.slice(0, 120);
}

/**
 * Recursively strips `undefined` properties & NaN/Infinity values so Firestore accepts native Maps cleanly.
 */
export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      if (typeof v === 'number' && !Number.isFinite(v)) {
        out[k] = 0;
      } else {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

export function prepareFirestoreDocumentPayload(docData: VectorDocument): {
  payload: Record<string, unknown>;
  byteSize: number;
  strippedLargeImages: number;
} {
  const migrated = migrateVectorDocument(docData);
  let strippedLargeImages = 0;

  // Guard Firestore 1 MiB document size limit by stripping huge inline base64 images if total exceeds 750 KB
  let cleaned = stripUndefinedDeep({
    id: migrated.id,
    title: migrated.title,
    schemaVersion: migrated.schemaVersion ?? 2,
    artboard: migrated.artboard,
    artboards: migrated.artboards ?? [],
    activeArtboardId: migrated.activeArtboardId ?? 'ab_1',
    layers: migrated.layers,
    objects: migrated.objects,
    guides: migrated.guides ?? [],
    swatches: migrated.swatches ?? [],
    symbols: migrated.symbols ?? [],
    graphicStyles: migrated.graphicStyles ?? [],
    patterns: migrated.patterns ?? [],
    colorProfile: migrated.colorProfile ?? null,
    printSettings: migrated.printSettings ?? null,
    collabRoomId: migrated.collabRoomId ?? null,
  });

  let byteSize = new TextEncoder().encode(JSON.stringify(cleaned)).length;
  if (byteSize > 780_000) {
    cleaned = {
      ...cleaned,
      objects: migrated.objects.map((o) => {
        if (o.type === 'image' && typeof o.href === 'string' && o.href.length > 60_000) {
          strippedLargeImages++;
          return stripUndefinedDeep({
            ...o,
            href: '',
            embedMode: 'linked',
            linkStatus: 'missing',
          });
        }
        return stripUndefinedDeep(o);
      }),
    };
    byteSize = new TextEncoder().encode(JSON.stringify(cleaned)).length;
  }

  if (byteSize > 950_000) {
    throw new Error(
      `Ukuran dokumen (${Math.round(byteSize / 1024)} KB) melebihi batas dokumen Firestore (950 KB). Kurangi node kompleks atau ekspor ke .vektor.json lokal.`
    );
  }

  return {
    payload: cleaned as Record<string, unknown>,
    byteSize,
    strippedLargeImages,
  };
}

export async function syncUserProfile(
  user: User,
  workspacePreset: 'essentials' | 'illustration' | 'typography' | 'print' = 'essentials'
): Promise<void> {
  const db = getFirebaseDb();
  const publicPath = `users/${user.uid}`;
  const privatePath = `users/${user.uid}/private/info`;

  try {
    const publicRef = doc(db, 'users', user.uid);
    const existingPublic = await getDoc(publicRef);
    const displayName = (user.displayName || user.email?.split('@')[0] || 'Kreator NAYSOFT VECTA').slice(0, 120);
    const photoUrl = (user.photoURL || '').slice(0, 512);

    if (!existingPublic.exists()) {
      await setDoc(publicRef, {
        uid: user.uid,
        displayName,
        photoUrl,
        workspacePreset,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(publicRef, {
        displayName,
        photoUrl,
        workspacePreset,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, publicPath);
  }

  if (user.email) {
    try {
      const privateRef = doc(db, 'users', user.uid, 'private', 'info');
      const existingPriv = await getDoc(privateRef);
      const email = user.email.slice(0, 180);
      if (!existingPriv.exists()) {
        await setDoc(privateRef, {
          uid: user.uid,
          email,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(privateRef, {
          email,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, privatePath);
    }
  }
}

export async function saveProjectToCloud(
  user: User,
  docData: VectorDocument,
  options?: {
    cloudProjectId?: string;
    visibility?: CloudVisibility;
    collabRoomId?: string;
    createVersionLabel?: string;
    versionReason?: 'manual' | 'cloud-sync' | 'restore';
  }
): Promise<{
  projectId: string;
  collabRoomId: string;
  strippedLargeImages: number;
  versionId?: string;
}> {
  const db = getFirebaseDb();
  const projectId =
    options?.cloudProjectId && isValidFirestoreDocId(options.cloudProjectId)
      ? options.cloudProjectId
      : docData.cloudProjectId && isValidFirestoreDocId(docData.cloudProjectId)
        ? docData.cloudProjectId
        : buildFirestoreSafeId('proj', docData.id);

  const collabRoomId = sanitizeRoomId(
    options?.collabRoomId || docData.collabRoomId || `vk_${projectId.slice(-10)}`
  );
  const visibility: CloudVisibility = options?.visibility ?? 'private';
  const { payload, strippedLargeImages } = prepareFirestoreDocumentPayload({
    ...docData,
    cloudProjectId: projectId,
    collabRoomId,
  });

  const ownerName = (user.displayName || user.email?.split('@')[0] || 'Kreator').slice(0, 120);
  const title = (docData.title || 'Dokumen Tanpa Judul').trim().slice(0, 140) || 'Dokumen Tanpa Judul';
  const artboardSummary = `${Math.round(docData.artboard.width)}×${Math.round(docData.artboard.height)}`.slice(0, 64);
  const objectCount = Math.min(20000, docData.objects.length);
  const layerCount = Math.max(1, Math.min(500, docData.layers.length));

  const projectRef = doc(db, 'cloudProjects', projectId);
  const projectPath = `cloudProjects/${projectId}`;

  try {
    const existingSnap = await getDoc(projectRef);
    if (!existingSnap.exists()) {
      await setDoc(projectRef, {
        ownerId: user.uid,
        ownerName,
        title,
        schemaVersion: 2,
        artboardSummary,
        objectCount,
        layerCount,
        collabRoomId,
        visibility,
        documentPayload: payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingData = existingSnap.data();
      if (existingData.ownerId === user.uid) {
        await updateDoc(projectRef, {
          ownerName,
          title,
          schemaVersion: 2,
          artboardSummary,
          objectCount,
          layerCount,
          collabRoomId,
          visibility,
          documentPayload: payload,
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(projectRef, {
          title,
          artboardSummary,
          objectCount,
          layerCount,
          documentPayload: payload,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, projectPath);
  }

  let versionId: string | undefined;
  if (options?.createVersionLabel) {
    try {
      const projSnap = await getDoc(projectRef);
      if (projSnap.exists() && projSnap.data().ownerId === user.uid) {
        versionId = buildFirestoreSafeId('ver');
        const verRef = doc(db, 'cloudProjects', projectId, 'versions', versionId);
        await setDoc(verRef, {
          projectId,
          ownerId: user.uid,
          label: options.createVersionLabel.trim().slice(0, 100) || 'Cloud Backup',
          reason: options.versionReason ?? 'cloud-sync',
          objectCount,
          documentPayload: payload,
          createdAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${projectPath}/versions`);
    }
  }

  return {
    projectId,
    collabRoomId,
    strippedLargeImages,
    versionId,
  };
}

export async function listCloudProjects(uid: string): Promise<CloudProjectRecord[]> {
  const db = getFirebaseDb();
  const path = 'cloudProjects';
  const byId = new Map<string, CloudProjectRecord>();

  const mapSnapDoc = (id: string, data: Record<string, unknown>): CloudProjectRecord => ({
    id,
    ownerId: String(data.ownerId ?? ''),
    ownerName: String(data.ownerName ?? 'Kreator'),
    title: String(data.title ?? 'Dokumen Cloud'),
    schemaVersion: Number(data.schemaVersion ?? 2),
    artboardSummary: String(data.artboardSummary ?? '900×640'),
    objectCount: Number(data.objectCount ?? 0),
    layerCount: Number(data.layerCount ?? 1),
    collabRoomId: String(data.collabRoomId ?? ''),
    visibility: data.visibility === 'shared' ? 'shared' : 'private',
    documentPayload: (data.documentPayload as Record<string, unknown>) ?? {},
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  });

  try {
    const mineQuery = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(40)
    );
    const mineSnap = await getDocs(mineQuery);
    for (const d of mineSnap.docs) {
      byId.set(d.id, mapSnapDoc(d.id, d.data()));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }

  try {
    const sharedQuery = query(
      collection(db, path),
      where('visibility', '==', 'shared'),
      limit(30)
    );
    const sharedSnap = await getDocs(sharedQuery);
    for (const d of sharedSnap.docs) {
      if (!byId.has(d.id)) {
        byId.set(d.id, mapSnapDoc(d.id, d.data()));
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }

  return [...byId.values()].sort((a, b) => b.updatedAtMs - a.updatedAtMs);
}

export async function loadCloudProjectDocument(projectId: string): Promise<{
  record: CloudProjectRecord;
  document: VectorDocument;
}> {
  const db = getFirebaseDb();
  const path = `cloudProjects/${projectId}`;
  try {
    const snap = await getDoc(doc(db, 'cloudProjects', projectId));
    if (!snap.exists()) {
      throw new Error('Proyek Cloud tidak ditemukan atau sudah dihapus.');
    }
    const data = snap.data();
    const record: CloudProjectRecord = {
      id: snap.id,
      ownerId: String(data.ownerId ?? ''),
      ownerName: String(data.ownerName ?? 'Kreator'),
      title: String(data.title ?? 'Dokumen Cloud'),
      schemaVersion: Number(data.schemaVersion ?? 2),
      artboardSummary: String(data.artboardSummary ?? '900×640'),
      objectCount: Number(data.objectCount ?? 0),
      layerCount: Number(data.layerCount ?? 1),
      collabRoomId: String(data.collabRoomId ?? ''),
      visibility: data.visibility === 'shared' ? 'shared' : 'private',
      documentPayload: (data.documentPayload as Record<string, unknown>) ?? {},
      createdAtMs: toMillis(data.createdAt),
      updatedAtMs: toMillis(data.updatedAt),
    };
    const rawPayload = record.documentPayload as Partial<VectorDocument>;
    const migrated = migrateVectorDocument({
      ...rawPayload,
      artboard: (rawPayload.artboard as Artboard) ?? {
        name: 'Artboard 1',
        width: 900,
        height: 640,
        background: '#FFFFFF',
      },
      objects: Array.isArray(rawPayload.objects) ? (rawPayload.objects as VectorObject[]) : [],
    });
    return {
      record,
      document: {
        ...migrated,
        cloudProjectId: snap.id,
        collabRoomId: record.collabRoomId || migrated.collabRoomId,
        sourceFormat: 'Cloud Workspace',
      },
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('Proyek Cloud tidak ditemukan')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function deleteCloudProject(projectId: string): Promise<void> {
  const db = getFirebaseDb();
  const path = `cloudProjects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'cloudProjects', projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listCloudVersions(projectId: string): Promise<CloudVersionRecord[]> {
  const db = getFirebaseDb();
  const path = `cloudProjects/${projectId}/versions`;
  try {
    const q = query(
      collection(db, 'cloudProjects', projectId, 'versions'),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        projectId: String(data.projectId ?? projectId),
        ownerId: String(data.ownerId ?? ''),
        label: String(data.label ?? 'Versi Cloud'),
        reason: (data.reason as CloudVersionRecord['reason']) ?? 'manual',
        objectCount: Number(data.objectCount ?? 0),
        documentPayload: (data.documentPayload as Record<string, unknown>) ?? {},
        createdAtMs: toMillis(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteCloudVersionSnapshot(
  projectId: string,
  versionId: string
): Promise<void> {
  const db = getFirebaseDb();
  const path = `cloudProjects/${projectId}/versions/${versionId}`;
  try {
    await deleteDoc(doc(db, 'cloudProjects', projectId, 'versions', versionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function publishSharedCloudAsset(
  user: User,
  input: {
    assetType: SharedAssetType;
    name: string;
    category: string;
    visibility: 'public' | 'private';
    tags: string[];
    payload:
      | { symbol: SymbolDefinition }
      | { swatches: ColorSwatch[] }
      | { graphicStyle: GraphicStyleItem };
  }
): Promise<string> {
  const db = getFirebaseDb();
  const assetId = buildFirestoreSafeId('ast');
  const path = `sharedAssets/${assetId}`;

  const cleanTags = input.tags
    .map((t) => t.trim().slice(0, 32))
    .filter(Boolean)
    .slice(0, 8);

  try {
    await setDoc(doc(db, 'sharedAssets', assetId), {
      ownerId: user.uid,
      authorName: (user.displayName || user.email?.split('@')[0] || 'Kreator').slice(0, 100),
      assetType: input.assetType,
      name: input.name.trim().slice(0, 100) || 'Aset Vektor',
      category: input.category.trim().slice(0, 60) || 'Umum',
      visibility: input.visibility,
      tags: cleanTags,
      payload: stripUndefinedDeep(input.payload),
      downloads: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return assetId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listSharedCloudAssets(uid: string): Promise<SharedCloudAssetRecord[]> {
  const db = getFirebaseDb();
  const path = 'sharedAssets';
  const byId = new Map<string, SharedCloudAssetRecord>();

  const mapAsset = (id: string, data: Record<string, unknown>): SharedCloudAssetRecord => ({
    id,
    ownerId: String(data.ownerId ?? ''),
    authorName: String(data.authorName ?? 'Kreator'),
    assetType: (data.assetType as SharedAssetType) ?? 'symbol',
    name: String(data.name ?? 'Aset'),
    category: String(data.category ?? 'Umum'),
    visibility: data.visibility === 'private' ? 'private' : 'public',
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    payload: (data.payload as Record<string, unknown>) ?? {},
    downloads: Number(data.downloads ?? 0),
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  });

  try {
    const publicQ = query(
      collection(db, path),
      where('visibility', '==', 'public'),
      limit(50)
    );
    const pubSnap = await getDocs(publicQ);
    for (const d of pubSnap.docs) {
      byId.set(d.id, mapAsset(d.id, d.data()));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }

  try {
    const ownQ = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(30)
    );
    const ownSnap = await getDocs(ownQ);
    for (const d of ownSnap.docs) {
      if (!byId.has(d.id)) {
        byId.set(d.id, mapAsset(d.id, d.data()));
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }

  return [...byId.values()].sort((a, b) => b.updatedAtMs - a.updatedAtMs);
}

export async function incrementSharedAssetDownloads(asset: SharedCloudAssetRecord): Promise<void> {
  if (asset.visibility !== 'public') return;
  const db = getFirebaseDb();
  const path = `sharedAssets/${asset.id}`;
  try {
    await updateDoc(doc(db, 'sharedAssets', asset.id), {
      downloads: asset.downloads + 1,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSharedCloudAsset(assetId: string): Promise<void> {
  const db = getFirebaseDb();
  const path = `sharedAssets/${assetId}`;
  try {
    await deleteDoc(doc(db, 'sharedAssets', assetId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
