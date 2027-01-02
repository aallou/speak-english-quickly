# Mise en ligne chez Scaleway

Guide de la première mise en ligne (étape 16). Rien n'est encore créé : les comptes, les clés
et le domaine sont créés par le propriétaire du projet. **Aucune clé ne va dans le code ni
dans la conversation** : elles vont dans les secrets GitHub (environnements `staging` et
`production`) et dans la console Scaleway.

## 1. Ressources à créer (région fr-par), une fois par environnement

| Ressource | Réglage conseillé |
|---|---|
| Projet Scaleway | `speakloop-staging`, puis `speakloop-prod` |
| Managed Database for PostgreSQL 17 | DB-DEV-S, sauvegardes automatiques quotidiennes (rétention 7 jours), TLS obligatoire |
| Object Storage | bucket privé `speakloop-audio-<env>`, **versionnage activé** |
| Container Registry | espace de noms `speakloop` (privé) |
| Serverless Containers | espace de noms `speakloop`, deux conteneurs : `api` (port 4000, **min 1 instance**) et `web` (port 3000, min 0 en préproduction) |
| Transactional Email (TEM) | domaine d'envoi vérifié (voir §4) |
| Clé d'API IAM | pour GitHub Actions seulement : droits Registry + Serverless Containers du projet |

Domaines : `speakloop.<tld>` → conteneur `web`, `api.speakloop.<tld>` → conteneur `api`
(domaines personnalisés des Serverless Containers, certificats TLS automatiques).
Même site (même domaine parent) : le cookie de session fonctionne entre les deux.

## 2. Variables des conteneurs (console Scaleway)

**api** (variables « secrètes » pour celles marquées 🔒) :

| Variable | Valeur |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` 🔒 | URL de la base managée, avec `?sslmode=require` |
| `AUTH_SECRET` 🔒 | 48 caractères aléatoires (`openssl rand -base64 36`) |
| `WEB_ORIGIN` | `https://speakloop.<tld>` |
| `S3_ENDPOINT` / `S3_BUCKET` | `https://s3.fr-par.scw.cloud` / `speakloop-audio-<env>` |
| `S3_ACCESS_KEY` 🔒 / `S3_SECRET_KEY` 🔒 | clé IAM limitée au bucket |
| `SMTP_HOST` / `SMTP_PORT` | `smtp.tem.scaleway.com` / `587` |
| `SMTP_USER` 🔒 / `SMTP_PASSWORD` 🔒 | identifiants TEM |
| `MAIL_FROM` | `SpeakLoop <bonjour@speakloop.<tld>>` |
| `SENTRY_DSN` 🔒 | facultatif, projet Sentry en région UE |

**web** : rien à l'exécution. `NEXT_PUBLIC_API_URL` et `NEXT_PUBLIC_SITE_URL` sont figées à la
construction de l'image (variables d'environnement GitHub `PUBLIC_API_URL` et `PUBLIC_SITE_URL`).

## 3. Secrets GitHub (Settings → Environments → staging / production)

| Secret | Contenu |
|---|---|
| `SCW_ACCESS_KEY`, `SCW_SECRET_KEY`, `SCW_PROJECT_ID` | clé IAM de déploiement |
| `SCW_REGISTRY` | ex. `rg.fr-par.scw.cloud/speakloop` |
| `SCW_API_CONTAINER_ID`, `SCW_WEB_CONTAINER_ID` | identifiants des deux conteneurs |
| `DATABASE_URL` | pour appliquer les migrations depuis GitHub Actions |

Variables (non secrètes) : `PUBLIC_API_URL`, `PUBLIC_SITE_URL`. Sur `production`, activer
« Required reviewers » pour qu'un déploiement attende une approbation.

Déployer : onglet **Actions → Déploiement → Run workflow**, choisir l'environnement. Le workflow
construit les deux images, les pousse, applique les migrations, met à jour les conteneurs puis
vérifie `/health` et la page d'accueil. Les noms exacts des options de la CLI `scw` seront
vérifiés au premier lancement en préproduction.

## 4. Email authentifié (TEM)

Dans la zone DNS du domaine, ajouter les enregistrements donnés par la console TEM :

- **SPF** : `v=spf1 include:_spf.tem.scaleway.com -all` (un seul enregistrement SPF par domaine) ;
- **DKIM** : l'enregistrement TXT `<id>._domainkey` fourni par TEM ;
- **DMARC** : `_dmarc` en TXT, `v=DMARC1; p=quarantine; rua=mailto:dmarc@speakloop.<tld>`
  (commencer par `p=none` pendant deux semaines, puis durcir) ;
- **MX** (facultatif) pour recevoir les réponses sur l'adresse d'envoi.

Vérifier avec un email de connexion envoyé vers Gmail et Outlook (en-têtes `spf=pass`,
`dkim=pass`, `dmarc=pass`).

## 5. Sauvegardes et restauration

- **Base** : sauvegardes automatiques quotidiennes de la base managée (7 jours). Avant chaque
  migration risquée, sauvegarde manuelle depuis la console. Restauration : « Restore » vers une
  nouvelle instance, contrôle, puis bascule de `DATABASE_URL`.
- **Audios** : versionnage du bucket (un fichier écrasé ou supprimé reste récupérable). Les
  sources sont de toute façon reproductibles : JSON dans Git, audios régénérables avec Kokoro.
- **Contenu** : le dossier `content/` du dépôt fait référence ; `pnpm db:import` le réimporte.
- **Test de restauration** : une fois par trimestre, restaurer la sauvegarde de production dans
  la préproduction et lancer les tests de bout en bout dessus.

## 6. Suivi des erreurs

L'API envoie ses erreurs à Sentry si `SENTRY_DSN` est défini (rien n'est envoyé sinon ; les
adresses email et les IP ne sont pas jointes). Créer le projet Sentry en **région UE**
(`*.de.sentry.io`). Le suivi côté navigateur sera ajouté quand le compte existera. Les journaux
de l'API (JSON) sont dans Cockpit.

## 7. Avant d'ouvrir au public

- compléter les zones `[À COMPLÉTER]` de `apps/web/app/_site/texts.ts` (éditeur, contact, prix,
  prestataire email, durée de conservation des journaux) ;
- déployer en préproduction, passer les tests de bout en bout contre elle, tester un email réel ;
- nommer le premier admin : `DATABASE_URL=… pnpm admin:grant <email>` ;
- importer le contenu et les audios : `DATABASE_URL=… S3_…=… pnpm db:import`.
