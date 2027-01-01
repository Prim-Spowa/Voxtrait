/**
 * Catalogue administré — logique métier de l'Epic 13 (ST 13.2, 13.4, 13.6).
 *
 * Module pur : les accès base passent par `CatalogueStore` (adaptateur Prisma
 * dans `src/lib/stores/catalogueStore.ts`, faux en mémoire dans les tests) et
 * le journal par `DecisionModerationStore` (ST 7.2). Les Route Handlers
 * `/api/admin/*` ne font que l'authentification et la traduction HTTP.
 */

import type { CreerDecisionInput } from "@/lib/moderation";
import { analyserUrlEmbed } from "@/lib/embedUrl";
import {
  CATALOGUE_ADMIN_PAGE_SIZE,
  collecterErreursAjoutEmbed,
  collecterErreursMetadonnees,
  validerMotifRefus,
  type AjoutEmbedErrors,
  type CatalogueAdminResponse,
  type ExtraitAdminView,
  type ImportEnAttenteView,
  type StatutExtrait,
} from "@/lib/catalogueAdminClient";
import type { Origine, TypeContenu } from "@/types/extrait";

/* -------------------------------------------------------------------------- */
/*  Store                                                                      */
/* -------------------------------------------------------------------------- */

export interface ExtraitCatalogue {
  id: string;
  titre: string;
  origine: Origine;
  type: TypeContenu;
  source: "EMBED" | "UPLOAD";
  urlSource: string;
  statut: StatutExtrait;
  dateCreation: Date;
  dureeSecondes: number | null;
  certificationDroitsLe: Date | null;
  motifRefus: string | null;
  importeur: { id: string; prenom: string; nom: string; email: string } | null;
}

export interface NouvelExtrait {
  titre: string;
  origine: Origine;
  type: TypeContenu;
  source: "EMBED" | "UPLOAD";
  urlSource: string;
  statut: StatutExtrait;
}

export interface CatalogueStore {
  trouver(id: string): Promise<ExtraitCatalogue | null>;
  /** Extraits d'un statut donné, les plus anciens d'abord. */
  listerParStatut(statut: StatutExtrait): Promise<ExtraitCatalogue[]>;
  /**
   * Tous statuts (ou un seul), titre contenant `q` (insensible à la casse),
   * plus récents d'abord (ordre stable), `limite` lignes après `decalage`.
   */
  rechercher(filtre: {
    statut?: StatutExtrait;
    q?: string;
    limite: number;
    decalage: number;
  }): Promise<ExtraitCatalogue[]>;
  /** Nombre d'extraits correspondant au même filtre (toutes pages). */
  compter(filtre: { statut?: StatutExtrait; q?: string }): Promise<number>;
  /** Met à jour titre, origine et type ; `false` si l'extrait n'existe pas. */
  modifierMetadonnees(
    id: string,
    data: { titre: string; origine: Origine; type: TypeContenu }
  ): Promise<boolean>;
  /**
   * Passe l'extrait à `vers` **seulement** si son statut actuel est dans
   * `depuis` (mise à jour conditionnelle : pas de double traitement
   * concurrent). Renvoie `true` si une ligne a été modifiée.
   */
  changerStatutSi(
    id: string,
    depuis: readonly StatutExtrait[],
    vers: StatutExtrait,
    extra?: { motifRefus?: string | null }
  ): Promise<boolean>;
  creer(input: NouvelExtrait): Promise<{ id: string }>;
  /**
   * ST 13.6 — supprime dans **une transaction** les doublages et favoris de
   * l'extrait puis l'extrait lui-même (le script part en cascade). Renvoie
   * les URL de fichiers des doublages supprimés (nettoyage après commit).
   * Signalements et demandes de retrait ne sont pas touchés (historique).
   */
  supprimerDefinitivement(
    id: string
  ): Promise<{ fichiersDoublages: string[]; fichiersPartages?: string[] }>;
}

export interface Journal {
  create(input: CreerDecisionInput): Promise<unknown>;
}

export interface CatalogueDeps {
  extraits: CatalogueStore;
  journal: Journal;
  /** Exécute `fn` avec des dépendances liées à une même transaction. */
  transaction?<T>(fn: (deps: CatalogueDeps) => Promise<T>): Promise<T>;
}

/* -------------------------------------------------------------------------- */
/*  Erreurs                                                                    */
/* -------------------------------------------------------------------------- */

export class ExtraitIntrouvableError extends Error {
  constructor(id: string) {
    super(`Extrait introuvable : ${id}.`);
    this.name = "ExtraitIntrouvableError";
  }
}

/** L'extrait n'est plus dans l'état attendu (déjà traité par quelqu'un d'autre) → 409. */
export class TransitionInterditeError extends Error {
  readonly statut: StatutExtrait;
  constructor(statut: StatutExtrait, message: string) {
    super(message);
    this.name = "TransitionInterditeError";
    this.statut = statut;
  }
}

export class AjoutEmbedInvalideError extends Error {
  readonly fieldErrors: AjoutEmbedErrors;
  constructor(fieldErrors: AjoutEmbedErrors) {
    super("Certains champs sont invalides.");
    this.name = "AjoutEmbedInvalideError";
    this.fieldErrors = fieldErrors;
  }
}

/** La ressaisie du titre ne correspond pas (US 13.12) → 400. */
export class ConfirmationInvalideError extends Error {
  constructor() {
    super("La confirmation ne correspond pas au titre de l'extrait.");
    this.name = "ConfirmationInvalideError";
  }
}

export class MotifRefusInvalideError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MotifRefusInvalideError";
  }
}

/* -------------------------------------------------------------------------- */
/*  Vues                                                                       */
/* -------------------------------------------------------------------------- */

export function toImportEnAttenteView(e: ExtraitCatalogue): ImportEnAttenteView {
  return {
    id: e.id,
    titre: e.titre,
    origine: e.origine,
    type: e.type,
    source: e.source,
    urlSource: e.urlSource,
    dureeSecondes: e.dureeSecondes,
    dateImport: e.dateCreation.toISOString(),
    certificationDroitsLe: e.certificationDroitsLe?.toISOString() ?? null,
    importeur: e.importeur
      ? { prenom: e.importeur.prenom, nom: e.importeur.nom, email: e.importeur.email }
      : null,
  };
}

export function toExtraitAdminView(e: ExtraitCatalogue): ExtraitAdminView {
  return {
    id: e.id,
    titre: e.titre,
    origine: e.origine,
    type: e.type,
    source: e.source,
    statut: e.statut,
    dateCreation: e.dateCreation.toISOString(),
    importeur: e.importeur ? { prenom: e.importeur.prenom, nom: e.importeur.nom } : null,
  };
}

/* -------------------------------------------------------------------------- */
/*  Transitions conditionnelles                                                */
/* -------------------------------------------------------------------------- */

/**
 * Applique une transition de statut conditionnelle ; en cas d'échec,
 * distingue « introuvable » (404) de « déjà traité / état incompatible » (409).
 */
async function transition(
  store: CatalogueStore,
  id: string,
  depuis: readonly StatutExtrait[],
  vers: StatutExtrait,
  messageConflit: string,
  extra?: { motifRefus?: string | null }
): Promise<ExtraitCatalogue> {
  const avant = await store.trouver(id);
  if (!avant) throw new ExtraitIntrouvableError(id);
  const ok = await store.changerStatutSi(id, depuis, vers, extra);
  if (!ok) {
    const actuel = (await store.trouver(id)) ?? avant;
    throw new TransitionInterditeError(actuel.statut, messageConflit);
  }
  return avant;
}

/** Décision atomique : si le journal échoue, le statut n'est pas modifié. */
function enTransaction<T>(deps: CatalogueDeps, fn: (deps: CatalogueDeps) => Promise<T>): Promise<T> {
  return deps.transaction ? deps.transaction(fn) : fn(deps);
}

/* -------------------------------------------------------------------------- */
/*  ST 13.2 — validation des imports                                           */
/* -------------------------------------------------------------------------- */

export async function listerImportsEnAttente(
  store: CatalogueStore
): Promise<ImportEnAttenteView[]> {
  const items = await store.listerParStatut("EN_ATTENTE");
  return items.map(toImportEnAttenteView);
}

const DEJA_TRAITE = "Cet import a déjà été traité.";

/** US 13.3 — `EN_ATTENTE` → `VALIDE`, journalisé `PUBLICATION_IMPORT`. */
export async function publierImport(
  deps: CatalogueDeps,
  input: { extraitId: string; moderateurId: string }
): Promise<void> {
  await enTransaction(deps, async (tx) => {
    await transition(tx.extraits, input.extraitId, ["EN_ATTENTE"], "VALIDE", DEJA_TRAITE, {
      motifRefus: null,
    });
    await tx.journal.create({
      action: "PUBLICATION_IMPORT",
      moderateurId: input.moderateurId,
      contenuType: "EXTRAIT",
      contenuId: input.extraitId,
    });
  });
}

/** US 13.4 — `EN_ATTENTE` → `REJETE` avec motif obligatoire, journalisé `REFUS_IMPORT`. */
export async function refuserImport(
  deps: CatalogueDeps,
  input: { extraitId: string; moderateurId: string; motif: unknown }
): Promise<void> {
  const erreur = validerMotifRefus(input.motif);
  if (erreur) throw new MotifRefusInvalideError(erreur);
  const motif = (input.motif as string).trim();

  await enTransaction(deps, async (tx) => {
    await transition(tx.extraits, input.extraitId, ["EN_ATTENTE"], "REJETE", DEJA_TRAITE, {
      motifRefus: motif,
    });
    await tx.journal.create({
      action: "REFUS_IMPORT",
      moderateurId: input.moderateurId,
      contenuType: "EXTRAIT",
      contenuId: input.extraitId,
      commentaire: motif,
    });
  });
}

/* -------------------------------------------------------------------------- */
/*  ST 13.4 — catalogue : liste, retrait, restauration                         */
/* -------------------------------------------------------------------------- */

export async function listerExtraitsAdmin(
  store: CatalogueStore,
  filtre: { statut?: StatutExtrait; q?: string; page?: number }
): Promise<CatalogueAdminResponse> {
  const q = filtre.q?.trim() || undefined;
  const pageSize = CATALOGUE_ADMIN_PAGE_SIZE;
  const total = await store.compter({ statut: filtre.statut, q });
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  // Une page hors limite renvoie la dernière page valide (suppression entre deux clics).
  const page = Math.min(Math.max(1, Math.floor(filtre.page ?? 1)), totalPages);
  const items = await store.rechercher({
    statut: filtre.statut,
    q,
    limite: pageSize,
    decalage: (page - 1) * pageSize,
  });
  return { items: items.map(toExtraitAdminView), total, page, pageSize, totalPages };
}

/**
 * C6 — titre, origine et type modifiables par un admin, avec la même
 * validation que l'ajout. L'URL, le statut et l'importeur ne changent pas.
 * @throws {AjoutEmbedInvalideError} champs invalides (→ 400 `fieldErrors`).
 * @throws {ExtraitIntrouvableError} extrait inconnu (→ 404).
 */
export async function modifierExtraitAdmin(
  store: CatalogueStore,
  input: { extraitId: string; titre?: unknown; origine?: unknown; type?: unknown }
): Promise<ExtraitAdminView> {
  const brut = {
    titre: typeof input.titre === "string" ? input.titre : "",
    origine: typeof input.origine === "string" ? input.origine : "",
    type: typeof input.type === "string" ? input.type : "",
  };
  const erreurs = collecterErreursMetadonnees(brut);
  if (Object.keys(erreurs).length > 0) throw new AjoutEmbedInvalideError(erreurs);

  const ok = await store.modifierMetadonnees(input.extraitId, {
    titre: brut.titre.trim(),
    origine: brut.origine as Origine,
    type: brut.type as TypeContenu,
  });
  const apres = ok ? await store.trouver(input.extraitId) : null;
  if (!apres) throw new ExtraitIntrouvableError(input.extraitId);
  return toExtraitAdminView(apres);
}

/** US 13.11 — publié ou en attente → `RETRAIT_ADMIN`, journalisé. */
export async function retirerExtraitAdmin(
  deps: CatalogueDeps,
  input: { extraitId: string; adminId: string }
): Promise<void> {
  await enTransaction(deps, async (tx) => {
    await transition(
      tx.extraits,
      input.extraitId,
      ["VALIDE", "EN_ATTENTE"],
      "RETRAIT_ADMIN",
      "Seul un extrait publié ou en attente peut être retiré."
    );
    await tx.journal.create({
      action: "RETRAIT_ADMIN",
      moderateurId: input.adminId,
      contenuType: "EXTRAIT",
      contenuId: input.extraitId,
    });
  });
}

/** US 13.11 — `RETRAIT_ADMIN` → `VALIDE` uniquement (pas les retraits ayant droit / modération). */
export async function restaurerExtraitAdmin(
  deps: CatalogueDeps,
  input: { extraitId: string; adminId: string }
): Promise<void> {
  await enTransaction(deps, async (tx) => {
    await transition(
      tx.extraits,
      input.extraitId,
      ["RETRAIT_ADMIN"],
      "VALIDE",
      "Seul un extrait retiré par l'admin peut être restauré."
    );
    await tx.journal.create({
      action: "RESTAURATION_ADMIN",
      moderateurId: input.adminId,
      contenuType: "EXTRAIT",
      contenuId: input.extraitId,
    });
  });
}

/**
 * US 13.10 — ajout d'un extrait YouTube / Vimeo par un admin : publié
 * directement (`VALIDE`, source `EMBED`), journalisé `PUBLICATION_ADMIN`.
 * L'URL stockée est l'URL d'intégration **reconstruite** (`analyserUrlEmbed`).
 */
export async function ajouterExtraitEmbed(
  deps: CatalogueDeps,
  input: { titre?: unknown; origine?: unknown; type?: unknown; url?: unknown; adminId: string }
): Promise<{ id: string }> {
  const brut = {
    titre: typeof input.titre === "string" ? input.titre : "",
    origine: typeof input.origine === "string" ? input.origine : "",
    type: typeof input.type === "string" ? input.type : "",
    url: typeof input.url === "string" ? input.url : "",
  };
  const erreurs = collecterErreursAjoutEmbed(brut);
  if (Object.keys(erreurs).length > 0) throw new AjoutEmbedInvalideError(erreurs);
  const embed = analyserUrlEmbed(brut.url)!;

  const cree = await deps.extraits.creer({
    titre: brut.titre.trim(),
    origine: brut.origine as Origine,
    type: brut.type as TypeContenu,
    source: "EMBED",
    urlSource: embed.urlIntegration,
    statut: "VALIDE",
  });
  await deps.journal.create({
    action: "PUBLICATION_ADMIN",
    moderateurId: input.adminId,
    contenuType: "EXTRAIT",
    contenuId: cree.id,
    commentaire: `Lien ${embed.plateforme === "YOUTUBE" ? "YouTube" : "Vimeo"}`,
  });
  return cree;
}

/* -------------------------------------------------------------------------- */
/*  ST 13.6 — suppression définitive                                           */
/* -------------------------------------------------------------------------- */

const PREFIXES_MEDIA = ["/api/media/play/", "/api/media/download/"] as const;

/**
 * Référence de stockage local (`imports/…/x.mp4`) à partir d'une URL servie
 * par `/api/media/play/<ref>` (vidéo d'un import) ou
 * `/api/media/download/<ref>?exp&sig` (fichier de doublage). `null` pour une
 * URL externe (extrait EMBED) ou suspecte — on ne supprime alors rien.
 */
export function refDepuisUrlMedia(url: string | null | undefined): string | null {
  if (!url) return null;
  // Refus des segments « . » / « .. », même encodés : `new URL` les
  // résoudrait silencieusement avant toute vérification.
  if (/(^|\/)(\.|%2e){1,2}(\/|$|\?)/i.test(url)) return null;
  let chemin: string;
  try {
    // Base factice : accepte les URL relatives ; une URL absolue garde son hôte.
    const u = new URL(url, "http://local.invalid");
    if (u.host !== "local.invalid") return null;
    chemin = u.pathname;
  } catch {
    return null;
  }
  const prefixe = PREFIXES_MEDIA.find((p) => chemin.startsWith(p));
  if (!prefixe) return null;
  const ref = chemin.slice(prefixe.length);
  const segments = ref.split("/");
  if (!ref || segments.some((seg) => seg === "" || seg === "." || seg === "..") || ref.includes("\\") || ref.includes("%")) {
    return null;
  }
  return ref;
}

export interface SuppressionDeps extends CatalogueDeps {
  fichiers: { delete(ref: string): Promise<void> };
  /** Journal technique des échecs de nettoyage (défaut : `console.error`). */
  signalerEchec?: (ref: string, err: unknown) => void;
}

export interface ResultatSuppression {
  doublagesSupprimes: number;
  fichiersNonSupprimes: number;
}

/**
 * US 13.12 — suppression définitive par un administrateur.
 *  1. la ressaisie du titre doit correspondre (vérifiée **côté serveur**) ;
 *  2. base : doublages + favoris + extrait (+ script en cascade), en une
 *     transaction ;
 *  3. journal `SUPPRESSION_DEFINITIVE` (titre et identifiant conservés) ;
 *  4. fichiers (vidéo importée, fichiers de doublage) supprimés après le
 *     commit, en best-effort : un échec est signalé et compté, sans annuler
 *     la suppression en base.
 */
export async function supprimerExtraitDefinitivement(
  deps: SuppressionDeps,
  input: { extraitId: string; adminId: string; confirmationTitre: unknown }
): Promise<ResultatSuppression> {
  const extrait = await deps.extraits.trouver(input.extraitId);
  if (!extrait) throw new ExtraitIntrouvableError(input.extraitId);

  const confirmation = typeof input.confirmationTitre === "string" ? input.confirmationTitre.trim() : "";
  if (confirmation !== extrait.titre.trim()) throw new ConfirmationInvalideError();

  const { fichiersDoublages, fichiersPartages = [] } =
    await deps.extraits.supprimerDefinitivement(extrait.id);

  await deps.journal.create({
    action: "SUPPRESSION_DEFINITIVE",
    moderateurId: input.adminId,
    contenuType: "EXTRAIT",
    contenuId: extrait.id,
    commentaire: `« ${extrait.titre} » (${extrait.id}) — ${fichiersDoublages.length} doublage(s) supprimé(s)`,
  });

  const refs = [
    extrait.source === "UPLOAD" ? refDepuisUrlMedia(extrait.urlSource) : null,
    ...fichiersDoublages.map(refDepuisUrlMedia),
    // Même fichier qu'une sauvegarde le cas échéant : dédoublonné plus bas.
    ...fichiersPartages,
  ].filter((r): r is string => r !== null);

  const signaler =
    deps.signalerEchec ??
    ((ref: string, err: unknown) =>
      console.error(`[suppression définitive] fichier non supprimé : ${ref}`, err));

  let fichiersNonSupprimes = 0;
  for (const ref of new Set(refs)) {
    try {
      await deps.fichiers.delete(ref);
    } catch (err) {
      fichiersNonSupprimes += 1;
      signaler(ref, err);
    }
  }

  return { doublagesSupprimes: fichiersDoublages.length, fichiersNonSupprimes };
}
