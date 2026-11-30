/**
 * Adaptateur `ExtraitLibraryWriter` (`lib/import.ts`) → `prisma.extrait.create`
 * — extrait de `src/app/api/import/route.ts` (ST 9.3) pour être réutilisable
 * depuis le worker de compression (`scripts/worker.ts`), qui appelle
 * `runImportJob` en dehors de toute requête HTTP.
 *
 * L'extrait est créé `source = UPLOAD`. Son statut initial dépend du rôle de
 * l'importeur (ST 13.5, US 13.9) :
 *  - compte `ADMIN` actif → `VALIDE` (publié sans validation), journalisé
 *    `PUBLICATION_ADMIN` ;
 *  - tout autre compte → `EN_ATTENTE` (« en attente de modération », Epic 7 —
 *    comportement inchangé depuis ST 5.1 / 5.2).
 *
 * Le rôle est **relu en base** au moment de la création (dans le worker), à
 * partir de l'identifiant enregistré dans le job : aucune donnée fournie par
 * le client n'intervient dans la décision. La limite de durée et la
 * certification des droits sont contrôlées en amont, pour tous les rôles.
 */

import { prisma } from "@/lib/prisma";
import type { ExtraitLibraryWriter } from "@/lib/import";
import type { RoleUtilisateur } from "@/lib/authz";
import type { CreerDecisionInput } from "@/lib/moderation";
import { prismaDecisionModerationStore } from "@/lib/stores/moderationStores";

/** Statut initial d'un extrait importé selon le compte de l'importeur (ST 13.5). */
export function statutInitialImport(
  compte: { role: RoleUtilisateur; statut: "ACTIF" | "SUSPENDU" } | null
): "VALIDE" | "EN_ATTENTE" {
  return compte?.role === "ADMIN" && compte.statut === "ACTIF" ? "VALIDE" : "EN_ATTENTE";
}

export interface ExtraitLibraryWriterDeps {
  extrait: { create(args: { data: Record<string, unknown>; select: { id: true } }): Promise<{ id: string }> };
  utilisateur: {
    findUnique(args: {
      where: { id: string };
      select: { role: true; statut: true };
    }): Promise<{ role: RoleUtilisateur; statut: "ACTIF" | "SUSPENDU" } | null>;
  };
  journal: { create(input: CreerDecisionInput): Promise<unknown> };
}

export function createExtraitLibraryWriter(deps: ExtraitLibraryWriterDeps): ExtraitLibraryWriter {
  return {
    async create(input) {
      const compte = input.importeParId
        ? await deps.utilisateur.findUnique({
            where: { id: input.importeParId },
            select: { role: true, statut: true },
          })
        : null;
      const statut = statutInitialImport(compte);

      const created = await deps.extrait.create({
        data: {
          titre: input.titre,
          origine: input.origine,
          type: input.type,
          source: "UPLOAD",
          urlSource: input.urlSource,
          statut,
          dureeSecondes: input.dureeSecondes,
          importeParId: input.importeParId,
          certificationDroitsLe: input.certificationDroitsLe,
          certificationDroitsVersion: input.certificationDroitsVersion,
        },
        select: { id: true },
      });

      if (statut === "VALIDE") {
        await deps.journal.create({
          action: "PUBLICATION_ADMIN",
          moderateurId: input.importeParId ?? null,
          contenuType: "EXTRAIT",
          contenuId: created.id,
          commentaire: "Import de fichier",
        });
      }
      return created;
    },
  };
}

export function prismaExtraitLibraryWriter(): ExtraitLibraryWriter {
  return createExtraitLibraryWriter({
    extrait: prisma.extrait as unknown as ExtraitLibraryWriterDeps["extrait"],
    utilisateur: prisma.utilisateur as unknown as ExtraitLibraryWriterDeps["utilisateur"],
    journal: prismaDecisionModerationStore(),
  });
}
