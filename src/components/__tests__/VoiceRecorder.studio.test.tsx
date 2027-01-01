import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { VoiceRecorder } from "../VoiceRecorder";
import type { MediaRecorderLike } from "@/lib/voiceRecorder";
import type { AudioBlobStore } from "@/lib/audioBlobStore";

// Refonte visuelle — studio : attribut d'état (barre collante, calme de prise),
// place de l'action principale, focus et scène ramenée à l'écran.

function faussePrise(): MediaRecorderLike {
  const prise = {
    state: "inactive" as MediaRecorderLike["state"],
    ondataavailable: null as MediaRecorderLike["ondataavailable"],
    onstop: null as MediaRecorderLike["onstop"],
    onerror: null as MediaRecorderLike["onerror"],
    start() {
      prise.state = "recording";
    },
    stop() {
      prise.state = "inactive";
      prise.ondataavailable?.({ data: new Blob(["son"], { type: "audio/webm" }) });
      prise.onstop?.();
    },
  };
  return prise as unknown as MediaRecorderLike;
}

const flux = () => ({ getTracks: () => [{ stop: vi.fn() }] }) as unknown as MediaStream;

const reserve: AudioBlobStore = {
  save: vi.fn().mockResolvedValue(undefined),
  load: vi.fn().mockResolvedValue(null),
  remove: vi.fn().mockResolvedValue(undefined),
};

function monter(props: Partial<React.ComponentProps<typeof VoiceRecorder>> = {}) {
  return render(
    <div>
      <div data-scene data-testid="scene" />
      <VoiceRecorder
        currentVideoTime={0}
        videoSource="UPLOAD"
        videoUrl="https://cdn.example.com/1.mp4"
        videoTitle="Un extrait"
        getUserMedia={vi.fn().mockResolvedValue(flux())}
        createMediaRecorder={faussePrise}
        isTypeSupported={() => true}
        store={reserve}
        {...props}
      />
    </div>
  );
}

const etat = () => screen.getByTestId("voice-recorder").getAttribute("data-etat");

beforeEach(() => {
  window.HTMLMediaElement.prototype.pause = vi.fn();
  window.URL.createObjectURL = vi.fn(() => "blob:essai");
  window.URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("VoiceRecorder — data-etat", () => {
  it("suit la prise : idle, ready, recording, stopped, puis idle", async () => {
    const user = userEvent.setup();
    monter();
    expect(etat()).toBe("idle");

    await user.click(screen.getByRole("button", { name: "Activer le micro" }));
    expect(etat()).toBe("ready");

    await user.click(screen.getByRole("button", { name: "Démarrer l'enregistrement" }));
    expect(etat()).toBe("recording");

    await user.click(screen.getByRole("button", { name: "Arrêter l'enregistrement" }));
    expect(etat()).toBe("stopped");

    await user.click(screen.getByRole("button", { name: "Recommencer" }));
    expect(etat()).toBe("idle");
  });

  it("vaut requesting-permission tant que le navigateur n'a pas répondu, puis permission-denied", async () => {
    let refuser!: (raison: unknown) => void;
    const getUserMedia = () =>
      new Promise<MediaStream>((_, reject) => {
        refuser = reject;
      });
    monter({ getUserMedia });

    await userEvent.click(screen.getByRole("button", { name: "Activer le micro" }));
    expect(etat()).toBe("requesting-permission");

    await act(async () => refuser(new DOMException("refusé", "NotAllowedError")));
    expect(etat()).toBe("permission-denied");
  });

  it("vaut error quand l'enregistreur ne peut pas être créé", async () => {
    const user = userEvent.setup();
    monter({
      createMediaRecorder: () => {
        throw new Error("impossible");
      },
    });

    await user.click(screen.getByRole("button", { name: "Activer le micro" }));
    await user.click(screen.getByRole("button", { name: "Démarrer l'enregistrement" }));

    expect(etat()).toBe("error");
  });
});

describe("VoiceRecorder — départ de la prise", () => {
  async function demarrer() {
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Activer le micro" }));
    await user.click(screen.getByRole("button", { name: "Démarrer l'enregistrement" }));
  }

  it("place le focus sur « Arrêter », avant « Recommencer »", async () => {
    monter();
    await demarrer();

    const arreter = screen.getByRole("button", { name: "Arrêter l'enregistrement" });
    expect(arreter).toHaveFocus();
    expect(
      arreter.compareDocumentPosition(screen.getByRole("button", { name: "Recommencer" })) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it("ramène la scène à l'écran sans défilement doux quand elle n'est pas entière", async () => {
    monter();
    const scene = screen.getByTestId("scene");
    scene.getBoundingClientRect = () => ({ top: 400, bottom: 2000 }) as DOMRect;
    scene.scrollIntoView = vi.fn();

    await demarrer();

    expect(scene.scrollIntoView).toHaveBeenCalledExactlyOnceWith({
      block: "start",
      behavior: "instant",
    });
  });

  it("ne fait pas défiler quand la scène est déjà entière", async () => {
    monter();
    const scene = screen.getByTestId("scene");
    scene.getBoundingClientRect = () => ({ top: 10, bottom: 200 }) as DOMRect;
    scene.scrollIntoView = vi.fn();

    await demarrer();

    expect(scene.scrollIntoView).not.toHaveBeenCalled();
  });
});
