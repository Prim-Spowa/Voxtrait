"use client";

import { Button } from "@/components/ui/Button";

/** États partagés par les listes de l'administration (journal, comptes). */

export interface ErreurAffichee {
  message: string;
  /** `connexion` : session perdue ; `refus` : rôle insuffisant ; sinon on peut réessayer. */
  suite: "connexion" | "refus" | "reessayer";
}

export function erreurHttp(status: number, secours: string): ErreurAffichee {
  if (status === 401) {
    return { message: "Votre session a expiré. Reconnectez-vous pour continuer.", suite: "connexion" };
  }
  if (status === 403) {
    return {
      message: "Accès refusé : votre compte n'a plus les droits nécessaires. Contactez un administrateur.",
      suite: "refus",
    };
  }
  return { message: secours, suite: "reessayer" };
}

export function AlerteListe({
  erreur,
  retour,
  onReessayer,
}: {
  erreur: ErreurAffichee;
  /** Page où revenir après la connexion. */
  retour: string;
  onReessayer: () => void;
}) {
  return (
    <div className="adm-erreur">
      <p role="alert" tabIndex={-1} data-focus-suite className="alerte alerte--erreur frm-alerte">
        {erreur.message}
      </p>
      {erreur.suite === "connexion" ? (
        <a href={`/connexion?next=${encodeURIComponent(retour)}`} className="frm-lien-action">
          Me reconnecter
        </a>
      ) : null}
      {erreur.suite === "reessayer" ? (
        <Button variant="secondary" size="sm" onClick={onReessayer}>
          Réessayer
        </Button>
      ) : null}
    </div>
  );
}

export function Chargement({ texte }: { texte: string }) {
  return (
    <div aria-busy="true" className="frm-admin-bloc">
      <div className="frm-admin-squelettes" aria-hidden="true">
        <div className="squelette frm-admin-squelette" />
        <div className="squelette frm-admin-squelette" />
        <div className="squelette frm-admin-squelette" />
      </div>
      <p className="frm-admin-meta">{texte}</p>
    </div>
  );
}

export function Pagination({
  libelle,
  page,
  totalPages,
  total,
  unite,
  onPage,
}: {
  libelle: string;
  page: number;
  totalPages: number;
  total: number;
  /** Nom au singulier de ce qui est compté. */
  unite: string;
  onPage: (page: number) => void;
}) {
  return (
    <nav aria-label={libelle} className="frm-admin-pagination">
      <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Précédent
      </Button>
      <span className="frm-admin-meta">
        Page {page} / {Math.max(totalPages, 1)} · {total} {unite}
        {total > 1 ? "s" : ""}
      </span>
      <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
        Suivant
      </Button>
    </nav>
  );
}
