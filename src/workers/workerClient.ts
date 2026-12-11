import type {
  ProcessingProgress,
  WorkerInboundMessage,
  WorkerOutboundMessage,
} from '../types/engine';

export interface WorkerLike {
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
  terminate: () => void;
  addEventListener: (type: string, listener: EventListenerOrEventListenerObject) => void;
  removeEventListener: (type: string, listener: EventListenerOrEventListenerObject) => void;
}

export class WorkerCancelledError extends Error {
  constructor(message = 'Processing was cancelled.') {
    super(message);
    this.name = 'WorkerCancelledError';
  }
}

export class WorkerExecutionError extends Error {
  readonly detail?: string;

  constructor(message: string, detail?: string) {
    super(message);
    this.name = 'WorkerExecutionError';
    this.detail = detail;
  }
}

export interface RunWorkerOptions {
  onProgress?: (progress: ProcessingProgress) => void;
  signal?: AbortSignal;
  transfer?: Transferable[];
  timeoutMs?: number;
}

export function isWebWorkerSupported(): boolean {
  return typeof Worker !== 'undefined';
}

export class WorkerTaskRunner<TPayload, TResult> {
  private readonly createWorker: () => WorkerLike;
  private worker: WorkerLike | null = null;
  private activeTaskId: string | null = null;
  private disposed = false;

  constructor(createWorker: () => WorkerLike) {
    this.createWorker = createWorker;
  }

  private ensureWorker(): WorkerLike {
    if (this.disposed) {
      throw new WorkerExecutionError('Worker runner has been terminated.');
    }
    if (!this.worker) {
      this.worker = this.createWorker();
    }
    return this.worker;
  }

  run(payload: TPayload, options: RunWorkerOptions = {}): Promise<TResult> {
    const { onProgress, signal, transfer, timeoutMs } = options;

    if (signal?.aborted) {
      return Promise.reject(new WorkerCancelledError());
    }

    let worker: WorkerLike;
    try {
      worker = this.ensureWorker();
    } catch (error) {
      return Promise.reject(
        error instanceof Error
          ? error
          : new WorkerExecutionError('Failed to initialize background worker.'),
      );
    }

    const taskId = `task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    this.activeTaskId = taskId;

    return new Promise<TResult>((resolve, reject) => {
      let settled = false;
      let timeoutHandle: number | undefined;

      const cleanup = () => {
        if (timeoutHandle !== undefined) {
          window.clearTimeout(timeoutHandle);
          timeoutHandle = undefined;
        }
        worker.removeEventListener('message', handleMessage);
        worker.removeEventListener('error', handleError);
        worker.removeEventListener('messageerror', handleMessageError);
        signal?.removeEventListener('abort', handleAbort);
        if (this.activeTaskId === taskId) {
          this.activeTaskId = null;
        }
      };

      const finish = (action: () => void) => {
        if (settled) return;
        settled = true;
        cleanup();
        action();
      };

      const handleMessage: EventListener = (rawEvent) => {
        const event = rawEvent as MessageEvent<WorkerOutboundMessage<TResult>>;
        const data = event.data;
        if (!data || data.taskId !== taskId) return;

        switch (data.type) {
          case 'progress':
            onProgress?.(data.progress);
            break;
          case 'result':
            finish(() => resolve(data.result));
            break;
          case 'cancelled':
            finish(() => reject(new WorkerCancelledError()));
            break;
          case 'error':
            finish(() => reject(new WorkerExecutionError(data.message, data.detail)));
            break;
        }
      };

      const handleError: EventListener = (rawEvent) => {
        const errorEvent = rawEvent as ErrorEvent;
        const message =
          errorEvent.message || 'Background processing encountered an unexpected error.';
        // Terminate broken worker instance so subsequent runs start fresh
        this.terminateCurrentWorker();
        finish(() => reject(new WorkerExecutionError(message)));
      };

      const handleMessageError: EventListener = () => {
        this.terminateCurrentWorker();
        finish(() =>
          reject(
            new WorkerExecutionError(
              'Failed to exchange data with the background worker.',
            ),
          ),
        );
      };

      const handleAbort = () => {
        try {
          const cancelMsg: WorkerInboundMessage = { type: 'cancel', taskId };
          worker.postMessage(cancelMsg);
        } catch {
          // Ignore postMessage failure during cancellation
        }
        // Terminate worker to immediately stop heavy computation and free RAM
        this.terminateCurrentWorker();
        finish(() => reject(new WorkerCancelledError()));
      };

      worker.addEventListener('message', handleMessage);
      worker.addEventListener('error', handleError);
      worker.addEventListener('messageerror', handleMessageError);
      signal?.addEventListener('abort', handleAbort, { once: true });

      if (typeof timeoutMs === 'number' && timeoutMs > 0) {
        timeoutHandle = window.setTimeout(() => {
          this.terminateCurrentWorker();
          finish(() =>
            reject(
              new WorkerExecutionError(
                'Processing timed out. Try a smaller file or split the task into smaller batches.',
              ),
            ),
          );
        }, timeoutMs);
      }

      try {
        const message: WorkerInboundMessage<TPayload> = { type: 'run', taskId, payload };
        if (transfer && transfer.length > 0) {
          worker.postMessage(message, transfer);
        } else {
          worker.postMessage(message);
        }
      } catch (error) {
        this.terminateCurrentWorker();
        finish(() =>
          reject(
            new WorkerExecutionError(
              error instanceof Error ? error.message : 'Unable to send data to background worker.',
            ),
          ),
        );
      }
    });
  }

  cancel(): void {
    if (this.worker && this.activeTaskId) {
      try {
        const msg: WorkerInboundMessage = { type: 'cancel', taskId: this.activeTaskId };
        this.worker.postMessage(msg);
      } catch {
        // Ignore
      }
    }
    this.terminateCurrentWorker();
  }

  private terminateCurrentWorker(): void {
    if (this.worker) {
      try {
        this.worker.terminate();
      } catch {
        // Ignore termination failures
      }
      this.worker = null;
    }
    this.activeTaskId = null;
  }

  dispose(): void {
    this.disposed = true;
    this.terminateCurrentWorker();
  }
}

export function createWorkerRunner<TPayload, TResult>(
  createWorker: () => WorkerLike,
): WorkerTaskRunner<TPayload, TResult> {
  return new WorkerTaskRunner<TPayload, TResult>(createWorker);
}
