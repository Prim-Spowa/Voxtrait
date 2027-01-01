"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { validateScriptLigneInput, type ScriptLigneInput } from "@/lib/scriptClient";
import type { ScriptLigneDTO, ScriptResponse } from "@/types/script";

/**
 * Outil interne de saisie/import des lignes de script (ST 1.3
 * "Synchronisation script/dialogue", découpage en tâches, point 4).
 *
 * Deux modes complémentaires, alimentant le même lot en attente :
 * - saisie ligne à ligne (formulaire) — cas d'usage principal visé par la
 *   story ("outil interne [...] de saisie") ;
 * - import en masse (coller un tableau JSON de lignes) — cas d'usage
 *   "import" de la même tâche, pour transcrire un script entier sans repasser
 *   par le formulaire ligne à ligne.
 *
 * Le lot en attente est envoyé en un seul appel à `POST
 * /api/extraits/:id/script` (import atomique côté serveur, cf.
 * `lib/script.ts#parseScriptLignesPayload`) : soit toutes les lignes sont
 * insérées, soit aucune (erreur affichée, rien n'est perdu côté client — le
 * lot en attente n'est vidé qu'après un succès confirmé par le serveur).
 *
 * Accès réservé aux modérateurs (ST 12.1) : la page parente vérifie le rôle
 * (`exigerModerateur`) avant de rendre ce composant, et `POST
 * /api/extraits/:id/script` le revérifie côté serveur. Ce composant traite
 * néanmoins les réponses `401` / `403` (session expirée ou rôle retiré entre
 * l'ouverture de la page et l'envoi) avec un message explicite.
 */
export interface AdminScriptEditorClientProps {
  extraitId: string;
}

/** Représentation JSON attendue pour une ligne, dans le textarea d'import en masse. */
const EXEMPLE_IMPORT = JSON.stringify(
  [{ texte: "Tu ne passeras pas ce pont.", timestampDebut: 0, timestampFin: 3.2 }],
  null,
  2
);

/**
 * Message affiché quand l'envoi du lot est refusé (ST 12.1) : `401` et `403`
 * reçoivent un libellé actionnable plutôt qu'un code brut.
 */
export function messageErreurEnvoi(status: number, serverMessage?: string): string {
  if (status === 401) {
    return "Votre session a expiré : reconnectez-vous pour enregistrer le script.";
  }
  if (status === 403) {
    return "Seule l'équipe de modération peut modifier les scripts.";
  }
  return serverMessage ?? `Erreur ${status}`;
}

export function AdminScriptEditorClient({ extraitId }: AdminScriptEditorClientProps) {
  const [existing, setExisting] = useState<ScriptLigneDTO[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [texte, setTexte] = useState("");
  const [debut, setDebut] = useState("");
  const [fin, setFin] = useState("");
  const [pending, setPending] = useState<ScriptLigneInput[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const [bulkJson, setBulkJson] = useState("");
  const [bulkError, setBulkError] = useState<string | null>(null);

  const [submitState, setSubmitState] = useState<"idle" | "submitting" | "success" | "error">(
    "idle"
  );
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadExisting() {
      try {
        const res = await fetch(`/api/extraits/${encodeURIComponent(extraitId)}/script`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`Erreur ${res.status}`);
        const json: ScriptResponse = await res.json();
        setExisting(json.lignes);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setLoadError(err instanceof Error ? err.message : "Erreur inconnue");
      }
    }

    loadExisting();
    return () => controller.abort();
  }, [extraitId]);

  function addLine() {
    const candidate: ScriptLigneInput = {
      texte,
      timestampDebut: Number(debut),
      timestampFin: Number(fin),
    };
    const error = validateScriptLigneInput(candidate);
    if (error) {
      setFormError(error);
      return;
    }
    setFormError(null);
    setPending((prev) => [...prev, candidate]);
    setTexte("");
    setDebut("");
    setFin("");
  }

  function removePending(index: number) {
    setPending((prev) => prev.filter((_, i) => i !== index));
  }

  function addBulk() {
    let parsed: unknown;
    try {
      parsed = JSON.parse(bulkJson);
    } catch {
      setBulkError("JSON invalide.");
      return;
    }
    if (!Array.isArray(parsed)) {
      setBulkError("Le JSON doit être un tableau de lignes.");
      return;
    }

    const candidates: ScriptLigneInput[] = [];
    for (let i = 0; i < parsed.length; i++) {
      const entry = parsed[i] as Record<string, unknown> | null;
      const candidate: ScriptLigneInput = {
        texte: typeof entry?.texte === "string" ? entry.texte : "",
        timestampDebut: Number(entry?.timestampDebut),
        timestampFin: Number(entry?.timestampFin),
      };
      const error = validateScriptLigneInput(candidate);
      if (error) {
        setBulkError(`Ligne ${i + 1} du JSON collé : ${error}`);
        return;
      }
      candidates.push(candidate);
    }

    setBulkError(null);
    setPending((prev) => [...prev, ...candidates]);
    setBulkJson("");
  }

  async function submitPending() {
    if (pending.length === 0) return;
    setSubmitState("submitting");
    setSubmitMessage(null);
    try {
      const res = await fetch(`/api/extraits/${encodeURIComponent(extraitId)}/script`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lignes: pending }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(messageErreurEnvoi(res.status, body?.error));
      }
      setSubmitState("success");
      setSubmitMessage(`${body.inserted} ligne(s) importée(s) avec succès.`);
      setExisting((prev) => [
        ...(prev ?? []),
        ...pending.map((ligne, i) => ({ ...ligne, id: `en-attente-de-rafraichissement-${i}` })),
      ]);
      setPending([]);
    } catch (err) {
      setSubmitState("error");
      setSubmitMessage(err instanceof Error ? err.message : "Erreur inconnue");
    }
  }

  return (
    <main className="frm-colonne frm-colonne--720 frm-admin-editeur">
      <header className="frm-entete">
        <h1>
          Script — {extraitId} <span className="frm-entete__ref">(ST 1.3)</span>
        </h1>
      </header>

      <section className="frm-admin-section" aria-labelledby="script-existant">
        <h2 id="script-existant" className="frm-admin-titre">
          Script existant
        </h2>
        {loadError ? (
          <p role="alert" className="alerte alerte--erreur frm-alerte">
            Impossible de charger le script existant ({loadError}).
          </p>
        ) : existing === null ? (
          <p className="frm-admin-texte">Chargement…</p>
        ) : existing.length === 0 ? (
          <p className="frm-admin-texte">
            Aucune ligne pour cet extrait pour le moment.
          </p>
        ) : (
          <ol
            data-testid="script-existant-liste"
            className="frm-admin-lignes"
          >
            {existing.map((ligne) => (
              <li key={ligne.id}>
                <span className="frm-admin-temps">
                  {ligne.timestampDebut.toFixed(1)}s–{ligne.timestampFin.toFixed(1)}s
                </span>{" "}
                {ligne.texte}
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="frm-admin-section" aria-labelledby="saisie-ligne">
        <h2 id="saisie-ligne" className="frm-admin-titre">
          Ajouter une ligne
        </h2>
        <Input id="texte-ligne" label="Texte de la réplique" value={texte} onChange={(e) => setTexte(e.target.value)} />
        <div className="frm-deux-colonnes">
          <Input
            id="debut-ligne"
            label="Début (s)"
            type="text"
            value={debut}
            onChange={(e) => setDebut(e.target.value)}
            mono
          />
          <Input
            id="fin-ligne"
            label="Fin (s)"
            type="text"
            value={fin}
            onChange={(e) => setFin(e.target.value)}
            mono
          />
        </div>
        {formError ? (
          <p role="alert" className="frm-erreur-champ">
            {formError}
          </p>
        ) : null}
        <Button type="button" variant="secondary" onClick={addLine}>
          Ajouter à la liste d&apos;attente
        </Button>
      </section>

      <section className="frm-admin-section" aria-labelledby="import-masse">
        <h2 id="import-masse" className="frm-admin-titre">
          Importer en masse (JSON)
        </h2>
        <p className="frm-admin-texte">
          Coller un tableau JSON, ex. <code>{EXEMPLE_IMPORT}</code>
        </p>
        <label htmlFor="bulk-json" className="frm-label">
          Lignes au format JSON
        </label>
        <textarea
          id="bulk-json"
          value={bulkJson}
          onChange={(e) => setBulkJson(e.target.value)}
          className="frm-controle frm-controle--zone frm-controle--mono"
        />
        {bulkError ? (
          <p role="alert" className="frm-erreur-champ">
            {bulkError}
          </p>
        ) : null}
        <Button type="button" variant="secondary" onClick={addBulk}>
          Ajouter le lot à la liste d&apos;attente
        </Button>
      </section>

      <section className="frm-admin-section" aria-labelledby="liste-attente">
        <h2 id="liste-attente" className="frm-admin-titre">
          En attente d&apos;envoi ({pending.length})
        </h2>
        {pending.length === 0 ? (
          <p className="frm-admin-texte">Rien en attente pour l&apos;instant.</p>
        ) : (
          <ol
            data-testid="liste-attente"
            className="frm-admin-lignes"
          >
            {pending.map((ligne, i) => (
              <li key={i} className="frm-admin-ligne-attente">
                <span className="frm-admin-temps">
                  {ligne.timestampDebut.toFixed(1)}s–{ligne.timestampFin.toFixed(1)}s
                </span>
                {ligne.texte}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={`Retirer la ligne "${ligne.texte}" de la liste d'attente`}
                  onClick={() => removePending(i)}
                >
                  Retirer
                </Button>
              </li>
            ))}
          </ol>
        )}
        <Button type="button" variant="primary" disabled={pending.length === 0 || submitState === "submitting"} onClick={submitPending}>
          {submitState === "submitting" ? "Envoi…" : `Envoyer ${pending.length} ligne(s)`}
        </Button>
        {submitMessage ? (
          <p
            role={submitState === "error" ? "alert" : "status"}
            className={`alerte frm-alerte ${submitState === "error" ? "alerte--erreur" : "alerte--succes"}`}
          >
            {submitMessage}
          </p>
        ) : null}
      </section>
    </main>
  );
}

export default AdminScriptEditorClient;
