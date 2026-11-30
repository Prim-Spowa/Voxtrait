/**
 * Store des jobs de génération de doublage (ST 3.1 / ST 9.3), adossé à Redis.
 *
 * Partagé entre `POST /api/doublages`, `GET /api/doublages/:id`, la page
 * publique `/doublage/:id` et le worker de mixage (`scripts/worker.ts`), qui
 * tournent dans des process distincts : Redis est donc la seule source de
 * vérité. L'implémentation en mémoire (`createInMemoryDoublageJobStore`,
 * `lib/doublage.ts`) n'est utilisée que par les tests unitaires.
 */

import type { DoublageJob, DoublageJobInput, DoublageJobStore } from "@/lib/doublage";
import { getRedisClient } from "@/lib/media/redisConnection";
import { createRedisJobStore } from "@/lib/media/redisJobStore";

const globalForDoublage = globalThis as unknown as {
  doublageJobStore?: DoublageJobStore;
};

/** Même statut et visibilité initiale que `createInMemoryDoublageJobStore` (`lib/doublage.ts`). */
function createRedisDoublageJobStore(): DoublageJobStore {
  return createRedisJobStore<DoublageJobInput, DoublageJob>("doublage", {
    redis: getRedisClient(),
    keyPrefix: "doublage-job:",
    buildInitial: (id, ts, input) => ({
      id,
      status: "en_attente",
      progress: 0,
      createdAt: ts,
      updatedAt: ts,
      visibilite: "privee",
      input,
    }),
  });
}

/** Singleton `globalThis` (survit au hot-reload Next, cf. `lib/prisma.ts`). */
export function getDoublageJobStore(): DoublageJobStore {
  if (!globalForDoublage.doublageJobStore) {
    globalForDoublage.doublageJobStore = createRedisDoublageJobStore();
  }
  return globalForDoublage.doublageJobStore;
}
