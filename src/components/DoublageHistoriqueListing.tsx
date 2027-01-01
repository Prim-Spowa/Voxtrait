"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import {
  AlerteAvecReessai,
  ChargementCatalogue,
  EtatVideCatalogue,
  LienBibliotheque,
  PaginationCatalogue,
  rangCascade,
} from "@/components/CatalogueEtats";
import { VideoPlayer } from "@/components/VideoPlayer";
import { DoublageShareButtons } from "@/components/DoublageShareButtons";
import {
  buildHistoriqueApiUrl,
  type DisponibiliteDoublage,
  type DoublageHistoriqueItem,
  type DoublageHistoriqueResponse,
} from "@/lib/doublageSauvegardeClient";
import {
  fetchAvecDelai,
  messagePourReponse,
  messagePourErreurReseau,
} from "@/lib/serviceIndisponibleClient";

/**
 * Listing de l'historique des doublages sauvegardés — ST 6.2 « Historique des
 * doublages », découpage en tâches point 2 : « Page frontend listant les
 * doublages avec actions associées (réutilise ST 1.2, ST 3.1, ST 3.2) ».
 *
 * Consomme `GET /api/doublages?utilisateur=me` (paginé). Pour chaque doublage :
 *  - **Rejouer** : lecteur vidéo inline réutilisant `VideoPlayer` (ST 1.2) ;
 *  - **Télécharger** : lien `download` direct vers le fichier généré (ST 3.1) —
 *    aucune re-génération, `fichierUrl?telecharger=1` ;
 *  - **Partager** : boutons de partage réutilisant `DoublageShareButtons`
 *    (ST 3.2), avec le lien public créé par
 *    `POST /api/doublages/sauvegardes/:id/partage` ;
 *  - **Doubler à nouveau** (ST 11.2) : lien vers `/extraits/:id` pour repartir
 *    de l'extrait vierge.
 *
 * `disponibilite` borne les actions : extrait retiré → Rejouer et Télécharger
 * seuls ; doublage retiré → aucune action, une mention.
 *
 * Habillage : mêmes conventions que `BibliothequeListing` (design system
 * « Doublure arcade ») — cartes à bordure dure, compteur en `Badge` mono,
 * pagination Précédent / Suivant. Les assertions de test portent sur les
 * rôles/libellés, pas sur les styles inline.
 *
 * Point d'injection pour les tests : `fetchImpl` (défaut `window.fetch`).
 */
export interface DoublageHistoriqueListingProps {
  /** `fetch` injectable (indisponible / à mocker en test). */
  fetchImpl?: typeof fetch;
}

/** Disposition interne d'une carte de doublage (l'habillage vient de `Card`). */
const CARD_BODY_STYLE = {
  display: "flex",
  flexDirection: "column" as const,
  gap: "var(--space-3)",
};

/** Date de sauvegarde en français long (« 4 septembre 2026 »). */
function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

type OpenAction = "rejouer" | "partager" | null;

function HistoriqueCard({
  item,
  rang,
  fetchImpl,
}: {
  item: DoublageHistoriqueItem;
  /** Rang dans la liste (cascade d'arrivée, M2). */
  rang: number;
  fetchImpl: typeof fetch | undefined;
}) {
  const [open, setOpen] = useState<OpenAction>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [isSharing, setIsSharing] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  // Verrou synchrone : deux clics dans le même rendu ne partent qu'une fois.
  const sharingRef = useRef(false);
  const titre = item.extraitTitre ?? "Extrait retiré";
  const disponibilite: DisponibiliteDoublage = item.disponibilite;
  const doublageRetire = disponibilite === "DOUBLAGE_RETIRE";
  // « Doubler à nouveau » (ST 11.2) et « Partager » exigent un extrait publié.
  const extraitDisponible = disponibilite === "DISPONIBLE";

  // Le lien diffusé est celui de la page publique, créé à la demande ; jamais
  // `fichierUrl`, réservé au propriétaire.
  async function partager() {
    if (open === "partager") {
      setOpen(null);
      return;
    }
    if (shareUrl) {
      setOpen("partager");
      return;
    }
    if (!fetchImpl || sharingRef.current) return;
    sharingRef.current = true;
    setIsSharing(true);
    setShareError(null);
    try {
      const res = await fetchAvecDelai(
        fetchImpl,
        `/api/doublages/sauvegardes/${encodeURIComponent(item.id)}/partage`,
        { method: "POST" }
      );
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.partage?.shareUrl) {
        setShareError(messagePourReponse(res.status, body, "Le partage a échoué."));
        return;
      }
      setShareUrl(body.partage.shareUrl);
      setOpen("partager");
    } catch (err) {
      setShareError(messagePourErreurReseau(err));
    } finally {
      sharingRef.current = false;
      setIsSharing(false);
    }
  }

  return (
    <Card as="li" variant="raised" style={{ ...CARD_BODY_STYLE, ...rangCascade(rang) }}>
      <div className="cat-hist__tete">
        <h3 className="cat-hist__titre">{titre}</h3>
        <span className="cat-hist__date">Sauvegardé le {formatDate(item.dateCreation)}</span>
      </div>

      {disponibilite !== "DISPONIBLE" && (
        <p className="cat-hist__note">
          {doublageRetire
            ? "Ce doublage a été retiré : il n'est plus disponible."
            : "L'extrait d'origine a été retiré : ce doublage ne peut plus être partagé."}
        </p>
      )}

      {!doublageRetire && (
      <div className="cat-hist__actions">
        <Button
          type="button"
          size="sm"
          icon="play"
          variant={open === "rejouer" ? "primary" : "secondary"}
          aria-pressed={open === "rejouer"}
          onClick={() => setOpen((v) => (v === "rejouer" ? null : "rejouer"))}
        >
          Rejouer
        </Button>

        {/* Téléchargement direct du fichier déjà généré (ST 3.1) — pas de
            re-génération. `<a download>` plutôt qu'un Button : c'est une
            navigation vers une ressource. */}
        <a href={`${item.fichierUrl}?telecharger=1`} download className="btn btn--secondaire btn--sm">
          <Icon name="download" size={16} />
          Télécharger
        </a>

        {/* ST 11.2 : repartir de l'extrait vierge pour en refaire un doublage.
            Distinct de « Rejouer » (qui relit le doublage sauvegardé) — libellé
            explicite pour lever l'ambiguïté. Navigation vers une page : `<a>`. */}
        {extraitDisponible && item.extraitId && (
          <a href={`/extraits/${item.extraitId}`} className="btn btn--secondaire btn--sm">
            <Icon name="mic" size={16} />
            Doubler à nouveau
          </a>
        )}

        {extraitDisponible && (
          <Button
            type="button"
            size="sm"
            icon="share-2"
            variant={open === "partager" ? "primary" : "secondary"}
            aria-pressed={open === "partager"}
            disabled={isSharing}
            onClick={() => void partager()}
          >
            {isSharing ? "Création du lien…" : "Partager"}
          </Button>
        )}
      </div>
      )}

      {shareError && (
        <p role="alert" className="cat-hist__erreur">
          {shareError}
        </p>
      )}

      {!doublageRetire && open === "rejouer" && (
        <VideoPlayer
          source="UPLOAD"
          url={item.fichierUrl}
          title={`Doublage — ${titre}`}
          poster={item.extraitThumbnail}
        />
      )}

      {extraitDisponible && open === "partager" && shareUrl && (
        <>
          <p className="cat-hist__note">
            Lien public : toute personne qui le reçoit peut voir ce doublage, sans compte.
          </p>
          <DoublageShareButtons shareUrl={shareUrl} extraitTitre={item.extraitTitre} />
        </>
      )}
    </Card>
  );
}

export default function DoublageHistoriqueListing({
  fetchImpl,
}: DoublageHistoriqueListingProps = {}) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<DoublageHistoriqueResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const doFetch = fetchImpl ?? (typeof fetch !== "undefined" ? fetch : undefined);

  const load = useCallback(
    async (signal: AbortSignal) => {
      if (!doFetch) return;
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetchAvecDelai(doFetch, buildHistoriqueApiUrl({ page }));
        const body = await res.json().catch(() => null);
        // Page changée entre-temps : réponse périmée.
        if (signal.aborted) return;
        if (!res.ok || !body) {
          setError(messagePourReponse(res.status, body, "Réessayez dans un instant."));
          return;
        }
        setData(body as DoublageHistoriqueResponse);
      } catch (err) {
        if (!signal.aborted) setError(messagePourErreurReseau(err));
      } finally {
        setIsLoading(false);
      }
    },
    [doFetch, page]
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const total = data?.pagination.total ?? 0;
  const totalPages = data?.pagination.totalPages ?? 1;

  return (
    <main className="cat-page">
      <header className="cat-page__entete entree">
        <h1>Mon historique</h1>
        {data ? <Badge>{total} {total > 1 ? "doublages" : "doublage"}</Badge> : null}
      </header>

      {error && (
        <AlerteAvecReessai onReessayer={() => void load(new AbortController().signal)}>
          Votre historique n&apos;a pas pu être chargé. {error}
        </AlerteAvecReessai>
      )}

      {isLoading && !data && <ChargementCatalogue texte="Chargement de votre historique…" liste />}

      {data && data.items.length === 0 && !isLoading && (
        <EtatVideCatalogue
          titre="Aucun doublage sauvegardé"
          icone="mic"
          action={<LienBibliotheque />}
        >
          Vos doublages sauvegardés depuis un extrait apparaîtront ici. Choisissez une scène
          dans la bibliothèque pour commencer.
        </EtatVideCatalogue>
      )}

      {data && data.items.length > 0 && (
        <ul
          role="list"
          aria-label="Historique de mes doublages"
          data-testid="historique-list"
          data-recharge={isLoading ? "" : undefined}
          className="cat-grille cat-grille--historique cascade"
        >
          {data.items.map((item, index) => (
            <HistoriqueCard key={item.id} item={item} rang={index} fetchImpl={doFetch} />
          ))}
        </ul>
      )}

      {data && totalPages > 1 && (
        <PaginationCatalogue
          label="Pagination de l'historique"
          page={page}
          pageAffichee={data.pagination.page}
          totalPages={totalPages}
          onPage={setPage}
        />
      )}
    </main>
  );
}
