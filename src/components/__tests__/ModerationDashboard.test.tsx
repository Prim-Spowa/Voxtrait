import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ModerationDashboard } from "../ModerationDashboard";
import {
  MODERATION_API_PATH,
  type SignalementModereView,
} from "@/lib/moderationClient";

// ST 7.2 — dashboard client. `fetch` injecté (même convention que
// SignalerButton, ST 7.1).

const SIGNALEMENT: SignalementModereView = {
  id: "sig-1",
  contenuType: "EXTRAIT",
  contenuId: "extrait-42",
  motif: "Contenu choquant",
  auteurId: "user-3",
  statut: "EN_ATTENTE",
  dateCreation: "2026-09-04T09:00:00.000Z",
  nombreSignalementsContenu: 2,
  contenu: {
    titre: "Scène du pont",
    statut: "VALIDE",
    auteur: { id: "user-A", nom: "Alice Auteur", suspendu: false },
    apercu: { source: "UPLOAD", url: "/api/media/play/imports/output/x.mp4" },
  },
};

function fileFetch(items = [SIGNALEMENT]) {
  return vi.fn(async (url: string, init?: RequestInit) => {
    if (!init || init.method === undefined) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          items,
          pagination: { page: 1, pageSize: 20, total: items.length, totalPages: 1 },
        }),
      } as Response;
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        decision: { id: "dec-1", action: "REJET_SIGNALEMENT" },
        signalement: { ...SIGNALEMENT, statut: "REJETE" },
      }),
    } as Response;
  });
}

describe("ModerationDashboard", () => {
  it("charge et affiche la file avec motif, regroupement et auteur", async () => {
    render(<ModerationDashboard fetchImpl={fileFetch() as unknown as typeof fetch} />);

    expect(await screen.findByText("Contenu choquant")).toBeInTheDocument();
    expect(screen.getByText(/2 signalements sur ce contenu/i)).toBeInTheDocument();
    expect(screen.getByText(/signalé par le compte user-3/i)).toBeInTheDocument();
    expect(screen.getByText("Scène du pont")).toBeInTheDocument();
    expect(screen.getByText(/Auteur du contenu : Alice Auteur/)).toBeInTheDocument();
  });

  it("affiche un message quand la file est vide", async () => {
    render(<ModerationDashboard fetchImpl={fileFetch([]) as unknown as typeof fetch} />);
    expect(await screen.findByText(/Aucun signalement/i)).toBeInTheDocument();
  });

  it("envoie l'action REJETER puis recharge la file", async () => {
    const fetchImpl = fileFetch();
    render(<ModerationDashboard fetchImpl={fetchImpl as unknown as typeof fetch} />);

    const carte = (await screen.findByText("Contenu choquant")).closest("li")!;
    await userEvent.click(within(carte).getByRole("button", { name: /Rejeter/i }));

    await waitFor(() =>
      expect(
        fetchImpl.mock.calls.some(
          ([url, init]) => url === MODERATION_API_PATH && (init as RequestInit)?.method === "POST"
        )
      ).toBe(true)
    );
    const post = fetchImpl.mock.calls.find(
      ([, init]) => (init as RequestInit)?.method === "POST"
    )!;
    expect(JSON.parse((post[1] as RequestInit).body as string)).toEqual({
      action: "REJETER",
      signalementId: "sig-1",
    });
    expect(await screen.findByRole("status")).toHaveTextContent(/Décision enregistrée/i);
  });

  it("affiche l'erreur serveur si l'action échoue (ex. 409 déjà traité)", async () => {
    const fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
      if (!init?.method) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            items: [SIGNALEMENT],
            pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
          }),
        } as Response;
      }
      return {
        ok: false,
        status: 409,
        json: async () => ({ error: "Le signalement a déjà été traité (statut RETENU)." }),
      } as Response;
    });

    render(<ModerationDashboard fetchImpl={fetchImpl as unknown as typeof fetch} />);
    const carte = (await screen.findByText("Contenu choquant")).closest("li")!;
    await userEvent.click(within(carte).getByRole("button", { name: /Rejeter/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/déjà été traité/i);
  });

  it("I2 : « Suspendre le compte » nomme l'auteur du contenu, demande confirmation et n'envoie jamais de compte cible", async () => {
    const fetchImpl = fileFetch();
    render(<ModerationDashboard fetchImpl={fetchImpl as unknown as typeof fetch} />);
    const carte = (await screen.findByText("Contenu choquant")).closest("li")!;

    await userEvent.click(within(carte).getByRole("button", { name: /^Suspendre le compte$/i }));
    // Rien n'est envoyé avant la confirmation, et le compte visé est nommé.
    expect(fetchImpl.mock.calls.some(([, init]) => (init as RequestInit)?.method === "POST")).toBe(false);
    const confirmation = within(carte).getByRole("group", { name: /Confirmer la suspension/i });
    expect(confirmation).toHaveTextContent(/Alice Auteur/);
    expect(confirmation).toHaveTextContent(/signalement n'est pas concerné/i);

    await userEvent.click(within(carte).getByRole("button", { name: /Confirmer la suspension de Alice Auteur/i }));
    await waitFor(() =>
      expect(fetchImpl.mock.calls.some(([, init]) => (init as RequestInit)?.method === "POST")).toBe(true)
    );
    const post = fetchImpl.mock.calls.find(([, init]) => (init as RequestInit)?.method === "POST")!;
    const corps = JSON.parse((post[1] as RequestInit).body as string);
    expect(corps).toEqual({ action: "SUSPENDRE_COMPTE", signalementId: "sig-1" });
    expect(corps).not.toHaveProperty("compteCibleId");
  });

  it("annuler la confirmation n'envoie rien", async () => {
    const fetchImpl = fileFetch();
    render(<ModerationDashboard fetchImpl={fetchImpl as unknown as typeof fetch} />);
    const carte = (await screen.findByText("Contenu choquant")).closest("li")!;
    await userEvent.click(within(carte).getByRole("button", { name: /^Suspendre le compte$/i }));
    await userEvent.click(within(carte).getByRole("button", { name: "Annuler" }));
    expect(within(carte).queryByRole("group", { name: /Confirmer/i })).not.toBeInTheDocument();
    expect(fetchImpl.mock.calls.some(([, init]) => (init as RequestInit)?.method === "POST")).toBe(false);
  });

  it("I2 : signalement anonyme avec auteur du contenu connu : suspension possible", async () => {
    const anonyme = { ...SIGNALEMENT, id: "sig-2", auteurId: null };
    render(<ModerationDashboard fetchImpl={fileFetch([anonyme]) as unknown as typeof fetch} />);
    const carte = (await screen.findByText("Contenu choquant")).closest("li")!;
    expect(within(carte).getByText(/visiteur anonyme/i)).toBeInTheDocument();
    expect(within(carte).getByRole("button", { name: /^Suspendre le compte$/i })).toBeEnabled();
  });

  it("I2 : contenu sans auteur connu : bouton désactivé avec explication", async () => {
    const sansAuteur = { ...SIGNALEMENT, contenu: { ...SIGNALEMENT.contenu!, auteur: null } };
    render(<ModerationDashboard fetchImpl={fileFetch([sansAuteur]) as unknown as typeof fetch} />);
    const carte = (await screen.findByText("Contenu choquant")).closest("li")!;
    expect(within(carte).getByRole("button", { name: /^Suspendre le compte$/i })).toBeDisabled();
    expect(within(carte).getByText(/auteur de ce contenu est inconnu/i)).toBeInTheDocument();
  });

  it("M2 : contenu introuvable (supprimé) : état clair, retrait et suspension désactivés", async () => {
    const supprime = { ...SIGNALEMENT, contenu: null };
    render(<ModerationDashboard fetchImpl={fileFetch([supprime]) as unknown as typeof fetch} />);
    const carte = (await screen.findByText("Contenu choquant")).closest("li")!;
    expect(within(carte).getByText(/Contenu introuvable : il a été supprimé/i)).toBeInTheDocument();
    expect(within(carte).getByRole("button", { name: /Retirer le contenu/i })).toBeDisabled();
    expect(within(carte).getByRole("button", { name: /^Suspendre le compte$/i })).toBeDisabled();
  });

  it("M2 : contenu déjà retiré : badge « Déjà retiré »", async () => {
    const retire = { ...SIGNALEMENT, contenu: { ...SIGNALEMENT.contenu!, statut: "RETRAIT_MODERATION" } };
    render(<ModerationDashboard fetchImpl={fileFetch([retire]) as unknown as typeof fetch} />);
    const carte = (await screen.findByText("Contenu choquant")).closest("li")!;
    expect(within(carte).getByText("Déjà retiré")).toBeInTheDocument();
    expect(within(carte).getByText(/n'est plus en ligne/i)).toBeInTheDocument();
  });

  it("M2 : l'aperçu d'un fichier se déploie à la demande (vidéo), et se masque", async () => {
    const { container } = render(<ModerationDashboard fetchImpl={fileFetch() as unknown as typeof fetch} />);
    const carte = (await screen.findByText("Contenu choquant")).closest("li")!;
    expect(container.querySelector("video")).toBeNull();
    await userEvent.click(within(carte).getByRole("button", { name: "Voir l'aperçu" }));
    expect(container.querySelector("video")?.getAttribute("src")).toBe("/api/media/play/imports/output/x.mp4");
    await userEvent.click(within(carte).getByRole("button", { name: "Masquer l'aperçu" }));
    expect(container.querySelector("video")).toBeNull();
  });

  it("M2 : l'aperçu d'un lien n'accepte qu'une iframe YouTube / Vimeo", async () => {
    const embed = {
      ...SIGNALEMENT,
      contenu: { ...SIGNALEMENT.contenu!, apercu: { source: "EMBED" as const, url: "https://www.youtube.com/embed/abcdefghijk" } },
    };
    const mauvais = {
      ...SIGNALEMENT,
      id: "sig-3",
      motif: "Autre",
      contenu: { ...SIGNALEMENT.contenu!, apercu: { source: "EMBED" as const, url: "https://evil.example/embed/x" } },
    };
    const { container } = render(
      <ModerationDashboard fetchImpl={fileFetch([embed, mauvais]) as unknown as typeof fetch} />
    );
    const carteOk = (await screen.findByText("Contenu choquant")).closest("li")!;
    const carteKo = screen.getByText("Autre").closest("li")!;
    await userEvent.click(within(carteOk).getByRole("button", { name: "Voir l'aperçu" }));
    await userEvent.click(within(carteKo).getByRole("button", { name: "Voir l'aperçu" }));
    const iframes = container.querySelectorAll("iframe");
    expect(iframes).toHaveLength(1);
    expect(iframes[0].getAttribute("src")).toBe("https://www.youtube.com/embed/abcdefghijk");
    expect(within(carteKo).getByText(/Aperçu indisponible/i)).toBeInTheDocument();
  });
});
