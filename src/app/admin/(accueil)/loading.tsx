import { Chargement } from "@/components/admin/AdminEtats";
import { AdminLayout } from "@/components/admin/AdminPage";

export default function ChargementAccueilAdmin() {
  return (
    <AdminLayout titre="Administration">
      <Chargement texte="Chargement des compteurs…" />
    </AdminLayout>
  );
}
