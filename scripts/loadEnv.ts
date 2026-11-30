/**
 * Charge `.env` (et ses variantes `.env.local`, `.env.development`…) avec le
 * même chargeur que Next.js, pour les scripts lancés hors de Next — en
 * particulier le worker (`scripts/worker.ts`), qui sinon ne voyait que les
 * variables héritées du shell (`FFMPEG_PATH`, `REDIS_URL`, `MEDIA_STORAGE_DIR`…).
 *
 * À importer **en premier** : les imports ES sont évalués dans l'ordre, donc
 * les modules suivants trouvent `process.env` déjà renseigné. Les variables
 * déjà présentes dans l'environnement du process ne sont pas écrasées.
 */

import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");
