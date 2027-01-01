/**
 * Doublure en mémoire de `lib/rateLimit.ts`, réservée aux tests.
 */

import type {
  RateLimitDecision,
  RateLimiter,
} from "@/lib/rateLimit";

export interface FixedWindowRateLimiterOptions {
  /** Nombre maximal de requêtes autorisées par fenêtre. */
  limit: number;
  /** Durée de la fenêtre en millisecondes. */
  windowMs: number;
  /** Horloge injectable (défaut : `Date.now`). */
  now?: () => number;
}

interface WindowState {
  count: number;
  /** Timestamp (ms) de fin de la fenêtre courante. */
  resetAt: number;
}

/**
 * Crée un limiteur à fenêtre fixe, **en mémoire** (tests unitaires
 * uniquement depuis ST 9.4 — cf. tête de fichier).
 *
 * Choix « fenêtre fixe » plutôt que « fenêtre glissante » / « token bucket » :
 * le plus simple à raisonner et à tester, suffisant pour freiner un script
 * d'inscription en masse. L'effet de bord connu (jusqu'à `2 × limit`
 * requêtes à cheval sur deux fenêtres) est sans conséquence à cette échelle.
 *
 * Signature asynchrone (`Promise`) alignée sur `RateLimiter` bien que
 * l'implémentation reste synchrone en interne : permet d'utiliser exactement
 * le même contrat que `createRedisFixedWindowRateLimiter` côté appelant (les
 * routes ne testent pas quelle implémentation est active).
 */
export function createFixedWindowRateLimiter(
  options: FixedWindowRateLimiterOptions
): RateLimiter {
  const { limit, windowMs } = options;
  const now = options.now ?? (() => Date.now());
  const windows = new Map<string, WindowState>();

  if (!Number.isInteger(limit) || limit < 1) {
    throw new Error(`rateLimit: "limit" doit être un entier >= 1 (reçu : ${limit}).`);
  }
  if (!Number.isFinite(windowMs) || windowMs <= 0) {
    throw new Error(`rateLimit: "windowMs" doit être un nombre > 0 (reçu : ${windowMs}).`);
  }

  return {
    async check(key: string): Promise<RateLimitDecision> {
      const current = now();
      const existing = windows.get(key);

      // Pas de fenêtre en cours, ou fenêtre expirée : on (ré)ouvre.
      if (!existing || current >= existing.resetAt) {
        windows.set(key, { count: 1, resetAt: current + windowMs });
        return { allowed: true, remaining: limit - 1, retryAfterMs: 0 };
      }

      if (existing.count >= limit) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterMs: Math.max(0, existing.resetAt - current),
        };
      }

      existing.count += 1;
      return {
        allowed: true,
        remaining: limit - existing.count,
        retryAfterMs: 0,
      };
    },

    async annuler(key: string): Promise<void> {
      const existing = windows.get(key);
      if (existing && existing.count > 0) existing.count -= 1;
    },

    async reset(key?: string): Promise<void> {
      if (key === undefined) {
        windows.clear();
      } else {
        windows.delete(key);
      }
    },
  };
}
