// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Footer } from "@/components/nav/Footer";

const racine = process.cwd();

describe("pied de page", () => {
  const liens = [...renderToStaticMarkup(<Footer />).matchAll(/href="([^"]+)"/g)].map((m) => m[1]!);

  it("ne liste que les CGU et la demande de retrait", () => {
    expect(liens).toEqual(["/cgu", "/demande-retrait"]);
  });

  it("chaque lien correspond à une page existante", () => {
    for (const lien of liens) expect(existsSync(path.join(racine, "src/app", lien, "page.tsx"))).toBe(true);
  });
});

describe("polices", () => {
  const css = readFileSync(path.join(racine, "src/styles/tokens/fonts.css"), "utf8");
  const urls = [...css.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]!);

  it("ne fait aucune requête tierce", () => {
    expect(css).not.toMatch(/https?:|@import|\/\/fonts/);
    expect(urls.length).toBeGreaterThan(0);
  });

  it("pointe vers des fichiers woff2 présents", () => {
    for (const url of urls) {
      expect(url).toMatch(/^\/fonts\//);
      expect(readFileSync(path.join(racine, "public", url)).subarray(0, 4).toString()).toBe("wOF2");
    }
  });

  it("garde les familles, graisses et licences", () => {
    const faces = [...css.matchAll(/font-family: '([^']+)';[^}]*?font-weight: (\d+)/g)].map((m) => `${m[1]} ${m[2]}`);
    expect([...new Set(faces)].sort()).toEqual([
      "Archivo 400", "Archivo 500", "Archivo 600", "Archivo 700", "Archivo Black 400",
      "JetBrains Mono 400", "JetBrains Mono 500", "JetBrains Mono 700",
    ]);
    for (const nom of ["Archivo", "ArchivoBlack", "JetBrainsMono"]) {
      expect(readFileSync(path.join(racine, `public/fonts/OFL-${nom}.txt`), "utf8")).toContain("SIL OPEN FONT LICENSE");
    }
  });
});
