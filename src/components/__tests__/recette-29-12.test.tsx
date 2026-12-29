// Anomalies de la recette du 29/12 : A3 (en-tête après inscription), A4
// (« Réessayer » quand la base est coupée), A10 (taille d'un petit fichier).
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BibliothequeListing from "../BibliothequeListing";
import { ImportForm } from "../ImportForm";
import { RegisterForm } from "../RegisterForm";
import { TopBar } from "../nav/TopBar";
import { ExtraitPageClient } from "@/app/extraits/[id]/ExtraitPageClient";

const reponse = (body: unknown, status = 200) =>
  ({ ok: status < 400, status, json: async () => body }) as Response;

afterEach(() => vi.unstubAllGlobals());

describe("A3 — en-tête après inscription", () => {
  it("affiche la session dès que le compte est créé", async () => {
    const utilisateur = { id: "u1", email: "a@b.fr", nom: "Dupont", prenom: "Alice" };
    let connecte = false;
    const fetchImpl = vi.fn(async (url: RequestInfo | URL) => {
      if (String(url).includes("/session")) {
        return reponse({ utilisateur: connecte ? utilisateur : null });
      }
      connecte = true;
      return reponse({ utilisateur }, 201);
    }) as unknown as typeof fetch;

    render(
      <>
        <TopBar fetchImpl={fetchImpl} />
        <RegisterForm fetchImpl={fetchImpl} />
      </>
    );
    await screen.findByRole("button", { name: "Se connecter" });

    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Adresse e-mail"), utilisateur.email);
    await user.type(screen.getByLabelText("Mot de passe"), "Motdepasse-123!");
    await user.type(screen.getByLabelText("Confirmer le mot de passe"), "Motdepasse-123!");
    await user.type(screen.getByLabelText("Nom"), "Dupont");
    await user.type(screen.getByLabelText("Prénom"), "Alice");
    await user.type(screen.getByLabelText("Âge"), "30");
    await user.click(screen.getByRole("checkbox"));
    fireEvent.submit(screen.getByTestId("register-form"));

    expect(await screen.findByRole("button", { name: "Se déconnecter" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Se connecter" })).not.toBeInTheDocument();
  });
});

describe("A4 — service coupé puis revenu", () => {
  it("bibliothèque : « Réessayer » recharge la liste", async () => {
    let coupe = true;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: RequestInfo | URL) => {
        if (String(url).includes("/favoris")) return reponse({}, 401);
        if (coupe) return reponse(null, 500);
        return reponse({ items: [], pagination: { page: 1, pageSize: 20, total: 0, totalPages: 1 } });
      })
    );
    render(<BibliothequeListing />);
    const bouton = await screen.findByRole("button", { name: "Réessayer" });
    coupe = false;
    await userEvent.click(bouton);
    await vi.waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });

  it("page d'extrait : « Réessayer » recharge l'extrait", async () => {
    let coupe = true;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: RequestInfo | URL) => {
        if (String(url).includes("/favoris")) return reponse({}, 401);
        if (coupe) return reponse(null, 500);
        if (String(url).includes("/script")) return reponse({ lignes: [] });
        return reponse({
          id: "e1",
          titre: "Scène test",
          origine: "FR",
          type: "FILM",
          source: "EMBED",
          urlSource: "https://www.youtube.com/embed/x",
          thumbnail: null,
        });
      })
    );
    render(<ExtraitPageClient extraitId="e1" />);
    const bouton = await screen.findByRole("button", { name: "Réessayer" });
    coupe = false;
    await userEvent.click(bouton);
    expect(await screen.findByRole("heading", { level: 1, name: "Scène test" })).toBeInTheDocument();
  });
});

describe("A10 — taille d'un petit fichier", () => {
  it("s'affiche en Ko et non « 0 Mo »", () => {
    render(<ImportForm />);
    const fichier = new File([new Uint8Array(85 * 1024)], "video.mp4", { type: "video/mp4" });
    fireEvent.change(screen.getByLabelText("Fichier vidéo"), { target: { files: [fichier] } });
    expect(screen.getByText(/Fichier sélectionné/)).toHaveTextContent("(85 Ko)");
  });
});
