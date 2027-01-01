"use client";

import type { CSSProperties, ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

/** Port TypeScript de `components/core/Badge.jsx` (design system Doublure). */

const TONES = {
  neutral: { bg: "var(--surface-sunken)", fg: "var(--text-secondary)" },
  primary: { bg: "var(--accent-primary)", fg: "var(--text-on-accent)" },
  info: { bg: "var(--state-info)", fg: "var(--text-on-accent)" },
  success: { bg: "var(--state-success)", fg: "var(--text-on-accent)" },
  warning: { bg: "var(--state-warning)", fg: "var(--text-on-accent)" },
  danger: { bg: "var(--state-danger)", fg: "var(--white)" },
  rec: { bg: "var(--state-rec)", fg: "var(--white)" },
} as const;

export type BadgeTone = keyof typeof TONES;

export interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  icon?: IconName;
  className?: string;
  style?: CSSProperties;
}

export function Badge({ children, tone = "neutral", icon, className, style }: BadgeProps) {
  const t = TONES[tone];
  return (
    <span
      className={className ? `badge ${className}` : "badge"}
      style={{
        background: t.bg,
        color: t.fg,
        ...style,
      }}
    >
      {icon ? <Icon name={icon} size={11} strokeWidth={2.5} /> : null}
      {children}
    </span>
  );
}
