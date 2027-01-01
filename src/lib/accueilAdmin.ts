/**
 * Compteurs de l'accueil de l'administration. Serveur uniquement : la page
 * `/admin` appelle `chargerAccueilAdmin` directement, sans API.
 */

import { aAuMoinsLeRole, type RoleUtilisateur } from "@/lib/authz";
import { prisma } from "@/lib/prisma";

export const ADMIN_PATH = "/admin";

export interface AccueilAdminView {
  signalementsEnAttente: number;
  demandesRetraitEnAttente: number;
  importsEnAttente: number;
  comptesSuspendus: number | null; // null si non ADMIN
}

/**
 * Comptages seuls, aucune ligne chargée. La page vérifie l'accès (`garderPage`)
 * avant d'appeler : le rôle ne sert ici qu'à taire le compteur réservé `ADMIN`.
 */
export async function chargerAccueilAdmin(role: RoleUtilisateur): Promise<AccueilAdminView> {
  const [signalementsEnAttente, demandesRetraitEnAttente, importsEnAttente, comptesSuspendus] =
    await Promise.all([
      prisma.signalement.count({ where: { statut: "EN_ATTENTE" } }),
      prisma.demandeRetrait.count({ where: { statut: "EN_ATTENTE" } }),
      prisma.extrait.count({ where: { statut: "EN_ATTENTE" } }),
      aAuMoinsLeRole(role, "ADMIN")
        ? prisma.utilisateur.count({ where: { statut: "SUSPENDU" } })
        : null,
    ]);
  return { signalementsEnAttente, demandesRetraitEnAttente, importsEnAttente, comptesSuspendus };
}
