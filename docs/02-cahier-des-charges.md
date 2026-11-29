# 02 — Cahier des charges : lot de finition Voxtrait

_Avenant au cahier des charges d'origine (`Claude output/cahier-des-charges-site-doublage.md`), qui reste la référence fonctionnelle. Source : `docs/01-besoin.md`, validé le 2026-11-29._

## 1. Contexte et enjeux

Voxtrait est un site de doublage amateur dont les fonctionnalités principales sont livrées (ST 1.1 à 11.4). Trois points empêchent encore une mise en ligne sereine :
- l'outil interne de saisie des scripts est accessible à n'importe qui ;
- la suite de tests n'est pas entièrement verte : 3 fichiers sont exclus de la CI et leur échéance de correction (3 octobre) est dépassée ;
- l'inscription n'impose aucun âge minimum.

**Enjeu :** sécurité du contenu, fiabilité du filet de tests, conformité de l'inscription des mineurs.

## 2. Objectifs

| # | Objectif | Mesure |
|---|---|---|
| O1 | Réserver l'édition des scripts aux modérateurs | 100 % des appels non modérateurs à l'API d'écriture du script refusés |
| O2 | Rétablir une suite de tests intégralement verte | 0 test en échec, liste d'exclusion `KNOWN_FAILING` vide |
| O3 | Refuser l'inscription des moins de 15 ans | Toute inscription avec un âge < 15 rejetée, avec un message explicite |

## 3. Périmètre

**Inclus :** F1 (sécurisation de l'outil de script), F2 (correction des 3 tests en échec), F3 (âge minimum à l'inscription).

**Exclu de ce lot :**
- F4 (stories restantes du backlog), différé jusqu'à l'accès au dossier `Claude output` ;
- les 4 parcours E2E désactivés ;
- la promotion d'un modérateur ;
- l'export des extraits EMBED ;
- le déploiement en production.

## 4. Fonctionnalités

### F1 — Accès à l'outil de script réservé aux modérateurs

- La page `/admin/scripts/:extraitId` n'est accessible qu'à un compte connecté au rôle `MODERATEUR` :
  - un visiteur non connecté est redirigé vers la connexion ;
  - un compte connecté non modérateur reçoit un refus.
- L'ajout de lignes de script (`POST /api/extraits/:id/script`) :
  - répond `401` sans session valide ;
  - répond `403` si le compte n'est pas modérateur ;
  - garde son fonctionnement actuel pour un modérateur.
- La lecture du script (`GET`) reste **publique**, car elle sert au prompteur de la page de doublage.
- L'avertissement « non authentifié » affiché dans l'outil est retiré.
- Le mécanisme de contrôle est le même que pour `/admin/moderation` et `/admin/demandes-retrait` : présence du cookie dans le middleware, puis vérification du rôle côté serveur.

### F2 — Suite de tests intégralement verte

- Les tests suivants passent, sans affaiblir ce qu'ils vérifient :
  - VideoPlayer, mode EMBED (3 tests) ;
  - VoiceRecorder (3 tests) ;
  - AdminScriptEditorClient (1 test).
- La cause de chaque échec est identifiée : défaut du test (environnement jsdom, temporisations) ou défaut du composant. Le correctif porte sur la vraie cause.
- La liste `KNOWN_FAILING` est vidée : `npm test` et `npm run test:ci` exécutent la même suite.

### F3 — Âge minimum de 15 ans à l'inscription

- La plage d'âge acceptée passe de 5–120 à **15–120**.
- La règle est appliquée par la validation partagée entre client et serveur. Un âge < 15 est refusé :
  - côté serveur, par `400` avec une erreur sur le champ `age` ;
  - côté formulaire, par un message affiché sous le champ.
- Message : « Vous devez avoir au moins 15 ans pour créer un compte. » _(formulation à valider)_
- Les comptes déjà créés ne sont pas affectés.

## 5. Contraintes

- **Techniques :**
  - stack existante (Next.js 14, Prisma, Vitest) ;
  - logique métier testable dans `src/lib/` ;
  - aucune nouvelle dépendance prévue.
- **Sécurité :** le contrôle de rôle est toujours fait côté serveur ; le middleware n'est jamais la seule défense.
- **Réglementaires :** le seuil de 15 ans correspond à l'âge de consentement numérique en France (RGPD, art. 8, et loi Informatique et Libertés). La vérification repose sur l'âge déclaré, sans justificatif.
- **Qualité :**
  - chaque chantier ajoute ou met à jour sa procédure dans la section « Tester les fonctionnalités » du README (DoD ST 11.4) ;
  - la CI doit être verte.

## 6. Délais et jalons

- Échéance : à préciser.
- Jalons : J1 validation du CDC → J2 stories → J3 stack et stories techniques → J4 développement F1, F2, F3 → J5 PR.

## 7. Parties prenantes

- **Porteur de projet / valideur :** Ali (Prim-Spowa).
- **Développement :** Claude.
- **Utilisateurs concernés :** modérateurs (F1), inscrits (F3), contributeurs du dépôt (F2).

## 8. Critères de réception

1. Avec un compte standard connecté, `POST /api/extraits/mock-001/script` renvoie `403`. Sans session, il renvoie `401`. Avec un compte modérateur, il renvoie `201`.
2. `/admin/scripts/mock-002` : un visiteur est redirigé vers `/connexion` et un compte standard est refusé.
3. `npm test` est vert, sans fichier exclu.
4. Une inscription avec `age = 14` renvoie `400` et `fieldErrors.age`. Une inscription avec `age = 15` est acceptée.
5. La CI de la pull request est verte.

## 9. Risques

| Risque | Impact | Parade |
|---|---|---|
| Un échec de test révèle un vrai bug de composant (lecteur EMBED, enregistreur) | Le correctif dépasse le test | Corriger le composant, avec un périmètre signalé avant d'aller plus loin |
| Les intégrations Postgres et MinIO ne peuvent pas tourner dans l'environnement de développement de Claude | Non-régression non vérifiée localement | Vérification par la CI de la PR |
| Des outils ou scripts internes appellent l'API de script sans session | Ils cessent de fonctionner | Aucun appelant connu en dehors de l'outil d'administration (à confirmer) |
