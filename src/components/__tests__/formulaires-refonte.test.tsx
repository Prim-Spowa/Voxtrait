import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LoginForm } from "../LoginForm";
import { RegisterForm } from "../RegisterForm";
import { DemandeRetraitForm } from "../DemandeRetraitForm";
import { DemandesRetraitDashboard } from "../DemandesRetraitDashboard";
import {
  DEMANDES_RETRAIT_RAPPORT_API_PATH,
  type DemandeRetraitModereView,
} from "@/lib/demandeRetraitClient";

// Refonte visuelle — formulaires et administration : ce que les nouveaux
// habillages garantissent (anomalie A1 du badge, alertes, confirmations, zones
// d'actions destructives). Les comportements métier restent couverts par les
// tests existants de chaque composant.

vi.mock("@/components/nav/TopBar", () => ({ TopBar: () => <header data-testid="topbar" /> }));
vi.mock("@/components/nav/Footer", () => ({ Footer: () => <footer data-testid="footer" /> }));
vi.mock("next/headers", () => ({ cookies: async () => ({}) }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/moderationAuth", () => ({
  exigerRole: vi.fn(),
  NonAuthentifieError: class extends Error {},
}));

function jsonResponse(status: number, body: unknown): Response {
  return { status, ok: status >= 200 && status < 300, json: async () => body } as Response;
}

const DEMANDE: DemandeRetraitModereView = {
  id: "dr-1",
  contenuType: "EXTRAIT",
  contenuId: "extrait-42",
  oeuvre: "Le Grand Bleu",
  demandeurNom: "Ada Lovelace",
  demandeurEmail: "ada@example.com",
  demandeurOrganisation: null,
  motif: "Titulaire des droits.",
  declarationBonneFoi: true,
  statut: "EN_ATTENTE",
  commentaireTraitement: null,
  traiteeParId: null,
  dateCreation: "2026-09-04T09:00:00.000Z",
  dateTraitement: null,
  delaiTraitementHeures: null,
};

describe("Connexion", () => {
  it("« Rester connecté » est une vraie case avec son explication en description", () => {
    render(<LoginForm />);
    const case_ = screen.getByRole("checkbox", { name: "Rester connecté" });
    expect(case_).not.toBeChecked();
    expect(case_).toHaveAccessibleDescription(/30 jours/);
  });

  it("une erreur globale s'affiche dans un bloc d'alerte et conserve la saisie", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(401, { error: "x" }));
    const user = userEvent.setup();
    render(<LoginForm fetchImpl={fetchImpl as unknown as typeof fetch} />);
    await user.type(screen.getByLabelText("Adresse e-mail"), "a@b.fr");
    await user.type(screen.getByLabelText("Mot de passe"), "Secret-123456");
    await user.click(screen.getByRole("button", { name: /Me connecter/i }));
    const alerte = await screen.findByRole("alert");
    expect(alerte).toHaveClass("alerte", "alerte--erreur");
    expect(screen.getByLabelText("Adresse e-mail")).toHaveValue("a@b.fr");
  });

  it("l'erreur d'un champ est liée au champ", async () => {
    const user = userEvent.setup();
    render(<LoginForm />);
    await user.click(screen.getByRole("button", { name: /Me connecter/i }));
    const champ = await screen.findByLabelText("Adresse e-mail");
    expect(champ).toHaveAttribute("aria-invalid", "true");
    expect(champ).toHaveAccessibleDescription(/adresse e-mail est requise/i);
  });
});

describe("Inscription", () => {
  it("la confirmation « Compte créé » porte une pastille décorative et reste annoncée", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse(201, { utilisateur: { id: "u1", email: "alice@example.com" } })
    );
    const user = userEvent.setup();
    render(<RegisterForm fetchImpl={fetchImpl as unknown as typeof fetch} />);
    await user.type(screen.getByLabelText("Adresse e-mail"), "alice@example.com");
    await user.type(screen.getByLabelText("Nom"), "Martin");
    await user.type(screen.getByLabelText("Prénom"), "Alice");
    await user.type(screen.getByLabelText("Âge"), "30");
    await user.type(screen.getByLabelText("Mot de passe"), "Corr3ct-horse-battery");
    await user.type(screen.getByLabelText("Confirmer le mot de passe"), "Corr3ct-horse-battery");
    await user.click(screen.getByRole("checkbox", { name: /conditions générales/i }));
    await user.click(screen.getByRole("button", { name: /Créer mon compte/i }));

    expect(await screen.findByRole("heading", { name: "Compte créé" })).toBeInTheDocument();
    const statut = screen.getByRole("status");
    expect(statut).toHaveTextContent("alice@example.com");
    const pastille = document.querySelector(".frm-reussite");
    expect(pastille).toHaveAttribute("aria-hidden", "true");
    expect(pastille).toHaveClass("anim-reussite");
  });

  it("l'erreur sur les CGU apparaît sous la case", async () => {
    const user = userEvent.setup();
    render(<RegisterForm />);
    await user.click(screen.getByRole("button", { name: /Créer mon compte/i }));
    const caseCgu = await screen.findByRole("checkbox", { name: /conditions générales/i });
    expect(caseCgu).toHaveAttribute("aria-invalid", "true");
    const bloc = caseCgu.closest(".frm-cgu-case") as HTMLElement;
    expect(within(bloc).getByRole("alert")).toBeInTheDocument();
  });
});

describe("Demande de retrait", () => {
  it("l'accusé de réception est une carte annoncée, avec référence et pastille décorative", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(201, { demande: { id: "dr-9" } }));
    const user = userEvent.setup();
    render(<DemandeRetraitForm fetchImpl={fetchImpl as unknown as typeof fetch} />);
    await user.type(screen.getByLabelText(/Identifiant \/ URL/i), "extrait-1");
    await user.type(screen.getByLabelText("Œuvre concernée (titre du film, de la série…)"), "Le Grand Bleu");
    await user.type(screen.getByLabelText("Votre nom"), "Ada");
    await user.type(screen.getByLabelText("Email de contact"), "ada@example.com");
    await user.type(screen.getByLabelText(/Exposé de la demande/i), "Titulaire des droits.");
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: /Envoyer la demande de retrait/i }));

    const statut = await screen.findByRole("status");
    expect(statut).toHaveTextContent(/bien été reçue/i);
    expect(statut).toHaveTextContent("dr-9");
    expect(statut.querySelector(".frm-reussite")).toHaveAttribute("aria-hidden", "true");
  });

  it("les champs sont regroupés en trois cartes", () => {
    const { container } = render(<DemandeRetraitForm />);
    expect(container.querySelectorAll(".frm-groupe")).toHaveLength(3);
  });
});

describe("Admin — demandes de retrait", () => {
  function fetchAvec(items: DemandeRetraitModereView[]) {
    return vi.fn(async (url: string) => {
      if (url.startsWith(DEMANDES_RETRAIT_RAPPORT_API_PATH)) return jsonResponse(404, {});
      return jsonResponse(200, {
        items,
        pagination: { page: 1, pageSize: 20, total: items.length, totalPages: 1 },
      });
    });
  }

  it("A1 : le badge de statut est insécable et ne se comprime pas (360 px)", async () => {
    render(<DemandesRetraitDashboard fetchImpl={fetchAvec([DEMANDE]) as unknown as typeof fetch} />);
    const carte = (await screen.findByText(/Le Grand Bleu/)).closest("li") as HTMLElement;
    const badge = within(carte).getByText("En attente");
    expect(badge.style.whiteSpace).toBe("nowrap");
    expect(badge.style.flexShrink).toBe("0");
  });

  it("l'action destructive est séparée des autres actions", async () => {
    render(<DemandesRetraitDashboard fetchImpl={fetchAvec([DEMANDE]) as unknown as typeof fetch} />);
    const retirer = await screen.findByRole("button", { name: "Retirer le contenu" });
    expect(retirer.closest(".frm-zone-danger")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Rejeter la demande" }).closest(".frm-zone-danger")).toBeNull();
  });

  it("pendant le chargement : squelettes masqués aux lecteurs d'écran, texte conservé", async () => {
    const attente = new Promise<Response>(() => {});
    const { container } = render(
      <DemandesRetraitDashboard fetchImpl={vi.fn(() => attente) as unknown as typeof fetch} />
    );
    expect(screen.getByText("Chargement des demandes…")).toBeInTheDocument();
    const squelettes = container.querySelector(".frm-admin-squelettes");
    expect(squelettes).toHaveAttribute("aria-hidden", "true");
    expect(squelettes?.querySelectorAll(".squelette")).toHaveLength(3);
  });

  it("liste vide : état vide avec le texte actuel", async () => {
    render(<DemandesRetraitDashboard fetchImpl={fetchAvec([]) as unknown as typeof fetch} />);
    const vide = await screen.findByText("Aucune demande pour ce filtre.");
    expect(vide).toHaveClass("etat-vide");
  });

  it("une erreur de chargement est une alerte", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(500, { error: "Panne." }));
    render(<DemandesRetraitDashboard fetchImpl={fetchImpl as unknown as typeof fetch} />);
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Panne."));
    expect(screen.getByRole("alert")).toHaveClass("alerte--erreur");
  });
});

describe("Page CGU", () => {
  it("affiche chaque section du texte, sans modification, et la version", async () => {
    const { default: CguPage } = await import("@/app/cgu/page");
    const { CGU_SECTIONS, CGU_VERSION } = await import("@/lib/cgu");
    const { container } = render(<CguPage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Conditions générales d'utilisation"
    );
    expect(screen.getByText(`Version ${CGU_VERSION}`)).toBeInTheDocument();
    const titres = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(titres).toEqual(CGU_SECTIONS.map((s) => s.titre));
    const paragraphes = [...container.querySelectorAll(".frm-cgu__section p")].map((p) => p.textContent);
    expect(paragraphes).toEqual(CGU_SECTIONS.flatMap((s) => s.paragraphes));
  });
});

describe("AdminLayout", () => {
  it("garde le titre, la description et la largeur demandée", async () => {
    const { AdminLayout } = await import("@/components/admin/AdminPage");
    render(
      <AdminLayout titre="Imports à valider" description="Texte d'aide" largeur={640}>
        <p>contenu</p>
      </AdminLayout>
    );
    expect(screen.getByRole("heading", { level: 1, name: "Imports à valider" })).toBeInTheDocument();
    expect(screen.getByText("Texte d'aide")).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveStyle({ maxWidth: "640px" });
  });

  it("n'ajoute la navigation d'administration que sur demande", async () => {
    const { AdminLayout } = await import("@/components/admin/AdminPage");
    const nom = { name: "Navigation d'administration" };
    const { unmount } = render(<AdminLayout titre="Mon espace">x</AdminLayout>);
    expect(screen.queryByRole("navigation", nom)).toBeNull();
    unmount();
    render(
      <AdminLayout titre="Signalements" navigation={{ role: "MODERATEUR", actif: "signalements" }}>
        x
      </AdminLayout>
    );
    expect(screen.getByRole("navigation", nom)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Signalements" })).toHaveAttribute("aria-current", "page");
  });

  it("sans titre, n'ajoute aucun h1 (Mon espace porte le sien)", async () => {
    const { AdminLayout } = await import("@/components/admin/AdminPage");
    render(
      <AdminLayout>
        <p>contenu</p>
      </AdminLayout>
    );
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
  });
});
