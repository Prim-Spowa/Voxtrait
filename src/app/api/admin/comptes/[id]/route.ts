import { avecRole, json, lireJson } from "@/lib/adminHttp";
import { appliquerActionCompte, CompteAdminError, parseActionCompte } from "@/lib/comptesAdmin";
import { getComptesAdminDeps } from "@/lib/stores/comptesAdminStore";

export const dynamic = "force-dynamic";

/**
 * `PATCH /api/admin/comptes/:id` — `{ action: "SUSPENDRE"|"REACTIVER", motif? }`.
 * Réservé `ADMIN` ; chaque action est journalisée.
 *
 * `200 CompteAdminView` · `400 REQUETE_INVALIDE` · `401` · `403` ·
 * `404 COMPTE_INTROUVABLE` · `409 AUTO_SUSPENSION | COMPTE_ADMIN |
 * DEJA_SUSPENDU | DEJA_ACTIF`.
 */
export async function PATCH(
  request: Request,
  { params: paramsPromise }: { params: Promise<{ id: string }> }
) {
  const params = await paramsPromise;
  return avecRole("ADMIN", async (admin) => {
    try {
      const payload = parseActionCompte(await lireJson(request));
      const compte = await appliquerActionCompte(getComptesAdminDeps(), {
        ...payload,
        compteId: params.id,
        courantId: admin.utilisateurId,
      });
      return json(compte);
    } catch (err) {
      if (err instanceof CompteAdminError) {
        return json({ error: err.message, code: err.code }, err.statut);
      }
      throw err;
    }
  });
}
