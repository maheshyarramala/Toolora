import { useCallback, useEffect, useRef } from 'react';
import {
  createWorkerRunner,
  type RunWorkerOptions,
  type WorkerLike,
  type WorkerTaskRunner,
} from '../workers/workerClient';

/**
 * React hook for safely running Web Worker tasks with automatic termination on unmount.
 */
export function useWorkerTask<TPayload, TResult>(createWorker: () => WorkerLike) {
  const runnerRef = useRef<WorkerTaskRunner<TPayload, TResult> | null>(null);
  const factoryRef = useRef(createWorker);

  useEffect(() => {
    factoryRef.current = createWorker;
  }, [createWorker]);

  useEffect(() => {
    return () => {
      runnerRef.current?.dispose();
      runnerRef.current = null;
    };
  }, []);

  const runTask = useCallback((payload: TPayload, options?: RunWorkerOptions) => {
    if (!runnerRef.current) {
      runnerRef.current = createWorkerRunner<TPayload, TResult>(() => factoryRef.current());
    }
    return runnerRef.current.run(payload, options);
  }, []);

  const cancelTask = useCallback(() => {
    runnerRef.current?.cancel();
  }, []);

  return {
    runTask,
    cancelTask,
  };
}
