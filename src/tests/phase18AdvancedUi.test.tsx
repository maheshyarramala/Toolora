import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ThemeProvider } from '../hooks/useTheme';
import { ToastProvider } from '../hooks/useToast';
import { getToolBySlug } from '../registry/toolRegistry';
import JsonFormatterTool from '../tools/developer/JsonFormatterTool';
import HtmlFormatterTool from '../tools/developer/HtmlFormatterTool';
import FileSignatureInspectorTool from '../tools/security/FileSignatureInspectorTool';
import ProfitLossStatementTool from '../tools/business/ProfitLossStatementTool';
import LoanEmiCalculatorTool from '../tools/calculators/LoanEmiCalculatorTool';
import GstCalculatorTool from '../tools/calculators/GstCalculatorTool';
import WordCounterTool from '../tools/text/WordCounterTool';
import CssButtonGeneratorTool from '../tools/design/CssButtonGeneratorTool';
import DocumentStudioTool from '../tools/productivity/DocumentStudioTool';

function wrap(ui: React.ReactElement, route = '/') {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      </ToastProvider>
    </ThemeProvider>,
  );
}

describe('Phase 18: Upgraded Tool UI & Security Contracts', () => {
  it('switches JsonFormatterTool across Schema, JSONPath, TypeScript, and Diff tabs', async () => {
    const user = userEvent.setup();
    const tool = getToolBySlug('json-formatter')!;
    wrap(<JsonFormatterTool tool={tool} />, '/tools/json-formatter');

    await user.click(screen.getByRole('tab', { name: /JSON → TypeScript/i }));
    await user.click(screen.getByRole('button', { name: /Generate TypeScript Interfaces/i }));
    expect(screen.getByRole('button', { name: /Generate TypeScript Interfaces/i })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /JSONPath Query/i }));
    expect(screen.getByLabelText(/JSONPath Expression/i)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /JSON Schema/i }));
    expect(screen.getByRole('button', { name: /Validate Against Schema/i })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /JSON Diff/i }));
    expect(screen.getByRole('button', { name: /Compare JSON/i })).toBeInTheDocument();
  });

  it('renders HtmlFormatterTool sandboxed playground iframe strictly without allow-same-origin', async () => {
    const user = userEvent.setup();
    const tool = getToolBySlug('html-formatter')!;
    const { container } = wrap(<HtmlFormatterTool tool={tool} />, '/tools/html-formatter');

    await user.click(screen.getByRole('tab', { name: /Sandboxed Playground/i }));
    await user.click(screen.getByRole('button', { name: /Run in Sandbox/i }));

    const iframe = container.querySelector('iframe');
    expect(iframe).not.toBeNull();
    expect(iframe?.getAttribute('sandbox')).toBe('allow-scripts');
    expect(iframe?.getAttribute('sandbox')).not.toContain('allow-same-origin');
  });

  it('exposes PEM / X.509 Certificate tab inside FileSignatureInspectorTool', async () => {
    const user = userEvent.setup();
    const tool = getToolBySlug('file-signature-inspector')!;
    wrap(<FileSignatureInspectorTool tool={tool} />, '/tools/file-signature-inspector');

    await user.click(screen.getByRole('tab', { name: /PEM \/ X\.509 Certificate/i }));
    expect(screen.getByLabelText(/Paste PEM Certificate/i)).toBeInTheDocument();
  });

  it('switches ProfitLossStatementTool to Cash Flow Statement tab', async () => {
    const user = userEvent.setup();
    const tool = getToolBySlug('profit-loss-statement-generator')!;
    wrap(<ProfitLossStatementTool tool={tool} />, '/tools/profit-loss-statement-generator');

    await user.click(screen.getByRole('tab', { name: /Cash Flow Statement/i }));
    expect(screen.getByTestId('cashflow-closing-balance')).toBeInTheDocument();
    expect(screen.getByLabelText(/Opening Cash/i)).toBeInTheDocument();
  });

  it('shows LoanEmiCalculatorTool prepayment savings and yearly schedule toggle', async () => {
    const user = userEvent.setup();
    const tool = getToolBySlug('loan-emi-calculator')!;
    wrap(<LoanEmiCalculatorTool tool={tool} />, '/tools/loan-emi-calculator');

    const extraInput = screen.getByLabelText(/Extra Monthly Payment/i);
    await user.clear(extraInput);
    await user.type(extraInput, '2500');
    expect(screen.getByTestId('emi-prepay-saved')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^yearly$/i }));
    expect(screen.getByText(/Year 1/i)).toBeInTheDocument();
  });

  it('switches GstCalculatorTool to Multi-Item Slab Breakdown mode', async () => {
    const user = userEvent.setup();
    const tool = getToolBySlug('gst-calculator')!;
    wrap(<GstCalculatorTool tool={tool} />, '/tools/gst-calculator');

    await user.click(screen.getByRole('tab', { name: /Multi-Item Slab Breakdown/i }));
    expect(screen.getByTestId('gst-multi-grand-total')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add Item/i })).toBeInTheDocument();
  });

  it('renders WordCounterTool readability score and CssButtonGeneratorTool sanitized SVG preview', async () => {
    const user = userEvent.setup();
    const wcTool = getToolBySlug('word-counter')!;
    wrap(<WordCounterTool tool={wcTool} />, '/tools/word-counter');
    expect(screen.getByTestId('wc-flesch-score')).toBeInTheDocument();

    const btnTool = getToolBySlug('css-button-generator')!;
    wrap(<CssButtonGeneratorTool tool={btnTool} />, '/tools/css-button-generator');
    const svgInput = screen.getByLabelText(/SVG icon markup input/i);
    await user.clear(svgInput);
    await user.type(svgInput, '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><circle cx="12" cy="12" r="8"/></svg>');
    const previewImg = screen.getByAltText(/Sanitized SVG icon preview/i);
    expect(previewImg.getAttribute('src')).toMatch(/^data:image\/svg\+xml;charset=utf-8,/);
    expect(previewImg.getAttribute('src')).not.toContain('script');
  });

  it('exposes direct Download PDF button in DocumentStudioTool', async () => {
    const user = userEvent.setup();
    const tool = getToolBySlug('document-studio')!;
    wrap(<DocumentStudioTool tool={tool} />, '/tools/document-studio');

    await user.selectOptions(screen.getByLabelText('Document template'), 'report');
    expect(screen.getByRole('button', { name: /Download PDF/i })).toBeEnabled();
    expect(screen.getByText(/Readability:/i)).toBeInTheDocument();
  });
});
