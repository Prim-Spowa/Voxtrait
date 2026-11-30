import { avecRole, json, lireJson } from "@/lib/adminHttp";
import {
  restaurerExtraitAdmin,
  retirerExtraitAdmin,
  supprimerExtraitDefinitivement,
} from "@/lib/catalogueAdmin";
import { createLocalObjectStorageCleaner } from "@/lib/media/localObjectStorageAdapters";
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
export async function PATCH(request: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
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

/**
 * `DELETE /api/admin/extraits/:id` — suppression **définitive** (ST 13.6,
 * US 13.12). Corps `{ confirmationTitre }` : doit reprendre exactement le
 * titre de l'extrait (vérifié côté serveur). Réservé `ADMIN`.
 * `200 { doublagesSupprimes, fichiersNonSupprimes }` · `400` · `401` · `403` · `404`.
 */
export async function DELETE(request: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  return avecRole("ADMIN", async (admin) => {
    const body = await lireJson(request);
    const resultat = await supprimerExtraitDefinitivement(
      { ...deps(), fichiers: createLocalObjectStorageCleaner() },
      { extraitId: params.id, adminId: admin.utilisateurId, confirmationTitre: body?.confirmationTitre }
    );
    return json({ id: params.id, ...resultat });
  });
}
