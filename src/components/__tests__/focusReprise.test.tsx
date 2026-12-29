// N3 — le focus ne retombe pas sur la page après l'inscription ni après
// « Réessayer », même base toujours coupée.
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BibliothequeListing from "../BibliothequeListing";
import { RegisterForm } from "../RegisterForm";
import { ExtraitPageClient } from "@/app/extraits/[id]/ExtraitPageClient";

const reponse = (body: unknown, status = 200) =>
  ({ ok: status < 400, status, json: async () => body }) as Response;

afterEach(() => vi.unstubAllGlobals());

async function inscrire(fetchImpl: typeof fetch) {
  render(<RegisterForm fetchImpl={fetchImpl} />);
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Adresse e-mail"), "a@b.fr");
  await user.type(screen.getByLabelText("Mot de passe"), "Motdepasse-123!");
  await user.type(screen.getByLabelText("Confirmer le mot de passe"), "Motdepasse-123!");
  await user.type(screen.getByLabelText("Nom"), "Dupont");
  await user.type(screen.getByLabelText("Prénom"), "Alice");
  await user.type(screen.getByLabelText("Âge"), "30");
  await user.click(screen.getByRole("checkbox"));
  await user.click(screen.getByRole("button", { name: "Créer mon compte" }));
}

describe("N3 — inscription", () => {
  it("le focus va sur « Compte créé »", async () => {
    await inscrire(
      vi.fn(async () => reponse({ utilisateur: { email: "a@b.fr" } }, 201)) as unknown as typeof fetch
    );
    const titre = await screen.findByRole("heading", { name: "Compte créé" });
    await waitFor(() => expect(titre).toHaveFocus());
  });

  it("en échec, le focus va sur le message", async () => {
    await inscrire(vi.fn(async () => reponse({ error: "Base coupée." }, 503)) as unknown as typeof fetch);
    const alerte = await screen.findByRole("alert");
    await waitFor(() => expect(alerte).toHaveFocus());
  });
});

const EXTRAIT = {
  id: "e1",
  titre: "Scène test",
  origine: "FR",
  type: "FILM",
  source: "EMBED",
  urlSource: "https://www.youtube.com/embed/x",
  thumbnail: null,
};
const LISTE = { items: [], pagination: { page: 1, pageSize: 20, total: 0, totalPages: 1 } };

const ECRANS = [
  { nom: "bibliothèque", rendu: () => <BibliothequeListing />, corps: LISTE },
  { nom: "page d'extrait", rendu: () => <ExtraitPageClient extraitId="e1" />, corps: EXTRAIT },
];

describe.each(ECRANS)("N3 — « Réessayer » ($nom)", ({ rendu, corps }) => {
  it("garde le focus, base encore coupée puis revenue", async () => {
    let coupe = true;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: RequestInfo | URL) => {
        if (String(url).includes("/favoris")) return reponse({}, 401);
        if (coupe) return reponse(null, 500);
        return reponse(String(url).includes("/script") ? { lignes: [] } : corps);
      })
    );
    const user = userEvent.setup();
    render(rendu());

    (await screen.findByRole("button", { name: "Réessayer" })).focus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByRole("alert")).toHaveFocus());

    screen.getByRole("button", { name: "Réessayer" }).focus();
    coupe = false;
    await user.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    await waitFor(() => expect(screen.queryByText(/^Chargement/)).not.toBeInTheDocument());
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement?.isConnected).toBe(true);
  });
});
