import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VideoPlayer } from "@/components/VideoPlayer";
import { DoublageShareButtons } from "@/components/DoublageShareButtons";
import { SignalerButton } from "@/components/SignalerButton";
import { Footer } from "@/components/nav/Footer";
import {
  buildUnavailableDoublageMetadata,
  doublageShareMetadataFromPartage,
  toNextMetadata,
} from "@/lib/doublageShare";
import { trouverPartagePublic } from "@/lib/doublagePartage";

/**
 * Page publique de partage d'un doublage — ST 3.2, découpage en tâches
 * point 1 : « Page publique `/doublage/:id` avec balises Open Graph (titre,
 * vignette, vidéo) ».
 *
 * Lit le partage enregistré en base : le lien reste valable après l'expiration
 * du job de génération. Partage absent ou retiré → 404, sans révéler qu'un
 * doublage existe sous cet id.
 */

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params: paramsPromise,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const params = await paramsPromise;
  const partage = await trouverPartagePublic(params.id);
  if (!partage) return buildUnavailableDoublageMetadata();
  return toNextMetadata(doublageShareMetadataFromPartage(partage));
}

export default async function DoublagePartagePage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const partage = await trouverPartagePublic(params.id);
  if (!partage) notFound();

  const titre = partage.extraitTitre ?? "Doublage";

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <main
        style={{
          flex: 1,
          width: "100%",
          maxWidth: 880,
          margin: "0 auto",
          padding: "var(--space-6) var(--gutter-page) var(--space-10)",
          display: "flex",
          flexDirection: "column",
          gap: "var(--space-5)",
        }}
      >
        <header style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
          <span
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: "var(--text-micro)",
              textTransform: "uppercase",
              letterSpacing: "var(--tracking-caps)",
              color: "var(--accent-primary)",
            }}
          >
            doublage partagé
          </span>
          <h1 style={{ margin: 0, fontSize: "var(--text-display-md)" }}>{titre}</h1>
          <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "var(--text-body)" }}>
            Un redoublage amateur réalisé sur Voxtrait. Écoutez le résultat, puis prêtez votre voix à
            votre tour.
          </p>
        </header>

        {/* Le doublage est un MP4 (sortie FFmpeg ST 3.1) → lecteur natif. */}
        <VideoPlayer
          source="UPLOAD"
          url={partage.fichierUrl}
          title={`Doublage — ${titre}`}
          poster={partage.extraitThumbnail}
        />

        <section style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <h2 style={{ margin: 0, fontSize: "var(--text-title)" }}>Partager ce doublage</h2>
          <DoublageShareButtons shareUrl={partage.shareUrl} extraitTitre={partage.extraitTitre} />
        </section>

        {/* ST 7.1 — signalement de contenu. Ouvert aux visiteurs non connectés.
            `contenuId` = id du partage, égal à celui du job (ST 3.1) : le rapprochement avec
            le doublage concerné se fait côté modération (ST 7.2). */}
        <section>
          <SignalerButton
            contenuType="DOUBLAGE"
            contenuId={partage.id}
            contenuTitre={partage.extraitTitre}
          />
        </section>
      </main>

      <Footer />
    </div>
  );
}
