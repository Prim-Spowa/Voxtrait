import { describe, expect, it } from "vitest";
import { adresseService } from "../adresseService.mjs";

describe("adresseService", () => {
  it("lit l'hôte et un port différent du port habituel", () => {
    expect(adresseService("redis://cache.local:6390/2", 6379)).toEqual({ hote: "cache.local", port: 6390 });
  });

  it("applique le port par défaut quand l'URL n'en donne pas", () => {
    expect(adresseService("rediss://:secret@cache.local", 6379)).toEqual({ hote: "cache.local", port: 6379 });
  });

  it("retire les crochets d'une adresse IPv6", () => {
    expect(adresseService("redis://[::1]:6390", 6379)).toEqual({ hote: "::1", port: 6390 });
  });

  it.each([undefined, "", "pas une url", "localhost:6379", "redis://h:99999"])(
    "rend null pour %s",
    (valeur) => {
      expect(adresseService(valeur, 6379)).toBeNull();
    },
  );
});
