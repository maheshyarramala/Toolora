import { createTwoFilesPatch, diffArrays, diffLines } from 'diff';
import {
  WorkerCancelledError,
  WorkerTaskRunner,
  type WorkerLike,
} from '../../workers/workerClient';

export interface DiffOptions {
  ignoreWhitespace?: boolean;
  ignoreCase?: boolean;
}

export interface UnifiedDiffLine {
  type: 'added' | 'removed' | 'unchanged';
  leftLineNumber?: number;
  rightLineNumber?: number;
  content: string;
}

export interface SideBySideDiffRow {
  leftLineNumber?: number;
  leftContent?: string;
  leftType: 'removed' | 'unchanged' | 'empty';
  rightLineNumber?: number;
  rightContent?: string;
  rightType: 'added' | 'unchanged' | 'empty';
}

export interface DiffSummary {
  addedLines: number;
  removedLines: number;
  unchangedLines: number;
  identical: boolean;
}

export interface DiffComputePayload {
  originalText: string;
  modifiedText: string;
  ignoreWhitespace: boolean;
  ignoreCase: boolean;
}

export interface DiffComputeResult {
  unifiedLines: UnifiedDiffLine[];
  sideBySideRows: SideBySideDiffRow[];
  patchText: string;
  summary: DiffSummary;
  elapsedMs: number;
}

export const SAMPLE_DIFF_ORIGINAL = `export interface ToolConfig {
  id: string;
  name: string;
  localOnly: boolean;
  maxFileSizeMb: number;
}

export function getDefaultConfig(): ToolConfig {
  return {
    id: 'json-formatter',
    name: 'JSON Formatter',
    localOnly: true,
    maxFileSizeMb: 10,
  };
}`;

export const SAMPLE_DIFF_MODIFIED = `export interface ToolConfig {
  id: string;
  name: string;
  localOnly: boolean;
  maxFileSizeMb: number;
  supportsWorker: boolean;
}

export function getDefaultConfig(): ToolConfig {
  return {
    id: 'json-formatter',
    name: 'JSON Formatter & Validator',
    localOnly: true,
    maxFileSizeMb: 15,
    supportsWorker: true,
  };
}`;

const WORKER_OFFLOAD_CHARS = 40_000;
const WORKER_TIMEOUT_MS = 10_000;

function splitChangeLines(value: string): string[] {
  if (!value) return [];
  const lines = value.split(/\r\n|\r|\n/);
  // diffLines includes trailing newline in chunk values; strip final empty element if present
  if (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop();
  }
  return lines;
}

/**
 * Pure Myers line diff computation producing unified lines, aligned side-by-side rows,
 * standard unified patch text, and exact line counters.
 */
export function computeTextDiffSync(payload: DiffComputePayload): DiffComputeResult {
  const start = performance.now();
  const { originalText, modifiedText, ignoreWhitespace, ignoreCase } = payload;

  const rawChanges = ignoreCase
    ? diffArrays(
        originalText ? originalText.split(/\r\n|\r|\n/) : [],
        modifiedText ? modifiedText.split(/\r\n|\r|\n/) : [],
        {
          comparator: (left, right) => {
            const normLeft = ignoreWhitespace ? left.trim().toLowerCase() : left.toLowerCase();
            const normRight = ignoreWhitespace ? right.trim().toLowerCase() : right.toLowerCase();
            return normLeft === normRight;
          },
        },
      ).map((part) => ({
        added: Boolean(part.added),
        removed: Boolean(part.removed),
        lines: part.value,
      }))
    : diffLines(originalText, modifiedText, { ignoreWhitespace }).map((part) => ({
        added: Boolean(part.added),
        removed: Boolean(part.removed),
        lines: splitChangeLines(part.value),
      }));

  const unifiedLines: UnifiedDiffLine[] = [];
  const sideBySideRows: SideBySideDiffRow[] = [];

  let leftLine = 1;
  let rightLine = 1;
  let addedLines = 0;
  let removedLines = 0;
  let unchangedLines = 0;

  let pendingRemoved: Array<{ line: number; content: string }> = [];
  let pendingAdded: Array<{ line: number; content: string }> = [];

  const flushPendingBlocks = () => {
    const pairCount = Math.max(pendingRemoved.length, pendingAdded.length);
    for (let i = 0; i < pairCount; i += 1) {
      const rem = pendingRemoved[i];
      const add = pendingAdded[i];
      sideBySideRows.push({
        leftLineNumber: rem?.line,
        leftContent: rem?.content,
        leftType: rem ? 'removed' : 'empty',
        rightLineNumber: add?.line,
        rightContent: add?.content,
        rightType: add ? 'added' : 'empty',
      });
    }
    pendingRemoved = [];
    pendingAdded = [];
  };

  for (const part of rawChanges) {
    const lines = part.lines;

    if (part.removed) {
      for (const content of lines) {
        removedLines += 1;
        unifiedLines.push({
          type: 'removed',
          leftLineNumber: leftLine,
          content,
        });
        pendingRemoved.push({ line: leftLine, content });
        leftLine += 1;
      }
    } else if (part.added) {
      for (const content of lines) {
        addedLines += 1;
        unifiedLines.push({
          type: 'added',
          rightLineNumber: rightLine,
          content,
        });
        pendingAdded.push({ line: rightLine, content });
        rightLine += 1;
      }
    } else {
      flushPendingBlocks();
      for (const content of lines) {
        unchangedLines += 1;
        unifiedLines.push({
          type: 'unchanged',
          leftLineNumber: leftLine,
          rightLineNumber: rightLine,
          content,
        });
        sideBySideRows.push({
          leftLineNumber: leftLine,
          leftContent: content,
          leftType: 'unchanged',
          rightLineNumber: rightLine,
          rightContent: content,
          rightType: 'unchanged',
        });
        leftLine += 1;
        rightLine += 1;
      }
    }
  }

  flushPendingBlocks();

  const patchText = createTwoFilesPatch(
    'original.txt',
    'modified.txt',
    originalText,
    modifiedText,
    'Original',
    'Modified',
    {
      ignoreWhitespace,
      context: 3,
    },
  );

  return {
    unifiedLines,
    sideBySideRows,
    patchText,
    summary: {
      addedLines,
      removedLines,
      unchangedLines,
      identical: addedLines === 0 && removedLines === 0,
    },
    elapsedMs: performance.now() - start,
  };
}

/**
 * Computes text diff asynchronously, offloading large inputs (> 40 KB) to a dedicated
 * Web Worker with cancellation support so the main thread remains responsive.
 */
export async function computeTextDiff(
  originalText: string,
  modifiedText: string,
  options: DiffOptions & { signal?: AbortSignal; workerFactory?: () => WorkerLike } = {},
): Promise<DiffComputeResult> {
  const payload: DiffComputePayload = {
    originalText,
    modifiedText,
    ignoreWhitespace: Boolean(options.ignoreWhitespace),
    ignoreCase: Boolean(options.ignoreCase),
  };

  const totalChars = originalText.length + modifiedText.length;
  const shouldUseWorker =
    Boolean(options.workerFactory) ||
    (totalChars >= WORKER_OFFLOAD_CHARS && typeof Worker !== 'undefined');

  if (shouldUseWorker) {
    const factory: () => WorkerLike =
      options.workerFactory ??
      (() =>
        new Worker(new URL('../../workers/diff.worker.ts', import.meta.url), {
          type: 'module',
        }) as unknown as WorkerLike);
    const runner = new WorkerTaskRunner<DiffComputePayload, DiffComputeResult>(factory);
    try {
      return await runner.run(payload, {
        timeoutMs: WORKER_TIMEOUT_MS,
        signal: options.signal,
      });
    } catch (err) {
      if (err instanceof WorkerCancelledError) {
        throw err;
      }
      // Graceful fallback if worker instantiation fails in a restricted runtime
      return computeTextDiffSync(payload);
    }
  }

  return computeTextDiffSync(payload);
}
