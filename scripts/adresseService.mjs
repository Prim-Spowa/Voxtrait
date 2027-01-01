// Hôte et port d'un service lus dans son URL de connexion (`dev:setup`).

/**
 * @param {string | undefined} valeur URL de connexion (`redis://hôte:port`…).
 * @param {number} portParDefaut port du protocole, si l'URL n'en précise pas.
 * @returns {{ hote: string, port: number } | null} `null` si absente ou illisible.
 */
export function adresseService(valeur, portParDefaut) {
  try {
    const url = new URL(valeur);
    if (!url.hostname) return null;
    // Une IPv6 est entre crochets dans une URL, pas pour `net.connect`.
    return { hote: url.hostname.replace(/^\[|\]$/g, ""), port: Number(url.port || portParDefaut) };
  } catch {
    return null;
  }
}
