import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  origineSite,
  partagerDepuisSauvegarde,
  PartageRetireError,
  PartageSansFichierError,
} from "@/lib/doublagePartage";
import { findExtraitById } from "@/lib/extraits";
import { prisma } from "@/lib/prisma";
import { reponseServiceIndisponible } from "@/lib/serviceIndisponible";
import { readActiveSessionFromCookieStore } from "@/lib/session";
import { getDoublagePartageStore } from "@/lib/stores/doublagePartageStore";
import { getDoublageSauvegardeStore } from "@/lib/stores/doublageSauvegardeStore";

export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * `POST /api/doublages/sauvegardes/:id/partage` — crée (ou retrouve) le lien
 * public d'une sauvegarde. `200 { partage: { id, shareUrl } }` · `401` ·
 * `404` (absente ou à autrui) · `409` (retirée, ou extrait non publié).
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let session;
  try {
    session = await readActiveSessionFromCookieStore(await cookies());
  } catch {
    return reponseServiceIndisponible();
  }
  if (!session) return json({ error: "Vous devez être connecté·e pour partager un doublage." }, 401);

  const { id } = await params;
  let sauvegarde;
  try {
    sauvegarde = await getDoublageSauvegardeStore().get(id);
  } catch {
    return reponseServiceIndisponible();
  }
  if (!sauvegarde || sauvegarde.utilisateurId !== session.sub) {
    return json({ error: "Doublage introuvable." }, 404);
  }

  try {
    const extrait = await findExtraitById(prisma.extrait, sauvegarde.extraitId);
    const partage = await partagerDepuisSauvegarde(getDoublagePartageStore(), sauvegarde, {
      baseUrl: origineSite(request),
      extraitTitre: extrait?.titre ?? null,
    });
    return json({ partage: { id: partage.id, shareUrl: partage.shareUrl } });
  } catch (err) {
    if (err instanceof PartageRetireError) {
      return json({ error: "Ce doublage a été retiré et ne peut plus être partagé." }, 409);
    }
    if (err instanceof PartageSansFichierError) {
      return json({ error: "Doublage introuvable." }, 404);
    }
    return json({ error: "Le partage a échoué." }, 500);
  }
}
