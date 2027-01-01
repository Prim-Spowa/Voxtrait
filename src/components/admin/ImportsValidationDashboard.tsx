"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { useGarderFocus } from "@/components/ui/useGarderFocus";
import { VideoPlayer } from "@/components/VideoPlayer";
import {
  formaterDate,
  IMPORTS_API_PATH,
  MOTIF_REFUS_MAX,
  validerMotifRefus,
  type DecisionImport,
  type FileImportsResponse,
  type ImportEnAttenteView,
} from "@/lib/catalogueAdminClient";
import { ORIGINE_LABELS, TYPE_LABELS } from "@/types/extrait";

/**
 * File de validation des imports — ST 13.2 (US 13.2 → 13.4).
 *
 * La page serveur a vérifié le rôle ; ce composant consomme
 * `GET /api/admin/imports` et `POST /api/admin/imports/:id` (re-protégés).
 * `fetchImpl` : point d'injection pour les tests.
 */
export interface ImportsValidationDashboardProps {
  fetchImpl?: typeof fetch;
}

function formaterDuree(s: number | null): string {
  if (s == null) return "durée inconnue";
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return m > 0 ? `${m} min ${String(r).padStart(2, "0")} s` : `${r} s`;
}

export default function ImportsValidationDashboard({ fetchImpl }: ImportsValidationDashboardProps) {
  const doFetch = fetchImpl ?? fetch;
  const [items, setItems] = useState<ImportEnAttenteView[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [enCours, setEnCours] = useState<string | null>(null);
  const [refus, setRefus] = useState<ImportEnAttenteView | null>(null);
  const [motif, setMotif] = useState("");
  const [motifErreur, setMotifErreur] = useState<string | null>(null);
  const zone = useGarderFocus<HTMLElement>();

  const charger = useCallback(async () => {
    setErreur(null);
    try {
      const res = await doFetch(IMPORTS_API_PATH, { cache: "no-store" });
      if (!res.ok) throw new Error(res.status === 403 ? "Accès refusé." : `Erreur ${res.status}`);
      const body = (await res.json()) as FileImportsResponse;
      setItems(body.items);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Chargement impossible.");
      setItems([]);
    }
  }, [doFetch]);

  useEffect(() => {
    void charger();
  }, [charger]);

  async function decider(item: ImportEnAttenteView, decision: DecisionImport, motifRefus?: string) {
    setEnCours(item.id);
    setMessage(null);
    try {
      const res = await doFetch(`${IMPORTS_API_PATH}/${encodeURIComponent(item.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, motif: motifRefus }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        fieldErrors?: { motif?: string };
      };
      if (res.status === 400 && body.fieldErrors?.motif) {
        setMotifErreur(body.fieldErrors.motif);
        return;
      }
      if (res.status === 409) {
        // Déjà traité par quelqu'un d'autre : on le retire de la file.
        setItems((prev) => prev?.filter((i) => i.id !== item.id) ?? null);
        setMessage(`« ${item.titre} » a déjà été traité par un autre modérateur.`);
        setRefus(null);
        return;
      }
      if (!res.ok) {
        setMessage(body.error ?? `Erreur ${res.status}`);
        return;
      }
      setItems((prev) => prev?.filter((i) => i.id !== item.id) ?? null);
      setMessage(
        decision === "PUBLIER"
          ? `« ${item.titre} » est publié dans la bibliothèque.`
          : `« ${item.titre} » a été refusé.`
      );
      setRefus(null);
    } catch {
      setMessage("Action impossible : vérifiez votre connexion.");
    } finally {
      setEnCours(null);
    }
  }

  function ouvrirRefus(item: ImportEnAttenteView) {
    setRefus(item);
    setMotif("");
    setMotifErreur(null);
  }

  function confirmerRefus() {
    if (!refus) return;
    const err = validerMotifRefus(motif);
    if (err) {
      setMotifErreur(err);
      return;
    }
    void decider(refus, "REFUSER", motif);
  }

  if (items === null) {
    return (
      <div aria-busy="true">
        <div className="frm-admin-squelettes" aria-hidden="true">
          <div className="squelette frm-admin-squelette" />
          <div className="squelette frm-admin-squelette" />
        </div>
        <p className="frm-admin-meta">Chargement de la file…</p>
      </div>
    );
  }

  return (
    <section ref={zone} aria-label="File des imports à valider" className="frm-admin">
      {erreur ? <p role="alert" className="alerte alerte--erreur frm-alerte">{erreur}</p> : null}
      {message ? <p role="status" tabIndex={-1} data-focus-suite className="alerte alerte--succes frm-alerte">{message}</p> : null}

      {items.length === 0 && !erreur ? (
        <Card>
          <p className="etat-vide frm-admin-vide">Aucun import en attente : rien à valider pour le moment.</p>
        </Card>
      ) : null}

      {items.map((item) => (
        <Card key={item.id} as="article" aria-label={item.titre}>
          <div className="deux-colonnes">
            <VideoPlayer source={item.source} url={item.urlSource} title={item.titre} />
            <div className="frm-admin-bloc frm-admin-bloc--import">
              <h2 className="frm-admin-titre">{item.titre}</h2>
              <div className="frm-admin-actions">
                <Badge>{ORIGINE_LABELS[item.origine]}</Badge>
                <Badge>{TYPE_LABELS[item.type]}</Badge>
                <Badge tone="warning">{formaterDuree(item.dureeSecondes)}</Badge>
              </div>
              <p className="frm-admin-meta">
                Importé le {formaterDate(item.dateImport)} par{" "}
                {item.importeur
                  ? `${item.importeur.prenom} ${item.importeur.nom} (${item.importeur.email})`
                  : "un compte inconnu"}
              </p>
              <p className="frm-admin-meta">
                {item.certificationDroitsLe
                  ? `Droits certifiés le ${formaterDate(item.certificationDroitsLe)}`
                  : "Certification des droits absente"}
              </p>
              <div className="frm-admin-actions frm-admin-actions--nowrap frm-admin-actions--bas">
                <Button
                  icon="check"
                  disabled={enCours === item.id}
                  onClick={() => void decider(item, "PUBLIER")}
                >
                  Publier
                </Button>
                <div className="frm-zone-danger frm-zone-danger--apres">
                  <Button
                    variant="danger"
                    icon="x"
                    disabled={enCours === item.id}
                    onClick={() => ouvrirRefus(item)}
                  >
                    Refuser
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </Card>
      ))}

      <Dialog
        open={refus !== null}
        title={refus ? `Refuser « ${refus.titre} »` : undefined}
        onClose={() => setRefus(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setRefus(null)}>
              Annuler
            </Button>
            <Button variant="danger" disabled={enCours !== null} onClick={confirmerRefus}>
              Confirmer le refus
            </Button>
          </>
        }
      >
        <label htmlFor="motif-refus" className="frm-label">
          Motif du refus (visible par l&apos;importeur)
        </label>
        <textarea
          id="motif-refus"
          value={motif}
          maxLength={MOTIF_REFUS_MAX + 50}
          rows={4}
          onChange={(e) => {
            setMotif(e.target.value);
            setMotifErreur(null);
          }}
          aria-invalid={motifErreur ? true : undefined}
          aria-describedby="motif-refus-aide"
          className="frm-controle frm-controle--zone"
        />
        <p id="motif-refus-aide" className="frm-admin-meta">
          {motif.trim().length} / {MOTIF_REFUS_MAX} caractères
        </p>
        {motifErreur ? <p role="alert" className="frm-erreur-champ">{motifErreur}</p> : null}
      </Dialog>
    </section>
  );
}
