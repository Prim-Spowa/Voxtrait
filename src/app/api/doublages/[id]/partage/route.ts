import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  DoublageJobNotFoundError,
  DoublageJobNotReadyError,
  publishDoublageJob,
  toDoublageJobView,
} from "@/lib/doublage";
import { origineSite, partagerDepuisJob, PartageRetireError } from "@/lib/doublagePartage";
import { readActiveSessionFromCookieStore } from "@/lib/session";
import { reponseServiceIndisponible } from "@/lib/serviceIndisponible";
import { getDoublageJobStore } from "@/lib/stores/doublageJobStore";
import { getDoublagePartageStore } from "@/lib/stores/doublagePartageStore";

/**
 * POST /api/doublages/:id/partage — ST 3.2, découpage en tâches point 3 :
 * « Gestion de la visibilité (public dès génération du lien, indépendamment
 * de la sauvegarde privée) ».
 *
 * Rend le doublage `:id` partageable : passe sa visibilité à `lien_public` et
 * renvoie la `DoublageJobView` enrichie de `shareUrl` (URL absolue de la page
 * publique `/doublage/:id`). Le frontend (`DoublageExport`) appelle cette
 * route quand l'utilisateur clique sur « Partager ».
 *
 * Idempotent : ré-appelée, elle renvoie la même URL sans rien modifier. Le
 * partage est aussi enregistré en base (`doublages_partages`) pour survivre à
 * l'expiration du job. `404` (job inconnu) · `409` (pas prêt, ou retiré, ou
 * extrait non publié) · `503` (session illisible).
 */
export async function POST(request: NextRequest, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const id = params.id?.trim();
  if (!id) {
    return NextResponse.json({ error: "Identifiant de doublage manquant." }, { status: 400 });
  }

  // Partage anonyme accepté : le compte n'est noté que s'il est connu. Une
  // session illisible (service coupé) n'est pas un visiteur anonyme : le
  // partage perdrait son auteur.
  let session;
  try {
    session = await readActiveSessionFromCookieStore(await cookies());
  } catch {
    return reponseServiceIndisponible();
  }

  try {
    const partages = getDoublagePartageStore();
    if (await partages.estRetire(id)) throw new PartageRetireError(id);
    const jobs = getDoublageJobStore();
    const existant = await jobs.get(id);
    if (existant && !(await partages.extraitVisible(existant.input.extraitId))) {
      throw new PartageRetireError(id);
    }
    const job = await publishDoublageJob(jobs, id, { baseUrl: origineSite(request) });
    await partagerDepuisJob(partages, job, session?.sub ?? null);
    return NextResponse.json(
      { job: toDoublageJobView(job) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    if (err instanceof PartageRetireError) {
      return NextResponse.json(
        { error: "Ce doublage a été retiré et ne peut plus être partagé." },
        { status: 409, headers: { "Cache-Control": "no-store" } }
      );
    }
    if (err instanceof DoublageJobNotFoundError) {
      return NextResponse.json(
        { error: "Doublage introuvable ou expiré." },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }
    if (err instanceof DoublageJobNotReadyError) {
      return NextResponse.json(
        { error: "Le doublage n'est pas encore prêt à être partagé." },
        { status: 409, headers: { "Cache-Control": "no-store" } }
      );
    }
    return NextResponse.json({ error: "Le partage a échoué." }, { status: 500 });
  }
}
