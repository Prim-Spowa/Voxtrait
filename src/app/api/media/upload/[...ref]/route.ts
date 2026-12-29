import { NextRequest, NextResponse } from "next/server";
import { Readable } from "node:stream";
import {
  InvalidMediaRefError,
  MediaTropVolumineuxError,
  writeMediaObjectFromStream,
} from "@/lib/media/localMediaStore";
import { MAX_IMPORT_FILE_BYTES } from "@/lib/importClient";
import { reponseFichierTropVolumineux } from "@/lib/reponsesAbus";
import { verifyMediaToken } from "@/lib/media/mediaUrlSigning";

/**
 * PUT /api/media/upload/[...ref] — ST 9.3, cible de l'URL « signée »
 * renvoyée par `createLocalSignedUploadUrlIssuer`
 * (`src/lib/media/localObjectStorageAdapters.ts`), qui remplace l'upload
 * direct-vers-S3 prévu par ST 5.1/ST 9.2 tant que ST 9.2 n'est pas fusionnée
 * (cf. avertissement en tête de `localMediaStore.ts`).
 *
 * Le client PUT directement ici avec les octets du fichier (comportement
 * identique à un PUT S3 pré-signé du point de vue du frontend — même contrat
 * `SignedUploadTarget`, `src/lib/import.ts`). Autorisation : jeton HMAC en
 * query string (`exp`/`sig`), pas de session applicative — une URL signée
 * S3 ne porte pas non plus l'identité de l'utilisateur·rice, seulement une
 * autorisation d'écrire à un endroit précis pendant un temps limité.
 *
 * Seuls les fichiers sources (`imports/`, hors `imports/compressed/`) sont
 * envoyables : un jeton de téléchargement porte la même signature et ne doit pas
 * permettre d'écraser un fichier produit.
 *
 * Réponses : `204` (succès), `403` (jeton absent/invalide/expiré, ou référence
 * non envoyable), `400` (référence de fichier invalide), `413`
 * `FICHIER_TROP_VOLUMINEUX` (octets comptés à la réception, rien n'est conservé),
 * `500` (échec d'écriture disque).
 */
export async function PUT(request: NextRequest, { params: paramsPromise }: { params: Promise<{ ref: string[] }> }) {
  const params = await paramsPromise;
  const ref = (params.ref ?? []).join("/");
  const { searchParams } = new URL(request.url);

  if (!verifyMediaToken(ref, searchParams.get("exp"), searchParams.get("sig"))) {
    return NextResponse.json(
      { error: "Jeton d'upload invalide, expiré, ou destiné à une autre référence." },
      { status: 403 }
    );
  }

  if (!estTeleversable(ref)) {
    return NextResponse.json({ error: "Cette référence n'accepte pas d'envoi." }, { status: 403 });
  }

  const tropGros = "Le fichier dépasse la taille maximale autorisée (500 Mo).";
  // Refus immédiat si la taille annoncée dépasse ; elle peut manquer ou mentir,
  // d'où le comptage pendant l'écriture.
  if (Number(request.headers.get("content-length")) > MAX_IMPORT_FILE_BYTES) {
    return reponseFichierTropVolumineux(tropGros);
  }

  if (!request.body) {
    return NextResponse.json({ error: "Corps de requête manquant." }, { status: 400 });
  }

  try {
    // `NextRequest.body` est un `ReadableStream` (Web Streams) — converti en
    // flux Node pour l'écriture disque (`writeMediaObjectFromStream`).
    await writeMediaObjectFromStream(ref, Readable.fromWeb(request.body as never), {
      maxBytes: MAX_IMPORT_FILE_BYTES,
    });
  } catch (err) {
    if (err instanceof MediaTropVolumineuxError) {
      return reponseFichierTropVolumineux(tropGros);
    }
    if (err instanceof InvalidMediaRefError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: "L'enregistrement du fichier a échoué. Réessayez." },
      { status: 500 }
    );
  }

  return new NextResponse(null, { status: 204 });
}

/** Chemin déjà normalisé sous `imports/`, hors sorties (casse ignorée : Windows). */
function estTeleversable(ref: string): boolean {
  const segments = ref.split("/");
  return (
    segments[0] === "imports" &&
    segments.length > 1 &&
    segments[1]!.toLowerCase() !== "compressed" &&
    !ref.includes("\\") &&
    segments.every((s) => s !== "" && !/^[. ]+$/.test(s) && !/[. ]$/.test(s))
  );
}
