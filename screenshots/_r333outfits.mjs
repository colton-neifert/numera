// Run 173 (from run164/165): SIDES env (front,back,side,q), ANG env yaw offset, CLIP env "x,y,w,h". Run 164 OUTFITS_V3: front + back of each outfit on the real hero, same pose and framing for every shot.
// OUT env (dir), IDS env (comma list), WAIT env (ms per shot; swiftshader needs ~4-5 s after an outfit change).
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run173/outfits"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 960, height: 720 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e))); p.on("console", (m) => { if (m.type() === "error") errs.push("console: " + m.text().slice(0, 400)); });
await p.goto((process.env.URL || "http://127.0.0.1:8080/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.addStyleTag({ content: "body *{visibility:hidden!important} canvas{visibility:visible!important}" });
await p.waitForTimeout(2500);
const L = (f, a) => p.evaluate(f, a);
const CLIP = (() => { const [x, y, width, height] = (process.env.CLIP || "255,40,450,640").split(",").map(Number); return { x, y, width, height }; })();
await p.evaluate((a) => { window.__ANG = a; }, +(process.env.ANG || 0));
// face the hero a fixed way so every outfit gets the same pose and light
const yaw0 = await L(() => window.__gameTest.live().yaw);
// warm-up: the very first outfit change can lag a frame batch behind under swiftshader, so wear one first
await L(() => window.__gameTest.set({ heroOutfit: "iron", wearSuit: "" }));
await p.waitForTimeout(6000);
await L(() => window.__gameTest.set({ heroOutfit: "desert", wearSuit: "" }));
await p.waitForTimeout(4000);
await L(([d, y, ly]) => { globalThis.__camD = d; globalThis.__camY = y; globalThis.__lookY = ly; globalThis.__ang = +(window.__ANG ?? 0); }, [+(process.env.CAM_D || 4.5), +(process.env.CAM_Y || 1.8), +(process.env.LOOK_Y || 1.3)]);
const ids = (process.env.IDS || "iron,fire,jungle,skull,heavy,cliff,snow,royal,sky,desert").split(",").map((s) => (s === "base" ? "" : s));
for (const id of ids) {
  for (const side of (process.env.SIDES || "front,back").split(",")) {
    if (side === "front") {
      // Run 165: put the outfit on with the normal camera first (with a shot camera up some outfits never finished mounting)
      // and check his chest really carries the outfit's gear (under swiftshader the gear sometimes never mounted): retry
      const gearCount = () => L(() => { let n = 0; window.__scene.getObjectByName("heroChest")?.traverse((o) => { if (o.isMesh && o.visible) n++; }); const hd = window.__scene.getObjectByName("heroHead"); let m = 0; hd?.traverse((o) => { if (o.isMesh && o.visible) m++; }); return n * 1000 + m; });
      for (let tries = 0; tries < 4; tries++) {
        await L((id) => { const g = window.__gameTest; const l = g.live(); l.shotCam = null; g.set({ heroOutfit: "", wearSuit: "" }); }, id);
        await p.waitForTimeout(1500);
        const base = await gearCount();
        await L((id) => { const g = window.__gameTest; g.set({ heroOutfit: id, wearSuit: "" }); }, id);
        await p.waitForTimeout(3500);
        const now = await gearCount();
        if (!id || Math.floor(now / 1000) > Math.floor(base / 1000)) break;
        console.log("gear missing, retry", id, base, now);
      }
    }
    await L(([id, side, yaw0]) => {
      const g = window.__gameTest; const l = g.live(); l.noBlink = true;
      l.yaw = yaw0;
      const a = yaw0 + (side === "back" ? Math.PI : side === "side" ? Math.PI / 2 : side === "q" ? 0.7 : 0) + +(globalThis.__ang ?? 0);
      const fx = -Math.sin(a), fz = -Math.cos(a);
      const D = +(globalThis.__camD ?? 4.5); l.shotCam = { x: l.x + fx * D, y: l.y + (globalThis.__camY ?? 1.8), z: l.z + fz * D, lx: l.x, ly: l.y + (globalThis.__lookY ?? 1.3), lz: l.z };
    }, [id, side, yaw0]);
    await p.waitForTimeout(+(process.env.WAIT || 4500) + (side === "front" ? 2500 : 0));
    await p.screenshot({ path: `${OUT}/${id || "base"}-${side}.png`, clip: CLIP });
  }
}
console.log("done errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();
