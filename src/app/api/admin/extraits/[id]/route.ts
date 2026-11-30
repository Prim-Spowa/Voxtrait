import { avecRole, json, lireJson } from "@/lib/adminHttp";
import { restaurerExtraitAdmin, retirerExtraitAdmin } from "@/lib/catalogueAdmin";
import { getCatalogueStore } from "@/lib/stores/catalogueStore";
import { prismaDecisionModerationStore } from "@/lib/stores/moderationStores";

export const dynamic = "force-dynamic";

function deps() {
  return { extraits: getCatalogueStore(), journal: prismaDecisionModerationStore() };
}

/**
 * `PATCH /api/admin/extraits/:id` — `{ action: "RETIRER" | "RESTAURER" }`
 * (ST 13.4, US 13.11). Réservé `ADMIN`.
 * `200` · `400` · `401` · `403` · `404` · `409` (transition interdite, ex.
 * restaurer un retrait ayant droit).
 */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  return avecRole("ADMIN", async (admin) => {
    const body = await lireJson(request);
    const input = { extraitId: params.id, adminId: admin.utilisateurId };
    switch (body?.action) {
      case "RETIRER":
        await retirerExtraitAdmin(deps(), input);
        return json({ id: params.id, statut: "RETRAIT_ADMIN" });
      case "RESTAURER":
        await restaurerExtraitAdmin(deps(), input);
        return json({ id: params.id, statut: "VALIDE" });
      default:
        return json({ error: "Action attendue : RETIRER ou RESTAURER." }, 400);
    }
  });
}
