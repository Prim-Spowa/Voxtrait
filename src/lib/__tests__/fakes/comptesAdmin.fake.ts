/** Doublure en mémoire de la gestion des comptes, réservée aux tests. */

import type { CompteAdmin, CompteAdminStore, ComptesAdminDeps } from "@/lib/comptesAdmin";
import type { CreerDecisionInput, DecisionModerationStore } from "@/lib/moderation";

export function compte(id: string, extra: Partial<CompteAdmin> = {}): CompteAdmin {
  return {
    id,
    prenom: `Prenom-${id}`,
    nom: `Nom-${id}`,
    email: `${id}@example.test`,
    role: "UTILISATEUR",
    statut: "ACTIF",
    dateCreation: new Date("2026-01-01T00:00:00Z"),
    ...extra,
  };
}

export function creerComptesEnMemoire(initiaux: CompteAdmin[]) {
  // Le hash traîne sur la ligne, comme en base : il ne doit jamais ressortir.
  let lignes = new Map(initiaux.map((c) => [c.id, { ...c, motDePasseHash: "hash-secret" }]));
  const journal: CreerDecisionInput[] = [];
  let journalCasse = false;
  let concurrent: string | null = null;

  const comptes: CompteAdminStore = {
    async trouver(id) {
      const ligne = lignes.get(id);
      return ligne ? { ...ligne } : null;
    },
    async compter() {
      return lignes.size;
    },
    async lister(_filtre, skip, take) {
      return [...lignes.values()].slice(skip, skip + take).map((c) => ({ ...c }));
    },
    async changerStatut(id, vers) {
      const ligne = lignes.get(id);
      if (!ligne) return false;
      if (concurrent === id) {
        ligne.statut = "SUSPENDU";
        return false;
      }
      if (ligne.statut === vers || (vers === "SUSPENDU" && ligne.role === "ADMIN")) return false;
      ligne.statut = vers;
      return true;
    },
  };
  const decisions = {
    async create(input: CreerDecisionInput) {
      if (journalCasse) throw new Error("journal indisponible");
      journal.push(input);
    },
  } as unknown as DecisionModerationStore;

  const deps = {
    comptes,
    async transaction<T>(fn: Parameters<ComptesAdminDeps["transaction"]>[0]): Promise<T> {
      const avant = new Map([...lignes].map(([id, c]) => [id, { ...c }]));
      try {
        return (await fn({ comptes, journal: decisions })) as T;
      } catch (err) {
        lignes = avant;
        throw err;
      }
    },
    casserJournal: () => void (journalCasse = true),
    concurrentSuspend: (id: string) => void (concurrent = id),
  };

  return { deps, journal, statut: (id: string) => lignes.get(id)?.statut };
}
