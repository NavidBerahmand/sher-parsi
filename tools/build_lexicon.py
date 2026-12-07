#!/usr/bin/env python3
"""Build data/lex/: the word meanings a long press on a poem word shows (test, 2026-12).

Source: لغت‌نامهٔ دهخدا as dumped in github.com/nimah79/Dehkhoda-SQL (33 .sql.gz files).
  git clone --depth 1 https://github.com/nimah79/Dehkhoda-SQL ../Dehkhoda-SQL
  python3 tools/build_lexicon.py ../Dehkhoda-SQL

Only headwords that a word of the site's poems can reach are kept (every poet in data/b and,
when it sits beside this repo, ../sher-parsi-data/data/b), and each entry is cut to one short
line: pronunciation, part of speech and the first definitions. Place and person names
(اِخ) are dropped unless a word has nothing else.

Output: data/lex/<key>.json, key = the folded first two letters of the headword as hex code
points ("0628-0631" = بر); a big two-letter file is split by the third letter (index.json). Each file maps a folded headword to its entries:
  {"<fold>": [["<headword>", "<pron>", "<pos>", "<gloss>"], ...]}
The folding and the word forms tried must stay in step with js/lexicon.js.
"""
import glob, gzip, html, json, os, re, sys
from collections import defaultdict

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'data', 'lex')
SPLIT = 48000

# ---- folding: the same as fold() in js/lexicon.js -------------------------------------------
_DEL = set(range(0x064B, 0x0660)) | {0x0670, 0x0640, 0x0654, 0x0655, 0x200C, 0x200D, 0x200E, 0x200F, 0x00AD, 0x20, 0xA0, 0x0621}
_MAP = {0x064A: 'ی', 0x0649: 'ی', 0x0626: 'ی', 0x0643: 'ک', 0x0629: 'ه', 0x06C0: 'ه', 0x06C1: 'ه',
        0x0622: 'ا', 0x0623: 'ا', 0x0625: 'ا', 0x0671: 'ا', 0x0624: 'و'}
_T = {c: None for c in _DEL}
_T.update(_MAP)


def fold(s):
    return s.translate(_T)


# ---- word forms: the same list and order as forms() in js/lexicon.js ------------------------
SUF = ['هایشان', 'هایتان', 'هایمان', 'هایش', 'هایت', 'هایم', 'های', 'ها', 'یشان', 'یتان', 'یمان', 'شان', 'تان', 'مان',
       'ترین', 'تر', 'گان', 'ان', 'ات', 'یی', 'ای', 'ست', 'است', 'ند', 'ید', 'یم', 'ش', 'ت', 'م', 'ی', 'د', 'ه']
PRE = ['همی', 'نمی', 'می', 'بی', 'ب', 'ن', 'بر', 'باز', 'در', 'فرو', 'فرا', 'ز', 'ک']


def forms(w):
    """Every form of a folded word to look up, best guess first."""
    out = [w]
    def add(x):
        if len(x) >= 2 and x not in out:
            out.append(x)
    if len(w) > 2 and w.endswith('ا'):
        add(w[:-1])                                   # حافظا، ساقیا، دلا
    stems = [w]
    for s in SUF:
        if w.endswith(s) and len(w) - len(s) >= 2:
            add(w[:-len(s)]); stems.append(w[:-len(s)])
    for p in PRE:
        if w.startswith(p) and len(w) - len(p) >= 2:
            r = w[len(p):]
            add(r); stems.append(r)
            for s in SUF:
                if r.endswith(s) and len(r) - len(s) >= 2:
                    add(r[:-len(s)]); stems.append(r[:-len(s)])
    for st in stems:                                  # گفت ← گفتن، بخش ← بخشیدن
        add(st + 'ن'); add(st + 'یدن'); add(st + 'دن')
    return out


# ---- the SQL dump ---------------------------------------------------------------------------
ESC = {'0': '\0', 'n': '\n', 'r': '\r', 't': '\t', 'Z': '\x1a', 'b': '\b'}


def rows(path):
    text = gzip.open(path, 'rt', encoding='utf-8').read()
    i, n = 0, len(text)
    while True:
        i = text.find('INSERT INTO `words`', i)
        if i < 0:
            return
        i = text.index('VALUES', i) + 6
        while True:
            while text[i] in ' \r\n\t,':
                i += 1
            if text[i] == ';':
                break
            assert text[i] == '(', text[i:i + 40]
            i += 1
            vals = []
            while True:
                while text[i] in ' \r\n\t':
                    i += 1
                if text[i] == "'":
                    i += 1; buf = []
                    while True:
                        c = text[i]
                        if c == '\\':
                            buf.append(ESC.get(text[i + 1], text[i + 1])); i += 2
                        elif c == "'":
                            if text[i + 1] == "'":
                                buf.append("'"); i += 2
                            else:
                                i += 1; break
                        else:
                            j = i
                            while text[j] not in "\\'":
                                j += 1
                            buf.append(text[i:j]); i = j
                    vals.append(''.join(buf))
                else:
                    j = i
                    while text[j] not in ',)':
                        j += 1
                    vals.append(text[i:j].strip()); i = j
                while text[i] in ' \r\n\t':
                    i += 1
                if text[i] == ',':
                    i += 1; continue
                assert text[i] == ')'
                i += 1; break
            yield vals[1], vals[2]


# ---- one short line per entry ---------------------------------------------------------------
TAG = re.compile(r'<[^<>]*>')
LANG = re.compile(r'^(?:از |ایضاً |در )?(?:پهلوی|اوستایی|اوستا|سانسکریت|یونانی|لاتینی|فرانسه|فرانسوی|انگلیسی|ارمنی|کردی|بلوچی|لری|گیلکی|'
                  r'افغانی|هندی|ترکی|مغولی|سریانی|آرامی|عبری|پازند|پارسی باستان|فارسی باستان|معرب|مأخوذ|مصحف|گویش|طبری|سغدی)')


JUNK = {'شود', 'یقال', 'ج', 'ج ِ', 'و', 'و رجوع به'}


def plain(markup):
    return re.sub(r'\s+', ' ', html.unescape(TAG.sub(' ', markup))).strip()


def entry(markup):
    t = plain(markup)
    m = re.match(r'^([^.\[(]*)\.?\s*(?:\[\s*([^\]]{0,60})\]\s*)?(?:\(([^()]{1,30})\)\s*)?', t)
    head = re.sub(r'\s*\.$', '', m.group(1)).strip()
    pron = re.sub(r'\s+', ' ', (m.group(2) or '')).strip()
    pos = (m.group(3) or '').strip()
    body = t[m.end():]
    body = re.sub(r'\([^()]*\)', '.', body)          # sources: (برهان) (آنندراج) ...
    out, size = [], 0
    for part in re.split(r'[.؛◄]', body):
        part = part.split(' :')[0].split(': ')[0].split('(')[0].strip(' ،,;:-')
        if not part or LANG.match(part) or part.startswith('رجوع') or len(part) < 2 or part in JUNK:
            continue
        if part in out:
            continue
        if out and size + len(part) > 130:
            break
        out.append(part[:160]); size += len(part) + 2
        if size > 130:
            break
    gloss = '، '.join(out)
    if not gloss:
        r = re.search(r'رجوع به ([^.(]{1,40}) شود', body)
        gloss = f'رجوع به {r.group(1).strip()}' if r else ''
    return [head, pron, pos, gloss]


def rank(e):
    pos = e[2]
    if 'اِخ' in pos:
        return 3
    if pos.startswith('ع') or 'ع ' in pos:
        return 1
    return 0


def poem_words():
    dirs = [os.path.join(ROOT, 'data', 'b'), os.path.join(ROOT, '..', 'sher-parsi-data', 'data', 'b')]
    words = set()
    split = re.compile(r'[\s،؛؟۔٫٬!?.,:;«»"\'()\[\]\-–—…*]+')
    for d in dirs:
        for f in glob.glob(os.path.join(d, '*.json')):
            for p in json.load(open(f, encoding='utf-8')).get('poems', {}).values():
                for v in p.get('V') or []:
                    if v[0] != 'P':
                        for w in split.split(v[1]):
                            w = fold(w)
                            if w:
                                words.add(w)
    return words


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, '..', 'Dehkhoda-SQL')
    lex = defaultdict(list)
    for f in sorted(glob.glob(os.path.join(src, '*.sql.gz'))):
        for word, meaning in rows(f):
            k = fold(word)
            if k:
                lex[k].append(meaning)
    print('headwords', len(lex))
    words = poem_words()
    print('poem words', len(words))
    keep = set()
    for w in words:
        for x in forms(w):
            if x in lex:
                keep.add(x)
    print('kept', len(keep))
    lex2 = defaultdict(dict)
    for k in keep:
        es = [entry(m) for m in lex[k]]
        es = [e for e in es if e[3]]
        names = [e for e in es if rank(e) == 3]
        es = [e for e in es if rank(e) < 3] or names[:2]
        es.sort(key=rank)
        if es:
            lex2[k[:2]][k] = es[:8]
    # One file per first two letters; a big one (over SPLIT bytes) is split again by the third letter,
    # and index.json lists those two-letter keys so the page knows to ask for the longer name.
    hexk = lambda s: '-'.join(f'{ord(c):04x}' for c in s)
    dump = lambda d: json.dumps(d, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
    files, split = {}, []
    for two, d in lex2.items():
        if len(dump(d).encode()) <= SPLIT:
            files[hexk(two)] = d
            continue
        split.append(hexk(two))
        parts = defaultdict(dict)
        for k, v in d.items():
            parts[k[:3]][k] = v
        for three, dd in parts.items():
            files[hexk(three)] = dd
    if os.path.isdir(OUT):
        for f in glob.glob(os.path.join(OUT, '*.json')):
            os.remove(f)
    os.makedirs(OUT, exist_ok=True)
    total = 0
    for key, d in files.items():
        b = dump(d)
        open(os.path.join(OUT, key + '.json'), 'w', encoding='utf-8').write(b)
        total += len(b.encode())
    open(os.path.join(OUT, 'index.json'), 'w', encoding='utf-8').write(json.dumps(sorted(split)))
    print('files', len(files), 'split', len(split), 'bytes', total)


if __name__ == '__main__':
    main()
