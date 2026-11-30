import { describe, expect, it, vi } from "vitest";
import { chargerMonEspace, type CompteMonEspace, type MonEspaceStore } from "../monEspace";

// ST 13.3 — données de Mon espace (US 13.5 → 13.7).

const d = (iso: string) => new Date(iso);

function store(compte: Partial<CompteMonEspace> | null, extra: Partial<MonEspaceStore> = {}) {
  const s: MonEspaceStore = {
    compte: vi.fn().mockResolvedValue(
      compte === null
        ? null
        : {
            prenom: "Ali",
            nom: "Guicheri",
            email: "ali@exemple.fr",
            role: "UTILISATEUR",
            statut: "ACTIF",
            dateCreation: d("2026-09-01T08:00:00Z"),
            ...compte,
          }
    ),
    imports: vi.fn().mockResolvedValue([]),
    derniersDoublages: vi.fn().mockResolvedValue([]),
    derniersFavoris: vi.fn().mockResolvedValue([]),
    extraits: vi.fn().mockResolvedValue([]),
    compterImportsEnAttente: vi.fn().mockResolvedValue(3),
    ...extra,
  };
  return s;
}

describe("chargerMonEspace (ST 13.3)", () => {
  it("renvoie null pour un compte absent ou suspendu", async () => {
    expect(await chargerMonEspace(store(null), "u")).toBeNull();
    expect(await chargerMonEspace(store({ statut: "SUSPENDU" }), "u")).toBeNull();
  });

  it("expose le profil et les imports avec le motif des seuls refus", async () => {
    const s = store({}, {
      imports: vi.fn().mockResolvedValue([
        { id: "i3", titre: "Refusé", statut: "REJETE", motifRefus: "Son inaudible", createdAt: d("2026-11-03T00:00:00Z") },
        { id: "i2", titre: "Attente", statut: "EN_ATTENTE", motifRefus: null, createdAt: d("2026-11-02T00:00:00Z") },
        { id: "i1", titre: "Publié", statut: "VALIDE", motifRefus: "ancien motif", createdAt: d("2026-11-01T00:00:00Z") },
      ]),
    });
    const res = await chargerMonEspace(s, "u-ali");

    expect(res?.profil).toEqual({
      prenom: "Ali",
      nom: "Guicheri",
      email: "ali@exemple.fr",
      role: "UTILISATEUR",
      dateInscription: "2026-09-01T08:00:00.000Z",
    });
    expect(s.imports).toHaveBeenCalledWith("u-ali");
    expect(res?.imports.map((i) => [i.id, i.motifRefus])).toEqual([
      ["i3", "Son inaudible"],
      ["i2", null],
      ["i1", null],
    ]);
  });

  it("limite les aperçus à 3 et indique si l'extrait est encore public", async () => {
    const s = store({}, {
      derniersDoublages: vi.fn().mockResolvedValue([
        { id: "d1", extraitId: "e1", dateCreation: d("2026-11-10T00:00:00Z") },
        { id: "d2", extraitId: "supprime", dateCreation: d("2026-11-09T00:00:00Z") },
      ]),
      derniersFavoris: vi.fn().mockResolvedValue([{ extraitId: "e2", dateAjout: d("2026-11-08T00:00:00Z") }]),
      extraits: vi.fn().mockResolvedValue([
        { id: "e1", titre: "Scène du pont", statut: "VALIDE" },
        { id: "e2", titre: "Retiré", statut: "RETRAIT_ADMIN" },
      ]),
    });
    const res = await chargerMonEspace(s, "u");

    expect(s.derniersDoublages).toHaveBeenCalledWith("u", 3);
    expect(s.derniersFavoris).toHaveBeenCalledWith("u", 3);
    expect(res?.derniersDoublages).toEqual([
      expect.objectContaining({ id: "d1", extraitTitre: "Scène du pont", extraitPublic: true }),
      expect.objectContaining({ id: "d2", extraitTitre: null, extraitPublic: false }),
    ]);
    expect(res?.derniersFavoris).toEqual([
      expect.objectContaining({ extraitId: "e2", titre: "Retiré", extraitPublic: false }),
    ]);
  });

  it.each([
    ["UTILISATEUR", null],
    ["MODERATEUR", { importsEnAttente: 3, peutGererExtraits: false }],
    ["ADMIN", { importsEnAttente: 3, peutGererExtraits: true }],
  ] as const)("bloc Administration pour le rôle %s", async (role, attendu) => {
    const s = store({ role });
    const res = await chargerMonEspace(s, "u");
    expect(res?.administration).toEqual(attendu);
    if (role === "UTILISATEUR") expect(s.compterImportsEnAttente).not.toHaveBeenCalled();
  });
});
