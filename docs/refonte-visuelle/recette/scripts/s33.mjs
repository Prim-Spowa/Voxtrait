import { lancer, ctx, BASE } from "./lib.mjs";
const CAP="D:/RepoLaunch/projets/Voxtrait/docs/refonte-visuelle/recette/captures";
const b = await lancer();
async function mesure(path,st,w,h,delayRe,nom){
  const c = await ctx(b,{w,h,storage:st?`D:/RepoLaunch/recette-zoe2/${st}.json`:undefined}); const p=await c.newPage();
  await p.addInitScript(()=>{window.__cls=[];new PerformanceObserver(l=>{for(const e of l.getEntries()) if(!e.hadRecentInput) window.__cls.push({v:+e.value.toFixed(3),t:Math.round(e.startTime),src:(e.sources||[]).map(s=>s.node?.nodeName+"."+(s.node?.className||"").toString().slice(0,25)+":"+Math.round(s.previousRect.y)+"→"+Math.round(s.currentRect.y)+" h"+Math.round(s.previousRect.height)+"→"+Math.round(s.currentRect.height)).slice(0,3)})}).observe({type:"layout-shift",buffered:true})});
  await p.route(delayRe, async r=>{ await new Promise(x=>setTimeout(x,2000)); r.continue(); });
  await p.goto(BASE+path,{waitUntil:"commit"}); await p.waitForTimeout(1200);
  const sk = await p.evaluate(()=>({squelettes:document.querySelectorAll("[class*=squelette]").length,status:[...document.querySelectorAll("[role=status]")].map(e=>e.textContent.trim().slice(0,40)),busy:document.querySelectorAll("[aria-busy=true]").length}));
  await p.screenshot({path:`${CAP}/chargement-${nom}.png`,timeout:20000});
  await p.waitForTimeout(6000);
  const cls=await p.evaluate(()=>window.__cls); const tot=cls.reduce((a,x)=>a+x.v,0);
  console.log(nom,"squelettes",JSON.stringify(sk),"CLS total",tot.toFixed(3),JSON.stringify(cls.slice(0,4)));
  await c.close();
}
await mesure("/bibliotheque",null,1280,720,/\/api\/extraits(\?|$)/,"biblio-1280");
await mesure("/bibliotheque",null,360,640,/\/api\/extraits(\?|$)/,"biblio-360");
await mesure("/extraits/cmy914i4600012xil0k3hsyln","membre",1280,720,/\/api\/extraits\/cmy/,"extrait-1280");
await mesure("/extraits/cmy914i4600012xil0k3hsyln","membre",360,640,/\/api\/extraits\/cmy/,"extrait-360");
await mesure("/mon-espace/favoris","membre",360,640,/\/api\/favoris/,"favoris-360");
await b.close();
