// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { CorpsTropGrosError, lireCorpsLimite } from "@/lib/corpsLimite";

/** Corps envoyé par morceaux de 10 octets ; compte les morceaux demandés. */
function enFlux(morceaux: number, headers: Record<string, string> = {}) {
  let tires = 0;
  const annule = vi.fn();
  const body = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        if (tires === morceaux) return controller.close();
        tires += 1;
        controller.enqueue(new Uint8Array(10));
      },
      cancel: annule,
    },
    { highWaterMark: 0 }
  );
  const request = new Request("http://localhost/x", {
    method: "POST",
    headers,
    body,
    duplex: "half",
  } as RequestInit);
  return { request, tires: () => tires, annule };
}

describe("lireCorpsLimite (P4)", () => {
  it("rend le corps entier à la limite", async () => {
    expect((await lireCorpsLimite(enFlux(3).request, 30)).length).toBe(30);
  });

  it.each<[string, Record<string, string>]>([
    ["sans Content-Length", {}],
    ["avec un Content-Length faux", { "content-length": "1" }],
  ])("abandonne en cours de réception, %s", async (_cas, headers) => {
    const corps = enFlux(1000, headers);
    await expect(lireCorpsLimite(corps.request, 30)).rejects.toBeInstanceOf(CorpsTropGrosError);
    expect(corps.tires()).toBeLessThan(10);
    expect(corps.annule).toHaveBeenCalled();
  });

  it("refuse sans rien lire un Content-Length au-delà de la limite", async () => {
    const corps = enFlux(3, { "content-length": "31" });
    await expect(lireCorpsLimite(corps.request, 30)).rejects.toBeInstanceOf(CorpsTropGrosError);
    expect(corps.tires()).toBe(0);
  });
});
