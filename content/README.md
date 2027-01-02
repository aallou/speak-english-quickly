# Contenu pédagogique SpeakLoop

Le contenu est rédigé par Claude, puis relu par vous avant publication. Un fichier JSON par unité, validé par [`schema/unit.schema.json`](schema/unit.schema.json). Le script d'import (étape 5 du plan) charge ces fichiers en base.

```
content/
├─ schema/unit.schema.json       format d'une unité
├─ b1/module-01/                 B1, module 1 « Nouveaux départs »
│  ├─ unit-01.json  The first step   (present perfect / prétérit)
│  ├─ unit-02.json  Small steps      (instead of + -ing)
│  ├─ unit-03.json  A new city       (used to / be used to)
│  └─ review-01.json Starting again  (révision des unités 1 à 3)
├─ b1/module-02/                 B1, module 2 « Au travail »
│  ├─ unit-01.json  The interview          (will / be going to)
│  ├─ unit-02.json  A difficult colleague  (should / shouldn't)
│  ├─ unit-03.json  Working from home      (too / enough)
│  └─ review-01.json A new team
├─ b1/module-03/                 B1, module 3 « En voyage »
│  ├─ unit-01.json  The missed train         (prétérit continu / simple)
│  ├─ unit-02.json  Lost in translation      (if + présent, will)
│  ├─ unit-03.json  A night in the mountains (who, which, that, where)
│  └─ review-01.json On the road
└─ placement/questions.json      banque du test de positionnement
```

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
