// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// ST 12.1 — contrôle d'accès de l'API de script : `POST` réservé aux
// modérateurs, `GET` public. `exigerModerateur` (ST 7.2, testé par ailleurs
// avec sa vraie lecture de session) et Prisma sont mockés : on vérifie ici le
// branchement de la garde dans le Route Handler et la traduction 401 / 403.

const { exigerModerateur, findExtraits, findMany, createMany } = vi.hoisted(() => ({
  exigerModerateur: vi.fn(),
  findExtraits: vi.fn(),
  findMany: vi.fn(),
  createMany: vi.fn(),
}));

vi.mock("next/headers", () => ({ cookies: () => ({ get: () => undefined }) }));
vi.mock("@/lib/prisma", () => ({
  prisma: { extrait: { findMany: findExtraits }, scriptLigne: { findMany, createMany } },
}));
vi.mock("@/lib/moderationAuth", async () => {
  class NonAuthentifieError extends Error {
    constructor() {
      super("Authentification requise.");
      this.name = "NonAuthentifieError";
    }
  }
  return { exigerModerateur, NonAuthentifieError };
});

import { GET, POST } from "../route";
import { NonAuthentifieError } from "@/lib/moderationAuth";
import { RoleInsuffisantError } from "@/lib/authz";

const params = { params: Promise.resolve({ id: "mock-001" }) };
const lignesValides = { lignes: [{ texte: "Bonjour", timestampDebut: 0, timestampFin: 1.5 }] };

function postRequest(body: unknown) {
  return new NextRequest("http://localhost/api/extraits/mock-001/script", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/extraits/:id/script — accès (ST 12.1)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createMany.mockResolvedValue({ count: 1 });
  });

  it("répond 401 sans session valide et n'écrit rien", async () => {
    exigerModerateur.mockRejectedValue(new NonAuthentifieError());

    const res = await POST(postRequest(lignesValides), params);

    expect(res.status).toBe(401);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(createMany).not.toHaveBeenCalled();
  });

  it("répond 403 pour un compte non modérateur et n'écrit rien", async () => {
    exigerModerateur.mockRejectedValue(new RoleInsuffisantError("MODERATEUR"));

    const res = await POST(postRequest(lignesValides), params);

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: expect.stringMatching(/droits/i) });
    expect(createMany).not.toHaveBeenCalled();
  });

  it("contrôle l'accès avant de valider le corps (pas de fuite du format attendu)", async () => {
    exigerModerateur.mockRejectedValue(new NonAuthentifieError());

    const res = await POST(postRequest({ pas: "valide" }), params);

    expect(res.status).toBe(401);
  });

  it("enregistre les lignes pour un modérateur (201)", async () => {
    exigerModerateur.mockResolvedValue({ utilisateurId: "u-modo", role: "MODERATEUR" });

    const res = await POST(postRequest(lignesValides), params);

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ extraitId: "mock-001", inserted: 1 });
    expect(createMany).toHaveBeenCalledTimes(1);
  });

  it("propage une erreur inattendue de la garde (pas de faux 401)", async () => {
    exigerModerateur.mockRejectedValue(new Error("Redis indisponible"));

    await expect(POST(postRequest(lignesValides), params)).rejects.toThrow("Redis indisponible");
  });
});

describe("GET /api/extraits/:id/script — lecture publique (ST 12.1)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    exigerModerateur.mockRejectedValue(new NonAuthentifieError());
  });

  it("laisse un modérateur lire le script d'un extrait non publié, sans cache", async () => {
    findExtraits.mockResolvedValue([{ id: "mock-001", statut: "EN_ATTENTE" }]);
    findMany.mockResolvedValue([]);
    exigerModerateur.mockResolvedValue({ utilisateurId: "u-modo", role: "MODERATEUR" });

    const res = await GET(new NextRequest("http://localhost/api/extraits/mock-001/script"), params);

    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("répond 503 si la session ne peut pas être vérifiée", async () => {
    findExtraits.mockResolvedValue([]);
    exigerModerateur.mockRejectedValue(new Error("Redis indisponible"));

    const res = await GET(new NextRequest("http://localhost/api/extraits/mock-001/script"), params);

    expect(res.status).toBe(503);
    expect(findMany).not.toHaveBeenCalled();
  });

  it("répond 200 sans contrôle d'accès", async () => {
    findExtraits.mockResolvedValue([{ id: "mock-001", statut: "VALIDE" }]);
    findMany.mockResolvedValue([]);

    const res = await GET(
      new NextRequest("http://localhost/api/extraits/mock-001/script"),
      params
    );

    expect(res.status).toBe(200);
    expect(exigerModerateur).not.toHaveBeenCalled();
  });

  it.each([[[]], [[{ id: "mock-001", statut: "EN_ATTENTE" }]], [[{ id: "mock-001", statut: "RETRAIT_ADMIN" }]]])(
    "répond 404 sans lire le script pour un extrait absent ou non publié (%j)",
    async (extraits) => {
      findExtraits.mockResolvedValue(extraits);

      const res = await GET(new NextRequest("http://localhost/api/extraits/mock-001/script"), params);

      expect(res.status).toBe(404);
      expect(res.headers.get("Cache-Control")).toBe("private, no-store");
      expect(findMany).not.toHaveBeenCalled();
    }
  );
});
