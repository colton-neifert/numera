import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "fs";
const OUT = "screenshots/run177/fieldhub5";
mkdirSync(OUT, { recursive: true });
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
  return { x: Math.cos(a) * (rad + out), z: -8 + Math.sin(a) * (rad + out) };
}
const log = []; let fails = 0;
const rec = (n, ok, info) => { if (!ok) fails++; const line = (ok ? "PASS " : "FAIL ") + n + " " + JSON.stringify(info ?? {}); log.push(line); console.log(line); };
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
await page.goto("http://127.0.0.1:8080/?gfx=low&t=" + Date.now(), { waitUntil: "domcontentloaded" });
await page.waitForTimeout(500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
await page.waitForTimeout(1800);
await page.evaluate(() => window.__gameTest.get().setQuest?.("leftTown", 1));
const a = -0.4;
const arm = edge(a, -3), fire = edge(a, 3.2);
const yawOut = Math.atan2(-(fire.x - arm.x), -(fire.z - arm.z));
await page.evaluate(({ x, z, yaw }) => {
  const l = window.__gameTest.live();
  Object.assign(l, { realm: "surface", realmName: "", realmWarp: null, sleepFade: 0, house: null, god: true, speed: 0, warpTo: null, townBack: null });
  l.x = x; l.z = z; l.yaw = yaw;
}, { x: arm.x, z: arm.z, yaw: yawOut });
await page.waitForTimeout(300);
await page.evaluate(({ x, z, yaw }) => { const l = window.__gameTest.live(); l.x = x; l.z = z; l.yaw = yaw; l.speed = 3.2; }, { x: fire.x, z: fire.z, yaw: yawOut });
for (let i = 0; i < 70; i++) {
  await page.waitForTimeout(140);
  if (await page.evaluate(() => { const l = window.__gameTest.live(); return l.realmName === "The Buried Dunes" && !l.realmWarp && +l.sleepFade < 0.15; })) break;
}
await page.waitForTimeout(900);
const hub = await page.evaluate(() => {
  const labels = [...document.querySelectorAll("p")].map((e) => e.textContent?.trim()).filter((t) => t && t.includes("·"));
  return { realmName: window.__gameTest.live().realmName, labels };
});
await page.screenshot({ path: `${OUT}/dunes-label.png` });
rec("dunes-label", /Buried Dunes/i.test(hub.labels.join(" ")), hub);

await page.evaluate(() => { const l = window.__gameTest.live(); l.x = 236; l.z = -106; l.speed = 0; });
for (let i = 0; i < 60; i++) {
  await page.waitForTimeout(140);
  const st = await page.evaluate(() => {
    const l = window.__gameTest.live();
    return { name: l.realmName, fade: +l.sleepFade, warp: Boolean(l.realmWarp) };
  });
  if (st.name === "Numeria Field" && !st.warp && st.fade < 0.15) break;
}
await page.waitForTimeout(2000);
const back = await page.evaluate(() => {
  const labels = [...document.querySelectorAll("p")].map((e) => e.textContent?.trim()).filter((t) => t && t.includes("·"));
  return { realmName: window.__gameTest.live().realmName, labels };
});
await page.screenshot({ path: `${OUT}/field-label.png` });
rec("field-label", !/Buried Dunes/i.test(back.labels.join(" ")), back);

writeFileSync(`${OUT}/label.json`, JSON.stringify({ fails, log, hub, back }, null, 2));
console.log(fails ? `FAILS ${fails}` : "ALL PASS");
await browser.close();
process.exit(fails ? 1 : 0);
