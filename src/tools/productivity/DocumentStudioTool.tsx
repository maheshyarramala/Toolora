import { Download, FileUp, FileText, Printer, RotateCcw, ShieldCheck } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import { useToast } from '../../hooks/useToast';
import {
  buildStandaloneHtmlDocument,
  renderSafeMarkdown,
} from '../../services/developer/markdownService';
import { downloadBlob, sanitizeFilename } from '../../services/fileService';
import type { ToolDefinition } from '../../types/tool';

type TemplateId = 'blank' | 'letter' | 'report' | 'meeting' | 'resume';

const TEMPLATES: Record<TemplateId, { label: string; title: string; body: string }> = {
  blank: { label: 'Blank document', title: 'Untitled document', body: '' },
  letter: {
    label: 'Formal letter',
    title: 'Formal Letter',
    body: 'Date: [Date]\n\n**To,**\n[Recipient Name]\n[Address]\n\n**Subject: [Subject]**\n\nDear [Recipient Name],\n\nWrite your letter here. Keep the message clear, concise, and professional.\n\nSincerely,\n[Your Name]',
  },
  report: {
    label: 'Project report',
    title: 'Project Report',
    body: '# Project Report\n\n**Prepared by:** [Name]  \n**Date:** [Date]\n\n## Executive Summary\n\nSummarize the purpose, key findings, and recommendations.\n\n## Background\n\nDescribe the context and objectives.\n\n## Findings\n\nPresent the important details and evidence.\n\n## Recommendations\n\nList practical next steps.\n\n## Conclusion\n\nSummarize the outcome.',
  },
  meeting: {
    label: 'Meeting notes',
    title: 'Meeting Notes',
    body: '# Meeting Notes\n\n**Date:** [Date]  \n**Time:** [Time]  \n**Attendees:** [Names]\n\n## Agenda\n\n- [Agenda item]\n\n## Discussion\n\n- [Discussion point]\n\n## Decisions\n\n- [Decision]\n\n## Action Items\n\n| Task | Owner | Due date |\n| --- | --- | --- |\n| [Task] | [Owner] | [Date] |',
  },
  resume: {
    label: 'Resume / CV outline',
    title: 'Resume',
    body: '# [Your Full Name]\n\n[City] · [Phone] · [Email] · [Portfolio]\n\n## Professional Summary\n\nWrite a short summary of your experience and strengths.\n\n## Work Experience\n\n### [Job Title] — [Company]\n\n[Month Year] – [Month Year]\n\n- Describe a measurable achievement.\n- Describe a key responsibility.\n\n## Education\n\n### [Qualification] — [Institution]\n\n[Year]\n\n## Skills\n\n- [Skill 1] · [Skill 2] · [Skill 3]\n\n## Certifications\n\n- [Certification and year]',
  },
};

export default function DocumentStudioTool({ tool }: { tool: ToolDefinition }) {
  const [title, setTitle] = useState('Untitled document');
  const [markdown, setMarkdown] = useState('');
  const [pageSize, setPageSize] = useState<'A4' | 'Letter'>('A4');
  const [fontFamily, setFontFamily] = useState<'Arial' | 'Georgia' | 'Times New Roman'>('Arial');
  const [fontSize, setFontSize] = useState('11');
  const [template, setTemplate] = useState<TemplateId>('blank');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { showToast } = useToast();

  const rendered = useMemo(() => renderSafeMarkdown(markdown), [markdown]);
  const plainText = useMemo(
    () => markdown
      .replace(/!\\[.*?\\]\\(.*?\\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/[*_`>#|~-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
    [markdown],
  );
  const wordCount = plainText ? plainText.split(/\s+/).length : 0;
  const pageEstimate = Math.max(1, Math.ceil(wordCount / (pageSize === 'A4' ? 500 : 550)));

  const applyTemplate = (id: TemplateId) => {
    const selected = TEMPLATES[id];
    setTemplate(id);
    setTitle(selected.title);
    setMarkdown(selected.body);
  };

  const exportMarkdown = () => {
    const name = sanitizeFilename(title, 'document');
    downloadBlob(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }), `${name}.md`);
    showToast({ title: 'Markdown exported', description: 'Your editable .md file was downloaded.', variant: 'success' });
  };

  const exportText = () => {
    const text = plainText.replace(/\s+([.,;:!?])/g, '$1');
    const name = sanitizeFilename(title, 'document');
    downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), `${name}.txt`);
    showToast({ title: 'Text exported', description: 'Your plain-text document was downloaded.', variant: 'success' });
  };

  const exportHtml = () => {
    const safeTitle = title.trim() || 'Toolora Document';
    const html = buildStandaloneHtmlDocument(safeTitle, rendered.safeHtml).replace(
      '</head>',
      `<style>@page{size:${pageSize};margin:22mm}body{font-family:${fontFamily},sans-serif;font-size:${fontSize}pt;line-height:1.65;color:#172033}h1,h2,h3{break-after:avoid}table{break-inside:avoid}pre{white-space:pre-wrap}</style></head>`,
    );
    const name = sanitizeFilename(safeTitle, 'document');
    downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), `${name}.html`);
    showToast({ title: 'HTML exported', description: 'A standalone, sanitized HTML document was downloaded.', variant: 'success' });
  };

  const printDocument = () => {
    const safeTitle = title.trim() || 'Toolora Document';
    const html = buildStandaloneHtmlDocument(safeTitle, rendered.safeHtml).replace(
      '</head>',
      `<style>@page{size:${pageSize};margin:22mm}body{font-family:${fontFamily},sans-serif;font-size:${fontSize}pt;line-height:1.65;color:#172033}h1,h2,h3{break-after:avoid}table{break-inside:avoid}pre{white-space:pre-wrap}</style></head>`,
    );
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
    const printWindow = window.open(url, '_blank');
    if (!printWindow) {
      URL.revokeObjectURL(url);
      showToast({ title: 'Pop-up blocked', description: 'Allow pop-ups for Toolora, or use Export HTML and print the downloaded file.', variant: 'error' });
      return;
    }
    printWindow.addEventListener('load', () => {
      printWindow.focus();
      printWindow.print();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    }, { once: true });
  };

  const importFile = async (file?: File) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast({ title: 'File too large', description: 'Import files up to 5 MB.', variant: 'error' });
      return;
    }
    try {
      const source = await file.text();
      const extension = file.name.split('.').pop()?.toLowerCase();
      let nextMarkdown = source;
      if (extension === 'html' || extension === 'htm') {
        const safeHtml = (await import('dompurify')).default.sanitize(source, { USE_PROFILES: { html: true } });
        const parsed = new DOMParser().parseFromString(safeHtml, 'text/html');
        nextMarkdown = (parsed.body.innerText || parsed.body.textContent || '').trim();
      } else if (extension === 'txt') {
        nextMarkdown = source.replace(/\r\n?/g, '\n').split('\n').map((line) => line.trim() ? line : '').join('\n');
      } else if (extension !== 'md' && extension !== 'markdown') {
        showToast({ title: 'Unsupported file', description: 'Import a .txt, .md, .markdown, .html, or .htm file.', variant: 'error' });
        return;
      }
      setTitle(file.name.replace(/\.[^.]+$/, '') || 'Imported document');
      setMarkdown(nextMarkdown);
      setTemplate('blank');
      showToast({ title: 'Document imported', description: 'The file was read locally in your browser.', variant: 'success' });
    } catch {
      showToast({ title: 'Import failed', description: 'This file could not be read as text.', variant: 'error' });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <ToolWorkspace
      tool={tool}
      workspaceOverride={
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
            <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4" /> Document content stays in this browser. No account or upload.</span>
            <span>{wordCount.toLocaleString()} words · {rendered.characterCount.toLocaleString()} characters · about {pageEstimate} page(s)</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            <button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"><FileUp className="h-4 w-4" /> Import file</button>
            <input ref={fileInputRef} type="file" accept=".txt,.md,.markdown,.html,.htm,text/plain,text/markdown,text/html" className="hidden" aria-label="Import a document file" onChange={(event) => void importFile(event.target.files?.[0])} />
            <select aria-label="Document template" value={template} onChange={(event) => applyTemplate(event.target.value as TemplateId)} className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950">
              {Object.entries(TEMPLATES).map(([id, item]) => <option key={id} value={id}>{item.label}</option>)}
            </select>
            <span className="hidden h-6 w-px bg-slate-200 sm:block dark:bg-slate-700" />
            <select aria-label="Page size" value={pageSize} onChange={(event) => setPageSize(event.target.value as 'A4' | 'Letter')} className="min-h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"><option value="A4">A4 page</option><option value="Letter">US Letter</option></select>
            <select aria-label="Document font" value={fontFamily} onChange={(event) => setFontFamily(event.target.value as typeof fontFamily)} className="min-h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"><option>Arial</option><option>Georgia</option><option>Times New Roman</option></select>
            <select aria-label="Font size" value={fontSize} onChange={(event) => setFontSize(event.target.value)} className="min-h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"><option value="10">10 pt</option><option value="11">11 pt</option><option value="12">12 pt</option><option value="14">14 pt</option></select>
            <div className="ml-auto flex flex-wrap gap-2">
              <button type="button" onClick={exportMarkdown} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"><Download className="h-3.5 w-3.5" /> .MD</button>
              <button type="button" onClick={exportText} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"><Download className="h-3.5 w-3.5" /> .TXT</button>
              <button type="button" onClick={exportHtml} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"><Download className="h-3.5 w-3.5" /> .HTML</button>
              <button type="button" onClick={printDocument} disabled={!markdown.trim()} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"><Printer className="h-3.5 w-3.5" /> Print / Save PDF</button>
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Document title</span>
            <input aria-label="Document title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
          </label>

          <div className="grid gap-4 xl:grid-cols-2">
            <section className="min-w-0 space-y-2">
              <div className="flex items-center justify-between"><h3 className="text-sm font-semibold text-slate-900 dark:text-white">Editor</h3><span className="text-[11px] text-slate-500">Markdown supported</span></div>
              <textarea aria-label="Document content" value={markdown} onChange={(event) => { setMarkdown(event.target.value); setTemplate('blank'); }} spellCheck className="min-h-[560px] w-full resize-y rounded-xl border border-slate-300 bg-white p-4 font-mono text-sm leading-6 text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" placeholder="Start writing your document… Use # for headings, **bold**, lists, links, and tables." />
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500"><span>Changes update the preview automatically.</span><button type="button" onClick={() => { setTitle('Untitled document'); setMarkdown(''); setTemplate('blank'); }} className="inline-flex items-center gap-1 hover:text-rose-600"><RotateCcw className="h-3 w-3" /> Clear document</button></div>
            </section>
            <section className="min-w-0 space-y-2">
              <div className="flex items-center justify-between"><h3 className="text-sm font-semibold text-slate-900 dark:text-white">Live document preview</h3><span className="text-[11px] text-slate-500">{pageSize} · {fontSize} pt</span></div>
              <article className="min-h-[560px] overflow-hidden rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-sm dark:border-slate-700 dark:bg-white sm:p-10" style={{ fontFamily, fontSize: `${fontSize}pt`, lineHeight: 1.65 }}>
                <h1 className="mb-6 border-b border-slate-200 pb-3 text-2xl font-bold">{title || 'Untitled document'}</h1>
                {rendered.safeHtml ? <div className="document-studio-preview prose prose-slate max-w-none" dangerouslySetInnerHTML={{ __html: rendered.safeHtml }} /> : <div className="flex min-h-[380px] flex-col items-center justify-center text-center text-slate-400"><FileText className="mb-3 h-10 w-10" /><p className="text-sm">Your document preview will appear here.</p></div>}
              </article>
            </section>
          </div>

          <p className="text-xs leading-5 text-slate-500">Import supports plain text, Markdown, and HTML files up to 5 MB. Export supports Markdown, plain text, and sanitized HTML. Use Print / Save PDF to create a PDF through your browser’s print dialog. DOCX import/export and advanced page-layout features are not included in this version.</p>
        </div>
      }
    />
  );
}
