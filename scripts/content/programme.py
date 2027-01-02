#!/usr/bin/env python3
"""Génère docs/programme.md : la liste des niveaux, modules et unités du dossier content/."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ORDER = ['a1', 'a2', 'b1', 'b1p', 'b2', 'b2p', 'c1']


def main():
    out = ['# Programme SpeakLoop', '',
           'Généré par `python3 scripts/content/programme.py` à partir de `content/`. Ne pas modifier à la main.', '']
    total_u = total_r = 0
    for lvl in ORDER:
        d = ROOT / 'content' / lvl
        if not d.is_dir():
            continue
        mods = sorted(d.glob('module-*'))
        units = [json.loads(f.read_text()) for m in mods for f in sorted(m.glob('*.json'))]
        units.sort(key=lambda u: (u['module'], u['number']))
        if not units:
            continue
        code = units[0]['level']
        n_u = sum(u['kind'] == 'standard' for u in units)
        n_r = len(units) - n_u
        total_u += n_u
        total_r += n_r
        out += [f'## {code} ({len(mods)} modules, {n_u} unités, {n_r} révisions)', '',
                '| Module | Unité | Titre | Thème | Grammaire |', '|---|---|---|---|---|']
        for u in units:
            g = u['grammar']['title_fr'] if u['kind'] == 'standard' else 'Révision'
            n = u['number'] if u['kind'] == 'standard' else 'R'
            out.append(f"| {u['module']}. {u['module_title_fr']} | {n} | {u['title']} | {u['theme_fr']} | {g} |")
        out.append('')
    out.insert(4, f'Total : {total_u} unités et {total_r} révisions.')
    out.insert(5, '')
    (ROOT / 'docs' / 'programme.md').write_text('\n'.join(out), encoding='utf-8')


if __name__ == '__main__':
    main()
