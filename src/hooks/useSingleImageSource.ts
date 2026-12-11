import { useEffect, useState } from 'react';
import { loadImageSource } from '../services/image/imageLoader';
import { sanitizeSvgText } from '../services/image/imageValidation';
import type { ValidatedFileItem } from '../types/engine';

interface LoadedImageState {
  fileId: string;
  previewUrl: string | null;
  width: number;
  height: number;
  isSvg: boolean;
  error: string | null;
}

export interface SingleImageSourceResult {
  previewUrl: string | null;
  width: number;
  height: number;
  isSvg: boolean;
  loading: boolean;
  error: string | null;
}

/**
 * Safely decodes a single validated image file for preview & dimension inspection.
 * Sanitizes SVGs before creating preview object URLs and revokes every URL cleanly
 * on file change or unmount so repeated image sessions never leak memory.
 */
export function useSingleImageSource(file: ValidatedFileItem | undefined): SingleImageSourceResult {
  const [loaded, setLoaded] = useState<LoadedImageState | null>(null);

  useEffect(() => {
    if (!file) return;

    let cancelled = false;
    let createdUrl: string | null = null;
    const currentId = file.id;

    const load = async () => {
      try {
        const source = await loadImageSource(file.file);
        const { width, height } = source;
        source.dispose();

        if (cancelled) return;

        const isSvg =
          file.mimeType.toLowerCase() === 'image/svg+xml' ||
          file.name.toLowerCase().endsWith('.svg');

        let previewBlob: Blob = file.file;
        if (isSvg) {
          const rawSvg = await file.file.text();
          const safeSvg = sanitizeSvgText(rawSvg);
          previewBlob = new Blob([safeSvg], { type: 'image/svg+xml' });
        }

        if (cancelled) return;

        createdUrl = URL.createObjectURL(previewBlob);
        setLoaded({
          fileId: currentId,
          previewUrl: createdUrl,
          width,
          height,
          isSvg,
          error: null,
        });
      } catch (err) {
        if (!cancelled) {
          setLoaded({
            fileId: currentId,
            previewUrl: null,
            width: 0,
            height: 0,
            isSvg: false,
            error:
              err instanceof Error
                ? err.message
                : 'Unable to decode this image file in the browser.',
          });
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [file]);

  if (!file) {
    return {
      previewUrl: null,
      width: 0,
      height: 0,
      isSvg: false,
      loading: false,
      error: null,
    };
  }

  if (!loaded || loaded.fileId !== file.id) {
    return {
      previewUrl: null,
      width: 0,
      height: 0,
      isSvg: false,
      loading: true,
      error: null,
    };
  }

  return {
    previewUrl: loaded.previewUrl,
    width: loaded.width,
    height: loaded.height,
    isSvg: loaded.isSvg,
    loading: false,
    error: loaded.error,
  };
}
