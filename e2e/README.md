# Tests de bout en bout (Playwright) — ST 11.3

## Prérequis

```bash
docker compose up -d          # Postgres + Redis + MinIO
npm ci
npx playwright install --with-deps chromium
# Préparer la base de test (jamais la base de développement) :
export DATABASE_URL="postgresql://fandub:fandub@localhost:5432/fandub_test?schema=public"
npx prisma migrate deploy
npm run db:seed               # requis : bibliotheque.spec.ts lit le jeu de démonstration
```

Sous PowerShell : `$env:DATABASE_URL = "postgresql://…/fandub_test?schema=public"`.

L'environnement des parcours vient de `.env.test` (chargé par
`playwright.config.ts`) ; les variables du shell priment, par exemple
`DATABASE_URL` sur un autre port. La base visée doit se terminer par `_test`.
FFmpeg est requis (cf. `FFMPEG_PATH` dans `.env`).

Avant les parcours, `support/nettoyage.ts` vide les signalements et demandes de
retrait de la base de test, les comptes `@e2e.test` et les extraits `E2E …`.

## Lancer

```bash
npm run test:e2e        # headless
npm run test:e2e:ui     # mode interactif
```

Playwright démarre lui-même l'application et le worker (`scripts/lancer.mjs`)
sur le port `3100` (variable `E2E_PORT`). `E2E_SERVEUR=start` teste
l'application construite (`npm run build` au préalable).

## Périmètre des scénarios

| Fichier | Parcours |
|---|---|
| `bibliotheque.spec.ts` | Bibliothèque (filtre origine, recherche) → `/extraits/:id` → surface d'export (jeu de démonstration) |
| `auth.spec.ts` | Inscription → session connectée → déconnexion |
| `import.spec.ts` | Import → validation par un modérateur → publication |
| `espace-prive.spec.ts` | Favoris ; doublage sauvegardé, partagé et relu après expiration du job |
| `moderation.spec.ts` | Signalement anonyme → retrait en modération |
| `retrait.spec.ts` | Demande de retrait → rapport des délais |
| `clavier.spec.ts` | Indicateur de focus, focus conservé après chaque action, envoi avant hydratation |
| `petit-ecran.spec.ts` | 360 et 390 px : aucun débordement, page d'extrait, cibles tactiles |

Tous sont actifs. Les comptes modérateurs sont créés par les parcours
(`support/donnees.ts`, via la commande de changement de rôle).
