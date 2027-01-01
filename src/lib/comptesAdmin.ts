/**
 * Gestion des comptes par un administrateur : liste, recherche, suspension,
 * réactivation. Le changement de rôle reste en ligne de commande
 * (`lib/adminRole.ts`).
 *
 * Module métier sans Prisma ni Next : les adaptateurs sont injectés
 * (`lib/stores/comptesAdminStore.ts`). Serveur uniquement.
 */

import type { StatutUtilisateur } from "@/lib/authClient";
import type { RoleUtilisateur } from "@/lib/authz";
import {
  COMPTES_ADMIN_PAGE_SIZE,
  MOTIF_COMPTE_MAX,
  type ActionComptePayload,
  type CodeErreurCompte,
  type CompteAdminView,
  type ComptesAdminResponse,
} from "@/lib/comptesAdminClient";
import type { DecisionModerationStore } from "@/lib/moderation";

/** Longueur maximale de la recherche `q`. */
export const RECHERCHE_COMPTE_MAX = 100;

/** Champs lus en base : jamais le mot de passe haché. */
export interface CompteAdmin {
  id: string;
  prenom: string;
  nom: string;
  email: string;
  role: RoleUtilisateur;
  statut: StatutUtilisateur;
  dateCreation: Date;
}

export interface FiltreComptes {
  /** Chaque mot doit figurer dans le prénom, le nom ou l'e-mail. */
  mots: string[];
  statut?: StatutUtilisateur;
}

export interface CompteAdminStore {
  trouver(id: string): Promise<CompteAdmin | null>;
  compter(filtre: FiltreComptes): Promise<number>;
  /** Plus récents d'abord, puis par id. */
  lister(filtre: FiltreComptes, skip: number, take: number): Promise<CompteAdmin[]>;
  /**
   * Passe un compte `ACTIF` non `ADMIN` à `SUSPENDU`, ou un compte `SUSPENDU` à
   * `ACTIF`, en une écriture conditionnelle. `false` si la condition ne tient plus.
   */
  changerStatut(id: string, vers: StatutUtilisateur): Promise<boolean>;
}

export interface ComptesAdminDeps {
  comptes: CompteAdminStore;
  /** Changement de statut et écriture au journal : tout ou rien. */
  transaction<T>(
    fn: (tx: { comptes: CompteAdminStore; journal: DecisionModerationStore }) => Promise<T>
  ): Promise<T>;
}

const MESSAGES: Record<CodeErreurCompte, { statut: number; message: string }> = {
  REQUETE_INVALIDE: { statut: 400, message: "Requête invalide." },
  COMPTE_INTROUVABLE: { statut: 404, message: "Compte introuvable." },
  AUTO_SUSPENSION: { statut: 409, message: "Vous ne pouvez pas suspendre votre propre compte." },
  COMPTE_ADMIN: { statut: 409, message: "Un compte administrateur ne peut pas être suspendu." },
  DEJA_SUSPENDU: { statut: 409, message: "Ce compte est déjà suspendu." },
  DEJA_ACTIF: { statut: 409, message: "Ce compte est déjà actif." },
};

export class CompteAdminError extends Error {
  readonly code: CodeErreurCompte;
  readonly statut: number;
  constructor(code: CodeErreurCompte, message = MESSAGES[code].message) {
    super(message);
    this.name = "CompteAdminError";
    this.code = code;
    this.statut = MESSAGES[code].statut;
  }
}

function invalide(message: string): CompteAdminError {
  return new CompteAdminError("REQUETE_INVALIDE", message);
}

export interface ComptesQuery extends FiltreComptes {
  page: number;
}

/** PostgreSQL refuse le caractère nul dans un texte : sans ce contrôle, la requête finit en 500. */
function contientNul(texte: string): boolean {
  return texte.includes("\0");
}

/** Paramètres de `GET /api/admin/comptes` ; un paramètre vide vaut absent. */
export function parseComptesQuery(params: URLSearchParams): ComptesQuery {
  const q = (params.get("q") ?? "").trim();
  if (q.length > RECHERCHE_COMPTE_MAX) {
    throw invalide(`La recherche ne peut pas dépasser ${RECHERCHE_COMPTE_MAX} caractères.`);
  }
  if (contientNul(q)) throw invalide("La recherche contient un caractère interdit.");

  const statut = params.get("statut") || undefined;
  if (statut !== undefined && statut !== "ACTIF" && statut !== "SUSPENDU") {
    throw invalide("Paramètre « statut » invalide : ACTIF ou SUSPENDU attendu.");
  }

  const brut = params.get("page") || "1";
  const page = Number(brut);
  if (!/^\d+$/.test(brut) || page < 1) {
    throw invalide("Paramètre « page » invalide : entier ≥ 1 attendu.");
  }

  return { mots: q.split(/\s+/).filter(Boolean), statut, page };
}

/** Corps de `PATCH /api/admin/comptes/:id` ; un motif vide vaut absent. */
export function parseActionCompte(body: unknown): ActionComptePayload {
  if (typeof body !== "object" || body === null) throw invalide("Corps de requête invalide.");
  const { action, motif } = body as Record<string, unknown>;

  if (action !== "SUSPENDRE" && action !== "REACTIVER") {
    throw invalide("Le champ « action » doit valoir SUSPENDRE ou REACTIVER.");
  }
  if (motif === undefined || motif === null) return { action };
  if (typeof motif !== "string") throw invalide("Le champ « motif » doit être une chaîne.");

  const texte = motif.trim();
  if (texte.length > MOTIF_COMPTE_MAX) {
    throw invalide(`Le motif ne peut pas dépasser ${MOTIF_COMPTE_MAX} caractères.`);
  }
  if (contientNul(texte)) throw invalide("Le motif contient un caractère interdit.");
  return texte ? { action, motif: texte } : { action };
}

/** Projection explicite : seuls les champs de `CompteAdminView` sortent. */
function toCompteAdminView(compte: CompteAdmin, courantId: string): CompteAdminView {
  return {
    id: compte.id,
    prenom: compte.prenom,
    nom: compte.nom,
    email: compte.email,
    role: compte.role,
    statut: compte.statut,
    dateCreation: compte.dateCreation.toISOString(),
    suspendable: compte.statut === "ACTIF" && compte.role !== "ADMIN" && compte.id !== courantId,
  };
}

/** Une page au-delà de la fin est ramenée à la dernière. */
export async function listerComptes(
  store: CompteAdminStore,
  query: ComptesQuery,
  courantId: string
): Promise<ComptesAdminResponse> {
  const pageSize = COMPTES_ADMIN_PAGE_SIZE;
  const filtre: FiltreComptes = { mots: query.mots, statut: query.statut };
  const total = await store.compter(filtre);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(query.page, totalPages);
  const comptes = await store.lister(filtre, (page - 1) * pageSize, pageSize);

  return {
    items: comptes.map((c) => toCompteAdminView(c, courantId)),
    total,
    page,
    pageSize,
    totalPages,
  };
}

/** Raison qui interdit l'action sur ce compte, ou `null`. L'ordre fait foi. */
function refus(
  compte: CompteAdmin,
  action: ActionComptePayload["action"],
  courantId: string
): CodeErreurCompte | null {
  if (action === "SUSPENDRE") {
    if (compte.id === courantId) return "AUTO_SUSPENSION";
    if (compte.role === "ADMIN") return "COMPTE_ADMIN";
    return compte.statut === "SUSPENDU" ? "DEJA_SUSPENDU" : null;
  }
  return compte.statut === "ACTIF" ? "DEJA_ACTIF" : null;
}

/**
 * Suspend ou réactive un compte et journalise la décision dans la même
 * transaction. Une action refusée ne change rien et n'écrit rien.
 *
 * @throws {CompteAdminError}
 */
export async function appliquerActionCompte(
  deps: ComptesAdminDeps,
  params: ActionComptePayload & { compteId: string; courantId: string }
): Promise<CompteAdminView> {
  const { compteId, courantId, action, motif } = params;
  const vers: StatutUtilisateur = action === "SUSPENDRE" ? "SUSPENDU" : "ACTIF";

  return deps.transaction(async ({ comptes, journal }) => {
    async function exigerActionnable(): Promise<CompteAdmin> {
      const compte = await comptes.trouver(compteId);
      if (!compte) throw new CompteAdminError("COMPTE_INTROUVABLE");
      const code = refus(compte, action, courantId);
      if (code) throw new CompteAdminError(code);
      return compte;
    }

    const compte = await exigerActionnable();
    if (!(await comptes.changerStatut(compteId, vers))) {
      // Le compte a changé entre la lecture et l'écriture : on relit la raison.
      await exigerActionnable();
      throw new CompteAdminError(vers === "SUSPENDU" ? "DEJA_SUSPENDU" : "DEJA_ACTIF");
    }

    await journal.create({
      action: action === "SUSPENDRE" ? "SUSPENSION_COMPTE" : "REACTIVATION_COMPTE",
      moderateurId: courantId,
      compteCibleId: compteId,
      commentaire: motif ?? null,
    });

    return toCompteAdminView({ ...compte, statut: vers }, courantId);
  });
}
