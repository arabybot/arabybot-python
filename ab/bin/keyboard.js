// What the same keys write with the other keyboard language: "hgsghl ugd;l" is السلام عليكم, and اثممخ is "hello".
// The tables follow Arabic (101) of Windows and "Arabic" of macOS. "Arabic – PC" of macOS is the Windows one.

const PLAIN = "`qwertyuiop[]asdfghjkl;'zxcvbnm,./";
const SHIFT = '~QWERTYUIOP{}ASDFGHJKL:"ZXCVBNM<>?()';
const WINDOWS = {
  plain: ['ذ', ...'ضصثقفغعهخحجد', ...'شسيبلاتنمكط', 'ئ', 'ء', 'ؤ', 'ر', 'لا', 'ى', 'ة', 'و', 'ز', 'ظ'],
  shift: ['ّ', 'َ', 'ً', 'ُ', 'ٌ', 'لإ', 'إ', '‘', '÷', '×', '؛', '<', '>', 'ِ', 'ٍ', ']', '[', 'لأ', 'أ', 'ـ', '،', '/', ':', '"', '~', 'ْ', '}', '{', 'لآ', 'آ', '’', ',', '.', '؟', ')', '('],
};
const MAC = {
  plain: ['ـ', ...'ضصثقفغعهخحجة', ...'شسيبلاتنمك؛', 'ظ', 'ط', 'ذ', 'د', 'ز', 'ر', 'و', '،', '.', '/'],
  shift: ['~', 'َ', 'ً', 'ِ', 'ٍ', 'ُ', 'ٌ', 'ْ', 'ّ', ']', '[', '}', '{', '»', '«', 'ى', 'ٰ', 'L', 'آ', 'ٱ', 'K', 'L', ':', '"', 'Z', 'X', 'ئ', 'ء', 'أ', 'إ', 'ؤ', '>', '<', '؟', ')', '('],
};

// لا on the Windows keyboard is the key B, but also G and then H. English words decide: "gh" is right in these, B in all others.
const GH = new Set(`afghan afghanistan alright although bought bright brighter brightest brightly brightness brought caught cough coughing copyright daughter daughters
delight delighted dough doughnut drought eight eighth eighteen eighties eighty enlighten enlightened enough fight fighter fighters fighting fights flight flights fortnight fought
freight fright frighten frightened frightening ghana ghost ghosts height heights high higher highest highland highlands highlight highlighted highlights highly highway highways
insight insights knight knights laugh laughed laughing laughs laughter light lighter lighting lightly lightning lights lightweight midnight might mighty naughty neighbor neighborhood neighborhoods
neighboring neighbors neighbour neighbourhood neighbouring neighbours night nightmare nights nighttime ought outright overnight overweight plight right rightly rights rough roughly roughness
sigh sighed sight sights slaughter sleigh slight slighter slightest slightly sought spaghetti spotlight straight straighten straightforward taught thigh thorough thoroughly though thought thoughtful
thoughts through throughout tight tighten tighter tightly tonight tough tougher toughest twilight ultralight upright weigh weighed weighing weighs weight weights wright yoghurt ugh borough boroughs
edinburgh pittsburgh hugh hughes vaughan breakthrough brightness daylight foresight fortnightly gigahertz headlight headlights height highness hindsight lighthouse lightbulb moonlight nightlife sunlight
starlight oversight eyesight firefighter firefighters bullfight playwright copyrighted rightful upfront frightful almighty eightfold gherkin ghetto ghastly`.split(/\s+/));

function table(layout) {
  const forward = new Map();
  [...PLAIN].forEach((key, i) => forward.set(key, layout.plain[i]));
  [...SHIFT].forEach((key, i) => forward.set(key, layout.shift[i]));
  const back = new Map();
  // Written with a letter first, so that a mark both languages have stays a mark.
  for (const [key, sign] of forward) if (/[\u0600-\u06ff]/.test(sign) && !back.has(sign)) back.set(sign, key);
  return { forward, back };
}
const TABLES = { windows: table(WINDOWS), mac: table(MAC) };
const SYSTEM = globalThis.process?.platform === 'darwin' ? 'mac' : 'windows';

export function toArabic(typed, keyboard) {
  const { forward } = TABLES[keyboard] ?? TABLES[SYSTEM];
  // Caps Lock was on: it changes nothing on an Arabic keyboard.
  const text = /[A-Z]{2}/.test(typed) && !/[a-z]/.test(typed) ? typed.toLowerCase() : typed;
  return [...text].map(sign => forward.get(sign) ?? sign).join('');
}

export function toLatin(typed, keyboard) {
  const { back } = TABLES[keyboard] ?? TABLES[SYSTEM];
  return typed.replace(/\S+/g, word => {
    // Every way to read the لا of this word; the first one has only B.
    let ways = [''];
    for (let i = 0; i < word.length; i++) {
      const two = word.slice(i, i + 2), key = back.get(two);
      const signs = two === 'لا' && key ? [key, 'gh'] : [key ?? back.get(word[i]) ?? word[i]];
      if (key) i++;
      ways = ways.length > 16 ? ways.map(way => way + signs[0]) : signs.flatMap(sign => ways.map(way => way + sign));
    }
    return ways.find(way => GH.has(way.toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g, '').replace(/['’]s$/, ''))) ?? ways[0];
  });
}

/** way: auto, arabic or latin. In auto the letters that are more in number decide what it was typed with. */
export function fix(text, { way = 'auto', keyboard = 'auto' } = {}) {
  const arabic = (text.match(/[\u0621-\u064a]/g) ?? []).length;
  const latin = (text.match(/[a-z]/gi) ?? []).length;
  if (!arabic && !latin) return null;
  const to = way === 'auto' ? (arabic > latin ? 'latin' : 'arabic') : way;
  const out = to === 'latin' ? toLatin(text, keyboard) : toArabic(text, keyboard);
  return out === text ? null : out;
}
