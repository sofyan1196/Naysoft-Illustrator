import {
  WorkerRequest,
  WorkerResponse,
  WorkerResponsePayload,
  WorkerTaskPayload,
  executeWorkerRequest,
} from './workerHandler';

type PendingTask = {
  resolve: (payload: WorkerResponsePayload) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

let sharedWorker: Worker | null = null;
let workerFailed = false;
let seq = 0;
const pending = new Map<string, PendingTask>();

export function isWebWorkerSupported(): boolean {
  return typeof window !== 'undefined' && typeof Worker !== 'undefined' && !workerFailed;
}

function getWorker(): Worker | null {
  if (!isWebWorkerSupported()) return null;
  if (sharedWorker) return sharedWorker;

  try {
    const w = new Worker(new URL('./vectorWorker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const resp = event.data;
      if (!resp || !resp.id) return;
      const entry = pending.get(resp.id);
      if (!entry) return;
      clearTimeout(entry.timer);
      pending.delete(resp.id);
      if (resp.ok) {
        entry.resolve(resp.payload);
      } else {
        entry.reject(new Error(resp.error));
      }
    };
    w.onerror = () => {
      workerFailed = true;
      sharedWorker = null;
      for (const [id, entry] of pending.entries()) {
        clearTimeout(entry.timer);
        entry.reject(new Error('WebWorker encountered an error'));
        pending.delete(id);
      }
    };
    sharedWorker = w;
    return w;
  } catch {
    workerFailed = true;
    return null;
  }
}

export async function runWorkerTask<T extends WorkerResponsePayload = WorkerResponsePayload>(
  req: WorkerTaskPayload,
  timeoutMs = 15000
): Promise<{ payload: T; usedWorker: boolean }> {
  const id = `wt_${++seq}_${Date.now()}`;
  const fullReq = { ...req, id } as WorkerRequest;
  const worker = getWorker();

  if (!worker) {
    const syncRes = executeWorkerRequest(fullReq);
    if (!syncRes.ok) {
      throw new Error(syncRes.error);
    }
    return { payload: syncRes.payload as T, usedWorker: false };
  }

  try {
    const payload = await new Promise<WorkerResponsePayload>((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error('Worker task timed out'));
      }, timeoutMs);
      pending.set(id, { resolve, reject, timer });
      worker.postMessage(fullReq);
    });
    return { payload: payload as T, usedWorker: true };
  } catch {
    // Graceful synchronous fallback if worker crashes or fails module loading
    const syncRes = executeWorkerRequest(fullReq);
    if (!syncRes.ok) {
      throw new Error(syncRes.error);
    }
    return { payload: syncRes.payload as T, usedWorker: false };
  }
}
