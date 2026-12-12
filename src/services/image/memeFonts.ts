export interface MemeFontOption {
  family: string;
  label: string;
  script: 'telugu' | 'english';
  styleHint: string;
  sampleText: string;
}

export const MEME_TELUGU_FONTS: readonly MemeFontOption[] = [
  {
    family: 'Ramabhadra',
    label: 'Ramabhadra',
    script: 'telugu',
    styleHint: 'Bold Meme & Poster',
    sampleText: 'బ్రేకింగ్ న్యూస్',
  },
  {
    family: 'Noto Sans Telugu',
    label: 'Noto Sans Telugu',
    script: 'telugu',
    styleHint: 'Clean News & Info',
    sampleText: 'తాజా వార్తలు',
  },
  {
    family: 'Baloo Tammudu 2',
    label: 'Baloo Tammudu 2',
    script: 'telugu',
    styleHint: 'Rounded Viral Meme',
    sampleText: 'తెలుగు మీమ్స్',
  },
  {
    family: 'Anek Telugu',
    label: 'Anek Telugu',
    script: 'telugu',
    styleHint: 'Modern Social Media',
    sampleText: 'ముఖ్య గమనిక',
  },
  {
    family: 'Mandali',
    label: 'Mandali',
    script: 'telugu',
    styleHint: 'Readable Body & Facts',
    sampleText: 'మీకు తెలుసా?',
  },
  {
    family: 'Noto Serif Telugu',
    label: 'Noto Serif Telugu',
    script: 'telugu',
    styleHint: 'Editorial & Quotes',
    sampleText: 'సూక్తి / కోట్',
  },
  {
    family: 'Tiro Telugu',
    label: 'Tiro Telugu',
    script: 'telugu',
    styleHint: 'Classic Newspaper',
    sampleText: 'ప్రత్యేక కథనం',
  },
  {
    family: 'Mallanna',
    label: 'Mallanna',
    script: 'telugu',
    styleHint: 'Compact Headline',
    sampleText: 'సినిమా అప్‌డేట్',
  },
];

export const MEME_ENGLISH_FONTS: readonly MemeFontOption[] = [
  {
    family: 'Anton',
    label: 'Anton (Classic Meme)',
    script: 'english',
    styleHint: 'Impact-style Bold',
    sampleText: 'TOP MEME TEXT',
  },
  {
    family: 'Oswald',
    label: 'Oswald',
    script: 'english',
    styleHint: 'Breaking News Headline',
    sampleText: 'BREAKING NEWS',
  },
  {
    family: 'Montserrat',
    label: 'Montserrat',
    script: 'english',
    styleHint: 'Modern Social & Info',
    sampleText: 'DID YOU KNOW?',
  },
  {
    family: 'Poppins',
    label: 'Poppins',
    script: 'english',
    styleHint: 'Clean Info Cards',
    sampleText: 'Quick Tip #1',
  },
  {
    family: 'Playfair Display',
    label: 'Playfair Display',
    script: 'english',
    styleHint: 'Editorial Quotes',
    sampleText: 'Quote of the Day',
  },
  {
    family: 'Inter',
    label: 'Inter',
    script: 'english',
    styleHint: 'Clean UI & Captions',
    sampleText: 'Daily Update',
  },
  {
    family: 'Impact',
    label: 'Impact (System)',
    script: 'english',
    styleHint: 'Classic System Meme',
    sampleText: 'WHEN MONDAY HITS',
  },
];

export const ALL_MEME_FONTS: readonly MemeFontOption[] = [
  ...MEME_TELUGU_FONTS,
  ...MEME_ENGLISH_FONTS,
];

export const QUICK_TELUGU_PHRASES: readonly string[] = [
  'బ్రేకింగ్ న్యూస్',
  'తాజా వార్త',
  'మీకు తెలుసా?',
  'ముఖ్య గమనిక',
  'వైరల్ వీడియో',
  'సినిమా అప్‌డేట్',
  'నిజం తెలుసుకోండి',
  'షేర్ చేయండి',
  'మాస్ రా మామా 🔥',
  'అయ్యో పాపం 😂',
  'అసలు **ట్విస్ట్** ఇదే!',
  'బ్లాక్‌బస్టర్ హిట్ ⭐',
  'శుభాకాంక్షలు 🎉',
];

export const QUICK_ENGLISH_BADGES: readonly string[] = [
  'BREAKING NEWS',
  'FLASH UPDATE',
  'EXCLUSIVE',
  'FACT CHECK',
  'DID YOU KNOW?',
  'VIRAL',
  'VS',
  'TRENDING',
];

const MEME_FONTS_LINK_ID = 'toolora-meme-google-fonts';
const MEME_GOOGLE_FONTS_URL =
  'https://fonts.googleapis.com/css2?family=Anek+Telugu:wght@500;700;800&family=Anton&family=Baloo+Tammudu+2:wght@600;700;800&family=Inter:wght@500;700;800&family=Mallanna&family=Mandali&family=Montserrat:wght@600;700;800&family=Noto+Sans+Telugu:wght@500;700;800&family=Noto+Serif+Telugu:wght@600;700&family=Oswald:wght@600;700&family=Playfair+Display:ital,wght@0,700;1,700&family=Poppins:wght@500;700;800&family=Ramabhadra&family=Tiro+Telugu&display=swap';

/**
 * Loads Telugu & English creator fonts on demand when Meme Maker mounts.
 * Safe in JSDOM/SSR and idempotent across multiple mounts.
 */
export function ensureMemeMakerFontsLoaded(onLoaded?: () => void): void {
  if (typeof document === 'undefined') return;
  let link = document.getElementById(MEME_FONTS_LINK_ID) as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.id = MEME_FONTS_LINK_ID;
    link.rel = 'stylesheet';
    link.href = MEME_GOOGLE_FONTS_URL;
    if (onLoaded) {
      link.addEventListener('load', () => {
        if (document.fonts?.ready) {
          void document.fonts.ready.then(onLoaded);
        } else {
          onLoaded();
        }
      }, { once: true });
    }
    document.head.appendChild(link);
  } else if (onLoaded && document.fonts?.ready) {
    void document.fonts.ready.then(onLoaded);
  }
}

export function isTeluguFontFamily(family: string): boolean {
  return MEME_TELUGU_FONTS.some((font) => font.family.toLowerCase() === family.toLowerCase());
}
