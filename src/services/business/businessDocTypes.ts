import type { FileValidationRule } from '../../types/engine';
import {
  addDaysToIsoDate,
  getTodayIsoDate,
  multiplyQtyByMinor,
  percentOfMinor,
  sumMinor,
  toMinorUnits,
  type CurrencyCode,
} from './moneyMath';

export const LOGO_IMAGE_VALIDATION_RULES: FileValidationRule = {
  allowedExtensions: ['.png', '.jpg', '.jpeg'],
  allowedMimeTypes: ['image/png', 'image/jpeg'],
  maxFileSizeBytes: 5 * 1024 * 1024,
  allowEmptyFiles: false,
  verifySignature: true,
};

export interface BusinessParty {
  name: string;
  address: string;
  email: string;
  phone: string;
  taxId?: string;
}

export interface DocumentLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

export type TaxMode = 'none' | 'flat' | 'gst-intra' | 'gst-inter';

export interface TaxConfig {
  mode: TaxMode;
  label: string;
  ratePercent: number;
}

export interface DiscountConfig {
  type: 'percent' | 'fixed';
  value: number;
}

export type CommercialDocKind = 'invoice' | 'quotation' | 'purchase-order';

export interface CommercialDocumentData {
  kind: CommercialDocKind;
  documentNumber: string;
  issueDate: string;
  secondaryDateLabel: string;
  secondaryDate: string;
  currency: CurrencyCode;
  logoDataUrl?: string;
  sender: BusinessParty;
  recipient: BusinessParty;
  deliveryAddress?: string;
  items: DocumentLineItem[];
  discount: DiscountConfig;
  tax: TaxConfig;
  paymentDetails: string;
  notes: string;
  terms: string;
}

export interface CommercialTotals {
  lineTotalsMinor: number[];
  subtotalMinor: number;
  discountMinor: number;
  taxableMinor: number;
  taxMinor: number;
  cgstMinor: number;
  sgstMinor: number;
  igstMinor: number;
  grandTotalMinor: number;
}

export function calculateCommercialTotals(
  items: DocumentLineItem[],
  discount: DiscountConfig,
  tax: TaxConfig,
): CommercialTotals {
  const lineTotalsMinor = items.map((item) => {
    const qty = Math.max(0, Number.isFinite(item.quantity) ? item.quantity : 0);
    const priceMinor = Math.max(0, toMinorUnits(item.unitPrice));
    return multiplyQtyByMinor(qty, priceMinor);
  });

  const subtotalMinor = sumMinor(lineTotalsMinor);

  const discountMinor =
    discount.type === 'percent'
      ? percentOfMinor(
          subtotalMinor,
          Math.min(100, Math.max(0, Number.isFinite(discount.value) ? discount.value : 0)),
        )
      : Math.min(subtotalMinor, Math.max(0, toMinorUnits(discount.value)));

  const taxableMinor = Math.max(0, subtotalMinor - discountMinor);

  let taxMinor = 0;
  let cgstMinor = 0;
  let sgstMinor = 0;
  let igstMinor = 0;

  const safeRate = Math.max(0, Number.isFinite(tax.ratePercent) ? tax.ratePercent : 0);

  if (tax.mode === 'flat') {
    taxMinor = percentOfMinor(taxableMinor, safeRate);
  } else if (tax.mode === 'gst-intra') {
    taxMinor = percentOfMinor(taxableMinor, safeRate);
    cgstMinor = Math.floor(taxMinor / 2);
    sgstMinor = taxMinor - cgstMinor;
  } else if (tax.mode === 'gst-inter') {
    taxMinor = percentOfMinor(taxableMinor, safeRate);
    igstMinor = taxMinor;
  }

  const grandTotalMinor = taxableMinor + taxMinor;

  return {
    lineTotalsMinor,
    subtotalMinor,
    discountMinor,
    taxableMinor,
    taxMinor,
    cgstMinor,
    sgstMinor,
    igstMinor,
    grandTotalMinor,
  };
}

// ---------------------------------------------------------------------------
// Receipt Model (#50)
// ---------------------------------------------------------------------------
export interface ReceiptDocumentData {
  receiptNumber: string;
  paymentDate: string;
  currency: CurrencyCode;
  logoDataUrl?: string;
  business: BusinessParty;
  customer: BusinessParty;
  paymentMethod: string;
  referenceNumber: string;
  amountReceived: number;
  outstandingBalance: number;
  description: string;
  notes: string;
}

// ---------------------------------------------------------------------------
// Payslip Model (#53)
// ---------------------------------------------------------------------------
export interface PayslipComponent {
  id: string;
  label: string;
  amount: number;
}

export interface PayslipDocumentData {
  currency: CurrencyCode;
  logoDataUrl?: string;
  employerName: string;
  employerAddress: string;
  employeeName: string;
  employeeId: string;
  department: string;
  designation: string;
  salaryMonth: string;
  paymentDate: string;
  earnings: PayslipComponent[];
  deductions: PayslipComponent[];
  notes: string;
}

export interface PayslipTotals {
  grossEarningsMinor: number;
  totalDeductionsMinor: number;
  netSalaryMinor: number;
}

export function calculatePayslipTotals(
  earnings: PayslipComponent[],
  deductions: PayslipComponent[],
): PayslipTotals {
  const grossEarningsMinor = sumMinor(
    earnings.map((e) => Math.max(0, toMinorUnits(e.amount))),
  );
  const totalDeductionsMinor = sumMinor(
    deductions.map((d) => Math.max(0, toMinorUnits(d.amount))),
  );
  const netSalaryMinor = grossEarningsMinor - totalDeductionsMinor;
  return {
    grossEarningsMinor,
    totalDeductionsMinor,
    netSalaryMinor,
  };
}

// ---------------------------------------------------------------------------
// Expense Report Model (#54)
// ---------------------------------------------------------------------------
export interface ExpenseEntry {
  id: string;
  date: string;
  category: string;
  description: string;
  amount: number;
  paymentMethod: string;
  reference: string;
  receiptImageDataUrl?: string;
  receiptFileName?: string;
}

export interface ExpenseReportData {
  reportTitle: string;
  employeeName: string;
  department: string;
  periodStart: string;
  periodEnd: string;
  currency: CurrencyCode;
  entries: ExpenseEntry[];
  notes: string;
}

export interface ExpenseCategoryTotal {
  category: string;
  count: number;
  totalMinor: number;
}

export interface ExpenseReportSummary {
  categoryTotals: ExpenseCategoryTotal[];
  grandTotalMinor: number;
  entryCount: number;
}

export function calculateExpenseReportSummary(entries: ExpenseEntry[]): ExpenseReportSummary {
  const map = new Map<string, { count: number; totalMinor: number }>();
  let grandTotalMinor = 0;

  for (const entry of entries) {
    const category = entry.category.trim() || 'Uncategorized';
    const amountMinor = Math.max(0, toMinorUnits(entry.amount));
    grandTotalMinor += amountMinor;
    const prev = map.get(category) ?? { count: 0, totalMinor: 0 };
    map.set(category, { count: prev.count + 1, totalMinor: prev.totalMinor + amountMinor });
  }

  const categoryTotals: ExpenseCategoryTotal[] = Array.from(map.entries())
    .map(([category, data]) => ({
      category,
      count: data.count,
      totalMinor: data.totalMinor,
    }))
    .sort((a, b) => b.totalMinor - a.totalMinor);

  return {
    categoryTotals,
    grandTotalMinor,
    entryCount: entries.length,
  };
}

// ---------------------------------------------------------------------------
// Profit & Loss Statement Model (#55)
// ---------------------------------------------------------------------------
export interface FinancialLineItem {
  id: string;
  label: string;
  amount: number;
}

export interface ProfitLossStatementData {
  businessName: string;
  businessAddress: string;
  reportingPeriod: string;
  currency: CurrencyCode;
  revenueItems: FinancialLineItem[];
  cogsItems: FinancialLineItem[];
  operatingExpenseItems: FinancialLineItem[];
  otherIncomeItems: FinancialLineItem[];
  otherExpenseItems: FinancialLineItem[];
  notes: string;
}

export interface ProfitLossSummary {
  totalRevenueMinor: number;
  totalCogsMinor: number;
  grossProfitMinor: number;
  grossMarginPercent: number;
  totalOperatingExpensesMinor: number;
  operatingIncomeMinor: number;
  totalOtherIncomeMinor: number;
  totalOtherExpensesMinor: number;
  netProfitMinor: number;
  netMarginPercent: number;
}

export function calculateProfitLossSummary(data: ProfitLossStatementData): ProfitLossSummary {
  const sumPositive = (list: FinancialLineItem[]) =>
    sumMinor(list.map((item) => Math.max(0, toMinorUnits(item.amount))));

  const totalRevenueMinor = sumPositive(data.revenueItems);
  const totalCogsMinor = sumPositive(data.cogsItems);
  const grossProfitMinor = totalRevenueMinor - totalCogsMinor;
  const totalOperatingExpensesMinor = sumPositive(data.operatingExpenseItems);
  const operatingIncomeMinor = grossProfitMinor - totalOperatingExpensesMinor;
  const totalOtherIncomeMinor = sumPositive(data.otherIncomeItems);
  const totalOtherExpensesMinor = sumPositive(data.otherExpenseItems);
  const netProfitMinor = operatingIncomeMinor + totalOtherIncomeMinor - totalOtherExpensesMinor;

  const grossMarginPercent =
    totalRevenueMinor > 0 ? Math.round((grossProfitMinor / totalRevenueMinor) * 10000) / 100 : 0;
  const netMarginPercent =
    totalRevenueMinor > 0 ? Math.round((netProfitMinor / totalRevenueMinor) * 10000) / 100 : 0;

  return {
    totalRevenueMinor,
    totalCogsMinor,
    grossProfitMinor,
    grossMarginPercent,
    totalOperatingExpensesMinor,
    operatingIncomeMinor,
    totalOtherIncomeMinor,
    totalOtherExpensesMinor,
    netProfitMinor,
    netMarginPercent,
  };
}

// ---------------------------------------------------------------------------
// Business Card Model (#52)
// ---------------------------------------------------------------------------
export type BusinessCardTemplateId = 'modern-stripe' | 'executive-dark' | 'minimal-editorial';
export type BusinessCardFontId = 'sans' | 'serif' | 'mono';

export interface BusinessCardData {
  template: BusinessCardTemplateId;
  font: BusinessCardFontId;
  primaryColor: string;
  accentColor: string;
  textColor: string;
  backgroundColor: string;
  fullName: string;
  designation: string;
  businessName: string;
  tagline: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  logoDataUrl?: string;
}

// ---------------------------------------------------------------------------
// Quotation -> Invoice In-Memory Handoff (Zero localStorage for sensitive data)
// ---------------------------------------------------------------------------
let pendingQuotationTransfer: CommercialDocumentData | null = null;

export function stageQuotationForInvoiceConversion(quotation: CommercialDocumentData): void {
  const today = getTodayIsoDate();
  pendingQuotationTransfer = {
    ...quotation,
    kind: 'invoice',
    documentNumber: quotation.documentNumber.replace(/^QTN|^QUO/i, 'INV') || `INV-${Date.now().toString().slice(-4)}`,
    issueDate: today,
    secondaryDateLabel: 'Due Date',
    secondaryDate: addDaysToIsoDate(today, 14),
    items: quotation.items.map((item) => ({ ...item })),
    sender: { ...quotation.sender },
    recipient: { ...quotation.recipient },
    discount: { ...quotation.discount },
    tax: { ...quotation.tax },
  };
}

export function consumeStagedInvoiceFromQuotation(): CommercialDocumentData | null {
  const staged = pendingQuotationTransfer;
  pendingQuotationTransfer = null;
  return staged;
}

// ---------------------------------------------------------------------------
// Explicit User-Initiated Local Invoice Template Storage (Opt-in ONLY)
// ---------------------------------------------------------------------------
const INVOICE_TEMPLATE_STORAGE_KEY = 'toolora_invoice_template_v1';

export interface SavedInvoiceTemplate {
  currency: CurrencyCode;
  sender: BusinessParty;
  tax: TaxConfig;
  paymentDetails: string;
  terms: string;
  notes: string;
  savedAt: string;
}

export function saveInvoiceTemplateLocally(doc: CommercialDocumentData): boolean {
  try {
    const payload: SavedInvoiceTemplate = {
      currency: doc.currency,
      sender: { ...doc.sender },
      tax: { ...doc.tax },
      paymentDetails: doc.paymentDetails,
      terms: doc.terms,
      notes: doc.notes,
      savedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(INVOICE_TEMPLATE_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadSavedInvoiceTemplate(): SavedInvoiceTemplate | null {
  try {
    const raw = window.localStorage.getItem(INVOICE_TEMPLATE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedInvoiceTemplate>;
    if (!parsed || typeof parsed !== 'object' || !parsed.sender) return null;
    return parsed as SavedInvoiceTemplate;
  } catch {
    return null;
  }
}

export function clearSavedInvoiceTemplate(): void {
  try {
    window.localStorage.removeItem(INVOICE_TEMPLATE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function createEmptyInvoice(): CommercialDocumentData {
  const today = getTodayIsoDate();
  return {
    kind: 'invoice',
    documentNumber: 'INV-2026-001',
    issueDate: today,
    secondaryDateLabel: 'Due Date',
    secondaryDate: addDaysToIsoDate(today, 14),
    currency: 'USD',
    sender: { name: '', address: '', email: '', phone: '', taxId: '' },
    recipient: { name: '', address: '', email: '', phone: '', taxId: '' },
    items: [{ id: 'item-1', description: '', quantity: 1, unitPrice: 0 }],
    discount: { type: 'percent', value: 0 },
    tax: { mode: 'flat', label: 'Tax', ratePercent: 0 },
    paymentDetails: '',
    notes: '',
    terms: 'Payment due within 14 days of issue date.',
  };
}

export function createSampleInvoice(): CommercialDocumentData {
  const today = getTodayIsoDate();
  return {
    kind: 'invoice',
    documentNumber: 'INV-2026-104',
    issueDate: today,
    secondaryDateLabel: 'Due Date',
    secondaryDate: addDaysToIsoDate(today, 15),
    currency: 'INR',
    sender: {
      name: 'Northstar Web Studio',
      address: '42 Indiranagar 100ft Rd, Bengaluru 560038',
      email: 'billing@northstarstudio.example',
      phone: '+91 80 4123 9900',
      taxId: 'GSTIN: 29ABCDE1234F1Z5',
    },
    recipient: {
      name: 'Veridian Retail Pvt. Ltd.',
      address: '18 MG Road, Bengaluru 560001',
      email: 'accounts@veridian.example',
      phone: '+91 80 2234 5500',
    },
    items: [
      { id: 'i-1', description: 'UI/UX Design System & Component Audit', quantity: 1, unitPrice: 45000 },
      { id: 'i-2', description: 'Responsive Frontend Implementation (hours)', quantity: 24, unitPrice: 2250 },
      { id: 'i-3', description: 'Performance & Accessibility QA', quantity: 1, unitPrice: 12000 },
    ],
    discount: { type: 'percent', value: 5 },
    tax: { mode: 'gst-intra', label: 'GST', ratePercent: 18 },
    paymentDetails: 'Bank: Example Commercial Bank · A/C: 001234567890 · IFSC: EXMP0001042',
    notes: 'Thank you for your business. Please include the invoice number in your payment reference.',
    terms: 'Payment due within 15 days. User-generated commercial draft.',
  };
}
