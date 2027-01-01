"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  DEFAULT_MAX_RECORDING_SECONDS,
  canResetRecording,
  describeMicrophoneError,
  formatElapsedLabel,
  computeAudioPlaybackDelayMs,
  hasReachedMaxDuration,
  pickSupportedMimeType,
  startRecordingSession,
  stopRecordingSilently,
  type MediaRecorderLike,
  type RecorderStatus,
} from "@/lib/voiceRecorder";
import {
  createDefaultAudioBlobStore,
  type AudioBlobStore,
} from "@/lib/audioBlobStore";
// Réutilisation de l'horloge de secours de ST 1.2 : c'est un utilitaire
// générique (mesure d'un temps écoulé, start/pause/reset), pas une logique
// spécifique au lecteur vidéo — éviter d'en dupliquer une copie ici, avec sa
// propre suite de tests déjà couverte par `lib/__tests__/videoPlayer.test.ts`.
import { createFallbackClock, type FallbackClockHandle, type PlayerSource } from "@/lib/videoPlayer";
import { useSceneEnPrise } from "@/components/ui/useSceneEnPrise";
import { Button } from "@/components/ui/Button";
import { useGarderFocus } from "@/components/ui/useGarderFocus";

/**
 * Module d'enregistrement vocal synchronisé (ST 2.1).
 *
 * Capture le micro (`MediaRecorder`) pendant que l'extrait vidéo est en
 * cours de lecture ailleurs dans la page (le composant ne pilote pas
 * lui-même `VideoPlayer` — cf. ST 1.2/1.3 : `currentVideoTime` lui est
 * transmis par le composant parent, comme `time` l'est à `ScriptSynchronise`
 * dans `DevScriptSyncClient`). L'horodatage vidéo au moment du démarrage de
 * l'enregistrement est conservé pour aligner la prévisualisation combinée
 * post-enregistrement (cf. `computeAudioPlaybackDelayMs`).
 *
 * Prévisualisation combinée (résumé de ST 2.1) : entièrement côté client,
 * aucun envoi serveur à ce stade (cf. ST 3.1 pour le mixage/export). Limitée
 * aux sources `UPLOAD` — pour les sources `EMBED`, il n'existe pas d'API de
 * contrôle programmatique fiable cross-origine pour rejouer l'iframe tierce
 * en synchronisation automatique (même constat déjà documenté pour l'horloge
 * de secours de `VideoPlayer`, ST 1.2) ; un message de repli est affiché et
 * seule la voix enregistrée peut être réécoutée isolément.
 *
 * Action « Recommencer » (ST 2.2) : disponible pendant l'enregistrement, sur
 * un résultat déjà produit, ou après une erreur (cf. `canResetRecording`).
 * Elle interrompt une capture en cours sans la sauvegarder, libère le flux
 * micro, écarte le blob précédent (état local et `AudioBlobStore`), et
 * ramène le composant à `idle`. `VoiceRecorder` ne pilote pas `VideoPlayer`
 * (cf. ci-dessus) : la remise à zéro de la vidéo elle-même est déléguée au
 * composant parent via `onRequestVideoReset`.
 */
export interface VoiceRecorderProps {
  /** Position de lecture vidéo courante (secondes), alimentée par `onTimeUpdate` de `VideoPlayer` (ST 1.2) dans le composant parent. */
  currentVideoTime: number;
  /** Source de l'extrait, pour la prévisualisation combinée post-enregistrement. */
  videoSource: PlayerSource;
  videoUrl: string;
  videoTitle: string;
  /** Durée maximale d'enregistrement, en secondes (défaut : 5 min, cf. `DEFAULT_MAX_RECORDING_SECONDS`). */
  maxDurationSeconds?: number;
  /** Identifiant de session pour le stockage temporaire (ST 2.1, tâche 4). */
  recordingId?: string;
  onRecordingComplete?: (result: RecordingResult) => void;
  onError?: (message: string) => void;
  /**
   * Appelé par l'action « Recommencer » (ST 2.2) pour demander au parent de
   * remettre la vidéo à zéro — `VoiceRecorder` ne détient pas de référence
   * vers `VideoPlayer` (`currentVideoTime` circule en lecture seule depuis
   * le parent, cf. doc de ce composant), donc le seek effectif reste de la
   * responsabilité de l'appelant.
   */
  onRequestVideoReset?: () => void;
  /**
   * Élément `<video>` du lecteur natif (D8, source `UPLOAD` seulement). Si
   * fourni, lancer l'enregistrement lance aussi la vidéo, la position de départ
   * est lue sur l'élément APRÈS `play()`, une pause de la vidéo met la voix en
   * pause, et la fin de la voix met la vidéo en pause.
   */
  videoRef?: { current: HTMLVideoElement | null };
  style?: CSSProperties;

  // --- Points d'injection pour les tests (mêmes conventions que `VideoPlayer`
  // avec `embedLoadTimeoutMs`, ou `extraitDelegate` pour ST 1.1) : aucune de
  // ces API n'est disponible dans l'environnement de test (jsdom). ---
  getUserMedia?: (constraints: MediaStreamConstraints) => Promise<MediaStream>;
  createMediaRecorder?: (stream: MediaStream, options?: MediaRecorderOptions) => MediaRecorderLike;
  isTypeSupported?: (mimeType: string) => boolean;
  store?: AudioBlobStore;
}

export interface RecordingResult {
  blob: Blob;
  mimeType: string;
  startedAtVideoTimeSeconds: number;
  durationSeconds: number;
}

export function VoiceRecorder({
  currentVideoTime,
  videoSource,
  videoUrl,
  videoTitle,
  maxDurationSeconds = DEFAULT_MAX_RECORDING_SECONDS,
  recordingId,
  onRecordingComplete,
  onError,
  onRequestVideoReset,
  videoRef,
  style,
  getUserMedia,
  createMediaRecorder,
  isTypeSupported,
  store,
}: VoiceRecorderProps) {
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [result, setResult] = useState<RecordingResult | null>(null);
  const [audioObjectUrl, setAudioObjectUrl] = useState<string | null>(null);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  // D8 : démarrage en cours (attente de `play()`), vidéo en pause ou terminée
  // pendant la prise, lecture automatique refusée.
  const [starting, setStarting] = useState(false);
  const [videoPaused, setVideoPaused] = useState(false);
  const [videoEnded, setVideoEnded] = useState(false);
  const [playBlocked, setPlayBlocked] = useState(false);
  const zone = useGarderFocus();

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorderLike | null>(null);
  const clockRef = useRef<FallbackClockHandle | null>(null);
  const startedAtVideoTimeRef = useRef(0);
  const elapsedRef = useRef(0);
  // Incrémenté à chaque démarrage, arrêt ou remise à zéro : un `play()` encore
  // en attente voit alors que sa prise a été abandonnée.
  const takeRef = useRef(0);
  const startingRef = useRef(false);
  const detachVideoListenersRef = useRef<(() => void) | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recordingIdRef = useRef<string>(
    recordingId ??
      (typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `enregistrement-${Date.now()}`)
  );
  const storeRef = useRef<AudioBlobStore | null>(null);
  if (storeRef.current === null) {
    storeRef.current = store ?? createDefaultAudioBlobStore();
  }

  // Résolution des dépendances navigateur, injectables en test (cf. doc des props).
  const resolvedIsTypeSupported =
    isTypeSupported ??
    ((mimeType: string) =>
      typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(mimeType));
  const resolvedCreateRecorder =
    createMediaRecorder ??
    ((stream: MediaStream, options?: MediaRecorderOptions) =>
      new MediaRecorder(stream, options) as unknown as MediaRecorderLike);

  // `stopRecording` doit être joignable depuis l'horloge (arrêt automatique à
  // la durée maximale) sans recréer le timer à chaque render — indirection
  // par ref, même pattern que `onTimeUpdateRef` dans `VideoPlayer`.
  const stopRecordingRef = useRef<() => void>(() => {});

  useEffect(() => {
    const clock = createFallbackClock({
      onTick: (t) => {
        elapsedRef.current = t;
        setElapsedSeconds(t);
        if (hasReachedMaxDuration(t, maxDurationSeconds)) {
          stopRecordingRef.current();
        }
      },
      intervalMs: 250,
    });
    clockRef.current = clock;
    return () => clock.pause();
  }, [maxDurationSeconds]);

  // Objet URL du blob enregistré, pour l'élément `<audio>` de prévisualisation
  // — révoqué à chaque changement de résultat ou au démontage pour éviter une
  // fuite mémoire (cf. "Points d'attention" DoD ST 2.1).
  useEffect(() => {
    if (!result) {
      setAudioObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(result.blob);
    setAudioObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [result]);

  useEffect(() => {
    return () => {
      takeRef.current += 1;
      detachVideoListenersRef.current?.();
      releaseStream();
      if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
    };
  }, []);

  // Au départ de la prise, vidéo et prompteur sont calés au-dessus de la barre.
  useSceneEnPrise(zone, status === "recording");

  function releaseStream() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }

  async function requestMicrophoneAccess() {
    setStatus("requesting-permission");
    setMessage(null);

    const hasInjectedGetUserMedia = getUserMedia !== undefined;
    if (
      !hasInjectedGetUserMedia &&
      (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia)
    ) {
      const unsupported =
        "Votre navigateur ne permet pas l'enregistrement audio (API microphone indisponible).";
      setMessage(unsupported);
      setStatus("permission-denied");
      onError?.(unsupported);
      return;
    }

    const resolvedGetUserMedia =
      getUserMedia ?? ((constraints: MediaStreamConstraints) => navigator.mediaDevices.getUserMedia(constraints));

    try {
      const stream = await resolvedGetUserMedia({ audio: true });
      streamRef.current = stream;
      setStatus("ready");
    } catch (err) {
      const description = describeMicrophoneError(err);
      setMessage(description);
      setStatus("permission-denied");
      onError?.(description);
    }
  }

  /** Retire les écouteurs posés sur la vidéo pendant la prise. */
  function detachVideoListeners() {
    detachVideoListenersRef.current?.();
    detachVideoListenersRef.current = null;
  }

  /** Met la vidéo en pause sans que ses écouteurs ne réagissent. */
  function pauseVideo() {
    detachVideoListeners();
    videoRef?.current?.pause();
  }

  /**
   * Pendant la prise, une pause de la vidéo met la voix en pause et sa reprise
   * la relance : la voix reste calée sur le défilement de l'image. Une vidéo
   * qui arrive à sa fin ne coupe pas la voix (la prise continue jusqu'à
   * l'arrêt, le fichier s'arrête à la fin de la voix).
   */
  function attachVideoListeners(video: HTMLVideoElement) {
    const onPause = () => {
      if (video.ended) {
        setVideoEnded(true);
        return;
      }
      const recorder = recorderRef.current;
      if (recorder?.state !== "recording") return;
      recorder.pause?.();
      clockRef.current?.pause();
      setVideoPaused(true);
    };
    const onPlay = () => {
      const recorder = recorderRef.current;
      setVideoEnded(false);
      if (recorder?.state !== "paused") return;
      recorder.resume?.();
      clockRef.current?.start();
      setVideoPaused(false);
    };
    video.addEventListener("pause", onPause);
    video.addEventListener("play", onPlay);
    detachVideoListenersRef.current = () => {
      video.removeEventListener("pause", onPause);
      video.removeEventListener("play", onPlay);
    };
  }

  async function startRecording() {
    const stream = streamRef.current;
    if (!stream || startingRef.current) return;

    const take = ++takeRef.current;
    const video = videoSource === "UPLOAD" ? (videoRef?.current ?? null) : null;

    // `currentVideoTime` est lu directement depuis les props (fermeture de ce
    // rendu) : sans élément vidéo pilotable (source EMBED, ou aucun `videoRef`),
    // c'est l'horodatage de l'horloge du parent au moment du clic.
    let startAt = currentVideoTime;
    let blocked = false;

    if (video) {
      startingRef.current = true;
      setStarting(true);
      setPlayBlocked(false);
      setVideoPaused(false);
      setVideoEnded(false);
      try {
        await video.play();
      } catch {
        blocked = true;
      }
      startingRef.current = false;
      setStarting(false);
      if (take !== takeRef.current || streamRef.current !== stream) {
        // Recommencer ou démontage pendant l'attente : prise abandonnée.
        if (!blocked) video.pause();
        return;
      }
      // Position lue sur la vidéo elle-même, après `play()` : l'état React du
      // parent a un temps de retard (`timeupdate` ~250 ms) et `play()` sur une
      // vidéo terminée repart de zéro.
      startAt = video.currentTime;
      setPlayBlocked(blocked);
    }

    const mimeType = pickSupportedMimeType(resolvedIsTypeSupported) ?? "";
    let recorder: MediaRecorderLike;
    try {
      recorder = resolvedCreateRecorder(stream, mimeType ? { mimeType } : undefined);
    } catch (err) {
      if (video && !blocked) video.pause();
      const description = describeMicrophoneError(err);
      setMessage(description);
      setStatus("error");
      onError?.(description);
      releaseStream();
      return;
    }
    recorderRef.current = recorder;
    startedAtVideoTimeRef.current = startAt;

    startRecordingSession(recorder, startAt, mimeType, {
      onStop: (blob) => {
        const finalResult: RecordingResult = {
          blob,
          mimeType,
          startedAtVideoTimeSeconds: startedAtVideoTimeRef.current,
          durationSeconds: elapsedRef.current,
        };
        setResult(finalResult);
        setStatus("stopped");
        void storeRef.current?.save(recordingIdRef.current, blob);
        onRecordingComplete?.(finalResult);
      },
      onError: (description) => {
        // Erreur d'enregistrement : la vidéo ne doit pas continuer seule.
        pauseVideo();
        setMessage(description);
        setStatus("error");
        onError?.(description);
        releaseStream();
      },
    });

    if (video && !blocked) attachVideoListeners(video);

    setElapsedSeconds(0);
    elapsedRef.current = 0;
    setStatus("recording");
    clockRef.current?.reset();
    clockRef.current?.start();
  }

  function stopRecording() {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") return;
    takeRef.current += 1;
    clockRef.current?.pause();
    detachVideoListeners();
    recorder.stop();
    // Fin de la voix = pause de la vidéo, quelle que soit la cause de l'arrêt.
    videoRef?.current?.pause();
    releaseStream();
  }
  stopRecordingRef.current = stopRecording;

  function playPreview() {
    const audioEl = previewAudioRef.current;
    if (!audioEl || !result) return;

    if (videoSource === "UPLOAD" && previewVideoRef.current) {
      const videoEl = previewVideoRef.current;
      videoEl.currentTime = 0;
      videoEl.muted = true;
      void videoEl.play();
    }

    audioEl.currentTime = 0;
    const delayMs = computeAudioPlaybackDelayMs(result.startedAtVideoTimeSeconds);
    previewTimerRef.current = setTimeout(() => {
      void audioEl.play();
    }, delayMs);
    setPreviewPlaying(true);
  }

  function stopPreview() {
    if (previewTimerRef.current) {
      clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    previewVideoRef.current?.pause();
    previewAudioRef.current?.pause();
    setPreviewPlaying(false);
  }

  /**
   * Action « Recommencer » (ST 2.2). Voir la doc de `VoiceRecorderProps` et
   * `canResetRecording` pour les états concernés.
   *
   * Ordre volontaire : détacher/arrêter le recorder AVANT `releaseStream()`
   * — un `MediaRecorder` encore actif sur un flux dont les pistes viennent
   * d'être stoppées peut lever selon les navigateurs ; `stopRecordingSilently`
   * gère aussi le cas où `recorderRef.current` est `null` (ex. reset depuis
   * `stopped`, où le recorder de la capture précédente est déjà `inactive`).
   */
  function resetRecording() {
    takeRef.current += 1;
    pauseVideo();
    setPlayBlocked(false);
    setVideoPaused(false);
    setVideoEnded(false);
    stopRecordingSilently(recorderRef.current);
    recorderRef.current = null;
    releaseStream();

    clockRef.current?.pause();
    clockRef.current?.reset();

    if (previewTimerRef.current) {
      clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    setPreviewPlaying(false);

    elapsedRef.current = 0;
    setElapsedSeconds(0);
    setResult(null);
    setMessage(null);
    setStatus("idle");

    // Écarte le blob précédent du stockage temporaire (cf. ST 2.1, tâche 4) —
    // sans quoi un enregistrement abandonné resterait accessible sous le même
    // `recordingId` après un nouvel essai réussi.
    void storeRef.current?.remove(recordingIdRef.current);

    onRequestVideoReset?.();
  }

  return (
    <div
      ref={zone}
      className="stu-prise scene"
      data-etat={status}
      style={style}
      data-testid="voice-recorder"
    >
      {/* Toujours présente, sinon l'annonce est ignorée. Sans le chronomètre,
          qui serait relu à chaque seconde. */}
      <span className="sr-only" aria-live="polite" data-testid="annonce-enregistrement">
        {status === "recording" ? "Enregistrement en cours." : ""}
      </span>

      {videoSource === "EMBED" &&
        (status === "idle" ||
          status === "requesting-permission" ||
          status === "permission-denied" ||
          status === "ready") && (
          <p role="note" data-testid="voice-recorder-embed-avertissement" className="stu-message">
            Cet extrait vient de YouTube ou Vimeo : vous pouvez enregistrer votre voix et l&apos;écouter
            seule, mais ni l&apos;export du doublage ni la réécoute synchronisée avec la vidéo ne sont
            possibles.
          </p>
        )}

      {/* L'action principale reste au même endroit d'un état à l'autre,
          « Recommencer » à l'opposé. Les messages de pause passent dessous. */}
      <div className="stu-commandes">
        <div className="stu-principal">
          {status === "idle" && (
            <Button type="button" size="lg" icon="mic" onClick={() => void requestMicrophoneAccess()}>
              Activer le micro
            </Button>
          )}

          {status === "requesting-permission" && (
            <p role="status" className="stu-message">
              Demande d&apos;accès au microphone…
            </p>
          )}

          {status === "permission-denied" && (
            <div role="alert" className="stu-bloc alerte alerte--erreur anim-message">
              <p className="stu-erreur">{message}</p>
              <Button data-focus-suite type="button" variant="secondary" icon="mic" onClick={() => void requestMicrophoneAccess()}>
                Réessayer
              </Button>
            </div>
          )}

          {status === "ready" && (
            <Button
              data-focus-suite
              type="button"
              size="lg"
              icon="mic"
              disabled={starting}
              onClick={() => void startRecording()}
            >
              {starting ? "Démarrage…" : "Démarrer l'enregistrement"}
            </Button>
          )}

          {status === "recording" && (
            <Button data-focus-suite type="button" size="lg" variant="danger" icon="square" onClick={stopRecording}>
              Arrêter l&apos;enregistrement
            </Button>
          )}

          {status === "error" && (
            <p role="alert" tabIndex={-1} data-focus-suite className="stu-erreur alerte alerte--erreur">
              {message}
            </p>
          )}

          {status === "stopped" && result && (
            <p role="status" tabIndex={-1} data-focus-suite className="stu-message">
              Enregistrement terminé ({formatElapsedLabel(result.durationSeconds)}).
            </p>
          )}
        </div>

        {status === "recording" && (
          <span data-testid="recording-indicator" className="stu-chrono">
            <span className="stu-point anim-rec" aria-hidden="true" />
            <span className="stu-chrono-libelle">Enregistrement en cours — </span>
            <span>
              {formatElapsedLabel(elapsedSeconds)} / {formatElapsedLabel(maxDurationSeconds)}
            </span>
          </span>
        )}

        {canResetRecording(status) && (
          <div className="stu-secondaire">
            <Button type="button" variant="secondary" icon="rotate-ccw" onClick={resetRecording}>
              Recommencer
            </Button>
          </div>
        )}
      </div>

      {status === "recording" && (videoPaused || videoEnded || playBlocked) && (
        <p role="status" data-testid="voice-recorder-video-etat" className="stu-message">
          {playBlocked
            ? "Le navigateur a bloqué le démarrage automatique de la vidéo : lancez-la avec son bouton de lecture. Votre voix est enregistrée depuis la position affichée au départ."
            : videoEnded
              ? "La vidéo est terminée ; votre voix continue d'être enregistrée jusqu'à l'arrêt."
              : "Vidéo en pause : l'enregistrement est en pause. Il reprendra avec la vidéo."}
        </p>
      )}

      {status === "stopped" && result && (
        <div className="stu-termine">
          <audio
            ref={previewAudioRef}
            src={audioObjectUrl ?? undefined}
            controls
            data-testid="voice-recorder-audio-only"
          />

          {videoSource === "UPLOAD" ? (
            <>
              <video
                ref={previewVideoRef}
                src={videoUrl}
                aria-label={videoTitle}
                muted
                className="stu-apercu"
                data-testid="voice-recorder-preview-video"
              />
              <div>
                <Button
                  type="button"
                  variant="secondary"
                  icon={previewPlaying ? "square" : "play"}
                  onClick={previewPlaying ? stopPreview : playPreview}
                >
                  {previewPlaying
                    ? "Arrêter la prévisualisation"
                    : "Lire la prévisualisation (vidéo + voix)"}
                </Button>
              </div>
            </>
          ) : (
            <p className="stu-message">
              Prévisualisation combinée non disponible pour les sources embarquées (pas de contrôle
              de lecture fiable cross-origine, cf. ST 1.2) : écoutez votre voix isolément ci-dessus,
              puis comparez en rejouant l&apos;extrait dans le lecteur principal.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default VoiceRecorder;
