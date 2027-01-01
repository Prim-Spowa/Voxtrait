/**
 * Adaptateur et accesseur pour les favoris (ST 8.1).
 *
 * - `getFavoriStore` : store Prisma (`prisma.favori`).
 * - `prismaFavoriStore` : adaptateur `FavoriStore` → `prisma.favori`. Isolé ici
 *   pour que le module métier (`src/lib/favori.ts`) reste sans dépendance
 *   Prisma et testable (les tests unitaires injectent
 *   `lib/__tests__/fakes/favori.fake.ts`).
 */

import { prisma } from "@/lib/prisma";
import type { Favori, FavoriStore } from "@/lib/favori";

/* -------------------------------------------------------------------------- */
/*  Adaptateur Prisma                                                          */
/* -------------------------------------------------------------------------- */

/** Ligne `Favori` telle que renvoyée par Prisma (sous-ensemble utilisé). */
interface PrismaFavoriRow {
  id: string;
  utilisateurId: string;
  extraitId: string;
  dateAjout: Date;
}

function toEntity(row: PrismaFavoriRow): Favori {
  return {
    id: row.id,
    utilisateurId: row.utilisateurId,
    extraitId: row.extraitId,
    dateAjout: row.dateAjout.toISOString(),
  };
}

/**
 * `FavoriStore` branché sur `prisma.favori`. La contrainte
 * `@@unique([utilisateurId, extraitId])` du schéma fait lever `P2002` à
 * `create` sur doublon — capturé par `ajouterFavori` (idempotence).
 *
 * `delete` s'appuie sur `deleteMany` (et non `delete`, qui exigerait un
 * `where` unique et lèverait `P2025` sur une ligne absente) : `deleteMany`
 * renvoie `{ count: 0 }` sans erreur, ce qui reflète directement la sémantique
 * idempotente attendue par `FavoriStore.delete`.
 */
export function prismaFavoriStore(): FavoriStore {
  // `prisma.favori` : voir avertissement en tête de fichier.
  const delegate = (prisma as unknown as { favori: PrismaFavoriDelegate }).favori;

  return {
    async create(input) {
      const row = await delegate.create({
        data: { utilisateurId: input.utilisateurId, extraitId: input.extraitId },
      });
      return toEntity(row);
    },
    async delete(utilisateurId, extraitId) {
      const { count } = await delegate.deleteMany({ where: { utilisateurId, extraitId } });
      return count > 0;
    },
    async find(utilisateurId, extraitId) {
      const row = await delegate.findUnique({
        where: { utilisateurId_extraitId: { utilisateurId, extraitId } },
      });
      return row ? toEntity(row) : null;
    },
    async pageByUtilisateur(utilisateurId, { skip, take }) {
      const where = { utilisateurId };
      const [rows, total] = await Promise.all([
        delegate.findMany({
          where,
          orderBy: { dateAjout: "desc" },
          skip,
          take,
        }),
        delegate.count({ where }),
      ]);
      return { items: rows.map(toEntity), total };
    },
  };
}

/** Sous-ensemble de `prisma.favori` utilisé par l'adaptateur. */
interface PrismaFavoriDelegate {
  create(args: { data: Record<string, unknown> }): Promise<PrismaFavoriRow>;
  deleteMany(args: { where: Record<string, unknown> }): Promise<{ count: number }>;
  findUnique(args: { where: Record<string, unknown> }): Promise<PrismaFavoriRow | null>;
  findMany(args: {
    where: Record<string, unknown>;
    orderBy?: Record<string, unknown>;
    skip?: number;
    take?: number;
  }): Promise<PrismaFavoriRow[]>;
  count(args: { where: Record<string, unknown> }): Promise<number>;
}

/** Store des favoris — toujours l'adaptateur Prisma. */
export function getFavoriStore(): FavoriStore {
  return prismaFavoriStore();
}
