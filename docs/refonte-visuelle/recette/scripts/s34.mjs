import { lancer, ctx, BASE } from "./lib.mjs";
const b = await lancer();
// R1 marges à 360
{ const c = await ctx(b,{w:360,h:640}); const p=await c.newPage();
  for (const path of ["/connexion","/inscription","/cgu"]) { await p.goto(BASE+path,{waitUntil:"commit"}); await p.waitForTimeout(2500);
    const m=await p.evaluate(()=>{let minL=999,minR=999; const main=document.querySelector("main")||document.body; for(const e of main.querySelectorAll("h1,h2,h3,p,label,input,button,a,ol,ul,form,div.frm-carte-auth")){const r=e.getBoundingClientRect(); if(r.width<1||r.height<1)continue; if(e.closest("nextjs-portal"))continue; if(e.matches("div.frm-carte-auth"))continue; minL=Math.min(minL,r.left); minR=Math.min(minR,innerWidth-r.right);} const card=document.querySelector(".frm-carte-auth"); const cr=card?.getBoundingClientRect(); return {minL:Math.round(minL),minR:Math.round(minR),carteG:cr?Math.round(cr.left):null,carteD:cr?Math.round(innerWidth-cr.right):null}});
    console.log("R1",path,JSON.stringify(m)); } await c.close(); }
// R6 mouvement réduit : animations en cours sur écrans, y compris survol
{ const c = await ctx(b,{w:1280,h:720,reduced:true,storage:"D:/RepoLaunch/recette-zoe2/membre.json"}); const p=await c.newPage();
  for (const path of ["/bibliotheque","/connexion","/mon-espace","/import","/extraits/cmy914i4600012xil0k3hsyln","/admin/imports"]) { await p.goto(BASE+path,{waitUntil:"commit"}); await p.waitForTimeout(250);
    const early=await p.evaluate(()=>document.getAnimations().map(a=>(a.animationName||a.transitionProperty)+":"+a.playState));
    await p.waitForTimeout(2500);
    const hid=await p.evaluate(()=>[...document.querySelectorAll("main *")].filter(e=>{const s=getComputedStyle(e);return +s.opacity<1&&+s.opacity>0&&e.getBoundingClientRect().width>0}).length);
    let hov=[]; const card=p.locator("article").first(); if(await card.count()){ await card.hover(); await p.waitForTimeout(120); hov=await card.evaluate(e=>{const t=getComputedStyle(e).transform;const img=e.querySelector("img,video,[class*=vignette]");return [t, img?getComputedStyle(img).transform:null]}); }
    console.log("R6",path,"anims à 250 ms:",JSON.stringify([...new Set(early)]),"opacités partielles:",hid,"survol carte transform:",JSON.stringify(hov)); }
  await c.close(); }
// R18 cascade : délai max + fin
{ const c = await ctx(b,{w:1280,h:720}); const p=await c.newPage();
  await p.goto(BASE+"/bibliotheque",{waitUntil:"commit"}); await p.waitForSelector("article",{timeout:20000});
  const t=await p.evaluate(()=>[...document.querySelectorAll("article")].map(a=>{const an=a.parentElement?.getAnimations?.().concat(a.getAnimations())||[];const x=a.parentElement.getAnimations?a.parentElement.getAnimations():[];const all=[...a.getAnimations(),...x].filter(q=>q.animationName==="dbl-entree");return all.map(q=>{const tm=q.effect.getComputedTiming();return Math.round(tm.delay+tm.duration)})[0]??null}));
  console.log("R18 fin max par carte (ms)",Math.max(...t.filter(x=>x!=null)),"nb mesurées",t.filter(x=>x!=null).length,"/",t.length); await c.close(); }
await b.close();
