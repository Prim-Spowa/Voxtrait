"use client";

import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import {
  DEMANDES_RETRAIT_ADMIN_API_PATH,
  DEMANDES_RETRAIT_RAPPORT_API_PATH,
  STATUTS_DEMANDE_RETRAIT,
  type ActionDemandeRetrait,
  type DemandeRetraitModereView,
  type FileDemandesRetraitResponse,
  type RapportDelaisTraitement,
  type StatutDemandeRetrait,
  interpreterCibleRetrait,
} from "@/lib/demandeRetraitClient";

/**
 * Tableau de bord des demandes de retrait — ST 7.3 « Procédure
 * notice-and-takedown ». Réservé aux modérateurs (la page serveur a vérifié la
 * session et le rôle). Consomme `GET/POST /api/admin/demandes-retrait` et
 * `GET /api/admin/demandes-retrait/rapport`.
 *
 * `fetchImpl` : point d'injection pour les tests.
 */
export interface DemandesRetraitDashboardProps {
  fetchImpl?: typeof fetch;
}

/** Disposition interne d'une carte (l'habillage vient de `Card`). */
const CARD_BODY_STYLE: CSSProperties = {
  // Une longue adresse ou un long e-mail passe à la ligne.
  overflowWrap: "anywhere",
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-2)",
};

const LIBELLES_STATUT: Record<StatutDemandeRetrait, string> = {
  EN_ATTENTE: "En attente",
  TRAITEE: "Traitée (contenu retiré)",
  REJETEE: "Rejetée",
};

export function DemandesRetraitDashboard({ fetchImpl }: DemandesRetraitDashboardProps) {
  const doFetch = useMemo(
    () => fetchImpl ?? (typeof fetch !== "undefined" ? fetch.bind(globalThis) : undefined),
    [fetchImpl]
  );

  const [statut, setStatut] = useState<StatutDemandeRetrait>("EN_ATTENTE");
  const [file, setFile] = useState<FileDemandesRetraitResponse | null>(null);
  const [rapport, setRapport] = useState<RapportDelaisTraitement | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [actionEnCours, setActionEnCours] = useState<string | null>(null);
  const [commentaires, setCommentaires] = useState<Record<string, string>>({});

  const charger = useCallback(async () => {
    if (!doFetch) {
      setErreur("Le tableau de bord est indisponible.");
      setChargement(false);
      return;
    }
    setChargement(true);
    setErreur(null);
    try {
      const [fileRes, rapportRes] = await Promise.all([
        doFetch(`${DEMANDES_RETRAIT_ADMIN_API_PATH}?statut=${statut}`, {
          headers: { Accept: "application/json" },
        }),
        doFetch(DEMANDES_RETRAIT_RAPPORT_API_PATH, {
          headers: { Accept: "application/json" },
        }),
      ]);
      if (!fileRes.ok) {
        const data = (await fileRes.json().catch(() => ({}))) as { error?: string };
        setErreur(data.error ?? "Impossible de charger les demandes.");
        setFile(null);
        return;
      }
      setFile((await fileRes.json()) as FileDemandesRetraitResponse);
      if (rapportRes.ok) {
        setRapport((await rapportRes.json()) as RapportDelaisTraitement);
      }
    } catch {
      setErreur("Impossible de charger les demandes. Vérifiez votre connexion.");
      setFile(null);
    } finally {
      setChargement(false);
    }
  }, [doFetch, statut]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const agir = useCallback(
    async (action: ActionDemandeRetrait, demande: DemandeRetraitModereView) => {
      if (!doFetch) return;
      setActionEnCours(`${demande.id}:${action}`);
      setMessage(null);
      setErreur(null);
      try {
        const res = await doFetch(DEMANDES_RETRAIT_ADMIN_API_PATH, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            demandeId: demande.id,
            commentaire: commentaires[demande.id]?.trim() || undefined,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          setErreur(data.error ?? "L'action a échoué.");
          return;
        }
        setMessage(
          action === "TRAITER"
            ? "Contenu retiré et demande close."
            : "Demande rejetée."
        );
        await charger();
      } catch {
        setErreur("L'action a échoué. Vérifiez votre connexion.");
      } finally {
        setActionEnCours(null);
      }
    },
    [doFetch, charger, commentaires]
  );

  return (
    <section className="frm-admin">
      {rapport ? (
        <Card data-testid="rapport-delais" style={CARD_BODY_STYLE}>
          <strong>Délais de traitement</strong>
          <p className="frm-admin-meta">
            {rapport.total} demande{rapport.total > 1 ? "s" : ""} · {rapport.enAttente} en
            attente · {rapport.traitees} traitée{rapport.traitees > 1 ? "s" : ""} ·{" "}
            {rapport.rejetees} rejetée{rapport.rejetees > 1 ? "s" : ""}
          </p>
          <p className="frm-admin-meta">
            Délai moyen :{" "}
            {rapport.delaiMoyenHeures === null ? "—" : `${rapport.delaiMoyenHeures} h`} ·
            médian :{" "}
            {rapport.delaiMedianHeures === null ? "—" : `${rapport.delaiMedianHeures} h`} ·
            max : {rapport.delaiMaxHeures === null ? "—" : `${rapport.delaiMaxHeures} h`}
          </p>
          <p className="frm-admin-meta">
            Cible {rapport.delaiCibleHeures} h — {rapport.closesDansDelaiCible} dans les
            délais, {rapport.closesHorsDelaiCible} hors délai,{" "}
            {rapport.enAttenteHorsDelaiCible} en attente au-delà de la cible.
          </p>
        </Card>
      ) : null}

      <Select
        label="Statut"
        value={statut}
        onChange={(e) => setStatut(e.target.value as StatutDemandeRetrait)}
        options={STATUTS_DEMANDE_RETRAIT.map((s) => ({ value: s, label: LIBELLES_STATUT[s] }))}
        style={{ maxWidth: 260 }}
      />

      {message ? (
        <p role="status" className="alerte alerte--succes frm-alerte">
          {message}
        </p>
      ) : null}
      {erreur ? (
        <p role="alert" className="alerte alerte--erreur frm-alerte">
          {erreur}
        </p>
      ) : null}

      {chargement ? (
        <>
          <div className="frm-admin-squelettes" aria-hidden="true">
            <div className="squelette frm-admin-squelette" />
            <div className="squelette frm-admin-squelette" />
            <div className="squelette frm-admin-squelette" />
          </div>
          <p className="frm-admin-meta">Chargement des demandes…</p>
        </>
      ) : file && file.items.length === 0 ? (
        <p className="etat-vide frm-admin-vide">Aucune demande pour ce filtre.</p>
      ) : (
        <ul className="frm-admin-liste">
          {file?.items.map((d) => {
            const busy = actionEnCours?.startsWith(`${d.id}:`) ?? false;
            const actionnable = d.statut === "EN_ATTENTE";
            return (
              <Card
                key={d.id}
                as="li"
                variant={actionnable ? "raised" : "flat"}
                style={CARD_BODY_STYLE}
              >
                <div className="frm-admin-entete">
                  <strong>
                    {/* Le type affiché est celui qui sera réellement retiré (N1). */}
                    {(interpreterCibleRetrait(d.contenuId, d.contenuType)?.contenuType ??
                      d.contenuType) === "EXTRAIT"
                      ? "Extrait"
                      : "Doublage"}{" "}
                    · {d.contenuId}
                  </strong>
                  <Badge style={{ whiteSpace: "nowrap", flexShrink: 0 }}>{LIBELLES_STATUT[d.statut]}</Badge>
                </div>
                <p className="frm-admin-texte">
                  <strong>Œuvre :</strong> {d.oeuvre}
                </p>
                <p className="frm-admin-texte frm-admin-texte--motif">{d.motif}</p>
                <p className="frm-admin-meta">
                  {d.demandeurNom}
                  {d.demandeurOrganisation ? ` (${d.demandeurOrganisation})` : ""} ·{" "}
                  {d.demandeurEmail} · reçue le{" "}
                  {new Date(d.dateCreation).toLocaleString("fr-FR")}
                  {d.delaiTraitementHeures !== null
                    ? ` · traitée en ${d.delaiTraitementHeures} h`
                    : ""}
                </p>
                {d.commentaireTraitement ? (
                  <p className="frm-admin-meta">Note de clôture : {d.commentaireTraitement}</p>
                ) : null}
                {actionnable ? (
                  <div className="frm-admin-bloc">
                    <textarea
                      aria-label={`Commentaire de traitement pour la demande ${d.id}`}
                      placeholder="Commentaire de clôture (recommandé pour un rejet)"
                      rows={2}
                      value={commentaires[d.id] ?? ""}
                      onChange={(e) =>
                        setCommentaires((c) => ({ ...c, [d.id]: e.target.value }))
                      }
                      className="frm-controle frm-controle--zone"
                    />
                    <div className="frm-admin-actions">
                      <div className="frm-zone-danger frm-zone-danger--avant">
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          disabled={busy}
                          onClick={() => void agir("TRAITER", d)}
                        >
                          Retirer le contenu
                        </Button>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        onClick={() => void agir("REJETER", d)}
                      >
                        Rejeter la demande
                      </Button>
                    </div>
                  </div>
                ) : null}
              </Card>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default DemandesRetraitDashboard;
