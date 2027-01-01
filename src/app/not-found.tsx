import type { Metadata } from "next";
import { Footer } from "@/components/nav/Footer";
import { TopBar } from "@/components/nav/TopBar";

export const metadata: Metadata = { title: "Page introuvable — Doublure" };

/** 404 : adresse inconnue, ou contenu retiré (`notFound()`). */
export default function PageIntrouvable() {
  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <TopBar />
      <main className="page-message entree" style={{ flex: 1 }}>
        <div className="carte carte--relief">
          <span className="surtitre page-signe" aria-hidden="true">
            404
          </span>
          <h1>Page introuvable</h1>
          <p>Cette page n&apos;existe pas, ou son contenu n&apos;est plus disponible.</p>
          <a className="btn btn--primaire btn--lg" href="/bibliotheque">
            Revenir à la bibliothèque
          </a>
        </div>
      </main>
      <Footer />
    </div>
  );
}
