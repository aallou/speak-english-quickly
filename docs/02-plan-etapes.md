# Plan d'étapes : avancer pas à pas

> Version 0.3, 1er janvier 2027. Chaque étape se termine par une **démonstration** et votre **validation** avant de passer à la suivante.
> Durées indicatives pour un développeur assisté par Claude.

## Phase 0 : Cadrage (avant le code)

**Étape 1. Valider le cahier des besoins** *(en cours : v0.3)*
Reste à valider : le nom (§14), l'hébergeur (ADR 0001), la vérification automatique du vocabulaire (§6.2) et le volume par niveau (§15). Le cahier passe ensuite en version 1.0.

**Étape 2. Maquettes des écrans clés**
Accueil, connexion par code, test de positionnement, page niveau (modules), page unité (les 5 étapes), exercice « écris une phrase », tableau de bord, saisie d'un code d'activation, admin unité. Version mobile d'abord, avec la palette validée.
Livrable : maquettes cliquables validées. (2 à 3 jours)

**Étape 3. Contenu pilote (rédigé par Claude)**
Fiche modèle par niveau, puis le module 1 de B1 (3 unités + 1 révision) au format JSON, relu par vous. Banque de questions du test de positionnement (environ 120). Choix du service de synthèse vocale, génération des audios avec horodatage mot par mot et phrase par phrase.
Livrable : `content/b1/module-01/*.json`, `content/placement/*.json` + audios. (en parallèle des étapes 4 à 6)

## Phase 1 : Socle technique

**Étape 4. Monorepo et outillage**
pnpm + Turborepo, `apps/web`, `apps/api`, `packages/core`, `packages/api-client`, `packages/i18n`, `packages/config`. Lint, formatage, TypeScript strict, GitHub Actions, Docker Compose (Postgres, stockage S3 local, boîte mail de test pour les codes de connexion).
Démo : `pnpm dev` lance web + API ; la CI passe. (1 jour)

**Étape 5. Base de données et modèle**
Schéma Prisma (§7 : niveaux, modules, unités, offres, codes, progression, usages des mots, test de positionnement), migrations, script d'import du contenu JSON.
Démo : le module 1 de B1 et la banque de questions sont en base. (1 jour)

**Étape 6. Règles métier partagées (`packages/core`)**
Déblocage après N écoutes, ordre libre ou imposé, achèvement d'une unité, règles des marques de vocabulaire (§6.2), streak, droits d'accès, calcul du niveau au test de positionnement, lecture des paramètres activables. Tests unitaires complets.
Démo : tests verts. (1 à 2 jours)

## Phase 2 : MVP web

**Étape 7. Connexion sans mot de passe**
Demande de code par email, saisie du code, sessions de 30 jours, déconnexion (dont tous les appareils), limitation des tentatives, profil, suppression de compte. Côté API + écrans web.
Démo : se connecter avec un code reçu par email. (2 jours)

**Étape 8. Test de positionnement**
Test adaptatif (vocabulaire, grammaire, écoute), résultat et niveau recommandé, possibilité de refaire le test.
Démo : passer le test et obtenir un niveau. (2 jours)

**Étape 9. Catalogue**
Routes `/levels`, `/levels/:code` ; pages Niveaux et Niveau, avec les modules et le statut des unités.
Démo : naviguer dans B1 et voir les unités verrouillées ou libres. (1 à 2 jours)

**Étape 10. Page unité, partie écoute et lecture**
Lecteur audio (vitesses, boucles, compteur), URL signée, déblocage du texte après 3 écoutes, shadowing phrase par phrase, surlignage mot par mot synchronisé et clic sur un mot pour reprendre la lecture.
Démo : faire les étapes Écouter, Shadowing et Lire de l'unité 1. (3 à 4 jours)

**Étape 11. Page unité, partie vocabulaire, grammaire, oral**
Fiche vocabulaire, grammaire, questions orales avec enregistrement du micro, historique, bouton Terminer, fiche imprimable.
Démo : terminer une unité (grille encore manuelle). (2 à 3 jours)

**Étape 12. Vérification automatique du vocabulaire**
Transcription des réponses orales, exercice « écris une phrase », vérification par modèle de langage, règles anti-triche, grille qui se remplit toute seule, repli en mode manuel.
Démo : un mot utilisé correctement à l'oral gagne une marque ; un mot récité n'en gagne pas. (3 jours)

**Étape 13. Progression et tableau de bord**
Progression côté serveur, mode invité stocké localement puis fusionné à l'inscription, tableau de bord, streak, objectif quotidien.
Démo : reprendre là où on s'était arrêté sur un autre navigateur. (2 jours)

**Étape 14. Codes d'activation**
Offres, droits, saisie de code, protection du contenu payant, unités gratuites, ordre libre ou imposé selon le paramètre.
Démo : débloquer B1 avec un code. (1 à 2 jours)

**Étape 15. Back-office**
Édition des niveaux, modules, unités, vocabulaire, questions et de la banque du test ; téléversement des audios et des horodatages ; brouillon et publication ; génération et export des codes ; gestion des utilisateurs ; écran des paramètres activables.
Démo : créer une unité de bout en bout sans toucher au code. (4 à 5 jours)

**Étape 16. Pages publiques et i18n**
Accueil, méthode, niveaux, mentions légales, confidentialité, CGU ; FR + EN ; référencement.
Démo : site public complet. (2 jours)

**Étape 17. Qualité et mise en production**
Tests de bout en bout (Playwright) du parcours principal, accessibilité, performances, Sentry, sauvegardes, envoi d'email authentifié (SPF/DKIM/DMARC), déploiement chez l'hébergeur retenu (ADR 0001), nom de domaine.
Démo : application en ligne. (2 à 3 jours)

**Étape 18. Contenu complet B1 et bêta privée**
Les 8 modules de B1, la bibliothèque d'écoute libre, l'unité 1 des autres niveaux. Bêta avec 10 à 30 testeurs, recueil des retours, corrections.
Livrable : MVP web lancé.

## Phase 3 : V2 web

**Étape 19.** Abonnement Stripe (mensuel / annuel), en plus des codes.
**Étape 20.** Retour IA détaillé sur l'oral, tuteur conversationnel.
**Étape 21.** Révision espacée du vocabulaire, exercices automatiques, bibliothèques d'écoute des autres niveaux.
**Étape 22.** Test de fin de niveau et certificat, statistiques, badges, rappels par email.
**Étape 23.** Contenu B1+, puis les autres demi-niveaux.

## Phase 4 : Application mobile

**Étape 24.** Créer `apps/mobile` (Expo), brancher `core`, `api-client` et `i18n` ; connexion par code reçu par email (même API que le web).
**Étape 25.** Écrans du catalogue, de l'unité (audio, enregistrement) et du tableau de bord.
**Étape 26.** Notifications push, téléchargement des unités pour le hors ligne.
**Étape 27.** Achats intégrés (RevenueCat), publication sur l'App Store et Google Play.

## Phase 5 : Suite
Espace enseignant (classes, codes en lot, suivi), niveau A1, communauté.

---

**Prochaine action proposée** : vous validez les 4 points de l'étape 1. Ensuite, on attaque l'étape 2 (maquettes), ou directement l'étape 4 (socle technique) si vous préférez voir du code tôt. L'étape 3 (contenu) peut démarrer en parallèle.
