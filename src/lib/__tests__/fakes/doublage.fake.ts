/**
 * Doublures de test pour l'export du doublage (ST 3.1). Réservées aux tests
 * unitaires : l'application utilise toujours le mixage FFmpeg réel (worker)
 * et les URLs signées du stockage local.
 *
 * - `createMockDoublageProcessor` : simule le mixage sans lancer FFmpeg
 *   (progression, délai et échec configurables).
 * - `createMockSignedUrlIssuer` : URL de téléchargement factice avec expiration.
 */

import {
  buildDoublageFfmpegArgs,
  DEFAULT_MIX_MODE,
  DOUBLAGE_OUTPUT_MIME_TYPE,
} from "@/lib/ffmpegCommand";
import type { DoublageProcessor, SignedUrlIssuer } from "@/lib/doublage";

export interface MockProcessorOptions {
  /** Délai simulé du « mixage », en ms (défaut : 0 — résolution immédiate). */
  delayMs?: number;
  /** Force un échec du traitement, pour tester le chemin `status: "echec"`. */
  fail?: boolean;
  /** Étapes de progression remontées via `onProgress` (défaut : 0.3, 0.6, 0.9). */
  progressSteps?: number[];
}

export function createMockDoublageProcessor(
  options: MockProcessorOptions = {}
): DoublageProcessor {
  const { delayMs = 0, fail = false, progressSteps = [0.3, 0.6, 0.9] } = options;

  return {
    async mix(job, onProgress) {
      // On construit tout de même les arguments FFmpeg : cela vérifie au
      // passage que les entrées du job sont exploitables (chemins non vides,
      // extension de sortie), même si on ne lance pas le binaire.
      const outputRef = `mock-output/${job.id}.mp4`;
      buildDoublageFfmpegArgs({
        videoInputPath: job.input.videoSourceUrl,
        audioInputPath: job.input.audioRef,
        outputPath: outputRef,
        mode: job.input.mode ?? DEFAULT_MIX_MODE,
        audioOffsetSeconds: job.input.audioOffsetSeconds,
      });

      for (const step of progressSteps) {
        onProgress?.(step);
      }

      if (delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }

      if (fail) {
        throw new Error("Échec simulé du mixage FFmpeg (mock).");
      }

      return { outputRef, outputMimeType: DOUBLAGE_OUTPUT_MIME_TYPE };
    },
  };
}

export function createMockSignedUrlIssuer(
  now: () => Date = () => new Date()
): SignedUrlIssuer {
  return {
    async issue(outputRef, ttlSeconds) {
      const expiresAt = new Date(now().getTime() + ttlSeconds * 1000).toISOString();
      // URL factice : en production ce serait une URL S3 pré-signée. Le
      // paramètre `sig` imite la signature, `exp` l'expiration.
      const url = `/api/doublages/mock-download/${encodeURIComponent(outputRef)}?sig=mock&exp=${encodeURIComponent(expiresAt)}`;
      return { url, expiresAt };
    },
  };
}
