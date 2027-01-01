"use client";

import { useId, type ChangeEvent, type CSSProperties } from "react";
import { Icon } from "./Icon";

/** Port TypeScript de `components/core/Select.jsx` (design system Doublure). */

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  value: string;
  onChange: (event: ChangeEvent<HTMLSelectElement>) => void;
  options: SelectOption[];
  label: string;
  id?: string;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
}

export function Select({
  value,
  onChange,
  options,
  label,
  id,
  disabled = false,
  className,
  style,
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;

  return (
    <div className={className ? `champ ${className}` : "champ"} style={style}>
      <label htmlFor={selectId} className="champ-etiquette">
        {label}
      </label>
      <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
        <select
          id={selectId}
          value={value}
          onChange={onChange}
          disabled={disabled}
          className="champ-boite"
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <Icon
          name="chevron-down"
          size={16}
          color="var(--text-secondary)"
          style={{ position: "absolute", right: "var(--space-3)", pointerEvents: "none" }}
        />
      </div>
    </div>
  );
}
