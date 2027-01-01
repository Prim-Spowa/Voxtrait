import { ACCUEIL_ADMIN_HREF } from "@/components/admin/AdminNav";
import type { AccueilAdminView } from "@/lib/accueilAdmin";
import { aAuMoinsLeRole, type RoleUtilisateur } from "@/lib/authz";
import { EXTRAITS_ADMIN_PATH, IMPORTS_ADMIN_PATH } from "@/lib/catalogueAdminClient";
import { COMPTES_ADMIN_PATH } from "@/lib/comptesAdminClient";
import { DEMANDES_RETRAIT_ADMIN_PATH } from "@/lib/demandeRetraitClient";
import { JOURNAL_ADMIN_PATH, MODERATION_ADMIN_PATH } from "@/lib/moderationClient";

interface Section {
  titre: string;
  href: string;
  /** Absent : la section n'a pas de compteur. */
  compteur?: number;
  unite?: string;
  texte?: string;
}

/**
 * Accueil de l'administration : une tuile par section ouverte au rôle.
 * `compteurs === null` : le comptage a échoué, les accès restent utilisables.
 */
export function AccueilAdminVue({
  role,
  compteurs,
}: {
  role: RoleUtilisateur;
  compteurs: AccueilAdminView | null;
}) {
  const admin = aAuMoinsLeRole(role, "ADMIN");
  const sections: Section[] = [
    { titre: "Signalements", href: MODERATION_ADMIN_PATH, compteur: compteurs?.signalementsEnAttente, unite: "en attente" },
    { titre: "Demandes de retrait", href: DEMANDES_RETRAIT_ADMIN_PATH, compteur: compteurs?.demandesRetraitEnAttente, unite: "en attente" },
    { titre: "Imports à valider", href: IMPORTS_ADMIN_PATH, compteur: compteurs?.importsEnAttente, unite: "en attente" },
    { titre: "Journal des décisions", href: JOURNAL_ADMIN_PATH, texte: "Qui a décidé quoi, et quand." },
    ...(admin
      ? [
          { titre: "Extraits", href: EXTRAITS_ADMIN_PATH, texte: "Gérer le catalogue." },
          {
            titre: "Comptes",
            href: COMPTES_ADMIN_PATH,
            compteur: compteurs?.comptesSuspendus ?? undefined,
            unite: "suspendu",
            texte: "Suspendre ou réactiver.",
          },
        ]
      : []),
  ];
  const rienATraiter =
    compteurs !== null &&
    compteurs.signalementsEnAttente + compteurs.demandesRetraitEnAttente + compteurs.importsEnAttente === 0;

  return (
    <div className="frm-admin">
      {compteurs === null ? (
        <div className="adm-erreur">
          <p role="alert" className="alerte alerte--erreur frm-alerte">
            Impossible de charger les compteurs. Les sections restent accessibles.
          </p>
          <a href={ACCUEIL_ADMIN_HREF} className="frm-lien-action">
            Réessayer
          </a>
        </div>
      ) : null}
      {rienATraiter ? (
        <p role="status" className="frm-admin-meta frm-admin-meta--texte">
          Rien à traiter pour le moment.
        </p>
      ) : null}
      <ul className="adm-tuiles">
        {sections.map((s) => (
          <li key={s.href}>
            <a href={s.href} className="adm-tuile">
              <span className="adm-tuile__titre">{s.titre}</span>
              {s.compteur !== undefined ? (
                <span className="adm-tuile__compte">
                  <strong>{s.compteur}</strong>{" "}
                  {s.unite === "suspendu" && s.compteur > 1 ? "suspendus" : s.unite}
                </span>
              ) : null}
              {s.texte ? <span className="adm-tuile__texte">{s.texte}</span> : null}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
