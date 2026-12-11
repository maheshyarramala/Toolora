# Phase 16 — Website & SEO Studio

Website & SEO Studio (#112) is a browser-local workspace for creating common website metadata and inspecting source/content supplied by the user.

## Included capabilities

1. Meta & Social: Generates title, description, canonical, Open Graph, and X/Twitter tags. Displays approximate search and social previews; social images are not fetched.
2. robots.txt: Generates user-agent, Allow, Disallow, and Sitemap directives. Robots rules are crawler hints, not access control.
3. XML sitemap: Accepts up to 5,000 unique absolute HTTP/HTTPS URLs and emits a standards-shaped XML urlset. It does not crawl a website or discover URLs.
4. Schema JSON-LD: Generates basic Organization, LocalBusiness, Article, Product, WebSite, and Person examples. The validator checks JSON syntax plus basic @context and @type presence.
5. Favicon: Generates a small SVG favicon with user-selected initials, shape, and colors.
6. HTML audit: Checks pasted HTML source (maximum 2 MB) for title, description, canonical, viewport, document language, H1 count, image alt attributes, Open Graph title/description, unnamed links, and duplicate IDs.
7. Keyword analysis: Counts words, sentences, characters, exact keyword phrase occurrences, and keyword density. Flesch Reading Ease is an approximate English-only heuristic.

## Privacy and security

- All input processing runs in the current browser session.
- Website content, HTML, and URLs are not uploaded or automatically saved.
- URLs used in generated metadata/sitemaps must be absolute HTTP or HTTPS URLs; URL credentials and unsafe schemes are rejected.
- User-provided text is escaped before it is inserted into generated HTML/XML/SVG output.
- Generated robots.txt directives are not a security boundary.

## Limitations

- No live website crawling, remote page fetching, JavaScript-rendered DOM inspection, HTTP header checks, backlink analysis, Core Web Vitals, or Google Search Console integration.
- Search engines rewrite snippets and change display lengths; previews are approximate and do not guarantee ranking or click-through outcomes.
- The JSON-LD check is not a full Schema.org validator or Google Rich Results Test. Test final markup with official search-engine tools before publishing.
- HTML checks inspect pasted source only and cannot infer runtime accessibility, canonical response headers, or indexability.
- Keyword density is descriptive and should not be treated as a ranking target. Readability scoring is unavailable for non-English content and uses a syllable-count heuristic for English.

## Route

/tools/website-seo-studio
