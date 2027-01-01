"use client";

import type { CSSProperties } from "react";
import { Icon } from "./Icon";

/**
 * Champ mot de passe — extrait de `RegisterForm` (ST 4.1) pour être partagé
 * avec `LoginForm` (ST 4.2).
 *
 * `Input` (`components/ui/Input.tsx`) ne gère volontairement pas
 * `type="password"` (registre de types restreint). Ce composant dédié évite
 * d'élargir le composant partagé : l'étiquette reste liée au champ
 * (`htmlFor`) et l'erreur est annoncée (`role="alert"`).
 */
export interface PasswordFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  /** `current-password` (connexion) ou `new-password` (inscription). */
  autoComplete?: "current-password" | "new-password";
  style?: CSSProperties;
}

export function PasswordField({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  autoComplete,
  style,
}: PasswordFieldProps) {
  const messageId = `${id}-message`;
  return (
    <div className="champ" style={style}>
      <label htmlFor={id} className="champ-etiquette">
        {label}
      </label>
      <input
        id={id}
        type="password"
        value={value}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={hint || error ? messageId : undefined}
        className={error ? "champ-boite champ-boite--erreur" : "champ-boite"}
      />
      {(hint || error) && (
        <span
          id={messageId}
          role={error ? "alert" : undefined}
          className={error ? "champ-message champ-message--erreur" : "champ-message"}
        >
          {error ? <Icon name="alert-triangle" size={14} /> : null}
          {error || hint}
        </span>
      )}
    </div>
  );
}

export default PasswordField;
