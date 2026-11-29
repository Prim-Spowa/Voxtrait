import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

// ST 12.2 / 12.3 — Testing Library (`asyncWrapper`, utilisé par chaque
// `userEvent.click`/`type`) attend un `setTimeout(0)` pour laisser se vider
// la file des micro-tâches. Il n'avance ce timer lui-même que s'il détecte des
// fake timers *Jest* (global `jest` + `setTimeout.clock`). Sous Vitest, ce
// global n'existe pas : avec `vi.useFakeTimers()`, le `setTimeout(0)` n'est
// jamais exécuté et l'interaction ne rend jamais la main (tests bloqués
// jusqu'au timeout — anciens FANDUB-TEST-1/2). Ce shim expose la seule
// méthode consultée par Testing Library, déléguée aux fake timers de Vitest.
// Sans effet quand les timers sont réels (Testing Library vérifie d'abord
// `setTimeout.clock`, absent dans ce cas).
(globalThis as { jest?: unknown }).jest = {
  advanceTimersByTime: (ms: number) => vi.advanceTimersByTime(ms),
};
