import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { readActiveSessionFromCookieStore } from "@/lib/session";
import { creerSignalement, toSignalementView } from "@/lib/signalement";
import {
  parseSignalementPayload,
  SignalementPayloadError,
} from "@/lib/signalementClient";
import { getSignalementStore } from "@/lib/stores/signalementStore";
import { getFixedWindowRateLimiter } from "@/lib/rateLimiterFactory";
import { clientIp } from "@/lib/requestIp";
import { reponseTropDeRequetes } from "@/lib/reponsesAbus";
import { reponseServiceIndisponible } from "@/lib/serviceIndisponible";

/**
 * POST /api/signalements — ST 7.1 « Signalement de contenu », découpage en
 * tâches point 2 : « Endpoint de création de signalement avec motif
 * obligatoire ».
 *
 * Corps attendu (`application/json`) :
 * `{ "contenuType": "EXTRAIT" | "DOUBLAGE", "contenuId": string, "motif": string }`.
 *
 * **Ouvert aux visiteurs non connectés** (cf. cahier des charges §3-4) : aucune
 * session requise. Si une session valide est présente, le compte est enregistré
 * comme auteur du signalement (`auteurId`).
 *
 * Réponses :
 *  - `201` `{ signalement }` : signalement enregistré (statut `EN_ATTENTE`) ;
 *  - `400` `{ error, field? }` : corps illisible, type de contenu invalide, ou
 *    motif manquant / trop long ;
 *  - `429` `{ error }` + en-tête `Retry-After` : trop de signalements depuis la
 *    même IP (anti-spam, ST 7.1 points d'attention) ;
 *  - `503` `SERVICE_INDISPONIBLE` : base ou Redis coupé.
 *
 * ⚠️ Périmètre, cf. têtes de `src/lib/signalement.ts` et `src/lib/rateLimit.ts` :
 *  - rate limiting persisté dans Redis (`getFixedWindowRateLimiter`, ST 9.4) ;
 *  - captcha non implémenté (ST 7.1 : « éventuellement captcha si abus
 *    constaté ») — point d'extension documenté.
 */

/** Fenêtre : 10 signalements par IP toutes les 10 minutes. */
const SIGNALEMENT_RATE_LIMIT = { limit: 10, windowMs: 10 * 60 * 1000 } as const;

function getRateLimiter() {
  return getFixedWindowRateLimiter("signalement", SIGNALEMENT_RATE_LIMIT);
}

export async function POST(request: NextRequest) {
  const noStore = { "Cache-Control": "no-store" };

  try {
    const decision = await getRateLimiter().check(clientIp(request));
    if (!decision.allowed) {
      return reponseTropDeRequetes(
        decision.retryAfterMs,
        "Trop de signalements envoyés. Réessayez dans quelques minutes."
      );
    }
  } catch {
    return reponseServiceIndisponible();
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Corps de requête JSON invalide." },
      { status: 400, headers: noStore }
    );
  }

  let payload;
  try {
    payload = parseSignalementPayload(body);
  } catch (err) {
    if (err instanceof SignalementPayloadError) {
      return NextResponse.json(
        { error: err.message, field: err.field },
        { status: 400, headers: noStore }
      );
    }
    throw err;
  }

  try {
    // Session facultative : renseigne l'auteur si le visiteur est connecté.
    const session = await readActiveSessionFromCookieStore(await cookies());
    const signalement = await creerSignalement(getSignalementStore(), payload, {
      auteurId: session?.sub ?? null,
    });
    return NextResponse.json(
      { signalement: toSignalementView(signalement) },
      { status: 201, headers: noStore }
    );
  } catch {
    // Détail technique non propagé au client (cf. `registerUtilisateur`, ST 4.1).
    return reponseServiceIndisponible();
  }
}
