// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { clientIp } from "@/lib/requestIp";

const requete = (headers: Record<string, string> = {}) =>
  new NextRequest("http://localhost/api", { headers });

afterEach(() => vi.unstubAllEnvs());

describe("clientIp (P4)", () => {
  it.each(["", "false", "1"])("ignore les en-têtes quand TRUST_PROXY vaut %j", (valeur) => {
    vi.stubEnv("TRUST_PROXY", valeur);
    expect(clientIp(requete({ "x-forwarded-for": "1.2.3.4", "x-real-ip": "5.6.7.8" }))).toBe(
      "direct"
    );
  });

  it("prend la dernière adresse, celle ajoutée par le proxy de confiance", () => {
    vi.stubEnv("TRUST_PROXY", "true");
    expect(clientIp(requete({ "x-forwarded-for": "6.6.6.6, 10.0.0.1" }))).toBe("10.0.0.1");
  });

  it("retombe sur la clé commune sans en-tête", () => {
    vi.stubEnv("TRUST_PROXY", "true");
    expect(clientIp(requete({ "x-real-ip": "5.6.7.8" }))).toBe("direct");
  });
});
