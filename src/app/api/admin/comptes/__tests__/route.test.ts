// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

// Gestion des comptes : rôle ADMIN exigé, chaque code d'erreur, journal
// obligatoire, jamais de mot de passe haché. Base remplacée par une doublure.

const { exigerRole } = vi.hoisted(() => ({ exigerRole: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: () => ({ get: () => undefined }) }));
vi.mock("@/lib/moderationAuth", () => {
  class NonAuthentifieError extends Error {}
  return { exigerRole, NonAuthentifieError };
});

const etat = vi.hoisted(() => ({ deps: null as unknown }));
vi.mock("@/lib/stores/comptesAdminStore", () => ({ getComptesAdminDeps: () => etat.deps }));

import { RoleInsuffisantError } from "@/lib/authz";
import type { FiltreComptes } from "@/lib/comptesAdmin";
import { compte, creerComptesEnMemoire } from "@/lib/__tests__/fakes/comptesAdmin.fake";
import { NonAuthentifieError } from "@/lib/moderationAuth";
import { GET } from "../route";
import { PATCH } from "../[id]/route";

let memoire: ReturnType<typeof creerComptesEnMemoire>;

const get = (query = "") => GET(new Request(`http://localhost/api/admin/comptes${query}`));
const patch = (id: string, body: unknown) =>
  PATCH(
    new Request(`http://localhost/api/admin/comptes/${id}`, {
      method: "PATCH",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id }) }
  );

const CHAMPS = ["dateCreation", "email", "id", "nom", "prenom", "role", "statut", "suspendable"];

beforeEach(() => {
  memoire = creerComptesEnMemoire([
    compte("moi", { role: "ADMIN" }),
    compte("autre-admin", { role: "ADMIN" }),
    compte("membre"),
    compte("suspendu", { statut: "SUSPENDU" }),
    compte("admin-suspendu", { role: "ADMIN", statut: "SUSPENDU" }),
  ]);
  etat.deps = memoire.deps;
  exigerRole.mockReset();
  exigerRole.mockResolvedValue({ utilisateurId: "moi", role: "ADMIN" });
});

describe("accès", () => {
  it.each([
    ["sans session", () => new NonAuthentifieError(), 401],
    ["rôle insuffisant", () => new RoleInsuffisantError("ADMIN"), 403],
  ])("%s : liste et action refusées, sans code, rien ne change", async (_nom, erreur, statut) => {
    exigerRole.mockRejectedValue(erreur());
    for (const res of [await get(), await patch("membre", { action: "SUSPENDRE" })]) {
      expect(res.status).toBe(statut);
      expect((await res.json()).code).toBeUndefined();
    }
    expect(exigerRole).toHaveBeenCalledWith(expect.anything(), "ADMIN");
    expect(memoire.statut("membre")).toBe("ACTIF");
    expect(memoire.journal).toHaveLength(0);
  });
});

describe("GET /api/admin/comptes", () => {
  it("liste avec les seuls champs de la vue, sans hash, en no-store", async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const texte = await res.text();
    expect(texte).not.toMatch(/motDePasse|hash-secret/i);
    const body = JSON.parse(texte);
    expect(body).toMatchObject({ total: 5, page: 1, pageSize: 50, totalPages: 1 });
    for (const item of body.items) expect(Object.keys(item).sort()).toEqual(CHAMPS);
    const suspendables = body.items
      .filter((i: { suspendable: boolean }) => i.suspendable)
      .map((i: { id: string }) => i.id);
    expect(suspendables).toEqual(["membre"]);
  });

  it("transmet les mots et le statut, et ramène une page trop grande à la dernière", async () => {
    const vus: { filtre: FiltreComptes; skip: number }[] = [];
    memoire.deps.comptes.lister = async (filtre, skip) => {
      vus.push({ filtre, skip });
      return [];
    };
    memoire.deps.comptes.compter = async () => 120;

    const res = await get("?q=%20Ada%20%20Love%20&statut=SUSPENDU&page=99");
    expect(await res.json()).toMatchObject({ page: 3, totalPages: 3, total: 120 });
    expect(vus).toEqual([{ filtre: { mots: ["Ada", "Love"], statut: "SUSPENDU" }, skip: 100 }]);
  });

  it("accepte 100 caractères de recherche et des paramètres vides", async () => {
    expect((await get(`?q=${"a".repeat(100)}`)).status).toBe(200);
    expect((await get("?q=&statut=&page=")).status).toBe(200);
  });

  it.each([`?q=${"a".repeat(101)}`, "?statut=BANNI", "?page=0", "?page=-1", "?page=1.5", "?page=abc", "?q=a%00b"])(
    "400 REQUETE_INVALIDE : %s",
    async (query) => {
      const res = await get(query);
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ code: "REQUETE_INVALIDE" });
    }
  );
});

describe("PATCH /api/admin/comptes/:id", () => {
  it("suspend un membre et journalise le motif", async () => {
    const res = await patch("membre", { action: "SUSPENDRE", motif: "  Spam  " });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Object.keys(body).sort()).toEqual(CHAMPS);
    expect(body).toMatchObject({ id: "membre", statut: "SUSPENDU", suspendable: false });
    expect(memoire.statut("membre")).toBe("SUSPENDU");
    expect(memoire.journal).toEqual([
      {
        action: "SUSPENSION_COMPTE",
        moderateurId: "moi",
        compteCibleId: "membre",
        commentaire: "Spam",
      },
    ]);
  });

  it("réactive, y compris un ADMIN suspendu", async () => {
    for (const id of ["suspendu", "admin-suspendu"]) {
      expect((await patch(id, { action: "REACTIVER", motif: "" })).status).toBe(200);
      expect(memoire.statut(id)).toBe("ACTIF");
    }
    expect(memoire.journal.map((j) => [j.action, j.commentaire])).toEqual([
      ["REACTIVATION_COMPTE", null],
      ["REACTIVATION_COMPTE", null],
    ]);
  });

  it.each([
    ["inconnu", "SUSPENDRE", 404, "COMPTE_INTROUVABLE"],
    ["moi", "SUSPENDRE", 409, "AUTO_SUSPENSION"], // passe avant COMPTE_ADMIN
    ["autre-admin", "SUSPENDRE", 409, "COMPTE_ADMIN"],
    ["admin-suspendu", "SUSPENDRE", 409, "COMPTE_ADMIN"], // passe avant DEJA_SUSPENDU
    ["suspendu", "SUSPENDRE", 409, "DEJA_SUSPENDU"],
    ["membre", "REACTIVER", 409, "DEJA_ACTIF"],
  ])("%s / %s : %i %s, rien n'est journalisé", async (id, action, statut, code) => {
    const res = await patch(id, { action });
    expect(res.status).toBe(statut);
    expect((await res.json()).code).toBe(code);
    expect(memoire.journal).toHaveLength(0);
  });

  it("double action : 200 puis 409, une seule ligne au journal", async () => {
    expect((await patch("membre", { action: "SUSPENDRE" })).status).toBe(200);
    expect((await patch("membre", { action: "SUSPENDRE" })).status).toBe(409);
    expect(memoire.journal).toHaveLength(1);
  });

  it("écriture devancée par un autre administrateur : 409, pas de journal", async () => {
    memoire.deps.concurrentSuspend("membre");
    const res = await patch("membre", { action: "SUSPENDRE" });
    expect(res.status).toBe(409);
    expect((await res.json()).code).toBe("DEJA_SUSPENDU");
    expect(memoire.journal).toHaveLength(0);
  });

  it.each([
    "pas du json",
    {},
    { action: "SUPPRIMER" },
    { action: "SUSPENDRE", motif: 3 },
    { action: "SUSPENDRE", motif: "x".repeat(501) },
    { action: "SUSPENDRE", motif: "a\0b" },
  ])("400 REQUETE_INVALIDE : %j", async (body) => {
    const res = await patch("membre", body);
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("REQUETE_INVALIDE");
    expect(memoire.statut("membre")).toBe("ACTIF");
  });

  it("accepte un motif de 500 caractères", async () => {
    const res = await patch("membre", { action: "SUSPENDRE", motif: "x".repeat(500) });
    expect(res.status).toBe(200);
  });

  it("échec du journal : l'erreur remonte et le statut ne change pas", async () => {
    memoire.deps.casserJournal();
    await expect(patch("membre", { action: "SUSPENDRE" })).rejects.toThrow("journal indisponible");
    expect(memoire.statut("membre")).toBe("ACTIF");
  });
});
