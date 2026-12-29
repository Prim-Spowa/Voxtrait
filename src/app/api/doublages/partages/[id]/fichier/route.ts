import { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { erreurFichier, reponseFichierDoublage } from "@/lib/doublageFichier";
import { lirePartageActif } from "@/lib/doublagePartage";
import { reponseServiceIndisponible } from "@/lib/serviceIndisponible";
import { getDoublagePartageStore } from "@/lib/stores/doublagePartageStore";
import { estModerateur } from "@/lib/visibiliteMedia";

export const dynamic = "force-dynamic";

/**
 * `GET /api/doublages/partages/:id/fichier` — vidéo d'un doublage partagé,
 * publique tant que lui et son extrait sont publiés ; réservée aux modérateurs
 * ensuite. `200`/`206` · `404` (absent ou refusé) · `416` · `503`.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let partage;
  try {
    partage = await lirePartageActif(id);
    if (!partage && (await estModerateur(await cookies()))) {
      partage = await getDoublagePartageStore().get(id.trim());
    }
  } catch {
    return reponseServiceIndisponible();
  }
  if (!partage) return erreurFichier("Doublage introuvable.", 404);
  return reponseFichierDoublage(request, partage.fichierRef);
}
