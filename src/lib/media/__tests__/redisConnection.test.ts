// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const { ctor } = vi.hoisted(() => ({ ctor: vi.fn() }));
vi.mock("ioredis", () => ({
  default: class {
    constructor(...args: unknown[]) {
      ctor(...args);
    }
  },
}));

beforeEach(() => {
  vi.resetModules();
  ctor.mockReset();
  const global = globalThis as Record<string, unknown>;
  delete global.redisClient;
  delete global.redisProcessusWorker;
});

describe("options Redis (I3)", () => {
  it("côté web, une commande échoue au bout de 3 s", async () => {
    const { getRedisClient } = await import("@/lib/media/redisConnection");
    getRedisClient();
    expect(ctor.mock.calls[0]![1]).toEqual({ maxRetriesPerRequest: 1, commandTimeout: 3000 });
  });

  it("le worker continue d'attendre, y compris via le client partagé", async () => {
    const { createDedicatedRedisConnection, getRedisClient } = await import(
      "@/lib/media/redisConnection"
    );
    createDedicatedRedisConnection();
    getRedisClient();
    expect(ctor.mock.calls.map((c) => c[1])).toEqual([
      { maxRetriesPerRequest: null },
      { maxRetriesPerRequest: null },
    ]);
  });
});
