# Epic 13 — 06 · Documentation

_Livré le 2026-11-30 sur la branche `epic-13`._

_Références : `docs/epic-13/01-besoin.md` → `04-stories-techniques.md` (US 13.1 → 13.12, ST 13.0 → 13.7)._

---

# Partie 1 — Guide utilisateur

## Devenir administrateur

1. Créez votre compte normalement sur `/inscription`.
2. Sur le serveur (ou en local, avec le `.env` du projet), lancez :
   `npm run admin:promouvoir -- votre@email`
3. Rechargez le site : votre espace affiche un bloc **Administration**.

Pour retirer ce rôle : `npm run admin:retrograder -- votre@email`. L'accès est coupé dès la requête suivante.

Chaque changement de rôle est inscrit dans le journal de modération.

## Mon espace (`/mon-espace`)

C'est la page d'arrivée après la connexion. Vous y accédez aussi en cliquant sur votre nom en haut de l'écran.

| Bloc | Contenu |
|---|---|
| Administration | Visible seulement pour les modérateurs et les administrateurs : *Imports à valider (n)*, *Signalements*, et *Gérer les extraits* (administrateurs) |
| Mon profil | Nom, e-mail, rôle, date d'inscription |
| Mes imports | Chaque vidéo importée avec son statut : *En attente de validation*, *Publié* (avec un lien), *Refusé* (avec le motif) ou *Retiré* |
| Mes derniers doublages / Mes favoris | Les 3 plus récents, avec un lien *Tout voir* |

## Valider les imports (`/admin/imports`, modérateurs et administrateurs)

- Les vidéos importées par les membres attendent ici, de la plus ancienne à la plus récente.
- Pour chacune, vous pouvez la visionner et voir qui l'a importée et quand les droits ont été certifiés.
- **Publier** : la vidéo apparaît dans la bibliothèque.
- **Refuser** : un motif est obligatoire (500 caractères au plus). L'importeur le voit dans son Mon espace.
- Si un autre modérateur a déjà traité la vidéo, un message vous l'indique et elle disparaît de votre file.

## Gérer les extraits (`/admin/extraits`, administrateurs)

| Action | Effet |
|---|---|
| Filtrer / rechercher | Par statut et par titre (100 résultats au plus : affinez la recherche si besoin) |
| **Ajouter un lien YouTube / Vimeo** | Titre, origine, type et URL (`youtube.com/watch?v=…`, `youtu.be/…`, `vimeo.com/123`). Publié directement. Saisissez ensuite le script avec le bouton **Script** |
| **Retirer** | L'extrait disparaît de la bibliothèque et de sa page publique. Rien n'est effacé |
| **Restaurer** | Remet en ligne un extrait *retiré par l'admin* (pas un retrait demandé par un ayant droit ou décidé par la modération) |
| **Supprimer** | Suppression **définitive** : extrait, script, doublages réalisés dessus, fichiers et favoris. Il faut ressaisir le titre exact. Le journal garde une trace |

**Importer un fichier en tant qu'administrateur :** passez par `/import` comme tout le monde. La vidéo est publiée sans validation. La limite de 5 minutes et la certification des droits s'appliquent toujours.

## FAQ

**Un membre peut-il voir le motif de refus d'un autre membre ?**
Non. Mon espace n'affiche que vos propres imports.

**J'ai retiré un extrait par erreur.**
Utilisez *Restaurer* : tout est conservé.

**J'ai supprimé un extrait par erreur.**
La suppression est irréversible. Seul le journal en garde la trace. Préférez *Retirer* en cas de doute.

**Comment nommer un modérateur ?**
Ce n'est pas encore possible par commande : il faut passer par SQL (cf. README, section Routes).

---

# Partie 2 — Documentation technique

## Architecture

| Couche | Fichiers |
|---|---|
| Migration | `prisma/migrations/20261130100000_epic13_catalogue_admin` : `StatutModeration.RETRAIT_ADMIN`, 7 `ActionModeration`, `extraits.motif_refus` (ajouts uniquement) |
| Garde | `lib/moderationAuth.ts` : `exigerRole(cookies, minimum)`, `exigerModerateur` (alias), `exigerAdmin`. Préfixes `/admin/imports` et `/admin/extraits` dans `authGuard` et le `matcher` du middleware |
| Logique métier pure | `lib/adminRole.ts` (ST 13.1), `lib/catalogueAdmin.ts` (ST 13.2 / 13.4 / 13.6), `lib/monEspace.ts` (ST 13.3), `lib/embedUrl.ts` (ST 13.4), `lib/importLibraryWriter.ts` → `statutInitialImport` (ST 13.5) |
| Contrat client | `lib/catalogueAdminClient.ts` : vues, libellés, validations partagées (motif, ajout EMBED) |
| Adaptateurs Prisma | `lib/stores/catalogueStore.ts` (dont la transaction de suppression), `lib/stores/monEspaceStore.ts` |
| HTTP | `lib/adminHttp.ts` (`avecRole` : 401 / 403 puis traduction 400 / 404 / 409), `app/api/admin/imports/**`, `app/api/admin/extraits/**` |
| Pages | `app/mon-espace/page.tsx`, `app/admin/imports/page.tsx`, `app/admin/extraits/page.tsx`. Garde de page commune : `components/admin/AdminPage.tsx` (`garderPage`, `AdminLayout`, `AccesRefuse`) |
| Composants | `MonEspaceVue` (présentation pure), `admin/ImportsValidationDashboard`, `admin/CatalogueAdminDashboard` |
| CLI | `scripts/adminRole.ts` (`npm run admin:promouvoir` / `admin:retrograder`) |

**Transitions de statut :** toujours **conditionnelles** (`updateMany where statut in […]`), sans verrou. Un second traitement concurrent reçoit `409`.

| Transition | Depuis | Vers |
|---|---|---|
| Publier un import | `EN_ATTENTE` | `VALIDE` |
| Refuser un import | `EN_ATTENTE` | `REJETE` + motif |
| Retirer | `VALIDE` / `EN_ATTENTE` | `RETRAIT_ADMIN` |
| Restaurer | `RETRAIT_ADMIN` | `VALIDE` |

**Masquage public :** `listExtraits` / `getExtraitPublic` ne servent que les extraits `VALIDE`. Un extrait retiré ou refusé disparaît donc sans aucun code spécifique.

## Suppression définitive (ST 13.6)

1. Ressaisie du titre vérifiée **côté serveur**.
2. Transaction Prisma : `doublage.deleteMany` puis `favori.deleteMany` puis `extrait.delete`.
   - `Doublage` et `Favori` n'ont pas de clé étrangère vers `Extrait`.
   - `ScriptLigne` part en cascade.
3. Journal `SUPPRESSION_DEFINITIVE`, commentaire `« titre » (id) — n doublage(s)`.
4. Nettoyage des fichiers **après le commit** via `createLocalObjectStorageCleaner` : la vidéo importée (`/api/media/play/<ref>`) et les fichiers de doublage (`/api/media/download/<ref>`). Un échec est loggé (`console.error`) et compté (`fichiersNonSupprimes`), sans annuler la suppression.
5. `refDepuisUrlMedia` refuse les URL externes (EMBED) et les segments `.` / `..`, même encodés.

## Sécurité

- **Rôle :** vérifié côté serveur dans chaque page et chaque endpoint, et relu en base à chaque requête. Le middleware ne contrôle que la présence du cookie.
- **Réponses d'administration :** toutes en `Cache-Control: no-store`.
- **URL YouTube / Vimeo :**
  - nom d'hôte exact, en liste blanche ;
  - identifiant de vidéo validé par motif ;
  - URL d'intégration reconstruite, jamais recopiée.
- **Publication directe :** décidée par le worker à partir du rôle relu en base, jamais d'après une donnée envoyée par le client.
- **Promotion :** uniquement en ligne de commande (accès au serveur requis). Aucune élévation de privilège n'est exposée sur le web.

## Tests

```bash
npm test                                   # suite complète
npx vitest run src/lib/__tests__/catalogueAdmin.test.ts src/lib/__tests__/embedUrl.test.ts
npx vitest run src/app/api/admin src/components/admin
npm run test:e2e                           # e2e/auth.spec.ts couvre Mon espace + accès refusé
```

**Ajouts :** 11 fichiers de test (≈ 110 tests).

**Mesure du 2026-11-30 :** suite complète, 935 tests verts. Les intégrations Postgres / MinIO / Redis sont validées par la CI.

## Correctif transverse

**`Dialog` (design system) :** `onClose` est désormais lu via une `ref`. Un `onClose` passé en ligne relançait l'effet de focus à chaque rendu, ce qui interrompait la saisie dans un champ du dialogue après le premier caractère. Un test de non-régression est ajouté.

## Points de vigilance

- **Nouvelle valeur d'enum à afficher :** l'ajouter à `STATUTS_EXTRAIT` / `LIBELLES_STATUT_EXTRAIT` (`catalogueAdminClient.ts`).
- **Stockage S3 (ST 9.2) :** s'il remplace le stockage local, `refDepuisUrlMedia` et le nettoyeur passé à `DELETE /api/admin/extraits/:id` sont les deux seuls points à adapter.
- **Promotion de modérateur :** toujours en SQL. Une commande `admin:moderateur` serait triviale à ajouter, car `changerRole` accepte n'importe quel rôle.
- **Journal :** le dashboard de modération (ST 7.2) affiche les nouvelles actions sous leur code brut.

## Limitations connues

- Pas de notification de l'importeur (e-mail) en cas de publication ou de refus.
- Pas d'édition des métadonnées d'un extrait existant.
- Liste du catalogue limitée à 100 résultats, sans pagination.
