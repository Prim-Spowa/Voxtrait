# PROJET — Voxtrait

**Lot en cours :** Epic 13 — espace personnel et administration du catalogue
**Étape en cours :** 4 — stack et stories techniques ST 13.0 → 13.7 (✋ en attente de validation avant code) — besoin, cahier des charges et user stories validés le 2026-11-30
**Branche :** `epic-13` (depuis `main` @ `bba29fc`)

## Historique des lots

| Lot | Contenu | État |
|---|---|---|
| Epics 1 → 11 | ST 1.1 → 11.4 (backlog `Claude output/`) | ✅ Livré (PR #1 → #37) |
| Epic 12 | Finition : outil de script réservé aux modérateurs, tests verts, âge minimum 15 ans, CI MinIO (Chainguard) — docs `docs/01` → `06` | ✅ Livré (PR #38) |
| Retrait des mocks | Postgres, Redis, FFmpeg et le worker sont toujours requis ; export refusé (422) pour les extraits EMBED | ✅ Livré (PR #39) |
| Epic 13 | Mon espace, compte admin, validation des imports, ajout / retrait / suppression d'extraits — docs `docs/epic-13/` | 🚧 En cours |

## Epic 13 — décisions validées (2026-11-30)

- Mon espace : profil, mes imports + statut, aperçu de l'historique et des favoris, raccourcis admin.
- Compte admin : commande `npm run admin:promouvoir -- <email>` sur un compte existant.
- Ajout direct par l'admin : fichier (publié sans validation) + lien YouTube/Vimeo.
- Suppression : retrait réversible par défaut + suppression définitive optionnelle avec confirmation.

## Hypothèses en attente de validation

H1 à H5 : voir `docs/epic-13/01-besoin.md`.

## Prochaines actions

- ✋ Validation du besoin et des hypothèses H1 à H5.
- Rédiger le cahier des charges (`docs/epic-13/02-cahier-des-charges.md`).
