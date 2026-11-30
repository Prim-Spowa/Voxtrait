/**
 * Analyse d'une URL YouTube / Vimeo saisie par un administrateur — ST 13.4
 * (US 13.10). Client-safe.
 *
 * Liste blanche stricte : le **nom d'hôte exact** est comparé (pas un
 * `includes`, qui laisserait passer `youtube.com.evil.io`), l'identifiant
 * de vidéo est validé par motif, et l'URL d'intégration est **reconstruite**
 * à partir de cet identifiant — jamais recopiée depuis la saisie.
 */

export type PlateformeEmbed = "YOUTUBE" | "VIMEO";

export interface EmbedAnalyse {
  plateforme: PlateformeEmbed;
  urlIntegration: string;
}

export const MESSAGE_URL_EMBED_INVALIDE =
  "URL non reconnue : collez le lien d'une vidéo YouTube (youtube.com/watch?v=…, youtu.be/…) ou Vimeo (vimeo.com/123456).";

const ID_YOUTUBE = /^[A-Za-z0-9_-]{11}$/;
const ID_VIMEO = /^\d{1,12}$/;

const HOTES_YOUTUBE = new Set(["youtube.com", "www.youtube.com", "m.youtube.com"]);
const HOTES_YOUTU_BE = new Set(["youtu.be", "www.youtu.be"]);
const HOTES_VIMEO = new Set(["vimeo.com", "www.vimeo.com", "player.vimeo.com"]);

/** Renvoie l'URL d'intégration, ou `null` si l'URL n'est pas une vidéo YouTube / Vimeo valide. */
export function analyserUrlEmbed(saisie: string): EmbedAnalyse | null {
  let url: URL;
  try {
    url = new URL(saisie.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password || (url.port && url.port !== "443" && url.port !== "80")) return null;

  const hote = url.hostname.toLowerCase();
  const segments = url.pathname.split("/").filter(Boolean);

  let idYoutube: string | null = null;
  if (HOTES_YOUTUBE.has(hote)) {
    if (segments.length === 1 && segments[0] === "watch") idYoutube = url.searchParams.get("v");
    else if (segments.length === 2 && (segments[0] === "embed" || segments[0] === "shorts")) idYoutube = segments[1];
  } else if (HOTES_YOUTU_BE.has(hote) && segments.length === 1) {
    idYoutube = segments[0];
  }
  if (idYoutube !== null) {
    return ID_YOUTUBE.test(idYoutube)
      ? { plateforme: "YOUTUBE", urlIntegration: `https://www.youtube.com/embed/${idYoutube}` }
      : null;
  }

  if (HOTES_VIMEO.has(hote)) {
    const id =
      hote === "player.vimeo.com"
        ? segments.length === 2 && segments[0] === "video"
          ? segments[1]
          : null
        : segments.length === 1
          ? segments[0]
          : null;
    return id && ID_VIMEO.test(id)
      ? { plateforme: "VIMEO", urlIntegration: `https://player.vimeo.com/video/${id}` }
      : null;
  }

  return null;
}
