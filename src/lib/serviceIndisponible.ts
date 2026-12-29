/**
 * Réponse commune quand un service (base, Redis) est coupé : la session ne peut
 * pas être vérifiée, ce qui n'est pas la même chose qu'être déconnecté.
 * Serveur uniquement.
 */

import { NextResponse } from "next/server";

export function reponseServiceIndisponible(): NextResponse {
  return NextResponse.json(
    {
      error: "Le service est momentanément indisponible. Réessayez dans un instant.",
      code: "SERVICE_INDISPONIBLE",
    },
    { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "5" } }
  );
}
