# Recette de la refonte visuelle — Doublure (Voxtrait)

Recettée par Zoé (Qualité, armure Test). Critères : R1 à R23 de `../direction.md` §6 et `../maquette.html`.
- **Passe 1** : 29/12/2026, REFUSÉ (R3, ANO-1). Rapport : `rapport-passe-1.md`.
- **Passe 2** : 29/12/2026, VALIDÉ SOUS RÉSERVE, 3 anomalies ouvertes (ANO-7, ANO-2, ANO-6). Rapport : `rapport-passe-2.md`.
- **Passe 3 (cette version)** : 30/12/2026, après les corrections de Karim sur ANO-7, ANO-2 et ANO-6. Toutes les mesures sont **refaites par moi** sur une copie neuve ; je n'ai repris aucun chiffre de Karim.

## Verdict : VALIDÉ SOUS RÉSERVE

- **22 critères sur 23 conformes** (passe 2 : 22). Les 12 indispensables sont conformes, dont R3, R4, R5, R6 rejoués.
- **ANO-7 (majeure) : corrigée.** Réplique active entière, vidéo et « Arrêter » visibles ensemble dans les 12 combinaisons demandées (4 tailles × 40, 146 et 260 caractères), en clair et en sombre ; la vidéo ne bouge pas d'une réplique à l'autre.
- **R17 reste non conforme en partie : ANO-2 reste ouverte (mineure).** La barre haute ne change plus de hauteur (114 px à 360, 64 px à 1280, dès le premier rendu) et le saut au chargement passe de 0,28–0,30 à 0,02–0,04 à la souris (0,00–0,02 au toucher). Mais avec **un titre d'extrait de 120 caractères** (maximum autorisé à l'import) il reste de **0,16 à 0,18**, au-dessus du seuil de 0,1.
- **ANO-6 reste ouverte (mineure), en partie corrigée.** Badge entier, dates sur une ligne, indice de défilement présent. Largeur du tableau à 360 px : **743 px avec le catalogue réel (30 lignes), soit 12 px au-dessus du plafond de 731 px** ; 728 px seulement sur un échantillon de 4 lignes (celui de Karim). La largeur dépend du contenu.
- **Aucune anomalie bloquante.** Anomalies ouvertes : **2, mineures** (ANO-2 reste, ANO-6 reste).
- **Suites (relancées par moi, copie du 29/12 22:30)** : `vitest` 1288 réussis, 2 ignorés, 1 fichier en échec (MinIO injoignable, environnement) ; `tsc` 0 erreur ; lint 0 erreur, 2 avertissements ; build réussi ; E2E 24 sur 24.
- **Réserves nommées** : vrai micro et vrai téléphone jamais essayés ; R5, changement d'onglet non vérifiable ici ; R2, icônes seules non mesurées ; Firefox et Safari non vus.

Pourquoi pas « refusé » : aucun critère indispensable ni bloquante en défaut ; R17 est « souhaitable » dans `direction.md` §6. Si le client veut un refus strict à tout critère non rempli, le verdict reste REFUSÉ tant que le titre de 120 caractères saute (décision déjà demandée au client en passe 2, sans réponse).

## Environnement et version

| Élément | Valeur |
|---|---|
| Version recettée | Copie de l'arbre de travail `Voxtrait`, non commité, base `689aa93`, après les corrections de Karim. Dernière modification du code : 29/12 22:13 (`useSceneEnPrise.ts`, tests). **Les 356 fichiers de `src/` de la copie sont identiques (empreintes) à ceux de l'arbre**, 399 fichiers avec `e2e`, `prisma`, `scripts`. Les journaux de Karim étant postérieurs à ce dernier changement, je pouvais les reprendre ; j'ai préféré tout relancer. |
| Emplacement | `D:\RepoLaunch\recette-zoe3\app`, hors du dépôt (copie sans `.git`, `.next`, `.data`, `.trunk`). |
| Services | Docker injoignable, `C:` presque plein : aucun conteneur. Postgres de `D:\postgres`, cluster à moi sur **5546** (copie de mon cluster de la passe 1, bases `zoe_recette` et `zoe_test`), Redis de WSL sur **6392**, application sur **3210** (build de production), E2E sur 3160 (aussi sur le build). Jamais la base `fandub`, ni les conteneurs `voxtrait-*`, ni les ports des autres (5432 intact, `scripts/dev.mjs` et `e2e.mjs` d'autres personnes non touchés). |
| Navigateur | Chromium de Playwright, micro simulé (`--use-fake-device-for-media-stream`), émulation tactile à 360×640 (« tactile ») ou fenêtre de 360 px à la souris. Aucun vrai micro, aucun vrai téléphone. |
| Données d'essai | Dans ma base `zoe_recette` seulement : la réplique 2 du script « La scène du phare (recette Zoé) » est remplacée par un texte de 40, 142, 146 ou 260 caractères puis rétablie (142) ; le titre de l'extrait passe à 120 caractères le temps de la mesure puis est rétabli. |
| Fin d'essai | Voir « Compte rendu de fin d'essai » en bas. |

**Un faux départ à signaler.** Mon premier passage studio avait été fait sans être connecté (la session n'avait pas été enregistrée). Je l'ai rejoué en membre connecté ; ses journaux sont gardés sous `journaux/v3-*-visiteur.log`. Les résultats sont les mêmes ; seuls ceux du membre servent ci-dessous.

## Critères d'acceptation

Modes : **réel** (vraie application, build de production, vrai Chromium), **simulé** (micro factice, API retardée de 2 s, émulation tactile). « Rejoué P3 » = refait le 29–30/12 sur l'état final. « Acquis P2 » = résultat de la passe 2, non rejoué ; les corrections de Karim n'y touchent pas, sauf `app.css` (barre haute), dont j'ai contrôlé le voisinage (R8, R9, R10, R16).

| N° | P | Critère | Résultat | Preuve et mode |
|---|---|---|---|---|
| R1 | I | Marge ≥ 16 px à 360 px (connexion, inscription, CGU) | **Conforme (acquis P2)** | Passe 2 : 16 / 16 / 16 px. Aucune page n'a débordé en P3 (R8). |
| R2 | I | Contrastes (texte 4,5:1, champs et focus 3:1, deux thèmes) | **Conforme, réserve icônes (acquis P2)** | Mesures de la passe 2. Icônes seules non mesurées. |
| R3 | I | Studio 1280×720, prise : vidéo entière, ligne active, « Arrêter » visibles sans défiler | **Conforme** | Rejoué P3, ligne de 142 caractères, clair et sombre : vidéo, réplique et « Arrêter » visibles ensemble, rien ne recouvre le texte (`elementFromPoint`), marge texte/barre 107 px. Tailles voisines : voir ANO-7. `journaux/v3-s70-r3r4-142.log`. Réel, micro simulé. |
| R4 | I | Même chose à 360×640 | **Conforme, réserve** | Rejoué P3, 142 caractères, clair et sombre, tactile : tout visible, marge 90 px. Réserve : navigateur émulé, pas un vrai téléphone. |
| R5 | I | Pendant la prise, seuls point REC et fondu de réplique bougent ; survol, changement d'onglet | **Conforme, réserve onglet** | Rejoué P3, 1280×720 et 360×640, clair et sombre, en membre : seule animation active `dbl-anneau` (point REC), au repos de prise et après survol de 22 éléments (boutons, liens, lignes du script, à 1280). **Changement d'onglet non vérifié** : en navigation sans écran, ouvrir un autre onglet ne déclenche pas `visibilitychange` (relevé : aucun événement), donc le test ne prouve rien sur ce point. Réel. |
| R6 | I | Mouvement réduit : aucun mouvement ni contenu retardé | **Conforme** | Rejoué P3, mouvement réduit : 6 écrans (bibliothèque, connexion, mon espace, import, extrait, admin) à 1280 et 360 px : 0 animation à 250 ms ; survol de carte `transform: none` ; studio en prise à 1280 et 360 px : 0 animation. Les 20 éléments à opacité 0 de la bibliothèque à 1280 px sont les pastilles de lecture, cachées au repos par conception (`clip-appel`), pas du contenu retardé. Page « doublage partagé » en mouvement réduit non rejouée. La maquette non rejouée. Réel. |
| R7 | I | Clavier seul : focus visible, ordre du §4 | **Conforme (acquis P2)** | Non rejoué ; barre haute inchangée en ordre, mêmes éléments (relevé P3). |
| R8 | I | Aucun défilement horizontal de page à 360 px | **Conforme** | Rejoué P3 : 13 pages (visiteur, membre, admin), 0 débordement. `journaux/v3-s78-voisinage.log`. Réel (tactile émulé). |
| R9 | I | Cibles tactiles ≥ 44×44 px | **Conforme (réserve de méthode)** | Rejoué P3 sur 13 pages, mesure de la passe 2 : aucun bouton ni lien de liste sous 44 px. Restent le lien dans une phrase « Lire les CGU » (78×16, connu) et des cases à cocher dont le champ réel fait 20×20 (leur étiquette est plus grande). **Hors méthode de la passe 2 : les champs de saisie font 36 px de haut** (voir observations). Simulé (tactile). |
| R10 | I | « Bibliothèque » sans `aria-current` hors bibliothèque et extrait | **Conforme** | Rejoué P3 : `aria-current` seulement sur `/bibliotheque` et `/extraits/…`, absent des 11 autres pages. Réel. |
| R11 | I | Suites vertes, aucun test modifié pour un libellé | **Conforme, réserve MinIO** | Voir « Suites de tests ». Dans les tests existants, `git diff` ne montre aucune ligne supprimée (ajout dans `CatalogueAdminDashboard.test.tsx`, deux fichiers neufs). Réel. |
| R12 | I | Textes de `/cgu`, `/demande-retrait`, nom affiché identiques | **Conforme (acquis P2)** | Aucun fichier corrigé n'est une de ces pages. |
| R13 | I | Parcours importer → publier → doubler → exporter → partager | **Conforme** | Rejoué P3 : bibliothèque → connexion → extrait → prise → export → partage → page partagée sans compte, à 1280 et 360 px (voir « Parcours principal »). Import et publication : E2E 24/24 et passe 1. Un vrai micro reste à essayer. |
| R14 | I | Dialogue admin : Tab ×10 puis Échap | **Conforme (acquis P2)** | Non rejoué. |
| R15 | I | Avant/après visiblement différents | **Conforme (acquis P2)** | Captures de la passe 1. |
| R16 | S | Bibliothèque 360×640 : haut de la première carte visible | **Conforme** | Rejoué P3 : carte à y=561, 79 px visibles sur 640 (comme en P2), barre haute 114 px. Émulation. |
| R17 | S | Squelettes aux dimensions finales, pas de saut ; texte d'attente annoncé | **NON CONFORME en partie** (ANO-2 reste) | Texte d'attente conforme (« Chargement des extraits… », « Chargement de l'extrait… », « Chargement de vos favoris… » en `role=status`). CLS à 360 px, build de production, API retardée de 2 s, deux essais chacun : **souris** 0,032 / 0,036 / 0,021 (bibliothèque / extrait / favoris), **tactile** 0,000 / 0,023 / 0,000. **Titre de 120 caractères : 0,175 souris, 0,163 tactile à 360 px ; 0,166 à 1280 px.** Voir ANO-2. Simulé (API retardée). |
| R18 | S | Cascade : dernière carte posée en ≤ 600 ms | **Conforme (acquis P2)** | Non rejoué. Observation de contrôle sans valeur de preuve : 15 animations encore en cours 600 ms après `load`, 0 à 1,5 s ; la mesure de P2 part du début de la cascade, non refaite. |
| R19 | S | Favori : animation à l'ajout seulement | **Conforme (acquis P2)** | Non rejoué. |
| R20 | S | Sans survol : pastille de lecture visible | **Conforme** | Rejoué P3 en tactile à 360 px (mouvement réduit) : aucun élément à opacité 0 sur la bibliothèque, pastilles visibles. Émulation. |
| R21 | S | Export réussi : pastille ✓ une fois, message et lien | **Conforme (réserve)** | Rejoué P3 : message « Votre doublage est prêt… cliquez ici » et lien présents ; le fichier téléchargé est un vrai MP4 (HTTP 200, 123 à 148 Ko, `ftyp`). La pastille animée n'a pas été revue. Réel, micro simulé. |
| R22 | S | `/admin/demandes-retrait` à 360 px : badge entier | **Conforme (acquis P2)** | Page sans débordement, barre 114 px (P3). Badge non remesuré. |
| R23 | S | Mon espace : ordre du §4, trois états vides | **Conforme (acquis P2)** | Page chargée sans débordement ni cible sous 44 px en P3 ; ordre non rejoué. |

Total : **22 conformes, 1 non conforme en partie (R17), 0 non vérifié** (réserves ci-dessus ; R5 est conforme sur ce qui a pu être joué). Passe 2 : 22 / 1 / 0.

## Rejeu des trois anomalies

### ANO-7 — Réplique longue masquée à la prise : **CORRIGÉE**

Mode : membre connecté, build de production, micro simulé, 5 s de prise puis 11 s d'échantillonnage toutes les 250 ms (46 relevés par cas). Pour chaque relevé : bas du texte contre haut de la barre de prise, texte coupé par un parent ou recouvert, vidéo dans l'écran, « Arrêter » entier et cliquable (`elementFromPoint`), débordement horizontal.

| Fenêtre | 40 car. | 146 car. | 260 car. |
|---|---|---|---|
| 1280×720 | tout visible, marge 107 px, texte 43,5 px | tout visible, 107 px, 43,5 px | tout visible, **42 px**, 41,5 px |
| 1024×720 | tout visible, 102 px, 34,8 px | tout visible, 102 px, 34,8 px | tout visible, 42 px, 32,8 px |
| 360×640 | tout visible, 90 px, 26 px | tout visible, 90 px, 26 px | tout visible, 90 px, **20 px** |
| 320×640 | tout visible, 90 px, 26 px | tout visible, **38 px**, 24 px | tout visible, **37 px**, **18 px** |

- **Thème sombre** : 146 caractères aux 4 tailles et 260 caractères à 1280×720 et 360×640 : tout visible, mêmes marges. 142 caractères (R3, R4) en clair et en sombre : tout visible.
- **La vidéo ne saute pas** : sur les 46 relevés de chaque cas (4 répliques successives), le haut, la gauche, la largeur et la hauteur de la vidéo ne varient pas (écart 0 px).
- **Ce que voit l'utilisateur** (à montrer à Sarah) : la vidéo est dimensionnée sur la plus longue réplique du script, donc plus petite avec une réplique longue (à 1280×720, 146 caractères : 442 px de large ; 260 caractères : 320 px, contre 666 px sur la maquette). La réplique suivante disparaît quand la place manque (260 caractères à 1280, 1024 et 320 ; 146 caractères à 320). Le texte ne rétrécit qu'en dernier recours.
- **La page défile toute seule** au démarrage de la prise (130 px à 1280 et 1024, 309 px à 360, 408 à 434 px à 320 en membre, 338 en visiteur) pour amener la scène en haut (`useSceneEnPrise.ts:130`) : la barre haute sort alors de l'écran à 360 px. Ce n'est pas un défilement demandé à l'utilisateur ; je le signale car il n'est pas dans la maquette.
- **Au repos**, à toutes les tailles mesurées, le bouton « Activer le micro » est sous la ligne de flottaison (il faut défiler pour le trouver) ; « Démarrer » est visible une fois le micro activé et la page remontée. Non comparé à l'avant.
- **Écart avec le compte rendu de Karim** : il annonce 22 px à 360×640 pour 260 caractères ; je mesure 20 px (membre connecté, tactile). Sans conséquence sur la lisibilité de la règle (texte entier visible).
- Preuves : `v3-studio-prise-{40,142,146,260}car-{1280x720,1024x720,360x640,320x640}-{light,dark}.png` (les combinaisons mesurées), `journaux/v3-s70-clair.log`, `v3-s70-sombre.log`, `v3-s70-r3r4-142.log`.
- Hors demande, **non rejoué** : réplique de 700 et 1000 caractères, paysage 640×360, vidéo YouTube, vidéo en pause (Karim les mentionne ; limites au-delà de 260 caractères).

### ANO-2 — Saut de mise en page : **corrigée en partie, reste ouverte (mineure)**

**Barre haute** (bibliothèque, API retardée de 1,5 s, relevé toutes les 40 ms pendant 4 s) : hauteur identique du premier rendu à l'état final, **114 px à 360 px et 64 px à 1280 px**, visiteur et connecté, souris et tactile (6 cas). Aucun débordement horizontal. Une seule oscillation résiduelle : à 1280 px, connecté, la zone du compte passe de 22 à 44 px de haut pendant le chargement (CLS 0,008, sans effet sur la hauteur de la barre). Preuve : `v3-barre-haute-*.png`, `journaux/v3-s74-barre.log`.

**CLS à 360 px** (build de production, API retardée de 2 s, deux essais identiques) :

| Page | Souris (avant : 0,30 / 0,30 / 0,28) | Tactile |
|---|---|---|
| `/bibliotheque` (R17) | **0,032** | **0,000** |
| un extrait | **0,036** | **0,023** |
| `/mon-espace/favoris` | **0,021** | **0,000** |
| extrait, **titre de 120 caractères** | **0,175** (reste) | **0,163** (reste) ; 0,166 à 1280 px |

- Cause du reste : la grille vidéo descend de 206 px quand le titre long arrive (`DIV.stu-grille 287→493`), car sa hauteur n'est pas connue avant le chargement (squelette d'une ligne). Karim annonce 0,13 : je mesure 0,16 à 0,18 avec un titre de 120 caractères (le maximum de l'import).
- Preuves : `v3-chargement-{biblio,extrait,favoris}-360-{souris,tactile}.png`, `journaux/v3-s73-cls.log`, `v3-s73-cls-titre120.log`.
- Réserve : réseau ralenti par un délai, pas un vrai réseau lent.

### ANO-6 — Tableau d'administration des extraits à 360 px : **corrigée en partie, reste ouverte (mineure)**

| Contrôle | Résultat |
|---|---|
| Largeur du tableau à 360 px, catalogue réel de ma base (30 lignes), tactile et souris | **743 px** (carte de 328 px) : **12 px au-dessus du plafond de 731 px** (passe 2 : 928 px). Même valeur à 320 px (carte de 288 px). |
| Même page, 4 premières lignes seulement (échantillon de Karim) | 728 px : le plafond est tenu. |
| Cause de l'écart | La colonne « Titre » passe de 96 à 111 px selon le contenu (ici « Extrait de test #10 » et sa ligne d'origine) ; « Statut » 224, « Source » 59, « Ajouté le » 132, « Actions » 216 ne changent pas. La largeur dépend donc des données ; un mot long sans espace dans un titre l'élargirait encore (non essayé). |
| Badge « En attente de validation » | **Entier** : 208×22 px, non tronqué, dans sa cellule, en clair et en sombre, à 360 et 320 px. |
| Dates | Sur **une seule ligne** (`white-space: nowrap`, une seule boîte de texte par date). |
| Indice de défilement | **Présent** : « Faites défiler le tableau vers la droite pour voir les actions → », visible à 360 px ; masqué à 1280 px (le tableau y tient dans sa carte). À 320 px il est affiché mais sous le premier écran (barre haute et filtres au-dessus). |
| Défilement | Le tableau défile dans sa carte, pas la page (débordement de la page : 0). Après défilement à droite : « Retirer », « Modifier », « Script » entièrement visibles, 71, 80 et 65 px de large, **44 px de haut en tactile**, 33 px à la souris. |

Preuves : `v3-admin-extraits-tableau-{360,320}-{tactile,souris}-{gauche,droite}.png`, `journaux/v3-s75-admin.log`.

## Parcours principal (rejoué sur l'état final)

Build de production, micro simulé, membre créé à la passe 1. Chaque étape contrôlée par script (`scripts/s76.mjs`), captures `v3-parcours-*`.

| Étape | 1280×720 | 360×640 tactile |
|---|---|---|
| 1. Bibliothèque en visiteur (20 cartes, pas de débordement) | OK | OK |
| 2. Connexion (clavier : champs + Entrée), retour à la bibliothèque, session ouverte (nom et « Se déconnecter » dans l'en-tête) | OK | OK |
| 3. Page extrait (carte « phare » → studio) | OK | OK |
| 4. Activer le micro | OK | OK |
| 5. Prise de 4,5 s (chrono 00:04 / 05:00) | OK | OK |
| 6. « Enregistrement terminé » | OK | OK |
| 7. Export : message « Votre doublage est prêt », lien ; fichier téléchargé : MP4 valide (HTTP 200, 140 Ko / 142 Ko) | OK | OK |
| 8. « Partager ce doublage » puis « Copier le lien » : `/doublage/doublage-…` | OK | OK |
| 9. Lien ouvert dans un contexte **sans compte** : vidéo chargée (4,6 à 6,0 s), titre « La scène du phare … — doublage », aucun débordement | OK | OK |

Seule erreur de console : un **401 sur `/api/favoris?pageSize=50`** quand on est visiteur sur la bibliothèque. Sans effet visible ; déjà relevé en passe 2, non comparé à l'avant.

La connexion depuis le lien « Se connecter » de la bibliothèque renvoie à la **bibliothèque**, pas à « Mon espace » (retour à la page d'origine) : comportement cohérent, noté pour ne pas le prendre pour un échec.

## Suites de tests (relancées par moi sur la copie, nuit du 29 au 30/12)

| Contrôle | Résultat |
|---|---|
| `vitest` (délai 60 s) | **1288 réussis, 2 ignorés** (1290 tests), **138 fichiers sur 139 réussis**. Échec : `st9.2-object-storage.integration.test.ts`, « MinIO/S3 injoignable (localhost:9000) » : environnement, pas produit. Karim : 1287 réussis, 3 ignorés, 2 fichiers en échec (dont `panne.integration.test.ts`, délai dépassé sous charge) ; je ne retrouve pas ce second échec. Journal : `journaux/v3-vitest.log`. |
| Parcours E2E (`playwright`, **sur le build de production**, port 3160, base `zoe_test`) | **24 sur 24**, 2,3 min. `journaux/v3-e2e.log`. |
| `tsc --noEmit` | 0 erreur (`v3-tsc.log`) |
| Lint (`src`, `e2e`, `scripts`) | 0 erreur, **2 avertissements** (`<img>` dans `ClipCard.tsx:76` et `VideoStage.tsx:74`), identiques à la référence. Karim annonce 11 avertissements : il lintait aussi `docs/` (mes scripts d'essai). |
| Build de production | Réussi (code 0), `journaux/v3-build.log` |
| Tests existants modifiés | Aucune ligne supprimée dans les tests existants ; un ajout à `CatalogueAdminDashboard.test.tsx`, nouveaux fichiers `ScenePrise.test.tsx` et `VoiceRecorder.studio.test.tsx` (non suivis par git). Aucun test affaibli. |

## Anomalies ouvertes

### ANO-2 (reste) — Saut de mise en page au chargement d'un extrait à titre long — MINEURE
- **Version.** Copie du 29/12/2026, build de production.
- **Étapes.** Donner à un extrait un titre de 120 caractères ; fenêtre de 360×640 (souris ou tactile) ou 1280×720 ; ouvrir l'extrait avec l'API retardée de 2 s.
- **Attendu.** Pas de saut (CLS < 0,1), squelettes aux dimensions finales.
- **Obtenu.** CLS 0,175 (souris, 360), 0,163 (tactile, 360), 0,166 (1280). La grille vidéo descend de 206 px (360) ou 84 px (1280) à l'arrivée du titre.
- **Fréquence.** Systématique avec un titre qui passe sur plusieurs lignes ; sans effet avec un titre court (0,02 à 0,04).
- **Preuve.** `journaux/v3-s73-cls-titre120.log`, `v3-chargement-extrait-360-*.png` (titre court).
- **À corriger par :** Inès ou Karim (réserver la hauteur du titre dans le squelette, ou le titre limité à 2 lignes dans le studio).

### ANO-6 (reste) — Tableau des extraits de 743 px à 360 px avec le catalogue réel — MINEURE
- **Étapes.** Connexion en administrateur, `/admin/extraits` à 360 px, catalogue de 30 extraits.
- **Attendu.** Tableau de 731 px au plus.
- **Obtenu.** 743 px (+12 px) ; 728 px sur 4 lignes. Largeur dépendante du titre le plus large ; badge, dates et indice sont conformes.
- **Fréquence.** Systématique avec ce catalogue. Contournement : défiler le tableau dans sa carte (indice présent).
- **Preuve.** `v3-admin-extraits-tableau-360-*.png`, `journaux/v3-s75-admin.log`.
- **À trancher par :** Sarah (le plafond de 731 px est-il une exigence, ou seulement « pas pire qu'avant la refonte » ?). Si c'est une exigence : Karim (resserrer la colonne « Actions » de 216 px ou « Statut » de 224 px).

## Écarts à la maquette (à part)

| Écart | Maquette | Appli réelle |
|---|---|---|
| E1 | Vidéo du studio de 666 px de large à 1280×720. | **Dépend de la réplique la plus longue du script** : 587 px avec 40 caractères, 442 px avec 146 caractères, 320 px avec 260 caractères. |
| E2 | « Mode scène » en bouton à bordure. | Interrupteur, 44×44 px à 360 px (inchangé). |
| E3 | Barre haute sur deux lignes à 360 px. | **Conforme**, 114 px dès le premier rendu. |
| E4 | Prompteur de la même largeur que la vidéo. | Prompteur beaucoup plus large que la vidéo avec une réplique longue (à 1280×720, 260 caractères : prompteur de 876 px, vidéo de 320 px). À confirmer par Sarah. |
| E5 (nouveau) | La page ne bouge pas pendant la prise. | Elle défile d'elle-même au démarrage de la prise (130 à 434 px) ; la barre haute sort de l'écran à 360 px. À confirmer par Sarah. |
| E6 (nouveau) | Réplique suivante toujours affichée sous la réplique active. | Masquée quand la place manque (146 caractères à 320×640 ; 260 caractères à 1280, 1024 et 320). |

## Observations hors critères

- **Champs de saisie de 36 px de haut** à 360 px tactile (connexion, inscription, import, filtre admin) : sous 44 px. La mesure de R9 des passes précédentes ne comptait pas les champs ; à trancher par Sarah si R9 doit les couvrir.
- **Page « doublage partagé ».** Elle écrit « Voxtrait » (« Un redoublage amateur réalisé sur Voxtrait ») alors que le site affiche « Doublure », et n'a ni barre haute ni « Doubler cet extrait ». Décisions de Sarah encore à prendre.
- **Bouton « Ajouter un lien YouTube / Vimeo »** décalé à droite des autres commandes à 360 px (passe 2, non revu).
- **« Refuser » en rouge plein, « Publier » en dégradé :** à l'appréciation de Sarah (passe 2).
- **401 sur `/api/favoris`** pour un visiteur (voir parcours).

## Ce qui n'a pas été vérifié

| Point | Raison | Ce qu'il faudrait |
|---|---|---|
| Vrai micro, vrai téléphone | Chromium avec micro factice, émulation tactile | Fiche ci-dessous |
| R5, changement d'onglet pendant une prise | Le navigateur sans écran ne déclenche pas `visibilitychange` | Essai manuel (fiche, point 7) |
| Réplique de plus de 260 caractères, paysage, YouTube, vidéo en pause | Hors demande (Karim les a mesurés ; non rejoués) | Rejeu des scripts |
| Thème sombre pour 40 et 260 caractères à 1024 et 320 px | Demandé « au moins 146 » ; 146 fait aux 4 tailles | — |
| Lecteur d'écran, Firefox, Safari | Non disponibles | Essai manuel |
| Contraste des icônes seules (R2) | Pas de mesure automatique fiable | Outil de contraste |
| Réseau lent réel (R17) | Délai de 2 s simulé | Throttling du navigateur |
| Critères « acquis P2 » (R1, R2, R7, R12, R14, R15, R18, R19, R22, R23) | Fichiers non touchés par les corrections | Rejeu si un doute naît |

## Reste à faire

1. **Inès ou Karim :** ANO-2 (titre long : réserver sa hauteur ou le limiter à 2 lignes dans le studio).
2. **Sarah :** ANO-6 (le plafond de 731 px est-il une exigence ?), E1, E4, E5, E6 (vidéo plus petite avec une réplique longue, page qui défile seule, prompteur plus large que la vidéo, réplique suivante masquée), champs de 36 px, page de partage.
3. **Vous :** essai avec le vrai micro et le vrai téléphone (fiche ci-dessous), puis dire s'il faut commiter et où ; réponse au client sur le refus strict (R17).
4. **Zoé :** rejouer ANO-2 et ANO-6 après correction avec `scripts/s73.mjs titre-long` et `scripts/s75.mjs`.

## Fiche d'essai — vrai micro et vrai téléphone (5 minutes)

À faire sur le build de production, à noter conforme ou non pour chaque ligne. Extrait importé avec un script contenant **une réplique de plus de 100 caractères et une de plus de 180**.

**Ordinateur, vrai micro (Chrome ou Firefox), fenêtre plein écran :**
1. Ouvrir l'extrait. Cliquer « Activer le micro » et accepter. **Attendu :** le bouton devient « Démarrer l'enregistrement ».
2. Démarrer. **Attendu :** cadre rouge, point REC qui pulse, chrono qui avance ; la page peut défiler seule d'un cran.
3. Parler pendant 2 lignes dont la réplique de 100 à 150 caractères puis celle de plus de 180. **Attendu :** chaque ligne active se lit en entier, sans défiler à la main ; la vidéo reste visible et ne saute pas à la réplique suivante ; seul le point REC bouge.
4. Arrêter. **Attendu :** « Enregistrement terminé » et un lecteur audio ; on s'entend dans la lecture.
5. « Générer et télécharger le doublage ». **Attendu :** doublage prêt, fichier téléchargé, voix audible dans le mp4.
6. « Partager ce doublage », ouvrir le lien en fenêtre privée. **Attendu :** vidéo avec la voix lue.
7. **Pendant une prise, changer d'onglet puis revenir.** **Attendu :** la prise continue, rien ne bouge d'autre que le point REC (R5, point non vérifié ici).
8. Réduire la fenêtre à environ 1024 px de large et refaire 2 et 3. **Attendu :** ligne lisible en entier, « Arrêter » visible (ANO-7 corrigée).
9. Réduire à environ 360 px de large, à la souris, recharger la bibliothèque, puis ouvrir un extrait dont le titre fait plus de 100 caractères. **Attendu :** pas de saut sur la bibliothèque ; sur l'extrait, noter si la vidéo descend de plusieurs lignes à l'arrivée du titre (ANO-2 : probablement oui).

**Vrai téléphone (écran de 360 à 412 px), même extrait :**
10. Refaire 1 à 4. **Attendu :** vidéo, ligne active et « Arrêter l'enregistrement » visibles ensemble, même avec les barres du navigateur ; la barre de prise ne cache pas la ligne.
11. Appuyer sur « Mode scène » du bout du doigt. **Attendu :** pas de faux appui (cible de 44×44 px).
12. Ouvrir la bibliothèque connecté, la recharger. **Attendu :** pastilles de lecture visibles sans survol ; pas de saut ; barre haute sur deux lignes.
13. Tourner le téléphone en paysage pendant une prise. **Attendu :** « Arrêter » reste atteignable.

Retour attendu : une ligne par numéro (conforme ou non, plus une capture si non conforme).

## Captures

Dossier `captures/` (préfixe `v3-`, 52 images de la passe 3 ; celles des passes 1 et 2 sont conservées).
- `v3-studio-prise-{40,142,146,260}car-{1280x720,1024x720,360x640,320x640}-{light,dark}.png` : ANO-7, R3, R4 (seules les combinaisons mesurées existent). À montrer en priorité : `…-260car-320x640-light.png` et `…-260car-1280x720-light.png` (cas les plus serrés), `…-146car-1024x720-dark.png`.
- `v3-admin-extraits-tableau-{360,320}-{tactile,souris}-{gauche,droite}.png` : ANO-6.
- `v3-chargement-{biblio,extrait,favoris}-360-{souris,tactile}.png` : squelettes (ANO-2, R17).
- `v3-barre-haute-{360,1280}-{visiteur,connecte}[-tactile].png` : ANO-2, barre haute.
- `v3-parcours-{1,2,3,5,7,9}-*-{1280,360}.png` : parcours principal.

Journaux : `journaux/v3-*` (mesures studio, CLS, barre haute, admin, parcours, voisinage, et `vitest`, `tsc`, `lint`, `e2e`, `build`). Scripts réutilisables : `scripts/lib3.mjs`, `login3.mjs`, `s70` (studio), `s71` (R5/R6), `s72` (opacité en bibliothèque), `s73` (CLS), `s74` (barre haute), `s75` et `s77` (tableau admin), `s76` (parcours), `s78` (voisinage). Ils visent `D:\RepoLaunch\recette-zoe3` et le port 3210 : à adapter pour une autre copie.

## Compte rendu de fin d'essai

- **Arrêtés (les miens seulement)** : l'application (port 3210) et son worker, le serveur des E2E (3160), Postgres 5546 (`pg_ctl stop`), Redis 6392 (`shutdown nosave`), les navigateurs d'essai. Contrôle après coup : plus aucun processus ni port 3210, 3160, 5546, 6392 ; le port 5432 du Postgres partagé est resté à l'écoute.
- **Retiré** : la copie `D:\RepoLaunch\recette-zoe3` (application, cluster Postgres, médias, sessions, journaux bruts). `D:\RepoLaunch\recette-zoe` (passe 1) n'a été que lue, puis laissée telle quelle. Aucune base `fandub`, aucun conteneur, aucun service d'autres personnes touché.
- **Écrit dans le dépôt** : uniquement `docs/refonte-visuelle/recette/` (ce rapport, `rapport-passe-2.md` copie de la version précédente, `scripts/`, `captures/v3-*`, `journaux/v3-*`). Aucun commit.
