// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// ST 12.1 — contrôle d'accès de l'API de script : `POST` réservé aux
// modérateurs, `GET` public. `exigerModerateur` (ST 7.2, testé par ailleurs
// avec sa vraie lecture de session) et Prisma sont mockés : on vérifie ici le
// branchement de la garde dans le Route Handler et la traduction 401 / 403.

const { exigerModerateur, findMany, createMany } = vi.hoisted(() => ({
  exigerModerateur: vi.fn(),
  findMany: vi.fn(),
  createMany: vi.fn(),
}));

vi.mock("next/headers", () => ({ cookies: () => ({ get: () => undefined }) }));
vi.mock("@/lib/prisma", () => ({ prisma: { scriptLigne: { findMany, createMany } } }));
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
  beforeEach(() => vi.clearAllMocks());

  it("répond 200 sans contrôle d'accès", async () => {
    findMany.mockResolvedValue([]);

    const res = await GET(
      new NextRequest("http://localhost/api/extraits/mock-001/script"),
      params
    );

    expect(res.status).toBe(200);
    expect(exigerModerateur).not.toHaveBeenCalled();
  });
});
