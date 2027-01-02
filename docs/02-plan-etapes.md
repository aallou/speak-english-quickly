# Plan d'étapes : avancer pas à pas

> Version 0.4, 1er janvier 2027. Chaque étape se termine par une **démonstration** et votre **validation** avant de passer à la suivante.
> Durées indicatives pour un développeur assisté par Claude.

## Phase 0 : Cadrage (avant le code)

**Étape 1. Valider le cahier des besoins** *(en cours : v0.4)*
Hébergeur validé (ADR 0001). Reste à valider : le volume par niveau (§15, 12 modules par demi-niveau). Le cahier passe ensuite en version 1.0.

**Étape 2. Maquettes des écrans clés** *(validée le 01/01/2027 : https://claude.ai/artifact/M58y4FQAu3S3hqXhRbJLxK)*
Accueil, connexion par code, choix de l'accent, test de positionnement, page niveau (modules), page unité (les 5 étapes), tableau de bord, saisie d'un code d'activation, admin unité. Version mobile d'abord, avec la palette validée.
Livrable : maquettes cliquables validées. (2 à 3 jours)

**Étape 3. Contenu pilote (rédigé par Claude)** *(textes livrés le 01/01/2027 ; audios en attente du choix de la voix, ADR 0002)*
Fiche modèle par niveau, puis le module 1 de B1 (3 unités + 1 révision) au format JSON, relu par vous. Banque de questions du test de positionnement (environ 120). Génération des audios en deux accents (américain et britannique) avec Kokoro, puis horodatage mot par mot et phrase par phrase pour chaque accent.
Livrable : `content/b1/module-01/*.json`, `content/placement/*.json` + audios. (en parallèle des étapes 4 à 6)

## Phase 1 : Socle technique

**Étape 4. Monorepo et outillage** *(livrée et fusionnée dans main le 01/01/2027)*
pnpm + Turborepo, `apps/web`, `apps/api`, `packages/core`, `packages/api-client`, `packages/i18n`, `packages/config`. Lint, formatage, TypeScript strict, GitHub Actions, Docker Compose (Postgres, stockage S3 local, boîte mail de test pour les codes de connexion).
Démo : `pnpm dev` lance web + API ; la CI passe. (1 jour)

**Étape 5. Base de données et modèle** *(livrée et fusionnée le 01/01/2027, ADR 0003)*
Schéma Prisma (§7 : niveaux, modules, unités, offres, codes, progression, usages des mots, test de positionnement), migrations, script d'import du contenu JSON.
Démo : le module 1 de B1 et la banque de questions sont en base. (1 jour)

**Étape 6. Règles métier partagées (`packages/core`)** *(livrée et fusionnée le 01/01/2027)*
Déblocage après N écoutes, ordre libre ou imposé, achèvement d'une unité, marques de vocabulaire, streak, droits d'accès, calcul du niveau au test de positionnement, lecture des paramètres activables. Tests unitaires complets.
Démo : tests verts. (1 à 2 jours)

## Phase 2 : MVP web

**Étape 7. Connexion sans mot de passe** *(livrée et fusionnée le 01/01/2027, ADR 0004)*
Demande de code par email, saisie du code, choix de l'accent, sessions de 30 jours, déconnexion (dont tous les appareils), limitation des tentatives, profil, suppression de compte. Côté API + écrans web.
Démo : se connecter avec un code reçu par email. (2 jours)

**Étape 8. Test de positionnement** *(livrée et fusionnée le 01/01/2027)*
Test adaptatif (vocabulaire, grammaire, écoute), résultat et niveau recommandé, possibilité de refaire le test.
Démo : passer le test et obtenir un niveau. (2 jours)

**Étape 9. Catalogue** *(livrée et fusionnée le 02/01/2027)*
Routes `/levels`, `/levels/:code` ; pages Niveaux et Niveau, avec les modules et le statut des unités.
Démo : naviguer dans B1 et voir les unités verrouillées ou libres. (1 à 2 jours)

**Étape 10. Page unité, partie écoute et lecture** *(livrée et fusionnée le 02/01/2027 ; audios Kokoro à générer sur le Mac)*
Lecteur audio (vitesses, boucles, compteur, bascule US / UK), URL signée par accent, déblocage du texte après 3 écoutes, shadowing phrase par phrase, surlignage mot par mot synchronisé et clic sur un mot pour reprendre la lecture.
Démo : faire les étapes Écouter, Shadowing et Lire de l'unité 1. (3 à 4 jours)

**Étape 11. Page unité, partie vocabulaire, grammaire, oral** *(livrée et fusionnée le 02/01/2027)*
Fiche vocabulaire, grammaire, questions orales avec enregistrement du micro, historique, bouton Terminer, fiche imprimable.
Démo : terminer une unité complète. (2 à 3 jours)

**Étape 12. Progression et tableau de bord** *(livrée et fusionnée le 02/01/2027)*
Progression côté serveur, mode invité stocké localement puis fusionné à l'inscription, tableau de bord, streak, objectif quotidien.
Démo : reprendre là où on s'était arrêté sur un autre navigateur. (2 jours)

**Étape 13. Codes d'activation** *(livrée et fusionnée le 02/01/2027)*
Offres, droits, saisie de code, protection du contenu payant, unités gratuites, ordre libre ou imposé selon le paramètre.
Démo : débloquer B1 avec un code. (1 à 2 jours)

**Étape 14. Back-office** *(livrée et fusionnée le 02/01/2027)*
Édition des niveaux, modules, unités, vocabulaire, questions et de la banque du test ; téléversement des audios et des horodatages ; brouillon et publication ; génération et export des codes ; gestion des utilisateurs ; écran des paramètres activables.
Démo : créer une unité de bout en bout sans toucher au code. (4 à 5 jours)

**Étape 15. Pages publiques et i18n** *(livrée et fusionnée le 02/01/2027 ; informations de l'éditeur et prix à compléter)*
Accueil, méthode, niveaux, mentions légales, confidentialité, CGU ; FR + EN ; référencement.
Démo : site public complet. (2 jours)

**Étape 16. Qualité et mise en production** (préparée le 02/01/2027 : tests de bout en bout, accessibilité, performances, images Docker, workflow de déploiement, guide `docs/deploiement.md` ; mise en ligne en attente des comptes Scaleway, du domaine et de Sentry)
Tests de bout en bout (Playwright) du parcours principal, accessibilité, performances, Sentry, sauvegardes, envoi d'email authentifié (SPF/DKIM/DMARC), déploiement chez l'hébergeur retenu (ADR 0001), nom de domaine.
Démo : application en ligne. (2 à 3 jours)

**Étape 17. Contenu complet B1 et bêta privée**
Les 12 modules de B1 (36 unités + 12 révisions), les 20 textes de la bibliothèque d'écoute libre, l'unité 1 des autres niveaux. Bêta avec 10 à 30 testeurs, recueil des retours, corrections.
Livrable : MVP web lancé.

## Phase 3 : V2 web

**Étape 18.** Abonnement Stripe (mensuel / annuel), en plus des codes.
**Étape 19.** IA : vérification automatique de l'usage des mots (transcription de l'oral, exercice « écris une phrase », règles anti-triche, §6.2), retour détaillé sur l'oral, tuteur conversationnel.
**Étape 20.** Révision espacée du vocabulaire, exercices automatiques, bibliothèques d'écoute des autres niveaux.
**Étape 21.** Test de fin de niveau et certificat, statistiques, badges, rappels par email.
**Étape 22.** Contenu B1+, puis les autres demi-niveaux.

## Phase 4 : Application mobile

**Étape 23.** Créer `apps/mobile` (Expo), brancher `core`, `api-client` et `i18n` ; connexion par code reçu par email (même API que le web).
**Étape 24.** Écrans du catalogue, de l'unité (audio, enregistrement) et du tableau de bord.
**Étape 25.** Notifications push, téléchargement des unités pour le hors ligne.
**Étape 26.** Achats intégrés (RevenueCat), publication sur l'App Store et Google Play.

## Phase 5 : Suite
Espace enseignant (classes, codes en lot, suivi), niveau A1, communauté.

---

**Prochaine action proposée** : vous validez les 4 points de l'étape 1. Ensuite, on attaque l'étape 2 (maquettes), ou directement l'étape 4 (socle technique) si vous préférez voir du code tôt. L'étape 3 (contenu) peut démarrer en parallèle.
