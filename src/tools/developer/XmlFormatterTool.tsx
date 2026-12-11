import { CheckCircle2, Code2, Minimize2 } from 'lucide-react';
import { useState } from 'react';
import {
  DevCodeEditor,
  DevCodeOutput,
  DevErrorBanner,
  DevSuccessBanner,
} from '../../components/developer/DevCodePanel';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import {
  formatXml,
  minifyXml,
  SAMPLE_XML,
  validateXml,
  type XmlErrorInfo,
  type XmlIndentOption,
} from '../../services/developer/xmlService';
import type { ToolDefinition } from '../../types/tool';

export default function XmlFormatterTool({ tool }: { tool: ToolDefinition }) {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [indent, setIndent] = useState<XmlIndentOption>(2);
  const [error, setError] = useState<XmlErrorInfo | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleAction = (mode: 'format' | 'minify' | 'validate') => {
    setError(null);
    setStatusMessage(null);

    const result =
      mode === 'format'
        ? formatXml(input, indent)
        : mode === 'minify'
          ? minifyXml(input)
          : validateXml(input);

    if (!result.valid) {
      setError(result.error ?? { message: 'XML is not well-formed.' });
      return;
    }

    if (mode !== 'validate') {
      setOutput(result.output ?? '');
    }

    const summary = `Root element <${result.rootTag ?? 'root'}> · ${result.elementCount ?? 0} total elements.`;
    setStatusMessage(
      mode === 'validate'
        ? `Well-formed XML verified. ${summary}`
        : mode === 'format'
          ? `Formatted XML successfully. ${summary}`
          : `Minified XML successfully. ${summary}`,
    );
  };

  return (
    <ToolWorkspace
      tool={tool}
      workspaceOverride={
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex items-center gap-2">
              <label
                htmlFor="xml-indent"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Indent
              </label>
              <select
                id="xml-indent"
                value={indent === '\t' ? 'tab' : String(indent)}
                onChange={(e) => {
                  const val = e.target.value;
                  setIndent(val === 'tab' ? '\t' : val === '4' ? 4 : 2);
                }}
                className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="2">2 spaces</option>
                <option value="4">4 spaces</option>
                <option value="tab">Tabs</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleAction('format')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-indigo-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                Format XML
              </button>
              <button
                type="button"
                onClick={() => handleAction('minify')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                Minify
              </button>
              <button
                type="button"
                onClick={() => handleAction('validate')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Validate
              </button>
            </div>
          </div>

          {error && (
            <DevErrorBanner
              title="Malformed XML"
              message={error.message}
              line={error.line}
              column={error.column}
            />
          )}

          {statusMessage && !error && <DevSuccessBanner title="Valid XML" detail={statusMessage} />}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <DevCodeEditor
              label="XML Input"
              value={input}
              onChange={(next) => {
                setInput(next);
                setError(null);
              }}
              placeholder='<?xml version="1.0" encoding="UTF-8"?><root><item>Hello</item></root>'
              acceptFileTypes=".xml,.svg,.xhtml,application/xml,text/xml"
              onLoadExample={() => {
                setInput(SAMPLE_XML);
                setError(null);
                setStatusMessage(null);
              }}
              onFileError={(msg) => setError({ message: msg })}
            />

            <DevCodeOutput
              label="Formatted / Minified XML"
              value={output}
              placeholder="Formatted or minified XML will appear here."
              downloadFileName="formatted.xml"
              downloadMimeType="application/xml;charset=utf-8"
            />
          </div>
        </div>
      }
    />
  );
}
