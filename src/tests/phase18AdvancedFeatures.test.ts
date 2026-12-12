import { describe, expect, it, beforeEach } from 'vitest';
import { deduplicateBatchFileName } from '../hooks/useBatchProcessor';
import {
  addComputedColumn,
  applyMultiFiltersAndSort,
  evaluateSafeArithmeticFormula,
  findDuplicateRowsByColumns,
  findReplaceDataset,
  mergeDatasetColumns,
  normalizeColumnValues,
  normalizeDataset,
  splitDatasetColumn,
} from '../services/data/advancedDataService';
import { buildChartSvg, type ChartKind } from '../services/data/dataChartService';
import {
  diffJsonValues,
  evaluateJsonPath,
  generateTypeScriptFromJson,
  jsonToXml,
  validateJsonAgainstSchema,
  xmlToJson,
} from '../services/data/jsonXmlQueryService';
import {
  buildSandboxedPlaygroundSrcDoc,
  explainRegexPattern,
  validateSqlStructure,
} from '../services/developer/developerAdvancedService';
import { inspectX509Certificate } from '../services/security/certificateInspectorService';
import {
  auditHtmlSource,
  exportSeoAuditCsv,
  exportSeoAuditPdf,
  validateRobotsTxt,
  validateSitemapXml,
} from '../services/seo/seoStudioService';
import {
  calculateCashFlowSummary,
  calculateCommercialTotals,
  clearAllNamedBusinessTemplates,
  createEmptyInvoice,
  deleteNamedBusinessTemplate,
  listNamedBusinessTemplates,
  saveNamedBusinessTemplate,
} from '../services/business/businessDocTypes';
import {
  aggregateAmortizationByYear,
  calcInflationAdjustedMinor,
  calcLoanEmi,
  calcMultiItemGstBreakdown,
  simulateLoanPrepayment,
} from '../services/calculators/financialCalculators';
import {
  analyzeReadabilityAndKeywords,
  inspectUnicodeCharacters,
} from '../services/text/textProcessingService';

// Helper to build a minimal valid ASN.1 DER X.509 v3 certificate for deterministic testing
function derTlv(tag: number, content: number[]): number[] {
  const len = content.length;
  if (len < 128) return [tag, len, ...content];
  if (len < 256) return [tag, 0x81, len, ...content];
  return [tag, 0x82, (len >> 8) & 0xff, len & 0xff, ...content];
}

function asciiBytes(str: string): number[] {
  return Array.from(str).map((c) => c.charCodeAt(0));
}

function buildSyntheticX509Der(): Uint8Array {
  // Version v3 ([0] INTEGER 2)
  const version = derTlv(0xa0, derTlv(0x02, [0x02]));
  // Serial number 01:02:03
  const serial = derTlv(0x02, [0x01, 0x02, 0x03]);
  // Signature algorithm: sha256WithRSAEncryption (1.2.840.113549.1.1.11)
  const sha256RsaOid = derTlv(0x06, [0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x0b]);
  const sigAlg = derTlv(0x30, [...sha256RsaOid, 0x05, 0x00]);
  // CN=toolora.test
  const cnOid = derTlv(0x06, [0x55, 0x04, 0x03]);
  const cnVal = derTlv(0x0c, asciiBytes('toolora.test'));
  const nameSeq = derTlv(0x30, derTlv(0x31, derTlv(0x30, [...cnOid, ...cnVal])));
  // Validity: 2024-01-01 to 2035-01-01 UTCTime
  const notBefore = derTlv(0x17, asciiBytes('240101000000Z'));
  const notAfter = derTlv(0x17, asciiBytes('350101000000Z'));
  const validity = derTlv(0x30, [...notBefore, ...notAfter]);
  // SubjectPublicKeyInfo (rsaEncryption 1.2.840.113549.1.1.1)
  const rsaOid = derTlv(0x06, [0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01]);
  const spki = derTlv(0x30, [
    ...derTlv(0x30, [...rsaOid, 0x05, 0x00]),
    ...derTlv(0x03, [0x00, 0x01, 0x02]),
  ]);
  const tbs = derTlv(0x30, [
    ...version,
    ...serial,
    ...sigAlg,
    ...nameSeq,
    ...validity,
    ...nameSeq,
    ...spki,
  ]);
  const sigBitString = derTlv(0x03, [0x00, 0xaa, 0xbb]);
  return new Uint8Array(derTlv(0x30, [...tbs, ...sigAlg, ...sigBitString]));
}

describe('Phase 18: Batch Processing Engine', () => {
  it('deduplicates colliding output filenames cleanly', () => {
    const used = new Set<string>();
    expect(deduplicateBatchFileName('report.pdf', used)).toBe('report.pdf');
    expect(deduplicateBatchFileName('report.pdf', used)).toBe('report-2.pdf');
    expect(deduplicateBatchFileName('REPORT.PDF', used)).toBe('REPORT-3.pdf');
  });
});

describe('Phase 18: Data Studio & Charts Services', () => {
  const sampleDataset = normalizeDataset([
    ['name', 'region', 'price', 'qty', 'date'],
    ['Widget A', 'North', '100', '2', '2025/01/05'],
    ['Widget B', 'South', '250', '4', '2025/02/14'],
    ['Widget A', 'North', '100', '2', '2025/01/05'],
    ['Gadget C', 'North', '50', '10', '2025/03/20'],
  ]);

  it('applies multi-column filters and multi-level sorting', () => {
    const rows = applyMultiFiltersAndSort(
      sampleDataset,
      [
        { column: 1, operator: 'equals', value: 'north' },
        { column: 2, operator: 'gt', value: '40' },
      ],
      [{ column: 2, direction: 'desc' }],
    );
    expect(rows.length).toBe(3);
    expect(rows[0][0]).toBe('Widget A');
    expect(rows[2][0]).toBe('Gadget C');
  });

  it('detects duplicate rows by specific columns and runs find/replace, split, merge, normalize', () => {
    const dupes = findDuplicateRowsByColumns(sampleDataset, [0, 1]);
    expect(dupes.duplicateCount).toBe(1);

    const replaced = findReplaceDataset(sampleDataset, 'Widget', 'Item', 0);
    expect(replaced.replacements).toBe(3);

    const split = splitDatasetColumn(sampleDataset, 0, ' ');
    expect(split.headers.slice(-2)).toEqual(['name_part1', 'name_part2']);

    const merged = mergeDatasetColumns(sampleDataset, 0, 1, ' - ', 'label');
    expect(merged.rows[0].at(-1)).toBe('Widget A - North');

    const normalized = normalizeColumnValues(sampleDataset, 4, 'iso-date');
    expect(normalized.rows[0][4]).toBe('2025-01-05');
  });

  it('evaluates safe arithmetic computed columns and rejects code injection', () => {
    expect(evaluateSafeArithmeticFormula('({price} * {qty}) + 10', { price: '25', qty: '4' })).toBe(110);
    expect(() => evaluateSafeArithmeticFormula('process.exit(1)', {})).toThrow();
    expect(() => evaluateSafeArithmeticFormula('alert(1)', {})).toThrow();

    const withTotal = addComputedColumn(sampleDataset, 'revenue', '{price} * {qty}');
    expect(withTotal.headers.at(-1)).toBe('revenue');
    expect(withTotal.rows[0].at(-1)).toBe('200');
    expect(withTotal.rows[1].at(-1)).toBe('1000');
  });

  it('renders valid SVG markup for all 7 chart types', () => {
    const kinds: ChartKind[] = ['bar', 'line', 'area', 'pie', 'donut', 'scatter', 'histogram'];
    const data = [
      { label: 'Q1', value: 120, xValue: 1 },
      { label: 'Q2', value: 185, xValue: 2 },
      { label: 'Q3', value: 240, xValue: 3 },
      { label: 'Q4', value: 310, xValue: 4 },
    ];
    for (const kind of kinds) {
      const svg = buildChartSvg(data, { kind, title: `Test ${kind}` });
      expect(svg).toContain('<svg');
      expect(svg).toContain(`Test ${kind}`);
    }
  });
});

describe('Phase 18: JSON / XML Workbench & Developer Services', () => {
  it('validates JSON Schema, runs JSONPath, diffs JSON, and generates TypeScript interfaces', () => {
    const schema = {
      type: 'object',
      required: ['id', 'name'],
      properties: {
        id: { type: 'integer', minimum: 1 },
        name: { type: 'string', minLength: 2 },
      },
      additionalProperties: false,
    };
    expect(validateJsonAgainstSchema({ id: 1, name: 'Toolora' }, schema).valid).toBe(true);
    const bad = validateJsonAgainstSchema({ id: 0, extra: true }, schema);
    expect(bad.valid).toBe(false);
    expect(bad.issues.length).toBeGreaterThanOrEqual(2);

    const payload = { store: { books: [{ title: 'Alpha', price: 10 }, { title: 'Beta', price: 20 }] } };
    expect(evaluateJsonPath(payload, '$.store.books[*].title')).toEqual(['Alpha', 'Beta']);
    expect(evaluateJsonPath(payload, '$..price')).toEqual([10, 20]);

    const diff = diffJsonValues({ a: 1, b: 2 }, { a: 1, b: 3, c: 4 });
    expect(diff.map((d) => `${d.kind}:${d.path}`)).toEqual(['changed:$.b', 'added:$.c']);

    const ts = generateTypeScriptFromJson({ id: 1, tags: ['dev'], meta: { active: true } }, 'ToolItem');
    expect(ts).toContain('export interface ToolItem');
    expect(ts).toContain('tags: string[];');
  });

  it('converts JSON <-> XML and blocks XXE/DOCTYPE declarations', () => {
    const xml = jsonToXml({ item: { name: 'Alpha', count: 3 } }, 'catalog');
    expect(xml).toContain('<catalog>');
    const parsed = xmlToJson(xml);
    expect(parsed).toHaveProperty('catalog');
    expect(() => xmlToJson('<!DOCTYPE foo [<!ENTITY xxe "bad">]><root/>')).toThrow(/blocked/i);
  });

  it('explains regex tokens, validates SQL diagnostics, and builds sandboxed playground srcDoc', () => {
    const explained = explainRegexPattern('^\\d{2,4}-(?<tag>[a-z]+)$', 'gi');
    expect(explained.tokens.some((t) => t.category === 'anchor' && t.token === '^')).toBe(true);
    expect(explained.tokens.some((t) => t.description.includes('tag'))).toBe(true);
    expect(explained.flagDescriptions.length).toBe(2);

    const sqlBad = validateSqlStructure('SELECT a, FROM users; DELETE FROM logs;');
    expect(sqlBad.valid).toBe(false);
    expect(sqlBad.diagnostics.some((d) => d.level === 'error')).toBe(true);
    expect(sqlBad.diagnostics.some((d) => d.level === 'warning')).toBe(true);

    const srcDoc = buildSandboxedPlaygroundSrcDoc('<h1>Hi</h1>', 'h1{color:red}', 'console.log("ok")');
    expect(srcDoc).toContain('toolora-sandbox');
    expect(srcDoc).toContain('<h1>Hi</h1>');
  });
});

describe('Phase 18: Security Certificate Inspector & SEO Suite', () => {
  it('parses valid ASN.1 DER X.509 certificates and rejects invalid PEM text', async () => {
    const der = buildSyntheticX509Der();
    const summary = await inspectX509Certificate(der);
    expect(summary.version).toBe(3);
    expect(summary.serialNumberHex).toBe('01:02:03');
    expect(summary.subject).toContain('CN=toolora.test');
    expect(summary.signatureAlgorithm).toBe('sha256WithRSAEncryption');
    expect(summary.publicKeyAlgorithm).toBe('rsaEncryption (RSA)');
    expect(summary.isExpired).toBe(false);

    await expect(inspectX509Certificate('not a pem block')).rejects.toThrow(/No PEM certificate/);
  });

  it('audits HTML deeply, validates robots.txt & sitemap XML, and exports CSV/PDF', async () => {
    const html = `<!doctype html><html lang="en"><head><title>Toolora Free Online Utilities</title><meta name="description" content="Browser-local tools for PDF, images, spreadsheets, finance, and developer workflows without uploading files."><meta name="viewport" content="width=device-width, initial-scale=1"><meta property="og:title" content="Toolora"><meta property="og:description" content="Tools"><meta name="twitter:card" content="summary"></head><body><main><h1>Toolora</h1><h3>Skipped Heading</h3><a href="https://example.com" target="_blank">External</a><input type="text" /></main></body></html>`;
    const audit = auditHtmlSource(html);
    expect(audit.find((c) => c.id === 'heading-hierarchy')?.status).toBe('warning');
    expect(audit.find((c) => c.id === 'link-security')?.status).toBe('warning');
    expect(audit.find((c) => c.id === 'a11y-landmarks')?.status).toBe('warning');

    const robots = validateRobotsTxt('User-agent: *\nDisallow: /private/\nSitemap: https://example.com/sitemap.xml');
    expect(robots.valid).toBe(true);
    expect(robots.sitemaps).toEqual(['https://example.com/sitemap.xml']);

    const badSitemap = validateSitemapXml('<!DOCTYPE x><urlset></urlset>');
    expect(badSitemap.valid).toBe(false);

    const csv = exportSeoAuditCsv([
      { id: 'test', label: '=HYPERLINK("bad")', status: 'warning', detail: 'Check detail' },
    ]);
    expect(csv).toContain("'=HYPERLINK");

    const pdfBytes = await exportSeoAuditPdf(audit);
    expect(pdfBytes.byteLength).toBeGreaterThan(500);
  });
});

describe('Phase 18: Business Docs, Financial Calculators & Text Analysis', () => {
  beforeEach(() => {
    clearAllNamedBusinessTemplates();
  });

  it('calculates per-line GST slabs, round-off, Delivery Challan, Cash Flow, and named templates', () => {
    const doc = {
      ...createEmptyInvoice(),
      kind: 'delivery-challan' as const,
      roundOff: true,
      tax: { mode: 'gst-intra' as const, label: 'GST', ratePercent: 18 },
      items: [
        { id: '1', description: 'Item 5%', quantity: 1, unitPrice: 100.4, taxRatePercent: 5 },
        { id: '2', description: 'Item 18%', quantity: 1, unitPrice: 200, taxRatePercent: 18 },
      ],
    };
    const totals = calculateCommercialTotals(doc.items, doc.discount, doc.tax, true);
    expect(totals.taxBreakdown.length).toBe(2);
    expect(totals.grandTotalMinor % 100).toBe(0);

    const savedList = saveNamedBusinessTemplate('GST Challan Preset', doc);
    expect(savedList.length).toBe(1);
    expect(listNamedBusinessTemplates().some((t) => t.id === savedList[0].id)).toBe(true);
    deleteNamedBusinessTemplate(savedList[0].id);
    expect(listNamedBusinessTemplates().length).toBe(0);

    const cfSummary = calculateCashFlowSummary({
      businessName: 'Toolora Co',
      reportingPeriod: 'Q1 2026',
      currency: 'USD',
      openingCash: 10000,
      operatingItems: [{ id: '1', label: 'Sales', amount: 5000, direction: 'inflow' }],
      investingItems: [{ id: '2', label: 'Equipment', amount: 1500, direction: 'outflow' }],
      financingItems: [{ id: '3', label: 'Loan Repayment', amount: 500, direction: 'outflow' }],
    });
    expect(cfSummary.netCashChangeMinor).toBe(300000);
    expect(cfSummary.closingCashMinor).toBe(cfSummary.openingCashMinor + cfSummary.netCashChangeMinor);
  });

  it('simulates loan prepayments, yearly aggregation, inflation, and multi-item GST slabs', () => {
    const base = calcLoanEmi({ principal: 500000, annualRatePercent: 8.5, tenureMonths: 60 });
    const prepay = simulateLoanPrepayment({
      principal: 500000,
      annualRatePercent: 8.5,
      tenureMonths: 60,
      extraMonthlyPayment: 2000,
      lumpSumAmount: 50000,
      lumpSumMonth: 12,
    });
    expect(prepay.monthsSaved).toBeGreaterThan(0);
    expect(prepay.interestSavedMinor).toBeGreaterThan(0);
    expect(prepay.newMonths).toBeLessThan(base.months);

    const yearly = aggregateAmortizationByYear(base.schedule);
    expect(yearly.length).toBe(5);

    const real = calcInflationAdjustedMinor(100_000_00, 5, 10);
    expect(real).toBeLessThan(100_000_00);

    const multiGst = calcMultiItemGstBreakdown(
      [
        { id: 'a', label: 'A', amount: 1000, ratePercent: 5 },
        { id: 'b', label: 'B', amount: 2000, ratePercent: 18 },
      ],
      'exclusive',
      'intra-state',
    );
    expect(multiGst.slabSummary.length).toBe(2);
    expect(multiGst.totalGstMinor).toBe(41000);
    expect(multiGst.totalCgstMinor + multiGst.totalSgstMinor).toBe(41000);
  });

  it('computes readability metrics, keyword density, and Unicode grapheme inspection', () => {
    const read = analyzeReadabilityAndKeywords(
      'Simple writing helps readers understand complex ideas fast. Clear tools make browser workflows reliable and fast.',
    );
    expect(read.wordCount).toBe(16);
    expect(read.fleschReadingEase).toBeGreaterThan(0);
    expect(read.topKeywords[0].word).toBe('fast');
    expect(read.topKeywords[0].count).toBe(2);

    const inspected = inspectUnicodeCharacters('A🚀é');
    expect(inspected.totalGraphemes).toBe(3);
    expect(inspected.rows[0].codePoints).toBe('U+0041');
    expect(inspected.rows[1].codePoints).toBe('U+1F680');
    expect(inspected.rows[1].utf8Hex).toBe('F0 9F 9A 80');
  });
});
