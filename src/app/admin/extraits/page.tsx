import type { Metadata } from "next";
import { AccesRefuse, AdminLayout, garderPage } from "@/components/admin/AdminPage";
import CatalogueAdminDashboard from "@/components/admin/CatalogueAdminDashboard";
import { EXTRAITS_ADMIN_PATH } from "@/lib/catalogueAdminClient";

export const metadata: Metadata = {
  title: "Gérer les extraits — Doublure",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * `/admin/extraits` — gestion du catalogue (ST 13.4 / 13.6). Réservée aux
 * administrateurs ; l'API revérifie le rôle.
 */
export default async function GererExtraitsPage() {
  const compte = await garderPage(EXTRAITS_ADMIN_PATH, "ADMIN");
  if (!compte) {
    return <AccesRefuse message="La gestion du catalogue est réservée aux administrateurs." />;
  }

  return (
    <AdminLayout
      titre="Gérer les extraits"
      navigation={{ role: compte.role, actif: "extraits" }}
      description="Tous les extraits, quel que soit leur statut. Ajoutez un lien YouTube ou Vimeo, retirez, restaurez ou supprimez définitivement : ces actions sont journalisées. Le titre, l'origine et le type se modifient sans trace au journal."
      largeur={1100}
    >
      <CatalogueAdminDashboard />
    </AdminLayout>
  );
}
