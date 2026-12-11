import { PDFDocument } from 'pdf-lib';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  calculateCommercialTotals,
  calculateExpenseReportSummary,
  calculatePayslipTotals,
  calculateProfitLossSummary,
  clearSavedInvoiceTemplate,
  consumeStagedInvoiceFromQuotation,
  createSampleInvoice,
  loadSavedInvoiceTemplate,
  saveInvoiceTemplateLocally,
  stageQuotationForInvoiceConversion,
  type CommercialDocumentData,
  type ExpenseReportData,
  type PayslipDocumentData,
  type ProfitLossStatementData,
  type ReceiptDocumentData,
} from '../services/business/businessDocTypes';
import {
  generateBusinessCardPdf,
  generateCommercialDocPdf,
  generateExpenseReportPdf,
  generatePayslipPdf,
  generateProfitLossPdf,
  generateReceiptPdf,
} from '../services/business/businessPdfService';
import {
  formatMoneyFromMinor,
  formatPdfMoneyFromMinor,
  fromMinorUnits,
  multiplyQtyByMinor,
  percentOfMinor,
  sumMinor,
  toMinorUnits,
} from '../services/business/moneyMath';

// Valid 1x1 transparent PNG bytes & data URL for logo and receipt PDF embedding tests
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
const TINY_PNG_DATA_URL = `data:image/png;base64,${TINY_PNG_BASE64}`;

function tinyPngBytes(): Uint8Array {
  const bin = atob(TINY_PNG_BASE64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

describe('Phase 7 Business Money Math & Calculation Engines', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('prevents floating-point drift with integer minor-unit math', () => {
    const a = toMinorUnits(0.1);
    const b = toMinorUnits(0.2);
    expect(sumMinor([a, b])).toBe(30);
    expect(fromMinorUnits(sumMinor([a, b]))).toBe(0.3);

    expect(multiplyQtyByMinor(3, toMinorUnits(19.99))).toBe(5997);
    expect(percentOfMinor(10000, 18)).toBe(1800);
    expect(formatMoneyFromMinor(123456, 'USD')).toContain('1,234.56');
    expect(formatPdfMoneyFromMinor(123456, 'INR')).toContain('INR');
  });

  it('computes commercial document totals accurately across flat tax, intra-state CGST+SGST, inter-state IGST, and discounts', () => {
    const items = [
      { id: '1', description: 'Design', quantity: 2, unitPrice: 500 },
      { id: '2', description: 'QA', quantity: 1, unitPrice: 200 },
    ];

    // 10% discount on 1200 = 120 -> taxable 1080 -> 18% intra-state GST = 194.40 (97.20 + 97.20)
    const intra = calculateCommercialTotals(
      items,
      { type: 'percent', value: 10 },
      { mode: 'gst-intra', label: 'GST', ratePercent: 18 },
    );
    expect(intra.subtotalMinor).toBe(120000);
    expect(intra.discountMinor).toBe(12000);
    expect(intra.taxableMinor).toBe(108000);
    expect(intra.taxMinor).toBe(19440);
    expect(intra.cgstMinor).toBe(9720);
    expect(intra.sgstMinor).toBe(9720);
    expect(intra.igstMinor).toBe(0);
    expect(intra.grandTotalMinor).toBe(127440);

    // Fixed discount of 200 on 1200 = 1000 taxable -> 18% IGST = 180 -> 1180 total
    const inter = calculateCommercialTotals(
      items,
      { type: 'fixed', value: 200 },
      { mode: 'gst-inter', label: 'IGST', ratePercent: 18 },
    );
    expect(inter.taxableMinor).toBe(100000);
    expect(inter.igstMinor).toBe(18000);
    expect(inter.cgstMinor).toBe(0);
    expect(inter.grandTotalMinor).toBe(118000);

    // Discount clamped safely so it never exceeds subtotal
    const clamped = calculateCommercialTotals(
      items,
      { type: 'fixed', value: 99999 },
      { mode: 'flat', label: 'Tax', ratePercent: 10 },
    );
    expect(clamped.discountMinor).toBe(120000);
    expect(clamped.taxableMinor).toBe(0);
    expect(clamped.grandTotalMinor).toBe(0);
  });

  it('transfers Quotation -> Invoice strictly in memory without touching localStorage', () => {
    const quotation: CommercialDocumentData = {
      ...createSampleInvoice(),
      kind: 'quotation',
      documentNumber: 'QTN-2026-088',
      secondaryDateLabel: 'Valid Until',
    };

    stageQuotationForInvoiceConversion(quotation);
    expect(window.localStorage.length).toBe(0);

    const staged = consumeStagedInvoiceFromQuotation();
    expect(staged).not.toBeNull();
    expect(staged?.kind).toBe('invoice');
    expect(staged?.documentNumber).toBe('INV-2026-088');
    expect(staged?.secondaryDateLabel).toBe('Due Date');
    expect(staged?.items).toHaveLength(quotation.items.length);

    // Consuming a second time returns null
    expect(consumeStagedInvoiceFromQuotation()).toBeNull();
  });

  it('supports explicit opt-in-only Invoice template save, load, and clear', () => {
    expect(loadSavedInvoiceTemplate()).toBeNull();
    const sample = createSampleInvoice();
    expect(saveInvoiceTemplateLocally(sample)).toBe(true);

    const loaded = loadSavedInvoiceTemplate();
    expect(loaded).not.toBeNull();
    expect(loaded?.sender.name).toBe(sample.sender.name);
    expect(loaded?.currency).toBe(sample.currency);

    clearSavedInvoiceTemplate();
    expect(loadSavedInvoiceTemplate()).toBeNull();
  });

  it('computes payslip gross, deductions, and net salary accurately', () => {
    const totals = calculatePayslipTotals(
      [
        { id: 'e1', label: 'Basic', amount: 50000 },
        { id: 'e2', label: 'HRA', amount: 15000.5 },
      ],
      [
        { id: 'd1', label: 'PF', amount: 3600 },
        { id: 'd2', label: 'Tax', amount: 4200.25 },
      ],
    );
    expect(totals.grossEarningsMinor).toBe(6500050);
    expect(totals.totalDeductionsMinor).toBe(780025);
    expect(totals.netSalaryMinor).toBe(5720025);
  });

  it('groups expense report entries by category sorted descending and totals cleanly', () => {
    const summary = calculateExpenseReportSummary([
      {
        id: '1',
        date: '2026-03-01',
        category: 'Meals',
        description: 'Lunch',
        amount: 25.5,
        paymentMethod: 'Card',
        reference: 'M1',
      },
      {
        id: '2',
        date: '2026-03-02',
        category: 'Travel',
        description: 'Flight',
        amount: 420,
        paymentMethod: 'Card',
        reference: 'T1',
      },
      {
        id: '3',
        date: '2026-03-03',
        category: 'Meals',
        description: 'Dinner',
        amount: 44.5,
        paymentMethod: 'Cash',
        reference: 'M2',
      },
    ]);

    expect(summary.entryCount).toBe(3);
    expect(summary.grandTotalMinor).toBe(49000);
    expect(summary.categoryTotals[0]).toEqual({ category: 'Travel', count: 1, totalMinor: 42000 });
    expect(summary.categoryTotals[1]).toEqual({ category: 'Meals', count: 2, totalMinor: 7000 });
  });

  it('computes Profit & Loss gross profit, operating income, net profit, and margins', () => {
    const data: ProfitLossStatementData = {
      businessName: 'Acme Corp',
      businessAddress: '100 Main St',
      reportingPeriod: 'Q1 2026',
      currency: 'USD',
      revenueItems: [
        { id: 'r1', label: 'Subscriptions', amount: 80000 },
        { id: 'r2', label: 'Services', amount: 20000 },
      ],
      cogsItems: [{ id: 'c1', label: 'Cloud Hosting', amount: 30000 }],
      operatingExpenseItems: [{ id: 'o1', label: 'Payroll', amount: 45000 }],
      otherIncomeItems: [{ id: 'oi1', label: 'Interest', amount: 1000 }],
      otherExpenseItems: [{ id: 'oe1', label: 'Bank Fees', amount: 500 }],
      notes: '',
    };

    const s = calculateProfitLossSummary(data);
    expect(s.totalRevenueMinor).toBe(10000000);
    expect(s.totalCogsMinor).toBe(3000000);
    expect(s.grossProfitMinor).toBe(7000000);
    expect(s.grossMarginPercent).toBe(70);
    expect(s.operatingIncomeMinor).toBe(2500000);
    expect(s.netProfitMinor).toBe(2550000);
    expect(s.netMarginPercent).toBe(25.5);
  });
});

describe('Phase 7 Local PDF Generation Service (pdf-lib)', () => {
  it('generates valid multi-page Commercial PDFs (Invoice, Quotation, Purchase Order) with embedded logo', async () => {
    const sample = {
      ...createSampleInvoice(),
      logoDataUrl: TINY_PNG_DATA_URL,
      // Generate enough line items to exercise automatic page breaking
      items: Array.from({ length: 32 }, (_, idx) => ({
        id: `line-${idx}`,
        description: `Deliverable milestone #${idx + 1} with detailed scope notes`,
        quantity: 1,
        unitPrice: 1250.5,
      })),
    };

    const invoiceBytes = await generateCommercialDocPdf(sample);
    const loadedInvoice = await PDFDocument.load(invoiceBytes);
    expect(loadedInvoice.getPageCount()).toBeGreaterThanOrEqual(2);

    const poBytes = await generateCommercialDocPdf({
      ...createSampleInvoice(),
      kind: 'purchase-order',
      deliveryAddress: 'Warehouse B, Dock 4',
    });
    const loadedPo = await PDFDocument.load(poBytes);
    expect(loadedPo.getPageCount()).toBe(1);
  });

  it('generates valid Receipt, Payslip, Expense Report (with receipt image appendix), P&L, and 2-page Business Card PDFs', async () => {
    const receiptDoc: ReceiptDocumentData = {
      receiptNumber: 'RCP-2026-01',
      paymentDate: '2026-03-10',
      currency: 'USD',
      logoDataUrl: TINY_PNG_DATA_URL,
      business: { name: 'Studio A', address: '123 Main', email: 'a@b.test', phone: '555-0100' },
      customer: { name: 'Client B', address: '456 Oak', email: 'c@d.test', phone: '555-0200' },
      paymentMethod: 'Bank Transfer',
      referenceNumber: 'TXN-9988',
      amountReceived: 1500,
      outstandingBalance: 250,
      description: 'Deposit for Milestone 1',
      notes: 'Thank you.',
    };
    const receiptPdf = await PDFDocument.load(await generateReceiptPdf(receiptDoc));
    expect(receiptPdf.getPageCount()).toBe(1);

    const payslipDoc: PayslipDocumentData = {
      currency: 'INR',
      employerName: 'Acme Labs',
      employerAddress: 'Bengaluru',
      employeeName: 'Priya Sharma',
      employeeId: 'EMP-42',
      department: 'Engineering',
      designation: 'Senior Developer',
      salaryMonth: 'March 2026',
      paymentDate: '2026-03-31',
      earnings: [{ id: 'e1', label: 'Basic Salary', amount: 85000 }],
      deductions: [{ id: 'd1', label: 'Provident Fund', amount: 3600 }],
      notes: 'Draft copy',
    };
    const payslipPdf = await PDFDocument.load(await generatePayslipPdf(payslipDoc));
    expect(payslipPdf.getPageCount()).toBe(1);

    const expenseDoc: ExpenseReportData = {
      reportTitle: 'March Travel Expenses',
      employeeName: 'Alex Kim',
      department: 'Sales',
      periodStart: '2026-03-01',
      periodEnd: '2026-03-31',
      currency: 'USD',
      entries: [
        {
          id: 'ex1',
          date: '2026-03-05',
          category: 'Travel',
          description: 'Airport taxi',
          amount: 48.75,
          paymentMethod: 'Card',
          reference: 'INV-12',
          receiptImageDataUrl: TINY_PNG_DATA_URL,
          receiptFileName: 'taxi.png',
        },
      ],
      notes: '',
    };
    const expensePdf = await PDFDocument.load(await generateExpenseReportPdf(expenseDoc));
    // Page 1 summary + Page 2 embedded PNG receipt appendix
    expect(expensePdf.getPageCount()).toBe(2);

    const plDoc: ProfitLossStatementData = {
      businessName: 'Studio A',
      businessAddress: '123 Main',
      reportingPeriod: 'FY 2025-26',
      currency: 'USD',
      revenueItems: [{ id: 'r1', label: 'Sales', amount: 50000 }],
      cogsItems: [{ id: 'c1', label: 'Materials', amount: 15000 }],
      operatingExpenseItems: [{ id: 'o1', label: 'Rent', amount: 10000 }],
      otherIncomeItems: [],
      otherExpenseItems: [],
      notes: '',
    };
    const plPdf = await PDFDocument.load(await generateProfitLossPdf(plDoc));
    expect(plPdf.getPageCount()).toBe(1);

    const png = tinyPngBytes();
    const cardPdf = await PDFDocument.load(await generateBusinessCardPdf(png, png));
    expect(cardPdf.getPageCount()).toBe(2);
    const firstPageSize = cardPdf.getPage(0).getSize();
    expect(firstPageSize.width).toBeCloseTo(252, 1);
    expect(firstPageSize.height).toBeCloseTo(144, 1);
  });
});
