/**
 * Service coupé, vu de l'écran (I3, contrat a de Samir) — client-safe.
 *
 * Le serveur répond `503` + `{ code: "SERVICE_INDISPONIBLE" }` quand Redis ou
 * le worker est coupé. L'écran n'attend jamais sans fin : 15 s d'abandon sur
 * les lectures et petites requêtes (pas sur l'envoi d'un fichier), 120 s sans
 * le moindre changement sur un suivi de traitement.
 */

export const SERVICE_INDISPONIBLE_CODE = "SERVICE_INDISPONIBLE";

/** Message affiché pour toute panne de service (le texte du serveur est identique). */
export const MESSAGE_SERVICE_INDISPONIBLE =
  "Le service est momentanément indisponible. Réessayez dans un instant.";

export const MESSAGE_DELAI_DEPASSE =
  "Le service met trop de temps à répondre. Réessayez dans un instant.";

export const MESSAGE_RESEAU =
  "Impossible de contacter le serveur. Vérifiez votre connexion puis réessayez.";

export const MESSAGE_SUIVI_FIGE =
  "Le traitement ne semble plus avancer. Réessayez : votre enregistrement est conservé.";

/** Abandon d'une requête qui ne répond pas (hors envoi de fichier). */
export const DELAI_REQUETE_MS = 15_000;

/** Durée sans changement d'état ni de progression avant de déclarer le suivi figé. */
export const DELAI_SUIVI_FIGE_MS = 120_000;

export class DelaiDepasseError extends Error {
  constructor() {
    super(MESSAGE_DELAI_DEPASSE);
    this.name = "DelaiDepasseError";
  }
}

export function estServiceIndisponible(status: number, code?: string): boolean {
  return status === 503 || code === SERVICE_INDISPONIBLE_CODE;
}

/**
 * Lance `doFetch` avec un abandon au bout de `delaiMs`. Lève `DelaiDepasseError`
 * si le délai est écoulé ; toute autre erreur est relancée telle quelle.
 */
export async function fetchAvecDelai(
  doFetch: typeof fetch,
  url: string,
  init: RequestInit = {},
  delaiMs: number = DELAI_REQUETE_MS
): Promise<Response> {
  const controller = new AbortController();
  let expire = false;
  const timer = setTimeout(() => {
    expire = true;
    controller.abort();
  }, delaiMs);
  try {
    return await doFetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (expire) throw new DelaiDepasseError();
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/** Message clair, en français, pour une erreur levée par `fetchAvecDelai` ou `fetch`. */
export function messagePourErreurReseau(err: unknown): string {
  return err instanceof DelaiDepasseError ? MESSAGE_DELAI_DEPASSE : MESSAGE_RESEAU;
}

/**
 * Message pour une réponse non-ok : panne de service → texte fixe ; sinon
 * le texte du serveur, sinon `repli`.
 */
export function messagePourReponse(
  status: number,
  body: { error?: string; code?: string } | null | undefined,
  repli: string
): string {
  if (estServiceIndisponible(status, body?.code)) return MESSAGE_SERVICE_INDISPONIBLE;
  return body?.error ?? repli;
}
