// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

// Doublages sauvegardés et partagés : vraie base, vrai store de jobs Redis,
// vrais fichiers dans un dossier temporaire.

const jar = vi.hoisted(() => ({ token: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (jar.token ? { value: jar.token } : undefined) }),
}));
vi.mock("@/lib/media/jobQueues", () => ({
  verifierTraitementDisponible: vi.fn(async () => {}),
  enqueueDoublageMixJob: vi.fn(async () => {}),
}));

import { supprimerExtraitDefinitivement } from "@/lib/catalogueAdmin";
import { pruneExpiredDoublageJobs } from "@/lib/doublage";
import { trouverPartagePublic } from "@/lib/doublagePartage";
import { sauvegarderDoublage, toDoublageSauvegardeView } from "@/lib/doublageSauvegarde";
import { createLocalSignedUrlIssuer } from "@/lib/media/localObjectStorageAdapters";
import { readMediaObject, writeMediaObjectFromBuffer } from "@/lib/media/localMediaStore";
import { prisma } from "@/lib/prisma";
import { issueSession } from "@/lib/session";
import { setSessionStoreForTests } from "@/lib/sessionStore";
import { getCatalogueDeps } from "@/lib/stores/catalogueDeps";
import { getDoublageJobStore } from "@/lib/stores/doublageJobStore";
import { getDoublagePartageStore } from "@/lib/stores/doublagePartageStore";
import { getDoublageSauvegardeStore } from "@/lib/stores/doublageSauvegardeStore";
import { getContenuModerationGateway } from "@/lib/stores/moderationStores";
import { POST as creerDoublage } from "../route";
import { POST as partagerJob } from "../[id]/partage/route";
import { GET as fichierPartage } from "../partages/[id]/fichier/route";
import { GET as fichierSauvegarde } from "../sauvegardes/[id]/fichier/route";
import { POST as partagerSauvegarde } from "../sauvegardes/[id]/partage/route";
import { createInMemorySessionStore } from "@/lib/__tests__/fakes/sessionStore.fake";

const P = `it-durable-${Date.now()}`;
const tokens: Record<string, string> = {};
const jobs: string[] = [];
let dossier: string;
let dossierAvant: string | undefined;

const params = (id: string) => ({ params: Promise.resolve({ id }) });
const req = (url: string, init?: ConstructorParameters<typeof NextRequest>[1]) =>
  new NextRequest(`http://localhost${url}`, init);

async function creerExtrait(suffixe: string, statut: "VALIDE" | "EN_ATTENTE" = "VALIDE") {
  return prisma.extrait.create({
    data: {
      id: `${P}-${suffixe}`,
      titre: `Titre ${suffixe}`,
      origine: "FR",
      type: "FILM",
      source: "UPLOAD",
      urlSource: `/api/media/play/imports/${P}-${suffixe}.mp4`,
      thumbnail: "/vignette.jpg",
      statut,
    },
  });
}

/** Job `pret` dans Redis, avec son fichier sur disque et son URL signée. */
async function jobPret(extraitId: string) {
  const store = getDoublageJobStore();
  const job = await store.create({
    extraitId,
    extraitTitre: "Titre",
    videoSourceUrl: "x",
    audioRef: "x",
    audioMimeType: "audio/webm",
    audioSizeBytes: 1,
    audioDurationSeconds: 1,
    audioOffsetSeconds: 0,
  });
  jobs.push(job.id);
  const outputRef = `doublages/output/${job.id}.mp4`;
  await writeMediaObjectFromBuffer(outputRef, Buffer.from("0123456789"));
  const { url, expiresAt } = await createLocalSignedUrlIssuer().issue(outputRef, 900);
  return store.update(job.id, { status: "pret", outputRef, downloadUrl: url, expiresAt });
}

async function sauvegarde(extraitId: string) {
  const job = await jobPret(extraitId);
  const ligne = await sauvegarderDoublage(getDoublageSauvegardeStore(), {
    job,
    utilisateurId: `${P}-proprio`,
  });
  return { job, ligne };
}

beforeAll(async () => {
  dossier = await mkdtemp(path.join(tmpdir(), "voxtrait-durables-"));
  dossierAvant = process.env.MEDIA_STORAGE_DIR;
  process.env.MEDIA_STORAGE_DIR = dossier;
  setSessionStoreForTests(createInMemorySessionStore());
  for (const nom of ["proprio", "tiers"]) {
    const id = `${P}-${nom}`;
    await prisma.utilisateur.create({
      data: {
        id,
        email: `${id}@example.test`,
        motDePasseHash: "not-a-real-hash",
        nom: "Test",
        prenom: nom,
        age: 30,
      },
    });
    tokens[nom] = (await issueSession(id)).token;
  }
});

afterAll(async () => {
  for (const id of jobs) await getDoublageJobStore().delete(id);
  await prisma.doublagePartage.deleteMany({ where: { extraitId: { startsWith: P } } });
  await prisma.utilisateur.deleteMany({ where: { id: { startsWith: P } } });
  await prisma.decisionModeration.deleteMany({ where: { contenuId: { startsWith: P } } });
  await prisma.extrait.deleteMany({ where: { id: { startsWith: P } } });
  setSessionStoreForTests(undefined);
  if (dossierAvant === undefined) delete process.env.MEDIA_STORAGE_DIR;
  else process.env.MEDIA_STORAGE_DIR = dossierAvant;
  await rm(dossier, { recursive: true, force: true });
});

describe("partage public", () => {
  it("reste lisible après disparition du job Redis", async () => {
    const extrait = await creerExtrait("partage");
    const job = await jobPret(extrait.id);
    jar.token = undefined;
    const res = await partagerJob(req("/x", { method: "POST" }), params(job.id));
    expect(res.status).toBe(200);
    await getDoublageJobStore().delete(job.id);

    expect(await trouverPartagePublic(job.id)).toMatchObject({
      id: job.id,
      extraitThumbnail: "/vignette.jpg",
      fichierUrl: `/api/doublages/partages/${job.id}/fichier`,
    });
    const video = await fichierPartage(req("/x"), params(job.id));
    expect(video.status).toBe(200);
    expect(video.headers.get("Cache-Control")).toBe("private, no-store");
    expect(video.headers.get("Content-Type")).toBe("video/mp4");
    expect(await video.text()).toBe("0123456789");
  });

  it("gère Range : 206, suffixe et 416", async () => {
    const extrait = await creerExtrait("range");
    const job = await jobPret(extrait.id);
    await partagerJob(req("/x", { method: "POST" }), params(job.id));
    const lire = (range: string) =>
      fichierPartage(req("/x", { headers: { range } }), params(job.id));

    const debut = await lire("bytes=2-4");
    expect(debut.status).toBe(206);
    expect(debut.headers.get("Content-Range")).toBe("bytes 2-4/10");
    expect(await debut.text()).toBe("234");
    expect(await (await lire("bytes=-3")).text()).toBe("789");
    expect(await (await lire("bytes=8-99")).text()).toBe("89");
    expect((await lire("bytes=10-")).status).toBe(416);
  });

  it("404 pour un partage absent", async () => {
    expect((await fichierPartage(req("/x"), params("absent"))).status).toBe(404);
    expect(await trouverPartagePublic("absent")).toBeNull();
  });
});

describe("sauvegarde privée", () => {
  it("est servie au propriétaire seulement, même après expiration de l'URL signée", async () => {
    const extrait = await creerExtrait("sauv");
    const { job, ligne } = await sauvegarde(extrait.id);
    await getDoublageJobStore().delete(job.id);
    // Ligne telle qu'en base aujourd'hui : URL signée expirée.
    await prisma.doublage.update({
      where: { id: ligne.id },
      data: { fichierUrl: `/api/media/download/${job.outputRef}?exp=1&sig=perimee` },
    });
    expect(toDoublageSauvegardeView(ligne).fichierUrl).toBe(
      `/api/doublages/sauvegardes/${ligne.id}/fichier`
    );

    jar.token = undefined;
    expect((await fichierSauvegarde(req("/x"), params(ligne.id))).status).toBe(401);
    jar.token = tokens.tiers;
    expect((await fichierSauvegarde(req("/x"), params(ligne.id))).status).toBe(404);
    expect((await partagerSauvegarde(req("/x", { method: "POST" }), params(ligne.id))).status).toBe(404);

    jar.token = tokens.proprio;
    const res = await fichierSauvegarde(req("/x?telecharger=1"), params(ligne.id));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Disposition")).toContain("attachment");
    expect(await res.text()).toBe("0123456789");

    const un = await partagerSauvegarde(req("/x", { method: "POST" }), params(ligne.id));
    const deux = await partagerSauvegarde(req("/x", { method: "POST" }), params(ligne.id));
    const corps = await un.json();
    expect(corps).toEqual({
      partage: { id: job.id, shareUrl: expect.stringContaining(`/doublage/${job.id}`) },
    });
    expect(await deux.json()).toEqual(corps);
  });

  it("401 pour un partage sans session", async () => {
    jar.token = undefined;
    expect((await partagerSauvegarde(req("/x", { method: "POST" }), params("x"))).status).toBe(401);
  });
});

describe("retrait par la modération", () => {
  it.each(["job", "sauvegarde"])("par l'id %s : partage et sauvegarde coupés, 409", async (cle) => {
    const extrait = await creerExtrait(`retrait-${cle}`);
    const { job, ligne } = await sauvegarde(extrait.id);
    jar.token = tokens.proprio;
    await partagerSauvegarde(req("/x", { method: "POST" }), params(ligne.id));

    const id = cle === "job" ? job.id : ligne.id;
    expect(await getContenuModerationGateway().retirerDoublage(id)).toBe(true);

    expect(await trouverPartagePublic(job.id)).toBeNull();
    expect((await fichierPartage(req("/x"), params(job.id))).status).toBe(404);
    expect((await fichierSauvegarde(req("/x"), params(ligne.id))).status).toBe(404);
    expect((await partagerSauvegarde(req("/x", { method: "POST" }), params(ligne.id))).status).toBe(409);
    expect((await partagerJob(req("/x", { method: "POST" }), params(job.id))).status).toBe(409);
  });

  it("renvoie false pour un id inconnu", async () => {
    expect(await getContenuModerationGateway().retirerDoublage(`${P}-inconnu`)).toBe(false);
  });
});

describe("fichiers", () => {
  it("la purge des jobs épargne les fichiers sauvegardés ou partagés", async () => {
    const extrait = await creerExtrait("purge");
    const { job: garde } = await sauvegarde(extrait.id);
    const orphelin = await jobPret(extrait.id);
    const conserve = (ref: string) => getDoublagePartageStore().fichierConserve(ref);
    expect(await conserve(garde.outputRef!)).toBe(true);
    expect(await conserve(orphelin.outputRef!)).toBe(false);

    // La création d'un doublage déclenche la purge des jobs expirés.
    await getDoublageJobStore().update(garde.id, { expiresAt: new Date(0).toISOString() });
    await getDoublageJobStore().update(orphelin.id, { expiresAt: new Date(0).toISOString() });
    const res = await creerDoublage(
      req("/api/doublages", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          extraitId: extrait.id,
          audioBase64: "AAAA",
          audioMimeType: "audio/webm",
          audioDurationSeconds: 1,
        }),
      })
    );
    expect(res.status).toBe(202);
    jobs.push((await res.json()).job.id);
    expect(await readMediaObject(garde.outputRef!)).not.toBeNull();
    expect(await readMediaObject(orphelin.outputRef!)).toBeNull();
    expect(await pruneExpiredDoublageJobs(getDoublageJobStore())).toBe(0);
  });

  it("refuse (404) de doubler un extrait non publié", async () => {
    const extrait = await creerExtrait("attente", "EN_ATTENTE");
    const res = await creerDoublage(
      req("/api/doublages", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          extraitId: extrait.id,
          audioBase64: "AAAA",
          audioMimeType: "audio/webm",
          audioDurationSeconds: 1,
        }),
      })
    );
    expect(res.status).toBe(404);
  });

  it("la suppression définitive efface les partages, sans compter deux fois un fichier", async () => {
    const extrait = await creerExtrait("suppr");
    const { job, ligne } = await sauvegarde(extrait.id);
    jar.token = tokens.proprio;
    await partagerSauvegarde(req("/x", { method: "POST" }), params(ligne.id));
    const supprimer = vi.fn(async () => {});

    await supprimerExtraitDefinitivement(
      { ...getCatalogueDeps(), fichiers: { delete: supprimer } },
      { extraitId: extrait.id, adminId: `${P}-proprio`, confirmationTitre: extrait.titre }
    );

    expect(await prisma.doublagePartage.findUnique({ where: { id: job.id } })).toBeNull();
    expect(supprimer.mock.calls.filter((c) => c[0 as never] === job.outputRef)).toHaveLength(1);
  });
});
