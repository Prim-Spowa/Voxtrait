// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// ST 1.1 — en-têtes de la bibliothèque publique. Base remplacée le temps du
// test ; le listing lui-même est testé dans `extraits.test.ts`.
vi.mock("@/lib/prisma", () => ({
  prisma: { extrait: { findMany: async () => [], count: async () => 0 } },
}));

import { GET } from "../route";

describe("GET /api/extraits", () => {
  it("n'est jamais mis en cache : une publication doit apparaître à la recherche suivante", async () => {
    const res = await GET(new NextRequest("http://localhost/api/extraits"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });
});
