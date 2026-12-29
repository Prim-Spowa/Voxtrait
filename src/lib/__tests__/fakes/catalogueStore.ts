import type { CatalogueStore, ExtraitCatalogue } from "@/lib/catalogueAdmin";

/** Faux `CatalogueStore` en mémoire pour les tests de l'Epic 13. */
export function creerCatalogueEnMemoire(
  initial: ExtraitCatalogue[] = [],
  doublagesParExtrait: Record<string, string[]> = {}
) {
  const lignes = new Map(initial.map((e) => [e.id, { ...e }]));
  const doublages = new Map(Object.entries(doublagesParExtrait));
  let seq = 0;

  const filtrer = (statut?: string, q?: string) =>
    [...lignes.values()]
      .filter((e) => !statut || e.statut === statut)
      .filter((e) => !q || e.titre.toLowerCase().includes(q.toLowerCase()));

  const store: CatalogueStore = {
    async trouver(id) {
      const e = lignes.get(id);
      return e ? { ...e } : null;
    },
    async listerParStatut(statut) {
      return [...lignes.values()]
        .filter((e) => e.statut === statut)
        .sort((a, b) => a.dateCreation.getTime() - b.dateCreation.getTime());
    },
    async rechercher({ statut, q, limite, decalage }) {
      return filtrer(statut, q)
        .sort((a, b) => b.dateCreation.getTime() - a.dateCreation.getTime() || b.id.localeCompare(a.id))
        .slice(decalage, decalage + limite);
    },
    async compter({ statut, q }) {
      return filtrer(statut, q).length;
    },
    async modifierMetadonnees(id, data) {
      const e = lignes.get(id);
      if (!e) return false;
      Object.assign(e, data);
      return true;
    },
    async changerStatutSi(id, depuis, vers, extra) {
      const e = lignes.get(id);
      if (!e || !depuis.includes(e.statut)) return false;
      e.statut = vers;
      if (extra && "motifRefus" in extra) e.motifRefus = extra.motifRefus ?? null;
      return true;
    },
    async creer(input) {
      const id = `nouveau-${++seq}`;
      lignes.set(id, {
        ...input,
        id,
        dateCreation: new Date(),
        dureeSecondes: null,
        certificationDroitsLe: null,
        motifRefus: null,
        importeur: null,
      });
      return { id };
    },
    async supprimerDefinitivement(id) {
      const fichiersDoublages = doublages.get(id) ?? [];
      doublages.delete(id);
      lignes.delete(id);
      return { fichiersDoublages };
    },
  };

  return { store, lignes, doublages };
}

export function extrait(partiel: Partial<ExtraitCatalogue> & { id: string }): ExtraitCatalogue {
  return {
    titre: `Extrait ${partiel.id}`,
    origine: "FR",
    type: "FILM",
    source: "UPLOAD",
    urlSource: `/api/media/play/imports/output/${partiel.id}.mp4`,
    statut: "EN_ATTENTE",
    dateCreation: new Date("2026-11-01T10:00:00Z"),
    dureeSecondes: 42,
    certificationDroitsLe: new Date("2026-11-01T09:59:00Z"),
    motifRefus: null,
    importeur: { id: "u-membre", prenom: "Léa", nom: "Martin", email: "lea@exemple.fr" },
    ...partiel,
  };
}
