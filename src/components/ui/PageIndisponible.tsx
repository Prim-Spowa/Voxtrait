import { Button } from "@/components/ui/Button";

/**
 * Contenu des écrans d'erreur (`app/error.tsx`, `app/global-error.tsx`). Ne
 * reçoit volontairement pas l'erreur : aucun détail technique à l'écran.
 */
export function PageIndisponible({ onReessayer }: { onReessayer: () => void }) {
  return (
    <main
      style={{
        width: "100%",
        maxWidth: 640,
        margin: "0 auto",
        padding: "var(--space-10) var(--gutter-page)",
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: "var(--space-4)",
      }}
    >
      <div role="alert">
        <h1 style={{ margin: 0, fontSize: "var(--text-display-md)" }}>Page indisponible</h1>
        <p style={{ color: "var(--text-secondary)" }}>
          Le service est momentanément indisponible. Réessayez dans un instant.
        </p>
      </div>
      <Button onClick={onReessayer}>
        Réessayer
      </Button>
      <a href="/bibliotheque">Revenir à la bibliothèque</a>
    </main>
  );
}
