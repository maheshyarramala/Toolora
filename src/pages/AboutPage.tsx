import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SeoHead } from '../components/seo/SeoHead';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { TOTAL_CATEGORIES_COUNT, TOTAL_TOOLS_COUNT } from '../registry/toolRegistry';

const ROADMAP_PHASES = [
  { phase: 'Phase 1', title: 'Platform Foundation', status: 'Completed', detail: 'Branding, design system, light/dark themes, search, routing, SEO, and the initial tool registry.' },
  { phase: 'Phase 2', title: 'Reusable Tool Engine', status: 'Completed', detail: 'Shared file uploader, drag-and-drop, binary signature validation, processing lifecycle, ZIP downloads, Blob URL cleanup, and Web Worker pipeline.' },
  { phase: 'Phase 3', title: 'PDF Tools Suite', status: 'Completed', detail: '12 browser-local PDF utilities powered by pdf-lib, PDF.js, and JSZip.' },
  { phase: 'Phase 4', title: 'Image Tools Suite', status: 'Completed', detail: '12 local canvas & WebAssembly image utilities including compression, resizing, cropping, conversion, filters, color extraction, local background removal, EXIF metadata, and Base64.' },
  { phase: 'Phase 5', title: 'Developer Tools Suite', status: 'Completed', detail: '15 browser-local developer utilities for JSON, XML, HTML, CSS, JavaScript, SQL, Regex (Worker-protected), UUID v4, SHA-2 hashes, URLs, JWT inspection, Unix timestamps, YAML, sanitized Markdown, and side-by-side/unified Diff.' },
  { phase: 'Phase 6', title: 'Data & Spreadsheet Suite', status: 'Completed', detail: '8 browser-local CSV and Excel utilities powered by PapaParse, lazy-loaded SheetJS, and JSZip with formula-injection export protection.' },
  { phase: 'Phase 7', title: 'Business, Calculators & Text', status: 'Completed', detail: '28 browser-local utilities: 8 Business document & PDF generators, 10 decimal-safe Financial & Date calculators, and 10 Unicode-safe Text tools.' },
  { phase: 'Phase 8', title: 'Design, QR & Productivity', status: 'Completed', detail: '21 browser-local utilities: 8 Design & CSS generators with WCAG contrast verification, 5 QR & Barcode tools (with opt-in local camera scanning), and 8 Productivity tools.' },
  { phase: 'Phase 9', title: 'Media & Security Suites', status: 'Completed', detail: 'Final 10 utilities: 5 browser-local Media tools (Web Audio, Canvas, MediaRecorder, GIF89a Worker) and 5 Web Crypto & binary inspection Security tools — completing all 106 unique tools.' },
  { phase: 'Phase 10', title: 'Advanced PDF Studio', status: 'Completed', detail: 'Browser-local OCR, PDF preview, annotations, forms, comparison, cropping, and metadata editing.' },
  { phase: 'Phase 11', title: 'Photo Editor Studio', status: 'Completed', detail: 'Layered browser-local photo editing with image, text, drawing, filter, project, and export workflows.' },
  { phase: 'Phase 12', title: 'Media Studio', status: 'In Progress', detail: 'On-demand audio/video processing with browser codecs, worker-based conversion, trimming, merging, extraction, GIF, frame, and metadata workflows; cross-browser codec verification remains.' },
  { phase: 'Phase 13', title: 'Final QA & Deployment', status: 'Next', detail: 'End-to-end verification, security audit, Core Web Vitals tuning, and Cloudflare Pages launch.' },
];

export function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <SeoHead
        title="About Toolora — Free Privacy-First Online Tools"
        description={`Learn about Toolora's ${TOTAL_TOOLS_COUNT} genuinely functional, free, browser-based utilities with no accounts or paywalls.`}
        canonicalPath="/about"
      />

      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'About' }]} />

      <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl dark:text-white">
        About Toolora
      </h1>
      <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-slate-300">
        Toolora is an independent, free online tools platform built around a simple premise: everyday
        digital work should not require subscriptions, mandatory accounts, intrusive file uploads, or
        cluttered websites.
      </p>

      <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
          <p className="font-display text-2xl font-bold text-indigo-700 tabular-nums dark:text-indigo-400">
            {TOTAL_TOOLS_COUNT}
          </p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Available everyday tools across {TOTAL_CATEGORIES_COUNT} categories
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
          <p className="font-display text-2xl font-bold text-indigo-700 tabular-nums dark:text-indigo-400">
            100% Free
          </p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Zero paywalls, zero trials, no registration required
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
          <p className="font-display text-2xl font-bold text-indigo-700 tabular-nums dark:text-indigo-400">
            Browser-First
          </p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Files stay on your device whenever technically possible
          </p>
        </div>
      </div>

      <section className="mt-12">
        <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
          Our Engineering Principles
        </h2>
        <div className="mt-4 space-y-4 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          <p>
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              Genuine functionality only.
            </strong>{' '}
            Toolora never presents unfinished tools as working products. Any tool not yet built is
            transparently marked as Coming Soon along with its planned delivery phase.
          </p>
          <p>
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              Honest technical disclosures.
            </strong>{' '}
            When browser capabilities have natural limits—such as codec support in media tools,
            manual exchange rates in currency math, or local vs. AI background removal—Toolora states
            those limits plainly.
          </p>
          <p>
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              Sustainable, low-overhead architecture.
            </strong>{' '}
            By running computations directly in modern browsers using Web APIs and Web Workers,
            Toolora avoids costly server infrastructure so tools stay permanently free.
          </p>
        </div>
      </section>

      <section className="mt-12 border-t border-slate-200 pt-10 dark:border-slate-800">
        <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
          Phased Development Roadmap
        </h2>
        <div className="mt-6 divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
          {ROADMAP_PHASES.map((item) => (
            <div
              key={item.phase}
              className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <span className="font-mono text-indigo-700 dark:text-indigo-400">{item.phase}</span>
                  <span className="mx-2 text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                  {item.title}
                </p>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{item.detail}</p>
              </div>
              <span className="shrink-0 text-xs font-medium text-slate-500 dark:text-slate-400">
                {item.status}
              </span>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-10">
        <Link
          to="/tools"
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-indigo-700 px-6 text-sm font-semibold text-white transition-colors hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
        >
          Explore the Tool Directory
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
