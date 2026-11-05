// Run 177 CLIFFS: stuck-gap probes at the village gate canyon (ring/path-block seams, lamp posts, nook chest).
// Each probe: warp, hold W into the wall/seam for 2.2 s, then turn round and hold W for 2.2 s. Stuck = escape < 1.5 m.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.argv[2] || "/tmp/stuck.json";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
await page.goto((process.env.NUMERA_URL || "http://127.0.0.1:8080/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first(); if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
await page.waitForTimeout(3000);
const probes = [];
for (const sx of [-1, 1]) {
  for (const x of [5.5, 6.5, 7.5, 8.5, 9.5, 11]) probes.push({ n: `seam-${sx > 0 ? "E" : "W"}-${x}`, at: [sx * x, 33], dir: [sx * 0.35, -1] });
  probes.push({ n: `along-${sx > 0 ? "E" : "W"}`, at: [sx * 16, 29.5], dir: [-sx, -0.15] });
  probes.push({ n: `mouth-diag-${sx > 0 ? "E" : "W"}`, at: [sx * 1.5, 31], dir: [sx, -0.6] });
}
const res = [];
for (const p of probes) {
  await page.evaluate(([x, z]) => { const l = window.__gameTest.live(); l.warpTo = { x, z }; l.god = true; l.day = 0.45; }, p.at);
  await page.waitForTimeout(1800);
  const s0 = await page.evaluate(() => { const l = window.__gameTest.live(); return [l.x, l.z]; });
  const walk = async (dx, dz, ms) => {
    const yaw = Math.atan2(dx, dz);
    await page.evaluate((yaw) => { clearInterval(window.__w); window.__w = setInterval(() => { window.__gameTest.live().yaw = yaw; window.__gameTest.live().camYaw = yaw; }, 30); }, yaw);
    await page.keyboard.down("w"); await page.waitForTimeout(ms); await page.keyboard.up("w");
    await page.evaluate(() => clearInterval(window.__w));
    return page.evaluate(() => { const l = window.__gameTest.live(); return [l.x, l.z]; });
  };
  const a = await walk(p.dir[0], p.dir[1], 2200);
  const b = await walk(-p.dir[0], -p.dir[1], 2200);
  const esc = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const r = { probe: p.n, start: s0.map((v) => +v.toFixed(2)), hit: a.map((v) => +v.toFixed(2)), back: b.map((v) => +v.toFixed(2)), into: +Math.hypot(a[0] - s0[0], a[1] - s0[1]).toFixed(2), escape: +esc.toFixed(2), stuck: esc < 1.5 };
  res.push(r); console.log(JSON.stringify(r));
}
fs.writeFileSync(OUT, JSON.stringify(res, null, 2));
console.log("STUCK", res.filter((r) => r.stuck).length, "/", res.length);
await browser.close();
