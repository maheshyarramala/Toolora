import { ArrowRight, Bookmark, FolderOpen, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BusinessDisclaimerBanner,
  CurrencySelect,
  DocumentActionBar,
  LineItemsEditor,
  LogoUploadControl,
  PartyFieldsSection,
} from './BusinessDocShared';
import {
  calculateCommercialTotals,
  clearSavedInvoiceTemplate,
  loadSavedInvoiceTemplate,
  saveInvoiceTemplateLocally,
  stageQuotationForInvoiceConversion,
  type CommercialDocumentData,
  type TaxMode,
} from '../../services/business/businessDocTypes';
import { generateCommercialDocPdf } from '../../services/business/businessPdfService';
import { formatMoneyFromMinor, toMinorUnits } from '../../services/business/moneyMath';
import { downloadBlob, sanitizeFilename } from '../../services/fileService';

interface CommercialDocumentEditorProps {
  doc: CommercialDocumentData;
  onChange: (next: CommercialDocumentData) => void;
  onLoadExample: () => void;
  onReset: () => void;
  showDeliveryAddress?: boolean;
  allowConvertToInvoice?: boolean;
  allowLocalTemplateSave?: boolean;
  disclaimerText: string;
  transferredBanner?: string | null;
}

export function CommercialDocumentEditor({
  doc,
  onChange,
  onLoadExample,
  onReset,
  showDeliveryAddress = false,
  allowConvertToInvoice = false,
  allowLocalTemplateSave = false,
  disclaimerText,
  transferredBanner,
}: CommercialDocumentEditorProps) {
  const navigate = useNavigate();
  const [busyPdf, setBusyPdf] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hasSavedTemplate, setHasSavedTemplate] = useState<boolean>(() =>
    allowLocalTemplateSave ? Boolean(loadSavedInvoiceTemplate()) : false,
  );

  const totals = useMemo(
    () => calculateCommercialTotals(doc.items, doc.discount, doc.tax),
    [doc.items, doc.discount, doc.tax],
  );

  const docTitle =
    doc.kind === 'invoice'
      ? 'INVOICE'
      : doc.kind === 'quotation'
        ? 'QUOTATION'
        : 'PURCHASE ORDER';

  const recipientHeading =
    doc.kind === 'purchase-order' ? 'Supplier / Vendor Details' : 'Bill To / Client Details';

  const senderHeading =
    doc.kind === 'purchase-order' ? 'Buyer / Company Details' : 'From / Your Business';

  const handleExportPdf = async () => {
    setBusyPdf(true);
    setErrorMessage(null);
    try {
      const pdfBytes = await generateCommercialDocPdf(doc);
      const blob = new Blob([pdfBytes.slice().buffer], { type: 'application/pdf' });
      const base = sanitizeFilename(doc.documentNumber || doc.kind, doc.kind);
      downloadBlob(blob, `${base}.pdf`);
      setStatusMessage(`Exported ${base}.pdf locally.`);
    } catch {
      setErrorMessage('Unable to generate PDF document. Check your inputs and try again.');
    } finally {
      setBusyPdf(false);
    }
  };

  const handleConvertToInvoice = () => {
    stageQuotationForInvoiceConversion(doc);
    navigate('/tools/invoice-generator');
  };

  const handleSaveTemplate = () => {
    const saved = saveInvoiceTemplateLocally(doc);
    if (saved) {
      setHasSavedTemplate(true);
      setStatusMessage(
        'Saved your sender details, currency, tax settings, and terms locally in this browser.',
      );
    } else {
      setErrorMessage('Browser storage is unavailable, so the template could not be saved.');
    }
  };

  const handleLoadTemplate = () => {
    const tpl = loadSavedInvoiceTemplate();
    if (!tpl) {
      setHasSavedTemplate(false);
      setErrorMessage('No locally saved invoice template was found.');
      return;
    }
    onChange({
      ...doc,
      currency: tpl.currency,
      sender: { ...tpl.sender },
      tax: { ...tpl.tax },
      paymentDetails: tpl.paymentDetails,
      terms: tpl.terms,
      notes: tpl.notes,
    });
    setStatusMessage('Loaded your locally saved invoice template.');
  };

  const handleClearTemplate = () => {
    clearSavedInvoiceTemplate();
    setHasSavedTemplate(false);
    setStatusMessage('Cleared your locally saved invoice template from this browser.');
  };

  return (
    <div className="space-y-5">
      <BusinessDisclaimerBanner text={disclaimerText} />

      {transferredBanner && (
        <div
          role="status"
          className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-medium text-indigo-800 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200 print:hidden"
        >
          {transferredBanner}
        </div>
      )}

      <DocumentActionBar
        onExportPdf={() => void handleExportPdf()}
        onPrint={() => window.print()}
        onLoadExample={onLoadExample}
        onReset={() => {
          onReset();
          setStatusMessage(null);
          setErrorMessage(null);
        }}
        busyPdf={busyPdf}
        extraActions={
          <>
            {allowConvertToInvoice && (
              <button
                type="button"
                onClick={handleConvertToInvoice}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
              >
                Convert to Invoice
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {allowLocalTemplateSave && (
              <>
                <button
                  type="button"
                  onClick={handleSaveTemplate}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                  Save Template Locally
                </button>
                {hasSavedTemplate && (
                  <>
                    <button
                      type="button"
                      onClick={handleLoadTemplate}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      Load Template
                    </button>
                    <button
                      type="button"
                      onClick={handleClearTemplate}
                      aria-label="Clear saved template"
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </>
                )}
              </>
            )}
          </>
        }
      />

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 print:hidden"
        >
          {errorMessage}
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 print:hidden"
        >
          {statusMessage}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Form Editor */}
        <div className="space-y-4 xl:col-span-7 print:hidden">
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                Document Details
              </h2>
              <LogoUploadControl
                logoDataUrl={doc.logoDataUrl}
                onLogoChange={(logoDataUrl) => onChange({ ...doc, logoDataUrl })}
                onError={setErrorMessage}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor={`${doc.kind}-doc-number`}
                  className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                >
                  Document #
                </label>
                <input
                  id={`${doc.kind}-doc-number`}
                  type="text"
                  value={doc.documentNumber}
                  onChange={(e) => onChange({ ...doc, documentNumber: e.target.value })}
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label
                  htmlFor={`${doc.kind}-issue-date`}
                  className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                >
                  Issue Date
                </label>
                <input
                  id={`${doc.kind}-issue-date`}
                  type="date"
                  value={doc.issueDate}
                  onChange={(e) => onChange({ ...doc, issueDate: e.target.value })}
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label
                  htmlFor={`${doc.kind}-secondary-date`}
                  className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                >
                  {doc.secondaryDateLabel}
                </label>
                <input
                  id={`${doc.kind}-secondary-date`}
                  type="date"
                  value={doc.secondaryDate}
                  onChange={(e) => onChange({ ...doc, secondaryDate: e.target.value })}
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <CurrencySelect
                id={`${doc.kind}-currency`}
                value={doc.currency}
                onChange={(currency) => onChange({ ...doc, currency })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <PartyFieldsSection
              title={senderHeading}
              party={doc.sender}
              onChange={(sender) => onChange({ ...doc, sender })}
              showTaxId
              idPrefix={`${doc.kind}-sender`}
            />
            <PartyFieldsSection
              title={recipientHeading}
              party={doc.recipient}
              onChange={(recipient) => onChange({ ...doc, recipient })}
              showTaxId
              idPrefix={`${doc.kind}-recipient`}
            />
          </div>

          {showDeliveryAddress && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
              <label
                htmlFor={`${doc.kind}-delivery-address`}
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400"
              >
                Delivery / Ship-To Address
              </label>
              <textarea
                id={`${doc.kind}-delivery-address`}
                rows={2}
                value={doc.deliveryAddress ?? ''}
                onChange={(e) => onChange({ ...doc, deliveryAddress: e.target.value })}
                placeholder="Warehouse, dock, or recipient delivery address"
                className="mt-2 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          )}

          <LineItemsEditor
            items={doc.items}
            currency={doc.currency}
            onChange={(items) => onChange({ ...doc, items })}
          />

          {/* Discount & Tax Settings */}
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-2 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                Discount
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Discount type"
                  value={doc.discount.type}
                  onChange={(e) =>
                    onChange({
                      ...doc,
                      discount: {
                        ...doc.discount,
                        type: e.target.value as 'percent' | 'fixed',
                      },
                    })
                  }
                  className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="percent">Percentage (%)</option>
                  <option value="fixed">Fixed Amount</option>
                </select>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  aria-label="Discount value"
                  value={doc.discount.value}
                  onChange={(e) =>
                    onChange({
                      ...doc,
                      discount: {
                        ...doc.discount,
                        value: Math.max(0, Number(e.target.value) || 0),
                      },
                    })
                  }
                  className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 text-right font-mono text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                Tax / GST
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Tax mode"
                  value={doc.tax.mode}
                  onChange={(e) =>
                    onChange({
                      ...doc,
                      tax: { ...doc.tax, mode: e.target.value as TaxMode },
                    })
                  }
                  className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="none">No Tax</option>
                  <option value="flat">Flat Tax (%)</option>
                  <option value="gst-intra">GST Intra-state (CGST+SGST)</option>
                  <option value="gst-inter">GST Inter-state (IGST)</option>
                </select>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  disabled={doc.tax.mode === 'none'}
                  aria-label="Tax rate percent"
                  value={doc.tax.ratePercent}
                  onChange={(e) =>
                    onChange({
                      ...doc,
                      tax: {
                        ...doc.tax,
                        ratePercent: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                      },
                    })
                  }
                  className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 text-right font-mono text-xs text-slate-900 disabled:opacity-40 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Payment Details, Notes & Terms */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div>
              <label
                htmlFor={`${doc.kind}-payment-details`}
                className="block text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400"
              >
                Payment Details
              </label>
              <input
                id={`${doc.kind}-payment-details`}
                type="text"
                value={doc.paymentDetails}
                onChange={(e) => onChange({ ...doc, paymentDetails: e.target.value })}
                placeholder="Bank account, IBAN, UPI, or payment instructions"
                className="mt-1 min-h-[36px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label
                  htmlFor={`${doc.kind}-notes`}
                  className="block text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400"
                >
                  Notes
                </label>
                <textarea
                  id={`${doc.kind}-notes`}
                  rows={2}
                  value={doc.notes}
                  onChange={(e) => onChange({ ...doc, notes: e.target.value })}
                  placeholder="Optional customer notes"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label
                  htmlFor={`${doc.kind}-terms`}
                  className="block text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400"
                >
                  Terms & Conditions
                </label>
                <textarea
                  id={`${doc.kind}-terms`}
                  rows={2}
                  value={doc.terms}
                  onChange={(e) => onChange({ ...doc, terms: e.target.value })}
                  placeholder="Payment terms, validity, or delivery terms"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Live Print-Ready Preview */}
        <div className="xl:col-span-5">
          <div className="toolora-print-sheet rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-sm dark:border-slate-700">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="space-y-1">
                {doc.logoDataUrl && (
                  <img
                    src={doc.logoDataUrl}
                    alt="Business logo preview"
                    className="mb-2 max-h-12 max-w-[140px] object-contain"
                  />
                )}
                <p className="text-base font-bold text-slate-900">
                  {doc.sender.name || 'Your Business Name'}
                </p>
                {doc.sender.address && (
                  <p className="text-xs text-slate-600">{doc.sender.address}</p>
                )}
                {(doc.sender.email || doc.sender.phone) && (
                  <p className="text-xs text-slate-600">
                    {[doc.sender.email, doc.sender.phone].filter(Boolean).join(' · ')}
                  </p>
                )}
                {doc.sender.taxId && (
                  <p className="font-mono text-[11px] text-slate-500">{doc.sender.taxId}</p>
                )}
              </div>

              <div className="text-right">
                <p className="text-lg font-extrabold tracking-tight text-indigo-700">{docTitle}</p>
                <p className="font-mono text-xs font-semibold text-slate-800">
                  #{doc.documentNumber || 'DRAFT'}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">Issue: {doc.issueDate || '-'}</p>
                <p className="text-[11px] text-slate-500">
                  {doc.secondaryDateLabel}: {doc.secondaryDate || '-'}
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                  {doc.kind === 'purchase-order' ? 'Supplier / Vendor' : 'Bill To'}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-slate-900">
                  {doc.recipient.name || 'Recipient Name'}
                </p>
                {doc.recipient.address && (
                  <p className="text-xs text-slate-600">{doc.recipient.address}</p>
                )}
                {(doc.recipient.email || doc.recipient.phone) && (
                  <p className="text-xs text-slate-600">
                    {[doc.recipient.email, doc.recipient.phone].filter(Boolean).join(' · ')}
                  </p>
                )}
                {doc.recipient.taxId && (
                  <p className="font-mono text-[11px] text-slate-500">{doc.recipient.taxId}</p>
                )}
              </div>
              {showDeliveryAddress && doc.deliveryAddress?.trim() && (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                    Deliver To
                  </p>
                  <p className="mt-0.5 whitespace-pre-line text-xs text-slate-600">
                    {doc.deliveryAddress}
                  </p>
                </div>
              )}
            </div>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-y border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-600">
                    <th className="py-2 pr-2">Description</th>
                    <th className="py-2 px-2 text-right">Qty</th>
                    <th className="py-2 px-2 text-right">Rate</th>
                    <th className="py-2 pl-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {doc.items.map((item, idx) => (
                    <tr key={item.id}>
                      <td className="py-2 pr-2 text-slate-800">
                        {item.description || `Item ${idx + 1}`}
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-slate-700">
                        {item.quantity}
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-slate-700">
                        {formatMoneyFromMinor(toMinorUnits(item.unitPrice), doc.currency)}
                      </td>
                      <td className="py-2 pl-2 text-right font-mono font-semibold text-slate-900">
                        {formatMoneyFromMinor(totals.lineTotalsMinor[idx] ?? 0, doc.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 ml-auto max-w-[260px] space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono">
                  {formatMoneyFromMinor(totals.subtotalMinor, doc.currency)}
                </span>
              </div>
              {totals.discountMinor > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>
                    Discount {doc.discount.type === 'percent' ? `(${doc.discount.value}%)` : ''}
                  </span>
                  <span className="font-mono text-rose-600">
                    -{formatMoneyFromMinor(totals.discountMinor, doc.currency)}
                  </span>
                </div>
              )}
              {doc.tax.mode === 'flat' && totals.taxMinor > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>
                    {doc.tax.label || 'Tax'} ({doc.tax.ratePercent}%)
                  </span>
                  <span className="font-mono">
                    {formatMoneyFromMinor(totals.taxMinor, doc.currency)}
                  </span>
                </div>
              )}
              {doc.tax.mode === 'gst-intra' && totals.taxMinor > 0 && (
                <>
                  <div className="flex justify-between text-slate-600">
                    <span>CGST ({doc.tax.ratePercent / 2}%)</span>
                    <span className="font-mono">
                      {formatMoneyFromMinor(totals.cgstMinor, doc.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>SGST ({doc.tax.ratePercent / 2}%)</span>
                    <span className="font-mono">
                      {formatMoneyFromMinor(totals.sgstMinor, doc.currency)}
                    </span>
                  </div>
                </>
              )}
              {doc.tax.mode === 'gst-inter' && totals.taxMinor > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>IGST ({doc.tax.ratePercent}%)</span>
                  <span className="font-mono">
                    {formatMoneyFromMinor(totals.igstMinor, doc.currency)}
                  </span>
                </div>
              )}
              <div className="flex justify-between rounded-lg bg-indigo-50 px-2.5 py-2 text-sm font-bold text-indigo-900">
                <span>Grand Total</span>
                <span className="font-mono" data-testid="commercial-grand-total">
                  {formatMoneyFromMinor(totals.grandTotalMinor, doc.currency)}
                </span>
              </div>
            </div>

            {(doc.paymentDetails || doc.notes || doc.terms) && (
              <div className="mt-5 space-y-2 border-t border-slate-200 pt-3 text-[11px] text-slate-600">
                {doc.paymentDetails && (
                  <p>
                    <strong className="text-slate-800">Payment:</strong> {doc.paymentDetails}
                  </p>
                )}
                {doc.notes && (
                  <p>
                    <strong className="text-slate-800">Notes:</strong> {doc.notes}
                  </p>
                )}
                {doc.terms && (
                  <p>
                    <strong className="text-slate-800">Terms:</strong> {doc.terms}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
