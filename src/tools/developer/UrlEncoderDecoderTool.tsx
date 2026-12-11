import { ArrowLeftRight, Link2, Unlock } from 'lucide-react';
import { useState } from 'react';
import {
  DevCodeEditor,
  DevCodeOutput,
  DevErrorBanner,
  DevSuccessBanner,
} from '../../components/developer/DevCodePanel';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import {
  decodeUrlValue,
  encodeUrlValue,
  URL_EXAMPLES,
  type UrlEncodingMode,
} from '../../services/developer/urlService';
import type { ToolDefinition } from '../../types/tool';

export default function UrlEncoderDecoderTool({ tool }: { tool: ToolDefinition }) {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [mode, setMode] = useState<UrlEncodingMode>('component');
  const [plusAsSpace, setPlusAsSpace] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleTransform = (action: 'encode' | 'decode') => {
    setError(null);
    setStatusMessage(null);
    const result =
      action === 'encode'
        ? encodeUrlValue(input, mode)
        : decodeUrlValue(input, mode, { plusAsSpace });

    if (!result.ok) {
      setError(result.error ?? 'URL transformation failed.');
      return;
    }

    setOutput(result.output ?? '');
    setStatusMessage(
      action === 'encode'
        ? `Encoded using ${mode === 'component' ? 'encodeURIComponent' : 'encodeURI'}.`
        : `Decoded using ${mode === 'component' ? 'decodeURIComponent' : 'decodeURI'}.`,
    );
  };

  const handleSwap = () => {
    setInput(output);
    setOutput('');
    setError(null);
    setStatusMessage(null);
  };

  return (
    <ToolWorkspace
      tool={tool}
      workspaceOverride={
        <div className="space-y-5">
          {/* Example quick buttons */}
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              Examples:
            </span>
            {URL_EXAMPLES.map((ex) => (
              <button
                key={ex.label}
                type="button"
                onClick={() => {
                  setInput(ex.value);
                  setMode(ex.mode);
                  setError(null);
                  setStatusMessage(null);
                }}
                className="min-h-[30px] rounded-md border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {ex.label}
              </button>
            ))}
          </div>

          {/* Action bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="url-mode"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Mode
                </label>
                <select
                  id="url-mode"
                  value={mode}
                  onChange={(e) => setMode(e.target.value as UrlEncodingMode)}
                  className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="component">Component (encodeURIComponent)</option>
                  <option value="full-url">Full URL (encodeURI)</option>
                </select>
              </div>

              {mode === 'component' && (
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={plusAsSpace}
                    onChange={(e) => setPlusAsSpace(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Treat + as space on decode
                </label>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleTransform('encode')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-indigo-700 px-4 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                Encode
              </button>
              <button
                type="button"
                onClick={() => handleTransform('decode')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                Decode
              </button>
              <button
                type="button"
                disabled={!output}
                onClick={handleSwap}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                Use Output as Input
              </button>
            </div>
          </div>

          {error && <DevErrorBanner title="URL Encoding / Decoding Error" message={error} />}
          {statusMessage && !error && <DevSuccessBanner title="Success" detail={statusMessage} />}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <DevCodeEditor
              label="Input Text or URL"
              value={input}
              onChange={(next) => {
                setInput(next);
                setError(null);
              }}
              rows={10}
              placeholder="Paste a URL, query parameter, or percent-encoded string..."
            />

            <DevCodeOutput
              label="Encoded / Decoded Result"
              value={output}
              rows={10}
              downloadFileName="url-output.txt"
            />
          </div>
        </div>
      }
    />
  );
}
