import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ExtraitPageClient } from "../ExtraitPageClient";
import type { ExtraitDTO } from "@/types/extrait";

// P2 (signalement d'un extrait depuis /extraits/:id) et M1 (extrait intégré).

function jsonResponse(body: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => body } as Response;
}

const extrait: ExtraitDTO = {
  id: "extrait-1",
  titre: "Mon Voisin Totoro",
  origine: "JP",
  type: "DESSIN_ANIME",
  source: "UPLOAD",
  urlSource: "https://cdn.example.com/extrait.mp4",
  thumbnail: null,
  statut: "VALIDE",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const anonyme = () => jsonResponse({ error: "Connexion requise." }, false, 401);

/** Chemins connus répondent ; tout le reste (dont /api/signalements) est enregistré. */
function brancherFetch(ext: ExtraitDTO, signalement: () => Response = () => jsonResponse({ signalement: { id: "s1" } }, true, 201)) {
  const mock = vi.fn(async (url: string) => {
    if (url === `/api/extraits/${ext.id}`) return jsonResponse(ext);
    if (url === `/api/extraits/${ext.id}/script`) return jsonResponse({ extraitId: ext.id, lignes: [] });
    if (url.startsWith("/api/favoris")) return anonyme();
    if (url === "/api/signalements") return signalement();
    throw new Error(`appel inattendu : ${url}`);
  });
  vi.stubGlobal("fetch", mock);
  return mock;
}

beforeEach(() => {
  window.URL.createObjectURL = vi.fn(() => "blob:x") as unknown as typeof URL.createObjectURL;
});
afterEach(() => vi.unstubAllGlobals());

describe("ExtraitPageClient — P2 : signaler un extrait", () => {
  it("le signalement part avec le type EXTRAIT et l'id de l'extrait, visiteur anonyme compris", async () => {
    const mock = brancherFetch(extrait);
    render(<ExtraitPageClient extraitId="extrait-1" />);

    await userEvent.click(await screen.findByRole("button", { name: /^Signaler$/ }));
    await userEvent.selectOptions(screen.getByLabelText(/Motif/i), "Spam ou contenu trompeur");
    await userEvent.click(screen.getByRole("button", { name: /Envoyer le signalement/i }));

    await waitFor(() => expect(mock.mock.calls.some((c) => c[0] === "/api/signalements")).toBe(true));
    const appel = mock.mock.calls.find((c) => c[0] === "/api/signalements")! as unknown as [string, RequestInit];
    expect(appel[1].method).toBe("POST");
    expect(JSON.parse(appel[1].body as string)).toEqual({
      contenuType: "EXTRAIT",
      contenuId: "extrait-1",
      motif: "Spam ou contenu trompeur",
    });
    expect(await screen.findByText(/signalement a été transmis/i)).toBeInTheDocument();
  });

  it("refus du serveur (429) : message affiché, formulaire gardé pour un nouvel essai", async () => {
    brancherFetch(extrait, () =>
      jsonResponse({ error: "Trop de signalements envoyés. Réessayez plus tard." }, false, 429)
    );
    render(<ExtraitPageClient extraitId="extrait-1" />);

    await userEvent.click(await screen.findByRole("button", { name: /^Signaler$/ }));
    await userEvent.selectOptions(screen.getByLabelText(/Motif/i), "Autre");
    await userEvent.click(screen.getByRole("button", { name: /Envoyer le signalement/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/Trop de signalements/);
    expect(screen.getByRole("button", { name: /Envoyer le signalement/i })).toBeEnabled();
  });
});

describe("ExtraitPageClient — M1 : extrait YouTube/Vimeo", () => {
  it("l'avertissement est visible avant d'activer le micro, et l'export est indiqué indisponible", async () => {
    brancherFetch({ ...extrait, source: "EMBED", urlSource: "https://www.youtube.com/embed/abc" });
    render(<ExtraitPageClient extraitId="extrait-1" />);

    const avertissement = await screen.findByTestId("voice-recorder-embed-avertissement");
    expect(avertissement).toHaveTextContent(/ni l'export du doublage ni la réécoute synchronisée/i);
    expect(screen.getByRole("button", { name: /activer le micro/i })).toBeInTheDocument();
    expect(screen.getByTestId("doublage-export-indisponible")).toBeInTheDocument();
  });

  it("aucun avertissement sur un extrait hébergé", async () => {
    brancherFetch(extrait);
    render(<ExtraitPageClient extraitId="extrait-1" />);

    await screen.findByTestId("voice-recorder");
    expect(screen.queryByTestId("voice-recorder-embed-avertissement")).not.toBeInTheDocument();
  });
});

describe("ExtraitPageClient — favori selon la session (C5)", () => {
  it("visiteur anonyme (401) : lien vers la connexion avec retour sur la page, pas de bouton", async () => {
    brancherFetch(extrait);
    render(<ExtraitPageClient extraitId="extrait-1" />);

    const lien = await screen.findByRole("link", { name: /se connecter pour ajouter aux favoris/i });
    expect(lien.getAttribute("href")).toMatch(/^\/connexion\?next=/);
    expect(screen.queryByRole("button", { name: /ajouter aux favoris/i })).not.toBeInTheDocument();
  });

  it("erreur autre que 401 sur les favoris : bouton et lien masqués", async () => {
    const mock = brancherFetch(extrait);
    mock.mockImplementation(async (url: string) => {
      if (url === "/api/extraits/extrait-1") return jsonResponse(extrait);
      if (url.endsWith("/script")) return jsonResponse({ extraitId: "extrait-1", lignes: [] });
      return jsonResponse({ error: "x", code: "SERVICE_INDISPONIBLE" }, false, 503);
    });
    render(<ExtraitPageClient extraitId="extrait-1" />);

    await screen.findByRole("heading", { name: "Mon Voisin Totoro" });
    await waitFor(() => expect(mock.mock.calls.some((c) => String(c[0]).startsWith("/api/favoris"))).toBe(true));
    expect(screen.queryByRole("link", { name: /favoris/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /favoris/i })).not.toBeInTheDocument();
  });
});
