import {
  PrintExportOptions,
  exportToAi,
  exportToDxf,
  exportToEps,
  exportToJson,
  exportToPdf,
  exportToPdfX,
  exportToPlt,
  exportToSvg,
} from './fileExporters';
import { ImageTraceOptions, ImageTraceResult, RasterBuffer, traceRasterBufferToPaths } from './imageTrace';
import { applyPathfinder } from './pathfinder';
import { ShapeBuilderRegion, extractShapeBuilderRegions } from './shapeBuilder';
import {
  ArtboardItem,
  BoundingBox,
  PathfinderOp,
  VectorDocument,
  VectorObject,
} from './types';

export type WorkerExportFormat = 'svg' | 'eps' | 'pdf' | 'pdfx' | 'dxf' | 'plt' | 'ai' | 'json';

export type WorkerRequest =
  | {
      id: string;
      type: 'imageTrace';
      raster: RasterBuffer;
      targetBounds: BoundingBox;
      options: ImageTraceOptions;
      layerId: string;
    }
  | {
      id: string;
      type: 'pathfinder';
      objects: VectorObject[];
      selectedIds: string[];
      op: PathfinderOp;
    }
  | {
      id: string;
      type: 'shapeBuilderRegions';
      objects: VectorObject[];
      selectedIds: string[];
    }
  | {
      id: string;
      type: 'export';
      format: WorkerExportFormat;
      doc: VectorDocument;
      activeArtboard?: ArtboardItem;
      printOpts?: PrintExportOptions;
    };

export type WorkerTaskPayload = WorkerRequest extends infer U
  ? U extends WorkerRequest
    ? Omit<U, 'id'>
    : never
  : never;

export type WorkerResponsePayload =
  | { type: 'imageTrace'; result: ImageTraceResult }
  | { type: 'pathfinder'; result: { objects: VectorObject[]; newSelectedIds: string[] } }
  | { type: 'shapeBuilderRegions'; result: ShapeBuilderRegion[] }
  | { type: 'export'; format: WorkerExportFormat; data: string | Uint8Array };

export type WorkerResponse =
  | { id: string; ok: true; payload: WorkerResponsePayload }
  | { id: string; ok: false; error: string };

export function executeWorkerRequest(req: WorkerRequest): WorkerResponse {
  try {
    if (req.type === 'imageTrace') {
      const result = traceRasterBufferToPaths(
        req.raster,
        req.targetBounds,
        req.options,
        req.layerId
      );
      return { id: req.id, ok: true, payload: { type: 'imageTrace', result } };
    }

    if (req.type === 'pathfinder') {
      const result = applyPathfinder(req.objects, req.selectedIds, req.op);
      return { id: req.id, ok: true, payload: { type: 'pathfinder', result } };
    }

    if (req.type === 'shapeBuilderRegions') {
      const result = extractShapeBuilderRegions(req.objects, req.selectedIds);
      return { id: req.id, ok: true, payload: { type: 'shapeBuilderRegions', result } };
    }

    if (req.type === 'export') {
      const { format, doc, activeArtboard, printOpts } = req;
      let data: string | Uint8Array;
      if (format === 'svg') {
        data = exportToSvg(doc, activeArtboard, printOpts);
      } else if (format === 'eps') {
        data = exportToEps(doc, printOpts);
      } else if (format === 'dxf') {
        data = exportToDxf(doc);
      } else if (format === 'plt') {
        data = exportToPlt(doc, { cutOnly: Boolean(printOpts?.pltCutOnly) });
      } else if (format === 'json') {
        data = exportToJson(doc);
      } else if (format === 'ai') {
        data = exportToAi(doc, printOpts);
      } else if (format === 'pdfx') {
        data = exportToPdfX(doc, printOpts?.pdfxStandard ?? 'PDF/X-1a:2001', printOpts);
      } else {
        data = exportToPdf(doc, printOpts);
      }
      return { id: req.id, ok: true, payload: { type: 'export', format, data } };
    }

    return { id: (req as { id: string }).id, ok: false, error: 'Unsupported worker task type' };
  } catch (err) {
    return {
      id: req.id,
      ok: false,
      error: err instanceof Error ? err.message : 'Worker execution error',
    };
  }
}
