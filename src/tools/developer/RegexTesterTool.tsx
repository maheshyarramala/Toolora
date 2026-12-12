import { Play, ShieldAlert, Square, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DevErrorBanner, DevSuccessBanner } from '../../components/developer/DevCodePanel';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import { explainRegexPattern } from '../../services/developer/developerAdvancedService';
import {
  REGEX_EXAMPLE_PRESETS,
  testRegexSafely,
  type RegexFlag,
  type RegexMatchItem,
  type RegexTestResult,
} from '../../services/developer/regexService';
import type { ToolDefinition } from '../../types/tool';

const ALL_FLAGS: Array<{ flag: RegexFlag; label: string; description: string }> = [
  { flag: 'g', label: 'g', description: 'Global (all matches)' },
  { flag: 'i', label: 'i', description: 'Case-insensitive' },
  { flag: 'm', label: 'm', description: 'Multiline (^ and $)' },
  { flag: 's', label: 's', description: 'Dot matches newline' },
  { flag: 'u', label: 'u', description: 'Unicode mode' },
];

interface HighlightSegment {
  text: string;
  isMatch: boolean;
  matchIndex?: number;
}

function buildHighlightSegments(text: string, matches: RegexMatchItem[]): HighlightSegment[] {
  if (!text) return [];
  if (matches.length === 0) return [{ text, isMatch: false }];

  const segments: HighlightSegment[] = [];
  let cursor = 0;

  // Limit inline mark rendering to first 500 matches for crisp DOM performance
  const visibleMatches = matches.slice(0, 500);
  for (let i = 0; i < visibleMatches.length; i += 1) {
    const match = visibleMatches[i];
    if (match.index < cursor) continue;
    if (match.index > cursor) {
      segments.push({ text: text.slice(cursor, match.index), isMatch: false });
    }
    if (match.length > 0) {
      segments.push({
        text: text.slice(match.index, match.endIndex),
        isMatch: true,
        matchIndex: i + 1,
      });
    }
    cursor = Math.max(cursor, match.endIndex);
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), isMatch: false });
  }

  return segments;
}

export default function RegexTesterTool({ tool }: { tool: ToolDefinition }) {
  const [pattern, setPattern] = useState(REGEX_EXAMPLE_PRESETS[0].pattern);
  const [flags, setFlags] = useState<RegexFlag[]>(REGEX_EXAMPLE_PRESETS[0].flags);
  const [testString, setTestString] = useState(REGEX_EXAMPLE_PRESETS[0].sampleText);
  const [result, setResult] = useState<RegexTestResult | null>(null);
  const [running, setRunning] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const flagString = flags.join('');

  const toggleFlag = (flag: RegexFlag) => {
    setFlags((prev) => (prev.includes(flag) ? prev.filter((item) => item !== flag) : [...prev, flag]));
  };

  const handleRun = async () => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setRunning(true);
    try {
      const next = await testRegexSafely(pattern, flagString, testString, {
        timeoutMs: 1500,
        signal: controller.signal,
      });
      if (!controller.signal.aborted || next.cancelled) {
        setResult(next);
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        setRunning(false);
      }
    }
  };

  const handleCancel = () => {
    abortControllerRef.current?.abort();
    setRunning(false);
  };

  const segments = useMemo(
    () => buildHighlightSegments(testString, result?.ok ? result.matches : []),
    [testString, result],
  );
  const explanation = useMemo(
    () => (pattern ? explainRegexPattern(pattern, flagString) : null),
    [pattern, flagString],
  );

  return (
    <ToolWorkspace
      tool={tool}
      workspaceOverride={
        <div className="space-y-5">
          {/* Example presets */}
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              Examples:
            </span>
            {REGEX_EXAMPLE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setPattern(preset.pattern);
                  setFlags(preset.flags);
                  setTestString(preset.sampleText);
                  setResult(null);
                }}
                className="min-h-[30px] rounded-md border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:text-indigo-300"
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Pattern & Flags */}
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <label
                  htmlFor="regex-pattern-input"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
                >
                  Regular Expression Pattern
                </label>
                <div className="mt-1.5 flex items-center rounded-lg border border-slate-300 bg-slate-50 px-3 font-mono text-sm focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950">
                  <span className="select-none text-slate-400">/</span>
                  <input
                    id="regex-pattern-input"
                    type="text"
                    value={pattern}
                    onChange={(e) => setPattern(e.target.value)}
                    placeholder="Enter regex pattern..."
                    spellCheck={false}
                    className="min-h-[40px] w-full bg-transparent px-1.5 text-slate-900 focus:outline-none dark:text-slate-100"
                  />
                  <span className="select-none text-slate-400">/{flagString}</span>
                </div>
              </div>

              <div className="flex flex-col justify-between lg:col-span-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Flags
                </span>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {ALL_FLAGS.map((item) => {
                    const active = flags.includes(item.flag);
                    return (
                      <button
                        key={item.flag}
                        type="button"
                        aria-pressed={active}
                        title={item.description}
                        onClick={() => toggleFlag(item.flag)}
                        className={`min-h-[40px] min-w-[38px] rounded-lg border font-mono text-xs font-bold transition-colors ${
                          active
                            ? 'border-indigo-600 bg-indigo-600 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
              <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <ShieldAlert className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                Evaluated in an isolated Web Worker with a 1.5s timeout to guard against catastrophic backtracking (ReDoS).
              </p>

              <div className="flex items-center gap-2">
                {running ? (
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-rose-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-rose-700"
                  >
                    <Square className="h-3.5 w-3.5" aria-hidden="true" />
                    Cancel
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleRun}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-indigo-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    Test Regex
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setPattern('');
                    setTestString('');
                    setResult(null);
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear
                </button>
              </div>
            </div>
          </div>

          {result && !result.ok && (
            <DevErrorBanner
              title={result.timedOut ? 'Execution Timed Out (ReDoS Protection)' : 'Regex Error'}
              message={result.error ?? 'Regex evaluation failed.'}
            />
          )}

          {result?.ok && (
            <DevSuccessBanner
              title={`${result.matches.length} ${result.matches.length === 1 ? 'match' : 'matches'} found`}
              detail={`Completed locally in ${result.elapsedMs.toFixed(1)} ms.${result.truncated ? ' Results capped at 2,000 matches to protect browser responsiveness.' : ''}`}
            />
          )}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70">
              <label
                htmlFor="regex-test-string"
                className="border-b border-slate-200 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:text-slate-300"
              >
                Test String
              </label>
              <textarea
                id="regex-test-string"
                value={testString}
                onChange={(e) => setTestString(e.target.value)}
                rows={10}
                spellCheck={false}
                placeholder="Paste text to test against your regular expression..."
                className="w-full resize-y bg-transparent p-4 font-mono text-xs leading-relaxed text-slate-900 focus:outline-none sm:text-[13px] dark:text-slate-100"
              />
            </div>

            <div className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="border-b border-slate-200 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:text-slate-300">
                Highlighted Matches
              </div>
              <div
                aria-label="Highlighted matches preview"
                className="min-h-[210px] whitespace-pre-wrap break-words p-4 font-mono text-xs leading-relaxed text-slate-900 sm:text-[13px] dark:text-slate-100"
              >
                {segments.length === 0 ? (
                  <span className="text-slate-400">Run Test Regex to highlight matches here.</span>
                ) : (
                  segments.map((seg, idx) =>
                    seg.isMatch ? (
                      <mark
                        key={idx}
                        className="rounded bg-amber-200 px-0.5 text-slate-950 dark:bg-amber-400/30 dark:text-amber-100"
                      >
                        {seg.text}
                      </mark>
                    ) : (
                      <span key={idx}>{seg.text}</span>
                    ),
                  )
                )}
              </div>
            </div>
          </div>

          {/* Match Details Table */}
          {result?.ok && result.matches.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70">
              <div className="border-b border-slate-200 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:text-slate-300">
                Match Details &amp; Capture Groups ({result.matches.length})
              </div>
              <div className="max-h-72 overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 dark:bg-slate-900 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-2 font-semibold">#</th>
                      <th className="px-4 py-2 font-semibold">Match</th>
                      <th className="px-4 py-2 font-semibold">Range</th>
                      <th className="px-4 py-2 font-semibold">Capture Groups</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono dark:divide-slate-800">
                    {result.matches.slice(0, 100).map((item, idx) => {
                      const namedEntries = Object.entries(item.namedGroups);
                      return (
                        <tr key={`${item.index}-${idx}`}>
                          <td className="px-4 py-2 text-slate-500 tabular-nums">{idx + 1}</td>
                          <td className="px-4 py-2 font-semibold text-indigo-700 dark:text-indigo-300">
                            {item.value || '(empty string)'}
                          </td>
                          <td className="px-4 py-2 text-slate-600 tabular-nums dark:text-slate-400">
                            {item.index}–{item.endIndex}
                          </td>
                          <td className="px-4 py-2 text-slate-700 dark:text-slate-300">
                            {namedEntries.length > 0 ? (
                              namedEntries
                                .map(([key, val]) => `${key}=${val ?? 'undefined'}`)
                                .join(', ')
                            ) : item.groups.length > 0 ? (
                              item.groups
                                .map((val, groupIdx) => `$${groupIdx + 1}=${val ?? 'undefined'}`)
                                .join(', ')
                            ) : (
                              <span className="text-slate-400">None</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          {explanation && explanation.tokens.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Pattern Explainer ({explanation.tokens.length} tokens)
              </h3>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {explanation.tokens.slice(0, 36).map((item, idx) => (
                  <div
                    key={`${item.token}-${idx}`}
                    className="flex items-start gap-2 rounded-lg border border-slate-100 bg-slate-50/70 p-2 text-xs dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <code className="shrink-0 rounded bg-indigo-100 px-1.5 py-0.5 font-mono font-semibold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
                      {item.token}
                    </code>
                    <span className="text-slate-700 dark:text-slate-300">{item.description}</span>
                  </div>
                ))}
              </div>
              {explanation.flagDescriptions.length > 0 && (
                <div className="mt-3 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  {explanation.flagDescriptions.join(' · ')}
                </div>
              )}
            </div>
          )}
        </div>
      }
    />
  );
}
