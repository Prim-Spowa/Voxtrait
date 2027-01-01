import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ExtraitPageClient } from "../ExtraitPageClient";

// Refonte visuelle — studio : script défilant au clavier, ligne active
// annoncée, ordre scène → prise → export → script.

const reponse = (body: unknown, status = 200) =>
  ({ ok: status < 400, status, json: async () => body }) as Response;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ExtraitPageClient — studio", () => {
  it("nomme la liste du script, la rend focalisable et marque la ligne active", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          reponse({
            id: "e",
            titre: "Titre",
            origine: "FR",
            type: "FILM",
            source: "UPLOAD",
            urlSource: "https://cdn.example.com/1.mp4",
            thumbnail: null,
          })
        )
        .mockResolvedValueOnce(
          reponse({
            extraitId: "e",
            lignes: [
              { id: "l1", texte: "Première", timestampDebut: 0, timestampFin: 2 },
              { id: "l2", texte: "Seconde", timestampDebut: 2, timestampFin: 4 },
            ],
          })
        )
        .mockResolvedValueOnce(reponse({ error: "non" }, 401))
    );

    render(<ExtraitPageClient extraitId="e" />);

    const liste = await screen.findByRole("list", { name: "Le script" });
    expect(liste).toHaveAttribute("tabindex", "0");
    const [premiere, seconde] = screen.getAllByRole("listitem");
    expect(premiere).toHaveAttribute("aria-current", "true");
    expect(seconde).not.toHaveAttribute("aria-current");

    const ordre = [
      document.querySelector("[data-scene]")!,
      screen.getByTestId("voice-recorder"),
      screen.getByTestId("doublage-export"),
      liste,
    ];
    ordre.slice(1).forEach((bloc, i) => {
      expect(
        ordre[i]!.compareDocumentPosition(bloc) & Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
    });
  });

  it("ne bride en largeur que la vidéo : le prompteur prend la colonne (R3)", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          reponse({
            id: "e",
            titre: "Titre",
            origine: "FR",
            type: "FILM",
            source: "UPLOAD",
            urlSource: "https://cdn.example.com/1.mp4",
            thumbnail: null,
          })
        )
        .mockResolvedValueOnce(reponse({ extraitId: "e", lignes: [] }))
        .mockResolvedValueOnce(reponse({ error: "non" }, 401))
    );

    render(<ExtraitPageClient extraitId="e" />);

    const prompteur = await screen.findByTestId("script-synchronise-vide");
    const cadre = document.querySelector(".stu-plateau > .stu-cadre")!;
    expect(cadre.querySelector("video")).not.toBeNull();
    expect(cadre).not.toContainElement(prompteur);
  });

  it("réserve pendant l'attente la barre d'actions, le titre et la scène", () => {
    vi.stubGlobal("fetch", vi.fn().mockReturnValue(new Promise(() => {})));

    render(<ExtraitPageClient extraitId="e" />);

    expect(screen.getByRole("status").closest(".stu-actions")).not.toBeNull();
    expect(document.querySelector(".stu-squelette-titre")).not.toBeNull();
    expect(document.querySelector(".stu-plateau > .stu-cadre")).not.toBeNull();
  });
});
