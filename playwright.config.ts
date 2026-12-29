import { defineConfig, devices } from "@playwright/test";
import { preparerEnvE2E } from "./e2e/support/env";

// ST 11.3 — `.env.test` (versionné) est partagé local / CI ; les variables du
// shell priment (ex. `DATABASE_URL` sur un autre port).
const envE2E = preparerEnvE2E();

const PORT = Number(process.env.E2E_PORT ?? 3100);
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/support/nettoyage.ts",
  // Un seul worker : les scénarios partagent la base `fandub_test` seedée et
  // certains créent des comptes / signalements. Paralléliser demanderait une
  // isolation par test encore à cadrer (cf. dev-note ST 11.3).
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  timeout: 30_000,
  expect: { timeout: 10_000 },

  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },

  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // Micro factice de Chromium : un vrai flux audio, sans matériel.
        permissions: ["microphone"],
        launchOptions: {
          args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
        },
      },
    },
  ],

  // Démarre l'application ET le worker sur un port dédié. `E2E_SERVEUR=start`
  // teste l'application construite (`npm run build` au préalable). Jamais de
  // réutilisation d'un serveur existant : il pourrait viser la base de dev.
  // Prérequis : services Docker + base `*_test` migrée et seedée.
  webServer: {
    command: `node scripts/lancer.mjs ${process.env.E2E_SERVEUR === "start" ? "start" : "dev"} --port ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 120_000,
    stdout: "pipe",
    stderr: "pipe",
    env: envE2E,
  },
});
