// Word meanings for a long press on a poem word (switch: WORD_MEANING in js/app.js): لغت‌نامهٔ دهخدا, cut down by tools/build_lexicon.py
// to the words of the site's poems, one short line per sense, in data/lex/ (fetched only when needed; the
// service worker keeps what was fetched, so a word looked up once works offline).
// fold() and forms() must stay in step with tools/build_lexicon.py.

const MAP = { 'ي': 'ی', 'ى': 'ی', 'ئ': 'ی', 'ك': 'ک', 'ة': 'ه', 'ۀ': 'ه', 'ہ': 'ه', 'آ': 'ا', 'أ': 'ا', 'إ': 'ا', 'ٱ': 'ا', 'ؤ': 'و' };
export const fold = (s) => s
  .replace(/[ً-ٰٟـ‌-‏­  ء]/g, '')
  .replace(/[يىئكةۀہآأإٱؤ]/g, (c) => MAP[c]);

const SUF = ['هایشان', 'هایتان', 'هایمان', 'هایش', 'هایت', 'هایم', 'های', 'ها', 'یشان', 'یتان', 'یمان', 'شان', 'تان', 'مان',
  'ترین', 'تر', 'گان', 'ان', 'ات', 'یی', 'ای', 'ست', 'است', 'ند', 'ید', 'یم', 'ش', 'ت', 'م', 'ی', 'د', 'ه'];
const PRE = ['همی', 'نمی', 'می', 'بی', 'ب', 'ن', 'بر', 'باز', 'در', 'فرو', 'فرا', 'ز', 'ک'];

const VERB_PRE = ['همی', 'نمی', 'می', 'ب', 'ن'];
const VERB_END = ['د', 'ند', 'ید', 'یم', 'ی', 'م'];
// Present stems whose infinitive is not stem + یدن (خواهد ← خواستن), folded; the same list as tools/build_lexicon.py.
const IRR = {"خواه": "خواستن", "دان": "دانستن", "نشین": "نشستن", "کن": "کردن", "گو": "گفتن", "گوی": "گفتن", "بین": "دیدن", "شو": "شدن", "ده": "دادن", "ای": "امدن", "رو": "رفتن", "گیر": "گرفتن", "ار": "اوردن", "اور": "اوردن", "بر": "بردن", "زن": "زدن", "یاب": "یافتن", "ساز": "ساختن", "سوز": "سوختن", "دوز": "دوختن", "اموز": "اموختن", "شکن": "شکستن", "بند": "بستن", "جو": "جستن", "جوی": "جستن", "نه": "نهادن", "باش": "بودن", "تاب": "تافتن", "فروش": "فروختن", "افروز": "افروختن", "انداز": "انداختن", "پذیر": "پذیرفتن", "خیز": "خاستن", "نویس": "نوشتن", "گذار": "گذاشتن", "گذر": "گذشتن", "گسل": "گسستن", "شناس": "شناختن", "ریز": "ریختن", "اویز": "اویختن", "بیز": "بیختن", "نگر": "نگریستن", "گری": "گریستن", "زی": "زیستن", "میر": "مردن", "پوی": "پوییدن", "کار": "کاشتن", "دار": "داشتن", "گمار": "گماشتن", "انگار": "انگاشتن", "پندار": "پنداشتن", "فرست": "فرستادن", "ست": "ستدن", "ستان": "ستدن", "کوب": "کوفتن", "روب": "روفتن", "فریب": "فریفتن", "گداز": "گداختن", "نواز": "نواختن", "تاز": "تاختن", "باز": "باختن", "پرداز": "پرداختن", "شکاف": "شکافتن", "گشای": "گشادن", "ارای": "اراستن", "ارا": "اراستن", "پیرا": "پیراستن", "پیوند": "پیوستن", "رس": "رسیدن", "جه": "جستن", "خور": "خوردن", "بخش": "بخشیدن", "توان": "توانستن", "مان": "ماندن", "خوان": "خواندن", "ران": "راندن", "افشان": "افشاندن", "نشان": "نشاندن", "کش": "کشیدن", "شنو": "شنیدن", "نما": "نمودن", "نمای": "نمودن", "فزا": "افزودن", "فزای": "افزودن", "افزا": "افزودن", "اسا": "اسودن", "الا": "الودن", "ربا": "ربودن", "زدا": "زدودن", "سرا": "سرودن", "ستا": "ستودن", "فرما": "فرمودن", "فرمای": "فرمودن", "پیما": "پیمودن", "ازما": "ازمودن", "گشا": "گشادن"};
// r is a verb without its prefix (نگشود ← گشود): its infinitive (گشودن، بردند ← بردن، گشاید ← گشادن، گفتمش ← گفتن).
function verb(r, add) {
  for (const b of [r, ...['شان', 'تان', 'مان', 'ش', 'ت', 'م'].filter((s) => r.endsWith(s) && r.length - s.length >= 2).map((s) => r.slice(0, -s.length))]) {
    for (const st of [...VERB_END.filter((s) => b.endsWith(s) && b.length - s.length >= 2).map((s) => b.slice(0, -s.length)), b]) {
      if (IRR[st]) add(IRR[st]);
      if (/[دت]$/.test(st)) add(st + 'ن'); else { add(st + 'دن'); add(st + 'یدن'); }
    }
  }
}
// The infinitives a word could come from, best guess first (a negative ن is taken off before anything else).
export function verbForms(w) {
  const out = [];
  const add = (x) => { if (x.length >= 2 && !out.includes(x)) out.push(x); };
  for (const p of ['نمی', 'ن']) if (w.startsWith(p) && w.length - p.length >= 2) verb(w.slice(p.length), add);
  verb(w, add);
  for (const p of VERB_PRE) if (w.startsWith(p) && w.length - p.length >= 2) verb(w.slice(p.length), add);
  return out;
}

// The word itself, then without its endings and prefixes (دلم ← دل، زلفش ← زلف، حافظا ← حافظ).
function nounForms(w) {
  const out = [w];
  const add = (x) => { if (x.length >= 2 && !out.includes(x)) out.push(x); };
  if (w.length > 2 && w.endsWith('ا')) add(w.slice(0, -1));
  for (const s of SUF) if (w.endsWith(s) && w.length - s.length >= 2) add(w.slice(0, -s.length));
  for (const p of PRE) {
    if (!(w.startsWith(p) && w.length - p.length >= 2)) continue;
    const r = w.slice(p.length);
    add(r);
    for (const s of SUF) if (r.endsWith(s) && r.length - s.length >= 2) add(r.slice(0, -s.length));
  }
  return out;
}

const hex = (s) => [...s].map((c) => c.codePointAt(0).toString(16).padStart(4, '0')).join('-');
const files = new Map();
const get = (name) => {
  if (!files.has(name)) {
    const p = fetch(`data/lex/${name}.json`).then((r) => (r.ok ? r.json() : {})).catch(() => { files.delete(name); return {}; });
    files.set(name, p);
  }
  return files.get(name);
};
let split = null;
async function entries(k) {
  if (!split) split = fetch('data/lex/index.json').then((r) => r.json()).then((a) => new Set(a)).catch(() => { split = null; return new Set(); });
  const two = hex(k.slice(0, 2));
  const name = (await split).has(two) && k.length > 2 ? hex(k.slice(0, 3)) : two;
  return (await get(name))[k] || null;
}

// Does the word look like a verb? 2: surely (a می/همی prefix, a present ending ند/ید/یم, a past stem with a
// personal ending دانستم/گفتمش, or ب/ن with an ending or a known present stem: بخشم، نخواهی، بنشین).
// 1: only maybe, a bare past stem (گفت، بود، دوست): then only stem + ن counts. 0: no.
const PRON = ['شان', 'تان', 'مان', 'ش', 'ت', 'م'];
function verbal(w) {
  if (/^(همی|نمی|می)../.test(w)) return 2;
  const bases = [w, ...PRON.filter((s) => w.endsWith(s) && w.length - s.length >= 2).map((s) => w.slice(0, -s.length))];
  if (bases.some((b) => /(ند|ید|یم)$/.test(b) || /[دت](م|ی|یم|ید|ند)$/.test(b))) return 2;
  if (/^[بن]/.test(w) && (bases.some((b) => /(ی|م|د|ت)$/.test(b)) || IRR[w.slice(1)])) return 2;
  return /[دت]$/.test(w) ? 1 : 0;
}

// The meanings of a word as written in the poem: a list of { head, entries: [[headword, pron, pos, gloss], ...] },
// empty when nothing is found. A word that looks like a verb shows its infinitive first (نگشود ← گشودن، می‌زیبد ←
// زیبیدن، بیند ← دیدن), then the word's own entries when it is also a word by itself (آرد ← آوردن + آرد).
export async function lookup(word) {
  const w = fold(word);
  if (w.length < 2) return [];
  let noun = null, nounK = null, names = null;
  for (const k of nounForms(w)) {
    const es = await entries(k);
    if (!es) continue;
    // A form that is only a place or person name (گشو: a village) gives way to a later one with a real meaning.
    if (k !== w && es.every((e) => /اِخ/.test(e[2]))) { names ||= { head: es[0][0] || k, entries: es }; continue; }
    noun = { head: es[0][0] || k, entries: es }; nounK = k;
    break;
  }
  const how = verbal(w);
  let verb = null;
  if (how || !noun) {
    for (const v of how === 1 ? [IRR[w.slice(0, -1)], w + 'ن'].filter(Boolean) : verbForms(w)) {
      const es = await entries(v);
      if (es && es.some((e) => /^مص/.test(e[2]))) { verb = { head: es[0][0] || v, entries: es.filter((e) => /مص/.test(e[2])) }; break; }
    }
  }
  if (verb) return noun && nounK === w ? [verb, noun] : [verb];
  return noun ? [noun] : names ? [names] : [];
}

// Vowel marks of the poem word against each entry's pronunciation (Navid 2026-12-07): when the poem writes
// تُرک, the entries read [تَ] and [تَ رَ] are hidden. Only the short vowels count (fatha, damma, kasra), and never
// the mark on the last letter (that is the ezafe: تُرکِ). A word with no marks keeps every entry.
const VOW = { 'َ': 'a', 'ُ': 'o', 'ِ': 'e' };
const isLetter = (c) => /[ء-يٱ-ۓ]/.test(c);
const baseOf = (c) => fold(c) || c;
function poemVowels(word) {
  const out = [];
  for (const c of word.replace(/[‌\s]/g, '')) {
    if (isLetter(c)) out.push({ l: baseOf(c), v: null });
    else if (VOW[c] && out.length) out[out.length - 1].v = VOW[c];
  }
  if (out.length) out[out.length - 1].v = null;
  return out;
}
function pronGroups(pron) {
  const pairs = [];
  let last = null;
  for (const c of pron.replace(/[\s/]/g, '')) {
    if (isLetter(c)) { last = { l: baseOf(c), v: null }; pairs.push(last); }
    else if (VOW[c] && last) last.v = VOW[c];
  }
  const groups = [];
  for (const p of pairs) {
    const g = groups[groups.length - 1];
    if (g && g.l === p.l) { if (p.v) g.vs.add(p.v); } else groups.push({ l: p.l, vs: new Set(p.v ? [p.v] : []) });
  }
  return groups;
}
function fits(pv, pron) {
  let i = 0;
  for (const g of pronGroups(pron)) {
    const j = pv.findIndex((x, k) => k >= i && x.l === g.l);
    if (j < 0) continue;
    if (pv[j].v && g.vs.size && !g.vs.has(pv[j].v)) return false;
    i = j + 1;
  }
  return true;
}
export function byMarks(word, entries) {
  const pv = poemVowels(word);
  if (!pv.some((x) => x.v)) return entries;
  const kept = entries.filter((e) => !e[1] || fits(pv, e[1]));
  return kept.length ? kept : entries;
}
