// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { suspendreCompte, AuteurInconnuError } from "@/lib/moderation";
import {
  getModerationStores,
  prismaContenuModerationGateway,
  prismaContenuModereResolver,
} from "@/lib/stores/moderationStores";

/**
 * I2 / M2 — contre une vraie base Postgres : l'auteur visé par « Suspendre le
 * compte » est celui du CONTENU (extrait importé, doublage partagé ou
 * sauvegardé), jamais le signaleur. Base de test uniquement
 * (`DATABASE_URL=…/fandub_test`) ; les lignes créées ici sont supprimées.
 */

const P = "i2-int-";
const id = (n: string) => `${P}${n}`;
const COMPTES = ["A", "B", "C"].map(id);

async function creerCompte(nom: string) {
  await prisma.utilisateur.create({
    data: {
      id: id(nom),
      email: `${P}${nom.toLowerCase()}@example.test`,
      motDePasseHash: "x",
      nom: `Nom${nom}`,
      prenom: `Prenom${nom}`,
      age: 30,
    },
  });
}

async function nettoyer() {
  await prisma.signalement.deleteMany({ where: { id: { startsWith: P } } });
  await prisma.decisionModeration.deleteMany({ where: { signalementId: { startsWith: P } } });
  await prisma.doublage.deleteMany({ where: { id: { startsWith: P } } });
  await prisma.doublagePartage.deleteMany({ where: { id: { startsWith: P } } });
  await prisma.extrait.deleteMany({ where: { id: { startsWith: P } } });
  await prisma.utilisateur.deleteMany({ where: { id: { in: COMPTES } } });
}

async function statut(nom: string) {
  return (await prisma.utilisateur.findUniqueOrThrow({ where: { id: id(nom) } })).statut;
}

async function signaler(contenuType: "EXTRAIT" | "DOUBLAGE", contenuId: string, auteur: string | null) {
  return prisma.signalement.create({
    data: {
      id: id(`sig-${Math.random().toString(36).slice(2, 8)}`),
      contenuType,
      contenuId,
      motif: "Test I2",
      auteurId: auteur ? id(auteur) : null,
    },
  });
}

const resolveur = prismaContenuModereResolver();

beforeAll(async () => {
  await nettoyer();
  for (const n of ["A", "B", "C"]) await creerCompte(n);

  await prisma.extrait.create({
    data: {
      id: id("extrait-de-A"),
      titre: "Extrait importé par A",
      origine: "FR",
      type: "FILM",
      source: "UPLOAD",
      urlSource: "/api/media/play/imports/output/a.mp4",
      statut: "VALIDE",
      importeParId: id("A"),
    },
  });
  await prisma.extrait.create({
    data: {
      id: id("extrait-seed"),
      titre: "Extrait du catalogue",
      origine: "US",
      type: "SERIE",
      source: "EMBED",
      urlSource: "https://www.youtube.com/embed/abcdefghijk",
      statut: "VALIDE",
    },
  });
  // Doublage partagé par A (job j1), sauvegardé par A.
  await prisma.doublagePartage.create({
    data: {
      id: id("j1"),
      extraitId: id("extrait-seed"),
      extraitTitre: "Extrait du catalogue",
      fichierRef: "doublages/j1.mp4",
      shareUrl: "http://localhost/doublage/j1",
      utilisateurId: id("A"),
    },
  });
  await prisma.doublage.create({
    data: { id: id("sauv-j1"), utilisateurId: id("A"), extraitId: id("extrait-seed"), jobId: id("j1"), fichierUrl: "doublages/j1.mp4" },
  });
  // Job j2 : partage sans propriétaire, une seule sauvegarde (C).
  await prisma.doublagePartage.create({
    data: { id: id("j2"), extraitId: id("extrait-seed"), fichierRef: "doublages/j2.mp4", shareUrl: "http://localhost/doublage/j2", utilisateurId: null },
  });
  await prisma.doublage.create({
    data: { id: id("sauv-j2"), utilisateurId: id("C"), extraitId: id("extrait-seed"), jobId: id("j2"), fichierUrl: "doublages/j2.mp4" },
  });
  // Job j3 : partage sans propriétaire, deux sauvegardes → auteur inconnu.
  await prisma.doublagePartage.create({
    data: { id: id("j3"), extraitId: id("extrait-seed"), fichierRef: "doublages/j3.mp4", shareUrl: "http://localhost/doublage/j3", utilisateurId: null },
  });
  for (const [n, u] of [["sauv-j3-a", "A"], ["sauv-j3-b", "B"]] as const) {
    await prisma.doublage.create({
      data: { id: id(n), utilisateurId: id(u), extraitId: id("extrait-seed"), jobId: id("j3"), fichierUrl: "doublages/j3.mp4" },
    });
  }
});

afterAll(async () => {
  await nettoyer();
  await prisma.$disconnect();
});

describe("résolution du contenu signalé (Postgres)", () => {
  it("extrait importé : auteur = importeur, aperçu = urlSource", async () => {
    expect(await resolveur.resoudre("EXTRAIT", id("extrait-de-A"))).toMatchObject({
      titre: "Extrait importé par A",
      statut: "VALIDE",
      auteur: { id: id("A"), nom: "PrenomA NomA", suspendu: false },
      apercu: { source: "UPLOAD", url: "/api/media/play/imports/output/a.mp4" },
    });
  });

  it("extrait du catalogue sans importeur : auteur null", async () => {
    expect(await resolveur.resoudre("EXTRAIT", id("extrait-seed"))).toMatchObject({
      auteur: null,
      apercu: { source: "EMBED" },
    });
  });

  it("doublage partagé : auteur = propriétaire du partage, aperçu = fichier partagé", async () => {
    expect(await resolveur.resoudre("DOUBLAGE", id("j1"))).toMatchObject({
      titre: "Extrait du catalogue",
      auteur: { id: id("A") },
      apercu: { source: "UPLOAD", url: `/api/doublages/partages/${id("j1")}/fichier` },
    });
  });

  it("id de sauvegarde : remonte au job et au propriétaire du partage", async () => {
    expect(await resolveur.resoudre("DOUBLAGE", id("sauv-j1"))).toMatchObject({ auteur: { id: id("A") } });
  });

  it("partage sans propriétaire : l'unique sauvegarde du job", async () => {
    expect(await resolveur.resoudre("DOUBLAGE", id("j2"))).toMatchObject({ auteur: { id: id("C") } });
  });

  it("plusieurs sauvegardes et aucun propriétaire : auteur null (jamais deviné)", async () => {
    expect(await resolveur.resoudre("DOUBLAGE", id("j3"))).toMatchObject({ auteur: null });
  });

  it("contenu supprimé : null", async () => {
    expect(await resolveur.resoudre("DOUBLAGE", id("fantome"))).toBeNull();
    expect(await resolveur.resoudre("EXTRAIT", id("fantome"))).toBeNull();
  });
});

describe("I2 — suspension de l'auteur du contenu (Postgres)", () => {
  const gateway = prismaContenuModerationGateway();
  const stores = () => getModerationStores();

  it("A partage, B signale, l'admin suspend : A est suspendu, B reste actif", async () => {
    const s = await signaler("DOUBLAGE", id("j1"), "B");
    await suspendreCompte(stores(), gateway, { signalementId: s.id, moderateurId: null });
    expect(await statut("A")).toBe("SUSPENDU");
    expect(await statut("B")).toBe("ACTIF");
    expect(await resolveur.resoudre("DOUBLAGE", id("j1"))).toMatchObject({ auteur: { suspendu: true } });
    const decision = await prisma.decisionModeration.findFirstOrThrow({ where: { signalementId: s.id } });
    expect(decision.compteCibleId).toBe(id("A"));
  });

  it("signalement anonyme sur le doublage de C : C suspendu, B actif", async () => {
    const s = await signaler("DOUBLAGE", id("j2"), null);
    await suspendreCompte(stores(), gateway, { signalementId: s.id, moderateurId: null });
    expect(await statut("C")).toBe("SUSPENDU");
    expect(await statut("B")).toBe("ACTIF");
  });

  it("auteur inconnu : AuteurInconnuError, B (signaleur) reste actif", async () => {
    const s = await signaler("DOUBLAGE", id("j3"), "B");
    await expect(
      suspendreCompte(stores(), gateway, { signalementId: s.id, moderateurId: null })
    ).rejects.toBeInstanceOf(AuteurInconnuError);
    expect(await statut("B")).toBe("ACTIF");
  });
});
