import { applyPixelFiltersToBuffer } from '../services/image/imageFilters';
import type { ImageFilterConfig } from '../services/image/imageFilters';

interface PhotoEditorFilterWorkerScope {
  postMessage: (message: { bitmap?: ImageBitmap; error?: string }, transfer?: Transferable[]) => void;
}

const workerScope = self as unknown as PhotoEditorFilterWorkerScope;

self.addEventListener('message', async (event: MessageEvent<{
  bitmap: ImageBitmap;
  config: ImageFilterConfig;
}>) => {
  const { bitmap, config } = event.data;
  let canvas: OffscreenCanvas | null = null;
  try {
    canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not create an offscreen image context.');
    context.drawImage(bitmap, 0, 0);
    const imageData = context.getImageData(0, 0, bitmap.width, bitmap.height);
    imageData.data.set(applyPixelFiltersToBuffer(imageData.data, bitmap.width, bitmap.height, config));
    context.putImageData(imageData, 0, 0);
    const filtered = await createImageBitmap(canvas);
    workerScope.postMessage({ bitmap: filtered }, [filtered]);
  } catch (error) {
    workerScope.postMessage({
      error: error instanceof Error ? error.message : 'Could not apply image filters in the worker.',
    });
  } finally {
    bitmap.close();
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
});
