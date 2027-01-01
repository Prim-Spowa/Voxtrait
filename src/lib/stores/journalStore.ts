/** Lectures groupées du journal des décisions (Prisma). Serveur uniquement. */

import type { LecteurJournal } from "@/lib/journalAdmin";
import { prisma } from "@/lib/prisma";

export function prismaLecteurJournal(): LecteurJournal {
  return {
    comptes: (ids) =>
      prisma.utilisateur.findMany({
        where: { id: { in: ids } },
        select: { id: true, prenom: true, nom: true },
      }),
    extraits: (ids) =>
      prisma.extrait.findMany({ where: { id: { in: ids } }, select: { id: true, titre: true } }),
    sauvegardes: (ids) =>
      prisma.doublage.findMany({
        where: { OR: [{ id: { in: ids } }, { jobId: { in: ids } }] },
        select: { id: true, jobId: true, extraitId: true },
      }),
    partages: (ids) =>
      prisma.doublagePartage.findMany({
        where: { id: { in: ids } },
        select: { id: true, extraitId: true, extraitTitre: true },
      }),
  };
}
