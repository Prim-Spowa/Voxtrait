# Recette de la refonte visuelle — Doublure (Voxtrait)

Recettée le 29/12/2026 par Zoé (Qualité, armure Test). Critères : R1 à R23 de `../direction.md` §6 et `../maquette.html`.

## Verdict : REFUSÉ

**Un critère indispensable n'est pas rempli : R3** (anomalie ANO-1, majeure). Au studio, à 1280×720, une réplique longue (142 caractères) est rognée par la barre de prise pendant l'enregistrement.

Le reste est conforme ou ne gêne que peu :
- 20 critères sur 23 conformes, dont R13, le parcours complet importer → publier → doubler → exporter → partager. Quatre d'entre eux avec réserve : R2 (mesure partielle), R4 (navigateur émulé), R11 (MinIO injoignable), R16 (marge faible).
- 3 non conformes : R3 (indispensable), R9 et R17 (souhaitables).
- Aucune fonction perdue. Aucun plantage ni perte de données. Aucun débordement de page à 360 px sur 16 pages.
- Les suites existantes sont vertes : 1274 tests, 24 parcours E2E sur 24, `tsc` à 0 erreur, lint sans erreur, build réussi.

La correction d'ANO-1 est localisée au studio (`studio.css`). Il suffira de rejouer R3 et R4 après correction. Voir « Reste à faire ».

## Environnement et version

| Élément | Valeur |
|---|---|
| Version recettée | Copie de `Voxtrait` non commitée, prise le 29/12/2026. Base : commit `689aa93` ; 175 fichiers de `src/` diffèrent de ce commit, donc le changement y est. |
| Emplacement | `D:\RepoLaunch\recette-zoe\app`, hors du dépôt |
| Services | Docker ne répond pas et `C:` était plein (118 Mo libres) : **aucun conteneur**. Postgres de `D:\postgres` sur 5544, bases `zoe_recette` (application) et `zoe_test` (tests). Redis de WSL sur 6390. |
| Application | Port 3200. Mode dev pour les essais navigateur (les vidéos de démonstration ne se lisent qu'en dev), puis build de production pour les derniers contrôles. Port 3201 : version « avant » (commit `689aa93`) pour la comparaison. |
| Données | `npm run db:seed` sur la base neuve. Comptes créés par l'interface : `membre.zoe@recette.test` et `admin.zoe@recette.test` (promu par `npm run admin:promouvoir`). Mot de passe : choisi à la création des comptes, jamais versionné ; les scripts le lisent dans la variable d’environnement `RECETTE_MDP`. |
| Navigateur | Chromium de Playwright, micro simulé (`--use-fake-device-for-media-stream`). Émulation tactile à 360×640. Aucun vrai micro, aucun vrai téléphone. |
| Isolement | Aucun appel aux conteneurs `voxtrait-*`, à la base `fandub`, ni aux services partagés (5432 et 6379 toujours à l'écoute, intacts). |
| Fin d'essai | Applications 3200, 3201 et 3100, worker, Chromium, Postgres et Redis à moi arrêtés. Aucun processus `next` ne reste à l'écoute. |

**Incident d'environnement.** Mon Postgres a planté à 19:35, après la fin de `vitest` (message Windows « could not reserve shared memory »), et a bloqué l'application en 503. Je l'ai relancé : les données étaient intactes, deux comptes et 30 extraits. Ce n'est pas un défaut du produit. Les essais ont été rejoués ensuite.

**Dérogation à la consigne.** Les conteneurs demandés n'étaient pas possibles (Docker injoignable). J'ai repris la méthode sans Docker déjà utilisée pour cette recette. Les ports demandés ont été respectés.

## Critères d'acceptation

Modes : **réel** (vraie application dans un vrai Chromium), **simulé** (micro factice, réseau retardé de 2 s, émulation tactile).

| N° | Critère (reformulé si besoin) | Résultat | Preuve et mode |
|---|---|---|---|
| R1 | Marge ≥ 16 px à 360 px sur connexion, inscription, CGU | **Conforme** | Mesuré : 16 / 16 px à gauche et à droite sur les trois pages. Réel. |
| R2 | Contrastes : texte ≥ 4,5:1 ; bordures de champ et focus ≥ 3:1, deux thèmes | **Conforme pour le texte et les bordures ; reste non vérifié** | 12 pages × 2 thèmes, mesure automatique : 0 texte sous le seuil. Seul résultat sous le seuil : le texte de repli de la balise `<video>`, jamais affiché. Bordures de champ : 3,62:1 en clair, 4,2:1 en sombre. Contour de focus : 3 px plein (`focus-champ-*.png`). Non vérifié : texte sur fond dégradé (bandeau d'accueil, boutons principaux, exclus de la mesure), icônes, rapport de contraste exact du contour de focus. Réel. |
| R3 | Studio 1280×720, prise en cours : vidéo entière, ligne active et « Arrêter » visibles sans défiler | **NON CONFORME** (ANO-1) | Avec la ligne courte (27 car.), tout tient. Avec la ligne de 142 caractères, « …portent encore loin au-delà des vagues. » est masqué : `studio-prise-longue-1280x720-light.png`, même constat en sombre. « Arrêter » reste visible (y 652–703). Réel, micro simulé. |
| R4 | Même chose à 360×640 | **Conforme, réserve** | Prise avec la ligne longue : 6 lignes entières, vidéo à y=0, « Arrêter » visible (`studio-prise-longue-360x640-light.png` et `-dark.png`). Réserve : navigateur émulé, pas un vrai téléphone dont les barres réduisent la hauteur. |
| R5 | Pendant la prise, seuls le point REC et le fondu de réplique bougent | **Conforme** | `document.getAnimations()` pendant la prise et après survol : uniquement `dbl-anneau` (point REC), aux deux tailles et aux deux thèmes. Changement d'onglet non joué. Réel. |
| R6 | Mouvement réduit : aucun mouvement ni contenu retardé | **Conforme** | 6 écrans réels (bibliothèque, connexion, mon espace, import, studio avec prise, admin imports) : 0 animation, carte survolée avec `transform: none`. La maquette elle-même n'a pas été rejouée. |
| R7 | Clavier seul : focus visible, ordre du §4, jamais masqué | **Conforme** | Bibliothèque (22 Tab) et connexion (12 Tab) : focus visible partout, rien de masqué. L'anneau est posé sur le conteneur du champ (`champ-boite`). Studio : Retour → Signaler → favori → vidéo, puis Entrée sur « Activer le micro » → « Démarrer » → « Arrêter », avec le focus qui reste sur « Arrêter », puis « Recommencer » et la liste du script. Connexion et déconnexion faites entièrement au clavier. Réel. |
| R8 | Aucun défilement horizontal de page à 360 px | **Conforme** | 16 pages mesurées, `scrollWidth = clientWidth`. Aussi 320 px sur `/admin/demandes-retrait`. Réel. Les tableaux d'administration défilent à l'intérieur de leur carte (voir ANO-6). |
| R9 | Cibles tactiles ≥ 44×44 px | **NON CONFORME** (ANO-4) | Boutons, puces et liens de liste ≥ 44 px. Exception : l'interrupteur « Mode scène » (40×24 px) sur toutes les pages. Les liens dans une phrase (« Lire les CGU » 78×16, « l'import » 46×16) ne sont pas des liens de liste. Émulation tactile. |
| R10 | « Bibliothèque » sans `aria-current` sur connexion, mon espace, admin | **Conforme** | Connexion, mon espace (3 pages), import, admin (4 pages), CGU : aucun `aria-current`. Présent sur bibliothèque et extrait. Réel. |
| R11 | Suites vertes, aucun test modifié pour un libellé | **Conforme, réserve MinIO** | `vitest` : 1274 réussis, 2 ignorés, 1 fichier en échec : `st9.2-object-storage` (MinIO injoignable, environnement). `tsc` : 0 erreur. Lint : 0 erreur, 2 avertissements (`<img>`, identiques à la référence). E2E : **24/24** (mode dev, 4,4 min). Build : réussi (avertissement `bullmq`, déjà connu). Tests existants : 6 fichiers modifiés, 166 lignes ajoutées et 0 supprimée. Réel. |
| R12 | Texte de `/cgu` et `/demande-retrait`, et nom affiché, identiques avant/après | **Conforme** | Avant (3201) et après (3200) : texte identique, longueurs égales (1720 pour `/cgu`, 887 pour `/demande-retrait`, 349 pour `/connexion`). Seule la casse change, par CSS (libellés en majuscules). Nom « Doublure » inchangé (en-tête et titre d'onglet). Réel. |
| R13 | Parcours importer → publier → doubler → exporter → partager | **Conforme** | Réel, micro simulé : import d'un mp4 de 20 s (erreur « Choisissez un fichier » vue d'abord) → publication par l'admin → script posé via l'import JSON de l'admin → prise de 4 s → export mp4 prêt avec lien de téléchargement → partage (lien public lu en anonyme) → sauvegarde → historique, 2 doublages. Un vrai micro reste à essayer (fiche ci-dessous). |
| R14 | Dialogue admin : Tab ×10 puis Échap | **Conforme** | Dialogue « Supprimer définitivement » : 10 Tab, focus toujours dans le dialogue. Échap le ferme et rend le focus au déclencheur. Réel. |
| R15 | Avant/après visiblement différents (bibliothèque, studio) | **Conforme** | `comparaison-biblio-avant.png` / `-apres.png` et `comparaison-studio-avant.png` / `-apres.png` : bandeau sombre en dégradé, rayons, bouton principal en dégradé, grille à 3 colonnes. Réel. |
| R16 | Bibliothèque 360×640 : haut de la première carte visible | **Conforme, limite** | Anonyme : carte à y=538. Connecté : y=589 sur 640, soit environ 50 px visibles (barre haute sur 3 lignes, ANO-3). Réel. |
| R17 | Squelettes aux dimensions finales, pas de saut ; texte d'attente annoncé | **NON CONFORME à 360 px** (ANO-2) | Texte d'attente conforme : « Chargement des extraits… » en `role=status`, 25 squelettes. Saut de mise en page (CLS) à 360 px : bibliothèque 0,21, extrait 0,40, favoris 0,28. À 1280 px : 0,001 à 0,03. Réseau ralenti par un délai de 2 s, pas un vrai réseau lent. |
| R18 | Cascade : dernière carte posée en ≤ 600 ms | **Conforme** | Fin d'animation maximale mesurée : 600 ms (rang plafonné à 7). 17 cartes mesurées sur 20, les autres déjà terminées. Réel. |
| R19 | Favori : animation au clic d'ajout seulement | **Conforme** | `dbl-favori` apparaît au clic d'ajout. Aucune animation au retrait ni au rechargement (le favori persiste). Réel. |
| R20 | Sans survol : pastille de lecture visible | **Conforme** | `hover: none` vrai en émulation tactile, pastille d'appel à opacité 1 sur les 3 cartes mesurées. Émulation. |
| R21 | Export réussi : pastille ✓ une fois, message et lien | **Conforme** | `dbl-reussite` joué une fois, message « Votre doublage est prêt… cliquez ici », lien présent (`studio-export-1280.png`). Réel, micro simulé. |
| R22 | `/admin/demandes-retrait` à 360 px : badge « En attente » entier | **Conforme** | Badge de 97 px de large, `scrollWidth = clientWidth`, bord droit à 326 px sur 360. Même chose à 320 px, en clair et en sombre (`admin-retrait-badge-360-light.png`). Demande créée par le vrai formulaire. Réel. |
| R23 | Mon espace : ordre du §4, trois états vides avec leur lien | **Conforme** | Compte avec données : Importer, imports, doublages, favoris, profil. Compte neuf (admin, tuiles d'administration en tête) : « Importer ma première vidéo », « Choisir un extrait dans la bibliothèque », « Parcourir la bibliothèque ». Réel. |

## Anomalies

Version : build de développement de la copie du 29/12/2026, sauf mention contraire.

### ANO-1 — Réplique longue rognée par la barre de prise au studio (R3) — MAJEURE
- **Étapes.**
  1. Se connecter en membre, fenêtre 1280×720.
  2. Ouvrir « La scène du phare (recette Zoé) ». Son script a 5 lignes ; la ligne 2, de 3,0 à 9,0 s, compte 142 caractères.
  3. Activer le micro, démarrer l'enregistrement, attendre 3 s.
- **Attendu.** La ligne active est entière, sans défiler.
- **Obtenu.** Seules 4 lignes sur environ 6 sont lisibles. « …portent encore loin au-delà des vagues. » passe sous la barre de prise (y 635–720). « Arrêter » reste visible.
- **Preuve.** `studio-prise-longue-1280x720-light.png` et `-dark.png`.
- **Fréquence.** Systématique avec une ligne d'environ 100 caractères ou plus : constaté en clair et en sombre. À 360×640, la même ligne tient. Contournement : défiler la page pendant la prise.
- **Pourquoi majeure.** La ligne à doubler est illisible pendant la prise et il faut défiler pour la lire. L'écart avec l'évaluation de Samir (mineure) tient à R3, qui est indispensable.
- **À corriger par :** Karim (`studio.css`).

### ANO-2 — Saut de mise en page au chargement à 360 px (R17) — MINEURE
- **Étapes.** À 360×640, ouvrir `/bibliotheque` (anonyme), un extrait ou `/mon-espace/favoris` (connecté), avec l'API retardée de 2 s.
- **Attendu.** Les squelettes ont la taille finale, sans saut.
- **Obtenu.** La zone du compte de la barre haute change de hauteur (22 → 36 px, ou 22 → 85 px une fois connecté) quand la session arrive. Tout le contenu descend : jusqu'à 63 px (`MAIN` 92 → 155 px) sur un extrait. CLS : 0,21 / 0,40 / 0,28.
- **Preuve.** `chargement-*.png`, mesure `layout-shift`.
- **Fréquence.** Systématique à 360 px, 3 écrans sur 3 ; non constatée à 1280 px.
- **Non reproduit :** « la vidéo descend d'environ 110 px à l'arrivée du titre » (Samir, n° 3). Une fois la vidéo apparue, elle reste à y=202 (1280 px) ou y=369 (360 px) ; CLS à 1280 px : 0,03.

### ANO-3 — Barre haute sur trois lignes à 360 px une fois connecté — MINEURE
- **Étapes.** Connecté, 360 px, n'importe quelle page.
- **Attendu (§4).** Deux lignes, avatar pour le lien « Mon espace ».
- **Obtenu.** Trois lignes : marque et « Bibliothèque » ; Importer, Mode scène, avatar ; « Se déconnecter ». Environ 165 px, soit un quart de l'écran de 640 px.
- **Preuve.** `studio-repos-360x640-light.png`, `admin-extraits-360.png`.
- **Fréquence.** Systématique. Samir conseille de l'accepter ; la décision revient à Sarah.

### ANO-4 — Interrupteur « Mode scène » trop petit pour le doigt (R9) — MINEURE
- **Étapes.** Émulation tactile 360×640, n'importe quelle page.
- **Attendu.** ≥ 44×44 px.
- **Obtenu.** 40×24 px.
- **Fréquence.** Systématique, toutes les pages.

### ANO-5 — « Refuser » un import n'est ni rouge ni séparé de « Publier » — MINEURE
- **Étapes.** Admin, `/admin/imports`, 360 px.
- **Attendu.** Action de refus distinguée (danger, ou séparée).
- **Obtenu.** « Refuser » est un bouton secondaire neutre, collé à « Publier » (44 px de haut les deux). Constat de Samir (n° 4) confirmé.
- **Preuve.** `admin-imports-360.png`.
- **Fréquence.** Systématique.

### ANO-6 — Tableau des extraits : badge de statut coupé à 360 px — MINEURE, régression
- **Étapes.** Admin, `/admin/extraits`, 360 px, défiler jusqu'au tableau.
- **Attendu.** Statut lisible. Avant la refonte, « En attente de validation » était entièrement visible.
- **Obtenu.** Le tableau fait maintenant 976 px de large dans une carte de 326 px, contre 731 px avant. Le badge couvre x 209–417 sur un écran de 360 : « EN ATTENTE DE VA… ». Les actions (« Modifier » à x=712) sont hors écran, sans indice de défilement. La page elle-même ne déborde pas.
- **Preuve.** `admin-extraits-tableau-360.png` (après) et `avant-admin-extraits-360.png` (avant).
- **Fréquence.** Systématique.
- **Non confirmé :** « dates sur trois lignes » (Samir, n° 5). La colonne date est hors écran ; les lignes font 80–98 px de haut, compatible mais non vérifié.

## Écarts à la maquette (à part)

| Écart | Maquette | Appli réelle |
|---|---|---|
| E1 | Vidéo du studio de 666 px de large (`52vh·16/9`) à 1280×720. | 586 px, avec une marge à gauche plus grande. |
| E2 | « Mode scène » en bouton à bordure. | Interrupteur (voir ANO-4). |
| E3 | Barre haute sur deux lignes à 360 px. | Trois lignes (ANO-3). |

La maquette utilise les polices du poste (note de Sarah). Aucune différence de police n'est retenue.

## Observations hors critères

- **Page « doublage partagé ».** Elle écrit « Voxtrait » (le site affiche « Doublure ») et n'a ni barre haute ni « Doubler cet extrait ». Sarah l'a déjà signalé ; ses deux décisions (confirmation avant « Recommencer », barre haute sur la page partagée) restent à prendre.
- **Champs vides.** Sur la connexion, deux champs sont marqués invalides mais un seul message s'affiche (« Le mot de passe est requis »). Sur `/demande-retrait`, aucun champ n'est marqué `aria-invalid` ; c'est le cas dans le code d'origine aussi.
- **Bouton « Ajouter un lien YouTube / Vimeo ».** À 360 px il est aligné à droite alors que les autres commandes sont à gauche. À signaler au design.

## Ce qui n'a pas été vérifié

| Point | Raison | Ce qu'il faudrait |
|---|---|---|
| Vrai micro, vrai téléphone | Chromium avec micro factice, émulation tactile | Fiche ci-dessous |
| Lecteur d'écran, Firefox, WebKit | Non disponibles ou non essayés | Un essai manuel |
| Contraste des icônes, du texte sur dégradés et du contour de focus | Mesure automatique limitée aux fonds unis | Outil de contraste manuel |
| R5, changement d'onglet pendant une prise | Non joué | Un essai manuel |
| Réseau lent réel (R17) | Délai de 2 s simulé | Throttling réseau du navigateur |
| Studio avec ligne longue en build de production | Contrôlé en dev ; en production seule la ligne courte a été jouée | Rejouer R3 après correction |
| Décisions de modération et de retrait (Rejeter, Retirer le contenu, Suspendre, Modifier, Ajouter un lien, Restaurer) | Couvert par les E2E 24/24 ; non rejoué à la main sauf l'ouverture de la modération et un dialogue | Parcours manuel si besoin |
| Maquette en mouvement réduit | Non rejouée | |

## Reste à faire

1. **Karim :** corriger ANO-1 (par exemple un prompteur plus large que la vidéo, ou une réserve de hauteur pour la ligne active).
2. **Zoé :** rejouer R3 et R4 après correction (1280×720 et 360×640, ligne longue, en sombre aussi).
3. **Sarah :**
   - décider d'ANO-3 ;
   - donner un style danger à « Refuser » (ANO-5) ;
   - traiter la largeur du tableau d'administration (ANO-6).
4. **Inès ou le dev du socle :** ANO-2 (hauteur de la zone du compte réservée avant l'arrivée de la session) et ANO-4 (zone cliquable de l'interrupteur).
5. **Vous :** faire l'essai avec le vrai micro et le vrai téléphone.

## Fiche d'essai — vrai micro et vrai téléphone (5 minutes)

À faire une fois ANO-1 corrigée, sur le build de production, et à noter conforme ou non pour chaque ligne.

**Ordinateur, vrai micro (Chrome ou Firefox) :**
1. Ouvrir un extrait importé qui a un script, avec au moins une réplique de plus de 100 caractères.
2. Cliquer « Activer le micro » et accepter. **Attendu :** le bouton devient « Démarrer l'enregistrement ».
3. Démarrer. **Attendu :** le cadre de la scène devient rouge, le point REC pulse, le chrono avance.
4. Parler pendant 2 lignes, dont la réplique longue. **Attendu :** chaque ligne active se lit en entier, sans défiler ; seul le point REC bouge.
5. Arrêter. **Attendu :** « Enregistrement terminé » et un lecteur audio ; on s'entend dans la lecture.
6. « Générer et télécharger le doublage ». **Attendu :** le doublage est prêt, le fichier se télécharge, la voix est audible dans le mp4.
7. « Partager ce doublage », puis ouvrir le lien dans une fenêtre privée. **Attendu :** la vidéo avec la voix se lit.

**Vrai téléphone (écran de 360 à 412 px), même extrait :**
8. Répéter 2 à 5. **Attendu :** vidéo, ligne active et « Arrêter l'enregistrement » visibles ensemble, même avec les barres du navigateur ; la barre de prise ne cache pas la ligne.
9. Appuyer sur « Mode scène » du bout du doigt. **Attendu :** pas de faux appui (ANO-4).
10. Ouvrir la bibliothèque. **Attendu :** les cartes ont leur pastille de lecture sans survol ; en rechargeant, la page ne saute pas (ANO-2).
11. Tourner le téléphone en paysage pendant une prise. **Attendu :** « Arrêter » reste atteignable.

Retour attendu : une ligne par numéro (conforme ou non, plus une capture si non conforme).

## Captures

Dossier `captures/` : 101 images, 1280 px et 360 px, thèmes clair et sombre.
- **Studio :** `studio-repos-*`, `studio-prise-*`, `studio-prise-longue-*`, `studio-export-1280.png`, `studio-partage-1280.png`, `prod-studio-prise-1280.png` (build de production).
- **Bibliothèque :** `biblio-*`, `chargement-*`, `favoris-1280.png`, `etat-*`.
- **Mon espace et pages publiques :** `espace-*`, `doublage-partage-*`, `connexion-erreur-360.png`, `inscription-erreurs-360.png`.
- **Import, retrait et signalement :** `import-*`, `demande-retrait-*`, `signaler-*`.
- **Administration :** `admin-*` (dont `admin-retrait-badge-*` pour R22 et `admin-dialogue-1280.png` pour R14).
- **Focus :** `focus-*`, `clavier-*`.
- **Comparaisons :** `comparaison-*-avant.png` et `comparaison-*-apres.png` (R15), `avant-admin-extraits-360.png`, `maquette-studio-*` (maquette).

Les journaux bruts (`vitest.log`, `e2e.log`, `build.log`, `tsc.log`) et les scripts d'essai sont dans `D:\RepoLaunch\recette-zoe\`, hors du dépôt.
