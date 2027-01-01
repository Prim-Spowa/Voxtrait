import { chromium } from "@playwright/test";
export const BASE = "http://localhost:3200";
export const CAP = "D:/RepoLaunch/projets/Voxtrait/docs/refonte-visuelle/recette/captures";
export async function lancer(opts = {}) {
  const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
  return browser;
}
export async function ctx(browser, { w = 1280, h = 720, theme = "light", touch = false, reduced = false, storage } = {}) {
  const c = await browser.newContext({
    viewport: { width: w, height: h }, colorScheme: theme, hasTouch: touch, isMobile: touch,
    reducedMotion: reduced ? "reduce" : "no-preference", permissions: ["microphone"], storageState: storage,
  });
  await c.addInitScript((t) => { try { localStorage.setItem("doublure:theme", t); } catch {} }, theme);
  return c;
}
export async function overflow(page) {
  return page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, bsw: document.body.scrollWidth }));
}
export async function shot(page, name, full = true) {
  await page.screenshot({ path: `${CAP}/${name}.png`, fullPage: full });
}
export function mdpRecette() {
  const v = process.env.RECETTE_MDP;
  if (!v) throw new Error("Variable d'environnement RECETTE_MDP absente : définissez le mot de passe des comptes de recette avant de lancer ce script.");
  return v;
}
