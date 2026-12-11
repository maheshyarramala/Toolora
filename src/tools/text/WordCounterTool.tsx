import { useMemo, useState } from 'react';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import { TextActionToolbar } from '../../components/text/TextToolShared';
import { analyzeWords } from '../../services/text/textProcessingService';
import type { ToolDefinition } from '../../types/tool';

const SAMPLE_TEXT = `Toolora processes your writing directly in your browser without sending text to external servers.

Good technical writing favors clarity, short sentences, and active verbs. Keep paragraphs focused on one idea so readers can scan quickly and act with confidence!`;

export default function WordCounterTool({ tool }: { tool: ToolDefinition }) {
  const [text, setText] = useState(SAMPLE_TEXT);
  const stats = useMemo(() => analyzeWords(text), [text]);

  return (
    <ToolWorkspace tool={tool} hideResetButton>
      <div className="space-y-4">
        <TextActionToolbar
          onLoadExample={() => setText(SAMPLE_TEXT)}
          onUploadText={setText}
          onClear={() => setText('')}
          onCopy={() => text}
          copyDisabled={!text}
          onDownload={() => text}
          downloadDisabled={!text}
          downloadFileName="word-counter-text.txt"
        />

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
          {[
            { label: 'Words', value: stats.words.toLocaleString(), testId: 'wc-words' },
            { label: 'Chars (incl. spaces)', value: stats.charactersWithSpaces.toLocaleString(), testId: 'wc-chars' },
            { label: 'Chars (no spaces)', value: stats.charactersWithoutSpaces.toLocaleString(), testId: 'wc-chars-no-space' },
            { label: 'Sentences', value: stats.sentences.toLocaleString(), testId: 'wc-sentences' },
            { label: 'Paragraphs', value: stats.paragraphs.toLocaleString(), testId: 'wc-paragraphs' },
            { label: 'Reading (~200 wpm)', value: `${stats.readingTimeMinutes} min`, testId: 'wc-reading' },
            { label: 'Speaking (~130 wpm)', value: `${stats.speakingTimeMinutes} min`, testId: 'wc-speaking' },
          ].map((card) => (
            <div
              key={card.label}
              className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/70"
            >
              <p className="text-[11px] font-semibold text-slate-500">{card.label}</p>
              <p
                data-testid={card.testId}
                className="mt-1 font-mono text-lg font-extrabold text-slate-900 dark:text-white"
              >
                {card.value}
              </p>
            </div>
          ))}
        </div>

        <div>
          <label htmlFor="word-counter-input" className="sr-only">
            Text to analyze
          </label>
          <textarea
            id="word-counter-input"
            rows={12}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste or type your text here to count words, characters, sentences, and paragraphs..."
            className="w-full rounded-xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>
      </div>
    </ToolWorkspace>
  );
}
