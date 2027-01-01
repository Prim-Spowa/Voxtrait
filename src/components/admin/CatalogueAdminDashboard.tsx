"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import {
  collecterErreursAjoutEmbed,
  collecterErreursMetadonnees,
  EXTRAITS_ADMIN_API_PATH,
  formaterDate,
  LIBELLES_STATUT_EXTRAIT,
  peutRestaurer,
  peutRetirer,
  STATUTS_EXTRAIT,
  tonStatut,
  type ActionCatalogue,
  type AjoutEmbedErrors,
  type AjoutEmbedInput,
  type CatalogueAdminResponse,
  type ExtraitAdminView,
  type ModificationExtraitInput,
} from "@/lib/catalogueAdminClient";
import { ORIGINES_IMPORT, TYPES_IMPORT } from "@/lib/importClient";
import { ORIGINE_LABELS, TYPE_LABELS } from "@/types/extrait";

/**
 * Gestion du catalogue par l'administrateur — ST 13.4 (US 13.8, 13.10, 13.11)
 * et ST 13.6 (US 13.12).
 *
 * La page serveur `/admin/extraits` a vérifié le rôle `ADMIN` ; ce composant
 * consomme `/api/admin/extraits` (re-protégé). `fetchImpl` : injection tests.
 */
export interface CatalogueAdminDashboardProps {
  fetchImpl?: typeof fetch;
}

const FORMULAIRE_VIDE: AjoutEmbedInput = { titre: "", origine: "", type: "", url: "" };

export default function CatalogueAdminDashboard({ fetchImpl }: CatalogueAdminDashboardProps) {
  const doFetch = fetchImpl ?? fetch;
  const [statut, setStatut] = useState("");
  const [recherche, setRecherche] = useState("");
  const [donnees, setDonnees] = useState<CatalogueAdminResponse | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [enCours, setEnCours] = useState<string | null>(null);

  // C6 — pagination (50 par page) et modification titre / origine / type.
  const [page, setPage] = useState(1);
  const [aModifier, setAModifier] = useState<ExtraitAdminView | null>(null);
  const [edition, setEdition] = useState<ModificationExtraitInput>({ titre: "", origine: "", type: "" });
  const [erreursEdition, setErreursEdition] = useState<AjoutEmbedErrors>({});
  const [erreurEdition, setErreurEdition] = useState<string | null>(null);

  const [ajoutOuvert, setAjoutOuvert] = useState(false);
  const [formulaire, setFormulaire] = useState<AjoutEmbedInput>(FORMULAIRE_VIDE);
  const [erreursAjout, setErreursAjout] = useState<AjoutEmbedErrors>({});

  // ST 13.6 — suppression définitive : ressaisie exacte du titre.
  const [aSupprimer, setASupprimer] = useState<ExtraitAdminView | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [erreurSuppression, setErreurSuppression] = useState<string | null>(null);
  const confirmationValide = aSupprimer !== null && confirmation.trim() === aSupprimer.titre.trim();

  // La recherche relance une requête à chaque frappe : seule la réponse de la
  // dernière requête est prise en compte (une réponse lente plus ancienne ne
  // doit pas écraser la plus récente).
  const derniereRequete = useRef(0);

  const charger = useCallback(async () => {
    const numero = ++derniereRequete.current;
    const params = new URLSearchParams();
    if (statut) params.set("statut", statut);
    if (recherche.trim()) params.set("q", recherche.trim());
    if (page > 1) params.set("page", String(page));
    const qs = params.toString();
    try {
      const res = await doFetch(`${EXTRAITS_ADMIN_API_PATH}${qs ? `?${qs}` : ""}`, { cache: "no-store" });
      if (!res.ok) throw new Error(res.status === 403 ? "Accès refusé." : `Erreur ${res.status}`);
      const body = (await res.json()) as CatalogueAdminResponse;
      if (numero === derniereRequete.current) {
        setDonnees(body);
        // Le serveur ramène une page hors limite à la dernière valide.
        if (body.page !== page) setPage(body.page);
      }
    } catch (e) {
      if (numero !== derniereRequete.current) return;
      setMessage(e instanceof Error ? e.message : "Chargement impossible.");
      setDonnees({ items: [], total: 0, page: 1, pageSize: 50, totalPages: 1 });
    }
  }, [doFetch, statut, recherche, page]);

  useEffect(() => {
    void charger();
  }, [charger]);

  async function agir(extrait: ExtraitAdminView, action: ActionCatalogue) {
    setEnCours(extrait.id);
    setMessage(null);
    try {
      const res = await doFetch(`${EXTRAITS_ADMIN_API_PATH}/${encodeURIComponent(extrait.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setMessage(body.error ?? `Erreur ${res.status}`);
      } else {
        setMessage(
          action === "RETIRER"
            ? `« ${extrait.titre} » est retiré : il n'est plus visible publiquement.`
            : `« ${extrait.titre} » est restauré dans la bibliothèque.`
        );
      }
      await charger();
    } catch {
      setMessage("Action impossible : vérifiez votre connexion.");
    } finally {
      setEnCours(null);
    }
  }

  async function ajouter(e: FormEvent) {
    e.preventDefault();
    const erreurs = collecterErreursAjoutEmbed(formulaire);
    setErreursAjout(erreurs);
    if (Object.keys(erreurs).length > 0) return;
    setEnCours("ajout");
    try {
      const res = await doFetch(EXTRAITS_ADMIN_API_PATH, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formulaire),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; fieldErrors?: AjoutEmbedErrors };
      if (res.status === 400 && body.fieldErrors) {
        setErreursAjout(body.fieldErrors);
        return;
      }
      if (!res.ok) {
        setErreursAjout({ url: body.error ?? `Erreur ${res.status}` });
        return;
      }
      setMessage(`« ${formulaire.titre.trim()} » est publié dans la bibliothèque.`);
      setAjoutOuvert(false);
      setFormulaire(FORMULAIRE_VIDE);
      await charger();
    } catch {
      setErreursAjout({ url: "Ajout impossible : vérifiez votre connexion." });
    } finally {
      setEnCours(null);
    }
  }

  function ouvrirModification(extrait: ExtraitAdminView) {
    setAModifier(extrait);
    setEdition({ titre: extrait.titre, origine: extrait.origine, type: extrait.type });
    setErreursEdition({});
    setErreurEdition(null);
  }

  async function modifier(e: FormEvent) {
    e.preventDefault();
    if (!aModifier) return;
    const erreurs = collecterErreursMetadonnees(edition);
    setErreursEdition(erreurs);
    if (Object.keys(erreurs).length > 0) return;
    setEnCours(aModifier.id);
    setErreurEdition(null);
    try {
      const res = await doFetch(`${EXTRAITS_ADMIN_API_PATH}/${encodeURIComponent(aModifier.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(edition),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; fieldErrors?: AjoutEmbedErrors };
      if (res.status === 400 && body.fieldErrors) {
        setErreursEdition(body.fieldErrors);
        return;
      }
      if (!res.ok) {
        setErreurEdition(body.error ?? `Erreur ${res.status}`);
        return;
      }
      setMessage(`« ${edition.titre.trim()} » est mis à jour.`);
      setAModifier(null);
      await charger();
    } catch {
      setErreurEdition("Modification impossible : vérifiez votre connexion.");
    } finally {
      setEnCours(null);
    }
  }

  function ouvrirSuppression(extrait: ExtraitAdminView) {
    setASupprimer(extrait);
    setConfirmation("");
    setErreurSuppression(null);
  }

  async function supprimer() {
    if (!aSupprimer || !confirmationValide) return;
    const extrait = aSupprimer;
    setEnCours(extrait.id);
    try {
      const res = await doFetch(`${EXTRAITS_ADMIN_API_PATH}/${encodeURIComponent(extrait.id)}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmationTitre: confirmation }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        doublagesSupprimes?: number;
        fichiersNonSupprimes?: number;
      };
      if (!res.ok) {
        setErreurSuppression(body.error ?? `Erreur ${res.status}`);
        return;
      }
      const avertissement = body.fichiersNonSupprimes
        ? ` ${body.fichiersNonSupprimes} fichier(s) n'ont pas pu être effacés du stockage (consignés dans les journaux du serveur).`
        : "";
      setMessage(
        `« ${extrait.titre} » est supprimé définitivement, avec ${body.doublagesSupprimes ?? 0} doublage(s).${avertissement}`
      );
      setASupprimer(null);
      await charger();
    } catch {
      setErreurSuppression("Suppression impossible : vérifiez votre connexion.");
    } finally {
      setEnCours(null);
    }
  }

  function champ(nom: keyof AjoutEmbedInput, valeur: string) {
    setFormulaire((f) => ({ ...f, [nom]: valeur }));
    setErreursAjout((e) => ({ ...e, [nom]: undefined }));
  }

  return (
    <section aria-label="Catalogue" className="frm-admin">
      <div className="frm-admin-filtres frm-admin-filtres--bas">
        <Select
          label="Statut"
          value={statut}
          onChange={(e) => {
            setStatut(e.target.value);
            setPage(1);
          }}
          options={[
            { value: "", label: "Tous les statuts" },
            ...STATUTS_EXTRAIT.map((s) => ({ value: s, label: LIBELLES_STATUT_EXTRAIT[s] })),
          ]}
        />
        <Input
          label="Rechercher un titre"
          type="search"
          icon="search"
          value={recherche}
          onChange={(e) => {
            setRecherche(e.target.value);
            setPage(1);
          }}
        />
        <Button icon="link" onClick={() => setAjoutOuvert(true)} style={{ marginLeft: "auto" }}>
          Ajouter un lien YouTube / Vimeo
        </Button>
      </div>

      <p className="frm-admin-meta frm-admin-meta--texte">
        Pour publier un fichier vidéo, utilisez <a href="/import">l&apos;import</a> : en tant
        qu&apos;administrateur, il est publié sans validation.
      </p>

      {message ? <p role="status" className="alerte alerte--succes frm-alerte">{message}</p> : null}

      {donnees === null ? (
        <div aria-busy="true">
          <div className="frm-admin-squelettes" aria-hidden="true">
            <div className="squelette frm-admin-squelette" />
            <div className="squelette frm-admin-squelette" />
            <div className="squelette frm-admin-squelette" />
          </div>
          <p className="frm-admin-meta">Chargement du catalogue…</p>
        </div>
      ) : donnees.items.length === 0 ? (
        <Card>
          <p className="etat-vide frm-admin-vide">Aucun extrait ne correspond à ces critères.</p>
        </Card>
      ) : (
        // Sur téléphone, le tableau défile dans sa carte, pas la page.
        <>
        <p className="frm-admin-meta frm-table-indice">
          Faites défiler le tableau vers la droite pour voir les actions <span aria-hidden="true">→</span>
        </p>
        <Card padding="0" style={{ overflowX: "auto" }}>
          <table className="frm-table">
            <thead>
              <tr>
                <th>Titre</th>
                <th>Statut</th>
                <th>Source</th>
                <th>Ajouté le</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {donnees.items.map((e) => (
                <tr key={e.id} aria-label={e.titre}>
                  <td>
                    {e.statut === "VALIDE" ? <a href={`/extraits/${encodeURIComponent(e.id)}`}>{e.titre}</a> : e.titre}
                    <div className="frm-admin-meta">
                      {ORIGINE_LABELS[e.origine]} · {TYPE_LABELS[e.type]}
                      {e.importeur ? ` · importé par ${e.importeur.prenom} ${e.importeur.nom}` : ""}
                    </div>
                  </td>
                  <td>
                    <Badge tone={tonStatut(e.statut)} style={{ whiteSpace: "nowrap" }}>{LIBELLES_STATUT_EXTRAIT[e.statut]}</Badge>
                  </td>
                  <td>{e.source === "EMBED" ? "Lien" : "Fichier"}</td>
                  <td className="frm-table__date">{formaterDate(e.dateCreation)}</td>
                  <td className="frm-table__actions">
                    <div className="frm-admin-actions frm-admin-actions--nowrap">
                      {peutRetirer(e.statut) ? (
                        <Button size="sm" variant="secondary" disabled={enCours === e.id} onClick={() => void agir(e, "RETIRER")}>
                          Retirer
                        </Button>
                      ) : null}
                      {peutRestaurer(e.statut) ? (
                        <Button size="sm" variant="secondary" disabled={enCours === e.id} onClick={() => void agir(e, "RESTAURER")}>
                          Restaurer
                        </Button>
                      ) : null}
                      <Button size="sm" variant="secondary" disabled={enCours === e.id} onClick={() => ouvrirModification(e)}>
                        Modifier
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => window.location.assign(`/admin/scripts/${encodeURIComponent(e.id)}`)}>
                        Script
                      </Button>
                      <div className="frm-zone-danger frm-zone-danger--apres">
                        <Button size="sm" variant="danger" disabled={enCours === e.id} onClick={() => ouvrirSuppression(e)}>
                          Supprimer
                        </Button>
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        </>
      )}
      {donnees && donnees.total > 0 ? (
        <nav
          aria-label="Pagination du catalogue"
          className="frm-admin-pagination"
        >
          <Button size="sm" variant="secondary" disabled={donnees.page <= 1} onClick={() => setPage(donnees.page - 1)}>
            Précédent
          </Button>
          <span className="frm-admin-meta">
            Page {donnees.page} / {donnees.totalPages} · {donnees.total} extrait{donnees.total > 1 ? "s" : ""}
          </span>
          <Button
            size="sm"
            variant="secondary"
            disabled={donnees.page >= donnees.totalPages}
            onClick={() => setPage(donnees.page + 1)}
          >
            Suivant
          </Button>
        </nav>
      ) : null}

      <Dialog open={aModifier !== null} title="Modifier l'extrait" onClose={() => setAModifier(null)}>
        <form onSubmit={(e) => void modifier(e)} noValidate className="frm-admin-bloc">
          <Input
            label="Titre"
            value={edition.titre}
            onChange={(e) => setEdition((f) => ({ ...f, titre: e.target.value }))}
            error={erreursEdition.titre}
          />
          <Select
            label="Origine"
            value={edition.origine}
            onChange={(e) => setEdition((f) => ({ ...f, origine: e.target.value }))}
            options={[{ value: "", label: "Choisir…" }, ...ORIGINES_IMPORT.map((o) => ({ value: o, label: ORIGINE_LABELS[o] }))]}
          />
          {erreursEdition.origine ? <p role="alert" className="frm-erreur-champ">{erreursEdition.origine}</p> : null}
          <Select
            label="Type"
            value={edition.type}
            onChange={(e) => setEdition((f) => ({ ...f, type: e.target.value }))}
            options={[{ value: "", label: "Choisir…" }, ...TYPES_IMPORT.map((t) => ({ value: t, label: TYPE_LABELS[t] }))]}
          />
          {erreursEdition.type ? <p role="alert" className="frm-erreur-champ">{erreursEdition.type}</p> : null}
          {erreurEdition ? <p role="alert" className="frm-erreur-champ">{erreurEdition}</p> : null}
          <div className="frm-admin-actions frm-admin-actions--fin">
            <Button variant="ghost" onClick={() => setAModifier(null)}>
              Annuler
            </Button>
            <Button type="submit" disabled={enCours === aModifier?.id}>
              Enregistrer
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={aSupprimer !== null}
        title="Supprimer définitivement"
        onClose={() => setASupprimer(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setASupprimer(null)}>
              Annuler
            </Button>
            <Button
              variant="danger"
              disabled={!confirmationValide || enCours === aSupprimer?.id}
              onClick={() => void supprimer()}
            >
              Supprimer définitivement
            </Button>
          </>
        }
      >
        {aSupprimer ? (
          <div className="frm-admin-bloc">
            <p className="frm-admin-texte">
              <strong>Cette action est irréversible.</strong> L&apos;extrait « {aSupprimer.titre} »,
              son script, tous les doublages réalisés dessus (et leurs fichiers) et les favoris
              qui le visent seront effacés. Pour simplement le masquer, utilisez « Retirer ».
            </p>
            <Input
              label={`Tapez « ${aSupprimer.titre} » pour confirmer`}
              value={confirmation}
              onChange={(e) => {
                setConfirmation(e.target.value);
                setErreurSuppression(null);
              }}
              error={erreurSuppression ?? undefined}
            />
          </div>
        ) : null}
      </Dialog>

      <Dialog open={ajoutOuvert} title="Ajouter un lien YouTube / Vimeo" onClose={() => setAjoutOuvert(false)}>
        <form onSubmit={(e) => void ajouter(e)} noValidate className="frm-admin-bloc">
          <Input label="Titre" value={formulaire.titre} onChange={(e) => champ("titre", e.target.value)} error={erreursAjout.titre} />
          <Select
            label="Origine"
            value={formulaire.origine}
            onChange={(e) => champ("origine", e.target.value)}
            options={[{ value: "", label: "Choisir…" }, ...ORIGINES_IMPORT.map((o) => ({ value: o, label: ORIGINE_LABELS[o] }))]}
          />
          {erreursAjout.origine ? <p role="alert" className="frm-erreur-champ">{erreursAjout.origine}</p> : null}
          <Select
            label="Type"
            value={formulaire.type}
            onChange={(e) => champ("type", e.target.value)}
            options={[{ value: "", label: "Choisir…" }, ...TYPES_IMPORT.map((t) => ({ value: t, label: TYPE_LABELS[t] }))]}
          />
          {erreursAjout.type ? <p role="alert" className="frm-erreur-champ">{erreursAjout.type}</p> : null}
          <Input
            label="URL de la vidéo"
            type="url"
            placeholder="https://youtu.be/…"
            value={formulaire.url}
            onChange={(e) => champ("url", e.target.value)}
            error={erreursAjout.url}
          />
          <div className="frm-admin-actions frm-admin-actions--fin">
            <Button variant="ghost" onClick={() => setAjoutOuvert(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={enCours === "ajout"}>
              Publier le lien
            </Button>
          </div>
        </form>
      </Dialog>
    </section>
  );
}
