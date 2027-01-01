import { lancer, ctx, BASE } from "./lib.mjs";
const b=await lancer(); const c=await ctx(b,{w:1280,h:800,storage:"D:/RepoLaunch/recette-zoe2/membre.json"}); const p=await c.newPage();
await p.goto(BASE+"/bibliotheque",{waitUntil:"load"}); await p.waitForSelector("article"); await p.waitForTimeout(2500);
const f=()=>p.locator("article").first().getByRole("button",{name:/favori/i}).first();
const an=async()=>{await p.waitForTimeout(60);return p.evaluate(()=>document.getAnimations().map(a=>a.animationName||"-"))};
console.log("départ",await f().getAttribute("aria-pressed"));
if(await f().getAttribute("aria-pressed")==="true"){await f().click();await p.waitForTimeout(1500);console.log("retiré ->",await f().getAttribute("aria-pressed"));}
await f().click(); const a1=await an(); await p.waitForTimeout(1200); console.log("AJOUT: pressed",await f().getAttribute("aria-pressed"),"animations",JSON.stringify(a1.filter(x=>x!=="-")));
await f().click(); const a2=await an(); await p.waitForTimeout(1200); console.log("RETRAIT: pressed",await f().getAttribute("aria-pressed"),"animations",JSON.stringify(a2.filter(x=>x!=="-")));
await b.close();
