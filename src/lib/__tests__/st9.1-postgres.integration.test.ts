import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { listExtraits, findExtraitById } from "@/lib/extraits";
import { listScriptLignes, createScriptLignes } from "@/lib/script";
import { prismaDoublageSauvegardeStore } from "@/lib/stores/doublageSauvegardeStore";
import { prismaSignalementStore } from "@/lib/stores/signalementStore";
import { prismaDemandeRetraitStore } from "@/lib/stores/demandeRetraitStore";
import {
  prismaDecisionModerationStore,
  prismaContenuModerationGateway,
} from "@/lib/stores/moderationStores";

/**
 * Tests d'intégration ST 9.1 « Bascule intégrale sur PostgreSQL ».
 *
 * Contrairement au reste de la suite (stores en mémoire injectés
 * directement dans les fonctions métier), ces tests parlent à une vraie base
 * Postgres via le client Prisma (`@/lib/prisma`) — DoD explicite de ST 9.1 :
 * « tests d'intégration exécutés contre une base réelle ». Ils exercent les
 * chemins de code adossés à Postgres :
 *  - `listExtraits`/`findExtraitById` contre `prisma.extrait` ;
 *  - `listScriptLignes`/`createScriptLignes` contre `prisma.scriptLigne` ;
 *  - les adaptateurs Prisma de sauvegarde de doublage (ST 6.1), signalement
 *    (ST 7.1), demande de retrait (ST 7.3) et décision de modération
 *    (ST 7.2), dont les accesseurs (`getDoublageSauvegardeStore`, etc.)
 *    renvoient désormais toujours ces adaptateurs.
 *
 * Prérequis : `DATABASE_URL` valide, migrations appliquées
 * (`npx prisma migrate deploy`). Aucun seed requis : les tests créent leurs
 * propres extraits et nettoient les lignes qu'ils créent.
 */

const TEST_UTILISATEUR_ID = "st9-1-integration-utilisateur";
const TEST_EXTRAIT_ID = "st9-1-integration-extrait";
// Extraits lus par les tests de liste et de script (jamais modifiés par eux).
const EXTRAIT_SCRIPTE_ID = "st9-1-integration-extrait-scripte";
const EXTRAIT_SANS_SCRIPT_ID = "st9-1-integration-extrait-sans-script";
const EXTRAIT_EN_ATTENTE_ID = "st9-1-integration-extrait-en-attente";

const EXTRAITS_LUS = [
  { id: EXTRAIT_SCRIPTE_ID, statut: "VALIDE", createdAt: new Date(Date.now() - 1000) },
  { id: EXTRAIT_SANS_SCRIPT_ID, statut: "VALIDE", createdAt: new Date() },
  { id: EXTRAIT_EN_ATTENTE_ID, statut: "EN_ATTENTE", createdAt: new Date() },
] as const;

async function supprimerExtraitsLus() {
  // Les lignes de script partent en cascade avec leur extrait.
  await prisma.extrait.deleteMany({ where: { id: { in: EXTRAITS_LUS.map((e) => e.id) } } });
}

beforeAll(async () => {
  // Compte et extrait jetables, indépendants du jeu de données du seed —
  // nécessaires aux tests qui insèrent une ligne référençant un utilisateur
  // (contrainte de clé étrangère `doublages.utilisateur_id`) ou un contenu à
  // retirer (`prismaContenuModerationGateway.retirerExtrait`).
  await prisma.utilisateur.upsert({
    where: { id: TEST_UTILISATEUR_ID },
    create: {
      id: TEST_UTILISATEUR_ID,
      email: "st9.1-integration@example.test",
      motDePasseHash: "not-a-real-hash",
      nom: "Test",
      prenom: "Intégration",
      age: 30,
    },
    update: {},
  });
  await prisma.extrait.upsert({
    where: { id: TEST_EXTRAIT_ID },
    create: {
      id: TEST_EXTRAIT_ID,
      titre: "ST 9.1 — extrait jetable de test d'intégration",
      origine: "FR",
      type: "FILM",
      source: "EMBED",
      urlSource: "https://example.test/video",
      statut: "VALIDE",
    },
    update: {},
  });

  await supprimerExtraitsLus();
  await prisma.extrait.createMany({
    data: EXTRAITS_LUS.map((extrait) => ({
      ...extrait,
      titre: `ST 9.1 — ${extrait.id}`,
      origine: "FR" as const,
      type: "FILM" as const,
      source: "EMBED" as const,
      urlSource: "https://example.test/video",
    })),
  });
  // Insérées dans le désordre : le tri est à la charge de `listScriptLignes`.
  await prisma.scriptLigne.createMany({
    data: [3, 1, 0, 2].map((debut) => ({
      extraitId: EXTRAIT_SCRIPTE_ID,
      texte: `Ligne ${debut}`,
      timestampDebut: debut,
      timestampFin: debut + 1,
    })),
  });
});

afterAll(async () => {
  await supprimerExtraitsLus();
  await prisma.extrait.delete({ where: { id: TEST_EXTRAIT_ID } }).catch(() => {});
  await prisma.utilisateur.delete({ where: { id: TEST_UTILISATEUR_ID } }).catch(() => {});
  await prisma.$disconnect();
});

describe("ST 9.1 — GET /api/extraits (Prisma)", () => {
  it("liste les extraits VALIDE, triés par date de création décroissante", async () => {
    const page = await listExtraits(prisma.extrait, { page: 1, pageSize: 50 });
    const ids = page.items.map((e) => e.id);
    expect(ids).toContain(EXTRAIT_SCRIPTE_ID);
    expect(ids).toContain(EXTRAIT_SANS_SCRIPT_ID);
    expect(ids.indexOf(EXTRAIT_SANS_SCRIPT_ID)).toBeLessThan(ids.indexOf(EXTRAIT_SCRIPTE_ID));
    expect(ids).not.toContain(EXTRAIT_EN_ATTENTE_ID);
    expect(page.items.every((e) => e.statut === "VALIDE")).toBe(true);
  });

  it("findExtraitById retrouve un extrait par id", async () => {
    const extrait = await findExtraitById(prisma.extrait, EXTRAIT_SCRIPTE_ID);
    expect(extrait?.titre).toBe(`ST 9.1 — ${EXTRAIT_SCRIPTE_ID}`);
  });

  it("findExtraitById renvoie null pour un id inconnu", async () => {
    const extrait = await findExtraitById(prisma.extrait, "id-totalement-inconnu");
    expect(extrait).toBeNull();
  });
});

describe("ST 9.1 — GET /api/extraits/:id/script (Prisma)", () => {
  it("liste le script d'un extrait, trié par timestampDebut croissant", async () => {
    const lignes = await listScriptLignes(prisma.scriptLigne, EXTRAIT_SCRIPTE_ID);
    expect(lignes.length).toBeGreaterThanOrEqual(4);
    const timestamps = lignes.map((l) => l.timestampDebut);
    expect(timestamps).toEqual([...timestamps].sort((a, b) => a - b));
  });

  it("renvoie un tableau vide pour un extrait sans script (pas d'erreur)", async () => {
    const lignes = await listScriptLignes(prisma.scriptLigne, EXTRAIT_SANS_SCRIPT_ID);
    expect(lignes).toEqual([]);
  });

  it("createScriptLignes insère puis listScriptLignes retrouve la ligne (nettoyée après coup)", async () => {
    const inserted = await createScriptLignes(prisma.scriptLigne, TEST_EXTRAIT_ID, [
      { texte: "Ligne de test jetable.", timestampDebut: 0, timestampFin: 1 },
    ]);
    expect(inserted).toBe(1);

    const lignes = await listScriptLignes(prisma.scriptLigne, TEST_EXTRAIT_ID);
    expect(lignes).toHaveLength(1);
    expect(lignes[0].texte).toBe("Ligne de test jetable.");

    await prisma.scriptLigne.deleteMany({ where: { extraitId: TEST_EXTRAIT_ID } });
  });
});

describe("ST 9.1 — adaptateur Prisma de sauvegarde de doublage (ST 6.1)", () => {
  afterEach(async () => {
    await prisma.doublage.deleteMany({ where: { utilisateurId: TEST_UTILISATEUR_ID } });
  });

  it("create / get / findByJob / pageByUtilisateur passent par une vraie table Postgres", async () => {
    const store = prismaDoublageSauvegardeStore();
    const created = await store.create({
      utilisateurId: TEST_UTILISATEUR_ID,
      extraitId: TEST_EXTRAIT_ID,
      jobId: "st9-1-job-jetable",
      fichierUrl: "https://example.test/doublage.mp4",
    });
    expect(created.visibilite).toBe("PRIVEE");

    const parId = await store.get(created.id);
    expect(parId?.jobId).toBe("st9-1-job-jetable");

    const parJob = await store.findByJob(TEST_UTILISATEUR_ID, "st9-1-job-jetable");
    expect(parJob?.id).toBe(created.id);

    const page = await store.pageByUtilisateur(TEST_UTILISATEUR_ID, { skip: 0, take: 10 });
    expect(page.total).toBe(1);
    expect(page.items[0].id).toBe(created.id);
  });
});

describe("ST 9.1 — adaptateur Prisma de signalement (ST 7.1)", () => {
  afterEach(async () => {
    await prisma.signalement.deleteMany({ where: { contenuId: TEST_EXTRAIT_ID } });
  });

  it("create / page / get / setStatut / countPourContenu passent par une vraie table Postgres", async () => {
    const store = prismaSignalementStore();
    const created = await store.create({
      contenuType: "EXTRAIT",
      contenuId: TEST_EXTRAIT_ID,
      motif: "Contenu de test d'intégration.",
    });
    expect(created.statut).toBe("EN_ATTENTE");

    const compte = await store.countPourContenu("EXTRAIT", TEST_EXTRAIT_ID);
    expect(compte).toBe(1);

    const mis = await store.setStatut(created.id, "REJETE");
    expect(mis.statut).toBe("REJETE");

    const relu = await store.get(created.id);
    expect(relu?.statut).toBe("REJETE");
  });
});

describe("ST 9.1 — adaptateur Prisma de demande de retrait (ST 7.3)", () => {
  let createdId: string | undefined;

  afterEach(async () => {
    if (createdId) {
      await prisma.demandeRetrait.delete({ where: { id: createdId } }).catch(() => {});
      createdId = undefined;
    }
  });

  it("create / get / clore passent par une vraie table Postgres", async () => {
    const store = prismaDemandeRetraitStore();
    const created = await store.create({
      contenuType: "EXTRAIT",
      contenuId: TEST_EXTRAIT_ID,
      oeuvre: "Œuvre de test d'intégration",
      demandeurNom: "Ayant Droit Test",
      demandeurEmail: "ayant-droit@example.test",
      motif: "Retrait de test d'intégration.",
      declarationBonneFoi: true,
    });
    createdId = created.id;
    expect(created.statut).toBe("EN_ATTENTE");

    const clos = await store.clore(created.id, {
      statut: "TRAITEE",
      traiteeParId: TEST_UTILISATEUR_ID,
      commentaireTraitement: null,
      dateTraitement: new Date().toISOString(),
    });
    expect(clos.statut).toBe("TRAITEE");
    expect(clos.traiteeParId).toBe(TEST_UTILISATEUR_ID);
  });
});

describe("ST 9.1 — adaptateurs Prisma de modération (ST 7.2)", () => {
  afterEach(async () => {
    await prisma.decisionModeration.deleteMany({ where: { contenuId: TEST_EXTRAIT_ID } });
  });

  it("prismaDecisionModerationStore.create/page journalise dans une vraie table Postgres", async () => {
    const store = prismaDecisionModerationStore();
    await store.create({
      action: "REJET_SIGNALEMENT",
      moderateurId: null,
      signalementId: null,
      contenuType: "EXTRAIT",
      contenuId: TEST_EXTRAIT_ID,
      compteCibleId: null,
      demandeRetraitId: null,
      commentaire: "Décision de test d'intégration.",
    });

    const page = await store.page({ skip: 0, take: 10 });
    expect(page.items.some((d) => d.contenuId === TEST_EXTRAIT_ID)).toBe(true);
  });

  it("prismaContenuModerationGateway.retirerExtrait modifie le statut réel puis restaure", async () => {
    const gateway = prismaContenuModerationGateway();
    const ok = await gateway.retirerExtrait(TEST_EXTRAIT_ID, "RETRAIT_MODERATION");
    expect(ok).toBe(true);

    const retire = await prisma.extrait.findUnique({ where: { id: TEST_EXTRAIT_ID } });
    expect(retire?.statut).toBe("RETRAIT_MODERATION");

    // Restauré pour ne pas fausser les autres tests de ce fichier (le
    // endpoint public `GET /api/extraits` exclurait sinon `TEST_EXTRAIT_ID`).
    await prisma.extrait.update({ where: { id: TEST_EXTRAIT_ID }, data: { statut: "VALIDE" } });
  });

  it("prismaContenuModerationGateway.retirerExtrait renvoie false pour un id inconnu", async () => {
    const gateway = prismaContenuModerationGateway();
    const ok = await gateway.retirerExtrait("id-totalement-inconnu");
    expect(ok).toBe(false);
  });
});
