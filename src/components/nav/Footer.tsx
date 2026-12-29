/**
 * Port TypeScript de `components/nav/Footer.jsx` (design system Doublure).
 *
 * Les liens juridiques vivent ici et nulle part ailleurs : « pas de bandeau
 * permanent », mention discrète et factuelle (règle « Juridique »).
 *
 * On ne liste que des pages qui existent. Confidentialité, mentions légales et
 * contact seront ajoutés avec leurs pages (plan de finition, P10).
 */

const LINKS = [
  { label: "CGU", href: "/cgu" },
  { label: "Retrait ayant droit", href: "/demande-retrait" },
];

export function Footer() {
  return (
    <footer
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "var(--space-4)",
        padding: "var(--space-6) var(--gutter-page)",
        borderTop: "var(--border-hairline)",
        background: "var(--surface-card)",
        fontSize: "var(--text-caption)",
        color: "var(--text-muted)",
      }}
    >
      <span
        style={{
          fontFamily: "var(--font-display)",
          textTransform: "uppercase",
          letterSpacing: "var(--tracking-display)",
          color: "var(--text-primary)",
        }}
      >
        Doublure
      </span>
      <nav aria-label="Liens légaux" style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-4)" }}>
        {LINKS.map((l) => (
          <a key={l.href} href={l.href} style={{ color: "var(--text-muted)", borderBottom: "none" }}>
            {l.label}
          </a>
        ))}
      </nav>
      <span
        style={{
          marginLeft: "auto",
          fontFamily: "var(--font-mono)",
          fontSize: "var(--text-micro)",
        }}
      >
        Projet de fans, sans but commercial.
      </span>
    </footer>
  );
}
