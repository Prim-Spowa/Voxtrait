// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// Validation des imports sur une vraie base Postgres (`DATABASE_URL`) : routes,
// gardes d'accès et transaction réels ; seuls le cookie et le store de session
// sont simulés.

// `jar.requete` isole le jeton de chaque requête, y compris quand deux
// décisions s'exécutent en même temps.
const jar = vi.hoisted(() => {
  const { AsyncLocalStorage } = require("node:async_hooks") as typeof import("node:async_hooks");
  return { token: undefined as string | undefined, requete: new AsyncLocalStorage<string>() };
});
vi.mock("next/headers", () => ({
  cookies: async () => {
    const token = jar.requete.getStore() ?? jar.token;
    return { get: () => (token ? { value: token } : undefined) };
  },
}));

import { GET as listerPublic } from "@/app/api/extraits/route";
import { publierImport } from "@/lib/catalogueAdmin";
import { prisma } from "@/lib/prisma";
import { issueSession } from "@/lib/session";
import { setSessionStoreForTests } from "@/lib/sessionStore";
import { getCatalogueDeps } from "@/lib/stores/catalogueDeps";
import { GET } from "../route";
import { POST } from "../[id]/route";
import { createInMemorySessionStore } from "@/lib/__tests__/fakes/sessionStore.fake";

const P = `it-decision-${Date.now()}`;
const comptes = { modo: `${P}-modo`, modo2: `${P}-modo2`, standard: `${P}-std` };
const tokens: Record<string, string> = {};
let n = 0;

async function creerImport() {
  const id = `${P}-e${++n}`;
  await prisma.extrait.create({
    data: {
      id,
      titre: id,
      origine: "FR",
      type: "FILM",
      source: "UPLOAD",
      urlSource: `/api/media/play/imports/${id}.mp4`,
      statut: "EN_ATTENTE",
    },
  });
  return id;
}

function decider(id: string, body: unknown, token: string | undefined = tokens.modo) {
  return jar.requete.run(token, () =>
    POST(
      new Request(`http://localhost/api/admin/imports/${id}`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
      { params: Promise.resolve({ id }) }
    )
  );
}

async function visibles(q: string): Promise<string[]> {
  const res = await listerPublic(new NextRequest(`http://localhost/api/extraits?q=${q}`));
  return (await res.json()).items.map((e: { id: string }) => e.id);
}

const statut = async (id: string) =>
  (await prisma.extrait.findUnique({ where: { id } }))?.statut;
const journal = (id: string) => prisma.decisionModeration.findMany({ where: { contenuId: id } });

beforeAll(async () => {
  setSessionStoreForTests(createInMemorySessionStore());
  for (const [nom, id] of Object.entries(comptes)) {
    await prisma.utilisateur.create({
      data: {
        id,
        email: `${id}@example.test`,
        motDePasseHash: "not-a-real-hash",
        nom: "Test",
        prenom: nom,
        age: 30,
        role: nom === "standard" ? "UTILISATEUR" : "MODERATEUR",
      },
    });
    tokens[nom] = (await issueSession(id)).token;
  }
});

beforeEach(() => {
  jar.token = undefined;
});

afterAll(async () => {
  await prisma.decisionModeration.deleteMany({ where: { contenuId: { startsWith: P } } });
  await prisma.extrait.deleteMany({ where: { id: { startsWith: P } } });
  await prisma.utilisateur.deleteMany({ where: { id: { startsWith: P } } });
  setSessionStoreForTests(undefined);
});

describe("décision sur un import (base réelle)", () => {
  it("un extrait validé sort dans la liste publique, un rejeté n'y sort pas", async () => {
    const valide = await creerImport();
    const rejete = await creerImport();
    expect(await visibles(P)).toEqual([]);

    expect((await decider(valide, { decision: "PUBLIER" })).status).toBe(200);
    expect((await decider(rejete, { decision: "REFUSER", motif: "Son inaudible" })).status).toBe(200);

    const liste = await visibles(P);
    expect(liste).toContain(valide);
    expect(liste).not.toContain(rejete);
    expect(await journal(valide)).toMatchObject([
      { action: "PUBLICATION_IMPORT", moderateurId: comptes.modo },
    ]);
    expect(await journal(rejete)).toMatchObject([
      { action: "REFUS_IMPORT", commentaire: "Son inaudible" },
    ]);
  });

  it("401 sans session, 403 pour un compte standard, sans rien modifier", async () => {
    const id = await creerImport();
    jar.token = undefined;
    expect((await GET()).status).toBe(401);
    expect((await decider(id, { decision: "PUBLIER" }, "faux")).status).toBe(401);
    jar.token = tokens.standard;
    expect((await GET()).status).toBe(403);
    expect((await decider(id, { decision: "PUBLIER" }, tokens.standard)).status).toBe(403);
    expect(await statut(id)).toBe("EN_ATTENTE");
    expect(await journal(id)).toEqual([]);
  });

  it("404 pour un extrait inconnu, 409 pour un extrait déjà traité", async () => {
    expect((await decider(`${P}-absent`, { decision: "PUBLIER" })).status).toBe(404);
    const id = await creerImport();
    await decider(id, { decision: "PUBLIER" });
    expect((await decider(id, { decision: "REFUSER", motif: "Trop tard" })).status).toBe(409);
    expect(await statut(id)).toBe("VALIDE");
    expect(await journal(id)).toHaveLength(1);
  });

  it("deux modérateurs simultanés : une seule décision, un 409, une ligne au journal", async () => {
    for (let essai = 0; essai < 5; essai++) {
      const id = await creerImport();
      const a = decider(id, { decision: "PUBLIER" }, tokens.modo);
      const b = decider(id, { decision: "REFUSER", motif: "Doublon" }, tokens.modo2);
      const statuts = (await Promise.all([a, b])).map((r) => r.status).sort();
      expect(statuts).toEqual([200, 409]);
      const [ligne, ...autres] = await journal(id);
      expect(autres).toEqual([]);
      // La ligne au journal correspond au gagnant et au statut enregistré.
      expect([await statut(id), ligne.moderateurId]).toEqual(
        ligne.action === "PUBLICATION_IMPORT" ? ["VALIDE", comptes.modo] : ["REJETE", comptes.modo2]
      );
    }
  });

  it("annule le changement de statut si le journal échoue", async () => {
    const id = await creerImport();
    const reel = getCatalogueDeps();
    const deps = {
      ...reel,
      transaction: <T>(fn: (d: typeof reel) => Promise<T>) =>
        reel.transaction!((tx) =>
          fn({
            ...tx,
            journal: {
              create: async () => {
                throw new Error("journal indisponible");
              },
            },
          })
        ),
    };
    await expect(publierImport(deps, { extraitId: id, moderateurId: comptes.modo })).rejects.toThrow(
      "journal indisponible"
    );
    expect(await statut(id)).toBe("EN_ATTENTE");
  });
});
