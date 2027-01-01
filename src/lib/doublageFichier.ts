/**
 * Réponse HTTP servant le fichier d'un doublage (partagé ou sauvegardé), avec
 * prise en charge de `Range` pour le lecteur vidéo. Serveur uniquement.
 */

import { NextResponse } from "next/server";
import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { readMediaObject } from "@/lib/media/localMediaStore";

const NO_STORE = "private, no-store";

export function erreurFichier(error: string, status: number): NextResponse {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": NO_STORE } });
}

/**
 * Plage demandée : `null` si l'en-tête est absent ou d'une forme non gérée
 * (réponse complète), `"invalide"` si elle n'est pas satisfaisable (416).
 */
export function lirePlage(
  header: string | null,
  taille: number
): { start: number; end: number } | "invalide" | null {
  const match = header ? /^bytes=(\d*)-(\d*)$/.exec(header.trim()) : null;
  if (!match || (!match[1] && !match[2])) return null;
  if (!match[1]) {
    // `bytes=-n` : les n derniers octets.
    const n = Number(match[2]);
    if (n === 0 || taille === 0) return "invalide";
    return { start: Math.max(0, taille - n), end: taille - 1 };
  }
  const start = Number(match[1]);
  const end = match[2] ? Math.min(Number(match[2]), taille - 1) : taille - 1;
  if (start >= taille || start > end) return "invalide";
  return { start, end };
}

export async function reponseFichierDoublage(
  request: Request,
  ref: string,
  options: { nomTelechargement?: string } = {}
): Promise<NextResponse> {
  const object = await readMediaObject(ref).catch(() => null);
  if (!object) return erreurFichier("Fichier introuvable.", 404);

  const headers: Record<string, string> = {
    "Content-Type": "video/mp4",
    "Accept-Ranges": "bytes",
    "Cache-Control": NO_STORE,
  };
  if (options.nomTelechargement) {
    headers["Content-Disposition"] = `attachment; filename="${options.nomTelechargement}"`;
  }

  const plage = lirePlage(request.headers.get("range"), object.sizeBytes);
  if (plage === "invalide") {
    return new NextResponse(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${object.sizeBytes}`, "Cache-Control": NO_STORE },
    });
  }
  if (plage) {
    headers["Content-Range"] = `bytes ${plage.start}-${plage.end}/${object.sizeBytes}`;
  }
  headers["Content-Length"] = String(plage ? plage.end - plage.start + 1 : object.sizeBytes);

  const stream = createReadStream(object.path, plage ?? undefined);
  return new NextResponse(Readable.toWeb(stream) as never, {
    status: plage ? 206 : 200,
    headers,
  });
}
