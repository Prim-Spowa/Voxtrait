// Base coupée après la vérification de session : 503 convenu, jamais 500.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const coupure = () => Promise.reject(new Error("base coupée"));
const etat = vi.hoisted(() => ({ get: vi.fn(), estRetire: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/session", () => ({ readActiveSessionFromCookieStore: async () => ({ sub: "u1" }) }));
vi.mock("@/lib/prisma", () => ({ prisma: { extrait: {} } }));
vi.mock("@/lib/stores/doublageSauvegardeStore", () => ({
  getDoublageSauvegardeStore: () => ({ get: etat.get }),
}));
vi.mock("@/lib/stores/doublagePartageStore", () => ({
  getDoublagePartageStore: () => ({ estRetire: etat.estRetire }),
}));

import { GET as fichier } from "../sauvegardes/[id]/fichier/route";
import { POST as partager } from "../sauvegardes/[id]/partage/route";

const contexte = { params: Promise.resolve({ id: "s1" }) };
const requete = () => new NextRequest("http://localhost/x", { method: "GET" });
const sauvegarde = { id: "s1", jobId: "j1", utilisateurId: "u1", fichierUrl: "/api/media/download/doublages/a.mp4" };

beforeEach(() => {
  etat.get.mockReset();
  etat.estRetire.mockReset();
});

async function attendre503(res: Response) {
  expect(res.status).toBe(503);
  expect(await res.json()).toMatchObject({ code: "SERVICE_INDISPONIBLE" });
}

describe("sauvegardes — base coupée", () => {
  it("fichier : lecture de la sauvegarde", async () => {
    etat.get.mockImplementation(coupure);
    await attendre503(await fichier(requete(), contexte));
  });

  it("fichier : lecture du retrait", async () => {
    etat.get.mockResolvedValue(sauvegarde);
    etat.estRetire.mockImplementation(coupure);
    await attendre503(await fichier(requete(), contexte));
  });

  it("partage : lecture de la sauvegarde", async () => {
    etat.get.mockImplementation(coupure);
    await attendre503(await partager(requete(), contexte));
  });
});
