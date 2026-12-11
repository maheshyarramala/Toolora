import { describe, expect, it } from 'vitest';
import {
  formatCss,
  formatHtml,
  formatJavaScript,
  minifyCss,
  minifyHtml,
  minifyJavaScript,
} from '../services/developer/codeFormatService';
import { computeTextDiff, computeTextDiffSync } from '../services/developer/diffService';
import { hashFile, hashText } from '../services/developer/hashService';
import { formatJson, minifyJson, processJsonAsync, validateJson } from '../services/developer/jsonService';
import { decodeJwt, SAMPLE_JWT } from '../services/developer/jwtService';
import { buildStandaloneHtmlDocument, renderSafeMarkdown } from '../services/developer/markdownService';
import { executeRegexMatches, testRegexSafely } from '../services/developer/regexService';
import { formatSqlQuery } from '../services/developer/sqlService';
import {
  convertDateStringToUnix,
  convertUnixTimestamp,
} from '../services/developer/timestampService';
import { decodeUrlValue, encodeUrlValue } from '../services/developer/urlService';
import {
  formatUuidsAsCsv,
  formatUuidsAsTxt,
  generateBulkUuids,
  generateUuidV4,
  generateUuidV4FromRandomValues,
  UUID_V4_CANONICAL_REGEX,
} from '../services/developer/uuidService';
import { formatXml, minifyXml, validateXml } from '../services/developer/xmlService';
import {
  convertJsonToYaml,
  convertYamlToJson,
  formatYaml,
  validateYaml,
} from '../services/developer/yamlService';
import type { WorkerLike } from '../workers/workerClient';

describe('Phase 5 Developer Services — Comprehensive Unit & Security Tests', () => {
  /* ------------------------------------------------------------------------ */
  /* #25 JSON Formatter & Validator                                           */
  /* ------------------------------------------------------------------------ */
  describe('#25 JSON Service', () => {
    it('formats, sorts keys, minifies, and validates valid JSON', async () => {
      const raw = '{"z":1,"a":{"d":4,"b":[2,3]}}';
      const formatted = formatJson(raw, { indent: 2, sortKeys: true });
      expect(formatted.valid).toBe(true);
      expect(formatted.output).toBe(
        '{\n  "a": {\n    "b": [\n      2,\n      3\n    ],\n    "d": 4\n  },\n  "z": 1\n}',
      );
      expect(formatted.stats?.keyCount).toBe(4);

      const minified = minifyJson(formatted.output ?? '');
      expect(minified.valid).toBe(true);
      expect(minified.output).toBe('{"a":{"b":[2,3],"d":4},"z":1}');

      // Large JSON payload check (5,000 objects)
      const large = JSON.stringify(
        Array.from({ length: 5000 }, (_, idx) => ({ id: idx, active: idx % 2 === 0 })),
      );
      const largeRes = await processJsonAsync(large, 'validate');
      expect(largeRes.valid).toBe(true);
      expect(largeRes.stats?.keyCount).toBe(10000);
    });

    it('reports line/column or clear syntax error on invalid JSON and empty input', () => {
      expect(validateJson('').valid).toBe(false);
      const invalid = formatJson('{\n  "a": 1,\n  "b": [1, 2,]\n}');
      expect(invalid.valid).toBe(false);
      expect(invalid.error?.message).toBeTruthy();
    });
  });

  /* ------------------------------------------------------------------------ */
  /* #26 XML Formatter & Validator                                            */
  /* ------------------------------------------------------------------------ */
  describe('#26 XML Service', () => {
    it('validates, formats, and minifies XML while preserving declarations, namespaces, and CDATA', () => {
      const xml =
        '<?xml version="1.0" encoding="UTF-8"?><root xmlns:x="https://example.com"><x:item id="1"><![CDATA[<raw>&</raw>]]></x:item></root>';
      const formatted = formatXml(xml, 2);
      expect(formatted.valid).toBe(true);
      expect(formatted.output).toContain('<?xml version="1.0" encoding="UTF-8"?>');
      expect(formatted.output).toContain('xmlns:x="https://example.com"');
      expect(formatted.output).toContain('<![CDATA[<raw>&</raw>]]>');
      expect(formatted.rootTag).toBe('root');

      const minified = minifyXml(formatted.output ?? '');
      expect(minified.valid).toBe(true);
      expect(minified.output).not.toContain('\n');
    });

    it('rejects malformed XML and blocks <!ENTITY> declarations', () => {
      const broken = validateXml('<root><unclosed></root>');
      expect(broken.valid).toBe(false);
      expect(broken.error?.message).toBeTruthy();

      const xxe = validateXml('<!DOCTYPE foo [<!ENTITY xxe "secret">]><root>&xxe;</root>');
      expect(xxe.valid).toBe(false);
      expect(xxe.error?.message).toMatch(/ENTITY/i);
    });
  });

  /* ------------------------------------------------------------------------ */
  /* #27 HTML, #28 CSS, #29 JavaScript Formatter & Minifier                   */
  /* ------------------------------------------------------------------------ */
  describe('#27 HTML, #28 CSS & #29 JavaScript Services', () => {
    it('formats and minifies HTML without losing <pre> whitespace or executing scripts', async () => {
      const html = '<div><p>Hello</p><pre>  keep   spaces  </pre><script>window.__xss=1</script></div>';
      const formatted = await formatHtml(html, 2);
      expect(formatted.ok).toBe(true);
      expect(formatted.output).toContain('\n');
      expect((window as unknown as Record<string, unknown>).__xss).toBeUndefined();

      const minified = await minifyHtml(formatted.output ?? '');
      expect(minified.ok).toBe(true);
      expect(minified.output).toContain('<pre>  keep   spaces  </pre>');
      expect((minified.outputBytes ?? 0)).toBeLessThan(formatted.outputBytes ?? 0);
    });

    it('formats and minifies CSS preserving @media queries and calc(), and rejects broken CSS', async () => {
      const css =
        '.box{padding:calc(1rem + 4px);color:#111;} @media screen and (max-width: 600px){.box{padding:8px;}}';
      const formatted = await formatCss(css, 2);
      expect(formatted.ok).toBe(true);
      expect(formatted.output).toContain('@media');

      const minified = await minifyCss(formatted.output ?? '');
      expect(minified.ok).toBe(true);
      expect(minified.output).toContain('calc(1rem + 4px)');
      expect(minified.output).toContain('@media screen and (max-width:600px)');

      const broken = await formatCss('.broken { color: red');
      expect(broken.ok).toBe(false);
      expect(broken.error?.message).toBeTruthy();
    });

    it('formats JavaScript with Prettier and minifies with Terser without executing code', async () => {
      const js = 'export function add(firstNumber, secondNumber){return firstNumber + secondNumber;}';
      const formatted = await formatJavaScript(js, 2);
      expect(formatted.ok).toBe(true);
      expect(formatted.output).toContain('\n');

      const minified = await minifyJavaScript(formatted.output ?? '');
      expect(minified.ok).toBe(true);
      expect((minified.outputBytes ?? 0)).toBeLessThan(formatted.outputBytes ?? 0);

      const broken = await formatJavaScript('function broken( { return 1;');
      expect(broken.ok).toBe(false);
      expect(broken.error?.message).toBeTruthy();
    });
  });

  /* ------------------------------------------------------------------------ */
  /* #30 SQL Formatter                                                        */
  /* ------------------------------------------------------------------------ */
  describe('#30 SQL Formatter Service', () => {
    it('formats SQL clauses with configurable dialect, keyword case, and indent', () => {
      const sql =
        'select u.id, count(o.id) from users u join orders o on o.user_id = u.id group by u.id order by u.id desc;';
      const upper = formatSqlQuery(sql, { language: 'postgresql', keywordCase: 'upper', tabWidth: 2 });
      expect(upper.ok).toBe(true);
      expect(upper.output).toContain('SELECT');
      expect(upper.output).toContain('GROUP BY');
      expect(upper.output).toContain('ORDER BY');

      const lower = formatSqlQuery(sql, { language: 'mysql', keywordCase: 'lower', tabWidth: 4 });
      expect(lower.ok).toBe(true);
      expect(lower.output).toContain('select');
      expect(lower.output).toContain('    ');
    });
  });

  /* ------------------------------------------------------------------------ */
  /* #31 Regex Tester & ReDoS Protection                                      */
  /* ------------------------------------------------------------------------ */
  describe('#31 Regex Tester Service', () => {
    it('extracts matches, indices, flags, and named capture groups', () => {
      const res = executeRegexMatches({
        pattern: '(?<word>[a-z]+)-(?<num>\\d+)',
        flags: 'gi',
        testString: 'Item alpha-10 and BETA-25',
        maxMatches: 100,
      });
      expect(res.ok).toBe(true);
      expect(res.matches).toHaveLength(2);
      expect(res.matches[0].namedGroups).toEqual({ word: 'alpha', num: '10' });
      expect(res.matches[1].namedGroups).toEqual({ word: 'BETA', num: '25' });
    });

    it('rejects invalid regex syntax and terminates timed-out workers (ReDoS protection)', async () => {
      const badSyntax = await testRegexSafely('[unclosed', 'g', 'abc');
      expect(badSyntax.ok).toBe(false);
      expect(badSyntax.error).toBeTruthy();

      // Simulate a hung ReDoS worker that never posts back; verify hard timeout terminates it
      let terminated = false;
      const hangingWorkerFactory = (): WorkerLike => ({
        postMessage: () => {},
        terminate: () => {
          terminated = true;
        },
        addEventListener: () => {},
        removeEventListener: () => {},
      });

      const timedOut = await testRegexSafely('(a+)+$', 'g', 'aaaaaaaaaaaaaaaaaaaaaaaaaaaa!', {
        timeoutMs: 40,
        workerFactory: hangingWorkerFactory,
      });
      expect(timedOut.ok).toBe(false);
      expect(timedOut.timedOut).toBe(true);
      expect(terminated).toBe(true);
    });
  });

  /* ------------------------------------------------------------------------ */
  /* #32 UUID Generator                                                       */
  /* ------------------------------------------------------------------------ */
  describe('#32 UUID Generator Service', () => {
    it('generates valid RFC 4122 v4 UUIDs with both randomUUID and getRandomValues fallback', () => {
      const single = generateUuidV4();
      expect(UUID_V4_CANONICAL_REGEX.test(single)).toBe(true);

      const fallback = generateUuidV4FromRandomValues();
      expect(UUID_V4_CANONICAL_REGEX.test(fallback)).toBe(true);

      const bulk = generateBulkUuids({ count: 200, uppercase: false, hyphens: true });
      expect(bulk).toHaveLength(200);
      expect(new Set(bulk).size).toBe(200);

      const noHyphensUpper = generateBulkUuids({ count: 3, uppercase: true, hyphens: false });
      expect(noHyphensUpper.every((id) => /^[0-9A-F]{32}$/.test(id))).toBe(true);

      expect(formatUuidsAsTxt(['a', 'b'])).toBe('a\nb');
      expect(formatUuidsAsCsv(['a', 'b'])).toBe('index,uuid\n1,a\n2,b');
    });
  });

  /* ------------------------------------------------------------------------ */
  /* #33 Hash Generator (Web Crypto Known-Answer Test Vectors)                */
  /* ------------------------------------------------------------------------ */
  describe('#33 Hash Generator Service', () => {
    it('matches standard NIST SHA-256, SHA-384, and SHA-512 known-answer test vectors', async () => {
      const empty = await hashText('', ['SHA-256']);
      expect(empty.results[0].hex).toBe(
        'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      );

      const hello = await hashText('hello', ['SHA-256', 'SHA-384', 'SHA-512']);
      expect(hello.results.find((r) => r.algorithm === 'SHA-256')?.hex).toBe(
        '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824',
      );
      expect(hello.results.find((r) => r.algorithm === 'SHA-384')?.hex).toBe(
        '59e1748777448c69de6b800d7a33bbfb9ff1b463e44354c3553bcdb9c666fa90125a3c79f90397bdf5f6a13de828684f',
      );
      expect(hello.results.find((r) => r.algorithm === 'SHA-512')?.hex).toBe(
        '9b71d224bd62f3785d96d46ad3ea3d73319bfbc2890caadae2dff72519673ca72323c3d99ba5c11d7c7acc6e14b8c5da0c4663475c2e5c3adef46f73bcdec043',
      );

      const file = new File(['hello'], 'hello.txt', { type: 'text/plain' });
      const fileHash = await hashFile(file, ['SHA-256']);
      expect(fileHash.results[0].hex).toBe(
        '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824',
      );
    });
  });

  /* ------------------------------------------------------------------------ */
  /* #34 URL Encoder & Decoder                                                */
  /* ------------------------------------------------------------------------ */
  describe('#34 URL Encoder & Decoder Service', () => {
    it('encodes and decodes component and full-URL modes and rejects malformed %XX sequences', () => {
      const encodedComp = encodeUrlValue('a=1&b=hello world', 'component');
      expect(encodedComp.ok).toBe(true);
      expect(encodedComp.output).toBe('a%3D1%26b%3Dhello%20world');

      const decodedComp = decodeUrlValue(encodedComp.output ?? '', 'component');
      expect(decodedComp.ok).toBe(true);
      expect(decodedComp.output).toBe('a=1&b=hello world');

      const fullUrl = encodeUrlValue('https://toolora.app/tools?q=hello world', 'full-url');
      expect(fullUrl.output).toBe('https://toolora.app/tools?q=hello%20world');

      const malformed = decodeUrlValue('bad%ZZvalue', 'component');
      expect(malformed.ok).toBe(false);
      expect(malformed.error).toMatch(/Malformed percent-encoding/i);
    });
  });

  /* ------------------------------------------------------------------------ */
  /* #35 JWT Decoder                                                          */
  /* ------------------------------------------------------------------------ */
  describe('#35 JWT Decoder Service', () => {
    it('decodes header, payload, and expiration status while marking signatureVerified=false', () => {
      const active = decodeJwt(SAMPLE_JWT, 1_800_000_000 * 1000);
      expect(active.ok).toBe(true);
      expect(active.signatureVerified).toBe(false);
      expect(active.algorithm).toBe('HS256');
      expect(active.expirationStatus).toBe('active');
      expect(active.payload?.sub).toBe('user_12345');

      const expired = decodeJwt(SAMPLE_JWT, 1_950_000_000 * 1000);
      expect(expired.ok).toBe(true);
      expect(expired.expirationStatus).toBe('expired');

      expect(decodeJwt('only.two').ok).toBe(false);
      expect(decodeJwt('!!!.@@@.###').ok).toBe(false);
    });
  });

  /* ------------------------------------------------------------------------ */
  /* #36 Unix Timestamp Converter                                             */
  /* ------------------------------------------------------------------------ */
  describe('#36 Unix Timestamp Converter Service', () => {
    it('auto-detects seconds vs milliseconds, round-trips dates, and rejects invalid ranges', () => {
      const fromSec = convertUnixTimestamp('1700000000', 'auto');
      expect(fromSec.ok).toBe(true);
      expect(fromSec.detectedUnit).toBe('seconds');
      expect(fromSec.iso8601).toBe('2023-11-14T22:13:20.000Z');

      const fromMs = convertUnixTimestamp('1700000000000', 'auto');
      expect(fromMs.ok).toBe(true);
      expect(fromMs.detectedUnit).toBe('milliseconds');
      expect(fromMs.iso8601).toBe('2023-11-14T22:13:20.000Z');

      const toUnix = convertDateStringToUnix('2023-11-14T22:13:20.000Z');
      expect(toUnix.ok).toBe(true);
      expect(toUnix.unixSeconds).toBe(1700000000);
      expect(toUnix.unixMilliseconds).toBe(1700000000000);

      expect(convertUnixTimestamp('not-a-number').ok).toBe(false);
      expect(convertUnixTimestamp('99999999999999999').ok).toBe(false);
    });
  });

  /* ------------------------------------------------------------------------ */
  /* #37 YAML Formatter & Validator                                           */
  /* ------------------------------------------------------------------------ */
  describe('#37 YAML Formatter & Validator Service', () => {
    it('validates, formats, converts YAML <-> JSON, and blocks !!js execution tags', () => {
      const sample = 'name: toolora\nphase: 5\ntags:\n  - dev\n  - local';
      expect(validateYaml(sample).ok).toBe(true);
      expect(formatYaml(sample, 4).output).toContain('    - dev');

      const asJson = convertYamlToJson(sample, 2);
      expect(asJson.ok).toBe(true);
      expect(JSON.parse(asJson.output ?? '{}')).toEqual({
        name: 'toolora',
        phase: 5,
        tags: ['dev', 'local'],
      });

      const backToYaml = convertJsonToYaml(asJson.output ?? '', 2);
      expect(backToYaml.ok).toBe(true);
      expect(backToYaml.output).toContain('name: toolora');

      const badYaml = validateYaml('key: [unclosed');
      expect(badYaml.ok).toBe(false);
      expect(badYaml.error?.line).toBeDefined();

      const unsafeYaml = validateYaml('exploit: !!js/function "function(){ return 1; }"');
      expect(unsafeYaml.ok).toBe(false);
      expect(unsafeYaml.error?.message).toMatch(/blocked/i);
    });
  });

  /* ------------------------------------------------------------------------ */
  /* #38 Markdown Editor & Preview (XSS Security Sanitization)                */
  /* ------------------------------------------------------------------------ */
  describe('#38 Markdown & DOMPurify XSS Sanitization Service', () => {
    it('renders GFM Markdown and strips XSS payloads (<script>, onerror, javascript:, <iframe>)', () => {
      const maliciousMd = [
        '# Heading',
        '',
        '| A | B |',
        '|---|---|',
        '| 1 | 2 |',
        '',
        '<script>alert("xss")</script>',
        '<img src="x" onerror="alert(1)" />',
        '<a href="javascript:alert(1)">Evil Link</a>',
        '<iframe src="https://evil.example"></iframe>',
        '',
        '[Safe Link](https://toolora.app)',
      ].join('\n');

      const { safeHtml } = renderSafeMarkdown(maliciousMd);
      expect(safeHtml).toContain('<h1>Heading</h1>');
      expect(safeHtml).toContain('<table>');
      expect(safeHtml).not.toContain('<script');
      expect(safeHtml).not.toContain('onerror');
      expect(safeHtml).not.toContain('javascript:');
      expect(safeHtml).not.toContain('<iframe');
      expect(safeHtml).toContain('rel="noopener noreferrer"');

      const doc = buildStandaloneHtmlDocument('Test <Title>', safeHtml);
      expect(doc).toContain('<title>Test &lt;Title&gt;</title>');
    });
  });

  /* ------------------------------------------------------------------------ */
  /* #39 Text / Code Diff Checker                                             */
  /* ------------------------------------------------------------------------ */
  describe('#39 Text / Code Diff Service', () => {
    it('computes accurate added, removed, and unchanged counts across unified and side-by-side views', async () => {
      const original = 'line 1\nline 2\nline 3\n';
      const modified = 'line 1\nline 2 changed\nline 3\nline 4\n';

      const diff = computeTextDiffSync({
        originalText: original,
        modifiedText: modified,
        ignoreWhitespace: false,
        ignoreCase: false,
      });

      expect(diff.summary.addedLines).toBe(2);
      expect(diff.summary.removedLines).toBe(1);
      expect(diff.summary.unchangedLines).toBe(2);
      expect(diff.summary.identical).toBe(false);
      expect(diff.patchText).toContain('-line 2');
      expect(diff.patchText).toContain('+line 2 changed');
      expect(diff.sideBySideRows.length).toBeGreaterThan(0);

      // Large 2,000-line diff completes cleanly
      const bigA = Array.from({ length: 2000 }, (_, i) => `row-${i}`).join('\n');
      const bigB = bigA.replace('row-500', 'row-500-updated');
      const bigDiff = await computeTextDiff(bigA, bigB);
      expect(bigDiff.summary.addedLines).toBe(1);
      expect(bigDiff.summary.removedLines).toBe(1);
    });
  });
});
