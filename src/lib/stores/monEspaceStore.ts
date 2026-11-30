/**
 * Adaptateur Prisma de `MonEspaceStore` (`src/lib/monEspace.ts`) — ST 13.3.
 * Serveur uniquement.
 */

import { prisma } from "@/lib/prisma";
import type { CompteMonEspace, MonEspaceStore } from "@/lib/monEspace";
import type { StatutExtrait } from "@/lib/catalogueAdminClient";

interface Delegates {
  utilisateur: { findUnique(args: unknown): Promise<CompteMonEspace | null> };
  extrait: {
    findMany(args: unknown): Promise<
      { id: string; titre: string; statut: StatutExtrait; motifRefus: string | null; createdAt: Date }[]
    >;
    count(args: unknown): Promise<number>;
  };
  doublage: { findMany(args: unknown): Promise<{ id: string; extraitId: string; dateCreation: Date }[]> };
  favori: { findMany(args: unknown): Promise<{ extraitId: string; dateAjout: Date }[]> };
}

export function getMonEspaceStore(): MonEspaceStore {
  const p = prisma as unknown as Delegates;

  return {
    compte: (id) =>
      p.utilisateur.findUnique({
        where: { id },
        select: { prenom: true, nom: true, email: true, role: true, statut: true, dateCreation: true },
      }),
    imports: (id) =>
      p.extrait.findMany({
        where: { importeParId: id },
        orderBy: { createdAt: "desc" },
        select: { id: true, titre: true, statut: true, motifRefus: true, createdAt: true },
      }),
    derniersDoublages: (id, limite) =>
      p.doublage.findMany({
        where: { utilisateurId: id },
        orderBy: { dateCreation: "desc" },
        take: limite,
        select: { id: true, extraitId: true, dateCreation: true },
      }),
    derniersFavoris: (id, limite) =>
      p.favori.findMany({
        where: { utilisateurId: id },
        orderBy: { dateAjout: "desc" },
        take: limite,
        select: { extraitId: true, dateAjout: true },
      }),
    extraits: (ids) =>
      p.extrait.findMany({
        where: { id: { in: ids } },
        select: { id: true, titre: true, statut: true },
      }),
    compterImportsEnAttente: () => p.extrait.count({ where: { statut: "EN_ATTENTE" } }),
  };
}
