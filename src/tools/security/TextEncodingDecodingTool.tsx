import { ArrowLeftRight, Check, Copy, Download, ShieldAlert, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DevErrorBanner } from '../../components/developer/DevCodePanel';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import { useToast } from '../../hooks/useToast';
import { downloadBlob } from '../../services/fileService';
import {
  transformEncodedText,
  type EncodingDirection,
  type EncodingScheme,
} from '../../services/security/encodingService';
import type { ToolWorkspaceProps } from '../../types/tool';

const SCHEMES: { id: EncodingScheme; label: string; sample: string }[] = [
  { id: 'base64', label: 'Base64', sample: 'Hello Toolora! 🌍 UTF-8 safe' },
  { id: 'url', label: 'URL Encoding', sample: 'https://toolora.app/search?q=hello world&lang=en' },
  { id: 'html', label: 'HTML Entities', sample: '<script>alert("Toolora & Friends")</script>' },
  { id: 'unicode', label: 'Unicode Escapes', sample: 'Café 🚀 日本語' },
  { id: 'hex', label: 'Hex (UTF-8)', sample: 'Toolora Security' },
];

export default function TextEncodingDecodingTool({ tool }: ToolWorkspaceProps) {
  const [scheme, setScheme] = useState<EncodingScheme>('base64');
  const [direction, setDirection] = useState<EncodingDirection>('encode');
  const [input, setInput] = useState(SCHEMES[0].sample);

  const [base64UrlSafe, setBase64UrlSafe] = useState(false);
  const [urlFullUri, setUrlFullUri] = useState(false);
  const [htmlEncodeNonAscii, setHtmlEncodeNonAscii] = useState(false);
  const [hexSpaceSeparated, setHexSpaceSeparated] = useState(true);
  const [hexUppercase, setHexUppercase] = useState(false);
  const [copied, setCopied] = useState(false);

  const { showToast } = useToast();

  const computed = useMemo(() => {
    try {
      const result = transformEncodedText(input, scheme, direction, {
        base64UrlSafe,
        urlFullUri,
        htmlEncodeNonAscii,
        hexSpaceSeparated,
        hexUppercase,
      });
      return { result, error: null as string | null };
    } catch (err) {
      return {
        result: null,
        error: err instanceof Error ? err.message : 'Unable to transform input text.',
      };
    }
  }, [
    input,
    scheme,
    direction,
    base64UrlSafe,
    urlFullUri,
    htmlEncodeNonAscii,
    hexSpaceSeparated,
    hexUppercase,
  ]);

  const handleSwap = () => {
    if (!computed.result) return;
    setInput(computed.result.output);
    setDirection((prev) => (prev === 'encode' ? 'decode' : 'encode'));
  };

  const handleCopy = async () => {
    if (!computed.result) return;
    try {
      await navigator.clipboard.writeText(computed.result.output);
      setCopied(true);
      showToast({
        title: 'Output copied',
        description: 'Transformed text copied to clipboard.',
        variant: 'success',
      });
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      showToast({
        title: 'Clipboard unavailable',
        description: 'Select and copy the output text manually.',
        variant: 'error',
      });
    }
  };

  return (
    <ToolWorkspace
      tool={tool}
      workspaceOverride={
        <div className="space-y-5">
          {/* Encoding vs Encryption Distinction */}
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>Encoding is NOT encryption.</strong> Base64, URL, HTML entity, Unicode escape, and Hex transformations are completely reversible without any secret key. Never use encoding to protect passwords, tokens, or confidential data.
            </span>
          </div>

          {/* Scheme + Direction Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex flex-wrap gap-2">
              {SCHEMES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setScheme(s.id)}
                  className={`min-h-[36px] rounded-lg border px-3 text-xs font-semibold transition-colors ${
                    scheme === s.id
                      ? 'border-indigo-600 bg-indigo-700 text-white dark:border-indigo-500 dark:bg-indigo-600'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setDirection('encode')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  direction === 'encode'
                    ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Encode
              </button>
              <button
                type="button"
                onClick={() => setDirection('decode')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  direction === 'decode'
                    ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Decode
              </button>
            </div>
          </div>

          {/* Codec-specific toggles */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-900/50">
            <div className="flex flex-wrap items-center gap-4">
              {scheme === 'base64' && direction === 'encode' && (
                <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={base64UrlSafe}
                    onChange={(e) => setBase64UrlSafe(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  URL-safe Base64URL (replaces +/ and trims =)
                </label>
              )}
              {scheme === 'url' && (
                <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={urlFullUri}
                    onChange={(e) => setUrlFullUri(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  Full URI mode (preserves : / ? &amp; =)
                </label>
              )}
              {scheme === 'html' && direction === 'encode' && (
                <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={htmlEncodeNonAscii}
                    onChange={(e) => setHtmlEncodeNonAscii(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  Encode non-ASCII characters as hex entities
                </label>
              )}
              {scheme === 'hex' && direction === 'encode' && (
                <>
                  <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={hexSpaceSeparated}
                      onChange={(e) => setHexSpaceSeparated(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    Space-separated bytes
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={hexUppercase}
                      onChange={(e) => setHexUppercase(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    Uppercase hex
                  </label>
                </>
              )}
              {scheme === 'unicode' && (
                <span className="text-slate-600 dark:text-slate-400">
                  Uses <code className="font-mono">\uXXXX</code> for BMP and{' '}
                  <code className="font-mono">\u&#123;XXXXX&#125;</code> for emoji / astral code points.
                </span>
              )}
              {direction === 'decode' && scheme !== 'url' && scheme !== 'unicode' && (
                <span className="text-slate-600 dark:text-slate-400">
                  Strict UTF-8 validation enabled. Invalid encodings are reported cleanly.
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const s = SCHEMES.find((item) => item.id === scheme);
                  if (s) {
                    setDirection('encode');
                    setInput(s.sample);
                  }
                }}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Load Example
              </button>
              <button
                type="button"
                disabled={!computed.result}
                onClick={handleSwap}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                Swap
              </button>
              <button
                type="button"
                onClick={() => setInput('')}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear
              </button>
            </div>
          </div>

          {computed.error && <DevErrorBanner title="Encoding / Decoding Error" message={computed.error} />}

          {/* Side-by-side Input & Output */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
                <label
                  htmlFor="encode-input-box"
                  className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
                >
                  Input ({direction === 'encode' ? 'Plain Text' : `${scheme.toUpperCase()} Encoded`})
                </label>
                {computed.result && (
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {computed.result.inputCharCount} chars · {computed.result.inputUtf8Bytes} UTF-8 B
                  </span>
                )}
              </div>
              <textarea
                id="encode-input-box"
                rows={9}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type or paste text to encode or decode..."
                className="w-full flex-1 resize-y bg-transparent p-4 font-mono text-xs leading-relaxed text-slate-900 focus:outline-none dark:text-slate-100"
              />
            </div>

            <div className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2 dark:border-slate-800">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Output ({direction === 'encode' ? `${scheme.toUpperCase()} Encoded` : 'Decoded UTF-8'})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!computed.result}
                    onClick={() => void handleCopy()}
                    className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Copy
                  </button>
                  <button
                    type="button"
                    disabled={!computed.result}
                    onClick={() => {
                      if (!computed.result) return;
                      downloadBlob(
                        new Blob([computed.result.output], { type: 'text/plain;charset=utf-8' }),
                        `toolora-${scheme}-${direction}d.txt`,
                      );
                    }}
                    className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    .txt
                  </button>
                </div>
              </div>
              <pre
                aria-label="Encoded or decoded output"
                className="min-h-[212px] flex-1 overflow-auto whitespace-pre-wrap break-all p-4 font-mono text-xs leading-relaxed text-slate-900 select-all dark:text-slate-100"
              >
                {computed.result ? computed.result.output : ''}
              </pre>
            </div>
          </div>
        </div>
      }
    />
  );
}
