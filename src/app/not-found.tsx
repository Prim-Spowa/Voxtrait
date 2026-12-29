import type { Metadata } from "next";
import { Footer } from "@/components/nav/Footer";
import { TopBar } from "@/components/nav/TopBar";

export const metadata: Metadata = { title: "Page introuvable — Doublure" };

/** 404 : adresse inconnue, ou contenu retiré (`notFound()`). */
export default function PageIntrouvable() {
  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <TopBar />
      <main
        style={{
          flex: 1,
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
        <h1 style={{ margin: 0, fontSize: "var(--text-display-md)" }}>Page introuvable</h1>
        <p style={{ margin: 0, color: "var(--text-secondary)" }}>
          Cette page n&apos;existe pas, ou son contenu n&apos;est plus disponible.
        </p>
        <a href="/bibliotheque">Revenir à la bibliothèque</a>
      </main>
      <Footer />
    </div>
  );
}
