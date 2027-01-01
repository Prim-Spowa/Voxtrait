"use client";

import type { CSSProperties, ReactNode } from "react";
import { Badge } from "./Badge";
import type { Origine } from "@/types/extrait";

/**
 * Port TypeScript de `components/media/ClipCard.jsx` (design system Doublure).
 *
 * Écarts assumés par rapport au composant du design system :
 *
 * - **`work`, `duration`, `lines` non rendus.** Le modèle `Extrait` ne porte ni
 *   œuvre, ni durée, ni nombre de répliques. Réintroduire ces zones suppose
 *   d'étendre le modèle (Prisma + API). Tranché pour ST 11.1 : **hors périmètre
 *   de l'itération d'habillage**, décision réintroduction / abandon définitif
 *   laissée au porteur de projet (cf. `cadrage`/notes de dev ST 11.1). En
 *   attendant, ces zones restent absentes plutôt qu'affichées avec des tirets.
 * - **`onSave` (signet) rendu via le slot `actions` (ST 8.1).** Plutôt que de
 *   coupler `ClipCard` à l'API des favoris, le slot générique `actions`
 *   (positionné comme `onSave` dans la maquette : à droite du titre) laisse
 *   l'appelant y rendre un `FavoriButton` — `ClipCard` reste sans dépendance à
 *   `lib/favoriClient.ts`.
 * - **`href` optionnel.** La page d'un extrait (`/extraits/:id`, ST 10.3)
 *   existe ; `BibliothequeListing` fournit toujours `href`. Sans `href`, la
 *   carte reste une vignette non interactive (ni survol actif, ni appel
 *   « doubler ») — c'est le cas aujourd'hui de `FavorisListing`, que ST 11.2
 *   doit câbler vers `/extraits/:id`.
 */

const ORIGIN_COLOR: Record<Origine, string> = {
  FR: "var(--origin-fr)",
  US: "var(--origin-us)",
  JP: "var(--origin-jp)",
};

export interface ClipCardProps {
  title: string;
  origin: Origine;
  /** Libellé lisible du type de contenu (Film, Série, Dessin animé). */
  kind: string;
  thumb?: string | null;
  source?: "embed" | "import";
  /** Cible du lien vers la page de l'extrait — US 1.2. */
  href?: string;
  /**
   * Action(s) affichée(s) à droite du titre — même emplacement que le signet
   * `onSave` de la maquette (ST 8.1 : `FavoriButton`). `undefined` par défaut :
   * aucune zone d'action n'est réservée tant que rien n'est fourni.
   */
  actions?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

const PLACEHOLDER = "/assets/placeholder-thumb.svg";

export function ClipCard({
  title,
  origin,
  kind,
  thumb,
  source = "embed",
  href,
  actions,
  className,
  style,
}: ClipCardProps) {
  const interactive = Boolean(href);
  // Survol, focus et appel « doubler » : en CSS (`.clip--lien`, `ui.css`).
  const classes = ["clip", interactive && "clip--lien", className].filter(Boolean).join(" ");

  const media = (
    <div className="clip-vignette">
      {/* alt="" volontaire : la vignette est redondante avec le titre affiché
          juste en dessous (image décorative au sens WAI). */}
      <img className="clip-image" src={thumb || PLACEHOLDER} alt="" loading="lazy" />
      <span className="clip-pastilles">
        <Badge tone="neutral" style={{ background: ORIGIN_COLOR[origin], color: "var(--ink-950)" }}>
          {origin}
        </Badge>
        {source === "import" ? (
          <Badge
            tone="neutral"
            style={{
              background: "color-mix(in oklab, var(--ink-950) 78%, transparent)",
              color: "var(--ink-100)",
            }}
          >
            import
          </Badge>
        ) : null}
      </span>
      {interactive ? (
        <span className="clip-appel" aria-hidden="true">
          doubler
        </span>
      ) : null}
    </div>
  );

  const legende = (
    <>
      <h3>{title}</h3>
      <p>{kind}</p>
    </>
  );

  // Les actions sont à côté des liens, jamais dedans : un lien ou un bouton dans
  // un `<a>` est invalide (erreur d'hydratation React).
  const zoneActions = actions ? <div className="clip-actions">{actions}</div> : null;

  if (!href) {
    return (
      <article className={classes} style={style}>
        {media}
        <div className="clip-corps">
          <div className="clip-legende">{legende}</div>
          {zoneActions}
        </div>
      </article>
    );
  }

  return (
    <article className={classes} style={style}>
      {/* Même cible que le titre : hors du parcours clavier et des lecteurs d'écran. */}
      <a href={href} tabIndex={-1} aria-hidden="true" style={{ border: "none" }}>
        {media}
      </a>
      <div className="clip-corps">
        <a href={href} className="carte-lien clip-legende">
          {legende}
        </a>
        {zoneActions}
      </div>
    </article>
  );
}
