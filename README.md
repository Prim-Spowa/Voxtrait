<p align="center">
  <img src="assets/logo.svg" alt="Logo Voxtrait" width="96" height="96">
</p>

# Voxtrait

Site web permettant de parcourir une bibliothèque d'extraits vidéo (films, séries, dessins animés FR/US/JP) et de les redoubler pour le plaisir, dans un cadre créatif et non commercial.

Lot de finition (Epic 12, ST 12.1 → 12.5) : [`docs/`](./docs/) · Epic 13 (espace personnel et administration du catalogue) : [`docs/epic-13/`](./docs/epic-13/) (besoin, cahier des charges, stories, documentation) et [`PROJET.md`](./PROJET.md).

Voir [`docs/02-cahier-des-charges.md`](./docs/02-cahier-des-charges.md), [`docs/03-user-stories.md`](./docs/03-user-stories.md) et [`docs/04-stories-techniques.md`](./docs/04-stories-techniques.md) pour le détail produit et technique du lot Epic 12, et [`docs/plan-finition.md`](./docs/plan-finition.md) pour ce qui reste à faire.

## Stack

- [Next.js 15](https://nextjs.org/) (App Router) + React 18 + TypeScript
- [Prisma](https://www.prisma.io/) + PostgreSQL (recherche texte via extension `pg_trgm`)
- [Vitest](https://vitest.dev/) + Testing Library pour les tests unitaires et de composants

## Prérequis

- Node.js 24 (version de la CI)
- Docker (Docker Compose v2) — fournit PostgreSQL, Redis et MinIO en local via `docker compose up -d`. Développeur sans Docker : voir « Sans Docker » ci-dessous.
- FFmpeg (fournit aussi `ffprobe`) installé et accessible sur le `PATH` (ST 9.3, traitement vidéo réel) — sinon `FFMPEG_PATH`/`FFPROBE_PATH` dans `.env`. **Prérequis binaire hors Docker** : l'application (`npm run dev`) et le worker (`npm run worker`) tournent sur la machine hôte, pas dans un conteneur. Installation : `apt-get install ffmpeg` (Debian/Ubuntu), `brew install ffmpeg` (macOS), [ffmpeg.org/download.html](https://ffmpeg.org/download.html) (Windows)

## Installation

Depuis un `checkout` vierge :

```bash
docker compose up -d          # PostgreSQL + Redis + MinIO (+ bucket fandub-dev)
npm ci
cp .env.example .env          # valeurs par défaut alignées sur docker-compose.yml
npm run dev:setup             # migrations + contrôle des services (bibliothèque vide)
npm run dev                   # http://localhost:3000
npm run worker                # (autre terminal) requis : traite les imports et les doublages
```

`npm run dev:setup` (ST 11.3) applique les migrations et affiche l'état des services (PostgreSQL à l'adresse de `DATABASE_URL`, Redis, MinIO) et des binaires FFmpeg/ffprobe. `npm run dev:tout` lance l'application et le worker ensemble.

Une installation neuve a une **bibliothèque vide** : importez une vidéo (`/import`) et publiez-la, ou ajoutez un lien YouTube / Vimeo (`/admin/extraits`). Voir « Rôles » plus bas. Pour le développement et les tests seulement, `npm run db:seed` charge un jeu de démonstration.

### Démontage

```bash
npm run dev:reset             # prisma migrate reset (sans démonstration) + docker compose down -v
```

`docker compose down` arrête les services en conservant les volumes ; `-v` supprime aussi les données (Postgres, MinIO).

### Sans Docker

Fournir une instance PostgreSQL et Redis par vos propres moyens, puis surcharger dans `.env` : `DATABASE_URL` et `REDIS_URL` (cf. `.env.example`). Le reste de la procédure (`npm ci`, `npm run dev:setup`, `npm run dev`) est identique.

### Services requis et jeu de démonstration

L'application tourne toujours comme en production : Postgres, Redis, FFmpeg et le worker (`npm run worker`) sont nécessaires, y compris en développement. Il n'existe aucun mode simulé ; les doublures sont réservées aux tests unitaires (`src/lib/__tests__/fakes/`).

`npm run db:seed` (ST 9.1) injecte un jeu de données de **démonstration** — extraits fictifs et lignes de script — dans la base de `DATABASE_URL`. C'est le seul script npm qui le charge. Il est idempotent et ne supprime rien : une base remplie par une version précédente du script garde ses anciens extraits à côté des nouveaux.

> ⚠️ Prisma peut lancer ce script de lui-même : `npx prisma migrate reset` et `npx prisma migrate dev` tapés à la main doivent recevoir `--skip-seed` (les scripts npm le font).

Le script refuse de s'exécuter avec `NODE_ENV=production` (`assertSeedAllowed`, [`src/lib/seedGuard.ts`](./src/lib/seedGuard.ts)), sauf `ALLOW_PRODUCTION_SEED=true` pour un environnement de démonstration (ST 10.5). Aucun pipeline de déploiement n'existe à ce jour dans ce dépôt.

> **Images MinIO (2026-11-29)** : MinIO a retiré `minio/minio` et `minio/mc` de Docker Hub et quay.io refuse les téléchargements anonymes. `docker-compose.yml` et la CI utilisent désormais `cgr.dev/chainguard/minio` et `cgr.dev/chainguard/minio-client` (tag `latest`, seul tag gratuit). Les éditions communautaires récentes de MinIO ont retiré la plupart des fonctions de la console web ; l'API S3 (port 9000), seule utilisée par l'application, est inchangée.

Le service `minio` de `docker-compose.yml` démarre un MinIO local (`http://localhost:9000`, console `http://localhost:9001`, `minioadmin` / `minioadmin`, bucket `fandub-dev`). **Le stockage S3 n'est pas encore branché** : l'application écrit ses fichiers sur le disque local (`MEDIA_STORAGE_DIR`, défaut `.data/media`) ; MinIO ne sert qu'aux tests d'intégration du stockage objet.

## Variables d'environnement

La liste commentée est dans [`.env.example`](./.env.example). Les variables d'environnement déjà définies dans le shell priment sur `.env`.

| Variable | Rôle | Défaut |
|---|---|---|
| `DATABASE_URL` | Connexion PostgreSQL | obligatoire |
| `REDIS_URL` | File de traitement, sessions, limites de requêtes ; lue aussi par `npm run dev:setup` | `redis://127.0.0.1:6379` hors production, obligatoire en production |
| `AUTH_SESSION_SECRET` | Signature des sessions (≥ 32 caractères en production) | secret de développement hors production |
| `MEDIA_URL_SECRET` | Signature des URL d'envoi et de téléchargement (≥ 32 caractères en production) | secret de développement hors production |
| `MEDIA_STORAGE_DIR` | Dossier des fichiers vidéo et audio | `.data/media` |
| `TRUST_PROXY` | `true` seulement derrière un proxy de confiance qui complète `x-forwarded-for` | désactivé : tous les visiteurs partagent les mêmes limites de requêtes |
| `LOGIN_ECHECS_PAR_IP` | Échecs de connexion par adresse IP en 15 minutes, tous comptes confondus (en plus de la limite de 10 par compte et par adresse) ; une réussite ne les efface pas | `50` |
| `DOUBLAGE_LIMITE_ANONYME` | Générations de doublage par 10 minutes pour les visiteurs | `10` |
| `DOUBLAGE_LIMITE_COMPTE` | Générations de doublage par 10 minutes et par compte connecté | `30` |
| `NEXT_PUBLIC_SITE_URL` | Origine publique pour les liens de partage | origine de la requête |
| `FFMPEG_PATH`, `FFPROBE_PATH` | Chemins des binaires hors `PATH` | `ffmpeg`, `ffprobe` |

`TRUST_PROXY` est indispensable avant une mise en ligne derrière un proxy : sans lui, la limite d'inscription (5 par 10 minutes), par exemple, est commune à tous les visiteurs.

## Comportements à connaître

- **Enregistrement** : *Démarrer l'enregistrement* lance aussi la vidéo pour un extrait importé. Si le navigateur refuse la lecture automatique, la vidéo reste à lancer à la main.
- **Extraits YouTube / Vimeo** : on peut enregistrer sa voix et l'écouter seule, mais ni exporter le doublage ni le réécouter synchronisé avec la vidéo. La page le dit avant l'enregistrement.
- **Contenu retiré** : pour un visiteur, la vidéo, le partage, les fichiers et l'API de la fiche répondent 404 ; la page de l'extrait affiche « Extrait introuvable ». Les modérateurs gardent l'accès au média. L'auteur peut encore télécharger sa copie privée sauvegardée (choix à trancher).
- **Suspension** : *Suspendre le compte* vise l'auteur du contenu signalé, jamais la personne qui signale. Son accès est coupé dès la requête suivante. Ses contenus déjà publics le restent : les retirer est une action distincte.
- **Services coupés** : si la base ou Redis ne répond pas, les écrans essayés (export, connexion, `/mon-espace`, page de partage, extrait) affichent un message avec une nouvelle tentative possible.
- **En-têtes de sécurité** (`next.config.js`) : toute nouvelle origine externe (lecteur, image, police, API) doit être ajoutée à la politique CSP, sinon le navigateur la bloque. La vidéo des extraits de démonstration est bloquée en application construite (`npm run build`), elle ne se lit qu'en développement.

Réserves avant mise en ligne : voir le [plan de finition](./docs/plan-finition.md).

## Lint

```bash
npm run lint      # eslint . (règles : eslint.config.mjs)
```

La CI exécute cette commande (`.github/workflows/ci.yml`), et `npm run build` contrôle aussi le lint : une erreur fait échouer la construction. Au 2026-12-29 en local : 0 erreur, 2 avertissements (`<img>`).

## Tests

```bash
npm test          # suite complète (Vitest)
npm run test:ci   # même suite, alias utilisé par la CI
npm run test:e2e  # parcours de bout en bout (Playwright) — voir e2e/README.md
```

Les tests chargent `.env.test` (versionné, base `fandub_test`, secrets de test), source unique partagée local / CI. La base de test et les services doivent être disponibles : `docker compose up -d`, puis migrer la base de `DATABASE_URL` de `.env.test` (`npx prisma migrate deploy` avec cette variable dans le shell). Vitest n'a pas besoin du jeu de démonstration ; les E2E, si.

`npm test` et `npm run test:ci` exécutent exactement la même suite : plus aucun fichier n'est exclu depuis ST 12.4 (anciens FANDUB-TEST-1/2/3, corrigés par ST 12.1 à 12.3).

Les E2E Playwright couvrent la bibliothèque, l'inscription, l'import et sa validation, les favoris et l'historique, la modération, la demande de retrait, le clavier et les petits écrans — voir [`e2e/README.md`](./e2e/README.md). Ils demandent le jeu de démonstration (`npm run db:seed`) et utilisent le port 3100 (`E2E_PORT`). `E2E_SERVEUR=start` les lance sur l'application construite (`npm run build` au préalable).

## Tester les fonctionnalités

Mode d'emploi permettant à un nouveau contributeur de **valider manuellement** chaque fonctionnalité livrée (ST 1.1 → 11.3). Chaque procédure indique : *objectif · point de départ · étapes · résultat attendu · test automatisé correspondant*. Les notes de dev citées dans ce README (« cf. notes de dev ») ne sont pas dans le dépôt.

> Cette section fait partie de la Definition of Done : toute nouvelle story doit y ajouter (ou y mettre à jour) sa procédure de test (ST 11.4).

### Prérequis de test

```bash
docker compose up -d                       # Postgres + Redis + MinIO (+ bucket)
npm ci
cp .env.example .env
npm run dev:setup                          # migrations + contrôle des services
npm run db:seed                            # jeu de démonstration utilisé ci-dessous
npm run dev                                # http://localhost:3000
npm run worker                             # autre terminal — requis
```

- **Jeu de démonstration** (`npm run db:seed`, ST 9.1) : 24 extraits `VALIDE`, 3 `EN_ATTENTE`, 2 `REJETE`. Repères utiles : `demo-001` (« L'Odyssée Stellaire — Pilote », origine FR, source **EMBED**, **seul extrait doté d'un script**), `demo-002` (« Réverbérations », origine US, source **UPLOAD**, sans script). Script idempotent, rejouable après `npm run dev:reset`.
- **Compte modérateur** : créez un compte via `/inscription`, puis `npm run admin:moderateur -- vous@example.com`.
- **Second compte standard** : créez-en un deuxième pour les parcours multi-utilisateurs (contrôle d'accès propriétaire d'un doublage, signalement du contenu d'autrui).
- **FFmpeg / ffprobe** : prérequis binaire hors Docker (cf. « Prérequis »). `npm run dev:setup` en vérifie la présence.

### Epic 1 — Bibliothèque et visionnage

| Fonctionnalité | Procédure | Test automatisé |
|---|---|---|
| **Listing + filtres + recherche (ST 1.1)** | Depuis `/bibliotheque` : (1) la grille affiche 20 extraits + pagination ; (2) filtre *Origine = Japon* → seuls les extraits JP restent ; (3) filtre *Type = Film* cumulable ; (4) recherche « Réverbérations » → 1 résultat ; (5) recherche sans correspondance → message « aucun résultat », aucun extrait `EN_ATTENTE`/`REJETE` visible. **Attendu** : filtres cumulatifs reflétés dans l'URL, pagination `aria-live`. | `src/lib/__tests__/extraits.test.ts`, `src/components/__tests__/BibliothequeListing.test.tsx`, `e2e/bibliotheque.spec.ts` |
| **Lecteur vidéo EMBED + UPLOAD (ST 1.2)** | Vérifier lecture/pause/seek et l'absence de contrôles natifs indésirables sur `/extraits/demo-001` (EMBED YouTube) et `/extraits/demo-002` (UPLOAD, fichier servi par `/api/media/play/*`). **Attendu** : la scène vidéo reste noire dans les deux thèmes. | `src/lib/__tests__/videoPlayer.test.ts`, `src/components/__tests__/VideoPlayer.test.tsx` |
| **Script synchronisé + cas « pas de script » (ST 1.3)** | `/extraits/demo-001` : lancer la lecture, la ligne active du prompteur suit l'horodatage (silence volontaire entre 5,4 s et 5,9 s → aucune ligne surlignée). `/extraits/demo-002` : aucun script → le prompteur affiche l'état vide sans casser la mise en page. Édition interne : `/admin/scripts/demo-002`, **compte `MODERATEUR` requis** depuis ST 12.1. | `src/lib/__tests__/script.test.ts`, `src/components/__tests__/ScriptSynchronise.test.tsx`, `src/components/ui/__tests__/Prompter.test.tsx` |

### Epic 2 — Enregistrement vocal

| Fonctionnalité | Procédure | Test automatisé |
|---|---|---|
| **Enregistrement synchronisé (ST 2.1)** | `/extraits/demo-002` (vidéo importée ; en développement) : *Activer le micro*, puis *Démarrer l'enregistrement* → la vidéo démarre en même temps, le niveau d'entrée s'anime (`LevelMeter`) ; *Arrêter l'enregistrement* met la vidéo en pause et fige une prise réécoutable. Sur `/extraits/demo-001` (YouTube), la vidéo n'est pas pilotée et un avertissement annonce l'absence d'export. **Attendu** : refus micro → message d'erreur explicite, pas de crash. | `src/lib/__tests__/voiceRecorder.test.ts`, `src/components/__tests__/VoiceRecorder.test.tsx`, `src/components/ui/__tests__/RecordBar.test.tsx` |
| **Réinitialisation (ST 2.2)** | Après une prise : *Recommencer* → confirmation, la prise est effacée, le curseur revient à 0, une nouvelle prise est possible sans recharger la page. | `src/lib/__tests__/audioBlobStore.test.ts`, `src/components/__tests__/VoiceRecorder.test.tsx` |

### Epic 3 — Export et partage

| Fonctionnalité | Procédure | Test automatisé |
|---|---|---|
| **Génération + téléchargement du doublage (ST 3.1)** | `/extraits/demo-002` (UPLOAD — l'export réel exige un flux vidéo direct) : enregistrer une prise → *Générer et télécharger le doublage*. Un job est créé (`POST /api/doublages`, `202`), `DoublageExport` fait du polling sur `GET /api/doublages/:id` jusqu'à `pret`, puis propose le téléchargement (URL signée expirante). **Worker requis** (`npm run worker`) — sinon le job reste `en_attente`. **Limite connue** : l'export d'un extrait `EMBED` (`demo-001`) est refusé (`422`). Au-delà de 10 générations (visiteur) ou 30 (compte) par 10 minutes → `429`. | `src/lib/__tests__/doublage.test.ts`, `src/lib/__tests__/doublageProcessor.test.ts`, `src/components/__tests__/DoublageExport.test.tsx`, `e2e/bibliotheque.spec.ts` (surface d'export visible) |
| **Partage réseaux sociaux + page publique (ST 3.2)** | Sur un doublage `pret` : *Partager ce doublage* → `POST /api/doublages/:id/partage` rend le doublage `lien_public` et renvoie l'URL `/doublage/:id`. Ouvrir cette URL en navigation privée : lecteur + boutons de partage + balises Open Graph/Twitter Card (vérifier le `<head>`). Un doublage non partagé → `/doublage/:id` renvoie 404. | `src/lib/__tests__/doublageShare.test.ts`, `src/components/__tests__/DoublageShareButtons.test.tsx` |

### Epic 4 — Comptes

| Fonctionnalité | Procédure | Test automatisé |
|---|---|---|
| **Inscription (ST 4.1)** | `/inscription` : e-mail, mot de passe, nom, prénom, âge (15–120). Validation partagée client/serveur (`fieldErrors`). Succès → cookie de session `httpOnly` posé, utilisateur connecté. E-mail déjà pris → `409`. Rate limiting : 5 tentatives / 10 min par IP (`429`). Âge minimum **15 ans** depuis ST 12.5. | `src/lib/__tests__/auth.test.ts`, `src/lib/__tests__/password.test.ts`, `src/components/__tests__/RegisterForm.test.tsx` |
| **Connexion / « rester connecté » / déconnexion révoquée (ST 4.2)** | `/connexion` : identifiants valides → session. Case *Rester connecté* → session longue (30 j, valeur à valider). *Déconnexion* → `POST /api/auth/logout` **révoque réellement** la session côté serveur (Redis, ST 9.4) : réutiliser le cookie capturé avant déconnexion sur `GET /api/auth/session` → `401`. | `src/lib/__tests__/session.test.ts`, `src/lib/__tests__/sessionStore.test.ts`, `src/components/__tests__/LoginForm.test.tsx`, `src/components/__tests__/LogoutButton.test.tsx`, `e2e/auth.spec.ts` |
| **Acceptation des CGU (ST 4.3)** | Connecté, visiter `/cgu` → *Accepter* → `POST /api/auth/cgu` enregistre la version courante des CGU sur le compte. Tant que non accepté, l'accès à l'import est refusé (`403` sur `POST /api/import/upload-url`). | `src/lib/__tests__/cgu.test.ts` |

### Epic 5 — Import

| Fonctionnalité | Procédure | Test automatisé |
|---|---|---|
| **Formulaire d'import (ST 9.5) + compression (ST 5.1)** | Connecté + CGU acceptées, `/import` : choisir une vidéo (MP4/MOV/WebM/MKV, ≤ 500 Mo, ≤ 5 min), renseigner titre/origine/type, cocher la certification des droits, soumettre. Flux en 3 temps : `POST /api/import/upload-url` → PUT direct vers le stockage → `POST /api/import` (sonde `ffprobe`, job de compression BullMQ, `Extrait` créé `EN_ATTENTE`). Suivi par polling `GET /api/import/:id`. **Worker requis**. | `src/lib/__tests__/import.test.ts`, `src/lib/__tests__/importClient.test.ts`, `src/components/__tests__/ImportForm.test.tsx`, `e2e/import.spec.ts` |
| **Certification des droits (ST 5.2)** | Décocher la case → `POST /api/import` répond `400` (`fieldErrors.certifieDroits`), rien n'est écrit, le fichier uploadé est nettoyé. Case cochée → horodatage + version (`CERTIFICATION_DROITS_VERSION`) enregistrés **sur l'`Extrait`**. | `src/lib/__tests__/certificationDroits.test.ts` |
| **Rejet vidéo > 5 min** | Importer une vidéo > 5 min → `POST /api/import` répond `422` et **le fichier est supprimé du stockage** immédiatement. | `src/lib/__tests__/videoProbe.test.ts`, `src/lib/__tests__/import.test.ts` |

### Epic 6 — Espace privé

| Fonctionnalité | Procédure | Test automatisé |
|---|---|---|
| **Sauvegarde privée + contrôle d'accès propriétaire (ST 6.1)** | Sur un doublage `pret` : *Sauvegarder dans mon espace* → `POST /api/doublages/:id/sauvegarder` (`201`, visibilité **privée** ; `200` si déjà sauvegardé — idempotent). Se connecter avec le **second compte** et tenter de lire ce doublage → refus (seul le propriétaire y accède). | `src/lib/__tests__/doublageSauvegarde.test.ts` |
| **Historique (ST 6.2)** | `/mon-espace/historique` (route protégée) : liste paginée des doublages sauvegardés, plus récents d'abord, avec titre/vignette de l'extrait d'origine ; par entrée : *Rejouer* (lecteur inline), *Télécharger*, *Partager*. | `src/lib/__tests__/doublage.test.ts`, `src/components/__tests__/DoublageHistoriqueListing.test.tsx` |
| **Historique → doublage (ST 11.2)** | Dans `/mon-espace/historique`, une entrée dont l'extrait est encore en ligne expose *Doubler à nouveau* → `/extraits/:id` (repart de l'extrait vierge, à distinguer de *Rejouer*). Entrée dont l'extrait a disparu ou est retiré → action masquée. | `src/components/__tests__/DoublageHistoriqueListing.test.tsx` |

### Epic 7 — Modération

| Fonctionnalité | Procédure | Test automatisé |
|---|---|---|
| **Signalement connecté et anonyme (ST 7.1)** | Sur `/extraits/:id` ou `/doublage/:id` : *Signaler* → motif → `POST /api/signalements` (`201`, statut `EN_ATTENTE`). **Fonctionne sans compte** ; connecté, l'auteur est enregistré. Rate limiting : 10 / 10 min par IP (`429`). Motif vide/trop long → `400`. | `src/lib/__tests__/signalement.test.ts`, `src/components/__tests__/SignalerButton.test.tsx`, `e2e/moderation.spec.ts` |
| **Dashboard de modération (ST 7.2)** | Compte `MODERATEUR`, `/admin/moderation` : file filtrable (statut) / triable (ancienneté ↔ récence) / regroupée par contenu. Actions : *Rejeter*, *Retirer le contenu* (`Extrait.statut`/`Doublage.statutModeration` → `RETRAIT_MODERATION`), *Suspendre le compte* (`SUSPENDU`, l'auteur du contenu et non le signaleur ; indisponible si l'auteur est inconnu). Chaque décision est journalisée → `GET /api/admin/moderation/journal`. Compte non modérateur → `403`. | `src/lib/__tests__/moderation.test.ts`, `src/lib/__tests__/authz.test.ts`, `src/components/__tests__/ModerationDashboard.test.tsx` |
| **Notice-and-takedown + rapport des délais (ST 7.3)** | Formulaire **public** `/demande-retrait` (accepte `?type=EXTRAIT\|DOUBLAGE&id=…`) : identité, e-mail, œuvre, exposé, déclaration de bonne foi obligatoire → `POST /api/demandes-retrait` (`201`). Modérateur, `/admin/demandes-retrait` : file + *rapport des délais* (moyen/médian/max, respect du délai cible 72 h), actions *Retirer le contenu* (statut dédié `RETRAIT_AYANT_DROIT` + décision journalisée) / *Rejeter la demande*. | `src/lib/__tests__/demandeRetrait.test.ts`, `src/components/__tests__/DemandeRetraitForm.test.tsx`, `src/components/__tests__/DemandesRetraitDashboard.test.tsx`, `e2e/retrait.spec.ts` |

### Epic 8 — Favoris

| Fonctionnalité | Procédure | Test automatisé |
|---|---|---|
| **Marquer un favori + badge « Contenu retiré » (ST 8.1)** | Connecté, sur une carte de `/bibliotheque` (slot `actions`) : bouton favori → `POST /api/extraits/:id/favori` (idempotent). `/mon-espace/favoris` affiche la grille ; retirer un favori fait disparaître la carte. Faire retirer l'extrait via la modération → dans `/mon-espace/favoris` la carte **reste affichée avec le badge « Contenu retiré »** (pas de disparition silencieuse — décision à confirmer, cf. dev-note ST 8.1). | `src/lib/__tests__/favori.test.ts`, `src/components/__tests__/FavoriButton.test.tsx`, `src/components/__tests__/FavorisListing.test.tsx` |
| **Favoris → doublage (ST 11.2)** | Dans `/mon-espace/favoris`, une carte dont l'extrait est `VALIDE` est cliquable vers `/extraits/:id` ; un extrait retiré (`estRetire`) ou introuvable n'a **pas** de lien (badge conservé). Le clic sur le bouton favori ne déclenche pas la navigation de la carte (`stopPropagation`). | `src/components/__tests__/FavorisListing.test.tsx` |

### Epic 9 — Infrastructure

| Fonctionnalité | Procédure | Test automatisé |
|---|---|---|
| **Bascule PostgreSQL (ST 9.1)** | Arrêter Postgres (`docker compose stop postgres`) → `/bibliotheque` affiche une erreur avec *Réessayer* (aucun repli mémoire). Le relancer → le contenu réapparaît. | `src/lib/__tests__/st9.1-postgres.integration.test.ts` |
| **Stockage objet MinIO (ST 9.2)** | Pas encore branché sur l'application : aucune procédure manuelle. Le test d'intégration exige MinIO démarré (`docker compose up -d minio`). | `src/lib/__tests__/objectStorage.test.ts`, `src/lib/__tests__/st9.2-object-storage.integration.test.ts` |
| **Traitement vidéo réel + worker (ST 9.3)** | `npm run worker` lancé : un job d'import ou de doublage progresse `en_attente` → `en_traitement` → `pret` (logs du worker : appels `ffprobe`/`ffmpeg` réels). Worker arrêté → le job reste `en_attente`. | `src/lib/__tests__/st9.3-ffmpeg-redis.integration.test.ts`, `src/lib/media/__tests__/jobQueues.test.ts` |
| **Persistance sessions + rate limiting Redis (ST 9.4)** | Dépasser un seuil (ex. 6 inscriptions en 10 min) → `429` ; redémarrer `npm run dev` **sans** vider Redis → le blocage persiste (compteurs dans Redis, plus en mémoire par process). Idem révocation de session (cf. ST 4.2). | `src/lib/__tests__/redisRateLimit.test.ts`, `src/lib/__tests__/st9.4-session-ratelimit.integration.test.ts` |

### Epic 10 — Parcours et cohérence

| Fonctionnalité | Procédure | Test automatisé |
|---|---|---|
| **Lien « Importer » dans la navigation (ST 10.1)** | Connecté → l'en-tête (`TopBar`) affiche *Importer* pointant vers `/import` ; déconnecté → absent. | `src/components/nav/__tests__/TopBar.test.tsx` |
| **Nom du compte dans l'en-tête (ST 10.2)** | Connecté → prénom/nom (ou e-mail) + avatar affichés dans `TopBar` ; déconnecté → *Connexion*. | `src/components/nav/__tests__/TopBar.test.tsx` |
| **Page publique unifiée d'un extrait (ST 10.3)** | `/extraits/demo-001` : visionnage + script synchronisé + surface d'enregistrement/export sur une seule page (2 colonnes). Atteignable depuis la bibliothèque, l'historique et les favoris. | `src/app/extraits/[id]/__tests__/ExtraitPageClient.test.tsx` |
| **Bouton d'export visible sur la page de l'extrait (ST 10.4)** | Sur `/extraits/:id`, la surface d'export (`DoublageExport`, `data-testid="doublage-export"`) est visible sans compte ; après export, *Sauvegarder* (ST 6.1) apparaît pour un compte connecté. | `e2e/bibliotheque.spec.ts` (« la page de l'extrait expose la surface d'export ») |
| **Garde-fou du seed en production (ST 10.5)** | `NODE_ENV=production npm run db:seed` → refus immédiat (`assertSeedAllowed`, [`src/lib/seedGuard.ts`](./src/lib/seedGuard.ts)) sauf `ALLOW_PRODUCTION_SEED=true`. Vérifier que les extraits de démo portent un `StatutModeration` normal (pas de traitement de faveur). | `src/lib/__tests__/seedGuard.test.ts` |

### Epic 11 — Habillage et outillage

| Fonctionnalité | Procédure | Test automatisé |
|---|---|---|
| **Design system + bascule de thème « mode scène » (ST 11.1)** | `TopBar` : l'interrupteur *Mode scène* (`Switch`) bascule `data-theme` sur `<html>` (via `useTheme`) ; le choix persiste après rechargement (localStorage). QA visuelle page par page dans les deux thèmes (tokens dans `src/styles/tokens/`) ; prompteur et scène vidéo restent noirs dans les deux. | `src/components/ui/__tests__/useTheme.test.tsx`, `src/components/ui/__tests__/Switch.test.tsx`, tests des composants `src/components/ui/__tests__/*` |
| **Environnement reproductible (ST 11.3)** | Depuis un `checkout` vierge : `docker compose up -d && npm ci && npm run dev:setup && npm run dev` → application fonctionnelle, bibliothèque vide. `npm run test:e2e` (base de test préparée, cf. `e2e/README.md`) → parcours verts. Démontage : `npm run dev:reset`. Cf. [`e2e/README.md`](./e2e/README.md). | `e2e/*.spec.ts`, `scripts/dev-setup-check.mjs` |

### Epic 12 — Finition avant mise en ligne

| Fonctionnalité | Procédure | Test automatisé |
|---|---|---|
| **Outil de script réservé aux modérateurs (ST 12.1)** | (1) Déconnecté, ouvrir `/admin/scripts/demo-002` → redirection vers `/connexion?next=/admin/scripts/demo-002`. (2) Connecté avec un compte standard → page « Accès refusé », aucun formulaire. (3) `curl -X POST localhost:3000/api/extraits/demo-002/script -H 'Content-Type: application/json' -d '{"lignes":[]}'` → `401` ; avec le cookie d'un compte standard → `403`. (4) Compte `MODERATEUR` → ajout d'une ligne + *Envoyer* → `201`, ligne visible dans le prompteur de `/extraits/demo-002`. (5) `GET /api/extraits/demo-001/script` reste accessible sans compte. | `src/app/api/extraits/[id]/script/__tests__/route.test.ts`, `src/lib/__tests__/authGuard.test.ts`, `src/app/admin/scripts/[extraitId]/__tests__/AdminScriptEditorClient.test.tsx` |
| **Lecteur EMBED fiabilisé (ST 12.2)** | Sur un extrait EMBED dont l'URL est bloquée (ex. une page refusant l'intégration) → après le délai d'attente, message « chargement … expiré » ; source EMBED valide → aucune erreur, bouton *Signaler le début de la lecture* fait avancer l'estimation de position. | `src/components/__tests__/VideoPlayer.test.tsx` |
| **Suite de tests sans exclusion (ST 12.3 / 12.4)** | `npm test` puis `npm run test:ci` → mêmes fichiers exécutés, aucun échec (hors tests d'intégration si Postgres/Redis/MinIO ne tournent pas). `vitest.config.ts` ne contient plus de liste `KNOWN_FAILING`. | `src/components/__tests__/VoiceRecorder.test.tsx`, toute la suite Vitest |
| **Âge minimum de 15 ans à l'inscription (ST 12.5)** | `/inscription` : âge `14` → message « Vous devez avoir au moins 15 ans pour créer un compte. » sous le champ, aucun appel réseau. Contournement : `curl -X POST localhost:3000/api/auth/register` avec `"age":14` → `400`, `fieldErrors.age`. Âge `15` → compte créé. Un compte existant de moins de 15 ans se connecte toujours. | `src/lib/__tests__/authClient.test.ts`, `src/lib/__tests__/auth.test.ts`, `src/components/__tests__/RegisterForm.test.tsx` |


### Epic 13 — Espace personnel et administration du catalogue

Prérequis : un compte administrateur. Inscrivez-vous sur `/inscription`, puis `npm run admin:promouvoir -- votre@email`.

| Fonctionnalité | Procédure | Test automatisé |
|---|---|---|
| **Promotion / rétrogradation (ST 13.1)** | `npm run admin:promouvoir -- ali@exemple.fr` → « Membre → Administrateur ». Relancer → « a déjà le rôle », code 0. E-mail inconnu → message d'erreur, code 1. `npm run admin:retrograder -- ali@exemple.fr` → `/admin/extraits` répond « Accès refusé » dès la requête suivante. Chaque changement apparaît dans `GET /api/admin/moderation/journal` (`CHANGEMENT_ROLE`). | `src/lib/__tests__/adminRole.test.ts`, `src/lib/__tests__/moderationAuth.test.ts` |
| **Validation des imports (ST 13.2)** | Avec un compte membre, importer une vidéo (`/import`, worker lancé) → elle n'apparaît pas en bibliothèque. Avec un compte modérateur ou admin, `/admin/imports` : la vidéo est listée (lecteur, importeur, certification). *Publier* → visible dans `/bibliotheque`. Sur un autre import, *Refuser* sans motif → « Le motif est obligatoire. » ; avec motif → refusé. Membre sur `/admin/imports` → « Accès refusé ». | `src/lib/__tests__/catalogueAdmin.test.ts`, `src/app/api/admin/imports/__tests__/route.test.ts`, `src/components/admin/__tests__/ImportsValidationDashboard.test.tsx` |
| **Mon espace (ST 13.3)** | Se connecter → arrivée sur `/mon-espace` (plus de 404) ; le nom du compte dans l'en-tête y mène aussi. Blocs : profil, *Mes imports* (statut, motif du refus, lien si publié), 3 derniers doublages / favoris avec *Tout voir*. Bloc *Administration* : absent pour un membre ; *Imports à valider (n)*, *Signalements*, *Demandes de retrait* et *Toute l'administration* pour un modérateur ; + *Gérer les extraits* pour un admin. | `src/lib/__tests__/monEspace.test.ts`, `src/components/__tests__/MonEspaceVue.test.tsx`, `e2e/auth.spec.ts` |
| **Catalogue admin, lien YouTube / Vimeo (ST 13.4)** | `/admin/extraits` (admin) : tous les extraits, filtre par statut, recherche par titre. *Ajouter un lien YouTube / Vimeo* : `https://youtu.be/<id>` → publié directement, lu via le lecteur intégré ; `https://www.youtube.com.evil.io/…` → refusé sous le champ URL. Modérateur → « Accès refusé ». | `src/lib/__tests__/embedUrl.test.ts`, `src/app/api/admin/extraits/__tests__/route.test.ts`, `src/components/admin/__tests__/CatalogueAdminDashboard.test.tsx` |
| **Retrait / restauration (ST 13.4)** | *Retirer* un extrait publié → disparaît de `/bibliotheque`, `/extraits/:id` → 404, statut « Retiré par l'admin ». *Restaurer* → réapparaît avec ses doublages. Un extrait « Retiré (ayant droit) » ne propose pas *Restaurer* (API : `409`). | idem |
| **Import d'un admin publié directement (ST 13.5)** | Connecté en admin, `/import` annonce une publication directe ; à la fin du traitement, l'extrait est en bibliothèque sans passer par `/admin/imports`. Un membre reste en attente. | `src/lib/__tests__/importLibraryWriter.test.ts`, `src/components/__tests__/ImportForm.test.tsx` |
| **Suppression définitive (ST 13.6)** | `/admin/extraits`, *Supprimer* : le bouton de confirmation reste inactif tant que le titre n'est pas ressaisi exactement. Après confirmation : extrait, script, doublages (et leurs fichiers sous `MEDIA_STORAGE_DIR`) et favoris effacés ; le journal garde `« titre » (id)`. Signalements et demandes de retrait conservés. | `src/lib/__tests__/catalogueAdmin.test.ts`, `src/app/api/admin/extraits/__tests__/route.test.ts` |
| **Accueil et navigation de l'administration** | `/admin` : une tuile par section, avec le nombre de signalements, de demandes de retrait et d'imports en attente. Modérateur : ni *Extraits* ni *Comptes*. Admin : toutes les sections, plus le nombre de comptes suspendus. Le lien *Administration* de la barre du haut n'apparaît pas pour un membre. Déconnecté → connexion, puis retour à `/admin`. | `src/lib/__tests__/accueilAdmin.test.ts`, `src/components/admin/__tests__/Administration.test.tsx`, `e2e/administration.spec.ts` |
| **Gestion des comptes** | `/admin/comptes` (admin) : chercher « prénom nom », filtrer *Suspendus*. *Suspendre* un membre connecté (motif facultatif) → sa requête suivante est refusée. *Réactiver* → il se reconnecte. Aucun bouton sur son propre compte ni sur un autre administrateur (API : `409`). Modérateur → « Accès refusé ». | `src/app/api/admin/comptes/__tests__/route.test.ts`, `src/lib/__tests__/comptesAdmin.integration.test.ts`, `src/components/admin/__tests__/ComptesDashboard.test.tsx`, `e2e/administration.spec.ts` |
| **Journal des décisions** | `/admin/journal` (modérateur ou admin) : action, auteur, cible et motif en clair, du plus récent au plus ancien. Un changement de rôle en commande est signé « Ligne de commande ». | `src/lib/__tests__/journalAdmin.test.ts`, `src/app/api/admin/moderation/__tests__/journal.test.ts`, `e2e/administration.spec.ts` |
## Scripts disponibles

| Commande | Description |
|---|---|
| `npm run dev` | Démarre le serveur de développement |
| `npm run dev:tout` / `npm run start:tout` | Application **et** worker ensemble (développement / après build) |
| `npm run build` | Build de production |
| `npm run start` | Démarre le serveur de production (après build) |
| `npm run lint` | ESLint sur tout le projet (`eslint .`), aussi exécuté par la CI |
| `npm test` | Lance la suite de tests complète (Vitest) |
| `npm run test:ci` | Alias de `npm test` utilisé par la CI — aucune exclusion depuis ST 12.4 |
| `npm run test:e2e` | Parcours de bout en bout (Playwright) — voir `e2e/README.md` |
| `npm run test:e2e:ui` | Idem en mode interactif |
| `npm run test:watch` | Lance les tests en mode watch |
| `npm run prisma:generate` | Génère le client Prisma |
| `npm run prisma:migrate` | Applique les migrations Prisma en dev |
| `npm run dev:setup` | Amène une base opérationnelle depuis un `checkout` vierge (migrations + contrôle des services, sans jeu de démonstration), ST 11.3 |
| `npm run dev:reset` | Réinitialise la base et détruit les volumes Docker (`prisma migrate reset` + `docker compose down -v`), ST 11.3 |
| `npm run db:seed` | Injecte le jeu de données de démonstration (extraits + script, ST 9.1) — `prisma db seed` |
| `npm run admin:promouvoir -- <email>` | Passe un compte **existant** au rôle `ADMIN` (ST 13.1) — journalisé, utilise `DATABASE_URL` |
| `npm run admin:moderateur -- <email>` | Passe un compte existant au rôle `MODERATEUR` |
| `npm run user:role -- <email> <ROLE>` | Attribue `UTILISATEUR`, `MODERATEUR` ou `ADMIN` |
| `npm run admin:retrograder -- <email>` | Ramène un compte au rôle membre (ST 13.1) — effet dès la requête suivante |
| `npm run worker` | Démarre le worker BullMQ (compression d'import + mixage de doublage, ST 9.3) — process séparé de `npm run dev`/`npm start`, requis pour que les jobs progressent (sinon ils restent en `en_attente`) |

## Routes

`/` redirige systématiquement vers `/bibliotheque` (aucune page d'accueil dédiée n'est prévue) — `src/app/page.tsx`.

`NEXT_PUBLIC_SITE_URL` (optionnel) : origine publique du site, utilisée pour construire les liens de partage absolus (ST 3.2). À défaut, l'origine de la requête est utilisée.

`AUTH_SESSION_SECRET` : secret de signature des jetons de session (ST 4.1). **Obligatoire en production** (≥ 32 caractères) ; hors production, un secret de développement non sûr est utilisé par défaut.

> Après un `git pull` modifiant `prisma/schema.prisma`, régénérer le client : `npx prisma generate` (les modèles `Utilisateur` — ST 4.1 —, `Doublage` — ST 6.1 —, `Signalement` — ST 7.1 —, `DecisionModeration` — ST 7.2 —, `DemandeRetrait` — ST 7.3 — et `Favori` — ST 8.1 —, ainsi que les colonnes `Utilisateur.role` / `Doublage.statutModeration` — ST 7.2 — et `DecisionModeration.demandeRetraitId` + la valeur d'enum `ActionModeration.RETRAIT_AYANT_DROIT` — ST 7.3 — en dépendent). Sous Windows, arrêter d'abord le serveur `next dev`, qui verrouille le moteur de requêtes Prisma.

> **Rôles** : un administrateur se crée sans SQL depuis ST 13.1 : `npm run admin:promouvoir -- <email>` (le compte doit exister). Un **modérateur** : `npm run admin:moderateur -- <email>`. `/admin`, `/admin/moderation`, `/admin/demandes-retrait`, `/admin/imports`, `/admin/journal` et `/admin/scripts/:extraitId` sont réservés aux rôles `MODERATEUR` / `ADMIN` ; `/admin/extraits` et `/admin/comptes` au rôle `ADMIN`. Le middleware exige une session sur tout `/admin` ; chaque page et chaque API revérifie le rôle en base. Personne ne peut suspendre son propre compte ni un compte `ADMIN` : rétrogradez-le d'abord (`npm run admin:retrograder -- <email>`).

> **Procédure notice-and-takedown (ST 7.3)** : le document de procédure de traitement des demandes de retrait des ayants droit n'est pas dans le dépôt. ⚠️ La procédure doit être écrite ou retrouvée, puis validée par un professionnel du droit **avant mise en production** (risque juridique élevé — cahier des charges §9).

### Pages

| Route | Description |
|---|---|
| `/bibliotheque` | Page publique de listing des extraits (grille + filtres origine/type + recherche) — ST 1.1 |
| `/admin` | Accueil de l'administration : accès à chaque section ouverte au rôle, avec les éléments en attente. Réservé `MODERATEUR` / `ADMIN` |
| `/admin/scripts/:extraitId` | Éditeur interne de saisie/import des lignes de script d'un extrait — ST 1.3. Réservé aux rôles `MODERATEUR` / `ADMIN` (ST 12.1) |
| `/doublage/:id` | Page publique de partage d'un doublage : lecteur + boutons de partage réseaux sociaux + balises Open Graph/Twitter Card. Servie uniquement si le doublage a été rendu public (`POST /api/doublages/:id/partage`), sinon 404. Inclut l'action « Signaler » (ST 7.1) — ST 3.2 |
| `/inscription` | Formulaire de création de compte (e-mail, mot de passe, nom, prénom, âge). À la création, l'utilisateur est connecté (cookie de session `httpOnly`) — ST 4.1 |
| `/mon-espace` | Tableau de bord du compte connecté : profil, imports et leur statut (motif si refusé), 3 derniers doublages et favoris, raccourcis d'administration selon le rôle. Destination par défaut après connexion — ST 13.3 |
| `/mon-espace/historique` | Historique des doublages sauvegardés du compte connecté : liste paginée avec, par doublage, rejouer (lecteur inline), télécharger (fichier déjà généré) et partager. Route réservée aux comptes (middleware `/mon-espace/*`) — ST 6.2 |
| `/mon-espace/favoris` | Grille des extraits marqués en favori par le compte connecté (réutilise le composant carte/listing de `/bibliotheque`) : chaque carte porte un bouton favori (déjà « rempli », le retirer fait disparaître la carte). Un extrait favori retiré depuis (modération/notice-and-takedown) reste affiché avec un badge « Contenu retiré » plutôt que disparaître silencieusement. Route réservée aux comptes (middleware `/mon-espace/*`) — ST 8.1 |
| `/admin/moderation` | Dashboard de modération : file des signalements (filtre statut, tri ancienneté/récence, regroupement par contenu) + actions (rejeter, retirer le contenu, suspendre le compte). Chaque décision est journalisée. Réservé aux rôles `MODERATEUR` / `ADMIN` (middleware `/admin/moderation/*` pour la présence de session, `exigerModerateur` pour le rôle) — ST 7.2 |
| `/admin/imports` | File des vidéos importées en attente : lecteur, importeur, certification ; *Publier* / *Refuser* (motif obligatoire). Réservé `MODERATEUR` / `ADMIN` — ST 13.2 |
| `/admin/extraits` | Gestion du catalogue : tous les extraits (filtre, recherche), ajout d'un lien YouTube / Vimeo, retrait / restauration, suppression définitive. Réservé `ADMIN` — ST 13.4 / 13.6 |
| `/admin/comptes` | Comptes : recherche (prénom, nom, e-mail), filtre par statut, suspension avec motif facultatif, réactivation. Réservé `ADMIN` |
| `/admin/journal` | Journal des décisions, paginé, en lecture seule : action, auteur, cible, motif. Réservé `MODERATEUR` / `ADMIN` |
| `/demande-retrait` | Formulaire **public** de demande de retrait réservé aux ayants droit (identité, email de contact, œuvre, exposé, déclaration de bonne foi obligatoire). Accepte `?type=EXTRAIT\|DOUBLAGE&id=…` pour pré-remplir le contenu visé — ST 7.3 |
| `/admin/demandes-retrait` | Tableau de bord des demandes de retrait (procédure notice-and-takedown) : file (filtre statut), rapport des délais de traitement, actions « retirer le contenu » (statut `RETRAIT_AYANT_DROIT` + décision journalisée dédiée) et « rejeter la demande ». Réservé aux rôles `MODERATEUR` / `ADMIN` — ST 7.3 |

### API

| Route | Description |
|---|---|
| `GET /api/extraits` | Liste paginée des extraits au statut `VALIDE` — filtres `origine` (FR\|US\|JP), `type` (FILM\|SERIE\|DESSIN_ANIME), `q` (recherche texte titre), `page`, `pageSize` (max 50) — ST 1.1 |
| `GET /api/extraits/:id/script` | Lignes de script d'un extrait, triées par `timestampDebut` (tableau vide si aucun script). Public pour un extrait publié, sinon réservé aux modérateurs (`404`) — ST 1.3 |
| `POST /api/extraits/:id/script` | Import atomique de lignes de script — corps `{ "lignes": [{ "texte", "timestampDebut", "timestampFin" }, ...] }`. Réservé aux rôles `MODERATEUR` / `ADMIN` (`401` / `403`, ST 12.1) — ST 1.3 |
| `POST /api/doublages` | Crée un job de génération du fichier de doublage (vidéo + voix). Corps `multipart/form-data` (`audio`, `extraitId`, `audioDurationSeconds`, `audioOffsetSeconds?`, `mode?`) ou JSON (`audioBase64`, …). Réponse `202` `{ job }`. Traitement FFmpeg réel + file BullMQ/Redis (ST 9.3, `npm run worker` requis). `422` pour un extrait YouTube / Vimeo, `429` au-delà de la limite (voir « Variables d'environnement ») — ST 3.1 / ST 9.3 |
| `GET /api/doublages/:id` | Statut d'un job de doublage (`en_attente` / `en_traitement` / `pret` / `echec`) + URL de téléchargement signée expirante quand `pret`. Polling depuis `DoublageExport` — ST 3.1 |
| `POST /api/doublages/:id/partage` | Rend un doublage `pret` partageable : visibilité → `lien_public`, renvoie `{ job }` avec `shareUrl` (page `/doublage/:id`). Idempotent. `409` si le job n'est pas prêt, `404` s'il est introuvable/expiré — ST 3.2 |
| `POST /api/doublages/:id/sauvegarder` | Lie le doublage généré `:id` (job `pret`) au compte connecté, **visibilité privée par défaut** (pas de re-génération : l'URL du fichier est recopiée du job). `201` `{ sauvegarde }` (ou `200` si déjà sauvegardé — idempotent) ; `401` (session absente), `404` (job introuvable/expiré), `409` (doublage pas encore prêt). Seul le propriétaire peut relire un doublage privé (`lireDoublageSauvegarde`) — ST 6.1 |
| `GET /api/doublages?utilisateur=me` | Historique paginé des doublages **sauvegardés** du compte connecté, les plus récents d'abord, chaque entrée enrichie du titre/vignette de l'extrait d'origine. Query : `utilisateur=me` (obligatoire), `page`, `pageSize` (défaut 12, max 50). `200` `{ items, pagination }` ; `400` (query invalide), `401` (session absente) — ST 6.2 |
| `POST /api/extraits/:id/favori` / `DELETE /api/extraits/:id/favori` | Ajoute/retire l'extrait `:id` des favoris du compte connecté. `POST` : `201` `{ favori }` (créé) ou `200` (déjà favori, idempotent) ; `404` si l'extrait est introuvable. `DELETE` : `200` `{ removed }`, toujours (idempotent — jamais d'erreur si le favori n'existait déjà pas, l'extrait n'est pas revérifié). `401` (session absente) sur les deux — ST 8.1 |
| `GET /api/favoris` | Liste paginée des favoris du compte connecté, les plus récents d'abord, chaque entrée enrichie du titre/vignette/statut de l'extrait favorisé (`extraitStatut` reste renseigné pour un extrait retiré par modération, afin que l'espace privé puisse afficher « contenu retiré » plutôt que perdre le favori). Query : `page`, `pageSize` (défaut 20, max 50 — pas de `utilisateur=me`, ce endpoint n'expose que le compte de la session). `200` `{ items, pagination }` ; `400` (query invalide), `401` (session absente) — ST 8.1 |
| `POST /api/auth/register` | Crée un compte — corps JSON `{ "email", "password", "nom", "prenom", "age", "accepteCgu" }` (`nom`/`prenom` non vides, `age` entier de 15 à 120). `201` `{ utilisateur }` + cookie de session `httpOnly` ; `400` (entrée invalide, `fieldErrors`), `409` (e-mail déjà utilisé), `429` (rate limiting par IP : 5 / 10 min). Mot de passe haché (scrypt). Rate limiting et révocation de session persistés dans Redis (ST 9.4) . Âge minimum 15 ans (ST 12.5) — ST 4.1 |
| `POST /api/auth/login` / `POST /api/auth/logout` / `GET /api/auth/session` | Connexion, déconnexion (révoque réellement la session côté serveur depuis ST 9.4, plutôt que de se limiter à effacer le cookie), lecture de l'état de session — ST 4.2. Connexion : `429` `TROP_DE_REQUETES` + `Retry-After` après 10 échecs en 15 min sur un même compte depuis une même IP (seule une réussite sur ce compte les efface), ou `LOGIN_ECHECS_PAR_IP` échecs d'une IP tous comptes confondus |
| `POST /api/auth/cgu` | Enregistre l'acceptation de la version courante des CGU par l'utilisateur connecté — ST 4.3 |
| `POST /api/import/upload-url` | Génère une URL d'upload signée pour l'import d'une vidéo personnelle — corps JSON `{ "filename", "contentType", "sizeBytes" }`. `200` `{ upload }` ; `400` (format/taille), `401`/`403` (session / CGU non acceptées), `429` (20 / 10 min par IP). Réservé aux comptes ayant accepté les CGU. URL signée (HMAC) vers le stockage local (ST 9.3, substitut provisoire à S3 — cf. « Upload de vidéo ») — ST 5.1 / ST 9.3 |
| `POST /api/import` | Finalise un import : valide la vidéo réellement uploadée (`ffprobe` — durée ≤ 5 min, format, taille), lance la compression FFmpeg réelle (transcodage ≤ 720p, via la file BullMQ, `npm run worker`) et crée l'entrée `Extrait` au statut `EN_ATTENTE`. Corps JSON `{ "objectRef", "titre", "origine", "type", "certifieDroits": true }` (durée sondée côté serveur ; `certifieDroits` = case de certification des droits, obligatoire — ST 5.2). `202` `{ job }` ; `400` (dont `fieldErrors.certifieDroits` si non cochée), `401`/`403`, `404` (fichier absent), `422` (vidéo non conforme — **fichier supprimé du stockage**). — ST 5.1 / 5.2 / ST 9.3 |
| `GET /api/import/:id` | Statut d'un job d'import (`en_attente` / `en_traitement` / `pret` / `echec`) + `extraitId` quand `pret`. Réservé au propriétaire du job (`404` sinon). Polling — ST 5.1 |
| `PUT /api/media/upload/*ref` · `GET /api/media/play/*ref` · `GET /api/media/download/*ref` | Stockage local des fichiers vidéo/audio traités par FFmpeg (upload, lecture permanente de la bibliothèque, téléchargement temporaire d'un doublage) — substitut provisoire au stockage S3 tant que celui-ci n'est pas branché. Upload/téléchargement protégés par un jeton HMAC (`exp`/`sig`) ; lecture sans signature, mais contrôlée : publique pour un extrait publié ; en attente ou rejeté, réservée à l'importeur et aux modérateurs ; retiré, aux modérateurs (sinon `404`). Réponses non mises en cache. — ST 9.3 |
| `POST /api/signalements` | Enregistre un signalement de contenu — corps JSON `{ "contenuType": "EXTRAIT"\|"DOUBLAGE", "contenuId", "motif" }`. **Ouvert aux visiteurs non connectés** ; si une session est présente, le compte est enregistré comme auteur. `201` `{ signalement }` (statut `EN_ATTENTE`) ; `400` (motif manquant/trop long, `field`), `429` (rate limiting par IP : 10 / 10 min). Traité via le dashboard de modération (ST 7.2). Rate limiting persisté dans Redis (ST 9.4) — ST 7.1 |
| `GET /api/admin/moderation` | File des signalements — query `statut` (défaut `EN_ATTENTE`), `tri` (`ANCIENNETE` défaut / `RECENCE`), `page`, `pageSize` (défaut 20, max 100). `200` `{ items, pagination }` (chaque entrée expose motif, auteur, nombre de signalements sur le même contenu) ; `400` (query invalide), `401` (session absente), `403` (rôle < `MODERATEUR`) — ST 7.2 |
| `GET /api/admin/imports` | File des imports `EN_ATTENTE`, plus anciens d'abord. `200 { items, total }` · `401` · `403` (rôle < `MODERATEUR`) — ST 13.2 |
| `POST /api/admin/imports/:id` | `{ decision: "PUBLIER" }` ou `{ decision: "REFUSER", motif }`. `200` · `400` (`fieldErrors.motif`) · `401` · `403` · `404` · `409` (déjà traité) — ST 13.2 |
| `GET /api/admin/extraits` | Query `statut`, `q`. `200 { items, tronque }` (100 max) · `400` · `401` · `403` (rôle < `ADMIN`) — ST 13.4 |
| `POST /api/admin/extraits` | Ajout d'un lien `{ titre, origine, type, url }` (YouTube / Vimeo, publié directement). `201 { id }` · `400 { fieldErrors }` · `401` · `403` — ST 13.4 |
| `PATCH /api/admin/extraits/:id` | `{ action: "RETIRER" \| "RESTAURER" }`. `200` · `400` · `401` · `403` · `404` · `409` (transition interdite) — ST 13.4 |
| `DELETE /api/admin/extraits/:id` | Suppression définitive, corps `{ confirmationTitre }` = titre exact. `200 { doublagesSupprimes, fichiersNonSupprimes }` · `400` · `401` · `403` · `404` — ST 13.6 |
| `POST /api/admin/moderation` | Action de modération — corps JSON `{ "action": "REJETER"\|"RETIRER_CONTENU"\|"SUSPENDRE_COMPTE", "signalementId"?, "commentaire"? }`. Pour `SUSPENDRE_COMPTE`, le serveur déduit le compte : l'auteur du contenu signalé (`409` `AUTEUR_INCONNU` sinon). Retire le contenu (`Extrait.statut` / `Doublage.statutModeration` → `RETRAIT_MODERATION`) ou suspend le compte (`statut` → `SUSPENDU`), fait transiter le signalement (`REJETE` / `RETENU`) et journalise une `DecisionModeration`. `200` `{ decision, signalement }` ; `400`, `401`, `403`, `404` (signalement / contenu / compte introuvable), `409` (signalement déjà traité, ou `code` `AUTO_SUSPENSION` / `COMPTE_ADMIN` : rien n'est modifié ni journalisé) — ST 7.2 |
| `GET /api/admin/moderation/journal` | Journal des décisions de modération, les plus récentes d'abord, paginé (`page`, `pageSize`). `200` `{ items, pagination }`, chaque entrée portant `acteur` et `cible: { type, libelle } \| null` en clair, sans e-mail ; `401` / `403` — ST 7.2 |
| `GET /api/admin/comptes` | Query `q` (100 caractères max, chaque mot doit figurer dans le prénom, le nom ou l'e-mail), `statut` (`ACTIF` / `SUSPENDU`), `page` (50 par page). `200 { items, total, page, pageSize, totalPages }` · `400` `REQUETE_INVALIDE` · `401` · `403` (rôle < `ADMIN`) |
| `PATCH /api/admin/comptes/:id` | `{ action: "SUSPENDRE" \| "REACTIVER", motif? }` (motif : 500 caractères max). Journalisé dans la même transaction. `200` compte à jour · `400` `REQUETE_INVALIDE` · `401` · `403` · `404` `COMPTE_INTROUVABLE` · `409` `AUTO_SUSPENSION` / `COMPTE_ADMIN` / `DEJA_SUSPENDU` / `DEJA_ACTIF` |
| `POST /api/demandes-retrait` | Enregistre une demande de retrait d'un ayant droit — corps JSON `{ contenuType, contenuId, oeuvre, demandeurNom, demandeurEmail, demandeurOrganisation?, motif, declarationBonneFoi: true }`. **Ouvert sans compte.** `201` `{ demande }` (statut `EN_ATTENTE`) ; `400` (`field`, dont déclaration manquante), `429` (rate limiting par IP : 5 / h). `contenuId` accepte un identifiant, ou l'adresse d'un extrait (`/extraits/<id>`) ou d'un partage (`/doublage/<id>`), complète ou relative : l'adresse est ramenée à l'identifiant et son chemin fixe le type, même si `contenuType` diffère ; toute autre adresse → `400`. Aucune adresse n'est visitée. Rate limiting persisté dans Redis (ST 9.4) ; aucun email envoyé — ST 7.3 |
| `GET /api/admin/demandes-retrait` | File des demandes de retrait — query `statut` (défaut `EN_ATTENTE`), `tri` (`ANCIENNETE` / `RECENCE`), `page`, `pageSize` (défaut 20, max 100). `200` `{ items, pagination }` ; `400` / `401` / `403` — ST 7.3 |
| `POST /api/admin/demandes-retrait` | Action modérateur — corps `{ action: "TRAITER"\|"REJETER", demandeId, commentaire? }`. `TRAITER` : contenu visé → `RETRAIT_AYANT_DROIT`, demande → `TRAITEE`, décision `RETRAIT_AYANT_DROIT` journalisée. `REJETER` : demande → `REJETEE`. `200` `{ demande, decisionId }` ; `400` / `404` / `409` (déjà traitée) / `401` / `403` — ST 7.3 |
| `GET /api/admin/demandes-retrait/rapport` | Rapport des délais de traitement (total, en attente / traitées / rejetées, délais moyen / médian / max, respect du délai cible 72 h). `200` ; `401` / `403` — ST 7.3 |

Les endpoints ci-dessus interrogent toujours Prisma/Postgres et Redis.

## Upload de vidéo

Orchestration et contrats en place (ST 5.1 « Import et compression vidéo », US 5.1). Flux en trois temps, réservé aux comptes ayant accepté les CGU (ST 4.2 + ST 4.3) :

1. `POST /api/import/upload-url` → URL d'upload signée (validation du format et de la taille **déclarés**).
2. Le client PUT le fichier vers cette URL (`/api/media/upload/*`, stockage disque local tant que S3 n'est pas branché).
3. `POST /api/import` → sonde de la vidéo réelle (`ffprobe`), **validation post-upload** (durée ≤ 5 min **stricte**, format, taille — un fichier non conforme est supprimé du stockage immédiatement), job de compression FFmpeg (transcodage MP4 H.264/AAC ≤ 720p), puis création de l'entrée `Extrait` (`source = UPLOAD`, `statut = EN_ATTENTE`). Suivi par polling sur `GET /api/import/:id`.

Limites : durée ≤ 5 min (`MAX_IMPORT_DURATION_SECONDS`), taille ≤ 500 Mo, formats MP4 / MOV / WebM / MKV (cf. `src/lib/importClient.ts`).

**Certification des droits (ST 5.2)** — l'étape 3 exige `certifieDroits: true` (case à cocher du futur formulaire d'import). Sans elle, `POST /api/import` répond `400` sans rien écrire et le fichier uploadé est nettoyé. Quand elle est cochée, l'horodatage et la version du texte certifié (`CERTIFICATION_DROITS_VERSION`, `src/lib/certificationDroits.ts`) sont enregistrés **sur l'`Extrait`** (`certificationDroitsLe` / `certificationDroitsVersion`) — preuve individuelle par import, distincte de l'acceptation des CGU (ST 4.3, unique par compte). Texte à faire valider par un juriste avant production.

Depuis ST 9.3 (« Traitement vidéo réel ») : `ffprobe`/FFmpeg sont réellement lancés (binaires du système — `FFMPEG_PATH`/`FFPROBE_PATH` si hors `PATH`) et la compression est traitée de façon asynchrone par un worker BullMQ dédié (`npm run worker`, consommant Redis) plutôt qu'inline dans la requête.

⚠️ **Périmètre restant** — la story technique dépend explicitement de ST 9.2 (« Stockage objet réel », S3/MinIO) pour le stockage des fichiers, or ses adaptateurs, présents dans `src/lib/objectStorage.ts`, ne sont pas encore appelés par l'application. Le fichier source uploadé et la vidéo compressée vivent donc dans un **stockage disque local** (`MEDIA_STORAGE_DIR`, défaut `.data/media`, cf. `src/lib/media/localMediaStore.ts`), servi par `PUT/GET /api/media/*` — un simple substitut à remplacer par le client S3 de ST 9.2 au moment du branchement (surface d'adaptation volontairement réduite à 4 fonctions, cf. commentaires de tête du fichier). Le mixage d'un extrait `Extrait.source = EMBED` (YouTube/Vimeo intégré, pas de flux vidéo direct) échoue (`status: "echec"`) : FFmpeg ne sait pas démuxer une page de lecteur embarqué — limite documentée, pas gérée explicitement (cf. `src/lib/doublageProcessor.ts`). Le branchement des vraies briques (S3, autre file de jobs) se fait en fournissant d'autres implémentations des interfaces de `src/lib/import.ts`/`src/lib/doublage.ts` (`SignedUploadUrlIssuer`, `UploadedVideoProbe`, `VideoCompressor`, `ObjectStorageCleaner`, `ExtraitLibraryWriter`, `DoublageProcessor`, `SignedUrlIssuer`), sans toucher au reste du code. Voir les notes de dev ST 5.1 et ST 9.3.

Le **formulaire d'import** est la page `/import` (ST 9.5).

## État du projet

Stories techniques implémentées à ce stade : ST 1.1 (bibliothèque), ST 1.2 (lecteur vidéo), ST 1.3 (synchronisation script), ST 2.1/2.2 (enregistrement vocal synchronisé + remise à zéro), ST 3.1 (génération + téléchargement du fichier de doublage — orchestration et contrats en place ; mixage FFmpeg réel + file BullMQ/Redis depuis ST 9.3), ST 3.2 (partage réseaux sociaux : page publique `/doublage/:id`, métadonnées Open Graph, Web Share API + liens d'intent), ST 4.1 (inscription : `/inscription` + `POST /api/auth/register`, champs e-mail/mot de passe/nom/prénom/âge, validation partagée client/serveur, hachage scrypt, cookie de session émis — hachage argon2 et seuil d'âge légal restant à trancher, rate limiting persisté depuis ST 9.4, cf. notes de dev), ST 4.2 (connexion/déconnexion + middleware — déconnexion révoquant réellement la session côté serveur depuis ST 9.4), ST 4.3 (acceptation des CGU), ST 5.1 (import et compression vidéo — endpoints, validation post-upload durée/format/taille, machine à états du job de compression, création de l'`Extrait` EN_ATTENTE ; sonde/compression FFmpeg réelles + file BullMQ/Redis depuis ST 9.3, stockage S3 restant à brancher (ST 9.2), formulaire d'import livré par ST 9.5 — cf. notes de dev), ST 5.2 (certification des droits à l'import — case obligatoire bloquant la finalisation, preuve horodatée + versionnée enregistrée par extrait), ST 6.1 (sauvegarde privée d'un doublage — modèle `Doublage`, endpoint de sauvegarde idempotent, contrôle d'accès propriétaire), ST 6.2 (historique des doublages — `/mon-espace/historique`, `GET /api/doublages?utilisateur=me` paginé), ST 7.1 (signalement de contenu — modèle `Signalement`, `POST /api/signalements` public rate-limité par IP, bouton « Signaler » sur les surfaces de lecture), ST 7.2 (dashboard de modération — rôle `RoleUtilisateur` + RBAC minimal `src/lib/authz.ts`, page `/admin/moderation` réservée aux modérateurs, file filtrable/triable, actions rejeter / retirer le contenu / suspendre le compte, journal `DecisionModeration` ; suppression de compte volontairement non implémentée, cf. notes de dev), ST 7.3 (procédure notice-and-takedown — modèle `DemandeRetrait`, formulaire public `/demande-retrait` + `POST /api/demandes-retrait` rate-limité, tableau de bord `/admin/demandes-retrait` réservé aux modérateurs, statut de retrait dédié `RETRAIT_AYANT_DROIT` distinct de `RETRAIT_MODERATION` + décision journalisée dédiée, rapport des délais de traitement ; procédure documentée à faire valider juridiquement avant mise en production, cf. notes de dev), ST 8.1 (favoris — modèle `Favori` (couple utilisateur/extrait, contrainte d'unicité), `POST`/`DELETE /api/extraits/:id/favori` (bascule idempotente), `GET /api/favoris` paginé, bouton favori sur la carte d'extrait (bibliothèque **et** `/mon-espace/favoris`, nouveau slot `actions` de `ClipCard`) ; extrait retiré depuis un favori : affiché avec un badge « Contenu retiré » plutôt que supprimé silencieusement, décision prise pour le point d'attention laissé ouvert par la story — à confirmer avec le porteur de projet, cf. notes de dev), ST 9.1 (bascule intégrale sur PostgreSQL — lecture en base pour la bibliothèque (ST 1.1/1.3), l'historique des doublages (ST 6.2), le signalement/la modération (ST 7.1/7.2) et les demandes de retrait (ST 7.3), ainsi que pour les mutations qui alimentent ces mêmes tables ; jeu de données de démonstration injecté par `prisma/seed.ts` (`npm run db:seed`) ; migration `doublages` manquante ajoutée au passage (gap préexistant signalé par ST 8.1, bloquant `prisma migrate deploy` sur une base vierge) ; pipeline CI ajouté (`.github/workflows/ci.yml`, Postgres de test) ; authentification, import et rate limiting restent hors périmètre (bascule/persistance traitées par d'autres stories de l'Epic 9) — cf. notes de dev), ST 9.3 (traitement vidéo réel — sonde `ffprobe` et compression/mixage `ffmpeg` réels pour ST 5.1/ST 3.1, file d'attente asynchrone BullMQ + Redis remplaçant l'exécution inline (`npm run worker`, process séparé de l'API), stockage local des fichiers traités (`MEDIA_STORAGE_DIR`) en substitut provisoire à ST 9.2 non fusionnée, servi par `/api/media/*` (upload signé HMAC, lecture permanente, téléchargement signé temporaire) ; export réel limité aux extraits dont la vidéo est directement accessible (pas les extraits `EMBED` YouTube/Vimeo) — cf. notes de dev), ST 9.4 (persistance des sessions et du rate limiting — store de révocation de session (`lib/sessionStore.ts`) et compteurs de rate limiting (inscription, connexion, signalement, demande de retrait, import) migrés vers Redis, remplaçant les stores en mémoire par process ; jeton de session désormais porteur d'un identifiant (`jti`) permettant une vraie invalidation à la déconnexion (`POST /api/auth/logout`), au lieu de se limiter à effacer le cookie — cf. notes de dev), ST 10.5 (clarification du jeu de données de démonstration de la bibliothèque — ajout d'un garde-fou empêchant `prisma/seed.ts` de s'exécuter avec `NODE_ENV=production` (`assertSeedAllowed`, `src/lib/seedGuard.ts`), et vérification que les extraits de démonstration portent le même statut de modération (`StatutModeration`) qu'un contenu réel — cf. notes de dev). Les travaux de finition suivants sont suivis dans [`docs/plan-finition.md`](./docs/plan-finition.md).

## Structure du projet

```
src/
  app/            # Pages et routes API (App Router)
  components/     # Composants React
  lib/            # Logique métier (testable indépendamment de Next.js)
  types/          # Types partagés
prisma/
  schema.prisma   # Modèle de données
  migrations/     # Migrations SQL
docs/             # Livrables du lot de finition (Epic 12)
e2e/              # Parcours Playwright
scripts/          # Worker BullMQ, contrôle de l'environnement
```
