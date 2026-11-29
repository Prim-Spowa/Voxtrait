# 03 — User stories : lot de finition (Epic 12)

_Source : `docs/02-cahier-des-charges.md`, validé le 2026-11-29. La numérotation suit le backlog d'origine (Epics 1 à 11)._

## Epic 12 — Finition avant mise en ligne

### US 12.1 — Réserver l'édition des scripts aux modérateurs _(F1)_

**En tant que** modérateur
**Je veux** être le seul à pouvoir ajouter des lignes de script à un extrait
**Afin de** garantir qu'aucun visiteur ne puisse altérer les dialogues affichés aux doubleurs

**Critères d'acceptation**

```gherkin
Scénario : un visiteur non connecté ouvre l'outil de script
  Étant donné que je ne suis pas connecté
  Quand j'ouvre la page d'édition du script d'un extrait
  Alors je suis redirigé vers la page de connexion
  Et après connexion je reviens sur la page d'édition demandée

Scénario : un membre sans rôle de modérateur ouvre l'outil de script
  Étant donné que je suis connecté avec un compte standard
  Quand j'ouvre la page d'édition du script d'un extrait
  Alors l'accès m'est refusé avec un message explicite
  Et aucun formulaire de saisie n'est affiché

Scénario : un membre sans rôle de modérateur tente d'enregistrer des lignes
  Étant donné que je suis connecté avec un compte standard
  Quand j'envoie des lignes de script pour un extrait
  Alors l'envoi est refusé pour droits insuffisants
  Et aucune ligne n'est enregistrée

Scénario : un visiteur non connecté tente d'enregistrer des lignes
  Étant donné que je ne suis pas connecté
  Quand j'envoie des lignes de script pour un extrait
  Alors l'envoi est refusé faute d'authentification
  Et aucune ligne n'est enregistrée

Scénario : un modérateur enregistre des lignes
  Étant donné que je suis connecté avec un compte modérateur
  Quand j'ajoute des lignes valides au script d'un extrait et que je les enregistre
  Alors les lignes sont enregistrées
  Et l'outil n'affiche plus d'avertissement « accès non protégé »

Scénario : la lecture du script reste publique
  Étant donné que je ne suis pas connecté
  Quand je regarde un extrait doté d'un script
  Alors le prompteur affiche les répliques synchronisées
```

- **Priorité :** Must have
- **Dépendances :** aucune (s'appuie sur les rôles livrés en ST 7.2)

---

### US 12.2 — Fiabiliser le filet de tests du lecteur vidéo _(F2)_

**En tant que** contributeur du projet
**Je veux** que les tests du lecteur vidéo en mode intégré (EMBED) passent de façon fiable
**Afin de** détecter toute régression du lecteur au lieu d'ignorer des échecs connus

**Critères d'acceptation**

```gherkin
Scénario : l'intégration externe échoue au chargement
  Étant donné un extrait intégré dont le lecteur externe déclenche une erreur
  Quand la page de l'extrait se charge
  Alors un message d'erreur de lecture est affiché

Scénario : l'intégration externe se charge à temps
  Étant donné un extrait intégré dont le lecteur externe se charge avant le délai d'attente
  Quand la page de l'extrait se charge
  Alors aucun message d'erreur n'est affiché

Scénario : horloge de secours en mode intégré
  Étant donné un extrait intégré dont la position de lecture n'est pas lisible
  Quand je démarre l'horloge de secours
  Alors la position avance et pilote le script synchronisé

Scénario : la suite du lecteur est incluse dans l'intégration continue
  Étant donné la suite de tests complète
  Quand elle est exécutée en local ou en intégration continue
  Alors les tests du lecteur vidéo sont exécutés et passent
```

- **Priorité :** Must have
- **Dépendances :** aucune

---

### US 12.3 — Fiabiliser le filet de tests de l'enregistreur vocal _(F2)_

**En tant que** contributeur du projet
**Je veux** que les tests de l'enregistreur vocal passent de façon fiable
**Afin de** sécuriser la fonctionnalité au cœur du doublage

**Critères d'acceptation**

```gherkin
Scénario : arrêt automatique à la durée maximale
  Étant donné un enregistrement en cours
  Quand la durée maximale autorisée est atteinte
  Alors l'enregistrement s'arrête de lui-même
  Et la prise est conservée

Scénario : prévisualisation impossible pour un extrait intégré
  Étant donné une prise enregistrée sur un extrait intégré
  Quand je demande la prévisualisation combinée
  Alors un message m'indique qu'elle n'est pas disponible pour ce type d'extrait

Scénario : prévisualisation combinée d'un extrait importé
  Étant donné une prise enregistrée sur un extrait importé
  Quand je demande la prévisualisation combinée
  Alors la vidéo démarre immédiatement
  Et ma voix démarre décalée de l'écart de synchronisation mesuré

Scénario : la suite de l'enregistreur est incluse dans l'intégration continue
  Étant donné la suite de tests complète
  Quand elle est exécutée en local ou en intégration continue
  Alors les tests de l'enregistreur sont exécutés et passent
```

- **Priorité :** Must have
- **Dépendances :** aucune

---

### US 12.4 — Fiabiliser le filet de tests de l'outil de script _(F2)_

**En tant que** contributeur du projet
**Je veux** que les tests de l'outil d'édition de script passent de façon fiable
**Afin de** garantir que le formulaire refuse une ligne invalide avant tout envoi

**Critères d'acceptation**

```gherkin
Scénario : ligne sans texte
  Étant donné l'outil d'édition de script ouvert par un modérateur
  Quand j'ajoute une ligne dont le texte est vide
  Alors un seul message d'erreur indique que le texte est requis
  Et la ligne n'est pas ajoutée à la liste d'attente

Scénario : plus aucun test exclu
  Étant donné la suite de tests complète
  Quand elle est exécutée en local puis en intégration continue
  Alors les deux exécutions portent exactement sur les mêmes tests
  Et aucun test n'échoue
```

- **Priorité :** Must have
- **Dépendances :** US 12.1 (l'outil passe sous rôle modérateur ; ses tests doivent refléter ce nouveau contexte), US 12.2, US 12.3 (pour le second scénario)

---

### US 12.5 — Âge minimum de 15 ans à l'inscription _(F3)_

**En tant que** responsable du site
**Je veux** que seules les personnes de 15 ans et plus puissent créer un compte
**Afin de** respecter l'âge de consentement numérique applicable en France

**Critères d'acceptation**

```gherkin
Scénario : âge inférieur à 15 ans
  Étant donné que je remplis le formulaire d'inscription
  Quand je saisis un âge de 14 ans et que je valide
  Alors le message « Vous devez avoir au moins 15 ans pour créer un compte. » s'affiche sous le champ âge
  Et aucun compte n'est créé

Scénario : âge de 15 ans exactement
  Étant donné que je remplis le formulaire d'inscription avec des informations valides
  Quand je saisis un âge de 15 ans et que je valide
  Alors mon compte est créé et je suis connecté

Scénario : contournement du formulaire
  Étant donné une demande d'inscription envoyée directement, hors formulaire, avec un âge de 14 ans
  Quand le site la reçoit
  Alors l'inscription est refusée avec une erreur sur le champ âge

Scénario : comptes existants
  Étant donné un compte créé avant cette règle avec un âge inférieur à 15 ans
  Quand son titulaire se connecte
  Alors la connexion fonctionne comme avant
```

- **Priorité :** Should have
- **Dépendances :** aucune

---

## Périmètre MVP proposé

| Story | Priorité | Dans le MVP |
|---|---|---|
| US 12.1 Scripts réservés aux modérateurs | Must | ✅ |
| US 12.2 Tests du lecteur vidéo | Must | ✅ |
| US 12.3 Tests de l'enregistreur | Must | ✅ |
| US 12.4 Tests de l'outil de script + zéro exclusion | Must | ✅ |
| US 12.5 Âge minimum 15 ans | Should | ✅ (petit et à forte valeur réglementaire) |

**Won't have (ce lot) :** F4 (stories restantes du backlog), E2E `fixme`, promotion de modérateur, export EMBED, déploiement.

**Ordre conseillé :** 12.1 → 12.4 → 12.2 → 12.3 → 12.5 (12.4 dépend du nouveau contexte d'accès de 12.1).
