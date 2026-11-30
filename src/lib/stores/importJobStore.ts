/**
 * Store des jobs d'import (ST 5.1 / ST 9.3), adossé à Redis.
 *
 * Partagé entre `POST /api/import`, `GET /api/import/:id` et le worker de
 * compression (`scripts/worker.ts`), qui tournent dans des process distincts :
 * Redis est donc la seule source de vérité. L'implémentation en mémoire
 * (`createInMemoryImportJobStore`, `lib/import.ts`) n'est utilisée que par les
 * tests unitaires, par injection directe.
 */

import type { ImportJob, ImportJobInput, ImportJobStore } from "@/lib/import";
import { getRedisClient } from "@/lib/media/redisConnection";
import { createRedisJobStore } from "@/lib/media/redisJobStore";

const globalForImport = globalThis as unknown as {
  importJobStore?: ImportJobStore;
};

/** Mêmes champs et statut initial que `createInMemoryImportJobStore` (`lib/import.ts`). */
function createRedisImportJobStore(): ImportJobStore {
  return createRedisJobStore<ImportJobInput, ImportJob>("import", {
    redis: getRedisClient(),
    keyPrefix: "import-job:",
    buildInitial: (id, ts, input) => ({
      id,
      status: "en_attente",
      progress: 0,
      createdAt: ts,
      updatedAt: ts,
      input,
    }),
  });
}

/** Singleton `globalThis` (survit au hot-reload Next, cf. `lib/prisma.ts`). */
export function getImportJobStore(): ImportJobStore {
  if (!globalForImport.importJobStore) {
    globalForImport.importJobStore = createRedisImportJobStore();
  }
  return globalForImport.importJobStore;
}
