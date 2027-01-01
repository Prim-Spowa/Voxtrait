/**
 * Gestion des comptes (administration) : chemins et formes partagés avec les
 * composants client. Aucun import serveur.
 */

import type { RoleUtilisateur } from "@/lib/authz";
import type { StatutUtilisateur } from "@/lib/authClient";

/** Page d'administration des comptes (réservée `ADMIN`). */
export const COMPTES_ADMIN_PATH = "/admin/comptes";

/** Endpoint REST de la gestion des comptes. */
export const COMPTES_ADMIN_API_PATH = "/api/admin/comptes";

export const COMPTES_ADMIN_PAGE_SIZE = 50;

/** Longueur maximale du motif d'une suspension ou d'une réactivation. */
export const MOTIF_COMPTE_MAX = 500;

export type ActionCompte = "SUSPENDRE" | "REACTIVER";

export interface CompteAdminView {
  id: string;
  prenom: string;
  nom: string;
  email: string;
  role: RoleUtilisateur;
  statut: StatutUtilisateur;
  dateCreation: string; // ISO
  suspendable: boolean; // calculé par le serveur
}

export interface ComptesAdminResponse {
  items: CompteAdminView[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ActionComptePayload {
  action: ActionCompte;
  motif?: string;
}

export type CodeErreurCompte =
  | "REQUETE_INVALIDE"
  | "COMPTE_INTROUVABLE"
  | "AUTO_SUSPENSION"
  | "COMPTE_ADMIN"
  | "DEJA_SUSPENDU"
  | "DEJA_ACTIF";

export interface ErreurCompte {
  error: string;
  code?: CodeErreurCompte;
}
