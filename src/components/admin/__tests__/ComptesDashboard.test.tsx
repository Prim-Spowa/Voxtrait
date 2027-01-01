import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ComptesDashboard from "../ComptesDashboard";
import type { CompteAdminView, ComptesAdminResponse } from "@/lib/comptesAdminClient";

function compte(partiel: Partial<CompteAdminView> = {}): CompteAdminView {
  return {
    id: "u1",
    prenom: "Alice",
    nom: "Martin",
    email: "alice@exemple.fr",
    role: "UTILISATEUR",
    statut: "ACTIF",
    dateCreation: "2026-09-01T08:00:00.000Z",
    suspendable: true,
    ...partiel,
  };
}

function liste(items: CompteAdminView[], partiel: Partial<ComptesAdminResponse> = {}): ComptesAdminResponse {
  return { items, total: items.length, page: 1, pageSize: 50, totalPages: 1, ...partiel };
}

const reponse = (status: number, body: unknown) =>
  ({ ok: status < 300, status, json: async () => body }) as Response;

/** `lectures` : une réponse par GET (la dernière est répétée) ; `patch` : les PATCH. */
function faux(lectures: Response[], patch: () => Promise<Response> = async () => reponse(200, compte())) {
  const appels: { url: string; init?: RequestInit }[] = [];
  const fetchImpl = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    appels.push({ url: String(url), init });
    if (init?.method === "PATCH") return patch();
    return lectures.length > 1 ? lectures.shift()! : lectures[0];
  });
  return { fetchImpl: fetchImpl as unknown as typeof fetch, appels };
}

const patchs = (appels: { init?: RequestInit }[]) => appels.filter((a) => a.init?.method === "PATCH");

describe("ComptesDashboard", () => {
  it("affiche le chargement puis l'état vide", async () => {
    const { fetchImpl } = faux([reponse(200, liste([], { total: 0 }))]);
    render(<ComptesDashboard fetchImpl={fetchImpl} />);
    expect(screen.getByText("Chargement des comptes…")).toBeInTheDocument();
    expect(await screen.findByText(/Aucun compte ne correspond/)).toBeInTheDocument();
  });

  it("propose une action selon `suspendable` et le statut, avec des libellés français", async () => {
    const { fetchImpl } = faux([
      reponse(
        200,
        liste([
          compte(),
          compte({ id: "u2", prenom: "Root", nom: "Admin", role: "ADMIN", suspendable: false }),
          compte({ id: "u3", prenom: "Bob", nom: "Susp", statut: "SUSPENDU", suspendable: false }),
        ])
      ),
    ]);
    render(<ComptesDashboard fetchImpl={fetchImpl} />);
    const cartes = await screen.findAllByRole("listitem");
    expect(within(cartes[0]).getByRole("button", { name: /Suspendre le compte de Alice/ })).toBeEnabled();
    expect(within(cartes[1]).queryByRole("button")).toBeNull();
    expect(cartes[1]).toHaveTextContent("Administrateur");
    expect(within(cartes[2]).getByRole("button", { name: /Réactiver le compte de Bob/ })).toBeEnabled();
    expect(cartes[2]).toHaveTextContent("Suspendu");
  });

  it("envoie la recherche à la validation (Entrée), le filtre et la page", async () => {
    const user = userEvent.setup();
    const { fetchImpl, appels } = faux([reponse(200, liste([compte()], { total: 120, totalPages: 3 }))]);
    render(<ComptesDashboard fetchImpl={fetchImpl} />);
    await screen.findByRole("listitem");

    await user.type(screen.getByLabelText(/Rechercher/), "alice martin{Enter}");
    await waitFor(() => expect(appels.at(-1)!.url).toBe("/api/admin/comptes?q=alice+martin&page=1"));
    await user.selectOptions(screen.getByLabelText("Statut"), "SUSPENDU");
    await waitFor(() =>
      expect(appels.at(-1)!.url).toBe("/api/admin/comptes?q=alice+martin&statut=SUSPENDU&page=1")
    );
    await user.click(await screen.findByRole("button", { name: "Suivant" }));
    await waitFor(() => expect(appels.at(-1)!.url).toMatch(/page=2$/));
  });

  it("coupe la recherche à 100 caractères", async () => {
    const user = userEvent.setup();
    const { fetchImpl } = faux([reponse(200, liste([]))]);
    render(<ComptesDashboard fetchImpl={fetchImpl} />);
    const champ = screen.getByLabelText(/Rechercher/);
    await user.click(champ);
    await user.paste("a".repeat(150));
    expect(champ).toHaveValue("a".repeat(100));
  });

  it("ne suspend qu'après confirmation, avec le motif, puis l'annonce", async () => {
    const user = userEvent.setup();
    const { fetchImpl, appels } = faux([
      reponse(200, liste([compte()])),
      reponse(200, liste([compte({ statut: "SUSPENDU", suspendable: false })])),
    ]);
    render(<ComptesDashboard fetchImpl={fetchImpl} />);

    await user.click(await screen.findByRole("button", { name: /Suspendre le compte/ }));
    await user.click(screen.getByRole("button", { name: "Annuler" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(patchs(appels)).toHaveLength(0);

    await user.click(screen.getByRole("button", { name: /Suspendre le compte/ }));
    await user.type(screen.getByLabelText(/Motif/), "Spam");
    await user.click(screen.getByRole("button", { name: "Confirmer la suspension" }));

    const message = await screen.findByRole("status");
    expect(message).toHaveTextContent("Le compte de Alice Martin est suspendu.");
    expect(patchs(appels)).toHaveLength(1);
    const envoi = appels.find((a) => a.init?.method === "PATCH")!;
    expect(envoi.url).toBe("/api/admin/comptes/u1");
    expect(JSON.parse(String(envoi.init!.body))).toEqual({ action: "SUSPENDRE", motif: "Spam" });
    expect(await screen.findByRole("button", { name: /Réactiver/ })).toBeInTheDocument();
    await waitFor(() => expect(message).toHaveFocus());
  });

  it("pendant l'envoi : boutons désactivés, Échap sans effet, un seul PATCH", async () => {
    const user = userEvent.setup();
    let repondre!: (r: Response) => void;
    const attente = new Promise<Response>((r) => (repondre = r));
    const { fetchImpl, appels } = faux([reponse(200, liste([compte()]))], () => attente);
    render(<ComptesDashboard fetchImpl={fetchImpl} />);

    await user.click(await screen.findByRole("button", { name: /Suspendre le compte/ }));
    await user.click(screen.getByRole("button", { name: "Confirmer la suspension" }));
    expect(screen.getByRole("button", { name: "Suspension…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Annuler" })).toBeDisabled();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(patchs(appels)).toHaveLength(1);

    repondre(reponse(200, compte()));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("garde le motif saisi quand le réseau échoue", async () => {
    const user = userEvent.setup();
    const { fetchImpl } = faux([reponse(200, liste([compte()]))], async () => {
      throw new TypeError("réseau");
    });
    render(<ComptesDashboard fetchImpl={fetchImpl} />);
    await user.click(await screen.findByRole("button", { name: /Suspendre le compte/ }));
    await user.type(screen.getByLabelText(/Motif/), "Spam");
    await user.click(screen.getByRole("button", { name: "Confirmer la suspension" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Vérifiez votre connexion");
    expect(screen.getByLabelText(/Motif/)).toHaveValue("Spam");
  });

  it("409 : ferme la confirmation, affiche le message et relit la liste", async () => {
    const user = userEvent.setup();
    const { fetchImpl } = faux(
      [
        reponse(200, liste([compte()])),
        reponse(200, liste([compte({ statut: "SUSPENDU", suspendable: false })])),
      ],
      async () => reponse(409, { error: "Ce compte est déjà suspendu.", code: "DEJA_SUSPENDU" })
    );
    render(<ComptesDashboard fetchImpl={fetchImpl} />);
    await user.click(await screen.findByRole("button", { name: /Suspendre le compte/ }));
    await user.click(screen.getByRole("button", { name: "Confirmer la suspension" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Ce compte est déjà suspendu.");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText("DEJA_SUSPENDU")).toBeNull();
    expect(await screen.findByRole("button", { name: /Réactiver/ })).toBeInTheDocument();
  });

  it("réactive directement et signale un échec", async () => {
    const user = userEvent.setup();
    const { fetchImpl, appels } = faux(
      [reponse(200, liste([compte({ statut: "SUSPENDU", suspendable: false })]))],
      async () => reponse(500, {})
    );
    render(<ComptesDashboard fetchImpl={fetchImpl} />);
    await user.click(await screen.findByRole("button", { name: /Réactiver/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("L'action a échoué");
    expect(JSON.parse(String(patchs(appels)[0].init!.body))).toEqual({ action: "REACTIVER" });
  });

  it("erreur de chargement : « Réessayer » relance", async () => {
    const user = userEvent.setup();
    const { fetchImpl } = faux([reponse(500, {}), reponse(200, liste([compte()]))]);
    render(<ComptesDashboard fetchImpl={fetchImpl} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Impossible de charger les comptes");
    await user.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByRole("listitem")).toHaveTextContent("alice@exemple.fr");
  });

  it.each([
    [401, "session a expiré", "Me reconnecter"],
    [403, "Accès refusé", null],
  ])("%i : explique quoi faire, sans « Réessayer »", async (status, texte, lien) => {
    const { fetchImpl } = faux([reponse(status, {})]);
    render(<ComptesDashboard fetchImpl={fetchImpl} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(texte);
    expect(screen.queryByRole("button", { name: "Réessayer" })).toBeNull();
    if (lien) {
      expect(screen.getByRole("link", { name: lien })).toHaveAttribute("href", "/connexion?next=%2Fadmin%2Fcomptes");
    }
  });
});
