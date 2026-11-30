# Epic 13 — 04 · Stack et stories techniques

_Source : `docs/epic-13/03-user-stories.md`, validé le 2026-11-30._

## Stack

**Stack existante conservée, sans nouvelle dépendance.** Next.js 14 (App Router), Prisma/PostgreSQL, stockage local de médias (`src/lib/media/`), Vitest, Playwright. On réutilise les mécanismes en place :

| Besoin | Mécanisme réutilisé |
|---|---|
| Contrôle d'accès | middleware (présence du cookie) + vérification serveur du rôle (`exigerModerateur`, ST 7.2 / 12.1), généralisée en `exigerRole` |
| Journal | table `DecisionModeration` (ST 7.2) avec de nouvelles actions |
| Masquage public | `listExtraits` / `getExtraitPublic` ne servent que les extraits au statut `VALIDE` : aucun changement côté public |
| Fichiers | `createLocalObjectStorageCleaner` (suppression idempotente) |
| Scripts CLI | `tsx` + `scripts/loadEnv.ts` (comme le worker) |

**Alternative écartée :** une interface web de gestion des rôles. Elle est hors périmètre, et une commande évite d'exposer une élévation de privilèges sur le web.

**Architecture :**
- la logique métier pure se trouve dans `src/lib/catalogueAdmin.ts` et `src/lib/adminRole.ts`. Elle reçoit des délégués Prisma injectés, ce qui permet de la tester avec des faux, comme `moderation.ts` ;
- les Route Handlers sous `/api/admin/*` ne font que l'authentification et la traduction HTTP ;
- les pages sous `/admin/*` sont des composants serveur avec garde, plus un client pour les actions.

---

## ST 13.0 — Socle : migration, rôles, journal

**Tâches**

- [ ] Migration `20261130100000_epic13_catalogue_admin`, ajouts uniquement :
  - `StatutModeration` + `RETRAIT_ADMIN` ;
  - `ActionModeration` + `PUBLICATION_IMPORT`, `REFUS_IMPORT`, `PUBLICATION_ADMIN`, `RETRAIT_ADMIN`, `RESTAURATION_ADMIN`, `SUPPRESSION_DEFINITIVE`, `CHANGEMENT_ROLE` ;
  - `Extrait.motifRefus String?` (`motif_refus`).
- [ ] `schema.prisma` mis à jour, avec commentaires ST 13.x.
- [ ] `moderationAuth.ts` : `exigerRole(cookies, minimum)` généralise `exigerModerateur` (qui devient un alias) et `exigerAdmin`.
- [ ] `authGuard.ts` + `middleware.ts` : préfixes `/admin/imports` et `/admin/extraits`.
- [ ] `moderationClient.ts` : union `DecisionModerationView["action"]` étendue.

**Impacts :** la migration n'ajoute que des valeurs, elle est donc sûre en production. `exigerModerateur` garde sa signature.

**DoD :**
- tests `exigerRole` (sans session → 401 ; membre → 403 ; modérateur sur admin → 403 ; admin → OK) ;
- tests `authGuard`.

**Estimation :** 0,5 j.

## ST 13.1 — Commandes `admin:promouvoir` / `admin:retrograder` (US 13.1)

**Tâches**

- [ ] `src/lib/adminRole.ts` : `changerRole({ utilisateurs, journal }, { email, role })`, qui renvoie `{ statut: "modifie" | "inchange", ancienRole }`.
  - E-mail normalisé (`trim().toLowerCase()`, comme à l'inscription).
  - Erreurs typées `CompteIntrouvableError` et `CompteSuspenduError`.
  - Journal `CHANGEMENT_ROLE` : `moderateurId = null`, `compteCibleId`, commentaire `« UTILISATEUR → ADMIN (ligne de commande) »`. Rien n'est journalisé si le rôle est inchangé.
- [ ] `scripts/adminRole.ts` :
  - lit `process.argv` ;
  - vérifie `DATABASE_URL` ;
  - affiche un message en français ;
  - code de sortie 1 en cas d'erreur, 0 sinon ;
  - ferme la connexion Prisma.
- [ ] `package.json` :
  - `"admin:promouvoir": "tsx scripts/adminRole.ts ADMIN"` ;
  - `"admin:retrograder": "tsx scripts/adminRole.ts UTILISATEUR"`.
- [ ] Rétrogradation effective immédiatement : déjà garanti, puisque `exigerRole` relit le compte en base à chaque requête.

**DoD :** tests unitaires de `changerRole` (5 scénarios de l'US) ; procédure README.

**Estimation :** 0,5 j.

## ST 13.2 — Validation des imports (US 13.2, 13.3, 13.4)

**Tâches**

- [ ] `catalogueAdmin.ts` :
  - `listerImportsEnAttente(extraits)` : `EN_ATTENTE`, tri `createdAt asc`, avec importeur (prénom, nom, e-mail) ;
  - `publierImport(deps, { extraitId, moderateurId })` et `refuserImport(deps, { extraitId, moderateurId, motif })` :
    - mise à jour **conditionnelle** `updateMany({ where: { id, statut: "EN_ATTENTE" } })` ;
    - `count = 0` → `ExtraitIntrouvableError` ou `ExtraitDejaTraiteError`, selon que l'extrait existe ;
    - journal `PUBLICATION_IMPORT` / `REFUS_IMPORT` ;
  - `validerMotifRefus` : obligatoire, 500 caractères au plus, partagée avec le client.
- [ ] `GET /api/admin/imports` (file + compteur) et `POST /api/admin/imports/:id` `{ decision: "PUBLIER" | "REFUSER", motif? }` :
  - `exigerRole("MODERATEUR")` ;
  - réponses `200` / `400` (motif) / `401` / `403` / `404` / `409` (déjà traité), en `no-store`.
- [ ] Page `/admin/imports` (serveur, garde) + `ImportsValidationDashboard` (client) :
  - cartes avec `VideoPlayer` ;
  - *Publier* ;
  - *Refuser* qui ouvre un `Dialog` avec un motif et un compteur de caractères ;
  - retrait optimiste de la carte, messages 409 / 403.

**Points d'attention :** la concurrence entre deux modérateurs est gérée par la condition sur le statut, sans verrou.

**DoD :**
- tests lib (publication, refus, motif vide ou trop long, déjà traité, introuvable) ;
- tests de route (401 / 403 / 409) ;
- tests composant (dialogue de refus).

**Estimation :** 1 j.

## ST 13.3 — Page Mon espace (US 13.5, 13.6, 13.7)

**Tâches**

- [ ] `src/lib/monEspace.ts` : `chargerMonEspace(deps, utilisateurId)`, qui renvoie :
  - `profil` ;
  - `imports` (tous, `createdAt desc`, avec `statut` et `motifRefus`) ;
  - `derniersDoublages` (3) ;
  - `derniersFavoris` (3, avec le statut de l'extrait) ;
  - `administration` : `null` pour un membre ; `{ importsEnAttente, peutGererExtraits }` sinon.
- [ ] `libelleStatutImport(statut)` : en attente, publié, refusé, retiré (les trois statuts de retrait donnent « Retiré »).
- [ ] `src/app/mon-espace/page.tsx` :
  - composant serveur `force-dynamic` ;
  - session lue côté serveur, redirection vers la connexion si absente ;
  - blocs `Card` du design system ;
  - états vides avec liens (`/import`, `/bibliotheque`) ;
  - lien vers `/extraits/:id` uniquement pour un extrait `VALIDE`.
- [ ] Le motif de refus n'est servi qu'à l'importeur, car la requête est filtrée par `importeParId = session`.

**DoD :**
- tests lib (ordre, limites de 3, bloc admin selon le rôle, motif) ;
- test de rendu de la page avec données injectées ;
- l'E2E de connexion arrive sur Mon espace.

**Estimation :** 1 j.

## ST 13.4 — Catalogue admin : liste, ajout EMBED, retrait / restauration (US 13.8, 13.10, 13.11)

**Tâches**

- [ ] `src/lib/embedUrl.ts` : `parseEmbedUrl(url)`, qui renvoie `{ plateforme, urlIntegration }` ou une erreur.
  - YouTube : `youtube.com/watch?v=ID`, `youtu.be/ID`, `youtube.com/embed/ID`, avec un ID conforme à `^[A-Za-z0-9_-]{11}$` → `https://www.youtube.com/embed/ID`.
  - Vimeo : `vimeo.com/<chiffres>` → `https://player.vimeo.com/video/<chiffres>`.
  - Tout le reste est refusé (liste blanche). L'URL d'intégration est **reconstruite**, jamais recopiée.
- [ ] `catalogueAdmin.ts` :
  - `listerExtraitsAdmin({ statut?, q? })` : recherche insensible à la casse, 100 résultats au plus, tri `createdAt desc` ;
  - `ajouterExtraitEmbed` : `VALIDE`, `EMBED`, journal `PUBLICATION_ADMIN` ;
  - `retirerExtraitAdmin` (`VALIDE` ou `EN_ATTENTE` → `RETRAIT_ADMIN`) et `restaurerExtraitAdmin` (`RETRAIT_ADMIN` → `VALIDE` uniquement ; sinon `TransitionInterditeError`, 409), journalisés.
- [ ] API (`exigerRole("ADMIN")`) :
  - `GET /api/admin/extraits` et `POST /api/admin/extraits` (ajout EMBED, `fieldErrors`) ;
  - `PATCH /api/admin/extraits/:id` `{ action: "RETIRER" | "RESTAURER" }`.
- [ ] Page `/admin/extraits` + `CatalogueAdminDashboard` :
  - filtre de statut, recherche ;
  - tableau avec badge de statut et de source ;
  - actions Retirer / Restaurer, Restaurer proposé seulement pour `RETRAIT_ADMIN` ;
  - formulaire « Ajouter un lien YouTube / Vimeo » ;
  - lien « Saisir le script » vers `/admin/scripts/:id`.

**DoD :**
- tests `parseEmbedUrl` (formats valides, domaines piégés `youtube.com.evil.io`, ID invalide) ;
- tests lib et routes (403 pour un modérateur) ;
- tests composant.

**Estimation :** 1,25 j.

## ST 13.5 — Import d'un admin publié directement (US 13.9)

**Tâches**

- [ ] `importLibraryWriter.ts` : au moment de créer l'extrait (dans le worker), relire le rôle de `importeParId`.
  - `ADMIN` actif → `statut = VALIDE` + journal `PUBLICATION_ADMIN` ;
  - sinon `EN_ATTENTE` (comportement inchangé).
  - La décision se prend **côté serveur à partir de la base**, jamais à partir du client.
- [ ] Logique pure `statutInitialImport(role, statutCompte)` testée.
- [ ] Limite de 5 minutes et certification : inchangées, parce qu'elles sont contrôlées en amont.

**DoD :**
- tests (`ADMIN` → `VALIDE`, `MODERATEUR` / `UTILISATEUR` → `EN_ATTENTE`, admin suspendu → `EN_ATTENTE`) ;
- test du writer avec Prisma faux.

**Estimation :** 0,25 j.

## ST 13.6 — Suppression définitive (US 13.12)

**Tâches**

- [ ] `catalogueAdmin.supprimerExtraitDefinitivement(deps, { extraitId, adminId, confirmationTitre })` :
  1. `confirmationTitre.trim() === extrait.titre`, sinon `ConfirmationInvalideError` (400) ;
  2. collecte des références de fichiers :
     - la vidéo de l'extrait si `UPLOAD` (`/api/media/play/<ref>` → `<ref>`) ;
     - le fichier de chaque doublage (`/api/media/download/<ref>?…` → `<ref>`) ;
  3. **transaction** : suppression des `Doublage` puis des `Favori` de l'extrait, puis de l'`Extrait` (le script part en cascade), et journal `SUPPRESSION_DEFINITIVE` (commentaire `« <titre> » (<id>) — N doublage(s)`) ;
  4. après le commit, suppression best-effort des fichiers. Chaque échec est journalisé dans les logs serveur et compté dans la réponse (`fichiersNonSupprimes`), sans faire échouer l'opération.
- [ ] `refDepuisUrlMedia(url)` : extraction sûre de la référence, en refusant `..`, les URL externes et les EMBED.
- [ ] `DELETE /api/admin/extraits/:id` avec le corps `{ confirmationTitre }`.
- [ ] UI :
  - `Dialog` « Supprimer définitivement » ;
  - champ de ressaisie du titre ;
  - bouton inactif tant que la saisie ne correspond pas ;
  - avertissement « irréversible ».
- [ ] Signalements et demandes de retrait conservés (aucune clé étrangère, donc rien à faire).

**Points d'attention :**
- l'opération est irréversible ;
- elle est réservée à `ADMIN` ;
- la vérification du titre se fait côté serveur.

**DoD :**
- tests (mauvaise confirmation ; suppression complète ; échec du nettoyage des fichiers non bloquant ; extraction des références) ;
- test de route.

**Estimation :** 0,75 j.

## ST 13.7 — Documentation, procédures, E2E

- [ ] README : section « Epic 13 » (procédures de test manuel, commandes admin).
- [ ] `PROJET.md`, `docs/epic-13/06-documentation.md`.
- [ ] E2E Playwright : connexion → `/mon-espace` (profil visible).

**Estimation :** 0,5 j.

---

## Plan de développement

**Ordre :** 13.0 → 13.1 → 13.2 → 13.3 → 13.4 → 13.5 → 13.6 → 13.7.

**Total :** environ 5,75 j.

**Livraison :**
- branche `epic-13`, un commit par story ;
- PR vers `main`, avec une CI verte exigée.

**Limite d'environnement :**
- le client Prisma ne peut pas être généré dans l'environnement de Claude ;
- la migration et la vérification de types complète seront donc validées par la CI de la PR, en plus des tests unitaires exécutés localement.
