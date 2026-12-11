export type ProcessingStatus =
  | 'idle'
  | 'files-selected'
  | 'validating'
  | 'ready'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface FileValidationRule {
  /** Allowed MIME types (e.g. ['application/pdf', 'image/png']). */
  allowedMimeTypes?: string[];
  /** Allowed file extensions with leading dot (e.g. ['.pdf', '.png']). */
  allowedExtensions?: string[];
  /** Maximum size in bytes for a single file. */
  maxFileSizeBytes?: number;
  /** Maximum combined size in bytes across all selected files. */
  maxTotalSizeBytes?: number;
  /** Minimum number of files required before processing can start. */
  minFiles?: number;
  /** Maximum number of files allowed simultaneously. */
  maxFiles?: number;
  /** Whether 0-byte empty files are permitted (default: false). */
  allowEmptyFiles?: boolean;
  /** Whether to verify binary magic-byte signatures when supported (default: true). */
  verifySignature?: boolean;
  /** Whether duplicate files (same name, size, and lastModified) are allowed (default: false). */
  allowDuplicates?: boolean;
}

export interface ValidatedFileItem {
  id: string;
  file: File;
  name: string;
  size: number;
  formattedSize: string;
  mimeType: string;
  extension: string;
  detectedFormat: string | null;
  addedAt: number;
}

export type FileValidationErrorCode =
  | 'EMPTY_FILE'
  | 'FILE_TOO_LARGE'
  | 'TOTAL_SIZE_EXCEEDED'
  | 'TOO_MANY_FILES'
  | 'UNSUPPORTED_EXTENSION'
  | 'UNSUPPORTED_MIME'
  | 'SIGNATURE_MISMATCH'
  | 'DUPLICATE_FILE'
  | 'READ_ERROR';

export interface FileValidationError {
  code: FileValidationErrorCode;
  fileName?: string;
  message: string;
  detail?: string;
}

export interface FileValidationResult {
  valid: boolean;
  accepted: ValidatedFileItem[];
  errors: FileValidationError[];
  warnings: string[];
}

export type ToolOutputKind = 'file' | 'text' | 'image' | 'json';

export interface ToolOutputItem {
  id: string;
  label: string;
  fileName?: string;
  mimeType: string;
  kind: ToolOutputKind;
  blob?: Blob;
  textContent?: string;
  sizeBytes: number;
  objectUrl?: string;
  metadata?: Record<string, string | number>;
}

export interface ProcessingProgress {
  /** Genuine percentage (0–100) when measurable, or null when indeterminate. */
  percent: number | null;
  /** Human-readable description of the active processing step. */
  message: string;
  currentStep?: number;
  totalSteps?: number;
}

export interface ProcessingError {
  message: string;
  detail?: string;
  recoverable?: boolean;
}

export interface ProcessingContext<TConfig = Record<string, unknown>> {
  files: ValidatedFileItem[];
  config: TConfig;
  signal: AbortSignal;
  reportProgress: (progress: ProcessingProgress) => void;
}

export type ToolProcessor<TConfig = Record<string, unknown>> = (
  context: ProcessingContext<TConfig>,
) => Promise<ToolOutputItem[]>;

export type ToolInputMode = 'single-file' | 'multiple-files' | 'text' | 'form' | 'none';
export type ToolOutputMode = 'file' | 'multiple-files' | 'text' | 'preview' | 'mixed';

export interface ToolEngineSpec<TConfig = Record<string, unknown>> {
  inputMode: ToolInputMode;
  outputMode: ToolOutputMode;
  validation?: FileValidationRule;
  supportsZipDownload?: boolean;
  supportsCancel?: boolean;
  usesWorker?: boolean;
  defaultConfig?: TConfig;
  /** Optional disclosure when a tool has external or browser-specific dependencies. */
  externalProcessingDisclosure?: string;
  processor?: ToolProcessor<TConfig>;
}

export interface DetectedFileSignature {
  format: string;
  mimeTypes: string[];
  extensions: string[];
}

export type WorkerInboundMessage<TPayload = unknown> =
  | { type: 'run'; taskId: string; payload: TPayload }
  | { type: 'cancel'; taskId: string };

export type WorkerOutboundMessage<TResult = unknown> =
  | { type: 'progress'; taskId: string; progress: ProcessingProgress }
  | { type: 'result'; taskId: string; result: TResult }
  | { type: 'error'; taskId: string; message: string; detail?: string }
  | { type: 'cancelled'; taskId: string };
