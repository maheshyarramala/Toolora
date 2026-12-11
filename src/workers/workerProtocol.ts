import type {
  ProcessingProgress,
  WorkerInboundMessage,
  WorkerOutboundMessage,
} from '../types/engine';

export interface WorkerScopeLike {
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
  addEventListener: (
    type: 'message',
    listener: (event: MessageEvent<WorkerInboundMessage>) => void,
  ) => void;
}

export interface WorkerHandlerContext {
  taskId: string;
  isCancelled: () => boolean;
  reportProgress: (progress: ProcessingProgress) => void;
}

export type WorkerTaskHandler<TPayload, TResult> = (
  payload: TPayload,
  context: WorkerHandlerContext,
) => Promise<TResult> | TResult;

/**
 * Helper to be called inside dedicated Web Worker modules in Phases 3–9 so every
 * worker follows the exact Toolora progress, result, error, and cancellation protocol.
 */
export function registerWorkerHandler<TPayload, TResult>(
  scope: WorkerScopeLike,
  handler: WorkerTaskHandler<TPayload, TResult>,
): void {
  const cancelledTasks = new Set<string>();

  scope.addEventListener('message', async (event: MessageEvent<WorkerInboundMessage>) => {
    const message = event.data;
    if (!message || typeof message !== 'object') return;

    if (message.type === 'cancel') {
      cancelledTasks.add(message.taskId);
      return;
    }

    if (message.type !== 'run') return;

    const { taskId, payload } = message;
    const isCancelled = () => cancelledTasks.has(taskId);

    const post = (outbound: WorkerOutboundMessage<TResult>) => {
      scope.postMessage(outbound);
    };

    try {
      const result = await handler(payload as TPayload, {
        taskId,
        isCancelled,
        reportProgress: (progress) => {
          if (!isCancelled()) {
            post({ type: 'progress', taskId, progress });
          }
        },
      });

      if (isCancelled()) {
        post({ type: 'cancelled', taskId });
      } else {
        post({ type: 'result', taskId, result });
      }
    } catch (error) {
      if (isCancelled()) {
        post({ type: 'cancelled', taskId });
      } else {
        const messageText =
          error instanceof Error ? error.message : 'An unexpected worker error occurred.';
        post({
          type: 'error',
          taskId,
          message: messageText,
        });
      }
    } finally {
      cancelledTasks.delete(taskId);
    }
  });
}
