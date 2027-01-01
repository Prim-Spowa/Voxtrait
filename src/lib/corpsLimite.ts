/**
 * Lecture bornée du corps d'une requête (P4) : les octets sont comptés pendant
 * la réception, `Content-Length` pouvant être absent ou faux. Serveur uniquement.
 */

export class CorpsTropGrosError extends Error {
  constructor() {
    super("Corps de requête trop volumineux.");
    this.name = "CorpsTropGrosError";
  }
}

/** Lit le corps en mémoire ; abandonne dès que `maxBytes` est dépassé. */
export async function lireCorpsLimite(request: Request, maxBytes: number): Promise<Buffer> {
  if (Number(request.headers.get("content-length")) > maxBytes) throw new CorpsTropGrosError();
  if (!request.body) return Buffer.alloc(0);

  const lecteur = request.body.getReader();
  const morceaux: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await lecteur.cancel().catch(() => {});
      throw new CorpsTropGrosError();
    }
    morceaux.push(value);
  }
  return Buffer.concat(morceaux);
}
