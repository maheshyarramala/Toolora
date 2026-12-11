import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MAX_PHOTO_EDITOR_OBJECTS,
  PHOTO_CANVAS_PRESETS,
  PHOTO_EDITOR_PROJECT_FORMAT,
  PHOTO_EDITOR_PROJECT_VERSION,
  applyPhotoEditorFiltersInWorker,
  parsePhotoEditorProject,
  validatePhotoEditorDimensions,
} from '../services/image/photoEditorService';
import { DEFAULT_IMAGE_FILTERS } from '../services/image/imageFilters';

afterEach(() => {
  vi.unstubAllGlobals();
});

function project(overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
    format: PHOTO_EDITOR_PROJECT_FORMAT,
    version: PHOTO_EDITOR_PROJECT_VERSION,
    width: 1080,
    height: 1080,
    backgroundColor: 'transparent',
    scene: {
      objects: [
        {
          type: 'Image',
          src: 'data:image/png;base64,aGVsbG8=',
        },
        { type: 'IText', text: 'Local project' },
      ],
    },
    ...overrides,
  });
}

describe('Photo Editor Studio services', () => {
  it('provides social canvas presets and validates safe custom pixel dimensions', () => {
    expect(PHOTO_CANVAS_PRESETS.find((preset) => preset.id === 'story'))
      .toMatchObject({ width: 1080, height: 1920 });
    expect(validatePhotoEditorDimensions(1920, 1080).valid).toBe(true);
    expect(validatePhotoEditorDimensions(8193, 1080).valid).toBe(false);
    expect(validatePhotoEditorDimensions(7500, 7500).valid).toBe(false);
  });

  it('accepts a versioned project with embedded images and rejects remote or unsupported layers', () => {
    const parsed = parsePhotoEditorProject(project());
    expect(parsed.width).toBe(1080);
    expect(parsed.scene.objects).toHaveLength(2);

    expect(() => parsePhotoEditorProject(project({
      scene: { objects: [{ type: 'Image', src: 'https://example.com/image.png' }] },
    }))).toThrow(/embedded local/i);
    expect(() => parsePhotoEditorProject(project({
      scene: { objects: [{ type: 'Group', objects: [] }] },
    }))).toThrow(/unsupported layer type/i);
    expect(() => parsePhotoEditorProject(project({
      scene: { objects: [{ type: 'Rect', fill: { type: 'pattern', source: 'https://example.com/picture.png' } }] },
    }))).toThrow(/embedded local assets/i);
    expect(() => parsePhotoEditorProject(project({
      scene: { objects: Array.from({ length: MAX_PHOTO_EDITOR_OBJECTS + 1 }, () => ({ type: 'Rect' })) },
    }))).toThrow(/up to 500 layers/i);
  });

  it('runs pixel adjustments in a transferable OffscreenCanvas worker and terminates it', async () => {
    const inputBitmap = { close: vi.fn() } as unknown as ImageBitmap;
    const outputBitmap = { close: vi.fn() } as unknown as ImageBitmap;
    let messageHandler: ((event: MessageEvent) => void) | undefined;
    const terminateSpy = vi.fn();
    const sent: { payload?: unknown; transfer?: Transferable[] } = {};
    class FakeWorker {
      addEventListener(type: string, listener: EventListenerOrEventListenerObject) {
        if (type === 'message') {
          messageHandler = listener as (event: MessageEvent) => void;
        }
      }

      removeEventListener() {}

      postMessage(payload: unknown, transfer?: Transferable[]) {
        sent.payload = payload;
        sent.transfer = transfer;
      }

      terminate() {
        terminateSpy();
      }
    }

    vi.stubGlobal('Worker', FakeWorker);
    vi.stubGlobal('OffscreenCanvas', class {});
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue(inputBitmap));

    const result = applyPhotoEditorFiltersInWorker(
      {} as CanvasImageSource,
      { ...DEFAULT_IMAGE_FILTERS, sharpen: 50 },
    );
    await Promise.resolve();
    messageHandler?.(new MessageEvent('message', { data: { bitmap: outputBitmap } }));

    await expect(result).resolves.toBe(outputBitmap);
    expect(sent.transfer).toEqual([inputBitmap]);
    expect((sent.payload as { config: typeof DEFAULT_IMAGE_FILTERS }).config.sharpen).toBe(50);
    expect(terminateSpy).toHaveBeenCalledOnce();
  });
});
