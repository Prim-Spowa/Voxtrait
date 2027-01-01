import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { ScriptSynchronise } from "../ScriptSynchronise";
import { repartirHauteur, useSceneEnPrise } from "../ui/useSceneEnPrise";

// ANO-7 — la réplique active reste entière au-dessus de la barre de prise.
// jsdom ne met rien en page : les hauteurs sont simulées ; les tailles réelles
// se mesurent dans un navigateur.

describe("repartirHauteur", () => {
  /** Texte : 4 px par point de police, plus 60 px de réplique suivante. */
  const hauteurTexte = (police: number, suivante: boolean) => police * 4 + (suivante ? 60 : 0);
  const repartir = (disponible: number) =>
    repartirHauteur({ disponible, videoNaturelle: 300, videoMin: 150, police: 40, hauteurTexte });

  it("ne change rien quand tout tient", () => {
    expect(repartir(600)).toEqual({ police: 40, suivante: true, video: 300 });
  });

  it("réduit d'abord la vidéo", () => {
    expect(repartir(400)).toEqual({ police: 40, suivante: true, video: 180 });
  });

  it("retire ensuite la réplique suivante, avant de toucher au texte", () => {
    expect(repartir(330)).toEqual({ police: 40, suivante: false, video: 170 });
  });

  it("réduit enfin le texte par paliers", () => {
    expect(repartir(290)).toEqual({ police: 34, suivante: false, video: 154 });
  });

  it("ne descend jamais sous 16 px et sacrifie alors la vidéo, sans la supprimer", () => {
    expect(repartir(150)).toEqual({ police: 16, suivante: false, video: 86 });
    expect(repartir(0)).toEqual({ police: 16, suivante: false, video: 60 });
  });

  it("garde une vidéo naturellement plus petite que le minimum", () => {
    expect(
      repartirHauteur({
        disponible: 500,
        videoNaturelle: 120,
        videoMin: 150,
        police: 26,
        hauteurTexte,
      })
    ).toEqual({ police: 26, suivante: true, video: 120 });
  });
});

const lignes = [
  { id: "a", extraitId: "e", texte: "Courte.", timestampDebut: 0, timestampFin: 2 },
  { id: "b", extraitId: "e", texte: "Une réplique nettement plus longue.", timestampDebut: 3, timestampFin: 5 },
];

describe("ScriptSynchronise — hauteur constante", () => {
  it("porte un gabarit par réplique, y compris pendant un silence, sans dupliquer le texte", () => {
    const { container, rerender } = render(<ScriptSynchronise lignes={lignes} time={1} />);
    const gabarits = () =>
      [...container.querySelectorAll(".stu-gabarit")].map((g) => g.getAttribute("data-texte"));

    expect(gabarits()).toEqual(lignes.map((l) => l.texte));
    expect(screen.getAllByText("Courte.")).toHaveLength(1);
    // La réplique suivante n'apparaît qu'une fois, sous l'active.
    expect(screen.getAllByText(lignes[1].texte)).toHaveLength(1);

    rerender(<ScriptSynchronise lignes={lignes} time={2.5} />);
    expect(gabarits()).toEqual(lignes.map((l) => l.texte));
    expect(screen.queryByTestId("script-synchronise-ligne-active")).toBeNull();
  });
});

describe("useSceneEnPrise", () => {
  const hauteurs = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight")!;

  beforeEach(() => {
    vi.stubGlobal("innerHeight", 600);
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
      configurable: true,
      get(this: HTMLElement) {
        if (this.classList.contains("barre")) return 150;
        if (this.classList.contains("stu-scene")) return 300;
        // Scène : la vidéo et un prompteur de 260 px.
        if (this.hasAttribute("data-scene")) return 560;
        return 0;
      },
    });
  });

  afterEach(() => {
    cleanup();
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", hauteurs);
    vi.unstubAllGlobals();
  });

  function Essai({ enPrise }: { enPrise: boolean }) {
    const barre = useRef<HTMLDivElement>(null);
    useSceneEnPrise(barre, enPrise);
    return (
      <div>
        <div data-scene data-testid="scene">
          <video className="stu-scene" data-testid="image" />
        </div>
        <div ref={barre} className="barre" />
      </div>
    );
  }

  it("bride la vidéo pendant la prise, puis lui rend sa taille", () => {
    const { rerender } = render(<Essai enPrise={false} />);
    const scene = screen.getByTestId("scene");
    const image = screen.getByTestId("image");
    expect(scene).not.toHaveAttribute("data-prise");

    rerender(<Essai enPrise />);
    expect(scene).toHaveAttribute("data-prise");
    // 600 - 150 (barre) - 260 (prompteur) = 190 px de vidéo, en 16/9.
    expect(image.style.maxWidth).toBe("337px");

    rerender(<Essai enPrise={false} />);
    expect(scene).not.toHaveAttribute("data-prise");
    expect(image.style.maxWidth).toBe("");
  });
});
