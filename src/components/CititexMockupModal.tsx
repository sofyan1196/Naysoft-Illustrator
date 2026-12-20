import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ClipboardCopy,
  Download,
  ExternalLink,
  FolderOpen,
  Globe,
  ImagePlus,
  Layers,
  Link2,
  Move,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  Shirt,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { Shirt3DMockupViewer, Shirt3DSpotInput } from './Shirt3DMockupViewer';
import { detectGarmentType3D, resolveGarmentColorHex } from '../vector/mockup3d';
import {
  BUILTIN_MOCKUP_TEMPLATES,
  CITITEX_TYPE_PRESETS,
  CITITEX_WEB_SIDE_OPTIONS,
  CURATED_CITITEX_WEB_PRODUCTS,
  CititexOrderSlot,
  CititexProformaSpec,
  CititexWebCategoryGroup,
  CititexWebProduct,
  CititexWebSideKey,
  MOCKUP_SIDE_GROUPS,
  MockupBlendMode,
  MockupPlacement,
  MockupSide,
  MockupTemplateItem,
  PrintMethodType,
  ProofExportMode,
  QuickPlacementPreset,
  buildCititexAssetUrl,
  buildCititexExportFilename,
  computeArtworkPlacementRect,
  computeArtworkPrintCm,
  computeCititexProofLayout,
  computeMultiSideRowLayout,
  computeMultiSideSheetLayout,
  deleteLocalMockupFromDb,
  findRecommendedTemplateForSide,
  fitAspectRect,
  formatCititexProformaSummary,
  formatMultiSideCititexSummary,
  getCititexColorHex,
  getDefaultSideMeta,
  getMockupSideGroup,
  getPresetForMockupSide,
  getQuickPlacementPreset,
  inferMockupMetaFromFilename,
  isLightGarmentColorName,
  loadCititexPrefs,
  loadLocalMockupsFromDb,
  loadSavedCalibrations,
  mapCititexSideToMockupSide,
  normalizeCititexImageRequestUrl,
  saveCititexPrefs,
  saveLocalMockupToDb,
  saveMockupCalibration,
} from '../vector/cititexMockup';
import { exportToSvg } from '../vector/fileExporters';
import { getObjectBounds, uid } from '../vector/geometry';
import { ArtboardItem, VectorDocument } from '../vector/types';

interface CititexMockupModalProps {
  isOpen: boolean;
  onClose: () => void;
  doc: VectorDocument;
  activeArtboard: ArtboardItem;
  selectedIds: string[];
  lastCanvasPointer?: { x: number; y: number } | null;
  onInsertProofToArtboard?: (dataUrl: string, width: number, height: number, name: string) => void;
  onSendEditableMockupToCanvas?: (payload: {
    slots: CititexOrderSlot[];
    templatesById: Record<string, MockupTemplateItem>;
    includeProofCards: boolean;
    createArtboard?: boolean;
    mockupOnly?: boolean;
    placeAtPointer?: boolean;
  }) => void;
  onNotice?: (msg: string) => void;
}

interface ArtworkBundle {
  svgDataUrl: string;
  width: number;
  height: number;
  aspect: number;
  objectCount: number;
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar ke kanvas'));
    img.src = src;
  });
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Gagal membaca file gambar'));
    reader.readAsDataURL(file);
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawPlacedArtwork(
  ctx: CanvasRenderingContext2D,
  artImg: HTMLImageElement,
  mockupRect: { x: number; y: number; width: number; height: number },
  artworkAspect: number,
  placement: MockupPlacement,
  isFocused = true
) {
  const box = computeArtworkPlacementRect(
    mockupRect.width,
    mockupRect.height,
    artworkAspect,
    placement
  );
  const absX = mockupRect.x + box.x + box.width / 2;
  const absY = mockupRect.y + box.y + box.height / 2;
  ctx.save();
  ctx.globalAlpha = Math.max(0.15, Math.min(1, placement.opacity * (isFocused ? 1 : 0.92)));
  ctx.globalCompositeOperation = placement.blendMode;
  ctx.translate(absX, absY);
  if (placement.rotationDeg) {
    ctx.rotate((placement.rotationDeg * Math.PI) / 180);
  }
  ctx.drawImage(artImg, -box.width / 2, -box.height / 2, box.width, box.height);
  ctx.restore();
}

function buildArtworkBundleForSlot(
  doc: VectorDocument,
  artboardsList: ArtboardItem[],
  fallbackArtboard: ArtboardItem,
  slot: CititexOrderSlot,
  autoCropArtwork: boolean
): ArtworkBundle {
  const targetAb = artboardsList.find((a) => a.id === slot.sourceArtboardId) ?? fallbackArtboard;
  const useSelection = slot.sourceMode === 'selection' && slot.sourceObjectIds.length > 0;
  const selectedSet = new Set(slot.sourceObjectIds);

  const candidateObjects = doc.objects.filter((o) => {
    if (!o.visible || o.isClipMask) return false;
    if (useSelection) return selectedSet.has(o.id);
    const b = getObjectBounds(o);
    return (
      b.x + b.width >= targetAb.x - 1 &&
      b.x <= targetAb.x + targetAb.width + 1 &&
      b.y + b.height >= targetAb.y - 1 &&
      b.y <= targetAb.y + targetAb.height + 1
    );
  });

  const effectiveObjects =
    candidateObjects.length > 0 ? candidateObjects : doc.objects.filter((o) => o.visible && !o.isClipMask);

  let cropAb: ArtboardItem = targetAb;
  if (autoCropArtwork && effectiveObjects.length > 0) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const obj of effectiveObjects) {
      const b = getObjectBounds(obj);
      const padStroke = Math.max(0, obj.strokeWidth ?? 0) / 2;
      minX = Math.min(minX, b.x - padStroke);
      minY = Math.min(minY, b.y - padStroke);
      maxX = Math.max(maxX, b.x + b.width + padStroke);
      maxY = Math.max(maxY, b.y + b.height + padStroke);
    }
    if (Number.isFinite(minX) && maxX > minX && maxY > minY) {
      const pad = Math.max(4, Math.round(Math.max(maxX - minX, maxY - minY) * 0.02));
      cropAb = {
        ...targetAb,
        x: minX - pad,
        y: minY - pad,
        width: Math.max(10, maxX - minX + pad * 2),
        height: Math.max(10, maxY - minY + pad * 2),
      };
    }
  }

  const filteredDoc: VectorDocument = useSelection
    ? {
        ...doc,
        objects: doc.objects.filter(
          (o) =>
            selectedSet.has(o.id) ||
            (o.isClipMask && o.clipGroupId && candidateObjects.some((c) => c.clipGroupId === o.clipGroupId))
        ),
      }
    : doc;

  const svgStr = exportToSvg(filteredDoc, cropAb, { transparentBg: true });
  const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr)}`;
  return {
    svgDataUrl,
    width: cropAb.width,
    height: cropAb.height,
    aspect: cropAb.width / Math.max(1, cropAb.height),
    objectCount: effectiveObjects.length,
  };
}

async function safeParseJsonResponse<T>(res: Response): Promise<T | null> {
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (!ct.includes('application/json')) return null;
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

const CititexRemoteThumb: React.FC<{
  src: string;
  alt: string;
  colorName: string;
  className?: string;
  iconClassName?: string;
  lazy?: boolean;
}> = ({ src, alt, colorName, className = 'w-9 h-10', iconClassName = 'w-4 h-4', lazy = false }) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const hasError = failedSrc === src;
  const swatchHex = getCititexColorHex(colorName);
  const isLight = isLightGarmentColorName(colorName);

  if (hasError) {
    return (
      <div
        title={alt}
        className={`${className} rounded border border-[#32353D] flex items-center justify-center shrink-0`}
        style={{ backgroundColor: isLight ? '#E5E7EB' : '#1F232B' }}
      >
        <Shirt
          className={iconClassName}
          style={{ color: isLight ? '#374151' : swatchHex === '#18181B' ? '#9CA3AF' : swatchHex }}
        />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={lazy ? 'lazy' : undefined}
      onError={() => setFailedSrc(src)}
      className={`${className} rounded object-cover bg-[#E5E7EB] border border-[#32353D] shrink-0`}
    />
  );
};

export const CititexMockupModal: React.FC<CititexMockupModalProps> = ({
  isOpen,
  onClose,
  doc,
  activeArtboard,
  selectedIds,
  lastCanvasPointer,
  onInsertProofToArtboard,
  onSendEditableMockupToCanvas,
  onNotice,
}) => {
  const [localMockups, setLocalMockups] = useState<MockupTemplateItem[]>([]);
  const [calibrations, setCalibrations] = useState<Record<string, MockupPlacement>>(() =>
    loadSavedCalibrations()
  );
  const [libraryFilter, setLibraryFilter] = useState<'all' | 'local' | 'web' | 'builtin'>('all');
  const [webProducts, setWebProducts] = useState<CititexWebProduct[]>(CURATED_CITITEX_WEB_PRODUCTS);
  const [webCatalogStatus, setWebCatalogStatus] = useState<'idle' | 'loading' | 'live' | 'fallback'>('idle');
  const [webCategoryFilter, setWebCategoryFilter] = useState<'Semua' | CititexWebCategoryGroup>('Semua');
  const [webSearchQuery, setWebSearchQuery] = useState<string>('');
  const [selectedWebProductId, setSelectedWebProductId] = useState<number>(99);
  const [selectedWebColor, setSelectedWebColor] = useState<string>('Black');
  const [selectedWebSide, setSelectedWebSide] = useState<CititexWebSideKey>('front');
  const [multiColorMode, setMultiColorMode] = useState<boolean>(false);
  const [selectedWebColorsMulti, setSelectedWebColorsMulti] = useState<string[]>([]);
  const [selectedTemplateIds, setSelectedTemplateIds] = useState<string[]>([]);
  const [withoutArtboard, setWithoutArtboard] = useState<boolean>(false);
  const [mockupOnlyToCanvas, setMockupOnlyToCanvas] = useState<boolean>(false);
  const [probedSidesByKey, setProbedSidesByKey] = useState<Record<string, CititexWebSideKey[]>>({});
  const [isImportingWebMockup, setIsImportingWebMockup] = useState<boolean>(false);
  const [customWebImageUrl, setCustomWebImageUrl] = useState<string>('');
  const [showCustomUrlInput, setShowCustomUrlInput] = useState<boolean>(false);

  const [autoCropArtwork, setAutoCropArtwork] = useState<boolean>(true);
  const [combineSameTemplateSpots, setCombineSameTemplateSpots] = useState<boolean>(true);
  const [includeProofInRow, setIncludeProofInRow] = useState<boolean>(true);
  const [exportMode, setExportMode] = useState<ProofExportMode>('cititex_pair');
  const [quickAddSide, setQuickAddSide] = useState<MockupSide>('Dada Kiri');

  const initialPrefs = useMemo(() => loadCititexPrefs(), []);
  const [cititexUrl, setCititexUrl] = useState<string>(initialPrefs.cititexUrl);

  const createInitialSlot = useCallback((): CititexOrderSlot => {
    const initialSide: MockupSide = (initialPrefs.lastSpec.side as MockupSide) || 'Depan';
    const baseTemplate = findRecommendedTemplateForSide(BUILTIN_MOCKUP_TEMPLATES, initialSide);
    return {
      id: `slot_${uid()}`,
      templateId: baseTemplate.id,
      placement: getQuickPlacementPreset(
        getPresetForMockupSide(initialSide),
        baseTemplate.defaultPlacement.blendMode
      ),
      spec: {
        side: initialSide,
        type: (initialPrefs.lastSpec.type as PrintMethodType) || 'DTF A3',
        lebarCm: typeof initialPrefs.lastSpec.lebarCm === 'number' ? initialPrefs.lastSpec.lebarCm : 29,
        panjangCm: typeof initialPrefs.lastSpec.panjangCm === 'number' ? initialPrefs.lastSpec.panjangCm : 30,
        note: typeof initialPrefs.lastSpec.note === 'string' ? initialPrefs.lastSpec.note : 'DEPAN STANDARD',
        productName: typeof initialPrefs.lastSpec.productName === 'string' ? initialPrefs.lastSpec.productName : '',
        includeSpecStrip: Boolean(initialPrefs.lastSpec.includeSpecStrip),
        proofBgHex: typeof initialPrefs.lastSpec.proofBgHex === 'string' ? initialPrefs.lastSpec.proofBgHex : '#5E5E5E',
        customerOwnGarment: Boolean(initialPrefs.lastSpec.customerOwnGarment),
        garmentNote: typeof initialPrefs.lastSpec.garmentNote === 'string' ? initialPrefs.lastSpec.garmentNote : '',
      },
      sourceMode: selectedIds.length > 0 ? 'selection' : 'artboard',
      sourceObjectIds: [...selectedIds],
      sourceArtboardId: activeArtboard.id,
    };
  }, [activeArtboard.id, initialPrefs.lastSpec, selectedIds]);

  const [slots, setSlots] = useState<CititexOrderSlot[]>(() => [createInitialSlot()]);
  const [activeSlotId, setActiveSlotId] = useState<string>('');

  const [statusFeedback, setStatusFeedbackState] = useState<string | null>(null);
  const [statusTone, setStatusTone] = useState<'success' | 'error'>('success');
  const setStatusFeedback = useCallback((msg: string | null, tone: 'success' | 'error' = 'success') => {
    setStatusFeedbackState(msg);
    setStatusTone(tone);
  }, []);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [isLoadingFolder, setIsLoadingFolder] = useState<boolean>(false);
  const [dragState, setDragState] = useState<{
    startX: number;
    startY: number;
    origCx: number;
    origCy: number;
    rectW: number;
    rectH: number;
  } | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  // Deduplicated document artboards
  const artboardsList = useMemo(() => {
    const raw = doc.artboards && doc.artboards.length > 0 ? doc.artboards : [activeArtboard];
    const map = new Map<string, ArtboardItem>();
    for (const ab of raw) map.set(ab.id, ab);
    if (!map.has(activeArtboard.id)) map.set(activeArtboard.id, activeArtboard);
    return Array.from(map.values());
  }, [activeArtboard, doc.artboards]);

  // Reset / sync active slot when opening modal
  useEffect(() => {
    if (!isOpen) return;
    setCalibrations(loadSavedCalibrations());
    setSlots((prev) => {
      if (prev.length === 0) {
        const fresh = createInitialSlot();
        setActiveSlotId(fresh.id);
        return [fresh];
      }
      // Keep existing multi-side setup but update first slot if it's single-slot and selection changed
      if (prev.length === 1) {
        const updated: CititexOrderSlot = {
          ...prev[0],
          sourceMode: selectedIds.length > 0 ? 'selection' : 'artboard',
          sourceObjectIds: selectedIds.length > 0 ? [...selectedIds] : prev[0].sourceObjectIds,
          sourceArtboardId: activeArtboard.id,
        };
        setActiveSlotId(updated.id);
        return [updated];
      }
      if (!prev.some((s) => s.id === activeSlotId)) {
        setActiveSlotId(prev[0].id);
      }
      return prev;
    });
  }, [activeArtboard.id, isOpen, selectedIds]);

  const activeSlot = useMemo(
    () => slots.find((s) => s.id === activeSlotId) ?? slots[0],
    [activeSlotId, slots]
  );

  // Helper to update the active slot immutably
  const updateActiveSlot = useCallback(
    (updater: (slot: CititexOrderSlot) => CititexOrderSlot) => {
      setSlots((prev) => prev.map((s) => (s.id === activeSlot.id ? updater(s) : s)));
    },
    [activeSlot.id]
  );

  const setPlacement = useCallback(
    (updater: MockupPlacement | ((prev: MockupPlacement) => MockupPlacement)) => {
      updateActiveSlot((slot) => ({
        ...slot,
        placement: typeof updater === 'function' ? updater(slot.placement) : updater,
      }));
    },
    [updateActiveSlot]
  );

  const setSpec = useCallback(
    (updater: CititexProformaSpec | ((prev: CititexProformaSpec) => CititexProformaSpec)) => {
      updateActiveSlot((slot) => ({
        ...slot,
        spec: typeof updater === 'function' ? updater(slot.spec) : updater,
      }));
    },
    [updateActiveSlot]
  );

  // Load saved local mockups from IndexedDB on open
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    loadLocalMockupsFromDb().then((items) => {
      if (cancelled) return;
      setLocalMockups(items);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const hasFetchedWebCatalogRef = useRef<boolean>(false);

  // Fetch live Cititex product catalog when opening Web Cititex tab
  useEffect(() => {
    if (!isOpen || libraryFilter !== 'web' || hasFetchedWebCatalogRef.current) {
      return;
    }
    hasFetchedWebCatalogRef.current = true;
    let cancelled = false;
    setWebCatalogStatus('loading');
    fetch('/api/cititex/catalog')
      .then((res) => safeParseJsonResponse<{ ok?: boolean; source?: string; products?: CititexWebProduct[] }>(res))
      .then((data) => {
        if (cancelled) return;
        if (data?.ok && Array.isArray(data.products) && data.products.length > 0) {
          setWebProducts(data.products);
          setWebCatalogStatus(data.source === 'live' ? 'live' : 'fallback');
        } else {
          setWebCatalogStatus('fallback');
        }
      })
      .catch(() => {
        if (!cancelled) setWebCatalogStatus('fallback');
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, libraryFilter]);

  const filteredWebProducts = useMemo(() => {
    const q = webSearchQuery.trim().toLowerCase();
    return webProducts.filter((prod) => {
      if (webCategoryFilter !== 'Semua' && prod.category !== webCategoryFilter) return false;
      if (!q) return true;
      return (
        prod.name.toLowerCase().includes(q) ||
        prod.shortCode.toLowerCase().includes(q) ||
        prod.specBadge.toLowerCase().includes(q) ||
        prod.category.toLowerCase().includes(q)
      );
    });
  }, [webCategoryFilter, webProducts, webSearchQuery]);

  const selectedWebProduct = useMemo(
    () =>
      webProducts.find((p) => p.id === selectedWebProductId) ??
      filteredWebProducts[0] ??
      webProducts[0] ??
      CURATED_CITITEX_WEB_PRODUCTS[0],
    [filteredWebProducts, selectedWebProductId, webProducts]
  );

  // Sync selected color when switching web product
  useEffect(() => {
    if (!selectedWebProduct) return;
    if (!selectedWebProduct.colors.includes(selectedWebColor)) {
      setSelectedWebColor(selectedWebProduct.colors[0] || 'Black');
    }
    if (!selectedWebProduct.sides.includes(selectedWebSide)) {
      setSelectedWebSide(selectedWebProduct.sides[0] || 'front');
    }
  }, [selectedWebColor, selectedWebProduct, selectedWebSide]);

  // Probe available sides (front/back/left/right/label) for selected web product + color
  const activeWebProbeKey = `${selectedWebProduct.id}:${selectedWebColor}`;
  useEffect(() => {
    if (!isOpen || libraryFilter !== 'web' || probedSidesByKey[activeWebProbeKey]) return;
    let cancelled = false;
    fetch(
      `/api/cititex/product/${selectedWebProduct.id}/probe?color=${encodeURIComponent(selectedWebColor)}`
    )
      .then((res) => safeParseJsonResponse<{ ok?: boolean; availableSides?: CititexWebSideKey[] }>(res))
      .then((data) => {
        if (cancelled) return;
        if (data?.ok && Array.isArray(data.availableSides) && data.availableSides.length > 0) {
          setProbedSidesByKey((prev) => ({
            ...prev,
            [activeWebProbeKey]: data.availableSides!,
          }));
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [activeWebProbeKey, isOpen, libraryFilter, probedSidesByKey, selectedWebColor, selectedWebProduct.id]);

  // Persist Cititex prefs from active slot
  useEffect(() => {
    if (!activeSlot) return;
    saveCititexPrefs({
      cititexUrl,
      lastSpec: activeSlot.spec,
    });
  }, [activeSlot, cititexUrl]);

  const allTemplates = useMemo(
    () => [...localMockups, ...BUILTIN_MOCKUP_TEMPLATES],
    [localMockups]
  );

  const visibleTemplates = useMemo(() => {
    if (libraryFilter === 'local') return localMockups.filter((m) => m.source === 'local');
    if (libraryFilter === 'builtin') return BUILTIN_MOCKUP_TEMPLATES;
    if (libraryFilter === 'web') return localMockups.filter((m) => m.source === 'web');
    return allTemplates;
  }, [allTemplates, libraryFilter, localMockups]);

  const activeTemplate = useMemo(
    () =>
      allTemplates.find((t) => t.id === activeSlot.templateId) ??
      allTemplates[0] ??
      BUILTIN_MOCKUP_TEMPLATES[0],
    [activeSlot.templateId, allTemplates]
  );

  // Precompute artwork SVGs for every slot so sibling spots & multi-sheet render synchronously cleanly
  const slotArtworkMap = useMemo(() => {
    const map = new Map<string, ArtworkBundle>();
    for (const s of slots) {
      map.set(s.id, buildArtworkBundleForSlot(doc, artboardsList, activeArtboard, s, autoCropArtwork));
    }
    return map;
  }, [activeArtboard, artboardsList, autoCropArtwork, doc, slots]);

  const activeArtworkBundle =
    slotArtworkMap.get(activeSlot.id) ??
    buildArtworkBundleForSlot(doc, artboardsList, activeArtboard, activeSlot, autoCropArtwork);

  // Sibling slots sharing the same garment template (e.g. Dada Kiri + Depan Bawah Kanan + Label on Front Navy shirt)
  const siblingSpotsOnSameTemplate = useMemo(() => {
    if (!combineSameTemplateSpots) return [activeSlot];
    const matching = slots.filter((s) => s.templateId === activeSlot.templateId);
    return matching.length > 0 ? matching : [activeSlot];
  }, [activeSlot, combineSameTemplateSpots, slots]);

  // Select a garment template for the active slot
  const handleSelectTemplate = useCallback(
    (tpl: MockupTemplateItem) => {
      const saved = calibrations[tpl.id];
      const slotPreset = getPresetForMockupSide(activeSlot.spec.side);
      const nextPlacement =
        saved ??
        getQuickPlacementPreset(
          getMockupSideGroup(tpl.side) === getMockupSideGroup(activeSlot.spec.side)
            ? slotPreset
            : getPresetForMockupSide(tpl.side),
          tpl.defaultPlacement.blendMode
        );
      updateActiveSlot((slot) => ({
        ...slot,
        templateId: tpl.id,
        placement: nextPlacement,
      }));
    },
    [activeSlot.spec.side, calibrations, updateActiveSlot]
  );

  const resolveTemplateAndPresetForSide = useCallback(
    (templates: MockupTemplateItem[], targetSide: MockupSide, preferredTpl?: MockupTemplateItem) => {
      const sameProdColor = preferredTpl?.cititexProductId
        ? templates.find(
            (t) =>
              t.cititexProductId === preferredTpl.cititexProductId &&
              t.garmentColor === preferredTpl.garmentColor &&
              t.side === targetSide
          )
        : undefined;
      const sameColorExact = preferredTpl
        ? templates.find((t) => t.garmentColor === preferredTpl.garmentColor && t.side === targetSide)
        : undefined;
      const matchedTpl =
        sameProdColor ??
        sameColorExact ??
        findRecommendedTemplateForSide(templates, targetSide, preferredTpl);

      const isCloseupSleeveTpl =
        (targetSide === 'Lengan Kiri' || targetSide === 'Lengan Kanan') &&
        (matchedTpl.side === 'Lengan Kiri' || matchedTpl.side === 'Lengan Kanan');
      const presetId: QuickPlacementPreset = isCloseupSleeveTpl
        ? 'sleeve_center'
        : getPresetForMockupSide(targetSide);

      return { matchedTpl, presetId };
    },
    []
  );

  // Change Side inside Data Proforma Cititex + auto-move artwork to matching anatomical zone & garment template
  const handleChangeSide = (nextSide: MockupSide) => {
    const sideMeta = getDefaultSideMeta(nextSide);
    const { matchedTpl, presetId } = resolveTemplateAndPresetForSide(
      allTemplates,
      nextSide,
      activeTemplate
    );
    const typePreset = CITITEX_TYPE_PRESETS.find((p) => p.type === sideMeta.defaultType) ?? CITITEX_TYPE_PRESETS[0];
    const dims = computeArtworkPrintCm(
      activeArtworkBundle.width,
      activeArtworkBundle.height,
      typePreset.maxWidthCm,
      typePreset.maxHeightCm
    );
    updateActiveSlot((slot) => ({
      ...slot,
      templateId: matchedTpl.id,
      placement: getQuickPlacementPreset(presetId, matchedTpl.defaultPlacement.blendMode),
      spec: {
        ...slot.spec,
        side: nextSide,
        type: sideMeta.defaultType,
        lebarCm: dims.lebarCm,
        panjangCm: dims.panjangCm,
        note: sideMeta.defaultNote,
      },
    }));
  };

  // Auto-estimate physical cm from PrintMethodType + artwork aspect ratio
  const handleSelectPrintType = (nextType: PrintMethodType) => {
    const preset = CITITEX_TYPE_PRESETS.find((p) => p.type === nextType) ?? CITITEX_TYPE_PRESETS[0];
    const dims = computeArtworkPrintCm(
      activeArtworkBundle.width,
      activeArtworkBundle.height,
      preset.maxWidthCm,
      preset.maxHeightCm
    );
    updateActiveSlot((slot) => ({
      ...slot,
      spec: {
        ...slot.spec,
        type: nextType,
        lebarCm: dims.lebarCm,
        panjangCm: dims.panjangCm,
        note: nextType === 'DTF Logo (10cm)' && slot.spec.side === 'Depan' ? 'DADA KIRI' : slot.spec.note,
      },
      placement:
        nextType === 'DTF Logo (10cm)' && slot.spec.side === 'Depan'
          ? getQuickPlacementPreset('left_chest', slot.placement.blendMode)
          : slot.placement,
    }));
  };

  // Add a new Print Side Slot (Multi-Side Order!)
  const handleAddSideSlot = (targetSide: MockupSide) => {
    const sideMeta = getDefaultSideMeta(targetSide);
    const { matchedTpl, presetId } = resolveTemplateAndPresetForSide(
      allTemplates,
      targetSide,
      activeTemplate
    );
    const typePreset =
      CITITEX_TYPE_PRESETS.find((p) => p.type === sideMeta.defaultType) ?? CITITEX_TYPE_PRESETS[0];
    const dims = computeArtworkPrintCm(
      activeArtworkBundle.width,
      activeArtworkBundle.height,
      typePreset.maxWidthCm,
      typePreset.maxHeightCm
    );

    // If multiple artboards exist, auto-assign the next artboard index cleanly
    const nextAb = artboardsList[slots.length % artboardsList.length] ?? activeArtboard;

    const newSlot: CititexOrderSlot = {
      id: `slot_${uid()}`,
      templateId: matchedTpl.id,
      placement: getQuickPlacementPreset(presetId, matchedTpl.defaultPlacement.blendMode),
      spec: {
        ...activeSlot.spec,
        side: targetSide,
        type: sideMeta.defaultType,
        lebarCm: dims.lebarCm,
        panjangCm: dims.panjangCm,
        note: sideMeta.defaultNote,
      },
      sourceMode: selectedIds.length > 0 ? 'selection' : 'artboard',
      sourceObjectIds: [...selectedIds],
      sourceArtboardId: nextAb.id,
    };

    setSlots((prev) => [...prev, newSlot]);
    setActiveSlotId(newSlot.id);
    setStatusFeedback(`Sisi "${targetSide}" ditambahkan ke daftar order (${slots.length + 1} sisi).`);
  };

  // 1-Click 4-Side Row Lineup preset (Depan, Belakang, Lengan Kiri, Lengan Kanan)
  const handleSetupFourSideRow = useCallback(
    (overrideTemplates?: MockupTemplateItem[], preferredTemplate?: MockupTemplateItem) => {
      const pool = overrideTemplates ?? allTemplates;
      const baseTpl = preferredTemplate ?? activeTemplate;
      const lineupSides: MockupSide[] = ['Depan', 'Belakang', 'Lengan Kiri', 'Lengan Kanan'];
      const newSlots: CititexOrderSlot[] = lineupSides.map((side, idx) => {
        const sideMeta = getDefaultSideMeta(side);
        const { matchedTpl, presetId } = resolveTemplateAndPresetForSide(pool, side, baseTpl);
        const typePreset =
          CITITEX_TYPE_PRESETS.find((p) => p.type === sideMeta.defaultType) ?? CITITEX_TYPE_PRESETS[0];
        const dims = computeArtworkPrintCm(
          activeArtworkBundle.width,
          activeArtworkBundle.height,
          typePreset.maxWidthCm,
          typePreset.maxHeightCm
        );
        const ab = artboardsList[idx % artboardsList.length] ?? activeArtboard;
        return {
          id: `slot_${uid()}`,
          templateId: matchedTpl.id,
          placement: getQuickPlacementPreset(presetId, matchedTpl.defaultPlacement.blendMode),
          spec: {
            ...activeSlot.spec,
            side,
            type: sideMeta.defaultType,
            lebarCm: dims.lebarCm,
            panjangCm: dims.panjangCm,
            note: sideMeta.defaultNote,
            includeSpecStrip: true,
          },
          sourceMode: selectedIds.length > 0 ? 'selection' : 'artboard',
          sourceObjectIds: [...selectedIds],
          sourceArtboardId: ab.id,
        };
      });

      setSlots(newSlots);
      setActiveSlotId(newSlots[0].id);
      setExportMode('row_lineup');
      setStatusFeedback('Set 4 Sisi Jejer (Depan · Belakang · Lengan Kiri · Lengan Kanan) siap!');
    },
    [
      activeArtboard,
      activeArtworkBundle.height,
      activeArtworkBundle.width,
      activeSlot.spec,
      activeTemplate,
      allTemplates,
      artboardsList,
      resolveTemplateAndPresetForSide,
      selectedIds,
    ]
  );

  const handleRemoveSlot = (slotId: string) => {
    setSlots((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((s) => s.id !== slotId);
      if (activeSlotId === slotId) {
        setActiveSlotId(next[0].id);
      }
      return next;
    });
  };

  // Ingest files into IndexedDB local mockup library
  const ingestImageEntries = useCallback(
    async (entries: Array<{ name: string; dataUrl: string; filePath?: string }>) => {
      const added: MockupTemplateItem[] = [];
      for (const entry of entries) {
        if (!entry.dataUrl) continue;
        try {
          const img = await loadHtmlImage(entry.dataUrl);
          const meta = inferMockupMetaFromFilename(entry.name);
          const isWhite = meta.garmentColor === 'White';
          const item: MockupTemplateItem = {
            id: `local_${uid()}`,
            name: meta.cleanName,
            side: meta.side,
            garmentColor: meta.garmentColor,
            imageDataUrl: entry.dataUrl,
            naturalWidth: img.naturalWidth || 800,
            naturalHeight: img.naturalHeight || 960,
            source: 'local',
            filePath: entry.filePath,
            defaultPlacement: getQuickPlacementPreset(
              getPresetForMockupSide(meta.side),
              isWhite ? 'multiply' : 'source-over'
            ),
            createdAt: Date.now() + added.length,
          };
          await saveLocalMockupToDb(item);
          added.push(item);
        } catch {
          // skip unreadable image
        }
      }
      if (added.length > 0) {
        setLocalMockups((prev) => [...added, ...prev]);
        updateActiveSlot((slot) => ({
          ...slot,
          templateId: added[0].id,
          placement: added[0].defaultPlacement,
        }));
        setStatusFeedback(`${added.length} mockup lokal tersimpan di pustaka.`);
      }
    },
    [updateActiveSlot]
  );

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setIsLoadingFolder(true);
    try {
      const imageFiles = Array.from(fileList).filter(
        (f) => /\.(png|jpe?g|webp)$/i.test(f.name) || f.type.startsWith('image/')
      );
      const entries: Array<{ name: string; dataUrl: string }> = [];
      for (const file of imageFiles.slice(0, 60)) {
        const dataUrl = await fileToDataUrl(file);
        entries.push({ name: file.name, dataUrl });
      }
      await ingestImageEntries(entries);
    } finally {
      setIsLoadingFolder(false);
    }
  };

  const handlePickLocalFolder = async () => {
    if (window.vektorDesktop?.pickMockupFolder) {
      setIsLoadingFolder(true);
      try {
        const res = await window.vektorDesktop.pickMockupFolder();
        if (res && !res.canceled && Array.isArray(res.files) && res.files.length > 0) {
          await ingestImageEntries(res.files);
        } else if (res && !res.canceled && res.files.length === 0) {
          setStatusFeedback('Folder dipilih tidak berisi file gambar PNG/JPG/WEBP.');
        }
      } finally {
        setIsLoadingFolder(false);
      }
      return;
    }

    const winWithPicker = window as unknown as {
      showDirectoryPicker?: () => Promise<{
        values: () => AsyncIterable<{ kind: string; name: string; getFile?: () => Promise<File> }>;
      }>;
    };
    if (typeof winWithPicker.showDirectoryPicker === 'function') {
      try {
        setIsLoadingFolder(true);
        const dirHandle = await winWithPicker.showDirectoryPicker();
        const entries: Array<{ name: string; dataUrl: string }> = [];
        for await (const handle of dirHandle.values()) {
          if (handle.kind === 'file' && /\.(png|jpe?g|webp)$/i.test(handle.name) && handle.getFile) {
            const file = await handle.getFile();
            const dataUrl = await fileToDataUrl(file);
            entries.push({ name: handle.name, dataUrl });
            if (entries.length >= 60) break;
          }
        }
        await ingestImageEntries(entries);
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      } finally {
        setIsLoadingFolder(false);
      }
    }

    folderInputRef.current?.click();
  };

  const handleDeleteLocalMockup = async (id: string) => {
    await deleteLocalMockupFromDb(id);
    setLocalMockups((prev) => {
      const next = prev.filter((m) => m.id !== id);
      const fallback = next[0] ?? BUILTIN_MOCKUP_TEMPLATES[0];
      setSlots((prevSlots) =>
        prevSlots.map((s) =>
          s.templateId === id ? { ...s, templateId: fallback.id, placement: fallback.defaultPlacement } : s
        )
      );
      return next;
    });
  };

  // Import a mockup asset from cititex.com via our SSRF-safe server proxy -> Base64 -> IndexedDB
  const importWebMockupAsset = useCallback(
    async (opts: {
      product?: CititexWebProduct;
      color?: string;
      sideKey?: CititexWebSideKey;
      directUrl?: string;
      applyImmediately?: boolean;
    }): Promise<MockupTemplateItem | null> => {
      const { product, color = 'Black', sideKey = 'front', directUrl, applyImmediately = true } = opts;
      const targetUrl = directUrl
        ? normalizeCititexImageRequestUrl(directUrl)
        : product
        ? buildCititexAssetUrl(product.id, color, sideKey, 'master')
        : null;

      if (!targetUrl) {
        setStatusFeedback('URL mockup tidak valid (harus URL gambar resmi https://cititex.com).', 'error');
        return null;
      }

      // Reuse already-cached web mockup if identical URL exists in IndexedDB
      const existingCached = localMockups.find((m) => m.sourceUrl === targetUrl);
      if (existingCached) {
        if (applyImmediately) {
          updateActiveSlot((slot) => ({
            ...slot,
            templateId: existingCached.id,
            placement: calibrations[existingCached.id] ?? existingCached.defaultPlacement,
            spec: {
              ...slot.spec,
              productName: product ? `${product.shortCode} ${color}` : slot.spec.productName,
            },
          }));
        }
        setStatusFeedback(`Mockup "${existingCached.name}" dimuat dari cache offline.`);
        return existingCached;
      }

      const res = await fetch(`/api/cititex/image?url=${encodeURIComponent(targetUrl)}`);
      const payload = await safeParseJsonResponse<{
        ok?: boolean;
        dataUrl?: string;
        sourceUrl?: string;
        error?: string;
      }>(res);
      if (!res.ok || !payload || !payload.ok || !payload.dataUrl) {
        setStatusFeedback(
          payload?.error || `Gagal mengambil gambar mockup dari web Cititex (HTTP ${res.status}).`,
          'error'
        );
        return null;
      }

      const img = await loadHtmlImage(payload.dataUrl);
      const mappedSide: MockupSide = directUrl
        ? inferMockupMetaFromFilename(targetUrl.split('/').pop() || 'web-mockup.jpg').side
        : mapCititexSideToMockupSide(sideKey);
      const inferredMeta = inferMockupMetaFromFilename(targetUrl.split('/').pop() || '');
      const finalColor = product ? color : inferredMeta.garmentColor;
      const isLight = isLightGarmentColorName(finalColor);
      const sideLabel =
        CITITEX_WEB_SIDE_OPTIONS.find((o) => o.key === sideKey)?.label ?? mappedSide;
      const cleanName = product
        ? `${product.shortCode} ${finalColor} (${sideLabel})`
        : `${inferredMeta.cleanName} (Web)`;

      const newTemplate: MockupTemplateItem = {
        id: `web_${uid()}`,
        name: cleanName,
        side: mappedSide,
        garmentColor: finalColor,
        imageDataUrl: payload.dataUrl,
        naturalWidth: img.naturalWidth || 1000,
        naturalHeight: img.naturalHeight || 1200,
        source: 'web',
        sourceUrl: targetUrl,
        cititexProductId: product?.id,
        defaultPlacement: getQuickPlacementPreset(
          getPresetForMockupSide(mappedSide),
          isLight ? 'multiply' : 'source-over'
        ),
        createdAt: Date.now(),
      };

      await saveLocalMockupToDb(newTemplate);
      setLocalMockups((prev) => [newTemplate, ...prev]);

      if (applyImmediately) {
        const slotPreset = getPresetForMockupSide(activeSlot.spec.side);
        const sideMatches =
          getMockupSideGroup(mappedSide) === getMockupSideGroup(activeSlot.spec.side);
        const nextPlacement = getQuickPlacementPreset(
          sideMatches ? slotPreset : getPresetForMockupSide(mappedSide),
          newTemplate.defaultPlacement.blendMode
        );
        updateActiveSlot((slot) => ({
          ...slot,
          templateId: newTemplate.id,
          placement: nextPlacement,
          spec: {
            ...slot.spec,
            productName: product ? `${product.shortCode} ${finalColor}` : slot.spec.productName,
          },
        }));
      }

      setStatusFeedback(`Mockup web "${cleanName}" berhasil diimpor & tersimpan offline.`);
      return newTemplate;
    },
    [activeSlot.spec.side, calibrations, localMockups, updateActiveSlot]
  );

  const toggleTemplateSelection = useCallback((tplId: string) => {
    setSelectedTemplateIds((prev) =>
      prev.includes(tplId) ? prev.filter((id) => id !== tplId) : [...prev, tplId]
    );
  }, []);

  const handleBatchImportWebColors = async () => {
    if (!selectedWebProduct || selectedWebColorsMulti.length === 0) return;
    setIsImportingWebMockup(true);
    try {
      const addedIds: string[] = [];
      for (const clr of selectedWebColorsMulti) {
        const tpl = await importWebMockupAsset({
          product: selectedWebProduct,
          color: clr,
          sideKey: selectedWebSide,
          applyImmediately: false,
        });
        if (tpl) addedIds.push(tpl.id);
      }
      if (addedIds.length > 0) {
        setSelectedTemplateIds((prev) => Array.from(new Set([...prev, ...addedIds])));
        setSelectedWebColorsMulti([]);
        setStatusFeedback(
          `${addedIds.length} mockup warna (${selectedWebProduct.shortCode}) diimpor & masuk ke Daftar Pilihan!`
        );
      }
    } catch (err) {
      const detail = err instanceof Error && err.message ? `: ${err.message}` : '';
      setStatusFeedback(`Gagal mengimpor beberapa warna sekaligus${detail}.`, 'error');
    } finally {
      setIsImportingWebMockup(false);
    }
  };

  const handleImportSelectedWebMockup = async (
    sidesToImport: CititexWebSideKey[],
    autoSetupRow = false
  ) => {
    if (!selectedWebProduct) return;
    setIsImportingWebMockup(true);
    try {
      const importedTemplates: MockupTemplateItem[] = [];
      for (let i = 0; i < sidesToImport.length; i++) {
        const sideKey = sidesToImport[i];
        const tpl = await importWebMockupAsset({
          product: selectedWebProduct,
          color: selectedWebColor,
          sideKey,
          applyImmediately: !autoSetupRow && i === 0,
        });
        if (tpl) importedTemplates.push(tpl);
      }
      if (autoSetupRow && importedTemplates.length > 0) {
        const mergedMap = new Map<string, MockupTemplateItem>();
        for (const t of [...importedTemplates, ...allTemplates]) mergedMap.set(t.id, t);
        handleSetupFourSideRow(Array.from(mergedMap.values()), importedTemplates[0]);
      } else if (importedTemplates.length > 1) {
        setStatusFeedback(
          `${importedTemplates.length} sisi (${selectedWebProduct.shortCode} ${selectedWebColor}) berhasil diimpor ke pustaka!`
        );
      }
    } catch (err) {
      const detail = err instanceof Error && err.message ? `: ${err.message}` : '';
      setStatusFeedback(`Terjadi gangguan saat mengunduh mockup dari web Cititex${detail}.`, 'error');
    } finally {
      setIsImportingWebMockup(false);
    }
  };

  const handleImportCustomWebUrl = async () => {
    if (!customWebImageUrl.trim()) return;
    setIsImportingWebMockup(true);
    try {
      const tpl = await importWebMockupAsset({
        directUrl: customWebImageUrl,
        applyImmediately: true,
      });
      if (tpl) {
        setCustomWebImageUrl('');
        setShowCustomUrlInput(false);
      }
    } finally {
      setIsImportingWebMockup(false);
    }
  };

  // Renders a single slot card (`cititex_pair`, `mockup_only`, `artwork_dark`, `dtf_transparent`)
  const renderSlotToCanvas = useCallback(
    async (
      targetCanvas: HTMLCanvasElement,
      slot: CititexOrderSlot,
      outWidth: number,
      outHeight: number,
      mode: Exclude<ProofExportMode, 'multi_sheet' | 'row_lineup'>,
      includeSiblingSpots: boolean
    ) => {
      const tpl =
        allTemplates.find((t) => t.id === slot.templateId) ??
        allTemplates[0] ??
        BUILTIN_MOCKUP_TEMPLATES[0];
      const bundle = slotArtworkMap.get(slot.id) ?? activeArtworkBundle;
      const spotsToComposite = includeSiblingSpots
        ? slots.filter((s) => s.templateId === slot.templateId)
        : [slot];
      const spotList = spotsToComposite.length > 0 ? spotsToComposite : [slot];

      const [mockImg, ...spotArtImgs] = await Promise.all([
        loadHtmlImage(tpl.imageDataUrl),
        ...spotList.map((sp) => loadHtmlImage((slotArtworkMap.get(sp.id) ?? bundle).svgDataUrl)),
      ]);

      const mockAspect =
        (mockImg.naturalWidth || tpl.naturalWidth || 800) /
        Math.max(1, mockImg.naturalHeight || tpl.naturalHeight || 960);
      const activeIdx = Math.max(0, spotList.findIndex((s) => s.id === slot.id));
      const activeArtImg = spotArtImgs[activeIdx] ?? spotArtImgs[0];
      const artAspect = bundle.aspect;

      const ctx = targetCanvas.getContext('2d');
      if (!ctx) return;

      if (mode === 'mockup_only') {
        const w = outHeight * mockAspect;
        targetCanvas.width = Math.round(w);
        targetCanvas.height = Math.round(outHeight);
        ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
        ctx.drawImage(mockImg, 0, 0, targetCanvas.width, targetCanvas.height);
        spotList.forEach((sp, idx) => {
          const spBundle = slotArtworkMap.get(sp.id) ?? bundle;
          drawPlacedArtwork(
            ctx,
            spotArtImgs[idx],
            { x: 0, y: 0, width: targetCanvas.width, height: targetCanvas.height },
            spBundle.aspect,
            sp.placement,
            sp.id === slot.id
          );
        });
        return;
      }

      if (mode === 'dtf_transparent') {
        const w = Math.max(400, Math.round(outWidth));
        const h = Math.max(200, Math.round(w / Math.max(0.1, artAspect)));
        targetCanvas.width = w;
        targetCanvas.height = h;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(activeArtImg, 0, 0, w, h);
        return;
      }

      if (mode === 'artwork_dark') {
        const w = Math.max(400, Math.round(outWidth * 0.65));
        const h = Math.max(400, Math.round(outHeight));
        targetCanvas.width = w;
        targetCanvas.height = h;
        ctx.fillStyle = slot.spec.proofBgHex || '#5E5E5E';
        ctx.fillRect(0, 0, w, h);
        const pad = Math.round(h * 0.08);
        const boxW = w - pad * 2;
        const boxH = h - pad * 2;
        const drawW = artAspect >= boxW / boxH ? boxW : boxH * artAspect;
        const drawH = drawW / artAspect;
        ctx.drawImage(activeArtImg, (w - drawW) / 2, (h - drawH) / 2, drawW, drawH);
        return;
      }

      // Cititex Side-by-Side Proof Card
      const layout = computeCititexProofLayout({
        outputWidth: outWidth,
        outputHeight: outHeight,
        mockupAspect: mockAspect,
        artworkAspect: artAspect,
        includeSpecStrip: slot.spec.includeSpecStrip || Boolean(slot.spec.customerOwnGarment),
        bgHex: slot.spec.proofBgHex || '#5E5E5E',
      });

      targetCanvas.width = layout.canvasWidth;
      targetCanvas.height = layout.canvasHeight;
      ctx.clearRect(0, 0, layout.canvasWidth, layout.canvasHeight);

      drawRoundedRectPath(ctx, 0, 0, layout.canvasWidth, layout.canvasHeight, layout.cardRadius);
      ctx.fillStyle = layout.bgHex;
      ctx.fill();

      ctx.save();
      drawRoundedRectPath(
        ctx,
        layout.leftImageRect.x,
        layout.leftImageRect.y,
        layout.leftImageRect.width,
        layout.leftImageRect.height,
        Math.round(layout.cardRadius * 0.45)
      );
      ctx.clip();
      ctx.drawImage(
        mockImg,
        layout.leftImageRect.x,
        layout.leftImageRect.y,
        layout.leftImageRect.width,
        layout.leftImageRect.height
      );
      spotList.forEach((sp, idx) => {
        const spBundle = slotArtworkMap.get(sp.id) ?? bundle;
        drawPlacedArtwork(
          ctx,
          spotArtImgs[idx],
          layout.leftImageRect,
          spBundle.aspect,
          sp.placement,
          sp.id === slot.id
        );
      });
      ctx.restore();

      // Right pane: active slot's isolated artwork proof
      ctx.drawImage(
        activeArtImg,
        layout.rightArtworkRect.x,
        layout.rightArtworkRect.y,
        layout.rightArtworkRect.width,
        layout.rightArtworkRect.height
      );

      if (layout.footerRect) {
        const fr = layout.footerRect;
        ctx.save();
        drawRoundedRectPath(ctx, fr.x, fr.y, fr.width, fr.height, Math.round(fr.height * 0.28));
        ctx.fillStyle = 'rgba(17, 24, 39, 0.58)';
        ctx.fill();
        ctx.fillStyle = '#F3F4F6';
        ctx.font = `600 ${Math.round(fr.height * 0.36)}px Inter, Arial, sans-serif`;
        ctx.textBaseline = 'middle';
        const byoTag = slot.spec.customerOwnGarment
          ? `  ·  BAWA KAOS SENDIRI (CMT)${slot.spec.garmentNote?.trim() ? `: ${slot.spec.garmentNote.trim()}` : ''}`
          : slot.spec.productName.trim()
            ? `  ·  ${slot.spec.productName.trim()}`
            : '';
        const lineText = `${slot.spec.side.toUpperCase()}  ·  ${slot.spec.type}  ·  ${slot.spec.lebarCm} × ${slot.spec.panjangCm} cm${
          slot.spec.note.trim() ? `  ·  ${slot.spec.note.trim()}` : ''
        }${byoTag}`;
        ctx.fillText(
          lineText,
          fr.x + Math.round(fr.height * 0.4),
          fr.y + fr.height / 2,
          fr.width - Math.round(fr.height * 0.8)
        );
        ctx.restore();
      }
    },
    [activeArtworkBundle, allTemplates, slotArtworkMap, slots]
  );

  // Renders either active slot, Jejer 1 Baris (`row_lineup`), or Multi-Side Approval Sheet (`multi_sheet`)
  const renderCompositeToCanvas = useCallback(
    async (
      targetCanvas: HTMLCanvasElement,
      outWidth: number,
      outHeight: number,
      mode: ProofExportMode
    ) => {
      if (mode === 'row_lineup') {
        const rowLayout = computeMultiSideRowLayout(
          slots.length,
          Math.max(1200, Math.min(3200, slots.length * 420 + 120)),
          includeProofInRow
        );
        targetCanvas.width = rowLayout.canvasWidth;
        targetCanvas.height = rowLayout.canvasHeight;
        const ctx = targetCanvas.getContext('2d');
        if (!ctx) return;

        ctx.fillStyle = '#25272D';
        ctx.fillRect(0, 0, rowLayout.canvasWidth, rowLayout.canvasHeight);

        const hr = rowLayout.headerRect;
        ctx.save();
        drawRoundedRectPath(ctx, hr.x, hr.y, hr.width, hr.height, Math.round(hr.height * 0.25));
        ctx.fillStyle = '#181A20';
        ctx.fill();

        const headerPad = Math.round(hr.height * 0.35);
        const badgeText = activeSlot.spec.customerOwnGarment
          ? 'BAWA KAOS/BAHAN SENDIRI (CMT)'
          : activeSlot.spec.productName.trim() || `BARIS JEJER · ${slots.length} SISI`;
        ctx.font = `700 ${Math.round(hr.height * 0.28)}px Inter, Arial, sans-serif`;
        const measuredBadgeW = Math.min(
          hr.width * 0.44,
          ctx.measureText(badgeText).width + headerPad * 1.4
        );
        const badgeH = Math.round(hr.height * 0.56);
        const badgeX = hr.x + hr.width - headerPad - measuredBadgeW;
        const badgeY = hr.y + (hr.height - badgeH) / 2;

        drawRoundedRectPath(ctx, badgeX, badgeY, measuredBadgeW, badgeH, Math.round(badgeH * 0.35));
        ctx.fillStyle = activeSlot.spec.customerOwnGarment ? '#FF9A00' : '#2680EB';
        ctx.fill();
        ctx.fillStyle = activeSlot.spec.customerOwnGarment ? '#111827' : '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeText, badgeX + measuredBadgeW / 2, badgeY + badgeH / 2, measuredBadgeW - 16);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `700 ${Math.round(hr.height * 0.32)}px Inter, Arial, sans-serif`;
        const garmentSub =
          activeSlot.spec.customerOwnGarment && activeSlot.spec.garmentNote?.trim()
            ? `  ·  ${activeSlot.spec.garmentNote.trim()}`
            : '';
        const headerTitle = `${doc.title || 'Order Sablon'}  ·  Jejer ${slots.length} Sisi (Mockup + Proof)${garmentSub}`;
        ctx.fillText(
          headerTitle,
          hr.x + headerPad,
          hr.y + hr.height / 2,
          Math.max(120, badgeX - hr.x - headerPad * 2)
        );
        ctx.restore();

        for (let i = 0; i < slots.length; i++) {
          const slot = slots[i];
          const colRects = rowLayout.columnsRects[i];
          if (!colRects) continue;

          const isSelectedCol = slot.id === activeSlot.id;
          drawRoundedRectPath(
            ctx,
            colRects.columnRect.x,
            colRects.columnRect.y,
            colRects.columnRect.width,
            colRects.columnRect.height,
            14
          );
          ctx.fillStyle = '#1C1E24';
          ctx.fill();
          if (isSelectedCol) {
            ctx.save();
            ctx.strokeStyle = '#FF9A00';
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.restore();
          }

          const cr = colRects.captionRect;
          ctx.save();
          drawRoundedRectPath(ctx, cr.x, cr.y, cr.width, cr.height, 8);
          ctx.fillStyle = '#121318';
          ctx.fill();
          ctx.fillStyle = isSelectedCol ? '#FF9A00' : '#E5E7EB';
          ctx.font = `700 ${Math.max(11, Math.round(cr.height * 0.27))}px Inter, Arial, sans-serif`;
          ctx.textBaseline = 'middle';
          const labelStr = `#${i + 1} ${slot.spec.side.toUpperCase()}  ·  ${slot.spec.lebarCm}×${slot.spec.panjangCm} cm`;
          ctx.fillText(labelStr, cr.x + 12, cr.y + cr.height / 2, cr.width - 24);
          ctx.restore();

          const tpl =
            allTemplates.find((t) => t.id === slot.templateId) ??
            allTemplates[0] ??
            BUILTIN_MOCKUP_TEMPLATES[0];
          const bundle = slotArtworkMap.get(slot.id) ?? activeArtworkBundle;
          const [mockImg, activeArtImg] = await Promise.all([
            loadHtmlImage(tpl.imageDataUrl),
            loadHtmlImage(bundle.svgDataUrl),
          ]);
          const mockAspect =
            (mockImg.naturalWidth || tpl.naturalWidth || 800) /
            Math.max(1, mockImg.naturalHeight || tpl.naturalHeight || 960);

          drawRoundedRectPath(
            ctx,
            colRects.mockupCardRect.x,
            colRects.mockupCardRect.y,
            colRects.mockupCardRect.width,
            colRects.mockupCardRect.height,
            10
          );
          ctx.fillStyle = '#E6E8ED';
          ctx.fill();

          const mockDrawRect = fitAspectRect(colRects.mockupImageZoneRect, mockAspect);
          ctx.save();
          drawRoundedRectPath(
            ctx,
            colRects.mockupCardRect.x,
            colRects.mockupCardRect.y,
            colRects.mockupCardRect.width,
            colRects.mockupCardRect.height,
            10
          );
          ctx.clip();
          ctx.drawImage(mockImg, mockDrawRect.x, mockDrawRect.y, mockDrawRect.width, mockDrawRect.height);
          drawPlacedArtwork(ctx, activeArtImg, mockDrawRect, bundle.aspect, slot.placement, true);
          ctx.restore();

          if (colRects.proofCardRect && colRects.proofArtworkZoneRect) {
            const pr = colRects.proofCardRect;
            drawRoundedRectPath(ctx, pr.x, pr.y, pr.width, pr.height, 10);
            ctx.fillStyle = slot.spec.proofBgHex || '#5E5E5E';
            ctx.fill();

            const artDrawRect = fitAspectRect(colRects.proofArtworkZoneRect, bundle.aspect);
            ctx.drawImage(activeArtImg, artDrawRect.x, artDrawRect.y, artDrawRect.width, artDrawRect.height);

            ctx.save();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
            ctx.font = `600 ${Math.max(10, Math.round(pr.height * 0.068))}px Inter, Arial, sans-serif`;
            ctx.textBaseline = 'bottom';
            ctx.fillText(
              `${slot.spec.type} · ${slot.spec.note || slot.spec.side}`,
              pr.x + 12,
              pr.y + pr.height - 8,
              pr.width - 24
            );
            ctx.restore();
          }
        }
        return;
      }

      if (mode === 'mockup_3d') return;
      if (mode !== 'multi_sheet') {
        await renderSlotToCanvas(targetCanvas, activeSlot, outWidth, outHeight, mode, combineSameTemplateSpots);
        return;
      }

      const sheetLayout = computeMultiSideSheetLayout(slots.length, Math.max(1120, outWidth));
      targetCanvas.width = sheetLayout.canvasWidth;
      targetCanvas.height = sheetLayout.canvasHeight;
      const ctx = targetCanvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#25272D';
      ctx.fillRect(0, 0, sheetLayout.canvasWidth, sheetLayout.canvasHeight);

      // Top summary header with left title & right pill badge (zero horizontal squishing!)
      const hr = sheetLayout.headerRect;
      ctx.save();
      drawRoundedRectPath(ctx, hr.x, hr.y, hr.width, hr.height, Math.round(hr.height * 0.25));
      ctx.fillStyle = '#181A20';
      ctx.fill();

      const headerPad = Math.round(hr.height * 0.35);
      const badgeText = activeSlot.spec.customerOwnGarment
        ? 'BAWA KAOS/BAHAN SENDIRI (CMT)'
        : activeSlot.spec.productName.trim() || 'ORDER MULTI-SISI';
      ctx.font = `700 ${Math.round(hr.height * 0.28)}px Inter, Arial, sans-serif`;
      const measuredBadgeW = Math.min(hr.width * 0.42, ctx.measureText(badgeText).width + headerPad * 1.4);
      const badgeH = Math.round(hr.height * 0.56);
      const badgeX = hr.x + hr.width - headerPad - measuredBadgeW;
      const badgeY = hr.y + (hr.height - badgeH) / 2;

      drawRoundedRectPath(ctx, badgeX, badgeY, measuredBadgeW, badgeH, Math.round(badgeH * 0.35));
      ctx.fillStyle = activeSlot.spec.customerOwnGarment ? '#FF9A00' : '#2680EB';
      ctx.fill();

      ctx.fillStyle = activeSlot.spec.customerOwnGarment ? '#111827' : '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, badgeX + measuredBadgeW / 2, badgeY + badgeH / 2, measuredBadgeW - 16);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${Math.round(hr.height * 0.32)}px Inter, Arial, sans-serif`;
      const garmentSub =
        activeSlot.spec.customerOwnGarment && activeSlot.spec.garmentNote?.trim()
          ? `  ·  ${activeSlot.spec.garmentNote.trim()}`
          : '';
      const headerTitle = `${doc.title || 'Order Sablon'}  ·  ${slots.length} Sisi Cetak${garmentSub}`;
      ctx.fillText(
        headerTitle,
        hr.x + headerPad,
        hr.y + hr.height / 2,
        Math.max(120, badgeX - hr.x - headerPad * 2)
      );
      ctx.restore();

      // Render each slot card cleanly into its grid cell
      for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        const cell = sheetLayout.cellRects[i];
        const cellCanvas = document.createElement('canvas');
        const slotForSheet: CititexOrderSlot = {
          ...slot,
          spec: {
            ...slot.spec,
            includeSpecStrip: true,
            note: `#${i + 1} ${slot.spec.note || ''}`.trim(),
          },
        };
        await renderSlotToCanvas(
          cellCanvas,
          slotForSheet,
          Math.max(900, cell.width),
          Math.max(540, cell.height),
          'cititex_pair',
          combineSameTemplateSpots
        );
        ctx.drawImage(cellCanvas, cell.x, cell.y, cell.width, cell.height);

        // Slot number badge placed at top-right of cell (clear of left garment mockup photo!)
        ctx.save();
        const badgeSize = Math.max(24, Math.round(cell.height * 0.095));
        const bW = badgeSize * 1.45;
        const bX = cell.x + cell.width - bW - 14;
        const bY = cell.y + 12;
        drawRoundedRectPath(ctx, bX, bY, bW, badgeSize, 8);
        ctx.fillStyle = '#FF9A00';
        ctx.fill();
        ctx.fillStyle = '#111827';
        ctx.font = `700 ${Math.round(badgeSize * 0.54)}px Inter, Arial, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`#${i + 1}`, bX + bW / 2, bY + badgeSize / 2);
        ctx.restore();
      }
    },
    [
      activeArtworkBundle,
      activeSlot,
      allTemplates,
      combineSameTemplateSpots,
      doc.title,
      includeProofInRow,
      renderSlotToCanvas,
      slotArtworkMap,
      slots,
    ]
  );

  const garment3dType = useMemo(
    () => detectGarmentType3D(activeSlot.spec.productName, activeTemplate.name),
    [activeSlot.spec.productName, activeTemplate.name]
  );

  const garment3dColorHex = useMemo(
    () =>
      resolveGarmentColorHex(
        activeTemplate.garmentColor,
        activeSlot.spec.productName,
        activeTemplate.name
      ),
    [activeTemplate.garmentColor, activeSlot.spec.productName, activeTemplate.name]
  );

  const garment3dSpots = useMemo<Shirt3DSpotInput[]>(() => {
    return slots.map((sp) => {
      const b = slotArtworkMap.get(sp.id) ?? activeArtworkBundle;
      return {
        slot: sp,
        artworkSvgDataUrl: b.svgDataUrl,
        artworkAspect: b.aspect,
      };
    });
  }, [activeArtworkBundle, slotArtworkMap, slots]);

  // Re-render live preview canvas
  useEffect(() => {
    if (!isOpen || exportMode === 'mockup_3d' || !previewCanvasRef.current) return;
    let cancelled = false;
    const canvas = previewCanvasRef.current;
    renderCompositeToCanvas(canvas, 1180, 640, exportMode).catch(() => {
      if (!cancelled) setStatusFeedback('Pratinjau tidak dapat dimuat.');
    });
    return () => {
      cancelled = true;
    };
  }, [exportMode, isOpen, renderCompositeToCanvas]);

  const handleExportPng = async (action: 'download' | 'clipboard' | 'artboard') => {
    setIsExporting(true);
    try {
      const safeMode = exportMode === 'mockup_3d' ? 'mockup_only' : exportMode;
      const offscreen = document.createElement('canvas');
      await renderCompositeToCanvas(offscreen, 1920, 1040, safeMode);
      const blob = await new Promise<Blob | null>((resolve) =>
        offscreen.toBlob((b) => resolve(b), 'image/png')
      );
      if (!blob) {
        setStatusFeedback('Gagal membuat file PNG.');
        return;
      }

      const filename = buildCititexExportFilename(doc.title, activeSlot.spec, exportMode);

      if (action === 'clipboard') {
        if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          setStatusFeedback('Gambar proof tersalin! Siap paste ke Cititex / WhatsApp.');
          onNotice?.('Gambar Cititex Proof disalin ke clipboard.');
        } else {
          setStatusFeedback('Browser belum mendukung salin gambar langsung—gunakan Download PNG.');
        }
        return;
      }

      if (action === 'artboard' && onInsertProofToArtboard) {
        const dataUrl = offscreen.toDataURL('image/png');
        onInsertProofToArtboard(dataUrl, offscreen.width, offscreen.height, filename.replace(/\.png$/i, ''));
        setStatusFeedback('Kartu proof ditambahkan ke kanvas dokumen.');
        onNotice?.(`Kartu "${filename}" ditempatkan ke artboard.`);
        return;
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      setStatusFeedback(`Tersimpan: ${filename} (${offscreen.width}×${offscreen.height}px)`);
      onNotice?.(`Mockup Cititex "${filename}" berhasil diunduh.`);
    } catch {
      setStatusFeedback('Gagal mengekspor gambar proof.');
    } finally {
      setIsExporting(false);
    }
  };

  // Batch export ALL slots individually as Cititex Side-by-Side PNGs
  const handleDownloadAllSlots = async () => {
    setIsExporting(true);
    try {
      const targetMode =
        exportMode === 'multi_sheet' || exportMode === 'row_lineup' || exportMode === 'mockup_3d'
          ? 'cititex_pair'
          : exportMode;
      for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        const offscreen = document.createElement('canvas');
        await renderSlotToCanvas(offscreen, slot, 1920, 1040, targetMode, combineSameTemplateSpots);
        const blob = await new Promise<Blob | null>((resolve) =>
          offscreen.toBlob((b) => resolve(b), 'image/png')
        );
        if (!blob) continue;
        const filename = `${i + 1}-${buildCititexExportFilename(doc.title, slot.spec, targetMode)}`;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
        await new Promise((r) => setTimeout(r, 120));
      }
      setStatusFeedback(`${slots.length} file PNG tiap sisi berhasil diunduh!`);
      onNotice?.(`Batch ekspor ${slots.length} sisi Cititex selesai.`);
    } catch {
      setStatusFeedback('Gagal mengekspor batch PNG multi-sisi.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopySpecSummary = async (allSlots = false) => {
    const text = allSlots
      ? formatMultiSideCititexSummary(slots)
      : formatCititexProformaSummary(activeSlot.spec);
    try {
      await navigator.clipboard.writeText(text);
      setStatusFeedback(
        allSlots
          ? `Semua ${slots.length} baris spec Cititex disalin ke clipboard.`
          : 'Ringkasan Side / Type / Ukuran cm disalin ke clipboard.'
      );
    } catch {
      setStatusFeedback(text);
    }
  };

  const handleSaveCalibration = () => {
    saveMockupCalibration(activeTemplate.id, activeSlot.placement);
    setCalibrations((prev) => ({ ...prev, [activeTemplate.id]: activeSlot.placement }));
    setStatusFeedback(`Posisi cetak tersimpan untuk "${activeTemplate.name}".`);
  };

  // Interactive drag positioning directly over the left garment card (or any column in row_lineup!)
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (exportMode === 'dtf_transparent' || exportMode === 'artwork_dark' || exportMode === 'multi_sheet') {
      return;
    }
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();

    if (exportMode === 'row_lineup') {
      const scaleX = canvas.width / Math.max(1, rect.width);
      const scaleY = canvas.height / Math.max(1, rect.height);
      const canvasX = (e.clientX - rect.left) * scaleX;
      const canvasY = (e.clientY - rect.top) * scaleY;
      const rowLayout = computeMultiSideRowLayout(slots.length, canvas.width, includeProofInRow);

      for (let i = 0; i < slots.length; i++) {
        const colRects = rowLayout.columnsRects[i];
        const targetSlot = slots[i];
        if (!colRects || !targetSlot) continue;
        const c = colRects.columnRect;
        if (canvasX >= c.x && canvasX <= c.x + c.width && canvasY >= c.y && canvasY <= c.y + c.height) {
          setActiveSlotId(targetSlot.id);
          const m = colRects.mockupCardRect;
          if (canvasX >= m.x && canvasX <= m.x + m.width && canvasY >= m.y && canvasY <= m.y + m.height) {
            setDragState({
              startX: e.clientX,
              startY: e.clientY,
              origCx: targetSlot.placement.centerX,
              origCy: targetSlot.placement.centerY,
              rectW: colRects.mockupImageZoneRect.width / scaleX,
              rectH: colRects.mockupImageZoneRect.height / scaleY,
            });
          }
          break;
        }
      }
      return;
    }

    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    if (exportMode === 'cititex_pair' && relX > 0.48) return;
    setDragState({
      startX: e.clientX,
      startY: e.clientY,
      origCx: activeSlot.placement.centerX,
      origCy: activeSlot.placement.centerY,
      rectW: exportMode === 'cititex_pair' ? rect.width * 0.42 : rect.width,
      rectH: rect.height,
    });
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragState) return;
    const dx = (e.clientX - dragState.startX) / Math.max(1, dragState.rectW);
    const dy = (e.clientY - dragState.startY) / Math.max(1, dragState.rectH);
    setPlacement((prev) => ({
      ...prev,
      centerX: Math.max(0.08, Math.min(0.92, Number((dragState.origCx + dx).toFixed(3)))),
      centerY: Math.max(0.08, Math.min(0.92, Number((dragState.origCy + dy).toFixed(3)))),
    }));
  };

  const handleCanvasPointerUp = () => {
    setDragState(null);
  };

  const handleSendToEditableCanvas = () => {
    if (!onSendEditableMockupToCanvas) return;
    const templatesById: Record<string, MockupTemplateItem> = {};
    for (const t of allTemplates) {
      templatesById[t.id] = t;
    }

    let slotsToSend = slots;
    if (selectedTemplateIds.length > 0) {
      const validSelected = selectedTemplateIds
        .map((id) => templatesById[id])
        .filter((t): t is MockupTemplateItem => Boolean(t));
      if (validSelected.length > 0) {
        slotsToSend = validSelected.map((tpl) => {
          const calibrated = calibrations[tpl.id];
          const sidePreset = getPresetForMockupSide(tpl.side);
          return {
            id: `slot_${uid()}`,
            templateId: tpl.id,
            placement:
              calibrated ??
              getQuickPlacementPreset(sidePreset, tpl.defaultPlacement.blendMode),
            spec: {
              ...activeSlot.spec,
              side: tpl.side,
              productName: tpl.name,
            },
            sourceMode: activeSlot.sourceMode,
            sourceObjectIds: [...activeSlot.sourceObjectIds],
            sourceArtboardId: activeSlot.sourceArtboardId,
          };
        });
      }
    }

    onSendEditableMockupToCanvas({
      slots: slotsToSend,
      templatesById,
      includeProofCards: mockupOnlyToCanvas ? false : includeProofInRow,
      createArtboard: !withoutArtboard,
      mockupOnly: mockupOnlyToCanvas,
      placeAtPointer: withoutArtboard,
    });
  };

  const handleOpenCititex = () => {
    const target = cititexUrl.trim() || 'https://sys3.cititex.com/cititexbali/admin/';
    if (window.vektorDesktop?.openExternal) {
      window.vektorDesktop.openExternal(target).catch(() => undefined);
      return;
    }
    window.open(target, '_blank', 'noopener,noreferrer');
  };

  // Context-aware quick presets shown in the bottom bar
  const quickPresetButtons = useMemo((): Array<{ id: QuickPlacementPreset; label: string }> => {
    const group = getMockupSideGroup(activeSlot.spec.side);
    if (group === 'pants') {
      return [
        { id: 'pants_left_thigh', label: 'Paha Kiri' },
        { id: 'pants_right_thigh', label: 'Paha Kanan' },
        { id: 'pants_back', label: 'Celana Belakang' },
      ];
    }
    if (group === 'back') {
      return [
        { id: 'back_upper', label: 'Punggung Atas' },
        { id: 'back_bottom', label: 'Belakang Bawah' },
        { id: 'back_bottom_left', label: 'Blkg Bawah Kiri' },
        { id: 'back_bottom_right', label: 'Blkg Bawah Kanan' },
        { id: 'oversize', label: 'Oversize' },
      ];
    }
    if (group === 'sleeve_left' || group === 'sleeve_right') {
      return [
        { id: 'sleeve_left_arm', label: 'Lengan Kiri (Kaos)' },
        { id: 'sleeve_right_arm', label: 'Lengan Kanan (Kaos)' },
        { id: 'sleeve_center', label: 'Foto Lengan Close-up' },
      ];
    }
    return [
      { id: 'full_front', label: 'Dada Tengah' },
      { id: 'left_chest', label: 'Dada Kiri' },
      { id: 'right_chest', label: 'Dada Kanan' },
      { id: 'front_bottom_left', label: 'Bawah Kiri' },
      { id: 'front_bottom_right', label: 'Bawah Kanan' },
      { id: 'neck_label', label: 'Label Leher' },
      { id: 'oversize', label: 'Oversize' },
    ];
  }, [activeSlot.spec.side]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Mockup Kaos & Cititex Proforma Studio"
      onClick={onClose}
    >
      <div
        className="bg-[#1C1D21] border border-[#32353D] rounded-xl w-full max-w-6xl h-[94vh] max-h-[850px] shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-2.5 border-b border-[#32353D] bg-[#232429] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#FF9A00]/15 border border-[#FF9A00]/30 flex items-center justify-center">
              <Shirt className="w-4 h-4 text-[#FF9A00]" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Mockup Kaos, Celana &amp; Cititex Proforma Studio</h2>
              <p className="text-[11px] text-[#9CA3AF]">
                Kelola order multi-sisi (depan, dada kiri/kanan, bawah, belakang, lengan, label, celana) &amp; bahan bawa sendiri
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenCititex}
              className="px-2.5 py-1.5 rounded-md bg-[#25272C] hover:bg-[#32353D] border border-[#3A3D47] text-xs text-[#E5E7EB] flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#FF9A00]" /> Buka Cititex
            </button>
            <button
              type="button"
              aria-label="Tutup studio mockup Cititex"
              onClick={onClose}
              className="p-1.5 rounded-md text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Multi-Side Order Slot Strip */}
        <div className="px-4 py-2 border-b border-[#2E3139] bg-[#18191E] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF] mr-1">
              Sisi Order ({slots.length}):
            </span>
            {slots.map((slot, index) => {
              const isSelected = slot.id === activeSlot.id;
              return (
                <div
                  key={slot.id}
                  className={`inline-flex items-center rounded-md border text-[11px] overflow-hidden ${
                    isSelected
                      ? 'bg-[#FF9A00]/20 border-[#FF9A00] text-[#FFD080]'
                      : 'bg-[#22242A] border-[#32353D] text-[#D1D5DB] hover:border-[#4B5563]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSlotId(slot.id);
                      if (exportMode === 'multi_sheet') setExportMode('cititex_pair');
                    }}
                    className="px-2.5 py-1 flex items-center gap-1.5 font-medium"
                  >
                    <span className="font-mono-num text-[10px] opacity-80">#{index + 1}</span>
                    <span>{slot.spec.side}</span>
                    <span className="text-[10px] opacity-75">
                      ({slot.spec.lebarCm}×{slot.spec.panjangCm})
                    </span>
                  </button>
                  {slots.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Hapus sisi ${slot.spec.side}`}
                      onClick={() => handleRemoveSlot(slot.id)}
                      className="px-1.5 py-1 hover:bg-[#EF4444]/20 hover:text-[#FCA5A5] border-l border-current/15"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <select
              aria-label="Pilih sisi tambahan"
              value={quickAddSide}
              onChange={(e) => setQuickAddSide(e.target.value as MockupSide)}
              className="px-2 py-1 rounded bg-[#22242A] border border-[#383B44] text-[11px] text-[#E5E7EB] focus:outline-none focus:border-[#2680EB]"
            >
              {MOCKUP_SIDE_GROUPS.map((grp) => (
                <optgroup key={grp.groupLabel} label={grp.groupLabel}>
                  {grp.sides.map((s) => (
                    <option key={s.side} value={s.side}>
                      {s.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <button
              type="button"
              onClick={() => handleAddSideSlot(quickAddSide)}
              className="px-2.5 py-1 rounded bg-[#2680EB] hover:bg-[#1E6CD1] text-[11px] font-medium text-white flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Sisi
            </button>
            <button
              type="button"
              onClick={() => handleSetupFourSideRow()}
              title="Buat otomatis 4 sisi berjejer: Depan, Belakang, Lengan Kiri, Lengan Kanan"
              className="px-2.5 py-1 rounded bg-[#FF9A00]/20 hover:bg-[#FF9A00]/30 border border-[#FF9A00]/50 text-[11px] font-semibold text-[#FFD080] flex items-center gap-1 shrink-0"
            >
              <Sparkles className="w-3 h-3 text-[#FF9A00]" /> + Set 4 Sisi (Jejer)
            </button>
          </div>
        </div>

        {/* Body 3-Column Studio */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[288px_1fr_320px] overflow-hidden">
          {/* LEFT: Mockup Library (Local + Web Cititex + Built-in) */}
          <div className="border-b lg:border-b-0 lg:border-r border-[#2E3139] bg-[#16171B] flex flex-col min-h-0">
            <div className="p-3 border-b border-[#2A2D34] space-y-2 shrink-0">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                  Pustaka Mockup
                </span>
                <span className="text-[10px] text-[#6B7280] font-mono-num">
                  {localMockups.length} tersimpan
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={handlePickLocalFolder}
                  disabled={isLoadingFolder}
                  className="px-2 py-1.5 rounded-md bg-[#2680EB] hover:bg-[#1E6CD1] text-[11px] font-medium text-white flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                  <span>{isLoadingFolder ? 'Memuat...' : 'Pilih Folder'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isLoadingFolder}
                  className="px-2 py-1.5 rounded-md bg-[#25272C] hover:bg-[#32353D] border border-[#383B44] text-[11px] text-[#E5E7EB] flex items-center justify-center gap-1.5"
                >
                  <ImagePlus className="w-3.5 h-3.5 shrink-0" />
                  <span>Upload File</span>
                </button>
              </div>

              <div className="grid grid-cols-4 gap-0.5 bg-[#111216] p-0.5 rounded-md border border-[#2A2D34] text-[11px]">
                {(['all', 'local', 'web', 'builtin'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setLibraryFilter(tab)}
                    className={`py-1 rounded text-center transition-colors ${
                      libraryFilter === tab
                        ? tab === 'web'
                          ? 'bg-[#FF9A00] text-[#111827] font-semibold'
                          : 'bg-[#2A2D35] text-white font-medium'
                        : 'text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {tab === 'all' ? 'Semua' : tab === 'local' ? 'Lokal' : tab === 'web' ? 'Web Cititex' : 'Bawaan'}
                  </button>
                ))}
              </div>
            </div>

            {libraryFilter === 'web' ? (
              <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
                {/* Web Catalog Status & Search */}
                <div className="p-2 rounded-lg bg-[#1D1F25] border border-[#2A2D34] space-y-2">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[11px] font-medium text-[#FFD080] flex items-center gap-1">
                      <Globe className="w-3.5 h-3.5 shrink-0 text-[#FF9A00]" />
                      <span>Katalog cititex.com/id/design</span>
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#111216] border border-[#2E3139] text-[#9CA3AF]">
                      {webCatalogStatus === 'loading'
                        ? 'Sinkron...'
                        : webCatalogStatus === 'live'
                        ? 'Live'
                        : 'Siap'}
                    </span>
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      aria-label="Cari produk web Cititex"
                      value={webSearchQuery}
                      onChange={(e) => setWebSearchQuery(e.target.value)}
                      placeholder="Cari: 7200, 3600, Hoodie, Polo..."
                      className="w-full pl-7 pr-2 py-1 rounded bg-[#111216] border border-[#2E3139] text-[11px] text-white placeholder-[#6B7280] focus:outline-none focus:border-[#FF9A00]"
                    />
                  </div>

                  <select
                    aria-label="Filter kategori produk Cititex"
                    value={webCategoryFilter}
                    onChange={(e) =>
                      setWebCategoryFilter(e.target.value as 'Semua' | CititexWebCategoryGroup)
                    }
                    className="w-full px-2 py-1 rounded bg-[#111216] border border-[#2E3139] text-[11px] text-[#E5E7EB] focus:outline-none focus:border-[#FF9A00]"
                  >
                    <option value="Semua">Semua Kategori ({webProducts.length} Produk)</option>
                    <option value="T-Shirts">T-Shirts (Kaos)</option>
                    <option value="Jacket & Hoodies">Jacket &amp; Hoodies</option>
                    <option value="Polo T-Shirt">Polo T-Shirt</option>
                    <option value="Sport T-Shirts">Sport / Dri-Fit</option>
                    <option value="Headwear">Headwear (Topi)</option>
                  </select>
                </div>

                {/* Selected Product Color & Side Configurator */}
                {selectedWebProduct && (
                  <div className="p-2.5 rounded-lg bg-[#1A1C22] border border-[#FF9A00]/40 space-y-2">
                    <div className="flex items-start gap-2">
                      <CititexRemoteThumb
                        src={`/api/cititex/image?format=raw&productId=${selectedWebProduct.id}&color=${encodeURIComponent(
                          selectedWebColor
                        )}&side=${selectedWebSide}`}
                        alt={`${selectedWebProduct.shortCode} ${selectedWebColor}`}
                        colorName={selectedWebColor}
                        className="w-14 h-16"
                        iconClassName="w-6 h-6"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-white leading-tight">
                          {selectedWebProduct.name}
                        </div>
                        <div className="text-[10px] text-[#9CA3AF] mt-0.5">
                          {selectedWebProduct.specBadge}
                        </div>
                        <div className="text-[10px] text-[#FFD080] mt-1 font-medium">
                          Warna: {selectedWebColor}
                        </div>
                      </div>
                    </div>

                    {/* Color Swatch Selector (Single or Multi-Color Batch) */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] text-[#9CA3AF] uppercase tracking-wider">
                          Pilih Warna ({selectedWebProduct.colors.length}):
                        </span>
                        <label className="flex items-center gap-1 text-[10px] text-[#FFD080] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={multiColorMode}
                            onChange={(e) => setMultiColorMode(e.target.checked)}
                            className="accent-[#FF9A00]"
                          />
                          <span>Pilih Banyak Warna</span>
                        </label>
                      </div>
                      <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto p-1 rounded bg-[#111216] border border-[#2A2D34]">
                        {selectedWebProduct.colors.map((clr) => {
                          const isColorActive = clr === selectedWebColor;
                          const isMultiChecked = selectedWebColorsMulti.includes(clr);
                          return (
                            <button
                              key={clr}
                              type="button"
                              aria-label={`Warna ${clr}`}
                              title={multiColorMode ? `Centang/hapus warna ${clr}` : clr}
                              onClick={(e) => {
                                setSelectedWebColor(clr);
                                if (multiColorMode || e.shiftKey || e.ctrlKey || e.metaKey) {
                                  setSelectedWebColorsMulti((prev) =>
                                    prev.includes(clr)
                                      ? prev.filter((c) => c !== clr)
                                      : [...prev, clr]
                                  );
                                }
                              }}
                              className={`relative w-4 h-4 rounded-sm border transition-transform ${
                                isMultiChecked
                                  ? 'border-[#10B981] scale-110 ring-1 ring-[#10B981]'
                                  : isColorActive
                                  ? 'border-[#FF9A00] scale-110 ring-1 ring-[#FF9A00]'
                                  : 'border-[#3F4350] hover:scale-105'
                              }`}
                              style={{ backgroundColor: getCititexColorHex(clr) }}
                            >
                              {isMultiChecked && (
                                <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#10B981] border border-[#111216]" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                      {selectedWebColorsMulti.length > 0 && (
                        <div className="flex items-center justify-between gap-1 pt-0.5">
                          <button
                            type="button"
                            disabled={isImportingWebMockup}
                            onClick={handleBatchImportWebColors}
                            className="flex-1 px-2 py-1 rounded bg-[#10B981] hover:bg-[#059669] text-[10px] font-semibold text-[#06281E] disabled:opacity-60"
                          >
                            {isImportingWebMockup
                              ? 'Mengunduh warna...'
                              : `Impor & Pilih ×${selectedWebColorsMulti.length} Warna`}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedWebColorsMulti([])}
                            className="px-1.5 py-1 rounded bg-[#25272C] hover:bg-[#32353D] text-[10px] text-[#9CA3AF]"
                          >
                            Reset
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Side View Selector */}
                    <div className="space-y-1">
                      <span className="text-[10px] text-[#9CA3AF] uppercase tracking-wider">
                        Sisi Mockup Web:
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {CITITEX_WEB_SIDE_OPTIONS.map((opt) => {
                          const probedList = probedSidesByKey[activeWebProbeKey];
                          const isAvailable = probedList
                            ? probedList.includes(opt.key)
                            : selectedWebProduct.sides.includes(opt.key);
                          const active = selectedWebSide === opt.key;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              disabled={!isAvailable}
                              onClick={() => setSelectedWebSide(opt.key)}
                              className={`px-1.5 py-0.5 rounded text-[10px] border transition-colors ${
                                active
                                  ? 'bg-[#2680EB] border-[#2680EB] text-white font-medium'
                                  : isAvailable
                                  ? 'bg-[#22242A] border-[#32353D] text-[#D1D5DB] hover:border-[#4B5563]'
                                  : 'bg-[#16171B] border-[#25272C] text-[#4B5563] line-through cursor-not-allowed'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Import Actions */}
                    <div className="grid grid-cols-1 gap-1.5 pt-0.5">
                      <button
                        type="button"
                        disabled={isImportingWebMockup}
                        onClick={() => handleImportSelectedWebMockup([selectedWebSide])}
                        className="w-full px-2.5 py-1.5 rounded bg-[#FF9A00] hover:bg-[#F59E0B] text-[11px] font-semibold text-[#111827] flex items-center justify-center gap-1.5 disabled:opacity-60"
                      >
                        {isImportingWebMockup ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {isImportingWebMockup ? 'Mengunduh...' : 'Ambil & Pakai Sisi Ini'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={isImportingWebMockup}
                        onClick={async () => {
                          setIsImportingWebMockup(true);
                          try {
                            const tpl = await importWebMockupAsset({
                              product: selectedWebProduct,
                              color: selectedWebColor,
                              sideKey: selectedWebSide,
                              applyImmediately: false,
                            });
                            if (tpl) {
                              setSelectedTemplateIds((prev) =>
                                prev.includes(tpl.id) ? prev : [...prev, tpl.id]
                              );
                              setStatusFeedback(`"${tpl.name}" ditambahkan ke pilihan banyak.`);
                            }
                          } finally {
                            setIsImportingWebMockup(false);
                          }
                        }}
                        className="w-full px-2 py-1 rounded bg-[#10B981]/15 hover:bg-[#10B981]/25 border border-[#10B981]/40 text-[11px] text-[#34D399] font-medium disabled:opacity-60"
                      >
                        + Tambah ke Daftar Pilihan ({selectedTemplateIds.length})
                      </button>

                      <button
                        type="button"
                        disabled={isImportingWebMockup}
                        onClick={() => {
                          const probed = probedSidesByKey[activeWebProbeKey];
                          const pair: CititexWebSideKey[] = ['front', 'back'].filter((k) =>
                            (probed ?? selectedWebProduct.sides).includes(k as CititexWebSideKey)
                          ) as CititexWebSideKey[];
                          handleImportSelectedWebMockup(pair.length > 0 ? pair : ['front'], false);
                        }}
                        className="w-full px-2 py-1 rounded bg-[#25272C] hover:bg-[#32353D] border border-[#383B44] text-[11px] text-[#E5E7EB] disabled:opacity-60"
                      >
                        Impor Depan + Belakang Sekaligus
                      </button>

                      <button
                        type="button"
                        disabled={isImportingWebMockup}
                        onClick={() => {
                          const probed = probedSidesByKey[activeWebProbeKey];
                          const four: CititexWebSideKey[] = ['front', 'back', 'left', 'right'].filter((k) =>
                            (probed ?? selectedWebProduct.sides).includes(k as CititexWebSideKey)
                          ) as CititexWebSideKey[];
                          handleImportSelectedWebMockup(four.length > 0 ? four : ['front'], true);
                        }}
                        className="w-full px-2 py-1 rounded bg-[#1E293B] hover:bg-[#27364F] border border-[#3B82F6]/40 text-[11px] text-[#93C5FD] font-medium disabled:opacity-60"
                      >
                        Impor 4 Sisi &amp; Susun Baris Jejer
                      </button>
                    </div>
                  </div>
                )}

                {/* Product List */}
                <div className="space-y-1">
                  <div className="text-[10px] text-[#9CA3AF] uppercase tracking-wider px-0.5">
                    Pilih Produk ({filteredWebProducts.length})
                  </div>
                  {filteredWebProducts.map((prod) => {
                    const active = prod.id === selectedWebProduct.id;
                    const thumbColor = prod.colors[0] || 'Black';
                    return (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => setSelectedWebProductId(prod.id)}
                        className={`w-full flex items-center gap-2 p-1.5 rounded-lg border text-left transition-colors ${
                          active
                            ? 'bg-[#2680EB]/15 border-[#2680EB]'
                            : 'bg-[#1D1F25] border-[#2A2D34] hover:border-[#414552]'
                        }`}
                      >
                        <CititexRemoteThumb
                          src={`/api/cititex/image?format=raw&productId=${prod.id}&color=${encodeURIComponent(
                            thumbColor
                          )}&side=front&variant=thumb`}
                          alt={prod.shortCode}
                          colorName={thumbColor}
                          lazy
                          className="w-9 h-10"
                          iconClassName="w-4 h-4"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-medium text-white truncate">{prod.name}</div>
                          <div className="text-[10px] text-[#9CA3AF] truncate">{prod.specBadge}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Paste Direct Cititex Asset URL Fallback */}
                <div className="pt-1 border-t border-[#2A2D34] space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setShowCustomUrlInput((v) => !v)}
                    className="w-full text-left text-[11px] text-[#60A5FA] hover:underline flex items-center gap-1"
                  >
                    <Link2 className="w-3 h-3" />
                    <span>{showCustomUrlInput ? 'Tutup Input URL' : 'Tempel Link Gambar Cititex Manual'}</span>
                  </button>
                  {showCustomUrlInput && (
                    <div className="space-y-1.5">
                      <input
                        type="url"
                        aria-label="Link gambar mockup Cititex"
                        value={customWebImageUrl}
                        onChange={(e) => setCustomWebImageUrl(e.target.value)}
                        placeholder="https://cititex.com/master/api/v1/uploads/..."
                        className="w-full px-2 py-1 rounded bg-[#111216] border border-[#32353D] text-[10px] text-white placeholder-[#6B7280] focus:outline-none focus:border-[#2680EB]"
                      />
                      <button
                        type="button"
                        disabled={isImportingWebMockup || !customWebImageUrl.trim()}
                        onClick={handleImportCustomWebUrl}
                        className="w-full py-1 rounded bg-[#2680EB] hover:bg-[#1E6CD1] text-[11px] font-medium text-white disabled:opacity-50"
                      >
                        Impor Link Ini
                      </button>
                    </div>
                  )}
                </div>

                {/* Cached Web Mockups already saved in IndexedDB */}
                {visibleTemplates.length > 0 && (
                  <div className="pt-1.5 border-t border-[#2A2D34] space-y-1">
                    <div className="flex items-center justify-between px-0.5">
                      <span className="text-[10px] text-[#34D399] uppercase tracking-wider">
                        Mockup Web Tersimpan ({visibleTemplates.length})
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedTemplateIds((prev) =>
                              Array.from(new Set([...prev, ...visibleTemplates.map((t) => t.id)]))
                            )
                          }
                          className="text-[10px] text-[#93C5FD] hover:underline"
                        >
                          Pilih Semua
                        </button>
                        {selectedTemplateIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setSelectedTemplateIds([])}
                            className="text-[10px] text-[#FCA5A5] hover:underline"
                          >
                            Batal ({selectedTemplateIds.length})
                          </button>
                        )}
                      </div>
                    </div>
                    {visibleTemplates.map((tpl) => {
                      const active = tpl.id === activeTemplate.id;
                      const isBatchSelected = selectedTemplateIds.includes(tpl.id);
                      return (
                        <div
                          key={tpl.id}
                          className={`group flex items-center gap-2 p-1.5 rounded-lg border ${
                            isBatchSelected
                              ? 'bg-[#10B981]/15 border-[#10B981]'
                              : active
                              ? 'bg-[#2680EB]/15 border-[#2680EB]'
                              : 'bg-[#1D1F25] border-[#2A2D34] hover:border-[#414552]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            aria-label={`Pilih batch ${tpl.name}`}
                            checked={isBatchSelected}
                            onChange={() => toggleTemplateSelection(tpl.id)}
                            className="accent-[#10B981] shrink-0 cursor-pointer"
                          />
                          <button
                            type="button"
                            onClick={() => handleSelectTemplate(tpl)}
                            className="flex items-center gap-2 flex-1 min-w-0 text-left"
                          >
                            <img
                              src={tpl.imageDataUrl}
                              alt={tpl.name}
                              className="w-9 h-10 rounded object-cover bg-[#E5E7EB] border border-[#32353D] shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-[11px] font-medium text-white truncate">{tpl.name}</div>
                              <div className="text-[10px] text-[#9CA3AF]">{tpl.side} · Cache Offline</div>
                            </div>
                          </button>
                          <button
                            type="button"
                            aria-label={`Hapus mockup ${tpl.name}`}
                            onClick={() => handleDeleteLocalMockup(tpl.id)}
                            className="p-1 rounded text-[#6B7280] hover:text-[#EF4444] shrink-0"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
                {visibleTemplates.length > 0 && (
                  <div className="flex items-center justify-between px-1 pb-1 border-b border-[#25272E] text-[10px]">
                    <span className="text-[#9CA3AF]">
                      Pilih Banyak ({selectedTemplateIds.length} dipilih)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedTemplateIds((prev) =>
                            Array.from(new Set([...prev, ...visibleTemplates.map((t) => t.id)]))
                          )
                        }
                        className="text-[#93C5FD] hover:underline"
                      >
                        Pilih Semua
                      </button>
                      {selectedTemplateIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedTemplateIds([])}
                          className="text-[#FCA5A5] hover:underline"
                        >
                          Bersihkan
                        </button>
                      )}
                    </div>
                  </div>
                )}
                {visibleTemplates.length === 0 ? (
                  <div className="py-8 px-3 text-center space-y-2">
                    <p className="text-xs text-[#9CA3AF]">Belum ada file mockup lokal tersimpan.</p>
                    <p className="text-[11px] text-[#6B7280]">
                      Klik Pilih Folder, Upload File, atau tab Web Cititex untuk mengambil kaos resmi dari cititex.com/id/design.
                    </p>
                  </div>
                ) : (
                  visibleTemplates.map((tpl) => {
                    const active = tpl.id === activeTemplate.id;
                    const isBatchSelected = selectedTemplateIds.includes(tpl.id);
                    const hasSavedCal = Boolean(calibrations[tpl.id]);
                    return (
                      <div
                        key={tpl.id}
                        className={`group flex items-center gap-2 p-2 rounded-lg border transition-colors ${
                          isBatchSelected
                            ? 'bg-[#10B981]/15 border-[#10B981]'
                            : active
                            ? 'bg-[#2680EB]/15 border-[#2680EB]'
                            : 'bg-[#1D1F25] border-[#2A2D34] hover:border-[#414552]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Pilih batch ${tpl.name}`}
                          checked={isBatchSelected}
                          onChange={() => toggleTemplateSelection(tpl.id)}
                          className="accent-[#10B981] shrink-0 cursor-pointer"
                        />
                        <button
                          type="button"
                          onClick={() => handleSelectTemplate(tpl)}
                          className="flex items-center gap-2.5 flex-1 min-w-0 text-left"
                        >
                          <img
                            src={tpl.imageDataUrl}
                            alt={tpl.name}
                            className="w-11 h-12 rounded object-cover bg-[#E5E7EB] border border-[#32353D] shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-medium text-white truncate">{tpl.name}</div>
                            <div className="text-[10px] text-[#9CA3AF] flex items-center gap-1.5 mt-0.5">
                              <span>{tpl.side}</span>
                              <span>·</span>
                              <span>
                                {tpl.source === 'web'
                                  ? 'Web Cititex'
                                  : tpl.source === 'local'
                                  ? 'Lokal'
                                  : 'Bawaan'}
                              </span>
                              {hasSavedCal && (
                                <span className="text-[#10B981]" title="Posisi zona cetak tersimpan">
                                  · Kalibrasi
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                        {(tpl.source === 'local' || tpl.source === 'web') && (
                          <button
                            type="button"
                            aria-label={`Hapus mockup ${tpl.name}`}
                            onClick={() => handleDeleteLocalMockup(tpl.id)}
                            className="p-1 rounded text-[#6B7280] hover:text-[#EF4444] hover:bg-[#2A2D34] shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* CENTER: Live Composite Preview & Layout Mode */}
          <div className="bg-[#141518] flex flex-col min-h-0 overflow-hidden">
            {/* Toolbar strip above preview */}
            <div className="px-3.5 py-2 border-b border-[#2A2D34] bg-[#191A1F] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1 flex-wrap">
                {([
                  { id: 'cititex_pair', label: 'Cititex Side-by-Side' },
                  { id: 'mockup_3d', label: 'Mockup 3D' },
                  { id: 'row_lineup', label: `Jejer 1 Baris (${slots.length})` },
                  { id: 'multi_sheet', label: `Sheet Grid (${slots.length})` },
                  { id: 'mockup_only', label: 'Mockup Saja' },
                  { id: 'artwork_dark', label: 'Artwork Proof' },
                  { id: 'dtf_transparent', label: 'DTF PNG' },
                ] as const).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setExportMode(m.id);
                      if (m.id === 'mockup_only') {
                        setMockupOnlyToCanvas(true);
                      }
                    }}
                    className={`px-2 py-1 rounded text-[11px] border transition-colors ${
                      exportMode === m.id
                        ? 'bg-[#2680EB] border-[#2680EB] text-white font-medium'
                        : 'bg-[#22242A] border-[#32353D] text-[#D1D5DB] hover:border-[#4B5563]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-[11px] flex-wrap">
                <label className="flex items-center gap-1 text-[#D1D5DB] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoCropArtwork}
                    onChange={(e) => setAutoCropArtwork(e.target.checked)}
                    className="accent-[#2680EB]"
                  />
                  <span>Auto-Crop</span>
                </label>

                {exportMode === 'row_lineup' && (
                  <label
                    className="flex items-center gap-1 text-[#FFD080] cursor-pointer"
                    title="Tampilkan kotak Artwork Proof (#5E5E5E) sejajar di bawah tiap mockup baju/lengan"
                  >
                    <input
                      type="checkbox"
                      checked={includeProofInRow}
                      onChange={(e) => setIncludeProofInRow(e.target.checked)}
                      className="accent-[#FF9A00]"
                    />
                    <span>Proof Bawah</span>
                  </label>
                )}

                {slots.length > 1 && exportMode !== 'row_lineup' && (
                  <label
                    className="flex items-center gap-1 text-[#D1D5DB] cursor-pointer"
                    title="Tampilkan seluruh titik sablon pada sisi baju/celana yang sama secara bersamaan"
                  >
                    <input
                      type="checkbox"
                      checked={combineSameTemplateSpots}
                      onChange={(e) => setCombineSameTemplateSpots(e.target.checked)}
                      className="accent-[#FF9A00]"
                    />
                    <span>Gabung Spot di Foto</span>
                  </label>
                )}

                {/* Per-slot artwork source picker */}
                <div className="flex items-center gap-1">
                  {artboardsList.length > 1 && (
                    <select
                      aria-label="Sumber Artboard Sisi Ini"
                      value={activeSlot.sourceMode === 'selection' ? '__sel__' : activeSlot.sourceArtboardId}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '__sel__') {
                          updateActiveSlot((s) => ({
                            ...s,
                            sourceMode: 'selection',
                            sourceObjectIds: selectedIds.length > 0 ? [...selectedIds] : s.sourceObjectIds,
                          }));
                        } else {
                          updateActiveSlot((s) => ({
                            ...s,
                            sourceMode: 'artboard',
                            sourceArtboardId: val,
                          }));
                        }
                      }}
                      className="px-1.5 py-1 rounded bg-[#22242A] border border-[#383B44] text-[11px] text-[#E5E7EB]"
                    >
                      {selectedIds.length > 0 && <option value="__sel__">Seleksi Kanvas</option>}
                      {artboardsList.map((ab) => (
                        <option key={ab.id} value={ab.id}>
                          {ab.name}
                        </option>
                      ))}
                    </select>
                  )}

                  {selectedIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveSlot((s) => ({
                          ...s,
                          sourceMode: s.sourceMode === 'selection' ? 'artboard' : 'selection',
                          sourceObjectIds: [...selectedIds],
                        }))
                      }
                      className="px-2 py-1 rounded bg-[#25272C] hover:bg-[#32353D] border border-[#383B44] text-[#E5E7EB] flex items-center gap-1"
                      title="Gunakan objek yang sedang diseleksi di kanvas untuk sisi ini"
                    >
                      <Layers className="w-3 h-3 text-[#60A5FA]" />
                      {activeSlot.sourceMode === 'selection'
                        ? `Seleksi (${activeSlot.sourceObjectIds.length})`
                        : `Ambil Seleksi (${selectedIds.length})`}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Interactive Preview Stage */}
            <div className="flex-1 min-h-0 p-3.5 flex flex-col items-center justify-center relative overflow-auto">
              <div
                className={`w-full flex flex-col items-center gap-2 ${
                  exportMode === 'row_lineup' ? 'max-w-4xl' : 'max-w-2xl'
                }`}
              >
                {exportMode === 'mockup_3d' ? (
                  <Shirt3DMockupViewer
                    garmentType={garment3dType}
                    garmentColorHex={garment3dColorHex}
                    garmentImageDataUrl={activeTemplate.imageDataUrl}
                    colorLabel={activeTemplate.garmentColor || ''}
                    productLabel={activeSlot.spec.productName || activeTemplate.name}
                    activeSide={activeSlot.spec.side}
                    spots={garment3dSpots}
                    useSampledPhotoColor={activeTemplate.source === 'web' || activeTemplate.source === 'local'}
                  />
                ) : (
                  <>
                    <div
                      className={`relative rounded-xl overflow-hidden shadow-2xl border border-[#2F333D] ${
                        exportMode === 'dtf_transparent'
                          ? 'bg-[repeating-conic-gradient(#262930_0%_25%,#1E2026_0%_50%)] bg-[length:16px_16px]'
                          : 'bg-[#1D1E22]'
                      }`}
                    >
                      <canvas
                        ref={previewCanvasRef}
                        data-testid="cititex-proof-canvas"
                        onPointerDown={handleCanvasPointerDown}
                        onPointerMove={handleCanvasPointerMove}
                        onPointerUp={handleCanvasPointerUp}
                        onPointerLeave={handleCanvasPointerUp}
                        className={`max-w-full max-h-[395px] w-auto h-auto block ${
                          exportMode === 'cititex_pair' ||
                          exportMode === 'mockup_only' ||
                          exportMode === 'row_lineup'
                            ? 'cursor-move'
                            : 'cursor-default'
                        }`}
                      />
                    </div>
                    <p className="text-[11px] text-[#9CA3AF] flex items-center gap-1.5 text-center">
                      <Move className="w-3 h-3 text-[#60A5FA] shrink-0" />
                      <span>
                        {exportMode === 'row_lineup'
                          ? `Mode Jejer ${slots.length} Sisi · Klik/seret langsung sablon di salah satu kolom, atau klik "Kirim Jejer ke Kanvas" untuk edit bebas di pasteboard`
                          : exportMode === 'multi_sheet'
                          ? `Menampilkan sheet gabungan ${slots.length} sisi cetak sekaligus · Klik pill sisi di atas untuk edit masing-masing titik`
                          : `Seret desain di foto sebelah kiri untuk atur posisi ${activeSlot.spec.side} · ${activeArtworkBundle.objectCount} objek aktif${
                              siblingSpotsOnSameTemplate.length > 1
                                ? ` (${siblingSpotsOnSameTemplate.length} spot di baju ini)`
                                : ''
                            }`}
                      </span>
                    </p>
                  </>
                )}
              </div>
            </div>

            {/* Quick Placement Bar */}
            <div className="px-3.5 py-2 border-t border-[#2A2D34] bg-[#191A1F] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] text-[#9CA3AF]">Posisi Cepat:</span>
                {quickPresetButtons.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlacement((prev) => getQuickPlacementPreset(p.id, prev.blendMode))}
                    className="px-2 py-1 rounded bg-[#25272C] hover:bg-[#32353D] border border-[#32353D] text-[11px] text-[#E5E7EB]"
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleSaveCalibration}
                className="px-2.5 py-1 rounded bg-[#10B981]/15 hover:bg-[#10B981]/25 border border-[#10B981]/40 text-[11px] text-[#34D399] flex items-center gap-1"
              >
                <Save className="w-3 h-3" /> Simpan Posisi Mockup Ini
              </button>
            </div>
          </div>

          {/* RIGHT: Placement Controls + Cititex Proforma Metadata */}
          <div className="border-t lg:border-t-0 lg:border-l border-[#2E3139] bg-[#16171B] flex flex-col min-h-0 overflow-y-auto p-3.5 space-y-3.5">
            {/* Placement Sliders */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                  Penyesuaian Sablon ({activeSlot.spec.side})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPlacement(
                      getQuickPlacementPreset(
                        getPresetForMockupSide(activeSlot.spec.side),
                        activeTemplate.defaultPlacement.blendMode
                      )
                    )
                  }
                  className="text-[11px] text-[#60A5FA] hover:underline flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" /> Reset
                </button>
              </div>

              <label className="block space-y-1">
                <div className="flex justify-between text-[11px] text-[#D1D5DB]">
                  <span>Ukuran di Bahan</span>
                  <span className="font-mono-num text-[#9CA3AF]">
                    {Math.round(activeSlot.placement.widthRatio * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={72}
                  value={Math.round(activeSlot.placement.widthRatio * 100)}
                  onChange={(e) =>
                    setPlacement((prev) => ({ ...prev, widthRatio: Number(e.target.value) / 100 }))
                  }
                  className="w-full accent-[#2680EB]"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px] text-[#D1D5DB]">
                    <span>Opasitas</span>
                    <span className="font-mono-num text-[#9CA3AF]">
                      {Math.round(activeSlot.placement.opacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={100}
                    value={Math.round(activeSlot.placement.opacity * 100)}
                    onChange={(e) =>
                      setPlacement((prev) => ({ ...prev, opacity: Number(e.target.value) / 100 }))
                    }
                    className="w-full accent-[#2680EB]"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px] text-[#D1D5DB]">
                    <span>Rotasi</span>
                    <span className="font-mono-num text-[#9CA3AF]">{activeSlot.placement.rotationDeg}°</span>
                  </div>
                  <input
                    type="range"
                    min={-30}
                    max={30}
                    value={activeSlot.placement.rotationDeg}
                    onChange={(e) =>
                      setPlacement((prev) => ({ ...prev, rotationDeg: Number(e.target.value) }))
                    }
                    className="w-full accent-[#2680EB]"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] text-[#D1D5DB]">Blend Mode Kain</span>
                <select
                  aria-label="Blend Mode Kain"
                  value={activeSlot.placement.blendMode}
                  onChange={(e) =>
                    setPlacement((prev) => ({ ...prev, blendMode: e.target.value as MockupBlendMode }))
                  }
                  className="w-full px-2.5 py-1.5 rounded bg-[#1F2127] border border-[#32353D] text-xs text-white focus:outline-none focus:border-[#2680EB]"
                >
                  <option value="source-over">Normal (DTF / Polyflex Solid)</option>
                  <option value="multiply">Multiply (Serat Kain Terang)</option>
                  <option value="screen">Screen (Kain Gelap / Tekstur)</option>
                </select>
              </label>
            </div>

            <hr className="border-[#2A2D34]" />

            {/* Cititex Proforma Form Info */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#FF9A00] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> Data Proforma Cititex
                </span>
                <button
                  type="button"
                  onClick={() => handleCopySpecSummary(slots.length > 1)}
                  className="text-[11px] text-[#60A5FA] hover:underline flex items-center gap-1"
                >
                  <ClipboardCopy className="w-3 h-3" />{' '}
                  {slots.length > 1 ? `Salin Semua (${slots.length})` : 'Salin Spec'}
                </button>
              </div>

              <div className="grid grid-cols-[0.95fr_1.05fr] gap-2">
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#D1D5DB]">Side</span>
                  <select
                    aria-label="Cititex Side"
                    value={activeSlot.spec.side}
                    onChange={(e) => handleChangeSide(e.target.value as MockupSide)}
                    className="w-full px-2 py-1.5 rounded bg-[#1F2127] border border-[#32353D] text-xs text-white focus:outline-none focus:border-[#2680EB]"
                  >
                    {MOCKUP_SIDE_GROUPS.map((grp) => (
                      <optgroup key={grp.groupLabel} label={grp.groupLabel}>
                        {grp.sides.map((s) => (
                          <option key={s.side} value={s.side}>
                            {s.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-[#D1D5DB]">Type</span>
                  <select
                    aria-label="Cititex Type"
                    value={activeSlot.spec.type}
                    onChange={(e) => handleSelectPrintType(e.target.value as PrintMethodType)}
                    className="w-full px-2 py-1.5 rounded bg-[#1F2127] border border-[#32353D] text-xs text-white focus:outline-none focus:border-[#2680EB]"
                  >
                    {CITITEX_TYPE_PRESETS.map((p) => (
                      <option key={p.type} value={p.type}>
                        {p.type}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#D1D5DB]">Lebar (cm)</span>
                  <input
                    type="number"
                    step="0.5"
                    min={1}
                    max={150}
                    value={activeSlot.spec.lebarCm}
                    onChange={(e) =>
                      setSpec((prev) => ({ ...prev, lebarCm: Math.max(1, Number(e.target.value) || 1) }))
                    }
                    className="w-full px-2 py-1.5 rounded bg-[#1F2127] border border-[#32353D] text-xs text-white font-mono-num focus:outline-none focus:border-[#2680EB]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#D1D5DB]">Panjang (cm)</span>
                  <input
                    type="number"
                    step="0.5"
                    min={1}
                    max={200}
                    value={activeSlot.spec.panjangCm}
                    onChange={(e) =>
                      setSpec((prev) => ({ ...prev, panjangCm: Math.max(1, Number(e.target.value) || 1) }))
                    }
                    className="w-full px-2 py-1.5 rounded bg-[#1F2127] border border-[#32353D] text-xs text-white font-mono-num focus:outline-none focus:border-[#2680EB]"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] text-[#D1D5DB]">Note Cititex</span>
                <input
                  type="text"
                  value={activeSlot.spec.note}
                  placeholder="Misal: DADA KIRI / CELANA KIRI"
                  onChange={(e) => setSpec((prev) => ({ ...prev, note: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded bg-[#1F2127] border border-[#32353D] text-xs text-white focus:outline-none focus:border-[#2680EB]"
                />
              </label>

              {/* Bawa Kaos / Bahan Sendiri (CMT) Toggle */}
              <div className="p-2 rounded-lg bg-[#1F2127] border border-[#32353D] space-y-2">
                <label className="flex items-center gap-2 text-[11px] text-white font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(activeSlot.spec.customerOwnGarment)}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setSlots((prev) =>
                        prev.map((s) => ({
                          ...s,
                          spec: {
                            ...s.spec,
                            customerOwnGarment: checked,
                            includeSpecStrip: checked ? true : s.spec.includeSpecStrip,
                          },
                        }))
                      );
                    }}
                    className="accent-[#FF9A00]"
                  />
                  <span>Bawa Kaos / Bahan Sendiri (CMT)</span>
                </label>

                {activeSlot.spec.customerOwnGarment ? (
                  <input
                    type="text"
                    aria-label="Keterangan bahan customer"
                    value={activeSlot.spec.garmentNote ?? ''}
                    placeholder="Contoh: Bawa Kaos Katun Hitam + Celana 12 pcs"
                    onChange={(e) => {
                      const val = e.target.value;
                      setSlots((prev) =>
                        prev.map((s) => ({
                          ...s,
                          spec: { ...s.spec, garmentNote: val },
                        }))
                      );
                    }}
                    className="w-full px-2 py-1 rounded bg-[#14161A] border border-[#383B44] text-[11px] text-[#FDE68A] focus:outline-none focus:border-[#FF9A00]"
                  />
                ) : (
                  <input
                    type="text"
                    aria-label="Produk atau Tipe Kaos"
                    value={activeSlot.spec.productName}
                    placeholder="Produk/Stok: NSA 7200 Navy 2XL / Celana"
                    onChange={(e) => {
                      const val = e.target.value;
                      setSlots((prev) =>
                        prev.map((s) => ({
                          ...s,
                          spec: { ...s.spec, productName: val },
                        }))
                      );
                    }}
                    className="w-full px-2 py-1 rounded bg-[#14161A] border border-[#32353D] text-[11px] text-white focus:outline-none focus:border-[#2680EB]"
                  />
                )}
              </div>

              <div className="flex items-center justify-between pt-0.5">
                <label className="flex items-center gap-1.5 text-[11px] text-[#D1D5DB] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeSlot.spec.includeSpecStrip}
                    onChange={(e) =>
                      setSpec((prev) => ({ ...prev, includeSpecStrip: e.target.checked }))
                    }
                    className="accent-[#2680EB]"
                  />
                  <span>Cantumkan Info Ukuran di Gambar</span>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] text-[#9CA3AF]">URL Sistem Cititex</span>
                <input
                  type="url"
                  value={cititexUrl}
                  onChange={(e) => setCititexUrl(e.target.value)}
                  className="w-full px-2 py-1 rounded bg-[#111216] border border-[#2A2D34] text-[11px] text-[#9CA3AF] focus:outline-none focus:border-[#2680EB]"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-2.5 border-t border-[#32353D] bg-[#232429] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="text-xs text-[#9CA3AF] flex items-center gap-2 min-w-0">
            {statusFeedback ? (
              <span
                className={`flex items-center gap-1.5 truncate ${
                  statusTone === 'error' ? 'text-[#F87171]' : 'text-[#34D399]'
                }`}
              >
                {statusTone === 'error' ? (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Check className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="truncate">{statusFeedback}</span>
              </span>
            ) : (
              <span className="truncate">
                File ekspor:{' '}
                <span className="text-[#E5E7EB] font-mono-num">
                  {buildCititexExportFilename(doc.title, activeSlot.spec, exportMode)}
                </span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onSendEditableMockupToCanvas && (
              <div className="flex flex-wrap items-center gap-2 bg-[#17181C] border border-[#2E3139] rounded-md px-2 py-1">
                <label
                  className="flex items-center gap-1 text-[11px] text-[#D1D5DB] cursor-pointer"
                  title={
                    lastCanvasPointer
                      ? `Tempel langsung tanpa artboard baru di titik pointer terakhir (${Math.round(lastCanvasPointer.x)}, ${Math.round(lastCanvasPointer.y)})`
                      : 'Tempel langsung di kanvas tanpa membuat artboard baru (di titik pointer terakhir)'
                  }
                >
                  <input
                    type="checkbox"
                    checked={withoutArtboard}
                    onChange={(e) => setWithoutArtboard(e.target.checked)}
                    className="accent-[#10B981]"
                  />
                  <span>Tanpa Artboard (Titik Pointer)</span>
                </label>

                <label
                  className="flex items-center gap-1 text-[11px] text-[#FFD080] cursor-pointer"
                  title="Kirim gambar mockup kaos saja tanpa proof card maupun artwork sablon"
                >
                  <input
                    type="checkbox"
                    checked={mockupOnlyToCanvas}
                    onChange={(e) => setMockupOnlyToCanvas(e.target.checked)}
                    className="accent-[#FF9A00]"
                  />
                  <span>Mockup Saja</span>
                </label>

                <button
                  type="button"
                  disabled={isExporting}
                  onClick={handleSendToEditableCanvas}
                  title={
                    withoutArtboard
                      ? 'Kirim langsung ke titik terakhir pointer tanpa membuat artboard baru'
                      : 'Kirim semua mockup & artwork ke artboard baru di kanvas utama agar bisa digeser, diskala, & diedit bebas'
                  }
                  className="px-3 py-1 rounded bg-[#10B981] hover:bg-[#059669] text-xs font-semibold text-[#06281E] flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {selectedTemplateIds.length > 0
                      ? `Kirim ${selectedTemplateIds.length} Mockup${mockupOnlyToCanvas ? ' Saja' : ''} ${
                          withoutArtboard ? 'ke Pointer' : 'ke Kanvas'
                        }`
                      : `Kirim ${slots.length > 1 ? `${slots.length} ` : ''}${
                          mockupOnlyToCanvas ? 'Mockup Saja' : 'Jejer'
                        } ${withoutArtboard ? 'ke Pointer' : 'ke Kanvas'}`}
                  </span>
                </button>
              </div>
            )}

            {onInsertProofToArtboard && (
              <button
                type="button"
                disabled={isExporting}
                onClick={() => handleExportPng('artboard')}
                className="px-2.5 py-1.5 rounded-md bg-[#25272C] hover:bg-[#32353D] border border-[#3A3D47] text-xs text-[#E5E7EB] disabled:opacity-50"
              >
                Simpan Proof PNG
              </button>
            )}

            <button
              type="button"
              disabled={isExporting}
              onClick={() => handleExportPng('clipboard')}
              className="px-2.5 py-1.5 rounded-md bg-[#25272C] hover:bg-[#32353D] border border-[#3A3D47] text-xs text-[#E5E7EB] flex items-center gap-1.5 disabled:opacity-50"
            >
              <ClipboardCopy className="w-3.5 h-3.5 text-[#60A5FA]" /> Copy Gambar
            </button>

            {slots.length > 1 && (
              <button
                type="button"
                disabled={isExporting}
                onClick={handleDownloadAllSlots}
                className="px-3 py-1.5 rounded-md bg-[#2680EB] hover:bg-[#1E6CD1] text-xs font-medium text-white flex items-center gap-1.5 disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Semua Sisi (×{slots.length})</span>
              </button>
            )}

            <button
              type="button"
              disabled={isExporting}
              onClick={() => handleExportPng('download')}
              className="px-3.5 py-1.5 rounded-md bg-[#FF9A00] hover:bg-[#F59E0B] text-xs font-semibold text-[#111827] flex items-center gap-1.5 disabled:opacity-50"
            >
              {isExporting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              <span>
                {exportMode === 'row_lineup'
                  ? 'Download Jejer 1 Baris (.PNG)'
                  : exportMode === 'multi_sheet'
                  ? 'Download Sheet Multi-Sisi (.PNG)'
                  : 'Download Proof Cititex (.PNG)'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Hidden inputs for local upload & folder fallback */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          handleUploadFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp"
        {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
        className="hidden"
        onChange={(e) => {
          handleUploadFiles(e.target.files);
          e.target.value = '';
        }}
      />
    </div>
  );
};
