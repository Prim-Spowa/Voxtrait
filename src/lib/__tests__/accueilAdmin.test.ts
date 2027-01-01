// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const prisma = vi.hoisted(() => ({
  signalement: { count: vi.fn() },
  demandeRetrait: { count: vi.fn() },
  extrait: { count: vi.fn() },
  utilisateur: { count: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma }));

import { ADMIN_PATH, chargerAccueilAdmin } from "@/lib/accueilAdmin";

beforeEach(() => {
  prisma.signalement.count.mockResolvedValue(3);
  prisma.demandeRetrait.count.mockResolvedValue(0);
  prisma.extrait.count.mockResolvedValue(2);
  prisma.utilisateur.count.mockReset().mockResolvedValue(4);
});

describe("chargerAccueilAdmin", () => {
  it("compte les files en attente et, pour un ADMIN, les comptes suspendus", async () => {
    expect(ADMIN_PATH).toBe("/admin");
    expect(await chargerAccueilAdmin("ADMIN")).toEqual({
      signalementsEnAttente: 3,
      demandesRetraitEnAttente: 0,
      importsEnAttente: 2,
      comptesSuspendus: 4,
    });
    for (const table of [prisma.signalement, prisma.demandeRetrait, prisma.extrait]) {
      expect(table.count).toHaveBeenCalledWith({ where: { statut: "EN_ATTENTE" } });
    }
    expect(prisma.utilisateur.count).toHaveBeenCalledWith({ where: { statut: "SUSPENDU" } });
  });

  it("un modérateur n'obtient pas le compteur des comptes (null, non lu)", async () => {
    expect((await chargerAccueilAdmin("MODERATEUR")).comptesSuspendus).toBeNull();
    expect(prisma.utilisateur.count).not.toHaveBeenCalled();
  });
});
