import type { NextRequest } from "next/server";
import { avecRole, json, lireJson } from "@/lib/adminHttp";
import { ajouterExtraitEmbed, listerExtraitsAdmin } from "@/lib/catalogueAdmin";
import { estStatutExtrait, type CatalogueAdminResponse } from "@/lib/catalogueAdminClient";
import { getCatalogueStore } from "@/lib/stores/catalogueStore";
import { prismaDecisionModerationStore } from "@/lib/stores/moderationStores";

export const dynamic = "force-dynamic";

/**
 * `GET /api/admin/extraits?statut=&q=` — tous les extraits, quel que soit
 * leur statut (ST 13.4, US 13.8). Réservé `ADMIN`.
 */
export async function GET(request: NextRequest) {
  return avecRole("ADMIN", async () => {
    const params = request.nextUrl.searchParams;
    const statut = params.get("statut");
    if (statut && !estStatutExtrait(statut)) {
      return json({ error: `Statut inconnu : ${statut}.` }, 400);
    }
    const body: CatalogueAdminResponse = await listerExtraitsAdmin(getCatalogueStore(), {
      statut: statut && estStatutExtrait(statut) ? statut : undefined,
      q: params.get("q") ?? undefined,
    });
    return json(body);
  });
}

/**
 * `POST /api/admin/extraits` — ajout d'un lien YouTube / Vimeo publié
 * directement (ST 13.4, US 13.10). Corps `{ titre, origine, type, url }`.
 * `201 { id }` · `400 { fieldErrors }` · `401` · `403`.
 */
export async function POST(request: Request) {
  return avecRole("ADMIN", async (admin) => {
    const body = (await lireJson(request)) ?? {};
    const { id } = await ajouterExtraitEmbed(
      { extraits: getCatalogueStore(), journal: prismaDecisionModerationStore() },
      { titre: body.titre, origine: body.origine, type: body.type, url: body.url, adminId: admin.utilisateurId }
    );
    return json({ id }, 201);
  });
}
