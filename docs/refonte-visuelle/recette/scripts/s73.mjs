// ANO-2 : CLS à 360 px, tactile et souris, API retardée de 2 s. Usage : node s73.mjs [titre-long]
import { lancer, ctx, BASE, R, CAP, ID, psql } from "./lib3.mjs";
const TITRE = "La scène du phare (recette Zoé)";
const LONGT = "La scène du phare au bout de la jetée, quand la tempête gronde, que les vagues se brisent et que plus personne ne répond à l'appel".slice(0, 120);
const longTitre = process.argv[2] === "titre-long";
if (longTitre) psql(`update extraits set titre='${LONGT.replace(/'/g, "''")}' where id='${ID}'`);
const b = await lancer();
async function mesure(path, st, w, h, touch, delayRe, nom, rep) {
  const c = await ctx(b, { w, h, touch, storage: st ? `${R}/${st}.json` : undefined }); const p = await c.newPage();
  await p.addInitScript(() => { window.__cls = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls.push({ v: +e.value.toFixed(3), t: Math.round(e.startTime), src: (e.sources || []).map((s) => s.node?.nodeName + "." + (s.node?.className || "").toString().slice(0, 22) + ":" + Math.round(s.previousRect.y) + "→" + Math.round(s.currentRect.y) + " h" + Math.round(s.previousRect.height) + "→" + Math.round(s.currentRect.height)).slice(0, 2) }); }).observe({ type: "layout-shift", buffered: true }); });
  await p.route(delayRe, async (r) => { await new Promise((x) => setTimeout(x, 2000)); r.continue(); });
  await p.goto(BASE + path, { waitUntil: "commit" }); await p.waitForTimeout(1200);
  const sk = await p.evaluate(() => ({ squelettes: document.querySelectorAll("[class*=squelette]").length, status: [...document.querySelectorAll("[role=status]")].map((e) => e.textContent.trim().slice(0, 30)) }));
  if (rep === 1 && !longTitre) await p.screenshot({ path: `${CAP}/v3-chargement-${nom}-${touch ? "tactile" : "souris"}.png`, timeout: 20000 });
  await p.waitForTimeout(6000);
  const cls = await p.evaluate(() => window.__cls); const tot = cls.reduce((a, x) => a + x.v, 0);
  console.log(`${longTitre ? "[titre long] " : ""}${nom} ${touch ? "tactile" : "souris"} essai${rep}: CLS ${tot.toFixed(3)} squelettes=${sk.squelettes} status=${JSON.stringify(sk.status)} ${JSON.stringify(cls.slice(0, 3))}`);
  await c.close();
}
try {
  for (const touch of [false, true]) for (const rep of [1, 2]) {
    if (!longTitre) await mesure("/bibliotheque", null, 360, 640, touch, /\/api\/extraits(\?|$)/, "biblio-360", rep);
    await mesure("/extraits/" + ID, "membre", 360, 640, touch, /\/api\/extraits\/cmy/, "extrait-360", rep);
    if (!longTitre) await mesure("/mon-espace/favoris", "membre", 360, 640, touch, /\/api\/favoris/, "favoris-360", rep);
  }
  if (longTitre) await mesure("/extraits/" + ID, "membre", 1280, 720, false, /\/api\/extraits\/cmy/, "extrait-1280", 1);
} finally { if (longTitre) psql(`update extraits set titre='${TITRE}' where id='${ID}'`); await b.close(); }
