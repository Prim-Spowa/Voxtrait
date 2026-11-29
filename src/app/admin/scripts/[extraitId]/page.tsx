import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Footer } from "@/components/nav/Footer";
import { TopBar } from "@/components/nav/TopBar";
import { buildLoginRedirectPath } from "@/lib/authGuard";
import { RoleInsuffisantError } from "@/lib/authz";
import { exigerModerateur, NonAuthentifieError } from "@/lib/moderationAuth";
import { AdminScriptEditorClient } from "./AdminScriptEditorClient";

export const metadata: Metadata = {
  title: "Admin — Script synchronisé (ST 1.3)",
  robots: { index: false, follow: false },
};

// Dépend de la session : jamais de rendu statique (ST 12.1).
export const dynamic = "force-dynamic";

/**
 * Outil interne de saisie/import des lignes de script (ST 1.3, découpage en
 * tâches, point 4). Toute la logique d'édition vit dans
 * `AdminScriptEditorClient`.
 *
 * **Double garde** (ST 12.1, même modèle que `/admin/moderation`, ST 7.2) :
 *  - le middleware Edge redirige vers `/connexion?next=…` sans cookie de
 *    session (`/admin/scripts` est un préfixe protégé, `lib/authGuard.ts`) ;
 *  - ici, `exigerModerateur` vérifie le jeton **et le rôle** : un compte
 *    connecté mais non modérateur obtient une page « Accès refusé », sans
 *    formulaire de saisie.
 *
 * Contrairement à `/dev/lecteur` (ST 1.2), cette page n'est pas limitée au
 * mode `DATA_SOURCE=mock` : c'est un outil de contenu destiné à fonctionner
 * contre la base réelle.
 */
export default async function AdminScriptPage({ params }: { params: { extraitId: string } }) {
  try {
    await exigerModerateur(cookies());
  } catch (err) {
    if (err instanceof NonAuthentifieError) {
      redirect(buildLoginRedirectPath(`/admin/scripts/${encodeURIComponent(params.extraitId)}`));
    }
    if (err instanceof RoleInsuffisantError) {
      return (
        <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
          <TopBar />
          <main style={{ flex: 1, padding: "var(--space-6)", maxWidth: 640, margin: "0 auto" }}>
            <h1>Accès refusé</h1>
            <p>
              L&apos;édition des scripts est réservée à l&apos;équipe de modération. Si vous
              pensez qu&apos;il s&apos;agit d&apos;une erreur, contactez un administrateur.
            </p>
          </main>
          <Footer />
        </div>
      );
    }
    throw err;
  }

  return <AdminScriptEditorClient extraitId={params.extraitId} />;
}
