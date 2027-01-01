/**
 * Limiteur de débit — ST 4.1 « Inscription », points d'attention : « rate
 * limiting sur l'endpoint pour éviter les abus/bots ».
 *
 * Contrat asynchrone (`RateLimiter`) du limiteur. L'application utilise
 * l'implémentation Redis (`createRedisFixedWindowRateLimiter`,
 * `lib/redisRateLimit.ts`), fournie aux endpoints par
 * `getFixedWindowRateLimiter` (`lib/rateLimiterFactory.ts`). Ce module ne
 * contient que les types.
 */

export interface RateLimitDecision {
  /** `true` si la requête est autorisée (quota non dépassé). */
  allowed: boolean;
  /** Nombre de requêtes encore autorisées dans la fenêtre courante. */
  remaining: number;
  /**
   * Millisecondes avant la réouverture du quota (fin de la fenêtre courante).
   * `0` tant que le quota n'est pas épuisé.
   */
  retryAfterMs: number;
}

export interface RateLimiter {
  /** Enregistre une tentative pour `key` et indique si elle est autorisée. */
  check(key: string): Promise<RateLimitDecision>;
  /** Réinitialise le compteur d'une clé, ou de toutes si `key` est omis (tests). */
  /** Rend l'unité prise par un `check` accepté, sans effacer le compteur. */
  annuler(key: string): Promise<void>;
  reset(key?: string): Promise<void>;
}
