// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { chargerAccueilAdmin } from "@/lib/accueilAdmin";
import {
  appliquerActionCompte,
  listerComptes,
  parseComptesQuery,
  type ComptesAdminDeps,
} from "@/lib/comptesAdmin";
import { enrichirJournal } from "@/lib/journalAdmin";
import {
  CompteAdminProtegeError,
  suspendreCompte,
  toDecisionModerationView,
} from "@/lib/moderation";
import { prisma } from "@/lib/prisma";
import { getComptesAdminDeps } from "@/lib/stores/comptesAdminStore";
import { prismaLecteurJournal } from "@/lib/stores/journalStore";
import {
  getModerationStores,
  prismaContenuModerationGateway,
  prismaDecisionModerationStore,
} from "@/lib/stores/moderationStores";

/**
 * Gestion des comptes contre une vraie base Postgres (`…/fandub_test`) :
 * recherche, écriture conditionnelle, concurrence, transaction avec le journal,
 * protection des ADMIN, lectures du journal. Les lignes créées sont supprimées.
 */

const P = "cpt-int-";
const id = (n: string) => `${P}${n}`;
const MOI = id("moi");

async function creer(nom: string, extra: { role?: "ADMIN"; dateCreation?: Date } = {}) {
  await prisma.utilisateur.create({
    data: {
      id: id(nom),
      email: `${P}${nom}@example.test`,
      motDePasseHash: "hash-secret",
      prenom: `Zoe${nom}`,
      nom: "Recette",
      age: 30,
      ...extra,
    },
  });
}

async function nettoyer() {
  await prisma.decisionModeration.deleteMany({
    where: { OR: [{ compteCibleId: { startsWith: P } }, { signalementId: { startsWith: P } }] },
  });
  await prisma.signalement.deleteMany({ where: { id: { startsWith: P } } });
  await prisma.doublage.deleteMany({ where: { id: { startsWith: P } } });
  await prisma.extrait.deleteMany({ where: { id: { startsWith: P } } });
  await prisma.utilisateur.deleteMany({ where: { id: { startsWith: P } } });
}

const statut = async (nom: string) =>
  (await prisma.utilisateur.findUniqueOrThrow({ where: { id: id(nom) } })).statut;
const journalDe = (nom: string) =>
  prisma.decisionModeration.findMany({ where: { compteCibleId: id(nom) } });
const chercher = (query: string) =>
  listerComptes(
    getComptesAdminDeps().comptes,
    parseComptesQuery(new URLSearchParams(query)),
    MOI
  );
const agir = (nom: string, action: "SUSPENDRE" | "REACTIVER", deps = getComptesAdminDeps()) =>
  appliquerActionCompte(deps, { compteId: id(nom), courantId: MOI, action, motif: "Essai" });

beforeAll(async () => {
  await nettoyer();
  await creer("moi", { role: "ADMIN" });
  await creer("admin", { role: "ADMIN" });
  await creer("alice", { dateCreation: new Date("2026-02-01") });
  await creer("bob", { dateCreation: new Date("2026-03-01") });
});

beforeEach(async () => {
  await prisma.utilisateur.updateMany({
    where: { id: { startsWith: P } },
    data: { statut: "ACTIF" },
  });
  await prisma.decisionModeration.deleteMany({ where: { compteCibleId: { startsWith: P } } });
});

afterAll(async () => {
  await nettoyer();
  await prisma.$disconnect();
});

describe("liste et recherche", () => {
  it("chaque mot doit figurer, sans tenir compte de la casse ; récents d'abord", async () => {
    expect((await chercher("q=zoeALICE+recette")).items.map((i) => i.id)).toEqual([id("alice")]);
    expect((await chercher(`q=${P}+recette`)).total).toBe(4);
    expect((await chercher("q=zoealice+inconnu")).total).toBe(0);
    const tous = (await chercher(`q=${P}`)).items.map((i) => i.id);
    expect(tous.indexOf(id("bob"))).toBeLessThan(tous.indexOf(id("alice")));
  });

  it("les jokers SQL sont pris au pied de la lettre", async () => {
    expect((await chercher(`q=${P}%25`)).total).toBe(0);
    expect((await chercher("q=zoe_lice")).total).toBe(0);
    expect((await chercher("q=zoe%5Calice")).total).toBe(0);
  });

  it("filtre par statut et ne renvoie jamais le hash", async () => {
    await agir("alice", "SUSPENDRE");
    const reponse = await chercher(`q=${P}&statut=SUSPENDU`);
    expect(reponse.items.map((i) => i.id)).toEqual([id("alice")]);
    expect(JSON.stringify(reponse)).not.toMatch(/motDePasse|hash-secret/);
    expect((await chargerAccueilAdmin("ADMIN")).comptesSuspendus).toBeGreaterThanOrEqual(1);
  });
});

describe("suspension et réactivation", () => {
  it("deux administrateurs en même temps : un seul réussit, une ligne au journal", async () => {
    const resultats = await Promise.allSettled([agir("bob", "SUSPENDRE"), agir("bob", "SUSPENDRE")]);
    expect(resultats.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const echec = resultats.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(echec.reason).toMatchObject({ code: "DEJA_SUSPENDU" });
    expect(await journalDe("bob")).toHaveLength(1);
    expect(await statut("bob")).toBe("SUSPENDU");
  });

  it("réactive et journalise REACTIVATION_COMPTE (valeur migrée)", async () => {
    await agir("bob", "SUSPENDRE");
    await agir("bob", "REACTIVER");
    expect(await statut("bob")).toBe("ACTIF");
    expect((await journalDe("bob")).map((d) => d.action).sort()).toEqual([
      "REACTIVATION_COMPTE",
      "SUSPENSION_COMPTE",
    ]);
  });

  it("échec du journal : la transaction annule le changement de statut", async () => {
    const reels = getComptesAdminDeps();
    const casses: ComptesAdminDeps = {
      comptes: reels.comptes,
      transaction: (fn) =>
        reels.transaction((tx) =>
          fn({
            comptes: tx.comptes,
            journal: {
              ...tx.journal,
              create: async () => {
                throw new Error("journal indisponible");
              },
            },
          })
        ),
    };
    await expect(agir("alice", "SUSPENDRE", casses)).rejects.toThrow("journal indisponible");
    expect(await statut("alice")).toBe("ACTIF");
  });

  it("l'écriture elle-même refuse de suspendre un ADMIN", async () => {
    const { comptes } = getComptesAdminDeps();
    expect(await comptes.changerStatut(id("admin"), "SUSPENDU")).toBe(false);
    expect(await statut("admin")).toBe("ACTIF");
  });
});

describe("signalement et journal", () => {
  it("un signalement ne suspend ni un ADMIN ni soi-même", async () => {
    await prisma.extrait.create({
      data: {
        id: id("extrait"),
        titre: "Extrait d'un admin",
        origine: "FR",
        type: "FILM",
        source: "UPLOAD",
        urlSource: "/a.mp4",
        statut: "VALIDE",
        importeParId: id("admin"),
      },
    });
    const s = await prisma.signalement.create({
      data: { id: id("sig"), contenuType: "EXTRAIT", contenuId: id("extrait"), motif: "Essai" },
    });
    const suspendre = (moderateurId: string) =>
      suspendreCompte(getModerationStores(), prismaContenuModerationGateway(), {
        signalementId: s.id,
        moderateurId,
      });

    await expect(suspendre(MOI)).rejects.toBeInstanceOf(CompteAdminProtegeError);
    await expect(suspendre(id("admin"))).rejects.toMatchObject({ name: "AutoSuspensionError" });
    expect(await statut("admin")).toBe("ACTIF");
    expect((await prisma.signalement.findUniqueOrThrow({ where: { id: s.id } })).statut).toBe(
      "EN_ATTENTE"
    );
    expect(await prisma.decisionModeration.count({ where: { signalementId: s.id } })).toBe(0);
    expect(await prismaContenuModerationGateway().suspendreCompte(id("fantome"))).toBe(false);
  });

  it("le journal nomme acteur et cible à partir de la base", async () => {
    await prisma.doublage.create({
      data: {
        id: id("sauvegarde"),
        jobId: id("job"),
        utilisateurId: id("alice"),
        extraitId: id("extrait"),
        fichierUrl: "/x.mp4",
      },
    });
    const journal = prismaDecisionModerationStore();
    const decisions = [
      await journal.create({
        action: "RETRAIT_CONTENU",
        moderateurId: MOI,
        signalementId: id("j1"),
        contenuType: "DOUBLAGE",
        contenuId: id("job"),
      }),
      await journal.create({
        action: "SUSPENSION_COMPTE",
        moderateurId: MOI,
        signalementId: id("j2"),
        compteCibleId: id("alice"),
      }),
    ].map(toDecisionModerationView);

    const items = await enrichirJournal(decisions, prismaLecteurJournal());
    expect(items.map((i) => [i.acteur, i.cible])).toEqual([
      ["Zoemoi Recette", { type: "DOUBLAGE", libelle: "Extrait d'un admin" }],
      ["Zoemoi Recette", { type: "COMPTE", libelle: "Zoealice Recette" }],
    ]);
  });
});
