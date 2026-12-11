import { describe, expect, it, vi } from 'vitest';
import type { WorkerInboundMessage, WorkerOutboundMessage } from '../types/engine';
import {
  createWorkerRunner,
  WorkerCancelledError,
  WorkerExecutionError,
  type WorkerLike,
} from '../workers/workerClient';
import { registerWorkerHandler } from '../workers/workerProtocol';

class MockWorkerPair {
  private mainListeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
  private workerListeners = new Set<(event: MessageEvent<WorkerInboundMessage>) => void>();
  public terminated = false;

  readonly workerClient: WorkerLike = {
    postMessage: (message: unknown) => {
      if (this.terminated) return;
      queueMicrotask(() => {
        if (this.terminated) return;
        const event = { data: message } as MessageEvent<WorkerInboundMessage>;
        for (const listener of this.workerListeners) {
          listener(event);
        }
      });
    },
    terminate: () => {
      this.terminated = true;
    },
    addEventListener: (type: string, listener: EventListenerOrEventListenerObject) => {
      if (!this.mainListeners.has(type)) {
        this.mainListeners.set(type, new Set());
      }
      this.mainListeners.get(type)!.add(listener);
    },
    removeEventListener: (type: string, listener: EventListenerOrEventListenerObject) => {
      this.mainListeners.get(type)?.delete(listener);
    },
  };

  readonly workerScope = {
    postMessage: (message: unknown) => {
      if (this.terminated) return;
      queueMicrotask(() => {
        if (this.terminated) return;
        this.emitToMain('message', { data: message } as MessageEvent<WorkerOutboundMessage>);
      });
    },
    addEventListener: (
      _type: 'message',
      listener: (event: MessageEvent<WorkerInboundMessage>) => void,
    ) => {
      this.workerListeners.add(listener);
    },
  };

  emitToMain(type: string, event: unknown) {
    const listeners = this.mainListeners.get(type);
    if (!listeners) return;
    for (const listener of listeners) {
      if (typeof listener === 'function') {
        listener(event as Event);
      } else {
        listener.handleEvent(event as Event);
      }
    }
  }
}

describe('Web Worker Infrastructure', () => {
  it('communicates progress updates and returns results cleanly', async () => {
    const pair = new MockWorkerPair();
    registerWorkerHandler<{ values: number[] }, number>(pair.workerScope, async (payload, ctx) => {
      ctx.reportProgress({ percent: 50, message: 'Halfway done' });
      const sum = payload.values.reduce((a, b) => a + b, 0);
      ctx.reportProgress({ percent: 100, message: 'Done' });
      return sum;
    });

    const runner = createWorkerRunner<{ values: number[] }, number>(() => pair.workerClient);
    const onProgress = vi.fn();

    const result = await runner.run({ values: [10, 20, 30] }, { onProgress });

    expect(result).toBe(60);
    expect(onProgress).toHaveBeenCalledWith({ percent: 50, message: 'Halfway done' });
    expect(onProgress).toHaveBeenCalledWith({ percent: 100, message: 'Done' });

    runner.dispose();
    expect(pair.terminated).toBe(true);
  });

  it('surfaces worker exceptions as WorkerExecutionError', async () => {
    const pair = new MockWorkerPair();
    registerWorkerHandler<string, string>(pair.workerScope, async () => {
      throw new Error('Corrupted document stream');
    });

    const runner = createWorkerRunner<string, string>(() => pair.workerClient);

    await expect(runner.run('bad-data')).rejects.toThrow(WorkerExecutionError);
    await expect(runner.run('bad-data')).rejects.toThrow('Corrupted document stream');
    runner.dispose();
  });

  it('handles native worker crash error events and terminates the broken worker', async () => {
    const pair = new MockWorkerPair();
    const runner = createWorkerRunner<string, string>(() => pair.workerClient);

    const pending = runner.run('crash');
    queueMicrotask(() => {
      pair.emitToMain('error', { message: 'Out of memory in worker' });
    });

    await expect(pending).rejects.toThrow('Out of memory in worker');
    expect(pair.terminated).toBe(true);
    runner.dispose();
  });

  it('supports cancellation via AbortSignal and terminates the worker immediately', async () => {
    const pair = new MockWorkerPair();
    registerWorkerHandler<string, string>(pair.workerScope, async () => {
      await new Promise((resolve) => setTimeout(resolve, 500));
      return 'never';
    });

    const runner = createWorkerRunner<string, string>(() => pair.workerClient);
    const controller = new AbortController();

    const pending = runner.run('long-job', { signal: controller.signal });
    controller.abort();

    await expect(pending).rejects.toThrow(WorkerCancelledError);
    expect(pair.terminated).toBe(true);
    runner.dispose();
  });
});
