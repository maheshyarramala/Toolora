import { describe, expect, it } from 'vitest';
import {
  analyzeCharacters,
  analyzeLines,
  analyzeWords,
  cleanWhitespace,
  convertCase,
  countUtf8Bytes,
  findAndReplaceText,
  generateLoremIpsum,
  removeDuplicateLines,
  reverseText,
  sortTextLines,
  splitGraphemes,
} from '../services/text/textProcessingService';

describe('Phase 7 Text Processing Engines (#66–#75)', () => {
  it('#66 Word Counter counts words, chars, sentences, paragraphs, and reading/speaking times', () => {
    const sample = 'Hello world! How are you today?\n\nThis is a second paragraph.';
    const stats = analyzeWords(sample);
    expect(stats.words).toBe(11);
    expect(stats.sentences).toBe(3);
    expect(stats.paragraphs).toBe(2);
    expect(stats.charactersWithSpaces).toBe(sample.length);
    expect(stats.charactersWithoutSpaces).toBeLessThan(stats.charactersWithSpaces);
    expect(stats.readingTimeMinutes).toBeGreaterThan(0);
    expect(stats.speakingTimeMinutes).toBeGreaterThanOrEqual(stats.readingTimeMinutes);

    const empty = analyzeWords('');
    expect(empty.words).toBe(0);
    expect(empty.readingTimeMinutes).toBe(0);
  });

  it('#67 Character Counter accurately counts Unicode graphemes, UTF-8 bytes, and custom limits', () => {
    const emojiStr = 'Hi 👨‍👩‍👧‍👦 café';
    expect(splitGraphemes('👨‍👩‍👧‍👦')).toHaveLength(1);
    expect(countUtf8Bytes('é')).toBe(2);

    const stats = analyzeCharacters(emojiStr, 5);
    // H, i, ' ', family-emoji, ' ', c, a, f, é = 9 graphemes
    expect(stats.graphemesWithSpaces).toBe(9);
    expect(stats.graphemesWithoutSpaces).toBe(7);
    expect(stats.codeUnits).toBeGreaterThan(stats.graphemesWithSpaces);
    expect(stats.utf8Bytes).toBeGreaterThan(stats.graphemesWithSpaces);
    expect(stats.limit).toBe(5);
    expect(stats.remaining).toBe(-4);
    expect(stats.isOverLimit).toBe(true);
  });

  it('#68 Case Converter handles all 9 casing modes accurately', () => {
    expect(convertCase('hello world', 'upper')).toBe('HELLO WORLD');
    expect(convertCase('HELLO WORLD', 'lower')).toBe('hello world');
    expect(convertCase('hello world from toolora', 'title')).toBe('Hello World From Toolora');
    expect(convertCase('hello world. SECOND sentence! third?', 'sentence')).toBe(
      'Hello world. Second sentence! Third?',
    );
    expect(convertCase('user_profile name-id', 'camel')).toBe('userProfileNameId');
    expect(convertCase('user_profile name-id', 'pascal')).toBe('UserProfileNameId');
    expect(convertCase('userProfileName', 'snake')).toBe('user_profile_name');
    expect(convertCase('userProfileName', 'kebab')).toBe('user-profile-name');
    expect(convertCase('AbC 123', 'toggle')).toBe('aBc 123');
  });

  it('#69 Remove Duplicate Lines preserves order, handles case/trim, and keeps first or last', () => {
    const input = 'Apple\nbanana\n  apple  \nCherry\nBANANA';

    const keepFirst = removeDuplicateLines(input, {
      caseSensitive: false,
      trimWhitespace: true,
      keep: 'first',
    });
    expect(keepFirst.output).toBe('Apple\nbanana\nCherry');
    expect(keepFirst.originalLineCount).toBe(5);
    expect(keepFirst.uniqueLineCount).toBe(3);
    expect(keepFirst.removedCount).toBe(2);

    const keepLast = removeDuplicateLines(input, {
      caseSensitive: false,
      trimWhitespace: true,
      keep: 'last',
    });
    expect(keepLast.output).toBe('apple\nCherry\nBANANA');
    expect(keepLast.removedCount).toBe(2);
  });

  it('#70 Text Sorter supports natural, alphabetical, numeric, reverse, dedup, and blank-line preservation', () => {
    const items = 'Item 10\nItem 2\nItem 1';
    expect(
      sortTextLines(items, {
        mode: 'natural-asc',
        caseSensitive: false,
        removeDuplicates: false,
        preserveBlankLines: false,
      }),
    ).toBe('Item 1\nItem 2\nItem 10');

    expect(
      sortTextLines('30 apples\n5 pears\n100 figs', {
        mode: 'numeric-desc',
        caseSensitive: false,
        removeDuplicates: false,
        preserveBlankLines: false,
      }),
    ).toBe('100 figs\n30 apples\n5 pears');

    expect(
      sortTextLines('Charlie\n\nAlpha\nBravo', {
        mode: 'az',
        caseSensitive: false,
        removeDuplicates: false,
        preserveBlankLines: true,
      }),
    ).toBe('Alpha\n\nBravo\nCharlie');
  });

  it('#71 Find & Replace handles literal, whole-word, regex capture groups, and blocks ReDoS patterns safely', () => {
    const literal = findAndReplaceText('cat scatter Cat', {
      query: 'cat',
      replacement: 'dog',
      caseSensitive: false,
      wholeWord: true,
      useRegex: false,
    });
    expect(literal.valid).toBe(true);
    expect(literal.matchCount).toBe(2);
    expect(literal.previewText).toBe('dog scatter dog');

    const regexCapture = findAndReplaceText('2026-03-15 and 2026-12-01', {
      query: '(\\d{4})-(\\d{2})-(\\d{2})',
      replacement: '$3/$2/$1',
      caseSensitive: true,
      wholeWord: false,
      useRegex: true,
    });
    expect(regexCapture.valid).toBe(true);
    expect(regexCapture.matchCount).toBe(2);
    expect(regexCapture.previewText).toBe('15/03/2026 and 01/12/2026');

    const invalidRegex = findAndReplaceText('hello', {
      query: '[unclosed',
      replacement: '',
      caseSensitive: false,
      wholeWord: false,
      useRegex: true,
    });
    expect(invalidRegex.valid).toBe(false);
    expect(invalidRegex.error).toMatch(/Invalid regular expression/i);

    // Nested quantifier ReDoS guard
    const redos = findAndReplaceText('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa!', {
      query: '(a+)+$',
      replacement: 'x',
      caseSensitive: false,
      wholeWord: false,
      useRegex: true,
    });
    expect(redos.valid).toBe(false);
    expect(redos.error).toMatch(/rejected for safety/i);
  });

  it('#72 Whitespace Cleaner normalizes spaces, tabs, blank lines, and line endings', () => {
    const messy = '   Hello   world\t!\r\n\r\n\r\n  Second   line   \r\n';
    const cleaned = cleanWhitespace(messy, {
      removeLeadingLineSpaces: true,
      removeTrailingLineSpaces: true,
      collapseMultipleSpaces: true,
      removeExtraBlankLines: true,
      trimDocument: true,
      lineEnding: 'lf',
      tabMode: 'single-space',
    });
    expect(cleaned).toBe('Hello world !\n\nSecond line');

    const crlf = cleanWhitespace('a\nb', {
      removeLeadingLineSpaces: false,
      removeTrailingLineSpaces: false,
      collapseMultipleSpaces: false,
      removeExtraBlankLines: false,
      trimDocument: false,
      lineEnding: 'crlf',
      tabMode: 'preserve',
    });
    expect(crlf).toBe('a\r\nb');
  });

  it('#73 Line Counter reports total, non-empty, blank, longest, shortest, and average lengths', () => {
    const stats = analyzeLines('Hi\n   \nToolora\n');
    expect(stats.totalLines).toBe(4);
    expect(stats.nonEmptyLines).toBe(2);
    expect(stats.blankLines).toBe(2);
    expect(stats.longestLineLength).toBe(7);
    expect(stats.shortestNonEmptyLength).toBe(2);
    expect(stats.averageLineLength).toBe(3);
  });

  it('#74 Lorem Ipsum Generator generates requested counts in classic and neutral styles', () => {
    const paras = generateLoremIpsum({ unit: 'paragraphs', count: 3, style: 'classic' });
    expect(paras.split('\n\n')).toHaveLength(3);
    expect(paras).toContain('Lorem ipsum');

    const neutralWords = generateLoremIpsum({ unit: 'words', count: 12, style: 'neutral' });
    expect(neutralWords.split(/\s+/)).toHaveLength(12);
    expect(neutralWords).not.toContain('Lorem ipsum');
  });

  it('#75 Text Reverser reverses text safely without corrupting Unicode emoji / ZWJ sequences', () => {
    expect(reverseText('Hi 👨‍👩‍👧‍👦!', { mode: 'all', preserveLineBreaks: false })).toBe('!👨‍👩‍👧‍👦 iH');
    expect(reverseText('one two three', { mode: 'words', preserveLineBreaks: false })).toBe(
      'three two one',
    );
    expect(reverseText('alpha\nbeta\ngamma', { mode: 'lines', preserveLineBreaks: true })).toBe(
      'gamma\nbeta\nalpha',
    );
    expect(reverseText('hello world', { mode: 'chars-in-words', preserveLineBreaks: false })).toBe(
      'olleh dlrow',
    );
  });

  it('handles large 50,000+ character text smoothly without crashing', () => {
    const big = 'Toolora browser local processing test line.\n'.repeat(1200); // > 52,000 chars
    expect(big.length).toBeGreaterThan(50000);
    const words = analyzeWords(big);
    expect(words.words).toBe(7200);
    const dedup = removeDuplicateLines(big, {
      caseSensitive: true,
      trimWhitespace: true,
      keep: 'first',
    });
    expect(dedup.uniqueLineCount).toBe(2);
  });
});
