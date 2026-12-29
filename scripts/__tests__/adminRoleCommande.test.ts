// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type { CompteRole } from "@/lib/adminRole";
import { executer, lireArguments } from "../adminRoleCommande";

function monde(compte: Partial<CompteRole> | null = {}) {
  const enBase: CompteRole | null = compte && {
    id: "u1",
    email: "ana@example.test",
    role: "UTILISATEUR",
    statut: "ACTIF",
    ...compte,
  };
  const deps = {
    utilisateurs: {
      trouverParEmail: vi.fn(async (email: string) =>
        enBase && email === enBase.email ? { ...enBase } : null
      ),
      changerRole: vi.fn(async (_id: string, role: CompteRole["role"]) => {
        enBase!.role = role;
      }),
    },
    journal: { create: vi.fn(async () => ({})) },
  };
  const sortie = { info: vi.fn(), erreur: vi.fn() };
  return { deps, sortie, enBase };
}

const demande = { ok: true, email: "ana@example.test", role: "MODERATEUR" } as const;

describe("lireArguments", () => {
  it.each([
    [["ana@example.test", "MODERATEUR"]],
    [["MODERATEUR", "ana@example.test"]],
    [["ana@example.test", "moderateur"]],
  ])("accepte %j", (args) => {
    expect(lireArguments(args)).toEqual(demande);
  });

  it("refuse un rôle inconnu en le nommant", () => {
    const lu = lireArguments(["ana@example.test", "CHEF"]);
    expect(lu).toMatchObject({ ok: false });
    expect(!lu.ok && lu.message).toContain("Rôle invalide : « CHEF »");
  });

  it.each([
    [[]],
    [["ana@example.test"]],
    [["MODERATEUR"]],
    [["ana", "MODERATEUR"]],
    [["ana@example.test", "MODERATEUR", "x"]],
  ])("refuse %j avec l'usage", (args) => {
    const lu = lireArguments(args);
    expect(lu).toMatchObject({ ok: false });
    expect(!lu.ok && lu.message).toContain("npm run user:role");
  });
});

describe("executer", () => {
  it("nomme le modérateur et journalise", async () => {
    const { deps, sortie, enBase } = monde();
    expect(await executer(demande, deps, sortie)).toBe(0);
    expect(enBase!.role).toBe("MODERATEUR");
    expect(deps.journal.create).toHaveBeenCalledTimes(1);
    expect(sortie.info).toHaveBeenCalledWith(expect.stringContaining("Membre → Modérateur"));
  });

  it("est relançable : la 2e exécution n'écrit rien", async () => {
    const { deps, sortie } = monde();
    await executer(demande, deps, sortie);
    expect(await executer(demande, deps, sortie)).toBe(0);
    expect(deps.utilisateurs.changerRole).toHaveBeenCalledTimes(1);
    expect(deps.journal.create).toHaveBeenCalledTimes(1);
    expect(sortie.info).toHaveBeenLastCalledWith(expect.stringContaining("rien à faire"));
  });

  it("retrouve le compte malgré la casse et les espaces de l'e-mail", async () => {
    const { deps, sortie } = monde();
    expect(await executer({ ...demande, email: " Ana@Example.test " }, deps, sortie)).toBe(0);
  });

  it("signale un compte absent sans rien écrire", async () => {
    const { deps, sortie } = monde(null);
    expect(await executer(demande, deps, sortie)).toBe(1);
    expect(sortie.erreur).toHaveBeenCalledWith(
      expect.stringContaining("Aucun compte ne correspond à « ana@example.test »")
    );
    expect(deps.utilisateurs.changerRole).not.toHaveBeenCalled();
    expect(deps.journal.create).not.toHaveBeenCalled();
  });

  it("refuse un compte suspendu", async () => {
    const { deps, sortie } = monde({ statut: "SUSPENDU" });
    expect(await executer(demande, deps, sortie)).toBe(1);
    expect(deps.utilisateurs.changerRole).not.toHaveBeenCalled();
  });

  it("laisse remonter une panne de base", async () => {
    const { deps, sortie } = monde();
    deps.utilisateurs.trouverParEmail.mockRejectedValue(new Error("base injoignable"));
    await expect(executer(demande, deps, sortie)).rejects.toThrow("base injoignable");
  });
});
