# PROJET — Voxtrait

**État :** ✅ Livré le 2026-11-29 — PR [#38](https://github.com/Prim-Spowa/Voxtrait/pull/38) (`finition-epic-12` → `main`)
**CI :** ✅ verte (2026-11-29) — `test` : 92 fichiers / 854 tests, intégrations Postgres, MinIO, Redis et FFmpeg comprises ; `tsc` global OK ; `e2e` OK. MinIO remplacé par les images Chainguard (`minio/minio` retiré de Docker Hub).
**F4 (2026-11-29) :** sans objet. Le backlog `Claude output/stories-techniques-site-doublage.md` compte 32 stories (ST 1.1 → 11.4), toutes livrées et fusionnées (PR #1 → #37). Aucune story n'est « non commencée ».
**Reste ouvert :** décisions du porteur de projet listées dans la section « Ambiguïtés » du backlog, et hors-périmètre du lot (E2E `fixme`, promotion de modérateur, export EMBED, déploiement) 
- CDC validé : message d'âge accepté ; aucune échéance ; seul appelant de `POST /api/extraits/:id/script` = `AdminScriptEditorClient` (vérifié dans le code).
**Mode :** reprise d'un projet existant (pas de redémarrage du pipeline)

## Étape 0 — Synthèse de départ (audit du dépôt `Prim-Spowa/Voxtrait`, commit `e41a2ab`)

- **Objectif :** site de doublage amateur (fandub) — parcourir une bibliothèque d'extraits vidéo FR/US/JP, enregistrer sa voix synchronisée sur le script, exporter/partager le doublage. Cadre créatif, non commercial.
- **Utilisateurs :** visiteurs (doublage sans compte), membres (import, favoris, historique), modérateurs, ayants droit (notice-and-takedown).
- **Stack en place :** Next.js 14 (App Router) + TypeScript, Prisma/PostgreSQL, Redis + BullMQ (worker), FFmpeg, MinIO (S3), Vitest, Playwright, CI GitHub Actions.
- **Livré :** ST 1.1 → 11.4 (11 epics : bibliothèque, enregistrement, export/partage, comptes, import, espace privé, modération, favoris, infra, cohérence, design system/outillage).
- **Tests (mesurés le 2026-11-29) :** 820 OK / 7 KO / 2 skipped.
  - 7 échecs = les 3 fichiers `KNOWN_FAILING` (FANDUB-TEST-1/2/3), échéance du 2026-10-03 dépassée.
  - Intégration Postgres/MinIO non exécutables dans l'environnement de reprise (moteur Prisma non téléchargeable) — à vérifier en CI.
- **Restes identifiés dans le code :**
  1. 3 tests en échec connu (VideoPlayer EMBED, VoiceRecorder, AdminScriptEditorClient).
  2. 4 parcours E2E en `test.fixme` (import, espace privé, modération, retrait) faute de fixtures (compte modérateur seedé, worker).
  3. `/admin/scripts/:id` et `POST /api/extraits/:id/script` **sans contrôle d'accès** (bloquant avant mise en ligne).
  4. Aucun seuil d'âge légal à l'inscription (point en suspens ST 4.1).
  5. Aucune promotion de modérateur hors SQL manuel.
  6. Export impossible pour les extraits `EMBED` (limite connue ST 3.1).
  7. Aucun pipeline de déploiement en production.
  8. Décisions « à confirmer » : badge « Contenu retiré » des favoris (ST 8.1), durée « rester connecté » 30 j (ST 4.2).
- **Zone floue majeure :** le dossier `Claude output/` (cahier des charges, stories techniques, notes de dev) est ignoré par git et n'est pas accessible ici → impossible de savoir s'il reste des stories non démarrées au-delà de ST 11.4.

## Décisions validées (réponses du 2026-11-29)
- Périmètre : dette + stories restantes du backlog existant.
- Prioritaires : sécuriser `/admin/scripts` (F1), corriger les 3 tests KO (F2).
- Âge minimum à l'inscription : 15 ans (F3).
- Livraison : branche + pull request GitHub.

## Hypothèses
- [Hypothèse] Les comptes existants de moins de 15 ans ne sont pas affectés.

## Avancement du développement (branche `finition-epic-12`)

| Story | État | Commit |
|---|---|---|
| ST 12.1 Outil de script réservé aux modérateurs | ✅ | `a041cc7` |
| ST 12.2 Lecteur EMBED (2 bugs) + shim fake timers | ✅ | `2a4fed5` |
| ST 12.3 Tests VoiceRecorder | ✅ (aucun changement de code) | `2a4fed5` |
| ST 12.4 Fin de `KNOWN_FAILING` | ✅ | ST 12.4 |
| ST 12.5 Âge minimum 15 ans | ✅ | ST 12.5 |

**Tests (2026-11-29, après le lot) :** 840 OK / 0 KO / 2 skipped. Les fichiers `st9.1` (Prisma) et `st9.2` (MinIO) ne se chargent pas dans l'environnement de développement de Claude : moteur Prisma non téléchargeable, pas de MinIO. → à confirmer par la CI de la PR.

## Prochaines actions
- Relire et fusionner la PR #38 une fois la CI verte.
- Trancher les décisions ouvertes du backlog (section « Ambiguïtés ») ou lancer un nouveau lot.
