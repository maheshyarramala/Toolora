import { ArrowRightLeft, CheckCircle2, FileCode2 } from 'lucide-react';
import { useState } from 'react';
import {
  DevCodeEditor,
  DevCodeOutput,
  DevErrorBanner,
  DevSuccessBanner,
} from '../../components/developer/DevCodePanel';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import {
  convertJsonToYaml,
  convertYamlToJson,
  formatYaml,
  SAMPLE_YAML,
  validateYaml,
  type YamlErrorInfo,
  type YamlIndentOption,
} from '../../services/developer/yamlService';
import type { ToolDefinition } from '../../types/tool';

export default function YamlFormatterTool({ tool }: { tool: ToolDefinition }) {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [outputFormat, setOutputFormat] = useState<'yaml' | 'json'>('yaml');
  const [indent, setIndent] = useState<YamlIndentOption>(2);
  const [error, setError] = useState<YamlErrorInfo | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleAction = (mode: 'format' | 'validate' | 'yaml-to-json' | 'json-to-yaml') => {
    setError(null);
    setStatusMessage(null);

    const result =
      mode === 'format'
        ? formatYaml(input, indent)
        : mode === 'validate'
          ? validateYaml(input)
          : mode === 'yaml-to-json'
            ? convertYamlToJson(input, indent)
            : convertJsonToYaml(input, indent);

    if (!result.ok) {
      setError(result.error ?? { message: 'Invalid YAML or JSON input.' });
      return;
    }

    if (mode === 'validate') {
      setStatusMessage('Valid YAML 1.2 document verified safely in browser memory.');
      return;
    }

    setOutput(result.output ?? '');
    if (mode === 'yaml-to-json') {
      setOutputFormat('json');
      setStatusMessage(`Converted YAML to JSON (${indent}-space indent).`);
    } else if (mode === 'json-to-yaml') {
      setOutputFormat('yaml');
      setStatusMessage(`Converted JSON to YAML (${indent}-space indent).`);
    } else {
      setOutputFormat('yaml');
      setStatusMessage(`Formatted valid YAML (${indent}-space indent).`);
    }
  };

  return (
    <ToolWorkspace
      tool={tool}
      workspaceOverride={
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex items-center gap-2">
              <label
                htmlFor="yaml-indent"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Indent
              </label>
              <select
                id="yaml-indent"
                value={String(indent)}
                onChange={(e) => setIndent(e.target.value === '4' ? 4 : 2)}
                className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="2">2 spaces</option>
                <option value="4">4 spaces</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleAction('format')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-indigo-700 px-4 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
              >
                <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                Format YAML
              </button>
              <button
                type="button"
                onClick={() => handleAction('validate')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Validate
              </button>
              <button
                type="button"
                onClick={() => handleAction('yaml-to-json')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
                YAML → JSON
              </button>
              <button
                type="button"
                onClick={() => handleAction('json-to-yaml')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
                JSON → YAML
              </button>
            </div>
          </div>

          {error && (
            <DevErrorBanner
              title="YAML Syntax Error"
              message={error.message}
              line={error.line}
              column={error.column}
            />
          )}

          {statusMessage && !error && <DevSuccessBanner title="Success" detail={statusMessage} />}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <DevCodeEditor
              label="YAML or JSON Input"
              value={input}
              onChange={(next) => {
                setInput(next);
                setError(null);
              }}
              placeholder="Paste YAML (or JSON to convert to YAML) here..."
              acceptFileTypes=".yaml,.yml,.json,text/yaml,application/json"
              onLoadExample={() => {
                setInput(SAMPLE_YAML);
                setError(null);
                setStatusMessage(null);
              }}
              onFileError={(msg) => setError({ message: msg })}
            />

            <DevCodeOutput
              label={outputFormat === 'json' ? 'JSON Output' : 'Formatted YAML Output'}
              value={output}
              placeholder="Formatted YAML or converted JSON will appear here."
              downloadFileName={outputFormat === 'json' ? 'converted.json' : 'formatted.yaml'}
              downloadMimeType={
                outputFormat === 'json'
                  ? 'application/json;charset=utf-8'
                  : 'text/yaml;charset=utf-8'
              }
            />
          </div>
        </div>
      }
    />
  );
}
