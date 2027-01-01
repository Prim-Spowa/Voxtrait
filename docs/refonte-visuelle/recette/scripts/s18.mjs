import { lancer, ctx, BASE } from "./lib.mjs";
const CAP="D:/RepoLaunch/projets/Voxtrait/docs/refonte-visuelle/recette/captures";
const id="cmy914i4600012xil0k3hsyln";
const [w,h]=[Number(process.argv[2]||1280),Number(process.argv[3]||900)];
const b = await lancer(); const c = await ctx(b,{w,h,touch:w<500,storage:"D:/RepoLaunch/recette-zoe2/membre.json"}); const p = await c.newPage();
p.on("console",m=>{if(m.type()==="error")console.log("CE",m.text().slice(0,160))});
await p.goto(BASE+"/extraits/"+id,{waitUntil:"commit"}); await p.waitForSelector("video",{timeout:20000}); await p.waitForTimeout(1500);
await p.getByRole("button",{name:/Activer le micro/}).click(); await p.waitForTimeout(1200);
await p.getByRole("button",{name:/Démarrer l'enregistrement/}).click(); await p.waitForTimeout(4500);
await p.getByRole("button",{name:/Arrêter l'enregistrement/}).click(); await p.waitForTimeout(2500);
const txt=async(n)=>console.log(n,"|",(await p.locator("main").innerText()).replace(/\n+/g," | ").slice(0,700));
await txt("après arrêt"); console.log("boutons",(await p.getByRole("button").allInnerTexts()).filter(Boolean));
await p.screenshot({path:`${CAP}/studio-apres-prise-${w}.png`,fullPage:true,timeout:20000});
const t0=Date.now();
await p.getByRole("button",{name:/Générer et télécharger/}).click();
const seen=[];
for(let i=0;i<40;i++){ await p.waitForTimeout(1000);
  const t=(await p.locator("main").innerText()).replace(/\n+/g," | "); const seg=t.slice(t.indexOf("Enregistrement terminé"),t.indexOf("LE SCRIPT"));
  if(seen[seen.length-1]!==seg){ seen.push(seg); console.log(Math.round((Date.now()-t0)/1000)+"s",seg.slice(0,300)); }
  if(/prêt|téléch|réussi/i.test(seg.replace("Générer et télécharger le doublage",""))&&i>2) break; }
console.log("anims",await p.evaluate(()=>document.getAnimations().map(a=>a.animationName)));
console.log("liens",await p.locator("main a").evaluateAll(l=>l.map(a=>a.innerText+"→"+a.getAttribute("href"))));
await p.screenshot({path:`${CAP}/studio-export-${w}.png`,fullPage:true,timeout:20000});
await b.close();
