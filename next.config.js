// En-têtes de sécurité (P5). Toute nouvelle origine externe (lecteur, image,
// police, API appelée par le navigateur) doit être ajoutée ici, sans quoi le
// navigateur la bloque.
const developpement = process.env.NODE_ENV === "development";

const csp = {
  "default-src": ["'self'"],
  // Next.js injecte des scripts et styles en ligne (sans nonce ici).
  // `eval` et le WebSocket ne servent qu'au rechargement à chaud.
  "script-src": ["'self'", "'unsafe-inline'", ...(developpement ? ["'unsafe-eval'"] : [])],
  "style-src": ["'self'", "'unsafe-inline'"],
  "font-src": ["'self'"],
  "connect-src": ["'self'", ...(developpement ? ["ws:"] : [])],
  "img-src": ["'self'", "data:", "blob:"],
  // `blob:` : réécoute de la voix enregistrée. test-videos.co.uk : vidéo des
  // extraits de démonstration (`prisma/seed.ts`), en développement seulement.
  "media-src": ["'self'", "blob:", ...(developpement ? ["https://test-videos.co.uk"] : [])],
  "frame-src": ["https://www.youtube.com", "https://player.vimeo.com"],
  "object-src": ["'none'"],
  "frame-ancestors": ["'none'"],
  "base-uri": ["'self'"],
  "form-action": ["'self'"],
};

const enTetes = [
  {
    key: "Content-Security-Policy",
    value: Object.entries(csp)
      .map(([directive, sources]) => `${directive} ${sources.join(" ")}`)
      .join("; "),
  },
  ...(process.env.NODE_ENV === "production"
    ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }]
    : []),
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async headers() {
    return [{ source: "/:path*", headers: enTetes }];
  },
};

module.exports = nextConfig;
