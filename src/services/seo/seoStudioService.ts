export interface MetaTagInput { title: string; description: string; canonicalUrl: string; siteName?: string; imageUrl?: string; twitterHandle?: string; }
export function escapeMarkup(value: string): string {
  const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return value.replace(/[&<>"']/g, (character) => entities[character] ?? character);
}
function validHttpUrl(value: string, label: string): string {
  let parsed: URL;
  try { parsed = new URL(value.trim()); } catch { throw new Error(label + ' must be a valid absolute URL.'); }
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error(label + ' must use HTTP or HTTPS and cannot contain credentials.');
  return parsed.href;
}
export function generateMetaTags(input: MetaTagInput): string {
  const title = input.title.trim(), description = input.description.trim();
  if (!title || !description) throw new Error('Enter both a page title and meta description.');
  if (title.length > 300 || description.length > 1000) throw new Error('Title or description is too long.');
  const lines = ['<title>' + escapeMarkup(title) + '</title>', '<meta name="description" content="' + escapeMarkup(description) + '">'];
  if (input.canonicalUrl.trim()) lines.push('<link rel="canonical" href="' + escapeMarkup(validHttpUrl(input.canonicalUrl, 'Canonical URL')) + '">');
  lines.push('<meta property="og:type" content="website">', '<meta property="og:title" content="' + escapeMarkup(title) + '">', '<meta property="og:description" content="' + escapeMarkup(description) + '">');
  if (input.siteName?.trim()) lines.push('<meta property="og:site_name" content="' + escapeMarkup(input.siteName.trim()) + '">');
  if (input.canonicalUrl.trim()) lines.push('<meta property="og:url" content="' + escapeMarkup(validHttpUrl(input.canonicalUrl, 'Canonical URL')) + '">');
  if (input.imageUrl?.trim()) lines.push('<meta property="og:image" content="' + escapeMarkup(validHttpUrl(input.imageUrl, 'Social image URL')) + '">');
  lines.push('<meta name="twitter:card" content="' + (input.imageUrl?.trim() ? 'summary_large_image' : 'summary') + '">', '<meta name="twitter:title" content="' + escapeMarkup(title) + '">', '<meta name="twitter:description" content="' + escapeMarkup(description) + '">');
  if (input.twitterHandle?.trim()) {
    const handle = input.twitterHandle.trim().replace(/^@/, '');
    if (!/^[A-Za-z0-9_]{1,15}$/.test(handle)) throw new Error('Enter a valid X/Twitter handle.');
    lines.push('<meta name="twitter:site" content="@' + handle + '">');
  }
  return lines.join('\n');
}
export interface RobotsInput { userAgent: string; allow: string[]; disallow: string[]; sitemapUrl: string; }
export function generateRobotsTxt(input: RobotsInput): string {
  const agent = input.userAgent.trim() || '*';
  if (!/^[A-Za-z0-9._*-]+$/.test(agent)) throw new Error('User-agent contains unsupported characters.');
  const clean = (paths: string[]) => paths.map((p) => p.trim()).filter(Boolean).map((p) => {
    if (!p.startsWith('/') || /[\r\n#]/.test(p)) throw new Error('Robots paths must start with / and cannot contain newlines or #.');
    return p;
  });
  const lines = ['User-agent: ' + agent];
  clean(input.allow).forEach((p) => lines.push('Allow: ' + p));
  clean(input.disallow).forEach((p) => lines.push('Disallow: ' + p));
  if (input.sitemapUrl.trim()) lines.push('', 'Sitemap: ' + validHttpUrl(input.sitemapUrl, 'Sitemap URL'));
  return lines.join('\n') + '\n';
}
export function generateSitemapXml(rawUrls: string): string {
  const values = [...new Set(rawUrls.split(/\r?\n/).map((v) => v.trim()).filter(Boolean))];
  if (!values.length) throw new Error('Enter at least one page URL.');
  if (values.length > 5000) throw new Error('A sitemap is limited to 5,000 URLs in this browser tool.');
  const entries = values.map((v) => '  <url>\n    <loc>' + escapeMarkup(validHttpUrl(v, 'Sitemap URL')) + '</loc>\n  </url>');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + entries.join('\n') + '\n</urlset>\n';
}
export type SchemaType = 'Organization' | 'LocalBusiness' | 'Article' | 'Product' | 'WebSite' | 'Person';
export function createSchemaJsonLd(type: SchemaType, fields: Record<string, string>): string {
  const name = fields.name?.trim();
  if (!name) throw new Error('A name is required for this structured-data type.');
  const data: Record<string, unknown> = { '@context': 'https://schema.org', '@type': type, name };
  if (fields.url?.trim()) data.url = validHttpUrl(fields.url, 'Website URL');
  if (fields.description?.trim()) data.description = fields.description.trim();
  if (fields.image?.trim()) data.image = validHttpUrl(fields.image, 'Image URL');
  if (type === 'Article' && fields.author?.trim()) data.author = { '@type': 'Person', name: fields.author.trim() };
  if (type === 'Article' && fields.datePublished?.trim()) {
    if (Number.isNaN(Date.parse(fields.datePublished))) throw new Error('Published date is invalid.');
    data.datePublished = fields.datePublished.trim();
  }
  if (type === 'Product' && fields.price?.trim()) {
    const price = Number(fields.price);
    if (!Number.isFinite(price) || price < 0) throw new Error('Product price must be a non-negative number.');
    data.offers = { '@type': 'Offer', price: price.toFixed(2), priceCurrency: fields.currency?.trim().toUpperCase() || 'INR' };
  }
  if (type === 'LocalBusiness' && fields.telephone?.trim()) data.telephone = fields.telephone.trim();
  if (type === 'LocalBusiness' && fields.address?.trim()) data.address = { '@type': 'PostalAddress', streetAddress: fields.address.trim() };
  if (type === 'WebSite') data.potentialAction = { '@type': 'SearchAction', target: fields.searchUrl?.trim() || (fields.url?.trim() ? validHttpUrl(fields.url, 'Website URL').replace(/\/$/, '') + '/?s={search_term_string}' : ''), 'query-input': 'required name=search_term_string' };
  return JSON.stringify(data, null, 2);
}
export interface JsonLdValidation { valid: boolean; errors: string[]; formatted?: string; }
export function validateJsonLd(source: string): JsonLdValidation {
  try {
    const value: unknown = JSON.parse(source), items = Array.isArray(value) ? value : [value], errors: string[] = [];
    if (!items.length) errors.push('Provide at least one JSON-LD object.');
    items.forEach((item, index) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) { errors.push('Item ' + (index + 1) + ' must be a JSON object.'); return; }
      const record = item as Record<string, unknown>;
      if (typeof record['@context'] !== 'string' || !String(record['@context']).includes('schema.org')) errors.push('Item ' + (index + 1) + ' should declare an @context pointing to schema.org.');
      if (typeof record['@type'] !== 'string' || !record['@type']) errors.push('Item ' + (index + 1) + ' is missing @type.');
    });
    return { valid: errors.length === 0, errors, formatted: JSON.stringify(value, null, 2) };
  } catch (error) { return { valid: false, errors: [error instanceof Error ? error.message : 'Invalid JSON.'] }; }
}
export function generateFaviconSvg(text: string, background: string, foreground: string, shape: 'rounded' | 'circle' = 'rounded'): string {
  const label = [...text.trim()].slice(0, 3).join('') || 'T', colorPattern = /^#[0-9a-fA-F]{6}$/;
  if (!colorPattern.test(background) || !colorPattern.test(foreground)) throw new Error('Choose valid six-digit HEX colors.');
  const shapeElement = shape === 'circle' ? '<circle cx="64" cy="64" r="62" fill="' + background + '"/>' : '<rect width="128" height="128" rx="26" fill="' + background + '"/>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" role="img" aria-label="' + escapeMarkup(label) + ' favicon">' + shapeElement + '<text x="64" y="67" fill="' + foreground + '" font-family="Arial, sans-serif" font-size="' + (label.length > 2 ? 43 : 58) + '" font-weight="700" text-anchor="middle" dominant-baseline="middle">' + escapeMarkup(label) + '</text></svg>';
}
export interface HtmlAuditItem { id: string; label: string; status: 'pass' | 'warning' | 'error'; detail: string; }
export function auditHtmlSource(source: string): HtmlAuditItem[] {
  if (!source.trim()) throw new Error('Paste HTML source to audit.');
  if (source.length > 2_000_000) throw new Error('HTML input is limited to 2 MB.');
  const doc = new DOMParser().parseFromString(source, 'text/html'), query = (selector: string) => doc.querySelector(selector);
  const title = doc.querySelector('title')?.textContent?.trim() ?? '', description = query('meta[name="description"]')?.getAttribute('content')?.trim() ?? '';
  const h1 = doc.querySelectorAll('h1'), images = [...doc.querySelectorAll('img')], missingAlt = images.filter((image) => !image.hasAttribute('alt'));
  const ids = [...doc.querySelectorAll('[id]')].map((node) => node.id), duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
  const emptyLinks = [...doc.querySelectorAll('a')].filter((a) => !a.textContent?.trim() && !a.getAttribute('aria-label') && !a.querySelector('img[alt]'));
  const og = Boolean(query('meta[property="og:title"]') && query('meta[property="og:description"]'));
  return [
    { id: 'title', label: 'Page title', status: !title ? 'error' : title.length > 60 || title.length < 15 ? 'warning' : 'pass', detail: !title ? 'Add a descriptive title element.' : 'Title has ' + title.length + ' characters; common guidance is roughly 15–60.' },
    { id: 'description', label: 'Meta description', status: !description ? 'error' : description.length > 170 || description.length < 70 ? 'warning' : 'pass', detail: !description ? 'Add a unique meta description.' : 'Description has ' + description.length + ' characters; common guidance is roughly 70–170.' },
    { id: 'canonical', label: 'Canonical URL', status: query('link[rel="canonical"]') ? 'pass' : 'warning', detail: query('link[rel="canonical"]') ? 'Canonical link is present.' : 'Consider adding a canonical URL.' },
    { id: 'viewport', label: 'Mobile viewport', status: query('meta[name="viewport"]') ? 'pass' : 'warning', detail: query('meta[name="viewport"]') ? 'Viewport meta tag is present.' : 'Add a responsive viewport meta tag.' },
    { id: 'language', label: 'Document language', status: doc.documentElement.lang ? 'pass' : 'warning', detail: doc.documentElement.lang ? 'Language is set to ' + doc.documentElement.lang + '.' : 'Set a lang attribute on the html element.' },
    { id: 'h1', label: 'Main heading', status: h1.length === 1 ? 'pass' : h1.length === 0 ? 'error' : 'warning', detail: h1.length === 1 ? 'Exactly one H1 was found.' : h1.length + ' H1 elements found; use one clear primary heading as a convention.' },
    { id: 'image-alt', label: 'Image alternative text', status: missingAlt.length ? 'warning' : 'pass', detail: missingAlt.length ? missingAlt.length + ' of ' + images.length + ' images have no alt attribute.' : images.length + ' images have an alt attribute (empty alt is valid for decorative images).' },
    { id: 'open-graph', label: 'Open Graph title and description', status: og ? 'pass' : 'warning', detail: og ? 'Open Graph title and description are present.' : 'Add og:title and og:description for social previews.' },
    { id: 'links', label: 'Descriptive links', status: emptyLinks.length ? 'warning' : 'pass', detail: emptyLinks.length ? emptyLinks.length + ' links have no text, aria-label, or labelled image.' : 'No obviously unnamed links were found.' },
    { id: 'duplicate-ids', label: 'Unique element IDs', status: duplicates.length ? 'error' : 'pass', detail: duplicates.length ? 'Duplicate IDs: ' + [...new Set(duplicates)].join(', ') + '.' : 'No duplicate IDs were found.' },
  ];
}
export interface KeywordReport { words: number; sentences: number; characters: number; keyword: string; occurrences: number; density: number; fleschReadingEase: number | null; readingLabel: string; }
function countSyllables(word: string): number {
  const normalized = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!normalized) return 0;
  if (normalized.length <= 3) return 1;
  const groups = normalized.match(/[aeiouy]+/g) ?? [];
  let count = groups.length;
  if (normalized.endsWith('e') && !normalized.endsWith('le') && count > 1) count -= 1;
  return Math.max(1, count);
}
export function analyzeKeywords(source: string, keyword: string): KeywordReport {
  const plain = source.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/\s+/g, ' ').trim();
  const words = plain.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? [], sentences = plain.split(/[.!?]+/).filter((part) => part.trim()).length;
  const normalizedKeyword = keyword.trim();
  let occurrences = 0;
  if (normalizedKeyword) {
    const escaped = normalizedKeyword.replace(/[.*+?^{}()|[\]\\$]/g, '\\$&');
    const matches = plain.match(new RegExp('(?<![\\p{L}\\p{N}])' + escaped + '(?![\\p{L}\\p{N}])', 'giu'));
    occurrences = matches?.length ?? 0;
  }
  const syllables = words.reduce((sum, word) => sum + countSyllables(word), 0), englishOnly = words.length > 0 && words.every((word) => /^[a-z]+(?:['’-][a-z]+)*$/i.test(word));
  const score = englishOnly && sentences > 0 ? Math.max(0, Math.min(100, 206.835 - 1.015 * (words.length / sentences) - 84.6 * (syllables / words.length))) : null;
  return { words: words.length, sentences, characters: plain.length, keyword: normalizedKeyword, occurrences, density: words.length ? (occurrences / words.length) * 100 : 0, fleschReadingEase: score === null ? null : Math.round(score * 10) / 10, readingLabel: score === null ? 'English readability estimate unavailable' : score >= 70 ? 'Fairly easy' : score >= 50 ? 'Fairly difficult' : 'Difficult' };
}
