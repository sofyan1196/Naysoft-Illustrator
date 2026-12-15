import { DEFAULT_SWATCHES } from './colorManagement';
import { uid } from './geometry';
import { DEFAULT_PRINT_SETTINGS, getPrintSettings } from './prepress';
import {
  Artboard,
  ArtboardItem,
  CURRENT_DOCUMENT_SCHEMA_VERSION,
  DocumentAssetManifest,
  VectorDocument,
  VectorObject,
} from './types';

const LAYER_COLORS = ['#2F80ED', '#F59E0B', '#10B981', '#EC4899', '#8B5CF6', '#06B6D4'];

export function buildDocumentAssetManifest(doc: VectorDocument): DocumentAssetManifest {
  const fontSet = new Set<string>();
  const linkedImages: DocumentAssetManifest['linkedImages'] = [];

  for (const obj of doc.objects) {
    if (obj.type === 'text' && obj.fontFamily) {
      fontSet.add(obj.fontFamily);
    } else if (obj.type === 'image' && obj.embedMode === 'linked') {
      linkedImages.push({
        objectId: obj.id,
        filename: obj.sourceFilename || obj.name,
        status: obj.linkStatus,
      });
    }
  }

  return {
    linkedImages,
    fonts: Array.from(fontSet),
    swatchesCount: doc.swatches?.length ?? 0,
    symbolsCount: doc.symbols?.length ?? 0,
    patternsCount: doc.patterns?.length ?? 0,
  };
}

export function migrateVectorDocument(
  raw: Partial<VectorDocument> & { artboard: Artboard; objects: VectorObject[] },
  fallbackTitle = 'Dokumen Tanpa Judul'
): VectorDocument {
  const artboards: ArtboardItem[] =
    raw.artboards && raw.artboards.length > 0
      ? raw.artboards
      : [{ id: raw.activeArtboardId ?? 'ab_1', x: 0, y: 0, ...raw.artboard }];

  const activeId =
    raw.activeArtboardId && artboards.some((ab) => ab.id === raw.activeArtboardId)
      ? raw.activeArtboardId
      : artboards[0].id;
  const activeAb = artboards.find((ab) => ab.id === activeId) ?? artboards[0];

  const layers =
    Array.isArray(raw.layers) && raw.layers.length > 0
      ? raw.layers.map((l) => ({
          ...l,
          parentId: l.parentId ?? null,
          expanded: l.expanded ?? true,
        }))
      : [{ id: 'layer_1', name: 'Layer 1', color: LAYER_COLORS[0], visible: true, locked: false, parentId: null, expanded: true }];

  const defaultLayerId = layers[0].id;
  const objects = raw.objects.map((o) => ({
    ...o,
    layerId: o.layerId || defaultLayerId,
    visible: o.visible ?? true,
    locked: o.locked ?? false,
    opacity: typeof o.opacity === 'number' ? o.opacity : 1,
    rotation: typeof o.rotation === 'number' ? o.rotation : 0,
  }));

  const normalizedPrint = getPrintSettings({
    ...(raw as VectorDocument),
    printSettings: raw.printSettings ?? DEFAULT_PRINT_SETTINGS,
  });

  const baseDoc: VectorDocument = {
    ...raw,
    id: raw.id || uid('doc'),
    schemaVersion: CURRENT_DOCUMENT_SCHEMA_VERSION,
    title: raw.title || fallbackTitle,
    artboard: {
      name: activeAb.name,
      width: activeAb.width,
      height: activeAb.height,
      background: activeAb.background,
    },
    artboards,
    activeArtboardId: activeId,
    guides: raw.guides ?? [],
    showGuides: raw.showGuides ?? true,
    guidesLocked: raw.guidesLocked ?? false,
    layers,
    groups: raw.groups ?? [],
    objects,
    swatches: raw.swatches && raw.swatches.length > 0 ? raw.swatches : DEFAULT_SWATCHES,
    printSettings: normalizedPrint,
    colorProfile: raw.colorProfile || normalizedPrint.iccProfileId,
    customIccProfiles: raw.customIccProfiles ?? [],
    perspectiveGrid: raw.perspectiveGrid,
    macros: raw.macros ?? [],
  };

  return {
    ...baseDoc,
    assetManifest: buildDocumentAssetManifest(baseDoc),
  };
}

export function serializeProjectDocument(doc: VectorDocument): VectorDocument {
  const migrated = migrateVectorDocument(doc, doc.title);
  return {
    ...migrated,
    schemaVersion: CURRENT_DOCUMENT_SCHEMA_VERSION,
    colorProfile: migrated.printSettings?.iccProfileId ?? migrated.colorProfile ?? 'fogra39',
    assetManifest: buildDocumentAssetManifest(migrated),
  };
}
