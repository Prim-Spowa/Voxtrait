/**
 * Doublure en mémoire de `lib/signalement.ts`, réservée aux tests.
 */

import type {
  Signalement,
  SignalementStore,
} from "@/lib/signalement";

/* -------------------------------------------------------------------------- */
/*  Store en mémoire                                                           */
/* -------------------------------------------------------------------------- */

function genererId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `signalement-${crypto.randomUUID()}`;
  }
  return `signalement-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Implémentation en mémoire du `SignalementStore` — perdue au redémarrage du
 * process. Même réserve « multi-instances » que les autres stores in-memory du
 * projet (ST 3.1 / 6.1). Suffisant pour `next dev` et les tests.
 */
export function createInMemorySignalementStore(
  now: () => Date = () => new Date()
): SignalementStore {
  const rows: Signalement[] = [];

  return {
    async create(input) {
      const row: Signalement = {
        id: genererId(),
        contenuType: input.contenuType,
        contenuId: input.contenuId,
        motif: input.motif,
        auteurId: input.auteurId ?? null,
        statut: "EN_ATTENTE",
        dateCreation: now().toISOString(),
      };
      rows.push(row);
      return { ...row };
    },

    async count() {
      return rows.length;
    },

    async page({ statut, ordre = "asc", skip = 0, take }) {
      const filtres = rows.filter((row) => !statut || row.statut === statut);
      const tries = [...filtres].sort((a, b) => {
        const cmp = a.dateCreation.localeCompare(b.dateCreation) || a.id.localeCompare(b.id);
        return ordre === "asc" ? cmp : -cmp;
      });
      const fin = take === undefined ? tries.length : skip + take;
      return { items: tries.slice(skip, fin).map((row) => ({ ...row })), total: filtres.length };
    },

    async get(id) {
      const row = rows.find((r) => r.id === id);
      return row ? { ...row } : null;
    },

    async setStatut(id, statut) {
      const row = rows.find((r) => r.id === id);
      if (!row) {
        throw Object.assign(new Error(`Signalement introuvable : ${id}`), { code: "P2025" });
      }
      row.statut = statut;
      return { ...row };
    },

    async countPourContenu(contenuType, contenuId, statut) {
      return rows.filter(
        (row) =>
          row.contenuType === contenuType &&
          row.contenuId === contenuId &&
          (!statut || row.statut === statut)
      ).length;
    },
  };
}
