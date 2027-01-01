"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

/**
 * M5 — garde le focus dans une zone dont la commande active disparaît ou se
 * désactive après une action (sinon il retombe sur `<body>`). Il est rendu à
 * l'élément `[data-focus-suite]` de la zone, et en attendant à la zone
 * elle-même. Jamais à une commande choisie par sa position : un second Entrée
 * pourrait agir sur un autre élément. Rien n'est déplacé si le focus était
 * ailleurs.
 */
export function useGarderFocus<T extends HTMLElement = HTMLDivElement>() {
  const zone = useRef<T>(null);
  const dernier = useRef<Element | null>(null);
  const enAttente = useRef(false);

  useEffect(() => {
    function noter(evenement: FocusEvent) {
      const cible = evenement.target as Element;
      dernier.current = zone.current?.contains(cible) ? cible : null;
      if (cible !== zone.current) enAttente.current = false;
    }
    document.addEventListener("focusin", noter);
    return () => document.removeEventListener("focusin", noter);
  }, []);

  useLayoutEffect(() => {
    const boite = zone.current;
    const precedent = dernier.current;
    if (!boite || !precedent) return;

    const actif = document.activeElement;
    const perdu =
      !actif || actif === document.body
        ? !precedent.isConnected || precedent.matches(":disabled")
        : actif === precedent && precedent.matches(":disabled");
    if (!perdu && !(enAttente.current && actif === boite)) return;

    const suite = boite.querySelector<HTMLElement>("[data-focus-suite]:not(:disabled)");
    if (suite) {
      enAttente.current = false;
      suite.focus();
    } else if (perdu) {
      boite.tabIndex = -1;
      boite.focus();
      enAttente.current = true;
    }
  });

  return zone;
}
