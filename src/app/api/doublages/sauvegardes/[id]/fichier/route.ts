import { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { refDepuisUrlMedia } from "@/lib/catalogueAdmin";
import { erreurFichier, reponseFichierDoublage } from "@/lib/doublageFichier";
import { reponseServiceIndisponible } from "@/lib/serviceIndisponible";
import { readActiveSessionFromCookieStore } from "@/lib/session";
import { getDoublagePartageStore } from "@/lib/stores/doublagePartageStore";
import { getDoublageSauvegardeStore } from "@/lib/stores/doublageSauvegardeStore";

export const dynamic = "force-dynamic";

/**
 * `GET /api/doublages/sauvegardes/:id/fichier` — vidéo d'une sauvegarde,
 * réservée à son propriétaire. `?telecharger=1` force le téléchargement.
 * `200`/`206` · `401` · `404` (absente, retirée ou à autrui) · `416`.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let session;
  try {
    session = await readActiveSessionFromCookieStore(await cookies());
  } catch {
    return reponseServiceIndisponible();
  }
  if (!session) return erreurFichier("Vous devez être connecté·e pour lire ce doublage.", 401);

  const { id } = await params;
  let sauvegarde;
  let ref;
  try {
    sauvegarde = await getDoublageSauvegardeStore().get(id);
    ref = sauvegarde ? refDepuisUrlMedia(sauvegarde.fichierUrl) : null;
    if (
      !sauvegarde ||
      !ref ||
      sauvegarde.utilisateurId !== session.sub ||
      (await getDoublagePartageStore().estRetire(sauvegarde.jobId))
    ) {
      return erreurFichier("Doublage introuvable.", 404);
    }
  } catch {
    return reponseServiceIndisponible();
  }

  const telecharger = request.nextUrl.searchParams.get("telecharger") === "1";
  return reponseFichierDoublage(request, ref, {
    nomTelechargement: telecharger ? `doublage-${sauvegarde.id.replace(/[^\w-]/g, "")}.mp4` : undefined,
  });
}
