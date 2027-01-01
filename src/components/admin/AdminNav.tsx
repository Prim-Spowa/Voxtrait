import { EXTRAITS_ADMIN_PATH, IMPORTS_ADMIN_PATH } from "@/lib/catalogueAdminClient";
import { COMPTES_ADMIN_PATH } from "@/lib/comptesAdminClient";
import { DEMANDES_RETRAIT_ADMIN_PATH } from "@/lib/demandeRetraitClient";
import { JOURNAL_ADMIN_PATH, MODERATION_ADMIN_PATH } from "@/lib/moderationClient";
import { aAuMoinsLeRole, type RoleUtilisateur } from "@/lib/authz";

/**
 * Même valeur que `ADMIN_PATH` de `lib/accueilAdmin` : ce module-là est
 * réservé au serveur, et la barre du haut (composant client) a besoin du lien.
 */
export const ACCUEIL_ADMIN_HREF = "/admin";

const ENTREES = [
  { id: "accueil", libelle: "Accueil", href: ACCUEIL_ADMIN_HREF, minimum: "MODERATEUR" },
  { id: "signalements", libelle: "Signalements", href: MODERATION_ADMIN_PATH, minimum: "MODERATEUR" },
  { id: "retraits", libelle: "Demandes de retrait", href: DEMANDES_RETRAIT_ADMIN_PATH, minimum: "MODERATEUR" },
  { id: "imports", libelle: "Imports", href: IMPORTS_ADMIN_PATH, minimum: "MODERATEUR" },
  { id: "journal", libelle: "Journal", href: JOURNAL_ADMIN_PATH, minimum: "MODERATEUR" },
  { id: "extraits", libelle: "Extraits", href: EXTRAITS_ADMIN_PATH, minimum: "ADMIN" },
  { id: "comptes", libelle: "Comptes", href: COMPTES_ADMIN_PATH, minimum: "ADMIN" },
] as const;

export type EntreeAdmin = (typeof ENTREES)[number]["id"];

export interface NavigationAdmin {
  role: RoleUtilisateur;
  /** Omis sur un écran sans entrée propre (éditeur de script). */
  actif?: EntreeAdmin;
}

/** Navigation commune aux pages `/admin` ; les sections ADMIN sont masquées au modérateur. */
export function AdminNav({ role, actif }: NavigationAdmin) {
  return (
    <nav aria-label="Navigation d'administration" className="adm-nav">
      <ul>
        {ENTREES.filter((e) => aAuMoinsLeRole(role, e.minimum)).map((e) => (
          <li key={e.id}>
            <a href={e.href} aria-current={actif === e.id ? "page" : undefined}>
              {e.libelle}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
