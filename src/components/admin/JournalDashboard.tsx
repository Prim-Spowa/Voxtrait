"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlerteListe,
  Chargement,
  erreurHttp,
  Pagination,
  type ErreurAffichee,
} from "@/components/admin/AdminEtats";
import { Card } from "@/components/ui/Card";
import { useGarderFocus } from "@/components/ui/useGarderFocus";
import { LIBELLES_ROLE } from "@/lib/adminRole";
import {
  JOURNAL_ADMIN_PATH,
  LIBELLES_ACTION_JOURNAL,
  MODERATION_JOURNAL_API_PATH,
  type EntreeJournalView,
  type JournalModerationResponse,
} from "@/lib/moderationClient";

const LIBELLES_CIBLE = { EXTRAIT: "Extrait", DOUBLAGE: "Doublage", COMPTE: "Compte" } as const;

/**
 * Deux commentaires écrits par le serveur portent des codes : les rôles d'un
 * changement de rôle et l'identifiant d'un extrait supprimé. Le commentaire
 * saisi par une personne n'est jamais retouché.
 */
function commentaireLisible(entree: EntreeJournalView): string | null {
  const texte = entree.commentaire;
  if (!texte) return null;
  if (entree.action === "CHANGEMENT_ROLE") {
    return texte.replace(
      /\b(UTILISATEUR|MODERATEUR|ADMIN)\b/g,
      (role) => LIBELLES_ROLE[role as keyof typeof LIBELLES_ROLE]
    );
  }
  if (entree.action === "SUPPRESSION_DEFINITIVE") {
    return texte.replace(/ \([a-z0-9-]{20,}\)/i, "");
  }
  return texte;
}

/**
 * Journal des décisions, en lecture seule. La page serveur a vérifié le rôle ;
 * `GET /api/admin/moderation/journal` le revérifie. `fetchImpl` : tests.
 */
export default function JournalDashboard({ fetchImpl }: { fetchImpl?: typeof fetch }) {
  const doFetch = useMemo(() => fetchImpl ?? ((...args: Parameters<typeof fetch>) => fetch(...args)), [fetchImpl]);
  const [page, setPage] = useState(1);
  const [journal, setJournal] = useState<JournalModerationResponse | null>(null);
  const [erreur, setErreur] = useState<ErreurAffichee | null>(null);
  const [chargement, setChargement] = useState(true);
  const dernierAppel = useRef(0);
  const zone = useGarderFocus<HTMLElement>();

  const charger = useCallback(async () => {
    const appel = ++dernierAppel.current;
    const perime = () => appel !== dernierAppel.current;
    const secours = "Impossible de charger le journal. Vérifiez votre connexion puis réessayez.";
    setChargement(true);
    setErreur(null);
    try {
      const res = await doFetch(`${MODERATION_JOURNAL_API_PATH}?page=${page}`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (!res.ok) {
        if (!perime()) setErreur(erreurHttp(res.status, secours));
        return;
      }
      const recu = (await res.json()) as JournalModerationResponse;
      if (!perime()) setJournal(recu);
    } catch {
      if (!perime()) setErreur({ message: secours, suite: "reessayer" });
    } finally {
      if (!perime()) setChargement(false);
    }
  }, [doFetch, page]);

  useEffect(() => {
    void charger();
  }, [charger]);

  return (
    <section ref={zone} aria-label="Décisions" className="frm-admin">
      {chargement ? (
        <Chargement texte="Chargement du journal…" />
      ) : erreur ? (
        <AlerteListe erreur={erreur} retour={JOURNAL_ADMIN_PATH} onReessayer={() => void charger()} />
      ) : journal && journal.items.length === 0 ? (
        <p className="etat-vide frm-admin-vide">Aucune décision enregistrée pour le moment.</p>
      ) : (
        <ul className="frm-admin-liste">
          {journal?.items.map((e) => {
            const commentaire = commentaireLisible(e);
            return (
              <Card key={e.id} as="li" variant="flat">
                <div className="frm-admin-bloc">
                  <h2 className="frm-admin-titre">
                    {LIBELLES_ACTION_JOURNAL[e.action] ?? "Autre décision"}
                  </h2>
                  <p className="frm-admin-meta">
                    <time dateTime={e.dateCreation}>
                      {new Date(e.dateCreation).toLocaleString("fr-FR")}
                    </time>{" "}
                    · par {e.acteur}
                  </p>
                  {e.cible ? (
                    <p className="frm-admin-texte">
                      <strong>{LIBELLES_CIBLE[e.cible.type]} :</strong> {e.cible.libelle}
                    </p>
                  ) : null}
                  {commentaire ? (
                    <p className="frm-admin-texte frm-admin-texte--motif">
                      <strong>Motif ou note :</strong> {commentaire}
                    </p>
                  ) : null}
                </div>
              </Card>
            );
          })}
        </ul>
      )}
      {journal && journal.pagination.total > 0 ? (
        <Pagination
          libelle="Pagination du journal"
          page={journal.pagination.page}
          totalPages={journal.pagination.totalPages}
          total={journal.pagination.total}
          unite="décision"
          onPage={setPage}
        />
      ) : null}
    </section>
  );
}
