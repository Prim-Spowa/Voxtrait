import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { VoiceRecorder } from "../VoiceRecorder";
import type { MediaRecorderLike } from "@/lib/voiceRecorder";

// D8 (vidéo lancée et arrêtée avec la voix) et M1 (avertissement YouTube/Vimeo).
// La vidéo est une doublure : `play()`, `pause()`, `currentTime`, `ended`.

function createFakeRecorder() {
  const holder = {
    _state: "inactive" as MediaRecorderLike["state"],
    ondataavailable: null as MediaRecorderLike["ondataavailable"],
    onstop: null as MediaRecorderLike["onstop"],
    onerror: null as MediaRecorderLike["onerror"],
    start: vi.fn(),
    stop: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
  };
  Object.defineProperty(holder, "state", { get: () => holder._state });
  holder.start.mockImplementation(() => {
    holder._state = "recording";
  });
  holder.pause.mockImplementation(() => {
    holder._state = "paused";
  });
  holder.resume.mockImplementation(() => {
    holder._state = "recording";
  });
  holder.stop.mockImplementation(() => {
    holder._state = "inactive";
    holder.ondataavailable?.({ data: new Blob(["chunk"], { type: "audio/webm" }) });
    holder.onstop?.();
  });
  return holder;
}

function fakeStream() {
  const tracks = [{ stop: vi.fn() }];
  return { stream: { getTracks: () => tracks } as unknown as MediaStream, tracks };
}

/** `<video>` réel de jsdom dont lecture, pause et position sont pilotées par le test. */
function fakeVideo(options: { playRejects?: boolean; positionAfterPlay?: number } = {}) {
  const video = document.createElement("video");
  let position = 0;
  let ended = false;
  Object.defineProperty(video, "currentTime", { get: () => position, set: (v) => (position = v) });
  Object.defineProperty(video, "ended", { get: () => ended });
  const play = vi.fn(async () => {
    if (options.playRejects) throw new DOMException("blocked", "NotAllowedError");
    if (options.positionAfterPlay !== undefined) position = options.positionAfterPlay;
    video.dispatchEvent(new Event("play"));
  });
  const pause = vi.fn(() => {
    video.dispatchEvent(new Event("pause"));
  });
  video.play = play as unknown as () => Promise<void>;
  video.pause = pause;
  return {
    video,
    play,
    pause,
    setPosition: (v: number) => (position = v),
    finish: () => {
      ended = true;
      video.dispatchEvent(new Event("pause"));
      video.dispatchEvent(new Event("ended"));
    },
  };
}

function setup(opts: {
  video?: ReturnType<typeof fakeVideo>;
  source?: "UPLOAD" | "EMBED";
  currentVideoTime?: number;
  getUserMedia?: () => Promise<MediaStream>;
  onRecordingComplete?: (r: unknown) => void;
  onRequestVideoReset?: () => void;
}) {
  const recorder = createFakeRecorder();
  const { stream, tracks } = fakeStream();
  const videoRef = { current: opts.video?.video ?? null };
  const utils = render(
    <VoiceRecorder
      currentVideoTime={opts.currentVideoTime ?? 0}
      videoSource={opts.source ?? "UPLOAD"}
      videoUrl="https://cdn.example.com/extraits/1.mp4"
      videoTitle="Un extrait"
      videoRef={opts.video ? videoRef : undefined}
      getUserMedia={opts.getUserMedia ?? (async () => stream)}
      createMediaRecorder={() => recorder as unknown as MediaRecorderLike}
      isTypeSupported={() => true}
      store={{
        save: vi.fn().mockResolvedValue(undefined),
        load: vi.fn().mockResolvedValue(null),
        remove: vi.fn().mockResolvedValue(undefined),
      }}
      onRecordingComplete={opts.onRecordingComplete}
      onRequestVideoReset={opts.onRequestVideoReset}
    />
  );
  return { recorder, tracks, ...utils };
}

async function activerEtDemarrer(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: /activer le micro/i }));
  await user.click(await screen.findByRole("button", { name: /démarrer l'enregistrement/i }));
}

beforeEach(() => {
  window.URL.createObjectURL = vi.fn(() => "blob:mock-url") as unknown as typeof URL.createObjectURL;
  window.URL.revokeObjectURL = vi.fn() as unknown as typeof URL.revokeObjectURL;
});

describe("VoiceRecorder — D8 : la vidéo suit l'enregistrement", () => {
  it("normal : lance la vidéo avec la voix, lit la position APRÈS play() et arrête la vidéo à la fin de la voix", async () => {
    const user = userEvent.setup();
    const v = fakeVideo({ positionAfterPlay: 12.4 });
    const onRecordingComplete = vi.fn();
    // `currentVideoTime` (état React du parent) est en retard : 12.0.
    const { recorder } = setup({ video: v, currentVideoTime: 12, onRecordingComplete });

    await activerEtDemarrer(user);

    expect(v.play).toHaveBeenCalledTimes(1);
    expect(recorder.start).toHaveBeenCalledTimes(1);
    expect(v.play.mock.invocationCallOrder[0]).toBeLessThan(recorder.start.mock.invocationCallOrder[0]);
    expect(screen.getByTestId("recording-indicator")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /arrêter l'enregistrement/i }));

    expect(v.pause).toHaveBeenCalledTimes(1);
    expect(onRecordingComplete).toHaveBeenCalledWith(
      expect.objectContaining({ startedAtVideoTimeSeconds: 12.4 })
    );
  });

  it("pause de la vidéo : la voix se met en pause, puis reprend avec la vidéo", async () => {
    const user = userEvent.setup();
    const v = fakeVideo();
    const { recorder } = setup({ video: v });
    await activerEtDemarrer(user);

    act(() => {
      v.video.dispatchEvent(new Event("pause"));
    });
    expect(recorder.pause).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("voice-recorder-video-etat")).toHaveTextContent(/en pause/i);

    act(() => {
      v.video.dispatchEvent(new Event("play"));
    });
    expect(recorder.resume).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("voice-recorder-video-etat")).not.toBeInTheDocument();

    // Arrêt pendant une pause : la voix est bien terminée et la vidéo reste arrêtée.
    act(() => {
      v.video.dispatchEvent(new Event("pause"));
    });
    await user.click(screen.getByRole("button", { name: /arrêter l'enregistrement/i }));
    expect(await screen.findByTestId("voice-recorder-audio-only")).toBeInTheDocument();
    expect(v.pause).toHaveBeenCalledTimes(1);
  });

  it("vidéo finie avant la voix : la voix continue, avec une mention, et l'arrêt livre la prise", async () => {
    const user = userEvent.setup();
    const v = fakeVideo({ positionAfterPlay: 3 });
    const onRecordingComplete = vi.fn();
    const { recorder } = setup({ video: v, onRecordingComplete });
    await activerEtDemarrer(user);

    act(() => v.finish());

    expect(recorder.pause).not.toHaveBeenCalled();
    expect(screen.getByTestId("voice-recorder-video-etat")).toHaveTextContent(/vidéo est terminée/i);
    expect(screen.getByTestId("recording-indicator")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /arrêter l'enregistrement/i }));
    expect(onRecordingComplete).toHaveBeenCalledWith(
      expect.objectContaining({ startedAtVideoTimeSeconds: 3 })
    );
  });

  it("lecture refusée par le navigateur : la voix est enregistrée et l'utilisateur est prévenu", async () => {
    const user = userEvent.setup();
    const v = fakeVideo({ playRejects: true });
    const { recorder } = setup({ video: v });
    await activerEtDemarrer(user);

    expect(recorder.start).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("recording-indicator")).toBeInTheDocument();
    expect(screen.getByTestId("voice-recorder-video-etat")).toHaveTextContent(/bloqué/i);
  });

  it("micro refusé : la vidéo n'est jamais lancée et on peut réessayer", async () => {
    const user = userEvent.setup();
    const v = fakeVideo();
    const refus = vi.fn().mockRejectedValue(new DOMException("denied", "NotAllowedError"));
    setup({ video: v, getUserMedia: refus });

    await user.click(screen.getByRole("button", { name: /activer le micro/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/refusé/i);
    expect(v.play).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /réessayer/i })).toBeInTheDocument();
  });

  it("recommencer en cours de prise : la vidéo est arrêtée et la voix abandonnée", async () => {
    const user = userEvent.setup();
    const v = fakeVideo();
    const onRecordingComplete = vi.fn();
    const onRequestVideoReset = vi.fn();
    setup({ video: v, onRecordingComplete, onRequestVideoReset });
    await activerEtDemarrer(user);

    await user.click(screen.getByRole("button", { name: /recommencer/i }));

    expect(v.pause).toHaveBeenCalled();
    expect(onRecordingComplete).not.toHaveBeenCalled();
    expect(onRequestVideoReset).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: /activer le micro/i })).toBeInTheDocument();
  });

  it("quitter la page pendant l'attente de play() : aucune prise ne démarre et la vidéo est remise en pause", async () => {
    const user = userEvent.setup();
    const v = fakeVideo();
    let lancer: () => void = () => {};
    v.play.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          lancer = resolve;
        })
    );
    const { recorder, unmount } = setup({ video: v });
    await user.click(screen.getByRole("button", { name: /activer le micro/i }));
    await user.click(await screen.findByRole("button", { name: /démarrer l'enregistrement/i }));
    // Bouton désactivé pendant l'attente : pas de double démarrage.
    expect(screen.getByRole("button", { name: /démarrage/i })).toBeDisabled();

    unmount();
    await act(async () => {
      lancer();
    });
    expect(recorder.start).not.toHaveBeenCalled();
    expect(v.pause).toHaveBeenCalled();
  });

  it("source sans lecteur pilotable (aucun videoRef) : comportement inchangé, position du parent", async () => {
    const user = userEvent.setup();
    const onRecordingComplete = vi.fn();
    setup({ currentVideoTime: 7.5, onRecordingComplete });
    await activerEtDemarrer(user);
    await user.click(screen.getByRole("button", { name: /arrêter l'enregistrement/i }));
    expect(onRecordingComplete).toHaveBeenCalledWith(
      expect.objectContaining({ startedAtVideoTimeSeconds: 7.5 })
    );
  });
});

describe("VoiceRecorder — M1 : extrait YouTube/Vimeo", () => {
  it("prévient AVANT « Activer le micro » que ni l'export ni la réécoute synchronisée ne sont possibles", () => {
    setup({ source: "EMBED" });

    const avertissement = screen.getByTestId("voice-recorder-embed-avertissement");
    expect(avertissement).toHaveTextContent(/YouTube ou Vimeo/);
    expect(avertissement).toHaveTextContent(/export/i);
    expect(avertissement).toHaveTextContent(/réécoute synchronisée/i);
    const bouton = screen.getByRole("button", { name: /activer le micro/i });
    expect(
      avertissement.compareDocumentPosition(bouton) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it("n'affiche pas l'avertissement pour une vidéo hébergée", () => {
    setup({ source: "UPLOAD" });
    expect(screen.queryByTestId("voice-recorder-embed-avertissement")).not.toBeInTheDocument();
  });
});
