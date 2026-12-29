/**
 * Adaptateur et accesseur pour la sauvegarde privée d'un doublage (ST 6.1).
 *
 * - `getDoublageSauvegardeStore` : store Prisma (`prisma.doublage`). Le store
 *   en mémoire (`lib/__tests__/fakes/doublageSauvegarde.fake.ts`) est réservé aux tests
 *   unitaires du module métier.
 * - `prismaDoublageSauvegardeStore` : adaptateur `DoublageSauvegardeStore` →
 *   `prisma.doublage`. Isolé ici pour que le module métier
 *   (`src/lib/doublageSauvegarde.ts`) reste sans dépendance Prisma et testable.
 */

import { prisma } from "@/lib/prisma";
import type { DoublageSauvegarde, DoublageSauvegardeStore } from "@/lib/doublageSauvegarde";

/* -------------------------------------------------------------------------- */
/*  Adaptateur Prisma                                                          */
/* -------------------------------------------------------------------------- */

/** Ligne `Doublage` telle que renvoyée par Prisma (sous-ensemble utilisé). */
interface PrismaDoublageRow {
  id: string;
  utilisateurId: string;
  extraitId: string;
  jobId: string;
  fichierUrl: string;
  visibilite: "PRIVEE" | "PUBLIC";
  dateCreation: Date;
}

function toEntity(row: PrismaDoublageRow): DoublageSauvegarde {
  return {
    id: row.id,
    utilisateurId: row.utilisateurId,
    extraitId: row.extraitId,
    jobId: row.jobId,
    fichierUrl: row.fichierUrl,
    visibilite: row.visibilite,
    dateCreation: row.dateCreation.toISOString(),
  };
}

/**
 * `DoublageSauvegardeStore` branché sur `prisma.doublage`. La contrainte
 * `@@unique([utilisateurId, jobId])` du schéma fait lever `P2002` à `create`
 * sur doublon — capturé par `sauvegarderDoublage` (idempotence).
 */
export function prismaDoublageSauvegardeStore(): DoublageSauvegardeStore {
  // `prisma.doublage` : voir avertissement en tête de fichier.
  const delegate = (prisma as unknown as { doublage: PrismaDoublageDelegate }).doublage;

  return {
    async create(input) {
      const row = await delegate.create({
        data: {
          utilisateurId: input.utilisateurId,
          extraitId: input.extraitId,
          jobId: input.jobId,
          fichierUrl: input.fichierUrl,
          visibilite: input.visibilite ?? "PRIVEE",
        },
      });
      return toEntity(row);
    },
    async get(id) {
      const row = await delegate.findUnique({ where: { id } });
      return row ? toEntity(row) : null;
    },
    async findByJob(utilisateurId, jobId) {
      const row = await delegate.findUnique({
        where: { utilisateurId_jobId: { utilisateurId, jobId } },
      });
      return row ? toEntity(row) : null;
    },
    async listByUtilisateur(utilisateurId) {
      const rows = await delegate.findMany({
        where: { utilisateurId },
        orderBy: { dateCreation: "desc" },
      });
      return rows.map(toEntity);
    },
    async pageByUtilisateur(utilisateurId, { skip, take }) {
      const where = { utilisateurId };
      const [rows, total] = await Promise.all([
        delegate.findMany({
          where,
          orderBy: { dateCreation: "desc" },
          skip,
          take,
        }),
        delegate.count({ where }),
      ]);
      return { items: rows.map(toEntity), total };
    },
    async disponibilites(sauvegardes) {
      const nonPublie = { statutModeration: { not: "VALIDE" as const } };
      const jobIds = sauvegardes.map((s) => s.jobId);
      const [retirees, partagesRetires, publies] = await Promise.all([
        // Un retrait peut viser la sauvegarde d'un autre compte sur le même job.
        prisma.doublage.findMany({
          where: { jobId: { in: jobIds }, ...nonPublie },
          select: { jobId: true },
        }),
        prisma.doublagePartage.findMany({
          where: { id: { in: jobIds }, ...nonPublie },
          select: { id: true },
        }),
        prisma.extrait.findMany({
          where: { id: { in: sauvegardes.map((s) => s.extraitId) }, statut: "VALIDE" },
          select: { id: true },
        }),
      ]);
      const jobsRetires = new Set([
        ...retirees.map((d) => d.jobId),
        ...partagesRetires.map((p) => p.id),
      ]);
      const extraitsPublies = new Set(publies.map((e) => e.id));
      return new Map(
        sauvegardes.map((s) => [
          s.id,
          jobsRetires.has(s.jobId)
            ? "DOUBLAGE_RETIRE"
            : extraitsPublies.has(s.extraitId)
              ? "DISPONIBLE"
              : "EXTRAIT_RETIRE",
        ])
      );
    },
  };
}

/** Sous-ensemble de `prisma.doublage` utilisé par l'adaptateur. */
interface PrismaDoublageDelegate {
  create(args: { data: Record<string, unknown> }): Promise<PrismaDoublageRow>;
  findUnique(args: { where: Record<string, unknown> }): Promise<PrismaDoublageRow | null>;
  findMany(args: {
    where: Record<string, unknown>;
    orderBy?: Record<string, unknown>;
    skip?: number;
    take?: number;
  }): Promise<PrismaDoublageRow[]>;
  count(args: { where: Record<string, unknown> }): Promise<number>;
}

/**
 * Store des sauvegardes de doublage — toujours l'adaptateur Prisma (cf.
 * ST 9.1, en-tête de fichier).
 */
export function getDoublageSauvegardeStore(): DoublageSauvegardeStore {
  return prismaDoublageSauvegardeStore();
}
