# Architecture technique de SpeakLoop

> Version 1, 1er janvier 2027 (après l'étape 5 du plan).
> Ce document décrit l'architecture **telle qu'elle est construite** et celle qui est **prévue**. Le besoin fonctionnel est dans le [cahier des besoins](docs/01-cahier-des-besoins.md), et les choix techniques argumentés dans les [ADR](docs/adr/).

## Sommaire

1. [Principes](#1-principes)
2. [Vue d'ensemble](#2-vue-densemble)
3. [Monorepo et paquets partagés](#3-monorepo-et-paquets-partagés)
4. [Stack locale de développement](#4-stack-locale-de-développement)
5. [Production chez Scaleway](#5-production-chez-scaleway)
6. [Données](#6-données)
7. [API](#7-api)
8. [Audio, accents et stockage](#8-audio-accents-et-stockage) ; 8 bis. [Progression et tableau de bord](#8-bis-progression-et-tableau-de-bord) ; 8 ter. [Codes d'activation et droits](#8-ter-codes-dactivation-et-droits) ; 8 quater. [Back-office](#8-quater-back-office) ; 8 quinquies. [Site public et langues](#8-quinquies-site-public-et-langues)
9. [Connexion sans mot de passe](#9-connexion-sans-mot-de-passe)
10. [Fabrication du contenu](#10-fabrication-du-contenu)
11. [Qualité, CI et déploiement](#11-qualité-ci-et-déploiement)
12. [Sécurité et données personnelles](#12-sécurité-et-données-personnelles)
13. [Application mobile (V3)](#13-application-mobile-v3)
14. [Modifier les diagrammes](#14-modifier-les-diagrammes)

---

## 1. Principes

- **Une seule API pour tous les clients.** Le site web, le back-office et, plus tard, l'app mobile passent par la même API versionnée (`/v1`). Aucun client ne parle directement à la base.
- **Code partagé en TypeScript.** Les types, schémas de validation (Zod) et règles métier sont écrits une fois dans `packages/core` et réutilisés par le web, l'API et le mobile.
- **Hébergement en Europe.** Scaleway, région Paris ([ADR 0001](docs/adr/0001-choix-hebergeur.md)).
- **Contenu versionné.** Les unités sont des fichiers JSON dans `content/`, relus puis importés en base par un script relançable.
- **Paramètres activables.** Les choix qui peuvent changer (ordre des unités, nombre d'écoutes, accent par défaut, etc.) sont des paramètres en base, pas du code (cahier, §6.1).

## 2. Vue d'ensemble

![Vue d'ensemble](docs/architecture/01-vue-ensemble.drawio.svg)

| Brique | Rôle | Technologie | État |
|---|---|---|---|
| Site web | Pages publiques, parcours de l'apprenant, back-office | Next.js 16 (App Router), React 19 | socle livré |
| API | Règles métier, droits d'accès, progression, URL signées | Fastify 5, Zod 4, Prisma 7 | socle livré |
| Base de données | Utilisateurs, contenu, progression, codes | PostgreSQL 17 | livrée (étape 5) |
| Stockage objet | Audios (2 accents), enregistrements des apprenants | Scaleway Object Storage (S3), MinIO en local | prévu |
| Email | Codes de connexion à 6 chiffres | Scaleway Transactional Email (SMTP), Mailpit en local | livré (étape 7) |
| Suivi des erreurs | Erreurs du web et de l'API | Sentry, région UE | prévu |
| Paiements | Abonnement | Stripe (V2), RevenueCat (V3) | plus tard |
| App mobile | Même parcours sur iOS et Android | Expo (React Native) | V3 |

## 3. Monorepo et paquets partagés

![Monorepo](docs/architecture/02-monorepo.drawio.svg)

Outils : **pnpm 10** (workspaces) et **Turborepo 2** (tâches en cache), TypeScript 6.0, ESLint 10, Prettier 3, Vitest 5.

```
apps/
  web/          Next.js : site, parcours, back-office
  api/          Fastify : API /v1, compilée avec tsup
  mobile/       Expo (V3, pas encore créée)
packages/
  core/         Types, schémas Zod, règles (déblocage, accent, marques de vocabulaire…)
  api-client/   Client typé de l'API, pour le web et le mobile
  db/           Schéma Prisma, migrations, client, import du contenu
  storage/      Stockage objet S3 (MinIO, Scaleway) : envoi et URL signées
  i18n/         Traductions FR / EN
  ui-tokens/    Couleurs, typographies, rayons (palette validée)
  config/       Configurations TypeScript et ESLint communes
content/        Unités (JSON), banque du test de positionnement, schéma
scripts/audio/  Génération des audios (Kokoro) et audio provisoire pour les tests
infra/          Docker Compose de développement
docs/           Cahier des besoins, plan, ADR, diagrammes
```

Règles métier de `packages/core` (règle R-08 du cahier : codées une seule fois, pour le web, le mobile et l'API) :

| Fichier | Règles |
|---|---|
| `flags.ts` | Paramètres activables, valeur du niveau prioritaire sur la valeur globale (§6.1) |
| `progress.ts` | Écoute complète à 95 %, texte débloqué après N écoutes, étapes requises pour terminer (R-01, R-02) |
| `unit-status.ts` | Statut des unités d'un niveau : ordre libre ou imposé, accès, prochaine unité (R-03) |
| `access.ts` | Unités gratuites, droits par niveau, codes d'activation (R-05, R-06) |
| `login-code.ts` | Codes de connexion : format, durée, essais, limite par heure (R-06b) |
| `accent.ts` | Accent utilisé : lecteur, puis profil, puis défaut (R-07b) |
| `vocabulary.ts` | Marques et mots maîtrisés (R-04) |
| `streak.ts` | Jour local et série de jours consécutifs (R-07) |
| `placement.ts` | Test de positionnement adaptatif et niveau conseillé (F-05) |
| `catalog.ts`, `unit-api.ts` | Contrats du catalogue et de la page unité ; surlignage mot par mot et suivi de la part jouée |

Règles de dépendance :

- `core` ne dépend de rien d'autre que Zod. Il doit tourner partout (navigateur, Node, React Native).
- `db` et `storage` ne sont utilisés **que** par l'API et les scripts. Le web et le mobile n'y ont pas accès.
- Les paquets sont publiés en TypeScript source (`exports: ./src/index.ts`) : Next les transpile (`transpilePackages`), tsup les intègre dans le bundle de l'API.

## 4. Stack locale de développement

![Stack locale](docs/architecture/04-stack-locale.drawio.svg)

### Prérequis

- Node.js 22 (voir `.nvmrc`) et pnpm 10 (`corepack enable`)
- Docker Desktop (pour PostgreSQL, MinIO et Mailpit)
- Pour générer des audios : Python 3.11, `espeak-ng` (Homebrew) et l'environnement `.venv-audio` (voir [ADR 0002](docs/adr/0002-synthese-vocale.md))

### Démarrer

```bash
pnpm install          # installe tout et génère le client Prisma
cp .env.example .env  # réglages locaux (jamais commités)
pnpm infra:up         # PostgreSQL, MinIO, Mailpit dans Docker
pnpm db:migrate       # crée ou met à jour les tables
pnpm db:import        # charge content/ en base (relançable)
pnpm dev              # site + API en mode développement
```

Arrêter les services : `pnpm infra:down` (les données restent dans les volumes Docker).

### Services et ports

| Service | Adresse | Identifiants locaux | Sert à |
|---|---|---|---|
| Site web | http://localhost:3000 | | Parcours et back-office |
| API | http://localhost:4000 (ex. `/health`, `/v1/levels`) | | API |
| PostgreSQL 17 | `localhost:5432`, base `speakloop` | `speakloop` / `speakloop` | Base de données |
| MinIO (S3) | API http://localhost:9000, console http://localhost:9001 | `speakloop` / `speakloop-secret` | Audios et enregistrements |
| Mailpit | SMTP `localhost:1025`, boîte http://localhost:8025 | | Lire les codes de connexion envoyés |

### Commandes utiles

| Commande | Effet |
|---|---|
| `pnpm lint` / `pnpm typecheck` / `pnpm test` / `pnpm build` | Vérifications, comme en CI |
| `pnpm format` | Met en forme tout le dépôt (Prettier) |
| `pnpm --filter @speakloop/db exec prisma studio` | Explorer la base dans le navigateur |
| `pnpm --filter @speakloop/db migrate:dev --name <nom>` | Créer une migration après un changement du schéma |
| `python scripts/audio/generate_kokoro.py` puis `pnpm db:import` | Générer les audios manquants (Mac, `.venv-audio`) et les envoyer dans le stockage |
| `pnpm admin:grant prenom@exemple.fr` | Donne le rôle admin à un compte (le premier admin ne peut pas être nommé depuis le back-office) |
| `pnpm codes:create --levels B1 --count 20 --days 365 [--expires 2027-12-31] [--out codes.csv]` | Créer une offre et un lot de codes d'activation, exportés en CSV (en attendant le back-office) |

Les tests d'intégration de la base (`*.db.test.ts`) ne tournent que si `DATABASE_URL` est défini.

## 5. Production chez Scaleway

![Production](docs/architecture/03-production.drawio.svg)

| Composant Scaleway | Usage | Taille de départ |
|---|---|---|
| Serverless Containers | Un conteneur pour le web, un pour l'API ; mise à l'échelle automatique | 1 instance minimum pour l'API (pas de démarrage à froid pendant l'écoute) |
| Managed Database for PostgreSQL | Base principale, sauvegardes quotidiennes | DB-DEV-S |
| Object Storage | Bucket privé des audios et enregistrements | quelques Go |
| Transactional Email | Envoi des codes de connexion | domaine vérifié (SPF, DKIM, DMARC) |
| Container Registry | Images Docker construites par la CI | |
| Secret Manager | `DATABASE_URL`, clés S3, clé email, clé Sentry | |
| Cockpit | Logs et métriques | offre gratuite |

Environnements prévus : **local** (Docker), **préproduction** (mêmes services, taille minimale) et **production**. Les migrations sont appliquées par `prisma migrate deploy` avant le démarrage de la nouvelle version de l'API.

**Images Docker** (`infra/docker/`, construites depuis la racine) :

- `api.Dockerfile` : bundle tsup + dépendances de production (`pnpm deploy --prod`), sans la CLI Prisma (≈ 480 Mo). La cible `migrate` contient la CLI et applique les migrations.
- `web.Dockerfile` : sortie `standalone` de Next (≈ 320 Mo). `NEXT_PUBLIC_API_URL` et `NEXT_PUBLIC_SITE_URL` sont passées en `--build-arg`.

Ressources à créer, variables, secrets, DNS de l'email, sauvegardes : voir [docs/deploiement.md](docs/deploiement.md).

## 6. Données

Le modèle complet est dans [`packages/db/prisma/schema.prisma`](packages/db/prisma/schema.prisma). Il suit le §7 du cahier. Le choix de Prisma 7 est expliqué dans l'[ADR 0003](docs/adr/0003-acces-donnees.md).

| Domaine | Tables |
|---|---|
| Comptes | `users` (accent préféré, niveau conseillé, fuseau horaire, objectif quotidien), `login_codes`, `sessions` |
| Contenu | `levels` → `modules` → `units` ; `unit_audios` (une ligne par accent) avec `word_timings` et `segment_timings` ; `segments`, `grammar`, `vocabulary_items` (variantes US et UK), `speaking_prompts` |
| Accès | `offers`, `entitlements`, `activation_codes` |
| Réglages | `feature_flags` (global ou par niveau) |
| Progression | `unit_progress` (écoutes, accent choisi pour l'unité, étapes faites), `word_uses`, `word_marks`, `recordings`, `daily_activity` |
| Test de positionnement | `placement_questions`, `placement_attempts`, `placement_results` |

Conventions : identifiants `cuid`, tables et colonnes en `snake_case`, dates en UTC. Les identifiants lisibles du contenu (`b1-m01-unit-01`, `pl-a2-01`) sont gardés comme clés stables, pour que les réimports ne cassent pas la progression des apprenants.

## 7. API

- Routes versionnées sous `/v1`, JSON uniquement, validées par des schémas Zod partagés avec les clients.
- Le client typé `@speakloop/api-client` est la seule façon d'appeler l'API depuis le web et le mobile.
- Routes existantes : `GET /health`, `GET /v1/levels`, `GET /v1/config`, la connexion et le profil (§9), le catalogue et le test de positionnement (ci-dessous), les unités (§8), la progression et le tableau de bord (§8 bis). Les routes prévues sont listées au §9 du cahier (authentification, unités, audio par accent, progression, codes d'activation, test de positionnement, back-office).
- Erreurs : format unique `{ error: { code, message } }`, codes HTTP standard.

**Catalogue** (sans compte possible ; la session, si elle existe, personnalise la réponse). `GET /v1/levels` liste les 6 niveaux (modules rédigés, unités terminées, droit en cours, niveau conseillé). `GET /v1/levels/:code` donne les modules et le statut de chaque unité (verrouillée faute de droit, verrouillée par l'ordre imposé, à commencer, en cours, terminée) et la prochaine unité à faire. Les statuts sont calculés par `computeUnitStatuses` (`packages/core/src/unit-status.ts`), avec les feature flags de la base (ordre des unités, unités gratuites). Pour l'instant, toutes les unités importées sont listées ; le filtre sur les unités publiées viendra avec le back-office.

**Test de positionnement** (connexion requise). 20 questions, commençant en B1, qui montent ou descendent d'un niveau selon les réponses ; règles dans `packages/core/src/placement.ts`. La tentative en cours et ses réponses restent en base (`placement_attempts`) : la bonne réponse n'est jamais envoyée au navigateur, et le test reprend là où il s'est arrêté.

| Route | Rôle |
|---|---|
| `POST /v1/placement/start` | Démarre un test (abandonne celui en cours) et renvoie la première question |
| `GET /v1/placement/current` | Reprend le test en cours |
| `POST /v1/placement/answer` | Enregistre la réponse à la question en cours ; renvoie la suivante, ou le résultat après la 20ᵉ |
| `GET /v1/placement/result` | Dernier résultat (le plus récent fait foi, le niveau conseillé est aussi copié sur le profil) |

Les 18 questions d'écoute ont leur audio Kokoro dans les deux accents (`content/audio/placement/<id>.<accent>.mp3`, clés `audio_key_us` / `audio_key_uk` en base). L'API renvoie l'URL signée de l'audio dans l'accent préféré de l'apprenant ; si cet audio n'existe pas (ou sans stockage), elle renvoie la transcription et le navigateur la lit par synthèse vocale, en secours.

## 8. Audio, accents et stockage

Chaque unité a **deux audios** : américain (voix Kokoro `af_heart`) et britannique (`bm_fable`), chacun avec ses propres horodatages, car le rythme diffère. Voir le cahier (§6.3) et l'[ADR 0002](docs/adr/0002-synthese-vocale.md).

- **Fichiers** : dans l'Object Storage, jamais en base. La base garde seulement la clé de l'objet, la voix, la durée et les horodatages.
- **Lecture** : l'API vérifie les droits de l'apprenant, choisit l'accent (règle R-07b : choix fait dans le lecteur pour l'unité, sinon préférence du profil, sinon `defaultAccent`), puis renvoie une **URL signée valable 1 heure** avec les horodatages. Le navigateur lit le fichier directement dans le stockage.
- **Enregistrements des apprenants** (réponses orales) : envoyés à l'API, qui les range dans le même stockage ; rattachés à l'unité, à la question et à l'accent écouté, relus par URL signée.
- **Code** : le paquet `@speakloop/storage` (client S3 : MinIO en local, Scaleway en production) est utilisé par l'API (URL signées) et par l'import du contenu (envoi des fichiers). Variables `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, et `S3_REGION` (`fr-par` chez Scaleway). Sans stockage configuré, l'API annonce les audios comme « pas encore prêts ».

### Fabriquer les audios

1. Sur le Mac, dans `.venv-audio` : `python scripts/audio/generate_kokoro.py` génère, phrase par phrase, l'audio de chaque unité dont le statut est `to_generate`, pour les deux accents. Le fichier va dans `content/audio/<niveau>/<module>/<unité>.<accent>.mp3` (ignoré par git, MP3 si ffmpeg est installé, sinon WAV). Le JSON de l'unité reçoit la clé du fichier, la durée, l'horodatage des phrases (pour le shadowing) et celui des mots (fourni par Kokoro), avec le statut `aligned`.
2. `pnpm db:import` envoie les fichiers absents du stockage (ou tous, avec `--force-upload`) et enregistre les horodatages en base.
3. On commite les JSON mis à jour, pas les fichiers audio.

Mode d'emploi pas à pas (installation, longue génération, reprise, correction) : [docs/audio.md](docs/audio.md).

Le même script génère aussi les questions d'écoute du test de positionnement (`python scripts/audio/generate_kokoro.py placement` pour elles seules) : un fichier par question et par accent, sans horodatage, et `content/placement/questions.json` passe en `generated`.

Pour les tests et la CI, `scripts/audio/placeholder_audio.py <copie de content>` fabrique un audio provisoire (un bip par mot, horodatage régulier) au même format, sans Kokoro.

### Page unité (les 5 étapes)

| Route | Rôle |
|---|---|
| `GET /v1/units/:slug` | Unité, statut, accent retenu, progression, audios (URL signée, horodatage des phrases). Le texte et l'horodatage des mots ne sont envoyés qu'une fois le texte débloqué (R-01). Refus `403 unit_locked` pour une unité verrouillée. Visiteur accepté pour les unités gratuites. |
| `GET /v1/units/:slug/audio?accent=` | Nouvelle URL signée, quand la précédente a expiré |
| `POST /v1/units/:slug/listens` | Déclare une écoute `{ accent, playedMs }` ; comptée si 95 % de l'audio a été parcouru (`isCompleteListen`) |
| `POST /v1/units/:slug/steps` | Marque une étape faite (`shadow`, `read`…), après le déblocage du texte |
| `PATCH /v1/units/:slug/accent` | Bascule US / UK du lecteur, retenue pour l'unité |
| `PUT /v1/vocabulary/:id/marks` | Grille de suivi : marques cochées (0 à 5) pour un mot (F-26) |
| `POST /v1/units/:slug/recordings?promptId=&durationMs=&accent=` | Envoie une réponse orale : le corps est le fichier audio (`audio/webm`, `audio/mp4`…, 5 Mo maximum). L'API le range dans le stockage (`recordings/<utilisateur>/<unité>/…`) et marque l'étape Oral |
| `GET /v1/units/:slug/recordings` | Historique des enregistrements, avec URL signées |
| `DELETE /v1/recordings/:id` | Supprime un enregistrement de l'apprenant |
| `POST /v1/units/:slug/complete` | Bouton « Terminer l'unité » : accepté si les étapes requises sont faites (R-02, `missingForCompletion`), sinon `409 unit_incomplete` avec la liste des étapes manquantes |

Une fois le texte débloqué, `GET /v1/units/:slug` renvoie aussi le contenu d'étude (`study`) : les 15 mots avec les marques de l'apprenant, la grammaire (ou, pour une révision, le vocabulaire repris et les exercices de rappel) et les 4 questions orales. La progression indique les réponses orales enregistrées et les étapes qui manquent pour terminer.

Les enregistrements passent par l'API plutôt que par une URL signée d'envoi : ils sont petits, et cela évite de configurer le CORS du stockage pour les envois depuis le navigateur.

La prononciation d'un mot de vocabulaire rejoue le passage de l'audio de l'unité où il est dit (`findPhrase`, dans core), dans l'accent choisi : pas de fichier audio par mot. La fiche imprimable (`/unites/[slug]/fiche`) a une mise en page A4 pour l'impression et l'enregistrement en PDF depuis le navigateur.

Côté web (`apps/web/app/unites/[slug]`), un seul élément audio sert aux trois étapes (`useUnitAudio`). La part réellement jouée est suivie par tranches de 250 ms (`PlayedTracker`, dans core), pour qu'une écoute compte quelle que soit la vitesse, mais pas en sautant. Le surlignage rattache chaque mot du texte à son horodatage (`alignTextToWords`, qui tolère les mots scindés par la synthèse) et cherche le mot en cours par dichotomie (`wordAt`). Le shadowing joue une phrase, puis laisse le temps de la répéter (durée de la phrase × 1,2).

![Écouter une unité](docs/architecture/06-ecouter-une-unite.drawio.svg)

## 8 bis. Progression et tableau de bord

| Route | Rôle |
|---|---|
| `GET /v1/dashboard` | Tableau de bord : série de jours (streak), minutes du jour face à l'objectif, 7 derniers jours, unité à reprendre avec sa prochaine étape, avancement par niveau, mots maîtrisés (5 marques), unités terminées |
| `POST /v1/activity/ping` | Une minute de pratique. Le web l'appelle chaque minute où la page unité est visible et utilisée (clic, touche ou audio en lecture). Une minute au plus toutes les 50 s |
| `POST /v1/progress/merge` | Fusionne la progression faite en invité, à la connexion : unités gratuites seulement, on garde le maximum des écoutes, l'union des étapes et le maximum des marques |

**Jour local et série.** `daily_activity` a une ligne par apprenant et par jour, dans son fuseau horaire (`users.time_zone`, envoyé par le navigateur à la connexion). Chaque étape qui avance (écoute comptée, étape marquée, réponse orale, unité terminée, fusion invitée) ajoute 1 à `steps_done` (`recordStep`, dans `apps/api/src/lib/activity.ts`). Un jour compte pour la série s'il a au moins une étape ; la série d'hier reste valable jusqu'à minuit.

**Mode invité.** Un visiteur peut faire les unités gratuites sans compte. Sa progression (écoutes, étapes, marques) est gardée dans le navigateur (`localStorage`, clé `speakloop.guest.v1`, `apps/web/app/lib/guest.ts`). Comme l'API ne connaît pas ses écoutes, `GET /v1/units/:slug?listens=N` lui renvoie le texte quand N atteint le seuil (unités gratuites seulement, le texte n'y est pas secret). À la connexion, le web envoie tout à `/v1/progress/merge`, puis l'efface du navigateur. La progression d'un compte est ensuite côté serveur : on la retrouve sur n'importe quel navigateur.

## 8 ter. Codes d'activation et droits

Une **offre** (`offers`) donne accès à un ou plusieurs niveaux, pour une durée en jours ou sans limite. Un **code d'activation** (`activation_codes`) appartient à une offre et à un lot ; sa saisie crée un **droit** (`entitlements`, source `code`) qui expire à la date de saisie + la durée de l'offre.

| Route | Rôle |
|---|---|
| `POST /v1/activation/redeem` | Saisie d'un code `{ code }` (connexion requise). Réponses : le droit créé, ou `404 activation_unknown`, `409 activation_used`, `410 activation_expired`, `410 activation_revoked`. 10 essais par adresse IP et par 10 minutes |
| `GET /v1/me/entitlements` | Les droits de l'apprenant, actifs ou expirés (écran Mon compte) |

- **Format** : `SPKL-B1-XXXX-XXXX` (`ALL` ou `MIX` pour une offre de plusieurs niveaux, `B1P` pour B1+). 8 caractères tirés au hasard parmi 25 (sans 0/O, 1/I/L, 2/Z, 5/S, 8/B), soit ≈ 37 bits : avec la limite d'essais, deviner un code est hors de portée. Règles dans `packages/core/src/activation.ts` et `access.ts` ; la saisie tolère minuscules et espaces (`normalizeActivationCode`).
- **Usage unique** (R-05) : dans une transaction, le code n'est pris que par une mise à jour conditionnelle (`redeemed_at IS NULL` et `revoked_at IS NULL`) ; un double clic ou deux comptes en même temps ne peuvent pas l'utiliser deux fois.
- **Lien code ↔ droit** : `entitlements.activation_code` garde le code qui a ouvert le droit (null pour un droit accordé à la main). La migration `revoke_codes` l'a rempli pour les droits existants.
- **Révocation** (`revokeCodes`, `packages/db/src/codes`) : `activation_codes.revoked_at` empêche toute saisie du code, définitivement. Pour les codes déjà utilisés, l'admin choisit à chaque fois : par défaut la personne garde son accès ; avec `removeAccess`, le droit ouvert par ce code expire tout de suite. Les autres droits de la personne, sa progression et l'historique (qui, quand) ne changent pas.
- **États d'un code** (`activationStatus`, `access.ts`) : disponible, utilisé, expiré, révoqué (l'emporte sur les autres). Le filtre « Utilisés » montre aussi les codes utilisés puis révoqués.
- **Protection du contenu payant** : inchangée, elle se fait à chaque requête d'unité (`computeUnitStatuses` : gratuite, droit en cours, ordre imposé ou libre selon `unitOrder`). Dès que le droit existe, le niveau s'ouvre, sans déconnexion.
- **Création des codes** : `createCodeBatch` et `exportBatchCsv` (`packages/db/src/codes`), utilisés par `pnpm codes:create` et, à l'étape 14, par le back-office.
- **Web** : `/activer` (lien « Débloquer ce niveau avec un code » sur un niveau verrouillé, et depuis Mon compte, qui liste les accès). Un visiteur non connecté passe par la connexion puis revient sur `/activer` (`/connexion?suite=`, chemins internes seulement).

## 8 quater. Back-office

Écrans sous `/admin` (web, en français), réservés aux comptes `role = admin`. L'API le vérifie à chaque requête (`requireAdmin`) ; le web ne fait qu'afficher « Accès réservé ». Le premier admin se nomme avec `pnpm admin:grant <email>`, les suivants depuis l'écran Utilisateurs.

| Écran | Routes | Rôle |
|---|---|---|
| Contenu | `GET /v1/admin/content`, `PATCH /v1/admin/modules/:id` | Niveaux → modules → unités, statut et état des audios |
| Éditeur d'unité | `GET`, `PUT /v1/admin/units/:slug`, `POST /v1/admin/units` | Texte et phrases, vocabulaire, grammaire, révision, questions orales, JSON brut |
| Audio | `POST` et `GET /v1/admin/units/:slug/audio/:accent`, `PUT /v1/admin/units/:slug/timings/:accent` | Téléversement d'un fichier par accent (40 Mo au plus), écoute, horodatage des phrases |
| Publication | `POST /v1/admin/units/:slug/publish` et `/unpublish` | Brouillon ou publiée (F-65) |
| Test de positionnement | `GET /v1/admin/placement-questions`, `PUT /v1/admin/placement-questions/:id` | Banque de questions, par niveau, activer ou désactiver |
| Codes | `GET /v1/admin/codes?q=&batchId=&status=&page=`, `POST /v1/admin/codes/revoke`, `GET /v1/admin/offers`, `POST /v1/admin/code-batches`, `GET /v1/admin/code-batches/:id/csv` | Codes générés (50 par page), leur état et qui les a utilisés ; révocation d'un code, d'une sélection ou d'un lot (§8 ter) ; offres, lots, export CSV |
| Utilisateurs | `GET /v1/admin/users?q=`, `GET`, `PATCH /v1/admin/users/:id`, `POST /v1/admin/users/:id/entitlements`, `DELETE /v1/admin/entitlements/:id` | Recherche, accès accordés à la main (source `manual`) ou retirés (ils expirent, l'historique reste), blocage, rôle |
| Paramètres | `GET`, `PUT /v1/admin/flags` | Les réglages du §6.1, pour tous les niveaux ou un seul, sans redéployer ; `null` revient à la valeur héritée |

**Un seul format d'unité.** L'éditeur travaille sur l'unité au format des fichiers de `content/` : le schéma (`unitFileSchema`, déplacé dans `packages/core/src/content.ts`) et ses règles (15 mots présents dans le texte, etc.) sont les mêmes que pour l'import. `exportUnit` relit une unité de la base dans ce format, `saveUnit` l'enregistre avec le code de l'import. L'onglet JSON permet de coller ou de télécharger le fichier : une unité faite dans le back-office peut être versionnée dans `content/`.

**Brouillon et publication.** Les apprenants ne voient que les unités publiées (`visibleUnits`, dans `apps/api/src/lib/learner.ts`) : catalogue, tableau de bord et page unité. Un admin voit aussi les brouillons, même verrouillés, pour les prévisualiser dans l'application. Publier exige un audio par accent, sa durée et l'horodatage de chaque phrase (`publishIssues`, dans core). Attention : `pnpm db:import` réécrit les unités présentes dans `content/`, avec le statut du fichier.

**Horodatage dans l'éditeur.** Trois façons, combinables : importer le JSON produit par `generate_kokoro.py` (phrases et mots), répartir les phrases sur la durée au prorata de leur longueur, ou caler chaque phrase à l'oreille (le bouton ⏱ copie la position de lecture). Le surlignage mot à mot de l'étape Lire demande l'horodatage des mots, que seul l'import fournit.

**Comptes bloqués.** `users.blocked_at` : la connexion est refusée (`403 account_blocked`) et les sessions sont fermées.

## 8 quinquies. Site public et langues

**Pages publiques** (F-71), dans `apps/web/app` : textes et gabarit dans `_site/` (dossier privé, hors routes), une route par page et par langue.

| Page | Français | Anglais |
|---|---|---|
| Accueil | `/` | `/en` |
| Méthode | `/methode` | `/en/method` |
| Tarifs | `/tarifs` | `/en/pricing` |
| Mentions légales | `/mentions-legales` | `/en/legal-notice` |
| Confidentialité | `/confidentialite` | `/en/privacy` |
| CGU | `/cgu` | `/en/terms` |

Les textes sont dans `_site/texts.ts` (et `HomePage.tsx` pour l'accueil). Les informations propres à l'éditeur, marquées **[À COMPLÉTER]** (société, adresse, contact, prix, prestataire d'email, durée des journaux), sont à remplir avant la mise en ligne. L'accueil est régénéré toutes les 10 minutes (liste des niveaux lue dans l'API).

**Langue de l'interface.** Un cookie `speakloop_locale` (`fr` ou `en`) fixe la langue de l'application ; à défaut, la langue du navigateur, sinon le français (`lib/locale-server.ts`). La mise en page racine la lit et la transmet aux composants par `LocaleProvider` / `useLocale()` (`lib/locale.tsx`). Le cookie est posé par le lien de langue de l'en-tête, par la visite d'une page `/en/…` (ou de son équivalent français), par le choix de langue de Mon compte et à la connexion (langue du profil). Les pages publiques ont une adresse par langue ; les pages de l'application (niveaux, unités, compte…) gardent la même adresse et s'affichent dans la langue du cookie. Un petit `proxy.ts` transmet le chemin demandé, pour que `<html lang>` soit juste sur les pages `/en`. Le back-office reste en français.

**Référencement.** Chaque page publique a un titre, une description, une adresse canonique et ses équivalents dans l'autre langue (`hreflang`, `_site/metadata.ts`), plus Open Graph. `sitemap.xml` liste les pages publiques dans les deux langues et `/niveaux` ; `robots.txt` exclut les espaces privés (`/admin`, `/compte`, `/tableau-de-bord`…). Les adresses absolues viennent de `NEXT_PUBLIC_SITE_URL`.

**Navigation.** Les pages de l'application (tableau de bord, niveaux, unités, compte, activation, test, connexion) passent par `_app/AppFrame.tsx`. Connecté : menu latéral à gauche (replié derrière un bouton « Menu » sous 900 px) avec Mon parcours, Reprendre (l'unité en cours), Mon niveau (niveau de l'unité en cours, sinon du test, sinon le dernier travaillé), Tous les niveaux, Test de positionnement, Activer un code, Mon compte, Back-office (admins), langue et déconnexion. Visiteur : l'en-tête du site public, qui affiche aussi Mon parcours, Mon compte et Se déconnecter quand une session existe. Fin d'unité : fenêtre de félicitations, puis retour automatique à la page du niveau après 4 secondes.

**Cookies.** Seulement le cookie de session et celui de langue, tous deux nécessaires au service : pas de bandeau de consentement (expliqué dans la politique de confidentialité).

## 9. Connexion sans mot de passe

Un code à 6 chiffres est envoyé par email à chaque connexion (règle R-06b : valable 10 minutes, 5 essais, 5 demandes par heure). Seule l'empreinte du code est stockée. La session dure 30 jours, dans un cookie `httpOnly` et `Secure` pour le web (un jeton dans le stockage sécurisé du téléphone pour le mobile). Le code est écrit dans l'API, sans bibliothèque d'authentification ([ADR 0004](docs/adr/0004-connexion-sans-mot-de-passe.md)). Routes : `POST /v1/auth/request-code`, `POST /v1/auth/verify-code`, `POST /v1/auth/logout`, `POST /v1/auth/logout-all`, `GET`, `PATCH` et `DELETE /v1/me`.

![Connexion par code](docs/architecture/07-connexion-par-code.drawio.svg)

## 10. Fabrication du contenu

![Fabrication du contenu](docs/architecture/05-pipeline-contenu.drawio.svg)

- Le format des fichiers est décrit dans [`content/schema/unit.schema.json`](content/schema/unit.schema.json) et vérifié à l'import par `packages/db/src/import/content-schema.ts` (15 mots par unité, chaque mot présent dans le texte, un audio par accent).
- **Volume** : 6 demi-niveaux (A2, B1, B1+, B2, B2+, C1) × 12 modules, chaque module ayant 3 unités et 1 révision, soit 216 unités et 72 révisions. La liste complète (thèmes, points de grammaire) est dans [`docs/programme.md`](docs/programme.md), générée par `python3 scripts/content/programme.py`.
- **Rédaction** : chaque module est écrit dans un fichier source compact (une ligne par élément : texte, grammaire, 15 mots, questions orales, et pour la révision les mots repris et les exercices de rappel), puis `python3 scripts/content/build_units.py <sources…>` produit les 4 fichiers JSON du module. Le script découpe le texte en phrases et vérifie les règles du niveau : nombre de mots du texte (de 80–135 en A2 à 205–295 en C1), 5 à 16 phrases, 15 mots présents dans le texte, 4 questions orales, au moins 12 mots repris dans la révision. Les sources sont gardées hors du dépôt ; ce sont les JSON de `content/` qui font foi.
- **Tests** : les tests d'import, du catalogue et du tableau de bord calculent les volumes attendus à partir de `content/` : ajouter un module ne demande pas de les modifier.
- La synthèse vocale tourne en local sur le Mac (Kokoro, gratuit), voir la section sur les audios : les unités ajoutées restent en `to_generate` tant que le script n'a pas été lancé.

## 11. Qualité, CI et déploiement

- **CI GitHub Actions** (à chaque PR et sur `main`) : format, lint, typecheck, tests (avec un service PostgreSQL 17 et les migrations appliquées), build.
- **Tests de bout en bout** (`apps/e2e`, Playwright, job `e2e` de la CI) : site public, parcours invité (3 écoutes, shadowing, création du compte, reprise de la progression), code d'activation, test de positionnement, back-office. Chaque scénario tourne sur ordinateur et sur mobile (Pixel 7). Les emails de connexion arrivent dans Mailpit, où les tests lisent le code. Le contenu est une copie de `content/` avec des audios provisoires (`scripts/audio/placeholder_audio.py`).
- **Accessibilité** : chaque page clé passe axe-core (WCAG 2.1 AA) ; le test échoue sur toute violation grave. Style « Doux et chaleureux » (`packages/ui-tokens` : couleurs, typos Fraunces et DM Sans via Fontsource, rayons, ombre ; exposés en variables CSS `--color-*`, `--font-*`, `--shadow`). Les noms des jetons sont sémantiques (`ink`, `action`, `accent`, `success`, `highlight`, `muted`…) pour pouvoir changer de palette sans toucher aux composants. Les couleurs claires (rose `#E889A6`, vert d'eau `#7CC4A4`) ne servent jamais au texte ; les boutons utilisent la framboise `#B3395F` (5,9:1 avec du blanc).
- **Performances** (mobile émulé, processeur ÷4, réseau 1,6 Mb/s, 02/01/2027) : LCP 360 à 390 ms et CLS 0 sur l'accueil, les niveaux, une unité et la connexion. La liste des niveaux affiche un squelette pendant le chargement pour éviter le décalage de mise en page.
- **Lancer localement** : stack locale démarrée, puis `pnpm build` et `DATABASE_URL=… pnpm --filter @speakloop/e2e e2e` (Mailpit requis sur les ports 1025 et 8025).
- **Branches** : une branche par étape du plan, fusionnée dans `main` après validation.
- **Déploiement** : workflow manuel `.github/workflows/deploy.yml` (préproduction ou production) : images poussées dans le Container Registry, migrations, mise à jour des conteneurs, vérification. Pas encore lancé : les ressources Scaleway restent à créer.
- **Erreurs** : Sentry côté API si `SENTRY_DSN` est défini.

## 12. Sécurité et données personnelles

- Données hébergées en France (Scaleway), sous-traitants européens quand c'est possible (Sentry UE).
- Aucun mot de passe stocké. Codes de connexion et jetons de session stockés sous forme d'empreinte.
- Codes d'activation : usage unique garanti en base, essais limités par adresse IP.
- Back-office : rôle admin vérifié par l'API à chaque requête ; les actions sensibles (droits, blocage, paramètres, lots et révocation de codes) sont journalisées.
- Audios et enregistrements privés, accessibles uniquement par URL signée à durée courte.
- Secrets dans Secret Manager et dans les secrets GitHub, jamais dans le code (`.env` est ignoré par git).
- Suppression du compte : suppression en cascade des données de l'apprenant (progression, enregistrements).

## 13. Application mobile (V3)

L'app Expo réutilisera `core`, `api-client`, `i18n` et `ui-tokens`, et la même API. Seules l'interface et la lecture audio (lecteur natif, lecture en arrière-plan) seront propres au mobile. Les achats intégrés passeront par RevenueCat.

## 14. Modifier les diagrammes

Les diagrammes sont des fichiers **`.drawio.svg`** dans [`docs/architecture/`](docs/architecture/) : GitHub les affiche comme des images, et [draw.io](https://app.diagrams.net) (ou l'extension draw.io de VS Code) les ouvre directement pour les modifier, car le schéma draw.io est enregistré dans le fichier.

Ils ont été générés par `docs/architecture/source/diagrams.py` (`python3 docs/architecture/source/diagrams.py docs/architecture`). Deux façons de les faire évoluer :

- **Dans draw.io** : ouvrir le fichier, modifier, enregistrer au même format. Le script ne doit alors plus être relancé pour ce diagramme, sinon il écrase les modifications.
- **Par le script** : modifier `diagrams.py` puis le relancer.
