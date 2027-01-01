// ANO-2 : barre haute, hauteur dès le premier rendu, 360 et 1280 px, visiteur et connecté
import { lancer, ctx, BASE, R, CAP } from "./lib3.mjs";
const b = await lancer();
for (const [w, h] of [[360, 640], [1280, 720]]) for (const st of [null, "membre"]) for (const touch of (w < 500 ? [false, true] : [false])) {
  const c = await ctx(b, { w, h, touch, storage: st ? `${R}/${st}.json` : undefined }); const p = await c.newPage();
  await p.route(/\/api\//, async (r) => { await new Promise((x) => setTimeout(x, 1500)); r.continue(); });
  await p.goto(BASE + "/bibliotheque", { waitUntil: "commit" });
  const ech = [];
  for (let i = 0; i < 100; i++) { await p.waitForTimeout(40); ech.push(await p.evaluate(() => { const hd = document.querySelector("header"); if (!hd) return null; const r = hd.getBoundingClientRect(); return { h: Math.round(r.height), rows: [...hd.querySelectorAll(":scope > *, :scope > * > *")].filter((e) => e.getBoundingClientRect().height > 0).slice(0, 0).length }; })); }
  const hs = ech.filter(Boolean).map((e) => e.h); const uniq = [...new Set(hs)];
  const prem = hs[0], last = hs[hs.length - 1];
  const ov = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, noms: [...document.querySelectorAll("header a, header button")].map((e) => e.textContent.trim().slice(0, 18)).filter(Boolean) }));
  console.log(`barre haute ${w}x${h} ${st ? "connecté" : "visiteur"} ${touch ? "tactile" : "souris"}: premier rendu ${prem}px, final ${last}px, valeurs vues ${JSON.stringify(uniq)} | débord ${ov.sw}/${ov.cw} | ${JSON.stringify(ov.noms)}`);
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${CAP}/v3-barre-haute-${w}-${st ? "connecte" : "visiteur"}${touch ? "-tactile" : ""}.png`, clip: { x: 0, y: 0, width: w, height: 160 } });
  await c.close();
}
await b.close();
