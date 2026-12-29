# Plan de finition — Voxtrait

État au 29/12/2026, d'après l'essai final du même jour. Verdict : **validé sous réserve** (vrai micro et vrai téléphone non essayés). Le travail est commité et proposé dans la [pull request 67](https://github.com/Prim-Spowa/Voxtrait/pull/67), non fusionnée. **Voxtrait n'est pas fini** : l'essai au vrai micro reste à faire.

Code évalué : branche `doublages-durables`, commit `0466fbb`. La CI était verte sur `e7b6b09`, le commit précédant les dernières corrections ; le résultat du dernier commit se lit sur la pull request.

Sommaire : [1. État](#1-où-en-est-le-produit) · [2. Définition de « fini »](#2-définition-de--fini-) · [3. Lots](#3-lots) · [4. Décisions](#4-décisions) · [5. Fiche d'essai I6](#5-fiche-dessai-i6--vrai-micro) · [6. Hors périmètre et suite](#6-hors-périmètre-et-prochaine-action)

## 1. Où en est le produit

### Vérifié (29/12/2026)
| Contrôle | Résultat |
|---|---|
| Compilation TypeScript | 0 erreur |
| `npm run lint` | 0 erreur, 2 avertissements |
| Tests automatiques | 1230 sur 1230 (133 fichiers) |
| `npm run build` | réussi |
| Parcours de bout en bout (24) | 24 sur 24 |
| Base neuve | bibliothèque vide, application fonctionnelle |
| Importer, publier, doubler, exporter, partager | réussi avec un micro factice (image et son) |
| Intégration continue sur GitHub | verte sur `e7b6b09` |

### Non vérifié
- Vrai micro et vraie voix (qualité, calage sur l'image).
- Vrai téléphone, lecteur d'écran, Firefox et WebKit après les corrections.
- Lecture réelle YouTube et Vimeo.
- Contenu de la base personnelle `fandub`.
- Recette critère par critère des Epics 12 et 13.

### Anomalies ouvertes
| N° | Gravité | Anomalie | Quand la traiter |
|---|---|---|---|
| A1 (essai final) | Mineure | À 360 px, dans `/admin/demandes-retrait`, le badge « En attente » est coupé au milieu du mot. Les actions restent utilisables | — |
| Copie privée | À trancher | L'auteur télécharge encore sa copie d'un doublage dont l'extrait est retiré | Avant mise en ligne |
| T-A1 | Ouverte | GitHub : `main` non protégée, alertes désactivées, issues 45, 47, 55, 61 et 66 ouvertes | Avant mise en ligne (P5) |
| T-A2 | Mineure | La vidéo de démonstration est bloquée en application construite (choix voulu, à confirmer) | — |

**Corrigé et constaté à l'essai final :** retrait demandé avec une adresse au lieu d'un identifiant (N1) ; limite de tentatives de connexion ; débordements sur téléphone (N2, hors badge ci-dessus) ; focus clavier après l'inscription et « Réessayer » (N3) ; 503 sur les deux routes de copie privée ; export d'une nouvelle prise après un suivi interrompu.

Signalés à la relecture, non bloquants : après une erreur de champ renvoyée par le serveur à l'inscription, le focus ne va pas sur le champ fautif ; l'adresse saisie dans une demande de retrait n'est pas conservée. Des routes d'administration répondraient 500 au lieu de 503 (lu dans le code, non reproduit).

**À la mise en ligne :** activer `TRUST_PROXY` derrière un proxy de confiance, sinon les limites de requêtes sont communes à tous les visiteurs.

### Retrait des mocks
**Fait :** les fausses données et les faux stockages ne sont plus dans le code de l'application.

**Gardé volontairement :**

| Élément | Raison |
|---|---|
| Doublures dans `src/lib/__tests__/fakes/`, `vi.mock`, identifiants `mock-00X` des tests | servent seulement aux tests |
| Micro factice des parcours automatiques | un test ne peut pas parler |
| Démonstration (`npm run db:seed`, identifiants `demo-*`) | facultative, pour essayer sans rien importer |
| Repli en mémoire de `audioBlobStore.ts` | garde l'enregistrement si le navigateur n'a pas de stockage local (IndexedDB) ; ne sert aucune fausse donnée |
| Le mot « mock » dans des commentaires et dans `docs/` | sans effet à l'exécution |

Attention : `npx prisma migrate dev` ou `reset`, tapés à la main sans `--skip-seed`, chargent encore la démonstration. Le README le signale.

## 2. Définition de « fini »

### Utilisable en local
1. Le travail est commité et l'intégration continue est verte sur ce commit.
2. Sur une base neuve, `npm run dev:setup` puis `npm run dev:tout` donnent une bibliothèque vide et une application qui marche.
3. Importer, publier, doubler, exporter, partager réussit, sans contournement.
4. Avec un vrai micro, 3 exports sur 3 produisent un fichier audible et calé, en moins d'une minute pour 10 s de voix.
5. Aucune anomalie bloquante ou majeure ouverte (points I1 à I6).

### Mis en ligne publiquement
1. Tout ce qui précède.
2. Tous les points P1 à P14 sont acceptés.
3. Un juriste a validé les textes.
4. Sur l'environnement en ligne, le parcours complet et une restauration de sauvegarde ont été réussis.

### Où en est « utilisable en local »
| Critère | Essai final du 29/12/2026 |
|---|---|
| 1. Commité, CI verte | Commité ; CI verte sur `e7b6b09`, à lire sur la pull request 67 pour le dernier commit |
| 2. Base neuve | Conforme |
| 3. Parcours complet | Conforme |
| 4. Vrai micro, 3 sur 3 | Non vérifié (micro factice) |
| 5. Aucune bloquante ou majeure (I1–I6) | Conforme : aucune anomalie bloquante ni majeure ouverte |

## 3. Lots

**Lecture de l'état**, établi sur les essais : **Fait** = critère essayé et conforme ; **Partiel** = essayé en partie, couvert par les seuls tests automatiques, ou codé sans essai ; **À faire** = non réalisé.

Effort relatif : S petit, M moyen, L grand. Sources : **S** Samir (technique), **H** Hugo (écarts), **T** Théo (recette), **A** Antoine (contre-vérification), **E** Éloïse, **K** Karim. A2 à A12 sont les numéros d'anomalie de la recette.

### Lot 1 — Indispensable pour l'usage local

| N° | État | Résultat attendu | Critère d'acceptation | Dépend de | Effort | Métier | Source |
|---|---|---|---|---|---|---|---|
| I1 | **Fait** : commité et publié (pull request 67) ; CI verte sur `e7b6b09` | Travail commité et publié, sans `reports/` ni `flakeradar-report.json` | Plus rien d'autre en attente ; CI verte | D1 | S | Outillage | S, K |
| I2 | **Fait** : auteur suspendu et signaleur actif, signalement d'un membre comme anonyme | « Suspendre le compte » vise l'auteur du contenu (A2) | A partage, B signale, l'admin suspend : A est suspendu, B reste actif. Vaut aussi pour un signalement anonyme | — | M | Back, front | T, A |
| I3 | **Fait** : Redis coupé, message en moins d'une seconde sur l'export et la connexion, puis reprise | Message clair quand le traitement ou Redis est coupé (A3) | Service coupé : export et connexion affichent une erreur et permettent de réessayer, sans attente sans fin | — | M | Back, front | T |
| I4 | **Fait** : pages en français base coupée, focus conservé | Page d'erreur en français quand la base est coupée (A4) | `/mon-espace` et `/doublage/:id` affichent un message compréhensible | — | S | Front | T |
| I5 | **Fait** : liens du pied de page en 200, aucune promesse d'e-mail | Plus de lien mort ni de promesse fausse (A6, A7) | Chaque lien du pied de page répond 200 (les pages pas encore écrites sont masquées) ; « Retrait » mène à `/demande-retrait` ; la page n'annonce plus d'e-mail tant que P6 n'est pas fait | — | S | Front | T, H |
| I6 | **À faire** : [fiche d'essai](#5-fiche-dessai-i6--vrai-micro) | Essai réel avec une voix, puis contre-recette | Importer, lire, enregistrer 10 s, exporter, écouter, 3 fois ; noter navigateur, micro et décalage. La recette est acceptée | I2 à I5 | S | Une personne, qualité | T, A |

### Lot 1 bis — Indispensable avant ouverture publique

| N° | État | Résultat attendu | Critère d'acceptation | Dépend de | Effort | Métier | Source |
|---|---|---|---|---|---|---|---|
| P1 | **Partiel** : retrait vérifié (404 pour un visiteur) ; média en attente et suppression du cache non essayés ; copie privée de l'auteur à trancher | Un contenu retiré n'est plus accessible | Après retrait d'un extrait : sa vidéo, ses doublages partagés et leurs fichiers répondent 404 à un visiteur, de même qu'un média en attente. Le cache d'un an est supprimé | — | M | Back | H |
| P2 | **Fait** : signalement anonyme envoyé depuis un extrait | Un extrait peut être signalé | Signalement envoyé depuis `/extraits/:id`, visible en modération | — | S | Front, back | H |
| P3 | **Fait** : compte suspendu refusé à la requête suivante et à la reconnexion | La suspension agit tout de suite | La requête suivante d'un compte suspendu déjà connecté est refusée | I2 | S | Back | H |
| P4 | **Partiel** : limite de connexion corrigée et essayée ; taille de fichier, `x-forwarded-for` falsifié et génération anonyme non essayés. `TRUST_PROXY` à régler selon D3 | Protection contre les abus | Fichier trop gros refusé avant d'être écrit en entier ; un faux `x-forwarded-for` ne contourne pas la limite ; la génération anonyme répond 429 au-delà d'un seuil | D3 (proxy) | M | Back | S, H |
| P5 | **Partiel** : GitHub non réglé (T-A1) ; en-têtes, alertes de dépendances et version de Node non contre-recettés | Sécurité du site et du dépôt | En-têtes CSP et HSTS présents ; aucune alerte haute en production ; `main` protégée ; Dependabot actif ; issues 45, 47, 55, 61 et 66 closes ou acceptées par écrit ; version de Node maintenue en CI (Node 20 ne l'est plus) | — | M | Outillage, back | S |
| P6 | **À faire**, bloqué. Décision attendue : D3 (hébergeur et e-mail) | Envoi d'e-mails | Mot de passe oublié par lien à usage unique et expirant ; adresse vérifiée ; accusé et réponse aux demandes de retrait ; équipe prévenue | D3 | M | Back, front | S, H, T |
| P7 | **À faire**, bloqué. Décision attendue : D3 (puis D4) | Médias conservés de façon durable | Un média survit au redéploiement et est lu par l'application et le traitement | D3, D4 | S (disque) / L (S3) | Back | S |
| P8 | **À faire**, bloqué. Décision attendue : D3 | Application et traitement déployés | Déploiement reproductible, migrations appliquées, secrets propres à la production, parcours complet réussi en ligne | D3, P7 | L | Outillage | S |
| P9 | **À faire**, bloqué. Décision attendue : D3, via P8 | Sauvegardes | Base et médias sauvegardés ; une restauration est réussie | P8 | M | Outillage | S |
| P10 | **À faire**, bloqué. Décision attendue : D3, D5, D7 | Pages légales | Confidentialité, mentions légales, contact : éditeur, hébergeur, finalités, durées, droits. Liens du pied de page rétablis | D3, D5, D7 | M | Produit, front, juriste | H |
| P11 | **À faire**, bloqué. Décision attendue : D7 | Droits sur les données | Un utilisateur exporte ses données et supprime son compte ; le sort de ses imports et doublages est défini et appliqué | D7 | M | Back, front, juriste | H |
| P12 | **À faire**, bloqué. Décision attendue : D5, D7 | Textes validés | CGU et procédure de retrait relues par un juriste et versionnées dans le dépôt ; point de contact renseigné | D5, D7 | S (hors délai du juriste) | Juriste, produit | H |
| P13 | **À faire**, bloqué. Décision attendue : D5, D7, via P12 | Réacceptation des CGU | Un compte à l'ancienne version accepte à l'écran puis importe. À livrer **avec** P12, sinon les imports se bloquent | P12 | S | Front | H |
| P14 | **À faire**, bloqué. Décision attendue : D3, via P8 | Suivi des pannes | Une route de santé répond ; une erreur en production est enregistrée et signalée | P8 | M | Outillage, back | S |

### Lot 2 — Important

| N° | État | Résultat attendu | Critère d'acceptation | Dépend de | Effort | Métier | Source |
|---|---|---|---|---|---|---|---|
| M1 | **Partiel** : parcours automatique seulement, pas d'essai à la main (D6 : a retenue) | Limite YouTube/Vimeo annoncée (export impossible) | L'utilisateur est prévenu avant d'enregistrer que ni l'export ni la réécoute synchronisée ne sont possibles | D6 | S | Front | H |
| M2 | **Partiel** : codé, non contre-recetté | Modération éclairée | La file montre un aperçu du contenu signalé | — | M | Front, back | T |
| M3 | **À faire**, bloqué. Décision attendue : D5, D7, via P12 | Retrait à tort réparable | Rétablissement motivé et inscrit au journal ; contestation possible | P12 | M | Back, front | H |
| M4 | **Partiel** : codé, non contre-recetté | Polices hébergées par le site | Aucune requête tierce pour les polices | — | S | Front | H |
| M5 | **Partiel** : écrans 360 px et clavier essayés ; restent le badge A1 et un vrai téléphone | Écrans vérifiés sur mobile et au clavier | Parcours complet réussi sur un téléphone et au clavier seul ; écarts notés | I6 | M | Qualité | H, T |
| M6 | **Fait** : lint sans erreur en local et en CI (`e7b6b09`) | Contrôle du style de code | ESLint configuré et vert en CI | — | M | Outillage | S |

### Lot 3 — Confort

| N° | État | Résultat attendu | Critère d'acceptation | Dépend de | Effort | Métier | Source |
|---|---|---|---|---|---|---|---|
| C1 | **Partiel** : codé, non contre-recetté | Faux fichier vidéo bien refusé (A8) | Message exact ; aucun fichier laissé sur le disque | — | S | Back | T |
| C2 | **Fait** : historique sans lien mort | Historique cohérent après retrait (A9) | Aucun bouton qui mène à une 404 | P1 | S | Front | T |
| C3 | **Partiel** : codé, non contre-recetté | Contrôle d'installation exact (A10) | `dev:setup` utilise le port de `REDIS_URL` | — | S | Outillage | T |
| C4 | **Partiel** : bibliothèque vide et page 404 vérifiées ; extraits de démonstration non vérifiés | Textes soignés (A11, A12) | Bibliothèque vide sans « élargir les filtres » ; page 404 en français ; extraits de démo sans « compte supprimé » | — | S | Front | T |
| C5 | **Partiel** : codé, non contre-recetté | Visiteur invité à se connecter pour les favoris | Le bouton est visible et mène à la connexion | — | S | Front | H |
| C6 | **Partiel** : codé, non contre-recetté | Catalogue plus complet | Titre, origine et type modifiables ; plus de 100 extraits consultables | — | M | Back, front | T, H |
| C7 | **À faire**, bloqué. Décision attendue : D3, via P6 | Importeur prévenu de la décision | E-mail à la publication ou au refus | P6 | S | Back | H |
| C8 | **Partiel** : liens du README et mention du SQL corrigés le 29/12 (non contre-recettés) ; « mock » reste dans des commentaires du code | Documents propres | Liens `Claude output/` du README réparés (dossier absent du dépôt) ; `docs/06-documentation.md` ne parle plus de SQL pour les modérateurs ; « mock » des commentaires reformulé | — | S | Documentation | H, A |

Note connue sans action : le build affiche un avertissement `bullmq` (module facultatif absent).

## 4. Décisions

### Retenues
| N° | Question | Décision | Suite |
|---|---|---|---|
| D1 | Commiter et publier ? | **a** : commit, push et PR vers `main`, en un seul lot | Fait : pull request 67, fusion à décider |
| D6 | Export des extraits YouTube/Vimeo | **a** : assumer l'absence et l'annoncer | Codé (M1) |
| D8 | Démarrage de la vidéo à l'enregistrement | **a** : démarrer la vidéo avec l'enregistrement et garder la coupe | Codé, à confirmer au vrai micro (I6) |

### Attendues
| N° | Question | Options | Recommandation |
|---|---|---|---|
| D2 | Anciens extraits `mock-*` dans votre base `fandub` | a) sauvegarder puis supprimer ceux sans favori ni doublage ; b) les garder | **a**. Si vous les gardez, ne lancez pas `db:seed` sur cette base (doublons). Procédure ci-dessous |
| D3 | Hébergeur (et service d'e-mail) | a) un serveur avec disque persistant ; b) plateforme gérée avec stockage objet | **a**, le plus simple à ce stade |
| D4 | Stockage S3/MinIO, que vous aviez reporté | a) rester sur disque persistant et sauvegardé ; b) brancher S3 avant ouverture | **a** si D3 = a. Les adaptateurs S3 existent mais ne sont pas appelés |
| D5 | Nom du produit : « Doublure » à l'écran, « Voxtrait » pour le projet | a) Doublure ; b) Voxtrait | Choisir avant les textes légaux. Pas de préférence technique |
| D7 | Questions juridiques : 15-17 ans, données collectées (nom, prénom, âge), délai de retrait de 72 h, durées de conservation | a) consulter un juriste ; b) rester en local | **a** avant toute ouverture ; garder 72 h en attendant |
| Copie privée | Un auteur garde-t-il sa copie d'un doublage retiré ? | a) oui ; b) non | À trancher avant mise en ligne |
| Démonstration | La vidéo de démonstration reste-t-elle bloquée en application construite ? | a) oui ; b) autoriser son origine | À confirmer |

Gardés tels quels sauf avis contraire : session de 30 jours avec « rester connecté » (sinon 8 h), badge « Contenu retiré » sur un favori, message « au moins 15 ans ».

### D2 — Nettoyer la base `fandub` (seulement si vous le décidez)
Conteneurs démarrés. D'abord la sauvegarde :
```powershell
docker exec voxtrait-postgres-1 pg_dump -U fandub -f /tmp/fandub.sql fandub
docker cp voxtrait-postgres-1:/tmp/fandub.sql .\fandub-avant-nettoyage.sql
```
Puis le contrôle de ce qui est lié (lecture seule) :
```powershell
docker exec voxtrait-postgres-1 psql -U fandub -d fandub -c "select 'extraits' as quoi, count(*) from extraits where id like 'mock-%' union all select 'favoris', count(*) from favoris where extrait_id like 'mock-%' union all select 'doublages sauvegardes', count(*) from doublages where extrait_id like 'mock-%' union all select 'liens partages', count(*) from doublages_partages where extrait_id like 'mock-%' union all select 'lignes de script ajoutees', count(*) from script_lignes where extrait_id like 'mock-%' and id not like 'mock-script-%'"
```
Enfin la suppression des seuls extraits sans favori, doublage ni lien partagé (leurs lignes de script partent avec eux, y compris les vôtres) :
```powershell
docker exec voxtrait-postgres-1 psql -U fandub -d fandub -c "delete from extraits e where id like 'mock-%' and not exists (select 1 from favoris f where f.extrait_id=e.id) and not exists (select 1 from doublages d where d.extrait_id=e.id) and not exists (select 1 from doublages_partages p where p.extrait_id=e.id)"
```
Si la table `doublages_partages` n'existe pas encore, appliquez d'abord les migrations (`npm run dev:setup`).

## 5. Fiche d'essai I6 — vrai micro

**But :** lever la réserve « vrai micro ». **Qui :** une personne avec un micro. Les commandes n'ont pas été essayées telles quelles sur ce dossier. Elles créent une base à part, `voxtrait_i6` ; les fichiers vidéo vont dans le dossier habituel `.data/media`. Le port 5433 est celui de ce poste.

Dans PowerShell :
```powershell
cd D:\RepoLaunch\projets\Voxtrait
docker compose up -d
docker exec voxtrait-postgres-1 createdb -U fandub voxtrait_i6
$env:DATABASE_URL="postgresql://fandub:fandub@localhost:5433/voxtrait_i6?schema=public"
$env:REDIS_URL="redis://127.0.0.1:6379/5"
npm run dev:setup
npm run dev:tout
```
1. Créez un compte sur http://localhost:3000.
2. Dans un second terminal, au même dossier, redéfinissez `DATABASE_URL`, puis lancez `npm run admin:promouvoir -- votre@adresse`.
3. Importez une vidéo (publiée directement).

**À faire 3 fois**
1. Ouvrez l'extrait, cliquez sur *Activer le micro* et autorisez le vrai micro.
2. Cliquez sur *Démarrer l'enregistrement*. La vidéo doit démarrer. Parlez 10 secondes en disant « top » sur un événement visible.
3. Cliquez sur *Arrêter l'enregistrement*.
4. Cliquez sur *Générer et télécharger le doublage* en chronométrant.
5. Écoutez le fichier hors du navigateur.

**Attendu :** 3 fichiers audibles et calés, chacun obtenu en moins d'une minute.

| Essai | Navigateur | Micro | Décalage (avance ou retard) | Durée d'export | Audible ? |
|---|---|---|---|---|---|
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |

## 6. Hors périmètre et prochaine action

**Hors périmètre de ce plan :** nouvelles fonctionnalités absentes du cahier des charges, téléchargement des flux YouTube/Vimeo, réécriture de l'historique dans `docs/`, dates et durées.

**Prochaines actions conseillées :** relire et fusionner la pull request 67 si la CI du dernier commit est verte ; faire l'essai I6 et un essai sur un vrai téléphone ; régler GitHub (T-A1). D3 et D7 conditionnent la mise en ligne et peuvent avancer en parallèle.
