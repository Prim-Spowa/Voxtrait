import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AdminLayout } from "@/components/admin/AdminPage";
import MonEspaceVue from "@/components/MonEspaceVue";
import { buildLoginRedirectPath } from "@/lib/authGuard";
import { chargerMonEspace } from "@/lib/monEspace";
import { readActiveSessionFromCookieStore } from "@/lib/session";
import { getMonEspaceStore } from "@/lib/stores/monEspaceStore";

export const metadata: Metadata = {
  title: "Mon espace — Doublure",
  robots: { index: false, follow: false },
};

// Dépend de la session : jamais de rendu statique.
export const dynamic = "force-dynamic";

const MON_ESPACE_PATH = "/mon-espace";

/**
 * `/mon-espace` — tableau de bord du compte connecté (ST 13.3). Destination
 * par défaut après connexion (`DEFAULT_POST_LOGIN_PATH`), qui renvoyait une
 * 404 avant l'Epic 13.
 *
 * Double garde : le middleware redirige sans cookie ; ici la session est
 * vérifiée (signature + révocation) et le compte relu (supprimé / suspendu →
 * reconnexion). Les données sont filtrées par l'utilisateur de la session.
 */
export default async function MonEspacePage() {
  const session = await readActiveSessionFromCookieStore(await cookies());
  if (!session) redirect(buildLoginRedirectPath(MON_ESPACE_PATH));

  const donnees = await chargerMonEspace(getMonEspaceStore(), session.sub);
  if (!donnees) redirect(buildLoginRedirectPath(MON_ESPACE_PATH));

  return (
    <AdminLayout>
      <MonEspaceVue donnees={donnees} />
    </AdminLayout>
  );
}
