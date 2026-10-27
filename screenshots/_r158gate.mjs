// Run 158: walk out through an Oakstead Field gate (and back), screenshot every sample, report frame brightness and banner.
// node screenshots/_r158gate.mjs gateId tag [port]
import { chromium } from "playwright";
import fs from "fs";
const GID = process.argv[2] ?? "village", TAG = process.argv[3] ?? "after", PORT = process.argv[4] ?? "8080";
const D = `screenshots/run158/gate-${TAG}`; fs.mkdirSync(D, { recursive: true });
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
await page.goto(`http://127.0.0.1:${PORT}/?gfx=low`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.mouse.click(320, 200).catch(() => {});
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__cam, null, { timeout: 90000 });
await page.waitForTimeout(2500);
const G = await page.evaluate(async (gid) => {
  const c = await import("/src/game/world3d/castleField.ts");
  const g = c.FIELD_GATES.find((q) => q.id === gid);
  const a = c.gatePoint(g, -7), b = c.gatePoint(g, 17);
  return { a, b, yaw: Math.atan2(-(b.x - a.x), -(b.z - a.z)) };
}, GID);
console.log(JSON.stringify(G));
for (let k = 0; k < 2; k++) { await page.evaluate((G) => { const l = window.__gameTest.live(); l.warpTo = G.a; l.yaw = G.yaw; l.speed = 0; }, G); await page.waitForTimeout(2000); }
await page.evaluate((G) => { window.__gameTest.live().yaw = G.yaw; }, G);
await page.keyboard.down("w");
const out = []; const t0 = Date.now();
for (let i = 0; i < 12 && Date.now() - t0 < 60000; i++) {
  await page.waitForTimeout(250);
  await page.evaluate((G) => { window.__gameTest.live().yaw = G.yaw; }, G);
  const p = `${D}/${GID}-${String(i).padStart(2, "0")}.png`;
  const buf = await page.screenshot({ path: p });
  const s = await page.evaluate(() => { const l = window.__gameTest.live(); return { x: +l.x.toFixed(1), z: +l.z.toFixed(1), region: l.region, banner: l.banner, warp: Boolean(l.realmWarp || l.roomWarp) }; });
  out.push({ i, ...s, bytes: buf.length });
  const dist = Math.hypot(s.x - G.b.x, s.z - G.b.z); if (dist < 1.5) break;
}
await page.keyboard.up("w");
fs.writeFileSync(`${D}/${GID}.json`, JSON.stringify(out, null, 1));
for (const o of out) console.log(JSON.stringify(o));
await browser.close();
