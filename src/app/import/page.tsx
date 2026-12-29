import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import ImportForm from "@/components/ImportForm";
import { Footer } from "@/components/nav/Footer";
import { TopBar } from "@/components/nav/TopBar";
import { readActiveSessionFromCookieStore } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import type { RoleUtilisateur } from "@/lib/authz";
import { statutInitialImport } from "@/lib/importLibraryWriter";
import { buildLoginRedirectPath } from "@/lib/authGuard";

/**
 * Page « Importer une vidéo » (`/import`) — ST 9.5 « Formulaire d'import
 * utilisateur », découpage en tâches (l'ensemble de la story) : héberge le
 * formulaire (`ImportForm`) qui déroule le parcours d'import déjà exposé côté
 * API par ST 5.1 (« Import et compression vidéo ») et ST 5.2 (« Certification
 * des droits à l'import »).
 *
 * Route déjà réservée aux comptes par le middleware (`/import/:path*`, cf.
 * `src/middleware.ts` + `src/lib/authGuard.ts`, ST 4.2) et par
 * `resolveImportAccess` côté API (session + CGU acceptées, ST 4.3). Ce
 * garde-fou serveur (jeton, révocation et statut du compte via
 * `readActiveSessionFromCookieStore`) évite un rendu inutile si le cookie est
 * présent mais falsifié/expiré — même principe que
 * `mon-espace/historique/page.tsx` (ST 6.2). Il ne contrôle **pas**
 * l'acceptation des CGU : un compte connecté mais n'ayant pas encore accepté
 * les CGU voit le formulaire, et se voit opposer l'erreur `403` de
 * `resolveImportAccess` à la soumission — la page ne duplique pas cette
 * logique de blocage (source de vérité unique côté API).
 */
export const metadata: Metadata = {
  title: "Importer une vidéo — Doublure",
  description:
    "Importez un extrait vidéo personnel pour le redoubler : sélection du fichier, certification des droits, suivi de l'import.",
};

// Dépend de la session : jamais de rendu statique.
export const dynamic = "force-dynamic";

export default async function ImportPage() {
  // Session révoquée ou compte suspendu : retour à la connexion. Un service
  // coupé lève une erreur (page d'erreur), jamais « déconnecté ».
  const session = await readActiveSessionFromCookieStore(await cookies());
  if (!session) {
    redirect(buildLoginRedirectPath("/import"));
  }

  // ST 13.5 — un administrateur publie sans validation : on adapte les
  // messages (la décision réelle est reprise par le worker, rôle relu en base).
  const compte = (await prisma.utilisateur.findUnique({
    where: { id: session.sub },
    select: { role: true, statut: true },
  })) as { role: RoleUtilisateur; statut: "ACTIF" | "SUSPENDU" } | null;
  const publicationDirecte = statutInitialImport(compte) === "VALIDE";

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <TopBar />
      <main
        style={{
          flex: 1,
          width: "100%",
          maxWidth: 760,
          margin: "0 auto",
          padding: "var(--space-8) var(--gutter-page)",
          display: "flex",
          flexDirection: "column",
          gap: "var(--space-6)",
        }}
      >
        <header style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
          <h1 style={{ margin: 0, fontSize: "var(--text-display-md)" }}>Importer un extrait</h1>
          <p style={{ margin: 0, fontSize: "var(--text-body)", color: "var(--text-secondary)" }}>
            Cinq minutes maximum, son inclus. Votre extrait est vérifié puis
            recompressé automatiquement ;{" "}
            {publicationDirecte
              ? "en tant qu’administrateur, il est publié directement dans la bibliothèque."
              : "il n’apparaît dans la bibliothèque qu’après validation par la modération."}
          </p>
        </header>
        <ImportForm publicationDirecte={publicationDirecte} />
      </main>
      <Footer />
    </div>
  );
}
