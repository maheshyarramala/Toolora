import { useState } from 'react';
import { CommercialDocumentEditor } from '../../components/business/CommercialDocumentEditor';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import {
  consumeStagedInvoiceFromQuotation,
  createEmptyInvoice,
  createSampleInvoice,
  type CommercialDocumentData,
} from '../../services/business/businessDocTypes';
import type { ToolDefinition } from '../../types/tool';

export default function InvoiceGeneratorTool({ tool }: { tool: ToolDefinition }) {
  const [initialState] = useState<{
    doc: CommercialDocumentData;
    transferred: boolean;
  }>(() => {
    const staged = consumeStagedInvoiceFromQuotation();
    if (staged) {
      return { doc: staged, transferred: true };
    }
    return { doc: createSampleInvoice(), transferred: false };
  });

  const [doc, setDoc] = useState<CommercialDocumentData>(initialState.doc);
  const [transferredBanner, setTransferredBanner] = useState<string | null>(
    initialState.transferred
      ? 'Converted from your Quotation in memory. Review the invoice number and due date, then export or print.'
      : null,
  );

  return (
    <ToolWorkspace tool={tool} hideResetButton>
      <CommercialDocumentEditor
        doc={doc}
        onChange={setDoc}
        onLoadExample={() => {
          setDoc(createSampleInvoice());
          setTransferredBanner(null);
        }}
        onReset={() => {
          setDoc(createEmptyInvoice());
          setTransferredBanner(null);
        }}
        allowLocalTemplateSave
        transferredBanner={transferredBanner}
        disclaimerText="100% browser-local invoicing. Nothing is uploaded or auto-saved unless you explicitly click Save Template Locally. Verify tax compliance for your jurisdiction."
      />
    </ToolWorkspace>
  );
}
