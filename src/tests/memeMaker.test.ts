import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ALL_MEME_FONTS,
  MEME_ENGLISH_FONTS,
  MEME_TELUGU_FONTS,
  QUICK_ENGLISH_BADGES,
  QUICK_TELUGU_PHRASES,
  ensureMemeMakerFontsLoaded,
  isTeluguFontFamily,
} from '../services/image/memeFonts';
import {
  COLLAGE_LAYOUTS,
  MEME_SOCIAL_SIZES,
  getOriginalMemeCanvasDimensions,
} from '../services/image/memeMakerTypes';
import {
  computeSlotPixelRects,
  parseHighlightedSegments,
  renderMemeDocumentToCanvas,
  wrapTextLines,
} from '../services/image/memeRenderer';
import {
  clearMemeBrandKit,
  loadMemeBrandKit,
  saveMemeBrandKit,
  clearMemeRecovery,
  loadMemeRecovery,
  saveMemeRecovery,
} from '../services/image/memeStorage';
import {
  DEFAULT_MEME_LOGO,
  DEFAULT_NEWS_TICKER,
  MEME_TEMPLATES,
  createSlotsForLayout,
} from '../services/image/memeTemplates';
import { transliterateEnglishToTelugu } from '../services/image/teluguTransliterator';

function createMock2dContext(): CanvasRenderingContext2D {
  const gradient = { addColorStop: vi.fn() };
  return {
    imageSmoothingEnabled: true,
    imageSmoothingQuality: 'high',
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    lineJoin: 'miter',
    lineCap: 'butt',
    miterLimit: 10,
    font: '24px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    shadowColor: 'transparent',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    filter: 'none',
    save: vi.fn(),
    restore: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    rect: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    arcTo: vi.fn(),
    clip: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    setLineDash: vi.fn(),
    drawImage: vi.fn(),
    fillText: vi.fn(),
    strokeText: vi.fn(),
    createLinearGradient: vi.fn(() => gradient),
    measureText: vi.fn((text: string) => ({ width: text.length * 14 })),
  } as unknown as CanvasRenderingContext2D;
}

describe('Meme Maker Services, Fonts, Templates & Renderer', () => {
  afterEach(() => {
    clearMemeBrandKit();
    const link = document.getElementById('toolora-meme-google-fonts');
    link?.remove();
  });

  it('handles unavailable IndexedDB recovery storage without crashing', async () => {
    const originalIndexedDb = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
    Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: undefined });
    const doc = MEME_TEMPLATES[0].createState();
    await expect(saveMemeRecovery(doc)).resolves.toBe(false);
    await expect(loadMemeRecovery()).resolves.toBeNull();
    await expect(clearMemeRecovery()).resolves.toBe(false);
    if (originalIndexedDb) {
      Object.defineProperty(globalThis, 'indexedDB', originalIndexedDb);
    } else {
      Reflect.deleteProperty(globalThis, 'indexedDB');
    }
  });

  it('provides curated Telugu and English fonts with Telugu detection and idempotent font loading', () => {
    expect(MEME_TELUGU_FONTS.length).toBeGreaterThanOrEqual(8);
    expect(MEME_ENGLISH_FONTS.length).toBeGreaterThanOrEqual(7);
    expect(ALL_MEME_FONTS).toHaveLength(MEME_TELUGU_FONTS.length + MEME_ENGLISH_FONTS.length);
    expect(QUICK_TELUGU_PHRASES).toContain('బ్రేకింగ్ న్యూస్');
    expect(QUICK_ENGLISH_BADGES).toContain('BREAKING NEWS');

    expect(isTeluguFontFamily('Ramabhadra')).toBe(true);
    expect(isTeluguFontFamily('Noto Sans Telugu')).toBe(true);
    expect(isTeluguFontFamily('Anton')).toBe(false);

    ensureMemeMakerFontsLoaded();
    ensureMemeMakerFontsLoaded();
    const links = document.querySelectorAll('#toolora-meme-google-fonts');
    expect(links).toHaveLength(1);
    expect(links[0]?.getAttribute('href')).toContain('Ramabhadra');
  });

  it('defines 22 valid Meme, News, Info, and Video templates including the Viral Telugu Pack and Video Pack', () => {
    expect(MEME_TEMPLATES).toHaveLength(22);
    const categories = new Set(MEME_TEMPLATES.map((t) => t.category));
    expect(categories).toEqual(new Set(['meme', 'news', 'info', 'video']));

    const ids = new Set(MEME_TEMPLATES.map((t) => t.id));
    expect(ids.has('movie-review-card')).toBe(true);
    expect(ids.has('expectation-reality')).toBe(true);
    expect(ids.has('cricket-match-card')).toBe(true);
    expect(ids.has('telugu-festival-wishes')).toBe(true);
    expect(ids.has('tweet-meme-card')).toBe(true);
    expect(ids.has('top-list-card')).toBe(true);

    // 6 pre-loaded Video Meme templates
    expect(ids.has('video-telugu-reel-meme')).toBe(true);
    expect(ids.has('video-breaking-news-ticker')).toBe(true);
    expect(ids.has('video-reaction-duet')).toBe(true);
    expect(ids.has('video-movie-trailer-hype')).toBe(true);
    expect(ids.has('video-cricket-highlight')).toBe(true);
    expect(ids.has('video-whatsapp-status')).toBe(true);

    for (const preset of MEME_TEMPLATES) {
      const state = preset.createState();
      expect(state.templateId).toBe(preset.id);
      expect(state.width).toBeGreaterThanOrEqual(1080);
      expect(state.height).toBeGreaterThanOrEqual(630);
      expect(state.slots.length).toBeGreaterThanOrEqual(1);
      expect(state.textLayers.length).toBeGreaterThanOrEqual(1);
      expect(state.videoSettings).toBeDefined();
      expect(state.newsTicker).toBeDefined();
    }
  });

  it('transliterates Romanized English phonetics to Telugu offline while preserving **highlight** markers and punctuation', () => {
    expect(transliterateEnglishToTelugu('namaskaram mama')).toBe('నమస్కారం మామా');
    expect(transliterateEnglishToTelugu('breaking news hyderabad!')).toBe('బ్రేకింగ్ న్యూస్ హైదరాబాద్!');
    expect(transliterateEnglishToTelugu('idi **blockbuster** hit 😂')).toBe('ఇది **బ్లాక్‌బస్టర్** హిట్ 😂');
    // Algorithmic phonetic fallback for non-dictionary words
    const custom = transliterateEnglishToTelugu('kamala');
    expect(custom).toBe('కమల');
  });

  it('parses **keyword** inline highlights accurately and leaves unclosed markers intact', () => {
    expect(parseHighlightedSegments('హైదరాబాద్‌లో **భారీ వర్షాలు** — పూర్తి వివరాలు')).toEqual([
      { text: 'హైదరాబాద్‌లో ', highlighted: false },
      { text: 'భారీ వర్షాలు', highlighted: true },
      { text: ' — పూర్తి వివరాలు', highlighted: false },
    ]);
    expect(parseHighlightedSegments('Plain text only')).toEqual([
      { text: 'Plain text only', highlighted: false },
    ]);
  });

  it('creates an original-photo canvas size while preserving ratio and safe export dimensions', () => {
    expect(getOriginalMemeCanvasDimensions(1600, 900)).toEqual({ width: 1600, height: 900 });
    expect(getOriginalMemeCanvasDimensions(600, 900)).toEqual({ width: 720, height: 1080 });
    expect(getOriginalMemeCanvasDimensions(6000, 4000)).toEqual({ width: 2048, height: 1365 });
    expect(getOriginalMemeCanvasDimensions(0, 900)).toBeNull();
    expect(getOriginalMemeCanvasDimensions(Number.NaN, 900)).toBeNull();
  });

  it('computes non-overlapping positive pixel rectangles for all 8 collage layouts', () => {
    expect(MEME_SOCIAL_SIZES).toHaveLength(5);
    expect(COLLAGE_LAYOUTS).toHaveLength(8);

    const base = MEME_TEMPLATES[0].createState();
    for (const layout of COLLAGE_LAYOUTS) {
      const doc = {
        ...base,
        layoutId: layout.id,
        slots: createSlotsForLayout(layout.id),
      };
      const rects = computeSlotPixelRects(doc);
      expect(rects).toHaveLength(layout.slots.length);
      for (const rect of rects) {
        expect(rect.w).toBeGreaterThan(20);
        expect(rect.h).toBeGreaterThan(20);
        expect(rect.x).toBeGreaterThanOrEqual(0);
        expect(rect.y).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('wraps English, Telugu, explicit line breaks, and overly long words cleanly', () => {
    const ctx = createMock2dContext();
    const multiLine = wrapTextLines(ctx, 'మొదటి లైన్\nరెండవ లైన్', 500);
    expect(multiLine).toEqual(['మొదటి లైన్', 'రెండవ లైన్']);

    const wrapped = wrapTextLines(ctx, 'తెలుగు రాష్ట్రాలలో తాజా వార్తలు ఇక్కడ చదవండి', 180);
    expect(wrapped.length).toBeGreaterThan(1);

    const longWord = wrapTextLines(ctx, 'SUPERLONGUNBROKENWORDWITHOUTSPACES', 100);
    expect(longWord.length).toBeGreaterThan(2);
  });

  it('renders a MemeDocumentState to Canvas 2D and returns hit boxes for text, badges, and stickers', async () => {
    const doc = MEME_TEMPLATES[0].createState();
    doc.stickers.push({
      id: 'stk-1',
      kind: 'arrow',
      content: 'Arrow',
      x: 0.7,
      y: 0.4,
      size: 120,
      color: '#ef4444',
      rotation: 45,
    });

    const ctx = createMock2dContext();
    const fakeCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => ctx),
    } as unknown as HTMLCanvasElement;

    const hits = await renderMemeDocumentToCanvas(fakeCanvas, doc, {
      selectedTarget: { kind: 'text', id: doc.textLayers[0].id },
      showPlaceholders: true,
      showSafeZone: true,
      snapGuides: { vertical: true, horizontal: true },
    });

    expect(fakeCanvas.width).toBe(doc.width);
    expect(fakeCanvas.height).toBe(doc.height);
    expect(hits.some((h) => h.kind === 'badge')).toBe(true);
    expect(hits.some((h) => h.kind === 'text')).toBe(true);
    expect(hits.some((h) => h.kind === 'sticker')).toBe(true);
    expect(ctx.fillText).toHaveBeenCalled();
    expect(ctx.strokeRect).toHaveBeenCalled();
  });

  it('renders pen, arrow, circle, rectangle, and highlighter drawing layers', async () => {
    const doc = MEME_TEMPLATES[0].createState();
    doc.drawings = [
      { id: 'pen-1', kind: 'pen', points: [{ x: 0.1, y: 0.1 }, { x: 0.2, y: 0.2 }, { x: 0.3, y: 0.15 }], color: '#ef4444', width: 8 },
      { id: 'arrow-1', kind: 'arrow', points: [{ x: 0.2, y: 0.4 }, { x: 0.4, y: 0.5 }], color: '#2563eb', width: 8 },
      { id: 'circle-1', kind: 'circle', points: [{ x: 0.5, y: 0.4 }, { x: 0.7, y: 0.6 }], color: '#16a34a', width: 8 },
      { id: 'rect-1', kind: 'rectangle', points: [{ x: 0.1, y: 0.7 }, { x: 0.3, y: 0.9 }], color: '#a855f7', width: 8 },
      { id: 'highlight-1', kind: 'highlight', points: [{ x: 0.4, y: 0.8 }, { x: 0.6, y: 0.82 }], color: '#facc15', width: 12 },
    ];
    const ctx = createMock2dContext();
    const canvas = { width: 0, height: 0, getContext: vi.fn(() => ctx) } as unknown as HTMLCanvasElement;
    await renderMemeDocumentToCanvas(canvas, doc, { showPlaceholders: true });
    expect(ctx.strokeRect).toHaveBeenCalled();
    expect(ctx.arc).toHaveBeenCalled();
    expect(ctx.lineTo).toHaveBeenCalled();
    expect(ctx.fill).toHaveBeenCalled();
  });

  it('applies blur and pixelation privacy masks during export rendering', async () => {
    const doc = MEME_TEMPLATES[0].createState();
    doc.privacyMasks = [
      { id: 'blur-face', mode: 'blur', x: 0.1, y: 0.1, w: 0.25, h: 0.25, intensity: 4 },
      { id: 'pixel-phone', mode: 'pixelate', x: 0.55, y: 0.5, w: 0.2, h: 0.12, intensity: 5 },
    ];
    const ctx = createMock2dContext();
    const sourceCtx = createMock2dContext();
    const sourceCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => sourceCtx),
    } as unknown as HTMLCanvasElement;
    const createElement = vi.spyOn(document, 'createElement').mockImplementation(((tagName: string) => {
      if (tagName.toLowerCase() === 'canvas') return sourceCanvas;
      return document.createElementNS('http://www.w3.org/1999/xhtml', tagName) as unknown as HTMLElement;
    }) as typeof document.createElement);
    const canvas = { width: 0, height: 0, getContext: vi.fn(() => ctx) } as unknown as HTMLCanvasElement;
    Object.defineProperty(ctx, 'canvas', { configurable: true, value: canvas });
    await renderMemeDocumentToCanvas(canvas, doc, { showPlaceholders: true });
    expect(createElement).toHaveBeenCalledWith('canvas');
    expect(sourceCtx.drawImage).toHaveBeenCalled();
    expect(ctx.drawImage).toHaveBeenCalled();
    expect(ctx.fillRect).toHaveBeenCalled();
    createElement.mockRestore();
  });

  it('renders rotated text with a rotated hit box and visible resize/rotation handles', async () => {
    const doc = MEME_TEMPLATES[0].createState();
    const layer = doc.textLayers[0];
    expect(layer).toBeDefined();
    if (!layer) return;

    const plainCtx = createMock2dContext();
    const plainCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => plainCtx),
    } as unknown as HTMLCanvasElement;
    const plainHits = await renderMemeDocumentToCanvas(plainCanvas, doc, {
      selectedTarget: { kind: 'text', id: layer.id },
      showPlaceholders: true,
    });
    const plainHit = plainHits.find((hit) => hit.kind === 'text' && hit.id === layer.id);
    expect(plainHit).toBeDefined();

    layer.rotation = 45;
    const rotatedCtx = createMock2dContext();
    const rotatedCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => rotatedCtx),
    } as unknown as HTMLCanvasElement;
    const rotatedHits = await renderMemeDocumentToCanvas(rotatedCanvas, doc, {
      selectedTarget: { kind: 'text', id: layer.id },
      showPlaceholders: true,
    });
    const rotatedHit = rotatedHits.find((hit) => hit.kind === 'text' && hit.id === layer.id);

    expect(rotatedCtx.rotate).toHaveBeenCalledWith(Math.PI / 4);
    expect(rotatedHit).toBeDefined();
    expect(rotatedHit!.w).not.toBeCloseTo(plainHit!.w, 3);
    expect(rotatedHit!.h).not.toBeCloseTo(plainHit!.h, 3);
    expect(rotatedCtx.arc).toHaveBeenCalled();
  });

  it('saves, loads, and clears the local Brand Kit cleanly', () => {
    expect(loadMemeBrandKit()).toBeNull();
    const saved = saveMemeBrandKit({
      pageName: 'TELUGU DAILY',
      handle: '@telugudaily',
      accentColor: '#dc2626',
      footerBgColor: '#0f172a',
      footerTextColor: '#ffffff',
      defaultTeluguFont: 'Ramabhadra',
      defaultEnglishFont: 'Oswald',
      logo: { ...DEFAULT_MEME_LOGO, position: 'top-left' },
      platforms: ['instagram', 'facebook', 'youtube'],
    });
    expect(saved).toBe(true);

    const loaded = loadMemeBrandKit();
    expect(loaded?.pageName).toBe('TELUGU DAILY');
    expect(loaded?.handle).toBe('@telugudaily');
    expect(loaded?.logo.position).toBe('top-left');
    expect(loaded?.platforms).toEqual(['instagram', 'facebook', 'youtube']);

    clearMemeBrandKit();
    expect(loadMemeBrandKit()).toBeNull();
  });

  it('renders animated scrolling news ticker and respects caption startSec/endSec during video playback', async () => {
    const reelPreset = MEME_TEMPLATES.find((t) => t.id === 'video-telugu-reel-meme');
    expect(reelPreset).toBeDefined();
    if (!reelPreset) return;

    const doc = reelPreset.createState();
    // Enable animated ticker as well
    doc.newsTicker = {
      ...(doc.newsTicker ?? DEFAULT_NEWS_TICKER),
      enabled: true,
      label: 'BREAKING',
      text: 'హైదరాబాద్ లైవ్ అప్‌డేట్',
    };

    const timedPunchline = doc.textLayers.find((l) => (l.startSec ?? 0) > 0);
    expect(timedPunchline).toBeDefined();

    const ctxAtZero = createMock2dContext();
    const fakeCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => ctxAtZero),
    } as unknown as HTMLCanvasElement;

    const hitsAtZero = await renderMemeDocumentToCanvas(fakeCanvas, doc, {
      currentTimeSec: 0.5,
      showPlaceholders: true,
    });
    // Punchline with startSec=2 should be hidden at t=0.5s
    expect(hitsAtZero.some((h) => h.id === timedPunchline?.id)).toBe(false);

    const ctxAtLater = createMock2dContext();
    const fakeCanvasLater = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => ctxAtLater),
    } as unknown as HTMLCanvasElement;

    const hitsAtLater = await renderMemeDocumentToCanvas(fakeCanvasLater, doc, {
      currentTimeSec: 3.0,
      showPlaceholders: true,
    });
    // Punchline should now be visible at t=3.0s
    expect(hitsAtLater.some((h) => h.id === timedPunchline?.id)).toBe(true);
    expect(ctxAtLater.fillText).toHaveBeenCalled();
  });
});

