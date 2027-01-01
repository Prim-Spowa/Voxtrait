import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MonEspaceVue } from "../MonEspaceVue";
import type { DonneesMonEspace } from "@/lib/monEspace";

// ST 13.3 — rendu de Mon espace (US 13.5 → 13.7).

function donnees(partiel: Partial<DonneesMonEspace> = {}): DonneesMonEspace {
  return {
    profil: {
      prenom: "Ali",
      nom: "Guicheri",
      email: "ali@exemple.fr",
      role: "UTILISATEUR",
      dateInscription: "2026-09-01T08:00:00.000Z",
    },
    imports: [],
    derniersDoublages: [],
    derniersFavoris: [],
    administration: null,
    ...partiel,
  };
}

const bloc = (nom: string) => screen.getByRole("region", { name: nom });

describe("MonEspaceVue (ST 13.3)", () => {
  it("affiche le profil", () => {
    render(<MonEspaceVue donnees={donnees()} />);
    const profil = bloc("Mon profil");
    expect(within(profil).getByText("Ali Guicheri")).toBeInTheDocument();
    expect(within(profil).getByText("ali@exemple.fr")).toBeInTheDocument();
    expect(within(profil).getByText("Membre")).toBeInTheDocument();
    expect(within(profil).getByText("1 septembre 2026")).toBeInTheDocument();
  });

  it("affiche les états vides avec des liens utiles", () => {
    render(<MonEspaceVue donnees={donnees()} />);
    expect(within(bloc("Mes imports")).getByRole("link", { name: /importer ma première vidéo/i })).toHaveAttribute("href", "/import");
    expect(within(bloc("Mes derniers doublages")).getByRole("link", { name: /bibliothèque/i })).toHaveAttribute("href", "/bibliotheque");
    expect(within(bloc("Mes favoris")).getByRole("link", { name: "Tout voir" })).toHaveAttribute("href", "/mon-espace/favoris");
  });

  it("affiche chaque import avec son statut, le lien si publié et le motif si refusé", () => {
    render(
      <MonEspaceVue
        donnees={donnees({
          imports: [
            { id: "i3", titre: "Refusé", statut: "REJETE", motifRefus: "Son inaudible", dateImport: "2026-11-03T00:00:00.000Z" },
            { id: "i2", titre: "En cours", statut: "EN_ATTENTE", motifRefus: null, dateImport: "2026-11-02T00:00:00.000Z" },
            { id: "i1", titre: "Publié", statut: "VALIDE", motifRefus: null, dateImport: "2026-11-01T00:00:00.000Z" },
          ],
        })}
      />
    );
    const imports = bloc("Mes imports");
    expect(within(imports).getByText("Motif du refus : Son inaudible")).toBeInTheDocument();
    expect(within(imports).getByText("En attente de validation")).toBeInTheDocument();
    expect(within(imports).getByRole("link", { name: "Publié" })).toHaveAttribute("href", "/extraits/i1");
    expect(within(imports).queryByRole("link", { name: "Refusé" })).not.toBeInTheDocument();
  });

  it("n'affiche pas le bloc Administration à un membre", () => {
    render(<MonEspaceVue donnees={donnees()} />);
    expect(screen.queryByRole("region", { name: "Administration" })).not.toBeInTheDocument();
  });

  it("affiche les raccourcis modérateur, sans la gestion des extraits", () => {
    render(<MonEspaceVue donnees={donnees({ administration: { importsEnAttente: 3, peutGererExtraits: false } })} />);
    const admin = bloc("Administration");
    expect(within(admin).getByRole("link", { name: "Imports à valider (3)" })).toHaveAttribute("href", "/admin/imports");
    expect(within(admin).getByRole("link", { name: "Signalements" })).toHaveAttribute("href", "/admin/moderation");
    expect(within(admin).queryByRole("link", { name: "Gérer les extraits" })).not.toBeInTheDocument();
  });

  it("affiche la gestion des extraits à un administrateur", () => {
    render(<MonEspaceVue donnees={donnees({ administration: { importsEnAttente: 0, peutGererExtraits: true } })} />);
    expect(within(bloc("Administration")).getByRole("link", { name: "Gérer les extraits" })).toHaveAttribute("href", "/admin/extraits");
  });

  it("mène le modérateur aux demandes de retrait et à l'accueil de l'administration", () => {
    render(<MonEspaceVue donnees={donnees({ administration: { importsEnAttente: 0, peutGererExtraits: false } })} />);
    const admin = bloc("Administration");
    expect(within(admin).getByRole("link", { name: "Demandes de retrait" })).toHaveAttribute("href", "/admin/demandes-retrait");
    expect(within(admin).getByRole("link", { name: "Toute l'administration" })).toHaveAttribute("href", "/admin");
  });

  it("signale un favori retiré sans lien", () => {
    render(
      <MonEspaceVue
        donnees={donnees({
          derniersFavoris: [{ extraitId: "e2", titre: "Ancienne scène", extraitPublic: false, dateAjout: "2026-11-08T00:00:00.000Z" }],
        })}
      />
    );
    const favoris = bloc("Mes favoris");
    expect(within(favoris).getByText("Contenu retiré")).toBeInTheDocument();
    expect(within(favoris).queryByRole("link", { name: "Ancienne scène" })).not.toBeInTheDocument();
  });

  it("range les blocs dans l'ordre : administration, imports, doublages, favoris, profil", () => {
    render(<MonEspaceVue donnees={donnees({ administration: { importsEnAttente: 0, peutGererExtraits: true } })} />);
    const noms = screen.getAllByRole("region").map((r) => r.getAttribute("aria-label"));
    expect(noms).toEqual([
      "Administration",
      "Mes imports",
      "Mes derniers doublages",
      "Mes favoris",
      "Mon profil",
    ]);
  });

  it("place l'action « Importer une vidéo » dans l'en-tête, avant tous les blocs", () => {
    render(<MonEspaceVue donnees={donnees()} />);
    const action = screen.getByRole("link", { name: "Importer une vidéo" });
    expect(action).toHaveAttribute("href", "/import");
    expect(
      action.compareDocumentPosition(bloc("Mes imports")) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(within(bloc("Mes imports")).queryByRole("link", { name: "Importer une vidéo" })).toBeNull();
  });
});
