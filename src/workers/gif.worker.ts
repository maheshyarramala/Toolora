import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import { registerWorkerHandler, type WorkerScopeLike } from './workerProtocol';

export interface GifWorkerPayload {
  width: number;
  height: number;
  delayMs: number;
  maxColors: number;
  quantFormat: 'rgb565' | 'rgb444';
  repeat: number; // 0 = loop forever, -1 = no loop
  frameBuffers: ArrayBuffer[];
}

export interface GifWorkerResult {
  gifBuffer: ArrayBuffer;
  frameCount: number;
  byteLength: number;
}

registerWorkerHandler<GifWorkerPayload, GifWorkerResult>(
  self as unknown as WorkerScopeLike,
  (payload, ctx) => {
    const { width, height, delayMs, maxColors, quantFormat, repeat, frameBuffers } = payload;
    if (!frameBuffers || frameBuffers.length === 0) {
      throw new Error('No video frames were provided for GIF encoding.');
    }

    const gif = GIFEncoder();
    const total = frameBuffers.length;

    for (let i = 0; i < total; i += 1) {
      if (ctx.isCancelled()) {
        throw new Error('GIF encoding was cancelled.');
      }

      const rgba = new Uint8Array(frameBuffers[i]);
      const palette = quantize(rgba, maxColors, { format: quantFormat });
      const index = applyPalette(rgba, palette, quantFormat);

      gif.writeFrame(index, width, height, {
        palette,
        delay: delayMs,
        repeat: i === 0 ? repeat : undefined,
      });

      const pct = Math.min(99, Math.round(55 + ((i + 1) / total) * 44));
      ctx.reportProgress({
        percent: pct,
        message: `Encoding GIF frame ${i + 1} of ${total}...`,
      });
    }

    gif.finish();
    const outBytes = gif.bytes();
    const copy = new Uint8Array(outBytes.byteLength);
    copy.set(outBytes);

    return {
      gifBuffer: copy.buffer,
      frameCount: total,
      byteLength: copy.byteLength,
    };
  },
);
