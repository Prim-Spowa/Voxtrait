"use client";

import type { CSSProperties, ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

/** Port TypeScript de `components/core/Button.jsx` (design system Doublure). */

const ICONES = { sm: 14, md: 16, lg: 20 } as const;

const VARIANTES = {
  primary: "btn--primaire",
  secondary: "btn--secondaire",
  ghost: "btn--fantome",
  danger: "btn--danger",
  inverse: "btn--inverse",
} as const;

export type ButtonVariant = keyof typeof VARIANTES;
export type ButtonSize = keyof typeof ICONES;

export interface ButtonProps {
  children?: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  iconEnd?: IconName;
  disabled?: boolean;
  fullWidth?: boolean;
  type?: "button" | "submit" | "reset";
  onClick?: () => void;
  /** Libellé accessible quand le bouton n'a pas de texte visible. */
  "aria-label"?: string;
  /** État d'un bouton à bascule (ex. « Rejouer » / panneau de partage, ST 6.2). */
  "aria-pressed"?: boolean;
  /** État d'un bouton dépliant un panneau (ex. « Signaler », ST 7.1). */
  "aria-expanded"?: boolean;
  /** Classes ajoutées à celles de la variante et de la taille. */
  className?: string;
  style?: CSSProperties;
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  icon,
  iconEnd,
  disabled = false,
  fullWidth = false,
  type = "button",
  onClick,
  className,
  style,
  ...rest
}: ButtonProps) {
  // Survol, appui et désactivé : en CSS (`ui.css`), donc aussi au clavier.
  const classes = ["btn", VARIANTES[variant], `btn--${size}`, fullWidth && "btn--plein", className]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      {...rest}
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={classes}
      style={style}
    >
      {icon ? <Icon name={icon} size={ICONES[size]} /> : null}
      {children}
      {iconEnd ? <Icon name={iconEnd} size={ICONES[size]} /> : null}
    </button>
  );
}
