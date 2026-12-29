import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { useGarderFocus } from "../ui/useGarderFocus";

function Zone() {
  const zone = useGarderFocus();
  const [etape, setEtape] = useState(0);
  return (
    <>
      <div ref={zone} data-testid="zone">
        {etape === 0 && <button onClick={() => setEtape(1)}>Lancer</button>}
        {etape === 2 && <p tabIndex={-1} data-focus-suite>Terminé</p>}
        <button>Autre élément</button>
      </div>
      <button onClick={() => setEtape(2)}>Finir</button>
    </>
  );
}

describe("useGarderFocus", () => {
  it("attend sur la zone, puis rend le focus au résultat", () => {
    render(<Zone />);
    screen.getByRole("button", { name: "Lancer" }).focus();
    fireEvent.click(screen.getByRole("button", { name: "Lancer" }));
    // Pas la commande voisine : un second Entrée agirait sur elle.
    expect(screen.getByTestId("zone")).toHaveFocus();
    // `fireEvent.click` ne déplace pas le focus : il reste en attente.
    fireEvent.click(screen.getByRole("button", { name: "Finir" }));
    expect(screen.getByText("Terminé")).toHaveFocus();
  });

  it("ne vole pas le focus parti ailleurs", () => {
    render(<Zone />);
    screen.getByRole("button", { name: "Lancer" }).focus();
    const dehors = screen.getByRole("button", { name: "Finir" });
    dehors.focus();
    fireEvent.click(screen.getByRole("button", { name: "Lancer" }));
    expect(dehors).toHaveFocus();
    fireEvent.click(dehors);
    expect(dehors).toHaveFocus();
  });
});
