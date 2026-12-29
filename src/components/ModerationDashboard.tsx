"use client";

import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { useGarderFocus } from "@/components/ui/useGarderFocus";
import {
  contenuEstRetire,
  MODERATION_API_PATH,
  STATUTS_SIGNALEMENT,
  TRIS_FILE_MODERATION,
  type ActionModeration,
  type ContenuModereView,
  type FileModerationResponse,
  type SignalementModereView,
  type StatutSignalement,
  type TriFileModeration,
} from "@/lib/moderationClient";

/**
 * Dashboard de modération — ST 7.2 « Dashboard de modération », découpage en
 * tâches points 2 et 3 : listing des signalements + actions (rejeter, retirer
 * le contenu, suspendre le compte).
 *
 * Composant client : la page serveur (`/admin/moderation`) a déjà vérifié la
 * session **et le rôle** (`exigerModerateur`) ; ce composant consomme
 * `GET/POST /api/admin/moderation` (re-protégés côté serveur).
 *
 * Filtres/tri (ST 7.2, points d'attention : « prévoir des filtres/tri par
 * ancienneté pour prioriser ») : statut + tri ancienneté/récence.
 *
 * `fetchImpl` : point d'injection pour les tests (même convention que
 * `SignalerButton`, ST 7.1).
 */
export interface ModerationDashboardProps {
  fetchImpl?: typeof fetch;
}

/** Disposition interne d'une carte de signalement (l'habillage vient de `Card`). */
const CARD_BODY_STYLE: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-3)",
};

const META_STYLE: CSSProperties = {
  fontSize: "var(--text-caption)",
  color: "var(--text-muted)",
};

const URL_EMBED_AUTORISEE = /^https:\/\/(www\.youtube\.com\/embed|player\.vimeo\.com\/video)\//;

const LIBELLES_STATUT: Record<StatutSignalement, string> = {
  EN_ATTENTE: "En attente",
  RETENU: "Retenu",
  REJETE: "Rejeté",
};

const LIBELLES_TRI: Record<TriFileModeration, string> = {
  ANCIENNETE: "Plus anciens d'abord",
  RECENCE: "Plus récents d'abord",
};

/**
 * Aperçu du contenu signalé : état (retiré / introuvable), titre, auteur et, à
 * la demande, l'extrait ou le doublage lui-même (pas de lecture automatique :
 * la file peut compter vingt cartes).
 */
function ApercuContenu({
  contenu,
  ouvert,
  onBasculer,
}: {
  contenu: ContenuModereView | null;
  ouvert: boolean;
  onBasculer: () => void;
}) {
  if (!contenu) {
    return (
      <p role="note" style={{ ...META_STYLE, margin: 0 }}>
        Contenu introuvable : il a été supprimé. Aucun aperçu disponible.
      </p>
    );
  }
  const retire = contenuEstRetire(contenu);
  // `urlSource` d'un lien externe est déjà une URL d'intégration ; on ne
  // l'insère dans une iframe que si elle vise YouTube ou Vimeo.
  const urlEmbed =
    contenu.apercu?.source === "EMBED" && URL_EMBED_AUTORISEE.test(contenu.apercu.url)
      ? contenu.apercu.url
      : null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
      <p style={{ margin: 0 }}>
        <strong>{contenu.titre ?? "Sans titre"}</strong>
        {retire ? <Badge>Déjà retiré</Badge> : null}
      </p>
      <p style={{ ...META_STYLE, margin: 0 }}>
        {contenu.auteur
          ? `Auteur du contenu : ${contenu.auteur.nom}${contenu.auteur.suspendu ? " (compte suspendu)" : ""}`
          : "Auteur du contenu inconnu"}
        {retire ? " · ce contenu n'est plus en ligne" : ""}
      </p>
      {contenu.apercu ? (
        <>
          <div>
            <Button type="button" variant="ghost" size="sm" onClick={onBasculer}>
              {ouvert ? "Masquer l'aperçu" : "Voir l'aperçu"}
            </Button>
          </div>
          {ouvert ? (
            contenu.apercu.source === "EMBED" ? (
              urlEmbed ? (
                <iframe
                  title={`Aperçu de ${contenu.titre ?? "l'extrait"}`}
                  src={urlEmbed}
                  allowFullScreen
                  style={{ width: "100%", maxWidth: 480, aspectRatio: "16 / 9", border: 0 }}
                />
              ) : (
                <p role="note" style={META_STYLE}>
                  Aperçu indisponible : lien non reconnu.
                </p>
              )
            ) : (
              <video
                controls
                preload="none"
                src={contenu.apercu.url}
                style={{ width: "100%", maxWidth: 480 }}
              />
            )
          ) : null}
        </>
      ) : (
        <p style={{ ...META_STYLE, margin: 0 }}>Aucun aperçu disponible pour ce contenu.</p>
      )}
    </div>
  );
}

export function ModerationDashboard({ fetchImpl }: ModerationDashboardProps) {
  const doFetch = useMemo(
    () => fetchImpl ?? (typeof fetch !== "undefined" ? fetch.bind(globalThis) : undefined),
    [fetchImpl]
  );

  const [statut, setStatut] = useState<StatutSignalement>("EN_ATTENTE");
  const [tri, setTri] = useState<TriFileModeration>("ANCIENNETE");
  const [file, setFile] = useState<FileModerationResponse | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [actionEnCours, setActionEnCours] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const zone = useGarderFocus<HTMLElement>();
  /** Signalement dont la suspension attend une confirmation explicite. */
  const [aConfirmer, setAConfirmer] = useState<string | null>(null);
  const [apercus, setApercus] = useState<Set<string>>(new Set());

  const basculerApercu = useCallback((id: string) => {
    setApercus((prev) => {
      const suite = new Set(prev);
      if (suite.has(id)) suite.delete(id);
      else suite.add(id);
      return suite;
    });
  }, []);

  const charger = useCallback(async () => {
    if (!doFetch) {
      setErreur("Le dashboard est indisponible.");
      setChargement(false);
      return;
    }
    setChargement(true);
    setErreur(null);
    try {
      const params = new URLSearchParams({ statut, tri });
      const res = await doFetch(`${MODERATION_API_PATH}?${params.toString()}`, {
        headers: { Accept: "application/json" },
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setErreur(data.error ?? "Impossible de charger la file de modération.");
        setFile(null);
        return;
      }
      setFile((await res.json()) as FileModerationResponse);
    } catch {
      setErreur("Impossible de charger la file de modération. Vérifiez votre connexion.");
      setFile(null);
    } finally {
      setChargement(false);
    }
  }, [doFetch, statut, tri]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const agir = useCallback(
    async (
      action: ActionModeration,
      signalement: SignalementModereView
    ) => {
      if (!doFetch) return;
      setActionEnCours(`${signalement.id}:${action}`);
      setMessage(null);
      setErreur(null);

      // Le compte à suspendre n'est jamais envoyé : le serveur le déduit de
      // l'auteur du contenu signalé (et non du signaleur).
      const body = { action, signalementId: signalement.id };

      try {
        const res = await doFetch(MODERATION_API_PATH, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          setErreur(data.error ?? "L'action a échoué.");
          return;
        }
        setAConfirmer(null);
        setMessage("Décision enregistrée.");
        await charger();
      } catch {
        setErreur("L'action a échoué. Vérifiez votre connexion.");
      } finally {
        setActionEnCours(null);
      }
    },
    [doFetch, charger]
  );

  return (
    <section
      ref={zone}
      style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)", width: "100%" }}
    >
      <div style={{ display: "flex", gap: "var(--space-3)", flexWrap: "wrap" }}>
        <Select
          label="Statut"
          value={statut}
          onChange={(e) => setStatut(e.target.value as StatutSignalement)}
          options={STATUTS_SIGNALEMENT.map((s) => ({ value: s, label: LIBELLES_STATUT[s] }))}
        />
        <Select
          label="Tri"
          value={tri}
          onChange={(e) => setTri(e.target.value as TriFileModeration)}
          options={TRIS_FILE_MODERATION.map((t) => ({ value: t, label: LIBELLES_TRI[t] }))}
        />
      </div>

      {message ? (
        <p role="status" tabIndex={-1} data-focus-suite style={{ color: "var(--state-success, green)", margin: 0 }}>
          {message}
        </p>
      ) : null}
      {erreur ? (
        <p role="alert" tabIndex={-1} data-focus-suite style={{ color: "var(--state-danger)", margin: 0 }}>
          {erreur}
        </p>
      ) : null}

      {chargement ? (
        <p style={META_STYLE}>Chargement de la file…</p>
      ) : file && file.items.length === 0 ? (
        <p style={META_STYLE}>Aucun signalement pour ce filtre.</p>
      ) : (
        <ul
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "flex",
            flexDirection: "column",
            gap: "var(--space-3)",
          }}
        >
          {file?.items.map((s) => {
            const busy = actionEnCours?.startsWith(`${s.id}:`) ?? false;
            const actionnable = s.statut === "EN_ATTENTE";
            return (
              <Card
                key={s.id}
                as="li"
                variant={actionnable ? "raised" : "flat"}
                style={CARD_BODY_STYLE}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-3)", alignItems: "center" }}>
                  <strong>
                    {s.contenuType === "EXTRAIT" ? "Extrait" : "Doublage"} · {s.contenuId}
                  </strong>
                  <Badge>{LIBELLES_STATUT[s.statut]}</Badge>
                </div>
                <p style={{ margin: 0 }}>{s.motif}</p>
                <p style={META_STYLE}>
                  Signalé le {new Date(s.dateCreation).toLocaleString("fr-FR")} ·{" "}
                  {s.nombreSignalementsContenu} signalement
                  {s.nombreSignalementsContenu > 1 ? "s" : ""} sur ce contenu · signalé par{" "}
                  {s.auteurId ? `le compte ${s.auteurId}` : "un visiteur anonyme"}
                </p>
                <ApercuContenu
                  contenu={s.contenu}
                  ouvert={apercus.has(s.id)}
                  onBasculer={() => basculerApercu(s.id)}
                />
                {actionnable ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
                    <div style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap" }}>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        onClick={() => void agir("REJETER", s)}
                      >
                        Rejeter
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        disabled={busy || s.contenu === null}
                        onClick={() => void agir("RETIRER_CONTENU", s)}
                      >
                        Retirer le contenu
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        disabled={busy || !s.contenu?.auteur}
                        onClick={() => setAConfirmer(s.id)}
                      >
                        Suspendre le compte
                      </Button>
                    </div>
                    {!s.contenu?.auteur ? (
                      <p style={META_STYLE}>
                        {s.contenu === null
                          ? "Contenu introuvable : il n'y a pas de compte à suspendre."
                          : "L'auteur de ce contenu est inconnu : suspension indisponible."}
                      </p>
                    ) : null}
                    {aConfirmer === s.id && s.contenu?.auteur ? (
                      <div
                        role="group"
                        aria-label="Confirmer la suspension"
                        style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}
                      >
                        <p style={{ margin: 0 }}>
                          Suspendre le compte de <strong>{s.contenu.auteur.nom}</strong>, auteur du
                          contenu signalé
                          {s.contenu.auteur.suspendu ? " (déjà suspendu)" : ""} ? Le compte qui a
                          envoyé le signalement n&apos;est pas concerné.
                        </p>
                        <div style={{ display: "flex", gap: "var(--space-2)" }}>
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            disabled={busy}
                            onClick={() => void agir("SUSPENDRE_COMPTE", s)}
                          >
                            Confirmer la suspension de {s.contenu.auteur.nom}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={busy}
                            onClick={() => setAConfirmer(null)}
                          >
                            Annuler
                          </Button>
                        </div>
                      </div>
                    ) : null}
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

export default ModerationDashboard;
