/**
 * Partage public d'un doublage, persisté en base : le lien `/doublage/:id`
 * reste valable après l'expiration du job dans Redis et de son URL signée.
 *
 * L'identifiant d'un partage est celui du job de génération. Le fichier est
 * désigné par sa référence de stockage et servi par une route de l'API, qui
 * revérifie le retrait à chaque lecture.
 */

import type { DoublageJob } from "@/lib/doublage";
import { refDepuisUrlMedia } from "@/lib/catalogueAdmin";
import type { DoublageSauvegarde } from "@/lib/doublageSauvegarde";
import { resolveDoublageShareUrl } from "@/lib/doublageShareClient";
import { getDoublagePartageStore } from "@/lib/stores/doublagePartageStore";

export interface DoublagePartage {
  id: string;
  extraitId: string;
  extraitTitre: string | null;
  fichierRef: string;
  shareUrl: string;
  utilisateurId: string | null;
  statutModeration: string;
}

export type NouveauPartage = Omit<DoublagePartage, "statutModeration">;

export interface DoublagePartageStore {
  get(id: string): Promise<DoublagePartage | null>;
  /** Crée le partage, ou renvoie l'existant sans le modifier. */
  enregistrer(partage: NouveauPartage): Promise<DoublagePartage>;
  /** Le partage ou une sauvegarde de ce job a été retiré. */
  estRetire(jobId: string): Promise<boolean>;
  /** L'extrait existe et il est publié (`VALIDE`). */
  extraitVisible(extraitId: string): Promise<boolean>;
  /** Le fichier appartient à un partage ou à une sauvegarde. */
  fichierConserve(ref: string): Promise<boolean>;
  vignetteExtrait(extraitId: string): Promise<string | null>;
}

/** Ce que la page publique reçoit d'un partage lisible. */
export interface PartagePublic {
  id: string;
  extraitId: string;
  extraitTitre: string | null;
  extraitThumbnail: string | null;
  /** `/api/doublages/partages/<id>/fichier` */
  fichierUrl: string;
  shareUrl: string;
}

/** Contenu retiré par la modération : ne peut plus être partagé (409). */
export class PartageRetireError extends Error {
  constructor(id: string) {
    super(`Le doublage ${id} a été retiré et ne peut plus être partagé.`);
    this.name = "PartageRetireError";
  }
}

/** La sauvegarde ne désigne aucun fichier du stockage (404). */
export class PartageSansFichierError extends Error {
  constructor(id: string) {
    super(`Aucun fichier à partager pour le doublage ${id}.`);
    this.name = "PartageSansFichierError";
  }
}

export function urlFichierPartage(id: string): string {
  return `/api/doublages/partages/${encodeURIComponent(id)}/fichier`;
}

/** Partage lisible par tous (lui et son extrait publiés), avec la ligne interne. */
export async function lirePartageActif(
  id: string,
  store: DoublagePartageStore = getDoublagePartageStore()
): Promise<DoublagePartage | null> {
  const trimmed = id?.trim();
  if (!trimmed) return null;
  const partage = await store.get(trimmed);
  if (!partage || (await store.estRetire(partage.id))) return null;
  return (await store.extraitVisible(partage.extraitId)) ? partage : null;
}

/** `null` si le partage est absent ou retiré, ou son extrait non publié. */
export async function trouverPartagePublic(
  id: string,
  store: DoublagePartageStore = getDoublagePartageStore()
): Promise<PartagePublic | null> {
  const partage = await lirePartageActif(id, store);
  if (!partage) return null;
  return {
    id: partage.id,
    extraitId: partage.extraitId,
    extraitTitre: partage.extraitTitre,
    extraitThumbnail: await store.vignetteExtrait(partage.extraitId),
    fichierUrl: urlFichierPartage(partage.id),
    shareUrl: partage.shareUrl,
  };
}

/** Enregistre le partage d'un job `pret` déjà publié. */
export async function partagerDepuisJob(
  store: DoublagePartageStore,
  job: DoublageJob,
  utilisateurId: string | null
): Promise<DoublagePartage> {
  if ((await store.estRetire(job.id)) || !(await store.extraitVisible(job.input.extraitId))) {
    throw new PartageRetireError(job.id);
  }
  if (!job.outputRef || !job.shareUrl) throw new PartageSansFichierError(job.id);
  return store.enregistrer({
    id: job.id,
    extraitId: job.input.extraitId,
    extraitTitre: job.input.extraitTitre ?? null,
    fichierRef: job.outputRef,
    shareUrl: job.shareUrl,
    utilisateurId,
  });
}

/** Partage une sauvegarde (le contrôle du propriétaire est fait par l'appelant). Idempotent. */
export async function partagerDepuisSauvegarde(
  store: DoublagePartageStore,
  sauvegarde: DoublageSauvegarde,
  options: { baseUrl?: string | null; extraitTitre?: string | null }
): Promise<DoublagePartage> {
  if (
    (await store.estRetire(sauvegarde.jobId)) ||
    !(await store.extraitVisible(sauvegarde.extraitId))
  ) {
    throw new PartageRetireError(sauvegarde.jobId);
  }
  const fichierRef = refDepuisUrlMedia(sauvegarde.fichierUrl);
  if (!fichierRef) throw new PartageSansFichierError(sauvegarde.jobId);
  return store.enregistrer({
    id: sauvegarde.jobId,
    extraitId: sauvegarde.extraitId,
    extraitTitre: options.extraitTitre ?? null,
    fichierRef,
    shareUrl: resolveDoublageShareUrl(options.baseUrl, sauvegarde.jobId),
    utilisateurId: sauvegarde.utilisateurId,
  });
}

/**
 * Origine publique du site pour l'URL de partage : `NEXT_PUBLIC_SITE_URL`
 * (déploiement derrière un proxy), sinon l'origine de la requête.
 */
export function origineSite(request: { nextUrl: { origin: string } }): string | null {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  return request.nextUrl?.origin || null;
}
