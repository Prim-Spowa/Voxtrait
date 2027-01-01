import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { TopBar } from "../TopBar";

// ST 10.1 — lien « Importer » dans la navigation, réservé aux comptes connectés.

function fetchImplWith(utilisateur: unknown) {
  return vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ utilisateur }),
  } as Response);
}

describe("TopBar — lien Importer (ST 10.1)", () => {
  it("n'affiche pas le lien Importer tant que la session est inconnue", () => {
    // `fetchImpl` volontairement non résolu : la requête est en vol.
    const fetchImpl = vi.fn().mockReturnValue(new Promise(() => {}));
    render(<TopBar fetchImpl={fetchImpl as unknown as typeof fetch} />);

    expect(screen.queryByRole("button", { name: /Importer/i })).not.toBeInTheDocument();
  });

  it("masque le lien Importer pour un visiteur anonyme", async () => {
    const fetchImpl = fetchImplWith(null);
    render(<TopBar fetchImpl={fetchImpl as unknown as typeof fetch} />);

    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Se connecter/i })).toBeInTheDocument()
    );
    expect(screen.queryByRole("button", { name: /Importer/i })).not.toBeInTheDocument();
  });

  it("affiche le lien Importer pour un compte connecté et redirige vers /import", async () => {
    const fetchImpl = fetchImplWith({
      id: "u1",
      email: "a@b.com",
      nom: "Dupont",
      prenom: "Alice",
    });
    render(<TopBar fetchImpl={fetchImpl as unknown as typeof fetch} />);

    const importer = await screen.findByRole("button", { name: /Importer/i });
    expect(importer).toBeInTheDocument();

    const assign = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, assign },
    });

    importer.click();
    expect(assign).toHaveBeenCalledWith("/import");
  });
});

describe("TopBar — nom du compte connecté (ST 10.2)", () => {
  it("affiche « prénom nom » pour un compte connecté", async () => {
    const fetchImpl = fetchImplWith({
      id: "u1",
      email: "alice@example.com",
      nom: "Dupont",
      prenom: "Alice",
    });
    render(<TopBar fetchImpl={fetchImpl as unknown as typeof fetch} />);

    expect(await screen.findByText("Alice Dupont")).toBeInTheDocument();
  });

  it("fait du nom du compte un lien vers Mon espace (ST 13.3)", async () => {
    const fetchImpl = fetchImplWith({
      id: "u1",
      email: "alice@example.com",
      nom: "Dupont",
      prenom: "Alice",
    });
    render(<TopBar fetchImpl={fetchImpl as unknown as typeof fetch} />);

    expect(await screen.findByRole("link", { name: "Alice Dupont" })).toHaveAttribute(
      "href",
      "/mon-espace"
    );
  });

  it("replie sur l'e-mail quand nom et prénom sont vides (compte historique)", async () => {
    const fetchImpl = fetchImplWith({
      id: "u2",
      email: "sans-nom@example.com",
      nom: "",
      prenom: "",
    });
    render(<TopBar fetchImpl={fetchImpl as unknown as typeof fetch} />);

    expect(await screen.findByText("sans-nom@example.com")).toBeInTheDocument();
  });

  it("n'affiche aucun nom pour un visiteur anonyme", async () => {
    const fetchImpl = fetchImplWith(null);
    render(<TopBar fetchImpl={fetchImpl as unknown as typeof fetch} />);

    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Se connecter/i })).toBeInTheDocument()
    );
    expect(screen.queryByText(/@/)).not.toBeInTheDocument();
  });
});

describe("TopBar — lien « Administration »", () => {
  const base = { id: "u1", email: "a@b.com", nom: "Dupont", prenom: "Alice" };

  it.each(["MODERATEUR", "ADMIN"])("est proposé au rôle %s", async (role) => {
    render(<TopBar fetchImpl={fetchImplWith({ ...base, role }) as unknown as typeof fetch} />);
    expect(await screen.findByRole("link", { name: "Administration" })).toHaveAttribute("href", "/admin");
  });

  it.each([{ ...base, role: "UTILISATEUR" }, null])("est absent pour %o", async (utilisateur) => {
    render(<TopBar fetchImpl={fetchImplWith(utilisateur) as unknown as typeof fetch} />);
    await screen.findByRole("button", { name: utilisateur ? "Se déconnecter" : /Se connecter/ });
    expect(screen.queryByRole("link", { name: "Administration" })).not.toBeInTheDocument();
  });
});

describe("TopBar — page courante (refonte, R10)", () => {
  const sansReponse = () => vi.fn().mockReturnValue(new Promise(() => {})) as unknown as typeof fetch;

  it("ne marque aucune page courante sans `active`", () => {
    render(<TopBar fetchImpl={sansReponse()} />);
    expect(screen.getByRole("link", { name: "Bibliothèque" })).not.toHaveAttribute("aria-current");
  });

  it("marque « Bibliothèque » avec active=\"library\"", () => {
    render(<TopBar active="library" fetchImpl={sansReponse()} />);
    expect(screen.getByRole("link", { name: "Bibliothèque" })).toHaveAttribute(
      "aria-current",
      "page"
    );
  });
});

describe("TopBar — ordre sur écran étroit (direction §4)", () => {
  const compte = { id: "u1", email: "a@b.com", nom: "Dupont", prenom: "Alice" };

  /** Ordre des éléments focalisables de la barre : c'est celui du clavier. */
  async function ordre(etroit: boolean): Promise<string[]> {
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockReturnValue({
        matches: etroit,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })
    );
    const { container, unmount } = render(
      <TopBar fetchImpl={fetchImplWith(compte) as unknown as typeof fetch} />
    );
    await screen.findByRole("button", { name: /Importer/i });
    const noms = [...container.querySelectorAll("header a, header button")].map(
      (e) => e.getAttribute("aria-label") ?? e.textContent!.replace(/^AD/, "").trim()
    );
    unmount();
    vi.unstubAllGlobals();
    return noms;
  }

  it("garde la navigation avant le compte sur grand écran", async () => {
    expect(await ordre(false)).toEqual([
      "Doublure",
      "Bibliothèque",
      "Importer",
      "Mode scène",
      "Alice Dupont",
      "Se déconnecter",
    ]);
  });

  it("place le compte en première ligne, puis navigation, Importer et Mode scène", async () => {
    expect(await ordre(true)).toEqual([
      "Doublure",
      "Alice Dupont",
      "Se déconnecter",
      "Bibliothèque",
      "Importer",
      "Mode scène",
    ]);
  });
});

