# Plan de finition — Voxtrait

État au 28/12/2026. **Voxtrait n'est pas fini : la recette est refusée.** Le retrait des mocks est fait, mais il n'est ni commité ni publié.

Sommaire : [1. État](#1-où-en-est-le-produit) · [2. Définition de « fini »](#2-définition-de--fini-) · [3. Lots](#3-lots) · [4. Décisions](#4-décisions-attendues) · [5. Hors périmètre et suite](#5-hors-périmètre-et-prochaine-action)

## 1. Où en est le produit

### Vérifié
| Contrôle | Résultat |
|---|---|
| Compilation TypeScript | 0 erreur |
| Tests automatiques | 997 sur 997 |
| Parcours de bout en bout (10) | 10 sur 10 en développement (relancés en contre-vérification) et sur l'application construite (une seule personne) |
| Base neuve | bibliothèque vide, aucun faux extrait |
| Démonstration chargée à la demande | 29 extraits, sans doublon au second chargement, refusée en production |

La recette réelle a aussi validé : inscription, import, validation, lecture, sauvegarde, partage, favoris, historique, retrait et catalogue. Elle s'est faite avec un micro factice. Ce qui suit l'export n'y a été testé qu'avec le correctif audio, depuis intégré au projet.

### Non vérifié
- Vrai micro et vraie voix (qualité, calage sur l'image).
- Export dans l'interface par une recette, depuis le correctif. Seuls les tests automatiques le couvrent.
- Intégration continue sur GitHub avec le travail actuel.
- Mobile, clavier, autres navigateurs, lecture réelle YouTube/Vimeo.
- Contenu de la base personnelle `fandub`.
- Recette critère par critère des Epics 12 et 13.

### Déjà réglé
- **Export qui ne se terminait pas** : son forcé en stéréo. Le blocage dépend de la voix enregistrée, d'où l'essai humain (I6).
- **Bibliothèque pas à jour après publication** : corrigé.
- **Pull requests** : aucune ouverte.
- **Commande pour nommer un modérateur** : elle existe (`npm run admin:moderateur`).
- **Test Redis instable** : cause probable corrigée, échec d'origine jamais reproduit. À surveiller.

### Retrait des mocks
**Fait :** les fausses données et les faux stockages ne sont plus dans le code de l'application. Aucune anomalie de recette n'a été attribuée à ce retrait.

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

## 3. Lots

Effort relatif : S petit, M moyen, L grand. Sources : **S** Samir (technique), **H** Hugo (écarts), **T** Théo (recette), **A** Antoine (contre-vérification), **E** Éloïse, **K** Karim. A2 à A12 sont les numéros d'anomalie de la recette.

### Lot 1 — Indispensable pour l'usage local

| N° | Résultat attendu | Critère d'acceptation | Dépend de | Effort | Métier | Source |
|---|---|---|---|---|---|---|
| I1 | Travail commité et publié, sans `reports/` ni `flakeradar-report.json` | Plus rien d'autre en attente ; CI verte | D1 | S | Outillage | S, K |
| I2 | « Suspendre le compte » vise l'auteur du contenu (A2) | A partage, B signale, l'admin suspend : A est suspendu, B reste actif. Vaut aussi pour un signalement anonyme | — | M | Back, front | T, A |
| I3 | Message clair quand le traitement ou Redis est coupé (A3) | Service coupé : export et connexion affichent une erreur et permettent de réessayer, sans attente sans fin | — | M | Back, front | T |
| I4 | Page d'erreur en français quand la base est coupée (A4) | `/mon-espace` et `/doublage/:id` affichent un message compréhensible | — | S | Front | T |
| I5 | Plus de lien mort ni de promesse fausse (A6, A7) | Chaque lien du pied de page répond 200 (les pages pas encore écrites sont masquées) ; « Retrait » mène à `/demande-retrait` ; la page n'annonce plus d'e-mail tant que P6 n'est pas fait | — | S | Front | T, H |
| I6 | Essai réel avec une voix, puis contre-recette | Importer, lire, enregistrer 10 s, exporter, écouter, 3 fois ; noter navigateur, micro et décalage. La recette est acceptée | I2 à I5 | S | Une personne, qualité | T, A |

### Lot 1 bis — Indispensable avant ouverture publique

| N° | Résultat attendu | Critère d'acceptation | Dépend de | Effort | Métier | Source |
|---|---|---|---|---|---|---|
| P1 | Un contenu retiré n'est plus accessible | Après retrait d'un extrait : sa vidéo, ses doublages partagés et leurs fichiers répondent 404 à un visiteur, de même qu'un média en attente. Le cache d'un an est supprimé | — | M | Back | H |
| P2 | Un extrait peut être signalé | Signalement envoyé depuis `/extraits/:id`, visible en modération | — | S | Front, back | H |
| P3 | La suspension agit tout de suite | La requête suivante d'un compte suspendu déjà connecté est refusée | I2 | S | Back | H |
| P4 | Protection contre les abus | Fichier trop gros refusé avant d'être écrit en entier ; un faux `x-forwarded-for` ne contourne pas la limite ; la génération anonyme répond 429 au-delà d'un seuil | D3 (proxy) | M | Back | S, H |
| P5 | Sécurité du site et du dépôt | En-têtes CSP et HSTS présents ; aucune alerte haute en production ; `main` protégée ; Dependabot actif ; issues 45, 47, 55, 61 et 66 closes ou acceptées par écrit ; version de Node maintenue en CI (Node 20 ne l'est plus) | — | M | Outillage, back | S |
| P6 | Envoi d'e-mails | Mot de passe oublié par lien à usage unique et expirant ; adresse vérifiée ; accusé et réponse aux demandes de retrait ; équipe prévenue | D3 | M | Back, front | S, H, T |
| P7 | Médias conservés de façon durable | Un média survit au redéploiement et est lu par l'application et le traitement | D3, D4 | S (disque) / L (S3) | Back | S |
| P8 | Application et traitement déployés | Déploiement reproductible, migrations appliquées, secrets propres à la production, parcours complet réussi en ligne | D3, P7 | L | Outillage | S |
| P9 | Sauvegardes | Base et médias sauvegardés ; une restauration est réussie | P8 | M | Outillage | S |
| P10 | Pages légales | Confidentialité, mentions légales, contact : éditeur, hébergeur, finalités, durées, droits. Liens du pied de page rétablis | D3, D5, D7 | M | Produit, front, juriste | H |
| P11 | Droits sur les données | Un utilisateur exporte ses données et supprime son compte ; le sort de ses imports et doublages est défini et appliqué | D7 | M | Back, front, juriste | H |
| P12 | Textes validés | CGU et procédure de retrait relues par un juriste et versionnées dans le dépôt ; point de contact renseigné | D5, D7 | S (hors délai du juriste) | Juriste, produit | H |
| P13 | Réacceptation des CGU | Un compte à l'ancienne version accepte à l'écran puis importe. À livrer **avec** P12, sinon les imports se bloquent | P12 | S | Front | H |
| P14 | Suivi des pannes | Une route de santé répond ; une erreur en production est enregistrée et signalée | P8 | M | Outillage, back | S |

### Lot 2 — Important

| N° | Résultat attendu | Critère d'acceptation | Dépend de | Effort | Métier | Source |
|---|---|---|---|---|---|---|
| M1 | Limite YouTube/Vimeo annoncée (export impossible) | L'utilisateur est prévenu avant d'enregistrer que ni l'export ni la réécoute synchronisée ne sont possibles | D6 | S | Front | H |
| M2 | Modération éclairée | La file montre un aperçu du contenu signalé | — | M | Front, back | T |
| M3 | Retrait à tort réparable | Rétablissement motivé et inscrit au journal ; contestation possible | P12 | M | Back, front | H |
| M4 | Polices hébergées par le site | Aucune requête tierce pour les polices | — | S | Front | H |
| M5 | Écrans vérifiés sur mobile et au clavier | Parcours complet réussi sur un téléphone et au clavier seul ; écarts notés | I6 | M | Qualité | H, T |
| M6 | Contrôle du style de code | ESLint configuré et vert en CI | — | M | Outillage | S |

### Lot 3 — Confort

| N° | Résultat attendu | Critère d'acceptation | Dépend de | Effort | Métier | Source |
|---|---|---|---|---|---|---|
| C1 | Faux fichier vidéo bien refusé (A8) | Message exact ; aucun fichier laissé sur le disque | — | S | Back | T |
| C2 | Historique cohérent après retrait (A9) | Aucun bouton qui mène à une 404 | P1 | S | Front | T |
| C3 | Contrôle d'installation exact (A10) | `dev:setup` utilise le port de `REDIS_URL` | — | S | Outillage | T |
| C4 | Textes soignés (A11, A12) | Bibliothèque vide sans « élargir les filtres » ; page 404 en français ; extraits de démo sans « compte supprimé » | — | S | Front | T |
| C5 | Visiteur invité à se connecter pour les favoris | Le bouton est visible et mène à la connexion | — | S | Front | H |
| C6 | Catalogue plus complet | Titre, origine et type modifiables ; plus de 100 extraits consultables | — | M | Back, front | T, H |
| C7 | Importeur prévenu de la décision | E-mail à la publication ou au refus | P6 | S | Back | H |
| C8 | Documents propres | Liens `Claude output/` du README réparés (dossier absent du dépôt) ; `docs/06-documentation.md` ne parle plus de SQL pour les modérateurs ; « mock » des commentaires reformulé | — | S | Documentation | H, A |

Note connue sans action : le build affiche un avertissement `bullmq` (module facultatif absent).

## 4. Décisions attendues

| N° | Question | Options | Recommandation |
|---|---|---|---|
| D1 | Commiter et publier ? Le travail mêle « doublages durables » et retrait des mocks | a) commit, push et PR vers `main` ; b) commit local seulement ; c) attendre | **a**, en un seul lot : les deux chantiers touchent les mêmes fichiers |
| D2 | Anciens extraits `mock-*` dans votre base `fandub` | a) sauvegarder puis supprimer ceux sans favori ni doublage ; b) les garder | **a**. Si vous les gardez, ne lancez pas `db:seed` sur cette base (doublons). Procédure ci-dessous |
| D3 | Hébergeur (et service d'e-mail) | a) un serveur avec disque persistant ; b) plateforme gérée avec stockage objet | **a**, le plus simple à ce stade |
| D4 | Stockage S3/MinIO, que vous aviez reporté | a) rester sur disque persistant et sauvegardé ; b) brancher S3 avant ouverture | **a** si D3 = a. Les adaptateurs S3 existent mais ne sont pas appelés |
| D5 | Nom du produit : « Doublure » à l'écran, « Voxtrait » pour le projet | a) Doublure ; b) Voxtrait | Choisir avant les textes légaux. Pas de préférence technique |
| D6 | Export des extraits YouTube/Vimeo | a) assumer l'absence et l'annoncer ; b) l'ajouter | **a** : ne pas télécharger les flux de ces services |
| D7 | Questions juridiques : 15-17 ans, données collectées (nom, prénom, âge), délai de retrait de 72 h, durées de conservation | a) consulter un juriste ; b) rester en local | **a** avant toute ouverture ; garder 72 h en attendant |
| D8 | Enregistrement : la vidéo ne démarre pas seule, et le fichier s'arrête à la fin de la voix | a) démarrer la vidéo avec l'enregistrement et garder la coupe ; b) ne rien changer | **a** ; à faire avant I6 si retenue (effort S) |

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

## 5. Hors périmètre et prochaine action

**Hors périmètre de ce plan :** nouvelles fonctionnalités absentes du cahier des charges, téléchargement des flux YouTube/Vimeo, réécriture de l'historique dans `docs/`, dates et durées.

**Prochaine action conseillée :** répondre à D1, commiter et vérifier la CI (I1). Corriger ensuite I2, puis I3 à I5, et faire l'essai réel (I6). D3 et D7 peuvent avancer en parallèle : ils conditionnent la mise en ligne.
