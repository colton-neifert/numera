// Run 177 day: early-game softlock hunt — Oakstead → castle road / Waystone path + Continue.
// Stuck = hold W into seam 2s then reverse 2s; escape < 1.5 m and no fade = stuck.
import { chromium } from "playwright";
import { writeFileSync, mkdirSync } from "fs";
const OUT = "screenshots/run177/earlysoft";
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 140)));
await page.goto("http://127.0.0.1:8080/?gfx=low&t=" + Date.now(), { waitUntil: "domcontentloaded" });
await page.waitForTimeout(600);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
await page.waitForTimeout(2000);

const log = []; let fails = 0;
const rec = (n, ok, info) => { if (!ok) fails++; const line = (ok ? "PASS " : "FAIL ") + n + " " + JSON.stringify(info ?? {}); log.push(line); console.log(line); };

const RIDGE_C = { x: 0, z: -8 };
function edge(a, out) {
  const cos = Math.cos(a), sin = Math.sin(a);
  const rx = 248, rz = 188;
  const base = (rx * rz) / Math.hypot(rz * cos, rx * sin);
  const bend = 1 + 0.07 * Math.sin(a * 2) + 0.045 * Math.sin(a * 3 + 0.8) - 0.035 * Math.cos(a * 5);
  let bay = 0;
  const ea = 0.47, eadd = 36, ehalf = 0.2;
  let d = Math.abs(Math.atan2(Math.sin(a - ea), Math.cos(a - ea)));
  if (d < ehalf) { const k = Math.cos((d / ehalf) * (Math.PI / 2)); bay = eadd * k * k; }
  const rad = base * bend + bay;
  return { x: RIDGE_C.x + cos * (rad + out), z: RIDGE_C.z + sin * (rad + out) };
}

// --- Continue lastExit for castle + ne (Waystone) ---
for (const c of [
  { id: "castle", a: -2.72 },
  { id: "ne", a: 0.95 },
  { id: "dunes", a: -0.4 },
]) {
  const r = await page.evaluate(async (id) => {
    const m = await import("/src/game/world3d/fieldHub.ts?t=" + Date.now());
    const home = m.fieldHome(id);
    m.noteLastExit(home);
    const live = window.__gameTest.live();
    live.place = null;
    live.lastExit = { ...home };
    live.realm = "surface"; live.realmName = "";
    live.warpTo = { x: home.x, z: home.z };
    live.yaw = home.yaw;
    await new Promise((r) => setTimeout(r, 900));
    return {
      id,
      d: +Math.hypot(live.x - home.x, live.z - home.z).toFixed(2),
      lastId: live.lastExit?.id ?? null,
      y: +live.y.toFixed(2),
    };
  }, c.id);
  rec(`continue-${c.id}`, r.d < 6 && r.lastId === c.id && r.y > -5, r);
}

// --- Waystone hub fade (ne) ---
{
  const a = 0.95;
  const arm = edge(a, -3), fire = edge(a, 3.2);
  const yawOut = Math.atan2(-(fire.x - arm.x), -(fire.z - arm.z));
  await page.evaluate(({ x, z, yaw }) => {
    const l = window.__gameTest.live();
    Object.assign(l, {
      realm: "surface", realmName: "", realmWarp: null, roomWarp: null, wallPath: null, tunnel: null,
      sleepFade: 0, house: null, mounted: false, swim: false, sled: false, balloonRide: false,
      cine: null, god: true, speed: 0, warpTo: null, shotCam: null,
    });
    l.x = x; l.z = z; l.yaw = yaw;
  }, { x: arm.x, z: arm.z, yaw: yawOut });
  await page.waitForTimeout(400);
  await page.evaluate(({ x, z, yaw }) => {
    const l = window.__gameTest.live();
    l.x = x; l.z = z; l.yaw = yaw; l.speed = 3.2;
  }, { x: fire.x, z: fire.z, yaw: yawOut });
  let end = null;
  for (let i = 0; i < 70; i++) {
    await page.waitForTimeout(140);
    end = await page.evaluate(() => {
      const l = window.__gameTest.live();
      return { realm: l.realm, name: l.realmName || "", fade: +(+l.sleepFade).toFixed(2), warp: Boolean(l.realmWarp), x: +l.x.toFixed(1), z: +l.z.toFixed(1) };
    });
    if (end.name === "Waystone Hollow" && !end.warp && end.fade < 0.15) break;
  }
  rec("waystone-hub-walk", end.realm === "waystone" && end.name === "Waystone Hollow", end);
  await page.screenshot({ path: `${OUT}/waystone-arrive.png` });
}

// Return to surface meadow near Oakstead for stuck probes
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.realm = "surface"; l.realmName = ""; l.realmWarp = null; l.sleepFade = 0;
  l.house = null; l.god = true; l.warpTo = { x: 0, z: -100 };
});
await page.waitForTimeout(1200);

const stuckProbes = [
  // Oakstead square / north road toward castle
  { n: "oak-square", at: [0, -108], dir: [0, 1] },
  { n: "oak-north-road", at: [0, -60], dir: [0, 1] },
  { n: "oak-to-gate", at: [0, -20], dir: [0, 1] },
  { n: "castle-gate-out", at: [0, 10], dir: [0, 1] },
  { n: "castle-gate-in", at: [0, 36], dir: [0, 1] },
  { n: "castle-road-mid", at: [0, 50], dir: [0, 1] },
  // Village ring / farm fences (post outdoor polish)
  { n: "oak-sheep-pen", at: [18, -95], dir: [1, 0] },
  { n: "oak-farm-edge", at: [-22, -100], dir: [-1, 0] },
  { n: "oak-well", at: [2, -112], dir: [0, -1] },
  // Field gate east / high
  { n: "field-east-gate", at: [80, 88], dir: [1, 0] },
  // Castle hub cut field side
  { n: "castle-cut-lane", at: null, edgeA: -2.72, edgeOut: -8, dirOut: true },
  { n: "castle-cut-gap", at: null, edgeA: -2.72, edgeOut: 1.5, dirOut: true },
  // Waystone ne cut
  { n: "ne-cut-lane", at: null, edgeA: 0.95, edgeOut: -8, dirOut: true },
  // Cliff seam leftovers near village canyon (prior stuck area)
  { n: "seam-E-8.5", at: [8.5, 33], dir: [0.35, -1] },
  { n: "seam-W-8.5", at: [-8.5, 33], dir: [-0.35, -1] },
  { n: "mouth-diag-E", at: [1.5, 31], dir: [1, -0.6] },
];

const stuckRes = [];
for (const p of stuckProbes) {
  let at = p.at;
  let dir = p.dir;
  if (p.edgeA != null) {
    const a = p.edgeA;
    const pt = edge(a, p.edgeOut);
    at = [pt.x, pt.z];
    const outward = edge(a, p.edgeOut + 4);
    const dx = outward.x - pt.x, dz = outward.z - pt.z;
    dir = p.dirOut ? [dx, dz] : [-dx, -dz];
  }
  await page.evaluate(([x, z]) => {
    const l = window.__gameTest.live();
    Object.assign(l, {
      realm: "surface", realmName: "", realmWarp: null, roomWarp: null, wallPath: null,
      tunnel: null, sleepFade: 0, house: null, mounted: false, swim: false, sled: false,
      balloonRide: false, cine: null, god: true, speed: 0, shotCam: null,
    });
    l.warpTo = { x, z };
  }, at);
  await page.waitForTimeout(900);
  const s0 = await page.evaluate(() => { const l = window.__gameTest.live(); return [l.x, l.z]; });
  const walk = async (dx, dz, ms) => {
    const yaw = Math.atan2(dx, dz);
    await page.evaluate((yaw) => {
      clearInterval(window.__w);
      window.__w = setInterval(() => {
        const l = window.__gameTest.live();
        l.yaw = yaw; l.camYaw = yaw; l.god = true; l.realmWarp = null;
      }, 30);
    }, yaw);
    await page.keyboard.down("w");
    await page.waitForTimeout(ms);
    await page.keyboard.up("w");
    await page.evaluate(() => clearInterval(window.__w));
    return page.evaluate(() => {
      const l = window.__gameTest.live();
      return [l.x, l.z, l.realmName || "", Boolean(l.realmWarp), +(+l.sleepFade).toFixed(2)];
    });
  };
  const a = await walk(dir[0], dir[1], 2000);
  const b = await walk(-dir[0], -dir[1], 2000);
  const esc = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const faded = Boolean(a[2] || a[3] || a[4] > 0.15 || b[2] || b[3] || b[4] > 0.15);
  const row = {
    probe: p.n,
    start: s0.map((v) => +v.toFixed(2)),
    hit: [+a[0].toFixed(2), +a[1].toFixed(2)],
    back: [+b[0].toFixed(2), +b[1].toFixed(2)],
    escape: +esc.toFixed(2),
    faded,
    stuck: !faded && esc < 1.5,
  };
  stuckRes.push(row);
  console.log(JSON.stringify(row));
}
const stuckN = stuckRes.filter((r) => r.stuck).length;
rec("early-stuck", stuckN === 0, { stuck: stuckN, total: stuckRes.length, bad: stuckRes.filter((r) => r.stuck).map((r) => r.probe) });
await page.screenshot({ path: `${OUT}/oak-end.png` });

writeFileSync(`${OUT}/result.json`, JSON.stringify({ fails, log, stuckRes }, null, 2));
console.log(fails ? `FAILS ${fails}` : "ALL PASS");
await browser.close();
process.exit(fails ? 1 : 0);
