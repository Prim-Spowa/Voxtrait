import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

/**
 * Contenu des écrans d'erreur (`app/error.tsx`, `app/global-error.tsx`). Ne
 * reçoit volontairement pas l'erreur : aucun détail technique à l'écran.
 */
export function PageIndisponible({ onReessayer }: { onReessayer: () => void }) {
  return (
    <main className="page-message entree">
      <div className="carte carte--relief">
        <span className="surtitre page-signe">
          <Icon name="alert-triangle" size={28} />
        </span>
        <div role="alert">
          <h1>Page indisponible</h1>
          <p>Le service est momentanément indisponible. Réessayez dans un instant.</p>
        </div>
        <Button size="lg" onClick={onReessayer}>
          Réessayer
        </Button>
        <a href="/bibliotheque">Revenir à la bibliothèque</a>
      </div>
    </main>
  );
}
