import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { RoleInsuffisantError } from "@/lib/authz";
import { exigerModerateur, NonAuthentifieError } from "@/lib/moderationAuth";
import { prisma } from "@/lib/prisma";
import {
  InvalidScriptLigneError,
  createScriptLignes,
  listScriptLignes,
  parseScriptLignesPayload,
} from "@/lib/script";

/** Les refus d'accès ne doivent jamais être mis en cache (ST 12.1). */
const NO_STORE = { "Cache-Control": "no-store" };

/**
 * GET /api/extraits/:id/script — ST 1.3 "Synchronisation script/dialogue".
 *
 * Retourne les lignes de script d'un extrait, triées par ordre d'apparition
 * (`timestampDebut` croissant). Un extrait sans script retourne un tableau
 * vide avec un statut 200 (pas une erreur) — cf. US 1.3, second critère
 * d'acceptation : « étant donné une vidéo sans script disponible [...] un
 * message m'indique l'absence de script (pas d'erreur bloquante) ». Ce
 * message est géré côté composant de consultation (`ScriptSynchronise`), pas
 * côté API : le endpoint reste un simple contrat de données.
 *
 * Source de données : Prisma/Postgres (ST 9.1 « Bascule intégrale sur
 * PostgreSQL » — même retrait de bascule que `GET /api/extraits`, ST 1.1 ;
 * jeu de données de démonstration injecté par `prisma/seed.ts`).
 */
export async function GET(request: NextRequest, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const extraitId = params.id?.trim();
  if (!extraitId) {
    return NextResponse.json({ error: "Identifiant d'extrait manquant." }, { status: 400 });
  }

  const lignes = await listScriptLignes(prisma.scriptLigne, extraitId);

  return NextResponse.json(
    { extraitId, lignes },
    {
      headers: {
        // Script d'un extrait déjà publié : lu fréquemment, peu volatile une
        // fois importé — même politique de cache que `GET /api/extraits`.
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
      },
    }
  );
}

/**
 * POST /api/extraits/:id/script — outil interne de saisie/import des lignes
 * de script (ST 1.3, découpage en tâches, point 4).
 *
 * Corps attendu : `{ "lignes": [{ "texte": string, "timestampDebut": number,
 * "timestampFin": number }, ...] }`. Import atomique côté validation : si une
 * ligne du lot est invalide, la requête est rejetée en bloc (400) et rien
 * n'est inséré — cf. `parseScriptLignesPayload`.
 *
 * **Réservé aux modérateurs** (ST 12.1) : `exigerModerateur` vérifie la
 * session (signature, expiration, révocation) puis relit le compte en base
 * (rôle `MODERATEUR`/`ADMIN`, compte non suspendu) **avant** toute lecture du
 * corps. `401` sans session valide, `403` avec un rôle insuffisant — mêmes
 * réponses que les endpoints `/api/admin/*` (ST 7.2). Le `GET` ci-dessus
 * reste public : il alimente le prompteur de la page de doublage.
 */
export async function POST(request: NextRequest, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  try {
    await exigerModerateur(await cookies());
  } catch (err) {
    if (err instanceof NonAuthentifieError) {
      return NextResponse.json({ error: err.message }, { status: 401, headers: NO_STORE });
    }
    if (err instanceof RoleInsuffisantError) {
      return NextResponse.json({ error: err.message }, { status: 403, headers: NO_STORE });
    }
    throw err;
  }

  const extraitId = params.id?.trim();
  if (!extraitId) {
    return NextResponse.json({ error: "Identifiant d'extrait manquant." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps de requête JSON invalide." }, { status: 400 });
  }

  let lignes;
  try {
    lignes = parseScriptLignesPayload(body);
  } catch (error) {
    if (error instanceof InvalidScriptLigneError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }

  const inserted = await createScriptLignes(prisma.scriptLigne, extraitId, lignes);

  return NextResponse.json({ extraitId, inserted }, { status: 201 });
}
