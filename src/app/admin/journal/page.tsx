import type { Metadata } from "next";
import { AccesRefuse, AdminLayout, garderPage } from "@/components/admin/AdminPage";
import JournalDashboard from "@/components/admin/JournalDashboard";
import { JOURNAL_ADMIN_PATH } from "@/lib/moderationClient";

export const metadata: Metadata = {
  title: "Journal des décisions — Doublure",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/** `/admin/journal` — décisions de l'équipe, de la plus récente à la plus ancienne. */
export default async function JournalPage() {
  const compte = await garderPage(JOURNAL_ADMIN_PATH, "MODERATEUR");
  if (!compte) {
    return <AccesRefuse message="Le journal est réservé à l'équipe de modération." />;
  }

  return (
    <AdminLayout
      titre="Journal des décisions"
      description="Qui a décidé quoi, sur quel contenu ou compte, et quand."
      navigation={{ role: compte.role, actif: "journal" }}
    >
      <JournalDashboard />
    </AdminLayout>
  );
}
