// Limite de connexion : échecs comptés par adresse IP + e-mail, plafond par IP.
// Routes et hachage réels ; base, sessions et compteurs en mémoire.
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const etat = vi.hoisted(() => ({
  limiteurs: new Map<string, unknown>(),
  cles: [] as string[],
  hash: "",
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: () => {} }) }));
vi.mock("@/lib/session", () => ({
  issueSession: async () => ({ token: "t" }),
  buildSessionCookie: () => ({ name: "s", value: "t", options: {} }),
  resolveSessionTtlSeconds: () => 60,
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    utilisateur: {
      findFirst: async ({ where }: { where: { email: string } }) =>
        /^(moi|victime)@exemple\.test$/.test(where.email)
          ? { id: where.email, email: where.email, motDePasseHash: etat.hash, nom: "N", prenom: "P", statut: "ACTIF", dateCreation: new Date() }
          : null,
    },
  },
}));
vi.mock("@/lib/rateLimiterFactory", async () => {
  const { createFixedWindowRateLimiter } = await import("@/lib/__tests__/fakes/rateLimit.fake");
  return {
    getFixedWindowRateLimiter: (nom: string, config: { limit: number; windowMs: number }) => {
      if (!etat.limiteurs.has(nom)) {
        const reel = createFixedWindowRateLimiter(config);
        etat.limiteurs.set(nom, {
          ...reel,
          check: (cle: string) => (etat.cles.push(`${nom}:${cle}`), reel.check(cle)),
        });
      }
      return etat.limiteurs.get(nom);
    },
  };
});

import { POST } from "../login/route";
import { createScryptPasswordHasher } from "@/lib/password";

const BON = "Motdepasse-123!";
beforeAll(async () => {
  etat.hash = await createScryptPasswordHasher().hash(BON);
});
beforeEach(() => {
  etat.limiteurs.clear();
  etat.cles.length = 0;
  vi.unstubAllEnvs();
});

const tenter = (email: string, password = "faux", ip?: string) =>
  POST(
    new NextRequest("http://localhost/api/auth/login", {
      method: "POST",
      headers: ip ? { "x-forwarded-for": ip } : {},
      body: JSON.stringify({ email, password }),
    })
  );
const statut = async (...args: Parameters<typeof tenter>) => (await tenter(...args)).status;

describe("limite de connexion", () => {
  it("alterner avec son propre compte n'évite plus le blocage", async () => {
    const vus: number[] = [];
    for (let i = 0; i < 12; i++) {
      vus.push(await statut("victime@exemple.test"));
      expect(await statut("moi@exemple.test", BON)).toBe(200);
    }
    expect(vus).toEqual([...Array(10).fill(401), 429, 429]);
  });

  it("une réussite n'efface que son couple, e-mail normalisé", async () => {
    for (let i = 0; i < 9; i++) await tenter("victime@exemple.test");
    expect(await statut("  VICTIME@Exemple.test ")).toBe(401);
    expect(await statut("victime@exemple.test", BON)).toBe(429);
    for (let i = 0; i < 9; i++) await tenter("moi@exemple.test");
    expect(await statut("moi@exemple.test", BON)).toBe(200);
    for (let i = 0; i < 10; i++) expect(await statut("moi@exemple.test")).toBe(401);
  });

  it("plafonne les échecs d'une adresse sur beaucoup de comptes, sans que la réussite l'efface", async () => {
    vi.stubEnv("LOGIN_ECHECS_PAR_IP", "15");
    for (let i = 0; i < 15; i++) {
      expect(await statut(`compte${i}@exemple.test`)).toBe(401);
      expect(await statut("moi@exemple.test", BON)).toBe(i === 14 ? 429 : 200);
    }
    expect(await statut("autre@exemple.test")).toBe(429);
  });

  it("les réussites et les essais déjà bloqués ne consomment pas le plafond", async () => {
    vi.stubEnv("LOGIN_ECHECS_PAR_IP", "15");
    for (let i = 0; i < 30; i++) expect(await statut("moi@exemple.test", BON)).toBe(200);
    for (let i = 0; i < 30; i++) await tenter("victime@exemple.test");
    for (let i = 0; i < 5; i++) expect(await statut(`compte${i}@exemple.test`)).toBe(401);
    expect(await statut("compte9@exemple.test")).toBe(429);
  });

  it("plafond par défaut à 50, propre à chaque adresse derrière un proxy de confiance", async () => {
    vi.stubEnv("TRUST_PROXY", "true");
    for (let i = 0; i < 50; i++) expect(await statut(`c${i}@exemple.test`, "faux", "10.0.0.1")).toBe(401);
    expect(await statut("c99@exemple.test", "faux", "10.0.0.1")).toBe(429);
    expect(await statut("c99@exemple.test", "faux", "10.0.0.2")).toBe(401);
  });

  it("429 identique que le compte existe ou non, sans e-mail en clair dans les clés", async () => {
    const reponses = [];
    for (const email of ["victime@exemple.test", "inconnu@exemple.test"]) {
      for (let i = 0; i < 10; i++) await tenter(email);
      const res = await tenter(email);
      expect(res.status).toBe(429);
      expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
      reponses.push(await res.json());
    }
    expect(reponses[0]).toEqual(reponses[1]);
    expect(reponses[0]).toMatchObject({ code: "TROP_DE_REQUETES" });
    expect(etat.cles.join()).not.toMatch(/victime|inconnu|exemple\.test/);
  });
});
