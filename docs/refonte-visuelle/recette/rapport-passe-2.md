# Recette de la refonte visuelle — Doublure (Voxtrait)

Recettée par Zoé (Qualité, armure Test). Critères : R1 à R23 de `../direction.md` §6 et `../maquette.html`.
- **Passe 1** : 29/12/2026, verdict REFUSÉ (R3, anomalie ANO-1).
- **Passe 2 (cette version)** : 29/12/2026, après les corrections d'Inès. Rejeu des anomalies, du parcours principal, des critères restés ouverts, suites complètes. Le rapport de la passe 1 est conservé dans `rapport-passe-1.md` (même dossier).

## Verdict : VALIDÉ SOUS RÉSERVE

- **22 critères sur 23 conformes** (passe 1 : 20). Les 12 indispensables sont conformes, dont **R3** (la ligne longue tient au studio à 1280×720) et **R9** (cibles tactiles).
- **1 critère non rempli : R17** (souhaitable). Le saut de mise en page au chargement a disparu en émulation tactile (CLS 0,00 à 0,02), mais il reste de 0,28 à 0,30 sur une fenêtre de 360 px à la souris, et de 0,17 à 0,19 avec un titre d'extrait très long.
- **Aucune anomalie bloquante.** Anomalies **ouvertes : 3**. **ANO-7**, majeure et hors critères (nouvelle) : au studio, la réplique longue reste masquée à 1024×720, à 320×640, et dès environ 200 caractères à 1280×720. **ANO-2** (mineure, reste du saut au chargement) et **ANO-6** (mineure, largeur du tableau d'administration, le badge, lui, est réglé).
- Les 6 autres anomalies de la passe 1 (ANO-1, 3, 4, 5, et les points n° 3 et n° 5 de Samir) sont corrigées ou non reproduites.
- Suites : 1279 tests réussis, 24 parcours E2E sur 24, `tsc` 0 erreur, lint 0 erreur, build réussi. Un fichier de tests échoue pour une raison d'environnement (MinIO injoignable).
- Réserves nommées : ANO-7, R17 (partiel), icônes de R2 non mesurées, vrai micro et vrai téléphone jamais essayés (fiche en fin de rapport).

Pourquoi pas « refusé » alors que R17 n'est pas rempli : `direction.md` §6 classe R17 « souhaitable ». Si le client veut un refus strict à tout critère non rempli, le verdict devient REFUSÉ tant que ANO-2 reste ouverte (décision demandée au client).

## Environnement et version

| Élément | Valeur |
|---|---|
| Version recettée | Copie de l'arbre de travail `Voxtrait`, non commité, prise le 29/12/2026 vers 20:30, après les corrections d'Inès. Base : commit `689aa93`. 354 fichiers dans `src/` (autant que l'arbre). Même `package.json` et même `package-lock.json` que la passe 1. |
| Emplacement | `D:\RepoLaunch\recette-zoe2\app`, hors du dépôt |
| Services | Docker ne répond pas (`docker ps` reste sans réponse) et `C:` n'a que 1,8 Go libres : **aucun conteneur**, comme en passe 1. Postgres de `D:\postgres`, cluster à moi sur **5545**, bases `zoe_recette` (application, données de la passe 1 recopiées) et `zoe_test` (tests). Redis de WSL sur **6391**. |
| Application | Port 3200. Build de production pour le chargement, le studio et le parcours ; mode dev pour la mesure des lignes et les E2E (port 3150). |
| Navigateur | Chromium de Playwright, micro simulé (`--use-fake-device-for-media-stream`), émulation tactile à 360×640 (mesures « tactile ») ou souris sur fenêtre de 360 px. Aucun vrai micro, aucun vrai téléphone. |
| Isolement | Aucun appel aux conteneurs `voxtrait-*`, à la base `fandub`, ni aux services partagés (5432 toujours à l'écoute, intact). Les processus d'autres personnes (`npm run dev`, `test:e2e` en cours) n'ont pas été touchés ; mes E2E ont tourné sur 3150 pour ne pas entrer en collision avec leur port 3100. |
| Fin d'essai | Application, Postgres 5545 et Redis 6391 arrêtés ; copie `recette-zoe2` supprimée (voir compte rendu). |

**Dérogation à la consigne.** Les conteneurs demandés étaient impossibles (Docker injoignable). Méthode sans Docker déjà utilisée en passe 1, ports à moi.

**Données d'essai.** Pour mesurer la réplique, j'ai remplacé temporairement le texte de la ligne 2 du script « La scène du phare (recette Zoé) » (jusqu'à 260 caractères), puis rétabli le texte d'origine (142 caractères) ; idem pour un titre long. Tout dans ma base `zoe_recette`.

## Critères d'acceptation

Modes : **réel** (vraie application dans un vrai Chromium), **simulé** (micro factice, réseau retardé de 2 s, émulation tactile). Passe 2 : « rejoué » = refait le 29/12 sur l'état final ; « acquis » = résultat de la passe 1, non rejoué car aucun fichier corrigé n'y touche.

| N° | P | Critère | Résultat | Preuve et mode |
|---|---|---|---|---|
| R1 | I | Marge ≥ 16 px à 360 px (connexion, inscription, CGU) | **Conforme** | Rejoué : 16 / 16 px sur les trois pages. Réel. |
| R2 | I | Contrastes : texte ≥ 4,5:1 ; bordures de champ, focus, icônes utiles ≥ 3:1 ; deux thèmes | **Conforme, réserve icônes** | Passe 1 : texte et bordures de champ mesurés sur 12 pages (3,62:1 clair, 4,2:1 sombre). Rejoué : texte sur dégradé, mesuré sur les pixels réels du fond (texte rendu transparent) : boutons principaux 5,77 à 5,84:1, pastille « doubler » 5,80:1, clair et sombre. Contour de focus : 3 px, 5,65 à 6,17:1 en clair, 12,2 à 13,3:1 en sombre. **Non mesuré : icônes seules** (elles héritent la couleur du texte dans les boutons, non vérifié ailleurs). Réel. |
| R3 | I | Studio 1280×720, prise : vidéo entière, ligne active et « Arrêter » visibles sans défiler | **Conforme** (ANO-1 corrigée) | Rejoué, clair et sombre : ligne de 142 et de 146 caractères, bas du texte à y=632, barre de prise à partir de y≈636 (marge de 4 px), vidéo y 72–402, « Arrêter » y 602–653 ; rien ne recouvre la ligne (`elementFromPoint`). Build de production aussi (captures `studio-prise-longue-1280x720-*`). Limites : ANO-7. Réel, micro simulé. |
| R4 | I | Même chose à 360×640 | **Conforme, réserve** | Rejoué, clair et sombre : ligne de 142 et 146 car. entière (bas à y=424, barre à 489), vidéo entière, « Arrêter » visible. Réserve : navigateur émulé, pas un vrai téléphone. |
| R5 | I | Pendant la prise, seuls le point REC et le fondu de réplique bougent | **Conforme** | Rejoué, 1280 et 360, clair et sombre, après survol : seule `dbl-anneau` (point REC). Changement d'onglet non joué. Réel. |
| R6 | I | Mouvement réduit : aucun mouvement ni contenu retardé | **Conforme** | Rejoué : 6 écrans, 0 animation à 250 ms ; survol de carte `transform: none` ; studio en prise à 1280 et 360 : 0 animation. Parcours complet rejoué aussi en mouvement réduit. La maquette elle-même n'a pas été rejouée. Réel. |
| R7 | I | Clavier seul : focus visible, ordre du §4, jamais masqué | **Conforme** | Rejoué sur la barre haute connecté : à 360 px l'ordre de tabulation suit l'ordre visuel (marque, avatar, Se déconnecter, Bibliothèque, Importer, Mode scène), contour de 3 px partout, rien hors écran ; idem à 1280 px. Studio, connexion complète : acquis. Réel. |
| R8 | I | Aucun défilement horizontal de page à 360 px | **Conforme** | Rejoué : 16 pages, aucun débordement. Réel. |
| R9 | I | Cibles tactiles ≥ 44×44 px | **Conforme** (ANO-4 corrigée) | Rejoué, 16 pages, émulation tactile : 0 cible sous 44 px. Seuls restent deux liens dans une phrase (« Lire les CGU » 78×16, « l'import » 46×16), qui ne sont pas des liens de liste. Interrupteur « Mode scène » : 44×44 px à 360 px (il était 40×24). À 1280 px (souris) il fait 40×22, ce qui n'est pas visé par R9. Simulé (émulation tactile). |
| R10 | I | « Bibliothèque » sans `aria-current` sur connexion, mon espace, admin | **Conforme** | Rejoué : seulement présent sur la bibliothèque et l'extrait. Réel. |
| R11 | I | Suites vertes, aucun test modifié pour un libellé | **Conforme, réserve MinIO** | Voir « Suites de tests ». 8 fichiers de tests existants modifiés : 299 lignes ajoutées, 0 supprimée. Réel. |
| R12 | I | Texte de `/cgu`, `/demande-retrait`, nom affiché identiques avant/après | **Conforme (acquis)** | Non rejoué à l'identique : aucun fichier corrigé en passe 2 n'est une de ces pages. Mesure de contrôle : titres d'onglet « … — Doublure », nom inchangé ; longueurs de texte 1736 / 890 / 352 avec une méthode différente de la passe 1, donc non comparables à ses 1720 / 887 / 349. |
| R13 | I | Parcours importer → publier → doubler → exporter → partager | **Conforme** | Voir « Parcours principal ». Passe 1 : import, publication, partage, sauvegarde. Passe 2 : connexion → page extrait → prise → doublage exporté, quatre fois. Un vrai micro reste à essayer. |
| R14 | I | Dialogue admin : Tab ×10 puis Échap | **Conforme** | Rejoué : focus toujours dans le dialogue, Échap ferme, focus rendu à « Supprimer ». Réel. |
| R15 | I | Avant/après visiblement différents | **Conforme (acquis)** | `comparaison-*` de la passe 1. L'état final garde le bandeau en dégradé, les rayons et le bouton en dégradé (captures rejouées). |
| R16 | S | Bibliothèque 360×640 : haut de la première carte visible | **Conforme** | Rejoué : carte à y=561, 79 px visibles sur 640, anonyme et connecté (passe 1 : 538 et 589). La barre haute n'a plus que 2 lignes. Émulation. |
| R17 | S | Squelettes aux dimensions finales, pas de saut ; texte d'attente annoncé | **NON CONFORME en partie** (ANO-2) | Texte d'attente conforme (« Chargement des extraits… » en `role=status`, 25 squelettes ; « Chargement de l'extrait… », 3). CLS à 360 px, build de production, API retardée de 2 s : **tactile** 0,000 / 0,023 / 0,000 (bibliothèque / extrait / favoris) ; **souris** 0,295 / 0,298 / 0,283 ; passe 1 : 0,21 / 0,40 / 0,28. Titre d'extrait très long (126 caractères) : 0,19 à 360 px, 0,17 à 1280 px. À 1280 px avec titre court : 0,001 à 0,013. Réseau ralenti par un délai, pas un vrai réseau lent. |
| R18 | S | Cascade : dernière carte posée en ≤ 600 ms | **Conforme** | Rejoué : fin maximale 600 ms sur 20 cartes sur 20. Réel. |
| R19 | S | Favori : animation à l'ajout seulement | **Conforme** | Rejoué : `dbl-favori` à l'ajout, aucune au retrait. Réel. |
| R20 | S | Sans survol : pastille de lecture visible | **Conforme** | Rejoué en émulation tactile : pastille à opacité 1. Émulation. |
| R21 | S | Export réussi : pastille ✓ une fois, message et lien | **Conforme (réserve)** | Rejoué : message « Votre doublage est prêt… cliquez ici » et lien de téléchargement présents. La pastille animée n'a pas été revue (elle est déjà finie à la mesure) ; acquis de la passe 1. Réel, micro simulé. |
| R22 | S | `/admin/demandes-retrait` à 360 px : badge « En attente » entier | **Conforme** | Rejoué : badge x 229–326 sur 360, non tronqué, pas de débordement ; idem à 320 px et en sombre. Réel. |
| R23 | S | Mon espace : ordre du §4, trois états vides | **Conforme** | Rejoué : Bonjour, Mes imports, Mes derniers doublages, Mes favoris, Mon profil, dans l'ordre. États vides : acquis. Réel. |

Total : **22 conformes, 1 non conforme (R17), 0 non vérifié** (réserves ci-dessus). Passe 1 : 20 / 3 / 0.

## Parcours principal (rejoué sur l'état final)

Build de production, micro simulé. Chaque étape contrôlée par script, captures `v2-parcours-*`.

| Étape | 1280×720 | 360×640 | 1280 mvt réduit | 360 mvt réduit |
|---|---|---|---|---|
| 1. Bibliothèque anonyme (20 cartes, pas de débordement) | OK | OK | OK | OK |
| 2. Connexion (clavier : champ + Entrée) | OK | OK | OK | OK |
| 3. Page extrait (carte « phare » → studio) | OK | OK | OK | OK |
| 4. Activer le micro | OK | OK | OK | OK |
| 5. Prise de 4,5 s | OK | OK | OK | OK |
| 6. « Enregistrement terminé » | OK | OK | OK | OK |
| 7. Doublage exporté, lien de téléchargement | OK | OK | OK | OK |

Seule erreur de console : un **401 sur `/api/favoris?pageSize=50`** quand on est anonyme sur la bibliothèque. Sans effet visible ; non comparé à l'avant.

## Rejeu des anomalies de la passe 1

| Anomalie | État | Mesure (avant → après) |
|---|---|---|
| **ANO-1** réplique longue rognée, majeure (R3) | **Corrigée** | À 1280×720, ligne de 142 caractères : bas du texte 782 → 632, barre de prise à partir de 636. Clair, sombre, dev et production. Voisinage : voir ANO-7. |
| **ANO-2** saut au chargement à 360 px (R17), mineure | **Corrigée en partie, reste ouverte** | Tactile : 0,21 / 0,40 / 0,28 → 0,00 / 0,02 / 0,00. Souris sur fenêtre de 360 px : 0,30 / 0,30 / 0,28, soit pas d'amélioration. Cause relevée : la rangée « Bibliothèque · Importer · Mode scène » de la barre haute passe de 22 à 44 px de haut juste après le chargement, ce qui décale tout le contenu de 22 px. Titre très long : 0,17 à 0,19. |
| **ANO-3** barre haute sur 3 lignes à 360 px | **Corrigée** | 165 → 114 px, deux rangées. Hors critères : à **320 px** la barre fait **4 rangées, 210 px** connecté (`v2-barre-haute-320-light.png`). |
| **ANO-4** interrupteur trop petit (R9) | **Corrigée** | 40×24 → 44×44 px à 360 px tactile. |
| **ANO-5** « Refuser » neutre et collé à « Publier » | **Corrigée** | « Refuser » rouge plein, 113×44 px, séparateur et 22 px d'écart avec « Publier » (`v2-admin-imports-360-*`). |
| **ANO-6** badge de statut coupé à 360 px | **Badge corrigé, largeur à trancher** | « En attente de validation » entier (x 136–344, bord droit de la carte à 344, non tronqué). Mais le tableau fait toujours **928 px** de large dans une carte de 328 px (976 avant correction, 731 avant la refonte) : les actions (« Modifier »…) restent hors écran sans indice de défilement. Page sans débordement. |
| n° 3 Samir : la vidéo descend au chargement | Non reproduit (comme en passe 1) | Une fois la vidéo posée elle reste à y=202 (1280) ou 317 (360). |
| n° 5 Samir : dates sur trois lignes | **Corrigé** | Dates en `white-space: nowrap`, une ligne (« 29 décembre 2026 »). |

## Anomalies ouvertes

### ANO-7 — Réplique longue masquée par la barre de prise à d'autres tailles d'écran — MAJEURE (hors critères)
- **Version.** État final, build et dev du 29/12/2026.
- **Étapes.**
  1. Se connecter en membre, ouvrir « La scène du phare (recette Zoé) » (ligne 2 : 142 caractères, de 3,0 à 9,0 s).
  2. Fenêtre **1024×720** (ou 320×640). Activer le micro, démarrer, attendre 5 s.
- **Attendu.** La ligne active est lisible en entier sans défiler.
- **Obtenu.**
  - 1024×720, ligne de 142 caractères : la dernière ligne de texte passe sous la barre de prise, qui y compte deux rangées (haut de barre à y=593, texte jusqu'à 632). `v2-studio-prise-142car-1024x720-light.png`.
  - 320×640, 142 caractères : texte jusqu'à y=461, barre à partir de 462 : au ras, puis masqué dès 146 caractères (581).
  - 1280×720 : tient à 142 et 146 caractères, masquée à **200** (bas 732) et **260** (782). 360×640 : tient à 146, masquée à 200 (513 sur barre à 489) et 260 (603).
- **Fréquence.** Systématique. Le nombre de caractères d'une réplique n'est pas limité dans le produit. Contournement : défiler la page pendant la prise.
- **Pourquoi majeure.** Même défaut que ANO-1 (ligne à doubler illisible pendant la prise), sur des tailles hors R3 et R4 ; 1024 px est une largeur de portable ou de tablette courante.
- **Preuve.** `v2-studio-prise-{142,146,260}car-{1280x720,1024x720,360x640,320x640}-*.png`. Mesures par script (`elementFromPoint` au bas du texte).
- **À corriger par :** Karim ou Inès (`studio.css`, hauteur réservée au prompteur ou défilement interne). Marge actuelle à 1280×720 : 4 px.

### ANO-2 (reste) — Saut de mise en page au chargement sur fenêtre étroite à la souris — MINEURE
- **Étapes.** Fenêtre de 360×640 **sans émulation tactile**, ouvrir `/bibliotheque` (anonyme), un extrait ou `/mon-espace/favoris` (connecté), API retardée de 2 s.
- **Attendu.** Pas de saut (CLS < 0,1).
- **Obtenu.** CLS 0,30 / 0,30 / 0,28 : à environ 150 ms, la rangée basse de la barre haute passe de 22 à 44 px et le contenu descend de 22 px. Sans souris (tactile), 0,00 à 0,02.
- **Aussi.** Titre d'extrait très long : la grille vidéo descend de 84 px à l'arrivée du titre (CLS 0,17 à 1280 px, 0,19 à 360 px tactile). Inès l'avait signalé (la hauteur du titre n'est pas connue avant le chargement).
- **Fréquence.** Systématique dans ces conditions. Preuve : mesure `layout-shift` (journal `s53`), `v2-chargement-*`.

### ANO-6 (reste) — Tableau d'administration des extraits plus large qu'avant la refonte — MINEURE
Voir le tableau ci-dessus. Preuve : `v2-admin-extraits-tableau-360-light.png` et `-droite.png`, `avant-correction-admin-extraits-tableau-360.png`, `avant-admin-extraits-360.png`. À trancher par Sarah (colonnes plus étroites, ou indice de défilement).

## Écarts à la maquette (à part)

| Écart | Maquette | Appli réelle |
|---|---|---|
| E1 | Vidéo du studio de 666 px de large (`52vh·16/9`) à 1280×720. | 586 px, centrée (inchangé). |
| E2 | « Mode scène » en bouton à bordure. | Interrupteur, désormais 44×44 px à 360 px. |
| E3 | Barre haute sur deux lignes à 360 px. | **Conforme** depuis la correction (114 px). |
| E4 (nouveau) | Prompteur de la même largeur que la vidéo. | Prompteur plus large que la vidéo (écart voulu par Inès pour ANO-1, à confirmer par Sarah). Voir `v2-studio-prise-142car-1280x720-light.png`. |

## Observations hors critères

- **Page « doublage partagé ».** Elle écrit « Voxtrait » (le site affiche « Doublure ») et n'a ni barre haute ni « Doubler cet extrait ». Décisions de Sarah encore à prendre (non revues en passe 2).
- **Champs vides.** Connexion : deux champs invalides, un seul message. `/demande-retrait` : aucun `aria-invalid` (identique au code d'origine). Non revu.
- **Bouton « Ajouter un lien YouTube / Vimeo »** : à 360 px il est toujours décalé à droite des autres commandes (`v2-admin-extraits-360-light.png`).
- **« Refuser » en rouge plein, « Publier » en dégradé :** le bouton de refus est visuellement aussi saillant que l'action principale. À l'appréciation de Sarah.
- **Mode scène à 1280 px :** l'interrupteur y fait 40×22 px (souris), sans effet sur R9.

## Suites de tests (état final, copie `recette-zoe2`)

| Contrôle | Résultat |
|---|---|
| `vitest` (délai 60 s) | **1279 réussis, 2 ignorés** (1281 tests). **137 fichiers sur 138 réussis.** Échec : `st9.2-object-storage.integration.test.ts`, « MinIO/S3 injoignable (localhost:9000) », donc environnement, pas produit. Passe 1 : 1274. +5 tests ajoutés par Inès. |
| Parcours E2E (`playwright`, dev, port 3150, base `zoe_test`) | **24 sur 24**, 4,9 min |
| `tsc --noEmit` | 0 erreur |
| Lint (`src`, `e2e`, `scripts`) | 0 erreur, **2 avertissements** (`<img>` dans `ClipCard.tsx:76` et `VideoStage.tsx:74`), identiques à la référence. Le lint de la copie entière signale 20 avertissements, tous dans mes scripts d'essai (`zoe/`), pas dans le produit. |
| Build de production | Réussi (code 0). |
| Tests existants modifiés | 8 fichiers, **299 lignes ajoutées, 0 supprimée** : aucun test affaibli. Nouveaux fichiers de tests non suivis par git (`*.studio.test.tsx`, `classes.test.tsx`, `formulaires-refonte.test.tsx`). |

## Ce qui n'a pas été vérifié

| Point | Raison | Ce qu'il faudrait |
|---|---|---|
| Vrai micro, vrai téléphone | Chromium avec micro factice, émulation tactile | Fiche ci-dessous |
| Lecteur d'écran, Firefox, WebKit | Non disponibles | Un essai manuel |
| Contraste des icônes seules | Pas de mesure automatique fiable | Outil de contraste manuel |
| R5, changement d'onglet pendant une prise | Non joué | Un essai manuel |
| Réseau lent réel (R17) | Délai de 2 s simulé | Throttling réseau du navigateur |
| Décisions de modération et de retrait | Couvert par les E2E 24/24 ; non rejoué à la main | Parcours manuel si besoin |
| Maquette en mouvement réduit | Non rejouée | |
| R21, pastille ✓ ; R12 à l'identique de l'avant ; états vides de mon espace | Non rejoués en passe 2 (fichiers non touchés) | Rejeu si un doute naît |
| Moteur de rendu d'un vrai téléphone (barres du navigateur, hauteur réelle) | Émulation | Fiche ci-dessous |

## Reste à faire

1. **Karim ou Inès :** ANO-7 (réplique longue à 1024×720, 320×640 et au-delà de ~150 caractères). Idée : limiter la hauteur du prompteur avec défilement interne, ou plafonner la taille de police selon la longueur.
2. **Inès :** ANO-2 (la rangée basse de la barre haute ne doit pas changer de hauteur au chargement, y compris à la souris ; titre long).
3. **Sarah :** ANO-6 (largeur du tableau), E4 (prompteur élargi), « Refuser » vs « Publier », page de partage (décisions déjà notées).
4. **Zoé :** rejouer ANO-7, ANO-2 et R3/R4 après correction, avec les mêmes scripts.
5. **Vous :** essai avec le vrai micro et le vrai téléphone (fiche ci-dessous), puis dire s'il faut commiter et où.

## Fiche d'essai — vrai micro et vrai téléphone (5 minutes)

À faire sur le build de production, à noter conforme ou non pour chaque ligne. Extrait importé avec un script contenant **une réplique de plus de 100 caractères et une de plus de 180**.

**Ordinateur, vrai micro (Chrome ou Firefox), fenêtre plein écran :**
1. Ouvrir l'extrait. Cliquer « Activer le micro » et accepter. **Attendu :** le bouton devient « Démarrer l'enregistrement ».
2. Démarrer. **Attendu :** cadre rouge, point REC qui pulse, chrono qui avance.
3. Parler pendant 2 lignes dont la réplique de 100 à 150 caractères. **Attendu :** chaque ligne active se lit en entier, sans défiler ; seul le point REC bouge. (La réplique de plus de 180 caractères : noter si elle est coupée, c'est ANO-7.)
4. Arrêter. **Attendu :** « Enregistrement terminé » et un lecteur audio ; on s'entend dans la lecture.
5. « Générer et télécharger le doublage ». **Attendu :** doublage prêt, fichier téléchargé, voix audible dans le mp4.
6. « Partager ce doublage », ouvrir le lien en fenêtre privée. **Attendu :** vidéo avec la voix lue.
7. Réduire la fenêtre à environ 1024 px de large et refaire 2 et 3. **Attendu :** ligne toujours lisible (ANO-7 : probablement non).
8. Réduire à environ 360 px de large, à la souris, recharger la bibliothèque. **Attendu :** pas de saut de la page au chargement (ANO-2 : probablement un saut de 22 px).

**Vrai téléphone (écran de 360 à 412 px), même extrait :**
9. Refaire 1 à 4. **Attendu :** vidéo, ligne active et « Arrêter l'enregistrement » visibles ensemble, même avec les barres du navigateur ; la barre de prise ne cache pas la ligne.
10. Appuyer sur « Mode scène » du bout du doigt. **Attendu :** pas de faux appui (cible de 44×44 px).
11. Ouvrir la bibliothèque connecté, la recharger. **Attendu :** pastilles de lecture visibles sans survol ; pas de saut de page ; barre haute sur deux lignes.
12. Tourner le téléphone en paysage pendant une prise. **Attendu :** « Arrêter » reste atteignable.

Retour attendu : une ligne par numéro (conforme ou non, plus une capture si non conforme).

## Captures

Dossier `captures/` : 174 images, 1280 px, 1024 px, 360 px et 320 px, thèmes clair et sombre.
- **Passe 2 (préfixe `v2-`, 64 images) :**
  - `v2-studio-prise-{142,146,260}car-*` : ligne longue au studio, toutes tailles (ANO-1, ANO-7).
  - `v2-parcours-*` : parcours principal à 1280 et 360, en mouvement réduit aussi.
  - `v2-barre-haute-*` : barre haute (ANO-3, ANO-4).
  - `v2-admin-imports-*`, `v2-admin-extraits-*`, `v2-admin-extraits-tableau-360-*`, `v2-admin-retrait-badge-*` : ANO-5, ANO-6, R22.
  - `v2-chargement-*` : squelettes (ANO-2). `v2-biblio-360-*` : R16. `v2-carte-biblio-*`, `v2-mon-espace-1280.png`.
- **Avant correction, conservées :** `avant-correction-*` (ANO-1, ANO-3, ANO-5, ANO-6 tels qu'à la passe 1).
- **Écrasées par la passe 2 (état final) :** `studio-repos-*`, `studio-prise-*`, `studio-prise-longue-*`.
- **Autres :** celles de la passe 1 (`biblio-*`, `espace-*`, `import-*`, `admin-*`, `focus-*`, `comparaison-*`, `maquette-studio-*`, …) restent telles quelles.

Journaux bruts de la passe 2 : `journaux/` (`vitest.log`, `e2e.log`, `tsc.log`, `lint.log`, `build-fin.log`, `s50-ligne-longue.log`). Scripts d'essai Playwright réutilisables : `scripts/` (à lancer depuis une copie du projet, ports et chemins `D:\RepoLaunch\recette-zoe2\…` à adapter ; `s50` mesure la ligne longue, `s53` le chargement, `s55` le parcours principal). La copie de travail `recette-zoe2` a été supprimée à la fin. Les anciens journaux et scripts de la passe 1 sont dans `D:\RepoLaunch\recette-zoe\` (non touchés).
