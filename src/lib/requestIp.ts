import type { NextRequest } from "next/server";

/** Clé commune à tous les visiteurs quand aucun proxy de confiance n'est déclaré. */
export const CLE_IP_DIRECTE = "direct";

/**
 * Clé de limitation de débit d'un visiteur (P4).
 *
 * `x-forwarded-for` est écrit par le client : on ne le lit que si
 * `TRUST_PROXY=true` (proxy de confiance devant l'application), et seulement sa
 * **dernière** adresse, celle que le proxy a ajoutée. Sinon les en-têtes sont
 * ignorés et tous les visiteurs partagent la clé `direct` (jamais moins strict).
 */
export function clientIp(request: NextRequest): string {
  if (process.env.TRUST_PROXY?.trim() !== "true") return CLE_IP_DIRECTE;
  const derniere = request.headers.get("x-forwarded-for")?.split(",").pop()?.trim();
  return derniere || CLE_IP_DIRECTE;
}
