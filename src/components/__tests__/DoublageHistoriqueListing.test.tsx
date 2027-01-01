import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DoublageHistoriqueListing from "../DoublageHistoriqueListing";
import type { DoublageHistoriqueResponse } from "@/lib/doublageSauvegardeClient";

// Tests de composant du listing d'historique (ST 6.2, Definition of Done —
// « tests unitaires sur le endpoint de listing » + rendu des actions).
// Les assertions portent sur les rôles/libellés accessibles, pas sur les
// styles inline du design system.

function jsonResponse(body: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => body } as Response;
}

const emptyPage: DoublageHistoriqueResponse = {
  items: [],
  pagination: { page: 1, pageSize: 12, total: 0, totalPages: 1 },
};

const onePage: DoublageHistoriqueResponse = {
  items: [
    {
      id: "d1",
      extraitId: "e1",
      fichierUrl: "/api/doublages/sauvegardes/d1/fichier",
      visibilite: "PRIVEE",
      disponibilite: "DISPONIBLE",
      dateCreation: "2026-09-01T10:00:00.000Z",
      extraitTitre: "Réverbérations",
      extraitThumbnail: null,
      extraitOrigine: "US",
      extraitType: "FILM",
    },
  ],
  pagination: { page: 1, pageSize: 12, total: 1, totalPages: 1 },
};

describe("DoublageHistoriqueListing", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("affiche un chargement puis la liste des doublages", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(jsonResponse(onePage));

    render(<DoublageHistoriqueListing />);
    expect(screen.getByText(/chargement/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("Réverbérations")).toBeInTheDocument();
    });
    // Appel bien ciblé sur le endpoint paginé « me ».
    expect(fetch).toHaveBeenCalledWith(
      "/api/doublages?utilisateur=me",
      expect.anything()
    );
  });

  it("propose les actions rejouer / télécharger / partager", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(jsonResponse(onePage));
    render(<DoublageHistoriqueListing />);

    const item = await screen.findByRole("listitem");
    expect(within(item).getByRole("button", { name: /rejouer/i })).toBeInTheDocument();
    const download = within(item).getByRole("link", { name: /télécharger/i });
    expect(download).toHaveAttribute(
      "href",
      "/api/doublages/sauvegardes/d1/fichier?telecharger=1"
    );
    expect(download).toHaveAttribute("download");
    expect(within(item).getByRole("button", { name: /partager/i })).toBeInTheDocument();
  });

  it("propose « Doubler à nouveau » vers /extraits/:id quand l'extrait existe (ST 11.2)", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(jsonResponse(onePage));
    render(<DoublageHistoriqueListing />);

    const item = await screen.findByRole("listitem");
    const lien = within(item).getByRole("link", { name: /doubler à nouveau/i });
    expect(lien).toHaveAttribute("href", "/extraits/e1");
  });

  it("masque « Doubler à nouveau » quand l'extrait d'origine a disparu (ST 11.2)", async () => {
    const extraitRetire: DoublageHistoriqueResponse = {
      items: [
        {
          ...onePage.items[0]!,
          disponibilite: "EXTRAIT_RETIRE",
          extraitTitre: null,
          extraitOrigine: null,
          extraitType: null,
        },
      ],
      pagination: onePage.pagination,
    };
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(jsonResponse(extraitRetire));
    render(<DoublageHistoriqueListing />);

    const item = await screen.findByRole("listitem");
    expect(
      within(item).queryByRole("link", { name: /doubler à nouveau/i })
    ).not.toBeInTheDocument();
    // Les autres actions restent disponibles (rejouer le doublage sauvegardé).
    expect(within(item).getByRole("button", { name: /rejouer/i })).toBeInTheDocument();
  });

  it("déplie le lecteur vidéo au clic sur « Rejouer »", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(jsonResponse(onePage));
    render(<DoublageHistoriqueListing />);

    const button = await screen.findByRole("button", { name: /rejouer/i });
    expect(button).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
  });

  it("affiche un état vide invitant à parcourir la bibliothèque", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(jsonResponse(emptyPage));
    render(<DoublageHistoriqueListing />);

    await waitFor(() => {
      expect(screen.getByText(/aucun doublage sauvegardé/i)).toBeInTheDocument();
    });
    expect(screen.getByRole("link", { name: /bibliothèque/i })).toHaveAttribute(
      "href",
      "/bibliotheque"
    );
  });

  it("affiche l'erreur renvoyée par l'API", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      jsonResponse({ error: "Vous devez être connecté·e." }, false, 401)
    );
    render(<DoublageHistoriqueListing />);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/connecté/i);
    });
  });

  it("navigue entre les pages", async () => {
    const twoPages: DoublageHistoriqueResponse = {
      ...onePage,
      pagination: { page: 1, pageSize: 12, total: 20, totalPages: 2 },
    };
    (fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(jsonResponse(twoPages))
      .mockResolvedValueOnce(
        jsonResponse({
          ...twoPages,
          pagination: { page: 2, pageSize: 12, total: 20, totalPages: 2 },
        })
      );

    render(<DoublageHistoriqueListing />);
    const next = await screen.findByRole("button", { name: /suivant/i });
    await userEvent.click(next);

    await waitFor(() => {
      expect(fetch).toHaveBeenLastCalledWith(
        "/api/doublages?utilisateur=me&page=2",
        expect.anything()
      );
    });
  });

  it("lit le fichier privé dans le lecteur sans le déclarer invalide", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(jsonResponse(onePage));
    const { container } = render(<DoublageHistoriqueListing />);

    await userEvent.click(await screen.findByRole("button", { name: /rejouer/i }));
    expect(container.querySelector("video source")).toHaveAttribute(
      "src",
      "/api/doublages/sauvegardes/d1/fichier"
    );
  });

  describe("disponibilité", () => {
    async function carte(disponibilite: string, extraitTitre: string | null = "Réverbérations") {
      (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
        jsonResponse({ ...onePage, items: [{ ...onePage.items[0]!, extraitTitre, disponibilite }] })
      );
      render(<DoublageHistoriqueListing />);
      return screen.findByRole("listitem");
    }
    const noms = (item: HTMLElement) =>
      [...item.querySelectorAll("a, button")].map((e) => e.textContent?.trim());

    it("DISPONIBLE : les quatre actions", async () => {
      expect(noms(await carte("DISPONIBLE"))).toEqual([
        "Rejouer", "Télécharger", "Doubler à nouveau", "Partager",
      ]);
    });

    it("EXTRAIT_RETIRE : Rejouer et Télécharger seuls, même si le titre reste connu", async () => {
      const item = await carte("EXTRAIT_RETIRE");
      expect(noms(item)).toEqual(["Rejouer", "Télécharger"]);
      expect(item).toHaveTextContent(/extrait d'origine a été retiré/i);
    });

    it("DOUBLAGE_RETIRE : aucune action, une mention", async () => {
      const item = await carte("DOUBLAGE_RETIRE");
      expect(noms(item)).toEqual([]);
      expect(item).toHaveTextContent(/ce doublage a été retiré/i);
    });
  });

  it("sur panne sans message : ni code HTTP à l'écran, et « Réessayer » recharge", async () => {
    (fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce({ ok: false, status: 500, json: async () => { throw new SyntaxError("x"); } })
      .mockResolvedValueOnce(jsonResponse(onePage));
    render(<DoublageHistoriqueListing />);

    const alerte = await screen.findByRole("alert");
    expect(alerte).toHaveTextContent(/réessayez dans un instant/i);
    expect(alerte).not.toHaveTextContent("500");
    await userEvent.click(within(alerte).getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText("Réverbérations")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("ne montre pas le message technique d'une panne réseau", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    render(<DoublageHistoriqueListing />);
    const alerte = await screen.findByRole("alert");
    expect(alerte).not.toHaveTextContent(/failed to fetch/i);
  });

  describe("partage", () => {
    const shareUrl = "https://voxtrait.test/doublage/job-1";
    const partageOk = () => jsonResponse({ partage: { id: "job-1", shareUrl } });

    async function afficher(...reponses: Array<Response | Promise<Response> | Error>) {
      const mock = fetch as ReturnType<typeof vi.fn>;
      mock.mockResolvedValueOnce(jsonResponse(onePage));
      for (const r of reponses) {
        if (r instanceof Error) mock.mockRejectedValueOnce(r);
        else mock.mockReturnValueOnce(Promise.resolve(r));
      }
      render(<DoublageHistoriqueListing />);
      return screen.findByRole("button", { name: /^partager$/i });
    }

    it("crée le lien public et ne diffuse jamais l'URL du fichier", async () => {
      const bouton = await afficher(partageOk());
      await userEvent.click(bouton);

      const boutons = await screen.findByTestId("doublage-share-buttons");
      expect(fetch).toHaveBeenLastCalledWith("/api/doublages/sauvegardes/d1/partage", {
        method: "POST",
        signal: expect.any(AbortSignal),
      });
      const hrefs = within(boutons)
        .getAllByRole("link")
        .map((a) => decodeURIComponent(a.getAttribute("href") ?? ""));
      expect(hrefs.length).toBeGreaterThan(0);
      for (const href of hrefs) {
        expect(href).toContain(shareUrl);
        expect(href).not.toContain("/fichier");
      }
    });

    it("désactive le bouton pendant la demande et n'envoie qu'une fois", async () => {
      let repondre!: (r: Response) => void;
      const bouton = await afficher(new Promise<Response>((r) => (repondre = r)));

      await userEvent.dblClick(bouton);
      expect(screen.getByRole("button", { name: /création du lien/i })).toBeDisabled();
      expect(fetch).toHaveBeenCalledTimes(2); // listing + un seul partage

      repondre(partageOk());
      expect(await screen.findByTestId("doublage-share-buttons")).toBeInTheDocument();
    });

    it("réutilise le lien déjà créé à la réouverture", async () => {
      const bouton = await afficher(partageOk());
      await userEvent.click(bouton);
      await screen.findByTestId("doublage-share-buttons");
      const bascule = screen.getByRole("button", { name: /^partager$/i, pressed: true });
      await userEvent.click(bascule);
      expect(screen.queryByTestId("doublage-share-buttons")).not.toBeInTheDocument();
      await userEvent.click(bascule);
      expect(screen.getByTestId("doublage-share-buttons")).toBeInTheDocument();
      expect(fetch).toHaveBeenCalledTimes(2);
    });

    it("affiche le refus de l'API (409) sans proposer de lien, et permet de réessayer", async () => {
      const bouton = await afficher(
        jsonResponse({ error: "Ce doublage a été retiré." }, false, 409),
        partageOk()
      );
      await userEvent.click(bouton);
      expect(await screen.findByRole("alert")).toHaveTextContent("Ce doublage a été retiré.");
      expect(screen.queryByTestId("doublage-share-buttons")).not.toBeInTheDocument();

      await userEvent.click(screen.getByRole("button", { name: /^partager$/i }));
      expect(await screen.findByTestId("doublage-share-buttons")).toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("signale une panne réseau et réactive le bouton", async () => {
      const bouton = await afficher(new Error("offline"));
      await userEvent.click(bouton);
      expect(await screen.findByRole("alert")).toHaveTextContent(/vérifiez votre connexion/i);
      expect(screen.getByRole("button", { name: /^partager$/i })).toBeEnabled();
    });
  });
});

describe("DoublageHistoriqueListing — attente (refonte visuelle)", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("annonce le chargement (role=status) et masque les cartes squelettes", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(jsonResponse(onePage));
    const { container } = render(<DoublageHistoriqueListing />);

    expect(screen.getByRole("status")).toHaveTextContent("Chargement de votre historique…");
    expect(container.querySelectorAll('[aria-hidden="true"] .squelette').length).toBeGreaterThan(0);

    await screen.findByText("Réverbérations");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
