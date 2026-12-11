import type { FileValidationRule } from '../../types/engine';

const MB = 1024 * 1024;

export const SINGLE_PDF_VALIDATION: FileValidationRule = {
  allowedExtensions: ['.pdf'],
  allowedMimeTypes: ['application/pdf'],
  minFiles: 1,
  maxFiles: 1,
  maxFileSizeBytes: 50 * MB,
  verifySignature: true,
};

export const MULTI_PDF_VALIDATION: FileValidationRule = {
  allowedExtensions: ['.pdf'],
  allowedMimeTypes: ['application/pdf'],
  minFiles: 2,
  maxFiles: 30,
  maxFileSizeBytes: 50 * MB,
  maxTotalSizeBytes: 150 * MB,
  verifySignature: true,
};

export const SIGNATURE_IMAGE_VALIDATION: FileValidationRule = {
  allowedExtensions: ['.png', '.jpg', '.jpeg'],
  allowedMimeTypes: ['image/png', 'image/jpeg'],
  minFiles: 1,
  maxFiles: 1,
  maxFileSizeBytes: 5 * MB,
  verifySignature: true,
};
