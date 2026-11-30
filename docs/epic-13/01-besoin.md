# Epic 13 — 01 · Besoin : espace personnel et administration du catalogue

_Recueilli le 2026-11-30 à partir de la demande d'Ali et de l'audit de `main` (`bba29fc`)._

## Contexte et constats

| Demande | Constat dans le code |
|---|---|
| « Mon espace est vide » | `/mon-espace` n'a **aucune page** (seules `/mon-espace/historique` et `/mon-espace/favoris` existent), alors que c'est la destination par défaut après connexion (`DEFAULT_POST_LOGIN_PATH`) → 404. |
| « Un compte admin pour approuver les vidéos importées » | Le rôle `ADMIN` existe mais ne s'obtient qu'en SQL. Surtout, **aucun parcours ne valide un import** : l'extrait importé reste `EN_ATTENTE` pour toujours, car le dashboard de modération (ST 7.2) ne traite que les signalements. |
| « L'admin ajoute / supprime des extraits sans autorisation » | Aucun outil : l'ajout passe par `/import` (→ `EN_ATTENTE`), un lien YouTube/Vimeo ne peut être ajouté que par le seed, et on ne peut retirer un extrait qu'à travers un signalement. |

## Objectif

Rendre le site administrable par son porteur, sans passer par SQL, et donner à chaque membre un tableau de bord personnel.

## Besoins validés (réponses du 2026-11-30)

| # | Besoin | Détail retenu |
|---|---|---|
| B1 | Page **Mon espace** | Profil (nom, e-mail, rôle, date d'inscription), **mes imports avec statut** (en attente / publié / refusé + motif), aperçu de l'historique et des favoris avec liens, **raccourcis d'administration** visibles uniquement pour les modérateurs et les admins. |
| B2 | **Création du compte admin** | Commande `npm run admin:promouvoir -- <email>` qui passe un compte **existant** en `ADMIN` (on s'inscrit d'abord normalement). |
| B3 | **Validation des imports** | File des extraits `EN_ATTENTE` avec aperçu vidéo ; actions *Publier* (→ `VALIDE`, visible en bibliothèque) et *Refuser* (→ `REJETE`, avec motif visible de l'importeur). Chaque décision est journalisée. |
| B4 | **Ajout direct par l'admin** | (a) un import de fichier par un admin est publié directement (`VALIDE`), sans file d'attente ; (b) un formulaire d'ajout d'un **lien YouTube/Vimeo** (extrait EMBED), publié directement. |
| B5 | **Suppression par l'admin** | Par défaut, un **retrait réversible** (masqué partout, journalisé, restaurable ; fichiers et doublages conservés). En option, une **suppression définitive** derrière une confirmation explicite (extrait, fichiers vidéo, script, doublages associés). |

## Hypothèses (à valider)

- [Hypothèse] **H1 :** les **modérateurs** peuvent aussi valider ou refuser les imports (B3), comme ils traitent déjà les signalements. L'ajout direct (B4) et la suppression (B5) sont réservés aux **admins**.
- [Hypothèse] **H2 :** le motif est **obligatoire** pour refuser un import.
- [Hypothèse] **H3 :** un extrait refusé reste visible de son importeur dans Mon espace (avec le motif), mais pas dans la bibliothèque.
- [Hypothèse] **H4 :** la limite de 5 minutes et la certification des droits s'appliquent aussi aux imports d'un admin. La certification n'est pas demandée pour un lien EMBED, qui ne charge aucun fichier.
- [Hypothèse] **H5 :** la promotion est tracée dans le journal de modération et peut être annulée par une commande `admin:retrograder`.

## Hors périmètre

- Une interface web de gestion des rôles (la promotion se fait en ligne de commande).
- L'édition des métadonnées d'un extrait existant (titre, origine, type).
- La notification par e-mail de l'importeur.

## Critères de succès

1. Après connexion, `/mon-espace` affiche le tableau de bord, sans 404.
2. `npm run admin:promouvoir -- ali@…` permet d'accéder aux outils d'administration.
3. Une vidéo importée par un membre apparaît dans la file, puis en bibliothèque une fois publiée.
4. Un admin publie un fichier ou un lien YouTube sans validation, puis retire, restaure ou supprime définitivement l'extrait.
5. La CI est verte.
