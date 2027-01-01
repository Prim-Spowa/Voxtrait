// ANO-6 : tableau d'administration des extraits
import { lancer, ctx, BASE, R, CAP } from "./lib3.mjs";
const b = await lancer();
for (const [w, touch, th] of [[360, true, "light"], [360, false, "light"], [360, true, "dark"], [320, true, "light"], [1280, false, "light"]]) {
  const c = await ctx(b, { w, h: 640, touch, theme: th, storage: `${R}/admin.json` }); const p = await c.newPage();
  await p.goto(BASE + "/admin/extraits", { waitUntil: "load" }); await p.locator("table.frm-table tbody tr").first().waitFor({ timeout: 30000 });
  await p.waitForTimeout(800);
  const m = await p.evaluate(() => {
    const t = document.querySelector("table.frm-table"); const carte = t.parentElement; const cr = carte.getBoundingClientRect();
    const badges = [...t.querySelectorAll(".badge, [class*=badge]")].filter((e) => !e.children.length);
    const bi = badges.map((e) => { const r = e.getBoundingClientRect(); const sc = e.parentElement.getBoundingClientRect(); return { txt: e.textContent.trim(), larg: Math.round(r.width), haut: Math.round(r.height), tronque: e.scrollWidth > e.clientWidth + 1 || getComputedStyle(e).textOverflow === "ellipsis", hors_cellule: r.right > sc.right + 1 }; });
    const statuts = [...new Set(bi.map((x) => x.txt))];
    const indice = document.querySelector(".frm-table-indice"); const iv = indice && getComputedStyle(indice).display !== "none";
    const dates = [...t.querySelectorAll(".frm-table__date")].map((e) => Math.round(e.getBoundingClientRect().height / (parseFloat(getComputedStyle(e).lineHeight) || 20)));
    return { tableScrollWidth: t.scrollWidth, tableOffsetWidth: t.offsetWidth, carteLarg: Math.round(cr.width), carteScroll: carte.scrollWidth > carte.clientWidth, lignes: t.querySelectorAll("tbody tr").length, statuts, badgeLong: bi.filter((x) => x.txt.length > 15).slice(0, 2), badgesTronques: bi.filter((x) => x.tronque || x.hors_cellule).length, indice: iv ? indice.textContent.trim() : "aucun", indiceVisible: iv && indice.getBoundingClientRect().top < innerHeight, datesLignes: [...new Set(dates)], debordPage: document.documentElement.scrollWidth - innerWidth };
  });
  console.log(`${w} ${touch ? "tactile" : "souris"} ${th}:`, JSON.stringify(m));
  if (w <= 360 && th === "light") {
    await p.locator("table.frm-table").scrollIntoViewIfNeeded();
    await p.screenshot({ path: `${CAP}/v3-admin-extraits-tableau-${w}-${touch ? "tactile" : "souris"}-gauche.png` });
    const apres = await p.evaluate(() => { const carte = document.querySelector("table.frm-table").parentElement; carte.scrollLeft = carte.scrollWidth; const bt = [...carte.querySelectorAll("tbody button, tbody a.btn")].slice(0, 3).map((e) => { const r = e.getBoundingClientRect(); const cr = carte.getBoundingClientRect(); return e.textContent.trim() + ":" + (r.left >= cr.left - 1 && r.right <= cr.right + 1 ? "visible" : "coupé") + " " + Math.round(r.width) + "x" + Math.round(r.height); }); return { scrollLeft: Math.round(carte.scrollLeft), boutons: bt }; });
    console.log(`   après défilement vers la droite:`, JSON.stringify(apres));
    await p.screenshot({ path: `${CAP}/v3-admin-extraits-tableau-${w}-${touch ? "tactile" : "souris"}-droite.png` });
  }
  await c.close();
}
await b.close();
