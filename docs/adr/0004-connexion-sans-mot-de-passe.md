# ADR 0004 : connexion sans mot de passe, code maison plutôt que Better Auth

- **Statut** : accepté (01/01/2027)
- **Contexte** : étape 7. La connexion se fait uniquement par un code à 6 chiffres envoyé par email (F-01, règle R-06b), sans mot de passe, sans Google ni Apple. Le cahier et `Architecture.md` prévoyaient la bibliothèque Better Auth (extension « email OTP »).

## Options

| | Better Auth 1.7 (email OTP) | Code maison dans l'API |
|---|---|---|
| Fonctions utiles ici | Codes par email, sessions, limite de requêtes | Les mêmes, rien de plus |
| Fonctions inutiles ici | Mots de passe, OAuth, comptes liés, plugins | Aucune |
| Modèle de données | Impose ses tables (`user`, `session`, `account`, `verification`) et leurs champs | Garde nos tables `users`, `login_codes`, `sessions` (ADR 0003) |
| Règles R-06b | Réglées dans sa configuration, à côté des règles de `core` | Prises directement dans `packages/core` (règle R-08 : une seule fois) |
| Mobile | Client Expo fourni | Même API, jeton en `Authorization: Bearer` |
| Code à maintenir | Faible, mais une dépendance importante à suivre | Environ 250 lignes, couvertes par des tests |
| Risque sécurité | Porté par une bibliothèque éprouvée | Porté par nous : surface petite et bien connue |

## Décision

**Code maison** dans `apps/api`, parce que notre besoin est étroit (un seul mode de connexion) et que les règles sont déjà dans `packages/core`. Mesures de sécurité :

- code tiré par un générateur cryptographique (`crypto.randomInt`), stocké sous forme d'empreinte HMAC-SHA256 liée à l'email et à un secret (`AUTH_SECRET`), comparée en temps constant ;
- un seul code valable à la fois, 10 minutes, 5 essais, 5 demandes par heure et par email, plus 20 requêtes par 10 minutes et par adresse IP ;
- code à usage unique, même en cas de requêtes simultanées ;
- jeton de session de 256 bits, stocké sous forme d'empreinte SHA-256, valable 30 jours, révocable (déconnexion, tous les appareils) ;
- cookie `httpOnly`, `SameSite=Lax`, `Secure` en production ; jeton dans la réponse uniquement pour le mobile ;
- même réponse à la demande de code que le compte existe ou non.

## Conséquences

- Si l'on ajoute un jour des connexions Google ou Apple, ou la double authentification, on réévaluera Better Auth.
- Une relecture de sécurité ciblée de ce code est prévue avant la bêta (étape 17).
