import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import {
  authenticateUtilisateur,
  CompteSuspenduError,
  InvalidCredentialsError,
  type UtilisateurDelegate,
} from "@/lib/auth";
import { LOGIN_GENERIC_ERROR, normalizeEmail } from "@/lib/authClient";
import { createScryptPasswordHasher, type PasswordHasher } from "@/lib/password";
import { buildSessionCookie, issueSession, resolveSessionTtlSeconds } from "@/lib/session";
import { getFixedWindowRateLimiter } from "@/lib/rateLimiterFactory";
import { clientIp } from "@/lib/requestIp";
import { reponseServiceIndisponible } from "@/lib/serviceIndisponible";
import { reponseTropDeRequetes } from "@/lib/reponsesAbus";

/**
 * POST /api/auth/login — ST 4.2 « Connexion / déconnexion », découpage en
 * tâches point 1 : « Endpoint login avec gestion des tentatives échouées ».
 *
 * Corps attendu (`application/json`) :
 * `{ "email": string, "password": string, "rememberMe"?: boolean }`.
 *
 * Mise à jour ST 4.2 (« Rester connecté ») : `rememberMe` ne change que la
 * durée de vie du jeton/cookie émis (`resolveSessionTtlSeconds`,
 * `lib/session.shared.ts`) — 8 h par défaut (case décochée / champ absent),
 * 30 j si `true`. N'influence ni la validation des identifiants ni le
 * rate limiting. Une valeur non booléenne est traitée comme `false` (repli
 * sûr : session courte).
 *
 * Réponses :
 *  - `200` `{ utilisateur }` + cookie de session `httpOnly` posé ;
 *  - `400` `{ error }` : corps illisible ou champs manquants ;
 *  - `401` `{ error }` : identifiants invalides (message générique, cf.
 *    `LOGIN_GENERIC_ERROR` — anti-énumération de comptes) ;
 *  - `403` `{ error }` : identifiants corrects mais compte suspendu ;
 *  - `429` `{ error }` + `Retry-After` : trop de tentatives **échouées**
 *    sur ce compte depuis la même IP, ou depuis cette IP tous comptes confondus ;
 *  - `503` `SERVICE_INDISPONIBLE` : base ou Redis coupé.
 *
 * Deux compteurs, incrémentés avant la vérification (des essais simultanés ne
 * passent pas) :
 *  - couple IP + e-mail normalisé (haché dans la clé) : 10 échecs, remis à zéro
 *    par la réussite de ce couple seulement ;
 *  - IP seule : `LOGIN_ECHECS_PAR_IP` échecs (50), jamais effacé ; une réussite
 *    ne fait que rendre l'unité qu'elle avait prise.
 * Le 429 ne dépend pas de l'existence du compte.
 *
 * ⚠️ Périmètre / limites (mêmes réserves que ST 4.1) :
 *  - hachage **scrypt** (`node:crypto`), pas argon2 — contrat `PasswordHasher`
 *    prêt pour la bascule ;
 *  - rate limiting et session persistés dans Redis (`getFixedWindowRateLimiter`,
 *    `issueSession` — ST 9.4).
 */

const FENETRE_MS = 15 * 60 * 1000;
/** 10 tentatives échouées par couple IP + e-mail et par fenêtre. */
const LOGIN_RATE_LIMIT = { limit: 10, windowMs: FENETRE_MS } as const;
const ECHECS_PAR_IP_DEFAUT = 50;
const MESSAGE_429 = "Trop de tentatives de connexion. Réessayez dans quelques minutes.";

const globalForLogin = globalThis as unknown as {
  loginPasswordHasher?: PasswordHasher;
};

function getRateLimiter() {
  return getFixedWindowRateLimiter("login", LOGIN_RATE_LIMIT);
}

function getLimiteurIp() {
  const valeur = Number(process.env.LOGIN_ECHECS_PAR_IP);
  return getFixedWindowRateLimiter("login-ip", {
    limit: Number.isInteger(valeur) && valeur > 0 ? valeur : ECHECS_PAR_IP_DEFAUT,
    windowMs: FENETRE_MS,
  });
}

/** Clé du couple : l'e-mail n'apparaît pas en clair dans Redis. */
function cleCouple(ip: string, email: string): string {
  return `${ip}:${createHash("sha256").update(normalizeEmail(email)).digest("hex")}`;
}

function getPasswordHasher(): PasswordHasher {
  if (!globalForLogin.loginPasswordHasher) {
    globalForLogin.loginPasswordHasher = createScryptPasswordHasher();
  }
  return globalForLogin.loginPasswordHasher;
}

export async function POST(request: NextRequest) {
  const noStore = { "Cache-Control": "no-store" };
  const limiter = getRateLimiter();
  const limiteurIp = getLimiteurIp();
  const ip = clientIp(request);

  try {
    const decision = await limiteurIp.check(ip);
    if (!decision.allowed) return reponseTropDeRequetes(decision.retryAfterMs, MESSAGE_429);
  } catch {
    return reponseServiceIndisponible();
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Corps de requête JSON invalide." },
      { status: 400, headers: noStore }
    );
  }

  const { email, password, rememberMe } = (body ?? {}) as Record<string, unknown>;
  if (typeof email !== "string" || typeof password !== "string") {
    return NextResponse.json(
      { error: "Les champs « email » et « password » sont requis." },
      { status: 400, headers: noStore }
    );
  }
  // Repli sûr sur une valeur non booléenne (absente, chaîne, etc.) : session
  // courte, comme si la case n'était pas cochée.
  const ttlSeconds = resolveSessionTtlSeconds(rememberMe === true);

  const couple = cleCouple(ip, email);
  try {
    const decision = await limiter.check(couple);
    if (!decision.allowed) {
      // Aucun mot de passe essayé : rien à compter au plafond de l'adresse.
      await limiteurIp.annuler(ip);
      return reponseTropDeRequetes(decision.retryAfterMs, MESSAGE_429);
    }
  } catch {
    return reponseServiceIndisponible();
  }

  const delegate: UtilisateurDelegate = prisma.utilisateur;

  try {
    const utilisateur = await authenticateUtilisateur(delegate, getPasswordHasher(), {
      email,
      password,
    });

    // Seuls les échecs comptent : ce couple repart à zéro, l'adresse récupère
    // uniquement l'unité de cette tentative.
    await limiter.reset(couple);
    await limiteurIp.annuler(ip);

    const { token } = await issueSession(utilisateur.id, { ttlSeconds });
    const cookie = buildSessionCookie(token, { maxAge: ttlSeconds });
    (await cookies()).set(cookie.name, cookie.value, cookie.options);

    return NextResponse.json({ utilisateur }, { status: 200, headers: noStore });
  } catch (err) {
    if (err instanceof InvalidCredentialsError) {
      return NextResponse.json(
        { error: LOGIN_GENERIC_ERROR },
        { status: 401, headers: noStore }
      );
    }
    if (err instanceof CompteSuspenduError) {
      return NextResponse.json({ error: err.message }, { status: 403, headers: noStore });
    }
    // Base ou Redis coupé ; le détail technique n'est pas propagé au client.
    return reponseServiceIndisponible();
  }
}
