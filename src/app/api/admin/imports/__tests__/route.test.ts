// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

// ST 13.2 — routes de validation des imports : contrôle de rôle, traduction
// des erreurs métier. Garde et stores mockés ; la logique métier est testée
// dans `catalogueAdmin.test.ts`.

const { exigerRole, journalCreate } = vi.hoisted(() => ({
  exigerRole: vi.fn(),
  journalCreate: vi.fn(),
}));

vi.mock("next/headers", () => ({ cookies: () => ({ get: () => undefined }) }));
vi.mock("@/lib/moderationAuth", () => {
  class NonAuthentifieError extends Error {
    constructor() {
      super("Authentification requise.");
    }
  }
  return { exigerRole, NonAuthentifieError };
});

import { creerCatalogueEnMemoire, extrait } from "@/lib/__tests__/fakes/catalogueStore";
let catalogue = creerCatalogueEnMemoire();
// La transaction est rejouée sur les stores simulés.
vi.mock("@/lib/prisma", () => ({
  prisma: { $transaction: (fn: (tx: unknown) => unknown) => fn({}) },
}));
vi.mock("@/lib/stores/catalogueStore", () => ({ getCatalogueStore: () => catalogue.store }));
vi.mock("@/lib/stores/moderationStores", () => ({
  prismaDecisionModerationStore: () => ({ create: journalCreate }),
}));

import { GET } from "../route";
import { POST } from "../[id]/route";
import { NonAuthentifieError } from "@/lib/moderationAuth";
import { RoleInsuffisantError } from "@/lib/authz";

const params = { params: Promise.resolve({ id: "e1" }) };
const post = (body: unknown) =>
  new Request("http://localhost/api/admin/imports/e1", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

describe("/api/admin/imports (ST 13.2)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    catalogue = creerCatalogueEnMemoire([extrait({ id: "e1" })]);
    exigerRole.mockResolvedValue({ utilisateurId: "modo", role: "MODERATEUR" });
  });

  it("GET exige le rôle MODERATEUR", async () => {
    await GET();
    expect(exigerRole).toHaveBeenCalledWith(expect.anything(), "MODERATEUR");
  });

  it("GET renvoie la file en no-store", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toMatchObject({ total: 1, items: [{ id: "e1" }] });
  });

  it("répond 401 sans session et 403 pour un membre, sans rien modifier", async () => {
    exigerRole.mockRejectedValueOnce(new NonAuthentifieError());
    expect((await POST(post({ decision: "PUBLIER" }), params)).status).toBe(401);
    exigerRole.mockRejectedValueOnce(new RoleInsuffisantError("MODERATEUR"));
    expect((await POST(post({ decision: "PUBLIER" }), params)).status).toBe(403);
    expect(catalogue.lignes.get("e1")?.statut).toBe("EN_ATTENTE");
  });

  it("publie (200) puis répond 409 au second traitement", async () => {
    expect((await POST(post({ decision: "PUBLIER" }), params)).status).toBe(200);
    const res = await POST(post({ decision: "REFUSER", motif: "Trop tard" }), params);
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ statut: "VALIDE" });
  });

  it("répond 400 avec fieldErrors.motif pour un refus sans motif", async () => {
    const res = await POST(post({ decision: "REFUSER", motif: "" }), params);
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ fieldErrors: { motif: "Le motif est obligatoire." } });
  });

  it("répond 400 pour une décision inconnue et 404 pour un extrait absent", async () => {
    expect((await POST(post({ decision: "SUPPRIMER" }), params)).status).toBe(400);
    expect((await POST(post({ decision: "PUBLIER" }), { params: Promise.resolve({ id: "x" }) })).status).toBe(404);
  });
});
