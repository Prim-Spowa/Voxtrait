// Passe 3 : copie D:\RepoLaunch\recette-zoe3, appli sur 3210, Postgres 5546, Redis 6392.
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
export const BASE = "http://localhost:3210";
export const R = "D:/RepoLaunch/recette-zoe3";
export const CAP = "D:/RepoLaunch/projets/Voxtrait/docs/refonte-visuelle/recette/captures";
export const ID = "cmy914i4600012xil0k3hsyln", LIGNE = "cmy918nf3000cqkskehalpumt";
export const ORIG = "Quand le phare s'éteindra enfin sur la falaise, nous saurons que la tempête est passée et que nos voix portent encore loin au-delà des vagues.";
export const LONG = "Quand le phare s'éteindra enfin sur la falaise, nous saurons que la tempête est passée et que nos voix portent encore loin au-delà des vagues, et que personne ne viendra plus jamais nous demander de rendre des comptes sur cette nuit-là, ni sur la suivante, ni sur toutes les autres qui viendront ensuite sans fin.";
export function psql(sql, base = "zoe_recette") {
  writeFileSync(`${R}/tmp/q.sql`, sql, "utf8");
  return execFileSync("D:/postgres/bin/psql.exe", ["-h", "127.0.0.1", "-p", "5546", "-U", "fandub", "-d", base, "-At", "-f", `${R}/tmp/q.sql`], { env: { ...process.env, PGPASSWORD: "fandub", PGCLIENTENCODING: "UTF8" } }).toString();
}
export const setLigne = (txt) => psql(`update script_lignes set texte='${txt.replace(/'/g, "''")}' where id='${LIGNE}'`);
// Texte de n caractères exactement, commençant par « Quand le phare »
export const texteDe = (n) => (n === 142 ? ORIG : LONG.slice(0, n));
export async function lancer() {
  return chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
}
export async function ctx(browser, { w = 1280, h = 720, theme = "light", touch = false, reduced = false, storage } = {}) {
  const c = await browser.newContext({
    viewport: { width: w, height: h }, colorScheme: theme, hasTouch: touch, isMobile: touch,
    reducedMotion: reduced ? "reduce" : "no-preference", permissions: ["microphone"], storageState: storage,
  });
  await c.addInitScript((t) => { try { localStorage.setItem("doublure:theme", t); } catch {} }, theme);
  return c;
}
export const overflow = (page) => page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
export { mdpRecette } from "./lib.mjs";
