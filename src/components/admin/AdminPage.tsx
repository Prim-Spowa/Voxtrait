import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Footer } from "@/components/nav/Footer";
import { TopBar } from "@/components/nav/TopBar";
import { buildLoginRedirectPath } from "@/lib/authGuard";
import { RoleInsuffisantError, type RoleUtilisateur } from "@/lib/authz";
import { exigerRole, NonAuthentifieError, type ModerateurCourant } from "@/lib/moderationAuth";

/**
 * Garde de page d'administration (Epic 13), même modèle que `/admin/moderation`
 * (ST 7.2) : redirection vers la connexion sans session, `null` si le rôle est
 * insuffisant (la page affiche alors `<AccesRefuse />`).
 */
export async function garderPage(
  chemin: string,
  minimum: RoleUtilisateur
): Promise<ModerateurCourant | null> {
  try {
    return await exigerRole((await cookies()), minimum);
  } catch (err) {
    if (err instanceof NonAuthentifieError) redirect(buildLoginRedirectPath(chemin));
    if (err instanceof RoleInsuffisantError) return null;
    throw err;
  }
}

/** Gabarit commun : barre du haut, contenu centré, pied de page. */
export function AdminLayout({
  titre,
  description,
  children,
  largeur = 960,
}: {
  /** Omis quand le contenu porte lui-même son titre `h1` (Mon espace). */
  titre?: string;
  description?: ReactNode;
  children: ReactNode;
  largeur?: number;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <TopBar />
      <main
        style={{
          flex: 1,
          width: "100%",
          maxWidth: largeur,
          margin: "0 auto",
          padding: "var(--space-6) var(--space-4)",
          display: "flex",
          flexDirection: "column",
          gap: "var(--space-4)",
        }}
      >
        {titre ? (
          <header>
            <h1 style={{ margin: 0 }}>{titre}</h1>
            {description ? (
              <p style={{ color: "var(--text-muted)", marginTop: "var(--space-2)" }}>{description}</p>
            ) : null}
          </header>
        ) : null}
        {children}
      </main>
      <Footer />
    </div>
  );
}

export function AccesRefuse({ message }: { message: string }) {
  return (
    <AdminLayout titre="Accès refusé" largeur={640}>
      <p>
        {message} Si vous pensez qu&apos;il s&apos;agit d&apos;une erreur, contactez un
        administrateur.
      </p>
    </AdminLayout>
  );
}
