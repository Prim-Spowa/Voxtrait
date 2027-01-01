import { lancer, ctx, BASE } from "./lib.mjs";
const CAP="D:/RepoLaunch/projets/Voxtrait/docs/refonte-visuelle/recette/captures";
const b = await lancer();
for (const th of ["light","dark"]) {
  const c = await ctx(b,{w:360,h:640,theme:th,touch:true,storage:"D:/RepoLaunch/recette-zoe2/admin.json"}); const p=await c.newPage();
  await p.goto(BASE+"/admin/extraits",{waitUntil:"commit"}); await p.waitForTimeout(5000);
  const row=p.locator("main tbody tr").nth(3); await row.scrollIntoViewIfNeeded();
  const t=await p.evaluate(()=>{const tb=document.querySelector("main table"); const lh=(e)=>Math.round(e.getBoundingClientRect().height/(parseFloat(getComputedStyle(e).lineHeight)||18));
    const dates=[...tb.querySelectorAll("td,time")].filter(e=>/novembre|décembre|octobre/.test(e.textContent)&&!e.children.length).slice(0,3).map(e=>e.textContent.trim()+" lignes≈"+lh(e)+" nowrap="+getComputedStyle(e).whiteSpace);
    return {dates, entetes:[...tb.querySelectorAll("th")].map(h=>h.textContent.trim()+":"+Math.round(h.getBoundingClientRect().width))}});
  console.log(th,JSON.stringify(t));
  await p.screenshot({path:`${CAP}/v2-admin-extraits-tableau-360-${th}.png`});
  const sc=p.locator("main table").first().locator("xpath=..");
  await sc.evaluate(e=>e.scrollLeft=e.scrollWidth); await p.waitForTimeout(300);
  await p.screenshot({path:`${CAP}/v2-admin-extraits-tableau-360-${th}-droite.png`});
  await c.close();
}
await b.close();
