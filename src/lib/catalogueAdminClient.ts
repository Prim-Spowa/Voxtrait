/**
 * Contrat partagé client/serveur du catalogue administré — Epic 13.
 *
 * Importable depuis un composant client : aucun accès Prisma ici. La logique
 * serveur vit dans `src/lib/catalogueAdmin.ts`.
 */

import type { Origine as OrigineExtrait, TypeContenu as TypeExtrait } from "@/types/extrait";
import { analyserUrlEmbed, MESSAGE_URL_EMBED_INVALIDE } from "@/lib/embedUrl";
import {
  IMPORT_TITRE_MAX_LENGTH,
  IMPORT_TITRE_MIN_LENGTH,
  ORIGINES_IMPORT,
  TYPES_IMPORT,
} from "@/lib/importClient";

export const IMPORTS_ADMIN_PATH = "/admin/imports";
export const IMPORTS_API_PATH = "/api/admin/imports";
export const EXTRAITS_ADMIN_PATH = "/admin/extraits";
export const EXTRAITS_ADMIN_API_PATH = "/api/admin/extraits";

/** Statuts d'un extrait (miroir de l'enum Prisma `StatutModeration`). */
export type StatutExtrait =
  | "EN_ATTENTE"
  | "VALIDE"
  | "REJETE"
  | "RETRAIT_MODERATION"
  | "RETRAIT_AYANT_DROIT"
  | "RETRAIT_ADMIN";

export const STATUTS_EXTRAIT: readonly StatutExtrait[] = [
  "EN_ATTENTE",
  "VALIDE",
  "REJETE",
  "RETRAIT_MODERATION",
  "RETRAIT_AYANT_DROIT",
  "RETRAIT_ADMIN",
];

export function estStatutExtrait(v: unknown): v is StatutExtrait {
  return typeof v === "string" && (STATUTS_EXTRAIT as readonly string[]).includes(v);
}

/** Libellés de gestion (vue administrateur, ST 13.4). */
export const LIBELLES_STATUT_EXTRAIT: Record<StatutExtrait, string> = {
  EN_ATTENTE: "En attente de validation",
  VALIDE: "Publié",
  REJETE: "Refusé",
  RETRAIT_MODERATION: "Retiré (modération)",
  RETRAIT_AYANT_DROIT: "Retiré (ayant droit)",
  RETRAIT_ADMIN: "Retiré par l'admin",
};

/**
 * Libellé côté importeur (Mon espace, ST 13.3) : les trois retraits sont
 * présentés uniformément comme « Retiré ».
 */
export function libelleStatutImport(statut: StatutExtrait): string {
  switch (statut) {
    case "EN_ATTENTE":
      return "En attente de validation";
    case "VALIDE":
      return "Publié";
    case "REJETE":
      return "Refusé";
    default:
      return "Retiré";
  }
}

export type TonStatut = "neutral" | "info" | "success" | "warning" | "danger";

export function tonStatut(statut: StatutExtrait): TonStatut {
  switch (statut) {
    case "EN_ATTENTE":
      return "warning";
    case "VALIDE":
      return "success";
    case "REJETE":
      return "danger";
    default:
      return "neutral";
  }
}

/* -------------------------------------------------------------------------- */
/*  Validation des imports (ST 13.2)                                           */
/* -------------------------------------------------------------------------- */

export const MOTIF_REFUS_MAX = 500;

/** `null` si valide, sinon le message d'erreur à afficher (US 13.4). */
export function validerMotifRefus(motif: unknown): string | null {
  const texte = typeof motif === "string" ? motif.trim() : "";
  if (!texte) return "Le motif est obligatoire.";
  if (texte.length > MOTIF_REFUS_MAX) {
    return `Le motif ne doit pas dépasser ${MOTIF_REFUS_MAX} caractères.`;
  }
  return null;
}

export type DecisionImport = "PUBLIER" | "REFUSER";

/** Import en attente tel que servi par `GET /api/admin/imports`. */
export interface ImportEnAttenteView {
  id: string;
  titre: string;
  origine: OrigineExtrait;
  type: TypeExtrait;
  source: "EMBED" | "UPLOAD";
  urlSource: string;
  dureeSecondes: number | null;
  dateImport: string;
  certificationDroitsLe: string | null;
  importeur: { prenom: string; nom: string; email: string } | null;
}

export interface FileImportsResponse {
  items: ImportEnAttenteView[];
  total: number;
}

/* -------------------------------------------------------------------------- */
/*  Catalogue (ST 13.4 → 13.6)                                                 */
/* -------------------------------------------------------------------------- */

export interface ExtraitAdminView {
  id: string;
  titre: string;
  origine: OrigineExtrait;
  type: TypeExtrait;
  source: "EMBED" | "UPLOAD";
  statut: StatutExtrait;
  dateCreation: string;
  importeur: { prenom: string; nom: string } | null;
}

/** Une page du catalogue : tous les extraits restent consultables par pages. */
export interface CatalogueAdminResponse {
  items: ExtraitAdminView[];
  /** Nombre total d'extraits correspondant au filtre (toutes pages). */
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export const CATALOGUE_ADMIN_PAGE_SIZE = 50;

/** Numéro de page lu dans une query : entier ≥ 1, sinon `null` (→ 400). */
export function lirePageCatalogue(brut: string | null): number | null {
  if (brut === null || brut.trim() === "") return 1;
  const n = Number(brut);
  return Number.isInteger(n) && n >= 1 ? n : null;
}

export type ActionCatalogue = "RETIRER" | "RESTAURER";

/** Seuls les extraits retirés par l'admin sont restaurables (US 13.11). */
export function peutRestaurer(statut: StatutExtrait): boolean {
  return statut === "RETRAIT_ADMIN";
}

/** Retirable : publié ou en attente (les autres sont déjà hors ligne). */
export function peutRetirer(statut: StatutExtrait): boolean {
  return statut === "VALIDE" || statut === "EN_ATTENTE";
}

export function formaterDate(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/* -------------------------------------------------------------------------- */
/*  Ajout d'un lien YouTube / Vimeo (ST 13.4, US 13.10)                        */
/* -------------------------------------------------------------------------- */

export interface AjoutEmbedInput {
  titre: string;
  origine: string;
  type: string;
  url: string;
}

export type AjoutEmbedErrors = Partial<Record<keyof AjoutEmbedInput, string>>;

/**
 * Validation partagée formulaire / `POST /api/admin/extraits` : mêmes règles
 * de titre, d'origine et de type que l'import (ST 9.5), URL en liste blanche.
 */
export function collecterErreursAjoutEmbed(input: Partial<AjoutEmbedInput>): AjoutEmbedErrors {
  const errors = collecterErreursMetadonnees(input);
  if (!(input.url ?? "").trim()) errors.url = "L'URL de la vidéo est requise.";
  else if (!analyserUrlEmbed(input.url ?? "")) errors.url = MESSAGE_URL_EMBED_INVALIDE;
  return errors;
}

/** Titre, origine et type d'un extrait : règle unique (ajout ET modification). */
export function collecterErreursMetadonnees(
  input: Partial<Pick<AjoutEmbedInput, "titre" | "origine" | "type">>
): AjoutEmbedErrors {
  const errors: AjoutEmbedErrors = {};
  const titre = (input.titre ?? "").trim();
  if (titre.length < IMPORT_TITRE_MIN_LENGTH) errors.titre = "Le titre est requis.";
  else if (titre.length > IMPORT_TITRE_MAX_LENGTH) {
    errors.titre = `Le titre ne doit pas dépasser ${IMPORT_TITRE_MAX_LENGTH} caractères.`;
  }
  if (!(ORIGINES_IMPORT as readonly string[]).includes(input.origine ?? "")) {
    errors.origine = "Choisissez une origine.";
  }
  if (!(TYPES_IMPORT as readonly string[]).includes(input.type ?? "")) {
    errors.type = "Choisissez un type.";
  }
  return errors;
}

export interface ModificationExtraitInput {
  titre: string;
  origine: string;
  type: string;
}
