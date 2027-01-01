"use client";

import { useId, type ChangeEvent, type CSSProperties } from "react";
import { Icon, type IconName } from "./Icon";

/**
 * Port TypeScript de `components/core/Input.jsx` (design system Doublure).
 *
 * Écart assumé : le `label` est toujours rendu (jamais remplacé par un simple
 * placeholder) et lié au champ via `htmlFor`. Il peut être masqué visuellement
 * avec `hideLabel`, ce qui préserve l'accessibilité au lecteur d'écran là où la
 * maquette ne montre pas d'étiquette (barre de recherche de la TopBar).
 */
export interface InputProps {
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  label: string;
  hideLabel?: boolean;
  placeholder?: string;
  hint?: string;
  error?: string;
  icon?: IconName;
  type?: "text" | "search" | "email" | "url";
  disabled?: boolean;
  mono?: boolean;
  id?: string;
  className?: string;
  style?: CSSProperties;
}

export function Input({
  value,
  onChange,
  label,
  hideLabel = false,
  placeholder,
  hint,
  error,
  icon,
  type = "text",
  disabled = false,
  mono = false,
  id,
  className,
  style,
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const messageId = `${inputId}-message`;

  return (
    <div className={className ? `champ ${className}` : "champ"} style={style}>
      <label htmlFor={inputId} className={hideLabel ? "sr-only" : "champ-etiquette"}>
        {label}
      </label>
      <div
        className={[
          "champ-boite",
          error && "champ-boite--erreur",
          disabled && "champ-boite--inactif",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {icon ? <Icon name={icon} size={16} color="var(--text-muted)" /> : null}
        <input
          id={inputId}
          type={type}
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          onChange={onChange}
          aria-invalid={error ? true : undefined}
          aria-describedby={hint || error ? messageId : undefined}
          className={mono ? "champ-saisie mono" : "champ-saisie"}
        />
      </div>
      {hint || error ? (
        <span
          id={messageId}
          className={error ? "champ-message champ-message--erreur" : "champ-message"}
        >
          {error ? <Icon name="alert-triangle" size={14} /> : null}
          {error || hint}
        </span>
      ) : null}
    </div>
  );
}
