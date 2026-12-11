import {
  computeTextDiffSync,
  type DiffComputePayload,
  type DiffComputeResult,
} from '../services/developer/diffService';
import { registerWorkerHandler, type WorkerScopeLike } from './workerProtocol';

const workerScope = self as unknown as WorkerScopeLike;

registerWorkerHandler<DiffComputePayload, DiffComputeResult>(workerScope, (payload) => {
  return computeTextDiffSync(payload);
});
