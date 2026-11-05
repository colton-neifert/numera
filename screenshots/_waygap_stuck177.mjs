// Early-game: Waystone gap by castle road (GAP) stuck + walk-in probe.
import { chromium } from "playwright";
import { writeFileSync, mkdirSync } from "fs";
const OUT = "screenshots/run177/earlysoft";
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
await page.goto("http://127.0.0.1:8080/?gfx=low&t=" + Date.now(), { waitUntil: "domcontentloaded" });
await page.waitForTimeout(500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
await page.waitForTimeout(1500);

const gap = await page.evaluate(async () => {
  const w = await import("/src/game/world3d/waystone.tsx?t=" + Date.now());
  return { GAP: w.GAP, GAP_OUT: w.GAP_OUT, FAR_GAP: w.FAR_GAP, FAR_OUT: w.FAR_OUT };
});
console.log("GAP", JSON.stringify(gap));

let fails = 0;
const rec = (n, ok, info) => { if (!ok) fails++; console.log((ok?"PASS ":"FAIL ")+n+" "+JSON.stringify(info??{})); };

const probes = [
  { n: "gap-mouth", at: [gap.GAP_OUT.x, gap.GAP_OUT.z], dir: [gap.GAP.nx, gap.GAP.nz] },
  { n: "gap-approach", at: [gap.GAP.x - gap.GAP.nx * 6, gap.GAP.z - gap.GAP.nz * 6], dir: [gap.GAP.nx, gap.GAP.nz] },
  { n: "gap-side-L", at: [gap.GAP.x - gap.GAP.nz * 3, gap.GAP.z + gap.GAP.nx * 3], dir: [gap.GAP.nx, gap.GAP.nz] },
  { n: "gap-side-R", at: [gap.GAP.x + gap.GAP.nz * 3, gap.GAP.z - gap.GAP.nx * 3], dir: [gap.GAP.nx, gap.GAP.nz] },
  { n: "far-out", at: [gap.FAR_OUT.x, gap.FAR_OUT.z], dir: [gap.FAR_GAP.nx, gap.FAR_GAP.nz] },
];

const stuckRes = [];
for (const p of probes) {
  await page.evaluate(([x, z]) => {
    const l = window.__gameTest.live();
    Object.assign(l, {
      realm: "surface", realmName: "", realmWarp: null, roomWarp: null, wallPath: null,
      tunnel: null, sleepFade: 0, house: null, god: true, speed: 0, shotCam: null,
    });
    l.warpTo = { x, z };
  }, p.at);
  await page.waitForTimeout(900);
  const s0 = await page.evaluate(() => { const l = window.__gameTest.live(); return [l.x, l.z, l.realm]; });
  const walk = async (dx, dz, ms) => {
    const yaw = Math.atan2(dx, dz);
    await page.evaluate((yaw) => {
      clearInterval(window.__w);
      window.__w = setInterval(() => {
        const l = window.__gameTest.live();
        l.yaw = yaw; l.camYaw = yaw; l.god = true;
      }, 30);
    }, yaw);
    await page.keyboard.down("w");
    await page.waitForTimeout(ms);
    await page.keyboard.up("w");
    await page.evaluate(() => clearInterval(window.__w));
    return page.evaluate(() => {
      const l = window.__gameTest.live();
      return [l.x, l.z, l.realm, l.realmName || "", Boolean(l.realmWarp), +(+l.sleepFade).toFixed(2)];
    });
  };
  const a = await walk(p.dir[0], p.dir[1], 2200);
  const b = await walk(-p.dir[0], -p.dir[1], 2200);
  const esc = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const faded = a[2] === "waystone" || a[4] || a[5] > 0.15 || b[2] === "waystone" || b[4] || b[5] > 0.15;
  const row = {
    probe: p.n, start: [+s0[0].toFixed(2), +s0[1].toFixed(2), s0[2]],
    hit: [+a[0].toFixed(2), +a[1].toFixed(2), a[2], a[3]],
    back: [+b[0].toFixed(2), +b[1].toFixed(2), b[2]],
    escape: +esc.toFixed(2), faded, stuck: !faded && esc < 1.5,
  };
  stuckRes.push(row);
  console.log(JSON.stringify(row));
}
const stuckN = stuckRes.filter((r) => r.stuck).length;
rec("waygap-stuck", stuckN === 0, { stuck: stuckN, total: stuckRes.length, bad: stuckRes.filter((r) => r.stuck).map((r) => r.probe) });

// Walk into GAP should load waystone (classic early path, not just hub)
await page.evaluate(([x, z, yaw]) => {
  const l = window.__gameTest.live();
  Object.assign(l, {
    realm: "surface", realmName: "", realmWarp: null, roomWarp: null, wallPath: null,
    sleepFade: 0, house: null, god: true, speed: 0,
  });
  l.warpTo = { x, z }; l.yaw = yaw;
}, [gap.GAP.x - gap.GAP.nx * 4, gap.GAP.z - gap.GAP.nz * 4, Math.atan2(gap.GAP.nx, gap.GAP.nz)]);
await page.waitForTimeout(900);
await page.evaluate((yaw) => {
  clearInterval(window.__w);
  window.__w = setInterval(() => {
    const l = window.__gameTest.live();
    l.yaw = yaw; l.camYaw = yaw; l.god = true; l.speed = 3.0;
  }, 30);
}, Math.atan2(gap.GAP.nx, gap.GAP.nz));
await page.keyboard.down("w");
let end = null;
for (let i = 0; i < 60; i++) {
  await page.waitForTimeout(140);
  end = await page.evaluate(() => {
    const l = window.__gameTest.live();
    return { realm: l.realm, name: l.realmName || "", fade: +(+l.sleepFade).toFixed(2), warp: Boolean(l.realmWarp), x: +l.x.toFixed(1), z: +l.z.toFixed(1) };
  });
  if (end.realm === "waystone" && !end.warp && end.fade < 0.15) break;
}
await page.keyboard.up("w");
await page.evaluate(() => clearInterval(window.__w));
rec("waygap-enter", end.realm === "waystone", end);
await page.screenshot({ path: `${OUT}/waygap-enter.png` });

writeFileSync(`${OUT}/waygap.json`, JSON.stringify({ fails, stuckRes, gap }, null, 2));
console.log(fails ? `FAILS ${fails}` : "ALL PASS");
await browser.close();
process.exit(fails ? 1 : 0);
