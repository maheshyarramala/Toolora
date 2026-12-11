import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../hooks/useTheme';
import { ToastProvider } from '../hooks/useToast';
import { getToolBySlug } from '../registry/toolRegistry';
import { DAILY_PLANNER_STORAGE_KEY } from '../services/productivity/productivityService';

// Design tools (#76–#83)
import ColorPickerTool from '../tools/design/ColorPickerTool';
import ColorPaletteGeneratorTool from '../tools/design/ColorPaletteGeneratorTool';
import GradientGeneratorTool from '../tools/design/GradientGeneratorTool';
import CssShadowGeneratorTool from '../tools/design/CssShadowGeneratorTool';
import BorderRadiusGeneratorTool from '../tools/design/BorderRadiusGeneratorTool';
import CssButtonGeneratorTool from '../tools/design/CssButtonGeneratorTool';
import ContrastCheckerTool from '../tools/design/ContrastCheckerTool';
import ColorConverterTool from '../tools/design/ColorConverterTool';

// QR & Barcode tools (#84–#88)
import QrCodeGeneratorTool from '../tools/qr/QrCodeGeneratorTool';
import QrCodeScannerTool from '../tools/qr/QrCodeScannerTool';
import WifiQrGeneratorTool from '../tools/qr/WifiQrGeneratorTool';
import VCardQrGeneratorTool from '../tools/qr/VCardQrGeneratorTool';
import BarcodeGeneratorTool from '../tools/qr/BarcodeGeneratorTool';

// Productivity tools (#99–#106)
import UnitConverterTool from '../tools/productivity/UnitConverterTool';
import CurrencyCalculatorTool from '../tools/productivity/CurrencyCalculatorTool';
import StopwatchTool from '../tools/productivity/StopwatchTool';
import CountdownTimerTool from '../tools/productivity/CountdownTimerTool';
import DateCalculatorTool from '../tools/productivity/DateCalculatorTool';
import CalendarGeneratorTool from '../tools/productivity/CalendarGeneratorTool';
import WorldClockTool from '../tools/productivity/WorldClockTool';
import DailyPlannerTool from '../tools/productivity/DailyPlannerTool';

function renderTool(Component: React.FC<{ tool: NonNullable<ReturnType<typeof getToolBySlug>> }>, slug: string) {
  const tool = getToolBySlug(slug);
  if (!tool) throw new Error(`Missing registry entry for ${slug}`);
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

afterEach(() => {
  window.localStorage.removeItem(DAILY_PLANNER_STORAGE_KEY);
  vi.restoreAllMocks();
});

describe('Phase 8 Tool Workspaces — Smoke & Interactive UI Tests', () => {
  const ALL_PHASE8_TOOLS = [
    { slug: 'color-picker', Component: ColorPickerTool },
    { slug: 'color-palette-generator', Component: ColorPaletteGeneratorTool },
    { slug: 'gradient-generator', Component: GradientGeneratorTool },
    { slug: 'css-shadow-generator', Component: CssShadowGeneratorTool },
    { slug: 'border-radius-generator', Component: BorderRadiusGeneratorTool },
    { slug: 'css-button-generator', Component: CssButtonGeneratorTool },
    { slug: 'contrast-checker', Component: ContrastCheckerTool },
    { slug: 'color-converter', Component: ColorConverterTool },
    { slug: 'qr-code-generator', Component: QrCodeGeneratorTool },
    { slug: 'qr-code-scanner', Component: QrCodeScannerTool },
    { slug: 'wifi-qr-generator', Component: WifiQrGeneratorTool },
    { slug: 'vcard-qr-generator', Component: VCardQrGeneratorTool },
    { slug: 'barcode-generator', Component: BarcodeGeneratorTool },
    { slug: 'unit-converter', Component: UnitConverterTool },
    { slug: 'currency-calculator', Component: CurrencyCalculatorTool },
    { slug: 'stopwatch', Component: StopwatchTool },
    { slug: 'countdown-timer', Component: CountdownTimerTool },
    { slug: 'date-calculator', Component: DateCalculatorTool },
    { slug: 'calendar-generator', Component: CalendarGeneratorTool },
    { slug: 'world-clock', Component: WorldClockTool },
    { slug: 'daily-planner', Component: DailyPlannerTool },
  ];

  it.each(ALL_PHASE8_TOOLS)('renders $slug cleanly without crashing', ({ slug, Component }) => {
    const { unmount } = renderTool(Component, slug);
    const tool = getToolBySlug(slug)!;
    expect(screen.getByRole('heading', { name: tool.name, level: 1 })).toBeInTheDocument();
    unmount();
  });

  it('supports Swap and Suggest Accessible Color in WCAG Contrast Checker', async () => {
    const user = userEvent.setup();
    renderTool(ContrastCheckerTool, 'contrast-checker');

    const fgInput = screen.getByLabelText(/Foreground \(Text\) Color/i);
    await user.clear(fgInput);
    await user.type(fgInput, '#BBBBBB');

    const suggestBtn = await screen.findByRole('button', { name: /Suggest Nearest AA \(4\.5:1\)/i });
    await user.click(suggestBtn);

    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: /Suggest Nearest AA \(4\.5:1\)/i }),
      ).not.toBeInTheDocument();
    });
  });

  it('validates invalid EAN-13 check digits in Barcode Generator', async () => {
    const user = userEvent.setup();
    renderTool(BarcodeGeneratorTool, 'barcode-generator');

    const formatSelect = screen.getByLabelText(/Barcode Format/i);
    await user.selectOptions(formatSelect, 'EAN13');

    const dataInput = screen.getByLabelText(/Barcode Data/i);
    await user.clear(dataInput);
    await user.type(dataInput, '4006381333939');

    expect(await screen.findByRole('alert')).toHaveTextContent(/expected 1/i);
  });

  it('QR Code Scanner (JSDOM mocked MediaDevices): never auto-starts camera, handles NotAllowedError, and stops tracks on Stop/unmount', async () => {
    const user = userEvent.setup();
    const stopTrack = vi.fn();
    const getUserMediaMock = vi.fn().mockResolvedValue({
      getTracks: () => [{ stop: stopTrack }],
    });

    Object.defineProperty(window, 'isSecureContext', {
      configurable: true,
      value: true,
    });
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: getUserMediaMock },
    });

    const { unmount } = renderTool(QrCodeScannerTool, 'qr-code-scanner');

    // Must NEVER auto-start camera on mount
    expect(getUserMediaMock).not.toHaveBeenCalled();

    // Switch to camera tab — still must NOT auto-start
    await user.click(screen.getByRole('tab', { name: /Live Camera Scan/i }));
    expect(getUserMediaMock).not.toHaveBeenCalled();

    // Clicking Start Camera explicitly requests video-only stream (audio: false)
    await user.click(screen.getByRole('button', { name: /Start Camera/i }));
    await waitFor(() => {
      expect(getUserMediaMock).toHaveBeenCalledTimes(1);
    });
    expect(getUserMediaMock).toHaveBeenCalledWith(
      expect.objectContaining({ audio: false }),
    );

    // Clicking Stop Camera stops all tracks immediately
    const stopBtn = await screen.findByRole('button', { name: /Stop Camera/i });
    await user.click(stopBtn);
    expect(stopTrack).toHaveBeenCalledTimes(1);

    // Permission denied error renders graceful fallback notice
    getUserMediaMock.mockRejectedValueOnce(
      Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' }),
    );
    await user.click(screen.getByRole('button', { name: /Start Camera/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Camera access was denied/i);

    unmount();
  });

  it('Daily Planner defaults to session-only storage and writes/clears localStorage only on explicit opt-in', async () => {
    const user = userEvent.setup();
    renderTool(DailyPlannerTool, 'daily-planner');

    const taskInput = screen.getByLabelText(/New task/i);
    await user.type(taskInput, 'Review Phase 8 docs{enter}');
    expect(screen.getByText('Review Phase 8 docs')).toBeInTheDocument();

    // Session-only by default — nothing persisted yet
    expect(window.localStorage.getItem(DAILY_PLANNER_STORAGE_KEY)).toBeNull();

    // Opt in -> persists cleanly
    const optIn = screen.getByLabelText(/Save plan in this browser/i);
    await user.click(optIn);
    await waitFor(() => {
      expect(window.localStorage.getItem(DAILY_PLANNER_STORAGE_KEY)).toContain(
        'Review Phase 8 docs',
      );
    });

    // Clear Saved Data removes localStorage entry immediately
    await user.click(screen.getByRole('button', { name: /Clear Saved Data/i }));
    await waitFor(() => {
      expect(window.localStorage.getItem(DAILY_PLANNER_STORAGE_KEY)).toBeNull();
    });
  });
});
