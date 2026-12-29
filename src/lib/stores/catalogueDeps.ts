/**
 * Dépendances Prisma des décisions sur le catalogue : le changement de statut
 * et l'écriture au journal se font dans une même transaction. Serveur uniquement.
 */

import type { CatalogueDeps } from "@/lib/catalogueAdmin";
import { prisma } from "@/lib/prisma";
import { getCatalogueStore } from "@/lib/stores/catalogueStore";
import { prismaDecisionModerationStore } from "@/lib/stores/moderationStores";

export function getCatalogueDeps(): CatalogueDeps {
  return {
    extraits: getCatalogueStore(),
    journal: prismaDecisionModerationStore(),
    transaction: (fn) =>
      prisma.$transaction((tx) =>
        fn({ extraits: getCatalogueStore(tx), journal: prismaDecisionModerationStore(tx) })
      ),
  };
}
