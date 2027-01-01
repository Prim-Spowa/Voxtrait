import { lancer, ctx, BASE } from "./lib.mjs";
const CAP="D:/RepoLaunch/projets/Voxtrait/docs/refonte-visuelle/recette/captures";
const b = await lancer(); const c = await ctx(b,{w:1280,h:720,storage:"D:/RepoLaunch/recette-zoe2/admin.json"}); const p = await c.newPage();
await p.goto(BASE+"/admin/extraits",{waitUntil:"commit"}); await p.waitForTimeout(4000);
console.log("boutons",[...new Set((await p.locator("main button").allInnerTexts()).map(s=>s.trim()).filter(Boolean))]);
const trig = p.locator("main button",{hasText:/^Supprimer$/}).first();
await trig.focus(); await p.keyboard.press("Enter"); await p.waitForTimeout(800);
const dlg = p.getByRole("dialog"); console.log("dialogue ouvert",await dlg.count(), (await dlg.allInnerTexts()).join("|").slice(0,150));
await p.screenshot({path:`${CAP}/admin-dialogue-1280.png`,timeout:20000});
const inside=[]; for(let i=0;i<10;i++){ await p.keyboard.press("Tab"); inside.push(await p.evaluate(()=>{const a=document.activeElement;return (document.querySelector("[role=dialog]")?.contains(a)?"in:":"OUT:")+(a?.textContent||a?.tagName).trim().slice(0,18)})); }
console.log("10 Tab:",inside);
await p.keyboard.press("Shift+Tab"); await p.keyboard.press("Escape"); await p.waitForTimeout(600);
console.log("après Échap: dialogue",await dlg.count(),"focus sur déclencheur:", await trig.evaluate(e=>e===document.activeElement), await p.evaluate(()=>document.activeElement?.textContent?.trim().slice(0,30)));
// dialogue en 360 aussi
await b.close();
