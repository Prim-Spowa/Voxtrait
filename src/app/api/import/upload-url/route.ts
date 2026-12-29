import { NextRequest, NextResponse } from "next/server";
import { resolveImportAccess } from "@/lib/importAuth";
import { clientIp } from "@/lib/requestIp";
import { getFixedWindowRateLimiter } from "@/lib/rateLimiterFactory";
import {
  createSignedUpload,
  ImportUploadRequestError,
  IMPORT_UPLOAD_URL_TTL_SECONDS,
} from "@/lib/import";
import { createLocalSignedUploadUrlIssuer } from "@/lib/media/localObjectStorageAdapters";
import { MAX_IMPORT_FILE_BYTES } from "@/lib/importClient";
import { verifierTraitementDisponible } from "@/lib/media/jobQueues";
import { reponseServiceIndisponible } from "@/lib/serviceIndisponible";
import { reponseFichierTropVolumineux, reponseTropDeRequetes } from "@/lib/reponsesAbus";

/**
 * POST /api/import/upload-url — ST 5.1 « Import et compression vidéo »,
 * découpage en tâches point 1 : « Endpoint de génération d'URL signée
 * d'upload ».
 *
 * Réservé aux comptes ayant accepté les CGU (ST 4.2 + ST 4.3 : « bloque
 * ST 5.1 ») — cf. `resolveImportAccess`.
 *
 * Corps attendu (`application/json`) :
 * `{ "filename": string, "contentType": string, "sizeBytes": number }`.
 *
 * Réponses :
 *  - `200` `{ upload: { url, method, headers, objectRef, expiresAt } }` :
 *    le client PUT ensuite le fichier directement vers `url`, puis appelle
 *    `POST /api/import` avec `objectRef` ;
 *  - `400` `{ error }` : corps illisible ou métadonnées invalides
 *    (format — la durée est contrôlée après upload) ;
 *  - `413` `FICHIER_TROP_VOLUMINEUX` : taille annoncée au-delà de la limite ;
 *  - `503` `SERVICE_INDISPONIBLE` : base, Redis ou worker coupé (évite un envoi inutile) ;
 *  - `401` / `403` `{ error }` : session absente / CGU non acceptées ;
 *  - `429` `{ error }` + `Retry-After` : trop de demandes depuis la même IP.
 *
 * ⚠️ Périmètre — ST 9.3 : l'URL signée pointe vers le stockage **local**
 * (`localMediaStore.ts`/`PUT /api/media/upload/:ref`, signée par HMAC — cf.
 * `mediaUrlSigning.ts`), substitut provisoire à une vraie URL S3 pré-signée
 * tant que ST 9.2 n'est pas fusionnée sur `main`. Le rate limiting est
 * persisté dans Redis (`getFixedWindowRateLimiter`, ST 9.4).
 */

/** Fenêtre : 20 demandes d'URL par IP toutes les 10 minutes. */
const UPLOAD_URL_RATE_LIMIT = { limit: 20, windowMs: 10 * 60 * 1000 } as const;

function getRateLimiter() {
  return getFixedWindowRateLimiter("import-upload-url", UPLOAD_URL_RATE_LIMIT);
}

export async function POST(request: NextRequest) {
  const noStore = { "Cache-Control": "no-store" };

  let access;
  try {
    access = await resolveImportAccess();
    if (!access.ok) {
      return NextResponse.json({ error: access.error }, { status: access.status, headers: noStore });
    }
    await verifierTraitementDisponible("import");
    const decision = await getRateLimiter().check(clientIp(request));
    if (!decision.allowed) {
      return reponseTropDeRequetes(
        decision.retryAfterMs,
        "Trop de demandes d'import. Réessayez dans quelques minutes."
      );
    }
  } catch {
    return reponseServiceIndisponible();
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Corps de requête JSON invalide." },
      { status: 400, headers: noStore }
    );
  }

  const filename = typeof body.filename === "string" ? body.filename : "";
  const contentType = typeof body.contentType === "string" ? body.contentType : "";
  const sizeBytes = Number(body.sizeBytes);

  if (sizeBytes > MAX_IMPORT_FILE_BYTES) {
    return reponseFichierTropVolumineux("Le fichier dépasse la taille maximale autorisée (500 Mo).");
  }

  const issuer = createLocalSignedUploadUrlIssuer();

  try {
    const upload = await createSignedUpload(
      issuer,
      { filename, mimeType: contentType, sizeBytes, utilisateurId: access.utilisateurId },
      IMPORT_UPLOAD_URL_TTL_SECONDS
    );
    return NextResponse.json({ upload }, { status: 200, headers: noStore });
  } catch (err) {
    if (err instanceof ImportUploadRequestError) {
      return NextResponse.json({ error: err.message }, { status: 400, headers: noStore });
    }
    return NextResponse.json(
      { error: "La préparation de l'import a échoué. Réessayez plus tard." },
      { status: 500, headers: noStore }
    );
  }
}
