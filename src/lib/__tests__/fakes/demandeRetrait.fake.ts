/**
 * Doublure en mémoire de `lib/demandeRetrait.ts`, réservée aux tests.
 */

import type {
  DemandeRetrait,
  DemandeRetraitStore,
} from "@/lib/demandeRetrait";

/* -------------------------------------------------------------------------- */
/*  Store en mémoire                                                           */
/* -------------------------------------------------------------------------- */

function genererId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `demande-retrait-${crypto.randomUUID()}`;
  }
  return `demande-retrait-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Implémentation en mémoire du `DemandeRetraitStore` — perdue au redémarrage du
 * process. Même réserve « multi-instances » que les autres stores in-memory du
 * projet (ST 3.1 / 6.1 / 7.1 / 7.2).
 */
export function createInMemoryDemandeRetraitStore(
  now: () => Date = () => new Date()
): DemandeRetraitStore {
  const rows: DemandeRetrait[] = [];

  return {
    async create(input) {
      const row: DemandeRetrait = {
        id: genererId(),
        contenuType: input.contenuType,
        contenuId: input.contenuId,
        oeuvre: input.oeuvre,
        demandeurNom: input.demandeurNom,
        demandeurEmail: input.demandeurEmail,
        demandeurOrganisation: input.demandeurOrganisation ?? null,
        motif: input.motif,
        declarationBonneFoi: input.declarationBonneFoi,
        statut: "EN_ATTENTE",
        commentaireTraitement: null,
        traiteeParId: null,
        dateCreation: now().toISOString(),
        dateTraitement: null,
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
        const cmp =
          a.dateCreation.localeCompare(b.dateCreation) || a.id.localeCompare(b.id);
        return ordre === "asc" ? cmp : -cmp;
      });
      const fin = take === undefined ? tries.length : skip + take;
      return {
        items: tries.slice(skip, fin).map((row) => ({ ...row })),
        total: filtres.length,
      };
    },

    async get(id) {
      const row = rows.find((r) => r.id === id);
      return row ? { ...row } : null;
    },

    async clore(id, input) {
      const row = rows.find((r) => r.id === id);
      if (!row) {
        throw Object.assign(new Error(`Demande de retrait introuvable : ${id}`), {
          code: "P2025",
        });
      }
      row.statut = input.statut;
      row.traiteeParId = input.traiteeParId;
      row.commentaireTraitement = input.commentaireTraitement;
      row.dateTraitement = input.dateTraitement;
      return { ...row };
    },

    async all() {
      return rows.map((row) => ({ ...row }));
    },
  };
}
