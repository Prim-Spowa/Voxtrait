/**
 * Changement de rôle d'un compte en ligne de commande — ST 13.1
 * (`npm run admin:promouvoir -- <email>` / `npm run admin:retrograder -- <email>`).
 *
 * Logique pure, testée avec des délégués injectés. Le script
 * `scripts/adminRole.ts` ne fait que l'analyse des arguments, l'affichage et
 * le code de sortie.
 *
 * Règles (US 13.1) :
 *  - le compte doit **exister** (on s'inscrit d'abord normalement) ;
 *  - un compte suspendu ne peut pas changer de rôle ;
 *  - si le rôle est déjà celui demandé : aucun changement, aucun journal ;
 *  - sinon : mise à jour + entrée `CHANGEMENT_ROLE` dans le journal de
 *    modération (`moderateurId = null` : action hors interface).
 *
 * La rétrogradation prend effet à la requête suivante : `exigerRole` relit le
 * compte en base à chaque appel (ST 13.0).
 */

import { normalizeEmail } from "@/lib/authClient";
import type { RoleUtilisateur } from "@/lib/authz";
import type { CreerDecisionInput } from "@/lib/moderation";

export interface CompteRole {
  id: string;
  email: string;
  role: RoleUtilisateur;
  statut: "ACTIF" | "SUSPENDU";
}

export interface ChangerRoleDeps {
  utilisateurs: {
    trouverParEmail(email: string): Promise<CompteRole | null>;
    changerRole(id: string, role: RoleUtilisateur): Promise<void>;
  };
  journal: { create(input: CreerDecisionInput): Promise<unknown> };
}

export class CompteIntrouvableError extends Error {
  constructor(email: string) {
    super(`Aucun compte ne correspond à « ${email} ». Inscrivez-vous d'abord sur le site.`);
    this.name = "CompteIntrouvableError";
  }
}

export class CompteSuspenduError extends Error {
  constructor(email: string) {
    super(`Le compte « ${email} » est suspendu : son rôle ne peut pas être modifié.`);
    this.name = "CompteSuspenduError";
  }
}

export interface ResultatChangementRole {
  statut: "modifie" | "inchange";
  email: string;
  ancienRole: RoleUtilisateur;
  nouveauRole: RoleUtilisateur;
}

export async function changerRole(
  deps: ChangerRoleDeps,
  input: { email: string; role: RoleUtilisateur }
): Promise<ResultatChangementRole> {
  const email = normalizeEmail(input.email);
  const compte = await deps.utilisateurs.trouverParEmail(email);
  if (!compte) throw new CompteIntrouvableError(email);
  if (compte.statut === "SUSPENDU") throw new CompteSuspenduError(email);

  if (compte.role === input.role) {
    return { statut: "inchange", email, ancienRole: compte.role, nouveauRole: input.role };
  }

  await deps.utilisateurs.changerRole(compte.id, input.role);
  await deps.journal.create({
    action: "CHANGEMENT_ROLE",
    moderateurId: null,
    compteCibleId: compte.id,
    commentaire: `${compte.role} → ${input.role} (ligne de commande)`,
  });

  return { statut: "modifie", email, ancienRole: compte.role, nouveauRole: input.role };
}

/** Libellé français d'un rôle, pour les messages de la commande et Mon espace. */
export const LIBELLES_ROLE: Record<RoleUtilisateur, string> = {
  UTILISATEUR: "Membre",
  MODERATEUR: "Modérateur",
  ADMIN: "Administrateur",
};
