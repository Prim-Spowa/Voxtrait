import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ImportsValidationDashboard from "../ImportsValidationDashboard";
import type { ImportEnAttenteView } from "@/lib/catalogueAdminClient";

// ST 13.2 — file de validation : publication, refus motivé, conflit 409.

vi.mock("@/components/VideoPlayer", () => ({
  VideoPlayer: ({ title }: { title: string }) => <div data-testid="lecteur">{title}</div>,
}));

const item: ImportEnAttenteView = {
  id: "e1",
  titre: "Scène du pont",
  origine: "JP",
  type: "DESSIN_ANIME",
  source: "UPLOAD",
  urlSource: "/api/media/play/imports/output/e1.mp4",
  dureeSecondes: 95,
  dateImport: "2026-11-20T10:00:00.000Z",
  certificationDroitsLe: "2026-11-20T09:59:00.000Z",
  importeur: { prenom: "Léa", nom: "Martin", email: "lea@exemple.fr" },
};

function reponse(body: unknown, status = 200) {
  return { ok: status < 400, status, json: async () => body } as Response;
}

describe("ImportsValidationDashboard (ST 13.2)", () => {
  it("affiche un message quand la file est vide", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(reponse({ items: [], total: 0 }));
    render(<ImportsValidationDashboard fetchImpl={fetchImpl} />);
    expect(await screen.findByText(/rien à valider/i)).toBeInTheDocument();
  });

  it("affiche les informations de l'import et le publie", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(reponse({ items: [item], total: 1 }))
      .mockResolvedValueOnce(reponse({ id: "e1", statut: "VALIDE" }));
    const user = userEvent.setup();
    render(<ImportsValidationDashboard fetchImpl={fetchImpl} />);

    const carte = await screen.findByRole("article", { name: "Scène du pont" });
    expect(within(carte).getByText(/Léa Martin \(lea@exemple.fr\)/)).toBeInTheDocument();
    expect(within(carte).getByText("1 min 35 s")).toBeInTheDocument();
    expect(within(carte).getByText(/Droits certifiés le/)).toBeInTheDocument();

    await user.click(within(carte).getByRole("button", { name: /publier/i }));

    expect(fetchImpl).toHaveBeenLastCalledWith(
      "/api/admin/imports/e1",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ decision: "PUBLIER" }) })
    );
    expect(await screen.findByText(/est publié dans la bibliothèque/)).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });

  it("présente « Refuser » en action destructive, séparée de « Publier »", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(reponse({ items: [item], total: 1 }));
    render(<ImportsValidationDashboard fetchImpl={fetchImpl} />);

    const refuser = await screen.findByRole("button", { name: /^refuser$/i });
    expect(refuser).toHaveClass("btn--danger");
    const zone = refuser.closest(".frm-zone-danger");
    expect(zone).not.toBeNull();
    expect(zone).not.toContainElement(screen.getByRole("button", { name: /publier/i }));
  });

  it("bloque un refus sans motif puis envoie le motif saisi", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(reponse({ items: [item], total: 1 }))
      .mockResolvedValueOnce(reponse({ id: "e1", statut: "REJETE" }));
    const user = userEvent.setup();
    render(<ImportsValidationDashboard fetchImpl={fetchImpl} />);

    await user.click(await screen.findByRole("button", { name: /^refuser$/i }));
    await user.click(screen.getByRole("button", { name: /confirmer le refus/i }));
    expect(screen.getByText("Le motif est obligatoire.")).toBeInTheDocument();
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    await user.type(screen.getByLabelText(/motif du refus/i), "Son inaudible");
    await user.click(screen.getByRole("button", { name: /confirmer le refus/i }));

    await waitFor(() =>
      expect(fetchImpl).toHaveBeenLastCalledWith(
        "/api/admin/imports/e1",
        expect.objectContaining({
          body: JSON.stringify({ decision: "REFUSER", motif: "Son inaudible" }),
        })
      )
    );
    expect(await screen.findByText(/a été refusé/)).toBeInTheDocument();
  });

  it("retire de la file un import déjà traité ailleurs (409)", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(reponse({ items: [item], total: 1 }))
      .mockResolvedValueOnce(reponse({ error: "Cet import a déjà été traité.", statut: "VALIDE" }, 409));
    const user = userEvent.setup();
    render(<ImportsValidationDashboard fetchImpl={fetchImpl} />);

    await user.click(await screen.findByRole("button", { name: /publier/i }));
    expect(await screen.findByText(/déjà été traité par un autre modérateur/)).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });
});
