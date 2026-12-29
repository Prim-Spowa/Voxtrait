// Lance l'application Next et le worker BullMQ ensemble. Si l'un des deux
// s'arrête, l'autre est arrêté aussi et le code de sortie est non nul.
//
//   node scripts/lancer.mjs start [--port 3000]   (après `npm run build`)
//   node scripts/lancer.mjs dev   [--port 3000]
//
// Les deux processus héritent de l'environnement du shell, qui prime sur `.env`.

import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const [mode, ...optionsNext] = process.argv.slice(2);

if (mode !== "start" && mode !== "dev") {
  console.error("Usage : node scripts/lancer.mjs <start|dev> [options de next]");
  process.exit(1);
}
if (mode === "start" && !existsSync(".next/BUILD_ID")) {
  console.error("Aucune application construite (.next absent) : lancez d'abord `npm run build`.");
  process.exit(1);
}

// Le worker charge les mêmes fichiers `.env*` que l'application.
const envWorker = { ...process.env };
if (mode === "start") envWorker.NODE_ENV ??= "production";

const enfants = [
  ["app", [require.resolve("next/dist/bin/next"), mode, ...optionsNext], process.env],
  ["worker", ["--import", "tsx", "scripts/worker.ts"], envWorker],
].map(([nom, args, env]) => ({
  nom,
  proc: spawn(process.execPath, args, { stdio: "inherit", env }),
}));

let arret = false;

function arreter(code) {
  if (arret) return;
  arret = true;
  for (const { proc } of enfants) {
    if (proc.exitCode !== null || proc.signalCode !== null) continue;
    // Sous Windows, `kill` laisse vivre les petits-enfants (serveur de `next dev`).
    if (process.platform === "win32") {
      spawnSync("taskkill", ["/pid", String(proc.pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      proc.kill("SIGTERM");
    }
  }
  process.exitCode = code;
}

for (const { nom, proc } of enfants) {
  proc.on("exit", (code, signal) => {
    if (!arret) console.error(`[lancer] « ${nom} » s'est arrêté (${signal ?? code}) : arrêt de tout.`);
    arreter(code || 1);
  });
}

process.on("SIGINT", () => arreter(0));
process.on("SIGTERM", () => arreter(0));
