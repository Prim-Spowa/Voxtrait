"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { useGarderFocus } from "@/components/ui/useGarderFocus";
import { Card } from "@/components/ui/Card";
import { ClipCard } from "@/components/ui/ClipCard";
import {
  AlerteAvecReessai,
  ChargementCatalogue,
  EtatVideCatalogue,
  LienBibliotheque,
  PaginationCatalogue,
  rangCascade,
} from "@/components/CatalogueEtats";
import { FavoriButton } from "@/components/FavoriButton";
import {
  buildFavorisApiUrl,
  type FavoriItem,
  type FavorisResponse,
} from "@/lib/favoriClient";
import { messagePourErreurReseau, messagePourReponse } from "@/lib/serviceIndisponibleClient";
import { TYPE_LABELS, type Origine, type TypeContenu } from "@/types/extrait";

/**
 * Listing des extraits favoris — ST 8.1 « Marquer une scène en favori »,
 * découpage en tâches point 5 : « Page `/mon-espace/favoris` réutilisant le
 * composant de listing de la bibliothèque (ST 1.1) ».
 *
 * Consomme `GET /api/favoris` (paginé). Réutilise directement `ClipCard`
 * (ST 1.1) pour chaque favori — même carte, même habillage que la
 * bibliothèque — avec un `FavoriButton` toujours à l'état « favori » : le
 * retirer ici fait disparaître l'entrée de la liste (retrait optimiste, sans
 * re-fetch de la page).
 *
 * **Extrait retiré (point d'attention ST 8.1).** Si l'extrait favorisé a été
 * retiré depuis (modération ST 7.2 ou notice-and-takedown ST 7.3),
 * `extraitStatut` (renvoyé par l'API) diffère de `VALIDE` : la carte reste
 * affichée (titre/vignette encore connus) mais porte un badge « Contenu
 * retiré » — décision prise pour ce point d'attention laissé ouvert par la
 * story (cf. `src/lib/favori.ts`, tête de fichier). Si l'extrait est
 * introuvable (`extraitTitre` `null` — suppression complète), une carte de
 * repli minimale remplace `ClipCard` (même stratégie que `HistoriqueCard`,
 * ST 6.2, pour un doublage dont l'extrait a disparu).
 *
 * Point d'injection pour les tests (même convention que
 * `DoublageHistoriqueListing`) : `fetchImpl`.
 */
export interface FavorisListingProps {
  /** `fetch` injectable (indisponible / à mocker en test). */
  fetchImpl?: typeof fetch;
}

/** Disposition interne d'une carte de repli (l'habillage vient de `Card`). */
const CARD_BODY_STYLE = {
  display: "flex",
  flexDirection: "column" as const,
  gap: "var(--space-3)",
};

/** `true` si l'extrait n'est plus au statut public (`VALIDE`). */
function estRetire(statut: string | null): boolean {
  return statut !== null && statut !== "VALIDE";
}

function FavoriCard({
  item,
  rang,
  onRetire,
  fetchImpl,
}: {
  item: FavoriItem;
  /** Rang dans la grille (cascade d'arrivée, M2). */
  rang: number;
  onRetire: (extraitId: string) => void;
  /** Propagé au `FavoriButton` (mutation de bascule) — même `fetch` injecté
   * que celui qui a chargé la page (cf. `FavorisListingProps.fetchImpl`). */
  fetchImpl?: typeof fetch;
}) {
  // Extrait introuvable (supprimé) : pas assez de données pour un `ClipCard`
  // (origine/type manquants) — carte de repli minimale, même stratégie que
  // `HistoriqueCard` (ST 6.2) pour un doublage dont l'extrait a disparu.
  if (!item.extraitTitre || !item.extraitOrigine || !item.extraitType) {
    return (
      <Card as="li" variant="raised" style={{ ...CARD_BODY_STYLE, ...rangCascade(rang) }}>
        <h3 className="cat-introuvable__titre">Extrait introuvable</h3>
        <p className="cat-introuvable__texte">
          Cet extrait a été supprimé de la bibliothèque.
        </p>
        <FavoriButton
          extraitId={item.extraitId}
          initialFavori
          fetchImpl={fetchImpl}
          onChange={(favori) => {
            if (!favori) onRetire(item.extraitId);
          }}
        />
      </Card>
    );
  }

  return (
    <li
      className={estRetire(item.extraitStatut) ? "cat-grille__item cat-retire" : "cat-grille__item"}
      style={rangCascade(rang)}
    >
      {estRetire(item.extraitStatut) ? (
        <Badge tone="warning">Contenu retiré</Badge>
      ) : null}
      <ClipCard
        title={item.extraitTitre}
        origin={item.extraitOrigine as Origine}
        kind={TYPE_LABELS[item.extraitType as TypeContenu] ?? item.extraitType}
        thumb={item.extraitThumbnail}
        source={item.extraitSource === "UPLOAD" ? "import" : "embed"}
        // ST 11.2 : rendre la carte cliquable vers la page de l'extrait
        // (`/extraits/:id`, ST 10.3) — même câblage que `BibliothequeListing`.
        // Un extrait retiré par modération (`estRetire`) garde son badge
        // « Contenu retiré » mais reste inerte : le lien mènerait à une page
        // sans lecteur ni action de doublage. La carte de repli « Extrait
        // introuvable » (extrait supprimé) est traitée plus haut, sans lien.
        href={estRetire(item.extraitStatut) ? undefined : `/extraits/${item.extraitId}`}
        actions={
          <FavoriButton
            extraitId={item.extraitId}
            initialFavori
            fetchImpl={fetchImpl}
            onChange={(favori) => {
              if (!favori) onRetire(item.extraitId);
            }}
          />
        }
      />
    </li>
  );
}

export default function FavorisListing({ fetchImpl }: FavorisListingProps = {}) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<FavorisResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const zone = useGarderFocus<HTMLElement>();

  const doFetch = fetchImpl ?? (typeof fetch !== "undefined" ? fetch : undefined);

  const load = useCallback(
    async (signal: AbortSignal) => {
      if (!doFetch) return;
      setIsLoading(true);
      setError(null);
      try {
        const res = await doFetch(buildFavorisApiUrl({ page }), { signal });
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          setError(messagePourReponse(res.status, body, "Réessayez dans un instant."));
          return;
        }
        setData((await res.json()) as FavorisResponse);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(messagePourErreurReseau(err));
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

  // Retrait optimiste : un favori retiré depuis sa propre carte disparaît
  // immédiatement de la liste affichée, sans re-fetch de la page (même geste
  // que `HistoriqueCard` n'en a pas besoin : ici on modifie `data.items`
  // directement, le total du badge suit).
  function handleRetire(extraitId: string) {
    setData((prev) => {
      if (!prev) return prev;
      const items = prev.items.filter((item) => item.extraitId !== extraitId);
      return {
        items,
        pagination: { ...prev.pagination, total: Math.max(0, prev.pagination.total - 1) },
      };
    });
  }

  const total = data?.pagination.total ?? 0;
  const totalPages = data?.pagination.totalPages ?? 1;

  return (
    <main ref={zone} className="cat-page">
      <header className="cat-page__entete entree">
        {/* Reçoit le focus quand la carte retirée disparaît. */}
        <h1 tabIndex={-1} data-focus-suite>Mes favoris</h1>
        {data ? <Badge>{total} {total > 1 ? "favoris" : "favori"}</Badge> : null}
      </header>

      {error && (
        <AlerteAvecReessai onReessayer={() => void load(new AbortController().signal)}>
          Vos favoris n&apos;ont pas pu être chargés. {error}
        </AlerteAvecReessai>
      )}

      {isLoading && !data && <ChargementCatalogue texte="Chargement de vos favoris…" />}

      {data && data.items.length === 0 && !isLoading && (
        <EtatVideCatalogue
          titre="Aucun favori pour le moment"
          icone="bookmark"
          action={<LienBibliotheque />}
        >
          Marquez une scène en favori depuis la bibliothèque pour la retrouver ici.
        </EtatVideCatalogue>
      )}

      {data && data.items.length > 0 && (
        <ul
          role="list"
          aria-label="Mes extraits favoris"
          data-testid="favoris-grid"
          data-recharge={isLoading ? "" : undefined}
          className="cat-grille cascade"
        >
          {data.items.map((item, index) => (
            <FavoriCard key={item.id} item={item} rang={index} onRetire={handleRetire} fetchImpl={doFetch} />
          ))}
        </ul>
      )}

      {data && totalPages > 1 && (
        <PaginationCatalogue
          label="Pagination des favoris"
          page={page}
          pageAffichee={data.pagination.page}
          totalPages={totalPages}
          onPage={setPage}
        />
      )}
    </main>
  );
}
