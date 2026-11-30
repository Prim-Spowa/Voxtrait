/**
 * Données de la page Mon espace — ST 13.3 (US 13.5 → 13.7).
 *
 * Module pur : les accès base passent par `MonEspaceStore` (adaptateur Prisma
 * dans `src/lib/stores/monEspaceStore.ts`). Toutes les lectures sont filtrées
 * par l'utilisateur de la session : le motif de refus d'un import n'est donc
 * servi qu'à son importeur (H3).
 */

import { aAuMoinsLeRole, type RoleUtilisateur } from "@/lib/authz";
import type { StatutExtrait } from "@/lib/catalogueAdminClient";

/** Nombre d'éléments affichés dans les aperçus doublages / favoris. */
export const APERCU_LIMITE = 3;

export interface ProfilMonEspace {
  prenom: string;
  nom: string;
  email: string;
  role: RoleUtilisateur;
  dateInscription: string;
}

export interface ImportMonEspace {
  id: string;
  titre: string;
  statut: StatutExtrait;
  motifRefus: string | null;
  dateImport: string;
}

export interface DoublageMonEspace {
  id: string;
  extraitId: string;
  /** `null` si l'extrait a été supprimé définitivement. */
  extraitTitre: string | null;
  /** Lien vers l'extrait seulement s'il est publié. */
  extraitPublic: boolean;
  dateCreation: string;
}

export interface FavoriMonEspace {
  extraitId: string;
  titre: string | null;
  extraitPublic: boolean;
  dateAjout: string;
}

export interface AdministrationMonEspace {
  importsEnAttente: number;
  peutGererExtraits: boolean;
}

export interface DonneesMonEspace {
  profil: ProfilMonEspace;
  imports: ImportMonEspace[];
  derniersDoublages: DoublageMonEspace[];
  derniersFavoris: FavoriMonEspace[];
  /** `null` pour un membre (aucun bloc Administration affiché). */
  administration: AdministrationMonEspace | null;
}

export interface CompteMonEspace {
  prenom: string;
  nom: string;
  email: string;
  role: RoleUtilisateur;
  statut: "ACTIF" | "SUSPENDU";
  dateCreation: Date;
}

export interface MonEspaceStore {
  compte(utilisateurId: string): Promise<CompteMonEspace | null>;
  /** Imports du compte, plus récents d'abord. */
  imports(utilisateurId: string): Promise<
    { id: string; titre: string; statut: StatutExtrait; motifRefus: string | null; createdAt: Date }[]
  >;
  derniersDoublages(utilisateurId: string, limite: number): Promise<
    { id: string; extraitId: string; dateCreation: Date }[]
  >;
  derniersFavoris(utilisateurId: string, limite: number): Promise<
    { extraitId: string; dateAjout: Date }[]
  >;
  /** Titre et statut des extraits demandés (absents s'ils n'existent plus). */
  extraits(ids: string[]): Promise<{ id: string; titre: string; statut: StatutExtrait }[]>;
  compterImportsEnAttente(): Promise<number>;
}

/**
 * Charge le tableau de bord ; `null` si le compte n'existe plus ou est
 * suspendu (la page renvoie alors vers la connexion).
 */
export async function chargerMonEspace(
  store: MonEspaceStore,
  utilisateurId: string
): Promise<DonneesMonEspace | null> {
  const compte = await store.compte(utilisateurId);
  if (!compte || compte.statut === "SUSPENDU") return null;

  const moderateur = aAuMoinsLeRole(compte.role, "MODERATEUR");

  const [imports, doublages, favoris, importsEnAttente] = await Promise.all([
    store.imports(utilisateurId),
    store.derniersDoublages(utilisateurId, APERCU_LIMITE),
    store.derniersFavoris(utilisateurId, APERCU_LIMITE),
    moderateur ? store.compterImportsEnAttente() : Promise.resolve(0),
  ]);

  const ids = [...new Set([...doublages.map((d) => d.extraitId), ...favoris.map((f) => f.extraitId)])];
  const extraits = new Map((ids.length ? await store.extraits(ids) : []).map((e) => [e.id, e]));

  return {
    profil: {
      prenom: compte.prenom,
      nom: compte.nom,
      email: compte.email,
      role: compte.role,
      dateInscription: compte.dateCreation.toISOString(),
    },
    imports: imports.map((i) => ({
      id: i.id,
      titre: i.titre,
      statut: i.statut,
      // Le motif n'a de sens que pour un import refusé.
      motifRefus: i.statut === "REJETE" ? i.motifRefus : null,
      dateImport: i.createdAt.toISOString(),
    })),
    derniersDoublages: doublages.map((d) => {
      const e = extraits.get(d.extraitId);
      return {
        id: d.id,
        extraitId: d.extraitId,
        extraitTitre: e?.titre ?? null,
        extraitPublic: e?.statut === "VALIDE",
        dateCreation: d.dateCreation.toISOString(),
      };
    }),
    derniersFavoris: favoris.map((f) => {
      const e = extraits.get(f.extraitId);
      return {
        extraitId: f.extraitId,
        titre: e?.titre ?? null,
        extraitPublic: e?.statut === "VALIDE",
        dateAjout: f.dateAjout.toISOString(),
      };
    }),
    administration: moderateur
      ? { importsEnAttente, peutGererExtraits: compte.role === "ADMIN" }
      : null,
  };
}
