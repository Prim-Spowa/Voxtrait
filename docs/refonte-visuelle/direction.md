# Refonte visuelle et ergonomique — « Doublure arcade, côté scène »

Sarah (Produit, armure Design) · 29/12/2026 · Maquette : [maquette.html](maquette.html)

**Sommaire :** [0. Cadre](#0-cadre) · [1. Frictions](#1-frictions-constatées) · [2. Jetons](#2-jetons-visuels) · [3. Animations](#3-animations) · [4. Écrans](#4-écrans) · [5. Contrat entre devs](#5-contrat-entre-les-quatre-devs) · [6. Critères](#6-critères-dacceptation) · [7. Décisions](#7-hypothèses-et-décisions)

## 0. Cadre

- **But :** trouver l'action principale plus vite (surtout au studio) et rendre le changement visible : couleurs, formes, relief, mouvement.
- **On garde :** Archivo / Archivo Black / JetBrains Mono, les néons, l'ombre dure, la scène toujours nocturne, le thème clair par défaut et « Mode scène », tous les libellés, `data-testid`, rôles ARIA.
- **On ne touche pas :** API, routes, règles métier, textes légaux, nom « Doublure ». Aucune dépendance.
- **Source des constats :** lecture du code. L'application n'a pas été lancée (aucun serveur ouvert ; en démarrer un aurait écrit hors de ce dossier). « Calculé » = déduit des cotes ou des couleurs, à confirmer à l'écran.

## 1. Frictions constatées

Gêne : **3** bloque ou fait échouer · **2** ralentit ou trompe · **1** confort. Chemins relatifs à `src/`.

| Gêne | Écran | Constat | Fichier | Correction |
|---|---|---|---|---|
| 3 | Studio | Ordre vidéo → prompteur → micro → export : à 1280×720 la vidéo fait ~510 px de haut, prompteur et bouton passent sous la ligne de flottaison (calculé) | `app/extraits/[id]/ExtraitPageClient.tsx`, `components/VideoPlayer.tsx` | Vidéo bornée à `52vh`, prompteur collé dessous, barre de prise collante (§4 C) |
| 3 | Connexion, inscription, CGU | `var(--space-7)` n'existe pas : tout le `padding` est ignoré (lu) | `app/connexion/page.tsx`, `app/inscription/page.tsx`, `app/cgu/page.tsx` | Créer `--space-7: 28px` |
| 2 | Partout, clair | Texte atténué à 3,07:1 ; erreurs rouges 4,05:1 ; surtitre magenta 3,25:1 (calculé) | `styles/tokens/colors.css` | Nouveaux jetons §2 |
| 2 | Studio | Démarrer, Arrêter, Recommencer : même colonne, même poids ; état de la prise en texte de 12 px | `components/VoiceRecorder.tsx` | Barre de prise : action principale grande, Recommencer à part |
| 2 | Bibliothèque, 360 px | Recherche et filtres puis encart d'appel occupent le premier écran avant le premier extrait (calculé) | `components/ui/SideNav.tsx`, `app/bibliotheque/page.tsx` | Puces des deux groupes sur une seule ligne défilante, encart compact |
| 2 | Barre haute | `active="library"` par défaut : « Bibliothèque » est marquée page courante sur connexion, admin, mon espace | `components/nav/TopBar.tsx` | Aucun défaut ; seules bibliothèque et extrait passent `active` |
| 2 | Dialogues admin | Pas de piège de focus (aucune gestion de Tab) | `components/ui/Dialog.tsx` | Boucler Tab et Maj+Tab dans le panneau |
| 2 | Mon espace | Listes de liens sans hiérarchie, profil avant l'activité | `components/MonEspaceVue.tsx` | Tuiles, activité d'abord |
| 2 | Cartes | « doubler » n'apparaît qu'au survol : invisible au toucher | `components/ui/ClipCard.tsx` | Pastille de lecture permanente sans survol |
| 2 | Admin, 360 px | Badge « En attente » coupé (anomalie A1 du plan de finition) | `components/DemandesRetraitDashboard.tsx` | `white-space: nowrap`, ligne qui passe à la ligne |
| 1 | Chargements | Texte seul, la page saute à l'arrivée | listings, extrait | Squelettes aux dimensions finales |
| 1 | Connexion | Case à cocher native, erreur en simple texte rouge | `components/LoginForm.tsx` | `ui/Checkbox`, bloc d'alerte |
| 1 | Doublage partagé | Pas de barre haute ; aucun bouton pour « prêter votre voix à votre tour » | `app/doublage/[id]/page.tsx` | Voir décision D2 |
| 1 | Survols | Survol et appui en état React et style en ligne : rien au clavier ni en CSS | `ui/Button.tsx`, `ui/ClipCard.tsx` | Passer en classes CSS |

## 2. Jetons visuels

### Couleurs (OKLCH)

| Jeton | Clair | Sombre |
|---|---|---|
| `--surface-page` | `.965 .012 300` | `.14 .04 290` |
| `--surface-card` | `.995 .002 288` | `.20 .045 290` |
| `--surface-sunken` | `.935 .018 300` | `.17 .042 290` |
| `--surface-raised` | `.995 .002 288` | `.26 .05 290` |
| `--text-primary` | `.19 .05 290` | `.975 .008 290` |
| `--text-secondary` | `.40 .04 290` | `.83 .025 290` |
| `--text-muted` | `.49 .03 290` | `.72 .03 290` |
| `--text-link` | `.50 .22 345` | `.82 .14 200` |
| `--text-danger` (nouveau) | `.50 .20 25` | `.74 .17 22` |
| `--text-success` (nouveau) | `.47 .13 145` | `.89 .21 128` |
| `--border-subtle` | `.88 .025 300` | `.32 .05 290` |
| `--border-medium` (champs) | `.62 .04 295` | `.58 .06 290` |
| `--border-strong` | `.19 .05 290` | `.80 .03 290` |
| `--focus-ring` | `.50 .19 265` | `.85 .14 200` |
| `--ombre` (nouveau) | `.19 .05 290` | `.50 .20 300` |

Communs : magenta `.70 .26 345` · violet `.66 .23 300` · cyan `.82 .14 200` · citron `.89 .21 128` · ambre `.83 .17 78` · REC / fond danger `.53 .22 25` avec texte **blanc**.
Dégradés : `--grad-primaire: linear-gradient(100deg, magenta, violet)` (bouton principal, texte encre `.13 .028 288`) ; `--grad-affiche` : deux halos radiaux magenta et cyan à 35 % sur encre `.16 .05 290` (encart d'appel, toujours sombre).
Scène (vidéo, prompteur, barre de prise) : toujours sombre ; ligne active citron, suivante `.75 .025 290` ; `--focus-ring` y vaut cyan.

**Contrastes calculés** (pire cas parmi page, carte, creux, relevé) : clair — texte 15,3 ; secondaire 7,7 ; atténué 5,2 ; lien et danger 5,5 ; succès 5,3 ; focus 5,2. Sombre — texte 14,6 ; secondaire 9,3 ; atténué 6,3 ; lien 9,5 ; danger 6,2. Encre sur dégradé ≥ 5,8 ; blanc sur REC 5,7 ; ligne suivante sur scène 9,0. Bordure des champs et puces ≥ 3,3 ; REC sur carte sombre 3,1.

### Typographie

| Jeton | Avant | Après |
|---|---|---|
| `--text-micro` / `caption` | 11 / 12 | **12 / 13** |
| `--text-body-sm` / `body` | 13 / 15 | **14 / 16** |
| `--text-display-md` (h1 de page) | 30 | **`clamp(28px, 4vw, 40px)`** |
| `--text-display-lg` (encart d'appel) | 40 | **`clamp(32px, 6vw, 60px)`** |
| `--text-prompter` | 34 | **`clamp(26px, 3.4vw, 44px)`** |
| `--text-prompter-next` | 20 | **`clamp(17px, 2vw, 22px)`** |

Surtitre : mono, capitales, précédé d'un trait magenta 24×3. Le texte du surtitre est `--text-link`, jamais le néon brut en clair.

### Espacements, rayons, relief

- Ajouter `--space-7: 28px`. `--gutter-page` 32 (16 sous 720 px). `--gap-grid` 20. `--topbar-h` 64. `--sidebar-w` 248. `--h-control` 40 (44 au toucher).
- Rayons : xs 4 · sm **10** · md **14** · lg 20 · xl 28. Contrôles = sm, cartes = md. *Pourquoi quitter « nets, jamais mous » :* à 5 et 8 px le changement ne se voit pas ; l'ombre dure et le trait de 2 px gardent le caractère affiche.
- Relief : ombres dures `3px 3px 0`, `5px 5px 0`, `8px 8px 0` en `--ombre` ; `--shadow-soft: 0 12px 32px -16px` encre 35 % ; `--halo-scene: 0 20px 60px -20px` violet 55 % sous la vidéo.

## 3. Animations

Nouvelle règle de `motion.css` : **court partout ; rebond léger seulement en réponse à un geste ou à une réussite ; rien en boucle hors REC et squelettes ; calme total pendant la prise.** *Pourquoi :* « jamais élastique » empêchait tout retour perceptible (favori, export réussi) ; le rebond ne touche jamais un texte à lire.

Jetons : `--dur-instant` 90 · `fast` 140 · `base` 220 · `entry` 320 (nouveau) · `slow` 380 ; `--ease-out` inchangée ; `--ease-ressort: cubic-bezier(.22,1.4,.36,1)` (nouveau).

| N° | Nom | Déclencheur | Durée, courbe | Propriété | Mouvement réduit |
|---|---|---|---|---|---|
| M1 | `entree` | affichage d'un bloc de page | 320, ease-out | opacity, translateY 12→0 | aucune |
| M2 | `cascade` | arrivée d'une grille ou liste | M1 + 40 ms par rang, plafond 280 | idem | aucune, **délai 0** |
| M3 | `carte-survol` | survol ou focus dans la carte | 220, ressort ; image 380 | translate(-3px,-3px), image scale 1.06 | ni déplacement ni zoom ; bordure + ombre |
| M4 | `appui` | `:active` | 90, ease-out | translate 2px | état immédiat |
| M5 | `appel-doubler` | survol ou focus carte | 220, ease-out | opacity, translateY 8→0 | apparition sèche |
| M6 | `favori` | clic qui **ajoute** (pas au chargement) | 380, ressort | scale 1→1.35→1 | aucune |
| M7 | `squelette` | chargement | 1200 linéaire, en boucle | translateX d'un reflet | aplat fixe |
| M8 | `message` | apparition alerte, succès, vide | 220, ease-out | opacity, translateY 6→0 | aucune |
| M9 | `soulignement` | survol, focus, page courante | 220, ease-out | scaleX 0→1 | immédiat |
| M10 | `dialogue` | ouverture | 220, ease-out | opacity ; panneau scale .96→1 | aucune ; fermeture toujours sèche |
| M11 | `rec` | prise en cours | 1600, en boucle | anneau : scale 1→1.6, opacity .6→0 | anneau fixe |
| M12 | `replique` | changement de ligne du prompteur | 140, linéaire | opacity .4→1, **aucun déplacement** | aucune |
| M13 | `reussite` | export prêt, compte créé, envoi reçu | 380, ressort, une fois | pastille ✓ scale .6→1 | pastille fixe |
| M14 | `projecteur` | chargement de l'encart d'appel | 900, ease-out, une fois | opacity du halo | halo fixe |

**Calme de prise.** Tant que `[data-etat="recording"]` existe : `body:has([data-etat="recording"]) *` reçoit `animation: none; transition: none`, sauf M11 et M12. Survols sans déplacement. Aucun message animé, aucun grisage (il ferait perdre le contraste).

**Mouvement réduit.** Le bloc global de `base.css` doit aussi mettre `animation-delay: 0s !important` et `transition-delay: 0s !important`, et M3 doit annuler son `transform`.

Les entrées utilisent `animation-fill-mode: backwards` : aucun `transform` résiduel (sinon la barre collante et les dialogues se décalent).

## 4. Écrans

Commun : une action principale par zone ; ordre du focus = ordre visuel ; lien « Aller au contenu » conservé ; aucun défilement horizontal à 360 px ; cibles ≥ 44 px au toucher. États non listés = sans objet pour l'écran.

### A. Socle

**Contenu.** Barre haute collante 64 px, fond carte, filet 2 px : marque + point, « Bibliothèque » (M9), à droite Importer, Mode scène, avatar + nom, déconnexion. À 360 px : ligne 1 marque + compte, ligne 2 navigation + Importer + Mode scène ; non collante ; nom masqué visuellement (l'avatar devient le lien Mon espace, nom en `aria-label`).
Pied de page : inchangé en contenu, filet supérieur dégradé 3 px.
Pages 404 / indisponible / erreur : carte centrée 640 px, grand surtitre, h1, texte, **un** bouton principal, lien bibliothèque. Libellés inchangés.
Composants : `Button` (hauteurs 32 / 40 / 48, primaire en dégradé), `Input` / `Select` (40 px, trait `--border-medium`, erreur : trait et texte danger + icône), `Card`, `Badge`, `Tag`, `Dialog`, `ProgressBar`, `UploadDropzone`, plus les classes `.alerte`, `.etat-vide`, `.squelette`.

**États.** Normal, survol, focus (contour 3 px décalé 2), appui, désactivé (opacité .5, curseur interdit, sans ombre), erreur, chargement (squelette `aria-hidden` + le texte actuel conservé en `role="status"`).
**Clavier.** Dialogue : focus au panneau, Tab en boucle, Échap ferme, retour au déclencheur.

### B. Catalogue

**Bibliothèque.** Encart d'appel « affiche » sombre (`--grad-affiche`, M14) : surtitre, titre, phrase, sans nouveau bouton. Puis titre + compte + filtres actifs, grille `minmax(248px, 1fr)` (M2, M3, M5), pagination centrée. Colonne de filtres collante sous la barre.
Carte : vignette 16/9, pastilles origine et import, titre 2 lignes, type, favori en haut à droite de la légende.
**Mon espace.** En-tête « Bonjour … » + action « Importer une vidéo ». Grille 2 colonnes : Mes imports (pleine largeur), Mes derniers doublages, Mes favoris ; puis Mon profil (ligne compacte). Administration, si présente, reste en tête en rangée de tuiles-liens. Chaque ligne de liste : titre lien à gauche, badge et date à droite, hauteur ≥ 44. **Aucun compteur ni vignette** non fournis aujourd'hui.
**Favoris, historique.** Même grille et mêmes états que la bibliothèque ; actions d'une carte d'historique alignées en bas, la principale en premier.

**États.** Vide : carte à bordure pointillée, icône, texte actuel, lien actuel. Chargement : 8 cartes squelettes ; rechargement d'un filtre : grille à 55 % comme aujourd'hui. Erreur : `.alerte` + « Réessayer » (focus conservé). Désactivé : pagination aux bornes. Plein : titres longs sur 2 lignes puis « … » (le nom accessible reste entier), pagination. Retiré : carte grisée + badge « Contenu retiré », texte lisible.
**Clavier.** Recherche → filtres → cartes (lien puis favori) → pagination. Puces défilantes à 360 px : la puce focalisée défile en vue (natif).
**360 px / ordinateur.** 1 colonne, origine et type sur une seule ligne défilante, encart à titre 24 px avec sa phrase entière / 3 à 4 colonnes.

### C. Studio

**Page extrait.** Barre : ← Bibliothèque, origine, type ; à droite Signaler, favori. Titre. Puis, à gauche :
1. **Scène** : vidéo `width: min(100%, calc(52vh * 16 / 9))`, centrée, halo violet ;
2. **Prompteur** collé dessous (même largeur, 120 px mini, hauteur stable) ;
3. **Barre de prise** (`VoiceRecorder`) : panneau sombre ; en `ready` et `recording`, `position: sticky; bottom: 0`. Bouton principal 48 px : « Activer le micro » → « Démarrer l'enregistrement » → « Arrêter l'enregistrement » (rouge), au même emplacement. « Recommencer » à l'extrémité opposée, secondaire. Chronomètre mono 20 px + point M11 ;
4. **Export** (`DoublageExport`) : carte séparée.

À droite (320 px) : « Le script », collant, hauteur max `calc(100vh - 96px)`, défilement interne, ligne active fond cyan doux + trait gauche 3 px (jamais la couleur seule). La liste gagne `tabindex="0"` et un nom pour défiler au clavier.
Au passage en `recording`, la scène est amenée en haut (`scrollIntoView({block:"start"})`, sans défilement doux) si elle n'est pas entièrement visible ; le focus reste sur « Arrêter ».

**Pendant la prise :** calme de prise (§3) ; cadre de la scène rouge 3 px ; aucune info qui apparaît **au-dessus** du prompteur (les messages de pause vont sous la barre).

**États.** Chargement : squelette 16/9 + prompteur. Introuvable / erreur : textes actuels en carte. Sans script : prompteur avec le texte actuel. Micro refusé : `.alerte` + « Réessayer ». Désactivé : « Démarrage… » ; export impossible (source embarquée) ou sans prise : carte en pointillés + texte actuel. Terminé : lecteur de voix, aperçu, barre non collante. Export : envoi → génération (`ProgressBar`) → prêt (M13) → partage ; panne : `.alerte` + « Réessayer l'export ». Confirmation de partage et de signalement : M8.
**Page doublage partagé.** Colonne 880 px : surtitre, titre, texte, vidéo avec halo, « Partager ce doublage » en carte, Signaler discret en fin.
**Clavier.** Retour → signaler → favori → vidéo → barre de prise → export → script. Aucun raccourci nouveau.
**360 px / ordinateur.** Une colonne : vidéo 328×185, prompteur 26 px, barre collante avec boutons pleine largeur empilés (≤ 160 px), script après l'export / deux colonnes au-delà de 860 px.

### D. Formulaires et administration

**Connexion, inscription.** Carte 440 px centrée, ombre `lg`, bandeau dégradé 6 px en tête ; titre, phrase actuelle, champs, « Rester connecté » avec `ui/Checkbox`, alerte, bouton pleine largeur 48 px, lien secondaire. Au-delà de 900 px : panneau affiche décoratif à gauche, `aria-hidden`, **sans texte**.
**Import, demande de retrait.** Colonne 760 / 640 px, champs regroupés en cartes, zone de dépôt 160 px en pointillés (bordure pleine + fond doux quand un fichier est survolé), bouton principal en bas.
**CGU.** Colonne 68 caractères, 16 px, interligne 1,6, titres 20 px. **Texte, ordre et version strictement identiques** ; aucune animation hors M1.
**Admin** (imports, modération, extraits, demandes de retrait, scripts). Mêmes cartes, **sans cascade ni rebond** ; action destructive en rouge, séparée ; tableau défilant dans sa carte à 360 px ; badges insécables.

**États.** Vide : textes actuels en `.etat-vide`. Chargement : squelettes de lignes. Erreur de champ : sous le champ, `aria-describedby`, focus au premier champ fautif (comportement actuel conservé) ; erreur globale : `.alerte`. Désactivé : envoi en cours, libellé actuel. Plein : fichier choisi avec nom qui passe à la ligne. Confirmation : « Compte créé », accusés actuels en carte + M13 ; suppression : dialogue actuel (titre ressaisi).
**Clavier.** Entrée soumet ; zone de dépôt actionnable au clavier comme aujourd'hui.

## 5. Contrat entre les quatre devs

**Ordre :** A livre d'abord jetons, classes et les trois fichiers vides `styles/ecrans/{catalogue,studio,formulaires}.css` importés par `app.css`. B, C, D partent ensuite en parallèle. `ecrans/*.css` et `ui.css` sont de nouveaux fichiers, pas des dépendances.

| Dev | Possède | 
|---|---|
| A socle | `styles/tokens/*`, `globals.css`, `app.css`, `styles/ui.css`, `components/ui/*`, `components/nav/*`, `AdminPage.tsx` (mise en page), pages d'erreur et 404 |
| B catalogue | `ecrans/catalogue.css`, `app/bibliotheque`, `app/mon-espace`, `BibliothequeListing`, `MonEspaceVue`, `FavorisListing`, `DoublageHistoriqueListing`, `FavoriButton` |
| C studio | `ecrans/studio.css`, `app/extraits`, `app/doublage`, `VideoPlayer`, `ScriptSynchronise`, `VoiceRecorder`, `DoublageExport`, `DoublageShareButtons`, `SignalerButton` |
| D formulaires | `ecrans/formulaires.css`, `app/{connexion,inscription,import,demande-retrait,cgu,admin}`, `LoginForm`, `RegisterForm`, `ImportForm`, `DemandeRetraitForm`, `*Dashboard`, `LogoutButton` |

- **Classes fournies par A :** `.btn` (`--primaire|secondaire|fantome|danger`, `--sm|md|lg`), `.carte` (`--relief|affiche|pointillee`), `.alerte` (`--erreur|succes|info`), `.etat-vide`, `.squelette`, `.entree`, `.cascade`, `.surtitre`, `.scene`.
- **Attribut posé par C :** `data-etat="{statut}"` sur la racine de `VoiceRecorder` (statuts actuels). Il pilote la barre collante et le calme de prise.
- **API des composants `ui` inchangée** (mêmes props). Un besoin nouveau se demande à A.
- **Tests à préserver :** `ui/__tests__/Card.test.tsx` lit `style.boxShadow`, `background`, `padding`, `display` ; `LevelMeter.test.tsx` lit `style.animation`. Garder ces styles en ligne ; ne pas modifier les tests.
- Un style en ligne prime sur les classes : le retirer quand la classe le remplace.
- `globals.css` se dit « copie fidèle » du design system `Claude output/` : y reporter les jetons est à faire hors de ce lot.

## 6. Critères d'acceptation

**I** = indispensable · **S** = souhaitable.

| N° | P | Provoquer | Résultat observable |
|---|---|---|---|
| R1 | I | Ouvrir `/connexion`, `/inscription`, `/cgu` à 360 px | Marge ≥ 16 px autour du contenu |
| R2 | I | Outil de contraste sur chaque écran, deux thèmes | Texte ≥ 4,5:1 ; bordures de champ, focus, icônes utiles ≥ 3:1 |
| R3 | I | Extrait avec vidéo importée, fenêtre 1280×720, activer le micro, démarrer | Vidéo entière, ligne active et « Arrêter » visibles sans défiler |
| R4 | I | Même chose à 360×640 | Idem ; aucun élément ne recouvre la ligne active |
| R5 | I | Pendant une prise, survoler cartes et boutons, changer d'onglet puis revenir ; inspecter les animations actives | Seuls le point REC et le fondu de réplique bougent |
| R6 | I | Activer « réduire les animations », parcourir les 4 écrans de la maquette | Aucun déplacement, zoom ni boucle ; aucun contenu retardé ou invisible |
| R7 | I | Parcourir bibliothèque, studio (prise complète), connexion au clavier seul | Focus toujours visible, ordre du §4, jamais sous la barre haute ou la barre de prise |
| R8 | I | Chaque écran à 360 px | Aucun défilement horizontal de page |
| R9 | I | Simulation tactile, mesurer boutons, puces, liens de liste | ≥ 44×44 px |
| R10 | I | Ouvrir connexion, mon espace, admin | « Bibliothèque » n'a pas `aria-current` |
| R11 | I | `npm test`, `npm run test:e2e`, `tsc`, lint, build | Aucun échec nouveau ; aucun test modifié pour un libellé |
| R12 | I | Comparer le texte de `/cgu`, `/demande-retrait` et le nom affiché avant / après | Identiques |
| R13 | I | Parcours importer → publier → doubler → exporter → partager | Réussit comme avant |
| R14 | I | Ouvrir un dialogue admin, presser Tab 10 fois, puis Échap | Focus reste dans le dialogue, puis revient au déclencheur |
| R15 | I | Capture avant / après de la bibliothèque et du studio | Rayons, couleurs, bouton principal et encart visiblement différents |
| R16 | S | Bibliothèque à 360×640 | Le haut de la première carte est visible sans défiler |
| R17 | S | Réseau lent sur bibliothèque, extrait, favoris | Squelettes aux dimensions finales, pas de saut ; texte d'attente annoncé |
| R18 | S | Filtrer, paginer | Cartes en cascade, dernière posée en 600 ms au plus |
| R19 | S | Ajouter un favori ; recharger | M6 au clic seulement, pas au rechargement |
| R20 | S | Appareil sans survol | Pastille de lecture visible sur chaque carte |
| R21 | S | Export réussi | Pastille ✓ une fois, message actuel et lien présents |
| R22 | S | `/admin/demandes-retrait` à 360 px, demande en attente | Badge « En attente » entier |
| R23 | S | Mon espace avec imports, doublages, favoris ; puis compte neuf | Ordre du §4 ; trois états vides avec leur lien |

## 7. Hypothèses et décisions

**Choix prudents pris :** thème clair par défaut conservé ; aucun libellé nouveau ni modifié ; pas de confirmation sur « Recommencer » ; pas de vumètre ni de compte à rebours (fonctions nouvelles) ; grisage de la page refusé pendant la prise.

**Décisions du demandeur :**

| N° | Question | Recommandation |
|---|---|---|
| D1 | Confirmer avant « Recommencer » quand une prise terminée existe ? | Oui, dans un lot suivant : la prise est perdue sans retour |
| D2 | Ajouter à la page partagée la barre haute et un bouton « Doubler cet extrait » ? | Oui, dans un lot suivant ; la destination existe, mais c'est un élément nouveau |

**Vu ailleurs, non traité :** la page partagée écrit « réalisé sur Voxtrait » alors que le site affiche « Doublure » (`app/doublage/[id]/page.tsx:72`).

**Non vérifié :** tout rendu de l'application réelle, lecteur d'écran, vrai téléphone, Firefox et WebKit, lecteurs YouTube / Vimeo.

**Maquette, essayée le 29/12/2026** (Chromium via Playwright, page locale, 1280×720 et 360×640, avant retrait du compteur dans les états non normaux) : aucun défilement horizontal, aucune erreur ni requête externe ; pendant la prise, vidéo, ligne active et barre visibles et seule l'animation de l'anneau REC active ; en mouvement réduit, aucune animation sur Mon espace ; à 360 px, première carte à 521 px. Captures dans `captures/`. La maquette utilise les polices du poste (aucune ressource externe) : le rendu avec Archivo sera un peu différent. Sa barre noire « MAQUETTE » ne fait pas partie du produit.
