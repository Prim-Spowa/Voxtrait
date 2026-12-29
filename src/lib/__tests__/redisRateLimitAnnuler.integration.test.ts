// @vitest-environment node
// `annuler` est un script Lua : essayé sur un vrai Redis.
import { afterAll, describe, expect, it } from "vitest";
import Redis from "ioredis";
import { createRedisFixedWindowRateLimiter } from "../redisRateLimit";

const redis = new Redis(process.env.REDIS_URL ?? "redis://127.0.0.1:6379");
const keyPrefix = `ratelimit:test-annuler:${process.pid}-${Date.now()}:`;
const limiteur = createRedisFixedWindowRateLimiter({ limit: 2, windowMs: 60_000, keyPrefix, redis });

afterAll(async () => {
  await limiteur.reset();
  await redis.quit();
});

describe("annuler", () => {
  it("rend une unité sans effacer le compteur ni repousser la fenêtre", async () => {
    await limiteur.check("a");
    await limiteur.check("a");
    await limiteur.annuler("a");
    expect(await redis.get(`${keyPrefix}a`)).toBe("1");
    expect(await redis.pttl(`${keyPrefix}a`)).toBeGreaterThan(0);
    expect((await limiteur.check("a")).allowed).toBe(true);
    expect((await limiteur.check("a")).allowed).toBe(false);
  });

  it("ne crée pas de clé et ne descend pas sous zéro", async () => {
    await limiteur.annuler("absente");
    expect(await redis.exists(`${keyPrefix}absente`)).toBe(0);
    await limiteur.check("b");
    await limiteur.annuler("b");
    await limiteur.annuler("b");
    expect(await redis.get(`${keyPrefix}b`)).toBe("0");
  });
});
