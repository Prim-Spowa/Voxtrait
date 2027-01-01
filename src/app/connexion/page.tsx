import { Footer } from "@/components/nav/Footer";
import { TopBar } from "@/components/nav/TopBar";
import { LoginPageClient } from "./LoginPageClient";

/**
 * Page `/connexion` — ST 4.2 « Connexion / déconnexion » (US 4.2 : me
 * connecter). Pendant de `/inscription` (ST 4.1).
 *
 * `dynamic = "force-dynamic"` : écran d'authentification, jamais mis en cache
 * statique (cohérent avec `/inscription`).
 */
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Se connecter — Doublure",
  description:
    "Connectez-vous pour retrouver vos doublages sauvegardés. Aucun compte n'est nécessaire pour doubler, télécharger ou partager.",
  robots: { index: false, follow: true },
};

export default async function ConnexionPage({
  searchParams: searchParamsPromise,
}: {
  searchParams?: Promise<{ next?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  return (
    <div className="frm-page">
      <TopBar />
      <main className="frm-auth">
        <div className="frm-auth__decor" aria-hidden="true" />
        <LoginPageClient next={searchParams?.next} />
      </main>
      <Footer />
    </div>
  );
}
