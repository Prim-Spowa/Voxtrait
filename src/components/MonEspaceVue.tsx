import type { CSSProperties, ReactNode } from "react";
import { ACCUEIL_ADMIN_HREF } from "@/components/admin/AdminNav";
import { Badge } from "@/components/ui/Badge";
import { LIBELLES_ROLE } from "@/lib/adminRole";
import {
  EXTRAITS_ADMIN_PATH,
  formaterDate,
  IMPORTS_ADMIN_PATH,
  libelleStatutImport,
  tonStatut,
} from "@/lib/catalogueAdminClient";
import { DEMANDES_RETRAIT_ADMIN_PATH } from "@/lib/demandeRetraitClient";
import { MON_ESPACE_HISTORIQUE_PATH } from "@/lib/doublageSauvegardeClient";
import { MON_ESPACE_FAVORIS_PATH } from "@/lib/favoriClient";
import { MODERATION_ADMIN_PATH } from "@/lib/moderationClient";
import type { DonneesMonEspace } from "@/lib/monEspace";

/**
 * Affichage de Mon espace — ST 13.3 (US 13.5 → 13.7). Composant de
 * présentation pur (aucun accès réseau ni base) : la page serveur
 * `/mon-espace` charge les données et les lui passe.
 */

/** Rang `--i` d'un bloc dans la cascade d'arrivée (M2). */
function rang(i: number): CSSProperties {
  return { "--i": i } as CSSProperties;
}

function Bloc({
  titre,
  action,
  large = false,
  rang: rangBloc,
  children,
}: {
  titre: string;
  action?: ReactNode;
  /** Occupe toute la largeur de la grille (Mes imports). */
  large?: boolean;
  rang?: number;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={titre}
      className={large ? "carte carte--relief cat-bloc cat-bloc--large" : "carte carte--relief cat-bloc"}
      style={rangBloc === undefined ? undefined : rang(rangBloc)}
    >
      <div className="cat-bloc__tete">
        <h2>{titre}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Vide({ children }: { children: ReactNode }) {
  return <p className="cat-bloc__vide">{children}</p>;
}

/**
 * Ordre d'écran (direction §4 B) : en-tête et action « Importer une vidéo »,
 * Administration (si présente), puis Mes imports, Mes derniers doublages,
 * Mes favoris, enfin Mon profil en ligne compacte. Ni compteur ni vignette :
 * les données n'en fournissent pas.
 */
export function MonEspaceVue({ donnees }: { donnees: DonneesMonEspace }) {
  const { profil, imports, derniersDoublages, derniersFavoris, administration } = donnees;

  return (
    <div className="cat-espace">
      <header className="cat-espace__entete entree">
        <div>
          <h1>Bonjour {profil.prenom || profil.email}</h1>
          <p>Votre espace : vos imports, vos doublages et vos favoris.</p>
        </div>
        <a href="/import" className="btn btn--primaire btn--md">
          Importer une vidéo
        </a>
      </header>

      {administration ? (
        <Bloc titre="Administration">
          <ul className="cat-tuiles">
            <li>
              <a href={IMPORTS_ADMIN_PATH} className="cat-tuile">
                Imports à valider ({administration.importsEnAttente})
              </a>
            </li>
            <li>
              <a href={MODERATION_ADMIN_PATH} className="cat-tuile">
                Signalements
              </a>
            </li>
            <li>
              <a href={DEMANDES_RETRAIT_ADMIN_PATH} className="cat-tuile">
                Demandes de retrait
              </a>
            </li>
            {administration.peutGererExtraits ? (
              <li>
                <a href={EXTRAITS_ADMIN_PATH} className="cat-tuile">
                  Gérer les extraits
                </a>
              </li>
            ) : null}
            <li>
              <a href={ACCUEIL_ADMIN_HREF} className="cat-tuile">
                Toute l&apos;administration
              </a>
            </li>
          </ul>
        </Bloc>
      ) : null}

      <div className="cat-espace__grille cascade">
        <Bloc titre="Mes imports" large rang={0}>
          {imports.length === 0 ? (
            <Vide>
              Vous n&apos;avez encore importé aucune vidéo.{" "}
              <a href="/import" className="cat-lien">
                Importer ma première vidéo
              </a>
            </Vide>
          ) : (
            <ul className="cat-liste">
              {imports.map((i) => (
                <li key={i.id} className="cat-ligne">
                  <div className="cat-ligne__principal">
                    {i.statut === "VALIDE" ? (
                      <a href={`/extraits/${encodeURIComponent(i.id)}`} className="cat-lien cat-ligne__titre">
                        {i.titre}
                      </a>
                    ) : (
                      <span className="cat-ligne__titre cat-ligne__titre--fixe">{i.titre}</span>
                    )}
                    <span className="cat-ligne__meta">
                      <Badge tone={tonStatut(i.statut)}>{libelleStatutImport(i.statut)}</Badge>
                      <span className="cat-meta">importé le {formaterDate(i.dateImport)}</span>
                    </span>
                  </div>
                  {i.motifRefus ? <span className="cat-meta">Motif du refus : {i.motifRefus}</span> : null}
                </li>
              ))}
            </ul>
          )}
        </Bloc>

        <Bloc
          titre="Mes derniers doublages"
          rang={1}
          action={<a href={MON_ESPACE_HISTORIQUE_PATH} className="cat-lien">Tout voir</a>}
        >
          {derniersDoublages.length === 0 ? (
            <Vide>
              Aucun doublage sauvegardé.{" "}
              <a href="/bibliotheque" className="cat-lien">
                Choisir un extrait dans la bibliothèque
              </a>
            </Vide>
          ) : (
            <ul className="cat-liste">
              {derniersDoublages.map((d) => (
                <li key={d.id} className="cat-ligne">
                  <div className="cat-ligne__principal">
                    {d.extraitPublic && d.extraitTitre ? (
                      <a href={`/extraits/${encodeURIComponent(d.extraitId)}`} className="cat-lien cat-ligne__titre">
                        {d.extraitTitre}
                      </a>
                    ) : (
                      <span className="cat-ligne__titre cat-ligne__titre--fixe">
                        {d.extraitTitre ?? "Extrait supprimé"}
                      </span>
                    )}
                    <span className="cat-meta">{formaterDate(d.dateCreation)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Bloc>

        <Bloc
          titre="Mes favoris"
          rang={2}
          action={<a href={MON_ESPACE_FAVORIS_PATH} className="cat-lien">Tout voir</a>}
        >
          {derniersFavoris.length === 0 ? (
            <Vide>
              Aucun favori.{" "}
              <a href="/bibliotheque" className="cat-lien">
                Parcourir la bibliothèque
              </a>
            </Vide>
          ) : (
            <ul className="cat-liste">
              {derniersFavoris.map((f) => (
                <li key={f.extraitId} className="cat-ligne">
                  <div className="cat-ligne__principal">
                    {f.extraitPublic && f.titre ? (
                      <a href={`/extraits/${encodeURIComponent(f.extraitId)}`} className="cat-lien cat-ligne__titre">
                        {f.titre}
                      </a>
                    ) : (
                      <>
                        <span className="cat-ligne__titre cat-ligne__titre--fixe">
                          {f.titre ?? "Extrait supprimé"}
                        </span>
                        <Badge>Contenu retiré</Badge>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Bloc>
      </div>

      <Bloc titre="Mon profil">
        <dl className="cat-profil">
          <div>
            <dt className="cat-meta">Nom</dt>
            <dd>{`${profil.prenom} ${profil.nom}`.trim() || "—"}</dd>
          </div>
          <div>
            <dt className="cat-meta">E-mail</dt>
            <dd>{profil.email}</dd>
          </div>
          <div>
            <dt className="cat-meta">Rôle</dt>
            <dd>{LIBELLES_ROLE[profil.role]}</dd>
          </div>
          <div>
            <dt className="cat-meta">Inscrit le</dt>
            <dd>{formaterDate(profil.dateInscription)}</dd>
          </div>
        </dl>
      </Bloc>
    </div>
  );
}

export default MonEspaceVue;
