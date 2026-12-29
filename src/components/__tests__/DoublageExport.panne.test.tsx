import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DoublageExport } from "../DoublageExport";
import type { RecordingResult } from "../VoiceRecorder";
import type { DoublageJobView } from "@/lib/doublageClient";
import {
  DELAI_SUIVI_FIGE_MS,
  MESSAGE_SERVICE_INDISPONIBLE,
} from "@/lib/serviceIndisponibleClient";

// I3 (écran) : service coupé pendant l'export. Les routes serveur sont celles
// de Karim ; ici, un `fetch` de substitut renvoie le contrat 503
// `SERVICE_INDISPONIBLE` (jamais d'appel réel).

function makeRecording(): RecordingResult {
  return {
    blob: new Blob(["x".repeat(2000)], { type: "audio/webm" }),
    mimeType: "audio/webm;codecs=opus",
    startedAtVideoTimeSeconds: 3,
    durationSeconds: 20,
  };
}

function reponse(body: unknown, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
}

const panne503 = () =>
  reponse({ error: MESSAGE_SERVICE_INDISPONIBLE, code: "SERVICE_INDISPONIBLE" }, 503);

const jobEnCours = (progress = 0.3): DoublageJobView => ({
  id: "job-1",
  status: "en_traitement",
  progress,
  visibilite: "privee",
});

const jobPret: DoublageJobView = {
  id: "job-1",
  status: "pret",
  progress: 1,
  visibilite: "privee",
  downloadUrl: "/api/doublages/job-1/fichier",
  downloadFilename: "d.mp4",
};

const immediat = (cb: () => void): number => {
  cb();
  return 0;
};

afterEach(() => {
  vi.useRealTimers();
});

function rendre(fetchImpl: unknown, extra: Record<string, unknown> = {}) {
  return render(
    <DoublageExport
      extraitId="extrait-1"
      extraitTitre="Titre"
      recording={makeRecording()}
      fetchImpl={fetchImpl as typeof fetch}
      schedulePoll={immediat}
      triggerDownload={vi.fn()}
      {...extra}
    />
  );
}

describe("DoublageExport — service coupé (I3)", () => {
  it("503 à l'envoi : message clair, enregistrement conservé, « Réessayer » renvoie la même voix et réussit", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(panne503())
      .mockResolvedValueOnce(reponse({ job: jobPret }, 202));
    rendre(fetchImpl);

    await userEvent.click(screen.getByRole("button", { name: /Générer et télécharger/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(MESSAGE_SERVICE_INDISPONIBLE);

    await userEvent.click(screen.getByRole("button", { name: /Réessayer l'export/i }));

    await waitFor(() => expect(screen.getByText(/Votre doublage est prêt/i)).toBeInTheDocument());
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const second = (fetchImpl.mock.calls[1][1] as RequestInit).body as FormData;
    expect((second.get("audio") as File).size).toBe(2000);
  });

  it("429 à l'envoi : le texte du serveur est affiché et on peut réessayer", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        reponse({ error: "Trop de demandes. Réessayez dans 40 s.", code: "TROP_DE_REQUETES" }, 429)
      );
    rendre(fetchImpl);

    await userEvent.click(screen.getByRole("button", { name: /Générer et télécharger/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/Trop de demandes/);
    expect(screen.getByRole("button", { name: /Réessayer l'export/i })).toBeEnabled();
  });

  it("coupure réseau à l'envoi : message de connexion et nouvel essai possible", async () => {
    const fetchImpl = vi.fn().mockRejectedValueOnce(new TypeError("Failed to fetch"));
    rendre(fetchImpl);

    await userEvent.click(screen.getByRole("button", { name: /Générer et télécharger/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/Impossible de contacter le serveur/);
    expect(screen.getByRole("button", { name: /Réessayer l'export/i })).toBeInTheDocument();
  });

  it("503 pendant le suivi : « Réessayer le suivi » reprend le MÊME job, sans renvoyer l'audio", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(reponse({ job: jobEnCours(0.1) }, 202)) // POST
      .mockResolvedValueOnce(panne503()) // poll
      .mockResolvedValueOnce(reponse({ job: jobPret })); // poll après réessai
    rendre(fetchImpl);

    await userEvent.click(screen.getByRole("button", { name: /Générer et télécharger/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(MESSAGE_SERVICE_INDISPONIBLE);
    // Le suivi seul est proposé : pas de second envoi de l'audio.
    expect(screen.queryByRole("button", { name: /Réessayer l'export/i })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Réessayer le suivi/i }));

    await waitFor(() => expect(screen.getByText(/Votre doublage est prêt/i)).toBeInTheDocument());
    const urls = fetchImpl.mock.calls.map((c) => c[0]);
    expect(urls).toEqual(["/api/doublages", "/api/doublages/job-1", "/api/doublages/job-1"]);
  });

  it("suivi figé 120 s : erreur et « Réessayer le suivi » sur le même job", async () => {
    let maintenant = 1_000;
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(reponse({ job: jobEnCours(0.3) }, 202)) // POST
      .mockImplementation(async () => {
        maintenant += DELAI_SUIVI_FIGE_MS / 2;
        return reponse({ job: jobEnCours(0.3) });
      });
    rendre(fetchImpl, { now: () => maintenant });

    await userEvent.click(screen.getByRole("button", { name: /Générer et télécharger/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/ne semble plus avancer/i);
    expect(screen.getByRole("button", { name: /Réessayer le suivi/i })).toBeInTheDocument();
    const appels = fetchImpl.mock.calls.length;

    // Le job avance enfin : le réessai le mène au bout.
    fetchImpl.mockImplementation(async () => reponse({ job: jobPret }));
    await userEvent.click(screen.getByRole("button", { name: /Réessayer le suivi/i }));
    await waitFor(() => expect(screen.getByText(/Votre doublage est prêt/i)).toBeInTheDocument());
    expect(fetchImpl.mock.calls.length).toBeGreaterThan(appels);
  });

  it("une progression qui avance n'est jamais jugée figée", async () => {
    let maintenant = 0;
    let progression = 0.1;
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(reponse({ job: jobEnCours(0.05) }, 202))
      .mockImplementation(async () => {
        maintenant += DELAI_SUIVI_FIGE_MS; // très long, mais ça bouge à chaque tour
        progression += 0.2;
        return reponse({ job: progression >= 0.9 ? jobPret : jobEnCours(progression) });
      });
    rendre(fetchImpl, { now: () => maintenant });

    await userEvent.click(screen.getByRole("button", { name: /Générer et télécharger/i }));

    await waitFor(() => expect(screen.getByText(/Votre doublage est prêt/i)).toBeInTheDocument());
    expect(screen.queryByText(/ne semble plus avancer/i)).not.toBeInTheDocument();
  });

  it("requête de suivi sans réponse : abandon à 15 s avec un message clair, pas d'attente sans fin", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(reponse({ job: jobEnCours(0.1) }, 202))
      .mockImplementationOnce(
        (_url: string, init?: RequestInit) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () =>
              reject(new DOMException("aborted", "AbortError"))
            );
          })
      );
    rendre(fetchImpl);

    await act(async () => {
      screen.getByRole("button", { name: /Générer et télécharger/i }).click();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_100);
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(/trop de temps à répondre/i);
    expect(screen.getByRole("button", { name: /Réessayer le suivi/i })).toBeInTheDocument();
  });

  it("503 sur le partage : message clair sans perdre le doublage prêt", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(reponse({ job: jobPret }, 202))
      .mockResolvedValueOnce(panne503());
    rendre(fetchImpl);

    await userEvent.click(screen.getByRole("button", { name: /Générer et télécharger/i }));
    await userEvent.click(await screen.findByRole("button", { name: /Partager ce doublage/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(MESSAGE_SERVICE_INDISPONIBLE);
    expect(screen.getByRole("button", { name: /Partager ce doublage/i })).toBeEnabled();
    expect(screen.getByText(/Votre doublage est prêt/i)).toBeInTheDocument();
  });
});

describe("DoublageExport — nouvelle prise après un suivi interrompu", () => {
  it("s'exporte sans recharger la page, l'ancien suivi restant proposé jusque-là", async () => {
    let envois = 0;
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method !== "POST") return panne503();
      envois += 1;
      return reponse({ job: envois === 1 ? jobEnCours() : jobPret }, 202);
    });
    const rendu = rendre(fetchImpl);
    await userEvent.click(screen.getByRole("button", { name: "Générer et télécharger le doublage" }));
    await screen.findByRole("button", { name: /Réessayer le suivi/i });
    // La même prise ne repart pas : le job existe déjà.
    expect(screen.queryByRole("button", { name: /l'export|Générer/i })).not.toBeInTheDocument();

    rendu.rerender(
      <DoublageExport
        extraitId="extrait-1"
        extraitTitre="Titre"
        recording={makeRecording()}
        fetchImpl={fetchImpl as unknown as typeof fetch}
        schedulePoll={immediat}
        triggerDownload={vi.fn()}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: "Générer et télécharger le doublage" }));

    await screen.findByRole("button", { name: "Régénérer et télécharger" });
    expect(envois).toBe(2);
    expect(screen.queryByRole("button", { name: /Réessayer le suivi/i })).not.toBeInTheDocument();
  });
});
