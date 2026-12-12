import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import DocumentStudioTool from '../tools/productivity/DocumentStudioTool';
import { ThemeProvider } from '../hooks/useTheme';
import { ToastProvider } from '../hooks/useToast';
import { getToolBySlug } from '../registry/toolRegistry';
import { buildDocxBlob, DOCX_MIME } from '../services/documents/docxService';

function renderStudio() {
  const tool = getToolBySlug('document-studio');
  if (!tool) throw new Error('Document Studio is missing from the tool registry');
  return render(
    <ThemeProvider>
      <ToastProvider>
        <MemoryRouter initialEntries={['/tools/document-studio']}>
          <DocumentStudioTool tool={tool} />
        </MemoryRouter>
      </ToastProvider>
    </ThemeProvider>,
  );
}

describe('Document Studio', () => {
  it('renders the editor, live preview, DOCX export, and document settings', () => {
    renderStudio();
    expect(screen.getByRole('textbox', { name: 'Document title' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Document content' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Live document preview' })).toBeInTheDocument();
    expect(screen.getByLabelText('Document template')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /\.DOCX/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Print \/ Save PDF/i })).toBeInTheDocument();
  });

  it('loads a report template and updates the live preview when edited', async () => {
    const user = userEvent.setup();
    renderStudio();

    await user.selectOptions(screen.getByLabelText('Document template'), 'report');
    expect(screen.getByRole('textbox', { name: 'Document title' })).toHaveValue('Project Report');
    expect((screen.getByRole('textbox', { name: 'Document content' }) as HTMLTextAreaElement).value).toContain('Executive Summary');

    const editor = screen.getByRole('textbox', { name: 'Document content' });
    await user.clear(editor);
    await user.type(editor, '# Hello Toolora\n\nThis is a **private** document.');
    expect(screen.getByRole('heading', { name: 'Hello Toolora' })).toBeInTheDocument();
    expect(screen.getByText('private')).toBeInTheDocument();
  });

  it('clears the document and returns to the blank template', async () => {
    const user = userEvent.setup();
    renderStudio();

    await user.selectOptions(screen.getByLabelText('Document template'), 'letter');
    await user.click(screen.getByRole('button', { name: /Clear document/i }));
    expect(screen.getByRole('textbox', { name: 'Document title' })).toHaveValue('Untitled document');
    expect(screen.getByRole('textbox', { name: 'Document content' })).toHaveValue('');
  });

  it('imports a real .docx file locally into Markdown and live preview', async () => {
    renderStudio();
    const blob = await buildDocxBlob({
      title: 'Quarterly Brief',
      blocks: [
        { type: 'heading', level: 1, text: 'Quarterly Brief' },
        { type: 'paragraph', text: 'Revenue grew steadily across all regions.' },
        { type: 'bullet', text: 'Zero server uploads' },
      ],
    });
    const arrayBuffer = await blob.arrayBuffer();
    const file = new File([arrayBuffer], 'quarterly-brief.docx', { type: DOCX_MIME });
    Object.defineProperty(file, 'arrayBuffer', {
      value: () => Promise.resolve(arrayBuffer),
    });

    const input = screen.getByLabelText('Import a document file') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: 'Document title' })).toHaveValue('quarterly-brief');
    });
    const content = (screen.getByRole('textbox', { name: 'Document content' }) as HTMLTextAreaElement).value;
    expect(content).toContain('# Quarterly Brief');
    expect(content).toContain('Revenue grew steadily across all regions.');
    expect(content).toContain('- Zero server uploads');
  });

  it('prints via a hidden iframe instead of calling window.open', async () => {
    const user = userEvent.setup();
    const openSpy = vi.spyOn(window, 'open');
    renderStudio();

    await user.selectOptions(screen.getByLabelText('Document template'), 'letter');
    await user.click(screen.getByRole('button', { name: /Print \/ Save PDF/i }));

    expect(openSpy).not.toHaveBeenCalled();
    const printFrame = document.getElementById('toolora-doc-print-frame') as HTMLIFrameElement | null;
    expect(printFrame).not.toBeNull();
    expect(printFrame?.srcdoc).toContain('Formal Letter');
    printFrame?.remove();
    openSpy.mockRestore();
  });
});

