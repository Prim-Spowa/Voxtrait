// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "../route";
import { DELETE, POST } from "../../extraits/[id]/favori/route";

const lireSession = vi.fn();
vi.mock("next/headers", () => ({ cookies: async () => ({}) }));
vi.mock("@/lib/session", () => ({ readActiveSessionFromCookieStore: () => lireSession() }));

const requete = new NextRequest("http://localhost/api/favoris");
const contexte = { params: Promise.resolve({ id: "e1" }) };

describe("favoris, service coupé", () => {
  beforeEach(() => {
    lireSession.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it.each([
    ["GET", () => GET(requete)],
    ["POST", () => POST(requete, contexte)],
    ["DELETE", () => DELETE(requete, contexte)],
  ])("%s répond 503, jamais « déconnecté », sans détail", async (_nom, appeler) => {
    lireSession.mockRejectedValue(new Error("connect ECONNREFUSED 127.0.0.1:6379"));
    const res = await appeler();
    expect(res.status).toBe(503);
    expect(res.headers.get("Retry-After")).toBe("5");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      error: "Le service est momentanément indisponible. Réessayez dans un instant.",
      code: "SERVICE_INDISPONIBLE",
    });
  });

  it("sans session, reste un 401", async () => {
    lireSession.mockResolvedValue(null);
    expect((await GET(requete)).status).toBe(401);
  });
});
