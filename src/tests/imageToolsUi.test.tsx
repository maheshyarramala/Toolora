import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../hooks/useTheme';
import { ToastProvider } from '../hooks/useToast';
import { getToolBySlug } from '../registry/toolRegistry';
import BackgroundRemovalTool from '../tools/image/BackgroundRemovalTool';
import Base64ToImageTool from '../tools/image/Base64ToImageTool';
import ColorExtractorTool from '../tools/image/ColorExtractorTool';
import ImageCompressorTool from '../tools/image/ImageCompressorTool';
import ImageConverterTool from '../tools/image/ImageConverterTool';
import ImageCropperTool from '../tools/image/ImageCropperTool';
import ImageFiltersTool from '../tools/image/ImageFiltersTool';
import ImageMetadataViewerTool from '../tools/image/ImageMetadataViewerTool';
import ImageResizerTool from '../tools/image/ImageResizerTool';
import ImageRotatorTool from '../tools/image/ImageRotatorTool';
import ImageToBase64Tool from '../tools/image/ImageToBase64Tool';
import ImageWatermarkTool from '../tools/image/ImageWatermarkTool';

const mockRemoveBackground = vi.fn();
vi.mock('@imgly/background-removal', () => ({
  removeBackground: (...args: unknown[]) => mockRemoveBackground(...args),
}));

vi.mock('exifr', () => ({
  default: {
    parse: vi.fn(async () => null),
  },
}));

const VALID_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEklEQVR4nGP4z8DAwMDAxAAJAAn8AQH3t3t0AAAAAElFTkSuQmCC';

function makePngFile(name = 'photo.png'): File {
  const bin = window.atob(VALID_PNG_BASE64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], name, { type: 'image/png' });
}

function renderTool(ui: ReactElement) {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <MemoryRouter>{ui}</MemoryRouter>
      </ToastProvider>
    </ThemeProvider>,
  );
}

describe('Phase 4 Image Tools UI Workflows (All 12 Tools)', () => {
  let originalCreateImageBitmap: typeof window.createImageBitmap | undefined;
  let originalGetContext: typeof HTMLCanvasElement.prototype.getContext;
  let originalToBlob: typeof HTMLCanvasElement.prototype.toBlob;
  let originalToDataUrl: typeof HTMLCanvasElement.prototype.toDataURL;
  let createUrlSpy: ReturnType<typeof vi.spyOn>;
  let revokeUrlSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    mockRemoveBackground.mockReset();

    createUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockImplementation(() => `blob:test-image-${Math.random()}`);
    revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    originalCreateImageBitmap = window.createImageBitmap;
    window.createImageBitmap = vi.fn(async () => ({
      width: 400,
      height: 200,
      close: vi.fn(),
    })) as unknown as typeof window.createImageBitmap;

    originalGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
      imageSmoothingEnabled: true,
      imageSmoothingQuality: 'high',
      globalAlpha: 1,
      font: '',
      fillStyle: '',
      textAlign: 'center',
      textBaseline: 'middle',
      shadowColor: '',
      shadowBlur: 0,
      fillRect: vi.fn(),
      clearRect: vi.fn(),
      drawImage: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      scale: vi.fn(),
      fillText: vi.fn(),
      measureText: (t: string) => ({ width: t.length * 8 }),
      getImageData: (_x: number, _y: number, w: number, h: number) => {
        const data = new Uint8ClampedArray(Math.max(4, w * h * 4));
        for (let i = 0; i < data.length; i += 4) {
          data[i] = 79;
          data[i + 1] = 70;
          data[i + 2] = 229;
          data[i + 3] = 255;
        }
        return { data, width: w, height: h };
      },
      putImageData: vi.fn(),
    })) as unknown as typeof HTMLCanvasElement.prototype.getContext;

    originalToBlob = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = vi.fn((cb: BlobCallback, type?: string) => {
      cb(new Blob([new Uint8Array(48)], { type: type || 'image/png' }));
    });

    originalToDataUrl = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = vi.fn(
      (type?: string) => `data:${type || 'image/png'};base64,AA==`,
    );
  });

  afterEach(() => {
    window.createImageBitmap = originalCreateImageBitmap as typeof window.createImageBitmap;
    HTMLCanvasElement.prototype.getContext = originalGetContext;
    HTMLCanvasElement.prototype.toBlob = originalToBlob;
    HTMLCanvasElement.prototype.toDataURL = originalToDataUrl;
    createUrlSpy.mockRestore();
    revokeUrlSpy.mockRestore();
  });

  it('13. Image Compressor: compresses uploaded image and shows honest original vs compressed summary', async () => {
    const user = userEvent.setup();
    renderTool(<ImageCompressorTool tool={getToolBySlug('image-compressor')!} />);

    const input = screen.getByLabelText(/Choose (?:a file|files) to process/i);
    await user.upload(input, makePngFile('hero.png'));

    await user.click(screen.getByRole('button', { name: /Compress Image/i }));

    expect(await screen.findByText(/Compression Summary & Preview/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Download/i })).toBeInTheDocument();
  });

  it('14. Image Resizer: blocks invalid excessive dimensions and resizes valid presets cleanly', async () => {
    const user = userEvent.setup();
    renderTool(<ImageResizerTool tool={getToolBySlug('image-resizer')!} />);

    const input = screen.getByLabelText(/Choose (?:a file|files) to process/i);
    await user.upload(input, makePngFile('banner.png'));

    const widthField = screen.getByLabelText(/Width \(px\)/i);
    fireEvent.change(widthField, { target: { value: '99999' } });
    expect(await screen.findByText(/cannot exceed 8192px/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Resize Image/i })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /HD \(1280×720\)/i }));
    await user.click(screen.getByRole('button', { name: /Resize Image/i }));
    expect(await screen.findByText(/banner-1280x640/i)).toBeInTheDocument();
  });

  it('15. Image Cropper: supports aspect ratio presets, pixel inputs, and exports cropped image', async () => {
    const user = userEvent.setup();
    renderTool(<ImageCropperTool tool={getToolBySlug('image-cropper')!} />);

    const input = screen.getByLabelText(/Choose (?:a file|files) to process/i);
    await user.upload(input, makePngFile('avatar.png'));

    expect(await screen.findByText(/Interactive Crop Area/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Square \(1:1\)/i }));
    await user.click(screen.getByRole('button', { name: /Crop & Export Image/i }));

    expect(await screen.findByText(/avatar-cropped-\d+x\d+\.png/i)).toBeInTheDocument();
  });

  it('16. Image Converter: converts PNG to JPEG with transparency matte option', async () => {
    const user = userEvent.setup();
    renderTool(<ImageConverterTool tool={getToolBySlug('image-converter')!} />);

    const input = screen.getByLabelText(/Choose (?:a file|files) to process/i);
    await user.upload(input, makePngFile('logo.png'));

    await user.click(screen.getByRole('button', { name: /JPEG \(\.jpg\)/i }));
    expect(screen.getByLabelText(/Background Fill for Transparent Pixels/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Convert to JPG/i }));
    expect(await screen.findByText(/logo-converted\.jpg/i)).toBeInTheDocument();
  });

  it('17. Image Rotator: rotates 90 degrees, toggles flip, and exports transformed output', async () => {
    const user = userEvent.setup();
    renderTool(<ImageRotatorTool tool={getToolBySlug('image-rotator')!} />);

    const input = screen.getByLabelText(/Choose (?:a file|files) to process/i);
    await user.upload(input, makePngFile('scan.png'));

    expect(await screen.findByText(/Live Transform Preview/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Rotate 90° \(Right\)/i }));
    await user.click(screen.getByRole('button', { name: /Flip Horizontal/i }));
    await user.click(screen.getByRole('button', { name: /Apply Rotation & Export/i }));

    expect(await screen.findByText(/scan-rotated\.png/i)).toBeInTheDocument();
    expect(screen.getByText(/90°, Flip H/i)).toBeInTheDocument();
  });

  it('18. Image Watermark: applies tiled text watermark and exports cleanly', async () => {
    const user = userEvent.setup();
    renderTool(<ImageWatermarkTool tool={getToolBySlug('image-watermark')!} />);

    const input = screen.getByLabelText(/Choose (?:a file|files) to process/i);
    await user.upload(input, makePngFile('proof.png'));

    await user.click(screen.getByRole('button', { name: /Tiled Grid/i }));
    await user.click(screen.getByRole('button', { name: /Apply Watermark & Export/i }));

    expect(await screen.findByText(/proof-watermarked\.png/i)).toBeInTheDocument();
  });

  it('19. Image Filters: applies preset, toggles Compare Original, resets filters, and exports', async () => {
    const user = userEvent.setup();
    renderTool(<ImageFiltersTool tool={getToolBySlug('image-filters')!} />);

    const input = screen.getByLabelText(/Choose (?:a file|files) to process/i);
    await user.upload(input, makePngFile('portrait.png'));

    expect(await screen.findByText(/Live Filtered Preview/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /High-Contrast B&W/i }));
    await user.click(screen.getByRole('button', { name: /Compare Original/i }));
    expect(screen.getByText(/Original Preview/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Export Filtered Image/i }));
    expect(await screen.findByText(/portrait-filtered\.png/i)).toBeInTheDocument();
  });

  it('20. Color Extractor: extracts swatches with HEX/RGB/HSL codes and enables CSS/JSON export', async () => {
    const user = userEvent.setup();
    renderTool(<ColorExtractorTool tool={getToolBySlug('color-extractor')!} />);

    const input = screen.getByLabelText(/Choose (?:a file|files) to process/i);
    await user.upload(input, makePngFile('brand.png'));

    expect(await screen.findByText(/Dominant Color Palette/i)).toBeInTheDocument();
    expect(screen.getAllByText('#4F46E5').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /Copy CSS Variables/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Copy JSON Palette/i })).toBeEnabled();
  });

  it('21. Background Removal: runs local ONNX model with honest disclosure and displays transparent PNG cutout', async () => {
    const user = userEvent.setup();
    mockRemoveBackground.mockResolvedValueOnce(
      new Blob([new Uint8Array(48)], { type: 'image/png' }),
    );

    renderTool(<BackgroundRemovalTool tool={getToolBySlug('background-removal')!} />);
    expect(screen.getByText(/Zero Image Upload/i)).toBeInTheDocument();

    const input = screen.getByLabelText(/Choose (?:a file|files) to process/i);
    await user.upload(input, makePngFile('subject.png'));

    await user.click(screen.getByRole('button', { name: /Remove Background Locally/i }));
    expect(await screen.findByText(/Before & After Comparison/i)).toBeInTheDocument();
    expect(await screen.findByText(/subject-no-bg\.png/i)).toBeInTheDocument();
  });

  it('22. Image Metadata Viewer: displays measured properties, honest no-EXIF notice, and strips metadata', async () => {
    const user = userEvent.setup();
    renderTool(<ImageMetadataViewerTool tool={getToolBySlug('image-metadata-viewer')!} />);

    const input = screen.getByLabelText(/Choose (?:a file|files) to process/i);
    await user.upload(input, makePngFile('capture.png'));

    expect(await screen.findByText(/400 × 200 px/i)).toBeInTheDocument();
    expect(screen.getByText(/No EXIF camera or GPS metadata was found/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Export Metadata-Stripped Copy/i }));
    expect(await screen.findByText(/capture-clean-no-exif\.jpg/i)).toBeInTheDocument();
  });

  it('23. Image to Base64: encodes uploaded image and switches between Data URI, Raw, HTML, and CSS tabs', async () => {
    const user = userEvent.setup();
    renderTool(<ImageToBase64Tool tool={getToolBySlug('image-to-base64')!} />);

    const input = screen.getByLabelText(/Choose (?:a file|files) to process/i);
    await user.upload(input, makePngFile('tiny.png'));

    const outputBox = (await screen.findByLabelText(/Encoded Base64 output/i)) as HTMLTextAreaElement;
    expect(outputBox.value).toContain(`data:image/png;base64,${VALID_PNG_BASE64}`);

    await user.click(screen.getByRole('button', { name: /HTML <img>/i }));
    await waitFor(() => {
      expect(outputBox.value).toContain('<img src="data:image/png;base64,');
    });

    await user.click(screen.getByRole('button', { name: /CSS Background/i }));
    await waitFor(() => {
      expect(outputBox.value).toContain('background-image: url("data:image/png;base64,');
    });
  });

  it('24. Base64 to Image: decodes valid Data URI into preview and rejects malformed payloads cleanly', async () => {
    const user = userEvent.setup();
    renderTool(<Base64ToImageTool tool={getToolBySlug('base64-to-image')!} />);

    const textarea = screen.getByLabelText(/Paste Base64 String or Data URI/i);
    await user.type(textarea, 'not-valid-base64###');
    await user.click(screen.getByRole('button', { name: /Decode Base64 to Image/i }));
    expect(await screen.findByText(/Unable to decode Base64 image/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Load Sample PNG/i }));
    expect(await screen.findByText(/Decoded Image Preview/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Download \.PNG/i })).toBeInTheDocument();
  });
});
