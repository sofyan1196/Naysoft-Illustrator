import { WorkerRequest, executeWorkerRequest } from './workerHandler';

const workerScope = self as unknown as {
  onmessage: ((ev: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
};

workerScope.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const response = executeWorkerRequest(event.data);
  if (response.ok && response.payload.type === 'export' && response.payload.data instanceof Uint8Array) {
    const buf = response.payload.data.buffer;
    workerScope.postMessage(response, [buf]);
    return;
  }
  workerScope.postMessage(response);
};
