// Balloon ride test: board, shoot the held chart, hover a pin, click it, fly, land, then watch the hero stay put.
// node screenshots/_r158balloon.mjs stop1,stop2
import { chromium } from "playwright";
const STOPS = (process.argv[2] ?? "pond,keep").split(",");
const D = "screenshots/run158/balloon";
import fs from "fs"; fs.mkdirSync(D, { recursive: true });
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 960, height: 640 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.mouse.click(480, 200).catch(() => {});
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__cam, null, { timeout: 90000 });
await page.waitForTimeout(2500);
const L = (f, a) => page.evaluate(f, a);
let n = 0;
const shot = async (name) => { n++; await page.screenshot({ path: `${D}/${String(n).padStart(2, "0")}-${name}.png` }); console.log("shot", n, name); };
for (const [k, id] of STOPS.entries()) {
  // walk up to the basket with a ticket
  for (let i = 0; i < 2; i++) { await L(() => { const l = window.__gameTest.live(); l.warpTo = { x: l.balloonX + 1.2, z: l.balloonZ }; l.balloonTicket = true; }); await page.waitForTimeout(1800); }
  await shot(`${id}-at-basket`);
  await page.keyboard.press("f");
  await page.waitForFunction(() => window.__gameTest.live().balloonMap, null, { timeout: 30000 });
  await page.waitForTimeout(3500);
  await shot(`${id}-chart`);
  const pins = await L(() => {
    const out = {};
    window.__scene.traverse((o) => { if (o.name?.startsWith("balloonPin-")) { const v = o.getWorldPosition(new o.position.constructor()); v.project(window.__cam); out[o.name.slice(11)] = { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; } });
    return out;
  });
  console.log("pins", JSON.stringify(pins));
  const p = pins[id];
  if (!p) { console.log("no pin", id); continue; }
  await page.mouse.move(p.x, p.y - 4);
  await page.waitForTimeout(900);
  console.log("hover", await L(() => window.__gameTest.live().balloonHover));
  await shot(`${id}-hover`);
  await page.mouse.click(p.x, p.y - 4);
  await page.waitForTimeout(600);
  const fly = await L(() => ({ f: window.__gameTest.live().balloonFlying, to: window.__gameTest.live().balloonTo }));
  console.log("flying", JSON.stringify(fly));
  if (!fly.f) continue;
  await page.waitForTimeout(4000);
  await shot(`${id}-flying`);
  // skip most of the cruise (headless frame rate), keep the descent
  await L(async () => { const m = await import("/src/game/world3d/balloonFlight.ts"); const l = window.__gameTest.live(); l.balloonAirT = Math.max(l.balloonAirT, m.flightDur() - 2.4); });
  await page.waitForFunction(() => !window.__gameTest.live().balloonRide, null, { timeout: 60000 });
  await page.waitForTimeout(800);
  const a = await L(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z, bx: l.balloonX, bz: l.balloonZ }; });
  await shot(`${id}-landed`);
  await page.waitForTimeout(8000);
  const b = await L(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z, bx: l.balloonX, bz: l.balloonZ, region: l.region }; });
  await shot(`${id}-8s-later`);
  console.log("landed", JSON.stringify(a), "after 8s", JSON.stringify(b), "hero drift", Math.hypot(b.x - a.x, b.z - a.z).toFixed(2), "to target", Math.hypot(a.x - fly.to.x, a.z - fly.to.z).toFixed(1));
}
await browser.close();
