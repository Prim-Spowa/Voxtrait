/**
 * Doublure en mémoire de `lib/doublageSauvegarde.ts`, réservée aux tests.
 */

import type {
  DoublageSauvegarde,
  DoublageSauvegardeStore,
} from "@/lib/doublageSauvegarde";

/* -------------------------------------------------------------------------- */
/*  Store en mémoire                                                           */
/* -------------------------------------------------------------------------- */

function genererId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `doublage-sauv-${crypto.randomUUID()}`;
  }
  return `doublage-sauv-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Implémentation en mémoire du `DoublageSauvegardeStore` — perdue au
 * redémarrage du process. Même réserve « multi-instances » que les stores de
 * jobs (ST 3.1 / 5.1) : en production, c'est Prisma/Postgres qui persiste
 * réellement. Suffisant pour `next dev` (process unique) et les tests.
 *
 * Émule la contrainte d'unicité `(utilisateurId, jobId)` du schéma : `create`
 * sur un couple déjà présent lève une erreur `code: "P2002"`, comme Prisma —
 * `sauvegarderDoublage` s'appuie sur `findByJob` en amont, ce garde-fou ne sert
 * que de filet en cas de course.
 */
export function createInMemoryDoublageSauvegardeStore(
  now: () => Date = () => new Date()
): DoublageSauvegardeStore {
  const rows = new Map<string, DoublageSauvegarde>();

  return {
    async create(input) {
      const existing = [...rows.values()].find(
        (row) => row.utilisateurId === input.utilisateurId && row.jobId === input.jobId
      );
      if (existing) {
        throw Object.assign(
          new Error("Unique constraint failed on the fields: (`utilisateur_id`,`job_id`)"),
          { code: "P2002" }
        );
      }

      const row: DoublageSauvegarde = {
        id: genererId(),
        utilisateurId: input.utilisateurId,
        extraitId: input.extraitId,
        jobId: input.jobId,
        fichierUrl: input.fichierUrl,
        visibilite: input.visibilite ?? "PRIVEE",
        dateCreation: now().toISOString(),
      };
      rows.set(row.id, row);
      return { ...row };
    },

    async get(id) {
      const row = rows.get(id);
      return row ? { ...row } : null;
    },

    async findByJob(utilisateurId, jobId) {
      const row = [...rows.values()].find(
        (r) => r.utilisateurId === utilisateurId && r.jobId === jobId
      );
      return row ? { ...row } : null;
    },

    async disponibilites(sauvegardes) {
      return new Map(sauvegardes.map((s) => [s.id, "DISPONIBLE" as const]));
    },

    async listByUtilisateur(utilisateurId) {
      return sortedRowsFor(utilisateurId).map((row) => ({ ...row }));
    },

    async pageByUtilisateur(utilisateurId, { skip, take }) {
      const all = sortedRowsFor(utilisateurId);
      return {
        items: all.slice(skip, skip + take).map((row) => ({ ...row })),
        total: all.length,
      };
    },
  };

  /** Lignes d'un utilisateur, les plus récentes d'abord (tri stable sur `id`). */
  function sortedRowsFor(utilisateurId: string): DoublageSauvegarde[] {
    return [...rows.values()]
      .filter((row) => row.utilisateurId === utilisateurId)
      .sort(
        (a, b) =>
          b.dateCreation.localeCompare(a.dateCreation) || b.id.localeCompare(a.id)
      );
  }
}
