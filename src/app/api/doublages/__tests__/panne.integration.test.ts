// @vitest-environment node
/**
 * I3 — Redis coupé puis revenu, sans toucher au Redis partagé : l'application
 * passe par un relais TCP local qu'on ouvre et ferme. Vrais client Redis, files
 * BullMQ, worker, store de jobs et limiteurs ; base simulée.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { connect, createServer, type Server, type Socket } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined, set: () => {} }),
}));
vi.mock("@/lib/prisma", () => ({
  prisma: { extrait: {}, utilisateur: { findFirst: async () => null } },
}));
vi.mock("@/lib/extraits", () => ({
  findExtraitById: vi.fn(),
  findVisibleExtraitById: async () => ({
    id: "e1",
    titre: "T",
    source: "UPLOAD",
    urlSource: "/v.mp4",
  }),
}));

const reel = new URL(process.env.REDIS_URL ?? "redis://127.0.0.1:6379");
const sockets = new Set<Socket>();
let relais: Server;
let port = 0;
let dossier: string;

function ouvrir(): Promise<void> {
  relais = createServer((entrant) => {
    const sortant = connect(Number(reel.port || 6379), reel.hostname);
    for (const s of [entrant, sortant]) {
      sockets.add(s);
      s.on("error", () => {});
      s.on("close", () => {
        entrant.destroy();
        sortant.destroy();
        sockets.delete(s);
      });
    }
    entrant.pipe(sortant).pipe(entrant);
  });
  return new Promise((resolve) => relais.listen(port, "127.0.0.1", () => resolve()));
}

function couper(): Promise<void> {
  const ferme = new Promise<void>((resolve) => relais.close(() => resolve()));
  for (const s of sockets) s.destroy();
  return ferme;
}

let generer: () => Promise<Response>;
let connexion: () => Promise<Response>;
let fermerWorker: (() => Promise<void>) | undefined;

beforeAll(async () => {
  dossier = await mkdtemp(path.join(tmpdir(), "karim-panne-"));
  // Réserve un port libre, puis le laisse fermé : « adresse Redis inexistante ».
  await ouvrir();
  port = (relais.address() as { port: number }).port;
  await couper();
  vi.stubEnv("REDIS_URL", `redis://127.0.0.1:${port}/2`);
  vi.stubEnv("MEDIA_STORAGE_DIR", dossier);

  const doublages = await import("../route");
  const login = await import("../../auth/login/route");
  generer = () =>
    doublages.POST(
      new NextRequest("http://localhost/api/doublages", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          extraitId: "e1",
          audioBase64: "AAAA",
          audioMimeType: "audio/webm",
          audioDurationSeconds: 1,
        }),
      })
    );
  connexion = () =>
    login.POST(
      new NextRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: "a@exemple.test", password: "Motdepasse-1" }),
      })
    );
});

afterAll(async () => {
  await fermerWorker?.();
  const { getRedisClient } = await import("@/lib/media/redisConnection");
  getRedisClient().disconnect();
  if (relais.listening) await couper();
  vi.unstubAllEnvs();
  await rm(dossier, { recursive: true, force: true });
});

async function panne(action: () => Promise<Response>) {
  const debut = Date.now();
  const res = await action();
  expect(res.status).toBe(503);
  expect(await res.json()).toMatchObject({ code: "SERVICE_INDISPONIBLE" });
  expect(Date.now() - debut).toBeLessThan(5000);
}

/** Réessaie comme le ferait un visiteur, le temps que la connexion revienne. */
async function retablissement(action: () => Promise<Response>, attendu: number) {
  await expect
    .poll(async () => (await action()).status, { timeout: 10_000, interval: 500 })
    .toBe(attendu);
}

const audios = () => readdir(path.join(dossier, "doublages/audio")).catch(() => [] as string[]);

describe("Redis coupé puis revenu (I3)", () => {
  it("répond vite 503, puis réussit sans redémarrage, deux fois de suite", async () => {
    await panne(generer);
    await panne(connexion);
    expect(await audios()).toEqual([]);

    await ouvrir();
    const { Worker } = await import("bullmq");
    const { default: Redis } = await import("ioredis");
    const { DOUBLAGE_MIX_QUEUE_NAME } = await import("@/lib/media/jobQueues");
    // Connexion directe au vrai Redis (base 2) : ce worker n'est jamais coupé.
    const lien = new Redis({
      host: reel.hostname,
      port: Number(reel.port || 6379),
      db: 2,
      maxRetriesPerRequest: null,
    });
    const worker = new Worker(DOUBLAGE_MIX_QUEUE_NAME, async () => {}, { connection: lien });
    await worker.waitUntilReady();
    fermerWorker = async () => {
      await worker.close();
      await lien.quit();
    };

    await retablissement(generer, 202);
    await retablissement(connexion, 401); // identifiants inconnus : la route répond.

    await couper();
    const avant = (await audios()).length;
    await panne(generer);
    await panne(connexion);
    expect((await audios()).length).toBe(avant);

    await ouvrir();
    await retablissement(generer, 202);
    await retablissement(connexion, 401);
  }, 60_000);
});
