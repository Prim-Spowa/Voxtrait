import type { Metadata } from "next";
import { AccesRefuse, AdminLayout, garderPage } from "@/components/admin/AdminPage";
import DemandesRetraitDashboard from "@/components/DemandesRetraitDashboard";
import { DEMANDES_RETRAIT_ADMIN_PATH } from "@/lib/demandeRetraitClient";

/**
 * Page `/admin/demandes-retrait` — ST 7.3 « Procédure notice-and-takedown ».
 *
 * **Double garde** identique à `/admin/moderation` (ST 7.2) : le middleware Edge
 * exige la présence du cookie ; ici `garderPage` vérifie le jeton **et le
 * rôle** (`MODERATEUR` / `ADMIN`).
 */
export const metadata: Metadata = {
  title: "Demandes de retrait — Doublure",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function DemandesRetraitPage() {
  const compte = await garderPage(DEMANDES_RETRAIT_ADMIN_PATH, "MODERATEUR");
  if (!compte) {
    return <AccesRefuse message="Cette page est réservée à l'équipe de modération." />;
  }

  return (
    <AdminLayout
      titre="Demandes de retrait (ayants droit)"
      description="Retraits demandés par les ayants droit. Un retrait décidé ici met le contenu hors ligne et s'inscrit au journal sous « Retrait demandé par un ayant droit », distinct d'un retrait de modération, pour le suivi des délais."
      navigation={{ role: compte.role, actif: "retraits" }}
    >
      <DemandesRetraitDashboard />
    </AdminLayout>
  );
}
