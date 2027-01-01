import { lancer, ctx, BASE } from "./lib.mjs";
const b=await lancer();
for (const th of ["light","dark"]) { const c=await ctx(b,{w:1280,h:800,theme:th}); const p=await c.newPage();
 await p.goto(BASE+"/connexion",{waitUntil:"load"}); await p.waitForTimeout(1500);
 const out=[];
 for (let i=0;i<6;i++){ await p.keyboard.press("Tab"); out.push(await p.evaluate(()=>{
  const rgba=(col)=>{const cv=document.createElement("canvas");cv.width=cv.height=1;const g=cv.getContext("2d",{willReadFrequently:true});g.fillStyle="#000";g.fillStyle=col;g.fillRect(0,0,1,1);return [...g.getImageData(0,0,1,1).data]};
  const lum=([r,g,b])=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4};return .2126*f(r)+.7152*f(g)+.0722*f(b)};
  const cr=(a,b)=>{const x=lum(a),y=lum(b);return +((Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)).toFixed(2)};
  const a=document.activeElement; const box=a.closest(".champ-boite")||a; const s=getComputedStyle(box); const s2=getComputedStyle(a);
  const bgOf=(el)=>{for(let e=el.parentElement;e;e=e.parentElement){const c=rgba(getComputedStyle(e).backgroundColor);if(c[3]>200)return c} return [255,255,255,255]};
  const bg=bgOf(box); const cand=[]; if(s.outlineStyle!=="none"&&parseFloat(s.outlineWidth)>0) cand.push(["outline "+s.outlineWidth,rgba(s.outlineColor)]); if(s2.outlineStyle!=="none"&&parseFloat(s2.outlineWidth)>0) cand.push(["outline(el) "+s2.outlineWidth,rgba(s2.outlineColor)]);
  const sh=s.boxShadow; return {el:(a.tagName+":"+(a.getAttribute("name")||a.textContent||"").trim().slice(0,16)),cible:box.className.toString().slice(0,18),contours:cand.map(([n,c])=>n+" contraste "+cr(c,bg)),boxShadow:sh.slice(0,90)}}));}
 console.log(th,JSON.stringify(out)); await c.close(); }
await b.close();
