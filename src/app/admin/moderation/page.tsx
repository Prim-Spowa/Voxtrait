import type { Metadata } from "next";
import { AccesRefuse, AdminLayout, garderPage } from "@/components/admin/AdminPage";
import ModerationDashboard from "@/components/ModerationDashboard";
import { MODERATION_ADMIN_PATH } from "@/lib/moderationClient";

/**
 * Page `/admin/moderation` — ST 7.2 « Dashboard de modération », découpage en
 * tâches point 2 : interface de traitement des signalements.
 *
 * **Double garde** (cf. `src/middleware.ts` + `src/lib/moderationAuth.ts`) :
 *  - le middleware Edge redirige vers `/connexion` si le cookie de session est
 *    absent (`/admin/moderation` est un préfixe protégé) ;
 *  - ici, `garderPage` vérifie le jeton **et le rôle** : un compte
 *    connecté mais non modérateur reçoit un `403` (page « accès refusé »), pas
 *    un rendu partiel du dashboard.
 */
export const metadata: Metadata = {
  title: "Modération — Doublure",
  robots: { index: false, follow: false },
};

// Dépend de la session : jamais de rendu statique.
export const dynamic = "force-dynamic";

export default async function ModerationPage() {
  const compte = await garderPage(MODERATION_ADMIN_PATH, "MODERATEUR");
  if (!compte) {
    return <AccesRefuse message="Cette page est réservée à l'équipe de modération." />;
  }

  return (
    <AdminLayout
      titre="File de modération"
      description="Traitez les signalements des utilisateurs. Chaque décision est journalisée (traçabilité)."
      navigation={{ role: compte.role, actif: "signalements" }}
    >
      <ModerationDashboard />
    </AdminLayout>
  );
}
