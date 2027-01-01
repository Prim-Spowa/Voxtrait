import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { useState } from "react";
import userEvent from "@testing-library/user-event";
import { Dialog } from "../Dialog";

describe("Dialog (ST 11.1)", () => {
  it("ne rend rien quand open est faux", () => {
    render(
      <Dialog open={false} title="Résultat">
        contenu
      </Dialog>
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("est nommé par son titre et modal", () => {
    render(<Dialog title="Résultat">contenu</Dialog>);
    expect(screen.getByRole("dialog", { name: "Résultat" })).toHaveAttribute(
      "aria-modal",
      "true"
    );
  });

  it("ferme via le bouton Fermer et la touche Échap", async () => {
    const onClose = vi.fn();
    render(
      <Dialog title="Résultat" onClose={onClose}>
        contenu
      </Dialog>
    );
    await userEvent.click(screen.getByRole("button", { name: "Fermer" }));
    expect(onClose).toHaveBeenCalledTimes(1);

    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("rend les actions du footer", () => {
    render(
      <Dialog title="Résultat" footer={<button>Télécharger</button>}>
        contenu
      </Dialog>
    );
    expect(screen.getByRole("button", { name: "Télécharger" })).toBeInTheDocument();
  });

  it("ne vole pas le focus d'un champ quand onClose change à chaque rendu (Epic 13)", async () => {
    function AvecChamp() {
      const [valeur, setValeur] = useState("");
      return (
        <Dialog title="Refus" onClose={() => undefined}>
          <label htmlFor="champ">Motif</label>
          <input id="champ" value={valeur} onChange={(e) => setValeur(e.target.value)} />
        </Dialog>
      );
    }
    render(<AvecChamp />);
    await userEvent.type(screen.getByLabelText("Motif"), "Son inaudible");
    expect(screen.getByLabelText("Motif")).toHaveValue("Son inaudible");
  });
});

describe("Dialog — Tab en boucle (refonte, R14)", () => {
  function Ouvreur() {
    const [ouvert, setOuvert] = useState(false);
    return (
      <>
        <button onClick={() => setOuvert(true)}>Ouvrir</button>
        <Dialog
          open={ouvert}
          title="Refus"
          onClose={() => setOuvert(false)}
          footer={
            <>
              <button disabled>Grisé</button>
              <button>Confirmer</button>
            </>
          }
        >
          <label htmlFor="motif">Motif</label>
          <input id="motif" />
        </Dialog>
        <button>Derrière</button>
      </>
    );
  }

  async function ouvrir() {
    render(<Ouvreur />);
    await userEvent.click(screen.getByRole("button", { name: "Ouvrir" }));
    return {
      fermer: screen.getByRole("button", { name: "Fermer" }),
      motif: screen.getByLabelText("Motif"),
      confirmer: screen.getByRole("button", { name: "Confirmer" }),
    };
  }

  it("Tab revient au premier élément après le dernier, sans sortir", async () => {
    const { fermer, motif, confirmer } = await ouvrir();
    expect(screen.getByRole("dialog")).toHaveFocus();
    for (const attendu of [fermer, motif, confirmer, fermer, motif]) {
      await userEvent.tab();
      expect(attendu).toHaveFocus();
    }
  });

  it("Maj+Tab depuis le panneau puis depuis le premier va au dernier", async () => {
    const { fermer, confirmer } = await ouvrir();
    await userEvent.tab({ shift: true });
    expect(confirmer).toHaveFocus();
    fermer.focus();
    await userEvent.tab({ shift: true });
    expect(confirmer).toHaveFocus();
  });

  it("garde le focus sur le panneau quand il n'a rien à parcourir", async () => {
    render(
      <>
        <Dialog title="Vide">texte</Dialog>
        <button>Derrière</button>
      </>
    );
    await userEvent.tab();
    expect(screen.getByRole("dialog")).toHaveFocus();
  });

  it("Échap ferme et rend le focus au déclencheur", async () => {
    await ouvrir();
    await userEvent.tab();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ouvrir" })).toHaveFocus();
  });
});
