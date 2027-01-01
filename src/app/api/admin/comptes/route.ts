import { avecRole, json } from "@/lib/adminHttp";
import { CompteAdminError, listerComptes, parseComptesQuery } from "@/lib/comptesAdmin";
import { getComptesAdminDeps } from "@/lib/stores/comptesAdminStore";

export const dynamic = "force-dynamic";

/**
 * `GET /api/admin/comptes?q=&statut=ACTIF|SUSPENDU&page=` — liste des comptes,
 * plus récents d'abord. Réservé `ADMIN`.
 *
 * `200 ComptesAdminResponse` · `400 REQUETE_INVALIDE` · `401` · `403`.
 */
export async function GET(request: Request) {
  return avecRole("ADMIN", async (admin) => {
    try {
      const query = parseComptesQuery(new URL(request.url).searchParams);
      return json(await listerComptes(getComptesAdminDeps().comptes, query, admin.utilisateurId));
    } catch (err) {
      if (err instanceof CompteAdminError) {
        return json({ error: err.message, code: err.code }, err.statut);
      }
      throw err;
    }
  });
}
