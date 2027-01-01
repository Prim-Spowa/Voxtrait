import type { CSSProperties, ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Icon, type IconName } from "@/components/ui/Icon";

/**
 * Éléments d'écran communs au catalogue (bibliothèque, favoris, historique) —
 * refonte visuelle, lot « catalogue ». Présentation seule : aucun accès réseau,
 * aucun texte propre (les libellés viennent des écrans appelants). Styles dans
 * `styles/ecrans/catalogue.css` (préfixe `cat-`).
 */

/** Nombre de cartes squelettes pendant le premier chargement (§4 B). */
export const NB_SQUELETTES = 8;

/** Rang maximal de cascade : 7 × 40 ms = plafond de 280 ms (M2). */
const RANG_MAX = 7;

/** Rang `--i` d'un enfant de grille en `.cascade`, plafonné. */
export function rangCascade(index: number): CSSProperties {
  return { "--i": Math.min(index, RANG_MAX) } as CSSProperties;
}

/**
 * Chargement : texte actuel annoncé (`role="status"`) + cartes squelettes
 * `aria-hidden` aux dimensions finales (pas de saut à l'arrivée des données).
 */
export function ChargementCatalogue({ texte, liste = false }: { texte: string; liste?: boolean }) {
  return (
    <div className="cat-chargement">
      <p role="status" className="cat-chargement__texte">
        <Icon name="loader" size={16} />
        {texte}
      </p>
      <div className={liste ? "cat-squelettes cat-squelettes--liste" : "cat-squelettes"} aria-hidden="true">
        {Array.from({ length: NB_SQUELETTES }, (_, i) => (
          <div key={i} className="squelette cat-squelette">
            <span className="cat-squelette__image" />
            <span className="cat-squelette__legende" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Bloc d'erreur : `.alerte` (rôle `alert`) ; l'action « Réessayer » est fournie par l'appelant. */
export function AlerteCatalogue({
  children,
  focusSuite = false,
  className,
}: {
  children: ReactNode;
  /** Reçoit le focus quand « Réessayer » disparaît au clic (cf. `useGarderFocus`). */
  focusSuite?: boolean;
  className?: string;
}) {
  return (
    <p
      role="alert"
      className={`alerte alerte--erreur cat-alerte${className ? ` ${className}` : ""}`}
      {...(focusSuite ? { tabIndex: -1, "data-focus-suite": true } : {})}
    >
      <Icon name="alert-triangle" size={16} color="var(--text-danger)" />
      {children}
    </p>
  );
}

/** Variante d'erreur avec son bouton « Réessayer » dans le bloc (favoris, historique). */
export function AlerteAvecReessai({
  children,
  onReessayer,
}: {
  children: ReactNode;
  onReessayer: () => void;
}) {
  return (
    <AlerteCatalogue>
      {children}
      <Button variant="secondary" size="sm" onClick={onReessayer}>
        Réessayer
      </Button>
    </AlerteCatalogue>
  );
}

/** État vide : carte à bordure pointillée, icône, texte et lien actuels. */
export function EtatVideCatalogue({
  titre,
  niveau = 2,
  icone = "folder-open",
  children,
  action,
}: {
  titre: string;
  niveau?: 2 | 3;
  icone?: IconName;
  children: ReactNode;
  action?: ReactNode;
}) {
  const Titre = niveau === 3 ? "h3" : "h2";
  return (
    <div className="etat-vide cat-vide">
      <span className="cat-vide__icone" aria-hidden="true">
        <Icon name={icone} size={28} />
      </span>
      <Titre className="cat-vide__titre">{titre}</Titre>
      <p className="cat-vide__texte">{children}</p>
      {action}
    </div>
  );
}

/** Lien de retour vers la bibliothèque, au rendu d'un bouton secondaire. */
export function LienBibliotheque() {
  return (
    <a href="/bibliotheque" className="btn btn--secondaire btn--md">
      Parcourir la bibliothèque
    </a>
  );
}

/** Pagination centrée ; les boutons des bornes sont désactivés. */
export function PaginationCatalogue({
  label,
  page,
  pageAffichee,
  totalPages,
  onPage,
}: {
  label: string;
  /** Page demandée (pilote les bornes). */
  page: number;
  /** Page de la dernière réponse reçue, affichée dans « Page n / N ». */
  pageAffichee?: number;
  totalPages: number;
  onPage: (page: number) => void;
}) {
  return (
    <nav aria-label={label} className="cat-pagination">
      <Button
        variant="secondary"
        size="sm"
        icon="chevron-left"
        disabled={page <= 1}
        onClick={() => onPage(Math.max(1, page - 1))}
      >
        Précédent
      </Button>
      <span aria-live="polite" className="cat-pagination__page">
        Page {pageAffichee ?? page} / {totalPages}
      </span>
      <Button
        variant="secondary"
        size="sm"
        iconEnd="chevron-right"
        disabled={page >= totalPages}
        onClick={() => onPage(Math.min(totalPages, page + 1))}
      >
        Suivant
      </Button>
    </nav>
  );
}
