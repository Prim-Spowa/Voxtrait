import { lancer, ctx, BASE, overflow } from "./lib.mjs";
const CAP="D:/RepoLaunch/projets/Voxtrait/docs/refonte-visuelle/recette/captures";
const b=await lancer();
// R16 anonyme et connecté, 360x640
for (const [st,nom] of [[null,"anonyme"],["membre","connecté"]]) { const c=await ctx(b,{w:360,h:640,touch:true,storage:st?`D:/RepoLaunch/recette-zoe2/${st}.json`:undefined}); const p=await c.newPage();
 await p.goto(BASE+"/bibliotheque",{waitUntil:"load"}); await p.waitForSelector("article",{timeout:30000}); await p.waitForTimeout(1500);
 const r=await p.locator("article").first().boundingBox(); console.log("R16",nom,"haut carte y=",Math.round(r.y),"visible=",Math.round(Math.min(640,r.y+r.height)-r.y),"px sur 640");
 await p.screenshot({path:`${CAP}/v2-biblio-360-${nom==="anonyme"?"anonyme":"connecte"}.png`}); await c.close(); }
// R22 badge retrait 360 et 320, clair/sombre
for (const [w,th] of [[360,"light"],[360,"dark"],[320,"light"]]) { const c=await ctx(b,{w,h:640,theme:th,touch:true,storage:"D:/RepoLaunch/recette-zoe2/admin.json"}); const p=await c.newPage();
 await p.goto(BASE+"/admin/demandes-retrait",{waitUntil:"commit"}); await p.waitForTimeout(5000);
 const m=await p.evaluate(()=>{const bd=[...document.querySelectorAll("main *")].filter(e=>/en attente/i.test(e.textContent)&&!e.children.length&&e.getBoundingClientRect().width>0).map(e=>{const r=e.getBoundingClientRect();return e.textContent.trim().slice(0,20)+" "+Math.round(r.left)+"-"+Math.round(r.right)+" tronqué="+(e.scrollWidth>e.clientWidth)});return {bd:bd.slice(0,3),debord:document.documentElement.scrollWidth>document.documentElement.clientWidth,vue:innerWidth}});
 console.log("R22",w,th,JSON.stringify(m)); await p.screenshot({path:`${CAP}/v2-admin-retrait-badge-${w}-${th}.png`}); await c.close(); }
// R23 mon espace compte avec données
{ const c=await ctx(b,{w:1280,h:900,storage:"D:/RepoLaunch/recette-zoe2/membre.json"}); const p=await c.newPage();
 await p.goto(BASE+"/mon-espace",{waitUntil:"load"}); await p.waitForTimeout(3000);
 console.log("R23 titres",JSON.stringify((await p.locator("main h1,main h2").allInnerTexts()).map(s=>s.trim())));
 await p.screenshot({path:`${CAP}/v2-mon-espace-1280.png`,fullPage:true}); await c.close(); }
await b.close();
