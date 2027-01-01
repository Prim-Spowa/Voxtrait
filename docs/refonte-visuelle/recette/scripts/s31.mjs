import { lancer, ctx, BASE, overflow } from "./lib.mjs";
import fs from "node:fs";
const sid=fs.readFileSync("D:/RepoLaunch/recette-zoe2/shareid.txt","utf8").trim();
const pages=[["/bibliotheque",null],["/connexion",null],["/inscription",null],["/cgu",null],["/demande-retrait",null],["/mon-espace","membre"],["/mon-espace/historique","membre"],["/mon-espace/favoris","membre"],["/import","membre"],["/admin/imports","admin"],["/admin/extraits","admin"],["/admin/moderation","admin"],["/admin/demandes-retrait","admin"],["/extraits/cmy914i4600012xil0k3hsyln","membre"],["/doublage/"+sid,null],["/page-inexistante",null]];
const b = await lancer();
for (const [path,st] of pages) {
  const c = await ctx(b,{w:360,h:640,touch:true,storage:st?`D:/RepoLaunch/recette-zoe2/${st}.json`:undefined}); const p=await c.newPage();
  const errs=[]; p.on("pageerror",e=>errs.push(e.message.slice(0,80)));
  await p.goto(BASE+path,{waitUntil:"commit"}); await p.waitForTimeout(path.startsWith("/extraits")||path.startsWith("/admin")||path.startsWith("/doublage")?5000:3000);
  const o=await overflow(p);
  const small=await p.evaluate(()=>[...document.querySelectorAll("a[href],button,[role=button],summary,select,input[type=checkbox],input[type=radio]")].filter(e=>{const r=e.getBoundingClientRect();const s=getComputedStyle(e);if(r.width===0||r.height===0||s.visibility==="hidden")return false; if(e.closest("nextjs-portal"))return false; if(e.tagName==="INPUT"){const l=e.labels?.[0]; if(l){const lr=l.getBoundingClientRect(); return lr.width<44||lr.height<44;}} return r.width<44||r.height<44;}).map(e=>e.tagName+":"+(e.getAttribute("aria-label")||e.textContent||e.className).trim().slice(0,22)+" "+Math.round(e.getBoundingClientRect().width)+"x"+Math.round(e.getBoundingClientRect().height)));
  const cur=await p.evaluate(()=>[...document.querySelectorAll("[aria-current]")].map(e=>e.textContent.trim().slice(0,20)+"="+e.getAttribute("aria-current")));
  console.log(path,"| débordement:",o.sw>o.cw?"OUI "+o.sw:"non","| cibles<44:",small.length,small.slice(0,6).join("; "),"| aria-current:",cur.join(","),errs.length?"| ERR "+errs.join(";"):"");
  await c.close();
}
await b.close();
