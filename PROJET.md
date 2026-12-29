# PROJET — Voxtrait

**Lot en cours :** finition — [plan de finition](docs/plan-finition.md)
**État (2026-12-29) :** ⚠️ essai final **validé sous réserve** (vrai micro et vrai téléphone non essayés). Travail commité, [pull request 67](https://github.com/Prim-Spowa/Voxtrait/pull/67) ouverte, non fusionnée. Aucune anomalie bloquante ni majeure ; une mineure ouverte (badge coupé à 360 px).
**Branche :** `doublages-durables` (depuis `main` @ `6b77016`, code évalué `0466fbb`)

**Tests (dernière exécution, en local, 2026-12-29) :** 1230 sur 1230 (133 fichiers), 24 parcours E2E sur 24, `tsc` 0 erreur, lint 0 erreur et 2 avertissements, build réussi.
**CI en ligne :** verte sur `e7b6b09` ; pour le dernier commit, voir la pull request 67.

## Historique des lots

| Lot | Contenu | État |
|---|---|---|
| Epics 1 → 11 | ST 1.1 → 11.4 (backlog `Claude output/`) | ✅ Livré (PR #1 → #37) |
| Epic 12 | Finition : outil de script réservé aux modérateurs, tests verts, âge minimum 15 ans, CI MinIO (Chainguard) — docs `docs/01` → `06` | ✅ Livré (PR #38) |
| Retrait des mocks | Postgres, Redis, FFmpeg et le worker sont toujours requis ; export refusé (422) pour les extraits EMBED | ✅ Livré (PR #39) |
| Epic 13 | Mon espace, compte admin, validation des imports, ajout / retrait / suppression d'extraits — docs `docs/epic-13/` | ✅ Livré (PR #40, CI verte) |
| Finition | Retrait des derniers mocks, démonstration facultative (`npm run db:seed`), corrections de recette, sécurité (en-têtes, lint, limite de connexion) | ⏳ Pull request 67, non fusionnée |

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

**Tests (CI, 2026-11-30) :** 955 verts sur 101 fichiers, y compris les intégrations Postgres, MinIO et Redis ; migration appliquée, `tsc` global OK ; E2E vert. Un test préexistant intermittent (`BibliothequeListing`, course au rendu) a été fiabilisé.

**Correctif transverse :** `Dialog` volait le focus à chaque rendu (saisie interrompue) ; corrigé et testé.

## Prochaines actions

1. Relire puis fusionner la pull request 67 (CI du dernier commit verte).
2. Essayer avec un vrai micro ([fiche I6](docs/plan-finition.md#5-fiche-dessai-i6--vrai-micro)) et sur un vrai téléphone.
3. Avant mise en ligne : régler GitHub (`main`, Dependabot, issues) et `TRUST_PROXY`.
4. Décisions attendues : D2, D3, D5, D7, copie privée d'un doublage retiré, vidéos de démonstration ([détail](docs/plan-finition.md#4-décisions) ; D4 suit D3).
