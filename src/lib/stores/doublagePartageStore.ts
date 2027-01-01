/**
 * Adaptateur Prisma de `DoublagePartageStore` (`src/lib/doublagePartage.ts`).
 * Serveur uniquement.
 */

import { prisma } from "@/lib/prisma";
import type { DoublagePartage, DoublagePartageStore } from "@/lib/doublagePartage";

export function getDoublagePartageStore(): DoublagePartageStore {
  return {
    async get(id) {
      return prisma.doublagePartage.findUnique({ where: { id } }) as Promise<DoublagePartage | null>;
    },
    async enregistrer(partage) {
      // `update: {}` : un partage existant n'est jamais réécrit (ni réactivé).
      return prisma.doublagePartage.upsert({
        where: { id: partage.id },
        create: partage,
        update: {},
      }) as Promise<DoublagePartage>;
    },
    async estRetire(jobId) {
      const [partage, sauvegarde] = await Promise.all([
        prisma.doublagePartage.findFirst({
          where: { id: jobId, statutModeration: { not: "VALIDE" } },
          select: { id: true },
        }),
        prisma.doublage.findFirst({
          where: { jobId, statutModeration: { not: "VALIDE" } },
          select: { id: true },
        }),
      ]);
      return partage !== null || sauvegarde !== null;
    },
    async extraitVisible(extraitId) {
      const extrait = await prisma.extrait.findUnique({
        where: { id: extraitId },
        select: { statut: true },
      });
      return extrait?.statut === "VALIDE";
    },
    async fichierConserve(ref) {
      const [partage, sauvegarde] = await Promise.all([
        prisma.doublagePartage.findFirst({ where: { fichierRef: ref }, select: { id: true } }),
        prisma.doublage.findFirst({
          where: { fichierUrl: { contains: ref } },
          select: { id: true },
        }),
      ]);
      return partage !== null || sauvegarde !== null;
    },
    async vignetteExtrait(extraitId) {
      const extrait = await prisma.extrait.findUnique({
        where: { id: extraitId },
        select: { thumbnail: true },
      });
      return extrait?.thumbnail ?? null;
    },
  };
}
