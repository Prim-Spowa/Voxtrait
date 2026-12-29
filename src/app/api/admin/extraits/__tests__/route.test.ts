// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// ST 13.4 — routes du catalogue admin : rôle ADMIN exigé, ajout EMBED,
// retrait / restauration, traduction des erreurs.

const { exigerRole, journalCreate } = vi.hoisted(() => ({
  exigerRole: vi.fn(),
  journalCreate: vi.fn(),
}));

vi.mock("next/headers", () => ({ cookies: () => ({ get: () => undefined }) }));
vi.mock("@/lib/moderationAuth", () => {
  class NonAuthentifieError extends Error {}
  return { exigerRole, NonAuthentifieError };
});

import { creerCatalogueEnMemoire, extrait } from "@/lib/__tests__/fakes/catalogueStore";
let catalogue = creerCatalogueEnMemoire();
// La transaction est rejouée sur les stores simulés.
vi.mock("@/lib/prisma", () => ({
  prisma: { $transaction: (fn: (tx: unknown) => unknown) => fn({}) },
}));
vi.mock("@/lib/stores/catalogueStore", () => ({ getCatalogueStore: () => catalogue.store }));
const { supprimerFichier } = vi.hoisted(() => ({ supprimerFichier: vi.fn() }));
vi.mock("@/lib/media/localObjectStorageAdapters", () => ({
  createLocalObjectStorageCleaner: () => ({ delete: supprimerFichier }),
}));
vi.mock("@/lib/stores/moderationStores", () => ({
  prismaDecisionModerationStore: () => ({ create: journalCreate }),
}));

import { GET, POST } from "../route";
import { DELETE, PATCH } from "../[id]/route";
import { RoleInsuffisantError } from "@/lib/authz";

const req = (url: string, method = "GET", body?: unknown) =>
  new NextRequest(`http://localhost${url}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

describe("/api/admin/extraits (ST 13.4)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    catalogue = creerCatalogueEnMemoire([
      extrait({ id: "pub", titre: "Scène du pont", statut: "VALIDE" }),
      extrait({ id: "ad", titre: "Retrait ayant droit", statut: "RETRAIT_AYANT_DROIT" }),
    ]);
    exigerRole.mockResolvedValue({ utilisateurId: "admin", role: "ADMIN" });
  });

  it("exige le rôle ADMIN (un modérateur reçoit 403)", async () => {
    exigerRole.mockRejectedValue(new RoleInsuffisantError("ADMIN"));
    expect((await GET(req("/api/admin/extraits"))).status).toBe(403);
    expect((await POST(req("/api/admin/extraits", "POST", {}))).status).toBe(403);
    expect((await PATCH(req("/api/admin/extraits/pub", "PATCH", { action: "RETIRER" }), { params: Promise.resolve({ id: "pub" }) })).status).toBe(403);
    expect(exigerRole).toHaveBeenCalledWith(expect.anything(), "ADMIN");
    expect(catalogue.lignes.get("pub")?.statut).toBe("VALIDE");
  });

  it("liste avec filtres et rejette un statut inconnu", async () => {
    const res = await GET(req("/api/admin/extraits?q=pont"));
    expect(await res.json()).toMatchObject({ items: [{ id: "pub" }], total: 1, page: 1, pageSize: 50, totalPages: 1 });
    expect((await GET(req("/api/admin/extraits?statut=INCONNU"))).status).toBe(400);
  });

  it("C6 : pagine par 50 (page, total) et rejette une page invalide", async () => {
    catalogue = creerCatalogueEnMemoire(
      Array.from({ length: 120 }, (_, i) =>
        extrait({ id: `n${String(i).padStart(3, "0")}`, statut: "VALIDE", dateCreation: new Date(2026, 0, 1, 0, 0, i) })
      )
    );
    const p3 = await (await GET(req("/api/admin/extraits?page=3"))).json();
    expect(p3).toMatchObject({ total: 120, page: 3, totalPages: 3 });
    expect(p3.items).toHaveLength(20);
    for (const mauvaise of ["0", "-1", "abc", "1.5"]) {
      expect((await GET(req(`/api/admin/extraits?page=${mauvaise}`))).status).toBe(400);
    }
  });

  it("C6 : PATCH { titre, origine, type } modifie l'extrait (200), refuse les valeurs invalides (400) et l'inconnu (404)", async () => {
    const p = { params: Promise.resolve({ id: "pub" }) };
    const ok = await PATCH(req("/x", "PATCH", { titre: " Pont de nuit ", origine: "US", type: "SERIE" }), p);
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({ id: "pub", titre: "Pont de nuit", origine: "US", type: "SERIE", statut: "VALIDE" });
    expect(catalogue.lignes.get("pub")).toMatchObject({ titre: "Pont de nuit", origine: "US", type: "SERIE" });

    const ko = await PATCH(req("/x", "PATCH", { titre: "", origine: "ZZ", type: "FILM" }), p);
    expect(ko.status).toBe(400);
    expect(Object.keys((await ko.json()).fieldErrors).sort()).toEqual(["origine", "titre"]);
    expect(catalogue.lignes.get("pub")?.titre).toBe("Pont de nuit");

    const inconnu = { params: Promise.resolve({ id: "ghost" }) };
    expect((await PATCH(req("/x", "PATCH", { titre: "Ok", origine: "FR", type: "FILM" }), inconnu)).status).toBe(404);
  });

  it("C6 : la modification est réservée à un ADMIN (403) et ne change rien", async () => {
    exigerRole.mockRejectedValue(new RoleInsuffisantError("ADMIN"));
    const res = await PATCH(req("/x", "PATCH", { titre: "Piraté", origine: "FR", type: "FILM" }), {
      params: Promise.resolve({ id: "pub" }),
    });
    expect(res.status).toBe(403);
    expect(catalogue.lignes.get("pub")?.titre).toBe("Scène du pont");
  });

  it("ajoute un lien YouTube (201) et renvoie les erreurs par champ (400)", async () => {
    const ok = await POST(
      req("/api/admin/extraits", "POST", { titre: "Pilote", origine: "FR", type: "SERIE", url: "https://youtu.be/abc123XYZ_0" })
    );
    expect(ok.status).toBe(201);
    const { id } = await ok.json();
    expect(catalogue.lignes.get(id)).toMatchObject({ statut: "VALIDE", source: "EMBED" });

    const ko = await POST(req("/api/admin/extraits", "POST", { titre: "Pilote", origine: "FR", type: "SERIE", url: "https://evil.io" }));
    expect(ko.status).toBe(400);
    expect((await ko.json()).fieldErrors).toHaveProperty("url");
  });

  it("retire puis restaure (200) ; refuse de restaurer un retrait ayant droit (409)", async () => {
    const p = { params: Promise.resolve({ id: "pub" }) };
    expect((await PATCH(req("/x", "PATCH", { action: "RETIRER" }), p)).status).toBe(200);
    expect(catalogue.lignes.get("pub")?.statut).toBe("RETRAIT_ADMIN");
    expect((await PATCH(req("/x", "PATCH", { action: "RESTAURER" }), p)).status).toBe(200);
    expect(catalogue.lignes.get("pub")?.statut).toBe("VALIDE");

    expect((await PATCH(req("/x", "PATCH", { action: "RESTAURER" }), { params: Promise.resolve({ id: "ad" }) })).status).toBe(409);
    expect((await PATCH(req("/x", "PATCH", { action: "AUTRE" }), p)).status).toBe(400);
  });

  it("supprime définitivement après confirmation du titre (DELETE)", async () => {
    const p = { params: Promise.resolve({ id: "pub" }) };
    const ko = await DELETE(req("/x", "DELETE", { confirmationTitre: "mauvais" }), p);
    expect(ko.status).toBe(400);
    expect((await ko.json()).fieldErrors).toHaveProperty("confirmationTitre");
    expect(catalogue.lignes.has("pub")).toBe(true);

    const ok = await DELETE(req("/x", "DELETE", { confirmationTitre: "Scène du pont" }), p);
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({ doublagesSupprimes: 0, fichiersNonSupprimes: 0 });
    expect(catalogue.lignes.has("pub")).toBe(false);
    expect(supprimerFichier).toHaveBeenCalledWith("imports/output/pub.mp4");

    expect((await DELETE(req("/x", "DELETE", { confirmationTitre: "x" }), p)).status).toBe(404);
  });

  it("refuse la suppression à un modérateur (403)", async () => {
    exigerRole.mockRejectedValue(new RoleInsuffisantError("ADMIN"));
    expect((await DELETE(req("/x", "DELETE", { confirmationTitre: "Scène du pont" }), { params: Promise.resolve({ id: "pub" }) })).status).toBe(403);
    expect(catalogue.lignes.has("pub")).toBe(true);
  });
});
