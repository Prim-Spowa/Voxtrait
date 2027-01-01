import { lancer, ctx, BASE, R, mdpRecette } from "./lib3.mjs";
const b = await lancer();
for (const [mail, f] of [["membre.zoe@recette.test", "membre"], ["admin.zoe@recette.test", "admin"]]) {
  const c = await ctx(b, {}); const p = await c.newPage();
  await p.goto(BASE + "/connexion", { waitUntil: "networkidle" });
  await p.locator("input").first().fill(mail);
  await p.locator("input[type=password]").fill(mdpRecette());
  await p.keyboard.press("Enter");
  await p.waitForTimeout(3500);
  console.log(f, p.url());
  await c.storageState({ path: `${R}/${f}.json` }); await c.close();
}
await b.close();
