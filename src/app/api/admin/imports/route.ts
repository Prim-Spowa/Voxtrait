import { avecRole, json } from "@/lib/adminHttp";
import { listerImportsEnAttente } from "@/lib/catalogueAdmin";
import type { FileImportsResponse } from "@/lib/catalogueAdminClient";
import { getCatalogueStore } from "@/lib/stores/catalogueStore";

export const dynamic = "force-dynamic";

/**
 * `GET /api/admin/imports` — file des imports `EN_ATTENTE`, plus anciens
 * d'abord (ST 13.2, US 13.2). Réservé `MODERATEUR` / `ADMIN`.
 */
export async function GET() {
  return avecRole("MODERATEUR", async () => {
    const items = await listerImportsEnAttente(getCatalogueStore());
    const body: FileImportsResponse = { items, total: items.length };
    return json(body);
  });
}
