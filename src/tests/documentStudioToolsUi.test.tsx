import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import DocumentStudioTool from '../tools/productivity/DocumentStudioTool';
import { ThemeProvider } from '../hooks/useTheme';
import { ToastProvider } from '../hooks/useToast';
import { getToolBySlug } from '../registry/toolRegistry';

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
  it('renders the editor, live preview, and document settings', () => {
    renderStudio();
    expect(screen.getByRole('textbox', { name: 'Document title' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Document content' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Live document preview' })).toBeInTheDocument();
    expect(screen.getByLabelText('Document template')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Print \/ Save PDF/i })).toBeInTheDocument();
  });

  it('loads a report template and updates the live preview when edited', async () => {
    const user = userEvent.setup();
    renderStudio();

    await user.selectOptions(screen.getByLabelText('Document template'), 'report');
    expect(screen.getByRole('textbox', { name: 'Document title' })).toHaveValue('Project Report');
    expect(screen.getByRole('textbox', { name: 'Document content' })).toHaveValue(
      expect.stringContaining('Executive Summary'),
    );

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
});
