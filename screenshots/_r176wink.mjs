// Run 176 AIM_WINK: only the LEFT eye closes while drawing bow/sling; face close-up evidence.
import { chromium } from "playwright";
import fs from "fs";
const OUT = "screenshots/run176/wink"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 640 } });
p.setDefaultTimeout(180000);
await p.goto("http://127.0.0.1:8080/?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.addStyleTag({ content: "body *{visibility:hidden!important} canvas{visibility:visible!important}" });
await p.waitForTimeout(2000);
const L = (f, a) => p.evaluate(f, a);
for (const w of ["bow", "sling"]) {
  await L((w) => {
    window.__gameTest.set({ hasBow: true, hasSling: true, arrows: 30, seeds: 30, holding: w });
    const l = window.__gameTest.live();
    l.holding = w; l.god = true; l.warpTo = { x: 14, z: -58 }; l.yaw = 0; l.camYaw = 0; l.shotCam = null;
    l.noBlink = true; // freeze blink so the face shot is clean
  }, w);
  await p.waitForTimeout(2500);
  await L(() => { const l = window.__gameTest.live(); l.itemsAway = false; l.itemLatch = false; l.noBlink = true; });
  await p.waitForTimeout(800);
  // face close-up, eyes open (not aiming)
  await L(() => {
    const l = window.__gameTest.live();
    l.shotCam = { x: l.x - 0.05, y: l.y + 2.05, z: l.z - 1.05, lx: l.x, ly: l.y + 1.88, lz: l.z };
  });
  await p.waitForTimeout(900);
  await p.screenshot({ path: `${OUT}/${w}-0-open.png` });
  console.log(w, "open", await L(() => ({ wink: window.__gameTest.live().aimWink, pull: window.__gameTest.live().slingPull })));
  // draw
  await L(() => window.__controlsTest.setKeys(["KeyV"]));
  await p.waitForTimeout(2800);
  console.log(w, "aim", await L(() => ({ wink: window.__gameTest.live().aimWink, pull: +window.__gameTest.live().slingPull.toFixed(2), hold: window.__gameTest.live().holding })));
  await L(() => {
    const l = window.__gameTest.live();
    l.noBlink = true;
    l.shotCam = { x: l.x - 0.05, y: l.y + 2.05, z: l.z - 1.05, lx: l.x, ly: l.y + 1.88, lz: l.z };
  });
  await p.waitForTimeout(900);
  await p.screenshot({ path: `${OUT}/${w}-1-wink-face.png` });
  // slight side angle
  await L(() => {
    const l = window.__gameTest.live();
    l.shotCam = { x: l.x + 0.55, y: l.y + 1.95, z: l.z - 0.85, lx: l.x, ly: l.y + 1.85, lz: l.z };
  });
  await p.waitForTimeout(700);
  await p.screenshot({ path: `${OUT}/${w}-2-wink-side.png` });
  await L(() => window.__controlsTest.setKeys([]));
  await p.waitForTimeout(400);
  await L(() => { window.__gameTest.live().shotCam = null; });
}
await b.close();
