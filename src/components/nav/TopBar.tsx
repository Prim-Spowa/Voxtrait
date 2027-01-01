"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Switch";
import { useTheme } from "@/components/ui/useTheme";
import { LogoutButton } from "@/components/LogoutButton";
import { ACCUEIL_ADMIN_HREF } from "@/components/admin/AdminNav";
import { EVENEMENT_SESSION, type UtilisateurPublic } from "@/lib/authClient";
import { peutModerer } from "@/lib/authz";

/**
 * Port TypeScript de `components/nav/TopBar.jsx` (design system Doublure).
 *
 * Écart assumé pour US 1.1 : la recherche n'est pas dans la barre : elle vit
 * dans la colonne de filtres du listing, où elle est liée à l'état des
 * résultats (un seul champ de recherche par écran).
 *
 * ST 4.2 : la zone de droite reflète l'état de session, lu via
 * `GET /api/auth/session` au montage. Trois états : inconnu (rien affiché
 * pour éviter un clignotement « connecté → déconnecté »), anonyme (lien
 * « Se connecter »), connecté (`LogoutButton`).
 *
 * ST 10.1 : lien « Importer » (vers `/import`, ST 9.5) affiché uniquement à
 * l'état connecté, à côté du bouton thème. La route `/import` est déjà
 * protégée côté serveur par le middleware (ST 4.2, `PROTECTED_PREFIXES`) qui
 * redirige tout visiteur anonyme vers `/connexion?next=/import` — masquer le
 * lien ici n'est qu'une amélioration d'UX (évite l'aller-retour visible),
 * pas la ligne de défense.
 *
 * ST 10.2 : nom du compte connecté (`prénom nom`) affiché juste avant
 * `LogoutButton`. `nom`/`prenom` sont des chaînes non-nullables dans
 * `UtilisateurPublic`, mais les comptes créés avant ST 4.1 ont pu les
 * recevoir vides (`??  ""` côté serveur, cf. `toPublic` dans `lib/auth.ts`) :
 * repli sur l'e-mail du compte dans ce cas plutôt que d'afficher un bloc vide.
 *
 * ST 11.1 : la bascule de thème passe du bouton ad hoc (icône lune/soleil) au
 * composant `Switch` du design system, câblé sur `useTheme` — `data-theme` sur
 * `<html>` + persistance `localStorage`, partagés avec tous les écrans.
 */

const LINKS = [
  { id: "library", label: "Bibliothèque", href: "/bibliotheque" },
] as const;

/**
 * Nom à afficher pour un compte connecté : « prénom nom » si renseignés,
 * sinon repli sur l'e-mail (compte historique antérieur à ST 4.1).
 */
function nomAffiche(utilisateur: UtilisateurPublic): string {
  const complet = `${utilisateur.prenom} ${utilisateur.nom}`.trim();
  return complet || utilisateur.email;
}

/** État de session côté client : `undefined` tant que la requête n'a pas répondu. */
type SessionState = { status: "loading" } | { status: "anonymous" } | {
  status: "authenticated";
  utilisateur: UtilisateurPublic;
};

export interface TopBarProps {
  /** Page courante ; aucune par défaut (connexion, admin, mon espace…). */
  active?: (typeof LINKS)[number]["id"];
  /** `fetch` injectable pour les tests. */
  fetchImpl?: typeof fetch;
}

/** Sous 720 px, la barre passe sur deux lignes (direction §4). */
function useEcranEtroit(): boolean {
  const [etroit, setEtroit] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(max-width: 720px)");
    const suivre = () => setEtroit(media.matches);
    suivre();
    media.addEventListener("change", suivre);
    return () => media.removeEventListener("change", suivre);
  }, []);
  return etroit;
}

export function TopBar({ active, fetchImpl }: TopBarProps) {
  // Thème « mode scène » : géré par `useTheme` (data-theme sur <html> +
  // persistance localStorage, partagé entre écrans).
  const { isDark, toggle } = useTheme();
  const [session, setSession] = useState<SessionState>({ status: "loading" });

  useEffect(() => {
    const doFetch =
      fetchImpl ?? (typeof fetch !== "undefined" ? fetch.bind(globalThis) : undefined);
    if (!doFetch) return;
    let cancelled = false;

    const lireSession = () =>
      void doFetch("/api/auth/session", { headers: { Accept: "application/json" } })
        .then((res) => (res.ok ? res.json() : { utilisateur: null }))
        .then((data: { utilisateur?: UtilisateurPublic | null }) => {
          if (cancelled) return;
          setSession(
            data.utilisateur
              ? { status: "authenticated", utilisateur: data.utilisateur }
              : { status: "anonymous" }
          );
        })
        .catch(() => {
          if (!cancelled) setSession({ status: "anonymous" });
        });

    lireSession();
    // Session ouverte sans changement de page (inscription).
    window.addEventListener(EVENEMENT_SESSION, lireSession);

    return () => {
      cancelled = true;
      window.removeEventListener(EVENEMENT_SESSION, lireSession);
    };
  }, [fetchImpl]);

  const etroit = useEcranEtroit();
  const connecte = session.status === "authenticated";

  const navigation = (
    <nav aria-label="Navigation principale" className="barre-nav">
      {LINKS.map((l) => (
        <a
          key={l.id}
          href={l.href}
          className="lien-nav"
          aria-current={active === l.id ? "page" : undefined}
        >
          {l.label}
        </a>
      ))}
      {/* Confort seulement : chaque page `/admin` revérifie le rôle. */}
      {session.status === "authenticated" && peutModerer(session.utilisateur.role) && (
        <a href={ACCUEIL_ADMIN_HREF} className="lien-nav">
          Administration
        </a>
      )}
    </nav>
  );

  const outils = (
    <>
      {connecte && (
        <Button
          variant="ghost"
          size="sm"
          icon="upload"
          onClick={() => window.location.assign("/import")}
        >
          Importer
        </Button>
      )}
      <Switch checked={isDark} onChange={toggle} label="Mode scène" />
    </>
  );

  const compte = (
    <>
      {session.status === "authenticated" && (
        // ST 13.3 : le nom du compte mène à Mon espace. Sous 720 px, seul
        // l'avatar se voit ; le nom reste le nom accessible du lien.
        <a
          href="/mon-espace"
          className="compte-identite"
          title={`Mon espace — ${nomAffiche(session.utilisateur)}`}
        >
          {/* ST 11.1 : avatar de compte — initiales à défaut d'image. */}
          <Avatar
            name={nomAffiche(session.utilisateur)}
            size="md"
            aria-hidden
            style={{ background: "var(--grad-primaire)", color: "var(--text-on-accent)" }}
          />
          <span className="compte-nom">{nomAffiche(session.utilisateur)}</span>
        </a>
      )}
      {connecte && <LogoutButton variant="ghost" size="sm" />}
      {session.status === "anonymous" && (
        <Button
          variant="primary"
          size="sm"
          icon="log-in"
          onClick={() => window.location.assign("/connexion")}
        >
          Se connecter
        </Button>
      )}
    </>
  );

  return (
    <>
    <a href="#contenu" className="aller-au-contenu">
      Aller au contenu
    </a>
    <header className="barre-haute">
      <a href="/bibliotheque" className="marque">
        {/* Pas de logo : la marque est le mot-type suivi d'un point néon. */}
        <span>Doublure</span>
        <span aria-hidden="true" className="marque-point" />
      </a>

      {/* L'ordre du DOM suit l'ordre visuel, donc celui du clavier. */}
      {etroit ? (
        <>
          <div className="barre-compte">{compte}</div>
          <div className="barre-seconde">
            {navigation}
            {outils}
          </div>
        </>
      ) : (
        <>
          {navigation}
          <div className="barre-compte">
            {outils}
            {compte}
          </div>
        </>
      )}
    </header>
    {/* Cible du lien d'évitement : la tabulation reprend après la barre. */}
    <span id="contenu" tabIndex={-1} />
    </>
  );
}
