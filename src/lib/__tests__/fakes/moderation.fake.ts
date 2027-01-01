/**
 * Doublure en mémoire de `lib/moderation.ts`, réservée aux tests.
 */

import type {
  DecisionModeration,
  DecisionModerationStore,
} from "@/lib/moderation";

/* -------------------------------------------------------------------------- */
/*  Journal — store en mémoire                                                 */
/* -------------------------------------------------------------------------- */

function genererId(prefixe: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefixe}-${crypto.randomUUID()}`;
  }
  return `${prefixe}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * `DecisionModerationStore` en mémoire — perdu au redémarrage du process (même
 * réserve « multi-instances » que les autres stores in-memory du projet).
 * Suffisant pour `next dev` et les tests.
 */
export function createInMemoryDecisionModerationStore(
  now: () => Date = () => new Date()
): DecisionModerationStore {
  const rows: DecisionModeration[] = [];

  return {
    async create(input) {
      const row: DecisionModeration = {
        id: genererId("decision"),
        action: input.action,
        moderateurId: input.moderateurId ?? null,
        signalementId: input.signalementId ?? null,
        contenuType: input.contenuType ?? null,
        contenuId: input.contenuId ?? null,
        compteCibleId: input.compteCibleId ?? null,
        demandeRetraitId: input.demandeRetraitId ?? null,
        commentaire: input.commentaire ?? null,
        dateCreation: now().toISOString(),
      };
      rows.push(row);
      return { ...row };
    },
    async page({ skip, take }) {
      const tries = [...rows].sort(
        (a, b) =>
          b.dateCreation.localeCompare(a.dateCreation) || b.id.localeCompare(a.id)
      );
      return { items: tries.slice(skip, skip + take).map((r) => ({ ...r })), total: rows.length };
    },
  };
}
