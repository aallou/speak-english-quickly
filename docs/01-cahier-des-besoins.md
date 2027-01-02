# Cahier des besoins : application d'apprentissage de l'anglais (web puis mobile)

> Version 0.5, 1er janvier 2027.
> Nom du produit : **SpeakLoop** (validé le 01/01/2027).
>
> Changements v0.5 : l'apprenant choisit l'**accent américain ou britannique** (F-21b, §6.3) ; chaque unité a un audio par accent ; synthèse vocale démarrée avec Kokoro (ADR 0002).
>
> Changements v0.4 : Vercel ajouté à l'ADR hébergeur, vérification automatique du vocabulaire déplacée en V2 avec les autres fonctions d'IA, volume porté à environ 70 heures guidées par niveau CECRL (§15), nom validé.
>
> Changements v0.3 : test de positionnement en MVP (F-05), plus de notion de livres (les niveaux sont découpés en modules), connexion sans mot de passe par code envoyé par email, vérification automatique de l'usage des mots (§6.2), avis sur le volume d'unités par niveau (§15), choix de l'hébergeur dans un ADR (`docs/adr/0001-choix-hebergeur.md`), palette de couleurs validée (§14.2).
>
> Changements v0.2 : schéma de la stack de la référence (§1.3), transcription synchronisée corrigée (elle existe sur la référence), connexion Google/Apple retirée, réponses aux points ouverts intégrées (§12), paramètres activables (§6.1), hébergement européen (§9), contenu produit par Claude (§11), proposition de nom et d'identité visuelle (§14).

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
- Un **texte de lecture**, verrouillé tant que l'audio n'a pas été écouté 3 fois en entier, puis affiché « Read with audio » : chaque mot du texte possède un **horodatage** (début/fin en secondes), ce qui permet de suivre le texte mot à mot pendant l'écoute.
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
- Stack observée : Supabase (auth, base, fichiers), Cloudflare (hébergement), Google (connexion), détaillée au §1.3. Pas d'application native, seulement un site installable sur l'écran d'accueil.

### 1.3 Comment fonctionne la stack de la référence

Constat fait le 21/12/2026 en inspectant le site (en-têtes HTTP, politique de sécurité du contenu, page d'une unité, politique de confidentialité). Ce qui suit est **observé** sauf mention « déduit ».

**Les briques**
- **Cloudflare** : tout le trafic passe par son réseau (en-têtes `server: cloudflare`, `cf-ray`). Il fournit le certificat HTTPS, la protection et l'exécution du site. Le site lui-même est une application **vinext** (réimplémentation de Next.js sur Vite, faite pour tourner sur **Cloudflare Workers**, des fonctions exécutées au plus près de l'utilisateur). Les pages sont générées côté serveur à chaque requête (`cache-control: no-store`).
- **Supabase** (un seul projet `*.supabase.co`) regroupe trois services :
  - **Auth** : comptes email + mot de passe (haché) et connexion Google ; la session est gardée dans un cookie.
  - **Base PostgreSQL** : profils, progression (unités ouvertes, écoutes terminées, unités finies, marques de vocabulaire), packages et droits obtenus par code.
  - **Storage** : les audios sont dans un espace privé (`read-to-speak-audio/b1-core/unit-01.mp3`). Le navigateur ne reçoit qu'une **URL signée valable 1 heure**.
- **Google** : uniquement pour « Continuer avec Google » (`accounts.google.com`).
- Pas de prestataire de paiement, pas de publicité ; statistiques maison (simples compteurs de pages vues).

**Schéma d'ensemble**
```
┌─────────────────────────── Navigateur de l'apprenant ────────────────────────────┐
│  Pages HTML + JS (React)   │  Lecteur <audio>   │  localStorage (progression      │
│                            │                    │  si non connecté)               │
└──────┬─────────────────────┴─────────┬──────────┴────────────────────────────────┘
       │ (1) HTTPS : pages, données     │ (4) MP3 via URL signée (1 h)
       ▼                                │
┌──────────────────────────────┐        │          ┌──────────────────────────┐
│ CLOUDFLARE (réseau + CDN)    │        │          │ GOOGLE                   │
│  • TLS, HSTS, protection     │        │          │ accounts.google.com      │
│  • Worker « vinext »         │        │          │ (écran de consentement)  │
│    = serveur Next.js         │        │          └───────────▲──────────────┘
│    - rend les pages          │        │                      │ (2b) OAuth
│    - lit la session (cookie) │        │                      │
│    - filtre selon les droits │        │                      │
└──────────┬───────────────────┘        │                      │
           │ (2) (3) API Supabase       │                      │
           ▼ (clé serveur / jeton)      ▼                      │
┌───────────────────────────────────────────────────────────────┴───────────┐
│ SUPABASE  (fwfulkynhahysjcefwcn.supabase.co)                               │
│  ┌──────────────┐   ┌───────────────────────────┐   ┌───────────────────┐  │
│  │ Auth         │   │ PostgreSQL                │   │ Storage (privé)   │  │
│  │ email+mdp    │──▶│ profils, progression,     │   │ read-to-speak-    │  │
│  │ Google OAuth │   │ marques vocabulaire,      │   │ audio/<niveau>/   │  │
│  │ sessions JWT │   │ packages, codes, droits   │   │ unit-XX.mp3       │  │
│  └──────────────┘   └───────────────────────────┘   └───────────────────┘  │
└────────────────────────────────────────────────────────────────────────────┘
```

**Les parcours techniques**
1. **Ouvrir une unité** : le navigateur demande `/learn/b1-core` à Cloudflare → le Worker lit le cookie de session, interroge Supabase (droits de l'utilisateur, progression) → il renvoie la page avec les données de l'unité **déjà intégrées** : titre, vocabulaire, questions, texte et **horodatages mot par mot**. Pour une unité verrouillée, le texte, le vocabulaire et les questions sont renvoyés **vides** : le contenu payant ne quitte jamais le serveur.
2. **Connexion email** : formulaire → Worker → Supabase Auth vérifie le mot de passe → jeton de session → cookie posé sur le site.
   **(2b) Connexion Google** : redirection vers Google → consentement → retour vers Supabase Auth, qui crée ou retrouve le compte → retour sur le site avec la session.
3. **Saisir un code** : le Worker vérifie dans PostgreSQL que le code existe et n'est pas utilisé → il le marque comme utilisé par ce compte → il crée le droit sur le package → les unités se déverrouillent.
4. **Écouter l'audio** : la page contient une URL Supabase Storage **signée** (jeton qui expire après 1 h). Le MP3 est téléchargé directement depuis Supabase, sans repasser par le Worker. Une copie de l'URL ne fonctionne donc plus après une heure.
5. **Progression** : à chaque écoute terminée, unité finie ou mot coché, le site enregistre l'événement dans PostgreSQL (ou dans le navigateur si l'utilisateur n'est pas connecté).

**Ce qu'on en retient pour notre projet** : la séparation « serveur qui filtre selon les droits » et « fichiers privés servis par URL signée » est bonne et sera reprise. En revanche, cette architecture est pensée pour un site web seul. Pour servir aussi une application mobile, nous plaçons toute la logique dans une **API commune** (§9), plutôt que dans le serveur du site.

### 1.2 Ce que nous reprenons et ce que nous améliorons

| Sujet | Référence | Notre application |
|---|---|---|
| Méthode écoute → shadowing → lecture → vocabulaire → oral | Oui | **Reprise**, c'est le cœur du produit |
| Contenu (textes, audios, livres) | Propriété de l'auteur | **Contenu original**, créé par nous (voir §11) |
| Livres | 2 livres par niveau, accès vendu avec les livres | **Aucun livre** : l'application est le produit, chaque niveau est découpé en modules |
| Enregistrement de sa voix | Absent | **Ajouté** : s'enregistrer, se réécouter, comparer à l'audio |
| Transcription synchronisée avec l'audio | **Présente** : horodatage mot par mot, lecture « Read with audio » | **Reprise** : surlignage mot par mot, et clic sur un mot ou une phrase pour réécouter à partir de là |
| Suivi du vocabulaire | Grille cochée par l'apprenant | Grille cochée au MVP, puis **vérifiée automatiquement** en V2 : les mots sont détectés dans les réponses orales et écrites (§6.2) |
| Révision espacée du vocabulaire | Absente | **Ajoutée** en phase 2 |
| Test de niveau | Absent | **Test de positionnement** dès le MVP |
| Pratique avec l'IA | Bouton « Practice with AI » | Conversation et correction par IA en phase 2 |
| Paiement | Codes hors site | Codes au MVP, **abonnement** en ligne ensuite (V2) |
| Application mobile | Non | **Oui**, phase 3, avec le même code métier et la même API |
| Connexion | Email + mot de passe, ou Google | **Sans mot de passe** : un code à usage unique est envoyé par email à chaque connexion |
| Ordre des unités | Libre dans un niveau débloqué | **Paramétrable** : libre ou imposé (§6.1) |
| Langues d'interface | EN / AR | FR / EN au lancement, extensible |
| Accent des audios | Un seul audio par unité | **Au choix : américain ou britannique**, pour chaque audio de l'application (§6.3) |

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
| F-01 | Connexion **sans mot de passe** : l'utilisateur saisit son email, reçoit un code à 6 chiffres, le saisit et il est connecté. Le même parcours sert à l'inscription (le nom est demandé à la première connexion) | MVP |
| F-03 | Sessions longues (30 jours sur un appareil), déconnexion, déconnexion de tous les appareils | MVP |
| F-04 | Profil : nom, langue d'interface, **accent préféré (américain ou britannique)**, niveau visé, objectif quotidien | MVP |
| F-05 | Test de positionnement adaptatif (environ 20 questions : vocabulaire, grammaire, compréhension orale) qui propose un niveau de départ ; proposé à l'inscription, peut être refait | MVP |
| F-07 | Suppression du compte et export des données (RGPD) | MVP |

### 4.2 Catalogue et contenu
| ID | Fonctionnalité | Priorité |
|---|---|---|
| F-10 | Liste des niveaux (A2 à C1) avec description | MVP |
| F-11 | Page d'un niveau : modules (3 unités + 1 révision), liste des unités, statut (verrouillée, disponible, en cours, terminée) | MVP |
| F-12 | Unités de révision toutes les 3 unités | MVP |
| F-13 | Aperçu gratuit : unité 1 de chaque niveau sans paiement (et sans compte) | MVP |
| F-14 | Ajout d'un niveau A1 | V2 |

### 4.3 Unité d'apprentissage (cœur du produit)
| ID | Fonctionnalité | Priorité |
|---|---|---|
| F-20 | Lecteur audio : lecture/pause, barre de progression, vitesses 0,75 / 1 / 1,25, boucles 1/2/3/5, recommencer | MVP |
| F-21b | **Choix de l'accent** : américain (US) ou britannique (UK). Demandé juste après la première connexion, modifiable dans le compte, et basculable à tout moment dans le lecteur (le changement dans le lecteur vaut pour l'unité en cours, avec la proposition d'en faire l'accent par défaut). S'applique aux audios des unités, du vocabulaire, du test de positionnement et de la bibliothèque d'écoute | MVP |
| F-21 | Compteur d'écoutes complètes ; le texte se débloque après 3 écoutes | MVP |
| F-22 | Étape shadowing guidée : audio découpé en phrases, lecture phrase par phrase avec pause pour répéter | MVP |
| F-23 | Texte de lecture avec surlignage **mot par mot** synchronisé à l'audio ; clic sur un mot pour reprendre la lecture à cet endroit | MVP |
| F-24 | Point de grammaire + astuce | MVP |
| F-25 | Fiche vocabulaire (15 mots) : nature, définition, exemple, prononciation audio dans l'accent choisi, avec la variante de l'autre accent quand le mot change (*flat* / *apartment*) | MVP |
| F-26 | Grille de suivi : 5 marques par mot, cochées par l'apprenant | MVP |
| F-26a | Marques **attribuées automatiquement** quand le mot est bien utilisé à l'oral ou à l'écrit (§6.2) | V2 |
| F-26b | Exercice « Écris une phrase avec ce mot », corrigé automatiquement avec une explication | V2 |
| F-27 | 4 questions orales | MVP |
| F-28 | Enregistrer sa réponse orale, la réécouter, la garder dans un historique | MVP |
| F-29 | S'enregistrer en lisant le texte et comparer à l'audio original | V2 |
| F-30 | Fiche A4 imprimable / PDF de l'unité | MVP |
| F-31 | Bouton « Terminer l'unité » quand les étapes requises sont faites | MVP |
| F-32 | Transcription automatique des réponses orales (nécessaire au §6.2) | V2 |
| F-32b | Retour détaillé de l'IA sur les réponses orales (grammaire, richesse, prononciation) | V2 |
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
| F-45 | Test de fin de niveau et certificat | V2 |

### 4.5 Accès payant
| ID | Fonctionnalité | Priorité |
|---|---|---|
| F-50 | Notion d'**offre** (un ou plusieurs niveaux) et de **droit d'accès** (entitlement) par compte | MVP |
| F-51 | Saisie d'un **code d'activation** à usage unique qui débloque une offre (à ne pas confondre avec le code de connexion reçu par email) | MVP |
| F-52 | Abonnement en ligne (Stripe) mensuel / annuel, qui donne accès à tous les niveaux | V2 |
| F-53 | Achats intégrés iOS / Android (obligatoires pour le contenu numérique dans les stores) | V3 |
| F-54 | Espace enseignant : codes en lot, classes, suivi des élèves | V3 |

### 4.6 Back-office (administration)
| ID | Fonctionnalité | Priorité |
|---|---|---|
| F-60 | Gestion des niveaux, modules, unités, textes, vocabulaire, questions, banque de questions du test de positionnement | MVP |
| F-61 | Téléversement des audios et découpage en phrases (horodatage) | MVP |
| F-62 | Génération et export de codes d'activation, suivi de leur utilisation (qui a utilisé quel code), révocation d'un code, d'une sélection ou d'un lot | MVP |
| F-63 | Gestion des utilisateurs (recherche, droits, blocage) | MVP |
| F-64 | Tableaux de bord d'usage (inscriptions, rétention, unités terminées) | V2 |
| F-65 | Brouillon / publication d'une unité, prévisualisation | MVP |
| F-66 | Écran des paramètres activables (§6.1) : modifier un réglage sans redéployer | MVP |

### 4.7 Transverse
| ID | Fonctionnalité | Priorité |
|---|---|---|
| F-70 | Interface en français et anglais ; d'autres langues pourront être ajoutées | MVP |
| F-71 | Pages publiques : accueil, méthode, niveaux, tarifs, mentions légales, confidentialité, CGU | MVP |
| F-72 | Mode hors ligne (unités téléchargées) | V3 (mobile) |

---

## 5. Parcours utilisateurs

### 5.1 Découverte et première unité (visiteur)
1. Arrive sur l'accueil, comprend la méthode en 30 secondes.
2. Choisit un niveau ou clique « Essayer gratuitement ».
3. Fait l'unité 1 sans compte ; la progression est gardée dans le navigateur.
4. À la fin, on lui propose de créer un compte pour garder sa progression.
5. Il saisit son email → reçoit un code à 6 chiffres → le saisit → indique son prénom → la progression locale est rattachée au compte.
6. Il choisit son accent : américain ou britannique, après avoir écouté une phrase dans chacun (modifiable plus tard).
7. On lui propose le test de positionnement (environ 10 minutes) → un niveau de départ est recommandé.

### 5.1b Connexion suivante
Email → code reçu par email (valable 10 minutes) → connecté pour 30 jours sur cet appareil.

### 5.2 Débloquer un niveau
1. Depuis une unité verrouillée ou le tableau de bord : « Débloquer ce niveau ».
2. MVP : saisie d'un code d'activation → vérification → accès immédiat.
3. V2 : souscription à l'abonnement → paiement Stripe → accès immédiat à tous les niveaux.

### 5.3 Une séance type (25 à 35 min, éventuellement sur deux jours)
1. Tableau de bord → « Continuer : Unité 4 ».
2. **Écouter** : 3 écoutes complètes (compteur visible) → le texte se déverrouille.
3. **Shadowing** : phrase par phrase, l'apprenant répète en même temps.
4. **Lire** : texte surligné mot par mot avec l'audio, puis lecture à voix haute seul (enregistrement facultatif).
5. **Grammaire** : lecture du point et de l'astuce.
6. **Vocabulaire** : les 15 mots ; il coche chaque réutilisation dans la grille (en V2 : phrases à écrire et marques attribuées automatiquement).
7. **Parler** : enregistre ses réponses aux 4 questions (en V2 : les mots cibles bien utilisés sont détectés et marqués).
8. « Terminer l'unité » → résumé, streak mis à jour, unité suivante proposée.

### 5.4 Révision
Après 3 unités, l'unité de révision reprend le vocabulaire, la grammaire et propose de nouvelles questions orales.

### 5.5 Administrateur
Créer une unité en brouillon → saisir texte, vocabulaire, grammaire, questions → téléverser l'audio → caler les phrases → prévisualiser → publier. Générer 200 codes d'activation pour une offre → exporter en CSV.

---

## 6. Règles métier

- **R-01** Le texte d'une unité est visible après **3 écoutes complètes** (une écoute compte si au moins 95 % de l'audio a été joué, quelle que soit la vitesse).
- **R-02** Une unité peut être terminée quand : 3 écoutes faites, et au moins 1 question orale enregistrée (ajustable dans l'admin).
- **R-03** L'ordre des unités dépend du paramètre `unitOrder` (§6.1) : en mode **libre**, toutes les unités d'un niveau débloqué sont ouvertes ; en mode **imposé**, une unité s'ouvre quand la précédente est terminée.
- **R-04** Un mot est « maîtrisé » quand il a 5 marques. En V2, avec la vérification automatique, les marques doivent être obtenues sur **au moins 3 jours différents** (§6.2).
- **R-05** Un code d'activation est utilisable une seule fois, par un seul compte ; il peut avoir une date d'expiration et être révoqué (l'admin choisit alors si l'accès déjà ouvert est retiré).
- **R-06** L'unité 1 de chaque niveau est toujours gratuite.
- **R-06b** Un code de connexion compte 6 chiffres, vaut 10 minutes, accepte 5 essais, et un email ne peut en recevoir que 5 par heure.
- **R-07** Le streak augmente si l'utilisateur termine au moins une étape dans la journée (fuseau horaire de l'utilisateur).
- **R-07b** L'accent utilisé est, dans l'ordre : celui choisi dans le lecteur pour l'unité en cours, sinon l'accent préféré du profil, sinon l'accent par défaut (`defaultAccent`). Les écoutes comptent quel que soit l'accent : 2 écoutes US + 1 écoute UK = 3 écoutes.
- **R-08** Les règles R-01 à R-07b sont codées **une seule fois** dans le paquet partagé et utilisées par le web, le mobile et l'API.

### 6.1 Paramètres activables (feature flags)

Certains comportements se règlent depuis l'administration, sans nouvelle version de l'application. Les valeurs sont stockées en base, exposées par l'API (`GET /config`) et lues par les règles partagées.

| Clé | Valeurs | Défaut | Portée |
|---|---|---|---|
| `unitOrder` | `free` (libre) / `sequential` (imposé) | `sequential` | globale, modifiable par niveau |
| `listensToUnlockText` | nombre (0 = texte toujours visible) | 3 | globale |
| `unitCompletionRequires` | liste d'étapes requises | écoutes + 1 question orale | globale |
| `freeUnitsPerLevel` | nombre | 1 | globale |
| `accessMode` | `codes` / `codes+subscription` | `codes` | globale |
| `vocabValidation` | `self` (cochée par l'apprenant) / `auto` (vérifiée, V2) | `self` | globale |
| `defaultAccent` | `us` / `uk` | `us` | globale |
| `aiPractice` | activé / désactivé | désactivé | globale (V2) |

Un paramètre défini sur un niveau prend le pas sur la valeur globale.

### 6.3 Accent américain ou britannique

- **Pourquoi** : beaucoup d'apprenants visent un accent précis (études au Royaume-Uni, travail avec des Américains). Pouvoir comparer les deux aide aussi à comprendre tous les anglophones.
- **Contenu** : chaque audio existe en deux versions, une voix américaine et une voix britannique, chacune avec ses propres horodatages (le rythme diffère). Voix fixes validées le 01/01/2027 : **Heart** (femme, américaine, Kokoro `af_heart`) et **Fable** (homme, britannique, Kokoro `bm_fable`), pour toutes les unités.
- **Texte** : un seul texte par unité, écrit dans une orthographe cohérente pour l'unité. Quand un mot diffère selon l'accent (*flat* / *apartment*, *holiday* / *vacation*, *colour* / *color*), la fiche vocabulaire affiche les deux formes ; le texte affiché ne change pas.
- **Dans le lecteur** : un bouton « US | UK » bascule l'audio sans perdre la position (la lecture reprend à la même phrase).
- **Shadowing et enregistrements** : l'apprenant imite l'accent qu'il a choisi ; ses enregistrements gardent l'accent écouté, pour l'historique.
- **Coût** : le volume d'audio double (environ 14 heures pour les 6 demi-niveaux). Avec la synthèse vocale gratuite Kokoro (ADR 0002), cela ne coûte que du temps de génération et de relecture.

### 6.2 Vérifier que l'apprenant utilise vraiment les mots (V2, avec les fonctions d'IA)

Au MVP, la grille reste cochée par l'apprenant, comme sur la référence. La vérification automatique décrite ci-dessous arrive en V2, avec les autres fonctions d'IA (retour sur l'oral, tuteur). Le modèle de données du MVP la prévoit déjà (table `WordUse`), pour ne rien réécrire.

Sur le site de référence, l'apprenant coche lui-même ses 5 utilisations. Rien ne garantit qu'il a vraiment utilisé les mots. Nous remplaçons cette déclaration par une **vérification automatique**, sur des productions réelles.

**Où une marque se gagne**
1. **À l'oral** : chaque réponse aux questions orales est transcrite automatiquement (reconnaissance vocale). Le système cherche les mots cibles et leurs formes (*adapt, adapted, adapting*). Un modèle de langage vérifie ensuite que chaque mot trouvé est **employé correctement et dans son sens**, et non simplement récité.
2. **À l'écrit** : l'exercice « Écris une phrase avec *resist* » est corrigé de la même façon. L'apprenant voit pourquoi sa phrase est acceptée ou refusée, avec un exemple corrigé.
3. **Dans les révisions** : les unités de révision et les unités suivantes contiennent des questions pensées pour faire réemployer les mots des unités précédentes.

**Règles anti-triche et d'apprentissage**
- Au plus 1 marque par mot et par réponse : une liste de mots récitée ne rapporte rien.
- Au plus 2 marques par mot et par jour : 5 marques demandent donc au moins 3 jours.
- Une phrase recopiée de l'exemple du cours n'est pas comptée.
- Le mot doit être compris : une phrase grammaticalement correcte mais hors sens est refusée.

**Ce que voit l'apprenant** : la grille se remplit toute seule ; un clic sur une marque montre la phrase où le mot a été utilisé.

**Repli** : si le service d'IA est indisponible, ou si le paramètre `vocabValidation` vaut `self`, la grille redevient manuelle.

**Technique** : la transcription et la vérification sont faites par l'API (jamais depuis le navigateur), avec des fournisseurs qui traitent les données dans l'UE. Candidats : Mistral AI (France), qui propose un modèle de transcription (Voxtral) et des modèles de langage, ou Whisper hébergé en UE. Coût estimé : moins de 1 centime par unité et par apprenant. Les enregistrements restent privés et sont supprimables (RGPD).

---

## 7. Modèle de données (première version)

```
User (id, email, emailVerifiedAt, name, locale, preferredAccent[us|uk], placementLevel, targetLevel, dailyGoalMin, role, createdAt)

LoginCode (email, codeHash, expiresAt, attempts, usedAt)
Session (id, userId, device, createdAt, expiresAt, revokedAt)

Level (id, code[A2..C1], title, description, order)
Module (id, levelId, number, title)                      -- 3 unités + 1 révision
Unit (id, moduleId, number, kind[standard|review], theme, title, status[draft|published], isFree)
UnitAudio (id, unitId, accent[us|uk], voice, url, durationMs)   -- un audio par accent
Segment (id, unitId, order, text)                          -- phrases, pour le shadowing
SegmentTiming (segmentId, unitAudioId, startMs, endMs)     -- horodatage de chaque phrase, par audio
WordTiming (unitAudioId, index, word, startMs, endMs)      -- mots, pour le surlignage synchronisé, par audio
Grammar (unitId, title, explanation, tip)
VocabularyItem (id, unitId, word, variantUs?, variantUk?, partOfSpeech, definition, example, audioUrlUs, audioUrlUk)
SpeakingPrompt (id, unitId, order, text)

Offer (id, name, levelIds[])
Entitlement (userId, offerId, source[code|subscription], grantedAt, expiresAt, activationCode)
Subscription (userId, stripeCustomerId, status, currentPeriodEnd)   -- V2
ActivationCode (code, offerId, batchId, redeemedBy, redeemedAt, expiresAt, revokedAt)

FeatureFlag (key, scope[global|level], scopeId?, value, updatedAt)

UnitProgress (userId, unitId, listenCount, accentOverride?, textUnlocked, stepsDone[], completedAt)
WordUse (id, userId, vocabularyItemId, source[oral|written|self], recordingId?, sentence, accepted, reason, createdAt)
WordMark (userId, vocabularyItemId, marks 0..5, updatedAt)   -- calculé à partir de WordUse

PlacementQuestion (id, skill[vocab|grammar|listening], level, prompt, audioUrlUs?, audioUrlUk?, choices[], answer)
PlacementResult (userId, level, score, takenAt)
Recording (id, userId, unitId, promptId?, kind[answer|reading], accent[us|uk], url, durationMs, createdAt)
DailyActivity (userId, date, minutes, stepsDone)
```

---

## 8. Exigences non fonctionnelles

| Domaine | Exigence |
|---|---|
| **Performance** | Page d'unité affichée en moins de 2 s sur 4G ; audio qui démarre en moins de 1 s (fichiers courts, CDN, formats AAC/Opus). |
| **Responsive** | Web utilisable dès 360 px de large ; pensé « mobile d'abord » puisque la majorité pratiquera sur téléphone. |
| **Accessibilité** | WCAG 2.1 AA : contraste, navigation clavier, lecteur audio pilotable au clavier, sous-titres/transcription. |
| **Sécurité** | HTTPS partout ; aucun mot de passe stocké ; codes de connexion hachés, à usage unique et limités dans le temps ; limitation des tentatives (envoi et saisie des codes de connexion, codes d'activation) ; sessions révocables ; audios servis par URL signée à durée courte. |
| **Protection du contenu** | Contenu payant uniquement via l'API après vérification des droits ; pas de lien direct permanent vers les fichiers. |
| **Vie privée / RGPD** | Consentement explicite pour l'enregistrement du micro ; enregistrements privés, supprimables ; export et suppression du compte ; **toutes les données hébergées dans l'UE chez un fournisseur européen** ; aucune publicité ni traceur tiers. |
| **Email** | Le code de connexion arrive en moins de 30 secondes dans 95 % des cas (service d'envoi fiable, domaine authentifié SPF/DKIM/DMARC). Sans email, pas de connexion : c'est un service critique. |
| **Disponibilité** | 99,5 % ; sauvegarde quotidienne de la base, rétention 30 jours. |
| **Hors ligne** | Web : tolérer une coupure courte (progression mise en file puis envoyée). Mobile : unités téléchargeables (V3). |
| **Internationalisation** | Tous les textes d'interface dans des fichiers de traduction partagés ; FR et EN au lancement, ajout d'une langue sans modifier le code. |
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
                     Services externes : email transactionnel (codes de connexion),
                     transcription + modèle de langage UE (V2 : vocabulaire, retour oral),
                     Stripe (V2), Sentry (région UE)
                     Hébergement : Scaleway, Paris, proposé (voir ADR 0001)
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
│  ├─ i18n/         Traductions FR / EN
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
| Auth | **Sans mot de passe** : code à usage unique envoyé par email, géré directement par l'API (ADR 0004) ; cookie de session sur le web, jeton de session de 30 jours sur mobile | Rien à retenir pour l'apprenant, pas de mot de passe à protéger, même méthode web et mobile |
| Fichiers | Scaleway Object Storage (Paris, compatible S3) + URLs signées + Edge Services (CDN) | Peu coûteux, protection du contenu, données en France |
| Audio | Lecteur maison sur `<audio>` (web) et `expo-audio` (mobile), logique commune dans `core` | Contrôle des écoutes et des segments |
| Enregistrement | MediaRecorder (web), `expo-audio` (mobile) → envoi direct vers le stockage | Pas de transit lourd par l'API |
| IA (V2) | Reconnaissance vocale (type Whisper) + LLM pour le retour | Correction des réponses orales |
| Paiement (V2) | Stripe Billing (abonnement web), RevenueCat pour les stores (V3) | Gère abonnements et achats intégrés |
| Email | Scaleway Transactional Email, Brevo en repli | Envoi des codes de connexion, données dans l'UE |
| IA (V2) | Transcription + modèle de langage hébergés en UE (ex. Mistral AI) | Vérification de l'usage des mots (§6.2), retour sur l'oral, tuteur |
| Hébergement | **Scaleway (France)** proposé : Serverless Containers pour le web et l'API, Managed PostgreSQL, Object Storage. Comparaison avec Clever Cloud, OVHcloud, Hetzner, Hostinger et Contabo dans `docs/adr/0001-choix-hebergeur.md` | Fournisseur européen, peu d'administration, coût dans le budget |
| CI/CD | GitHub Actions | Lint, tests, build à chaque modification |

**Alternative plus rapide** : utiliser Supabase (auth, base, stockage, comme le site de référence) à la place de l'API maison. Moins de code au départ, mais la logique métier se retrouve dispersée et l'API est moins maîtrisée pour le mobile. Recommandation : API maison, car vous voulez un vrai projet évolutif web + mobile.

### 9.4 Contrat d'API (premières routes)
```
POST /auth/request-code        (email → envoie un code)
POST /auth/verify-code         (email + code → session)
POST /auth/refresh | /auth/logout | /auth/logout-all
GET  /placement/test          POST /placement/answers   (test de positionnement)
GET  /config                  (paramètres activables)
GET  /me                      PATCH /me            DELETE /me
GET  /levels                  GET /levels/:code    (modules + unités + statut pour l'utilisateur)
GET  /units/:id               (contenu, filtré selon droits et déblocage)
GET  /units/:id/audio?accent=us|uk   (URL signée + horodatages de cet accent)
POST /units/:id/listens       (déclare une écoute complète)
POST /units/:id/complete
PUT  /vocabulary/:id/marks    (MVP : grille cochée)
POST /vocabulary/:id/sentences  (V2 : phrase écrite → vérification → marque)
POST /recordings/upload-url   POST /recordings     GET /recordings?unitId=
POST /activation-codes/redeem
GET  /dashboard               (unité en cours, streak, stats)
/admin/*                      (contenu, codes, utilisateurs, paramètres : rôle admin requis)
```

---

## 10. Hors périmètre du MVP
Abonnement en ligne, toutes les fonctions d'IA (vérification automatique du vocabulaire, retour sur l'oral, tuteur), application mobile, espace enseignant, mode hors ligne complet, connexion par Google ou Apple, langues autres que FR/EN, communauté intégrée.

---

## 11. Contenu pédagogique (point critique)
Les livres, textes et audios de readtospeakbooks.com appartiennent à leur auteur : nous **ne les reprenons pas**. Le contenu est produit par **Claude** :
- **Textes, vocabulaire, grammaire, questions orales** : rédigés par Claude selon une fiche modèle par niveau (longueur du texte de 120 à 220 mots, 15 mots cibles adaptés au niveau CECRL, 1 point de grammaire, 4 questions orales). Un fichier JSON par unité, relu par vous avant publication.
- **Audios** : Claude ne produit pas de son lui-même. Les audios sont générés par **synthèse vocale**, en **deux versions par unité (américaine et britannique)**, puis horodatés mot par mot par alignement forcé. Outil retenu pour démarrer : Kokoro, libre et gratuit (ADR 0002). Voix fixes validées le 01/01/2027 : **Heart** (femme, américaine, Kokoro `af_heart`) et **Fable** (homme, britannique, Kokoro `bm_fable`), pour toutes les unités.
- **Volume MVP** : 1 demi-niveau complet (B1 : 12 modules, soit 36 unités + 12 révisions, et une bibliothèque de 20 textes d'écoute libre, voir §15), plus l'unité 1 gratuite des autres niveaux, et la banque de questions du test de positionnement (environ 120 questions, de A2 à C1).
- **Contrôle qualité** : relecture du niveau de langue, vérification que chaque mot cible apparaît dans le texte, écoute de chaque audio avant publication.

## 12. Décisions prises
| # | Question | Décision |
|---|---|---|
| 1 | Nom et identité visuelle | **SpeakLoop** (01/01/2027), palette au §14.2 |
| 2 | Langues d'interface au lancement | **FR + EN** |
| 3 | Ordre des unités | **Paramétrable** (libre ou imposé), voir §6.1 |
| 4 | Modèle économique | **Codes seuls** au MVP, **abonnement** ensuite |
| 5 | Production du contenu | **Claude** rédige ; audio par synthèse vocale (§11) |
| 6 | Hébergement | **Fournisseur européen** : Scaleway (France) recommandé |
| 7 | Connexion | **Sans mot de passe** : code envoyé par email à chaque connexion (01/01/2027) |
| 8 | Test de positionnement | **MVP** (01/01/2027) |
| 9 | Livres | **Aucun livre vendu** : l'application est le produit (01/01/2027) |
| 10 | Palette de couleurs | Style « Doux et chaleureux » : prune, framboise, rose, vert d'eau, jaune miel (02/01/2027, remplace la palette du 01/01/2027), §14.2 |
| 11 | Hébergeur | **Scaleway (Paris)**, ADR 0001 accepté (01/01/2027) |
| 12 | Vérification du vocabulaire | Grille manuelle au MVP, vérification automatique en **V2** avec l'IA (01/01/2027) |
| 13 | Volume par niveau | Environ **70 heures guidées par niveau CECRL** (§15), 12 modules par demi-niveau |
| 14 | Accent | **Au choix de l'apprenant : américain ou britannique** (01/01/2027), §6.3 |
| 15 | Synthèse vocale | **Kokoro** (gratuit, libre) pour démarrer, ADR 0002 ; voix Heart (US) et Fable (UK) (01/01/2027) |

## 13. Glossaire
- **CECRL** : Cadre européen commun de référence pour les langues (A1 à C2).
- **Shadowing** : répéter à voix haute en même temps qu'un audio, pour imiter le rythme et la prononciation.
- **Entitlement / droit d'accès** : ce qu'un compte a le droit d'ouvrir.
- **Monorepo** : un seul dépôt de code contenant plusieurs applications et paquets partagés.
- **API** : le serveur commun auquel le web et le mobile s'adressent.
- **Feature flag / paramètre activable** : réglage qui change un comportement de l'application sans nouvelle version.
- **URL signée** : lien vers un fichier privé, valable un temps limité.

---

## 14. Proposition de nom et d'identité visuelle

### 14.1 Noms étudiés (SpeakLoop retenu)
| Nom | Idée | Avis |
|---|---|---|
| **SpeakLoop** (retenu) | La boucle de la méthode : écouter, répéter, parler, recommencer | Court, compréhensible en français comme en anglais, évoque la répétition |
| **Shadowly** | Le shadowing, cœur de la méthode | Original, mais le mot « shadowing » est peu connu des débutants |
| **EchoPath** | Faire écho à l'audio, un chemin de niveau en niveau | Doux et clair, un peu plus générique |
| **Speak English Quickly** | Le nom du dépôt | Très explicite, mais long et difficile à protéger |

Avant le lancement : vérifier la disponibilité du nom de domaine (.com / .app / .fr), des noms sur les stores et l'absence de marque déposée (INPI, EUIPO).

### 14.2 Identité visuelle (pour SpeakLoop)
Style **« Doux et chaleureux »**, choisi le 02/01/2027 parmi quatre directions (minimal éditorial, ludique, pro, doux) appliquées à l'application.
- **Logo** : une bulle de parole prune dont le contour forme une boucle, avec une petite onde sonore framboise à l'intérieur.
- **Couleurs** :
  | Rôle | Couleur | Code |
  |---|---|---|
  | Texte principal, titres | Prune profond | `#3A2A3B` |
  | Action (boutons, liens, enregistrement) | Framboise | `#B3395F` |
  | Accent doux (contours, menu actif) | Rose | `#E889A6`, fond `#FBE3EA` |
  | Réussite (progression, mots maîtrisés) | Vert d'eau | `#7CC4A4`, texte `#2A6F50` |
  | Surlignage du mot lu | Jaune miel | `#FFE3A3` |
  | Fond | Rosé très pâle | `#FBF5F2` |
  | Cartes, menu latéral | Blanc | `#FFFFFF` |
  | Texte secondaire | Prune grisé | `#6B5A69` |
  | Erreurs | Rouge brique | `#B84A4A` |

  **Accessibilité (contraste WCAG AA)** : tous les textes atteignent au moins 4,5:1 (blanc sur framboise 5,9:1, prune sur fond 12:1, texte secondaire 5,8:1). Le rose et le vert d'eau clairs ne servent qu'aux contours, fonds et barres, jamais au texte. Vérifié par axe-core sur chaque page clé.
- **Typographies** : *Fraunces* pour les titres, *DM Sans* pour le texte (libres de droits, hébergées par nos soins via Fontsource).
- **Formes** : cartes blanches sans bordure, très arrondies (24 px), ombre douce rosée ; boutons arrondis (16 px) ; menu latéral blanc.
- **Ton** : encourageant et direct, phrases courtes, aucune culpabilisation (« On reprend ? » plutôt que « Vous avez raté 3 jours »).
- **Style** : interface aérée, grands boutons utilisables au pouce, le texte à lire est toujours l'élément le plus visible.

---

## 15. Volume d'un niveau : avis pédagogique

**Question** : 24 unités et 8 révisions suffisent-elles pour finir un niveau ?

**Réponse courte** : non, pas pour un niveau complet du CECRL. En revanche, c'est un bon volume pour un **demi-niveau** (par exemple B1, puis B1+), à condition d'ajouter de l'écoute libre et de la révision espacée.

**Les ordres de grandeur**
- Les estimations couramment citées (Cambridge English) parlent d'environ **180 à 200 heures** d'apprentissage guidé, cumulées, pour atteindre A2, **350 à 400** pour B1, **500 à 600** pour B2 et **700 à 800** pour C1. Passer d'un niveau au suivant demande donc **150 à 200 heures**.
- Une unité prend 25 à 35 minutes. 24 unités et 8 révisions représentent donc **15 à 20 heures**, et jusqu'à 25 heures avec les écoutes répétées.
- Vocabulaire : 24 × 15 = **360 mots actifs**. Pour passer d'un niveau au suivant, il faut plusieurs centaines de mots nouveaux, en plus de ceux qu'on reconnaît sans les employer.

**Ce que je recommande (révisé le 01/01/2027) : viser 70 heures guidées par niveau CECRL**

Oui, on peut ajouter des unités pour atteindre 70 heures, et c'est pertinent : la méthode marche par répétition et réemploi, donc plus d'unités signifie plus d'exposition et plus de mots actifs. Les 150 à 200 heures citées plus haut comprennent aussi la pratique en dehors du cours ; 70 heures guidées, complétées par l'écoute libre et la pratique personnelle, forment un parcours sérieux.

| | Par demi-niveau (ex. B1) | Par niveau CECRL (B1 + B1+) |
|---|---|---|
| Modules (3 unités + 1 révision) | **12** | 24 |
| Unités | 36 | 72 |
| Révisions | 12 | 24 |
| Temps guidé (unité ≈ 35 min, révision ≈ 30 min) | ≈ 27 h | ≈ 54 h |
| Bibliothèque d'écoute libre (textes de ≈ 15 min) | 20 textes, ≈ 5 h | 40 textes, ≈ 10 h |
| Test de fin de niveau et bilans | ≈ 2 h | ≈ 4 h |
| **Total** | **≈ 35 h** | **≈ 70 h** |
| Mots actifs (15 par unité) | 540 | 1 080 |

Si vous visiez plutôt 70 heures **par demi-niveau**, il faudrait environ 24 modules (72 unités) par demi-niveau. Cela double le contenu à produire pour un gain limité : je recommande le tableau ci-dessus.

**Ce qui accompagne ce volume**
1. **Garder le découpage en demi-niveaux** : A2, B1, B1+, B2, B2+, C1 (et A1 plus tard).
2. **Une bibliothèque d'écoute et de lecture libre**, qui réemploie le vocabulaire : c'est l'apport en quantité qui fait progresser la compréhension.
3. **La révision espacée du vocabulaire** (V2), pour ne pas oublier les mots.
4. **La vérification de l'usage des mots** (V2, §6.2), pour que les mots reconnus deviennent des mots utilisés.
5. **Un discours honnête** : « terminer B1 dans l'application » veut dire avoir fait le parcours guidé, et le test de fin de niveau (V2) le mesure.
6. **Un rythme réaliste à afficher** : 4 à 5 séances par semaine, soit environ 3 mois par demi-niveau.

**Conséquence sur le contenu** : 36 unités, 12 révisions et 20 textes libres par demi-niveau. Tout est rédigé par Claude et généré par synthèse vocale, donc le volume est faisable, mais la relecture de votre côté prend plus de temps. Pour le MVP, on produit B1 en entier (12 modules), puis B1+ juste après le lancement.

En résumé, la structure de la référence (24 unités + 8 révisions par demi-niveau) est un bon point de départ. Nous l'étendons à 12 modules par demi-niveau, et nous ajoutons l'écoute libre pour atteindre environ 70 heures guidées par niveau CECRL.
