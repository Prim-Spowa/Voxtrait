import { describe, expect, it, vi } from "vitest";
import {
  changerRole,
  CompteIntrouvableError,
  CompteSuspenduError,
  type CompteRole,
} from "../adminRole";

// ST 13.1 — scénarios de l'US 13.1 (promotion / rétrogradation en ligne de commande).

function deps(compte: CompteRole | null) {
  return {
    utilisateurs: {
      trouverParEmail: vi.fn().mockResolvedValue(compte),
      changerRole: vi.fn().mockResolvedValue(undefined),
    },
    journal: { create: vi.fn().mockResolvedValue({}) },
  };
}

const ali: CompteRole = { id: "u-ali", email: "ali@exemple.fr", role: "UTILISATEUR", statut: "ACTIF" };

describe("changerRole (ST 13.1)", () => {
  it("promeut un compte existant, normalise l'e-mail et journalise", async () => {
    const d = deps(ali);
    const res = await changerRole(d, { email: "  Ali@Exemple.FR ", role: "ADMIN" });

    expect(d.utilisateurs.trouverParEmail).toHaveBeenCalledWith("ali@exemple.fr");
    expect(d.utilisateurs.changerRole).toHaveBeenCalledWith("u-ali", "ADMIN");
    expect(d.journal.create).toHaveBeenCalledWith({
      action: "CHANGEMENT_ROLE",
      moderateurId: null,
      compteCibleId: "u-ali",
      commentaire: "UTILISATEUR → ADMIN (ligne de commande)",
    });
    expect(res).toEqual({
      statut: "modifie",
      email: "ali@exemple.fr",
      ancienRole: "UTILISATEUR",
      nouveauRole: "ADMIN",
    });
  });

  it("refuse un e-mail inconnu sans rien modifier", async () => {
    const d = deps(null);
    await expect(changerRole(d, { email: "inconnu@x.fr", role: "ADMIN" })).rejects.toBeInstanceOf(
      CompteIntrouvableError
    );
    expect(d.utilisateurs.changerRole).not.toHaveBeenCalled();
    expect(d.journal.create).not.toHaveBeenCalled();
  });

  it("refuse un compte suspendu", async () => {
    const d = deps({ ...ali, statut: "SUSPENDU" });
    await expect(changerRole(d, { email: ali.email, role: "ADMIN" })).rejects.toBeInstanceOf(
      CompteSuspenduError
    );
    expect(d.utilisateurs.changerRole).not.toHaveBeenCalled();
  });

  it("ne fait rien (ni journal) si le rôle est déjà attribué", async () => {
    const d = deps({ ...ali, role: "ADMIN" });
    const res = await changerRole(d, { email: ali.email, role: "ADMIN" });
    expect(res.statut).toBe("inchange");
    expect(d.utilisateurs.changerRole).not.toHaveBeenCalled();
    expect(d.journal.create).not.toHaveBeenCalled();
  });

  it("rétrograde un administrateur en membre", async () => {
    const d = deps({ ...ali, role: "ADMIN" });
    const res = await changerRole(d, { email: ali.email, role: "UTILISATEUR" });
    expect(res).toMatchObject({ statut: "modifie", ancienRole: "ADMIN", nouveauRole: "UTILISATEUR" });
    expect(d.journal.create).toHaveBeenCalledWith(
      expect.objectContaining({ commentaire: "ADMIN → UTILISATEUR (ligne de commande)" })
    );
  });
});
