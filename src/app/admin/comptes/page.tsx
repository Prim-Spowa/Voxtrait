import type { Metadata } from "next";
import { AccesRefuse, AdminLayout, garderPage } from "@/components/admin/AdminPage";
import ComptesDashboard from "@/components/admin/ComptesDashboard";
import { COMPTES_ADMIN_PATH } from "@/lib/comptesAdminClient";

export const metadata: Metadata = {
  title: "Comptes — Doublure",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/** `/admin/comptes` — réservée aux administrateurs ; l'API revérifie le rôle. */
export default async function ComptesPage() {
  const compte = await garderPage(COMPTES_ADMIN_PATH, "ADMIN");
  if (!compte) {
    return <AccesRefuse message="La gestion des comptes est réservée aux administrateurs." />;
  }

  return (
    <AdminLayout
      titre="Comptes"
      description="Recherchez un compte, suspendez-le ou réactivez-le. Ces actions sont journalisées."
      navigation={{ role: compte.role, actif: "comptes" }}
    >
      <ComptesDashboard />
    </AdminLayout>
  );
}
