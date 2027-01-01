/**
 * Adaptateur Prisma de la gestion des comptes. Le `select` est explicite : le
 * mot de passe haché n'est jamais lu. Serveur uniquement.
 */

import type { Prisma } from "@prisma/client";
import type { CompteAdminStore, ComptesAdminDeps, FiltreComptes } from "@/lib/comptesAdmin";
import { prisma } from "@/lib/prisma";
import { prismaDecisionModerationStore } from "@/lib/stores/moderationStores";

const SELECT_COMPTE_ADMIN = {
  id: true,
  prenom: true,
  nom: true,
  email: true,
  role: true,
  statut: true,
  dateCreation: true,
} as const;

function where({ mots, statut }: FiltreComptes): Prisma.UtilisateurWhereInput {
  return {
    ...(statut ? { statut } : {}),
    AND: mots.map((mot) => {
      // Prisma transmet `%` et `_` tels quels à `ILIKE` : ce sont ici des caractères ordinaires.
      const litteral = mot.replace(/[\\%_]/g, "\\$&");
      const contient = { contains: litteral, mode: "insensitive" as const };
      return { OR: [{ prenom: contient }, { nom: contient }, { email: contient }] };
    }),
  };
}

export function prismaCompteAdminStore(
  client: Prisma.TransactionClient = prisma
): CompteAdminStore {
  return {
    trouver: (id) =>
      client.utilisateur.findUnique({ where: { id }, select: SELECT_COMPTE_ADMIN }),
    compter: (filtre) => client.utilisateur.count({ where: where(filtre) }),
    lister: (filtre, skip, take) =>
      client.utilisateur.findMany({
        where: where(filtre),
        orderBy: [{ dateCreation: "desc" }, { id: "desc" }],
        skip,
        take,
        select: SELECT_COMPTE_ADMIN,
      }),
    async changerStatut(id, vers) {
      const { count } = await client.utilisateur.updateMany({
        where:
          vers === "SUSPENDU"
            ? { id, statut: "ACTIF", role: { not: "ADMIN" } }
            : { id, statut: "SUSPENDU" },
        data: { statut: vers },
      });
      return count === 1;
    },
  };
}

export function getComptesAdminDeps(): ComptesAdminDeps {
  return {
    comptes: prismaCompteAdminStore(),
    transaction: (fn) =>
      prisma.$transaction((tx) =>
        fn({ comptes: prismaCompteAdminStore(tx), journal: prismaDecisionModerationStore(tx) })
      ),
  };
}
