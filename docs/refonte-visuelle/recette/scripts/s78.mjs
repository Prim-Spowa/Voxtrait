// Voisinage de la barre haute (app.css modifié) : R8 débordement, R9 cibles tactiles, R16 première carte, R10 aria-current, à 360 px tactile
import { lancer, ctx, BASE, R, ID } from "./lib3.mjs";
const b = await lancer();
const pages = [["/bibliotheque", null], ["/connexion", null], ["/inscription", null], ["/cgu", null], ["/demande-retrait", null], ["/mon-espace", "membre"], ["/mon-espace/favoris", "membre"], ["/import", "membre"], ["/extraits/" + ID, "membre"], ["/admin/imports", "admin"], ["/admin/extraits", "admin"], ["/admin/demandes-retrait", "admin"], ["/admin/moderation", "admin"]];
let petites = 0, debord = 0;
for (const [path, st] of pages) {
  const c = await ctx(b, { w: 360, h: 640, touch: true, storage: st ? `${R}/${st}.json` : undefined }); const p = await c.newPage();
  await p.goto(BASE + path, { waitUntil: "load" }); await p.waitForTimeout(2500);
  const m = await p.evaluate(() => {
    const els = [...document.querySelectorAll("a, button, input:not([type=hidden]), select, textarea, [role=switch], [role=checkbox]")].filter((e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && !e.closest("[aria-hidden=true]") && !e.closest(".sr-only") && !(e.tagName === "A" && e.closest("p, li:not([class])") && e.parentElement.childNodes.length > 1 && e.closest("p")); });
    const pet = els.filter((e) => { const r = e.getBoundingClientRect(); return r.width < 43.5 || r.height < 43.5; }).map((e) => (e.textContent.trim().slice(0, 18) || e.getAttribute("aria-label") || e.tagName) + " " + Math.round(e.getBoundingClientRect().width) + "x" + Math.round(e.getBoundingClientRect().height));
    const art = document.querySelector("article"); const ar = art ? art.getBoundingClientRect() : null;
    return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, pet, carteHaut: ar ? Math.round(ar.top) : null, carteVisible: ar ? Math.round(Math.min(innerHeight, ar.bottom) - ar.top) : null, current: [...document.querySelectorAll("header [aria-current]")].map((e) => e.textContent.trim()), hdr: Math.round(document.querySelector("header").getBoundingClientRect().height) };
  });
  petites += m.pet.length; if (m.sw > m.cw) debord++;
  console.log(path.replace(/[a-z0-9]{20,}/, ":id"), st || "visiteur", `débord=${m.sw > m.cw ? m.sw + "/" + m.cw : "non"} barre=${m.hdr}px cibles<44=${JSON.stringify(m.pet)} aria-current=${JSON.stringify(m.current)}` + (m.carteHaut != null ? ` carte: haut y=${m.carteHaut}, visible ${m.carteVisible}px` : ""));
  await c.close();
}
console.log("TOTAL pages", pages.length, "avec débordement:", debord, "cibles sous 44 px:", petites);
await b.close();
