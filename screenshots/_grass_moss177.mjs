// Run 177: AFTER grass-base + moss fuzz + sign planted tuft close-ups
import { chromium } from "playwright";
import { mkdirSync, writeFileSync, existsSync } from "fs";
import { execSync } from "child_process";
const OUT = "screenshots/run177/grass-base";
mkdirSync(OUT, { recursive: true });
mkdirSync("screenshots/run177/hubsigns-oot", { recursive: true });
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
const log = [];
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 180)));
await page.goto("http://127.0.0.1:8080/?gfx=high&kit=1&t=" + Date.now(), { waitUntil: "domcontentloaded" });
await page.waitForTimeout(600);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
await page.waitForTimeout(2500);
await page.evaluate(() => window.__gameTest.get().setQuest?.("leftTown", 1));

// AFTER open field — should show green ground texture but NO scatter blades
{
  await page.evaluate(() => {
    const l = window.__gameTest.live();
    Object.assign(l, { realm: "surface", realmName: "", realmWarp: null, sleepFade: 0, house: null, god: true, speed: 0 });
    l.warpTo = { x: 48, z: -48 };
    l.shotCam = { x: 48, y: 14, z: -28, lx: 48, ly: 1.2, lz: -70 };
  });
  await page.waitForTimeout(2800);
  await page.screenshot({ path: `${OUT}/after-field.png` });
  log.push("after-field");
}

// AFTER oakstead — blades hug house/tree bases only
{
  await page.evaluate(() => {
    const l = window.__gameTest.live();
    Object.assign(l, { realm: "surface", realmWarp: null, house: null, god: true, speed: 0 });
    l.warpTo = { x: 6, z: -108 };
    l.shotCam = { x: 18, y: 9, z: -88, lx: 0, ly: 2, lz: -118 };
  });
  await page.waitForTimeout(2800);
  await page.screenshot({ path: `${OUT}/after-oakstead.png` });
  log.push("after-oakstead");
}

// Moss + fuzz close-up near a rock in the field
{
  const rock = await page.evaluate(() => {
    const R = window.__gameTest?.rocks?.() || null;
    // fall back: look near known meadow rock cluster
    return { x: 62, z: -72 };
  });
  await page.evaluate(({ rock }) => {
    const l = window.__gameTest.live();
    Object.assign(l, { realm: "surface", realmWarp: null, house: null, god: true, speed: 0 });
    l.warpTo = { x: rock.x - 4, z: rock.z + 6 };
    l.shotCam = { x: rock.x - 3.5, y: 2.4, z: rock.z + 5.5, lx: rock.x, ly: 1.1, lz: rock.z };
  }, { rock });
  await page.waitForTimeout(2400);
  await page.screenshot({ path: `${OUT}/after-moss-close.png` });
  log.push("after-moss-close");
}

// Sign planted tuft close-up at Sun Meadow / north exit
{
  const a = Math.PI / 2; // north-ish
  const spot = await page.evaluate(() => {
    // Prefer live hub sign group
    const signs = [];
    const scene = window.__gameTest?.scene?.();
    // Fallback: compute via exposed helper if any
    const h = window.__gameTest?.hubSignSpot?.("north") || null;
    return h;
  });
  const sp = spot || edge(a, -12.5);
  await page.evaluate(({ sp }) => {
    const l = window.__gameTest.live();
    Object.assign(l, { realm: "surface", realmWarp: null, house: null, god: true, speed: 0 });
    l.warpTo = { x: sp.x, z: sp.z };
    l.shotCam = { x: sp.x - 2.2, y: 1.6, z: sp.z + 2.8, lx: sp.x, ly: 1.15, lz: sp.z };
  }, { sp });
  await page.waitForTimeout(2600);
  await page.screenshot({ path: `screenshots/run177/hubsigns-oot/after-sign-tuft.png` });
  log.push("after-sign-tuft");
}

// Side-by-sides
function pair(a, b, out) {
  if (!existsSync(a) || !existsSync(b)) { console.log("skip pair", out); return; }
  execSync(`convert ${a} ${b} +append -resize 1600x ${out}`, { stdio: "inherit" });
  log.push(out);
}
pair(`${OUT}/before-field.png`, `${OUT}/after-field.png`, `${OUT}/side-field.png`);
pair(`${OUT}/before-oakstead.png`, `${OUT}/after-oakstead.png`, `${OUT}/side-oakstead.png`);

writeFileSync(`${OUT}/result.json`, JSON.stringify({ ok: true, log }, null, 2));
console.log("RESULT", JSON.stringify(log));
await browser.close();
