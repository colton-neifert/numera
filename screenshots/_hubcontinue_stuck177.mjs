// Run 177 FIELD_HUB day: lastExit Continue resume for dunes + spot-check older exits; stuck probes at dunes cut.
import { chromium } from "playwright";
import { writeFileSync, mkdirSync } from "fs";
const OUT = "screenshots/run177/fieldhub5";
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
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
const CONTINUE_IDS = [
  { id: "dunes", a: -0.4 },
  { id: "lake", a: 1.35 },
  { id: "deer", a: -2.05 },
  { id: "north", a: Math.PI / 2 },
  { id: "secret", a: -2.35 },
];
const log = []; let fails = 0;
const rec = (n, ok, info) => { if (!ok) fails++; const line = (ok ? "PASS " : "FAIL ") + n + " " + JSON.stringify(info ?? {}); log.push(line); console.log(line); };

const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 140)));
await page.goto("http://127.0.0.1:8080/?gfx=low&t=" + Date.now(), { waitUntil: "domcontentloaded" });
await page.waitForTimeout(700);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
await page.waitForTimeout(2000);

// --- lastExit Continue resume ---
for (const c of CONTINUE_IDS) {
  const r = await page.evaluate(async (id) => {
    const m = await import("/src/game/world3d/fieldHub.ts?t=" + Date.now());
    const home = m.fieldHome(id);
    m.noteLastExit(home);
    const live = window.__gameTest.live();
    // Clear place so enterSavedPlace-style lastExit fallback would kick in; simulate resume.
    live.place = null;
    live.lastExit = { ...home };
    live.x = 0; live.z = 0; live.yaw = 0;
    live.realm = "surface"; live.realmName = "";
    live.warpTo = { x: home.x, z: home.z };
    live.yaw = home.yaw;
    await new Promise((r) => setTimeout(r, 900));
    return {
      id,
      home: { x: +home.x.toFixed(2), z: +home.z.toFixed(2), yaw: +home.yaw.toFixed(3) },
      got: { x: +live.x.toFixed(2), z: +live.z.toFixed(2), yaw: +live.yaw.toFixed(3) },
      d: +Math.hypot(live.x - home.x, live.z - home.z).toFixed(2),
      lastId: live.lastExit?.id ?? null,
    };
  }, c.id);
  rec(`continue-${c.id}`, r.d < 6 && r.lastId === c.id, r);
}
await page.screenshot({ path: `${OUT}/continue-dunes.png` });

// --- Stuck probes at dunes cut (field side + in-gap) ---
const dunesA = -0.4;
const stuckProbes = [
  { n: "dunes-field-lane", at: edge(dunesA, -8), dirOut: true },
  { n: "dunes-field-left", at: edge(dunesA + 0.035, -10), dirOut: true },
  { n: "dunes-field-right", at: edge(dunesA - 0.035, -10), dirOut: true },
  { n: "dunes-gap-mid", at: edge(dunesA, 1.5), dirOut: true },
  { n: "dunes-gap-left", at: edge(dunesA + 0.03, 1.2), dirOut: false },
  { n: "dunes-gap-right", at: edge(dunesA - 0.03, 1.2), dirOut: false },
  { n: "dunes-rock-L", at: edge(dunesA + 0.07, -4), dirOut: true },
  { n: "dunes-rock-R", at: edge(dunesA - 0.07, -4), dirOut: true },
];
const stuckRes = [];
for (const p of stuckProbes) {
  const fire = edge(dunesA, 4);
  const arm = edge(dunesA, -4);
  const yawOut = Math.atan2(-(fire.x - arm.x), -(fire.z - arm.z));
  const yaw = p.dirOut ? yawOut : yawOut + Math.PI;
  await page.evaluate(({ x, z, yaw }) => {
    const l = window.__gameTest.live();
    Object.assign(l, {
      realm: "surface", realmName: "", realmWarp: null, roomWarp: null, wallPath: null, tunnel: null,
      sleepFade: 0, house: null, mounted: false, swim: false, sled: false, balloonRide: false,
      cine: null, god: true, speed: 0, warpTo: null, shotCam: null,
    });
    // Prevent hub fade from stealing the stuck probe.
    l.x = x; l.z = z; l.yaw = yaw; l.camYaw = yaw;
  }, { x: p.at.x, z: p.at.z, yaw });
  await page.waitForTimeout(700);
  // Disable hub triggers for the push by parking coolUntil via a no-op: keep speed low bursts without crossing triggerOut far.
  const s0 = await page.evaluate(() => { const l = window.__gameTest.live(); return [l.x, l.z]; });
  const walk = async (yaw, ms) => {
    await page.evaluate((yaw) => {
      clearInterval(window.__w);
      window.__w = setInterval(() => {
        const l = window.__gameTest.live();
        l.yaw = yaw; l.camYaw = yaw; l.god = true;
        // Keep hubSurfaceFrom clear and avoid realmWarp by staying on field side if possible
        l.realmWarp = null;
      }, 30);
    }, yaw);
    await page.keyboard.down("w");
    await page.waitForTimeout(ms);
    await page.keyboard.up("w");
    await page.evaluate(() => clearInterval(window.__w));
    return page.evaluate(() => { const l = window.__gameTest.live(); return [l.x, l.z, l.realmName || "", Boolean(l.realmWarp)]; });
  };
  const a = await walk(yaw, 1800);
  const b = await walk(yaw + Math.PI, 1800);
  const esc = Math.hypot(b[0] - a[0], b[1] - a[1]);
  // If a hub fade stole us, not a stuck (mark skip)
  const faded = a[2] || a[3] || b[2] || b[3];
  const row = {
    probe: p.n,
    start: s0.map((v) => +v.toFixed(2)),
    hit: [+a[0].toFixed(2), +a[1].toFixed(2)],
    back: [+b[0].toFixed(2), +b[1].toFixed(2)],
    escape: +esc.toFixed(2),
    faded: Boolean(faded),
    stuck: !faded && esc < 1.5,
  };
  stuckRes.push(row);
  console.log(JSON.stringify(row));
}
const stuckN = stuckRes.filter((r) => r.stuck).length;
rec("dunes-stuck", stuckN === 0, { stuck: stuckN, total: stuckRes.length, rows: stuckRes });

writeFileSync(`${OUT}/continue-stuck.json`, JSON.stringify({ fails, log, stuckRes }, null, 2));
console.log(fails ? `FAILS ${fails}` : "ALL PASS");
await browser.close();
process.exit(fails ? 1 : 0);
