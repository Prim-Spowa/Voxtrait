import { lancer, ctx, BASE, overflow } from "./lib.mjs";
const CAP="D:/RepoLaunch/projets/Voxtrait/docs/refonte-visuelle/recette/captures";
const S=(f)=>`D:/RepoLaunch/recette-zoe2/${f}.json`;
const b = await lancer();
// ANO-3 + ANO-4 : barre haute connecté
for (const [w,h,th] of [[360,640,"light"],[360,640,"dark"],[1280,720,"light"],[320,640,"light"]]) {
  const c = await ctx(b,{w,h,theme:th,touch:w<500,storage:S("membre")}); const p=await c.newPage();
  await p.goto(BASE+"/bibliotheque",{waitUntil:"load"}); await p.waitForSelector("article",{timeout:30000}); await p.waitForTimeout(1500);
  const m = await p.evaluate(()=>{
    const hd=document.querySelector("header"); const r=hd.getBoundingClientRect();
    const tops=new Set([...hd.querySelectorAll("a,button,[role=switch],label,input")].filter(e=>e.getBoundingClientRect().height>0).map(e=>Math.round(e.getBoundingClientRect().top/6)));
    const sw=document.querySelector("[role=switch],input[type=checkbox]"); const lab=sw?.closest("label")||sw;
    const rs=sw.getBoundingClientRect(), rl=lab.getBoundingClientRect();
    const els=[...hd.querySelectorAll("a,button,[role=switch],label")].filter(e=>e.getBoundingClientRect().height>0).map(e=>{const q=e.getBoundingClientRect();return (e.getAttribute("aria-label")||e.textContent||e.tagName).trim().slice(0,16)+" "+Math.round(q.width)+"x"+Math.round(q.height)+"@"+Math.round(q.left)+","+Math.round(q.top)});
    return {hauteurBarre:Math.round(r.height),rangees:tops.size,interrupteur:Math.round(rs.width)+"x"+Math.round(rs.height),zoneLabel:Math.round(rl.width)+"x"+Math.round(rl.height),els,nom:sw.getAttribute("aria-label")||(lab.textContent||"").trim().slice(0,20),overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth};
  });
  console.log("BARRE",w,th,JSON.stringify(m));
  await p.screenshot({path:`${CAP}/v2-barre-haute-${w}-${th}.png`});
  await c.close();
}
// ANO-5 + ANO-6 : admin à 360
for (const [w,h,th] of [[360,640,"light"],[360,640,"dark"]]) {
  const c = await ctx(b,{w,h,theme:th,touch:true,storage:S("admin")}); const p=await c.newPage();
  await p.goto(BASE+"/admin/imports",{waitUntil:"commit"}); await p.waitForTimeout(5000);
  const m=await p.evaluate(()=>{ const bt=[...document.querySelectorAll("main button")].filter(x=>/^(Refuser|Publier)/.test(x.textContent.trim())).map(x=>{const r=x.getBoundingClientRect(),s=getComputedStyle(x);return x.textContent.trim()+" "+Math.round(r.width)+"x"+Math.round(r.height)+"@"+Math.round(r.left)+","+Math.round(r.top)+" bg="+s.backgroundColor+" col="+s.color+" bord="+s.borderColor});
    return {boutons:bt.slice(0,4),overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth}});
  console.log("IMPORTS",w,th,JSON.stringify(m));
  const bt=p.getByRole("button",{name:/^Refuser/}).first(); if(await bt.count()) await bt.scrollIntoViewIfNeeded();
  await p.screenshot({path:`${CAP}/v2-admin-imports-${w}-${th}.png`});
  await p.goto(BASE+"/admin/extraits",{waitUntil:"commit"}); await p.waitForTimeout(5000);
  const t=await p.evaluate(()=>{ const tb=document.querySelector("main table"); const card=tb?.parentElement; const badges=[...document.querySelectorAll("main td [class*=badge],main td span")].filter(e=>/attente|publi|refus|retir/i.test(e.textContent)&&!e.children.length).slice(0,4).map(e=>{const r=e.getBoundingClientRect();return e.textContent.trim().slice(0,30)+" x"+Math.round(r.left)+"-"+Math.round(r.right)+" tronqué="+(e.scrollWidth>e.clientWidth)});
    return {tableau:tb?Math.round(tb.getBoundingClientRect().width):null,carte:card?Math.round(card.getBoundingClientRect().width):null,carteScroll:card?card.scrollWidth:null,vue:innerWidth,pageDebord:document.documentElement.scrollWidth>document.documentElement.clientWidth,badges,lignes:[...document.querySelectorAll("main tbody tr")].slice(0,3).map(r=>Math.round(r.getBoundingClientRect().height)),dates:[...document.querySelectorAll("main td")].filter(e=>/\d{1,2}[\/ .]\w+[\/ .]\d{2,4}|\d{2}:\d{2}/.test(e.textContent)&&!e.children.length).slice(0,2).map(e=>e.textContent.trim().slice(0,24)+" h="+Math.round(e.getBoundingClientRect().height))}});
  console.log("EXTRAITS",w,th,JSON.stringify(t));
  await p.screenshot({path:`${CAP}/v2-admin-extraits-${w}-${th}.png`});
  await c.close();
}
await b.close();
