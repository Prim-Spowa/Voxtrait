import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { findExtraitById } from "@/lib/extraits";
import { readActiveSessionFromCookieStore } from "@/lib/session";
import { chargerFavoris, type ResolveExtraitResumeFavori } from "@/lib/favori";
import { getFavoriStore } from "@/lib/stores/favoriStore";
import { reponseServiceIndisponible } from "@/lib/serviceIndisponible";
import { FavorisQueryError, parseFavorisQuery } from "@/lib/favoriClient";

/**
 * GET /api/favoris — ST 8.1 « Marquer une scène en favori », découpage en
 * tâches point 3 : « Endpoint `GET /api/favoris` paginé (favoris du compte
 * connecté), réutilisant la structure de listing de ST 1.1 ».
 *
 * Renvoie la page demandée des favoris du compte connecté, les plus récents
 * d'abord, chaque entrée enrichie des métadonnées de l'extrait favorisé
 * (titre, vignette — ST 1.1). Contrairement à `GET /api/doublages` (ST 6.2),
 * aucun paramètre `utilisateur=me` n'est nécessaire : ce endpoint n'expose que
 * les favoris du compte de la session, il n'existe pas de variante « favoris
 * d'un tiers » (cf. `lib/favoriClient.ts`).
 *
 * Query params (cf. `parseFavorisQuery`) : `page` (défaut 1), `pageSize`
 * (défaut 20, plafond 50).
 *
 * Réponses :
 *  - `200` `{ items, pagination }` (`FavorisResponse`) ;
 *  - `400` : query params invalides ;
 *  - `401` : pas de session valide.
 *
 *  - `503` : base ou sessions injoignables.
 *
 * `Cache-Control: no-store` : contenu strictement personnel, jamais mis en cache.
 *
 * Persistance : `prisma.favori` (client à régénérer après une évolution du
 * schéma, cf. README).
 */
export async function GET(request: NextRequest) {
  try {
    return await listerFavoris(request);
  } catch (err) {
    console.error(err);
    return reponseServiceIndisponible();
  }
}

async function listerFavoris(request: NextRequest) {
  const noStore = { "Cache-Control": "no-store" };

  const session = await readActiveSessionFromCookieStore(await cookies());
  if (!session) {
    return NextResponse.json(
      { error: "Vous devez être connecté·e pour consulter vos favoris." },
      { status: 401, headers: noStore }
    );
  }

  let query;
  try {
    query = parseFavorisQuery(new URL(request.url).searchParams);
  } catch (err) {
    if (err instanceof FavorisQueryError) {
      return NextResponse.json({ error: err.message }, { status: 400, headers: noStore });
    }
    throw err;
  }

  const extraitDelegate = prisma.extrait;
  const resolveExtrait: ResolveExtraitResumeFavori = async (extraitId) => {
    const extrait = await findExtraitById(extraitDelegate, extraitId);
    if (!extrait) return null;
    return {
      titre: extrait.titre,
      thumbnail: extrait.thumbnail ?? null,
      origine: extrait.origine,
      type: extrait.type,
      source: extrait.source,
      statut: extrait.statut,
    };
  };

  const favoris = await chargerFavoris(getFavoriStore(), {
    utilisateurId: session.sub,
    page: query.page,
    pageSize: query.pageSize,
    resolveExtrait,
  });

  return NextResponse.json(favoris, { headers: noStore });
}
