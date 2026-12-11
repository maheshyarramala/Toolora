import { Plus, Trash2 } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import {
  BusinessDisclaimerBanner,
  CurrencySelect,
  DocumentActionBar,
} from '../../components/business/BusinessDocShared';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import {
  calculateProfitLossSummary,
  type FinancialLineItem,
  type ProfitLossStatementData,
} from '../../services/business/businessDocTypes';
import { generateProfitLossPdf } from '../../services/business/businessPdfService';
import {
  formatMoneyFromMinor,
  fromMinorUnits,
  toMinorUnits,
} from '../../services/business/moneyMath';
import { serializeCsv } from '../../services/data/csvCoreService';
import { downloadBlob, sanitizeFilename } from '../../services/fileService';
import type { ToolDefinition } from '../../types/tool';

type SectionKey =
  | 'revenueItems'
  | 'cogsItems'
  | 'operatingExpenseItems'
  | 'otherIncomeItems'
  | 'otherExpenseItems';

function createEmptyStatement(): ProfitLossStatementData {
  return {
    businessName: '',
    businessAddress: '',
    reportingPeriod: 'Q1 2026',
    currency: 'USD',
    revenueItems: [{ id: 'rev-1', label: 'Product / Service Revenue', amount: 0 }],
    cogsItems: [{ id: 'cogs-1', label: 'Direct Delivery Costs', amount: 0 }],
    operatingExpenseItems: [{ id: 'op-1', label: 'Operating Expenses', amount: 0 }],
    otherIncomeItems: [{ id: 'oi-1', label: 'Interest / Other Income', amount: 0 }],
    otherExpenseItems: [{ id: 'oe-1', label: 'Bank & Finance Charges', amount: 0 }],
    notes: '',
  };
}

function createSampleStatement(): ProfitLossStatementData {
  return {
    businessName: 'Cedarbrook Roasters & Supply LLC',
    businessAddress: '740 NW Flanders St, Portland, OR 97209',
    reportingPeriod: 'Q1 2026 (Jan 1 – Mar 31, 2026)',
    currency: 'USD',
    revenueItems: [
      { id: 'rev-1', label: 'Wholesale Coffee Sales', amount: 124500 },
      { id: 'rev-2', label: 'Direct Online Subscriptions', amount: 48200 },
      { id: 'rev-3', label: 'Equipment Consulting', amount: 11800 },
    ],
    cogsItems: [
      { id: 'cogs-1', label: 'Green Bean Inventory & Roasting', amount: 61400 },
      { id: 'cogs-2', label: 'Packaging & Outbound Shipping', amount: 15900 },
    ],
    operatingExpenseItems: [
      { id: 'op-1', label: 'Payroll & Benefits', amount: 46500 },
      { id: 'op-2', label: 'Facility Rent & Utilities', amount: 14200 },
      { id: 'op-3', label: 'Marketing & Software', amount: 8800 },
    ],
    otherIncomeItems: [{ id: 'oi-1', label: 'Treasury Interest Income', amount: 650 }],
    otherExpenseItems: [{ id: 'oe-1', label: 'Equipment Loan Interest', amount: 1450 }],
    notes: 'Prepared for internal quarterly management review.',
  };
}

const SECTION_META: { key: SectionKey; title: string }[] = [
  { key: 'revenueItems', title: 'Revenue' },
  { key: 'cogsItems', title: 'Cost of Goods Sold (COGS)' },
  { key: 'operatingExpenseItems', title: 'Operating Expenses' },
  { key: 'otherIncomeItems', title: 'Other Income' },
  { key: 'otherExpenseItems', title: 'Other Expenses' },
];

export default function ProfitLossStatementTool({ tool }: { tool: ToolDefinition }) {
  const [doc, setDoc] = useState<ProfitLossStatementData>(() => createSampleStatement());
  const [busyPdf, setBusyPdf] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const summary = useMemo(() => calculateProfitLossSummary(doc), [doc]);

  const updateRow = (key: SectionKey, idx: number, patch: Partial<FinancialLineItem>) => {
    setDoc({
      ...doc,
      [key]: doc[key].map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    });
  };

  const nextIdRef = useRef(100);

  const addRow = (key: SectionKey) => {
    nextIdRef.current += 1;
    setDoc({
      ...doc,
      [key]: [...doc[key], { id: `${key}-${nextIdRef.current}`, label: '', amount: 0 }],
    });
  };

  const removeRow = (key: SectionKey, idx: number) => {
    if (doc[key].length <= 1) return;
    setDoc({ ...doc, [key]: doc[key].filter((_, i) => i !== idx) });
  };

  const handleExportPdf = async () => {
    setBusyPdf(true);
    setErrorMessage(null);
    try {
      const bytes = await generateProfitLossPdf(doc);
      const blob = new Blob([bytes.slice().buffer], { type: 'application/pdf' });
      const stem = sanitizeFilename(
        `pnl-${doc.businessName || 'statement'}-${doc.reportingPeriod}`,
        'profit-loss-statement',
      );
      downloadBlob(blob, `${stem}.pdf`);
      setStatusMessage(`Exported ${stem}.pdf locally.`);
    } catch {
      setErrorMessage('Unable to generate Profit & Loss PDF.');
    } finally {
      setBusyPdf(false);
    }
  };

  const handleExportCsv = () => {
    const headers = ['Section', 'Line Item', `Amount (${doc.currency})`];
    const rows: string[][] = [];
    const pushSection = (section: string, items: FinancialLineItem[], totalLabel: string, totalMinor: number) => {
      for (const item of items) {
        rows.push([section, item.label, fromMinorUnits(Math.max(0, toMinorUnits(item.amount))).toFixed(2)]);
      }
      rows.push([section, totalLabel, fromMinorUnits(totalMinor).toFixed(2)]);
    };

    pushSection('Revenue', doc.revenueItems, 'Total Revenue', summary.totalRevenueMinor);
    pushSection('COGS', doc.cogsItems, 'Total COGS', summary.totalCogsMinor);
    rows.push(['Summary', `Gross Profit (${summary.grossMarginPercent.toFixed(2)}%)`, fromMinorUnits(summary.grossProfitMinor).toFixed(2)]);
    pushSection('Operating Expenses', doc.operatingExpenseItems, 'Total Operating Expenses', summary.totalOperatingExpensesMinor);
    pushSection('Other Income', doc.otherIncomeItems, 'Total Other Income', summary.totalOtherIncomeMinor);
    pushSection('Other Expenses', doc.otherExpenseItems, 'Total Other Expenses', summary.totalOtherExpensesMinor);
    rows.push(['Summary', `Net ${summary.netProfitMinor >= 0 ? 'Profit' : 'Loss'} (${summary.netMarginPercent.toFixed(2)}%)`, fromMinorUnits(summary.netProfitMinor).toFixed(2)]);

    const csv = serializeCsv(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const stem = sanitizeFilename(`pnl-${doc.reportingPeriod || 'statement'}`, 'profit-loss-statement');
    downloadBlob(blob, `${stem}.csv`);
    setStatusMessage(`Exported ${stem}.csv locally.`);
  };

  return (
    <ToolWorkspace tool={tool} hideResetButton>
      <div className="space-y-5">
        <BusinessDisclaimerBanner text="User-generated management summary created locally in your browser. This statement is NOT an audited financial statement or statutory accounting filing." />

        <DocumentActionBar
          onExportPdf={() => void handleExportPdf()}
          onExportCsv={handleExportCsv}
          onPrint={() => window.print()}
          onLoadExample={() => {
            setDoc(createSampleStatement());
            setStatusMessage(null);
          }}
          onReset={() => {
            setDoc(createEmptyStatement());
            setStatusMessage(null);
          }}
          busyPdf={busyPdf}
        />

        {errorMessage && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 print:hidden">
            {errorMessage}
          </div>
        )}
        {statusMessage && (
          <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 print:hidden">
            {statusMessage}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="space-y-4 xl:col-span-7 print:hidden">
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-900/70">
              <div>
                <label htmlFor="pnl-biz" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  Business Name
                </label>
                <input
                  id="pnl-biz"
                  type="text"
                  value={doc.businessName}
                  onChange={(e) => setDoc({ ...doc, businessName: e.target.value })}
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="pnl-period" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  Reporting Period
                </label>
                <input
                  id="pnl-period"
                  type="text"
                  value={doc.reportingPeriod}
                  onChange={(e) => setDoc({ ...doc, reportingPeriod: e.target.value })}
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <CurrencySelect
                id="pnl-currency"
                value={doc.currency}
                onChange={(currency) => setDoc({ ...doc, currency })}
              />
            </div>

            {SECTION_META.map(({ key, title }) => (
              <div
                key={key}
                className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                    {title}
                  </h2>
                  <button
                    type="button"
                    onClick={() => addRow(key)}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300"
                  >
                    <Plus className="h-3 w-3" />
                    Add Line
                  </button>
                </div>
                <div className="space-y-2">
                  {doc[key].map((item, idx) => (
                    <div key={item.id} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={item.label}
                        placeholder={`${title} item`}
                        aria-label={`${title} ${idx + 1} label`}
                        onChange={(e) => updateRow(key, idx, { label: e.target.value })}
                        className="min-h-[34px] flex-1 rounded-md border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.amount}
                        aria-label={`${title} ${idx + 1} amount`}
                        onChange={(e) =>
                          updateRow(key, idx, { amount: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="min-h-[34px] w-32 rounded-md border border-slate-200 bg-white px-2 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        disabled={doc[key].length <= 1}
                        onClick={() => removeRow(key, idx)}
                        aria-label={`Remove ${title} ${idx + 1}`}
                        className="rounded p-1 text-slate-400 hover:bg-rose-100 hover:text-rose-600 disabled:opacity-30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Live P&L Statement Preview */}
          <div className="xl:col-span-5">
            <div className="toolora-print-sheet rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-sm dark:border-slate-700">
              <div className="border-b border-slate-200 pb-4">
                <p className="text-base font-bold">{doc.businessName || 'Business Name'}</p>
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
                  Profit &amp; Loss Statement
                </p>
                <p className="text-xs text-slate-500">Period: {doc.reportingPeriod || '-'}</p>
              </div>

              <div className="mt-4 space-y-3 text-xs">
                <div className="flex justify-between font-semibold">
                  <span>Total Revenue</span>
                  <span className="font-mono">
                    {formatMoneyFromMinor(summary.totalRevenueMinor, doc.currency)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Less: Cost of Goods Sold (COGS)</span>
                  <span className="font-mono">
                    -{formatMoneyFromMinor(summary.totalCogsMinor, doc.currency)}
                  </span>
                </div>

                <div className="flex justify-between rounded-lg bg-slate-100 px-3 py-2 font-bold">
                  <span>Gross Profit ({summary.grossMarginPercent.toFixed(2)}%)</span>
                  <span className="font-mono">
                    {formatMoneyFromMinor(summary.grossProfitMinor, doc.currency)}
                  </span>
                </div>

                <div className="flex justify-between text-slate-600">
                  <span>Less: Operating Expenses</span>
                  <span className="font-mono">
                    -{formatMoneyFromMinor(summary.totalOperatingExpensesMinor, doc.currency)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>Operating Income</span>
                  <span className="font-mono font-semibold">
                    {formatMoneyFromMinor(summary.operatingIncomeMinor, doc.currency)}
                  </span>
                </div>

                <div className="flex justify-between text-slate-600">
                  <span>Add: Other Income</span>
                  <span className="font-mono">
                    +{formatMoneyFromMinor(summary.totalOtherIncomeMinor, doc.currency)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Less: Other Expenses</span>
                  <span className="font-mono">
                    -{formatMoneyFromMinor(summary.totalOtherExpensesMinor, doc.currency)}
                  </span>
                </div>

                <div
                  className={`flex items-center justify-between rounded-xl px-4 py-3 text-sm font-extrabold ${
                    summary.netProfitMinor >= 0
                      ? 'bg-emerald-50 text-emerald-900'
                      : 'bg-rose-50 text-rose-900'
                  }`}
                >
                  <span>
                    {summary.netProfitMinor >= 0 ? 'Net Profit' : 'Net Loss'} (
                    {summary.netMarginPercent.toFixed(2)}%)
                  </span>
                  <span className="font-mono text-base" data-testid="pnl-net-profit">
                    {formatMoneyFromMinor(summary.netProfitMinor, doc.currency)}
                  </span>
                </div>
              </div>

              <p className="mt-4 text-[10px] font-medium text-amber-800">
                Non-audited management summary created locally in the browser. Not a statutory accounting filing.
              </p>
            </div>
          </div>
        </div>
      </div>
    </ToolWorkspace>
  );
}
