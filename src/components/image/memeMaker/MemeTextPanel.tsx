import { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowRight,
  Calendar,
  Circle,
  Copy,
  Highlighter,
  ImagePlus,
  Languages,
  Plus,
  Radio,
  Tag,
  Trash2,
  Type,
} from 'lucide-react';
import {
  MEME_ENGLISH_FONTS,
  MEME_TELUGU_FONTS,
  QUICK_ENGLISH_BADGES,
  QUICK_TELUGU_PHRASES,
} from '../../../services/image/memeFonts';
import type {
  MemeBadgeLayer,
  MemeDocumentState,
  MemeNewsTickerConfig,
  MemeStickerLayer,
  MemeTextLayer,
} from '../../../services/image/memeMakerTypes';
import type { MemeHitTargetKind } from '../../../services/image/memeRenderer';
import { DEFAULT_NEWS_TICKER } from '../../../services/image/memeTemplates';
import { transliterateEnglishToTelugu } from '../../../services/image/teluguTransliterator';

interface MemeTextPanelProps {
  mode: 'photo' | 'video';
  doc: MemeDocumentState;
  selectedTarget: { kind: MemeHitTargetKind; id: string } | null;
  onSelectTarget: (target: { kind: MemeHitTargetKind; id: string } | null) => void;
  onAddTextLayer: (script: 'telugu' | 'english', initialText?: string) => void;
  onUpdateTextLayer: (id: string, patch: Partial<MemeTextLayer>, commitHistory?: boolean) => void;
  onDuplicateTextLayer: (id: string) => void;
  onDeleteTextLayer: (id: string) => void;
  onAddBadge: (label: string, isTelugu?: boolean) => void;
  onUpdateBadge: (id: string, patch: Partial<MemeBadgeLayer>, commitHistory?: boolean) => void;
  onDeleteBadge: (id: string) => void;
  onAddSticker: (kind: MemeStickerLayer['kind'], content: string) => void;
  onUploadStickerImage: (file: File) => void;
  onUpdateSticker: (id: string, patch: Partial<MemeStickerLayer>, commitHistory?: boolean) => void;
  onDeleteSticker: (id: string) => void;
  onUpdateNewsTicker: (patch: Partial<MemeNewsTickerConfig>, commitHistory?: boolean) => void;
}

const POPULAR_EMOJIS = ['😂', '🔥', '😱', '🤯', '💯', '⚡', '👏', '👇'];

function formatTodayBadge(): string {
  const now = new Date();
  return now
    .toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    .toUpperCase();
}

export function MemeTextPanel({
  mode,
  doc,
  selectedTarget,
  onSelectTarget,
  onAddTextLayer,
  onUpdateTextLayer,
  onDuplicateTextLayer,
  onDeleteTextLayer,
  onAddBadge,
  onUpdateBadge,
  onDeleteBadge,
  onAddSticker,
  onUploadStickerImage,
  onUpdateSticker,
  onDeleteSticker,
  onUpdateNewsTicker,
}: MemeTextPanelProps) {
  const [romanInput, setRomanInput] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const activeText =
    (selectedTarget?.kind === 'text'
      ? doc.textLayers.find((l) => l.id === selectedTarget.id)
      : undefined) ?? doc.textLayers[0];

  const activeBadge =
    (selectedTarget?.kind === 'badge'
      ? doc.badges.find((b) => b.id === selectedTarget.id)
      : undefined) ?? doc.badges[0];

  const activeSticker =
    (selectedTarget?.kind === 'sticker'
      ? doc.stickers.find((s) => s.id === selectedTarget.id)
      : undefined) ?? doc.stickers[0];

  const convertedTelugu = romanInput.trim() ? transliterateEnglishToTelugu(romanInput) : '';

  const handleHighlightSelection = () => {
    if (!activeText) return;
    const el = textareaRef.current;
    if (el && el.selectionStart !== el.selectionEnd) {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const selected = activeText.text.slice(start, end);
      const updated = `${activeText.text.slice(0, start)}**${selected}**${activeText.text.slice(end)}`;
      onUpdateTextLayer(activeText.id, { text: updated }, true);
      return;
    }
    const separator = activeText.text.trim() ? ' ' : '';
    onUpdateTextLayer(
      activeText.id,
      { text: `${activeText.text}${separator}**హైలైట్**` },
      true,
    );
  };

  const applyTransliteratedText = (mode: 'append' | 'replace') => {
    if (!convertedTelugu) return;
    if (!activeText) {
      onAddTextLayer('telugu', convertedTelugu);
      setRomanInput('');
      return;
    }
    const nextText =
      mode === 'replace'
        ? convertedTelugu
        : activeText.text.trim()
          ? `${activeText.text} ${convertedTelugu}`
          : convertedTelugu;
    onUpdateTextLayer(activeText.id, { text: nextText }, true);
    setRomanInput('');
  };

  return (
    <div className="space-y-5">
      {/* 1. Text Layers (Telugu & English) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Type className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Text &amp; Telugu Fonts
            </h3>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onAddTextLayer('telugu')}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-blue-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-3 w-3" />
              <span>తెలుగు Text</span>
            </button>
            <button
              type="button"
              onClick={() => onAddTextLayer('english')}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Plus className="h-3 w-3" />
              <span>English</span>
            </button>
          </div>
        </div>

        {/* Offline English -> Telugu Phonetic Transliteration Helper */}
        <div className="space-y-2 rounded-xl border border-blue-200/80 bg-blue-50/50 p-2.5 dark:border-blue-900/50 dark:bg-blue-950/20">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-800 dark:text-blue-300">
              <Languages className="h-3.5 w-3.5" />
              <span>Type English → తెలుగు (Offline)</span>
            </span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">
              e.g. namaskaram mama
            </span>
          </div>
          <input
            type="text"
            aria-label="Type English phonetics for Telugu"
            value={romanInput}
            onChange={(e) => setRomanInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && convertedTelugu) {
                e.preventDefault();
                applyTransliteratedText('append');
              }
            }}
            placeholder="Type e.g. breaking news hyderabad, mass mama..."
            className="w-full rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          {convertedTelugu && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200/80 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {convertedTelugu}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => applyTransliteratedText('append')}
                  className="rounded bg-blue-600 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-blue-700"
                >
                  Insert
                </button>
                <button
                  type="button"
                  onClick={() => applyTransliteratedText('replace')}
                  className="rounded border border-slate-300 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Replace
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Layer selector list */}
        {doc.textLayers.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {doc.textLayers.map((layer, index) => {
              const selected = activeText?.id === layer.id;
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => onSelectTarget({ kind: 'text', id: layer.id })}
                  className={`max-w-[160px] truncate rounded-md border px-2 py-1 text-xs font-medium transition-colors ${
                    selected
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  T{index + 1}: {layer.text.replace(/\*\*/g, '').replace(/\n/g, ' ').slice(0, 18) || 'Empty'}
                </button>
              );
            })}
          </div>
        )}

        {/* Active text editor */}
        {activeText ? (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700/80 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleHighlightSelection}
                title="Wrap selected words in **word** to highlight in accent color"
                className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-300"
              >
                <Highlighter className="h-3 w-3" />
                <span>Highlight **word**</span>
              </button>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onDuplicateTextLayer(activeText.id)}
                  aria-label="Duplicate text layer"
                  className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteTextLayer(activeText.id)}
                  aria-label="Delete text layer"
                  className="rounded p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <textarea
              ref={textareaRef}
              rows={3}
              aria-label="Caption text"
              value={activeText.text}
              onChange={(e) => onUpdateTextLayer(activeText.id, { text: e.target.value }, true)}
              placeholder="Type Telugu (తెలుగు) or English... Use **word** to highlight keywords!"
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:text-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-blue-400 dark:focus:bg-slate-950 dark:focus:text-slate-100"
            />

            {/* Quick Telugu phrases */}
            <div className="space-y-1">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Quick Telugu Meme &amp; News Phrases
              </span>
              <div className="flex flex-wrap gap-1">
                {QUICK_TELUGU_PHRASES.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => onUpdateTextLayer(activeText.id, { text: phrase }, true)}
                    className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700 hover:border-blue-400 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-blue-500"
                  >
                    {phrase.replace(/\*\*/g, '')}
                  </button>
                ))}
              </div>
            </div>

            {/* Font Family Selector (Telugu + English groups) */}
            <label className="block space-y-1 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">Font Family</span>
              <select
                aria-label="Font family"
                value={activeText.fontFamily}
                onChange={(e) => {
                  const chosen = e.target.value;
                  const isTe = MEME_TELUGU_FONTS.some((f) => f.family === chosen);
                  onUpdateTextLayer(
                    activeText.id,
                    {
                      fontFamily: chosen,
                      lineHeight: isTe ? Math.max(activeText.lineHeight, 1.38) : activeText.lineHeight,
                    },
                    true,
                  );
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <optgroup label="Telugu Fonts (తెలుగు ఫాంట్లు)">
                  {MEME_TELUGU_FONTS.map((f) => (
                    <option key={f.family} value={f.family}>
                      {f.label} — {f.styleHint} ({f.sampleText})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="English Creator Fonts">
                  {MEME_ENGLISH_FONTS.map((f) => (
                    <option key={f.family} value={f.family}>
                      {f.label} — {f.styleHint}
                    </option>
                  ))}
                </optgroup>
              </select>
            </label>

            {/* Size, Line Height, Alignment, Style */}
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-0.5 text-[11px]">
                <span className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>Font Size</span>
                  <span className="font-mono tabular-nums">{activeText.fontSize}px</span>
                </span>
                <input
                  type="range"
                  min={18}
                  max={140}
                  value={activeText.fontSize}
                  onChange={(e) =>
                    onUpdateTextLayer(activeText.id, { fontSize: Number(e.target.value) }, false)
                  }
                  onMouseUp={() => onUpdateTextLayer(activeText.id, {}, true)}
                  className="w-full accent-blue-600"
                />
              </label>

              <label className="space-y-0.5 text-[11px]">
                <span className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>Line Height</span>
                  <span className="font-mono tabular-nums">{activeText.lineHeight.toFixed(2)}</span>
                </span>
                <input
                  type="range"
                  min={1.05}
                  max={2.0}
                  step={0.05}
                  value={activeText.lineHeight}
                  onChange={(e) =>
                    onUpdateTextLayer(activeText.id, { lineHeight: Number(e.target.value) }, false)
                  }
                  onMouseUp={() => onUpdateTextLayer(activeText.id, {}, true)}
                  className="w-full accent-blue-600"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-md border border-slate-200 p-0.5 dark:border-slate-700">
                {(
                  [
                    { id: 'left', icon: AlignLeft, label: 'Align left' },
                    { id: 'center', icon: AlignCenter, label: 'Align center' },
                    { id: 'right', icon: AlignRight, label: 'Align right' },
                  ] as const
                ).map(({ id, icon: Icon, label }) => (
                  <button
                    key={id}
                    type="button"
                    aria-label={label}
                    onClick={() => onUpdateTextLayer(activeText.id, { align: id }, true)}
                    className={`rounded p-1.5 ${
                      activeText.align === id
                        ? 'bg-slate-900 text-white dark:bg-blue-600'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateTextLayer(
                      activeText.id,
                      { fontWeight: activeText.fontWeight === '800' ? '400' : '800' },
                      true,
                    )
                  }
                  className={`rounded border px-2 py-1 text-xs font-bold ${
                    activeText.fontWeight === '700' || activeText.fontWeight === '800'
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  B
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateTextLayer(activeText.id, { italic: !activeText.italic }, true)}
                  className={`rounded border px-2 py-1 text-xs italic ${
                    activeText.italic
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  I
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateTextLayer(activeText.id, { uppercase: !activeText.uppercase }, true)}
                  className={`rounded border px-2 py-1 text-[11px] font-semibold ${
                    activeText.uppercase
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  AA
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateTextLayer(activeText.id, { shadowEnabled: !activeText.shadowEnabled }, true)
                  }
                  className={`rounded border px-2 py-1 text-[11px] font-medium ${
                    activeText.shadowEnabled
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  Shadow
                </button>
              </div>
            </div>

            {/* Colors: Text, Highlight (**word**), Outline, Box Fill */}
            <div className="grid grid-cols-4 gap-2 pt-1">
              <label className="flex flex-col gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                <span>Text</span>
                <input
                  type="color"
                  value={activeText.color}
                  onChange={(e) => onUpdateTextLayer(activeText.id, { color: e.target.value }, true)}
                  className="h-7 w-full cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-600"
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                <span>**Highlight**</span>
                <input
                  type="color"
                  aria-label="Highlight keyword color"
                  value={activeText.highlightColor ?? '#fde047'}
                  onChange={(e) =>
                    onUpdateTextLayer(activeText.id, { highlightColor: e.target.value }, true)
                  }
                  className="h-7 w-full cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-600"
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                <span>Outline</span>
                <input
                  type="color"
                  value={activeText.strokeColor}
                  onChange={(e) => onUpdateTextLayer(activeText.id, { strokeColor: e.target.value }, true)}
                  className="h-7 w-full cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-600"
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                <span>Box Fill</span>
                <div className="flex items-center gap-1">
                  <input
                    type="color"
                    value={activeText.backgroundColor === 'transparent' ? '#0f172a' : activeText.backgroundColor}
                    onChange={(e) =>
                      onUpdateTextLayer(activeText.id, { backgroundColor: e.target.value }, true)
                    }
                    className="h-7 flex-1 cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-600"
                  />
                  {activeText.backgroundColor !== 'transparent' && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateTextLayer(activeText.id, { backgroundColor: 'transparent' }, true)
                      }
                      title="Remove text background box"
                      className="rounded border border-slate-200 px-1 py-1 text-[10px] text-slate-500 hover:text-red-600 dark:border-slate-700"
                    >
                      ×
                    </button>
                  )}
                </div>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-0.5 text-[11px]">
                <span className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>Outline Width</span>
                  <span className="font-mono tabular-nums">{activeText.strokeWidth}px</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={18}
                  value={activeText.strokeWidth}
                  onChange={(e) =>
                    onUpdateTextLayer(activeText.id, { strokeWidth: Number(e.target.value) }, false)
                  }
                  onMouseUp={() => onUpdateTextLayer(activeText.id, {}, true)}
                  className="w-full accent-blue-600"
                />
              </label>

              <label className="space-y-0.5 text-[11px]">
                <span className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>Box Width</span>
                  <span className="font-mono tabular-nums">{Math.round(activeText.maxWidth * 100)}%</span>
                </span>
                <input
                  type="range"
                  min={25}
                  max={96}
                  value={Math.round(activeText.maxWidth * 100)}
                  onChange={(e) =>
                    onUpdateTextLayer(activeText.id, { maxWidth: Number(e.target.value) / 100 }, false)
                  }
                  onMouseUp={() => onUpdateTextLayer(activeText.id, {}, true)}
                  className="w-full accent-blue-600"
                />
              </label>
            </div>

            {mode === 'video' && (
              <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                <label className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                  <span>Show From (sec)</span>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    step={0.5}
                    value={activeText.startSec ?? 0}
                    onChange={(e) =>
                      onUpdateTextLayer(
                        activeText.id,
                        { startSec: Math.max(0, Number(e.target.value) || 0) },
                        true,
                      )
                    }
                    className="w-full rounded-md border border-slate-300 bg-slate-50 px-2 py-1 font-mono text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </label>
                <label className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                  <span>Hide At (0 = full clip)</span>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    step={0.5}
                    value={activeText.endSec ?? 0}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value) || 0);
                      onUpdateTextLayer(
                        activeText.id,
                        { endSec: val > 0 ? val : undefined },
                        true,
                      );
                    }}
                    className="w-full rounded-md border border-slate-300 bg-slate-50 px-2 py-1 font-mono text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </label>
              </div>
            )}
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-slate-200 p-3 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
            Click “తెలుగు Text” or “English” above to add a caption.
          </p>
        )}
      </section>

      {/* 2. News Ribbons & Badges */}
      <section className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
        <div className="flex items-center gap-1.5">
          <Tag className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            News Ribbons, LIVE &amp; Date Badges
          </h3>
        </div>

        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => onAddBadge('● LIVE', false)}
            className="inline-flex items-center gap-1 rounded border border-red-300 bg-red-600 px-2 py-1 text-[10px] font-bold tracking-wide text-white hover:bg-red-700"
          >
            <Radio className="h-3 w-3" />
            <span>+ LIVE</span>
          </button>
          <button
            type="button"
            onClick={() => onAddBadge(formatTodayBadge(), false)}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-800 px-2 py-1 text-[10px] font-semibold tracking-wide text-white hover:bg-slate-700 dark:border-slate-600"
          >
            <Calendar className="h-3 w-3" />
            <span>+ Today’s Date</span>
          </button>
          {QUICK_ENGLISH_BADGES.slice(0, 5).map((label) => (
            <button
              key={label}
              type="button"
              onClick={() => onAddBadge(label, false)}
              className="rounded border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold tracking-wide text-slate-700 hover:border-red-400 hover:bg-red-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              + {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onAddBadge('బ్రేకింగ్ న్యూస్', true)}
            className="rounded border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            + బ్రేకింగ్ న్యూస్
          </button>
          <button
            type="button"
            onClick={() => onAddBadge('తాజా వార్త', true)}
            className="rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
          >
            + తాజా వార్త
          </button>
        </div>

        {activeBadge && (
          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700/80 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1">
                {doc.badges.map((b, idx) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onSelectTarget({ kind: 'badge', id: b.id })}
                    className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                      activeBadge.id === b.id
                        ? 'bg-red-600 text-white'
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    #{idx + 1} {b.text.slice(0, 12)}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onDeleteBadge(activeBadge.id)}
                aria-label="Delete badge"
                className="rounded p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <input
              type="text"
              aria-label="Badge label"
              value={activeBadge.text}
              onChange={(e) => onUpdateBadge(activeBadge.id, { text: e.target.value }, true)}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />

            <div className="grid grid-cols-3 gap-2">
              <label className="flex flex-col gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                <span>Ribbon Fill</span>
                <input
                  type="color"
                  value={activeBadge.backgroundColor}
                  onChange={(e) =>
                    onUpdateBadge(activeBadge.id, { backgroundColor: e.target.value }, true)
                  }
                  className="h-7 w-full cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-600"
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                <span>Text Color</span>
                <input
                  type="color"
                  value={activeBadge.textColor}
                  onChange={(e) => onUpdateBadge(activeBadge.id, { textColor: e.target.value }, true)}
                  className="h-7 w-full cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-600"
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                <span>Size ({activeBadge.fontSize}px)</span>
                <input
                  type="range"
                  min={18}
                  max={68}
                  value={activeBadge.fontSize}
                  onChange={(e) =>
                    onUpdateBadge(activeBadge.id, { fontSize: Number(e.target.value) }, false)
                  }
                  onMouseUp={() => onUpdateBadge(activeBadge.id, {}, true)}
                  className="mt-1.5 w-full accent-blue-600"
                />
              </label>
            </div>
          </div>
        )}
      </section>

      {/* 3. Meme Stickers, Reaction Cutouts & Callouts */}
      <section className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Stickers &amp; Reaction Cutouts
          </h3>
          <label className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700">
            <ImagePlus className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            <span>Add Photo Sticker</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onUploadStickerImage(file);
                  e.target.value = '';
                }
              }}
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {POPULAR_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => onAddSticker('emoji', emoji)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-base hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
            >
              {emoji}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onAddSticker('circle', 'Highlight')}
            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
          >
            <Circle className="h-3.5 w-3.5" />
            <span>Circle</span>
          </button>
          <button
            type="button"
            onClick={() => onAddSticker('arrow', 'Arrow')}
            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>Arrow</span>
          </button>
        </div>

        {activeSticker && (
          <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700/80 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1">
                {doc.stickers.map((st, idx) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onSelectTarget({ kind: 'sticker', id: st.id })}
                    className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                      activeSticker.id === st.id
                        ? 'bg-slate-900 text-white dark:bg-blue-600'
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    #{idx + 1} {st.kind === 'emoji' ? st.content : st.kind === 'image' ? 'Cutout' : st.kind}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onDeleteSticker(activeSticker.id)}
                aria-label="Delete sticker"
                className="rounded p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-0.5 text-[11px]">
                <span className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>Size</span>
                  <span className="font-mono tabular-nums">{activeSticker.size}px</span>
                </span>
                <input
                  type="range"
                  min={36}
                  max={420}
                  value={activeSticker.size}
                  onChange={(e) =>
                    onUpdateSticker(activeSticker.id, { size: Number(e.target.value) }, false)
                  }
                  onMouseUp={() => onUpdateSticker(activeSticker.id, {}, true)}
                  className="w-full accent-blue-600"
                />
              </label>

              <label className="space-y-0.5 text-[11px]">
                <span className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>Rotate</span>
                  <span className="font-mono tabular-nums">{activeSticker.rotation}°</span>
                </span>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={activeSticker.rotation}
                  onChange={(e) =>
                    onUpdateSticker(activeSticker.id, { rotation: Number(e.target.value) }, false)
                  }
                  onMouseUp={() => onUpdateSticker(activeSticker.id, {}, true)}
                  className="w-full accent-blue-600"
                />
              </label>
            </div>

            {activeSticker.kind === 'image' && (
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={Boolean(activeSticker.stickerBorder)}
                  onChange={(e) =>
                    onUpdateSticker(activeSticker.id, { stickerBorder: e.target.checked }, true)
                  }
                  className="h-4 w-4 rounded accent-blue-600"
                />
                <span>White Sticker Frame &amp; Shadow</span>
              </label>
            )}

            {(activeSticker.kind === 'circle' || activeSticker.kind === 'arrow') && (
              <label className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                <span>Callout Color</span>
                <input
                  type="color"
                  value={activeSticker.color}
                  onChange={(e) => onUpdateSticker(activeSticker.id, { color: e.target.value }, true)}
                  className="h-7 w-12 cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-600"
                />
              </label>
            )}
          </div>
        )}
      </section>

      {/* 4. Animated Scrolling News Ticker (Telugu & English) */}
      <section className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Scrolling News Ticker
          </h3>
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={Boolean(doc.newsTicker?.enabled)}
              onChange={(e) => onUpdateNewsTicker({ enabled: e.target.checked }, true)}
              className="h-4 w-4 rounded accent-blue-600"
            />
            <span>Enable Ticker</span>
          </label>
        </div>

        {doc.newsTicker?.enabled && (
          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700/80 dark:bg-slate-900">
            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                <span>Tag Label</span>
                <input
                  type="text"
                  value={doc.newsTicker.label ?? DEFAULT_NEWS_TICKER.label}
                  onChange={(e) => onUpdateNewsTicker({ label: e.target.value }, true)}
                  className="w-full rounded-md border border-slate-300 bg-slate-50 px-2 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </label>
              <label className="col-span-2 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                <span>Scroll Speed ({doc.newsTicker.speedPxPerSec}px/s)</span>
                <input
                  type="range"
                  min={40}
                  max={280}
                  value={doc.newsTicker.speedPxPerSec}
                  onChange={(e) =>
                    onUpdateNewsTicker({ speedPxPerSec: Number(e.target.value) }, false)
                  }
                  onMouseUp={() => onUpdateNewsTicker({}, true)}
                  className="mt-1.5 w-full accent-blue-600"
                />
              </label>
            </div>

            <textarea
              rows={2}
              aria-label="Scrolling news ticker text"
              value={doc.newsTicker.text}
              onChange={(e) => onUpdateNewsTicker({ text: e.target.value }, true)}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />

            <div className="grid grid-cols-3 gap-2">
              <label className="flex flex-col gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                <span>Bar Fill</span>
                <input
                  type="color"
                  value={doc.newsTicker.backgroundColor}
                  onChange={(e) => onUpdateNewsTicker({ backgroundColor: e.target.value }, true)}
                  className="h-7 w-full cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-600"
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                <span>Tag Color</span>
                <input
                  type="color"
                  value={doc.newsTicker.accentColor}
                  onChange={(e) => onUpdateNewsTicker({ accentColor: e.target.value }, true)}
                  className="h-7 w-full cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-600"
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                <span>Text</span>
                <input
                  type="color"
                  value={doc.newsTicker.textColor}
                  onChange={(e) => onUpdateNewsTicker({ textColor: e.target.value }, true)}
                  className="h-7 w-full cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-600"
                />
              </label>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
