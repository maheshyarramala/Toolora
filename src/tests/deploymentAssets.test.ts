import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { TOOLS_REGISTRY } from '../registry/toolRegistry';

const SITE_ORIGIN = 'https://toolora-online-tools.pages.dev';

function readPublicAsset(name: string): string {
  return readFileSync(path.resolve(process.cwd(), 'public', name), 'utf8');
}

describe('Cloudflare Pages deployment assets', () => {
  it('publishes every registered tool route in the sitemap exactly once', () => {
    const sitemap = readPublicAsset('sitemap.xml');
    const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
    const expectedToolUrls = TOOLS_REGISTRY.map((tool) => `${SITE_ORIGIN}/tools/${tool.slug}`);
    const expectedToolUrlSet = new Set(expectedToolUrls);
    const toolUrls = urls.filter((url) => expectedToolUrlSet.has(url));

    expect(urls).toContain(`${SITE_ORIGIN}/`);
    expect(urls).toContain(`${SITE_ORIGIN}/tools`);
    expect(urls).toContain(`${SITE_ORIGIN}/categories`);
    expect(expectedToolUrls).toHaveLength(TOOLS_REGISTRY.length);
    expect(toolUrls).toHaveLength(TOOLS_REGISTRY.length);
    expect(new Set(urls).size).toBe(urls.length);
    expect(new Set(toolUrls)).toEqual(new Set(expectedToolUrls));
  });

  it('points crawlers to the canonical sitemap host', () => {
    const robots = readPublicAsset('robots.txt');
    expect(robots).toContain('User-agent: *');
    expect(robots).toContain(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`);
  });

  it('ships baseline security headers compatible with the QR camera tool', () => {
    const headers = readPublicAsset('_headers');
    expect(headers).toContain('X-Content-Type-Options: nosniff');
    expect(headers).toContain('Referrer-Policy: strict-origin-when-cross-origin');
    expect(headers).toContain('X-Frame-Options: DENY');
    expect(headers).toContain('camera=(self)');
    expect(headers).toContain('microphone=()');
    expect(headers).toContain('geolocation=()');
  });

  it('keeps client-side route fallback enabled for Cloudflare Pages', () => {
    const redirects = readPublicAsset('_redirects');
    expect(redirects.trim()).toBe('/* /index.html 200');
  });
});
