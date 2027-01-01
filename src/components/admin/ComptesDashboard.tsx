"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  AlerteListe,
  Chargement,
  erreurHttp,
  Pagination,
  type ErreurAffichee,
} from "@/components/admin/AdminEtats";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useGarderFocus } from "@/components/ui/useGarderFocus";
import { useHydrate } from "@/components/ui/useHydrate";
import { LIBELLES_ROLE } from "@/lib/adminRole";
import type { StatutUtilisateur } from "@/lib/authClient";
import { formaterDate } from "@/lib/catalogueAdminClient";
import {
  COMPTES_ADMIN_API_PATH,
  COMPTES_ADMIN_PATH,
  MOTIF_COMPTE_MAX,
  type ActionComptePayload,
  type CompteAdminView,
  type ComptesAdminResponse,
  type ErreurCompte,
} from "@/lib/comptesAdminClient";

/** Longueur maximale de la recherche acceptée par l'API. */
const RECHERCHE_MAX = 100;

const FILTRES: { value: "" | StatutUtilisateur; label: string }[] = [
  { value: "", label: "Tous les comptes" },
  { value: "ACTIF", label: "Actifs" },
  { value: "SUSPENDU", label: "Suspendus" },
];

function nomDe(c: CompteAdminView): string {
  return `${c.prenom} ${c.nom}`.trim() || "Compte sans nom";
}

/**
 * Comptes : recherche, filtre, suspension confirmée et réactivation. La page
 * serveur a vérifié le rôle `ADMIN` ; l'API le revérifie. `fetchImpl` : tests.
 */
export default function ComptesDashboard({ fetchImpl }: { fetchImpl?: typeof fetch }) {
  const doFetch = useMemo(() => fetchImpl ?? ((...args: Parameters<typeof fetch>) => fetch(...args)), [fetchImpl]);
  // Avant l'hydratation, le formulaire partirait en GET natif (rechargement sans
  // recherche) : l'envoi reste désactivé tant que la page n'est pas interactive.
  const pret = useHydrate();
  const [saisie, setSaisie] = useState("");
  /** Critères envoyés : un nouvel objet relance le chargement. */
  const [requete, setRequete] = useState({ q: "", statut: "", page: 1 });
  const [comptes, setComptes] = useState<ComptesAdminResponse | null>(null);
  const [erreur, setErreur] = useState<ErreurAffichee | null>(null);
  const [chargement, setChargement] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [echec, setEchec] = useState<string | null>(null);
  const [enCours, setEnCours] = useState<string | null>(null);
  const [aSuspendre, setASuspendre] = useState<CompteAdminView | null>(null);
  const [motif, setMotif] = useState("");
  const [echecDialogue, setEchecDialogue] = useState<string | null>(null);
  const dernierAppel = useRef(0);
  /** Verrou immédiat : deux clics avant le rendu n'envoient qu'une action. */
  const verrou = useRef(false);
  const zone = useGarderFocus<HTMLElement>();

  const charger = useCallback(async () => {
    const appel = ++dernierAppel.current;
    const perime = () => appel !== dernierAppel.current;
    const secours = "Impossible de charger les comptes. Vérifiez votre connexion puis réessayez.";
    setChargement(true);
    setErreur(null);
    const params = new URLSearchParams();
    if (requete.q) params.set("q", requete.q);
    if (requete.statut) params.set("statut", requete.statut);
    params.set("page", String(requete.page));
    try {
      const res = await doFetch(`${COMPTES_ADMIN_API_PATH}?${params.toString()}`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (!res.ok) {
        if (!perime()) {
          setErreur(erreurHttp(res.status, secours));
          setComptes(null);
        }
        return;
      }
      const recu = (await res.json()) as ComptesAdminResponse;
      if (!perime()) setComptes(recu);
    } catch {
      if (!perime()) {
        setErreur({ message: secours, suite: "reessayer" });
        setComptes(null);
      }
    } finally {
      if (!perime()) setChargement(false);
    }
  }, [doFetch, requete]);

  useEffect(() => {
    void charger();
  }, [charger]);

  function rechercher(e: FormEvent) {
    e.preventDefault();
    if (!pret) return;
    setMessage(null);
    setEchec(null);
    setRequete((r) => ({ ...r, q: saisie.trim(), page: 1 }));
  }

  function fermerDialogue() {
    if (verrou.current) return;
    setASuspendre(null);
  }

  async function agir(compte: CompteAdminView, payload: ActionComptePayload) {
    if (verrou.current) return;
    verrou.current = true;
    setEnCours(compte.id);
    setMessage(null);
    setEchec(null);
    setEchecDialogue(null);
    const suspension = payload.action === "SUSPENDRE";
    const signaler = suspension ? setEchecDialogue : setEchec;
    try {
      const res = await doFetch(`${COMPTES_ADMIN_API_PATH}/${encodeURIComponent(compte.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setASuspendre(null);
        setMessage(`Le compte de ${nomDe(compte)} est ${suspension ? "suspendu" : "réactivé"}.`);
        await charger();
        return;
      }
      const data = (await res.json().catch(() => ({}))) as Partial<ErreurCompte>;
      if (res.status === 404 || res.status === 409) {
        // La liste affichée n'est plus à jour : on la relit.
        setASuspendre(null);
        setEchec(data.error ?? "Ce compte a changé entre-temps. La liste a été actualisée.");
        await charger();
        return;
      }
      signaler(
        res.status === 401 || res.status === 403
          ? erreurHttp(res.status, "").message
          : (data.error ?? "L'action a échoué. Réessayez dans un instant.")
      );
    } catch {
      signaler("L'action a échoué. Vérifiez votre connexion puis réessayez.");
    } finally {
      verrou.current = false;
      setEnCours(null);
    }
  }

  function ouvrirSuspension(compte: CompteAdminView) {
    setMotif("");
    setEchecDialogue(null);
    setASuspendre(compte);
  }

  return (
    <section ref={zone} aria-label="Liste des comptes" className="frm-admin">
      <form role="search" onSubmit={rechercher} className="frm-admin-filtres frm-admin-filtres--bas">
        <Input
          type="search"
          label="Rechercher (prénom, nom ou e-mail)"
          value={saisie}
          onChange={(e) => setSaisie(e.target.value.slice(0, RECHERCHE_MAX))}
          className="adm-recherche"
        />
        <Button type="submit" variant="secondary" disabled={!pret}>
          Rechercher
        </Button>
        <Select
          label="Statut"
          value={requete.statut}
          onChange={(e) => {
            const statut = e.target.value;
            setMessage(null);
            setEchec(null);
            setRequete({ q: saisie.trim(), statut, page: 1 });
          }}
          options={FILTRES}
        />
      </form>

      {message ? (
        <p role="status" tabIndex={-1} data-focus-suite className="alerte alerte--succes frm-alerte">
          {message}
        </p>
      ) : null}
      {echec ? (
        <p role="alert" tabIndex={-1} data-focus-suite className="alerte alerte--erreur frm-alerte">
          {echec}
        </p>
      ) : null}

      {chargement ? (
        <Chargement texte="Chargement des comptes…" />
      ) : erreur ? (
        <AlerteListe erreur={erreur} retour={COMPTES_ADMIN_PATH} onReessayer={() => void charger()} />
      ) : comptes && comptes.items.length === 0 ? (
        <p className="etat-vide frm-admin-vide">
          Aucun compte ne correspond. Modifiez la recherche ou le filtre.
        </p>
      ) : (
        <ul className="frm-admin-liste">
          {comptes?.items.map((c) => (
            <Card key={c.id} as="li" variant="raised">
              <div className="frm-admin-bloc">
                <div className="frm-admin-entete">
                  <strong>{nomDe(c)}</strong>
                  <Badge tone={c.statut === "SUSPENDU" ? "danger" : "neutral"} style={{ whiteSpace: "nowrap", flexShrink: 0 }}>
                    {c.statut === "SUSPENDU" ? "Suspendu" : "Actif"}
                  </Badge>
                </div>
                <p className="frm-admin-texte">{c.email}</p>
                <p className="frm-admin-meta">
                  {LIBELLES_ROLE[c.role]} · inscrit le {formaterDate(c.dateCreation)}
                </p>
                {c.suspendable || c.statut === "SUSPENDU" ? (
                  <div className="frm-admin-actions frm-admin-actions--fin">
                    {c.statut === "SUSPENDU" ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={enCours !== null}
                        aria-label={`Réactiver le compte de ${nomDe(c)} (${c.email})`}
                        onClick={() => void agir(c, { action: "REACTIVER" })}
                      >
                        {enCours === c.id ? "Réactivation…" : "Réactiver"}
                      </Button>
                    ) : (
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={enCours !== null}
                        aria-label={`Suspendre le compte de ${nomDe(c)} (${c.email})`}
                        onClick={() => ouvrirSuspension(c)}
                      >
                        Suspendre
                      </Button>
                    )}
                  </div>
                ) : null}
              </div>
            </Card>
          ))}
        </ul>
      )}

      {comptes && comptes.total > 0 ? (
        <Pagination
          libelle="Pagination des comptes"
          page={comptes.page}
          totalPages={comptes.totalPages}
          total={comptes.total}
          unite="compte"
          onPage={(page) => {
            setMessage(null);
            setEchec(null);
            setRequete((r) => ({ ...r, page }));
          }}
        />
      ) : null}

      <Dialog
        open={aSuspendre !== null}
        title={aSuspendre ? `Suspendre le compte de ${nomDe(aSuspendre)}` : undefined}
        onClose={fermerDialogue}
        footer={
          <>
            <Button variant="ghost" disabled={enCours !== null} onClick={fermerDialogue}>
              Annuler
            </Button>
            <Button
              variant="danger"
              disabled={enCours !== null}
              onClick={() => {
                if (aSuspendre) {
                  void agir(aSuspendre, { action: "SUSPENDRE", motif: motif.trim() || undefined });
                }
              }}
            >
              {enCours !== null ? "Suspension…" : "Confirmer la suspension"}
            </Button>
          </>
        }
      >
        <p className="frm-admin-texte">
          {aSuspendre?.email} ne pourra plus se connecter tant que le compte n&apos;est pas réactivé.
        </p>
        <label htmlFor="motif-suspension" className="frm-label">
          Motif (facultatif, inscrit au journal)
        </label>
        <textarea
          id="motif-suspension"
          rows={3}
          maxLength={MOTIF_COMPTE_MAX}
          value={motif}
          onChange={(e) => setMotif(e.target.value)}
          aria-describedby="motif-suspension-aide"
          className="frm-controle frm-controle--zone"
        />
        <p id="motif-suspension-aide" className="frm-admin-meta">
          {motif.length} / {MOTIF_COMPTE_MAX} caractères
        </p>
        {echecDialogue ? (
          <p role="alert" className="alerte alerte--erreur frm-alerte">
            {echecDialogue}
          </p>
        ) : null}
      </Dialog>
    </section>
  );
}
