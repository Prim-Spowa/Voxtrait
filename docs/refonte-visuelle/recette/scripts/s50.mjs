import { lancer, ctx, BASE, shot } from "./lib.mjs";
import { execFileSync } from "node:child_process";
const id="cmy914i4600012xil0k3hsyln", ligne="cmy918nf3000cqkskehalpumt";
const orig="Quand le phare s'éteindra enfin sur la falaise, nous saurons que la tempête est passée et que nos voix portent encore loin au-delà des vagues.";
const base="Quand le phare s'éteindra enfin sur la falaise, nous saurons que la tempête est passée et que nos voix portent encore loin au-delà des vagues, et que personne ne viendra plus jamais nous demander de rendre des comptes sur cette nuit-là, ni sur la suivante, ni sur toutes les autres qui viendront ensuite sans fin.";
import { writeFileSync } from "node:fs";
const psql=(sql)=>{ writeFileSync("D:/RepoLaunch/recette-zoe2/tmp/q.sql",sql,"utf8"); return execFileSync("D:/postgres/bin/psql.exe",["-h","127.0.0.1","-p","5545","-U","fandub","-d","zoe_recette","-At","-f","D:/RepoLaunch/recette-zoe2/tmp/q.sql"],{env:{...process.env,PGPASSWORD:"fandub",PGCLIENTENCODING:"UTF8"}}); };
const tailles=(process.argv[2]||"142,146,200,260").split(",").map(Number);
const ecrans=[[1280,720,"light"],[1280,720,"dark"],[1024,720,"light"],[360,640,"light"],[360,640,"dark"],[320,640,"light"]];
const b = await lancer();
try {
for (const n of tailles) {
  const txt = n===142 ? orig : (n===146 ? orig.replace("des vagues.","des vagues, oui.") .slice(0,146) : base.slice(0,n));
  psql(`update script_lignes set texte='${txt.replace(/'/g,"''")}' where id='${ligne}'`);
  for (const [w,h,th] of ecrans) {
    const c = await ctx(b,{w,h,theme:th,touch:w<500,storage:"D:/RepoLaunch/recette-zoe2/membre.json"}); const p=await c.newPage();
    await p.goto(BASE+"/extraits/"+id,{waitUntil:"load"}); await p.waitForSelector("video",{timeout:30000}); await p.waitForTimeout(800);
    await p.getByRole("button",{name:/Activer le micro/}).click(); await p.waitForTimeout(1200);
    await p.getByRole("button",{name:/Démarrer l.enregistrement/}).click(); await p.waitForTimeout(5000);
    const m = await p.evaluate(()=>{
      const els=[...document.querySelectorAll("*")].filter(e=>!e.children.length&&e.textContent.trim().startsWith("Quand le phare"));
      els.sort((a,b)=>parseFloat(getComputedStyle(b).fontSize)-parseFloat(getComputedStyle(a).fontSize));
      const t=els[0]; if(!t) return {err:"ligne absente"};
      const r=t.getBoundingClientRect();
      const bar=document.querySelector(".stu-commandes");
      const br=bar.getBoundingClientRect(); const v=document.querySelector("video").getBoundingClientRect();
      const px=Math.round(r.left+r.width/2); const pts=[r.bottom-3, r.bottom-12].map(y=>{const e=document.elementFromPoint(px,Math.min(y,innerHeight-1)); return !!e&&(t.contains(e)||e.contains(t)&&!e.closest(".stu-commandes"))}); const couvert=!(pts[0]&&pts[1]) || r.bottom>innerHeight; return {couvert,fs:getComputedStyle(t).fontSize,texteHaut:Math.round(r.top),texteBas:Math.round(r.bottom),barreHaut:Math.round(br.top),barreBas:Math.round(br.bottom),videoHaut:Math.round(v.top),videoBas:Math.round(v.bottom),innerH:innerHeight,scrollY:Math.round(scrollY),pos:getComputedStyle(bar).position};
    });
    const ok = !m.err && !m.couvert && m.videoHaut>=0 && m.barreBas<=m.innerH+1;
    console.log(`${n} car ${w}x${h} ${th}`, JSON.stringify(m), ok?"TIENT":"MASQUÉE/HORS");
    if (n===146||n===260||n===142) await p.screenshot({path:`D:/RepoLaunch/projets/Voxtrait/docs/refonte-visuelle/recette/captures/v2-studio-prise-${n}car-${w}x${h}-${th}.png`});
    await c.close();
  }
}
} finally { psql(`update script_lignes set texte='${orig.replace(/'/g,"''")}' where id='${ligne}'`); await b.close(); }
