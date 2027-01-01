# ADR 0001 : choix de l'hébergeur

- **Statut** : **accepté** le 1er janvier 2027
- **Date** : 1er janvier 2027 (Vercel ajouté le même jour)
- **Décideurs** : Abdelhafid (décision), Claude (analyse)

## 1. Contexte

L'application (cahier des besoins, §9) a besoin de :
- un **site web** Next.js et une **API** Node.js (deux conteneurs) ;
- une base **PostgreSQL** avec sauvegardes quotidiennes ;
- un **stockage de fichiers** privé compatible S3 (audios des unités, enregistrements des apprenants) avec URLs signées ;
- l'envoi d'**emails** : un code de connexion à chaque connexion, donc l'email est un service critique ;
- plus tard, l'API de l'app mobile (c'est la même API, aucun besoin en plus).

Contraintes décidées :
- **fournisseur européen**, données hébergées dans l'UE (RGPD) ;
- petit budget au démarrage : moins de 50 €/mois hors IA ;
- une équipe réduite (vous, avec l'aide de Claude) : **le moins d'administration système possible** ;
- pouvoir grandir jusqu'à environ 10 000 utilisateurs actifs sans changer d'architecture.

Trafic attendu la première année : faible (quelques centaines à quelques milliers d'utilisateurs). Les audios sont courts (environ 1 Mo par unité).

## 2. Deux familles d'offres

**A. Cloud managé / PaaS** : le fournisseur gère les serveurs, la base, les sauvegardes et les mises à jour de sécurité. On déploie seulement des conteneurs. Coût un peu plus élevé, très peu d'administration.

**B. VPS (serveur virtuel)** : on loue une machine et on installe tout soi-même : Docker, la base, les sauvegardes, le pare-feu, les certificats et les mises à jour. Un outil comme **Coolify** (PaaS libre auto-hébergé) simplifie le déploiement, mais la responsabilité de la machine reste la nôtre. Très bon marché, plus de travail et plus de risques (panne, sauvegarde oubliée, faille non corrigée).

## 3. Options étudiées

Prix relevés entre novembre 2026 et janvier 2027 sur les sites des fournisseurs ou dans des comparatifs, hors TVA sauf mention. Ils sont **indicatifs**, à revérifier au moment de commander.

| Critère | **Scaleway** | **Clever Cloud** | **OVHcloud** | **Hetzner** | **Hostinger** | **Contabo** | **Vercel** |
|---|---|---|---|---|---|---|---|
| Pays du siège | France | France | France | Allemagne | Lituanie | Allemagne | **États-Unis** |
| Centres de données UE | Paris, Amsterdam, Varsovie | France (Paris, Roubaix…) | France et plusieurs pays de l'UE | Allemagne, Finlande | Plusieurs en Europe (à choisir à la commande) | Allemagne et autres sites UE | Régions de calcul à Paris et Francfort, mais le réseau est mondial et l'entreprise est américaine |
| Famille | A (managé) + VPS | A (PaaS pur) | B (VPS) + offres managées | B (VPS) | B (VPS) | B (VPS) | A (PaaS pour le front-end) |
| Conteneurs managés | Oui (Serverless Containers, facturés à l'usage) | Oui (applications Node.js, facturées à la seconde) | Oui mais plus complexe (Kubernetes managé) | Non | Non | Non | Fonctions serverless, idéales pour Next.js ; pas fait pour une API Node.js qui tourne en continu |
| PostgreSQL managé | Oui, dès ~11,40 €/mois (DB-DEV-S, 2 vCPU, 2 Go) | Oui (add-on, sauvegardes quotidiennes) | Oui (Public Cloud Databases) | Non, à installer soi-même | Non, à installer soi-même | Non, à installer soi-même | Via des partenaires (Neon, Supabase…), facturés à part |
| Stockage S3 | Oui (Object Storage) | Oui (Cellar) | Oui (Object Storage) | Oui (Object Storage) | Non | Oui (Object Storage) | Vercel Blob (API propre, pas S3) dès 0,023 $/Go |
| Email transactionnel | Oui (Transactional Email) | Non (service tiers) | Non (service tiers) | Non | Non | Non | Non |
| Prix VPS d'entrée | ~5 € | — | dès ~3,81 €/mois (VPS 1, gamme 2027) | CX23 5,49 €/mois, CX33 8,49 €/mois (tarifs du 15/06/2026) | KVM 1 6,49 $/mois, **11,99 $ au renouvellement** (engagement 24 mois) | Cloud VPS 4 ~5,76 €/mois TTC (engagement 24 mois, frais d'installation au mois) | — (gratuit en Hobby, **usage non commercial uniquement** ; Pro 20 $/mois par membre) |
| Coût estimé pour notre MVP | **~20–35 €/mois** (2 conteneurs à faible trafic + base managée + stockage + email) | **~30–50 €/mois** | ~10–15 € en VPS, ~35 €+ en managé | ~10 € (1 VPS CX33 + stockage) | ~10–15 € (hausse au renouvellement) | ~6–10 € | ~20 $ (Pro) pour le web seul, plus un autre hébergeur pour l'API, la base et les fichiers : **~40–60 €/mois** au total |
| Administration système | Faible | Très faible | Moyenne à forte | Forte | Forte | Forte | Très faible |
| Sauvegardes de la base | Automatiques | Automatiques | Automatiques en managé, sinon à faire | À faire soi-même | À faire soi-même | À faire soi-même | Selon le partenaire choisi |
| Montée en charge | Automatique (conteneurs) | Automatique | Manuelle (VPS plus gros) | Manuelle | Manuelle | Manuelle | Automatique |
| Points d'attention | Interface riche mais dense | Prix moins lisibles (calculateur) | Offre très large, console complexe | Fortes hausses de prix en 2026 ; pas de services managés | Prix d'appel sur 24 mois, doublement au renouvellement ; orienté hébergement web | Performances et support souvent jugés inégaux ; débit réseau limité sur les petites offres | Entreprise américaine (CLOUD Act) : **ne respecte pas la contrainte « fournisseur européen »** ; coût qui grimpe vite avec le trafic ; hébergement réparti sur deux fournisseurs |

Sources : [Hostinger VPS](https://www.hostinger.com/vps-hosting), [Contabo VPS](https://contabo.com/vps), [Hetzner, ajustement des prix](https://docs.hetzner.com/general/infrastructure-and-availability/price-adjustment/), [Scaleway, bases managées](https://www.scaleway.com/fr/tarifs/managed-databases), [OVHcloud, gamme VPS 2027](https://blog.ovhcloud.com/vps-2027/), [Clever Cloud, tarifs](https://www.clever.cloud/pricing), [Vercel, tarifs](https://vercel.com/pricing).

## 4. Analyse

- **Hostinger et Contabo** sont les moins chers, mais on paierait ce prix en temps : il faudrait installer et maintenir PostgreSQL, les sauvegardes, la sécurité et les certificats. Chez Hostinger, le prix double au renouvellement. Contabo a une réputation inégale sur les performances. Ces deux offres conviennent à un prototype, pas à un service qui garde les données et les enregistrements vocaux d'apprenants.
- **Hetzner** a un très bon rapport performance/prix, mais n'a pas de base managée et ses prix ont fortement augmenté en 2026.
- **OVHcloud** est solide et français. Son VPS est le meilleur choix de la famille B si le budget devient la priorité. Son offre managée est plus lourde à prendre en main.
- **Clever Cloud** est le plus simple (on pousse le code, c'est déployé), mais un peu plus cher et moins lisible sur les prix.
- **Vercel** offre la meilleure expérience pour déployer un site Next.js (c'est l'éditeur de Next.js). Mais c'est une entreprise américaine : même avec des serveurs à Paris, elle reste soumise au droit américain, ce qui ne respecte pas notre contrainte de fournisseur européen. Elle n'héberge que le site web : il faudrait un deuxième hébergeur pour l'API, la base et les fichiers. L'offre gratuite est interdite pour un usage commercial. Vercel n'est donc pas retenu. Il reste une option si la contrainte européenne est un jour assouplie, pour le site web seulement.
- **Scaleway** réunit tout ce dont on a besoin chez un seul fournisseur français : conteneurs facturés à l'usage, PostgreSQL managé avec sauvegardes, stockage S3 et email transactionnel (utile pour les codes de connexion). Le budget reste dans la cible.

## 5. Décision proposée

**Scaleway (région Paris)** pour l'environnement de production et de préproduction :
- web et API : Serverless Containers (images Docker construites par GitHub Actions) ;
- base : Managed Database for PostgreSQL (DB-DEV-S au départ, haute disponibilité plus tard si besoin) ;
- fichiers : Object Storage + URLs signées ;
- emails : Scaleway Transactional Email (Brevo en solution de repli).

**Solution de repli documentée** : un VPS OVHcloud avec Coolify, si le coût devient bloquant. Le code ne dépend d'aucun service propre à Scaleway : conteneurs Docker, PostgreSQL standard, API S3 standard, envoi SMTP. Changer d'hébergeur reste donc possible sans réécriture.

## 6. Conséquences

- ➕ Peu d'administration système : on se concentre sur le produit.
- ➕ Données en France, un seul contrat, une seule facture.
- ➕ Passage à l'échelle automatique des conteneurs.
- ➖ Environ 15 à 25 €/mois de plus qu'un VPS.
- ➖ Conteneurs à l'usage : un léger délai au premier appel après une période d'inactivité (démarrage à froid). Pour l'éviter, on garde une instance minimale active, pour quelques euros de plus.
- À faire : créer le compte Scaleway et un projet « prod » et un projet « staging » à l'étape 15 du plan.
