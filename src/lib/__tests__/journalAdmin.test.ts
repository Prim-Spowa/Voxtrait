// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { enrichirJournal, type LecteurJournal } from "@/lib/journalAdmin";
import type { DecisionModerationView } from "@/lib/moderationClient";

// Journal en clair : acteur, cible, replis, et lectures groupées.

function decision(extra: Partial<DecisionModerationView>): DecisionModerationView {
  return {
    id: "d",
    action: "RETRAIT_CONTENU",
    moderateurId: "mod",
    signalementId: null,
    contenuType: null,
    contenuId: null,
    compteCibleId: null,
    demandeRetraitId: null,
    commentaire: null,
    dateCreation: "2026-01-01T00:00:00.000Z",
    ...extra,
  };
}

function lecteur() {
  const comptes = [
    { id: "mod", prenom: "Ada", nom: "Lovelace" },
    { id: "membre", prenom: "Bob", nom: "Martin" },
    { id: "vide", prenom: "", nom: " " },
  ];
  const extraits = [
    { id: "e1", titre: "Le pont" },
    { id: "e2", titre: "La gare" },
  ];
  const sauvegardes = [
    { id: "s1", jobId: "job-partage", extraitId: "e1" },
    { id: "s2", jobId: "job-prive", extraitId: "e2" },
    { id: "s3", jobId: "job-orphelin", extraitId: "disparu" },
  ];
  const partages = [{ id: "job-partage", extraitId: "e1", extraitTitre: "Titre partagé" }];
  const dans = <T extends { id: string }>(lignes: T[]) =>
    vi.fn(async (ids: string[]) => lignes.filter((l) => ids.includes(l.id)));
  return {
    comptes: dans(comptes),
    extraits: dans(extraits),
    sauvegardes: vi.fn(async (ids: string[]) =>
      sauvegardes.filter((s) => ids.includes(s.id) || ids.includes(s.jobId))
    ),
    partages: dans(partages),
  } satisfies LecteurJournal;
}

const contenu = (contenuType: "EXTRAIT" | "DOUBLAGE", contenuId: string) =>
  decision({ contenuType, contenuId });

describe("enrichirJournal", () => {
  it("nomme l'acteur, avec ses replis", async () => {
    const items = await enrichirJournal(
      [
        decision({}),
        decision({ moderateurId: null, action: "CHANGEMENT_ROLE" }),
        decision({ moderateurId: null }),
        decision({ moderateurId: "parti" }),
        decision({ moderateurId: "vide" }),
      ],
      lecteur()
    );
    expect(items.map((i) => i.acteur)).toEqual([
      "Ada Lovelace",
      "Ligne de commande",
      "Compte supprimé",
      "Compte supprimé",
      "Compte sans nom",
    ]);
    expect(items[0].cible).toBeNull();
  });

  it("préfère le compte visé au contenu", async () => {
    const items = await enrichirJournal(
      [
        decision({ compteCibleId: "membre", contenuType: "EXTRAIT", contenuId: "e1" }),
        decision({ compteCibleId: "parti" }),
        decision({ compteCibleId: "vide" }),
      ],
      lecteur()
    );
    expect(items.map((i) => i.cible)).toEqual([
      { type: "COMPTE", libelle: "Bob Martin" },
      { type: "COMPTE", libelle: "Compte supprimé" },
      { type: "COMPTE", libelle: "Compte sans nom" },
    ]);
  });

  it("désigne un doublage par son jobId ou son id de sauvegarde", async () => {
    const items = await enrichirJournal(
      [
        contenu("DOUBLAGE", "job-partage"),
        contenu("DOUBLAGE", "s1"),
        contenu("DOUBLAGE", "job-prive"),
        contenu("DOUBLAGE", "s2"),
        contenu("DOUBLAGE", "job-orphelin"),
        contenu("DOUBLAGE", "rien"),
        contenu("EXTRAIT", "e2"),
        contenu("EXTRAIT", "rien"),
      ],
      lecteur()
    );
    expect(items.map((i) => i.cible?.libelle)).toEqual([
      "Titre partagé",
      "Titre partagé",
      "La gare",
      "La gare",
      "Extrait supprimé",
      "Doublage supprimé",
      "La gare",
      "Extrait supprimé",
    ]);
  });

  it("lit une fois par nature d'objet, quel que soit le nombre de lignes", async () => {
    const l = lecteur();
    await enrichirJournal(
      [
        contenu("DOUBLAGE", "s1"),
        contenu("DOUBLAGE", "s2"),
        contenu("EXTRAIT", "e1"),
        contenu("EXTRAIT", "e2"),
      ],
      l
    );
    for (const lecture of Object.values(l)) expect(lecture).toHaveBeenCalledTimes(1);
  });

  it("journal vide : aucune lecture", async () => {
    const l = lecteur();
    expect(await enrichirJournal([], l)).toEqual([]);
    for (const lecture of Object.values(l)) expect(lecture).not.toHaveBeenCalled();
  });
});
