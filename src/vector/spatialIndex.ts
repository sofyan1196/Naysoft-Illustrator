import { getObjectBounds, round2 } from './geometry';
import { BoundingBox, VectorObject } from './types';

export interface SpatialEntry {
  id: string;
  bounds: BoundingBox;
  index: number;
}

export function boundsIntersect(a: BoundingBox, b: BoundingBox): boolean {
  return (
    a.x <= b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y
  );
}

export function pointInBounds(x: number, y: number, b: BoundingBox, pad = 0): boolean {
  return (
    x >= b.x - pad &&
    x <= b.x + b.width + pad &&
    y >= b.y - pad &&
    y <= b.y + b.height + pad
  );
}

class QuadNode {
  readonly bounds: BoundingBox;
  readonly depth: number;
  entries: SpatialEntry[] = [];
  children: [QuadNode, QuadNode, QuadNode, QuadNode] | null = null;

  constructor(bounds: BoundingBox, depth: number) {
    this.bounds = bounds;
    this.depth = depth;
  }
}

export class SpatialQuadtree {
  private root: QuadNode;
  private readonly maxObjects: number;
  private readonly maxDepth: number;
  private entryMap = new Map<string, SpatialEntry>();

  constructor(
    worldBounds: BoundingBox = { x: -4000, y: -4000, width: 12000, height: 12000 },
    maxObjects = 10,
    maxDepth = 8
  ) {
    this.maxObjects = Math.max(4, maxObjects);
    this.maxDepth = Math.max(2, maxDepth);
    this.root = new QuadNode(worldBounds, 0);
  }

  get size(): number {
    return this.entryMap.size;
  }

  get worldBounds(): BoundingBox {
    return this.root.bounds;
  }

  clear(worldBounds?: BoundingBox): void {
    this.entryMap.clear();
    this.root = new QuadNode(worldBounds ?? this.root.bounds, 0);
  }

  private subdivide(node: QuadNode): void {
    const hw = node.bounds.width / 2;
    const hh = node.bounds.height / 2;
    const x = node.bounds.x;
    const y = node.bounds.y;
    const nextDepth = node.depth + 1;
    node.children = [
      new QuadNode({ x, y, width: hw, height: hh }, nextDepth), // NW (0)
      new QuadNode({ x: x + hw, y, width: hw, height: hh }, nextDepth), // NE (1)
      new QuadNode({ x, y: y + hh, width: hw, height: hh }, nextDepth), // SW (2)
      new QuadNode({ x: x + hw, y: y + hh, width: hw, height: hh }, nextDepth), // SE (3)
    ];
  }

  private getChildIndex(node: QuadNode, b: BoundingBox): number {
    const midX = node.bounds.x + node.bounds.width / 2;
    const midY = node.bounds.y + node.bounds.height / 2;
    const top = b.y + b.height <= midY;
    const bottom = b.y >= midY;
    const left = b.x + b.width <= midX;
    const right = b.x >= midX;

    if (left) {
      if (top) return 0;
      if (bottom) return 2;
    } else if (right) {
      if (top) return 1;
      if (bottom) return 3;
    }
    return -1;
  }

  private insertIntoNode(node: QuadNode, entry: SpatialEntry): void {
    if (node.children) {
      const idx = this.getChildIndex(node, entry.bounds);
      if (idx !== -1) {
        this.insertIntoNode(node.children[idx], entry);
        return;
      }
    }

    node.entries.push(entry);

    if (!node.children && node.entries.length > this.maxObjects && node.depth < this.maxDepth) {
      this.subdivide(node);
      const stay: SpatialEntry[] = [];
      for (const item of node.entries) {
        const idx = this.getChildIndex(node, item.bounds);
        if (idx !== -1 && node.children) {
          this.insertIntoNode(node.children[idx], item);
        } else {
          stay.push(item);
        }
      }
      node.entries = stay;
    }
  }

  insert(entry: SpatialEntry): void {
    const normalized: SpatialEntry = {
      id: entry.id,
      index: entry.index,
      bounds: {
        x: entry.bounds.x,
        y: entry.bounds.y,
        width: Math.max(0.5, entry.bounds.width),
        height: Math.max(0.5, entry.bounds.height),
      },
    };
    this.entryMap.set(normalized.id, normalized);
    this.insertIntoNode(this.root, normalized);
  }

  static fromObjects(
    objects: VectorObject[],
    boundsCache?: WeakMap<VectorObject, BoundingBox>
  ): SpatialQuadtree {
    let minX = -500;
    let minY = -500;
    let maxX = 2500;
    let maxY = 2500;

    const entries: SpatialEntry[] = new Array(objects.length);
    for (let i = 0; i < objects.length; i++) {
      const obj = objects[i];
      let b = boundsCache?.get(obj);
      if (!b) {
        b = getObjectBounds(obj);
        boundsCache?.set(obj, b);
      }
      if (b.x < minX) minX = b.x;
      if (b.y < minY) minY = b.y;
      if (b.x + b.width > maxX) maxX = b.x + b.width;
      if (b.y + b.height > maxY) maxY = b.y + b.height;
      entries[i] = { id: obj.id, bounds: b, index: i };
    }

    const pad = 200;
    const qt = new SpatialQuadtree({
      x: minX - pad,
      y: minY - pad,
      width: Math.max(1000, maxX - minX + pad * 2),
      height: Math.max(1000, maxY - minY + pad * 2),
    });

    for (let i = 0; i < entries.length; i++) {
      qt.insert(entries[i]);
    }
    return qt;
  }

  queryRect(rect: BoundingBox): SpatialEntry[] {
    const out: SpatialEntry[] = [];
    this.queryNode(this.root, rect, out);
    return out;
  }

  private queryNode(node: QuadNode, rect: BoundingBox, out: SpatialEntry[]): void {
    if (!boundsIntersect(node.bounds, rect)) return;
    for (let i = 0; i < node.entries.length; i++) {
      const e = node.entries[i];
      if (boundsIntersect(e.bounds, rect)) {
        out.push(e);
      }
    }
    if (node.children) {
      this.queryNode(node.children[0], rect, out);
      this.queryNode(node.children[1], rect, out);
      this.queryNode(node.children[2], rect, out);
      this.queryNode(node.children[3], rect, out);
    }
  }

  queryPoint(x: number, y: number, tolerance = 4): SpatialEntry[] {
    return this.queryRect({
      x: x - tolerance,
      y: y - tolerance,
      width: tolerance * 2,
      height: tolerance * 2,
    });
  }

  getBounds(id: string): BoundingBox | undefined {
    return this.entryMap.get(id)?.bounds;
  }
}

export function computeViewportWorldBounds(
  pan: { x: number; y: number },
  zoom: number,
  viewportWidth: number,
  viewportHeight: number,
  padPx = 240
): BoundingBox {
  const safeZoom = Math.max(0.05, zoom);
  const w = Math.max(200, viewportWidth);
  const h = Math.max(200, viewportHeight);
  const worldPad = padPx / safeZoom;
  const x = -pan.x / safeZoom - worldPad;
  const y = -pan.y / safeZoom - worldPad;
  return {
    x: round2(x),
    y: round2(y),
    width: round2(w / safeZoom + worldPad * 2),
    height: round2(h / safeZoom + worldPad * 2),
  };
}

export function cullObjectsToViewport(
  visibleObjects: VectorObject[],
  spatialIndex: SpatialQuadtree,
  viewportBounds: BoundingBox,
  selectedIds: string[] = []
): VectorObject[] {
  if (visibleObjects.length <= 60) {
    return visibleObjects;
  }
  const hits = spatialIndex.queryRect(viewportBounds);
  const keepIds = new Set<string>(selectedIds);
  const activeClipGroups = new Set<string>();

  for (let i = 0; i < hits.length; i++) {
    keepIds.add(hits[i].id);
  }

  // Keep clip-mask group siblings intact if any member is visible or selected
  for (let i = 0; i < visibleObjects.length; i++) {
    const obj = visibleObjects[i];
    if (obj.clipGroupId && keepIds.has(obj.id)) {
      activeClipGroups.add(obj.clipGroupId);
    }
  }

  if (activeClipGroups.size > 0) {
    for (let i = 0; i < visibleObjects.length; i++) {
      const obj = visibleObjects[i];
      if (obj.clipGroupId && activeClipGroups.has(obj.clipGroupId)) {
        keepIds.add(obj.id);
      }
    }
  }

  return visibleObjects.filter((o) => keepIds.has(o.id));
}

export interface BenchmarkResultRow {
  objectCount: number;
  buildIndexMs: number;
  quadtreeQueryMs: number;
  linearScanMs: number;
  speedupFactor: number;
  culledCount: number;
  renderedCount: number;
}

export function generateSyntheticBenchmarkObjects(count: number): VectorObject[] {
  const cols = Math.max(10, Math.ceil(Math.sqrt(count)));
  const out: VectorObject[] = new Array(count);
  for (let i = 0; i < count; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    out[i] = {
      id: `bench_${i}`,
      type: i % 3 === 0 ? 'ellipse' : 'rect',
      name: `Obj ${i + 1}`,
      x: col * 72,
      y: row * 72,
      width: 48,
      height: 48,
      rx: i % 3 === 0 ? 24 : 4,
      cx: col * 72 + 24,
      cy: row * 72 + 24,
      ry: 24,
      fill: i % 2 === 0 ? '#2F80ED' : '#10B981',
      stroke: '#0F172A',
      strokeWidth: 1,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      layerId: 'layer_1',
    } as VectorObject;
  }
  return out;
}

export function runSpatialAndRenderBenchmark(
  counts: number[] = [100, 1000, 5000, 10000]
): BenchmarkResultRow[] {
  const now = () =>
    typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now();

  return counts.map((objectCount) => {
    const objs = generateSyntheticBenchmarkObjects(objectCount);
    const cache = new WeakMap<VectorObject, BoundingBox>();

    const tBuild0 = now();
    const qt = SpatialQuadtree.fromObjects(objs, cache);
    const buildIndexMs = round2(Math.max(0.01, now() - tBuild0));

    const viewport: BoundingBox = { x: 0, y: 0, width: 900, height: 640 };

    // 50 repeated viewport pan/marquee queries via Quadtree
    const tQ0 = now();
    let lastHits: SpatialEntry[] = [];
    for (let k = 0; k < 50; k++) {
      lastHits = qt.queryRect({
        x: viewport.x + (k % 5) * 40,
        y: viewport.y + (k % 4) * 30,
        width: viewport.width,
        height: viewport.height,
      });
    }
    const quadtreeQueryMs = round2(Math.max(0.01, now() - tQ0));

    // 50 repeated brute-force linear scans
    const tL0 = now();
    for (let k = 0; k < 50; k++) {
      const qRect: BoundingBox = {
        x: viewport.x + (k % 5) * 40,
        y: viewport.y + (k % 4) * 30,
        width: viewport.width,
        height: viewport.height,
      };
      for (let i = 0; i < objs.length; i++) {
        const b = getObjectBounds(objs[i]);
        boundsIntersect(b, qRect);
      }
    }
    const linearScanMs = round2(Math.max(0.01, now() - tL0));

    const culled = cullObjectsToViewport(objs, qt, viewport, []);
    const speedupFactor = round2(linearScanMs / Math.max(0.01, quadtreeQueryMs));

    return {
      objectCount,
      buildIndexMs,
      quadtreeQueryMs,
      linearScanMs,
      speedupFactor,
      culledCount: Math.max(0, objs.length - culled.length),
      renderedCount: Math.min(culled.length, lastHits.length > 0 ? culled.length : objs.length),
    };
  });
}
