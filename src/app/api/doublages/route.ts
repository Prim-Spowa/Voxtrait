import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { findExtraitById, findVisibleExtraitById } from "@/lib/extraits";
import { readActiveSessionFromCookieStore } from "@/lib/session";
import { EXPORT_INDISPONIBLE_EMBED_MESSAGE } from "@/lib/doublageClient";
import {
  chargerHistoriqueDoublages,
  type ResolveExtraitResume,
} from "@/lib/doublageSauvegarde";
import { getDoublageSauvegardeStore } from "@/lib/stores/doublageSauvegardeStore";
import {
  HistoriqueQueryError,
  parseHistoriqueQuery,
} from "@/lib/doublageSauvegardeClient";
import {
  MAX_DOUBLAGE_AUDIO_BYTES,
  normalizeAudioMimeType,
  validateDoublageRequest,
} from "@/lib/doublageClient";
import {
  pruneExpiredDoublageJobs,
  toDoublageJobView,
  type DoublageJobInput,
} from "@/lib/doublage";
import { getDoublageJobStore } from "@/lib/stores/doublageJobStore";
import { getDoublagePartageStore } from "@/lib/stores/doublagePartageStore";
import { reponseServiceIndisponible } from "@/lib/serviceIndisponible";
import { clientIp } from "@/lib/requestIp";
import { getFixedWindowRateLimiter } from "@/lib/rateLimiterFactory";
import { reponseFichierTropVolumineux, reponseTropDeRequetes } from "@/lib/reponsesAbus";
import { CorpsTropGrosError, lireCorpsLimite } from "@/lib/corpsLimite";
import type { DoublageMixMode } from "@/lib/ffmpegCommand";
import { createLocalObjectStorageCleaner } from "@/lib/media/localObjectStorageAdapters";
import { generateMediaRef, writeMediaObjectFromBuffer } from "@/lib/media/localMediaStore";
import { enqueueDoublageMixJob, verifierTraitementDisponible } from "@/lib/media/jobQueues";

/** Champs et délimiteurs autour de l'audio. */
const MARGE_CORPS_OCTETS = 64 * 1024;
const FENETRE_GENERATION_MS = 10 * 60 * 1000;
const MESSAGE_AUDIO_TROP_GROS = "L'enregistrement audio dépasse la taille maximale autorisée (25 Mo).";

/**
 * POST /api/doublages — ST 3.1 « Génération et téléchargement du fichier de
 * doublage », découpage en tâches point 1 : « Endpoint recevant le blob audio
 * + référence à l'extrait ».
 *
 * Corps accepté (deux formes) :
 *  - `multipart/form-data` : champ `audio` (fichier), `extraitId`,
 *    `audioDurationSeconds`, `audioOffsetSeconds` (optionnel), `mode` (optionnel) ;
 *  - `application/json` : `{ extraitId, audioBase64, audioMimeType,
 *    audioDurationSeconds, audioOffsetSeconds?, mode? }`.
 *
 * Réponse `202 Accepted` : `{ job: DoublageJobView }` — le traitement est
 * asynchrone, le frontend interroge ensuite `GET /api/doublages/:id`.
 *
 * ⚠️ Périmètre d'implémentation :
 *  - ST 9.3 « Traitement vidéo réel » : le blob audio
 *    est réellement persisté (stockage local, `localMediaStore.ts` — substitut
 *    provisoire à S3 tant que ST 9.2 n'est pas fusionnée sur `main`, cf.
 *    avertissement en tête de ce module), le job est ajouté à la file BullMQ
 *    `doublage-mix` (`enqueueDoublageMixJob`) plutôt qu'exécuté inline, et le
 *    mixage est effectué par un vrai `ffmpeg` (`createFfmpegDoublageProcessor`,
 *    consommé par `scripts/worker.ts`).
 *  - Ouvert aux visiteurs, avec un débit limité par 10 minutes : par adresse IP
 *    pour un anonyme (`DOUBLAGE_LIMITE_ANONYME`, 10), par compte sinon
 *    (`DOUBLAGE_LIMITE_COMPTE`, 30).
 *
 * Erreurs : `429` `TROP_DE_REQUETES`, `413` `FICHIER_TROP_VOLUMINEUX` (compté à
 * la réception), `503` `SERVICE_INDISPONIBLE` (base, Redis ou worker coupé : ni
 * job ni audio ne sont conservés).
 */
export async function POST(request: NextRequest) {
  // Avant de lire le corps : service disponible, puis débit autorisé. Une panne
  // ne consomme pas le quota.
  try {
    const session = await readActiveSessionFromCookieStore(await cookies());
    await verifierTraitementDisponible("doublage");
    const decision = await limiteurGeneration(session !== null).check(
      session ? session.sub : clientIp(request)
    );
    if (!decision.allowed) {
      return reponseTropDeRequetes(
        decision.retryAfterMs,
        "Trop de doublages générés. Réessayez dans quelques minutes."
      );
    }
  } catch {
    return reponseServiceIndisponible();
  }

  let parsed: ParsedDoublageBody;
  try {
    parsed = await parseBody(request);
  } catch (err) {
    if (err instanceof CorpsTropGrosError) {
      return reponseFichierTropVolumineux(MESSAGE_AUDIO_TROP_GROS);
    }
    const message =
      err instanceof BadRequestError
        ? err.message
        : "Corps de requête invalide.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  if (parsed.audioSizeBytes > MAX_DOUBLAGE_AUDIO_BYTES) {
    return reponseFichierTropVolumineux(MESSAGE_AUDIO_TROP_GROS);
  }

  const validationError = validateDoublageRequest({
    extraitId: parsed.extraitId,
    audioMimeType: parsed.audioMimeType,
    audioSizeBytes: parsed.audioSizeBytes,
    audioDurationSeconds: parsed.audioDurationSeconds,
  });
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  let extrait;
  try {
    extrait = await findVisibleExtraitById(prisma.extrait, parsed.extraitId);
  } catch {
    return reponseServiceIndisponible();
  }
  if (!extrait) {
    return NextResponse.json(
      { error: "L'extrait de référence est introuvable." },
      { status: 404 }
    );
  }

  // Un extrait EMBED (YouTube/Vimeo) n'expose qu'une page de lecteur, pas un
  // flux vidéo : FFmpeg ne peut pas le mixer. Refusé avant de persister la voix.
  if (extrait.source === "EMBED") {
    return NextResponse.json(
      { error: EXPORT_INDISPONIBLE_EMBED_MESSAGE },
      { status: 422 }
    );
  }

  const store = getDoublageJobStore();

  // Nettoyage opportuniste des jobs expirés (« nettoyage des fichiers
  // temporaires », points d'attention ST 3.1) : le fichier de sortie (s'il
  // existe) est supprimé du stockage. En production ce serait une tâche
  // planifiée dédiée ; ici on profite de chaque création de job.
  const partages = getDoublagePartageStore();
  await pruneExpiredDoublageJobs(store, new Date(), async (outputRef) => {
    // Un fichier sauvegardé ou partagé survit à son job.
    if (await partages.fichierConserve(outputRef)) return;
    await createLocalObjectStorageCleaner().delete(outputRef);
  }).catch(() => {
    /* le nettoyage ne doit jamais faire échouer une création de job */
  });

  // ST 9.3 — le blob audio reçu est persisté : le mixage FFmpeg a besoin de
  // vrais octets à lire.
  const audioRef = generateMediaRef(
    "doublages/audio",
    extensionFromAudioMimeType(parsed.audioMimeType)
  );
  try {
    await writeMediaObjectFromBuffer(audioRef, parsed.audioBytes);
  } catch {
    return NextResponse.json(
      { error: "L'enregistrement de la voix a échoué. Réessayez." },
      { status: 500 }
    );
  }

  const input: DoublageJobInput = {
    extraitId: extrait.id,
    extraitTitre: extrait.titre,
    extraitThumbnail: extrait.thumbnail ?? null,
    videoSourceUrl: extrait.urlSource,
    audioRef,
    audioMimeType: normalizeAudioMimeType(parsed.audioMimeType),
    audioSizeBytes: parsed.audioSizeBytes,
    audioDurationSeconds: parsed.audioDurationSeconds,
    audioOffsetSeconds: parsed.audioOffsetSeconds,
    mode: parsed.mode,
  };

  // Exécution asynchrone via BullMQ (ST 9.3) : le worker (`scripts/worker.ts`)
  // appellera `runDoublageJob`. Si le job ne peut pas être mis en file, on ne
  // garde ni job ni audio : le nouvel essai repart de zéro.
  const cleaner = createLocalObjectStorageCleaner();
  let job;
  try {
    job = await store.create(input);
    await enqueueDoublageMixJob(job.id);
  } catch {
    if (job) await store.delete(job.id).catch(() => {});
    await cleaner.delete(audioRef).catch(() => {});
    return reponseServiceIndisponible();
  }

  return NextResponse.json(
    { job: toDoublageJobView(job) },
    { status: 202, headers: { "Cache-Control": "no-store" } }
  );
}

/**
 * GET /api/doublages?utilisateur=me — ST 6.2 « Historique des doublages »,
 * découpage en tâches point 1 : « Endpoint `GET /api/doublages?utilisateur=me`
 * paginé ».
 *
 * Renvoie la page demandée de l'historique des doublages **sauvegardés**
 * (ST 6.1) du compte connecté, les plus récents d'abord, chaque entrée enrichie
 * des métadonnées de l'extrait d'origine (titre, vignette — ST 1.1).
 *
 * Query params (cf. `parseHistoriqueQuery`) :
 *  - `utilisateur` : **obligatoire**, valeur `me` ;
 *  - `page` (défaut 1), `pageSize` (défaut 12, plafond 50).
 *
 * Réponses :
 *  - `200` `{ items, pagination }` (`DoublageHistoriqueResponse`) ;
 *  - `400` : query params invalides (`utilisateur` absent/≠ `me`, `page` non entier…) ;
 *  - `401` : pas de session valide.
 *
 * `Cache-Control: no-store` : contenu strictement personnel, jamais mis en cache.
 *
 * Source de données : Prisma/Postgres pour l'extrait et l'historique des
 * sauvegardes (ST 9.1 « Bascule intégrale sur PostgreSQL »).
 */
export async function GET(request: NextRequest) {
  const noStore = { "Cache-Control": "no-store" };

  let session;
  try {
    session = await readActiveSessionFromCookieStore(await cookies());
  } catch {
    return reponseServiceIndisponible();
  }
  if (!session) {
    return NextResponse.json(
      { error: "Vous devez être connecté·e pour consulter votre historique." },
      { status: 401, headers: noStore }
    );
  }

  let query;
  try {
    query = parseHistoriqueQuery(new URL(request.url).searchParams);
  } catch (err) {
    if (err instanceof HistoriqueQueryError) {
      return NextResponse.json({ error: err.message }, { status: 400, headers: noStore });
    }
    throw err;
  }

  const resolveExtrait: ResolveExtraitResume = async (extraitId) => {
    const extrait = await findExtraitById(prisma.extrait, extraitId);
    if (!extrait) return null;
    return {
      titre: extrait.titre,
      thumbnail: extrait.thumbnail ?? null,
      origine: extrait.origine,
      type: extrait.type,
    };
  };

  try {
    const historique = await chargerHistoriqueDoublages(getDoublageSauvegardeStore(), {
      utilisateurId: session.sub,
      page: query.page,
      pageSize: query.pageSize,
      resolveExtrait,
    });
    return NextResponse.json(historique, { headers: noStore });
  } catch {
    return reponseServiceIndisponible();
  }
}

// --- Débit ------------------------------------------------------------

function seuil(nom: string, defaut: number): number {
  const valeur = Number(process.env[nom]);
  return Number.isInteger(valeur) && valeur > 0 ? valeur : defaut;
}

function limiteurGeneration(connecte: boolean) {
  return getFixedWindowRateLimiter(connecte ? "doublage-compte" : "doublage-anonyme", {
    limit: connecte
      ? seuil("DOUBLAGE_LIMITE_COMPTE", 30)
      : seuil("DOUBLAGE_LIMITE_ANONYME", 10),
    windowMs: FENETRE_GENERATION_MS,
  });
}

// --- Parsing du corps -------------------------------------------------

class BadRequestError extends Error {}

interface ParsedDoublageBody {
  extraitId: string;
  audioMimeType: string;
  audioSizeBytes: number;
  audioDurationSeconds: number;
  audioOffsetSeconds: number;
  mode?: DoublageMixMode;
  /**
   * Octets réels du blob audio — ST 9.3 : nécessaires au mixage FFmpeg réel
   * (`createFfmpegDoublageProcessor`), qui doit lire un vrai fichier.
   */
  audioBytes: Buffer;
}

const VALID_MODES: readonly DoublageMixMode[] = ["remplacer", "superposer"];

function parseMode(raw: unknown): DoublageMixMode | undefined {
  if (raw == null || raw === "") return undefined;
  if (typeof raw === "string" && (VALID_MODES as readonly string[]).includes(raw)) {
    return raw as DoublageMixMode;
  }
  throw new BadRequestError(`Mode de mixage inconnu : ${String(raw)}.`);
}

function parsePositiveNumber(raw: unknown, label: string, { allowZero = false } = {}): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n < 0 || (!allowZero && n === 0)) {
    throw new BadRequestError(`Le champ ${label} est invalide.`);
  }
  return n;
}

async function parseBody(request: NextRequest): Promise<ParsedDoublageBody> {
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("multipart/form-data")) {
    const corps = await lireCorpsLimite(request, MAX_DOUBLAGE_AUDIO_BYTES + MARGE_CORPS_OCTETS);
    const form = await new Response(new Uint8Array(corps), {
      headers: { "content-type": contentType },
    }).formData();
    const audio = form.get("audio");
    if (!(audio instanceof Blob)) {
      throw new BadRequestError("Le fichier audio (champ « audio ») est manquant.");
    }
    return {
      extraitId: String(form.get("extraitId") ?? "").trim(),
      audioMimeType: audio.type || String(form.get("audioMimeType") ?? ""),
      audioSizeBytes: audio.size,
      audioDurationSeconds: parsePositiveNumber(
        form.get("audioDurationSeconds"),
        "audioDurationSeconds"
      ),
      audioOffsetSeconds: form.get("audioOffsetSeconds")
        ? parsePositiveNumber(form.get("audioOffsetSeconds"), "audioOffsetSeconds", {
            allowZero: true,
          })
        : 0,
      mode: parseMode(form.get("mode")),
      audioBytes: Buffer.from(await audio.arrayBuffer()),
    };
  }

  if (contentType.includes("application/json")) {
    // Base64 : 4 caractères pour 3 octets.
    const corps = await lireCorpsLimite(
      request,
      Math.ceil(MAX_DOUBLAGE_AUDIO_BYTES / 3) * 4 + MARGE_CORPS_OCTETS
    );
    let body: Record<string, unknown>;
    try {
      body = JSON.parse(corps.toString("utf8")) as Record<string, unknown>;
    } catch {
      throw new BadRequestError("Corps JSON illisible.");
    }
    const base64 = typeof body.audioBase64 === "string" ? body.audioBase64 : "";
    if (!base64) {
      throw new BadRequestError("Le champ « audioBase64 » est manquant.");
    }
    const audioBytes = Buffer.from(base64.replace(/^data:[^;]+;base64,/, ""), "base64");
    return {
      extraitId: String(body.extraitId ?? "").trim(),
      audioMimeType: String(body.audioMimeType ?? ""),
      audioSizeBytes: audioBytes.length,
      audioDurationSeconds: parsePositiveNumber(
        body.audioDurationSeconds,
        "audioDurationSeconds"
      ),
      audioOffsetSeconds:
        body.audioOffsetSeconds != null
          ? parsePositiveNumber(body.audioOffsetSeconds, "audioOffsetSeconds", {
              allowZero: true,
            })
          : 0,
      mode: parseMode(body.mode),
      audioBytes,
    };
  }

  throw new BadRequestError(
    "Type de contenu non supporté : utilisez multipart/form-data ou application/json."
  );
}

/**
 * Extension de fichier plausible pour un type MIME audio enregistré par le
 * `VoiceRecorder` (ST 2.1) — sert de nom de fichier local (`localMediaStore.ts`).
 * `ffmpeg` se fie surtout au contenu réel plutôt qu'à l'extension, donc un
 * repli générique (`webm`, format `MediaRecorder` le plus courant) reste
 * exploitable même sur un type MIME inattendu.
 */
function extensionFromAudioMimeType(mimeType: string): string {
  const normalized = mimeType.toLowerCase();
  if (normalized.includes("wav")) return "wav";
  if (normalized.includes("ogg")) return "ogg";
  if (normalized.includes("mp4") || normalized.includes("aac") || normalized.includes("m4a")) {
    return "m4a";
  }
  if (normalized.includes("mpeg") || normalized.includes("mp3")) return "mp3";
  return "webm";
}
