/**
 * Mise en clair du journal des décisions : qui a agi, sur quoi. Les lectures
 * sont groupées (une requête par nature d'objet, pas une par ligne). Aucune
 * adresse e-mail n'entre ici. Module pur : le lecteur Prisma est dans
 * `lib/stores/journalStore.ts`.
 */

import type { DecisionModerationView, EntreeJournalView } from "@/lib/moderationClient";

export interface LecteurJournal {
  comptes(ids: string[]): Promise<{ id: string; prenom: string; nom: string }[]>;
  extraits(ids: string[]): Promise<{ id: string; titre: string }[]>;
  /** Sauvegardes dont l'id ou le `jobId` est dans la liste. */
  sauvegardes(ids: string[]): Promise<{ id: string; jobId: string; extraitId: string }[]>;
  /** Partages publics, désignés par leur `jobId`. */
  partages(
    ids: string[]
  ): Promise<{ id: string; extraitId: string; extraitTitre: string | null }[]>;
}

function uniques(valeurs: (string | null | undefined)[]): string[] {
  return Array.from(new Set(valeurs.filter((v): v is string => Boolean(v))));
}

/** « prénom nom », ou le repli si les deux sont vides. */
function nomComplet(compte: { prenom: string; nom: string }): string {
  return `${compte.prenom} ${compte.nom}`.trim() || "Compte sans nom";
}

export async function enrichirJournal(
  decisions: DecisionModerationView[],
  lecteur: LecteurJournal
): Promise<EntreeJournalView[]> {
  const contenusDeType = (type: "EXTRAIT" | "DOUBLAGE") =>
    uniques(
      decisions.filter((d) => !d.compteCibleId && d.contenuType === type).map((d) => d.contenuId)
    );
  const compteIds = uniques(decisions.flatMap((d) => [d.moderateurId, d.compteCibleId]));
  const doublageIds = contenusDeType("DOUBLAGE");

  const [comptes, sauvegardes] = await Promise.all([
    compteIds.length ? lecteur.comptes(compteIds) : [],
    doublageIds.length ? lecteur.sauvegardes(doublageIds) : [],
  ]);
  // Un doublage est désigné par son `jobId` (page publique) ou par l'id d'une sauvegarde.
  const sauvegardeDe = (id: string) =>
    sauvegardes.find((s) => s.id === id) ?? sauvegardes.find((s) => s.jobId === id);
  const partageIds = uniques([...doublageIds, ...sauvegardes.map((s) => s.jobId)]);
  const partages = partageIds.length ? await lecteur.partages(partageIds) : [];

  const extraitIds = uniques([
    ...contenusDeType("EXTRAIT"),
    ...sauvegardes.map((s) => s.extraitId),
    ...partages.map((p) => p.extraitId),
  ]);
  const extraits = extraitIds.length ? await lecteur.extraits(extraitIds) : [];

  const nomParCompte = new Map(comptes.map((c) => [c.id, nomComplet(c)]));
  const titreParExtrait = new Map(extraits.map((e) => [e.id, e.titre]));
  const partageParId = new Map(partages.map((p) => [p.id, p]));

  function acteur(d: DecisionModerationView): string {
    if (d.moderateurId) return nomParCompte.get(d.moderateurId) ?? "Compte supprimé";
    return d.action === "CHANGEMENT_ROLE" ? "Ligne de commande" : "Compte supprimé";
  }

  function libelleDoublage(id: string): string {
    const sauvegarde = sauvegardeDe(id);
    const partage = partageParId.get(id) ?? partageParId.get(sauvegarde?.jobId ?? "");
    if (!partage && !sauvegarde) return "Doublage supprimé";
    const extraitId = partage?.extraitId ?? sauvegarde?.extraitId ?? "";
    // Doublage encore là mais extrait disparu : il reste nommé par son extrait.
    return partage?.extraitTitre ?? titreParExtrait.get(extraitId) ?? "Extrait supprimé";
  }

  function cible(d: DecisionModerationView): EntreeJournalView["cible"] {
    if (d.compteCibleId) {
      return { type: "COMPTE", libelle: nomParCompte.get(d.compteCibleId) ?? "Compte supprimé" };
    }
    if (!d.contenuType || !d.contenuId) return null;
    return d.contenuType === "EXTRAIT"
      ? { type: "EXTRAIT", libelle: titreParExtrait.get(d.contenuId) ?? "Extrait supprimé" }
      : { type: "DOUBLAGE", libelle: libelleDoublage(d.contenuId) };
  }

  return decisions.map((d) => ({ ...d, acteur: acteur(d), cible: cible(d) }));
}
