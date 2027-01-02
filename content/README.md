# Contenu pédagogique SpeakLoop

Le contenu est rédigé par Claude, puis relu par vous avant publication. Un fichier JSON par unité, validé par [`schema/unit.schema.json`](schema/unit.schema.json). Le script d'import (étape 5 du plan) charge ces fichiers en base.

```
content/
├─ schema/unit.schema.json      format d'une unité
├─ <niveau>/module-NN/          ex. b1/module-04, b1p/module-01 (B1+)
│  ├─ unit-01.json … unit-03.json
│  └─ review-01.json            révision des unités 1 à 3
└─ placement/questions.json     banque du test de positionnement
```

La liste complète des modules et unités, avec leur thème et leur point de grammaire, est dans [`docs/programme.md`](../docs/programme.md), générée par `python3 scripts/content/programme.py`.

**Écrire un module** : rédiger un fichier source compact (format décrit en tête de [`scripts/content/build_units.py`](../scripts/content/build_units.py)), puis `python3 scripts/content/build_units.py source.txt`. Le script découpe les phrases, compte les mots, prépare les audios à générer et vérifie les règles ci-dessous (longueur, 15 mots présents dans le texte, 4 questions).

## Fiche modèle d'une unité

| Élément | Règle |
|---|---|
| Texte | Histoire courte et concrète, un personnage, un problème, une évolution. Longueur selon le niveau (tableau ci-dessous). Pas de noms de marques ni de personnes réelles. |
| Phrases (`segments`) | Découpées automatiquement, 6 à 14 par texte, utilisées pour le shadowing. |
| Grammaire | Un seul point par unité, expliqué en français, 3 exemples tirés ou proches du texte, une astuce. |
| Vocabulaire | 15 mots ou expressions du niveau, **tous présents dans le texte** (`form_in_text` donne la forme exacte, vérifiée par script), avec définition simple en anglais, traduction française et un exemple différent du texte. |
| Questions orales | 4 questions ouvertes : 1 expérience personnelle, 1 qui fait employer le point de grammaire, 1 de description, 1 d'opinion. |
| Audio | **Deux versions par unité : américaine (`us`) et britannique (`uk`)**, au choix de l'apprenant. Voix fixes validées le 01/01/2027 : **Heart** (femme, américaine, Kokoro `af_heart`) et **Fable** (homme, britannique, Kokoro `bm_fable`), pour toutes les unités. Horodatage par mot et par phrase pour chaque version. |
| Variantes | Un mot qui change selon l'accent (*flat* / *apartment*) porte `variant_us` et `variant_uk` dans la fiche vocabulaire. |
| Révision | Nouveau texte qui réemploie au moins 15 mots des 3 unités précédentes, exercices de rappel pour chaque point de grammaire, 4 questions orales qui mobilisent le module entier. |

| Niveau | Longueur du texte | Durée audio visée |
|---|---|---|
| A2 | 90 à 120 mots | 45 à 60 s |
| B1 / B1+ | 120 à 180 mots | 55 à 75 s |
| B2 / B2+ | 170 à 230 mots | 70 à 95 s |
| C1 | 220 à 280 mots | 90 à 110 s |

## Relecture (à faire par vous)

Pour chaque unité, vérifier : le texte sonne naturel et reste au niveau ; les 15 mots sont utiles ; la grammaire est juste ; les questions donnent envie de parler. Passer `status` de `draft` à `published` une fois relu : seules les unités publiées sont visibles des apprenants (le back-office permet aussi de publier).

## Test de positionnement

`placement/questions.json` : 72 questions (12 par niveau, de A2 à C1 : 5 de grammaire, 4 de vocabulaire, 3 d'écoute). Les questions d'écoute contiennent leur transcription, qui sera transformée en audio, dans les deux accents. L'algorithme adaptatif est décrit dans le fichier. Objectif : 120 questions avant l'étape 8, pour éviter qu'un apprenant qui repasse le test retombe sur les mêmes.
