import { avecRole, json, lireJson } from "@/lib/adminHttp";
import { publierImport, refuserImport } from "@/lib/catalogueAdmin";
import { getCatalogueStore } from "@/lib/stores/catalogueStore";
import { prismaDecisionModerationStore } from "@/lib/stores/moderationStores";

export const dynamic = "force-dynamic";

/**
 * `POST /api/admin/imports/:id` — décision sur un import (ST 13.2) :
 * `{ decision: "PUBLIER" }` ou `{ decision: "REFUSER", motif }`.
 *
 * `200` · `400` (décision inconnue / motif invalide) · `401` · `403` ·
 * `404` (extrait introuvable) · `409` (déjà traité par quelqu'un d'autre).
 */
export async function POST(request: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  return avecRole("MODERATEUR", async (moderateur) => {
    const body = await lireJson(request);
    const deps = { extraits: getCatalogueStore(), journal: prismaDecisionModerationStore() };
    const base = { extraitId: params.id, moderateurId: moderateur.utilisateurId };

    switch (body?.decision) {
      case "PUBLIER":
        await publierImport(deps, base);
        return json({ id: params.id, statut: "VALIDE" });
      case "REFUSER":
        await refuserImport(deps, { ...base, motif: body.motif });
        return json({ id: params.id, statut: "REJETE" });
      default:
        return json({ error: "Décision attendue : PUBLIER ou REFUSER." }, 400);
    }
  });
}
