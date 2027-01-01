# Application d'apprentissage de l'anglais (web + mobile)

Application web (puis mobile) pour apprendre à parler anglais : écouter, répéter, lire, réutiliser le vocabulaire, parler.

## Démarrer en local

Prérequis : Node.js 22 (voir `.nvmrc`), pnpm 10 (`corepack enable`), Docker.

```bash
pnpm install
cp .env.example .env
pnpm infra:up      # PostgreSQL, stockage S3 local (MinIO), boîte mail de test (Mailpit)
pnpm db:migrate    # crée les tables (migrations Prisma)
pnpm db:import     # charge le contenu de content/ en base (relançable)
pnpm dev           # API sur http://localhost:4000, site sur http://localhost:3000
```

Autres commandes : `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm format`.

## Organisation du dépôt

```
apps/
  api/          API Fastify (TypeScript) : /health, /v1/levels, /v1/config
  web/          Site Next.js, qui appelle l'API via @speakloop/api-client
packages/
  core/         Types, schémas Zod et règles métier partagés (web, mobile, API)
  api-client/   Client typé de l'API (réutilisé par l'app mobile)
  i18n/         Traductions FR / EN
  ui-tokens/    Couleurs, typographies, rayons
  db/           Schéma Prisma, migrations, client et import du contenu
  config/       Configurations TypeScript et ESLint communes
content/        Contenu pédagogique (JSON)
docs/           Cahier des besoins, plan, décisions d'architecture (ADR)
infra/          Docker Compose pour le développement
```

## Documents

- [Architecture technique](Architecture.md) (diagrammes draw.io, stack locale)
- [Cahier des besoins](docs/01-cahier-des-besoins.md)
- [Plan d'étapes](docs/02-plan-etapes.md)
- [ADR 0001 : choix de l'hébergeur](docs/adr/0001-choix-hebergeur.md)
- [ADR 0002 : synthèse vocale](docs/adr/0002-synthese-vocale.md)
- [ADR 0003 : accès aux données (Prisma 7)](docs/adr/0003-acces-donnees.md)
- [ADR 0004 : connexion sans mot de passe](docs/adr/0004-connexion-sans-mot-de-passe.md)
- [Contenu pédagogique](content/README.md)
- [Maquettes (canvas Claude)](https://claude.ai/artifact/M58y4FQAu3S3hqXhRbJLxK)
