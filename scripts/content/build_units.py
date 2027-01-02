#!/usr/bin/env python3
"""Transforme un fichier source compact (un module par fichier) en fichiers JSON d'unités.

Usage : python3 scripts/content/build_units.py source.txt [...]  (écrit dans content/<niveau>/module-NN/)

Format du source :
  M <niveau> <module> | <titre du module en français>
  U <n> | <titre anglais> | <thème en français>
  P: <texte>
  G: <titre FR> | <explication FR> | <ex1> ; <ex2> ; <ex3> | <astuce FR>
  V: <mot> | <nature> | <forme dans le texte> | <définition EN> | <traduction FR> | <exemple EN> [| us=<forme US> | uk=<forme UK>]
  S: <q1> | <q2> | <q3> | <q4>
  R | <titre anglais>                        (révision, numéro 4)
  P: <texte>
  RV: <mot>@<unité>, <mot>@<unité>, ...
  GR: <point> | <phrase> => <réponse> ; <phrase> => <réponse>
  S: ...
Les lignes vides et celles qui commencent par # sont ignorées.
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RANGES = {'A2': (80, 135), 'B1': (110, 195), 'B1+': (110, 200), 'B2': (160, 245), 'B2+': (160, 250), 'C1': (205, 295)}
VOICES = {'us': 'af_heart', 'uk': 'bm_fable'}


def slug(level):
    return level.lower().replace('+', 'p')


def segments(text):
    """Découpe le texte en phrases (fin de phrase suivie d'une majuscule ou d'un guillemet ouvrant)."""
    out, buf, i = [], '', 0
    while i < len(text):
        c = text[i]
        buf += c
        if c in '.!?':
            j = i + 1
            while j < len(text) and text[j] in "'’\"”":
                buf += text[j]
                j += 1
            i = j - 1
            if j + 1 < len(text) and text[j] == ' ' and (text[j + 1].isupper() or text[j + 1] in "'‘\"“"):
                out.append(buf.strip())
                buf = ''
        i += 1
    if buf.strip():
        out.append(buf.strip())
    return [{'index': k + 1, 'text': s} for k, s in enumerate(out)]


def audio(level, mod, uid):
    return {acc: {'voice': v, 'status': 'to_generate', 'file': None, 'duration_ms': None,
                  'segment_timings': None, 'word_timings': None} for acc, v in VOICES.items()}


def build(path):
    lines = [l.rstrip() for l in Path(path).read_text(encoding='utf-8').splitlines()]
    level = mod = mtitle = None
    units, cur = [], None
    for l in lines:
        if not l.strip() or l.startswith('#'):
            continue
        if l.startswith('M '):
            head, mtitle = [x.strip() for x in l[2:].split('|', 1)]
            level, mod = head.split()
            mod = int(mod)
        elif l.startswith('U '):
            n, title, theme = [x.strip() for x in l[2:].split('|')]
            cur = {'kind': 'standard', 'number': int(n), 'title': title, 'theme_fr': theme, 'vocab': []}
            units.append(cur)
        elif l.startswith('R |'):
            cur = {'kind': 'review', 'number': 4, 'title': l[3:].strip(), 'theme_fr': 'Révision des unités 1 à 3'}
            units.append(cur)
        elif l.startswith('P:'):
            cur['text'] = l[2:].strip()
        elif l.startswith('G:'):
            t, e, ex, tip = [x.strip() for x in l[2:].split('|')]
            cur['grammar'] = {'title_fr': t, 'explanation_fr': e, 'examples_en': [x.strip() for x in ex.split(' ; ')], 'tip_fr': tip}
        elif l.startswith('V:'):
            f = [x.strip() for x in l[2:].split('|')]
            v = dict(zip(['word', 'part_of_speech', 'form_in_text', 'definition_en', 'translation_fr', 'example_en'], f[:6]))
            for extra in f[6:]:
                k, val = extra.split('=', 1)
                v['variant_' + k.strip()] = val.strip()
            cur['vocab'].append(v)
        elif l.startswith('S:'):
            cur['prompts'] = [x.strip() for x in l[2:].split(' | ')]
        elif l.startswith('RV:'):
            cur['recycled'] = []
            for item in l[3:].split(','):
                w, u = item.strip().rsplit('@', 1)
                cur['recycled'].append({'word': w.strip(), 'from_unit': int(u)})
        elif l.startswith('GR:'):
            point, rest = [x.strip() for x in l[3:].split('|', 1)]
            items = []
            for it in rest.split(' ; '):
                s, a = [x.strip() for x in it.split('=>')]
                items.append({'sentence': s, 'answer': a})
            cur.setdefault('recap', []).append({'point': point, 'items': items})
        else:
            raise SystemExit(f'{path}: ligne inconnue : {l[:60]}')

    errors = []
    lo, hi = RANGES[level]
    outdir = ROOT / 'content' / slug(level) / f'module-{mod:02d}'
    outdir.mkdir(parents=True, exist_ok=True)
    for u in units:
        kind = 'unit' if u['kind'] == 'standard' else 'review'
        num = u['number'] if kind == 'unit' else 1
        uid = f'{slug(level)}-m{mod:02d}-{kind}-{num:02d}'
        text = u['text']
        wc = len(text.split())
        segs = segments(text)
        where = f'{uid}'
        if not lo <= wc <= hi:
            errors.append(f'{where}: {wc} mots (attendu {lo}-{hi})')
        if not 5 <= len(segs) <= 16:
            errors.append(f'{where}: {len(segs)} phrases')
        if len(u.get('prompts', [])) != 4:
            errors.append(f'{where}: {len(u.get("prompts", []))} questions orales')
        d = {'level': level, 'module': mod, 'module_title_fr': mtitle, 'schema_version': 1, 'status': 'published',
             'id': uid, 'number': u['number'], 'kind': u['kind'], 'title': u['title'], 'theme_fr': u['theme_fr']}
        if kind == 'review':
            d['covers_units'] = [1, 2, 3]
        d['passage'] = {'title': u['title'], 'text': text, 'word_count': wc}
        low = text.lower()
        if kind == 'unit':
            d['grammar'] = u['grammar']
            if len(u['vocab']) != 15:
                errors.append(f'{where}: {len(u["vocab"])} mots de vocabulaire')
            for v in u['vocab']:
                if v['form_in_text'].lower() not in low:
                    errors.append(f'{where}: « {v["form_in_text"]} » absent du texte')
            d['vocabulary'] = u['vocab']
        else:
            d['recycled_vocabulary'] = u['recycled']
            if len(u['recycled']) < 12:
                errors.append(f'{where}: seulement {len(u["recycled"])} mots réemployés')
            d['grammar_recap'] = u['recap']
        d['speaking_prompts'] = u['prompts']
        d['segments'] = segs
        d['audio'] = audio(level, mod, uid)
        out = outdir / f'{kind}-{num:02d}.json'
        out.write_text(json.dumps(d, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    if len(units) != 4:
        errors.append(f'{level} module {mod}: {len(units)} unités au lieu de 4')
    return errors


if __name__ == '__main__':
    errs = []
    for p in sys.argv[1:]:
        errs += build(p)
    for e in errs:
        print('ERREUR', e)
    sys.exit(1 if errs else 0)
