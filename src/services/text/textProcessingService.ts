/**
 * Splits a string into user-perceived Unicode grapheme clusters so emoji,
 * skin-tone modifiers, ZWJ family sequences, and combining marks stay intact.
 */
export function splitGraphemes(text: string): string[] {
  if (!text) return [];
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    return Array.from(segmenter.segment(text), (seg) => seg.segment);
  }
  return Array.from(text);
}

export function countUtf8Bytes(text: string): number {
  if (!text) return 0;
  return new TextEncoder().encode(text).length;
}

// ---------------------------------------------------------------------------
// #66 Word Counter
// ---------------------------------------------------------------------------
export interface WordStats {
  words: number;
  charactersWithSpaces: number;
  charactersWithoutSpaces: number;
  sentences: number;
  paragraphs: number;
  readingTimeMinutes: number;
  speakingTimeMinutes: number;
}

export function analyzeWords(text: string): WordStats {
  const graphemes = splitGraphemes(text);
  const charactersWithSpaces = graphemes.length;
  const charactersWithoutSpaces = graphemes.filter((g) => !/^\s+$/.test(g)).length;

  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;

  const sentences = trimmed
    ? trimmed
        .split(/[.!?]+(?=\s|$)/)
        .map((s) => s.trim())
        .filter(Boolean).length
    : 0;

  const paragraphs = trimmed
    ? trimmed
        .split(/\r?\n\s*\r?\n/)
        .map((p) => p.trim())
        .filter(Boolean).length
    : 0;

  const readingTimeMinutes = words > 0 ? Math.max(0.1, Math.round((words / 200) * 10) / 10) : 0;
  const speakingTimeMinutes = words > 0 ? Math.max(0.1, Math.round((words / 130) * 10) / 10) : 0;

  return {
    words,
    charactersWithSpaces,
    charactersWithoutSpaces,
    sentences,
    paragraphs,
    readingTimeMinutes,
    speakingTimeMinutes,
  };
}

// ---------------------------------------------------------------------------
// #67 Character Counter
// ---------------------------------------------------------------------------
export interface CharacterStats {
  graphemesWithSpaces: number;
  graphemesWithoutSpaces: number;
  codeUnits: number;
  utf8Bytes: number;
  lines: number;
  words: number;
  limit: number | null;
  remaining: number | null;
  isOverLimit: boolean;
}

export const CHARACTER_LIMIT_PRESETS: { label: string; limit: number }[] = [
  { label: 'Preset: Short Post (280)', limit: 280 },
  { label: 'Preset: SMS Segment (160)', limit: 160 },
  { label: 'Preset: Meta Title (60)', limit: 60 },
  { label: 'Preset: Meta Description (155)', limit: 155 },
  { label: 'Preset: Long Caption (2,200)', limit: 2200 },
];

export function analyzeCharacters(text: string, customLimit: number | null): CharacterStats {
  const graphemes = splitGraphemes(text);
  const graphemesWithSpaces = graphemes.length;
  const graphemesWithoutSpaces = graphemes.filter((g) => !/^\s+$/.test(g)).length;
  const utf8Bytes = countUtf8Bytes(text);
  const lines = text.length === 0 ? 0 : text.split(/\r?\n/).length;
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;

  const validLimit =
    customLimit !== null && Number.isFinite(customLimit) && customLimit > 0
      ? Math.floor(customLimit)
      : null;

  const remaining = validLimit !== null ? validLimit - graphemesWithSpaces : null;

  return {
    graphemesWithSpaces,
    graphemesWithoutSpaces,
    codeUnits: text.length,
    utf8Bytes,
    lines,
    words,
    limit: validLimit,
    remaining,
    isOverLimit: remaining !== null && remaining < 0,
  };
}

// ---------------------------------------------------------------------------
// #68 Case Converter
// ---------------------------------------------------------------------------
export type TextCaseMode =
  | 'upper'
  | 'lower'
  | 'title'
  | 'sentence'
  | 'camel'
  | 'pascal'
  | 'snake'
  | 'kebab'
  | 'toggle';

function tokenizeIdentifierWords(text: string): string[] {
  return text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[^a-zA-Z0-9\p{L}\p{N}]+/u)
    .filter(Boolean);
}

export function convertCase(text: string, mode: TextCaseMode): string {
  if (!text) return '';
  switch (mode) {
    case 'upper':
      return text.toUpperCase();
    case 'lower':
      return text.toLowerCase();
    case 'title':
      return text.replace(
        /\b([\p{L}\p{N}])([\p{L}\p{N}'’-]*)/gu,
        (_m, first: string, rest: string) => first.toUpperCase() + rest.toLowerCase(),
      );
    case 'sentence':
      return text
        .toLowerCase()
        .replace(/(^\s*[\p{L}]|[.!?]\s+[\p{L}]|\n\s*[\p{L}])/gu, (match) => match.toUpperCase());
    case 'camel':
      return text
        .split(/\r?\n/)
        .map((line) => {
          const words = tokenizeIdentifierWords(line);
          return words
            .map((w, i) =>
              i === 0
                ? w.toLowerCase()
                : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(),
            )
            .join('');
        })
        .join('\n');
    case 'pascal':
      return text
        .split(/\r?\n/)
        .map((line) =>
          tokenizeIdentifierWords(line)
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
            .join(''),
        )
        .join('\n');
    case 'snake':
      return text
        .split(/\r?\n/)
        .map((line) => tokenizeIdentifierWords(line).map((w) => w.toLowerCase()).join('_'))
        .join('\n');
    case 'kebab':
      return text
        .split(/\r?\n/)
        .map((line) => tokenizeIdentifierWords(line).map((w) => w.toLowerCase()).join('-'))
        .join('\n');
    case 'toggle':
      return splitGraphemes(text)
        .map((ch) => {
          const upper = ch.toUpperCase();
          const lower = ch.toLowerCase();
          if (ch === upper && ch !== lower) return lower;
          if (ch === lower && ch !== upper) return upper;
          return ch;
        })
        .join('');
  }
}

// ---------------------------------------------------------------------------
// #69 Remove Duplicate Lines
// ---------------------------------------------------------------------------
export interface DeduplicateLinesOptions {
  caseSensitive: boolean;
  trimWhitespace: boolean;
  keep: 'first' | 'last';
}

export interface DeduplicateLinesResult {
  output: string;
  originalLineCount: number;
  uniqueLineCount: number;
  removedCount: number;
}

export function removeDuplicateLines(
  text: string,
  options: DeduplicateLinesOptions,
): DeduplicateLinesResult {
  if (!text) {
    return { output: '', originalLineCount: 0, uniqueLineCount: 0, removedCount: 0 };
  }
  const lines = text.split(/\r?\n/);
  const makeKey = (line: string) => {
    const t = options.trimWhitespace ? line.trim() : line;
    return options.caseSensitive ? t : t.toLowerCase();
  };

  let kept: string[] = [];

  if (options.keep === 'first') {
    const seen = new Set<string>();
    for (const line of lines) {
      const key = makeKey(line);
      if (!seen.has(key)) {
        seen.add(key);
        kept.push(options.trimWhitespace ? line.trim() : line);
      }
    }
  } else {
    const seen = new Set<string>();
    const revKept: string[] = [];
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      const line = lines[i];
      const key = makeKey(line);
      if (!seen.has(key)) {
        seen.add(key);
        revKept.push(options.trimWhitespace ? line.trim() : line);
      }
    }
    kept = revKept.reverse();
  }

  return {
    output: kept.join('\n'),
    originalLineCount: lines.length,
    uniqueLineCount: kept.length,
    removedCount: lines.length - kept.length,
  };
}

// ---------------------------------------------------------------------------
// #70 Text Sorter
// ---------------------------------------------------------------------------
export type TextSortMode =
  | 'az'
  | 'za'
  | 'numeric-asc'
  | 'numeric-desc'
  | 'natural-asc'
  | 'natural-desc'
  | 'reverse';

export interface SortTextOptions {
  mode: TextSortMode;
  caseSensitive: boolean;
  removeDuplicates: boolean;
  preserveBlankLines: boolean;
}

export function sortTextLines(text: string, options: SortTextOptions): string {
  if (!text) return '';
  const allLines = text.split(/\r?\n/);
  const nonBlank = allLines.filter((l) => l.trim().length > 0);
  const blankPositions: number[] = [];

  if (options.preserveBlankLines) {
    allLines.forEach((line, idx) => {
      if (line.trim().length === 0) blankPositions.push(idx);
    });
  }

  let working = options.preserveBlankLines ? [...nonBlank] : [...allLines];

  if (options.removeDuplicates) {
    const dedup = removeDuplicateLines(working.join('\n'), {
      caseSensitive: options.caseSensitive,
      trimWhitespace: false,
      keep: 'first',
    });
    working = dedup.output ? dedup.output.split('\n') : [];
  }

  const naturalCollator = new Intl.Collator(undefined, {
    numeric: true,
    sensitivity: options.caseSensitive ? 'variant' : 'base',
  });
  const alphaCollator = new Intl.Collator(undefined, {
    numeric: false,
    sensitivity: options.caseSensitive ? 'variant' : 'base',
  });

  const extractNum = (s: string): number => {
    const match = /-?\d+(?:\.\d+)?/.exec(s);
    return match ? Number(match[0]) : Number.POSITIVE_INFINITY;
  };

  if (options.mode === 'reverse') {
    working.reverse();
  } else {
    working.sort((a, b) => {
      switch (options.mode) {
        case 'az':
          return alphaCollator.compare(a, b);
        case 'za':
          return alphaCollator.compare(b, a);
        case 'natural-asc':
          return naturalCollator.compare(a, b);
        case 'natural-desc':
          return naturalCollator.compare(b, a);
        case 'numeric-asc': {
          const na = extractNum(a);
          const nb = extractNum(b);
          if (na !== nb) return na - nb;
          return alphaCollator.compare(a, b);
        }
        case 'numeric-desc': {
          const na = extractNum(a);
          const nb = extractNum(b);
          if (na !== nb) return nb - na;
          return alphaCollator.compare(b, a);
        }
        default:
          return 0;
      }
    });
  }

  if (!options.preserveBlankLines || options.removeDuplicates) {
    return working.join('\n');
  }

  // Re-insert blank lines at their original positions
  const output: string[] = [];
  const blankSet = new Set(blankPositions);
  let wIdx = 0;
  for (let i = 0; i < allLines.length; i += 1) {
    if (blankSet.has(i)) {
      output.push('');
    } else if (wIdx < working.length) {
      output.push(working[wIdx]);
      wIdx += 1;
    }
  }
  while (wIdx < working.length) {
    output.push(working[wIdx]);
    wIdx += 1;
  }

  return output.join('\n');
}

// ---------------------------------------------------------------------------
// #71 Find & Replace Text (with safe regex guard)
// ---------------------------------------------------------------------------
export interface FindReplaceOptions {
  query: string;
  replacement: string;
  caseSensitive: boolean;
  wholeWord: boolean;
  useRegex: boolean;
}

export interface HighlightSegment {
  text: string;
  isMatch: boolean;
}

export interface FindReplaceResult {
  valid: boolean;
  error?: string;
  matchCount: number;
  previewText: string;
  segments: HighlightSegment[];
  truncatedHighlights: boolean;
}

const MAX_REGEX_PATTERN_LENGTH = 500;
const MAX_MATCHES = 50_000;
const MAX_HIGHLIGHT_SEGMENTS = 1000;

function escapeRegExpLiteral(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Guards against obvious nested-quantifier ReDoS patterns before executing RegExp.
 */
function hasPotentiallyCatastrophicRegex(pattern: string): boolean {
  if (pattern.length > MAX_REGEX_PATTERN_LENGTH) return true;
  // Detect nested quantifiers such as (a+)+, (a*)*, (a+)*, ([a-z]+)+, (.+){2,}
  return /\((?:[^()\\]|\\.)*[+*?]\s*\)[+*?{]/.test(pattern);
}

export function findAndReplaceText(
  text: string,
  options: FindReplaceOptions,
): FindReplaceResult {
  if (!options.query) {
    return {
      valid: true,
      matchCount: 0,
      previewText: text,
      segments: text ? [{ text, isMatch: false }] : [],
      truncatedHighlights: false,
    };
  }

  let regex: RegExp;
  try {
    let source = options.useRegex ? options.query : escapeRegExpLiteral(options.query);
    if (options.useRegex && hasPotentiallyCatastrophicRegex(source)) {
      return {
        valid: false,
        error:
          'Regex pattern rejected for safety (nested quantifiers or pattern length > 500 characters can freeze the browser).',
        matchCount: 0,
        previewText: text,
        segments: [{ text, isMatch: false }],
        truncatedHighlights: false,
      };
    }
    if (options.wholeWord) {
      source = `\\b(?:${source})\\b`;
    }
    const flags = options.caseSensitive ? 'g' : 'gi';
    regex = new RegExp(source, flags);
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? `Invalid regular expression: ${err.message}` : 'Invalid regular expression.',
      matchCount: 0,
      previewText: text,
      segments: [{ text, isMatch: false }],
      truncatedHighlights: false,
    };
  }

  const segments: HighlightSegment[] = [];
  const previewParts: string[] = [];
  let lastIndex = 0;
  let matchCount = 0;
  let truncatedHighlights = false;

  const startTime = performance.now();
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    matchCount += 1;
    if (matchCount > MAX_MATCHES || performance.now() - startTime > 300) {
      return {
        valid: false,
        error: `Search aborted after reaching safety limit (${MAX_MATCHES.toLocaleString()} matches or 300ms timeout). Narrow your pattern and try again.`,
        matchCount,
        previewText: text,
        segments: [{ text, isMatch: false }],
        truncatedHighlights: false,
      };
    }

    const matchText = match[0];
    const matchIndex = match.index;
    const before = text.slice(lastIndex, matchIndex);

    if (segments.length < MAX_HIGHLIGHT_SEGMENTS) {
      if (before) segments.push({ text: before, isMatch: false });
      segments.push({ text: matchText, isMatch: true });
    } else {
      truncatedHighlights = true;
    }

    previewParts.push(before);
    // For regex mode, expand $1..$n capture groups cleanly; for literal mode use raw replacement
    if (options.useRegex) {
      const expanded = options.replacement.replace(/\$([$&`']|\d{1,2})/g, (token, ref: string) => {
        if (ref === '$') return '$';
        if (ref === '&') return matchText;
        if (ref === '`') return text.slice(0, matchIndex);
        if (ref === "'") return text.slice(matchIndex + matchText.length);
        const groupIdx = Number(ref);
        return Number.isInteger(groupIdx) && match && groupIdx < match.length
          ? (match[groupIdx] ?? '')
          : token;
      });
      previewParts.push(expanded);
    } else {
      previewParts.push(options.replacement);
    }

    lastIndex = matchIndex + matchText.length;

    // Prevent infinite loop on zero-width regex matches (e.g. ^ or (?=a))
    if (matchText.length === 0) {
      regex.lastIndex += 1;
      if (regex.lastIndex > text.length) break;
    }
  }

  const tail = text.slice(lastIndex);
  previewParts.push(tail);
  if (tail && segments.length < MAX_HIGHLIGHT_SEGMENTS) {
    segments.push({ text: tail, isMatch: false });
  }

  return {
    valid: true,
    matchCount,
    previewText: previewParts.join(''),
    segments,
    truncatedHighlights,
  };
}

// ---------------------------------------------------------------------------
// #72 Whitespace Cleaner
// ---------------------------------------------------------------------------
export interface WhitespaceCleanerOptions {
  removeLeadingLineSpaces: boolean;
  removeTrailingLineSpaces: boolean;
  collapseMultipleSpaces: boolean;
  removeExtraBlankLines: boolean;
  trimDocument: boolean;
  lineEnding: 'preserve' | 'lf' | 'crlf';
  tabMode: 'preserve' | 'single-space' | 'two-spaces' | 'remove';
}

export function cleanWhitespace(text: string, options: WhitespaceCleanerOptions): string {
  if (!text) return '';
  const hasCrlf = text.includes('\r\n');
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  let lines = normalized.split('\n').map((line) => {
    let out = line;
    if (options.tabMode === 'single-space') out = out.replace(/\t/g, ' ');
    else if (options.tabMode === 'two-spaces') out = out.replace(/\t/g, '  ');
    else if (options.tabMode === 'remove') out = out.replace(/\t/g, '');

    if (options.removeLeadingLineSpaces) out = out.replace(/^[ \t]+/, '');
    if (options.removeTrailingLineSpaces) out = out.replace(/[ \t]+$/, '');
    if (options.collapseMultipleSpaces) out = out.replace(/ {2,}/g, ' ');
    return out;
  });

  if (options.removeExtraBlankLines) {
    const compacted: string[] = [];
    let prevBlank = false;
    for (const line of lines) {
      const isBlank = line.trim().length === 0;
      if (isBlank && prevBlank) continue;
      compacted.push(line);
      prevBlank = isBlank;
    }
    lines = compacted;
  }

  let result = lines.join('\n');
  if (options.trimDocument) {
    result = result.trim();
  }

  const newline =
    options.lineEnding === 'crlf'
      ? '\r\n'
      : options.lineEnding === 'lf'
        ? '\n'
        : hasCrlf
          ? '\r\n'
          : '\n';

  return newline === '\n' ? result : result.replace(/\n/g, newline);
}

// ---------------------------------------------------------------------------
// #73 Line Counter
// ---------------------------------------------------------------------------
export interface LineStats {
  totalLines: number;
  nonEmptyLines: number;
  blankLines: number;
  longestLineLength: number;
  shortestNonEmptyLength: number;
  averageLineLength: number;
}

export function analyzeLines(text: string): LineStats {
  if (text.length === 0) {
    return {
      totalLines: 0,
      nonEmptyLines: 0,
      blankLines: 0,
      longestLineLength: 0,
      shortestNonEmptyLength: 0,
      averageLineLength: 0,
    };
  }

  const lines = text.split(/\r?\n/);
  let nonEmptyLines = 0;
  let blankLines = 0;
  let longest = 0;
  let shortestNonEmpty = Number.POSITIVE_INFINITY;
  let totalChars = 0;

  for (const line of lines) {
    const len = splitGraphemes(line).length;
    totalChars += len;
    if (len > longest) longest = len;
    if (line.trim().length === 0) {
      blankLines += 1;
    } else {
      nonEmptyLines += 1;
      if (len < shortestNonEmpty) shortestNonEmpty = len;
    }
  }

  return {
    totalLines: lines.length,
    nonEmptyLines,
    blankLines,
    longestLineLength: longest,
    shortestNonEmptyLength: nonEmptyLines > 0 ? shortestNonEmpty : 0,
    averageLineLength: Math.round((totalChars / lines.length) * 10) / 10,
  };
}

// ---------------------------------------------------------------------------
// #74 Lorem Ipsum Generator
// ---------------------------------------------------------------------------
export type LoremUnit = 'paragraphs' | 'sentences' | 'words';
export type LoremStyle = 'classic' | 'neutral';

const CLASSIC_SENTENCES = [
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.',
  'Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.',
  'Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.',
  'Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.',
  'Curabitur pretium tincidunt lacus, nulla gravida orci a odio, nullam varius turpis et commodo pharetra.',
  'Praesent dapibus, neque id cursus faucibus, tortor neque egestas augue, eu vulputate magna eros eu erat.',
  'Aliquam erat volutpat, nam dui mi tincidunt quis, accumsan porttitor facilisis luctus metus.',
  'Phasellus ultrices nulla quis nibh, quisque a lectus, donec consectetuer ligula vulputate sem tristique cursus.',
];

const NEUTRAL_SENTENCES = [
  'Clear placeholder copy helps teams evaluate layout hierarchy, spacing, and typography before final writing begins.',
  'Consistent paragraph rhythm makes it easier to inspect line heights across desktop, tablet, and mobile screens.',
  'Structured interface components benefit from realistic sentence lengths rather than repeating a single short phrase.',
  'Designers and engineers can test wrapping behavior, overflow rules, and contrast ratios using balanced sample blocks.',
  'Well-proportioned headings paired with concise supporting sentences improve scanning speed on content-heavy pages.',
  'Always replace sample placeholder text with reviewed production copy prior to publishing a finished website or document.',
  'Testing both short and long text passages ensures cards, tables, and sidebars remain resilient under real-world content.',
  'Readable line lengths between fifty and seventy-five characters reduce eye strain during extended reading sessions.',
];

export function generateLoremIpsum(params: {
  unit: LoremUnit;
  count: number;
  style: LoremStyle;
}): string {
  const safeCount = Math.max(1, Math.min(200, Math.round(params.count || 1)));
  const pool = params.style === 'classic' ? CLASSIC_SENTENCES : NEUTRAL_SENTENCES;

  if (params.unit === 'sentences') {
    const out: string[] = [];
    for (let i = 0; i < safeCount; i += 1) {
      out.push(pool[i % pool.length]);
    }
    return out.join(' ');
  }

  if (params.unit === 'words') {
    const wordsPool = pool.join(' ').split(/\s+/);
    const out: string[] = [];
    for (let i = 0; i < safeCount; i += 1) {
      out.push(wordsPool[i % wordsPool.length]);
    }
    const joined = out.join(' ').replace(/[,;]+$/, '');
    return /[.!?]$/.test(joined) ? joined : `${joined}.`;
  }

  // Paragraphs (3-4 sentences each)
  const paragraphs: string[] = [];
  let cursor = 0;
  for (let p = 0; p < safeCount; p += 1) {
    const sentenceCount = p % 2 === 0 ? 4 : 3;
    const sentences: string[] = [];
    for (let s = 0; s < sentenceCount; s += 1) {
      sentences.push(pool[cursor % pool.length]);
      cursor += 1;
    }
    paragraphs.push(sentences.join(' '));
  }
  return paragraphs.join('\n\n');
}

// ---------------------------------------------------------------------------
// #75 Text Reverser (Unicode grapheme-safe!)
// ---------------------------------------------------------------------------
export type ReverseTextMode = 'all' | 'words' | 'lines' | 'chars-in-words';

export function reverseText(
  text: string,
  options: { mode: ReverseTextMode; preserveLineBreaks: boolean },
): string {
  if (!text) return '';

  const reverseGraphemeString = (str: string) => splitGraphemes(str).reverse().join('');

  if (options.mode === 'lines') {
    return text.split(/\r?\n/).reverse().join('\n');
  }

  if (options.mode === 'all') {
    if (options.preserveLineBreaks) {
      return text
        .split(/\r?\n/)
        .map((line) => reverseGraphemeString(line))
        .join('\n');
    }
    return reverseGraphemeString(text);
  }

  if (options.mode === 'words') {
    const reverseWordsInLine = (line: string) => {
      const tokens = line.split(/(\s+)/);
      const wordIndices: number[] = [];
      const words: string[] = [];
      tokens.forEach((tok, idx) => {
        if (tok && !/^\s+$/.test(tok)) {
          wordIndices.push(idx);
          words.push(tok);
        }
      });
      words.reverse();
      wordIndices.forEach((pos, idx) => {
        tokens[pos] = words[idx];
      });
      return tokens.join('');
    };

    if (options.preserveLineBreaks) {
      return text.split(/\r?\n/).map(reverseWordsInLine).join('\n');
    }
    return reverseWordsInLine(text);
  }

  // chars-in-words
  return text.replace(/[^\s]+/g, (word) => reverseGraphemeString(word));
}

// ---------------------------------------------------------------------------
// Phase 18: Readability, Keyword Density & Unicode Codepoint Inspector
// ---------------------------------------------------------------------------
export interface KeywordDensityEntry {
  word: string;
  count: number;
  densityPercent: number;
}

export interface ReadabilityAndKeywordsResult {
  wordCount: number;
  sentenceCount: number;
  syllableCount: number;
  fleschReadingEase: number;
  fleschKincaidGrade: number;
  readingLevelLabel: string;
  averageWordsPerSentence: number;
  topKeywords: KeywordDensityEntry[];
}

const ENGLISH_STOPWORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'have', 'your', 'will',
  'into', 'about', 'they', 'their', 'there', 'which', 'when', 'what', 'were',
  'been', 'also', 'more', 'most', 'some', 'such', 'than', 'then', 'them', 'only',
  'over', 'very', 'just', 'like', 'make', 'made', 'each', 'other', 'does', 'done',
  'not', 'are', 'was', 'but', 'all', 'can', 'has', 'had', 'her', 'his', 'its',
  'our', 'out', 'who', 'you', 'how', 'why', 'too', 'use', 'using', 'used',
]);

function countWordSyllables(rawWord: string): number {
  const clean = rawWord.toLowerCase().replace(/[^a-z]/g, '');
  if (!clean) return 0;
  if (clean.length <= 3) return 1;
  const trimmed = clean.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const matches = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, matches ? matches.length : 1);
}

export function analyzeReadabilityAndKeywords(text: string): ReadabilityAndKeywordsResult {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      wordCount: 0,
      sentenceCount: 0,
      syllableCount: 0,
      fleschReadingEase: 0,
      fleschKincaidGrade: 0,
      readingLevelLabel: 'No text',
      averageWordsPerSentence: 0,
      topKeywords: [],
    };
  }

  const rawWords = trimmed.split(/\s+/).filter(Boolean);
  const wordCount = rawWords.length;
  const sentenceCount = Math.max(
    1,
    trimmed
      .split(/[.!?]+(?=\s|$)/)
      .map((s) => s.trim())
      .filter(Boolean).length,
  );

  let syllableCount = 0;
  const freq = new Map<string, number>();

  for (const raw of rawWords) {
    syllableCount += countWordSyllables(raw);
    const normalized = raw.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    if (normalized.length >= 3 && !ENGLISH_STOPWORDS.has(normalized)) {
      freq.set(normalized, (freq.get(normalized) ?? 0) + 1);
    }
  }

  const avgWordsPerSentence = wordCount / sentenceCount;
  const avgSyllablesPerWord = wordCount > 0 ? syllableCount / wordCount : 0;

  const rawEase = 206.835 - 1.015 * avgWordsPerSentence - 84.6 * avgSyllablesPerWord;
  const fleschReadingEase = Math.max(0, Math.min(100, Math.round(rawEase * 10) / 10));
  const rawGrade = 0.39 * avgWordsPerSentence + 11.8 * avgSyllablesPerWord - 15.59;
  const fleschKincaidGrade = Math.max(0, Math.round(rawGrade * 10) / 10);

  const readingLevelLabel =
    fleschReadingEase >= 80
      ? 'Easy (Grade 5–6)'
      : fleschReadingEase >= 65
        ? 'Plain English (Grade 7–8)'
        : fleschReadingEase >= 50
          ? 'High School (Grade 9–12)'
          : fleschReadingEase >= 30
            ? 'College / Technical'
            : 'Academic / Dense';

  const topKeywords: KeywordDensityEntry[] = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 10)
    .map(([word, count]) => ({
      word,
      count,
      densityPercent: Math.round((count / wordCount) * 1000) / 10,
    }));

  return {
    wordCount,
    sentenceCount,
    syllableCount,
    fleschReadingEase,
    fleschKincaidGrade,
    readingLevelLabel,
    averageWordsPerSentence: Math.round(avgWordsPerSentence * 10) / 10,
    topKeywords,
  };
}

export interface UnicodeCharInspectionRow {
  index: number;
  grapheme: string;
  codePoints: string;
  utf8Hex: string;
  utf16Units: number;
}

export function inspectUnicodeCharacters(
  text: string,
  maxItems = 120,
): { rows: UnicodeCharInspectionRow[]; totalGraphemes: number; truncated: boolean } {
  const graphemes = splitGraphemes(text);
  if (graphemes.length === 0) {
    return { rows: [], totalGraphemes: 0, truncated: false };
  }
  const encoder = new TextEncoder();
  const limit = Math.max(1, Math.min(maxItems, graphemes.length));
  const rows: UnicodeCharInspectionRow[] = [];

  for (let i = 0; i < limit; i += 1) {
    const grapheme = graphemes[i];
    const cps: string[] = [];
    for (const ch of grapheme) {
      const cp = ch.codePointAt(0);
      if (cp !== undefined) {
        cps.push(`U+${cp.toString(16).toUpperCase().padStart(4, '0')}`);
      }
    }
    const bytes = encoder.encode(grapheme);
    const utf8Hex = Array.from(bytes)
      .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
      .join(' ');

    rows.push({
      index: i + 1,
      grapheme,
      codePoints: cps.join(' '),
      utf8Hex,
      utf16Units: grapheme.length,
    });
  }

  return {
    rows,
    totalGraphemes: graphemes.length,
    truncated: graphemes.length > limit,
  };
}
