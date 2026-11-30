import { describe, expect, it, vi } from "vitest";

// ST 13.5 — statut initial d'un import selon le rôle (relu en base).
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/stores/moderationStores", () => ({ prismaDecisionModerationStore: () => ({}) }));

import { createExtraitLibraryWriter, statutInitialImport } from "../importLibraryWriter";

const input = {
  titre: "Ma scène",
  origine: "FR" as const,
  type: "FILM" as const,
  urlSource: "/api/media/play/imports/output/x.mp4",
  dureeSecondes: 42,
  importeParId: "u-1",
  certificationDroitsLe: new Date("2026-11-30T10:00:00Z"),
  certificationDroitsVersion: "2026-09",
};

function writer(compte: { role: "UTILISATEUR" | "MODERATEUR" | "ADMIN"; statut: "ACTIF" | "SUSPENDU" } | null) {
  const deps = {
    extrait: { create: vi.fn().mockResolvedValue({ id: "e-1" }) },
    utilisateur: { findUnique: vi.fn().mockResolvedValue(compte) },
    journal: { create: vi.fn().mockResolvedValue({}) },
  };
  return { deps, w: createExtraitLibraryWriter(deps) };
}

describe("statutInitialImport (ST 13.5)", () => {
  it.each([
    [{ role: "ADMIN", statut: "ACTIF" }, "VALIDE"],
    [{ role: "ADMIN", statut: "SUSPENDU" }, "EN_ATTENTE"],
    [{ role: "MODERATEUR", statut: "ACTIF" }, "EN_ATTENTE"],
    [{ role: "UTILISATEUR", statut: "ACTIF" }, "EN_ATTENTE"],
    [null, "EN_ATTENTE"],
  ] as const)("%j → %s", (compte, attendu) => {
    expect(statutInitialImport(compte)).toBe(attendu);
  });
});

describe("createExtraitLibraryWriter (ST 13.5)", () => {
  it("publie directement l'import d'un admin et journalise PUBLICATION_ADMIN", async () => {
    const { deps, w } = writer({ role: "ADMIN", statut: "ACTIF" });
    await expect(w.create(input)).resolves.toEqual({ id: "e-1" });
    expect(deps.utilisateur.findUnique).toHaveBeenCalledWith({ where: { id: "u-1" }, select: { role: true, statut: true } });
    expect(deps.extrait.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ statut: "VALIDE", source: "UPLOAD", importeParId: "u-1" }) })
    );
    expect(deps.journal.create).toHaveBeenCalledWith(
      expect.objectContaining({ action: "PUBLICATION_ADMIN", moderateurId: "u-1", contenuId: "e-1" })
    );
  });

  it("laisse l'import d'un membre en attente, sans journal", async () => {
    const { deps, w } = writer({ role: "UTILISATEUR", statut: "ACTIF" });
    await w.create(input);
    expect(deps.extrait.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ statut: "EN_ATTENTE" }) })
    );
    expect(deps.journal.create).not.toHaveBeenCalled();
  });
});
