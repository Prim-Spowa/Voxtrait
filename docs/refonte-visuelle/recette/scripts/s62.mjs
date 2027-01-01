import { lancer, ctx, BASE } from "./lib.mjs";
const b=await lancer();
// R7 : ordre de tabulation de la barre haute connecté, 360 et 1280 (ordre du DOM vs ordre visuel)
for (const [w,h] of [[360,640],[1280,720]]) { const c=await ctx(b,{w,h,touch:w<500,storage:"D:/RepoLaunch/recette-zoe2/membre.json"}); const p=await c.newPage();
 await p.goto(BASE+"/bibliotheque",{waitUntil:"load"}); await p.waitForSelector("article",{timeout:30000}); await p.waitForTimeout(1500);
 const seq=[]; for(let i=0;i<9;i++){ await p.keyboard.press("Tab"); seq.push(await p.evaluate(()=>{const a=document.activeElement;const r=a.getBoundingClientRect();const s=getComputedStyle(a);const bx=a.closest(".champ-boite")||a;const so=getComputedStyle(bx);return (a.getAttribute("aria-label")||a.textContent||a.tagName).trim().slice(0,18)+"@"+Math.round(r.left)+","+Math.round(r.top)+(r.top<0||r.bottom>innerHeight?" HORS":"")+" contour="+(so.outlineStyle!=="none"?so.outlineWidth:"aucun")})); }
 console.log("R7",w,JSON.stringify(seq)); await c.close(); }
// R12 longueurs de texte
{ const c=await ctx(b,{w:360,h:640}); const p=await c.newPage(); for (const [path,att] of [["/cgu",1720],["/demande-retrait",887],["/connexion",349]]) { await p.goto(BASE+path,{waitUntil:"load"}); await p.waitForTimeout(1500); const t=await p.locator("main").innerText(); console.log("R12",path,"longueur",t.length,"attendu",att, "titre onglet:",await p.title()); } await c.close(); }
await b.close();
