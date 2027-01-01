// R2 (reste) : contraste du texte posé sur un fond dégradé / image, mesuré sur les pixels réels du fond (texte rendu transparent)
import { lancer, ctx, BASE } from "./lib.mjs";
const sid=(await import("node:fs")).readFileSync("D:/RepoLaunch/recette-zoe2/shareid.txt","utf8").trim();
const pages=[["/bibliotheque",null],["/connexion",null],["/mon-espace","membre"],["/import","membre"],["/admin/imports","admin"],["/extraits/cmy914i4600012xil0k3hsyln","membre"],["/doublage/"+sid,null]];
const lum=(r,g,b)=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4};return .2126*f(r)+.7152*f(g)+.0722*f(b)};
const cr=(a,b)=>{const [x,y]=a>b?[a,b]:[b,a];return (x+0.05)/(y+0.05)};
const b = await lancer(); const res=[];
for (const th of ["light","dark"]) for (const [path,st] of pages) {
  const c=await ctx(b,{w:1280,h:900,theme:th,storage:st?`D:/RepoLaunch/recette-zoe2/${st}.json`:undefined}); const p=await c.newPage();
  await p.goto(BASE+path,{waitUntil:"load"}); await p.waitForTimeout(2500);
  const n=await p.evaluate(()=>{ let i=0; for(const e of document.querySelectorAll("body *")){ e.removeAttribute("data-r2"); if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))continue; const r=e.getBoundingClientRect(); if(r.width<4||r.height<4||r.bottom<0||r.top>innerHeight)continue; if(getComputedStyle(e).visibility==="hidden")continue;
    let g=false; for(let a=e;a;a=a.parentElement){ if(getComputedStyle(a).backgroundImage!=="none"){g=true;break} } if(g){e.setAttribute("data-r2",String(i++));} } return i; });
  for(let i=0;i<n;i++){ const loc=p.locator(`[data-r2="${i}"]`); const info=await loc.evaluate(e=>{const s=getComputedStyle(e);return {t:e.textContent.trim().slice(0,28),col:s.color,fs:parseFloat(s.fontSize),fw:+s.fontWeight}});
    const rgb=await p.evaluate((col)=>{const cv=document.createElement("canvas");cv.width=cv.height=1;const g=cv.getContext("2d");g.fillStyle="#000";g.fillStyle=col;g.fillRect(0,0,1,1);return [...g.getImageData(0,0,1,1).data]},info.col);
    await loc.evaluate(e=>{e.dataset.oc=e.style.color;e.style.setProperty("color","transparent","important");e.style.setProperty("text-shadow","none","important")});
    const buf=await loc.screenshot({timeout:5000}).catch(()=>null);
    await loc.evaluate(e=>{e.style.color=e.dataset.oc||""});
    if(!buf)continue; const worst=await p.evaluate(async([b64,col])=>{const lum=(r,g,b)=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4};return .2126*f(r)+.7152*f(g)+.0722*f(b)};const cr=(a,b)=>{const [x,y]=a>b?[a,b]:[b,a];return (x+0.05)/(y+0.05)};const bm=await createImageBitmap(new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],{type:"image/png"}));const cv=document.createElement("canvas");cv.width=bm.width;cv.height=bm.height;const g=cv.getContext("2d",{willReadFrequently:true});g.drawImage(bm,0,0);const d=g.getImageData(0,0,bm.width,bm.height).data;const tl=lum(col[0],col[1],col[2]);let w=99;const ins=Math.min(6,Math.floor(Math.min(bm.width,bm.height)/4));for(let y=ins;y<bm.height-ins;y+=2)for(let x=ins;x<bm.width-ins;x+=2){const i=(y*bm.width+x)*4;w=Math.min(w,cr(tl,lum(d[i],d[i+1],d[i+2])))}return w},[buf.toString("base64"),rgb]); const grand=info.fs>=24||(info.fs>=18.66&&info.fw>=700); res.push({th,path,t:info.t,fs:info.fs,min:+worst.toFixed(2),seuil:grand?3:4.5,ok:worst>=(grand?3:4.5)});
  }
  await c.close();
}
await b.close();
const ko=res.filter(r=>!r.ok);
console.log("éléments mesurés",res.length,"sous le seuil",ko.length);
for(const r of ko) console.log(JSON.stringify(r));
const m={}; for(const r of res){const k=r.th+" "+r.path; m[k]=Math.min(m[k]??99,r.min)} console.log(JSON.stringify(m));
