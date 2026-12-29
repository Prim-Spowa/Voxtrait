/**
 * Adaptateur Prisma de `CatalogueStore` (`src/lib/catalogueAdmin.ts`) —
 * Epic 13. Serveur uniquement.
 */

import { prisma } from "@/lib/prisma";
import type { CatalogueStore, ExtraitCatalogue } from "@/lib/catalogueAdmin";
import type { StatutExtrait } from "@/lib/catalogueAdminClient";

interface ExtraitRow {
  id: string;
  titre: string;
  origine: ExtraitCatalogue["origine"];
  type: ExtraitCatalogue["type"];
  source: ExtraitCatalogue["source"];
  urlSource: string;
  statut: StatutExtrait;
  createdAt: Date;
  dureeSecondes: number | null;
  certificationDroitsLe: Date | null;
  motifRefus: string | null;
  importePar: { id: string; prenom: string; nom: string; email: string } | null;
}

interface ExtraitDelegate {
  findUnique(args: unknown): Promise<ExtraitRow | null>;
  findMany(args: unknown): Promise<ExtraitRow[]>;
  updateMany(args: unknown): Promise<{ count: number }>;
  create(args: unknown): Promise<{ id: string }>;
  count(args: unknown): Promise<number>;
}

const INCLUDE_IMPORTEUR = {
  importePar: { select: { id: true, prenom: true, nom: true, email: true } },
} as const;

function filtreRecherche(statut: StatutExtrait | undefined, q: string | undefined) {
  return {
    ...(statut ? { statut } : {}),
    ...(q ? { titre: { contains: q, mode: "insensitive" } } : {}),
  };
}

function toEntity(row: ExtraitRow): ExtraitCatalogue {
  return {
    id: row.id,
    titre: row.titre,
    origine: row.origine,
    type: row.type,
    source: row.source,
    urlSource: row.urlSource,
    statut: row.statut,
    dateCreation: row.createdAt,
    dureeSecondes: row.dureeSecondes,
    certificationDroitsLe: row.certificationDroitsLe,
    motifRefus: row.motifRefus,
    importeur: row.importePar,
  };
}

interface TransactionClient {
  doublage: {
    findMany(args: unknown): Promise<{ fichierUrl: string }[]>;
    deleteMany(args: unknown): Promise<{ count: number }>;
  };
  doublagePartage: {
    findMany(args: unknown): Promise<{ fichierRef: string }[]>;
    deleteMany(args: unknown): Promise<{ count: number }>;
  };
  favori: { deleteMany(args: unknown): Promise<{ count: number }> };
  extrait: { delete(args: unknown): Promise<unknown> };
}

/** `client` : le client Prisma, ou celui d'une transaction en cours. */
export function getCatalogueStore(client: unknown = prisma): CatalogueStore {
  const extrait = (client as { extrait: ExtraitDelegate }).extrait;
  const transaction = (
    prisma as unknown as { $transaction<T>(fn: (tx: TransactionClient) => Promise<T>): Promise<T> }
  ).$transaction.bind(prisma);

  return {
    async trouver(id) {
      const row = await extrait.findUnique({ where: { id }, include: INCLUDE_IMPORTEUR });
      return row ? toEntity(row) : null;
    },
    async listerParStatut(statut) {
      const rows = await extrait.findMany({
        where: { statut },
        orderBy: { createdAt: "asc" },
        include: INCLUDE_IMPORTEUR,
      });
      return rows.map(toEntity);
    },
    async rechercher({ statut, q, limite, decalage }) {
      const rows = await extrait.findMany({
        where: filtreRecherche(statut, q),
        // `id` départage les extraits créés à la même milliseconde : pages stables.
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: decalage,
        take: limite,
        include: INCLUDE_IMPORTEUR,
      });
      return rows.map(toEntity);
    },
    compter({ statut, q }) {
      return extrait.count({ where: filtreRecherche(statut, q) });
    },
    async modifierMetadonnees(id, data) {
      const { count } = await extrait.updateMany({
        where: { id },
        data: { titre: data.titre, origine: data.origine, type: data.type },
      });
      return count > 0;
    },
    async changerStatutSi(id, depuis, vers, extra) {
      const { count } = await extrait.updateMany({
        where: { id, statut: { in: [...depuis] } },
        data: {
          statut: vers,
          ...(extra && "motifRefus" in extra ? { motifRefus: extra.motifRefus } : {}),
        },
      });
      return count > 0;
    },
    async creer(input) {
      return extrait.create({ data: input, select: { id: true } });
    },
    async supprimerDefinitivement(id) {
      // ST 13.6 — tout ou rien côté base. `Doublage` et `Favori` n'ont pas de
      // clé étrangère vers `Extrait` (supprimés explicitement) ; les lignes de
      // script partent en cascade (`onDelete: Cascade`).
      return transaction(async (tx) => {
        const doublages = await tx.doublage.findMany({
          where: { extraitId: id },
          select: { fichierUrl: true },
        });
        await tx.doublage.deleteMany({ where: { extraitId: id } });
        const partages = await tx.doublagePartage.findMany({
          where: { extraitId: id },
          select: { fichierRef: true },
        });
        await tx.doublagePartage.deleteMany({ where: { extraitId: id } });
        await tx.favori.deleteMany({ where: { extraitId: id } });
        await tx.extrait.delete({ where: { id } });
        return {
          fichiersDoublages: doublages.map((d) => d.fichierUrl),
          fichiersPartages: partages.map((p) => p.fichierRef),
        };
      });
    },
  };
}
