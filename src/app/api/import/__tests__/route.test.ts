// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { access, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";

// Vrai `ffprobe`, vrais fichiers ; session, files et store de jobs simulés.
const etat = vi.hoisted(() => ({
  access: vi.fn(),
  disponible: vi.fn(),
  enqueue: vi.fn(),
  debit: vi.fn(),
  jobs: new Map<string, unknown>(),
}));
vi.mock("@/lib/importAuth", () => ({ resolveImportAccess: etat.access }));
vi.mock("@/lib/media/jobQueues", () => ({
  verifierTraitementDisponible: etat.disponible,
  enqueueImportCompressionJob: etat.enqueue,
}));
vi.mock("@/lib/rateLimiterFactory", () => ({
  getFixedWindowRateLimiter: () => ({ check: etat.debit }),
}));
vi.mock("@/lib/stores/importJobStore", () => ({
  getImportJobStore: () => ({
    create: async (input: unknown) => {
      etat.jobs.set("j1", input);
      return { id: "j1", status: "en_attente", progress: 0, input };
    },
    delete: async (id: string) => void etat.jobs.delete(id),
    list: async () => [],
  }),
}));

import { POST as finaliser } from "../route";
import { POST as preparer } from "../upload-url/route";
import { writeMediaObjectFromBuffer } from "@/lib/media/localMediaStore";
import { runFfmpeg } from "@/lib/media/ffmpegProcess";

const dossier = await mkdtemp(path.join(tmpdir(), "karim-import-"));
vi.stubEnv("MEDIA_STORAGE_DIR", dossier);
afterAll(async () => {
  vi.unstubAllEnvs();
  await rm(dossier, { recursive: true, force: true });
});

const REF = "imports/u1/src-1";
const existe = (ref: string) =>
  access(path.join(dossier, ref)).then(
    () => true,
    () => false
  );
const poster = (url: string, corps: unknown) =>
  new NextRequest(`http://localhost${url}`, { method: "POST", body: JSON.stringify(corps) });
const importer = (objectRef = REF) =>
  finaliser(
    poster("/api/import", {
      objectRef,
      titre: "Ma scène",
      origine: "FR",
      type: "FILM",
      certifieDroits: true,
    })
  );
const demanderUrl = (sizeBytes: number) =>
  preparer(
    poster("/api/import/upload-url", { filename: "a.mp4", contentType: "video/mp4", sizeBytes })
  );

async function vraieVideo() {
  const sortie = path.join(dossier, "vraie.mp4");
  const source = "color=c=black:s=64x64:d=1";
  await runFfmpeg(["-y", "-f", "lavfi", "-i", source, "-pix_fmt", "yuv420p", sortie]);
  await writeMediaObjectFromBuffer(REF, await readFile(sortie));
}

async function attendre503(res: Response) {
  expect(res.status).toBe(503);
  expect(res.headers.get("retry-after")).toBe("5");
  expect(await res.json()).toEqual({
    error: "Le service est momentanément indisponible. Réessayez dans un instant.",
    code: "SERVICE_INDISPONIBLE",
  });
}

beforeEach(() => {
  etat.jobs.clear();
  etat.access.mockReset().mockResolvedValue({ ok: true, utilisateurId: "u1" });
  etat.disponible.mockReset().mockResolvedValue(undefined);
  etat.enqueue.mockReset().mockResolvedValue(undefined);
  etat.debit.mockReset().mockResolvedValue({ allowed: true, remaining: 1, retryAfterMs: 0 });
});

describe("POST /api/import", () => {
  it("accepte une vraie vidéo", async () => {
    await vraieVideo();
    expect((await importer()).status).toBe(202);
    expect(etat.jobs.size).toBe(1);
    expect(await existe(REF)).toBe(true);
  });

  it.each([
    ["du texte", Buffer.from("ceci n'est pas une vidéo")],
    ["un fichier vide", Buffer.alloc(0)],
  ])("refuse (422) %s avec le message exact et supprime le fichier (C1)", async (_cas, contenu) => {
    await writeMediaObjectFromBuffer(REF, contenu);
    const res = await importer();
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({
      error: "Le format réel du fichier n'est pas une vidéo prise en charge.",
    });
    expect(await existe(REF)).toBe(false);
    expect(etat.jobs.size).toBe(0);
  });

  it("répond 404 pour le fichier d'un autre compte et le laisse en place", async () => {
    await writeMediaObjectFromBuffer("imports/u2/src", Buffer.from("x"));
    expect((await importer("imports/u2/src")).status).toBe(404);
    expect(await existe("imports/u2/src")).toBe(true);
  });

  it("503 sans worker : ni job ni fichier", async () => {
    await writeMediaObjectFromBuffer(REF, Buffer.from("x"));
    etat.disponible.mockRejectedValue(new Error("aucun worker"));
    await attendre503(await importer());
    expect(etat.jobs.size).toBe(0);
    expect(await existe(REF)).toBe(false);
  });

  it("503 si la mise en file échoue : le job créé est retiré", async () => {
    await vraieVideo();
    etat.enqueue.mockRejectedValue(new Error("Redis coupé"));
    await attendre503(await importer());
    expect(etat.jobs.size).toBe(0);
    expect(await existe(REF)).toBe(false);
  });

  it("503, jamais 401, si la session ne peut pas être lue", async () => {
    etat.access.mockRejectedValue(new Error("Redis coupé"));
    await attendre503(await importer());
  });
});

describe("POST /api/import/upload-url", () => {
  it("413 au-delà de 500 Mo annoncés, 200 à la limite", async () => {
    const max = 500 * 1024 * 1024;
    const res = await demanderUrl(max + 1);
    expect(res.status).toBe(413);
    expect(await res.json()).toMatchObject({ code: "FICHIER_TROP_VOLUMINEUX" });
    expect((await demanderUrl(max)).status).toBe(200);
  });

  it("429 avec Retry-After d'au moins 1 s", async () => {
    etat.debit.mockResolvedValue({ allowed: false, remaining: 0, retryAfterMs: 0 });
    const res = await demanderUrl(10);
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("1");
    expect(await res.json()).toMatchObject({ code: "TROP_DE_REQUETES" });
  });

  it("503 avant tout envoi quand le traitement est coupé", async () => {
    etat.disponible.mockRejectedValue(new Error("aucun worker"));
    await attendre503(await demanderUrl(10));
  });
});
