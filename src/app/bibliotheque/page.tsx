import BibliothequeListing from "@/components/BibliothequeListing";
import { Footer } from "@/components/nav/Footer";
import { TopBar } from "@/components/nav/TopBar";

// ST 1.1 — page `/bibliotheque` : accessible sans compte (cf. US 1.1,
// "visiteur"), pas de garde d'authentification ici.
export const metadata = {
  title: "Bibliothèque — Doublure",
  description:
    "Parcourez la bibliothèque d'extraits vidéo (films, séries, dessins animés) à redoubler.",
};

/**
 * Encart d'appel : « affiche » sombre (`.carte--affiche`, halo M14 posé par le
 * socle), sans bouton. Titre ≤ 5 mots, sous-titre ≤ 2 lignes, vouvoiement
 * (règles de contenu du design system). Texte validé dans le README du design
 * system ; compact à 360 px (styles `cat-hero` dans `ecrans/catalogue.css`).
 */
function Hero() {
  return (
    <section className="carte carte--affiche entree cat-hero">
      <span className="surtitre">prêtez votre voix</span>
      <h1 className="cat-hero__titre">
        Choisissez une scène,
        <br />
        prenez le micro
      </h1>
      <p className="cat-hero__texte">
        Le script défile mot à mot sous la vidéo. Aucun compte n&apos;est nécessaire pour
        doubler, télécharger ou partager.
      </p>
    </section>
  );
}

export default function BibliothequePage() {
  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <TopBar active="library" />

      {/* Pas de `max-width` ici : la colonne de filtres est collée au bord
          gauche, comme la barre supérieure. Le plafond de 1440 px du design
          system est appliqué à la seule colonne de résultats, à l'intérieur du
          listing — sinon le bloc entier se recentre et laisse une bande vide à
          gauche. */}
      <div style={{ flex: 1, display: "flex", width: "100%" }}>
        <BibliothequeListing hero={<Hero />} />
      </div>

      <Footer />
    </div>
  );
}
