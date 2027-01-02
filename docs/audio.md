# Générer les audios (Kokoro, sur le Mac)

Chaque unité a deux audios : américain (voix `af_heart`) et britannique (`bm_fable`). Ils sont fabriqués sur le Mac avec Kokoro, gratuitement, puis envoyés dans le stockage (MinIO en local, Scaleway en production). Les fichiers MP3 restent hors de git ; seuls les JSON de `content/` (clé du fichier, durée, horodatages) sont commités.

Le fonctionnement technique est décrit dans [Architecture.md](../Architecture.md#fabriquer-les-audios) et le choix de Kokoro dans l'[ADR 0002](adr/0002-synthese-vocale.md).

## Installation (une seule fois)

```bash
brew install python@3.11 espeak-ng ffmpeg
cd ~/Desktop/foia/githome/english
python3.11 -m venv .venv-audio
source .venv-audio/bin/activate
pip install kokoro "torch<2.9" numpy soundfile
```

`.venv-audio` est ignoré par git. Sans ffmpeg, les fichiers sont produits en WAV au lieu de MP3.

## Générer ce qui manque

Le script ne traite que les unités dont l'audio est encore à faire (statut `to_generate`) : on peut le relancer sans risque, il reprend là où il s'était arrêté.

```bash
cd ~/Desktop/foia/githome/english
git pull
git checkout -b audios-<date>            # par exemple audios-2027-01-10
source .venv-audio/bin/activate
python scripts/audio/generate_kokoro.py
```

Variantes :

| Commande | Effet |
|---|---|
| `python scripts/audio/generate_kokoro.py content/c1/` | un seul niveau (dossiers : `a2`, `b1`, `b1p`, `b2`, `b2p`, `c1`) |
| `python scripts/audio/generate_kokoro.py content/b2/module-03/` | un seul module |
| `python scripts/audio/generate_kokoro.py b1-m04-unit-02` | une seule unité |
| `python scripts/audio/generate_kokoro.py placement` | les questions d'écoute du test de positionnement |
| `--accent us` ou `--accent uk` | un seul accent |
| `--force` | refait même les audios déjà générés (après une correction du texte) |

### Pour une longue génération (plusieurs heures)

Pour que le Mac ne se mette pas en veille et que la génération continue si le terminal est fermé :

```bash
nohup caffeinate -i python scripts/audio/generate_kokoro.py > kokoro.log 2>&1 &
tail -f kokoro.log            # suivre l'avancement (Ctrl+C arrête seulement l'affichage)
```

Pour savoir combien d'unités restent à faire :

```bash
grep -l '"to_generate"' content/*/module-*/*.json | wc -l
```

## Après la génération

1. **Écouter** quelques unités dans `content/audio/<niveau>/<module>/`.
2. **Envoyer** les fichiers et les horodatages dans la base et le stockage local : `pnpm db:import`.
3. **Vérifier** dans l'application (`pnpm dev`) que l'écoute fonctionne.
4. **Commiter** les JSON modifiés (pas les MP3, déjà ignorés par git) et ouvrir une PR :

   ```bash
   git add content
   git commit -m "Audios Kokoro : <ce qui a été généré>"
   git push -u origin audios-<date>
   ```

En production, les mêmes MP3 seront envoyés dans l'Object Storage de Scaleway par `pnpm db:import` lancé avec les variables `S3_*` de production (voir [deploiement.md](deploiement.md)).

## Corriger une unité

Après une modification du texte d'une unité : remettre son audio à faire avec `--force` sur cette unité seulement, par exemple `python scripts/audio/generate_kokoro.py b2-m05-unit-01 --force`, puis reprendre les étapes « Après la génération ».
