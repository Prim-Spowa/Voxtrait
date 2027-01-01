/**
 * Réponses de protection contre les abus (P4) : débit dépassé et fichier trop
 * gros. Serveur uniquement.
 */

import { NextResponse } from "next/server";

export function reponseTropDeRequetes(retryAfterMs: number, message: string): NextResponse {
  return NextResponse.json(
    { error: message, code: "TROP_DE_REQUETES" },
    {
      status: 429,
      headers: {
        "Cache-Control": "no-store",
        "Retry-After": String(Math.max(1, Math.ceil(retryAfterMs / 1000))),
      },
    }
  );
}

export function reponseFichierTropVolumineux(message: string): NextResponse {
  return NextResponse.json(
    { error: message, code: "FICHIER_TROP_VOLUMINEUX" },
    { status: 413, headers: { "Cache-Control": "no-store" } }
  );
}
