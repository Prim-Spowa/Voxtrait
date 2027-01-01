"use client";

import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from "react";
import { IconButton } from "./IconButton";

const FOCUSABLES =
  "a[href], button, input, select, textarea, audio[controls], video[controls], [tabindex]";

/** Tab et Maj+Tab restent dans le panneau (WAI-ARIA, dialogue modal). */
function boucler(event: KeyboardEvent, panneau: HTMLElement) {
  const elements = Array.from(panneau.querySelectorAll<HTMLElement>(FOCUSABLES)).filter(
    (el) => el.tabIndex >= 0 && !el.matches(":disabled, [type=hidden]") && !el.closest("[hidden]")
  );
  const premier = elements[0];
  const dernier = elements[elements.length - 1];
  const actif = document.activeElement;
  if (!premier) {
    event.preventDefault();
    panneau.focus();
    return;
  }
  const dehors = actif === panneau || !panneau.contains(actif);
  if (event.shiftKey ? dehors || actif === premier : actif === dernier || !panneau.contains(actif)) {
    event.preventDefault();
    (event.shiftKey ? dernier : premier).focus();
  }
}

/**
 * Port TypeScript de `components/core/Dialog.jsx` (design system Doublure).
 *
 * Écarts assumés vs la maquette :
 * - `position: fixed` (et non `absolute`) : l'app n'a pas de conteneur de
 *   positionnement dédié ; la maquette vit dans un cadre de démo.
 * - Ajout du motif ARIA complet : `aria-labelledby` sur le titre, fermeture
 *   par Échap, Tab en boucle, focus porté sur le dialogue à l'ouverture et restitué à
 *   l'élément précédent à la fermeture.
 *
 * Le composant est non monté quand `open` est faux (il ne rend rien).
 */

export interface DialogProps {
  open?: boolean;
  title?: ReactNode;
  children?: ReactNode;
  /** Boutons d'action, alignés à droite sur fond encastré. */
  footer?: ReactNode;
  onClose?: () => void;
  width?: number;
  style?: CSSProperties;
}

export function Dialog({
  open = true,
  title,
  children,
  footer,
  onClose,
  width = 480,
  style,
}: DialogProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  // Epic 13 — `onClose` lu via une ref : un `onClose` en ligne (nouvelle
  // fonction à chaque rendu) relançait l'effet, donc `panelRef.focus()`, à
  // chaque frappe dans un champ du dialogue (saisie interrompue après le
  // premier caractère). L'effet ne dépend plus que de `open`.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Tab" && panelRef.current) boucler(event, panelRef.current);
      if (event.key === "Escape" && onCloseRef.current) {
        event.stopPropagation();
        onCloseRef.current();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
      className="dialogue-voile"
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className="dialogue"
        style={{ maxWidth: width, ...style }}
      >
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "var(--space-4)",
            padding: "var(--space-4) var(--space-5)",
            borderBottom: "var(--border-hairline)",
          }}
        >
          <h3 id={titleId} style={{ fontSize: "var(--text-title)" }}>
            {title}
          </h3>
          {onClose ? (
            <IconButton icon="x" label="Fermer" size="sm" variant="ghost" onClick={onClose} />
          ) : null}
        </header>
        <div
          style={{
            padding: "var(--space-5)",
            fontSize: "var(--text-body)",
            color: "var(--text-secondary)",
            display: "flex",
            flexDirection: "column",
            gap: "var(--space-4)",
          }}
        >
          {children}
        </div>
        {footer ? (
          <footer
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: "var(--space-2)",
              padding: "var(--space-4) var(--space-5)",
              borderTop: "var(--border-hairline)",
              background: "var(--surface-sunken)",
              borderRadius: "0 0 var(--radius-lg) var(--radius-lg)",
            }}
          >
            {footer}
          </footer>
        ) : null}
      </div>
    </div>
  );
}
