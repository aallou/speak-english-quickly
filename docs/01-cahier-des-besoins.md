# Cahier des besoins : application d'apprentissage de l'anglais (web puis mobile)

> Version 0.1, 20 décembre 2026. Document à valider avant toute ligne de code.
> Nom de travail du produit : **SpeakPath** (provisoire, à remplacer).

---

## 1. Contexte et référence étudiée

### 1.1 Ce que fait readtospeakbooks.com

Le site de référence est une **plateforme d'adhésion** qui accompagne une série de livres d'anglais. Son principe : passer de l'écoute à la prise de parole, unité par unité.

**Organisation du contenu**
- 6 niveaux du CECRL : A2, B1, B1+, B2, B2+, C1 (pas de A1).
- Chaque niveau = 2 livres : « Core » (unités 1 à 12) et « Continuation » (unités 13 à 24).
- Une **unité de révision** après chaque bloc de 3 unités, qui recycle vocabulaire, grammaire, lecture et oral.

**Contenu d'une unité**
- Un thème (ex. « Resilience ») et un titre de texte.
- Un **audio** d'environ 1 minute.
- Un **texte de lecture**, verrouillé tant que l'audio n'a pas été écouté 3 fois en entier.
- Un **point de grammaire** avec une astuce.
- **15 mots de vocabulaire** (nature, définition, exemple).
- Une **grille de suivi des mots** : chaque mot doit être réutilisé 5 fois, l'apprenant coche chaque utilisation.
- **4 questions orales** (« Speaking Prompts ») auxquelles répondre à voix haute.
- Actions : « Practice Online », « Practice with AI », « Print Unit » (fiche A4 imprimable), « Complete Unit ».

**Lecteur audio** : vitesses 0,75× / 1× / 1,25×, répétition 1× / 2× / 3× / 5×, « recommencer depuis le début », compteur d'écoutes.

**La méthode en 5 étapes**
1. **Écouter** l'audio 3 à 5 fois avant de lire.
2. **Shadowing** : parler en même temps que l'audio pour imiter prononciation, liaisons, rythme et intonation.
3. **Lire** le texte à voix haute seul, en gardant le rythme de l'audio.
4. **Vocabulaire** : chaque réutilisation réussie d'un mot = 1 marque, 5 marques par mot.
5. **Parler** : répondre aux 4 questions orales.

**Parcours utilisateur**
Découverte (méthode, niveaux) → aperçu gratuit d'un niveau (unité 1 ouverte) → inscription (nom, email, mot de passe ou Google) → tableau de bord → **saisie d'un code** qui débloque un « package » de livres → travail unité par unité.

**Modèle économique**
- Pas de paiement sur le site : l'accès s'obtient avec un **code à usage unique**, lié au compte qui l'utilise (vendu avec les livres ou en direct, via WhatsApp).
- Partage de compte et revente de codes interdits.
- Contenu gratuit : la première unité de chaque niveau.

**Autres éléments**
- Interface bilingue anglais / arabe (public arabophone visé).
- Progression sauvegardée côté serveur si connecté, dans le navigateur sinon.
- Communauté WhatsApp.
- Stack observée : Supabase (auth, base, fichiers), Cloudflare (hébergement), Google (connexion). Pas d'application native, seulement un site installable sur l'écran d'accueil.

### 1.2 Ce que nous reprenons et ce que nous améliorons

| Sujet | Référence | Notre application |
|---|---|---|
| Méthode écoute → shadowing → lecture → vocabulaire → oral | Oui | **Reprise**, c'est le cœur du produit |
| Contenu (textes, audios, livres) | Propriété de l'auteur | **Contenu original**, créé par nous (voir §11) |
| Enregistrement de sa voix | Absent | **Ajouté** : s'enregistrer, se réécouter, comparer à l'audio |
| Transcription synchronisée avec l'audio | Absente | **Ajoutée** (surlignage phrase par phrase) |
| Révision espacée du vocabulaire | Grille manuelle | **Ajoutée** en phase 2 |
| Pratique avec l'IA | Bouton « Practice with AI » | Conversation et correction par IA en phase 2 |
| Paiement | Codes hors site | Codes **et** abonnement en ligne (phase 2) |
| Application mobile | Non | **Oui**, phase 3, avec le même code métier et la même API |
| Langues d'interface | EN / AR | FR / EN / AR (extensible) |

---

## 2. Vision

**Faire parler l'anglais, pas seulement le comprendre.** L'application guide l'apprenant dans une routine courte et quotidienne (15 à 20 minutes) : il écoute un texte, l'imite, le lit, réutilise les mots nouveaux et finit par répondre à voix haute. Chaque unité mène à une production orale.

**Objectifs mesurables à 6 mois après lancement**
- 60 % des inscrits terminent leur première unité.
- 30 % des utilisateurs actifs pratiquent au moins 3 jours par semaine.
- Une unité complète prend moins de 25 minutes en moyenne.

---

## 3. Personas

| Persona | Profil | Besoin principal | Contraintes |
|---|---|---|---|
| **Samir, 24 ans, étudiant** | B1, comprend à l'écrit, bloque à l'oral | Gagner en aisance pour des entretiens | Budget serré, utilise surtout son téléphone |
| **Leïla, 35 ans, salariée** | A2+, reprise après des années | Parler en réunion sans stress | 15 min par jour, dans les transports |
| **Karim, 45 ans, cadre** | B2, veut viser C1 | Affiner prononciation et vocabulaire | Exigeant sur la qualité, prêt à payer |
| **Mme Benali, enseignante** | Gère une classe ou des élèves privés | Distribuer des accès, suivre la progression | Besoin de codes en lot et d'un tableau de suivi (phase 2+) |
| **Admin / auteur de contenu** | Équipe interne | Créer niveaux, unités, audios, questions | Outil d'édition simple, sans développeur |

---

## 4. Périmètre fonctionnel

Légende des priorités : **MVP** (première version web), **V2** (après lancement), **V3** (mobile et suite).

### 4.1 Comptes et accès
| ID | Fonctionnalité | Priorité |
|---|---|---|
| F-01 | Inscription email + mot de passe, vérification de l'email | MVP |
| F-02 | Connexion avec Google | MVP |
| F-03 | Mot de passe oublié / réinitialisation | MVP |
| F-04 | Profil : nom, langue d'interface, niveau visé, objectif quotidien | MVP |
| F-05 | Test de positionnement (10 à 15 questions + écoute) pour proposer un niveau | V2 |
| F-06 | Connexion avec Apple (obligatoire sur iOS si Google est proposé) | V3 |
| F-07 | Suppression du compte et export des données (RGPD) | MVP |

### 4.2 Catalogue et contenu
| ID | Fonctionnalité | Priorité |
|---|---|---|
| F-10 | Liste des niveaux (A2 à C1) avec description | MVP |
| F-11 | Page d'un niveau : livres, liste des unités, statut (verrouillée, disponible, en cours, terminée) | MVP |
| F-12 | Unités de révision toutes les 3 unités | MVP |
| F-13 | Aperçu gratuit : unité 1 de chaque niveau sans paiement (et sans compte) | MVP |
| F-14 | Ajout d'un niveau A1 | V2 |

### 4.3 Unité d'apprentissage (cœur du produit)
| ID | Fonctionnalité | Priorité |
|---|---|---|
| F-20 | Lecteur audio : lecture/pause, barre de progression, vitesses 0,75 / 1 / 1,25, boucles 1/2/3/5, recommencer | MVP |
| F-21 | Compteur d'écoutes complètes ; le texte se débloque après 3 écoutes | MVP |
| F-22 | Étape shadowing guidée : audio découpé en phrases, lecture phrase par phrase avec pause pour répéter | MVP |
| F-23 | Texte de lecture avec surlignage synchronisé à l'audio | MVP |
| F-24 | Point de grammaire + astuce | MVP |
| F-25 | Fiche vocabulaire (15 mots) : nature, définition, exemple, prononciation audio | MVP |
| F-26 | Grille de suivi : 5 marques par mot, cochées par l'apprenant | MVP |
| F-27 | 4 questions orales | MVP |
| F-28 | Enregistrer sa réponse orale, la réécouter, la garder dans un historique | MVP |
| F-29 | S'enregistrer en lisant le texte et comparer à l'audio original | V2 |
| F-30 | Fiche A4 imprimable / PDF de l'unité | MVP |
| F-31 | Bouton « Terminer l'unité » quand les étapes requises sont faites | MVP |
| F-32 | Transcription automatique de la réponse orale + retour IA (grammaire, vocabulaire utilisé, prononciation) | V2 |
| F-33 | Conversation libre avec un tuteur IA sur le thème de l'unité | V2 |
| F-34 | Exercices automatiques : texte à trous, association mot/définition, dictée | V2 |
| F-35 | Révision espacée des mots appris (cartes quotidiennes) | V2 |

### 4.4 Progression et motivation
| ID | Fonctionnalité | Priorité |
|---|---|---|
| F-40 | Tableau de bord : unité en cours, prochaine étape, progression par niveau | MVP |
| F-41 | Série de jours consécutifs (streak) et objectif quotidien | MVP |
| F-42 | Progression synchronisée entre appareils ; mode invité stocké localement puis fusionné à l'inscription | MVP |
| F-43 | Statistiques : temps de pratique, mots maîtrisés, unités terminées | V2 |
| F-44 | Badges et rappels (email, puis notifications push sur mobile) | V2 / V3 |
| F-45 | Certificat de fin de niveau | V2 |

### 4.5 Accès payant
| ID | Fonctionnalité | Priorité |
|---|---|---|
| F-50 | Notion de **package** (ensemble de livres/niveaux) et de **droit d'accès** (entitlement) par compte | MVP |
| F-51 | Saisie d'un **code d'accès** à usage unique qui débloque un package | MVP |
| F-52 | Paiement en ligne (Stripe) : achat d'un niveau ou abonnement mensuel/annuel | V2 |
| F-53 | Achats intégrés iOS / Android (obligatoires pour le contenu numérique dans les stores) | V3 |
| F-54 | Espace enseignant : codes en lot, classes, suivi des élèves | V3 |

### 4.6 Back-office (administration)
| ID | Fonctionnalité | Priorité |
|---|---|---|
| F-60 | Gestion des niveaux, livres, unités, textes, vocabulaire, questions | MVP |
| F-61 | Téléversement des audios et découpage en phrases (horodatage) | MVP |
| F-62 | Génération et export de codes d'accès, suivi de leur utilisation | MVP |
| F-63 | Gestion des utilisateurs (recherche, droits, blocage) | MVP |
| F-64 | Tableaux de bord d'usage (inscriptions, rétention, unités terminées) | V2 |
| F-65 | Brouillon / publication d'une unité, prévisualisation | MVP |

### 4.7 Transverse
| ID | Fonctionnalité | Priorité |
|---|---|---|
| F-70 | Interface en français, anglais et arabe (droite à gauche) | MVP (FR + EN), V2 (AR) |
| F-71 | Pages publiques : accueil, méthode, niveaux, tarifs, mentions légales, confidentialité, CGU | MVP |
| F-72 | Mode hors ligne (unités téléchargées) | V3 (mobile) |

---

## 5. Parcours utilisateurs

### 5.1 Découverte et première unité (visiteur)
1. Arrive sur l'accueil, comprend la méthode en 30 secondes.
2. Choisit un niveau ou clique « Essayer gratuitement ».
3. Fait l'unité 1 sans compte ; la progression est gardée dans le navigateur.
4. À la fin, on lui propose de créer un compte pour garder sa progression.
5. Inscription → la progression locale est rattachée au compte.

### 5.2 Débloquer un niveau
1. Depuis une unité verrouillée ou le tableau de bord : « Débloquer ce niveau ».
2. MVP : saisie d'un code → vérification → accès immédiat.
3. V2 : choix d'une offre → paiement Stripe → accès immédiat.

### 5.3 Une séance type (15 à 20 min)
1. Tableau de bord → « Continuer : Unité 4 ».
2. **Écouter** : 3 écoutes complètes (compteur visible) → le texte se déverrouille.
3. **Shadowing** : phrase par phrase, l'apprenant répète en même temps.
4. **Lire** : texte surligné avec l'audio, puis lecture à voix haute seul (enregistrement facultatif).
5. **Grammaire** : lecture du point et de l'astuce.
6. **Vocabulaire** : les 15 mots ; il coche chaque réutilisation dans la grille.
7. **Parler** : enregistre ses réponses aux 4 questions.
8. « Terminer l'unité » → résumé, streak mis à jour, unité suivante proposée.

### 5.4 Révision
Après 3 unités, l'unité de révision reprend le vocabulaire, la grammaire et propose de nouvelles questions orales.

### 5.5 Administrateur
Créer une unité en brouillon → saisir texte, vocabulaire, grammaire, questions → téléverser l'audio → caler les phrases → prévisualiser → publier. Générer 200 codes pour un package → exporter en CSV.

---

## 6. Règles métier

- **R-01** Le texte d'une unité est visible après **3 écoutes complètes** (une écoute compte si au moins 95 % de l'audio a été joué, quelle que soit la vitesse).
- **R-02** Une unité peut être terminée quand : 3 écoutes faites, et au moins 1 question orale enregistrée (ajustable dans l'admin).
- **R-03** Les unités d'un niveau débloqué sont toutes accessibles ; l'ordre est conseillé, pas imposé (à confirmer, voir §12).
- **R-04** Un mot est « maîtrisé » quand il a 5 marques.
- **R-05** Un code est utilisable une seule fois, par un seul compte ; il peut avoir une date d'expiration.
- **R-06** L'unité 1 de chaque niveau est toujours gratuite.
- **R-07** Le streak augmente si l'utilisateur termine au moins une étape dans la journée (fuseau horaire de l'utilisateur).
- **R-08** Les règles R-01, R-02, R-04, R-07 sont codées **une seule fois** dans le paquet partagé et utilisées par le web, le mobile et l'API.

---

## 7. Modèle de données (première version)

```
User (id, email, name, locale, targetLevel, dailyGoalMin, role, createdAt)
AuthIdentity (userId, provider[email|google|apple], providerId)

Level (id, code[A2..C1], title, description, order)
Book (id, levelId, kind[core|continuation], title, coverUrl, order)
Unit (id, bookId, number, kind[standard|review], theme, title, status[draft|published], isFree)
UnitAudio (unitId, url, durationMs)
Segment (id, unitId, order, text, startMs, endMs)          -- phrases pour shadowing et surlignage
Grammar (unitId, title, explanation, tip)
VocabularyItem (id, unitId, word, partOfSpeech, definition, example, audioUrl)
SpeakingPrompt (id, unitId, order, text)

Package (id, name, levelIds[])
Entitlement (userId, packageId, source[code|stripe|iap], grantedAt, expiresAt)
AccessCode (code, packageId, batchId, redeemedBy, redeemedAt, expiresAt)

UnitProgress (userId, unitId, listenCount, textUnlocked, stepsDone[], completedAt)
WordMark (userId, vocabularyItemId, marks 0..5, updatedAt)
Recording (id, userId, unitId, promptId?, kind[answer|reading], url, durationMs, createdAt)
DailyActivity (userId, date, minutes, stepsDone)
```

---

## 8. Exigences non fonctionnelles

| Domaine | Exigence |
|---|---|
| **Performance** | Page d'unité affichée en moins de 2 s sur 4G ; audio qui démarre en moins de 1 s (fichiers courts, CDN, formats AAC/Opus). |
| **Responsive** | Web utilisable dès 360 px de large ; pensé « mobile d'abord » puisque la majorité pratiquera sur téléphone. |
| **Accessibilité** | WCAG 2.1 AA : contraste, navigation clavier, lecteur audio pilotable au clavier, sous-titres/transcription. |
| **Sécurité** | HTTPS partout ; mots de passe hachés (argon2/bcrypt) ; jetons courts + rafraîchissement ; limitation des tentatives (login, codes) ; audios servis par URL signée à durée courte. |
| **Protection du contenu** | Contenu payant uniquement via l'API après vérification des droits ; pas de lien direct permanent vers les fichiers. |
| **Vie privée / RGPD** | Consentement explicite pour l'enregistrement du micro ; enregistrements privés, supprimables ; export et suppression du compte ; données hébergées dans l'UE ; aucune publicité ni traceur tiers. |
| **Disponibilité** | 99,5 % ; sauvegarde quotidienne de la base, rétention 30 jours. |
| **Hors ligne** | Web : tolérer une coupure courte (progression mise en file puis envoyée). Mobile : unités téléchargeables (V3). |
| **Internationalisation** | Tous les textes d'interface dans des fichiers de traduction partagés ; support droite à gauche pour l'arabe. |
| **Qualité** | Tests unitaires sur les règles métier partagées, tests d'API, tests de bout en bout sur le parcours d'une unité ; intégration continue à chaque modification. |
| **Observabilité** | Journaux structurés, suivi des erreurs (Sentry), métriques d'usage anonymisées. |
| **Évolutivité** | Supporter 10 000 utilisateurs actifs sans changement d'architecture. |
| **Coûts** | Hébergement < 50 €/mois au lancement (hors IA). |

---

## 9. Architecture générale

### 9.1 Principe
Un **monorepo TypeScript** avec une **API unique** et des **paquets partagés**. Le web est construit en premier ; l'app mobile viendra se brancher sur la même API et réutiliser la même logique métier, les mêmes types et les mêmes traductions. Seule l'interface diffère.

```
                ┌──────────────┐      ┌──────────────┐      ┌──────────────┐
                │  apps/web    │      │ apps/mobile  │      │  apps/admin  │
                │  Next.js     │      │ Expo (React  │      │  (dans web,  │
                │  (phase 1)   │      │ Native) ph.3 │      │  /admin)     │
                └──────┬───────┘      └──────┬───────┘      └──────┬───────┘
                       │   packages partagés : core, api-client, i18n      │
                       └───────────────┬──────────────────────────────────┘
                                       │ HTTPS / JSON (contrat OpenAPI)
                               ┌───────▼────────┐
                               │   apps/api     │  Node.js + Fastify (ou NestJS)
                               │  auth, droits, │
                               │  contenu,      │
                               │  progression   │
                               └──┬──────┬──────┘
                                  │      │
                    ┌─────────────▼┐   ┌─▼────────────────────┐
                    │ PostgreSQL   │   │ Stockage objet (S3 / │
                    │ (Prisma ou   │   │ R2) : audios, enreg. │
                    │  Drizzle)    │   │ URLs signées + CDN   │
                    └──────────────┘   └──────────────────────┘
                     Services externes : Google/Apple OAuth, email transactionnel,
                     Stripe (V2), reconnaissance vocale + LLM (V2), Sentry
```

### 9.2 Organisation du dépôt
```
english/
├─ apps/
│  ├─ web/          Next.js (App Router) : site public + espace apprenant + /admin
│  ├─ api/          API REST (Fastify + Zod), documentation OpenAPI générée
│  └─ mobile/       Expo / React Native (ajouté en phase 3)
├─ packages/
│  ├─ core/         Types, schémas Zod, règles métier (déblocage, streak, maîtrise)
│  ├─ api-client/   Client typé de l'API, utilisé par web ET mobile
│  ├─ i18n/         Traductions FR / EN / AR
│  ├─ ui-tokens/    Couleurs, typographie, espacements communs web/mobile
│  └─ config/       ESLint, TypeScript, Prettier partagés
├─ docs/            Ce cahier des besoins, le plan, les décisions d'architecture
└─ infra/           Docker Compose (Postgres, stockage local), scripts de déploiement
```
Outils : **pnpm** (espaces de travail) + **Turborepo** (builds et tests en cache).

### 9.3 Choix techniques recommandés
| Couche | Choix | Pourquoi |
|---|---|---|
| Langage | TypeScript partout | Un seul langage pour web, mobile, API ; types partagés |
| Web | Next.js + Tailwind CSS | Pages publiques bien référencées (SEO), rendu rapide, grand écosystème |
| Mobile | Expo (React Native) | Réutilise React, `core`, `api-client`, `i18n` ; builds iOS/Android simplifiés |
| API | Fastify + Zod + OpenAPI | Léger, rapide ; les schémas Zod de `core` servent à la validation et à la doc |
| Base | PostgreSQL + Prisma | Relationnel adapté au modèle ; migrations versionnées |
| Auth | Sessions/JWT gérés par l'API (ex. Better Auth), OAuth Google puis Apple | Même authentification pour web et mobile |
| Fichiers | S3 compatible (Cloudflare R2 ou Scaleway) + URLs signées | Peu coûteux, CDN, protection du contenu |
| Audio | Lecteur maison sur `<audio>` (web) et `expo-audio` (mobile), logique commune dans `core` | Contrôle des écoutes et des segments |
| Enregistrement | MediaRecorder (web), `expo-audio` (mobile) → envoi direct vers le stockage | Pas de transit lourd par l'API |
| IA (V2) | Reconnaissance vocale (type Whisper) + LLM pour le retour | Correction des réponses orales |
| Paiement (V2) | Stripe (web), RevenueCat pour les stores (V3) | Gère abonnements et achats intégrés |
| Hébergement | Web : Vercel ; API + base : Railway / Render / Scaleway (UE) | Simple à démarrer, évolutif |
| CI/CD | GitHub Actions | Lint, tests, build à chaque modification |

**Alternative plus rapide** : utiliser Supabase (auth, base, stockage, comme le site de référence) à la place de l'API maison. Moins de code au départ, mais la logique métier se retrouve dispersée et l'API est moins maîtrisée pour le mobile. Recommandation : API maison, car vous voulez un vrai projet évolutif web + mobile.

### 9.4 Contrat d'API (premières routes)
```
POST /auth/signup | /auth/login | /auth/google | /auth/refresh | /auth/logout
GET  /me                      PATCH /me            DELETE /me
GET  /levels                  GET /levels/:code    (livres + unités + statut pour l'utilisateur)
GET  /units/:id               (contenu, filtré selon droits et déblocage)
GET  /units/:id/audio-url     (URL signée)
POST /units/:id/listens       (déclare une écoute complète)
POST /units/:id/complete
PUT  /vocabulary/:id/marks
POST /recordings/upload-url   POST /recordings     GET /recordings?unitId=
POST /codes/redeem
GET  /dashboard               (unité en cours, streak, stats)
/admin/*                      (contenu, codes, utilisateurs : rôle admin requis)
```

---

## 10. Hors périmètre du MVP
Paiement en ligne, IA, application mobile, test de positionnement, espace enseignant, mode hors ligne complet, arabe (prévu techniquement mais traduit en V2), communauté intégrée.

---

## 11. Contenu pédagogique (point critique)
Les livres, textes et audios de readtospeakbooks.com appartiennent à leur auteur : nous **ne pouvons pas les reprendre**. Il faut produire notre propre contenu :
- Pour le MVP : **1 niveau complet (B1 conseillé, 12 unités + 4 révisions)**, plus l'unité 1 des autres niveaux pour l'aperçu.
- Textes de 120 à 200 mots selon le niveau, 15 mots et 4 questions par unité.
- Audios : voix humaine (meilleur) ou synthèse vocale neuronale de qualité, avec horodatage des phrases.
- Prévoir un modèle de fiche de rédaction et une relecture par un anglophone.

---

## 12. Points à trancher
1. Nom du produit et identité visuelle.
2. Langues d'interface au lancement : FR + EN, ou FR + EN + AR tout de suite ?
3. Ordre des unités imposé ou libre (R-03) ?
4. Modèle économique : codes seuls au MVP, puis abonnement (recommandé) ou achat par niveau ?
5. Production du contenu : qui écrit, quelle voix pour les audios ?
6. Hébergement : préférence pour un fournisseur européen ?

---

## 13. Glossaire
- **CECRL** : Cadre européen commun de référence pour les langues (A1 à C2).
- **Shadowing** : répéter à voix haute en même temps qu'un audio, pour imiter le rythme et la prononciation.
- **Entitlement / droit d'accès** : ce qu'un compte a le droit d'ouvrir.
- **Monorepo** : un seul dépôt de code contenant plusieurs applications et paquets partagés.
- **API** : le serveur commun auquel le web et le mobile s'adressent.
