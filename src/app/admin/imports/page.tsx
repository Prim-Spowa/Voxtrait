import type { Metadata } from "next";
import { AccesRefuse, AdminLayout, garderPage } from "@/components/admin/AdminPage";
import ImportsValidationDashboard from "@/components/admin/ImportsValidationDashboard";
import { IMPORTS_ADMIN_PATH } from "@/lib/catalogueAdminClient";

export const metadata: Metadata = {
  title: "Imports à valider — Doublure",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * `/admin/imports` — file de validation des vidéos importées (ST 13.2).
 * Réservée aux modérateurs et administrateurs ; l'API revérifie le rôle.
 */
export default async function ImportsAValiderPage() {
  const compte = await garderPage(IMPORTS_ADMIN_PATH, "MODERATEUR");
  if (!compte) {
    return <AccesRefuse message="La validation des imports est réservée à l'équipe de modération." />;
  }

  return (
    <AdminLayout
      titre="Imports à valider"
      navigation={{ role: compte.role, actif: "imports" }}
      description="Visionnez chaque vidéo importée puis publiez-la ou refusez-la avec un motif. Chaque décision est journalisée."
    >
      <ImportsValidationDashboard />
    </AdminLayout>
  );
}
