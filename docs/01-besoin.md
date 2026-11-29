# 01 — Besoin de finition de Voxtrait

_Reprise du projet le 2026-11-29 à partir du dépôt `Prim-Spowa/Voxtrait` (commit `e41a2ab`)._

## Contexte

Voxtrait est un site de doublage amateur : bibliothèque d'extraits vidéo, enregistrement vocal synchronisé sur le script, export et partage, comptes, import, favoris, modération et notice-and-takedown. Les stories ST 1.1 à 11.4 sont livrées. Le cahier des charges, les user stories et les stories techniques existent déjà (`Claude output/`, non versionné) : le pipeline n'est **pas** relancé de zéro.

## Objectif

Terminer le projet :
1. solder la dette technique qui empêche une mise en ligne sereine ;
2. développer les stories techniques restantes (non démarrées) du backlog existant.

## Périmètre retenu (priorité décroissante)

| # | Chantier | Priorité | Origine |
|---|---|---|---|
| F1 | Exiger le rôle `MODERATEUR` sur `/admin/scripts/:id` et `POST /api/extraits/:id/script` | Must | ST 1.3 (point bloquant) |
| F2 | Corriger les 3 fichiers de test en échec connu (FANDUB-TEST-1/2/3) et retirer `KNOWN_FAILING` → `npm test` ≡ `npm run test:ci` | Must | ST 11.3 |
| F3 | Âge minimum de **15 ans** à l'inscription (validation partagée client/serveur) | Should | ST 4.1 (point en suspens) |
| F4 | Stories techniques restantes du backlog `Claude output/stories-techniques-site-doublage.md` | À cadrer | Backlog existant |

## Hors périmètre (pour l'instant)

- Activation des 4 parcours E2E `test.fixme`.
- Commande de promotion d'un modérateur.
- Export des extraits `EMBED`.
- Déploiement en production.

## Contraintes

- Respecter les conventions du dépôt : logique métier pure dans `src/lib/` testée par Vitest, commentaires rattachés aux ST, procédure de test ajoutée au README (DoD ST 11.4).
- Livraison sur une **branche dédiée + pull request** vers `main` de `Prim-Spowa/Voxtrait`.

## Critères de succès

- `npm test` vert sans exclusion (`KNOWN_FAILING` vide).
- Un compte non modérateur reçoit `403` sur l'API de script et ne peut pas utiliser `/admin/scripts`.
- Une inscription avec un âge < 15 est refusée (`400`, `fieldErrors.age`).
- CI verte sur la PR.

## Points ouverts

- **F4 :** contenu du backlog restant, qui nécessite l'accès à `D:\Claude\Doublage\Claude output`.
- [Hypothèse] Les comptes de moins de 15 ans déjà existants ne sont pas affectés (contrôle à l'inscription seulement).
