import { beforeEach, describe, expect, it, vi } from "vitest";

const { addMock, queueCtorMock, workersMock } = vi.hoisted(() => ({
  addMock: vi.fn(),
  workersMock: vi.fn(),
  queueCtorMock: vi.fn(),
}));

vi.mock("bullmq", () => ({
  Queue: class {
    constructor(...args: unknown[]) {
      queueCtorMock(...args);
    }
    add = addMock;
    getWorkersCount = workersMock;
  },
}));

vi.mock("@/lib/media/redisConnection", () => ({
  getRedisClient: () => ({ fake: "redis-client" }),
}));

describe("jobQueues", () => {
  beforeEach(() => {
    vi.resetModules();
    addMock.mockReset();
    queueCtorMock.mockReset();
    // Les files sont mises en cache sur `globalThis` (cf. `jobQueues.ts`,
    // même pattern que `src/lib/prisma.ts`) : `vi.resetModules()` ne
    // réinitialise pas `globalThis`, donc chaque test repart d'un état propre
    // en supprimant explicitement les entrées posées par le test précédent.
    delete (globalThis as Record<string, unknown>).importCompressionQueue;
    delete (globalThis as Record<string, unknown>).doublageMixQueue;
  });

  it("enqueueImportCompressionJob ajoute un job { jobId } à la file d'import", async () => {
    const { enqueueImportCompressionJob, IMPORT_COMPRESSION_QUEUE_NAME } = await import(
      "@/lib/media/jobQueues"
    );
    await enqueueImportCompressionJob("import-42");
    expect(queueCtorMock).toHaveBeenCalledWith(
      IMPORT_COMPRESSION_QUEUE_NAME,
      expect.objectContaining({ connection: { fake: "redis-client" } })
    );
    expect(addMock).toHaveBeenCalledWith("compress", { jobId: "import-42" });
  });

  it("enqueueDoublageMixJob ajoute un job { jobId } à la file de mixage", async () => {
    const { enqueueDoublageMixJob, DOUBLAGE_MIX_QUEUE_NAME } = await import(
      "@/lib/media/jobQueues"
    );
    await enqueueDoublageMixJob("doublage-7");
    expect(queueCtorMock).toHaveBeenCalledWith(
      DOUBLAGE_MIX_QUEUE_NAME,
      expect.objectContaining({ connection: { fake: "redis-client" } })
    );
    expect(addMock).toHaveBeenCalledWith("mix", { jobId: "doublage-7" });
  });

  it("réutilise la même instance de file entre deux appels (singleton globalThis)", async () => {
    const { getImportCompressionQueue } = await import("@/lib/media/jobQueues");
    const first = getImportCompressionQueue();
    const second = getImportCompressionQueue();
    expect(first).toBe(second);
    expect(queueCtorMock).toHaveBeenCalledTimes(1);
  });

  it("accepte la file quand un worker l'écoute, la refuse sans worker (I3)", async () => {
    const { verifierTraitementDisponible, TraitementIndisponibleError } = await import(
      "@/lib/media/jobQueues"
    );
    workersMock.mockResolvedValueOnce(1).mockResolvedValueOnce(0);
    await expect(verifierTraitementDisponible("doublage")).resolves.toBeUndefined();
    await expect(verifierTraitementDisponible("doublage")).rejects.toBeInstanceOf(
      TraitementIndisponibleError
    );
  });

  it("abandonne au bout de 3 s une file qui ne répond pas, sans la recréer", async () => {
    const jobQueues = await import("@/lib/media/jobQueues");
    vi.useFakeTimers();
    try {
      addMock.mockReturnValue(new Promise(() => {}));
      const refus = expect(jobQueues.enqueueDoublageMixJob("d-1")).rejects.toBeInstanceOf(
        jobQueues.TraitementIndisponibleError
      );
      await vi.advanceTimersByTimeAsync(jobQueues.DELAI_FILE_MS);
      await refus;
    } finally {
      vi.useRealTimers();
    }
    jobQueues.getDoublageMixQueue();
    expect(queueCtorMock).toHaveBeenCalledTimes(1);
  });

  it("recrée la file après un échec, pour repartir sans redémarrage", async () => {
    const jobQueues = await import("@/lib/media/jobQueues");
    addMock.mockRejectedValueOnce(new Error("connexion perdue")).mockResolvedValue(undefined);
    await expect(jobQueues.enqueueImportCompressionJob("i-1")).rejects.toBeInstanceOf(
      jobQueues.TraitementIndisponibleError
    );
    await expect(jobQueues.enqueueImportCompressionJob("i-1")).resolves.toBeUndefined();
    expect(queueCtorMock).toHaveBeenCalledTimes(2);
  });
});
