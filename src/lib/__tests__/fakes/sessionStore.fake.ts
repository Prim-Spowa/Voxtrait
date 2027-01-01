/**
 * Doublure en mémoire de `lib/sessionStore.ts`, réservée aux tests.
 */

import type {
  SessionStore,
} from "@/lib/sessionStore";

/**
 * Implémentation en mémoire, réservée aux tests unitaires (injectée via
 * `setSessionStoreForTests`) — une `Map` `jti → expiration`, même principe que
 * `createFixedWindowRateLimiter` (`rateLimit.fake.ts`).
 */
export function createInMemorySessionStore(now: () => number = () => Date.now()): SessionStore {
  const sessions = new Map<string, number>();

  return {
    async register(jti, _userId, ttlSeconds) {
      sessions.set(jti, now() + ttlSeconds * 1000);
    },
    async isActive(jti) {
      const expiresAt = sessions.get(jti);
      if (expiresAt === undefined) return false;
      if (expiresAt <= now()) {
        sessions.delete(jti);
        return false;
      }
      return true;
    },
    async revoke(jti) {
      sessions.delete(jti);
    },
  };
}
