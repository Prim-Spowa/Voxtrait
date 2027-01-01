import type { Metadata } from "next";
import { AccueilAdminVue } from "@/components/admin/AccueilAdminVue";
import { AccesRefuse, AdminLayout, garderPage } from "@/components/admin/AdminPage";
import { ADMIN_PATH, chargerAccueilAdmin } from "@/lib/accueilAdmin";

export const metadata: Metadata = {
  title: "Administration — Doublure",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * `/admin` — accueil de l'administration. Réservé aux modérateurs et
 * administrateurs. Le groupe `(accueil)` limite `loading.tsx` à cette page.
 */
export default async function AccueilAdminPage() {
  const compte = await garderPage(ADMIN_PATH, "MODERATEUR");
  if (!compte) {
    return <AccesRefuse message="L'administration est réservée à l'équipe de modération." />;
  }

  const compteurs = await chargerAccueilAdmin(compte.role).catch((err) => {
    console.error("Compteurs de l'administration indisponibles", err);
    return null;
  });

  return (
    <AdminLayout
      titre="Administration"
      description="Ce qui attend une décision, et l'accès à chaque section."
      navigation={{ role: compte.role, actif: "accueil" }}
    >
      <AccueilAdminVue role={compte.role} compteurs={compteurs} />
    </AdminLayout>
  );
}
