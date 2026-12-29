// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";

const etat = vi.hoisted(() => ({
  session: vi.fn(),
  disponible: vi.fn(),
  enqueue: vi.fn(),
  jobs: new Set<string>(),
  limiteurs: new Map<string, unknown>(),
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/session", () => ({ readActiveSessionFromCookieStore: etat.session }));
vi.mock("@/lib/prisma", () => ({ prisma: { extrait: {} } }));
vi.mock("@/lib/extraits", () => ({
  findExtraitById: vi.fn(),
  findVisibleExtraitById: async () => ({
    id: "e1",
    titre: "T",
    source: "UPLOAD",
    urlSource: "/v.mp4",
  }),
}));
vi.mock("@/lib/media/jobQueues", () => ({
  verifierTraitementDisponible: etat.disponible,
  enqueueDoublageMixJob: etat.enqueue,
}));
vi.mock("@/lib/stores/doublagePartageStore", () => ({ getDoublagePartageStore: () => ({}) }));
vi.mock("@/lib/stores/doublageSauvegardeStore", () => ({ getDoublageSauvegardeStore: () => ({}) }));
vi.mock("@/lib/stores/doublageJobStore", () => ({
  getDoublageJobStore: () => ({
    create: async () => {
      etat.jobs.add("d1");
      return { id: "d1", status: "en_attente", progress: 0 };
    },
    delete: async (id: string) => void etat.jobs.delete(id),
    list: async () => [],
  }),
}));
vi.mock("@/lib/rateLimiterFactory", async () => {
  const { createFixedWindowRateLimiter } = await import("@/lib/__tests__/fakes/rateLimit.fake");
  return {
    getFixedWindowRateLimiter: (nom: string, config: { limit: number; windowMs: number }) => {
      if (!etat.limiteurs.has(nom)) etat.limiteurs.set(nom, createFixedWindowRateLimiter(config));
      return etat.limiteurs.get(nom);
    },
  };
});

import { POST } from "../route";
import { MAX_DOUBLAGE_AUDIO_BYTES } from "@/lib/doublageClient";

const dossier = await mkdtemp(path.join(tmpdir(), "karim-doublage-"));
vi.stubEnv("MEDIA_STORAGE_DIR", dossier);
afterAll(async () => {
  vi.unstubAllEnvs();
  await rm(dossier, { recursive: true, force: true });
});

async function fichiers() {
  const entrees = await readdir(dossier, { recursive: true, withFileTypes: true }).catch(() => []);
  return entrees.filter((e) => e.isFile());
}

const generer = (headers: Record<string, string> = {}) =>
  POST(
    new NextRequest("http://localhost/api/doublages", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify({
        extraitId: "e1",
        audioBase64: "AAAA",
        audioMimeType: "audio/webm",
        audioDurationSeconds: 1,
      }),
    })
  );

function envoyerAudio(octets: number) {
  const form = new FormData();
  form.set("extraitId", "e1");
  form.set("audioDurationSeconds", "1");
  form.set("audio", new Blob([new Uint8Array(octets)], { type: "audio/webm" }), "a.webm");
  return POST(new NextRequest("http://localhost/api/doublages", { method: "POST", body: form }));
}

beforeEach(async () => {
  etat.limiteurs.clear();
  etat.jobs.clear();
  vi.stubEnv("DOUBLAGE_LIMITE_ANONYME", "2");
  vi.stubEnv("DOUBLAGE_LIMITE_COMPTE", "3");
  vi.stubEnv("TRUST_PROXY", "");
  etat.session.mockReset().mockResolvedValue(null);
  etat.disponible.mockReset().mockResolvedValue(undefined);
  etat.enqueue.mockReset().mockResolvedValue(undefined);
  await rm(path.join(dossier, "doublages"), { recursive: true, force: true });
});

describe("POST /api/doublages — débit (P4)", () => {
  it("429 au-delà du seuil anonyme, malgré un x-forwarded-for différent à chaque fois", async () => {
    const statuts = [];
    for (const ip of ["1.1.1.1", "2.2.2.2", "3.3.3.3"]) {
      statuts.push((await generer({ "x-forwarded-for": ip })).status);
    }
    expect(statuts).toEqual([202, 202, 429]);
    const refus = await generer();
    expect(await refus.json()).toMatchObject({ code: "TROP_DE_REQUETES" });
    expect(Number(refus.headers.get("retry-after"))).toBeGreaterThanOrEqual(1);
    expect(await fichiers()).toHaveLength(2);
  });

  it("derrière un proxy de confiance, seule la dernière adresse compte", async () => {
    vi.stubEnv("TRUST_PROXY", "true");
    const depuis = async (xff: string) => (await generer({ "x-forwarded-for": xff })).status;
    expect(await depuis("9.9.9.1, 10.0.0.1")).toBe(202);
    expect(await depuis("9.9.9.2, 10.0.0.1")).toBe(202);
    expect(await depuis("9.9.9.3, 10.0.0.1")).toBe(429);
    expect(await depuis("10.0.0.2")).toBe(202);
  });

  it("applique le quota du compte, distinct du quota anonyme", async () => {
    etat.session.mockResolvedValue({ sub: "u1" });
    const statuts = [];
    for (let i = 0; i < 4; i++) statuts.push((await generer()).status);
    expect(statuts).toEqual([202, 202, 202, 429]);
  });

  it("une panne ne consomme pas le quota", async () => {
    etat.disponible.mockRejectedValue(new Error("coupé"));
    for (let i = 0; i < 3; i++) expect((await generer()).status).toBe(503);
    etat.disponible.mockResolvedValue(undefined);
    expect((await generer()).status).toBe(202);
  });
});

describe("POST /api/doublages — audio trop gros (P4)", () => {
  it.each([
    ["au-delà de la marge du corps", MAX_DOUBLAGE_AUDIO_BYTES + 70 * 1024],
    ["d'un octet", MAX_DOUBLAGE_AUDIO_BYTES + 1],
  ])("413 en multipart %s, avant tout enregistrement", async (_cas, octets) => {
    const res = await envoyerAudio(octets);
    expect(res.status).toBe(413);
    expect(await res.json()).toMatchObject({ code: "FICHIER_TROP_VOLUMINEUX" });
    expect(await fichiers()).toEqual([]);
  });

  it("lit toujours un envoi multipart normal", async () => {
    expect((await envoyerAudio(10)).status).toBe(202);
    expect(await fichiers()).toHaveLength(1);
  });
});

describe("POST /api/doublages — traitement coupé (I3)", () => {
  it("503 sans worker : ni job ni audio", async () => {
    etat.disponible.mockRejectedValue(new Error("aucun worker"));
    expect((await generer()).status).toBe(503);
    expect(etat.jobs.size).toBe(0);
    expect(await fichiers()).toEqual([]);
  });

  it("503 si la mise en file échoue : job et audio retirés", async () => {
    etat.enqueue.mockRejectedValue(new Error("Redis coupé"));
    expect((await generer()).status).toBe(503);
    expect(etat.jobs.size).toBe(0);
    expect(await fichiers()).toEqual([]);
  });
});
