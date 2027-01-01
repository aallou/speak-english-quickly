# ADR 0003 : accès aux données

- **Statut** : proposé (01/01/2027)
- **Contexte** : étape 5 du plan. Le cahier (§9) prévoyait PostgreSQL et Prisma. Il faut fixer la version et la manière de s'en servir.

## Décision

- **PostgreSQL 17** (Scaleway Managed Database en production, Docker en local).
- **Prisma ORM 7.10**, dans un paquet partagé `packages/db` :
  - générateur `prisma-client` (client 100 % TypeScript, sans moteur Rust) et pilote `@prisma/adapter-pg` ;
  - migrations versionnées dans `packages/db/prisma/migrations`, appliquées par `prisma migrate deploy` au déploiement ;
  - script d'import idempotent du dossier `content/` (relançable à chaque modification du contenu).

## Pourquoi pas Prisma 8 ?

Prisma 8 est sorti en version stable fin décembre 2026. C'est une réécriture importante (nouvelle chaîne d'outils, migrations en graphe). Il a quelques jours : les bibliothèques qui s'appuient sur Prisma, comme Better Auth pour la connexion par code (étape 7), doivent encore suivre. On démarre sur la 7.10, mûre et documentée, et on réévaluera la migration vers la 8 avant la bêta (étape 17).

## Alternatives écartées

| Option | Raison |
|---|---|
| Drizzle ORM | Très bon, plus proche du SQL, mais migrations et relations moins guidées ; Prisma était déjà retenu dans le cahier. |
| Kysely / SQL brut | Plus de code à écrire et à maintenir pour un gain faible à notre échelle. |
| Prisma 8 | Trop récent (voir plus haut). |

## Conséquences

- Les types générés servent à l'API ; le web et le mobile ne parlent jamais directement à la base, ils passent par l'API et `@speakloop/api-client`.
- Les identifiants stables du contenu (`b1-m01-unit-01`, `pl-a2-01`) sont gardés en base : réimporter ne casse pas la progression des apprenants.
- Les audios ne sont jamais stockés en base ni exposés en URL publique : on garde la clé de l'objet, et l'API fournit une URL signée à la demande.
