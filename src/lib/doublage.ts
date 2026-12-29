/**
 * Orchestration serveur de la génération du fichier de doublage — ST 3.1
 * « Génération et téléchargement du fichier de doublage ».
 *
 * Découpage en tâches ST 3.1 :
 *  1. `POST /api/doublages` recevant le blob audio + référence extrait  → `src/app/api/doublages/route.ts`
 *  2. Job de mixage FFmpeg (file d'attente)                            → ce module (`runDoublageJob` + `DoublageProcessor`)
 *  3. Stockage du fichier généré + URL signée expirante               → ce module (`SignedUrlIssuer`)
 *  4. Notification frontend (polling) + déclenchement du téléchargement → `GET /api/doublages/:id` + `DoublageExport`
 *
 * Ce module fournit le contrat (`DoublageJobStore`, `DoublageProcessor`,
 * `SignedUrlIssuer`) et la machine à états du job. L'application utilise le
 * store Redis (`src/lib/stores/doublageJobStore.ts`) et le worker FFmpeg ; le
 * store en mémoire de `__tests__/fakes/doublage.fake.ts` sert aux tests unitaires.
 */

import type { DoublageJobStatus, DoublageJobView } from "@/lib/doublageClient";
import { buildDoublageDownloadFilename } from "@/lib/doublageClient";
import {
  resolveDoublageShareUrl,
  type DoublageVisibilite,
} from "@/lib/doublageShareClient";
import {
  DEFAULT_MIX_MODE,
  DOUBLAGE_OUTPUT_MIME_TYPE,
  type DoublageMixMode,
} from "@/lib/ffmpegCommand";

/** Durée de validité d'une URL de téléchargement générée (15 min). */
export const DOUBLAGE_URL_TTL_SECONDS = 15 * 60;

/** Données d'entrée nécessaires pour créer un job (issues de `POST /api/doublages`). */
export interface DoublageJobInput {
  extraitId: string;
  /** Titre de l'extrait, pour le nom du fichier téléchargé (optionnel). */
  extraitTitre?: string | null;
  /**
   * Vignette de l'extrait (résolue depuis l'extrait côté endpoint) — sert
   * d'image Open Graph sur la page publique de partage (ST 3.2). `null` si
   * l'extrait n'a pas de vignette.
   */
  extraitThumbnail?: string | null;
  /** URL/chemin de la vidéo source (résolu depuis l'extrait côté endpoint). */
  videoSourceUrl: string;
  /** Référence opaque vers le blob audio persisté temporairement (chemin, clé S3…). */
  audioRef: string;
  audioMimeType: string;
  audioSizeBytes: number;
  audioDurationSeconds: number;
  /** Décalage voix/vidéo en secondes (`startedAtVideoTimeSeconds` du recorder). */
  audioOffsetSeconds: number;
  mode?: DoublageMixMode;
}

/** Job tel que stocké côté serveur — inclut des champs internes non exposés au client. */
export interface DoublageJob {
  id: string;
  status: DoublageJobStatus;
  progress: number;
  createdAt: string;
  updatedAt: string;
  /**
   * Visibilité du doublage — ST 3.2. `privee` à la création : le résultat
   * n'est atteignable que via l'URL de téléchargement signée (ST 3.1).
   * `lien_public` une fois `publishDoublageJob` appelé : la page
   * `/doublage/:id` sert alors le doublage avec ses métadonnées Open Graph.
   * Indépendant de la sauvegarde privée liée au compte (ST 6.1).
   */
  visibilite: DoublageVisibilite;
  /** URL publique de partage — renseignée par `publishDoublageJob`. */
  shareUrl?: string;
  input: DoublageJobInput;
  /** Référence du fichier de sortie produit par le `DoublageProcessor` (clé S3, chemin…). */
  outputRef?: string;
  outputMimeType?: string;
  downloadUrl?: string;
  downloadFilename?: string;
  expiresAt?: string;
  error?: string;
}

/**
 * Sous-ensemble d'un store de jobs — permet une implémentation en mémoire
 * (défaut / test) ou, plus tard, Redis. Même approche « delegate injecté »
 * que `ExtraitDelegate` (ST 1.1) ou `ScriptLigneDelegate` (ST 1.3).
 */
export interface DoublageJobStore {
  create(input: DoublageJobInput): Promise<DoublageJob>;
  get(id: string): Promise<DoublageJob | null>;
  update(id: string, patch: Partial<DoublageJob>): Promise<DoublageJob>;
  list(): Promise<DoublageJob[]>;
  delete(id: string): Promise<void>;
}

/**
 * Brique de mixage réelle — implémentée par un worker qui spawn FFmpeg avec
 * les arguments de `buildDoublageFfmpegArgs`. Injectée pour rester testable
 * (FFmpeg absent de la CI).
 *
 * `onProgress` permet au worker de remonter une progression 0..1.
 */
export interface DoublageProcessor {
  mix(
    job: DoublageJob,
    onProgress?: (progress: number) => void
  ): Promise<{ outputRef: string; outputMimeType?: string }>;
}

/** Génère une URL de téléchargement signée et expirante pour un fichier de sortie. */
export interface SignedUrlIssuer {
  issue(outputRef: string, ttlSeconds: number): Promise<{ url: string; expiresAt: string }>;
}

export class DoublageJobNotFoundError extends Error {
  constructor(id: string) {
    super(`Job de doublage introuvable : ${id}`);
    this.name = "DoublageJobNotFoundError";
  }
}

/** Levée par `publishDoublageJob` si le job n'est pas encore `pret`. */
export class DoublageJobNotReadyError extends Error {
  constructor(id: string) {
    super(`Le doublage ${id} n'est pas encore prêt à être partagé.`);
    this.name = "DoublageJobNotReadyError";
  }
}

// --- Machine à états du job -------------------------------------------

export interface RunDoublageJobDeps {
  processor: DoublageProcessor;
  issuer: SignedUrlIssuer;
  ttlSeconds?: number;
}

/**
 * Fait passer un job de `en_attente` à `pret` (ou `echec`) : appelle le
 * `DoublageProcessor` pour produire le fichier, puis le `SignedUrlIssuer` pour
 * l'URL de téléchargement.
 *
 * Idempotence / concurrence : ne fait rien si le job n'est pas `en_attente`
 * (déjà pris en charge, déjà terminé, ou introuvable) — retourne l'état
 * courant. Toute exception du processor ou de l'issuer est capturée et
 * convertie en `status: "echec"` avec un message utilisateur générique (les
 * détails techniques restent côté serveur).
 *
 * Cette fonction *ne planifie rien* : c'est l'appelant (le endpoint POST en
 * mode « worker inline » de dev, ou un vrai worker BullMQ) qui décide quand
 * l'exécuter. Elle est `await`-able de bout en bout, ce qui permet le test
 * d'intégration « bout-en-bout sur un extrait court » demandé par la DoD.
 */
export async function runDoublageJob(
  store: DoublageJobStore,
  id: string,
  deps: RunDoublageJobDeps
): Promise<DoublageJob> {
  const existing = await store.get(id);
  if (!existing) throw new DoublageJobNotFoundError(id);
  if (existing.status !== "en_attente") return existing;

  const ttl = deps.ttlSeconds ?? DOUBLAGE_URL_TTL_SECONDS;

  await store.update(id, { status: "en_traitement", progress: 0.05 });

  try {
    const { outputRef, outputMimeType } = await deps.processor.mix(
      { ...existing, status: "en_traitement" },
      (progress) => {
        // Progression best-effort : on borne dans [0.05, 0.95], le passage à 1
        // est réservé au statut `pret` une fois l'URL émise.
        void store
          .update(id, { progress: Math.min(0.95, Math.max(0.05, progress)) })
          .catch(() => {
            /* progression best-effort : ne jamais faire échouer le mixage */
          });
      }
    );

    const { url, expiresAt } = await deps.issuer.issue(outputRef, ttl);

    return await store.update(id, {
      status: "pret",
      progress: 1,
      outputRef,
      outputMimeType: outputMimeType ?? DOUBLAGE_OUTPUT_MIME_TYPE,
      downloadUrl: url,
      downloadFilename: buildDoublageDownloadFilename(existing.input.extraitTitre, id),
      expiresAt,
      error: undefined,
    });
  } catch (err) {
    // Le détail technique (`err`) est volontairement non propagé au client,
    // mais journalisé côté serveur (logs du worker) pour le diagnostic.
    console.error(`[doublage] échec du job ${id} :`, err);
    return store.update(id, {
      status: "echec",
      progress: 1,
      error:
        "La génération du fichier de doublage a échoué. Réessayez ; si le problème persiste, signalez-le.",
    });
  }
}

/**
 * Rend un doublage partageable — ST 3.2, découpage en tâches point 3 :
 * « Gestion de la visibilité (public dès génération du lien, indépendamment
 * de la sauvegarde privée) ».
 *
 * Passe `visibilite` à `lien_public` et calcule l'URL publique de partage à
 * partir de `baseUrl` (origine du site, résolue depuis la requête côté
 * endpoint). N'est possible que sur un job `pret` : on ne partage pas un
 * doublage encore en traitement ou en échec.
 *
 * Idempotent : ré-appelé sur un job déjà public, il renvoie l'état courant
 * sans le modifier (l'URL de partage reste stable).
 */
export async function publishDoublageJob(
  store: DoublageJobStore,
  id: string,
  options: { baseUrl?: string | null } = {}
): Promise<DoublageJob> {
  const job = await store.get(id);
  if (!job) throw new DoublageJobNotFoundError(id);
  if (job.status !== "pret") throw new DoublageJobNotReadyError(id);

  if (job.visibilite === "lien_public" && job.shareUrl) return job;

  return store.update(id, {
    visibilite: "lien_public",
    shareUrl: resolveDoublageShareUrl(options.baseUrl, id),
  });
}

/**
 * Supprime les jobs dont l'URL de téléchargement a expiré (et leur éventuel
 * fichier de sortie via `onDeleteOutput`) — « nettoyage des fichiers
 * temporaires » (points d'attention ST 3.1). À appeler périodiquement (cron /
 * tâche planifiée) ou, faute de mieux en dev, opportunément à chaque POST.
 *
 * @returns le nombre de jobs purgés.
 */
export async function pruneExpiredDoublageJobs(
  store: DoublageJobStore,
  now: Date = new Date(),
  onDeleteOutput?: (outputRef: string) => Promise<void> | void
): Promise<number> {
  const jobs = await store.list();
  let purged = 0;
  for (const job of jobs) {
    if (!job.expiresAt) continue;
    if (new Date(job.expiresAt).getTime() > now.getTime()) continue;
    if (job.outputRef && onDeleteOutput) {
      await onDeleteOutput(job.outputRef);
    }
    await store.delete(job.id);
    purged += 1;
  }
  return purged;
}

// --- Projection vers la vue client ----------------------------------

/**
 * Réduit un `DoublageJob` interne à la `DoublageJobView` renvoyée par l'API :
 * on retire la référence au blob audio, l'URL/chemin vidéo source et la clé de
 * sortie — le client n'a besoin que du statut, de la progression et, à la fin,
 * de l'URL de téléchargement.
 */
export function toDoublageJobView(job: DoublageJob): DoublageJobView {
  return {
    id: job.id,
    status: job.status,
    progress: job.progress,
    visibilite: job.visibilite,
    ...(job.status === "pret" && job.downloadUrl
      ? {
          downloadUrl: job.downloadUrl,
          downloadFilename: job.downloadFilename,
          expiresAt: job.expiresAt,
        }
      : {}),
    ...(job.visibilite === "lien_public" && job.shareUrl
      ? { shareUrl: job.shareUrl }
      : {}),
    ...(job.status === "echec" && job.error ? { error: job.error } : {}),
  };
}

export { DEFAULT_MIX_MODE };
