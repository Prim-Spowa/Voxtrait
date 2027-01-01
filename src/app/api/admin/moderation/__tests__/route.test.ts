// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createInMemoryDecisionModerationStore } from "@/lib/__tests__/fakes/moderation.fake";
import { createInMemorySignalementStore } from "@/lib/__tests__/fakes/signalement.fake";
import {
  CompteAdminProtegeError,
  type ContenuModereResolver,
  type ContenuModerationGateway,
  type DecisionModerationStore,
} from "@/lib/moderation";
import type { ContenuModereView } from "@/lib/moderationClient";
import { RoleInsuffisantError } from "@/lib/authz";

// I2 — `POST /api/admin/moderation` : « Suspendre le compte » vise l'auteur du
// CONTENU. Le serveur déduit la cible ; une valeur venue du navigateur est ignorée.

const { exigerModerateur } = vi.hoisted(() => ({ exigerModerateur: vi.fn() }));

vi.mock("next/headers", () => ({ cookies: () => ({ get: () => undefined }) }));
vi.mock("@/lib/moderationAuth", () => {
  class NonAuthentifieError extends Error {}
  return { exigerModerateur, NonAuthentifieError };
});

const etat = vi.hoisted(() => ({
  stores: null as unknown,
  gateway: null as unknown,
}));
vi.mock("@/lib/stores/moderationStores", () => ({
  getModerationStores: () => etat.stores,
  getContenuModerationGateway: () => etat.gateway,
}));

import { GET, POST } from "../route";

const comptes = new Map<string, "ACTIF" | "SUSPENDU">();
const contenus = new Map<string, ContenuModereView>();
let signalements = createInMemorySignalementStore();

const resolveur: ContenuModereResolver = {
  resoudre: async (_type, id) => contenus.get(id) ?? null,
};
const gateway: ContenuModerationGateway = {
  retirerExtrait: async () => true,
  retirerDoublage: async () => true,
  suspendreCompte: async (id) => {
    if (!comptes.has(id)) return false;
    comptes.set(id, "SUSPENDU");
    return true;
  },
};

const post = (body: unknown) =>
  POST(
    new NextRequest("http://localhost/api/admin/moderation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
  );

beforeEach(() => {
  comptes.clear();
  comptes.set("A", "ACTIF");
  comptes.set("B", "ACTIF");
  contenus.clear();
  contenus.set("job-de-A", {
    titre: "Doublage d'Alice",
    statut: "VALIDE",
    auteur: { id: "A", nom: "Alice A", suspendu: false },
    apercu: { source: "UPLOAD", url: "/api/doublages/partages/job-de-A/fichier" },
  });
  contenus.set("sans-auteur", { titre: "Orphelin", statut: "VALIDE", auteur: null, apercu: null });
  signalements = createInMemorySignalementStore();
  etat.stores = {
    signalements,
    decisions: createInMemoryDecisionModerationStore(),
    contenus: resolveur,
  };
  etat.gateway = gateway;
  exigerModerateur.mockResolvedValue({ utilisateurId: "mod", role: "ADMIN" });
});

describe("POST /api/admin/moderation — SUSPENDRE_COMPTE (I2)", () => {
  it("A partage, B signale, l'admin suspend : A est suspendu, B reste actif", async () => {
    const s = await signalements.create({
      contenuType: "DOUBLAGE",
      contenuId: "job-de-A",
      motif: "Propos déplacés",
      auteurId: "B",
    });
    const res = await post({ action: "SUSPENDRE_COMPTE", signalementId: s.id });

    expect(res.status).toBe(200);
    expect(comptes.get("A")).toBe("SUSPENDU");
    expect(comptes.get("B")).toBe("ACTIF");
    expect((await res.json()).decision).toMatchObject({ compteCibleId: "A", action: "SUSPENSION_COMPTE" });
  });

  it("signalement anonyme : A est suspendu, personne d'autre", async () => {
    const s = await signalements.create({
      contenuType: "DOUBLAGE",
      contenuId: "job-de-A",
      motif: "Anonyme",
      auteurId: null,
    });
    expect((await post({ action: "SUSPENDRE_COMPTE", signalementId: s.id })).status).toBe(200);
    expect(comptes.get("A")).toBe("SUSPENDU");
    expect(comptes.get("B")).toBe("ACTIF");
  });

  it("une valeur `compteCibleId` venue du navigateur est ignorée", async () => {
    const s = await signalements.create({
      contenuType: "DOUBLAGE",
      contenuId: "job-de-A",
      motif: "Triche",
      auteurId: "B",
    });
    const res = await post({ action: "SUSPENDRE_COMPTE", signalementId: s.id, compteCibleId: "B" });
    expect(res.status).toBe(200);
    expect(comptes.get("B")).toBe("ACTIF");
    expect(comptes.get("A")).toBe("SUSPENDU");
  });

  it("sans signalementId : 400, personne n'est suspendu", async () => {
    const res = await post({ action: "SUSPENDRE_COMPTE", compteCibleId: "B" });
    expect(res.status).toBe(400);
    expect(comptes.get("B")).toBe("ACTIF");
  });

  it("contenu sans auteur connu : 409 AUTEUR_INCONNU, personne n'est suspendu", async () => {
    const s = await signalements.create({
      contenuType: "EXTRAIT",
      contenuId: "sans-auteur",
      motif: "?",
      auteurId: "B",
    });
    const res = await post({ action: "SUSPENDRE_COMPTE", signalementId: s.id });
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ code: "AUTEUR_INCONNU" });
    expect([...comptes.values()]).toEqual(["ACTIF", "ACTIF"]);
    expect((await signalements.get(s.id))?.statut).toBe("EN_ATTENTE");
  });

  it("contenu supprimé : 409 AUTEUR_INCONNU", async () => {
    const s = await signalements.create({ contenuType: "EXTRAIT", contenuId: "disparu", motif: "?", auteurId: "B" });
    const res = await post({ action: "SUSPENDRE_COMPTE", signalementId: s.id });
    expect(res.status).toBe(409);
    expect(comptes.get("B")).toBe("ACTIF");
  });

  it("signalement inconnu : 404", async () => {
    expect((await post({ action: "SUSPENDRE_COMPTE", signalementId: "fantome" })).status).toBe(404);
  });

  it("droits : sans session 401, rôle insuffisant 403, rien n'est suspendu", async () => {
    const s = await signalements.create({ contenuType: "DOUBLAGE", contenuId: "job-de-A", motif: "m", auteurId: "B" });
    exigerModerateur.mockRejectedValue(new RoleInsuffisantError("MODERATEUR"));
    expect((await post({ action: "SUSPENDRE_COMPTE", signalementId: s.id })).status).toBe(403);
    expect(comptes.get("A")).toBe("ACTIF");
  });
});

describe("GET /api/admin/moderation — contenu signalé (M2)", () => {
  it("joint le contenu (aperçu, auteur) à chaque signalement ; null si supprimé", async () => {
    await signalements.create({ contenuType: "DOUBLAGE", contenuId: "job-de-A", motif: "m1", auteurId: "B" });
    await signalements.create({ contenuType: "EXTRAIT", contenuId: "disparu", motif: "m2", auteurId: null });

    const res = await GET(new NextRequest("http://localhost/api/admin/moderation"));
    expect(res.status).toBe(200);
    const { items } = await res.json();
    const vivant = items.find((i: { motif: string }) => i.motif === "m1");
    expect(vivant).toMatchObject({
      auteurId: "B",
      contenu: { titre: "Doublage d'Alice", auteur: { id: "A" }, apercu: { url: "/api/doublages/partages/job-de-A/fichier" } },
    });
    expect(items.find((i: { motif: string }) => i.motif === "m2").contenu).toBeNull();
  });

  it("droits : 403 pour un rôle insuffisant", async () => {
    exigerModerateur.mockRejectedValue(new RoleInsuffisantError("MODERATEUR"));
    expect((await GET(new NextRequest("http://localhost/api/admin/moderation"))).status).toBe(403);
  });
});

describe("POST /api/admin/moderation — comptes protégés", () => {
  async function verifierRefus(code: string) {
    const s = await signalements.create({
      contenuType: "DOUBLAGE",
      contenuId: "job-de-A",
      motif: "Propos déplacés",
      auteurId: "B",
    });
    const res = await post({ action: "SUSPENDRE_COMPTE", signalementId: s.id });
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ code });
    expect(comptes.get("A")).toBe("ACTIF");
    expect((await signalements.get(s.id))?.statut).toBe("EN_ATTENTE");
    const { decisions } = etat.stores as { decisions: DecisionModerationStore };
    expect((await decisions.page({ skip: 0, take: 10 })).total).toBe(0);
  }

  it("son propre compte : 409 AUTO_SUSPENSION, rien ne change", async () => {
    exigerModerateur.mockResolvedValue({ utilisateurId: "A", role: "MODERATEUR" });
    await verifierRefus("AUTO_SUSPENSION");
  });

  it("auteur ADMIN : 409 COMPTE_ADMIN, rien ne change", async () => {
    etat.gateway = {
      ...gateway,
      suspendreCompte: async () => {
        throw new CompteAdminProtegeError();
      },
    };
    await verifierRefus("COMPTE_ADMIN");
  });
});
