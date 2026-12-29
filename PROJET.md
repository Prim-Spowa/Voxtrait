# PROJET — Voxtrait

**Lot en cours :** finition — [plan de finition](docs/plan-finition.md)
**État (2026-12-29) :** ⚠️ contre-recette **validée sous réserve** (vrai micro non essayé, CI en ligne à vérifier). Corrections codées mais non commitées ; anomalie majeure N1 ouverte (demande de retrait saisie avec une URL)
**Branche :** `doublages-durables` (depuis `main` @ `6b77016`, dernier commit `a5e3965`), avec les corrections de finition non commitées

**Tests (dernière exécution, en local, 2026-12-29) :** 1190 sur 1190 (128 fichiers), 22 parcours E2E sur 22 en développement et sur l'application construite, `tsc` 0 erreur, lint 0 erreur et 2 avertissements, build réussi.
**CI en ligne : à vérifier.** Elle n'a pas tourné sur ce travail.

## Historique des lots

| Lot | Contenu | État |
|---|---|---|
| Epics 1 → 11 | ST 1.1 → 11.4 (backlog `Claude output/`) | ✅ Livré (PR #1 → #37) |
| Epic 12 | Finition : outil de script réservé aux modérateurs, tests verts, âge minimum 15 ans, CI MinIO (Chainguard) — docs `docs/01` → `06` | ✅ Livré (PR #38) |
| Retrait des mocks | Postgres, Redis, FFmpeg et le worker sont toujours requis ; export refusé (422) pour les extraits EMBED | ✅ Livré (PR #39) |
| Epic 13 | Mon espace, compte admin, validation des imports, ajout / retrait / suppression d'extraits — docs `docs/epic-13/` | ✅ Livré (PR #40, CI verte) |
| Finition | Retrait des derniers mocks, démonstration facultative (`npm run db:seed`), corrections de recette, sécurité (en-têtes, lint) | ⏳ Non commité, contre-recette validée sous réserve |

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

1. Corriger N1 (recommandé avant publication).
2. Commiter, pousser, ouvrir la PR vers `main` et vérifier la CI (décision D1 retenue).
3. Faire l'essai avec un vrai micro : [fiche I6](docs/plan-finition.md#5-fiche-dessai-i6--vrai-micro).
4. Avant mise en ligne : régler GitHub (`main`, Dependabot, issues), la limite de connexion, `TRUST_PROXY`, et trancher la copie privée d'un doublage retiré.
5. Décisions attendues : D2, D3, D4, D5, D7 ([détail](docs/plan-finition.md#4-décisions)).
