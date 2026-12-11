import type { Canvas } from 'fabric';
import { canvasToBlob, releaseCanvas } from './imageCanvas';
import type { ImageFilterConfig } from './imageFilters';
import { validateOutputDimensions, type SupportedExportMime } from './imageValidation';

export const PHOTO_EDITOR_PROJECT_FORMAT = 'toolora-photo-project';
export const PHOTO_EDITOR_PROJECT_VERSION = 1;
export const MAX_PHOTO_EDITOR_OBJECTS = 500;
export const MAX_PHOTO_EDITOR_PROJECT_BYTES = 100 * 1024 * 1024;

export const PHOTO_CANVAS_PRESETS = [
  { id: 'square', label: 'Square post', width: 1080, height: 1080 },
  { id: 'portrait', label: 'Portrait post', width: 1080, height: 1350 },
  { id: 'story', label: 'Story / reel', width: 1080, height: 1920 },
  { id: 'landscape', label: 'Landscape post', width: 1200, height: 675 },
  { id: 'cover', label: 'Social cover', width: 1500, height: 500 },
  { id: 'thumbnail', label: 'Video thumbnail', width: 1280, height: 720 },
] as const;

export interface PhotoEditorProject {
  format: typeof PHOTO_EDITOR_PROJECT_FORMAT;
  version: typeof PHOTO_EDITOR_PROJECT_VERSION;
  width: number;
  height: number;
  backgroundColor: string;
  scene: Record<string, unknown>;
}

export interface PhotoEditorExportResult {
  blob: Blob;
  width: number;
  height: number;
  mimeType: string;
  extension: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function rejectRemoteReferences(value: unknown): void {
  if (Array.isArray(value)) {
    value.forEach(rejectRemoteReferences);
    return;
  }
  if (!isRecord(value)) return;
  for (const [key, nested] of Object.entries(value)) {
    if (
      ['src', 'href', 'url', 'source'].includes(key.toLowerCase())
      && typeof nested === 'string'
      && /^(?:https?:|blob:|file:)/i.test(nested)
    ) {
      throw new Error('Photo projects may only reference embedded local assets.');
    }
    rejectRemoteReferences(nested);
  }
}

export async function applyPhotoEditorFiltersInWorker(
  source: CanvasImageSource,
  config: ImageFilterConfig,
  signal?: AbortSignal,
): Promise<ImageBitmap | null> {
  if (
    typeof Worker === 'undefined'
    || typeof OffscreenCanvas === 'undefined'
    || typeof createImageBitmap === 'undefined'
  ) return null;
  if (signal?.aborted) throw new DOMException('Operation was cancelled.', 'AbortError');

  const bitmap = await createImageBitmap(source);
  if (signal?.aborted) {
    bitmap.close();
    throw new DOMException('Operation was cancelled.', 'AbortError');
  }

  let worker: Worker;
  try {
    worker = new Worker(
      new URL('../../workers/photoEditorFilter.worker.ts', import.meta.url),
      { type: 'module' },
    );
  } catch (error) {
    bitmap.close();
    throw error;
  }
  return new Promise<ImageBitmap>((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      worker.removeEventListener('message', handleMessage);
      worker.removeEventListener('error', handleError);
      signal?.removeEventListener('abort', handleAbort);
      worker.terminate();
    };
    const finish = (action: () => void) => {
      if (settled) return;
      settled = true;
      cleanup();
      action();
    };
    const handleMessage = (event: MessageEvent<{ bitmap?: ImageBitmap; error?: string }>) => {
      const result = event.data.bitmap;
      if (result) {
        finish(() => resolve(result));
      } else {
        finish(() => reject(new Error(event.data.error ?? 'Image filter worker returned no image.')));
      }
    };
    const handleError = (event: ErrorEvent) => {
      finish(() => reject(new Error(event.message || 'Image filter worker failed.')));
    };
    const handleAbort = () => {
      finish(() => reject(new DOMException('Operation was cancelled.', 'AbortError')));
    };

    worker.addEventListener('message', handleMessage);
    worker.addEventListener('error', handleError);
    signal?.addEventListener('abort', handleAbort, { once: true });
    try {
      worker.postMessage({ bitmap, config }, [bitmap]);
    } catch (error) {
      bitmap.close();
      finish(() => reject(error instanceof Error ? error : new Error('Could not send image to the filter worker.')));
    }
  });
}

export function validatePhotoEditorDimensions(
  width: number,
  height: number,
): { valid: boolean; error?: string } {
  return validateOutputDimensions(width, height);
}

export function parsePhotoEditorProject(raw: string): PhotoEditorProject {
  if (new Blob([raw]).size > MAX_PHOTO_EDITOR_PROJECT_BYTES) {
    throw new Error('Photo editor projects cannot exceed 100 MB.');
  }

  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch (error) {
    throw new Error('This is not a valid Toolora Photo Editor project.', { cause: error });
  }

  if (!isRecord(value) || value.format !== PHOTO_EDITOR_PROJECT_FORMAT || value.version !== PHOTO_EDITOR_PROJECT_VERSION) {
    throw new Error('This project is not a supported Toolora Photo Editor project.');
  }

  if (!Number.isInteger(value.width) || !Number.isInteger(value.height)) {
    throw new Error('Project canvas dimensions must be whole pixels.');
  }
  const dimensionCheck = validatePhotoEditorDimensions(Number(value.width), Number(value.height));
  if (!dimensionCheck.valid) throw new Error(dimensionCheck.error);

  if (
    typeof value.backgroundColor !== 'string'
    || (!/^#[\da-f]{3,8}$/i.test(value.backgroundColor) && value.backgroundColor !== 'transparent')
  ) {
    throw new Error('Project background color is invalid.');
  }

  if (!isRecord(value.scene) || !Array.isArray(value.scene.objects)) {
    throw new Error('Project layers are missing or invalid.');
  }
  rejectRemoteReferences(value.scene);
  const objects = value.scene.objects;
  if (objects.length > MAX_PHOTO_EDITOR_OBJECTS) {
    throw new Error(`Projects may contain up to ${MAX_PHOTO_EDITOR_OBJECTS} layers.`);
  }

  const allowedTypes = new Set(['Image', 'IText', 'Textbox', 'Rect', 'Circle', 'Line', 'Path']);
  let embeddedImageBytes = 0;
  for (const object of objects) {
    if (!isRecord(object) || typeof object.type !== 'string' || !allowedTypes.has(object.type)) {
      throw new Error('Project contains an unsupported layer type.');
    }
    if (object.type !== 'Image') continue;
    if (typeof object.src !== 'string' || !/^data:image\/(?:png|jpeg|webp|avif|gif|bmp);base64,/i.test(object.src)) {
      throw new Error('Photo projects may only contain embedded local image layers.');
    }
    embeddedImageBytes += object.src.length;
    if (embeddedImageBytes > MAX_PHOTO_EDITOR_PROJECT_BYTES) {
      throw new Error('Embedded images exceed the 100 MB project limit.');
    }
  }

  return {
    format: PHOTO_EDITOR_PROJECT_FORMAT,
    version: PHOTO_EDITOR_PROJECT_VERSION,
    width: Number(value.width),
    height: Number(value.height),
    backgroundColor: value.backgroundColor,
    scene: value.scene,
  };
}

export function serializePhotoEditorProject(canvas: Canvas, backgroundColor: string): string {
  const project = {
    format: PHOTO_EDITOR_PROJECT_FORMAT,
    version: PHOTO_EDITOR_PROJECT_VERSION,
    width: canvas.width,
    height: canvas.height,
    backgroundColor,
    scene: canvas.toJSON(),
  };
  const serialized = JSON.stringify(project);
  if (new Blob([serialized]).size > MAX_PHOTO_EDITOR_PROJECT_BYTES) {
    throw new Error('This project exceeds the 100 MB local project file limit.');
  }
  return serialized;
}

export async function exportPhotoEditorCanvas(
  canvas: Canvas,
  mimeType: SupportedExportMime,
  quality = 0.92,
): Promise<PhotoEditorExportResult> {
  const { width, height } = canvas;
  const dimensionCheck = validatePhotoEditorDimensions(width, height);
  if (!dimensionCheck.valid) throw new Error(dimensionCheck.error);

  const rendered = canvas.toCanvasElement();
  let flattened: HTMLCanvasElement | null = null;
  try {
    let exportCanvas = rendered;
    if (mimeType === 'image/jpeg') {
      flattened = document.createElement('canvas');
      flattened.width = rendered.width;
      flattened.height = rendered.height;
      const context = flattened.getContext('2d');
      if (!context) throw new Error('Could not prepare the JPEG background.');
      const background = typeof canvas.backgroundColor === 'string' && canvas.backgroundColor !== 'transparent'
        ? canvas.backgroundColor
        : '#ffffff';
      context.fillStyle = background;
      context.fillRect(0, 0, flattened.width, flattened.height);
      context.drawImage(rendered, 0, 0);
      exportCanvas = flattened;
    }
    const blob = await canvasToBlob(exportCanvas, mimeType, quality);
    const actualMime = blob.type || mimeType;
    const extension = actualMime === 'image/jpeg' ? '.jpg' : actualMime.replace('image/', '.');
    return { blob, width, height, mimeType: actualMime, extension };
  } finally {
    releaseCanvas(rendered);
    releaseCanvas(flattened);
  }
}
