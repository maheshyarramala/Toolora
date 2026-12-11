import {
  executeRegexMatches,
  type RegexTestResult,
  type RegexWorkerPayload,
} from '../services/developer/regexService';
import { registerWorkerHandler, type WorkerScopeLike } from './workerProtocol';

const workerScope = self as unknown as WorkerScopeLike;

registerWorkerHandler<RegexWorkerPayload, RegexTestResult>(workerScope, (payload, context) => {
  return executeRegexMatches(payload, context.isCancelled);
});
