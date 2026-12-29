import { describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LoginForm } from "../LoginForm";

// ST 4.2 — formulaire de connexion. `fetch` injecté.

const VALID_EMAIL = "alice@example.com";
const VALID_PASSWORD = "Corr3ct-horse-battery";

function jsonResponse(status: number, body: unknown): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
  } as Response;
}

async function fillAndSubmit(
  user: ReturnType<typeof userEvent.setup>,
  overrides: Partial<{ email: string; password: string }> = {}
) {
  await user.type(screen.getByLabelText("Adresse e-mail"), overrides.email ?? VALID_EMAIL);
  await user.type(screen.getByLabelText("Mot de passe"), overrides.password ?? VALID_PASSWORD);
  await user.click(screen.getByRole("button", { name: /Me connecter/i }));
}

describe("LoginForm", () => {
  it("exige les deux champs avant tout appel réseau", async () => {
    const fetchImpl = vi.fn();
    const user = userEvent.setup();
    render(<LoginForm fetchImpl={fetchImpl as unknown as typeof fetch} />);

    await user.click(screen.getByRole("button", { name: /Me connecter/i }));

    expect(await screen.findByText(/adresse e-mail est requise/i)).toBeInTheDocument();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("poste vers /api/auth/login et notifie le parent sur 200", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse(200, {
        utilisateur: { id: "u1", email: VALID_EMAIL, statut: "ACTIF", dateCreation: "2026-08-28T00:00:00.000Z" },
      })
    );
    const onLoggedIn = vi.fn();
    const user = userEvent.setup();
    render(<LoginForm fetchImpl={fetchImpl as unknown as typeof fetch} onLoggedIn={onLoggedIn} />);

    await fillAndSubmit(user);

    await waitFor(() =>
      expect(fetchImpl).toHaveBeenCalledWith("/api/auth/login", expect.objectContaining({ method: "POST" }))
    );
    expect(onLoggedIn).toHaveBeenCalledWith(expect.objectContaining({ email: VALID_EMAIL }));
  });

  it("affiche un message générique sur 401 (sans désigner le champ fautif)", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(401, { error: "Adresse e-mail ou mot de passe incorrect." }));
    const user = userEvent.setup();
    render(<LoginForm fetchImpl={fetchImpl as unknown as typeof fetch} />);

    await fillAndSubmit(user);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/incorrect/i);
    // Le message n'est rattaché à aucun champ précis.
    expect(screen.getByLabelText("Adresse e-mail")).not.toHaveAttribute("aria-invalid", "true");
  });

  it("affiche un message global sur 429", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse(429, { error: "Trop de tentatives de connexion. Réessayez dans quelques minutes." })
    );
    const user = userEvent.setup();
    render(<LoginForm fetchImpl={fetchImpl as unknown as typeof fetch} />);

    await fillAndSubmit(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(/Trop de tentatives/i);
  });

  it("propose un lien vers l'inscription", () => {
    render(<LoginForm fetchImpl={vi.fn() as unknown as typeof fetch} />);
    expect(screen.getByRole("link", { name: /Créer un compte/i })).toHaveAttribute("href", "/inscription");
  });
});

// Mise à jour ST 4.2 — case « Rester connecté ».
describe("LoginForm — Rester connecté", () => {
  it("est décochée par défaut et envoie rememberMe: false si l'utilisateur ne la touche pas", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse(200, {
        utilisateur: { id: "u1", email: VALID_EMAIL, statut: "ACTIF", dateCreation: "2026-08-28T00:00:00.000Z" },
      })
    );
    const user = userEvent.setup();
    render(<LoginForm fetchImpl={fetchImpl as unknown as typeof fetch} />);

    expect(screen.getByRole("checkbox", { name: /Rester connecté/i })).not.toBeChecked();

    await fillAndSubmit(user);

    await waitFor(() => expect(fetchImpl).toHaveBeenCalled());
    const [, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toMatchObject({ rememberMe: false });
  });

  it("envoie rememberMe: true quand la case est cochée", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse(200, {
        utilisateur: { id: "u1", email: VALID_EMAIL, statut: "ACTIF", dateCreation: "2026-08-28T00:00:00.000Z" },
      })
    );
    const user = userEvent.setup();
    render(<LoginForm fetchImpl={fetchImpl as unknown as typeof fetch} />);

    await user.click(screen.getByRole("checkbox", { name: /Rester connecté/i }));
    await fillAndSubmit(user);

    await waitFor(() => expect(fetchImpl).toHaveBeenCalled());
    const [, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toMatchObject({ rememberMe: true });
  });
});

describe("LoginForm — service coupé (I3)", () => {
  it("503 : message de panne (pas « identifiants incorrects »), champs conservés, « Réessayer » renvoie la demande", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(503, {
          error: "Le service est momentanément indisponible. Réessayez dans un instant.",
          code: "SERVICE_INDISPONIBLE",
        })
      )
      .mockResolvedValueOnce(
        jsonResponse(200, {
          utilisateur: { id: "u1", email: VALID_EMAIL, statut: "ACTIF", dateCreation: "2026-08-28T00:00:00.000Z" },
        })
      );
    const onLoggedIn = vi.fn();
    const user = userEvent.setup();
    render(<LoginForm fetchImpl={fetchImpl as unknown as typeof fetch} onLoggedIn={onLoggedIn} />);

    await fillAndSubmit(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(/momentanément indisponible/i);
    expect(screen.getByRole("alert")).not.toHaveTextContent(/incorrect/i);
    expect(screen.getByLabelText("Adresse e-mail")).toHaveValue(VALID_EMAIL);

    await user.click(screen.getByRole("button", { name: /Réessayer/i }));

    await waitFor(() => expect(onLoggedIn).toHaveBeenCalledTimes(1));
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("coupure réseau : message clair et bouton « Réessayer »", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    const user = userEvent.setup();
    render(<LoginForm fetchImpl={fetchImpl as unknown as typeof fetch} />);

    await fillAndSubmit(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(/Impossible de contacter le serveur/i);
    expect(screen.getByRole("button", { name: /Réessayer/i })).toBeEnabled();
  });

  it("aucune réponse : la demande est abandonnée à 15 s, le bouton redevient actif", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const fetchImpl = vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () =>
              reject(new DOMException("aborted", "AbortError"))
            );
          })
      );
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<LoginForm fetchImpl={fetchImpl as unknown as typeof fetch} />);

      await fillAndSubmit(user);
      expect(screen.getByRole("button", { name: /Connexion…/i })).toBeDisabled();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(15_100);
      });

      expect(await screen.findByRole("alert")).toHaveTextContent(/trop de temps à répondre/i);
      expect(screen.getByRole("button", { name: /Réessayer/i })).toBeEnabled();
    } finally {
      vi.useRealTimers();
    }
  });
});
