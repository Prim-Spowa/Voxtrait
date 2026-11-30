import { loadEnvConfig } from "@next/env";
import { configDefaults, defineConfig } from "vitest/config";
import path from "node:path";

// ST 11.3 — charge `.env.test` (puis `.env`) avant l'exécution des tests, via
// le même chargeur que Next.js. Garantit que Vitest (local) et la CI voient
// les mêmes variables (`DATABASE_URL` de test, secrets de test, MinIO local).
loadEnvConfig(process.cwd(), true /* dev = true : `.env.test` prioritaire */);

// ST 12.4 — plus aucune exclusion de test : les 3 fichiers autrefois listés
// dans `KNOWN_FAILING` (FANDUB-TEST-1/2/3, ST 11.3) sont corrigés par ST 12.1
// à 12.3. `npm test` et `npm run test:ci` exécutent désormais la même suite ;
// ne pas réintroduire de liste d'exclusion sans ticket daté.

export default defineConfig({
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    globals: true,
    // L'initialisation de l'environnement jsdom est lourde sur cette machine
    // (~5 s par fichier observés) ; le défaut de 5 s pour un test entier est
    // alors trop juste pour les suites de composant qui enchaînent `userEvent`
    // + `waitFor`. Marge portée à 15 s.
    testTimeout: 15000,
    // `.trunk/` (outillage du linter Trunk) contient une arborescence
    // temporaire profondément imbriquée qui fait planter le parcours de
    // fichiers de Vitest (`EBUSY: scandir`). On l'exclut explicitement, en
    // plus des exclusions par défaut (`node_modules`, `dist`, …).
    // `e2e/` relève de Playwright, pas de Vitest.
    exclude: [
      ...configDefaults.exclude,
      "**/.trunk/**",
      "**/e2e/**",
    ],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  // `tsconfig.json` fixe `"jsx": "preserve"` (Next.js fait sa propre
  // transformation JSX). Sans plugin React, l'esbuild de Vitest retomberait
  // sur la transformation « classic » (`React.createElement`) et échouerait
  // avec « React is not defined » dans tous les tests de composant. On force
  // le runtime JSX automatique (`react/jsx-runtime`), qui n'exige pas d'avoir
  // `React` dans la portée.
  // Vitest 4 s'appuie sur Vite 8, qui transforme le TS/JSX avec Oxc et non
  // plus esbuild : l'option `esbuild` est ignorée (les `.tsx` échouaient alors
  // avec « Unexpected JSX expression »). La même configuration passe par `oxc`.
  oxc: {
    jsx: {
      runtime: "automatic",
      importSource: "react",
    },
  },
});
