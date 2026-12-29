// @vitest-environment node
import { createRequire } from "node:module";
import { afterEach, describe, expect, it, vi } from "vitest";

const require = createRequire(import.meta.url);

/** En-têtes déclarés par `next.config.js` pour un `NODE_ENV` donné. */
async function enTetes(nodeEnv: string) {
  vi.stubEnv("NODE_ENV", nodeEnv);
  delete require.cache[require.resolve("../../next.config.js")];
  const [regle] = await require("../../next.config.js").headers();
  const valeurs = new Map<string, string>(
    regle.headers.map((h: { key: string; value: string }) => [h.key, h.value]),
  );
  const csp = Object.fromEntries(
    valeurs
      .get("Content-Security-Policy")!
      .split("; ")
      .map((d) => [d.split(" ")[0], d.split(" ").slice(1)]),
  );
  return { source: regle.source as string, csp, hsts: valeurs.get("Strict-Transport-Security") };
}

afterEach(() => vi.unstubAllEnvs());

describe("en-têtes de sécurité", () => {
  it("en production : politique stricte et HSTS d'un an, sur toutes les pages", async () => {
    const { source, csp, hsts } = await enTetes("production");

    expect(source).toBe("/:path*");
    expect(hsts).toBe("max-age=31536000");
    expect(csp).toEqual({
      "default-src": ["'self'"],
      "script-src": ["'self'", "'unsafe-inline'"],
      "style-src": ["'self'", "'unsafe-inline'"],
      "font-src": ["'self'"],
      "connect-src": ["'self'"],
      "img-src": ["'self'", "data:", "blob:"],
      "media-src": ["'self'", "blob:"],
      "frame-src": ["https://www.youtube.com", "https://player.vimeo.com"],
      "object-src": ["'none'"],
      "frame-ancestors": ["'none'"],
      "base-uri": ["'self'"],
      "form-action": ["'self'"],
    });
  });

  it("en développement : ouvre ce qu'il faut à Next et aux extraits de démo, sans HSTS", async () => {
    const { csp, hsts } = await enTetes("development");

    expect(hsts).toBeUndefined();
    expect(csp["script-src"]).toContain("'unsafe-eval'");
    expect(csp["connect-src"]).toContain("ws:");
    expect(csp["media-src"]).toContain("https://test-videos.co.uk");
  });
});
