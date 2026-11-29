# 04 — Stories techniques : lot de finition (Epic 12)

_Source : `docs/03-user-stories.md`, validé le 2026-11-29._

## Stack

**Stack conservée, sans aucune nouvelle dépendance.** Next.js 14 (App Router), TypeScript, Prisma/PostgreSQL, Redis, Vitest et Testing Library. Le lot ne fait que durcir l'existant, et changer de stack n'apporterait rien. Tout le lot réutilise des mécanismes déjà en place et éprouvés :

- `exigerModerateur` (ST 7.2) pour le contrôle de rôle ;
- `collectRegistrationErrors` (ST 4.1) pour la validation partagée entre client et serveur ;
- le middleware Edge (ST 4.2) pour la redirection vers la connexion.

_Alternative écartée :_ un middleware vérifiant le rôle sur le runtime Edge. Il ne sait pas vérifier la signature HMAC ni relire le compte en base. C'est précisément pour cette raison que le projet a fait le choix inverse (cf. `src/middleware.ts`).

## Diagnostic préalable (mesuré le 2026-11-29)

| Fichier | Échecs | Cause réelle | Nature |
|---|---|---|---|
| `AdminScriptEditorClient.test.tsx` | 1 | La bannière « aucun contrôle d'accès » porte `role="alert"`, donc `getByRole("alert")` trouve 2 éléments | Effet de bord du défaut F1 : disparaît avec ST 12.1 |
| `VoiceRecorder.test.tsx` | 3 | Testing Library attend un `setTimeout(0)` réel quand les timers sont factices, car il ne détecte les fake timers que via un global `jest`, absent sous Vitest. `user.click` ne rend donc jamais la main (délai de 15 s dépassé) | Environnement de test |
| `VideoPlayer.test.tsx` | 1 / 3 | Même cause d'environnement (horloge de secours) | Environnement de test |
| `VideoPlayer.test.tsx` | 2 / 3 | **Défauts du composant `EmbedPlayer`** : (a) React n'attache pas `onError` sur une `<iframe>`, donc le gestionnaire d'erreur est du code mort ; (b) le délai d'attente lit l'état `loaded` via le rendu, donc un `load` survenu dans le même lot que l'expiration est ignoré et une erreur s'affiche à tort | Bug du composant |

La correction d'environnement a été vérifiée : avec un shim `jest` dans `vitest.setup.ts`, VoiceRecorder passe 12/12 et l'horloge du VideoPlayer passe.

---

## ST 12.1 — Contrôle du rôle `MODERATEUR` sur l'outil de script (US 12.1)

**Résumé :** même double garde que `/admin/moderation` : présence du cookie dans le middleware, puis `exigerModerateur` côté Node, dans la page et dans `POST`. `GET` reste public.

**Tâches**

- [ ] `src/lib/authGuard.ts` : ajouter `/admin/scripts` à `PROTECTED_PREFIXES`.
- [ ] `src/middleware.ts` : ajouter `/admin/scripts/:path*` au `matcher` (cohérence documentée avec `PROTECTED_PREFIXES`).
- [ ] `src/app/admin/scripts/[extraitId]/page.tsx` :
  - page `async` et `dynamic = "force-dynamic"` ;
  - `exigerModerateur(cookies())` ;
  - `NonAuthentifieError` → `redirect(buildLoginRedirectPath('/admin/scripts/:id'))` ;
  - `RoleInsuffisantError` → page « Accès refusé » (même rendu que `/admin/moderation`).
- [ ] `src/app/api/extraits/[id]/script/route.ts` (`POST`) :
  - `exigerModerateur` avant toute lecture du corps de la requête ;
  - `401` / `403` avec un corps JSON `{ error }` ;
  - retirer le commentaire « ⚠️ Aucun contrôle d'accès ».
- [ ] `AdminScriptEditorClient.tsx` :
  - supprimer la bannière d'avertissement et le commentaire d'en-tête ;
  - afficher un message dédié sur `401` (« session expirée, reconnectez-vous ») et sur `403`, au lieu de « Erreur 403 ».
- [ ] Tests :
  - `authGuard.test.ts` : `/admin/scripts/x` est protégé ;
  - nouveau `script-route.test.ts` : POST sans session → 401, compte standard → 403, modérateur → 201, GET public → 200, avec `exigerModerateur` mocké ;
  - `AdminScriptEditorClient.test.tsx` : adapter les tests qui vérifiaient la bannière, ajouter le cas 403.
- [ ] README : mettre à jour la procédure ST 1.3 (retirer « ⚠️ non authentifié ») et ajouter la ligne ST 12.1.

**Impacts :**
- l'outil n'est plus utilisable sans compte modérateur, ce qui est voulu ;
- aucun autre appelant de `POST` (vérifié) ;
- aucune migration.

**Points d'attention :**
- `exigerModerateur` relit le compte en base : un modérateur rétrogradé ou suspendu perd l'accès immédiatement ;
- pas de `Cache-Control` public sur les réponses 401 et 403.

**DoD :**
- tests unitaires verts ;
- critères d'acceptation 1 à 6 de l'US couverts ;
- README à jour ;
- CI verte.

**Estimation :** 0,5 j.

---

## ST 12.2 — Correctifs du composant `EmbedPlayer` et du test VideoPlayer (US 12.2)

**Tâches**

- [ ] Erreur d'iframe : écouter l'évènement natif `error` via `ref` + `addEventListener` dans un `useEffect`, à la place du `onError` JSX ignoré par React.
- [ ] Délai d'attente : marquer le chargement dans un `useRef` (`loadedRef.current = true` dans `onLoad`), lu par le callback du `setTimeout`. L'état `loaded` est conservé pour le rendu. Un `load` qui arrive juste avant l'expiration n'est plus perdu.
- [ ] Correction d'environnement commune (également ST 12.3) : dans `vitest.setup.ts`, exposer un global `jest.advanceTimersByTime` délégué à `vi`. C'est le contournement documenté par Testing Library pour qu'il avance les fake timers de Vitest. Le commentaire en explique la raison.
- [ ] Tests : les 10 tests de `VideoPlayer.test.tsx` passent **sans modifier leurs assertions**.

**Impacts :**
- comportement réel amélioré : une iframe qui émet `error` affiche désormais le message dédié, au lieu d'attendre le délai d'expiration ;
- aucun changement d'API du composant.

**Points d'attention :** en navigateur, une iframe déclenche rarement `error`. Le délai d'attente reste donc le filet principal, et il est inchangé.

**DoD :**
- 10/10 tests verts ;
- aucune assertion affaiblie ;
- commentaire « hypothèse ST 1.2 » conservé.

**Estimation :** 0,5 j.

---

## ST 12.3 — Fiabilisation du test VoiceRecorder (US 12.3)

**Tâches**

- [ ] Profiter du shim de ST 12.2 : aucun changement de composant n'est nécessaire, et c'est vérifié (12/12).
- [ ] Relire les 3 tests concernés pour s'assurer qu'ils vérifient bien le comportement décrit dans l'US : arrêt automatique, repli EMBED, décalage de la piste vocale.

**DoD :** 12/12 tests verts, sans changement d'assertion.

**Estimation :** 0,1 j.

---

## ST 12.4 — Fin des exclusions de tests (US 12.4)

**Tâches**

- [ ] `AdminScriptEditorClient.test.tsx` passe après ST 12.1 : il n'y a plus qu'un seul `role="alert"`.
- [ ] `vitest.config.ts` : supprimer `KNOWN_FAILING`, `IS_CI_RUN` et l'exclusion conditionnelle, et réécrire le commentaire.
- [ ] `package.json` : `test:ci` reste un alias de `vitest run`, conservé pour la CI.
- [ ] `.github/workflows/ci.yml` et README : retirer les mentions des 3 tests exclus et marquer les tickets FANDUB-TEST-1/2/3 comme soldés.

**DoD :**
- `npm test` et `npm run test:ci` exécutent la même suite ;
- 0 échec hors tests d'intégration qui exigent des services ;
- CI verte.

**Estimation :** 0,25 j.

---

## ST 12.5 — Âge minimum de 15 ans à l'inscription (US 12.5)

**Résumé :** la règle vit dans `collectRegistrationErrors` (`src/lib/authClient.ts`), déjà appelée par `RegisterForm` et par `POST /api/auth/register`. Une seule modification couvre donc le client et le serveur.

**Tâches**

- [ ] `authClient.ts` :
  - nouvelle constante `AGE_MINIMUM_INSCRIPTION = 15` (consentement numérique en France, avec commentaire de référence) ;
  - `age < 15` → « Vous devez avoir au moins 15 ans pour créer un compte. » ;
  - `age > AGE_MAX_REALISTE` → message de plage conservé ;
  - `AGE_MIN_REALISTE` supprimé et remplacé.
- [ ] `RegisterForm.tsx` : attribut `min` sur le champ âge s'il existe (aide de saisie uniquement). Le message vient de la validation partagée.
- [ ] Tests :
  - `authClient.test.ts` : 14 refusé avec le message exact, 15 accepté, 120 accepté, 121 refusé ;
  - `auth.test.ts` : l'inscription serveur avec 14 renvoie l'erreur sur le champ `age` ;
  - `RegisterForm.test.tsx` : le message s'affiche sous le champ.
- [ ] README : mettre à jour la ligne ST 4.1 (« ⚠️ aucun seuil d'âge » → « 15 ans minimum, ST 12.5 »).

**Impacts :**
- aucun effet sur la connexion ni sur les comptes existants, car la règle ne s'applique qu'à l'inscription ;
- aucune migration ;
- le `seed` ne crée pas d'utilisateur, à vérifier pendant le développement.

**DoD :**
- tests verts ;
- message identique à l'US ;
- README à jour.

**Estimation :** 0,25 j.

---

## Plan de développement

**Ordre :** ST 12.1 → ST 12.4 (partie test admin) → ST 12.2 → ST 12.3 → ST 12.4 (retrait des exclusions) → ST 12.5 → PR.

**Total estimé :** environ 1,6 j.

**Livraison :**
- une branche `finition-epic-12` avec un commit par story ;
- une PR vers `main` de `Prim-Spowa/Voxtrait`, qui demande un accès en écriture au dépôt au moment du push.

**Limite d'environnement :**
- les tests d'intégration Postgres et MinIO (`st9.x`) ne peuvent pas tourner ici, car le moteur Prisma n'est pas téléchargeable ;
- ils seront validés par la CI de la PR.
