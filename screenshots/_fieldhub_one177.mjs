import { chromium } from "playwright";
const id = process.argv[2] || "east";
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on("pageerror", (e) => console.log("ERR", e.message, e.stack?.split("\n").slice(0, 4).join(" | ")));
page.on("console", (m) => { if (["error", "warning"].includes(m.type())) console.log("CONS", m.type(), m.text().slice(0, 240)); });
await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded" });
await page.waitForTimeout(800);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__three, null, { timeout: 180000 });
await page.waitForTimeout(2000);

const opens = {
  north: { a: Math.PI / 2, expect: "surface" },
  east: { a: 0.05, expect: "sled" },
  south: { a: -1.35, expect: "deepwood" },
  west: { a: Math.PI * 0.92, expect: "surface" },
};
const c = opens[id];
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
const arm = edge(c.a, -3), fire = edge(c.a, 3.2);
const yawOut = Math.atan2(-(fire.x - arm.x), -(fire.z - arm.z));
await page.evaluate(({ x, z, yaw }) => {
  const l = window.__gameTest.live();
  Object.assign(l, { realm: "surface", realmName: "", realmWarp: null, roomWarp: null, wallPath: null, tunnel: null, sleepFade: 0, house: null, mounted: false, swim: false, sled: false, balloonRide: false, cine: null, god: true, speed: 0, warpTo: null });
  l.x = x; l.z = z; l.yaw = yaw;
}, { x: arm.x, z: arm.z, yaw: yawOut });
await page.waitForTimeout(500);
await page.evaluate(({ x, z, yaw }) => {
  const l = window.__gameTest.live();
  l.x = x; l.z = z; l.yaw = yaw; l.speed = 3.1;
}, { x: fire.x, z: fire.z, yaw: yawOut });
for (let i = 0; i < 60; i++) {
  await page.waitForTimeout(150);
  const st = await page.evaluate(() => {
    const l = window.__gameTest?.live?.();
    if (!l) return { dead: true };
    return { realm: l.realm, name: l.realmName, fade: +l.sleepFade.toFixed(2), warp: Boolean(l.realmWarp), phase: l.realmWarp?.phase || "", x: +l.x.toFixed(1), z: +l.z.toFixed(1) };
  }).catch((e) => ({ dead: true, err: e.message }));
  if (i % 5 === 0) console.log(i, JSON.stringify(st));
  if (st.dead) break;
  if (st.realm === c.expect && !st.warp && st.fade < 0.2) { console.log("DONE", JSON.stringify(st)); break; }
}
await page.screenshot({ path: `screenshots/run177/fieldhub/${id}-one.png` }).catch(() => {});
await browser.close();
