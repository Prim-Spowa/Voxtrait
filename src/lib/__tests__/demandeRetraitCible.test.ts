// N1 — une demande de retrait saisie avec une adresse doit désigner le contenu.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ContenuDemandeIntrouvableError, traiterDemandeRetrait } from "../demandeRetrait";
import { DemandeRetraitPayloadError, parseDemandeRetraitPayload } from "../demandeRetraitClient";
import type { ContenuModerationGateway } from "../moderation";
import { createInMemoryDemandeRetraitStore } from "./fakes/demandeRetrait.fake";
import { createInMemoryDecisionModerationStore } from "./fakes/moderation.fake";

const payload = (contenuId: string, contenuType = "EXTRAIT") => ({
  contenuType,
  contenuId,
  oeuvre: "Œuvre",
  demandeurNom: "Ada",
  demandeurEmail: "ada@example.com",
  motif: "Titulaire des droits.",
  declarationBonneFoi: true,
});

afterEach(() => vi.unstubAllGlobals());

const ADRESSES: Array<[string, "EXTRAIT" | "DOUBLAGE", string]> = [
  ["cmabc123", "EXTRAIT", "cmabc123"],
  ["/extraits/demo-002", "EXTRAIT", "demo-002"],
  ["extraits/demo-002/", "EXTRAIT", "demo-002"],
  ["https://voxtrait.example/extraits/demo-002/?utm=a&b=2#script", "EXTRAIT", "demo-002"],
  ["http://localhost:3000/extraits/demo-002", "EXTRAIT", "demo-002"],
  ["localhost:3000/doublage/doublage-1", "DOUBLAGE", "doublage-1"],
  ["voxtrait.example/doublage/doublage-1", "DOUBLAGE", "doublage-1"],
  ["/doublage/doublage-1/?x=1", "DOUBLAGE", "doublage-1"],
  ["  https://voxtrait.example/doublage/doublage-1#t  ", "DOUBLAGE", "doublage-1"],
];

const REFUSEES = [
  "https://www.youtube.com/watch?v=abc",
  "https://voxtrait.example/bibliotheque",
  "https://voxtrait.example/",
  "voxtrait.example",
  "/extraits/",
  "/extraits/a/b",
  "/admin/scripts/demo-002",
  "/api/extraits/demo-002",
  "ftp://voxtrait.example/extraits/demo-002",
  "javascript:alert(1)",
  "/extraits/%2e%2e",
  "la scène du port",
];

describe("N1 — saisie d'une demande", () => {
  it.each(ADRESSES)("%s → %s %s, quel que soit le type choisi", (saisie, type, id) => {
    vi.stubGlobal("fetch", () => {
      throw new Error("aucun accès au réseau");
    });
    for (const choisi of ["EXTRAIT", "DOUBLAGE"]) {
      // Identifiant seul : le type choisi fait foi.
      const attendu = saisie === id ? choisi : type;
      expect(parseDemandeRetraitPayload(payload(saisie, choisi))).toMatchObject({
        contenuType: attendu,
        contenuId: id,
      });
    }
  });

  it.each(REFUSEES)("refuse « %s » avec un message clair", (saisie) => {
    let erreur: unknown;
    try {
      parseDemandeRetraitPayload(payload(saisie));
    } catch (e) {
      erreur = e;
    }
    expect(erreur).toBeInstanceOf(DemandeRetraitPayloadError);
    expect((erreur as DemandeRetraitPayloadError).field).toBe("contenuId");
    expect((erreur as Error).message).toMatch(/Adresse non reconnue.*\/extraits\/.*\/doublage\//);
  });
});

describe("N1 — demande déjà enregistrée avec une adresse", () => {
  async function executer(contenuId: string) {
    const demandes = createInMemoryDemandeRetraitStore();
    const decisions = createInMemoryDecisionModerationStore();
    const retraits: string[] = [];
    const gateway: ContenuModerationGateway = {
      retirerExtrait: async (id) => (retraits.push(`EXTRAIT ${id}`), id === "demo-002"),
      retirerDoublage: async (id) => (retraits.push(`DOUBLAGE ${id}`), id === "doublage-1"),
      suspendreCompte: async () => true,
    };
    // Écrite directement, comme avant la normalisation.
    const { id } = await demandes.create({ ...payload(contenuId), contenuType: "EXTRAIT" });
    const resultat = await traiterDemandeRetrait({ demandes, decisions }, gateway, {
      demandeId: id,
      moderateurId: "m1",
    });
    return { resultat, retraits };
  }

  it.each([
    ["https://voxtrait.example/extraits/demo-002/?a=1", "EXTRAIT", "demo-002"],
    ["/doublage/doublage-1", "DOUBLAGE", "doublage-1"],
  ])("exécute %s", async (adresse, type, id) => {
    const { resultat, retraits } = await executer(adresse);
    expect(retraits).toEqual([`${type} ${id}`]);
    expect(resultat.demande.statut).toBe("TRAITEE");
    expect(resultat.decision).toMatchObject({ contenuType: type, contenuId: id });
  });

  it("une adresse non reconnue ne retire rien", async () => {
    await expect(executer("https://ailleurs.example/video/1")).rejects.toBeInstanceOf(
      ContenuDemandeIntrouvableError
    );
  });
});
