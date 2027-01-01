// Environnement des E2E : `.env.test`, sur lequel les variables du shell
// priment. Les gardes ci-dessous empêchent d'écrire dans la base ou la file de
// jobs de développement.
import fs from "node:fs";
import path from "node:path";

/** Base Redis réservée aux E2E (le développement utilise la base 0). */
const BASE_REDIS_E2E = 15;

function lireFichierEnv(nom: string): Record<string, string> {
  const fichier = path.join(process.cwd(), nom);
  const vars: Record<string, string> = {};
  if (!fs.existsSync(fichier)) return vars;
  for (const ligne of fs.readFileSync(fichier, "utf8").split(/\r?\n/)) {
    const m = ligne.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/i);
    if (m) vars[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return vars;
}

export function preparerEnvE2E(): Record<string, string> {
  const fichierTest = lireFichierEnv(".env.test");
  // Seuls les chemins FFmpeg sont repris de `.env` : ils dépendent du poste.
  const poste = lireFichierEnv(".env");
  for (const cle of ["FFMPEG_PATH", "FFPROBE_PATH"]) {
    if (poste[cle]) process.env[cle] ??= poste[cle];
  }
  for (const [cle, valeur] of Object.entries(fichierTest)) {
    process.env[cle] ??= valeur;
  }

  const base = new URL(process.env.DATABASE_URL ?? "").pathname.slice(1);
  if (!base.endsWith("_test")) {
    throw new Error(
      `E2E refusés : DATABASE_URL vise la base « ${base} ». Seule une base « *_test » est acceptée.`
    );
  }

  const redis = new URL(process.env.REDIS_URL || "redis://127.0.0.1:6379");
  if (!Number(redis.pathname.slice(1))) redis.pathname = `/${BASE_REDIS_E2E}`;
  process.env.REDIS_URL = redis.toString();
  process.env.MEDIA_STORAGE_DIR ??= path.join(".data", "e2e-media");

  const transmises = [
    ...Object.keys(fichierTest),
    "REDIS_URL",
    "MEDIA_STORAGE_DIR",
    "FFMPEG_PATH",
    "FFPROBE_PATH",
  ];
  return Object.fromEntries(
    transmises.flatMap((cle) => (process.env[cle] ? [[cle, process.env[cle] as string]] : []))
  );
}
