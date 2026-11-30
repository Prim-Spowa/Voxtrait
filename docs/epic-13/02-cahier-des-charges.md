# Epic 13 — 02 · Cahier des charges : espace personnel et administration du catalogue

_Source : `docs/epic-13/01-besoin.md`, validé le 2026-11-30 avec les hypothèses H1 à H5._

## 1. Contexte et enjeux

Voxtrait est fonctionnel (Epics 1 à 12), mais il n'est pas administrable sans SQL :
- la page d'accueil d'un membre connecté (`/mon-espace`) renvoie une 404 ;
- les vidéos importées par les membres restent invisibles, faute de parcours de validation ;
- le porteur de projet ne peut ni alimenter ni nettoyer le catalogue lui-même.

**Enjeu :** que le site soit exploitable au quotidien par son porteur, et que les contributions des membres puissent être publiées.

## 2. Objectifs

| # | Objectif | Mesure |
|---|---|---|
| O1 | Donner un tableau de bord à chaque membre | `/mon-espace` répond 200 pour un compte connecté |
| O2 | Créer un administrateur sans SQL | Une commande suffit à promouvoir un compte existant |
| O3 | Publier ou refuser les imports | 100 % des imports `EN_ATTENTE` traitables depuis l'interface |
| O4 | Alimenter et nettoyer le catalogue | Un admin ajoute (fichier ou lien), retire, restaure ou supprime un extrait sans validation |

## 3. Périmètre

**Inclus :** F1 Mon espace · F2 promotion d'un admin · F3 validation des imports · F4 ajout direct par l'admin · F5 retrait, restauration et suppression définitive.

**Exclu :**
- interface web de gestion des rôles ;
- édition des métadonnées d'un extrait ;
- notifications par e-mail ;
- gestion des extraits signalés (déjà couverte par ST 7.2).

## 4. Fonctionnalités

### F1 — Page Mon espace (`/mon-espace`)

Réservée aux comptes connectés ; un visiteur est redirigé vers la connexion. Quatre blocs :

1. **Mon profil :** prénom, nom, e-mail, rôle (Membre / Modérateur / Administrateur), date d'inscription.
2. **Mes imports :** liste des extraits importés par le compte, du plus récent au plus ancien, avec :
   - le titre et la date ;
   - un statut lisible : *En attente de validation*, *Publié*, *Refusé* (avec le motif), *Retiré* ;
   - un lien vers la page publique de l'extrait quand il est publié ;
   - un état vide qui invite à importer (lien vers `/import`).
3. **Mes doublages et mes favoris :** les 3 derniers éléments de chaque liste, chacun avec un lien « Tout voir » vers `/mon-espace/historique` et `/mon-espace/favoris`.
4. **Administration :** affiché seulement pour les modérateurs et les admins.
   - Modérateur : liens *Imports à valider* (avec le nombre en attente), *Signalements*.
   - Admin : en plus, *Gérer les extraits*.

### F2 — Promotion d'un administrateur

- `npm run admin:promouvoir -- <email>` passe un compte **existant** au rôle `ADMIN`.
- `npm run admin:retrograder -- <email>` le ramène à `UTILISATEUR`.
- Le script affiche un message clair et sort avec un code non nul dans ces cas :
  - e-mail inconnu ;
  - compte suspendu ;
  - rôle déjà attribué (dans ce cas, message informatif et code 0).
- Chaque changement de rôle est enregistré dans le journal de modération (auteur : « ligne de commande »).
- Le script utilise la base configurée par `DATABASE_URL` et refuse de tourner sans elle.

### F3 — Validation des imports (`/admin/imports`)

- Accès : `MODERATEUR` et `ADMIN` (H1).
- **File :**
  - extraits `EN_ATTENTE`, du plus ancien au plus récent ;
  - pour chacun : titre, origine, type, durée, importeur, date d'import, certification des droits ;
  - lecteur vidéo pour visionner l'extrait.
- **Publier :** le statut passe à `VALIDE` et l'extrait apparaît en bibliothèque.
- **Refuser :** motif **obligatoire** (H2), 500 caractères au plus. Le statut passe à `REJETE`, et le motif est visible de l'importeur seul (H3).
- **Conflit :** une décision sur un extrait qui n'est plus `EN_ATTENTE` (déjà traité par quelqu'un d'autre) est refusée avec un message explicite (« déjà traité »).
- Chaque décision est journalisée : auteur, date, extrait, motif.

### F4 — Ajout direct par un administrateur

- **Fichier :**
  - le formulaire `/import` existant reste inchangé pour un admin ;
  - en fin de traitement, l'extrait est créé directement `VALIDE` ;
  - la limite de 5 minutes et la certification des droits s'appliquent (H4) ;
  - la publication est journalisée.
- **Lien YouTube ou Vimeo :**
  - formulaire réservé aux admins, avec les champs titre, origine (FR / US / JP), type (film / série / animé) et URL ;
  - seules les URL de vidéos YouTube (`youtube.com/watch`, `youtu.be`) et Vimeo (`vimeo.com/<id>`) sont acceptées, puis converties en URL d'intégration ;
  - l'extrait est créé `VALIDE`, de source `EMBED`, et la création est journalisée ;
  - le script se saisit ensuite dans l'outil existant `/admin/scripts/:id`.

### F5 — Gestion des extraits par l'admin (`/admin/extraits`)

- Accès : `ADMIN`.
- **Liste :**
  - tous les extraits, quel que soit leur statut, filtrables par statut ;
  - recherche par titre ;
  - lien d'ajout (F4).
- **Retirer :**
  - le statut passe à un nouveau statut dédié `RETRAIT_ADMIN`, distinct des retraits de modération et des retraits sur demande d'un ayant droit (le reporting reste séparé) ;
  - l'extrait est masqué de la bibliothèque, de la page publique et du doublage ;
  - fichiers, script et doublages sont conservés.
- **Restaurer :** possible pour un extrait au statut `RETRAIT_ADMIN`. Il redevient `VALIDE`.
- **Supprimer définitivement :**
  - confirmation explicite, en ressaisissant le titre de l'extrait ;
  - suppression de l'extrait, de ses lignes de script, des doublages associés et de leurs fichiers audio/vidéo dans le stockage objet, ainsi que des favoris qui le visent ;
  - le journal conserve une trace (titre et identifiant de l'extrait).
  - _Point d'attention :_ les signalements et les demandes de retrait qui visent l'extrait sont conservés pour l'historique.
- Toutes ces actions sont journalisées.

## 5. Contraintes

- **Techniques :**
  - stack existante ;
  - contrôle d'accès en deux temps (middleware + vérification serveur du rôle), comme pour ST 7.2 et ST 12.1 ;
  - logique métier testable dans `src/lib/`.
- **Données :** une migration Prisma (nouveaux statut et actions de journal, motif de refus).
- **Sécurité :**
  - chaque endpoint revérifie le rôle côté serveur ;
  - la suppression définitive est irréversible : double confirmation, et réservée à `ADMIN`.
- **Qualité :**
  - les procédures de test sont ajoutées au README ;
  - la CI doit être verte.

## 6. Délais et jalons

- Pas d'échéance imposée.
- Ordre : F2 → F3 → F1 → F4 → F5 (F2 débloque les tests manuels des écrans d'administration).

## 7. Parties prenantes

- **Porteur de projet / administrateur :** Ali.
- **Modérateurs :** validation des imports.
- **Membres :** Mon espace, suivi de leurs imports.

## 8. Critères de réception

1. Un compte connecté ouvre `/mon-espace` et y voit ses quatre blocs (le bloc Administration selon son rôle).
2. `npm run admin:promouvoir -- ali@exemple.fr` donne accès à `/admin/extraits`. `admin:retrograder` le retire.
3. Un import de membre apparaît dans `/admin/imports`. *Publier* le rend visible en bibliothèque. *Refuser* sans motif est impossible, et le motif s'affiche dans le Mon espace de l'importeur.
4. Un import d'admin et un lien YouTube ajoutés par l'admin apparaissent directement en bibliothèque.
5. Un extrait retiré disparaît de la bibliothèque, puis réapparaît après restauration. Un extrait supprimé définitivement n'existe plus, ni en base ni dans le stockage.
6. Un compte standard reçoit 403 sur tous les nouveaux endpoints. Un modérateur reçoit 403 sur F4 et F5.
7. La CI est verte.

## 9. Risques

| Risque | Parade |
|---|---|
| Suppression définitive accidentelle | Retrait par défaut, ressaisie du titre, réservée à `ADMIN`, journalisée |
| Fichiers orphelins dans le stockage si la suppression échoue à mi-parcours | Base supprimée dans une transaction, puis nettoyage des objets ; un échec de nettoyage est journalisé sans bloquer |
| Deux modérateurs traitent le même import | Mise à jour conditionnée au statut `EN_ATTENTE`, sinon « déjà traité » (409) |
| URL EMBED malveillante | Liste blanche stricte (YouTube et Vimeo), URL d'intégration reconstruite à partir de l'identifiant extrait |
| Migration de type enum sur la base de production | Valeurs uniquement **ajoutées** (aucune renommée ni supprimée) |
