import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ThemeProvider } from '../hooks/useTheme';
import { ToastProvider } from '../hooks/useToast';
import { getToolBySlug } from '../registry/toolRegistry';
import BusinessCardMakerTool from '../tools/business/BusinessCardMakerTool';
import ExpenseReportGeneratorTool from '../tools/business/ExpenseReportGeneratorTool';
import InvoiceGeneratorTool from '../tools/business/InvoiceGeneratorTool';
import PayslipGeneratorTool from '../tools/business/PayslipGeneratorTool';
import ProfitLossStatementTool from '../tools/business/ProfitLossStatementTool';
import PurchaseOrderGeneratorTool from '../tools/business/PurchaseOrderGeneratorTool';
import QuotationGeneratorTool from '../tools/business/QuotationGeneratorTool';
import ReceiptGeneratorTool from '../tools/business/ReceiptGeneratorTool';
import AgeCalculatorTool from '../tools/calculators/AgeCalculatorTool';
import CompoundInterestCalculatorTool from '../tools/calculators/CompoundInterestCalculatorTool';
import DateDifferenceCalculatorTool from '../tools/calculators/DateDifferenceCalculatorTool';
import DiscountCalculatorTool from '../tools/calculators/DiscountCalculatorTool';
import GstCalculatorTool from '../tools/calculators/GstCalculatorTool';
import LoanEmiCalculatorTool from '../tools/calculators/LoanEmiCalculatorTool';
import PercentageCalculatorTool from '../tools/calculators/PercentageCalculatorTool';
import ProfitLossCalculatorTool from '../tools/calculators/ProfitLossCalculatorTool';
import ProfitMarginCalculatorTool from '../tools/calculators/ProfitMarginCalculatorTool';
import SimpleInterestCalculatorTool from '../tools/calculators/SimpleInterestCalculatorTool';
import CaseConverterTool from '../tools/text/CaseConverterTool';
import CharacterCounterTool from '../tools/text/CharacterCounterTool';
import FindReplaceTool from '../tools/text/FindReplaceTool';
import LineCounterTool from '../tools/text/LineCounterTool';
import LoremIpsumGeneratorTool from '../tools/text/LoremIpsumGeneratorTool';
import RemoveDuplicateLinesTool from '../tools/text/RemoveDuplicateLinesTool';
import TextReverserTool from '../tools/text/TextReverserTool';
import TextSorterTool from '../tools/text/TextSorterTool';
import WhitespaceCleanerTool from '../tools/text/WhitespaceCleanerTool';
import WordCounterTool from '../tools/text/WordCounterTool';

function renderTool(slug: string, Component: React.ComponentType<{ tool: NonNullable<ReturnType<typeof getToolBySlug>> }>) {
  const tool = getToolBySlug(slug);
  if (!tool) {
    throw new Error(`Missing tool in registry: ${slug}`);
  }
  return render(
    <ThemeProvider>
      <ToastProvider>
        <MemoryRouter initialEntries={[`/tools/${slug}`]}>
          <Component tool={tool} />
        </MemoryRouter>
      </ToastProvider>
    </ThemeProvider>,
  );
}

describe('Phase 7 Interactive UI Tests — Business, Calculators & Text Tools', () => {
  it('smoke-renders all 28 Phase 7 tool components without throwing', () => {
    const entries: [string, React.ComponentType<{ tool: NonNullable<ReturnType<typeof getToolBySlug>> }>][] = [
      ['invoice-generator', InvoiceGeneratorTool],
      ['quotation-generator', QuotationGeneratorTool],
      ['receipt-generator', ReceiptGeneratorTool],
      ['purchase-order-generator', PurchaseOrderGeneratorTool],
      ['business-card-maker', BusinessCardMakerTool],
      ['payslip-generator', PayslipGeneratorTool],
      ['expense-report-generator', ExpenseReportGeneratorTool],
      ['profit-loss-statement-generator', ProfitLossStatementTool],
      ['percentage-calculator', PercentageCalculatorTool],
      ['discount-calculator', DiscountCalculatorTool],
      ['gst-calculator', GstCalculatorTool],
      ['profit-margin-calculator', ProfitMarginCalculatorTool],
      ['profit-loss-calculator', ProfitLossCalculatorTool],
      ['loan-emi-calculator', LoanEmiCalculatorTool],
      ['compound-interest-calculator', CompoundInterestCalculatorTool],
      ['simple-interest-calculator', SimpleInterestCalculatorTool],
      ['age-calculator', AgeCalculatorTool],
      ['date-difference-calculator', DateDifferenceCalculatorTool],
      ['word-counter', WordCounterTool],
      ['character-counter', CharacterCounterTool],
      ['case-converter', CaseConverterTool],
      ['remove-duplicate-lines', RemoveDuplicateLinesTool],
      ['text-sorter', TextSorterTool],
      ['find-replace', FindReplaceTool],
      ['whitespace-cleaner', WhitespaceCleanerTool],
      ['line-counter', LineCounterTool],
      ['lorem-ipsum-generator', LoremIpsumGeneratorTool],
      ['text-reverser', TextReverserTool],
    ];

    expect(entries).toHaveLength(28);

    for (const [slug, Comp] of entries) {
      const tool = getToolBySlug(slug)!;
      const { unmount } = renderTool(slug, Comp);
      expect(screen.getByRole('heading', { name: tool.name, level: 1 })).toBeInTheDocument();
      unmount();
    }
  });

  it('converts a Quotation into a live Invoice via the in-memory handoff route', async () => {
    const user = userEvent.setup();
    const quotationTool = getToolBySlug('quotation-generator')!;
    const invoiceTool = getToolBySlug('invoice-generator')!;

    render(
      <ThemeProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={['/tools/quotation-generator']}>
            <Routes>
              <Route
                path="/tools/quotation-generator"
                element={<QuotationGeneratorTool tool={quotationTool} />}
              />
              <Route
                path="/tools/invoice-generator"
                element={<InvoiceGeneratorTool tool={invoiceTool} />}
              />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </ThemeProvider>,
    );

    const convertBtn = screen.getByRole('button', { name: /Convert to Invoice/i });
    await user.click(convertBtn);

    expect(await screen.findByRole('heading', { name: 'Invoice Generator', level: 1 })).toBeInTheDocument();
    // Staged quotation document number converts QTN-* -> INV-*
    expect(screen.getByDisplayValue(/^INV-/i)).toBeInTheDocument();
  });

  it('shows non-statutory disclosure on Payslip Generator and non-audited disclosure on P&L Statement Generator', () => {
    const { unmount } = renderTool('payslip-generator', PayslipGeneratorTool);
    expect(screen.getAllByText(/not a verified statutory payroll record/i).length).toBeGreaterThan(0);
    unmount();

    renderTool('profit-loss-statement-generator', ProfitLossStatementTool);
    expect(screen.getAllByText(/not an audited financial statement/i).length).toBeGreaterThan(0);
  });

  it('switches GST Calculator between Exclusive and Inclusive modes cleanly', async () => {
    const user = userEvent.setup();
    renderTool('gst-calculator', GstCalculatorTool);

    const modeSelect = screen.getByLabelText(/Calculation Mode/i);
    await user.selectOptions(modeSelect, 'inclusive');
    expect(screen.getByText(/Base = Total/i)).toBeInTheDocument();
  });

  it('handles Loan EMI 0% interest rate interactively without producing NaN', async () => {
    const user = userEvent.setup();
    renderTool('loan-emi-calculator', LoanEmiCalculatorTool);

    const rateInput = screen.getByLabelText(/Annual Interest Rate/i);
    await user.clear(rateInput);
    await user.type(rateInput, '0');

    expect(screen.queryByText(/NaN/)).not.toBeInTheDocument();
    expect(screen.getAllByText(/Monthly EMI/i).length).toBeGreaterThan(0);
  });

  it('interactively previews and applies Find & Replace with live match count', async () => {
    const user = userEvent.setup();
    renderTool('find-replace', FindReplaceTool);

    const findInput = screen.getByLabelText(/^Find$/i);
    const replaceInput = screen.getByLabelText(/Replace With/i);
    const sourceBox = screen.getByLabelText(/Source Text/i);

    await user.clear(sourceBox);
    await user.type(sourceBox, 'alpha beta alpha');
    await user.clear(findInput);
    await user.type(findInput, 'alpha');
    await user.clear(replaceInput);
    await user.type(replaceInput, 'omega');

    expect(screen.getByTestId('fr-match-count')).toHaveTextContent('2 matches');

    await user.click(screen.getByRole('button', { name: /Apply Replace All/i }));
    expect(sourceBox).toHaveValue('omega beta omega');
  });

  it('converts text case interactively in Case Converter', async () => {
    const user = userEvent.setup();
    renderTool('case-converter', CaseConverterTool);

    const input = screen.getByLabelText(/Input Text/i);
    await user.clear(input);
    await user.type(input, 'hello toolora world');

    await user.click(screen.getByRole('button', { name: /snake_case/i }));
    const output = screen.getByLabelText(/Converted Output/i);
    expect(output).toHaveValue('hello_toolora_world');
  });
});
