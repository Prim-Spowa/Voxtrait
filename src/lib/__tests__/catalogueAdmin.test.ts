import { describe, expect, it, vi } from "vitest";
import {
  AjoutEmbedInvalideError,
  ajouterExtraitEmbed,
  ConfirmationInvalideError,
  refDepuisUrlMedia,
  supprimerExtraitDefinitivement,
  ExtraitIntrouvableError,
  listerExtraitsAdmin,
  listerImportsEnAttente,
  MotifRefusInvalideError,
  publierImport,
  refuserImport,
  restaurerExtraitAdmin,
  retirerExtraitAdmin,
  TransitionInterditeError,
} from "../catalogueAdmin";
import { CATALOGUE_ADMIN_LIMITE, validerMotifRefus } from "../catalogueAdminClient";
import { creerCatalogueEnMemoire, extrait } from "./fakes/catalogueStore";

function deps(initial = [extrait({ id: "e1" })]) {
  const { store, lignes } = creerCatalogueEnMemoire(initial);
  const journal = { create: vi.fn().mockResolvedValue({}) };
  return { deps: { extraits: store, journal }, lignes, journal };
}

describe("ST 13.2 — validation des imports", () => {
  it("liste la file du plus ancien au plus récent, avec importeur et certification", async () => {
    const { deps: d } = deps([
      extrait({ id: "recent", dateCreation: new Date("2026-11-20T00:00:00Z") }),
      extrait({ id: "ancien", dateCreation: new Date("2026-11-02T00:00:00Z") }),
      extrait({ id: "publie", statut: "VALIDE" }),
    ]);
    const file = await listerImportsEnAttente(d.extraits);
    expect(file.map((i) => i.id)).toEqual(["ancien", "recent"]);
    expect(file[0]).toMatchObject({
      importeur: { prenom: "Léa", nom: "Martin", email: "lea@exemple.fr" },
      certificationDroitsLe: "2026-11-01T09:59:00.000Z",
      dureeSecondes: 42,
    });
  });

  it("publie un import et journalise PUBLICATION_IMPORT", async () => {
    const { deps: d, lignes, journal } = deps();
    await publierImport(d, { extraitId: "e1", moderateurId: "modo" });
    expect(lignes.get("e1")?.statut).toBe("VALIDE");
    expect(journal.create).toHaveBeenCalledWith({
      action: "PUBLICATION_IMPORT",
      moderateurId: "modo",
      contenuType: "EXTRAIT",
      contenuId: "e1",
    });
  });

  it("refuse un import avec motif (trimé), stocké et journalisé", async () => {
    const { deps: d, lignes, journal } = deps();
    await refuserImport(d, { extraitId: "e1", moderateurId: "modo", motif: "  Son inaudible " });
    expect(lignes.get("e1")).toMatchObject({ statut: "REJETE", motifRefus: "Son inaudible" });
    expect(journal.create).toHaveBeenCalledWith(
      expect.objectContaining({ action: "REFUS_IMPORT", commentaire: "Son inaudible" })
    );
  });

  it.each([
    ["", "Le motif est obligatoire."],
    ["   ", "Le motif est obligatoire."],
    [undefined, "Le motif est obligatoire."],
    ["x".repeat(501), "Le motif ne doit pas dépasser 500 caractères."],
  ])("bloque un refus au motif invalide (%j)", async (motif, message) => {
    const { deps: d, lignes, journal } = deps();
    await expect(
      refuserImport(d, { extraitId: "e1", moderateurId: "modo", motif })
    ).rejects.toThrow(new MotifRefusInvalideError(message));
    expect(lignes.get("e1")?.statut).toBe("EN_ATTENTE");
    expect(journal.create).not.toHaveBeenCalled();
  });

  it("accepte un motif de 500 caractères exactement", () => {
    expect(validerMotifRefus("x".repeat(500))).toBeNull();
  });

  it("refuse de traiter deux fois le même import (409)", async () => {
    const { deps: d, journal } = deps();
    await publierImport(d, { extraitId: "e1", moderateurId: "modo-a" });
    const err = await publierImport(d, { extraitId: "e1", moderateurId: "modo-b" }).catch((e) => e);
    expect(err).toBeInstanceOf(TransitionInterditeError);
    expect(err.message).toBe("Cet import a déjà été traité.");
    expect(err.statut).toBe("VALIDE");
    expect(journal.create).toHaveBeenCalledTimes(1);
  });

  it("signale un extrait introuvable (404)", async () => {
    const { deps: d } = deps();
    await expect(
      publierImport(d, { extraitId: "absent", moderateurId: "modo" })
    ).rejects.toBeInstanceOf(ExtraitIntrouvableError);
  });
});

describe("ST 13.4 — catalogue : liste, retrait, restauration", () => {
  it("liste tous les statuts, filtre par statut et par titre (insensible à la casse)", async () => {
    const { deps: d } = deps([
      extrait({ id: "a", titre: "Scène du pont", statut: "VALIDE" }),
      extrait({ id: "b", titre: "Pont-Neuf", statut: "RETRAIT_ADMIN" }),
      extrait({ id: "c", titre: "Autre", statut: "REJETE" }),
    ]);
    expect((await listerExtraitsAdmin(d.extraits, {})).items).toHaveLength(3);
    expect((await listerExtraitsAdmin(d.extraits, { statut: "REJETE" })).items.map((e) => e.id)).toEqual(["c"]);
    expect((await listerExtraitsAdmin(d.extraits, { q: "PONT" })).items.map((e) => e.id).sort()).toEqual(["a", "b"]);
  });

  it("signale une liste tronquée au-delà de la limite", async () => {
    const nombreux = Array.from({ length: CATALOGUE_ADMIN_LIMITE + 1 }, (_, i) =>
      extrait({ id: `e${i}`, statut: "VALIDE" })
    );
    const res = await listerExtraitsAdmin(creerCatalogueEnMemoire(nombreux).store, {});
    expect(res.items).toHaveLength(CATALOGUE_ADMIN_LIMITE);
    expect(res.tronque).toBe(true);
  });

  it("retire puis restaure un extrait publié, en journalisant chaque action", async () => {
    const { deps: d, lignes, journal } = deps([extrait({ id: "e1", statut: "VALIDE" })]);
    await retirerExtraitAdmin(d, { extraitId: "e1", adminId: "admin" });
    expect(lignes.get("e1")?.statut).toBe("RETRAIT_ADMIN");
    await restaurerExtraitAdmin(d, { extraitId: "e1", adminId: "admin" });
    expect(lignes.get("e1")?.statut).toBe("VALIDE");
    expect(journal.create.mock.calls.map((c) => c[0].action)).toEqual([
      "RETRAIT_ADMIN",
      "RESTAURATION_ADMIN",
    ]);
  });

  it("ne restaure pas un retrait sur demande d'ayant droit", async () => {
    const { deps: d, lignes } = deps([extrait({ id: "e1", statut: "RETRAIT_AYANT_DROIT" })]);
    await expect(
      restaurerExtraitAdmin(d, { extraitId: "e1", adminId: "admin" })
    ).rejects.toBeInstanceOf(TransitionInterditeError);
    expect(lignes.get("e1")?.statut).toBe("RETRAIT_AYANT_DROIT");
  });

  it("ne retire pas un extrait déjà refusé", async () => {
    const { deps: d } = deps([extrait({ id: "e1", statut: "REJETE" })]);
    await expect(
      retirerExtraitAdmin(d, { extraitId: "e1", adminId: "admin" })
    ).rejects.toBeInstanceOf(TransitionInterditeError);
  });
});

describe("ST 13.4 — ajout d'un lien YouTube / Vimeo", () => {
  it("publie directement un extrait EMBED avec l'URL reconstruite et journalise", async () => {
    const { deps: d, lignes, journal } = deps([]);
    const { id } = await ajouterExtraitEmbed(d, {
      titre: "  Scène du pont ",
      origine: "JP",
      type: "DESSIN_ANIME",
      url: "https://youtu.be/abc123XYZ_0?si=x",
      adminId: "admin",
    });
    expect(lignes.get(id)).toMatchObject({
      titre: "Scène du pont",
      source: "EMBED",
      statut: "VALIDE",
      urlSource: "https://www.youtube.com/embed/abc123XYZ_0",
    });
    expect(journal.create).toHaveBeenCalledWith(
      expect.objectContaining({ action: "PUBLICATION_ADMIN", contenuId: id, commentaire: "Lien YouTube" })
    );
  });

  it("renvoie une erreur par champ invalide sans rien créer", async () => {
    const { deps: d, lignes, journal } = deps([]);
    const err = await ajouterExtraitEmbed(d, {
      titre: "",
      origine: "XX",
      type: undefined,
      url: "https://www.youtube.com.evil.io/watch?v=abc123XYZ_0",
      adminId: "admin",
    }).catch((e) => e);
    expect(err).toBeInstanceOf(AjoutEmbedInvalideError);
    expect(Object.keys(err.fieldErrors).sort()).toEqual(["origine", "titre", "type", "url"]);
    expect(lignes.size).toBe(0);
    expect(journal.create).not.toHaveBeenCalled();
  });
});

describe("ST 13.6 — suppression définitive", () => {
  const fichierDoublage = "/api/media/download/doublages/output/d1.mp4?exp=1&sig=abc";

  function suppression(initial = [extrait({ id: "e1", titre: "Scène du pont", source: "UPLOAD" })]) {
    const { store, lignes, doublages } = creerCatalogueEnMemoire(initial, { e1: [fichierDoublage] });
    const journal = { create: vi.fn().mockResolvedValue({}) };
    const fichiers = { delete: vi.fn().mockResolvedValue(undefined) };
    const signalerEchec = vi.fn();
    return { deps: { extraits: store, journal, fichiers, signalerEchec }, lignes, doublages, journal, fichiers, signalerEchec };
  }

  it.each([
    ["https://site/api/media/play/imports/output/a.mp4", null],
    ["/api/media/play/imports/output/a.mp4", "imports/output/a.mp4"],
    ["/api/media/download/doublages/output/d.mp4?exp=1&sig=x", "doublages/output/d.mp4"],
    ["/api/media/play/../../etc/passwd", null],
    ["/api/media/play/imports/%2e%2e/x", null],
    ["https://www.youtube.com/embed/abc123XYZ_0", null],
    ["/api/media/play/", null],
    ["", null],
  ])("refDepuisUrlMedia(%j) → %j", (url, attendu) => {
    expect(refDepuisUrlMedia(url)).toBe(attendu);
  });

  it("refuse une confirmation qui ne reprend pas exactement le titre, sans rien supprimer", async () => {
    const { deps: d, lignes, fichiers } = suppression();
    for (const confirmation of ["", "scène du pont", "Scène", undefined]) {
      await expect(
        supprimerExtraitDefinitivement(d, { extraitId: "e1", adminId: "admin", confirmationTitre: confirmation })
      ).rejects.toBeInstanceOf(ConfirmationInvalideError);
    }
    expect(lignes.has("e1")).toBe(true);
    expect(fichiers.delete).not.toHaveBeenCalled();
  });

  it("supprime en base, journalise puis nettoie la vidéo et les fichiers de doublage", async () => {
    const { deps: d, lignes, doublages, journal, fichiers } = suppression();
    const res = await supprimerExtraitDefinitivement(d, {
      extraitId: "e1",
      adminId: "admin",
      confirmationTitre: "  Scène du pont ",
    });

    expect(lignes.has("e1")).toBe(false);
    expect(doublages.has("e1")).toBe(false);
    expect(journal.create).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "SUPPRESSION_DEFINITIVE",
        contenuId: "e1",
        commentaire: "« Scène du pont » (e1) — 1 doublage(s) supprimé(s)",
      })
    );
    expect(fichiers.delete.mock.calls.map((c) => c[0]).sort()).toEqual([
      "doublages/output/d1.mp4",
      "imports/output/e1.mp4",
    ]);
    expect(res).toEqual({ doublagesSupprimes: 1, fichiersNonSupprimes: 0 });
  });

  it("ne tente pas de supprimer de fichier pour un extrait EMBED", async () => {
    const { deps: d, fichiers } = suppression([
      extrait({ id: "e1", titre: "Lien", source: "EMBED", urlSource: "https://www.youtube.com/embed/abc123XYZ_0" }),
    ]);
    await supprimerExtraitDefinitivement(d, { extraitId: "e1", adminId: "admin", confirmationTitre: "Lien" });
    expect(fichiers.delete.mock.calls.map((c) => c[0])).toEqual(["doublages/output/d1.mp4"]);
  });

  it("ne bloque pas si le nettoyage des fichiers échoue : l'échec est signalé et compté", async () => {
    const { deps: d, lignes, fichiers, signalerEchec } = suppression();
    fichiers.delete.mockRejectedValue(new Error("stockage indisponible"));
    const res = await supprimerExtraitDefinitivement(d, {
      extraitId: "e1",
      adminId: "admin",
      confirmationTitre: "Scène du pont",
    });
    expect(lignes.has("e1")).toBe(false);
    expect(res.fichiersNonSupprimes).toBe(2);
    expect(signalerEchec).toHaveBeenCalledTimes(2);
  });

  it("signale un extrait introuvable", async () => {
    const { deps: d } = suppression();
    await expect(
      supprimerExtraitDefinitivement(d, { extraitId: "absent", adminId: "admin", confirmationTitre: "x" })
    ).rejects.toBeInstanceOf(ExtraitIntrouvableError);
  });
});
