import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 720, height: 900 } });
p.setDefaultTimeout(240000);
await p.goto("http://127.0.0.1:8080/?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 120000 });
await p.waitForTimeout(3000);
await p.evaluate(() => { const l = window.__gameTest.live(); l.charView = true; });
await p.waitForTimeout(3000);
for (const id of ["", "fire", "heavy"]) {
  await p.evaluate((id) => window.__gameTest.set({ heroOutfit: id, wearSuit: "" }), id);
  await p.waitForTimeout(4000);
  const r = await p.evaluate(() => {
    const s = window.__viewScene; if (!s) return "no viewscene";
    const out = {};
    for (const n of ["heroChest","heroHead","heroTorso","nhRoot"]) { const o = s.getObjectByName(n); if (!o) { out[n]="missing"; continue; } let m=0,v=0; o.traverse(c=>{ if(c.isMesh){m++; if(c.visible)v++;}}); const w=o.getWorldPosition(new o.position.constructor()); out[n]={m,v,pos:[w.x,w.y,w.z].map(x=>+x.toFixed(2))}; }
    return out;
  });
  console.log(id, JSON.stringify(r));
}
await b.close();
