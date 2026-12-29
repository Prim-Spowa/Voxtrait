import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  InvalidQueryParamError,
  listExtraits,
  parseExtraitsQueryParams,
} from "@/lib/extraits";

/**
 * GET /api/extraits — ST 1.1 "Endpoint et page de listing de la bibliothèque".
 *
 * Query params: origine (FR|US|JP), type (FILM|SERIE|DESSIN_ANIME), q (recherche
 * texte sur le titre), page (défaut 1), pageSize (défaut 20, max 50).
 *
 * Toujours restreint aux extraits au statut VALIDE (endpoint public, non admin).
 *
 * Source de données : Prisma/Postgres (ST 9.1 « Bascule intégrale sur
 * PostgreSQL »). Un jeu de démonstration facultatif se charge avec
 * `npm run db:seed`, cf. README.
 */
export async function GET(request: NextRequest) {
  let params;
  try {
    params = parseExtraitsQueryParams(request.nextUrl.searchParams);
  } catch (error) {
    if (error instanceof InvalidQueryParamError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }

  const page = await listExtraits(prisma.extrait, params);

  return NextResponse.json(page, {
    headers: {
      // Pas de cache : le navigateur resservait une ancienne recherche, et une
      // vidéo tout juste publiée restait invisible.
      "Cache-Control": "no-store",
    },
  });
}
