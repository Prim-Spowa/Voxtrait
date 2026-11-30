import type { CSSProperties, ReactNode } from "react";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { LIBELLES_ROLE } from "@/lib/adminRole";
import {
  EXTRAITS_ADMIN_PATH,
  formaterDate,
  IMPORTS_ADMIN_PATH,
  libelleStatutImport,
  tonStatut,
} from "@/lib/catalogueAdminClient";
import { MON_ESPACE_HISTORIQUE_PATH } from "@/lib/doublageSauvegardeClient";
import { MON_ESPACE_FAVORIS_PATH } from "@/lib/favoriClient";
import { MODERATION_ADMIN_PATH } from "@/lib/moderationClient";
import type { DonneesMonEspace } from "@/lib/monEspace";

/**
 * Affichage de Mon espace — ST 13.3 (US 13.5 → 13.7). Composant de
 * présentation pur (aucun accès réseau ni base) : la page serveur
 * `/mon-espace` charge les données et les lui passe.
 */

const LISTE: CSSProperties = {
  listStyle: "none",
  margin: 0,
  padding: 0,
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-2)",
};

const META: CSSProperties = { fontSize: "var(--text-caption)", color: "var(--text-muted)" };

const LIEN: CSSProperties = { color: "var(--accent-primary)", fontWeight: 600 };

function Bloc({ titre, action, children }: { titre: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Card as="section" aria-label={titre}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "var(--space-3)" }}>
        <h2 style={{ margin: 0, fontSize: "var(--text-subtitle)" }}>{titre}</h2>
        {action}
      </div>
      {children}
    </Card>
  );
}

function Vide({ children }: { children: ReactNode }) {
  return <p style={{ margin: 0, color: "var(--text-muted)" }}>{children}</p>;
}

export function MonEspaceVue({ donnees }: { donnees: DonneesMonEspace }) {
  const { profil, imports, derniersDoublages, derniersFavoris, administration } = donnees;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
      <header>
        <h1 style={{ margin: 0 }}>Bonjour {profil.prenom || profil.email}</h1>
        <p style={{ color: "var(--text-muted)", marginTop: "var(--space-2)" }}>
          Votre espace : vos imports, vos doublages et vos favoris.
        </p>
      </header>

      {administration ? (
        <Bloc titre="Administration">
          <ul style={LISTE}>
            <li>
              <a href={IMPORTS_ADMIN_PATH} style={LIEN}>
                Imports à valider ({administration.importsEnAttente})
              </a>
            </li>
            <li>
              <a href={MODERATION_ADMIN_PATH} style={LIEN}>
                Signalements
              </a>
            </li>
            {administration.peutGererExtraits ? (
              <li>
                <a href={EXTRAITS_ADMIN_PATH} style={LIEN}>
                  Gérer les extraits
                </a>
              </li>
            ) : null}
          </ul>
        </Bloc>
      ) : null}

      <Bloc titre="Mon profil">
        <dl style={{ display: "grid", gridTemplateColumns: "max-content 1fr", gap: "var(--space-1) var(--space-4)", margin: 0 }}>
          <dt style={META}>Nom</dt>
          <dd style={{ margin: 0 }}>{`${profil.prenom} ${profil.nom}`.trim() || "—"}</dd>
          <dt style={META}>E-mail</dt>
          <dd style={{ margin: 0 }}>{profil.email}</dd>
          <dt style={META}>Rôle</dt>
          <dd style={{ margin: 0 }}>{LIBELLES_ROLE[profil.role]}</dd>
          <dt style={META}>Inscrit le</dt>
          <dd style={{ margin: 0 }}>{formaterDate(profil.dateInscription)}</dd>
        </dl>
      </Bloc>

      <Bloc titre="Mes imports" action={<a href="/import" style={LIEN}>Importer une vidéo</a>}>
        {imports.length === 0 ? (
          <Vide>
            Vous n&apos;avez encore importé aucune vidéo.{" "}
            <a href="/import" style={LIEN}>
              Importer ma première vidéo
            </a>
          </Vide>
        ) : (
          <ul style={LISTE}>
            {imports.map((i) => (
              <li key={i.id} style={{ display: "flex", flexDirection: "column", gap: "var(--space-1)" }}>
                <div style={{ display: "flex", gap: "var(--space-2)", alignItems: "center", flexWrap: "wrap" }}>
                  {i.statut === "VALIDE" ? (
                    <a href={`/extraits/${encodeURIComponent(i.id)}`} style={LIEN}>
                      {i.titre}
                    </a>
                  ) : (
                    <span style={{ fontWeight: 600 }}>{i.titre}</span>
                  )}
                  <Badge tone={tonStatut(i.statut)}>{libelleStatutImport(i.statut)}</Badge>
                  <span style={META}>importé le {formaterDate(i.dateImport)}</span>
                </div>
                {i.motifRefus ? <span style={META}>Motif du refus : {i.motifRefus}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </Bloc>

      <Bloc titre="Mes derniers doublages" action={<a href={MON_ESPACE_HISTORIQUE_PATH} style={LIEN}>Tout voir</a>}>
        {derniersDoublages.length === 0 ? (
          <Vide>
            Aucun doublage sauvegardé.{" "}
            <a href="/bibliotheque" style={LIEN}>
              Choisir un extrait dans la bibliothèque
            </a>
          </Vide>
        ) : (
          <ul style={LISTE}>
            {derniersDoublages.map((d) => (
              <li key={d.id}>
                {d.extraitPublic && d.extraitTitre ? (
                  <a href={`/extraits/${encodeURIComponent(d.extraitId)}`} style={LIEN}>
                    {d.extraitTitre}
                  </a>
                ) : (
                  <span>{d.extraitTitre ?? "Extrait supprimé"}</span>
                )}{" "}
                <span style={META}>— {formaterDate(d.dateCreation)}</span>
              </li>
            ))}
          </ul>
        )}
      </Bloc>

      <Bloc titre="Mes favoris" action={<a href={MON_ESPACE_FAVORIS_PATH} style={LIEN}>Tout voir</a>}>
        {derniersFavoris.length === 0 ? (
          <Vide>
            Aucun favori.{" "}
            <a href="/bibliotheque" style={LIEN}>
              Parcourir la bibliothèque
            </a>
          </Vide>
        ) : (
          <ul style={LISTE}>
            {derniersFavoris.map((f) => (
              <li key={f.extraitId}>
                {f.extraitPublic && f.titre ? (
                  <a href={`/extraits/${encodeURIComponent(f.extraitId)}`} style={LIEN}>
                    {f.titre}
                  </a>
                ) : (
                  <span>
                    {f.titre ?? "Extrait supprimé"} <Badge>Contenu retiré</Badge>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Bloc>
    </div>
  );
}

export default MonEspaceVue;
