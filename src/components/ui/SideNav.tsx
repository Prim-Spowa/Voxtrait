"use client";

import type { CSSProperties, ReactNode } from "react";
import { Tag } from "./Tag";

/**
 * Port TypeScript de `components/nav/SideNav.jsx` (design system Doublure).
 *
 * Colonne de filtres à gauche du catalogue (232 px, `--sidebar-w`, filet
 * 1 px). Chaque groupe est un titre mono + une nuée de `Tag` à bascule.
 *
 * Écarts assumés vs la maquette :
 * - `header` : emplacement optionnel au-dessus des groupes, pour un champ de
 *   recherche (la maquette n'en prévoit pas ; `BibliothequeListing` en a
 *   besoin — un seul champ de recherche par écran).
 * - `groupMode="single"` : dans ce mode, sélectionner un tag d'un groupe
 *   remplace la sélection de ce groupe (radio), au lieu de l'ajouter. Utilisé
 *   par `BibliothequeListing` : l'API `GET /api/extraits` n'accepte qu'une
 *   origine et qu'un type à la fois — des tags multi-sélection promettraient
 *   un filtrage que le serveur ne sait pas exécuter.
 * - `<nav>` étiqueté (`aria-label`) et `<ul>`/`<li>` pour la sémantique de
 *   liste de filtres.
 */

export interface SideNavItem {
  label: string;
  count?: number;
}

export interface SideNavGroup {
  label: string;
  items: SideNavItem[];
}

export interface SideNavProps {
  groups?: SideNavGroup[];
  /** Libellés actuellement actifs. */
  selected?: string[];
  onToggle?: (label: string, group: SideNavGroup) => void;
  /** Contenu rendu au-dessus des groupes (typiquement un champ de recherche). */
  header?: ReactNode;
  /** Étiquette accessible de la colonne. */
  "aria-label"?: string;
  className?: string;
  style?: CSSProperties;
}

export function SideNav({
  groups = [],
  selected = [],
  onToggle,
  header,
  className,
  style,
  ...rest
}: SideNavProps) {
  return (
    <nav
      aria-label={rest["aria-label"] ?? "Filtres du catalogue"}
      className={className ? `filtres ${className}` : "filtres"}
      style={style}
    >
      {/* La colonne garde son fond sur toute la hauteur ; son contenu colle. */}
      <div className="filtres-colle">
        {header}
        <div className="filtres-groupes">
          {groups.map((group) => (
            <div key={group.label} className="filtres-groupe">
              <h5 className="filtres-titre">{group.label}</h5>
              <ul role="list" className="filtres-liste">
                {group.items.map((item) => (
                  <li key={item.label}>
                    <Tag
                      count={item.count}
                      selected={selected.includes(item.label)}
                      onClick={() => onToggle?.(item.label, group)}
                    >
                      {item.label}
                    </Tag>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </nav>
  );
}
