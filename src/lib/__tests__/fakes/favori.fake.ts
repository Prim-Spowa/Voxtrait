/**
 * Doublure en mémoire de `lib/favori.ts`, réservée aux tests.
 */

import type {
  Favori,
  FavoriStore,
} from "@/lib/favori";

/* -------------------------------------------------------------------------- */
/*  Store en mémoire                                                          */
/* -------------------------------------------------------------------------- */

function genererId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `favori-${crypto.randomUUID()}`;
  }
  return `favori-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Implémentation en mémoire du `FavoriStore` — perdue au redémarrage du
 * process. Même réserve « multi-instances » que les autres stores en mémoire
 * (ST 3.1, 5.1, 6.1) : en production, c'est Prisma/Postgres qui persiste
 * réellement. Suffisant pour `next dev` (process unique) et les tests.
 *
 * Émule la contrainte d'unicité `(utilisateurId, extraitId)` du schéma :
 * `create` sur un couple déjà présent lève une erreur `code: "P2002"`, comme
 * Prisma — `ajouterFavori` s'appuie sur `find` en amont, ce garde-fou ne sert
 * que de filet en cas de course.
 */
export function createInMemoryFavoriStore(
  now: () => Date = () => new Date()
): FavoriStore {
  const rows = new Map<string, Favori>();

  return {
    async create(input) {
      const existing = [...rows.values()].find(
        (row) => row.utilisateurId === input.utilisateurId && row.extraitId === input.extraitId
      );
      if (existing) {
        throw Object.assign(
          new Error("Unique constraint failed on the fields: (`utilisateur_id`,`extrait_id`)"),
          { code: "P2002" }
        );
      }

      const row: Favori = {
        id: genererId(),
        utilisateurId: input.utilisateurId,
        extraitId: input.extraitId,
        dateAjout: now().toISOString(),
      };
      rows.set(row.id, row);
      return { ...row };
    },

    async delete(utilisateurId, extraitId) {
      const found = [...rows.entries()].find(
        ([, row]) => row.utilisateurId === utilisateurId && row.extraitId === extraitId
      );
      if (!found) return false;
      rows.delete(found[0]);
      return true;
    },

    async find(utilisateurId, extraitId) {
      const row = [...rows.values()].find(
        (r) => r.utilisateurId === utilisateurId && r.extraitId === extraitId
      );
      return row ? { ...row } : null;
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
  function sortedRowsFor(utilisateurId: string): Favori[] {
    return [...rows.values()]
      .filter((row) => row.utilisateurId === utilisateurId)
      .sort((a, b) => b.dateAjout.localeCompare(a.dateAjout) || b.id.localeCompare(a.id));
  }
}
