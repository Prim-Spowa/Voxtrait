// R5 et R6 : animations pendant la prise (survol, changement d'onglet) et en mouvement réduit.
import { lancer, ctx, BASE, R, CAP, ID, setLigne, ORIG, overflow } from "./lib3.mjs";
setLigne(ORIG);
const b = await lancer();
const noms = (p) => p.evaluate(() => [...new Set(document.getAnimations().filter((a) => a.playState === "running").map((a) => (a.animationName || "transition:" + a.transitionProperty || "?") + "@" + ((a.effect?.target?.className || a.effect?.target?.nodeName || "") + "").toString().slice(0, 28)))]);
// ---- R5 : en prise
for (const [w, h, th] of [[1280, 720, "light"], [1280, 720, "dark"], [360, 640, "light"], [360, 640, "dark"]]) {
  const c = await ctx(b, { w, h, theme: th, touch: w < 500, storage: `${R}/membre.json` }); const p = await c.newPage();
  await p.addInitScript(() => { window.__vis = []; document.addEventListener("visibilitychange", () => window.__vis.push(document.visibilityState)); });
  await p.goto(BASE + "/extraits/" + ID, { waitUntil: "load" }); await p.waitForSelector("video", { timeout: 30000 }); await p.waitForTimeout(800);
  await p.getByRole("button", { name: /Activer le micro/ }).click(); await p.waitForTimeout(1200);
  await p.getByRole("button", { name: /Démarrer l.enregistrement/ }).click(); await p.waitForTimeout(2500);
  const a0 = await noms(p);
  // survol : tous les boutons, liens, lignes du script visibles
  let n = 0;
  if (w >= 500) for (const sel of ["header a", "button", "li", "article", "a"]) for (const e of await p.locator(sel).all()) { if (await e.isVisible()) { await e.hover({ timeout: 800, force: true }).catch(() => {}); n++; } }
  const a1 = await noms(p);
  // changement d'onglet puis retour
  const p2 = await c.newPage(); await p2.goto("about:blank"); await p2.bringToFront(); await p2.waitForTimeout(1500); await p.bringToFront(); await p.waitForTimeout(1200);
  const a2 = await noms(p); const vis = await p.evaluate(() => window.__vis);
  const enCours = await p.getByRole("button", { name: /Arrêter/ }).count();
  console.log(`R5 ${w}x${h} ${th}: au repos de prise ${JSON.stringify(a0)} | après survol (${n} éléments) ${JSON.stringify(a1)} | après onglet (visibilitychange ${JSON.stringify(vis)}) ${JSON.stringify(a2)} | prise toujours en cours: ${enCours > 0}`);
  await c.close();
}
// ---- R6 : mouvement réduit, écrans + studio en prise
const sidFile = `${R}/shareid.txt`; let sid = null; try { sid = (await import("node:fs")).readFileSync(sidFile, "utf8").trim(); } catch {}
const pages = [["/bibliotheque", null], ["/connexion", null], ["/mon-espace", "membre"], ["/import", "membre"], ["/extraits/" + ID, "membre"], ["/admin/imports", "admin"]];
if (sid) pages.push(["/doublage/" + sid, null]);
for (const [w, h] of [[1280, 720], [360, 640]]) for (const [path, st] of pages) {
  const c = await ctx(b, { w, h, reduced: true, touch: w < 500, storage: st ? `${R}/${st}.json` : undefined }); const p = await c.newPage();
  await p.goto(BASE + path, { waitUntil: "load" }); await p.waitForTimeout(250);
  const m = await p.evaluate(() => ({ anims: [...new Set(document.getAnimations().filter((a) => a.playState === "running").map((a) => (a.animationName || "transition:" + a.transitionProperty) + "@" + ((a.effect?.target?.className || "") + "").toString().slice(0, 24)))], invisibles: [...document.querySelectorAll("main *")].filter((e) => getComputedStyle(e).opacity === "0" && e.getBoundingClientRect().height > 0 && getComputedStyle(e).visibility !== "hidden" && !/sr-only/.test(e.className)).length }));
  let hover = null;
  if (w >= 500) { const cart = p.locator("article").first(); if (await cart.count()) { await cart.hover(); await p.waitForTimeout(300); hover = await cart.evaluate((e) => getComputedStyle(e).transform); } }
  console.log(`R6 ${w}x${h} ${path.replace(/[a-z0-9]{20,}/, ":id")}: animations ${JSON.stringify(m.anims)} éléments à opacité 0: ${m.invisibles} survol transform: ${hover}`);
  await c.close();
}
for (const [w, h] of [[1280, 720], [360, 640]]) {
  const c = await ctx(b, { w, h, reduced: true, touch: w < 500, storage: `${R}/membre.json` }); const p = await c.newPage();
  await p.goto(BASE + "/extraits/" + ID, { waitUntil: "load" }); await p.waitForSelector("video", { timeout: 30000 });
  await p.getByRole("button", { name: /Activer le micro/ }).click(); await p.waitForTimeout(1200);
  await p.getByRole("button", { name: /Démarrer l.enregistrement/ }).click(); await p.waitForTimeout(4000);
  console.log(`R6 studio en prise ${w}x${h}, mouvement réduit: animations`, JSON.stringify(await noms(p)));
  await c.close();
}
await b.close();
