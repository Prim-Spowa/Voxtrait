// ANO-7 : studio en prise, micro simulé. Usage : node s70.mjs "40,146,260" "1280x720,1024x720,360x640,320x640" "light,dark"
import { lancer, ctx, BASE, R, CAP, ID, setLigne, texteDe, ORIG } from "./lib3.mjs";
const lens = (process.argv[2] || "40,146,260").split(",").map(Number);
const tailles = (process.argv[3] || "1280x720,1024x720,360x640,320x640").split(",").map((s) => s.split("x").map(Number));
const themes = (process.argv[4] || "light").split(",");
const b = await lancer();
try {
  for (const n of lens) {
    setLigne(texteDe(n));
    for (const th of themes) for (const [w, h] of tailles) {
      const c = await ctx(b, { w, h, theme: th, touch: w < 500, storage: `${R}/membre.json` }); const p = await c.newPage();
      await p.goto(BASE + "/extraits/" + ID, { waitUntil: "load" }); await p.waitForSelector("video", { timeout: 30000 }); await p.waitForTimeout(1000);
      const vis = (re) => p.evaluate((src) => { const r = new RegExp(src); const x = [...document.querySelectorAll("button")].find((e) => r.test(e.textContent)); if (!x) return null; const q = x.getBoundingClientRect(); return q.top >= 0 && q.bottom <= innerHeight; }, re.source);
      const micVisible = await vis(/Activer le micro/);
      await p.getByRole("button", { name: /Activer le micro/ }).click(); await p.waitForTimeout(1200);
      await p.evaluate(() => scrollTo(0, 0));
      const startVisible = await vis(/Démarrer l.enregistrement/);
      await p.getByRole("button", { name: /Démarrer l.enregistrement/ }).click();
      const S = [];
      for (let i = 0; i < 46; i++) {
        await p.waitForTimeout(250);
        S.push(await p.evaluate(() => {
          const act = document.querySelector('[data-testid="script-synchronise-ligne-active"]');
          if (!act) return { err: "ligne active absente" };
          // plus petit élément contenant tout le texte
          const r = act.getBoundingClientRect();
          const rg = document.createRange(); rg.selectNodeContents(act); const tr = rg.getBoundingClientRect();
          const bar = document.querySelector(".stu-commandes").getBoundingClientRect();
          const v = document.querySelector("video").getBoundingClientRect();
          const stop = [...document.querySelectorAll("button")].find((x) => /Arrêter/.test(x.textContent + (x.getAttribute("aria-label") || "")));
          const sr = stop ? stop.getBoundingClientRect() : null;
          const hit = (x, y) => document.elementFromPoint(Math.min(Math.max(x, 0), innerWidth - 1), Math.min(Math.max(y, 0), innerHeight - 1));
          const stopOk = !!sr && sr.top >= 0 && sr.bottom <= innerHeight && sr.left >= 0 && sr.right <= innerWidth && (() => { const e = hit(sr.left + sr.width / 2, sr.top + sr.height / 2); return !!e && (stop.contains(e) || e.contains(stop)); })();
          // texte coupé par un ancêtre
          let clip = false; for (let e = act.parentElement; e && e !== document.body; e = e.parentElement) { const o = getComputedStyle(e); if (/(hidden|auto|scroll|clip)/.test(o.overflow + o.overflowY)) { const er = e.getBoundingClientRect(); if (tr.bottom > er.bottom + 1 || tr.top < er.top - 1) clip = true; } }
          const cx = tr.left + tr.width / 2; const e1 = hit(cx, tr.bottom - 3); const couvert = !(e1 && (act.contains(e1) || e1.contains(act)) && !e1.closest(".stu-commandes"));
          const suiv = document.querySelector(".stu-suivante"); const sv = suiv ? suiv.getBoundingClientRect() : null;
          return { t: act.textContent.trim().slice(0, 14), len: act.textContent.trim().length, fs: parseFloat(getComputedStyle(act).fontSize), tTop: Math.round(tr.top), tBot: Math.round(tr.bottom), barTop: Math.round(bar.top), barBot: Math.round(bar.bottom), vTop: Math.round(v.top), vBot: Math.round(v.bottom), vL: Math.round(v.left), vW: Math.round(v.width), vH: Math.round(v.height), stopOk, clip, couvert, scrollY: Math.round(scrollY), sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, innerH: innerHeight, suivH: sv ? Math.round(sv.height) : null, suivVis: !!sv && sv.height > 0 && getComputedStyle(suiv).visibility !== "hidden" && getComputedStyle(suiv).display !== "none" };
        }));
        if (i === 18 && S[S.length - 1].len > 100 || (i === 18 && n === 40)) await p.screenshot({ path: `${CAP}/v3-studio-prise-${n}car-${w}x${h}-${th}.png` });
      }
      const ok = S.filter((s) => !s.err);
      const longues = ok.filter((s) => s.t.startsWith("Quand le"));
      const aff = longues.length ? longues : ok;
      const pire = (k, f) => f(...aff.map((s) => s[k]));
      const marge = Math.min(...aff.map((s) => Math.min(s.barTop - s.tBot, s.innerH - s.barBot > -1 ? 999 : -1)));
      const bad = aff.filter((s) => s.couvert || s.clip || !s.stopOk || s.tBot > s.barTop || s.tTop < 0 || s.vTop < 0 || s.vBot > s.innerH || s.sw > s.cw);
      // saut de la vidéo sur tous les échantillons
      const jv = (k) => Math.max(...ok.map((s) => s[k])) - Math.min(...ok.map((s) => s[k]));
      const actives = [...new Set(ok.map((s) => s.t))];
      console.log(`${n}car ${w}x${h} ${th} | repos(scrollY=0): micro visible=${micVisible} démarrer visible=${startVisible} | ech=${ok.length} longues=${longues.length} repliques=${JSON.stringify(actives)} | marge texte/barre min=${marge} fs=${pire("fs", Math.min)}..${pire("fs", Math.max)} | vidéo saut: top ${jv("vTop")} left ${jv("vL")} w ${jv("vW")} h ${jv("vH")} | défilement auto page: ${Math.max(...ok.map((s) => s.scrollY))}px | suiv visible: ${ok.filter((s) => s.suivVis).length}/${ok.length} | ${bad.length ? "NON CONFORME " + JSON.stringify(bad[0]) : "TOUT VISIBLE"}`);
      await c.close();
    }
  }
} finally { setLigne(ORIG); await b.close(); }
