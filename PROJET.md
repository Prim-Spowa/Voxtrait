# PROJET — Voxtrait

**Lot en cours :** Epic 13 — espace personnel et administration du catalogue
**Étape en cours :** 7 — livraison (PR) — développement ST 13.0 → 13.7 terminé le 2026-11-30
**Branche :** `epic-13` (depuis `main` @ `bba29fc`)

## Historique des lots

| Lot | Contenu | État |
|---|---|---|
| Epics 1 → 11 | ST 1.1 → 11.4 (backlog `Claude output/`) | ✅ Livré (PR #1 → #37) |
| Epic 12 | Finition : outil de script réservé aux modérateurs, tests verts, âge minimum 15 ans, CI MinIO (Chainguard) — docs `docs/01` → `06` | ✅ Livré (PR #38) |
| Retrait des mocks | Postgres, Redis, FFmpeg et le worker sont toujours requis ; export refusé (422) pour les extraits EMBED | ✅ Livré (PR #39) |
| Epic 13 | Mon espace, compte admin, validation des imports, ajout / retrait / suppression d'extraits — docs `docs/epic-13/` | ✅ Développé, PR en cours |

## Epic 13 — décisions validées (2026-11-30)

- Mon espace : profil, mes imports + statut, aperçu de l'historique et des favoris, raccourcis admin.
- Compte admin : commande `npm run admin:promouvoir -- <email>` sur un compte existant.
- Ajout direct par l'admin : fichier (publié sans validation) + lien YouTube/Vimeo.
- Suppression : retrait réversible par défaut + suppression définitive optionnelle avec confirmation.

## Epic 13 — avancement

| Story | Contenu | État |
|---|---|---|
| ST 13.0 | Migration, `exigerRole` / `exigerAdmin`, préfixes protégés | ✅ |
| ST 13.1 | `npm run admin:promouvoir` / `admin:retrograder` | ✅ |
| ST 13.2 | `/admin/imports` : publier / refuser (motif), 409 si déjà traité | ✅ |
| ST 13.3 | `/mon-espace` + lien depuis l'en-tête | ✅ |
| ST 13.4 | `/admin/extraits` : liste, lien YouTube / Vimeo, retrait / restauration | ✅ |
| ST 13.5 | Import d'un admin publié directement | ✅ |
| ST 13.6 | Suppression définitive (titre ressaisi, transaction, nettoyage des fichiers) | ✅ |
| ST 13.7 | README, `docs/epic-13/06-documentation.md`, E2E Mon espace | ✅ |

**Tests (local, 2026-11-30) :** 935 verts. Les intégrations Postgres / MinIO / Redis et la migration sont à confirmer par la CI de la PR.

**Correctif transverse :** `Dialog` volait le focus à chaque rendu (saisie interrompue) ; corrigé et testé.

## Prochaines actions

- Fusionner la PR une fois la CI verte, puis `npx prisma migrate deploy` et `npm run admin:promouvoir -- <email>` sur l'environnement cible.
- Pistes : commande de promotion de modérateur, libellés des nouvelles actions dans le journal de modération, notification de l'importeur.
