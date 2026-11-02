// Run 175 STORY_STILLS v2: shoot intro stills from set cameras. SHOTS env JSON: [{n, hx,hz, cx,cy,cz, lx,ly,lz, day}]
// cy/ly are metres above the hero's ground (he is parked at hx,hz out of frame). OUT env dir.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run175/story"; fs.mkdirSync(OUT, { recursive: true });
const shots = JSON.parse(process.env.SHOTS);
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.setDefaultTimeout(180000);
await p.goto((process.env.URL || "http://127.0.0.1:8080/") + (process.env.Q || "?gfx=high"), { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.addStyleTag({ content: "body *{visibility:hidden!important} canvas{visibility:visible!important}" });
await p.evaluate(() => { const cs = [...document.querySelectorAll("canvas")]; cs.sort((a, b) => b.width * b.height - a.width * a.height); cs.slice(1).forEach((c) => (c.style.cssText += ";display:none!important")); });
await p.waitForTimeout(2500);
const OAK = await p.evaluate(async () => { const F = await import("/src/game/world3d/field.ts"); return F.ELDER_OAK; });
console.log("oak", JSON.stringify(OAK));
for (const s of shots) {
  if (s.at === "oak") { for (const k of ["hx", "cx", "lx"]) s[k] += OAK.x; for (const k of ["hz", "cz", "lz"]) s[k] += OAK.z; }
  await p.evaluate((s) => { const l = window.__gameTest.live(); l.shotCam = null; l.x = s.hx; l.z = s.hz; l.y += 0; l.vy = 0; if (s.day != null) { window.__dayHold = s.day; } else window.__dayHold = null; }, s);
  await p.waitForTimeout(3000);
  await p.evaluate((s) => {
    const l = window.__gameTest.live(); const g = l.y;
    if (!window.__dayTick) window.__dayTick = setInterval(() => { if (window.__dayHold != null) { l.day = window.__dayHold; l.night = window.__dayHold > 0.8 || window.__dayHold < 0.2; } }, 50);
    l.shotCam = { x: s.cx, y: g + s.cy, z: s.cz, lx: s.lx, ly: g + s.ly, lz: s.lz };
  }, s);
  await p.waitForTimeout(+(process.env.WAIT || 7000));
  await p.screenshot({ path: `${OUT}/${s.n}.png` });
  console.log("shot", s.n, await p.evaluate(() => { const l = window.__gameTest.live(); return [l.x, l.y, l.z].map((v) => v.toFixed(1)).join(","); }));
}
console.log("END");
await b.close();
