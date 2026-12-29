// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

// Qui peut lire quoi après un retrait, une mise en attente ou une suspension :
// vraie base, vrai store de jobs Redis, vrais fichiers temporaires.

const jar = vi.hoisted(() => ({ token: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => (jar.token ? { value: jar.token } : undefined),
    set: () => {},
  }),
}));

import { writeMediaObjectFromBuffer } from "@/lib/media/localMediaStore";
import { createLocalSignedUrlIssuer } from "@/lib/media/localObjectStorageAdapters";
import { prisma } from "@/lib/prisma";
import { issueSession } from "@/lib/session";
import { setSessionStoreForTests } from "@/lib/sessionStore";
import { getDoublageJobStore } from "@/lib/stores/doublageJobStore";
import { getDoublageSauvegardeStore } from "@/lib/stores/doublageSauvegardeStore";
import { chargerHistoriqueDoublages, sauvegarderDoublage } from "@/lib/doublageSauvegarde";
import { trouverPartagePublic } from "@/lib/doublagePartage";
import { createInMemorySessionStore } from "@/lib/__tests__/fakes/sessionStore.fake";
import { GET as sessionCourante } from "../../auth/session/route";
import { POST as deconnexion } from "../../auth/logout/route";
import { POST as partagerJob } from "../../doublages/[id]/partage/route";
import { POST as sauvegarder } from "../../doublages/[id]/sauvegarder/route";
import { GET as fichierPartage } from "../../doublages/partages/[id]/fichier/route";
import { GET as fichierSauvegarde } from "../../doublages/sauvegardes/[id]/fichier/route";
import { POST as partagerSauvegarde } from "../../doublages/sauvegardes/[id]/partage/route";
import { GET as fiche } from "../../extraits/[id]/route";
import { GET as script } from "../../extraits/[id]/script/route";
import { GET as telecharger } from "../download/[...ref]/route";
import { GET as lire } from "../play/[...ref]/route";

const P = `it-visibilite-${Date.now()}`;
const COMPTES = { importeur: "UTILISATEUR", tiers: "UTILISATEUR", modo: "MODERATEUR" } as const;
type Compte = keyof typeof COMPTES | "visiteur";
type Statut = "VALIDE" | "EN_ATTENTE" | "REJETE" | "RETRAIT_MODERATION" | "RETRAIT_AYANT_DROIT" | "RETRAIT_ADMIN";

const tokens: Record<string, string> = {};
const jobs: string[] = [];
let dossier: string;
let dossierAvant: string | undefined;

const en = (compte: Compte) => {
  jar.token = compte === "visiteur" ? undefined : tokens[compte];
};
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const req = (url: string, init?: ConstructorParameters<typeof NextRequest>[1]) =>
  new NextRequest(`http://localhost${url}`, init);
const refExtrait = (suffixe: string) => `imports/${P}/${suffixe}.mp4`;

const lireMedia = (ref: string, headers?: Record<string, string>) =>
  lire(req(`/api/media/play/${ref}`, { headers }), {
    params: Promise.resolve({ ref: ref.split("/") }),
  });
const lirePartage = (id: string) => fichierPartage(req("/f"), params(id));

async function creerExtrait(suffixe: string, statut: Statut) {
  await writeMediaObjectFromBuffer(refExtrait(suffixe), Buffer.from("0123456789"));
  return prisma.extrait.create({
    data: {
      id: `${P}-${suffixe}`,
      titre: suffixe,
      origine: "FR",
      type: "FILM",
      source: "UPLOAD",
      urlSource: `/api/media/play/${refExtrait(suffixe)}`,
      statut,
      importeParId: `${P}-importeur`,
    },
  });
}

const changerStatut = (id: string, statut: Statut) =>
  prisma.extrait.update({ where: { id }, data: { statut } });

/** Job `pret` dans Redis, avec son fichier et son lien de téléchargement signé. */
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
  const pret = await store.update(job.id, { status: "pret", outputRef, downloadUrl: url, expiresAt });
  const lienSigne = () =>
    telecharger(req(url), { params: Promise.resolve({ ref: outputRef.split("/") }) });
  return { ...pret, lienSigne };
}

/** Sauvegarde du tiers, partagée. */
async function doublagePartage(extraitId: string) {
  const job = await jobPret(extraitId);
  const ligne = await sauvegarderDoublage(getDoublageSauvegardeStore(), {
    job,
    utilisateurId: `${P}-tiers`,
  });
  en("tiers");
  expect((await partagerSauvegarde(req("/p", { method: "POST" }), params(ligne.id))).status).toBe(200);
  return { job, ligne };
}

beforeAll(async () => {
  dossier = await mkdtemp(path.join(tmpdir(), "voxtrait-visibilite-"));
  dossierAvant = process.env.MEDIA_STORAGE_DIR;
  process.env.MEDIA_STORAGE_DIR = dossier;
  setSessionStoreForTests(createInMemorySessionStore());
  for (const [nom, role] of Object.entries(COMPTES)) {
    const id = `${P}-${nom}`;
    await prisma.utilisateur.create({
      data: {
        id,
        email: `${id}@example.test`,
        motDePasseHash: "not-a-real-hash",
        nom: "Test",
        prenom: nom,
        age: 30,
        role,
      },
    });
    tokens[nom] = (await issueSession(id)).token;
  }
});

afterAll(async () => {
  for (const id of jobs) await getDoublageJobStore().delete(id);
  await prisma.doublagePartage.deleteMany({ where: { extraitId: { startsWith: P } } });
  await prisma.utilisateur.deleteMany({ where: { id: { startsWith: P } } });
  await prisma.extrait.deleteMany({ where: { id: { startsWith: P } } });
  setSessionStoreForTests(undefined);
  if (dossierAvant === undefined) delete process.env.MEDIA_STORAGE_DIR;
  else process.env.MEDIA_STORAGE_DIR = dossierAvant;
  await rm(dossier, { recursive: true, force: true });
});

describe("média d'extrait", () => {
  it.each<[Statut, Record<Compte, number>]>([
    ["VALIDE", { visiteur: 200, tiers: 200, importeur: 200, modo: 200 }],
    ["EN_ATTENTE", { visiteur: 404, tiers: 404, importeur: 200, modo: 200 }],
    ["REJETE", { visiteur: 404, tiers: 404, importeur: 200, modo: 200 }],
    ["RETRAIT_MODERATION", { visiteur: 404, tiers: 404, importeur: 404, modo: 200 }],
    ["RETRAIT_AYANT_DROIT", { visiteur: 404, tiers: 404, importeur: 404, modo: 200 }],
    ["RETRAIT_ADMIN", { visiteur: 404, tiers: 404, importeur: 404, modo: 200 }],
  ])("%s", async (statut, attendu) => {
    await creerExtrait(`media-${statut}`, statut);
    for (const [compte, code] of Object.entries(attendu)) {
      en(compte as Compte);
      const res = await lireMedia(refExtrait(`media-${statut}`));
      expect([compte, res.status]).toEqual([compte, code]);
      expect(res.headers.get("cache-control")).toBe("private, no-store");
    }
  });

  it("garde la lecture par plages, sans cache", async () => {
    await creerExtrait("plage", "EN_ATTENTE");
    en("modo");
    const res = await lireMedia(refExtrait("plage"), { range: "bytes=2-5" });
    expect(res.status).toBe(206);
    expect(res.headers.get("content-range")).toBe("bytes 2-5/10");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(await res.text()).toBe("2345");

    const hors = await lireMedia(refExtrait("plage"), { range: "bytes=20-" });
    expect(hors.status).toBe(416);
    expect(hors.headers.get("cache-control")).toBe("private, no-store");
  });

  it("ne sert pas un fichier qui n'appartient à aucun extrait", async () => {
    await writeMediaObjectFromBuffer(refExtrait("orphelin"), Buffer.from("x"));
    en("modo");
    expect((await lireMedia(refExtrait("orphelin"))).status).toBe(404);
  });

  it("refuse l'importeur dès qu'il est suspendu", async () => {
    await creerExtrait("suspension", "EN_ATTENTE");
    const where = { id: `${P}-importeur` };
    en("importeur");
    expect((await lireMedia(refExtrait("suspension"))).status).toBe(200);
    await prisma.utilisateur.update({ where, data: { statut: "SUSPENDU" } });
    expect((await lireMedia(refExtrait("suspension"))).status).toBe(404);
    expect(await (await sessionCourante()).json()).toEqual({ utilisateur: null });
    await prisma.utilisateur.update({ where, data: { statut: "ACTIF" } });
    expect((await lireMedia(refExtrait("suspension"))).status).toBe(200);
  });
});

describe("après le retrait d'un extrait", () => {
  it("son doublage partagé, ses fichiers, sa fiche et son script répondent 404", async () => {
    const extrait = await creerExtrait("retire", "VALIDE");
    const { job, ligne } = await doublagePartage(extrait.id);
    en("visiteur");
    expect((await lirePartage(job.id)).status).toBe(200);
    expect((await job.lienSigne()).status).toBe(200);
    expect((await script(req("/s"), params(extrait.id))).status).toBe(200);

    await changerStatut(extrait.id, "RETRAIT_AYANT_DROIT");

    for (const res of [
      await lireMedia(refExtrait("retire")),
      await lirePartage(job.id),
      await job.lienSigne(),
      await fiche(req("/e"), params(extrait.id)),
      await script(req("/s"), params(extrait.id)),
    ]) {
      expect(res.status).toBe(404);
      expect(res.headers.get("cache-control")).toBe("private, no-store");
    }
    expect(await trouverPartagePublic(job.id)).toBeNull();

    // Le modérateur garde le fichier partagé ; le propriétaire, sa sauvegarde.
    en("modo");
    expect((await lirePartage(job.id)).status).toBe(200);
    en("tiers");
    expect((await fichierSauvegarde(req("/f"), params(ligne.id))).status).toBe(200);
    expect((await partagerSauvegarde(req("/p", { method: "POST" }), params(ligne.id))).status).toBe(409);
    expect((await partagerJob(req("/p", { method: "POST" }), params(job.id))).status).toBe(409);
  });

  it("un lien signé jamais sauvegardé ni partagé tombe aussi", async () => {
    const extrait = await creerExtrait("lien-seul", "VALIDE");
    const job = await jobPret(extrait.id);
    expect((await job.lienSigne()).status).toBe(200);
    await changerStatut(extrait.id, "RETRAIT_MODERATION");
    expect((await job.lienSigne()).status).toBe(404);
  });
});

describe("historique : disponibilité", () => {
  it("distingue disponible, extrait retiré et doublage retiré (qui prime)", async () => {
    const utilisateurId = `${P}-tiers`;
    const historique = async () => {
      const { items } = await chargerHistoriqueDoublages(getDoublageSauvegardeStore(), {
        utilisateurId,
        page: 1,
        pageSize: 50,
        resolveExtrait: async () => null,
      });
      return new Map(items.map((i) => [i.id, i.disponibilite]));
    };
    const extrait = await creerExtrait("historique", "VALIDE");
    const garde = await doublagePartage(extrait.id);
    const partageRetire = await doublagePartage(extrait.id);
    const sauvegardeRetiree = await doublagePartage(extrait.id);
    await prisma.doublagePartage.update({
      where: { id: partageRetire.job.id },
      data: { statutModeration: "RETRAIT_MODERATION" },
    });
    await prisma.doublage.update({
      where: { id: sauvegardeRetiree.ligne.id },
      data: { statutModeration: "RETRAIT_MODERATION" },
    });

    let etats = await historique();
    expect(etats.get(garde.ligne.id)).toBe("DISPONIBLE");
    expect(etats.get(partageRetire.ligne.id)).toBe("DOUBLAGE_RETIRE");
    expect(etats.get(sauvegardeRetiree.ligne.id)).toBe("DOUBLAGE_RETIRE");

    await changerStatut(extrait.id, "EN_ATTENTE");
    etats = await historique();
    expect(etats.get(garde.ligne.id)).toBe("EXTRAIT_RETIRE");
    expect(etats.get(partageRetire.ligne.id)).toBe("DOUBLAGE_RETIRE");

    await prisma.extrait.delete({ where: { id: extrait.id } });
    expect((await historique()).get(garde.ligne.id)).toBe("EXTRAIT_RETIRE");
  });
});

describe("session illisible", () => {
  it("répond 503, sans déconnecter ni partager anonymement", async () => {
    const extrait = await creerExtrait("panne", "VALIDE");
    const job = await jobPret(extrait.id);
    en("tiers");
    const panne = createInMemorySessionStore();
    panne.isActive = async () => {
      throw new Error("Redis coupé");
    };
    panne.revoke = panne.isActive as unknown as typeof panne.revoke;
    setSessionStoreForTests(panne);
    try {
      for (const res of [
        await sessionCourante(),
        await deconnexion(),
        await partagerJob(req("/p", { method: "POST" }), params(job.id)),
        await sauvegarder(req("/s", { method: "POST" }), params(job.id)),
        await fichierSauvegarde(req("/f"), params("inconnu")),
      ]) {
        expect(res.status).toBe(503);
        expect(res.headers.get("retry-after")).toBe("5");
        expect((await res.json()).code).toBe("SERVICE_INDISPONIBLE");
      }
      expect(await prisma.doublagePartage.findUnique({ where: { id: job.id } })).toBeNull();
    } finally {
      setSessionStoreForTests(createInMemorySessionStore());
    }
  });
});
