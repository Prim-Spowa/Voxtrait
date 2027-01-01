// @vitest-environment node
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";

// Limite ramenée à 100 octets : 500 Mo ne s'écrivent pas dans un test.
vi.mock("@/lib/importClient", () => ({ MAX_IMPORT_FILE_BYTES: 100 }));

import { PUT } from "../[...ref]/route";
import { signMediaRef } from "@/lib/media/mediaUrlSigning";

let dossier: string;
beforeAll(async () => {
  dossier = await mkdtemp(path.join(tmpdir(), "karim-upload-"));
  vi.stubEnv("MEDIA_STORAGE_DIR", dossier);
});
afterEach(async () => {
  await rm(dossier, { recursive: true, force: true });
});
afterAll(() => vi.unstubAllEnvs());

async function fichiers(): Promise<string[]> {
  const entrees = await readdir(dossier, { recursive: true, withFileTypes: true }).catch(() => []);
  return entrees.filter((e) => e.isFile()).map((e) => e.name);
}

function envoyer(ref: string, tailles: number[], headers: Record<string, string> = {}) {
  const { exp, sig } = signMediaRef(ref, 60);
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const taille of tailles) controller.enqueue(new Uint8Array(taille));
      controller.close();
    },
  });
  const request = new NextRequest(`http://localhost/api/media/upload/x?exp=${exp}&sig=${sig}`, {
    method: "PUT",
    headers,
    body,
    duplex: "half",
  } as ConstructorParameters<typeof NextRequest>[1]);
  return PUT(request, { params: Promise.resolve({ ref: ref.split("/") }) });
}

describe("PUT /api/media/upload (P4)", () => {
  it("écrit un fichier pile à la limite", async () => {
    expect((await envoyer("imports/u1/a", [60, 40])).status).toBe(204);
    expect(await fichiers()).toEqual(["a"]);
  });

  it.each<[string, Record<string, string>]>([
    ["sans Content-Length", {}],
    ["avec un Content-Length faux", { "content-length": "10" }],
    ["avec un Content-Length trop grand", { "content-length": "101" }],
  ])("répond 413 %s, sans rien laisser sur le disque", async (_cas, headers) => {
    const res = await envoyer("imports/u1/a", [60, 41], headers);
    expect(res.status).toBe(413);
    expect(await res.json()).toMatchObject({ code: "FICHIER_TROP_VOLUMINEUX" });
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await fichiers()).toEqual([]);
  });

  it.each([
    "doublages/output/a.mp3",
    "imports/compressed/u1/a.mp4",
    "imports/Compressed/u1/a.mp4",
    "imports/u1/../compressed/u1/a.mp4",
    "imports/compressed./u1/a.mp4",
  ])("refuse (403) l'envoi vers %s, même avec une signature valide", async (ref) => {
    expect((await envoyer(ref, [1])).status).toBe(403);
    expect(await fichiers()).toEqual([]);
  });
});
