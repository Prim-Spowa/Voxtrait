import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CatalogueAdminDashboard from "../CatalogueAdminDashboard";
import type { ExtraitAdminView } from "@/lib/catalogueAdminClient";

// ST 13.4 — gestion du catalogue : liste, filtres, retrait / restauration, ajout EMBED.

const publie: ExtraitAdminView = {
  id: "pub",
  titre: "Scène du pont",
  origine: "JP",
  type: "DESSIN_ANIME",
  source: "UPLOAD",
  statut: "VALIDE",
  dateCreation: "2026-11-20T10:00:00.000Z",
  importeur: { prenom: "Léa", nom: "Martin" },
};
const retire: ExtraitAdminView = { ...publie, id: "ret", titre: "Ancienne scène", statut: "RETRAIT_ADMIN", source: "EMBED", importeur: null };
const ayantDroit: ExtraitAdminView = { ...publie, id: "ad", titre: "Retrait juridique", statut: "RETRAIT_AYANT_DROIT" };

function reponse(body: unknown, status = 200) {
  return { ok: status < 400, status, json: async () => body } as Response;
}

function routeur(items: ExtraitAdminView[], autres: Record<string, Response> = {}) {
  return vi.fn(async (url: string, init?: RequestInit) => {
    const cle = `${init?.method ?? "GET"} ${url}`;
    if (autres[cle]) return autres[cle];
    return reponse({ items, total: items.length, page: 1, pageSize: 50, totalPages: 1 });
  });
}

describe("CatalogueAdminDashboard (ST 13.4)", () => {
  it("liste les extraits avec statut et source, et propose les bonnes actions", async () => {
    render(<CatalogueAdminDashboard fetchImpl={routeur([publie, retire, ayantDroit]) as unknown as typeof fetch} />);

    const lignePublie = await screen.findByRole("row", { name: "Scène du pont" });
    expect(within(lignePublie).getByText("Publié")).toBeInTheDocument();
    expect(within(lignePublie).getByText("Fichier")).toBeInTheDocument();
    expect(within(lignePublie).getByRole("button", { name: "Retirer" })).toBeInTheDocument();
    expect(within(lignePublie).queryByRole("button", { name: "Restaurer" })).not.toBeInTheDocument();

    const ligneRetire = screen.getByRole("row", { name: "Ancienne scène" });
    expect(within(ligneRetire).getByText("Retiré par l'admin")).toBeInTheDocument();
    expect(within(ligneRetire).getByText("Lien")).toBeInTheDocument();
    expect(within(ligneRetire).getByRole("button", { name: "Restaurer" })).toBeInTheDocument();

    const ligneAD = screen.getByRole("row", { name: "Retrait juridique" });
    expect(within(ligneAD).queryByRole("button", { name: /retirer|restaurer/i })).not.toBeInTheDocument();
  });

  it("transmet le filtre de statut et la recherche à l'API", async () => {
    const fetchImpl = routeur([publie]);
    const user = userEvent.setup();
    render(<CatalogueAdminDashboard fetchImpl={fetchImpl as unknown as typeof fetch} />);
    await screen.findByRole("row", { name: "Scène du pont" });

    await user.selectOptions(screen.getByLabelText("Statut"), "RETRAIT_ADMIN");
    await user.type(screen.getByLabelText("Rechercher un titre"), "pont");

    await waitFor(() =>
      expect(fetchImpl).toHaveBeenLastCalledWith("/api/admin/extraits?statut=RETRAIT_ADMIN&q=pont", expect.anything())
    );
  });

  it("retire un extrait via PATCH et recharge la liste", async () => {
    const fetchImpl = routeur([publie], {
      "PATCH /api/admin/extraits/pub": reponse({ id: "pub", statut: "RETRAIT_ADMIN" }),
    });
    const user = userEvent.setup();
    render(<CatalogueAdminDashboard fetchImpl={fetchImpl as unknown as typeof fetch} />);

    await user.click(within(await screen.findByRole("row", { name: "Scène du pont" })).getByRole("button", { name: "Retirer" }));

    expect(fetchImpl).toHaveBeenCalledWith(
      "/api/admin/extraits/pub",
      expect.objectContaining({ method: "PATCH", body: JSON.stringify({ action: "RETIRER" }) })
    );
    expect(await screen.findByText(/n'est plus visible publiquement/)).toBeInTheDocument();
  });

  it("valide le formulaire d'ajout côté client puis publie le lien", async () => {
    const fetchImpl = routeur([], { "POST /api/admin/extraits": reponse({ id: "nouveau" }, 201) });
    const user = userEvent.setup();
    render(<CatalogueAdminDashboard fetchImpl={fetchImpl as unknown as typeof fetch} />);

    await user.click(await screen.findByRole("button", { name: /ajouter un lien/i }));
    const dialogue = screen.getByRole("dialog");
    await user.type(within(dialogue).getByLabelText("URL de la vidéo"), "https://evil.io/video");
    await user.click(within(dialogue).getByRole("button", { name: "Publier le lien" }));
    expect(within(dialogue).getByText("Le titre est requis.")).toBeInTheDocument();
    expect(within(dialogue).getByText(/URL non reconnue/)).toBeInTheDocument();
    expect(fetchImpl).not.toHaveBeenCalledWith("/api/admin/extraits", expect.objectContaining({ method: "POST" }));

    await user.type(within(dialogue).getByLabelText("Titre"), "Pilote");
    await user.selectOptions(within(dialogue).getByLabelText("Origine"), "FR");
    await user.selectOptions(within(dialogue).getByLabelText("Type"), "SERIE");
    await user.clear(within(dialogue).getByLabelText("URL de la vidéo"));
    await user.type(within(dialogue).getByLabelText("URL de la vidéo"), "https://youtu.be/abc123XYZ_0");
    await user.click(within(dialogue).getByRole("button", { name: "Publier le lien" }));

    await waitFor(() =>
      expect(fetchImpl).toHaveBeenCalledWith(
        "/api/admin/extraits",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ titre: "Pilote", origine: "FR", type: "SERIE", url: "https://youtu.be/abc123XYZ_0" }),
        })
      )
    );
    expect(await screen.findByText("« Pilote » est publié dans la bibliothèque.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("CatalogueAdminDashboard — suppression définitive (ST 13.6)", () => {
  it("n'active la suppression qu'une fois le titre ressaisi exactement", async () => {
    const fetchImpl = routeur([publie], {
      "DELETE /api/admin/extraits/pub": reponse({ id: "pub", doublagesSupprimes: 2, fichiersNonSupprimes: 0 }),
    });
    const user = userEvent.setup();
    render(<CatalogueAdminDashboard fetchImpl={fetchImpl as unknown as typeof fetch} />);

    await user.click(within(await screen.findByRole("row", { name: "Scène du pont" })).getByRole("button", { name: "Supprimer" }));
    const dialogue = screen.getByRole("dialog");
    expect(within(dialogue).getByText(/irréversible/)).toBeInTheDocument();
    const bouton = within(dialogue).getByRole("button", { name: "Supprimer définitivement" });
    expect(bouton).toBeDisabled();

    const champ = within(dialogue).getByLabelText("Tapez « Scène du pont » pour confirmer");
    await user.type(champ, "Scène du");
    expect(bouton).toBeDisabled();
    await user.type(champ, " pont");
    expect(bouton).toBeEnabled();

    await user.click(bouton);
    expect(fetchImpl).toHaveBeenCalledWith(
      "/api/admin/extraits/pub",
      expect.objectContaining({ method: "DELETE", body: JSON.stringify({ confirmationTitre: "Scène du pont" }) })
    );
    expect(await screen.findByText("« Scène du pont » est supprimé définitivement, avec 2 doublage(s).")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("affiche l'erreur du serveur dans le dialogue", async () => {
    const fetchImpl = routeur([publie], {
      "DELETE /api/admin/extraits/pub": reponse({ error: "La confirmation ne correspond pas au titre de l'extrait." }, 400),
    });
    const user = userEvent.setup();
    render(<CatalogueAdminDashboard fetchImpl={fetchImpl as unknown as typeof fetch} />);

    await user.click(within(await screen.findByRole("row", { name: "Scène du pont" })).getByRole("button", { name: "Supprimer" }));
    const dialogue = screen.getByRole("dialog");
    await user.type(within(dialogue).getByLabelText(/pour confirmer/), "Scène du pont");
    await user.click(within(dialogue).getByRole("button", { name: "Supprimer définitivement" }));
    expect(await within(dialogue).findByText(/ne correspond pas/)).toBeInTheDocument();
  });

  it("C6 : pagine (Suivant demande page=2) et indique le total", async () => {
    const fetchImpl = vi.fn(async (url: string) =>
      url.includes("page=2")
        ? reponse({ items: [retire], total: 51, page: 2, pageSize: 50, totalPages: 2 })
        : reponse({ items: [publie], total: 51, page: 1, pageSize: 50, totalPages: 2 })
    );
    const user = userEvent.setup();
    render(<CatalogueAdminDashboard fetchImpl={fetchImpl as unknown as typeof fetch} />);
    await screen.findByRole("row", { name: "Scène du pont" });
    expect(screen.getByText(/Page 1 \/ 2 · 51 extraits/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Précédent" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Suivant" }));
    await screen.findByRole("row", { name: "Ancienne scène" });
    expect(fetchImpl.mock.calls.some(([u]) => String(u).includes("page=2"))).toBe(true);
    expect(screen.getByRole("button", { name: "Suivant" })).toBeDisabled();
  });

  it("C6 : modifie titre, origine et type via PATCH puis recharge", async () => {
    const fetchImpl = routeur([publie], {
      "PATCH /api/admin/extraits/pub": reponse({ id: "pub" }),
    });
    const user = userEvent.setup();
    render(<CatalogueAdminDashboard fetchImpl={fetchImpl as unknown as typeof fetch} />);
    const ligne = await screen.findByRole("row", { name: "Scène du pont" });
    await user.click(within(ligne).getByRole("button", { name: "Modifier" }));

    const dialogue = await screen.findByRole("dialog");
    const titre = within(dialogue).getByLabelText("Titre");
    await user.clear(titre);
    await user.type(titre, "Pont de nuit");
    await user.selectOptions(within(dialogue).getByLabelText("Origine"), "US");
    await user.selectOptions(within(dialogue).getByLabelText("Type"), "SERIE");
    await user.click(within(dialogue).getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => {
      const patch = fetchImpl.mock.calls.find(([, init]) => (init as RequestInit)?.method === "PATCH");
      expect(patch).toBeDefined();
      expect(JSON.parse((patch![1] as RequestInit).body as string)).toEqual({
        titre: "Pont de nuit",
        origine: "US",
        type: "SERIE",
      });
    });
    expect(await screen.findByRole("status")).toHaveTextContent(/Pont de nuit.*mis à jour/);
  });

  it("C6 : un titre vide est refusé sans appel au serveur", async () => {
    const fetchImpl = routeur([publie]);
    const user = userEvent.setup();
    render(<CatalogueAdminDashboard fetchImpl={fetchImpl as unknown as typeof fetch} />);
    const ligne = await screen.findByRole("row", { name: "Scène du pont" });
    await user.click(within(ligne).getByRole("button", { name: "Modifier" }));
    const dialogue = await screen.findByRole("dialog");
    await user.clear(within(dialogue).getByLabelText("Titre"));
    await user.click(within(dialogue).getByRole("button", { name: "Enregistrer" }));

    expect(await within(dialogue).findByText("Le titre est requis.")).toBeInTheDocument();
    expect(fetchImpl.mock.calls.some(([, init]) => (init as RequestInit)?.method === "PATCH")).toBe(false);
  });
});

describe("CatalogueAdminDashboard — petit écran (ANO-6)", () => {
  it("annonce que le tableau défile, et seulement quand il y a un tableau", async () => {
    const { unmount } = render(<CatalogueAdminDashboard fetchImpl={routeur([publie]) as unknown as typeof fetch} />);
    await screen.findByRole("table");
    expect(screen.getByText(/Faites défiler le tableau/)).toHaveClass("frm-table-indice");
    unmount();

    render(<CatalogueAdminDashboard fetchImpl={routeur([]) as unknown as typeof fetch} />);
    await screen.findByText(/Aucun extrait ne correspond/);
    expect(screen.queryByText(/Faites défiler le tableau/)).not.toBeInTheDocument();
  });
});
