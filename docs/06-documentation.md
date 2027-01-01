# 06 — Documentation du lot de finition (Epic 12)

_Livré le 2026-11-29 sur la branche `finition-epic-12`. Références :_
- _`docs/02-cahier-des-charges.md` ;_
- _`docs/03-user-stories.md` (US 12.1 à 12.5) ;_
- _`docs/04-stories-techniques.md` (ST 12.1 à 12.5)._

---

# Partie 1 — Documentation utilisateur

## Édition des scripts réservée à la modération (US 12.1)

**Objectif :** seuls les modérateurs peuvent ajouter ou importer les répliques synchronisées d'un extrait, ce qui protège les dialogues que voient les doubleurs.

**Utilisation :**
1. Connectez-vous avec un compte au rôle `MODERATEUR` (ou `ADMIN`).
2. Ouvrez `/admin/scripts/<identifiant de l'extrait>`.
3. Saisissez les lignes (texte, début, fin en secondes) ou collez un tableau JSON, puis cliquez sur *Envoyer*.

**Ce que voient les autres :**

| Situation | Résultat |
|---|---|
| Non connecté | Redirection vers la connexion, puis retour sur l'outil après connexion |
| Compte standard | Page « Accès refusé », aucun formulaire |
| Session expirée pendant la saisie | Message « Votre session a expiré : reconnectez-vous… ». Les lignes en attente sont conservées |
| Rôle retiré pendant la saisie | Message « Seule l'équipe de modération peut modifier les scripts. » |

Le script reste **visible par tous** dans le prompteur de la page de doublage.

**Nommer un modérateur :** aucun écran ne le permet. Le compte doit déjà exister ; lancez `npm run admin:moderateur -- <adresse e-mail>` sur la base de `DATABASE_URL` (mise à jour du 29/12/2026).

## Âge minimum de 15 ans (US 12.5)

**Objectif :** respecter l'âge du consentement numérique en France.

**Comportement :** à l'inscription, un âge inférieur à 15 ans affiche, sous le champ, « Vous devez avoir au moins 15 ans pour créer un compte. ». Aucun compte n'est créé. Les âges acceptés vont de 15 à 120 ans.

**Limitations :**
- l'âge est **déclaratif**, sans justificatif ;
- les comptes créés avant cette règle ne sont pas réévalués : ils se connectent normalement.

## Lecteur des extraits intégrés (US 12.2)

**Changement visible :** quand une plateforme vidéo intégrée (YouTube, Vimeo…) signale un échec, le message « La source embarquée n'a pas pu être chargée » s'affiche aussitôt, au lieu d'attendre l'expiration du délai d'attente. Un faux message « chargement expiré » n'apparaît plus quand la vidéo se charge au dernier moment.

**Limitation inchangée :** la plupart des plateformes bloquent l'intégration sans le signaler. Dans ce cas, c'est toujours le délai d'attente qui déclenche le message.

## Comportements changés depuis ce lot (mise à jour du 29/12/2026)

_Code documenté : branche `doublages-durables`, commit `a5e3965` plus les corrections commitées ensuite (pull request 67). La colonne « Contre-recette » dit ce qui a été essayé le 29/12/2026 ; le reste est lu dans le code._

| Sujet | Règle actuelle | Contre-recette | Source |
|---|---|---|---|
| Suspension | *Suspendre le compte* vise l'**auteur du contenu signalé**, jamais la personne qui signale (membre ou anonyme). Le bouton est désactivé si l'auteur est inconnu. Le compte suspendu est refusé dès la requête suivante | Essayé, conforme | `src/lib/moderation.ts` (`suspendreCompte`), `src/lib/session.ts` |
| Contenus d'un compte suspendu | Ils **restent publics**. Pour les masquer, utiliser *Retirer le contenu* | Constaté à l'essai | idem |
| Contenu retiré | Pour un visiteur : vidéo, partage, fichiers et API de la fiche répondent 404 ; la page affiche « Extrait introuvable ». Les modérateurs gardent l'accès au média | Essayé, conforme (modération, ayant droit avec identifiant, catalogue) | `src/lib/visibiliteMedia.ts` |
| Copie privée d'un doublage retiré | L'auteur peut **encore la télécharger** | Constaté, à trancher | `src/app/api/doublages/sauvegardes/[id]/fichier/route.ts` |
| Média en attente ou rejeté | Lisible par l'importeur et les modérateurs seulement | Non essayé | `src/lib/visibiliteMedia.ts` |
| Limite YouTube / Vimeo | Avant d'enregistrer, la page annonce : la voix s'enregistre et s'écoute seule, mais ni l'export du doublage ni la réécoute synchronisée avec la vidéo ne sont possibles | Parcours automatique seulement ; lecture réelle YouTube / Vimeo non essayée | `src/components/VoiceRecorder.tsx` |
| Démarrage de la vidéo (vidéo importée) | *Démarrer l'enregistrement* lance la vidéo ; la fin de l'enregistrement la met en pause. Si le navigateur refuse la lecture, la prise continue et la vidéo se lance à la main | Démarrage essayé avec un micro factice ; vrai micro non essayé | `src/components/VoiceRecorder.tsx` (`startRecording`) |

## FAQ

**Un modérateur suspendu garde-t-il l'accès à l'outil ?**
Non. Le compte est relu en base à chaque requête : la suspension ou la rétrogradation prend effet immédiatement.

**Peut-on contourner l'âge minimum en appelant l'API directement ?**
Non. La même règle est appliquée par le serveur, qui renvoie `400`.

---

# Partie 2 — Documentation technique

## Architecture et composants

| Story | Fichiers | Rôle |
|---|---|---|
| ST 12.1 | `src/lib/authGuard.ts`, `src/middleware.ts` | `/admin/scripts` ajouté aux préfixes protégés (contrôle de **présence** du cookie, runtime Edge) |
| | `src/app/admin/scripts/[extraitId]/page.tsx` | Page serveur `force-dynamic` : `exigerModerateur` → `redirect` vers la connexion ou rendu « Accès refusé » |
| | `src/app/api/extraits/[id]/script/route.ts` | `POST` : `exigerModerateur` **avant** la lecture du corps, `401` / `403` en `no-store`. `GET` public, inchangé |
| | `AdminScriptEditorClient.tsx` | Bandeau d'avertissement retiré, `messageErreurEnvoi(status)` pour 401 et 403 |
| ST 12.2 | `src/components/VideoPlayer.tsx` (`EmbedPlayer`) | Écoute native `addEventListener("error")` sur l'iframe, et drapeau synchrone `loadedRef` lu par le délai d'attente |
| ST 12.2 / 12.3 | `vitest.setup.ts` | Shim `globalThis.jest.advanceTimersByTime` → `vi.advanceTimersByTime` |
| ST 12.4 | `vitest.config.ts`, `.github/workflows/ci.yml` | Suppression de `KNOWN_FAILING` / `IS_CI_RUN`. `test:ci` est désormais un simple alias |
| ST 12.5 | `src/lib/authClient.ts` | `AGE_MINIMUM_INSCRIPTION = 15`, `AGE_MINIMUM_MESSAGE`. `AGE_MIN_REALISTE` est supprimé |

**Contrôle d'accès en deux temps** (modèle ST 4.2 / ST 7.2) :
1. Le middleware Edge vérifie seulement la présence du cookie. C'est un garde-fou d'ergonomie, car il ne peut pas vérifier la signature.
2. `exigerModerateur` (`src/lib/moderationAuth.ts`), côté Node, vérifie la signature, l'expiration et la révocation Redis. Il relit ensuite le compte en base (statut et rôle).

Toute nouvelle page ou API d'administration doit appliquer **les deux** contrôles.

## API

| Méthode | Route | Accès | Réponses |
|---|---|---|---|
| `GET` | `/api/extraits/:id/script` | Public | `200 { extraitId, lignes }` |
| `POST` | `/api/extraits/:id/script` | `MODERATEUR` / `ADMIN` | `201 { extraitId, inserted }` · `400` corps invalide · `401` sans session · `403` rôle insuffisant |
| `POST` | `/api/auth/register` | Public | `400 fieldErrors.age` si âge < 15 ou > 120 (le reste est inchangé) |

**Données :**
- aucune migration ;
- aucune nouvelle dépendance.

## Tests

```bash
npm test              # ≡ npm run test:ci — plus aucune exclusion
npx vitest run src/app/api/extraits src/app/admin/scripts   # ST 12.1
npx vitest run src/components/__tests__/VideoPlayer.test.tsx src/components/__tests__/VoiceRecorder.test.tsx  # ST 12.2/12.3
npx vitest run src/lib/__tests__/authClient.test.ts src/lib/__tests__/auth.test.ts src/components/__tests__/RegisterForm.test.tsx  # ST 12.5
```

**Ajouts :**
- `src/app/api/extraits/[id]/script/__tests__/route.test.ts` (nouveau, environnement `node`, avec `exigerModerateur` et Prisma mockés) ;
- cas ajoutés dans `authGuard`, `AdminScriptEditorClient`, `authClient`, `auth` et `RegisterForm`.

**Résultat :** la suite complète, mesurée le 2026-11-29, donne 840 tests réussis, 0 en échec et 2 ignorés. Deux fichiers ne se chargent pas dans l'environnement de développement de Claude : `st9.1` (moteur Prisma non téléchargeable) et `st9.2` (pas de MinIO). **Leur validation revient à la CI de la PR.**

## Points de vigilance

- **Shim fake timers :** il est indispensable dès qu'un test combine `vi.useFakeTimers()` et `userEvent`. Ne pas le retirer de `vitest.setup.ts`. Un test qui reste bloqué jusqu'à son timeout de 15 s révèle généralement son absence.
- **`<iframe onError>` :** React ne l'attache pas. Il faut toujours passer par une `ref` et `addEventListener`.
- **`matcher` du middleware :** il doit rester aligné avec `PROTECTED_PREFIXES`, car aucun test ne vérifie automatiquement cette cohérence.
- **Liste d'exclusion de tests :** ne pas la réintroduire sans ticket daté (cf. commentaire de `vitest.config.ts`).
- **Âge :** si le site s'ouvre à d'autres pays, le seuil de 15 ans (France) est à revoir, car il va de 13 à 16 ans selon les États membres de l'UE.

## Zones encore ouvertes

- **F4 :** les stories restantes du backlog d'origine (`Claude output/stories-techniques-site-doublage.md`) n'ont pas été examinées, faute d'accès au dossier.
- **Hors périmètre de ce lot :** les 4 E2E `test.fixme`, la promotion de modérateur, l'export EMBED et le déploiement.
- **Vérification de types :** elle est faite sur les fichiers modifiés uniquement. Le `tsc` global exige `prisma generate`, et c'est la CI qui l'exécute.
