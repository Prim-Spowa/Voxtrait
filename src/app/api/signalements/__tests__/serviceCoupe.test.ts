// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// I3 — base ou Redis coupé : 503 convenu, rien n'est enregistré à moitié.

const m = vi.hoisted(() => ({ check: vi.fn(), session: vi.fn(), creer: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/rateLimiterFactory", () => ({
  getFixedWindowRateLimiter: () => ({ check: m.check }),
}));
vi.mock("@/lib/session", () => ({ readActiveSessionFromCookieStore: m.session }));
vi.mock("@/lib/stores/signalementStore", () => ({ getSignalementStore: () => ({ create: m.creer }) }));
vi.mock("@/lib/stores/demandeRetraitStore", () => ({
  getDemandeRetraitStore: () => ({ create: m.creer }),
}));

import { POST as signaler } from "../route";
import { POST as demanderRetrait } from "../../demandes-retrait/route";

const requete = (corps: unknown) =>
  new NextRequest("http://localhost/api/x", { method: "POST", body: JSON.stringify(corps) });
const signalement = { contenuType: "EXTRAIT", contenuId: "e1", motif: "Autre" };
const demande = {
  contenuType: "EXTRAIT",
  contenuId: "e1",
  oeuvre: "Film",
  demandeurNom: "Ayant Droit",
  demandeurEmail: "ayant.droit@example.test",
  motif: "Je détiens les droits de cette œuvre.",
  declarationBonneFoi: true,
};

beforeEach(() => {
  vi.resetAllMocks();
  m.check.mockResolvedValue({ allowed: true, remaining: 1, retryAfterMs: 0 });
  m.session.mockResolvedValue(null);
});

describe.each([
  ["signalements", signaler, signalement],
  ["demandes-retrait", demanderRetrait, demande],
] as const)("POST /api/%s, service coupé", (_nom, POST, corps) => {
  it("répond 503 si le limiteur est injoignable, sans rien écrire", async () => {
    m.check.mockRejectedValue(new Error("Redis coupé"));
    const res = await POST(requete(corps));
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ code: "SERVICE_INDISPONIBLE" });
    expect(m.creer).not.toHaveBeenCalled();
  });

  it("répond 503 si l'écriture échoue", async () => {
    m.creer.mockRejectedValue(new Error("base coupée"));
    expect((await POST(requete(corps))).status).toBe(503);
    expect(m.creer).toHaveBeenCalledTimes(1);
  });

  it("répond 429 au-delà du seuil", async () => {
    m.check.mockResolvedValue({ allowed: false, remaining: 0, retryAfterMs: 1500 });
    const res = await POST(requete(corps));
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("2");
  });
});

it("signalement : une session illisible n'est pas prise pour un visiteur anonyme", async () => {
  m.session.mockRejectedValue(new Error("Redis coupé"));
  expect((await signaler(requete(signalement))).status).toBe(503);
  expect(m.creer).not.toHaveBeenCalled();
});
