import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Download, Pause, Play, RotateCcw } from 'lucide-react';
import type { CititexOrderSlot, MockupSide } from '../vector/cititexMockup';
import {
  CAMERA_PRESETS_3D,
  CameraAnglePreset3D,
  FabricFinish3D,
  GarmentType3D,
  QUICK_COLORS_3D,
  StudioBackdrop3D,
  computeDominantFabricHexFromRgba,
  computeGarmentDyeRgb,
  getCameraPresetForSide,
  getFabricMaterialParams,
  getGarmentPrintBox3D,
  getGarmentTypeLabel3D,
  getPanelForSide,
  getStudioBackdropConfig,
  hexToRgb,
  isLightHexColor,
  stepTurntableAngle,
} from '../vector/mockup3d';

import tshirtFrontUrl from '../assets/images/tshirt_front_1797760480563.jpg';
import tshirtBackUrl from '../assets/images/tshirt_back_1797760480742.jpg';
import tshirtQuarterUrl from '../assets/images/tshirt_quarter_1797760481394.jpg';
import tshirtSideUrl from '../assets/images/tshirt_side_1797760479847.jpg';
import oversizeFrontUrl from '../assets/images/oversize_front_1797760482782.jpg';
import oversizeBackUrl from '../assets/images/oversize_back_1797760502935.jpg';
import longsleeveFrontUrl from '../assets/images/longsleeve_front_1797760507290.jpg';
import longsleeveBackUrl from '../assets/images/longsleeve_back_1797760530030.jpg';
import poloFrontUrl from '../assets/images/polo_front_1797760504619.jpg';
import poloBackUrl from '../assets/images/polo_back_1797760532178.jpg';
import hoodieFrontUrl from '../assets/images/hoodie_front_1797760506854.jpg';
import hoodieBackUrl from '../assets/images/hoodie_back_1797760529759.jpg';

export interface Shirt3DSpotInput {
  slot: CititexOrderSlot;
  artworkSvgDataUrl: string;
  artworkAspect: number;
}

interface Shirt3DMockupViewerProps {
  garmentType: GarmentType3D;
  garmentColorHex: string;
  garmentImageDataUrl?: string;
  colorLabel: string;
  productLabel: string;
  activeSide: MockupSide;
  spots: Shirt3DSpotInput[];
  useSampledPhotoColor?: boolean;
}

const RENDER_SIZE = 768;

interface ResolvedBaseAsset {
  url: string;
  mirrorX: boolean;
  /** True when the angle uses a dedicated side/quarter photo instead of front/back tilt */
  isDedicatedAngle: boolean;
}

function resolveStudioAsset(
  garmentType: GarmentType3D,
  angle: CameraAnglePreset3D
): ResolvedBaseAsset {
  if (angle === 'sleeve_left') {
    return { url: tshirtSideUrl, mirrorX: false, isDedicatedAngle: true };
  }
  if (angle === 'sleeve_right') {
    return { url: tshirtSideUrl, mirrorX: true, isDedicatedAngle: true };
  }
  if (garmentType === 'tshirt') {
    if (angle === 'quarter_left') {
      return { url: tshirtQuarterUrl, mirrorX: false, isDedicatedAngle: true };
    }
    if (angle === 'quarter_right') {
      return { url: tshirtQuarterUrl, mirrorX: true, isDedicatedAngle: true };
    }
    if (angle === 'back') {
      return { url: tshirtBackUrl, mirrorX: false, isDedicatedAngle: true };
    }
    return { url: tshirtFrontUrl, mirrorX: false, isDedicatedAngle: true };
  }
  if (angle === 'back') {
    switch (garmentType) {
      case 'oversize':
        return { url: oversizeBackUrl, mirrorX: false, isDedicatedAngle: true };
      case 'longsleeve':
        return { url: longsleeveBackUrl, mirrorX: false, isDedicatedAngle: true };
      case 'polo':
        return { url: poloBackUrl, mirrorX: false, isDedicatedAngle: true };
      case 'hoodie':
        return { url: hoodieBackUrl, mirrorX: false, isDedicatedAngle: true };
    }
  }
  // For quarter_left / quarter_right on non-tshirt cuts, use their crisp dedicated front render
  // paired with subtle 3D CSS perspective turn so silhouette always stays 100% authentic!
  const isFront = angle === 'front';
  switch (garmentType) {
    case 'oversize':
      return { url: oversizeFrontUrl, mirrorX: false, isDedicatedAngle: isFront };
    case 'longsleeve':
      return { url: longsleeveFrontUrl, mirrorX: false, isDedicatedAngle: isFront };
    case 'polo':
      return { url: poloFrontUrl, mirrorX: false, isDedicatedAngle: isFront };
    case 'hoodie':
      return { url: hoodieFrontUrl, mirrorX: false, isDedicatedAngle: isFront };
  }
}

interface ProcessedBaseCache {
  size: number;
  /** Luminance 0..255 per pixel */
  lum: Uint8Array;
  /** Flood-fill cutout alpha 0..255 per pixel (zero white halo on dark backdrops!) */
  alpha: Uint8Array;
}

const processedAssetCache = new Map<string, Promise<ProcessedBaseCache | null>>();
const imgElementCache = new Map<string, Promise<HTMLImageElement | null>>();

function loadImgCached(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  const existing = imgElementCache.get(src);
  if (existing) return existing;
  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
  imgElementCache.set(src, promise);
  return promise;
}

function loadImgFresh(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Computes an exact border-connected flood-fill alpha mask and luminance fold map
 * so the neutral studio shirt floats cleanly on ANY backdrop (Studio, Putih, Gelap, Transparan)
 * while preserving bright cotton highlights and zero white fringe!
 */
function getProcessedBase(url: string, mirrorX: boolean): Promise<ProcessedBaseCache | null> {
  const key = `${url}|${mirrorX ? 1 : 0}`;
  const cached = processedAssetCache.get(key);
  if (cached) return cached;

  const promise = loadImgCached(url).then((img) => {
    if (!img) return null;
    const size = RENDER_SIZE;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);
    ctx.save();
    if (mirrorX) {
      ctx.translate(size, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(img, 0, 0, size, size);
    ctx.restore();

    const rgba = ctx.getImageData(0, 0, size, size).data;
    const total = size * size;
    const lum = new Uint8Array(total);
    const alpha = new Uint8Array(total);
    alpha.fill(255);

    const isBgCandidate = (idx: number) => {
      const p = idx * 4;
      const r = rgba[p];
      const g = rgba[p + 1];
      const b = rgba[p + 2];
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      return minC >= 242 && maxC - minC <= 12;
    };

    for (let i = 0; i < total; i++) {
      const p = i * 4;
      lum[i] = Math.round(0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2]);
    }

    // Fast BFS flood fill from all 4 outer edges
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let qHead = 0;
    let qTail = 0;

    const pushIfBg = (x: number, y: number) => {
      const idx = y * size + x;
      if (visited[idx]) return;
      if (isBgCandidate(idx)) {
        visited[idx] = 1;
        alpha[idx] = 0;
        queue[qTail++] = idx;
      }
    };

    for (let x = 0; x < size; x++) {
      pushIfBg(x, 0);
      pushIfBg(x, size - 1);
    }
    for (let y = 0; y < size; y++) {
      pushIfBg(0, y);
      pushIfBg(size - 1, y);
    }

    while (qHead < qTail) {
      const idx = queue[qHead++];
      const x = idx % size;
      const y = (idx - x) / size;
      if (x > 0) pushIfBg(x - 1, y);
      if (x + 1 < size) pushIfBg(x + 1, y);
      if (y > 0) pushIfBg(x, y - 1);
      if (y + 1 < size) pushIfBg(x, y + 1);
    }

    // Anti-aliased soft edge feathering (removes any white fringe halo on dark studio backdrop)
    const edgeFade = new Uint8Array(alpha);
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        const idx = y * size + x;
        if (alpha[idx] === 0) continue;
        const touchesBg =
          alpha[idx - 1] === 0 ||
          alpha[idx + 1] === 0 ||
          alpha[idx - size] === 0 ||
          alpha[idx + size] === 0;
        if (touchesBg) {
          const l = lum[idx];
          if (l >= 238) edgeFade[idx] = 40;
          else if (l >= 225) edgeFade[idx] = 145;
          else edgeFade[idx] = 215;
        }
      }
    }

    return { size, lum, alpha: edgeFade };
  });

  processedAssetCache.set(key, promise);
  return promise;
}

function drawStudioBackdropOnCtx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  backdrop: StudioBackdrop3D
) {
  if (backdrop === 'white') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    return;
  }
  if (backdrop === 'dark') {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.36, w * 0.05, w * 0.5, h * 0.5, w * 0.72);
    g.addColorStop(0, '#272C38');
    g.addColorStop(0.65, '#171A21');
    g.addColorStop(1, '#0F1116');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  const g = ctx.createRadialGradient(w * 0.5, h * 0.34, w * 0.06, w * 0.5, h * 0.5, w * 0.78);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.62, '#EEF0F4');
  g.addColorStop(1, '#DCE0E8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function drawStudioContactShadow(
  ctx: CanvasRenderingContext2D,
  size: number,
  backdrop: StudioBackdrop3D,
  garmentType: GarmentType3D
) {
  const shadowOpacity = backdrop === 'dark' ? 0.52 : backdrop === 'white' ? 0.2 : 0.24;
  const widthFactor = garmentType === 'oversize' || garmentType === 'hoodie' ? 0.31 : 0.25;
  ctx.save();
  ctx.translate(size * 0.515, size * 0.905);
  ctx.scale(1, 0.14);
  const g = ctx.createRadialGradient(0, 0, size * 0.02, 0, 0, size * widthFactor);
  g.addColorStop(0, `rgba(10,14,22,${shadowOpacity})`);
  g.addColorStop(0.55, `rgba(10,14,22,${shadowOpacity * 0.42})`);
  g.addColorStop(1, 'rgba(10,14,22,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, size * widthFactor, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws an artwork spot with smooth perspective foreshortening + subtle chest curvature warp
 * directly onto an offscreen canvas so it conforms naturally to angled 3D views.
 */
function drawWarpedArtworkSpot(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dstCx: number,
  dstCy: number,
  dstW: number,
  dstH: number,
  rotationRad: number,
  perspSkew: number,
  arcBendPx: number
) {
  const temp = document.createElement('canvas');
  const tw = Math.max(64, Math.round(dstW * 1.35));
  const th = Math.max(64, Math.round(dstH * 1.35));
  temp.width = tw;
  temp.height = th;
  const tctx = temp.getContext('2d');
  if (!tctx) return;

  tctx.save();
  tctx.translate(tw / 2, th / 2);
  tctx.rotate(rotationRad);
  tctx.drawImage(img, -dstW / 2, -dstH / 2, dstW, dstH);
  tctx.restore();

  const drawW = tw;
  const drawH = th;
  const leftX = dstCx - drawW / 2;
  const topY = dstCy - drawH / 2;

  if (Math.abs(perspSkew) < 0.002 && Math.abs(arcBendPx) < 0.5) {
    ctx.drawImage(temp, leftX, topY, drawW, drawH);
    return;
  }

  // Smooth vertical slice warp simulating cylindrical torso chest wrap & perspective taper
  const slices = 44;
  const sliceSrcW = tw / slices;
  for (let i = 0; i < slices; i++) {
    const u0 = i / slices;
    const uMid = (i + 0.5) / slices;
    // Perspective vertical scale across width (far side tapers gently)
    const taper =
      perspSkew < 0
        ? 1 - (1 - uMid) * Math.abs(perspSkew)
        : 1 - uMid * Math.abs(perspSkew);
    // Gentle curved chest bow
    const arcY = -Math.sin(uMid * Math.PI) * arcBendPx;
    const sliceH = drawH * taper;
    const dx = leftX + u0 * drawW;
    const dy = topY + (drawH - sliceH) / 2 + arcY;
    ctx.drawImage(
      temp,
      i * sliceSrcW,
      0,
      sliceSrcW + 0.6,
      th,
      dx,
      dy,
      drawW / slices + 0.6,
      sliceH
    );
  }
}

export const Shirt3DMockupViewer: React.FC<Shirt3DMockupViewerProps> = ({
  garmentType,
  garmentColorHex,
  garmentImageDataUrl,
  colorLabel,
  productLabel,
  activeSide,
  spots,
  useSampledPhotoColor = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraAnglePreset3D>(() =>
    getCameraPresetForSide(activeSide)
  );
  const [autoRotate, setAutoRotate] = useState(false);
  const [sampledHex, setSampledHex] = useState<string | null>(null);
  const [overrideColor, setOverrideColor] = useState<{ hex: string; name: string } | null>(null);
  const [overrideType, setOverrideType] = useState<GarmentType3D | null>(null);
  const [backdrop, setBackdrop] = useState<StudioBackdrop3D>('light');
  const [fabricFinish, setFabricFinish] = useState<FabricFinish3D>('cotton');
  const [transparentPng, setTransparentPng] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [dragTiltDeg, setDragTiltDeg] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isRendering, setIsRendering] = useState(false);

  const dragStartRef = useRef<{ x: number; lastStepX: number } | null>(null);

  const activeGarmentType = overrideType ?? garmentType;
  const backdropCfg = useMemo(() => getStudioBackdropConfig(backdrop), [backdrop]);

  const effectiveHex = useMemo(() => {
    if (overrideColor) return overrideColor.hex;
    if (useSampledPhotoColor && sampledHex) return sampledHex;
    return garmentColorHex || sampledHex || '#1A1C21';
  }, [garmentColorHex, overrideColor, sampledHex, useSampledPhotoColor]);

  const activeColorLabel = overrideColor ? overrideColor.name : colorLabel;

  // Reset manual color/type overrides when user selects a different Cititex template
  useEffect(() => {
    setOverrideColor(null);
    setOverrideType(null);
  }, [garmentColorHex, garmentType]);

  // Sample real dominant garment color from imported Cititex web/local photo
  useEffect(() => {
    let cancelled = false;
    if (!garmentImageDataUrl || !useSampledPhotoColor) {
      setSampledHex(null);
      return;
    }
    loadImgFresh(garmentImageDataUrl).then((img) => {
      if (cancelled || !img) return;
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, 64, 64);
      const data = ctx.getImageData(0, 0, 64, 64).data;
      const hex = computeDominantFabricHexFromRgba(data, 64, 64);
      if (hex && !cancelled) setSampledHex(hex);
    });
    return () => {
      cancelled = true;
    };
  }, [garmentImageDataUrl, useSampledPhotoColor]);

  // Auto-turn camera when clicking Cititex side pills
  useEffect(() => {
    setCameraPreset(getCameraPresetForSide(activeSide));
  }, [activeSide]);

  // Smooth auto-turntable playback
  useEffect(() => {
    if (!autoRotate) return;
    const timer = window.setInterval(() => {
      setCameraPreset((prev) => stepTurntableAngle(prev, 1));
    }, 1150);
    return () => window.clearInterval(timer);
  }, [autoRotate]);

  // Compose photorealistic dyed garment + cloth-fold-blended warped logos onto canvas
  const renderComposition = useCallback(
    async (
      targetCanvas: HTMLCanvasElement,
      includeBackdrop: boolean,
      includeShadow: boolean
    ): Promise<boolean> => {
      const resolved = resolveStudioAsset(activeGarmentType, cameraPreset);
      const base = await getProcessedBase(resolved.url, resolved.mirrorX);
      if (!base) return false;

      const size = base.size;
      if (targetCanvas.width !== size || targetCanvas.height !== size) {
        targetCanvas.width = size;
        targetCanvas.height = size;
      }
      const ctx = targetCanvas.getContext('2d');
      if (!ctx) return false;

      ctx.clearRect(0, 0, size, size);
      if (includeBackdrop) {
        drawStudioBackdropOnCtx(ctx, size, size, backdrop);
      }
      if (includeShadow) {
        drawStudioContactShadow(ctx, size, backdrop, activeGarmentType);
      }

      // 1. Dye photorealistic base garment preserving EVERY real wrinkle, seam, and collar rib
      const shirtCanvas = document.createElement('canvas');
      shirtCanvas.width = size;
      shirtCanvas.height = size;
      const sctx = shirtCanvas.getContext('2d');
      if (!sctx) return false;

      const outData = sctx.createImageData(size, size);
      const px = outData.data;
      const targetRgb = hexToRgb(effectiveHex);
      const total = size * size;
      const lumArr = base.lum;
      const alphaArr = base.alpha;

      for (let i = 0; i < total; i++) {
        const a = alphaArr[i];
        const p = i * 4;
        if (a === 0) {
          px[p] = 0;
          px[p + 1] = 0;
          px[p + 2] = 0;
          px[p + 3] = 0;
          continue;
        }
        const [r, g, b] = computeGarmentDyeRgb(lumArr[i], targetRgb, fabricFinish);
        px[p] = r;
        px[p + 1] = g;
        px[p + 2] = b;
        px[p + 3] = a;
      }
      sctx.putImageData(outData, 0, 0);

      // 2. Render & cloth-fold-shade all active screen-print spots onto this view angle
      const matchingPanel =
        cameraPreset === 'back'
          ? 'back'
          : cameraPreset === 'sleeve_left'
          ? 'sleeve_left'
          : cameraPreset === 'sleeve_right'
          ? 'sleeve_right'
          : 'front';

      const relevantSpots = spots.filter((sp) => getPanelForSide(sp.slot.spec.side) === matchingPanel);

      if (relevantSpots.length > 0) {
        const loadedArt = await Promise.all(
          relevantSpots.map(async (sp) => ({
            sp,
            img: await loadImgFresh(sp.artworkSvgDataUrl),
          }))
        );

        const artLayer = document.createElement('canvas');
        artLayer.width = size;
        artLayer.height = size;
        const actx = artLayer.getContext('2d');
        if (actx) {
          const printBox = getGarmentPrintBox3D(activeGarmentType, cameraPreset);
          const isSleeveView = cameraPreset === 'sleeve_left' || cameraPreset === 'sleeve_right';

          for (const { sp, img } of loadedArt) {
            if (!img) continue;
            const placement = sp.slot.placement;
            const safeAspect = Math.max(0.12, Number.isFinite(sp.artworkAspect) ? sp.artworkAspect : 1);

            let dstCx: number;
            let dstCy: number;
            let dstW: number;
            let dstH: number;

            if (isSleeveView) {
              dstCx = printBox.cx * size;
              dstCy = printBox.cy * size;
              dstW = Math.min(printBox.width * size, Math.max(size * 0.06, size * placement.widthRatio * 0.52));
              dstH = dstW / safeAspect;
              if (dstH > printBox.height * size) {
                dstH = printBox.height * size;
                dstW = dstH * safeAspect;
              }
            } else {
              // Map normalized Cititex placement (0..1 relative to flat mockup photo) cleanly into real shirt chest/back box
              const relX = (placement.centerX - 0.5) / 0.52; // ~-0.5..+0.5
              const relY = (placement.centerY - 0.44) / 0.62;
              dstCx = (printBox.cx + relX * printBox.width * 0.92 * printBox.scaleX) * size;
              dstCy = (printBox.cy + relY * printBox.height * 0.72) * size;
              dstW = Math.max(
                size * 0.06,
                Math.min(
                  printBox.width * size * 1.05,
                  (placement.widthRatio / 0.34) * printBox.width * size * 0.78
                )
              ) * printBox.scaleX;
              dstH = (dstW / printBox.scaleX) / safeAspect;
              const maxH = printBox.height * size * 1.08;
              if (dstH > maxH) {
                const s = maxH / dstH;
                dstH *= s;
                dstW *= s;
              }
            }

            actx.save();
            actx.globalAlpha = Math.max(0.18, Math.min(1, placement.opacity ?? 1));
            drawWarpedArtworkSpot(
              actx,
              img,
              dstCx,
              dstCy,
              dstW,
              dstH,
              ((placement.rotationDeg || 0) * Math.PI) / 180,
              printBox.perspSkew,
              printBox.arcBend * size
            );
            actx.restore();
          }

          // Modulate artwork pixels with REAL studio fabric fold shading & clip cleanly to shirt silhouette!
          const artData = actx.getImageData(0, 0, size, size);
          const apx = artData.data;
          const darkShirt = !isLightHexColor(effectiveHex);
          for (let i = 0; i < total; i++) {
            const p = i * 4;
            const artA = apx[p + 3];
            if (artA === 0) continue;
            const maskA = alphaArr[i];
            if (maskA < 30) {
              apx[p + 3] = 0;
              continue;
            }
            const foldShade = Math.max(0.45, Math.min(1.08, lumArr[i] / 216));
            // Keep screen-print inks vibrant while letting real cotton creases cast authentic shadows across the print
            const shadeMix = darkShirt ? 0.42 + 0.62 * foldShade : 0.32 + 0.72 * foldShade;
            apx[p] = Math.min(255, Math.round(apx[p] * shadeMix));
            apx[p + 1] = Math.min(255, Math.round(apx[p + 1] * shadeMix));
            apx[p + 2] = Math.min(255, Math.round(apx[p + 2] * shadeMix));
            apx[p + 3] = Math.round((artA * maskA) / 255);
          }
          actx.putImageData(artData, 0, 0);

          // Composite fold-shaded artwork directly onto the dyed shirt
          sctx.save();
          const primaryBlend = relevantSpots[0]?.slot.placement.blendMode || 'source-over';
          sctx.globalCompositeOperation =
            primaryBlend === 'multiply' && !isLightHexColor(effectiveHex) ? 'source-over' : primaryBlend;
          sctx.drawImage(artLayer, 0, 0);
          sctx.restore();
        }
      }

      // Draw completed photorealistic shirt onto output canvas
      ctx.drawImage(shirtCanvas, 0, 0, size, size);
      return true;
    },
    [activeGarmentType, backdrop, cameraPreset, effectiveHex, fabricFinish, spots]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    setIsRendering(true);
    renderComposition(canvas, false, true).finally(() => {
      if (!cancelled) setIsRendering(false);
    });
    return () => {
      cancelled = true;
    };
  }, [renderComposition]);

  // Smooth interactive 360° drag turntable
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setAutoRotate(false);
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, lastStepX: e.clientX };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStartRef.current;
    if (!st) return;
    const dxFromStep = e.clientX - st.lastStepX;
    const clampedTilt = Math.max(-14, Math.min(14, dxFromStep * 0.22));
    setDragTiltDeg(clampedTilt);

    if (Math.abs(dxFromStep) >= 58) {
      const steps = dxFromStep > 0 ? -1 : 1;
      setCameraPreset((prev) => stepTurntableAngle(prev, steps));
      st.lastStepX = e.clientX;
      setDragTiltDeg(0);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartRef.current = null;
    setIsDragging(false);
    setDragTiltDeg(0);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    setZoom((z) => Math.max(0.88, Math.min(2.1, Number((z - e.deltaY * 0.0012).toFixed(2)))));
  };

  const handleDownloadPng = async () => {
    const out = document.createElement('canvas');
    out.width = 1024;
    out.height = 1024;
    const ok = await renderComposition(out, !transparentPng, !transparentPng);
    if (!ok) return;
    const a = document.createElement('a');
    const safeName = (productLabel || 'kaos-3d').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    a.href = out.toDataURL('image/png');
    a.download = `mockup-3d-${safeName}-${cameraPreset}${transparentPng ? '-transparan' : ''}.png`;
    a.click();
  };

  const lightBackdrop = backdropCfg.isLight;
  const resolved = resolveStudioAsset(activeGarmentType, cameraPreset);
  // Add subtle 3D perspective turn when viewing quarter angles on cuts that use their dedicated front render
  const fallbackTurnDeg =
    !resolved.isDedicatedAngle && cameraPreset === 'quarter_left'
      ? -18
      : !resolved.isDedicatedAngle && cameraPreset === 'quarter_right'
      ? 18
      : 0;
  const totalTiltDeg = fallbackTurnDeg + dragTiltDeg;

  const GARMENT_CUTS: Array<{ id: GarmentType3D; label: string }> = [
    { id: 'tshirt', label: 'Reguler' },
    { id: 'oversize', label: 'Oversize' },
    { id: 'longsleeve', label: 'L. Panjang' },
    { id: 'polo', label: 'Polo' },
    { id: 'hoodie', label: 'Hoodie' },
  ];

  return (
    <div className="w-full flex flex-col gap-1.5">
      <div
        className={`relative rounded-xl overflow-hidden border w-full h-[355px] select-none transition-colors ${
          lightBackdrop ? 'border-[#CBD5E1] shadow-inner' : 'border-[#2F333D] shadow-2xl'
        } ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        style={{ background: backdropCfg.cssBackground, perspective: '950px' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
      >
        <div
          className="w-full h-full flex items-center justify-center transition-transform duration-200 ease-out"
          style={{
            transform: `scale(${zoom}) rotateY(${totalTiltDeg}deg)`,
            transformStyle: 'preserve-3d',
          }}
        >
          <canvas
            ref={canvasRef}
            data-testid="cititex-3d-canvas"
            className={`max-h-[96%] max-w-[96%] w-auto h-auto object-contain pointer-events-none transition-opacity duration-150 ${
              isRendering ? 'opacity-95' : 'opacity-100'
            }`}
          />
        </div>

        {/* Top-left minimalist Pacdora product badge */}
        <div
          className={`absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full backdrop-blur-xs border text-[11px] flex items-center gap-1.5 pointer-events-none ${
            lightBackdrop
              ? 'bg-white/88 border-black/10 text-[#1F2937] shadow-xs'
              : 'bg-black/55 border-white/10 text-[#F3F4F6]'
          }`}
        >
          <span
            className="w-2.5 h-2.5 rounded-full border border-black/25 shrink-0"
            style={{ backgroundColor: effectiveHex }}
          />
          <span className="font-medium truncate max-w-[160px]">
            {getGarmentTypeLabel3D(activeGarmentType)}
          </span>
          {activeColorLabel && (
            <span className={lightBackdrop ? 'text-[#6B7280]' : 'text-[#9CA3AF]'}>
              · {activeColorLabel}
            </span>
          )}
        </div>

        {/* Top-right studio export controls */}
        <div
          className="absolute top-2.5 right-2.5 flex items-center gap-1.5"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => setTransparentPng((v) => !v)}
            className={`px-2 py-1 rounded-md text-[10px] font-medium border transition-colors ${
              transparentPng
                ? 'bg-[#10B981] border-[#059669] text-white'
                : lightBackdrop
                ? 'bg-white/90 border-black/10 text-[#374151] hover:bg-white'
                : 'bg-black/55 border-white/15 text-[#E5E7EB] hover:bg-black/75'
            }`}
            title="Unduh PNG tanpa latar belakang"
          >
            Transparan
          </button>
          <button
            type="button"
            onClick={() => void handleDownloadPng()}
            className="px-2.5 py-1 rounded-md bg-[#111827] hover:bg-[#1F2937] text-[11px] font-medium text-white flex items-center gap-1 shadow-md transition-colors"
            title="Unduh mockup studio sudut ini sebagai PNG HD"
          >
            <Download className="w-3.5 h-3.5" /> Unduh PNG
          </button>
        </div>

        {/* Vertical Pacdora-style color swatch dots right inside the canvas */}
        <div
          className={`absolute right-2.5 top-1/2 -translate-y-1/2 flex flex-col gap-1.5 p-1.5 rounded-full backdrop-blur-xs border ${
            lightBackdrop
              ? 'bg-white/85 border-black/10 shadow-xs'
              : 'bg-black/45 border-white/10'
          }`}
          aria-label="Pilihan warna kaos cepat"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {QUICK_COLORS_3D.map((sw) => {
            const selected = effectiveHex.toUpperCase() === sw.hex.toUpperCase();
            return (
              <button
                key={sw.hex}
                type="button"
                onClick={() => setOverrideColor(sw)}
                title={`Warna ${sw.name}`}
                aria-label={`Warna ${sw.name}`}
                className={`w-4 h-4 rounded-full border transition-transform ${
                  selected
                    ? 'scale-125 ring-2 ring-[#2680EB] ring-offset-1 border-white'
                    : 'border-black/25 hover:scale-110'
                }`}
                style={{ backgroundColor: sw.hex }}
              />
            );
          })}
          {overrideColor && (
            <button
              type="button"
              onClick={() => setOverrideColor(null)}
              title="Kembalikan ke warna Cititex"
              className="mt-0.5 w-4 h-4 rounded-full flex items-center justify-center text-[9px] bg-[#2680EB] text-white hover:bg-[#1E6FCC]"
            >
              ↺
            </button>
          )}
        </div>

        {/* Bottom-left drag hint */}
        <div
          className={`absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-full text-[10px] flex items-center gap-1 pointer-events-none ${
            lightBackdrop
              ? 'bg-white/85 text-[#4B5563] border border-black/5'
              : 'bg-black/45 text-[#D1D5DB]'
          }`}
        >
          <Camera className="w-3 h-3 text-[#2680EB]" /> Seret putar 360° · Scroll zoom
        </div>

        {/* Bottom-right studio backdrop switcher */}
        <div
          className={`absolute bottom-2.5 right-2.5 flex items-center gap-0.5 p-0.5 rounded-full border backdrop-blur-xs ${
            lightBackdrop
              ? 'bg-white/90 border-black/10'
              : 'bg-black/55 border-white/10'
          }`}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {(['light', 'white', 'dark'] as StudioBackdrop3D[]).map((b) => {
            const active = backdrop === b;
            return (
              <button
                key={b}
                type="button"
                onClick={() => setBackdrop(b)}
                className={`px-2 py-0.5 rounded-full text-[10px] transition-colors ${
                  active
                    ? 'bg-[#111827] text-white font-medium'
                    : lightBackdrop
                    ? 'text-[#4B5563] hover:text-[#111827]'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                {getStudioBackdropConfig(b).label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Camera angle presets */}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {(Object.keys(CAMERA_PRESETS_3D) as CameraAnglePreset3D[]).map((key) => {
          const active = cameraPreset === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                setAutoRotate(false);
                setCameraPreset(key);
              }}
              className={`px-2.5 py-1 rounded text-[11px] border transition-colors ${
                active
                  ? 'bg-[#2680EB] border-[#2680EB] text-white font-medium'
                  : 'bg-[#22242A] border-[#32353D] text-[#D1D5DB] hover:border-[#4B5563]'
              }`}
            >
              {CAMERA_PRESETS_3D[key].label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          className={`px-2.5 py-1 rounded text-[11px] border flex items-center gap-1 transition-colors ${
            autoRotate
              ? 'bg-[#FF9A00]/20 border-[#FF9A00] text-[#FFD080]'
              : 'bg-[#22242A] border-[#32353D] text-[#D1D5DB] hover:border-[#4B5563]'
          }`}
          title="Putar kaos 360° otomatis"
        >
          {autoRotate ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          Putar
        </button>
        <button
          type="button"
          onClick={() => {
            setAutoRotate(false);
            setCameraPreset('front');
            setZoom(1);
          }}
          className="px-2 py-1 rounded text-[11px] bg-[#22242A] border border-[#32353D] text-[#D1D5DB] hover:border-[#4B5563] flex items-center gap-1"
          title="Reset sudut & zoom"
        >
          <RotateCcw className="w-3 h-3" />
        </button>
      </div>

      {/* Compact Garment Cut & Fabric Finish bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex flex-wrap items-center gap-1">
          {GARMENT_CUTS.map((cut) => {
            const active = activeGarmentType === cut.id;
            return (
              <button
                key={cut.id}
                type="button"
                onClick={() => setOverrideType(cut.id)}
                className={`px-2 py-0.5 rounded text-[10px] border transition-colors ${
                  active
                    ? 'bg-[#374151] border-[#60A5FA] text-white font-medium'
                    : 'bg-[#1B1D22] border-[#2E313A] text-[#9CA3AF] hover:text-white'
                }`}
              >
                {cut.label}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-1">
          {(['cotton', 'heavy', 'smooth'] as FabricFinish3D[]).map((fin) => {
            const active = fabricFinish === fin;
            return (
              <button
                key={fin}
                type="button"
                onClick={() => setFabricFinish(fin)}
                className={`px-2 py-0.5 rounded text-[10px] border transition-colors ${
                  active
                    ? 'bg-[#2680EB]/20 border-[#2680EB] text-[#93C5FD] font-medium'
                    : 'bg-[#1B1D22] border-[#2E313A] text-[#9CA3AF] hover:text-white'
                }`}
              >
                {getFabricMaterialParams(fin).label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
