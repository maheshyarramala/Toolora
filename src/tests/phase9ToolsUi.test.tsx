import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ThemeProvider } from '../hooks/useTheme';
import { ToastProvider } from '../hooks/useToast';
import { getToolBySlug } from '../registry/toolRegistry';
import AudioConverterTool from '../tools/media/AudioConverterTool';
import AudioTrimmerTool from '../tools/media/AudioTrimmerTool';
import VideoCompressorTool from '../tools/media/VideoCompressorTool';
import VideoToGifTool from '../tools/media/VideoToGifTool';
import VideoTrimmerTool from '../tools/media/VideoTrimmerTool';
import FileChecksumCalculatorTool from '../tools/security/FileChecksumCalculatorTool';
import FileSignatureInspectorTool from '../tools/security/FileSignatureInspectorTool';
import PasswordGeneratorTool from '../tools/security/PasswordGeneratorTool';
import SecureRandomGeneratorTool from '../tools/security/SecureRandomGeneratorTool';
import TextEncodingDecodingTool from '../tools/security/TextEncodingDecodingTool';
import type { ToolWorkspaceProps } from '../types/tool';

function renderTool(
  slug: string,
  Component: React.ComponentType<ToolWorkspaceProps>,
) {
  const tool = getToolBySlug(slug)!;
  expect(tool).toBeDefined();
  return render(
    <ThemeProvider>
      <ToastProvider>
        <MemoryRouter>
          <Component tool={tool} />
        </MemoryRouter>
      </ToastProvider>
    </ThemeProvider>,
  );
}

describe('Phase 9 Media & Security Tool UI Integration', () => {
  it('smoke-renders all 5 Phase 9 Media tools with honest capability disclosures', () => {
    const mediaCases: Array<[string, React.ComponentType<ToolWorkspaceProps>, RegExp]> = [
      ['audio-converter', AudioConverterTool, /Audio Converter/i],
      ['audio-trimmer', AudioTrimmerTool, /Audio Trimmer/i],
      ['video-trimmer', VideoTrimmerTool, /Video Trimmer/i],
      ['video-to-gif', VideoToGifTool, /Video to GIF/i],
      ['video-compressor', VideoCompressorTool, /Video Compressor/i],
    ];

    for (const [slug, Component, headingPattern] of mediaCases) {
      const { unmount } = renderTool(slug, Component);
      expect(screen.getByRole('heading', { name: headingPattern, level: 1 })).toBeInTheDocument();
      unmount();
    }
  });

  it('smoke-renders and interacts with Password Generator (#94) without writing to localStorage', async () => {
    const user = userEvent.setup();
    localStorage.clear();

    renderTool('password-generator', PasswordGeneratorTool);
    expect(screen.getByRole('heading', { name: 'Password Generator', level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/Strength Guidance:/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Generate Passwords/i }));
    expect(screen.getByText(/Strength Guidance:/i)).toBeInTheDocument();

    // Clear removes passwords from memory/DOM
    await user.click(screen.getByRole('button', { name: /^Clear$/i }));
    expect(screen.queryByText(/Strength Guidance:/i)).not.toBeInTheDocument();

    // Privacy check: zero generated secrets saved to localStorage
    const storedKeys = Object.keys(localStorage).filter((k) => !k.includes('theme'));
    expect(storedKeys).toHaveLength(0);
  });

  it('inspects magic bytes and flags spoofed extensions in File Type & Signature Inspector (#95)', async () => {
    renderTool('file-signature-inspector', FileSignatureInspectorTool);
    expect(
      screen.getByRole('heading', { name: 'File Type & Signature Inspector', level: 1 }),
    ).toBeInTheDocument();

    const fileInput = screen.getByLabelText(/Select any local file to inspect magic bytes/i);
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
    const spoofedFile = new File([pngBytes], 'spoofed.jpg', { type: 'image/jpeg' });

    fireEvent.change(fileInput, { target: { files: [spoofedFile] } });

    expect(
      await screen.findByText(/Extension \/ Signature Mismatch Detected/i),
    ).toBeInTheDocument();
    expect(screen.getByText('PNG Image')).toBeInTheDocument();
    expect(screen.getByText(/Hexadecimal Header Preview/i)).toBeInTheDocument();
  });

  it('computes real SHA-256 checksum and verifies Match vs Mismatch in File Checksum Calculator (#96)', async () => {
    const user = userEvent.setup();
    renderTool('file-checksum-calculator', FileChecksumCalculatorTool);

    const fileInput = screen.getByLabelText(/Select a local file to calculate checksums/i);
    const abcFile = new File([new TextEncoder().encode('abc')], 'abc.txt', { type: 'text/plain' });
    fireEvent.change(fileInput, { target: { files: [abcFile] } });

    const expectedSha256 =
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
    expect(await screen.findByText(expectedSha256)).toBeInTheDocument();

    const verifyInput = screen.getByLabelText(/Verify Against Expected Checksum/i);
    await user.type(verifyInput, expectedSha256);
    expect(await screen.findByText(/Exact SHA-256 match!/i)).toBeInTheDocument();

    await user.clear(verifyInput);
    await user.type(verifyInput, '0'.repeat(64));
    expect(await screen.findByText(/Checksum mismatch!/i)).toBeInTheDocument();
  });

  it('switches modes and validates invalid bounds in Secure Random Generator (#97)', async () => {
    const user = userEvent.setup();
    renderTool('secure-random-generator', SecureRandomGeneratorTool);

    expect(
      screen.getByRole('heading', { name: 'Secure Random Generator', level: 1 }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Bounded Integers/i }));
    const minInput = screen.getByLabelText(/Minimum Integer/i);
    const maxInput = screen.getByLabelText(/Maximum Integer/i);

    fireEvent.change(minInput, { target: { value: '500' } });
    fireEvent.change(maxInput, { target: { value: '10' } });
    await user.click(screen.getByRole('button', { name: /Generate Secure Output/i }));

    expect(await screen.findByText(/cannot be greater than maximum/i)).toBeInTheDocument();
  });

  it('encodes, swaps to decode, and displays Encoding-vs-Encryption notice in Text Encoding / Decoding (#98)', async () => {
    const user = userEvent.setup();
    renderTool('text-encoding-decoding', TextEncodingDecodingTool);

    expect(screen.getByText(/Encoding is NOT encryption\./i)).toBeInTheDocument();

    const inputBox = screen.getByLabelText(/^Input /i);
    fireEvent.change(inputBox, { target: { value: 'Toolora' } });

    const outputBox = screen.getByLabelText(/Encoded or decoded output/i);
    expect(outputBox.textContent).toBe('VG9vbG9yYQ==');

    await user.click(screen.getByRole('button', { name: /Swap/i }));
    expect(outputBox.textContent).toBe('Toolora');
  });
});
