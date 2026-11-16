import { chromium } from "playwright";
import { mkdirSync } from "fs";

const out = process.argv[2] || "screenshots/run237";
mkdirSync(out, { recursive: true });
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 260)));

await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1400);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(2200);
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; } [data-testid="minimap"] { display: none !important; }` });

const MOSS = { x: -128, z: -156 };
const HOUSE = { x: -130, z: -155 };
const YAW = 0.7;
const fx = Math.sin(YAW), fz = Math.cos(YAW);
const rx = Math.cos(YAW), rz = -Math.sin(YAW);
const parkHero = { x: HOUSE.x + fx * 8.4 + rx * 1.6, z: HOUSE.z + fz * 8.4 + rz * 1.6 };
const parkBack = { x: -118.2, z: -146.0 };
const GY = 9.23;
const FALL = { x: -111.4, z: -183.332 };

async function prep(quests = {}) {
  await page.evaluate((q) => {
    const l = window.__gameTest.live();
    const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
    const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
    for (const k of ["pipHideoutOpen", "pipCrystalOpen", "pipSapphireCine", "onyxFieldSwoop", "mossbeardMeet", "storybookSeen"]) setQ?.(k, 1);
    for (const [k, v] of Object.entries(q)) setQ?.(k, v);
    l.house = null; l.realm = "surface"; l.realmWarp = null; l.cave = false;
    l.storyOpen = false; l.speed = 0; l.cine = null; l.shotCam = null;
    l.day = ((17.9 - 6) / 24 + 1) % 1;
  }, quests);
}

async function shoot(name, cam, hero, wait = 2200) {
  await page.evaluate((p) => {
    const l = window.__gameTest.live();
    l.house = null; l.realm = "surface"; l.cave = false; l.cine = null;
    l.storyOpen = false; l.speed = 0; l.day = ((17.9 - 6) / 24 + 1) % 1;
    l.x = p.hx; l.z = p.hz; l.y = p.hy; l.grounded = true; l.shotCam = p.cam; l.yaw = p.yaw ?? 0.7 + Math.PI;
  }, { hx: hero.x, hz: hero.z, hy: hero.y ?? GY, cam, yaw: hero.yaw });
  await page.waitForTimeout(wait);
  await page.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 90 });
  console.log("wrote", name);
}

await prep({ lakeDrained: 0 });



await shoot("moss-front", {
  x: -121.4, y: 10.25, z: -149.1,
  lx: -128.2, ly: 9.55, lz: -155.9,
}, parkBack);
await shoot("moss-side", {
  x: -118.6, y: 10.2, z: -151.5,
  lx: -128.0, ly: 9.6, lz: -156.0,
}, parkBack);
await shoot("moss-face", {
  x: -119.8, y: 10.15, z: -153.8,
  lx: -128.0, ly: 9.7, lz: -156.0,
}, parkBack);
await shoot("moss-hero", {
  x: -121.4, y: 10.4, z: -149.1,
  lx: -128.2, ly: 9.7, lz: -155.9,
}, parkHero);

// Waterfall before (pouring) and after (drained).
const fallCam = {
  x: FALL.x + 1.6, y: 8.2, z: FALL.z + 11.5,
  lx: FALL.x, ly: 7.4, lz: FALL.z + 1.2,
};
const fallHero = { x: FALL.x + 6.5, z: FALL.z + 8.5, y: 7.2, yaw: -2.2 };
await shoot("fall-before", fallCam, fallHero, 2500);

await prep({ lakeDrained: 1 });
await page.waitForTimeout(4500);
await shoot("fall-after", fallCam, fallHero, 2500);

console.log("done", out);
await browser.close();
