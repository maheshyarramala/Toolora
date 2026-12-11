import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import { isWebWorkerSupported, WorkerTaskRunner } from '../../workers/workerClient';
import type { GifWorkerPayload, GifWorkerResult } from '../../workers/gif.worker';

export interface GifEncodeOptions {
  width: number;
  height: number;
  delayMs: number;
  maxColors?: 64 | 128 | 256;
  quality?: 'fast' | 'balanced' | 'high';
  loop?: boolean;
  signal?: AbortSignal;
  onProgress?: (percent: number, message: string) => void;
}

export interface GifEncodeResult {
  blob: Blob;
  bytes: Uint8Array;
  frameCount: number;
  sizeBytes: number;
}

export function estimateGifSizeBytes(
  width: number,
  height: number,
  frameCount: number,
  maxColors = 128,
): number {
  const colorFactor = maxColors <= 64 ? 0.24 : maxColors <= 128 ? 0.34 : 0.48;
  return Math.max(4096, Math.round(width * height * frameCount * colorFactor));
}

export function hasValidGifHeader(bytes: Uint8Array): boolean {
  if (bytes.length < 14) return false;
  const sig = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5]);
  return sig === 'GIF89a' || sig === 'GIF87a';
}

/**
 * Pure synchronous/direct GIF89a encoder (used in environments without Web Workers and in unit tests).
 */
export function encodeFramesToGifDirect(
  frames: Uint8ClampedArray[],
  options: GifEncodeOptions,
): GifEncodeResult {
  if (frames.length === 0) {
    throw new Error('Cannot encode a GIF with zero frames.');
  }
  const maxColors = options.maxColors ?? 128;
  const quantFormat = options.quality === 'fast' ? 'rgb444' : 'rgb565';
  const repeat = options.loop === false ? -1 : 0;

  const gif = GIFEncoder();
  for (let i = 0; i < frames.length; i += 1) {
    if (options.signal?.aborted) {
      throw new Error('GIF encoding was cancelled.');
    }
    const rgba = frames[i];
    const palette = quantize(rgba, maxColors, { format: quantFormat });
    const index = applyPalette(rgba, palette, quantFormat);
    gif.writeFrame(index, options.width, options.height, {
      palette,
      delay: options.delayMs,
      repeat: i === 0 ? repeat : undefined,
    });
    const pct = Math.min(99, Math.round(55 + ((i + 1) / frames.length) * 44));
    options.onProgress?.(pct, `Encoding GIF frame ${i + 1} of ${frames.length}...`);
  }

  gif.finish();
  const rawBytes = gif.bytes();
  const copy = new Uint8Array(rawBytes.byteLength);
  copy.set(rawBytes);

  if (!hasValidGifHeader(copy)) {
    throw new Error('Generated GIF failed binary GIF89a header validation.');
  }

  options.onProgress?.(100, 'Animated GIF ready.');
  const blob = new Blob([copy], { type: 'image/gif' });
  return {
    blob,
    bytes: copy,
    frameCount: frames.length,
    sizeBytes: blob.size,
  };
}

/**
 * Encodes extracted RGBA frames into a genuine GIF89a binary off the main thread
 * using gif.worker.ts + transferable ArrayBuffers, terminating the worker on completion or cancel.
 */
export async function encodeFramesToGif(
  frames: Uint8ClampedArray[],
  options: GifEncodeOptions,
): Promise<GifEncodeResult> {
  if (frames.length === 0) {
    throw new Error('Cannot encode a GIF with zero frames.');
  }

  if (!isWebWorkerSupported()) {
    return encodeFramesToGifDirect(frames, options);
  }

  const maxColors = options.maxColors ?? 128;
  const quantFormat = options.quality === 'fast' ? 'rgb444' : 'rgb565';
  const repeat = options.loop === false ? -1 : 0;

  // Copy each frame to an independent transferable ArrayBuffer
  const frameBuffers: ArrayBuffer[] = frames.map((frame) => {
    const copy = new Uint8Array(frame.byteLength);
    copy.set(frame);
    return copy.buffer;
  });

  const runner = new WorkerTaskRunner<GifWorkerPayload, GifWorkerResult>(() => {
    const worker = new Worker(new URL('../../workers/gif.worker.ts', import.meta.url), {
      type: 'module',
    });
    return {
      postMessage: (message, transfer) =>
        transfer ? worker.postMessage(message, transfer) : worker.postMessage(message),
      terminate: () => worker.terminate(),
      addEventListener: (type, listener) => worker.addEventListener(type, listener),
      removeEventListener: (type, listener) => worker.removeEventListener(type, listener),
    };
  });

  try {
    const result = await runner.run(
      {
        width: options.width,
        height: options.height,
        delayMs: options.delayMs,
        maxColors,
        quantFormat,
        repeat,
        frameBuffers,
      },
      {
        signal: options.signal,
        transfer: frameBuffers,
        timeoutMs: 120_000,
        onProgress: (p) => {
          options.onProgress?.(p.percent ?? 75, p.message ?? 'Encoding GIF...');
        },
      },
    );

    const bytes = new Uint8Array(result.gifBuffer);
    if (!hasValidGifHeader(bytes)) {
      throw new Error('Worker produced invalid GIF89a data.');
    }

    options.onProgress?.(100, 'Animated GIF ready.');
    const blob = new Blob([bytes], { type: 'image/gif' });
    return {
      blob,
      bytes,
      frameCount: result.frameCount,
      sizeBytes: blob.size,
    };
  } finally {
    runner.dispose();
  }
}
