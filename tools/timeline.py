#!/usr/bin/env python3
"""Writes data/timeline.json for the hidden timeline page (sorayesh.com/timeline, Navid 2026-11-30).

One row per poet, oldest first: [slug, name, birth, death, flags], years in lunar hijri as Ganjoor gives them;
flags: 1 = birth year certain, 2 = death year certain. Reads the poet files of both data repos
(data/p here, ../sher-parsi-data/data/p beside the repo). Run after tools/bundle.py.
"""
import glob, json, os

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Hand-checked years (tools/timeline_fixes.tsv) win over Ganjoor's, whose flags leave even Rumi and Bahar «approximate».
FIX = {}
for line in open(f'{HERE}/tools/timeline_fixes.tsv', encoding='utf-8'):
    if line.strip() and not line.startswith('#'):
        s, b, bs, d, ds = line.split('\t')[:5]
        FIX[s] = (int(b), bs.strip() == '1', int(d), ds.strip() == '1')
rows = []
for f in glob.glob(f'{HERE}/data/p/*.json') + glob.glob(f'{HERE}/../sher-parsi-data/data/p/*.json'):
    p = json.load(open(f, encoding='utf-8'))
    b, d = p.get('BirthYearInLHijri'), p.get('DeathYearInLHijri')
    if not b or not d:
        continue
    if d < b:  # a slip in Ganjoor's data (saeeda: born 1105, died 1077): keep the span, call both years approximate
        b, d = d, b
        p['ValidBirthDate'] = p['ValidDeathDate'] = False
    slug = os.path.basename(f)[:-5]
    if slug in FIX:
        b, p['ValidBirthDate'], d, p['ValidDeathDate'] = FIX[slug]
    rows.append([slug, p.get('Nickname') or p.get('Name'), b, d,
                 (1 if p.get('ValidBirthDate') else 0) | (2 if p.get('ValidDeathDate') else 0)])
rows.sort(key=lambda r: (r[2], r[3], r[0]))
with open(f'{HERE}/data/timeline.json', 'w', encoding='utf-8') as o:
    o.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False) for r in rows) + '\n]\n')
print(len(rows), 'poets')
