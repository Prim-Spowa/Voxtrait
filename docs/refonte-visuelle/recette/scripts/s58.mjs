import { lancer, ctx, BASE } from "./lib.mjs";
const lumf=`const lum=(r,g,b)=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4};return .2126*f(r)+.7152*f(g)+.0722*f(b)};const cr=(a,b)=>{const [x,y]=a>b?[a,b]:[b,a];return (x+0.05)/(y+0.05)};`;
const b=await lancer();
for (const [th,touch] of [["light",false],["dark",false],["light",true]]) { const c=await ctx(b,{w:touch?360:1280,h:900,theme:th,touch}); const p=await c.newPage();
 await p.goto(BASE+"/bibliotheque",{waitUntil:"load"}); await p.waitForSelector("article"); await p.waitForTimeout(2500);
 const art=p.locator("article").first(); await art.scrollIntoViewIfNeeded(); if(!touch){await art.hover(); await p.waitForTimeout(800);}
 const t=art.locator(".clip-appel").first();
 const op=await t.evaluate(e=>getComputedStyle(e).opacity); const col=await t.evaluate(e=>getComputedStyle(e).color);
 await t.evaluate(e=>{e.style.setProperty("color","transparent","important")}); const buf=await t.screenshot();
 const w=await p.evaluate(async([b64,col])=>{ const lum=(r,g,b)=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4};return .2126*f(r)+.7152*f(g)+.0722*f(b)};const cr=(a,b)=>{const [x,y]=a>b?[a,b]:[b,a];return (x+0.05)/(y+0.05)}; const cv0=document.createElement("canvas");cv0.width=cv0.height=1;const g0=cv0.getContext("2d");g0.fillStyle="#000";g0.fillStyle=col;g0.fillRect(0,0,1,1);const rgb=g0.getImageData(0,0,1,1).data;
   const bm=await createImageBitmap(new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],{type:"image/png"}));const cv=document.createElement("canvas");cv.width=bm.width;cv.height=bm.height;const g=cv.getContext("2d",{willReadFrequently:true});g.drawImage(bm,0,0);const d=g.getImageData(0,0,bm.width,bm.height).data;const tl=lum(rgb[0],rgb[1],rgb[2]);let w=99;const ins=4;for(let y=ins;y<bm.height-ins;y++)for(let x=ins;x<bm.width-ins;x++){const i=(y*bm.width+x)*4;w=Math.min(w,cr(tl,lum(d[i],d[i+1],d[i+2])))}return w},[buf.toString("base64"),col]);
 console.log("pastille",th,touch?"tactile":"survol","opacité",op,"contraste min",w.toFixed(2)); await c.close(); }
await b.close();
