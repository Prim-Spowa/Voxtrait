import { lancer, ctx, BASE } from "./lib.mjs";
import { execFileSync } from "node:child_process"; import { writeFileSync } from "node:fs";
const psql=(sql)=>{ writeFileSync("D:/RepoLaunch/recette-zoe2/tmp/q.sql",sql,"utf8"); execFileSync("D:/postgres/bin/psql.exe",["-h","127.0.0.1","-p","5545","-U","fandub","-d","zoe_recette","-At","-f","D:/RepoLaunch/recette-zoe2/tmp/q.sql"],{env:{...process.env,PGPASSWORD:"fandub",PGCLIENTENCODING:"UTF8"}}); };
const id="cmy914i4600012xil0k3hsyln"; const orig="La scène du phare (recette Zoé)";
const long="La scène très longue du phare au bout du monde où le gardien affronte la tempête et ses souvenirs d’enfance (extrait numéro un)";
const b = await lancer();
try { psql(`update extraits set titre='${long.replace(/'/g,"''")}' where id='${id}'`);
for (const [w,h,touch] of [[360,640,true],[1280,720,false]]) {
  const c = await ctx(b,{w,h,touch,storage:"D:/RepoLaunch/recette-zoe2/membre.json"}); const p=await c.newPage();
  await p.addInitScript(()=>{window.__cls=[];new PerformanceObserver(l=>{for(const e of l.getEntries()) if(!e.hadRecentInput) window.__cls.push({v:+e.value.toFixed(3),t:Math.round(e.startTime),src:(e.sources||[]).map(s=>s.node?.nodeName+"."+(s.node?.className||"").toString().slice(0,22)+":"+Math.round(s.previousRect.y)+"→"+Math.round(s.currentRect.y)).slice(0,3)})}).observe({type:"layout-shift",buffered:true})});
  await p.route(/\/api\/extraits\/cmy/, async r=>{ await new Promise(x=>setTimeout(x,2000)); r.continue(); });
  await p.goto(BASE+"/extraits/"+id,{waitUntil:"commit"}); await p.waitForTimeout(7000);
  const cls=await p.evaluate(()=>window.__cls); console.log("titre long",w,touch?"tactile":"souris","CLS",cls.reduce((a,x)=>a+x.v,0).toFixed(3),JSON.stringify(cls));
  await c.close(); }
} finally { psql(`update extraits set titre='${orig.replace(/'/g,"''")}' where id='${id}'`); await b.close(); }
