/**
 * Offline Romanized English ("Tenglish") to Telugu Unicode transliteration engine.
 * Combines a curated Telugu social/meme/news vocabulary with a full phonetic
 * Telugu syllabary converter so any Romanized Telugu word converts locally with
 * zero external API calls.
 */

const CURATED_TELUGU_WORDS: Record<string, string> = {
  // Greetings & common expressions
  namaskaram: 'నమస్కారం',
  namaste: 'నమస్తే',
  telugu: 'తెలుగు',
  andhra: 'ఆంధ్ర',
  telangana: 'తెలంగాణ',
  hyderabad: 'హైదరాబాద్',
  vijayawada: 'విజయవాడ',
  vizag: 'వైజాగ్',
  tirupati: 'తిరుపతి',
  india: 'ఇండియా',
  bharat: 'భారత్',
  bharath: 'భారత్',

  // Meme & viral slang
  mama: 'మామా',
  mava: 'మావా',
  bro: 'బ్రో',
  anna: 'అన్నా',
  akka: 'అక్కా',
  guru: 'గురు',
  boss: 'బాస్',
  mass: 'మాస్',
  super: 'సూపర్',
  superb: 'సూపర్బ్',
  ultimate: 'అల్టిమేట్',
  blockbuster: 'బ్లాక్‌బస్టర్',
  hit: 'హిట్',
  flop: 'ఫ్లాప్',
  twist: 'ట్విస్ట్',
  scene: 'సీన్',
  comedy: 'కామెడీ',
  funny: 'ఫన్నీ',
  viral: 'వైరల్',
  trending: 'ట్రెండింగ్',
  meme: 'మీమ్',
  memes: 'మీమ్స్',
  reaction: 'రియాక్షన్',
  expectation: 'ఎక్స్‌పెక్టేషన్',
  reality: 'రియాలిటీ',
  ayyo: 'అయ్యో',
  papam: 'పాపం',
  abba: 'అబ్బా',
  arey: 'అరేయ్',
  enti: 'ఏంటి',
  emiti: 'ఏమిటి',
  enduku: 'ఎందుకు',
  ela: 'ఎలా',
  eppudu: 'ఎప్పుడు',
  ekkada: 'ఎక్కడ',
  idi: 'ఇది',
  adi: 'అది',
  nenu: 'నేను',
  nuvvu: 'నువ్వు',
  meeru: 'మీరు',
  manam: 'మనం',
  vaadu: 'వాడు',
  nizam: 'నిజం',
  nijam: 'నిజం',
  abaddham: 'అబద్ధం',
  keka: 'కేక',
  racha: 'రచ్చ',
  thop: 'తోప్',
  thopu: 'తోపు',
  fire: 'ఫైర్',

  // News, cinema & sports
  breaking: 'బ్రేకింగ్',
  news: 'న్యూస్',
  flash: 'ఫ్లాష్',
  update: 'అప్‌డేట్',
  updates: 'అప్‌డేట్స్',
  taja: 'తాజా',
  taaja: 'తాజా',
  varta: 'వార్త',
  vaartha: 'వార్త',
  vartalu: 'వార్తలు',
  vaarthalu: 'వార్తలు',
  mukhya: 'ముఖ్య',
  gamanika: 'గమనిక',
  pratyeka: 'ప్రత్యేక',
  vivaralu: 'వివరాలు',
  poorthi: 'పూర్తి',
  cinema: 'సినిమా',
  movie: 'మూవీ',
  hero: 'హీరో',
  heroine: 'హీరోయిన్',
  review: 'రివ్యూ',
  rating: 'రేటింగ్',
  trailer: 'ట్రైలర్',
  teaser: 'టీజర్',
  cricket: 'క్రికెట్',
  match: 'మ్యాచ్',
  win: 'విన్',
  vijayam: 'విజయం',
  varsham: 'వర్షం',
  varshalu: 'వర్షాలు',
  bhari: 'భారీ',
  bhaari: 'భారీ',
  weather: 'వెదర్',

  // Info & engagement
  meeku: 'మీకు',
  telusa: 'తెలుసా',
  telusaa: 'తెలుసా',
  share: 'షేర్',
  cheyandi: 'చేయండి',
  follow: 'ఫాలో',
  avvandi: 'అవ్వండి',
  like: 'లైక్',
  comment: 'కామెంట్',
  subscribe: 'సబ్‌స్క్రైబ్',
  video: 'వీడియో',
  photo: 'ఫోటో',
  story: 'స్టోరీ',
  post: 'పోస్ట్',
  page: 'పేజీ',

  // Festivals & wishes
  happy: 'హ్యాపీ',
  birthday: 'బర్త్‌డే',
  subhakankshalu: 'శుభాకాంక్షలు',
  shubhakankshalu: 'శుభాకాంక్షలు',
  ugadi: 'ఉగాది',
  sankranthi: 'సంక్రాంతి',
  sankranti: 'సంక్రాంతి',
  dasara: 'దసరా',
  diwali: 'దీపావళి',
  deepavali: 'దీపావళి',
  vinayaka: 'వినాయక',
  chavithi: 'చవితి',
  christmas: 'క్రిస్మస్',
  ramzan: 'రంజాన్',
  pongal: 'పొంగల్',
  congrats: 'కంగ్రాట్స్',
  abhinandanalu: 'అభినందనలు',
  dhanyavadalu: 'ధన్యవాదాలు',

  // Daily life meme words
  friend: 'ఫ్రెండ్',
  friends: 'ఫ్రెండ్స్',
  office: 'ఆఫీస్',
  salary: 'శాలరీ',
  weekend: 'వీకెండ్',
  monday: 'మండే',
  sunday: 'సండే',
  exam: 'ఎగ్జామ్',
  exams: 'ఎగ్జామ్స్',
  result: 'రిజల్ట్',
  results: 'రిజల్ట్స్',
  college: 'కాలేజ్',
  school: 'స్కూల్',
  family: 'ఫ్యామిలీ',
  amma: 'అమ్మ',
  nanna: 'నాన్న',
  love: 'లవ్',
  prema: 'ప్రేమ',
  life: 'లైఫ్',
  time: 'టైమ్',
  money: 'మనీ',
  paisa: 'పైసా',
  food: 'ఫుడ్',
  biryani: 'బిర్యానీ',
  coffee: 'కాఫీ',
  tea: 'టీ',
};

const VOWELS: ReadonlyArray<[string, string, string]> = [
  // [roman, independent, matra (empty for inherent 'a')]
  ['aa', 'ఆ', 'ా'],
  ['ee', 'ఈ', 'ీ'],
  ['ii', 'ఈ', 'ీ'],
  ['oo', 'ఊ', 'ూ'],
  ['uu', 'ఊ', 'ూ'],
  ['ai', 'ఐ', 'ై'],
  ['au', 'ఔ', 'ౌ'],
  ['ou', 'ఔ', 'ౌ'],
  ['ru', 'ఋ', 'ృ'],
  ['A', 'ఆ', 'ా'],
  ['I', 'ఈ', 'ీ'],
  ['U', 'ఊ', 'ూ'],
  ['E', 'ఏ', 'ే'],
  ['O', 'ఓ', 'ో'],
  ['a', 'అ', ''],
  ['i', 'ఇ', 'ి'],
  ['u', 'ఉ', 'ు'],
  ['e', 'ఎ', 'ె'],
  ['o', 'ఒ', 'ొ'],
];

const CONSONANTS: ReadonlyArray<[string, string]> = [
  ['ksh', 'క్ష'],
  ['kh', 'ఖ'],
  ['gh', 'ఘ'],
  ['chh', 'ఛ'],
  ['ch', 'చ'],
  ['jh', 'ఝ'],
  ['Th', 'ఠ'],
  ['Dh', 'ఢ'],
  ['th', 'థ'],
  ['dh', 'ధ'],
  ['ph', 'ఫ'],
  ['bh', 'భ'],
  ['sh', 'శ'],
  ['Sh', 'ష'],
  ['ng', 'ఙ'],
  ['ny', 'ఞ'],
  ['k', 'క'],
  ['g', 'గ'],
  ['c', 'చ'],
  ['j', 'జ'],
  ['T', 'ట'],
  ['D', 'డ'],
  ['N', 'ణ'],
  ['t', 'త'],
  ['d', 'ద'],
  ['n', 'న'],
  ['p', 'ప'],
  ['f', 'ఫ'],
  ['b', 'బ'],
  ['m', 'మ'],
  ['y', 'య'],
  ['r', 'ర'],
  ['l', 'ల'],
  ['L', 'ళ'],
  ['v', 'వ'],
  ['w', 'వ'],
  ['s', 'స'],
  ['h', 'హ'],
  ['z', 'జ'],
  ['q', 'క'],
  ['x', 'క్స'],
];

const VIRAMA = '్';
const ANUSVARA = 'ం';

function matchPrefix<T extends readonly [string, ...unknown[]]>(
  input: string,
  index: number,
  table: readonly T[],
): T | null {
  for (const entry of table) {
    if (input.startsWith(entry[0], index)) {
      return entry;
    }
  }
  return null;
}

function transliteratePhoneticWord(word: string): string {
  // Preserve non-ASCII (already Telugu/emojis) or numeric tokens untouched
  if (!/[a-zA-Z]/.test(word)) {
    return word;
  }

  const lower = word.toLowerCase();
  if (CURATED_TELUGU_WORDS[lower]) {
    return CURATED_TELUGU_WORDS[lower];
  }

  let output = '';
  let i = 0;

  while (i < word.length) {
    // Handle nasal 'M' -> anusvara
    if (word[i] === 'M') {
      output += ANUSVARA;
      i += 1;
      continue;
    }

    // Handle visarga 'H'
    if (word[i] === 'H') {
      output += 'ః';
      i += 1;
      continue;
    }

    // Match consonant
    const cons = matchPrefix(word, i, CONSONANTS) ?? matchPrefix(lower, i, CONSONANTS);
    if (cons) {
      const [cRoman, cTelugu] = cons;
      i += cRoman.length;

      // Look ahead for vowel matra
      const vowel = matchPrefix(word, i, VOWELS) ?? matchPrefix(lower, i, VOWELS);
      if (vowel) {
        const [vRoman, , matra] = vowel;
        output += cTelugu + matra;
        i += vRoman.length;
      } else if (i < word.length && /[a-zA-Z]/.test(word[i])) {
        // Consonant cluster -> attach virama (pollu)
        output += cTelugu + VIRAMA;
      } else {
        // Word-final consonant: in casual Telugu romanization, final 'm' often maps to anusvara
        if (cRoman === 'm' && output.length > 0) {
          output += ANUSVARA;
        } else {
          output += cTelugu + VIRAMA;
        }
      }
      continue;
    }

    // Match independent vowel
    const indVowel = matchPrefix(word, i, VOWELS) ?? matchPrefix(lower, i, VOWELS);
    if (indVowel) {
      const [vRoman, vTelugu] = indVowel;
      output += vTelugu;
      i += vRoman.length;
      continue;
    }

    // Pass through punctuation or digits
    output += word[i];
    i += 1;
  }

  return output;
}

/**
 * Transliterates a Romanized Telugu sentence or multi-line string into Telugu Unicode,
 * preserving punctuation, whitespace, line breaks, and `**highlight**` markers.
 */
export function transliterateEnglishToTelugu(input: string): string {
  if (!input) return '';
  return input.replace(/[A-Za-z]+/g, (token) => transliteratePhoneticWord(token));
}

export const TELUGU_TRANSLITERATION_EXAMPLES: ReadonlyArray<{ roman: string; telugu: string }> = [
  { roman: 'namaskaram mama', telugu: 'నమస్కారం మామా' },
  { roman: 'breaking news hyderabad', telugu: 'బ్రేకింగ్ న్యూస్ హైదరాబాద్' },
  { roman: 'idi **blockbuster** hit', telugu: 'ఇది **బ్లాక్‌బస్టర్** హిట్' },
  { roman: 'meeku telusa?', telugu: 'మీకు తెలుసా?' },
  { roman: 'happy birthday bro', telugu: 'హ్యాపీ బర్త్‌డే బ్రో' },
];
