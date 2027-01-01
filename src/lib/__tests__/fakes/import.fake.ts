/**
 * Doublures de test pour l'import de vidéos personnelles (ST 5.1).
 * Réservées aux tests unitaires : l'application utilise toujours les
 * implémentations réelles (stockage local, `ffprobe`, worker FFmpeg, Prisma).
 *
 * - `createMockSignedUploadUrlIssuer` : URL d'upload factice avec expiration.
 * - `createMockUploadedVideoProbe` : métadonnées configurables par référence
 *   (ou `null` pour simuler un fichier introuvable).
 * - `createMockObjectStorageCleaner` : enregistre les références supprimées.
 * - `createMockVideoCompressor` : simule la compression sans lancer FFmpeg.
 * - `createInMemoryImportJobStore` : `ImportJobStore` en mémoire.
 * - `createInMemoryExtraitLibraryWriter` : `ExtraitLibraryWriter` en mémoire.
 */

import {
  type ExtraitLibraryWriter,
  type ImportJob,
  ImportJobNotFoundError,
  type ImportJobStore,
  type ObjectStorageCleaner,
  type SignedUploadUrlIssuer,
  type UploadedVideoProbe,
  type VideoCompressor,
  buildImportJobFfmpegArgs,
} from "@/lib/import";
import type { ProbedVideoMetadata } from "@/lib/importClient";

/* -------------------------------------------------------------------------- */
/*  URL signée                                                                 */
/* -------------------------------------------------------------------------- */

export function createMockSignedUploadUrlIssuer(
  now: () => Date = () => new Date()
): SignedUploadUrlIssuer {
  return {
    async issue({ objectRef, contentType, ttlSeconds }) {
      const expiresAt = new Date(now().getTime() + ttlSeconds * 1000).toISOString();
      return {
        // URL factice : en production ce serait une URL S3 pré-signée (PUT).
        uploadUrl: `/api/import/mock-upload/${encodeURIComponent(objectRef)}?sig=mock&exp=${encodeURIComponent(expiresAt)}`,
        method: "PUT",
        headers: { "Content-Type": contentType },
        expiresAt,
      };
    },
  };
}

/* -------------------------------------------------------------------------- */
/*  Sonde vidéo                                                                */
/* -------------------------------------------------------------------------- */

export interface MockProbeOptions {
  /** Métadonnées par défaut renvoyées pour toute référence inconnue du `byRef`. */
  default?: Partial<ProbedVideoMetadata> | null;
  /** Métadonnées spécifiques par référence d'objet (priorité sur `default`). */
  byRef?: Record<string, Partial<ProbedVideoMetadata> | null>;
}

const PROBE_DEFAULTS: ProbedVideoMetadata = {
  durationSeconds: 120,
  mimeType: "video/mp4",
  sizeBytes: 8 * 1024 * 1024,
};

/**
 * `null` explicite (au niveau `default` ou d'une entrée `byRef`) simule un
 * objet introuvable dans le stockage → `UploadIntrouvableError` côté
 * `finalizeImport`.
 */
export function createMockUploadedVideoProbe(
  options: MockProbeOptions = {}
): UploadedVideoProbe {
  return {
    async probe(objectRef) {
      const hasRef =
        options.byRef !== undefined &&
        Object.prototype.hasOwnProperty.call(options.byRef, objectRef);
      const entry = hasRef ? options.byRef![objectRef] : options.default;

      if (entry === null) return null;
      if (entry === undefined) return { ...PROBE_DEFAULTS };
      return { ...PROBE_DEFAULTS, ...entry };
    },
  };
}

/* -------------------------------------------------------------------------- */
/*  Nettoyage stockage                                                         */
/* -------------------------------------------------------------------------- */

export interface RecordingObjectStorageCleaner extends ObjectStorageCleaner {
  /** Références passées à `delete`, dans l'ordre d'appel. */
  readonly deleted: readonly string[];
}

export function createMockObjectStorageCleaner(
  options: { failOn?: readonly string[] } = {}
): RecordingObjectStorageCleaner {
  const deleted: string[] = [];
  const failOn = new Set(options.failOn ?? []);
  return {
    deleted,
    async delete(objectRef) {
      if (failOn.has(objectRef)) {
        throw new Error(`Échec simulé de suppression : ${objectRef}`);
      }
      deleted.push(objectRef);
    },
  };
}

/* -------------------------------------------------------------------------- */
/*  Compresseur vidéo                                                          */
/* -------------------------------------------------------------------------- */

export interface MockCompressorOptions {
  /** Délai simulé du transcodage, en ms (défaut : 0). */
  delayMs?: number;
  /** Force un échec, pour tester le chemin `status: "echec"`. */
  fail?: boolean;
  /** Étapes de progression remontées via `onProgress` (défaut : 0.3, 0.6, 0.9). */
  progressSteps?: number[];
}

export function createMockVideoCompressor(
  options: MockCompressorOptions = {}
): VideoCompressor {
  const { delayMs = 0, fail = false, progressSteps = [0.3, 0.6, 0.9] } = options;

  return {
    async compress(job, onProgress) {
      const outputRef = `mock-imports/${job.id}.mp4`;
      // Construit la commande FFmpeg : vérifie au passage que les entrées du
      // job sont exploitables (chemin source non vide, extension de sortie).
      buildImportJobFfmpegArgs(job, outputRef);

      for (const step of progressSteps) onProgress?.(step);

      if (delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }

      if (fail) {
        throw new Error("Échec simulé de la compression FFmpeg (mock).");
      }

      return {
        outputRef,
        // URL de lecture factice — en production, URL CDN de la vidéo compressée.
        playbackUrl: `/api/import/mock-playback/${encodeURIComponent(outputRef)}`,
        mimeType: "video/mp4",
      };
    },
  };
}

/* -------------------------------------------------------------------------- */
/*  Écriture bibliothèque                                                      */
/* -------------------------------------------------------------------------- */

export interface RecordingExtraitLibraryWriter extends ExtraitLibraryWriter {
  readonly created: readonly {
    id: string;
    titre: string;
    urlSource: string;
    dureeSecondes: number;
    importeParId: string;
    /** ST 5.2 — trace de certification recopiée sur l'extrait. */
    certificationDroitsLe: Date;
    certificationDroitsVersion: string;
  }[];
}

/**
 * `ExtraitLibraryWriter` en mémoire. Attribue un id `mock-import-XXX` et
 * enregistre chaque entrée créée. L'extrait est réputé au statut EN_ATTENTE
 * (« en attente de modération ») — non stocké ici car la doublure n'a pas de
 * table `Extrait`.
 */
export function createInMemoryExtraitLibraryWriter(): RecordingExtraitLibraryWriter {
  const created: RecordingExtraitLibraryWriter["created"][number][] = [];
  let seq = 0;
  return {
    created,
    async create(input) {
      seq += 1;
      const id = `mock-import-${String(seq).padStart(3, "0")}`;
      created.push({
        id,
        titre: input.titre,
        urlSource: input.urlSource,
        dureeSecondes: input.dureeSecondes,
        importeParId: input.importeParId,
        certificationDroitsLe: input.certificationDroitsLe,
        certificationDroitsVersion: input.certificationDroitsVersion,
      });
      return { id };
    },
  };
}

function generateId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Implémentation en mémoire du `ImportJobStore` — perdue au redémarrage du
 * process. Même réserve « multi-instances » que `createInMemoryDoublageJobStore`
 * (ST 3.1) : en déploiement serverless, chaque instance aurait sa propre `Map`
 * et le polling pourrait tomber sur une instance qui ne connaît pas le job.
 * C'est le rôle de Redis dans la story technique — signalé en notes de dev.
 */
export function createInMemoryImportJobStore(
  now: () => Date = () => new Date()
): ImportJobStore {
  const jobs = new Map<string, ImportJob>();

  return {
    async create(input) {
      const ts = now().toISOString();
      const job: ImportJob = {
        id: generateId("import"),
        status: "en_attente",
        progress: 0,
        createdAt: ts,
        updatedAt: ts,
        input,
      };
      jobs.set(job.id, job);
      return { ...job };
    },
    async get(id) {
      const job = jobs.get(id);
      return job ? { ...job } : null;
    },
    async update(id, patch) {
      const job = jobs.get(id);
      if (!job) throw new ImportJobNotFoundError(id);
      const updated: ImportJob = {
        ...job,
        ...patch,
        id: job.id,
        updatedAt: now().toISOString(),
      };
      jobs.set(id, updated);
      return { ...updated };
    },
    async list() {
      return Array.from(jobs.values(), (job) => ({ ...job }));
    },
    async delete(id) {
      jobs.delete(id);
    },
  };
}
