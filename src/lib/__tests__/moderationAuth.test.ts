// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

// ST 13.0 — `exigerRole` / `exigerModerateur` / `exigerAdmin`. Session et
// Prisma mockés : on vérifie la hiérarchie des rôles et la relecture du
// compte en base (rétrogradation / suspension effectives immédiatement).

const { readActiveSessionFromCookieStore, findFirst } = vi.hoisted(() => ({
  readActiveSessionFromCookieStore: vi.fn(),
  findFirst: vi.fn(),
}));

vi.mock("@/lib/session", () => ({ readActiveSessionFromCookieStore }));
vi.mock("@/lib/prisma", () => ({ prisma: { utilisateur: { findFirst } } }));

import { exigerAdmin, exigerModerateur, exigerRole, NonAuthentifieError } from "../moderationAuth";
import { RoleInsuffisantError } from "../authz";

const cookies = { get: () => undefined };

function compte(role: string, statut = "ACTIF") {
  return { id: "u-1", role, statut };
}

describe("exigerRole (ST 13.0)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    readActiveSessionFromCookieStore.mockResolvedValue({ sub: "u-1" });
  });

  it("lève NonAuthentifieError sans session valide", async () => {
    readActiveSessionFromCookieStore.mockResolvedValue(null);
    await expect(exigerRole(cookies, "MODERATEUR")).rejects.toBeInstanceOf(NonAuthentifieError);
    expect(findFirst).not.toHaveBeenCalled();
  });

  it("lève NonAuthentifieError pour un compte supprimé ou suspendu", async () => {
    findFirst.mockResolvedValueOnce(null);
    await expect(exigerRole(cookies, "MODERATEUR")).rejects.toBeInstanceOf(NonAuthentifieError);
    findFirst.mockResolvedValueOnce(compte("ADMIN", "SUSPENDU"));
    await expect(exigerRole(cookies, "MODERATEUR")).rejects.toBeInstanceOf(NonAuthentifieError);
  });

  it.each([
    ["UTILISATEUR", "MODERATEUR", false],
    ["MODERATEUR", "MODERATEUR", true],
    ["ADMIN", "MODERATEUR", true],
    ["MODERATEUR", "ADMIN", false],
    ["ADMIN", "ADMIN", true],
  ])("rôle %s pour un minimum %s → autorisé : %s", async (role, minimum, autorise) => {
    findFirst.mockResolvedValue(compte(role));
    const appel = exigerRole(cookies, minimum as "MODERATEUR" | "ADMIN");
    if (autorise) {
      await expect(appel).resolves.toEqual({ utilisateurId: "u-1", role });
    } else {
      await expect(appel).rejects.toBeInstanceOf(RoleInsuffisantError);
    }
  });

  it("relit le rôle en base à chaque appel (rétrogradation immédiate)", async () => {
    findFirst.mockResolvedValueOnce(compte("ADMIN")).mockResolvedValueOnce(compte("UTILISATEUR"));
    await expect(exigerAdmin(cookies)).resolves.toMatchObject({ role: "ADMIN" });
    await expect(exigerAdmin(cookies)).rejects.toBeInstanceOf(RoleInsuffisantError);
  });

  it("exigerModerateur reste compatible (ST 7.2)", async () => {
    findFirst.mockResolvedValue(compte("MODERATEUR"));
    await expect(exigerModerateur(cookies)).resolves.toMatchObject({ role: "MODERATEUR" });
  });
});
