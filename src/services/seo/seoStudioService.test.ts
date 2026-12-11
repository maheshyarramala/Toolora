import { describe, expect, it } from 'vitest';
import {
  analyzeKeywords,
  auditHtmlSource,
  createSchemaJsonLd,
  escapeMarkup,
  generateFaviconSvg,
  generateMetaTags,
  generateRobotsTxt,
  generateSitemapXml,
  validateJsonLd,
} from './seoStudioService';

describe('SEO Studio generators and analyzers', () => {
  it('escapes markup characters before inserting user text into HTML', () => {
    expect(escapeMarkup('<script>"x" & y</script>')).toBe('&lt;script&gt;&quot;x&quot; &amp; y&lt;/script&gt;');
  });

  it('generates meta and social tags with escaped values and validated URLs', () => {
    const output = generateMetaTags({
      title: 'A <page>',
      description: 'A & useful description',
      canonicalUrl: 'https://example.com/a',
      siteName: 'Example',
      imageUrl: 'https://example.com/og.png',
      twitterHandle: '@example',
    });
    expect(output).toContain('A &lt;page&gt;');
    expect(output).toContain('og:image');
    expect(output).toContain('twitter:site');
    expect(() => generateMetaTags({ title: 'x', description: 'y', canonicalUrl: 'javascript:alert(1)' })).toThrow();
  });

  it('generates robots directives and rejects malformed paths', () => {
    expect(generateRobotsTxt({ userAgent: '*', allow: ['/public/'], disallow: ['/admin/'], sitemapUrl: 'https://example.com/sitemap.xml' })).toContain('Disallow: /admin/');
    expect(() => generateRobotsTxt({ userAgent: '*', allow: ['admin'], disallow: [], sitemapUrl: '' })).toThrow();
  });

  it('deduplicates sitemap URLs and rejects non-http protocols', () => {
    const xml = generateSitemapXml('https://example.com/\nhttps://example.com/\nhttps://example.com/about');
    expect((xml.match(/<loc>/g) ?? []).length).toBe(2);
    expect(() => generateSitemapXml('javascript:alert(1)')).toThrow();
  });

  it('creates a typed Schema.org JSON-LD object and validates its shape', () => {
    const json = createSchemaJsonLd('Product', { name: 'Widget', url: 'https://example.com/widget', price: '12.5', currency: 'INR' });
    expect(JSON.parse(json).offers.price).toBe('12.50');
    expect(validateJsonLd(json).valid).toBe(true);
    expect(validateJsonLd('{"name":"Missing type"}').valid).toBe(false);
  });

  it('rejects negative product prices', () => {
    expect(() => createSchemaJsonLd('Product', { name: 'Widget', price: '-2' })).toThrow();
  });

  it('creates an SVG favicon with escaped user text', () => {
    const svg = generateFaviconSvg('<X>', '#112233', '#FFFFFF');
    expect(svg).toContain('&lt;X&gt;');
    expect(svg).toContain('<svg');
    expect(() => generateFaviconSvg('X', 'red', '#FFFFFF')).toThrow();
  });

  it('audits pasted HTML for missing SEO and accessibility basics', () => {
    const results = auditHtmlSource('<html><head><title>Short</title></head><body><img src="x"><h1>One</h1><h1>Two</h1></body></html>');
    expect(results.find((item) => item.id === 'image-alt')?.status).toBe('warning');
    expect(results.find((item) => item.id === 'description')?.status).toBe('error');
    expect(results.find((item) => item.id === 'h1')?.status).toBe('warning');
  });

  it('calculates keyword matches, density and English readability estimate', () => {
    const report = analyzeKeywords('Free tools help people. Free tools save time.', 'free tools');
    expect(report.words).toBe(8);
    expect(report.occurrences).toBe(2);
    expect(report.density).toBe(25);
    expect(report.fleschReadingEase).not.toBeNull();
  });

  it('does not invent an English readability score for multilingual text', () => {
    expect(analyzeKeywords('नमस्ते दुनिया।', 'दुनिया').fleschReadingEase).toBeNull();
  });
});
