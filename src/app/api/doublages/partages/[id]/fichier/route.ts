import { NextRequest } from "next/server";
import { erreurFichier, reponseFichierDoublage } from "@/lib/doublageFichier";
import { lirePartageActif } from "@/lib/doublagePartage";

export const dynamic = "force-dynamic";

/**
 * `GET /api/doublages/partages/:id/fichier` — vidéo d'un doublage partagé,
 * publique. `200`/`206` · `404` (absent ou retiré) · `416`.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const partage = await lirePartageActif((await params).id);
  if (!partage) return erreurFichier("Doublage introuvable.", 404);
  return reponseFichierDoublage(request, partage.fichierRef);
}
