import { useEffect, useState } from 'react';
import { readFileAsArrayBuffer } from '../services/fileService';
import { getPdfPageCount, inspectPdfMetadata, type PdfMetadataInfo } from '../services/pdf/pdfManipulationService';
import type { ValidatedFileItem } from '../types/engine';

interface LoadedPdfState {
  fileId: string;
  bytes: Uint8Array | null;
  pageCount: number;
  metadata: PdfMetadataInfo | null;
  error: string | null;
}

export interface SinglePdfSourceResult {
  bytes: Uint8Array | null;
  pageCount: number;
  metadata: PdfMetadataInfo | null;
  loading: boolean;
  error: string | null;
}

/**
 * Loads raw bytes and page count (or full metadata) for a single validated PDF file item.
 * Keeps state tied to `file.id` so switching or clearing files never flickers stale bytes.
 */
export function useSinglePdfSource(
  file: ValidatedFileItem | undefined,
  options: { includeMetadata?: boolean } = {},
): SinglePdfSourceResult {
  const { includeMetadata = false } = options;
  const [loaded, setLoaded] = useState<LoadedPdfState | null>(null);

  useEffect(() => {
    if (!file) return;

    let cancelled = false;
    const currentId = file.id;

    const load = async () => {
      try {
        const buffer = await readFileAsArrayBuffer(file.file);
        const bytes = new Uint8Array(buffer);
        if (cancelled) return;

        if (includeMetadata) {
          const metadata = await inspectPdfMetadata(bytes);
          if (!cancelled) {
            setLoaded({
              fileId: currentId,
              bytes,
              pageCount: metadata.pageCount,
              metadata,
              error: null,
            });
          }
        } else {
          const pageCount = await getPdfPageCount(bytes);
          if (!cancelled) {
            setLoaded({
              fileId: currentId,
              bytes,
              pageCount,
              metadata: null,
              error: null,
            });
          }
        }
      } catch (err) {
        if (!cancelled) {
          setLoaded({
            fileId: currentId,
            bytes: null,
            pageCount: 0,
            metadata: null,
            error:
              err instanceof Error
                ? err.message
                : 'Unable to read this PDF document. It may be corrupted or encrypted.',
          });
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [file, includeMetadata]);

  if (!file) {
    return { bytes: null, pageCount: 0, metadata: null, loading: false, error: null };
  }

  if (!loaded || loaded.fileId !== file.id) {
    return { bytes: null, pageCount: 0, metadata: null, loading: true, error: null };
  }

  return {
    bytes: loaded.bytes,
    pageCount: loaded.pageCount,
    metadata: loaded.metadata,
    loading: false,
    error: loaded.error,
  };
}
