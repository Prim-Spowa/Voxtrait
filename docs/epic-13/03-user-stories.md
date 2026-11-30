# Epic 13 — 03 · User stories

_Source : `docs/epic-13/02-cahier-des-charges.md`, validé le 2026-11-30._

## Thème A — Administration des rôles

### US 13.1 — Promouvoir ou rétrograder un administrateur _(F2)_

**En tant que** porteur du projet
**Je veux** donner ou retirer le rôle d'administrateur à un compte existant en une commande
**Afin de** gérer le site sans écrire de requête SQL

```gherkin
Scénario : promotion d'un compte existant
  Étant donné un compte actif « ali@exemple.fr » au rôle membre
  Quand je lance la commande de promotion avec cet e-mail
  Alors le compte devient administrateur
  Et la commande confirme le changement
  Et le changement de rôle apparaît dans le journal de modération

Scénario : e-mail inconnu
  Quand je lance la commande de promotion avec un e-mail sans compte
  Alors la commande indique qu'aucun compte ne correspond
  Et elle se termine en erreur sans rien modifier

Scénario : compte suspendu
  Étant donné un compte suspendu
  Quand je lance la commande de promotion avec son e-mail
  Alors la commande refuse la promotion en erreur

Scénario : rôle déjà attribué
  Étant donné un compte déjà administrateur
  Quand je lance la commande de promotion avec son e-mail
  Alors la commande l'indique sans erreur et sans nouvelle entrée de journal

Scénario : rétrogradation
  Étant donné un compte administrateur
  Quand je lance la commande de rétrogradation avec son e-mail
  Alors le compte redevient membre
  Et il perd l'accès aux outils d'administration dès sa requête suivante
```

**Priorité :** Must · **Dépendances :** aucune

---

## Thème B — Validation des imports

### US 13.2 — Consulter la file des imports à valider _(F3)_

**En tant que** modérateur ou administrateur
**Je veux** voir les vidéos importées en attente, avec leurs informations et un lecteur
**Afin de** décider en connaissance de cause de leur publication

```gherkin
Scénario : file triée par ancienneté
  Étant donné deux imports en attente, déposés à des dates différentes
  Quand j'ouvre la file des imports à valider
  Alors le plus ancien apparaît en premier
  Et pour chacun je vois titre, origine, type, durée, importeur, date d'import et date de certification des droits
  Et je peux lire la vidéo

Scénario : file vide
  Étant donné qu'aucun import n'est en attente
  Quand j'ouvre la file
  Alors un message indique qu'il n'y a rien à valider

Scénario : accès refusé à un membre
  Étant donné que je suis connecté avec un compte membre
  Quand j'ouvre la file des imports à valider
  Alors l'accès m'est refusé
```

**Priorité :** Must · **Dépendances :** US 13.1 (pour tester avec un vrai compte)

### US 13.3 — Publier un import _(F3)_

**En tant que** modérateur ou administrateur
**Je veux** publier un import conforme
**Afin qu'il** devienne disponible au doublage dans la bibliothèque

```gherkin
Scénario : publication
  Étant donné un import en attente
  Quand je le publie
  Alors il disparaît de la file
  Et il apparaît dans la bibliothèque
  Et la décision est journalisée avec mon nom

Scénario : import déjà traité
  Étant donné un import qu'un autre modérateur vient de traiter
  Quand je tente de le publier
  Alors un message m'indique qu'il a déjà été traité
  Et son statut n'est pas modifié
```

**Priorité :** Must · **Dépendances :** US 13.2

### US 13.4 — Refuser un import avec un motif _(F3)_

**En tant que** modérateur ou administrateur
**Je veux** refuser un import en expliquant pourquoi
**Afin que** l'importeur comprenne la décision

```gherkin
Scénario : refus motivé
  Étant donné un import en attente
  Quand je le refuse avec le motif « Extrait de plus de 5 minutes »
  Alors il disparaît de la file et n'apparaît pas en bibliothèque
  Et la décision et son motif sont journalisés

Scénario : motif manquant
  Quand je tente de refuser un import sans motif
  Alors le refus est bloqué avec le message « Le motif est obligatoire »

Scénario : motif trop long
  Quand je saisis un motif de plus de 500 caractères
  Alors le refus est bloqué avec un message de longueur maximale
```

**Priorité :** Must · **Dépendances :** US 13.2

---

## Thème C — Mon espace

### US 13.5 — Voir mon profil et mes imports _(F1)_

**En tant que** membre connecté
**Je veux** une page d'accueil personnelle avec mon profil et l'état de mes imports
**Afin de** savoir où en sont mes contributions

```gherkin
Scénario : arrivée après connexion
  Étant donné que je viens de me connecter
  Alors j'arrive sur Mon espace (et non sur une page introuvable)
  Et je vois mon prénom, mon nom, mon e-mail, mon rôle et ma date d'inscription

Scénario : suivi des imports
  Étant donné que j'ai importé un extrait publié, un en attente et un refusé avec le motif « Son inaudible »
  Quand j'ouvre Mon espace
  Alors je vois les trois du plus récent au plus ancien, chacun avec son statut
  Et l'extrait publié propose un lien vers sa page
  Et l'extrait refusé affiche « Son inaudible »

Scénario : aucun import
  Étant donné que je n'ai rien importé
  Quand j'ouvre Mon espace
  Alors une invitation à importer une vidéo m'est proposée

Scénario : visiteur non connecté
  Étant donné que je ne suis pas connecté
  Quand j'ouvre Mon espace
  Alors je suis redirigé vers la connexion
```

**Priorité :** Must · **Dépendances :** US 13.4 (pour le motif de refus)

### US 13.6 — Retrouver mes derniers doublages et favoris _(F1)_

**En tant que** membre connecté
**Je veux** voir mes trois derniers doublages et favoris sur Mon espace
**Afin d'**y revenir rapidement

```gherkin
Scénario : aperçus
  Étant donné que j'ai 5 doublages sauvegardés et 2 favoris
  Quand j'ouvre Mon espace
  Alors je vois mes 3 doublages les plus récents et mes 2 favoris
  Et chaque bloc propose un lien « Tout voir » vers la liste complète

Scénario : listes vides
  Étant donné que je n'ai ni doublage ni favori
  Quand j'ouvre Mon espace
  Alors chaque bloc affiche un message vide avec un lien vers la bibliothèque
```

**Priorité :** Should · **Dépendances :** aucune

### US 13.7 — Accéder aux outils d'administration depuis Mon espace _(F1)_

**En tant que** modérateur ou administrateur
**Je veux** des raccourcis vers mes outils sur Mon espace
**Afin de** ne pas avoir à retenir leurs adresses

```gherkin
Scénario : modérateur
  Étant donné que je suis modérateur et que 3 imports sont en attente
  Quand j'ouvre Mon espace
  Alors je vois « Imports à valider (3) » et « Signalements »
  Et je ne vois pas « Gérer les extraits »

Scénario : administrateur
  Étant donné que je suis administrateur
  Quand j'ouvre Mon espace
  Alors je vois aussi « Gérer les extraits »

Scénario : membre
  Étant donné que je suis membre
  Quand j'ouvre Mon espace
  Alors aucun bloc Administration n'est affiché
```

**Priorité :** Must · **Dépendances :** US 13.2, US 13.8

---

## Thème D — Gestion du catalogue par l'administrateur

### US 13.8 — Consulter tous les extraits _(F5)_

**En tant qu'**administrateur
**Je veux** la liste de tous les extraits, quel que soit leur statut
**Afin de** piloter le catalogue

```gherkin
Scénario : liste et filtres
  Étant donné des extraits publiés, en attente, refusés et retirés
  Quand j'ouvre la gestion des extraits
  Alors je les vois tous avec leur statut, leur source (fichier/lien) et leur date
  Et je peux filtrer par statut et rechercher par titre

Scénario : modérateur
  Étant donné que je suis modérateur
  Quand j'ouvre la gestion des extraits
  Alors l'accès m'est refusé
```

**Priorité :** Must · **Dépendances :** US 13.1

### US 13.9 — Publier directement mon import de fichier _(F4)_

**En tant qu'**administrateur
**Je veux** que les vidéos que j'importe soient publiées sans validation
**Afin d'**alimenter le catalogue sans attendre

```gherkin
Scénario : import publié directement
  Étant donné que je suis administrateur
  Quand j'importe une vidéo de moins de 5 minutes en certifiant mes droits
  Alors à la fin du traitement l'extrait est directement visible en bibliothèque
  Et il n'apparaît pas dans la file des imports à valider
  Et la publication est journalisée

Scénario : import d'un membre inchangé
  Étant donné que je suis membre
  Quand j'importe une vidéo
  Alors elle reste en attente de validation

Scénario : limites conservées
  Étant donné que je suis administrateur
  Quand j'importe une vidéo de plus de 5 minutes
  Alors l'import est refusé comme pour tout membre
```

**Priorité :** Must · **Dépendances :** aucune

### US 13.10 — Ajouter un extrait YouTube ou Vimeo _(F4)_

**En tant qu'**administrateur
**Je veux** ajouter un extrait à partir d'un lien YouTube ou Vimeo
**Afin d'**enrichir le catalogue sans télécharger de fichier

```gherkin
Scénario : lien YouTube valide
  Quand j'ajoute « Scène du pont » (origine JP, type animé) avec l'URL « https://youtu.be/abc123XYZ_0 »
  Alors l'extrait est publié directement en bibliothèque
  Et la vidéo est lue via le lecteur intégré

Scénario : formats acceptés
  Quand je saisis une URL youtube.com/watch?v=…, youtu.be/…, ou vimeo.com/<numéro>
  Alors elle est acceptée

Scénario : URL refusée
  Quand je saisis une URL d'un autre site ou une URL YouTube sans identifiant de vidéo
  Alors l'ajout est refusé avec un message sous le champ URL

Scénario : champs obligatoires
  Quand je valide sans titre, origine ou type
  Alors un message s'affiche sous chaque champ manquant
```

**Priorité :** Must · **Dépendances :** US 13.8

### US 13.11 — Retirer et restaurer un extrait _(F5)_

**En tant qu'**administrateur
**Je veux** retirer un extrait de façon réversible
**Afin de** le masquer sans perdre les données

```gherkin
Scénario : retrait
  Étant donné un extrait publié
  Quand je le retire
  Alors il disparaît de la bibliothèque et sa page publique n'est plus accessible
  Et il reste listé dans la gestion des extraits avec le statut « Retiré par l'admin »
  Et le retrait est journalisé

Scénario : restauration
  Étant donné un extrait retiré par l'admin
  Quand je le restaure
  Alors il réapparaît dans la bibliothèque avec ses doublages et son script

Scénario : restauration impossible
  Étant donné un extrait retiré suite à une demande d'ayant droit
  Alors l'action « Restaurer » ne m'est pas proposée
```

**Priorité :** Must · **Dépendances :** US 13.8

### US 13.12 — Supprimer définitivement un extrait _(F5)_

**En tant qu'**administrateur
**Je veux** supprimer définitivement un extrait après confirmation
**Afin de** libérer l'espace et effacer un contenu qui ne doit pas être conservé

```gherkin
Scénario : confirmation par le titre
  Étant donné un extrait « Scène du pont »
  Quand je demande sa suppression définitive
  Alors je dois ressaisir « Scène du pont » pour confirmer
  Et tant que la saisie ne correspond pas, le bouton reste inactif

Scénario : suppression
  Quand je confirme la suppression
  Alors l'extrait, son script, ses doublages, leurs fichiers et les favoris qui le visent sont supprimés
  Et le journal garde la trace du titre et de l'identifiant supprimés
  Et les signalements et demandes de retrait associés sont conservés

Scénario : échec du nettoyage des fichiers
  Étant donné que le stockage objet est momentanément indisponible
  Quand je confirme la suppression
  Alors les données en base sont supprimées
  Et l'échec du nettoyage des fichiers est journalisé sans bloquer
```

**Priorité :** Should · **Dépendances :** US 13.11

---

## Périmètre MVP proposé

| Story | Priorité | MVP |
|---|---|---|
| 13.1 Promotion / rétrogradation | Must | ✅ |
| 13.2 File des imports | Must | ✅ |
| 13.3 Publier un import | Must | ✅ |
| 13.4 Refuser avec motif | Must | ✅ |
| 13.5 Profil + mes imports | Must | ✅ |
| 13.6 Aperçus doublages / favoris | Should | ✅ (petit) |
| 13.7 Raccourcis admin | Must | ✅ |
| 13.8 Liste de tous les extraits | Must | ✅ |
| 13.9 Import admin publié directement | Must | ✅ |
| 13.10 Ajout d'un lien YouTube / Vimeo | Must | ✅ |
| 13.11 Retrait / restauration | Must | ✅ |
| 13.12 Suppression définitive | Should | ✅ (demandée explicitement) |

**Ordre :** 13.1 → 13.2-13.4 → 13.5-13.7 → 13.8 → 13.9-13.10 → 13.11 → 13.12.
