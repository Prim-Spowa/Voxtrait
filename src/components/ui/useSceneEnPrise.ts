"use client";

import { useLayoutEffect, type RefObject } from "react";

/**
 * Pendant la prise, partage la hauteur de la fenêtre entre la vidéo, le
 * prompteur (`[data-scene]`) et la barre de prise : la réplique active doit se
 * lire entière sans défiler. La mesure porte sur la réplique la plus longue du
 * script (cf. `.stu-gabarit`), donc rien ne change de taille d'une réplique à
 * l'autre. Présentation seulement : la prise et la synchro n'en dépendent pas.
 */

const POLICE_MIN = 16;
/** Vidéo gardée à cette taille au moins avant de réduire le texte. */
const VIDEO_MIN_PX = 135;
const VIDEO_MIN_PART = 0.25;
/** En dernier recours (fenêtre trop basse), le texte passe avant la vidéo. */
const VIDEO_PLANCHER_PX = 60;

export interface Repartition {
  /** Taille de la réplique active, en px. */
  police: number;
  /** La réplique suivante reste-t-elle affichée ? */
  suivante: boolean;
  /** Hauteur laissée à la vidéo, en px. */
  video: number;
}

/**
 * La vidéo rétrécit d'abord ; puis la réplique suivante s'efface ; puis le
 * texte diminue par paliers de 2 px, jamais sous 16 px.
 */
export function repartirHauteur({
  disponible,
  videoNaturelle,
  videoMin,
  police,
  hauteurTexte,
}: {
  disponible: number;
  videoNaturelle: number;
  videoMin: number;
  police: number;
  /** Hauteur de tout ce qui accompagne la vidéo, pour un réglage donné. */
  hauteurTexte: (police: number, suivante: boolean) => number;
}): Repartition {
  const min = Math.min(videoMin, videoNaturelle);
  let taille = police;
  for (;;) {
    let reste = 0;
    for (const suivante of [true, false]) {
      reste = disponible - hauteurTexte(taille, suivante);
      if (reste >= min) return { police: taille, suivante, video: Math.min(videoNaturelle, reste) };
    }
    if (taille <= POLICE_MIN) {
      const plancher = Math.min(VIDEO_PLANCHER_PX, videoNaturelle);
      return { police: taille, suivante: false, video: Math.max(plancher, reste) };
    }
    taille = Math.max(POLICE_MIN, taille - 2);
  }
}

const px = (valeur: string) => parseFloat(valeur) || 0;

function liberer(scene: HTMLElement) {
  delete scene.dataset.prise;
  delete scene.dataset.sansSuivante;
  scene.style.removeProperty("--stu-police");
  const image = scene.querySelector<HTMLElement>(".stu-scene");
  image?.style.removeProperty("max-width");
  image?.style.removeProperty("margin-inline");
}

function ajuster(scene: HTMLElement, barre: HTMLElement, marge: number) {
  // L'image seule : sous une vidéo embarquée, la rangée de commandes reste.
  const image = scene.querySelector<HTMLElement>(".stu-scene");
  if (!image) return;
  liberer(scene);
  scene.dataset.prise = "";

  const replique = scene.querySelector<HTMLElement>(".stu-gabarit, .stu-repliques > p");
  // Sans script, le texte n'a pas à rétrécir.
  const police = replique ? px(getComputedStyle(replique).fontSize) : POLICE_MIN;
  const naturelle = image.offsetHeight;
  const ecart = barre.parentElement ? px(getComputedStyle(barre.parentElement).rowGap) : 0;

  const regler = (taille: number, suivante: boolean) => {
    if (taille < police) scene.style.setProperty("--stu-police", `${taille}px`);
    else scene.style.removeProperty("--stu-police");
    if (suivante) delete scene.dataset.sansSuivante;
    else scene.dataset.sansSuivante = "";
  };

  const resultat = repartirHauteur({
    disponible: window.innerHeight - marge - barre.offsetHeight - ecart,
    videoNaturelle: naturelle,
    videoMin: Math.max(VIDEO_MIN_PX, window.innerHeight * VIDEO_MIN_PART),
    police,
    hauteurTexte: (taille, suivante) => {
      regler(taille, suivante);
      return scene.offsetHeight - image.offsetHeight;
    },
  });
  regler(resultat.police, resultat.suivante);

  if (resultat.video < naturelle) {
    image.style.maxWidth = `${Math.floor((resultat.video * 16) / 9)}px`;
    image.style.marginInline = "auto";
  }
}

export function useSceneEnPrise(barreRef: RefObject<HTMLElement | null>, enPrise: boolean) {
  useLayoutEffect(() => {
    if (!enPrise) return;
    const barre = barreRef.current;
    const scene = barre?.parentElement?.querySelector<HTMLElement>("[data-scene]");
    if (!barre || !scene) return;

    // La scène est amenée en haut si elle ne tient pas entre la barre haute et
    // la barre de prise. Sans défilement doux ; le focus reste sur « Arrêter ».
    function placer() {
      if (!barre || !scene) return;
      const marge =
        px(getComputedStyle(document.documentElement).scrollPaddingTop) +
        px(getComputedStyle(scene).scrollMarginTop);
      ajuster(scene, barre, marge);
      const limite = window.innerHeight - barre.offsetHeight;
      const { top, bottom } = scene.getBoundingClientRect();
      if (top < marge || bottom > limite) {
        scene.scrollIntoView?.({ block: "start", behavior: "instant" });
        // Fenêtre trop basse pour tout montrer : le bas du texte prime.
        const depasse = scene.querySelector(".stu-scene")
          ? scene.getBoundingClientRect().bottom - limite
          : 0;
        if (depasse > 0) window.scrollBy?.({ top: depasse, behavior: "instant" });
      }
    }

    placer();
    // La barre grandit (vidéo en pause…) ou la fenêtre change : on recalcule.
    let hauteurBarre = barre.offsetHeight;
    const observateur =
      typeof ResizeObserver === "function"
        ? new ResizeObserver(() => {
            if (barre.offsetHeight === hauteurBarre) return;
            hauteurBarre = barre.offsetHeight;
            placer();
          })
        : null;
    observateur?.observe(barre);
    window.addEventListener("resize", placer);

    return () => {
      observateur?.disconnect();
      window.removeEventListener("resize", placer);
      liberer(scene);
    };
  }, [barreRef, enPrise]);
}
