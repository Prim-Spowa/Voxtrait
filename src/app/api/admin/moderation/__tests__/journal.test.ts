// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createInMemoryDecisionModerationStore } from "@/lib/__tests__/fakes/moderation.fake";
import { RoleInsuffisantError } from "@/lib/authz";

const { exigerModerateur } = vi.hoisted(() => ({ exigerModerateur: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: () => ({ get: () => undefined }) }));
vi.mock("@/lib/moderationAuth", () => {
  class NonAuthentifieError extends Error {}
  return { exigerModerateur, NonAuthentifieError };
});
const etat = vi.hoisted(() => ({ decisions: null as unknown }));
vi.mock("@/lib/stores/moderationStores", () => ({
  getModerationStores: () => ({ decisions: etat.decisions }),
}));
vi.mock("@/lib/stores/journalStore", () => ({
  prismaLecteurJournal: () => ({
    comptes: async () => [
      { id: "admin", prenom: "Ada", nom: "Lovelace", email: "ada@example.test" },
    ],
    extraits: async () => [],
    sauvegardes: async () => [],
    partages: async () => [],
  }),
}));

import { NonAuthentifieError } from "@/lib/moderationAuth";
import { GET } from "../journal/route";

const get = () => GET(new NextRequest("http://localhost/api/admin/moderation/journal"));

beforeEach(async () => {
  const decisions = createInMemoryDecisionModerationStore();
  await decisions.create({
    action: "REACTIVATION_COMPTE",
    moderateurId: "admin",
    compteCibleId: "parti",
    commentaire: "Erreur",
  });
  etat.decisions = decisions;
  exigerModerateur.mockReset().mockResolvedValue({ utilisateurId: "mod", role: "MODERATEUR" });
});

describe("GET /api/admin/moderation/journal", () => {
  it("renvoie acteur et cible en clair, sans e-mail", async () => {
    const res = await get();
    expect(res.status).toBe(200);
    const texte = await res.text();
    expect(texte).not.toContain("@");
    expect(JSON.parse(texte).items[0]).toMatchObject({
      action: "REACTIVATION_COMPTE",
      acteur: "Ada Lovelace",
      cible: { type: "COMPTE", libelle: "Compte supprimé" },
      commentaire: "Erreur",
    });
  });

  it.each([
    [() => new NonAuthentifieError(), 401],
    [() => new RoleInsuffisantError("MODERATEUR"), 403],
  ])("refuse l'accès", async (erreur, statut) => {
    exigerModerateur.mockRejectedValue(erreur());
    expect((await get()).status).toBe(statut);
  });
});
