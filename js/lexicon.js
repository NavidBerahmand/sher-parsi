// Word meanings for a long press on a poem word (test): لغت‌نامهٔ دهخدا, cut down by tools/build_lexicon.py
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

// Every form of a folded word to look up, best guess first: the word itself, then without its endings and
// prefixes (دلم ← دل، می‌گفت ← گفت), then as an infinitive (گفت ← گفتن، بخشد ← بخشیدن).
export function forms(w) {
  const out = [w];
  const add = (x) => { if (x.length >= 2 && !out.includes(x)) out.push(x); };
  if (w.length > 2 && w.endsWith('ا')) add(w.slice(0, -1));
  const stems = [w];
  for (const s of SUF) if (w.endsWith(s) && w.length - s.length >= 2) { add(w.slice(0, -s.length)); stems.push(w.slice(0, -s.length)); }
  for (const p of PRE) {
    if (!(w.startsWith(p) && w.length - p.length >= 2)) continue;
    const r = w.slice(p.length);
    add(r); stems.push(r);
    for (const s of SUF) if (r.endsWith(s) && r.length - s.length >= 2) { add(r.slice(0, -s.length)); stems.push(r.slice(0, -s.length)); }
  }
  for (const st of stems) { add(st + 'ن'); add(st + 'یدن'); add(st + 'دن'); }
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

// The meanings of a word as written in the poem: a list of { head, entries: [[headword, pron, pos, gloss], ...] },
// empty when nothing is found. A verb is shown by its infinitive first (بردند ← بردن), then the stem's own entries.
export async function lookup(word) {
  const w = fold(word);
  if (w.length < 2) return [];
  for (const k of forms(w)) {
    const es = await entries(k);
    if (!es) continue;
    const out = [{ head: es[0][0] || k, entries: es }];
    if (/[دت]$/.test(k)) { // a past stem: بُرد ← بردن، گفت ← گفتن
      const inf = await entries(k + 'ن');
      if (inf && inf.some((e) => /^مص/.test(e[2]))) out.unshift({ head: inf[0][0] || k + 'ن', entries: inf });
    }
    return out;
  }
  return [];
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
