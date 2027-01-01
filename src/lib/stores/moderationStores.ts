/**
 * Adaptateurs et accesseurs pour le dashboard de modération (ST 7.2).
 *
 * - `getModerationStores` : `{ signalements, decisions }` — toujours les
 *   adaptateurs Prisma (`signalements` réutilise `getSignalementStore`,
 *   ST 7.1 ; `decisions` l'adaptateur ci-dessous).
 * - `getContenuModerationGateway` : mutations de contenu / compte, toujours
 *   `prisma.extrait` / `prisma.doublage` / `prisma.doublagePartage` /
 *   `prisma.utilisateur`.
 *
 * Le store en mémoire
 * (`lib/__tests__/fakes/moderation.fake.ts`) est réservé aux tests unitaires du module métier.
 */

import { prisma } from "@/lib/prisma";
import { CompteAdminProtegeError } from "@/lib/moderation";
import type { ContenuModereView } from "@/lib/moderationClient";
import type {
  ContenuModereResolver,
  ContenuModerationGateway,
  CreerDecisionInput,
  DecisionModeration,
  DecisionModerationStore,
} from "@/lib/moderation";
import type { SignalementStore } from "@/lib/signalement";
import { getSignalementStore } from "@/lib/stores/signalementStore";
import type { TypeContenuSignale } from "@/lib/signalementClient";

/* -------------------------------------------------------------------------- */
/*  Adaptateur Prisma — journal des décisions                                  */
/* -------------------------------------------------------------------------- */

interface PrismaDecisionRow {
  id: string;
  action: DecisionModeration["action"];
  moderateurId: string | null;
  signalementId: string | null;
  contenuType: TypeContenuSignale | null;
  contenuId: string | null;
  compteCibleId: string | null;
  demandeRetraitId: string | null;
  commentaire: string | null;
  dateCreation: Date;
}

function toDecisionEntity(row: PrismaDecisionRow): DecisionModeration {
  return {
    id: row.id,
    action: row.action,
    moderateurId: row.moderateurId,
    signalementId: row.signalementId,
    contenuType: row.contenuType,
    contenuId: row.contenuId,
    compteCibleId: row.compteCibleId,
    demandeRetraitId: row.demandeRetraitId,
    commentaire: row.commentaire,
    dateCreation: row.dateCreation.toISOString(),
  };
}

interface PrismaDecisionDelegate {
  create(args: { data: Record<string, unknown> }): Promise<PrismaDecisionRow>;
  findMany(args: {
    orderBy?: Record<string, unknown>;
    skip?: number;
    take?: number;
  }): Promise<PrismaDecisionRow[]>;
  count(): Promise<number>;
}

function dataFromInput(input: CreerDecisionInput): Record<string, unknown> {
  return {
    action: input.action,
    moderateurId: input.moderateurId ?? null,
    signalementId: input.signalementId ?? null,
    contenuType: input.contenuType ?? null,
    contenuId: input.contenuId ?? null,
    compteCibleId: input.compteCibleId ?? null,
    demandeRetraitId: input.demandeRetraitId ?? null,
    commentaire: input.commentaire ?? null,
  };
}

export function prismaDecisionModerationStore(
  client: unknown = prisma
): DecisionModerationStore {
  const delegate = (
    client as { decisionModeration: PrismaDecisionDelegate }
  ).decisionModeration;

  return {
    async create(input) {
      const row = await delegate.create({ data: dataFromInput(input) });
      return toDecisionEntity(row);
    },
    async page({ skip, take }) {
      const [rows, total] = await Promise.all([
        delegate.findMany({ orderBy: { dateCreation: "desc" }, skip, take }),
        delegate.count(),
      ]);
      return { items: rows.map(toDecisionEntity), total };
    },
  };
}

/* -------------------------------------------------------------------------- */
/*  Adaptateur Prisma — mutations de contenu / compte                          */
/* -------------------------------------------------------------------------- */

/** `code: "P2025"` = « Record to update not found » (Prisma). */
function estIntrouvable(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === "P2025"
  );
}

interface PrismaUpdateDelegate {
  update(args: { where: { id: string }; data: Record<string, unknown> }): Promise<unknown>;
}

export function prismaContenuModerationGateway(): ContenuModerationGateway {
  const p = prisma as unknown as { extrait: PrismaUpdateDelegate };

  async function tenter(fn: () => Promise<unknown>): Promise<boolean> {
    try {
      await fn();
      return true;
    } catch (err) {
      if (estIntrouvable(err)) return false;
      throw err;
    }
  }

  return {
    retirerExtrait: (id, statutCible = "RETRAIT_MODERATION") =>
      tenter(() =>
        p.extrait.update({ where: { id }, data: { statut: statutCible } })
      ),
    // `id` est celui d'un job (porté par les signalements de la page publique)
    // ou d'une sauvegarde : on retire le partage et toutes les sauvegardes du job.
    retirerDoublage: (id, statutCible = "RETRAIT_MODERATION") =>
      prisma.$transaction(async (tx) => {
        const lignes = await tx.doublage.findMany({
          where: { OR: [{ id }, { jobId: id }] },
          select: { jobId: true },
        });
        const jobIds = Array.from(new Set([id, ...lignes.map((l) => l.jobId)]));
        const sauvegardes = await tx.doublage.updateMany({
          where: { jobId: { in: jobIds } },
          data: { statutModeration: statutCible },
        });
        const partages = await tx.doublagePartage.updateMany({
          where: { id: { in: jobIds } },
          data: { statutModeration: statutCible },
        });
        return sauvegardes.count + partages.count > 0;
      }),
    async suspendreCompte(id) {
      const { count } = await prisma.utilisateur.updateMany({
        where: { id, role: { not: "ADMIN" } },
        data: { statut: "SUSPENDU" },
      });
      if (count > 0) return true;
      if (await prisma.utilisateur.findUnique({ where: { id }, select: { id: true } })) {
        throw new CompteAdminProtegeError();
      }
      return false;
    },
  };
}

/* -------------------------------------------------------------------------- */
/*  Adaptateur Prisma — contenu signalé (aperçu, statut, auteur)               */
/* -------------------------------------------------------------------------- */

interface CompteRow {
  id: string;
  prenom: string;
  nom: string;
  statut: string;
}

function toAuteur(compte: CompteRow | null): ContenuModereView["auteur"] {
  if (!compte) return null;
  const nom = `${compte.prenom} ${compte.nom}`.trim();
  return { id: compte.id, nom: nom || compte.id, suspendu: compte.statut === "SUSPENDU" };
}

const SELECT_COMPTE = { id: true, prenom: true, nom: true, statut: true } as const;

/**
 * Résout le contenu d'un signalement. L'auteur est celui du CONTENU :
 *  - extrait : `importeParId` ;
 *  - doublage : `partage.utilisateurId`, sinon l'unique sauvegarde du job,
 *    sinon `null` (jamais deviné). `contenuId` est un id de job (page
 *    publique) ou, à défaut, un id de sauvegarde.
 */
export function prismaContenuModereResolver(): ContenuModereResolver {
  async function compte(id: string | null | undefined): Promise<ContenuModereView["auteur"]> {
    if (!id) return null;
    return toAuteur(await prisma.utilisateur.findUnique({ where: { id }, select: SELECT_COMPTE }));
  }

  return {
    async resoudre(type, id) {
      if (type === "EXTRAIT") {
        const extrait = await prisma.extrait.findUnique({
          where: { id },
          select: {
            titre: true,
            statut: true,
            source: true,
            urlSource: true,
            importeParId: true,
          },
        });
        if (!extrait) return null;
        return {
          titre: extrait.titre,
          statut: extrait.statut,
          auteur: await compte(extrait.importeParId),
          apercu: extrait.urlSource
            ? { source: extrait.source, url: extrait.urlSource }
            : null,
        };
      }

      let partage = await prisma.doublagePartage.findUnique({ where: { id } });
      let sauvegardes = await prisma.doublage.findMany({
        where: partage ? { jobId: id } : { OR: [{ id }, { jobId: id }] },
        select: { utilisateurId: true, jobId: true, extraitId: true, statutModeration: true },
        take: 2,
      });
      if (!partage && sauvegardes.length > 0) {
        // `id` désignait une sauvegarde : on remonte au job pour trouver le partage
        // et toutes ses sauvegardes.
        const jobId = sauvegardes[0].jobId;
        partage = await prisma.doublagePartage.findUnique({ where: { id: jobId } });
        sauvegardes = await prisma.doublage.findMany({
          where: { jobId },
          select: { utilisateurId: true, jobId: true, extraitId: true, statutModeration: true },
          take: 2,
        });
      }
      if (!partage && sauvegardes.length === 0) return null;

      const auteurId = partage?.utilisateurId ?? (sauvegardes.length === 1 ? sauvegardes[0].utilisateurId : null);
      let titre = partage?.extraitTitre ?? null;
      const extraitId = partage?.extraitId ?? sauvegardes[0]?.extraitId;
      if (!titre && extraitId) {
        titre =
          (await prisma.extrait.findUnique({ where: { id: extraitId }, select: { titre: true } }))
            ?.titre ?? null;
      }
      return {
        titre,
        statut: partage?.statutModeration ?? sauvegardes[0]?.statutModeration ?? null,
        auteur: await compte(auteurId),
        apercu: partage
          ? { source: "UPLOAD", url: `/api/doublages/partages/${partage.id}/fichier` }
          : null,
      };
    },
  };
}

/** Stores nécessaires aux cas d'usage de `src/lib/moderation.ts`. */
export function getModerationStores(): {
  signalements: SignalementStore;
  decisions: DecisionModerationStore;
  contenus: ContenuModereResolver;
} {
  return {
    signalements: getSignalementStore(),
    decisions: prismaDecisionModerationStore(),
    contenus: prismaContenuModereResolver(),
  };
}

export function getContenuModerationGateway(): ContenuModerationGateway {
  return prismaContenuModerationGateway();
}
