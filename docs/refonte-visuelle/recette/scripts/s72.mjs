import { lancer, ctx, BASE } from "./lib3.mjs";
const b = await lancer();
for (const reduced of [true, false]) {
  const c = await ctx(b, { w: 1280, h: 720, reduced }); const p = await c.newPage();
  await p.goto(BASE + "/bibliotheque", { waitUntil: "load" });
  for (const t of [100, 250, 600, 1500, 3000]) {
    await p.waitForTimeout(t === 100 ? 100 : t - [100, 250, 600, 1500, 3000][[100, 250, 600, 1500, 3000].indexOf(t) - 1]);
    const m = await p.evaluate(() => { const z = [...document.querySelectorAll("main *")].filter((e) => getComputedStyle(e).opacity === "0" && e.getBoundingClientRect().height > 0); return { n: z.length, ex: z.slice(0, 2).map((e) => e.tagName + "." + (e.className + "").slice(0, 30)), cartes: document.querySelectorAll("article").length, squelettes: document.querySelectorAll("[class*=squelette]").length, anims: document.getAnimations().length }; });
    console.log(reduced ? "réduit" : "normal", t, "ms", JSON.stringify(m));
  }
  await c.close();
}
await b.close();
