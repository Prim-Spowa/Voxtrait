import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AccueilAdminVue } from "../AccueilAdminVue";
import { AdminNav } from "../AdminNav";
import JournalDashboard from "../JournalDashboard";
import { ADMIN_PATH } from "@/lib/accueilAdmin";
import { ACCUEIL_ADMIN_HREF } from "../AdminNav";
import type { EntreeJournalView } from "@/lib/moderationClient";

const liens = () => screen.getAllByRole("link").map((a) => a.textContent);

describe("AdminNav", () => {
  const moderation = ["Accueil", "Signalements", "Demandes de retrait", "Imports", "Journal"];

  it("masque au modérateur les sections réservées", () => {
    render(<AdminNav role="MODERATEUR" actif="journal" />);
    expect(liens()).toEqual(moderation);
    expect(screen.getByRole("link", { name: "Journal" })).toHaveAttribute("aria-current", "page");
    expect(document.querySelectorAll("[aria-current]")).toHaveLength(1);
  });

  it("montre tout à l'administrateur", () => {
    render(<AdminNav role="ADMIN" />);
    expect(liens()).toEqual([...moderation, "Extraits", "Comptes"]);
    expect(document.querySelectorAll("[aria-current]")).toHaveLength(0);
  });

  it("n'ouvre rien à un membre", () => {
    render(<AdminNav role="UTILISATEUR" />);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  it("vise le même chemin que le serveur", () => {
    expect(ACCUEIL_ADMIN_HREF).toBe(ADMIN_PATH);
  });
});

describe("AccueilAdminVue", () => {
  const compteurs = { signalementsEnAttente: 4, demandesRetraitEnAttente: 2, importsEnAttente: 7, comptesSuspendus: null };
  const tuile = (nom: RegExp) => screen.getByRole("link", { name: nom });

  it("modérateur : trois compteurs et le journal, ni Extraits ni Comptes", () => {
    render(<AccueilAdminVue role="MODERATEUR" compteurs={compteurs} />);
    expect(tuile(/^Signalements/)).toHaveTextContent("4 en attente");
    expect(tuile(/^Demandes de retrait/)).toHaveTextContent("2 en attente");
    expect(tuile(/^Imports à valider/)).toHaveTextContent("7 en attente");
    expect(tuile(/^Journal/)).toHaveAttribute("href", "/admin/journal");
    expect(screen.queryByRole("link", { name: /^(Extraits|Comptes)/ })).toBeNull();
    expect(screen.queryByText(/Rien à traiter/)).toBeNull();
  });

  it("administrateur : Extraits et Comptes avec le nombre de suspendus", () => {
    render(<AccueilAdminVue role="ADMIN" compteurs={{ ...compteurs, comptesSuspendus: 3 }} />);
    expect(tuile(/^Extraits/)).toHaveAttribute("href", "/admin/extraits");
    expect(tuile(/^Comptes/)).toHaveTextContent("3 suspendus");
  });

  it("files vides : le dit", () => {
    render(
      <AccueilAdminVue
        role="MODERATEUR"
        compteurs={{ signalementsEnAttente: 0, demandesRetraitEnAttente: 0, importsEnAttente: 0, comptesSuspendus: null }}
      />
    );
    expect(screen.getByRole("status")).toHaveTextContent("Rien à traiter");
  });

  it("comptage en échec : alerte, sections toujours accessibles, aucun chiffre inventé", () => {
    render(<AccueilAdminVue role="ADMIN" compteurs={null} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Impossible de charger les compteurs");
    expect(tuile(/^Signalements/)).not.toHaveTextContent(/\d/);
    expect(screen.getByRole("link", { name: "Réessayer" })).toHaveAttribute("href", "/admin");
  });
});

describe("JournalDashboard", () => {
  function entree(partiel: Partial<EntreeJournalView>): EntreeJournalView {
    return {
      id: "d1",
      action: "SUSPENSION_COMPTE",
      moderateurId: "m1",
      signalementId: null,
      contenuType: null,
      contenuId: null,
      compteCibleId: "u1",
      demandeRetraitId: null,
      commentaire: "Spam",
      dateCreation: "2026-12-30T10:00:00.000Z",
      acteur: "Root Admin",
      cible: { type: "COMPTE", libelle: "Alice Martin" },
      ...partiel,
    };
  }

  function faux(status: number, items: EntreeJournalView[], totalPages = 1) {
    return vi.fn(async (url: RequestInfo | URL) => {
      const page = Number(new URL(String(url), "http://x").searchParams.get("page"));
      return {
        ok: status < 300,
        status,
        json: async () => ({ items, pagination: { page, pageSize: 20, total: items.length, totalPages } }),
      } as Response;
    });
  }
  const afficher = (f: ReturnType<typeof faux>) => render(<JournalDashboard fetchImpl={f as unknown as typeof fetch} />);

  it("affiche action, acteur, cible et motif en français", async () => {
    afficher(faux(200, [entree({})]));
    const carte = await screen.findByRole("listitem");
    expect(within(carte).getByRole("heading", { name: "Compte suspendu" })).toBeInTheDocument();
    expect(carte).toHaveTextContent("par Root Admin");
    expect(carte).toHaveTextContent("Compte : Alice Martin");
    expect(carte).toHaveTextContent("Spam");
    expect(carte).not.toHaveTextContent("SUSPENSION_COMPTE");
  });

  it("traduit les codes écrits par le serveur (rôles, identifiant d'extrait)", async () => {
    afficher(
      faux(200, [
        entree({ id: "a", action: "CHANGEMENT_ROLE", commentaire: "UTILISATEUR → ADMIN (ligne de commande)", acteur: "Ligne de commande" }),
        entree({
          id: "b",
          action: "SUPPRESSION_DEFINITIVE",
          commentaire: "« Scène » (clx0123456789abcdefghijkl) — 2 doublage(s) supprimé(s)",
          cible: null,
        }),
      ])
    );
    const [role, suppression] = await screen.findAllByRole("listitem");
    expect(role).toHaveTextContent("Membre → Administrateur (ligne de commande)");
    expect(role).not.toHaveTextContent(/UTILISATEUR|ADMIN\b/);
    expect(suppression).toHaveTextContent("« Scène » — 2 doublage(s) supprimé(s)");
  });

  it("ne retouche pas un motif saisi à la main", async () => {
    afficher(faux(200, [entree({ commentaire: "Se fait passer pour un ADMIN" })]));
    expect(await screen.findByText(/Se fait passer pour un ADMIN/)).toBeInTheDocument();
  });

  it("chargement puis état vide, sans pagination", async () => {
    afficher(faux(200, []));
    expect(screen.getByText("Chargement du journal…")).toBeInTheDocument();
    expect(await screen.findByText("Aucune décision enregistrée pour le moment.")).toBeInTheDocument();
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("pagine", async () => {
    const user = userEvent.setup();
    const f = faux(200, [entree({})], 2);
    afficher(f);
    await screen.findByRole("listitem");
    expect(screen.getByRole("button", { name: "Précédent" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Suivant" }));
    expect(await screen.findByText(/Page 2 \/ 2/)).toBeInTheDocument();
    expect(String(f.mock.calls.at(-1)![0])).toBe("/api/admin/moderation/journal?page=2");
    expect(screen.getByRole("button", { name: "Suivant" })).toBeDisabled();
  });

  it("erreur : alerte et « Réessayer » ; refus : pas de « Réessayer »", async () => {
    const { unmount } = afficher(faux(500, []));
    expect(await screen.findByRole("alert")).toHaveTextContent("Impossible de charger le journal");
    expect(screen.getByRole("button", { name: "Réessayer" })).toBeInTheDocument();
    unmount();
    afficher(faux(403, []));
    expect(await screen.findByRole("alert")).toHaveTextContent("Accès refusé");
    expect(screen.queryByRole("button", { name: "Réessayer" })).toBeNull();
  });
});
