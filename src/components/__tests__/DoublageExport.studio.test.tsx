import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DoublageExport } from "../DoublageExport";
import type { RecordingResult } from "../VoiceRecorder";

// Refonte visuelle — studio : pastille de réussite et hiérarchie des actions.

const prise: RecordingResult = {
  blob: new Blob(["x".repeat(2000)], { type: "audio/webm" }),
  mimeType: "audio/webm;codecs=opus",
  startedAtVideoTimeSeconds: 0,
  durationSeconds: 5,
};

const reponse = (body: unknown, status = 200) =>
  ({ ok: status < 400, status, json: async () => body }) as Response;

function monter(fetchImpl: typeof fetch) {
  render(
    <DoublageExport
      extraitId="extrait-1"
      extraitTitre="Titre"
      recording={prise}
      fetchImpl={fetchImpl}
      triggerDownload={vi.fn()}
    />
  );
}

const generer = () =>
  userEvent.click(screen.getByRole("button", { name: "Générer et télécharger le doublage" }));

describe("DoublageExport — studio", () => {
  it("à l'export réussi : pastille décorative, partage en action principale avant « Régénérer »", async () => {
    monter(
      vi.fn().mockResolvedValue(
        reponse({ job: { id: "j", status: "pret", progress: 1, downloadUrl: "/dl" } })
      ) as unknown as typeof fetch
    );
    expect(screen.queryByTestId("doublage-pastille")).not.toBeInTheDocument();

    await generer();

    const pastille = await screen.findByTestId("doublage-pastille");
    expect(pastille).toHaveAttribute("aria-hidden", "true");
    const partager = screen.getByRole("button", { name: "Partager ce doublage" });
    const regenerer = screen.getByRole("button", { name: "Régénérer et télécharger" });
    expect(partager).toHaveClass("btn--primaire");
    expect(regenerer).toHaveClass("btn--secondaire");
    expect(
      partager.compareDocumentPosition(regenerer) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it("à l'échec : pas de pastille, le message précède « Réessayer l'export »", async () => {
    monter(
      vi.fn().mockResolvedValue(reponse({ error: "Panne." }, 500)) as unknown as typeof fetch
    );

    await generer();

    const alerte = await screen.findByRole("alert");
    const reessayer = screen.getByRole("button", { name: "Réessayer l'export" });
    expect(screen.queryByTestId("doublage-pastille")).not.toBeInTheDocument();
    expect(
      alerte.compareDocumentPosition(reessayer) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });
});
