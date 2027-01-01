// ANO-6 : d'où vient la largeur du tableau ? colonnes, cellules les plus larges, dates sur une ligne
import { lancer, ctx, BASE, R } from "./lib3.mjs";
const b = await lancer();
for (const mode of ["données réelles (30 lignes)", "4 premières lignes"]) {
  const c = await ctx(b, { w: 360, h: 640, touch: true, storage: `${R}/admin.json` }); const p = await c.newPage();
  if (mode.startsWith("4")) await p.route("**/api/admin/extraits*", async (route) => { const rep = await route.fetch(); const corps = await rep.json(); corps.items = corps.items.slice(0, 4); await route.fulfill({ response: rep, json: corps }); });
  await p.goto(BASE + "/admin/extraits", { waitUntil: "load" }); await p.locator("table.frm-table tbody tr").first().waitFor({ timeout: 30000 }); await p.waitForTimeout(600);
  const m = await p.evaluate(() => {
    const t = document.querySelector("table.frm-table");
    const cols = [...t.querySelectorAll("th")].map((th) => th.textContent.trim() + ":" + Math.round(th.getBoundingClientRect().width));
    const larges = {};
    t.querySelectorAll("tbody tr").forEach((tr) => [...tr.children].forEach((td, i) => { const w = td.getBoundingClientRect().width; if (!larges[i] || w > larges[i].w) larges[i] = { w: Math.round(w), t: td.textContent.trim().slice(0, 50) }; }));
    const dates = [...t.querySelectorAll(".frm-table__date")].map((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getClientRects().length; });
    return { scrollWidth: t.scrollWidth, lignes: t.querySelectorAll("tbody tr").length, cols, plusLarges: larges, datesLignesTexte: [...new Set(dates)], dateWS: getComputedStyle(t.querySelector(".frm-table__date")).whiteSpace };
  });
  console.log(mode, JSON.stringify(m));
  await c.close();
}
await b.close();
