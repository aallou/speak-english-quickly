# Plan d'étapes : avancer pas à pas

> Chaque étape se termine par une **démonstration** et votre **validation** avant de passer à la suivante.
> Durées indicatives pour un développeur assisté par Claude.

## Phase 0 : Cadrage (avant le code)

**Étape 1. Valider le cahier des besoins** *(en cours : v0.2, décisions prises le 21/12/2026)*
Reste à valider : le nom et l'identité visuelle (§14), puis passage du cahier en version 1.0.

**Étape 2. Maquettes des écrans clés**
Accueil, page niveau, page unité (les 5 étapes), tableau de bord, inscription, saisie de code, admin unité. Version mobile d'abord.
Livrable : maquettes cliquables validées. (2 à 3 jours)

**Étape 3. Contenu pilote (rédigé par Claude)**
Fiche modèle par niveau, puis 3 unités B1 complètes (texte, 15 mots, grammaire, 4 questions) au format JSON, relues par vous. Choix du service de synthèse vocale, génération des audios avec horodatage mot par mot et phrase par phrase. Ces unités serviront de données de test.
Livrable : `content/b1/unit-01..03.json` + audios. (en parallèle des étapes 4 à 6)

## Phase 1 : Socle technique

**Étape 4. Monorepo et outillage**
pnpm + Turborepo, `apps/web`, `apps/api`, `packages/core`, `packages/api-client`, `packages/i18n`, `packages/config`. Lint, formatage, TypeScript strict, GitHub Actions, Docker Compose (Postgres + stockage local).
Démo : `pnpm dev` lance web + API ; la CI passe. (1 jour)

**Étape 5. Base de données et modèle**
Schéma Prisma (§7), migrations, script d'import du contenu pilote JSON.
Démo : les 3 unités sont en base. (1 jour)

**Étape 6. Règles métier partagées (`packages/core`)**
Déblocage après N écoutes, ordre libre ou imposé, achèvement d'une unité, maîtrise d'un mot, streak, droits d'accès, lecture des paramètres activables. Tests unitaires complets.
Démo : tests verts. (1 jour)

## Phase 2 : MVP web

**Étape 7. Authentification**
Inscription/connexion par email et mot de passe, vérification de l'email (Brevo), mot de passe oublié, profil, suppression de compte. Côté API + écrans web.
Démo : créer un compte, se connecter, se déconnecter. (2 jours)

**Étape 8. Catalogue**
Routes `/levels`, `/levels/:code` ; pages Niveaux et Niveau avec statut des unités.
Démo : naviguer dans B1 et voir les unités verrouillées/libres. (1 à 2 jours)

**Étape 9. Page unité, partie écoute et lecture**
Lecteur audio (vitesses, boucles, compteur), URL signée, déblocage du texte après 3 écoutes, shadowing phrase par phrase, surlignage mot par mot synchronisé et clic sur un mot pour reprendre la lecture.
Démo : faire les étapes Écouter, Shadowing et Lire de l'unité 1. (3 à 4 jours)

**Étape 10. Page unité, partie vocabulaire, grammaire, oral**
Fiche vocabulaire + grille 5 marques, grammaire, questions orales avec enregistrement micro, historique, bouton Terminer, fiche imprimable.
Démo : terminer une unité complète. (3 jours)

**Étape 11. Progression et tableau de bord**
Progression serveur + mode invité local fusionné à l'inscription, tableau de bord, streak, objectif quotidien.
Démo : reprendre là où on s'était arrêté sur un autre navigateur. (2 jours)

**Étape 12. Codes d'accès**
Packages, droits, saisie de code, protection du contenu payant, unités gratuites, ordre libre ou imposé selon le paramètre.
Démo : débloquer B1 avec un code. (1 à 2 jours)

**Étape 13. Back-office**
Édition niveaux/unités/vocabulaire/questions, téléversement audio et horodatages, brouillon/publication, génération et export de codes, gestion utilisateurs, écran des paramètres activables.
Démo : créer l'unité 4 de bout en bout sans toucher au code. (4 à 5 jours)

**Étape 14. Pages publiques et i18n**
Accueil, méthode, niveaux, tarifs, mentions légales, confidentialité, CGU ; FR + EN ; référencement.
Démo : site public complet. (2 jours)

**Étape 15. Qualité et mise en production**
Tests de bout en bout (Playwright) du parcours principal, accessibilité, performances, Sentry, sauvegardes, déploiement sur Scaleway (Paris : conteneurs web et API, PostgreSQL managé, Object Storage), nom de domaine.
Démo : application en ligne. (2 à 3 jours)

**Étape 16. Bêta privée**
10 à 30 testeurs, 1 niveau complet, recueil des retours, corrections.
Livrable : MVP web lancé.

## Phase 3 : V2 web

**Étape 17.** Abonnement Stripe (mensuel / annuel), en plus des codes.
**Étape 18.** IA : transcription des réponses orales + retour personnalisé ; tuteur conversationnel.
**Étape 19.** Exercices automatiques et révision espacée du vocabulaire.
**Étape 20.** Test de positionnement, statistiques, badges, rappels email.

## Phase 4 : Application mobile

**Étape 21.** Créer `apps/mobile` (Expo), brancher `core`, `api-client`, `i18n` ; authentification email (même API que le web).
**Étape 22.** Écrans catalogue, unité (audio, enregistrement), tableau de bord.
**Étape 23.** Notifications push, téléchargement hors ligne des unités.
**Étape 24.** Achats intégrés (RevenueCat), publication App Store et Google Play.

## Phase 5 : Suite
Espace enseignant (classes, codes en lot, suivi), niveau A1, communauté.

---

**Prochaine action proposée** : vous validez le nom et l'identité visuelle (§14 du cahier) ; ensuite on attaque l'étape 2 (maquettes) ou directement l'étape 4 (socle technique) si vous préférez voir du code tôt. L'étape 3 (contenu) peut démarrer en parallèle.
