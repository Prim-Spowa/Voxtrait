/**
 * Traduction HTTP commune des endpoints `/api/admin/*` de l'Epic 13.
 * Serveur uniquement.
 */

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { RoleInsuffisantError, type RoleUtilisateur } from "@/lib/authz";
import { exigerRole, NonAuthentifieError, type ModerateurCourant } from "@/lib/moderationAuth";
import {
  AjoutEmbedInvalideError,
  ConfirmationInvalideError,
  ExtraitIntrouvableError,
  MotifRefusInvalideError,
  TransitionInterditeError,
} from "@/lib/catalogueAdmin";

/** Les réponses d'administration ne sont jamais mises en cache. */
export const NO_STORE = { "Cache-Control": "no-store" } as const;

export function json(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

/**
 * Exige le rôle `minimum` puis exécute `fn`. `401` sans session valide,
 * `403` avec un rôle insuffisant — contrôle **avant** toute lecture du corps.
 * Les erreurs métier connues du catalogue sont traduites (`400`/`404`/`409`) ;
 * les autres remontent (500 Next).
 */
export async function avecRole(
  minimum: RoleUtilisateur,
  fn: (compte: ModerateurCourant) => Promise<NextResponse>
): Promise<NextResponse> {
  let compte: ModerateurCourant;
  try {
    compte = await exigerRole((await cookies()), minimum);
  } catch (err) {
    if (err instanceof NonAuthentifieError) return json({ error: err.message }, 401);
    if (err instanceof RoleInsuffisantError) return json({ error: err.message }, 403);
    throw err;
  }

  try {
    return await fn(compte);
  } catch (err) {
    if (err instanceof AjoutEmbedInvalideError) {
      return json({ error: err.message, fieldErrors: err.fieldErrors }, 400);
    }
    if (err instanceof ConfirmationInvalideError) {
      return json({ error: err.message, fieldErrors: { confirmationTitre: err.message } }, 400);
    }
    if (err instanceof MotifRefusInvalideError) {
      return json({ error: err.message, fieldErrors: { motif: err.message } }, 400);
    }
    if (err instanceof ExtraitIntrouvableError) return json({ error: err.message }, 404);
    if (err instanceof TransitionInterditeError) {
      return json({ error: err.message, statut: err.statut }, 409);
    }
    throw err;
  }
}

/** Lit un corps JSON ; `null` si absent ou invalide. */
export async function lireJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
