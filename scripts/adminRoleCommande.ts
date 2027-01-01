/**
 * Logique de la commande de changement de rôle, sans accès direct à la base :
 * `scripts/adminRole.ts` branche Prisma, les tests branchent des doublures.
 *
 *   npm run user:role -- <email> <UTILISATEUR|MODERATEUR|ADMIN>
 *   npm run admin:moderateur  -- <email>
 *   npm run admin:promouvoir  -- <email>
 *   npm run admin:retrograder -- <email>
 *
 * Les scripts `admin:*` fixent le rôle en premier argument ; `user:role` le
 * reçoit après l'e-mail. Les deux ordres sont acceptés (un e-mail contient `@`,
 * un rôle non).
 */

import { estRoleConnu, type RoleUtilisateur } from "@/lib/authz";
import {
  changerRole,
  CompteIntrouvableError,
  CompteSuspenduError,
  LIBELLES_ROLE,
  type ChangerRoleDeps,
} from "@/lib/adminRole";

export const USAGE = "Usage : npm run user:role -- <email> <UTILISATEUR|MODERATEUR|ADMIN>";

export type Demande =
  | { ok: true; email: string; role: RoleUtilisateur }
  | { ok: false; message: string };

export function lireArguments(args: readonly string[]): Demande {
  if (args.length > 2) return { ok: false, message: `Trop d'arguments.\n${USAGE}` };

  const [a = "", b = ""] = args;
  const emailEnPremier = a.includes("@");
  const email = emailEnPremier ? a : b;
  const saisie = emailEnPremier ? b : a;

  if (!saisie) return { ok: false, message: USAGE };
  const role = saisie.toUpperCase();
  if (!estRoleConnu(role)) {
    return { ok: false, message: `Rôle invalide : « ${saisie} ».\n${USAGE}` };
  }
  if (!email.includes("@")) return { ok: false, message: USAGE };

  return { ok: true, email, role };
}

export interface Sortie {
  info(message: string): void;
  erreur(message: string): void;
}

/** Renvoie le code de sortie : 0 (rôle changé ou déjà attribué), 1 sinon. */
export async function executer(
  demande: Extract<Demande, { ok: true }>,
  deps: ChangerRoleDeps,
  sortie: Sortie
): Promise<number> {
  try {
    const resultat = await changerRole(deps, demande);
    const libelle = LIBELLES_ROLE[resultat.nouveauRole];
    if (resultat.statut === "inchange") {
      sortie.info(`ℹ️  ${resultat.email} a déjà le rôle ${libelle} : rien à faire.`);
    } else {
      sortie.info(
        `✅ ${resultat.email} : ${LIBELLES_ROLE[resultat.ancienRole]} → ${libelle}. ` +
          "Le changement prend effet à la prochaine requête."
      );
    }
    return 0;
  } catch (err) {
    if (err instanceof CompteIntrouvableError || err instanceof CompteSuspenduError) {
      sortie.erreur(`❌ ${err.message}`);
      return 1;
    }
    throw err;
  }
}
