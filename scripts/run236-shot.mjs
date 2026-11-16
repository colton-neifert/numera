import { chromium } from "playwright";
import { mkdirSync } from "fs";

const out = process.argv[2] || "screenshots/run236";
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
// Stand in the open, not inside the mushroom (collision throws the hero across the Field).
const park = { x: HOUSE.x + fx * 8.4 + rx * 1.6, z: HOUSE.z + fz * 8.4 + rz * 1.6 };
// Settled ground in front of the house is ~9.3 (not the mid-fall y).
const GY = 9.35;

await page.evaluate((p) => {
  const l = window.__gameTest.live();
  const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
  const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
  for (const k of ["pipHideoutOpen", "pipCrystalOpen", "pipSapphireCine", "onyxFieldSwoop", "mossbeardMeet", "storybookSeen"]) setQ?.(k, 1);
  l.house = null; l.realm = "surface"; l.realmWarp = null; l.cave = false;
  l.storyOpen = false; l.speed = 0; l.cine = null; l.shotCam = null;
  l.day = ((17.9 - 6) / 24 + 1) % 1;
  l.x = p.x; l.z = p.z; l.y = p.y; l.grounded = true; l.yaw = 0.7 + Math.PI;
}, { ...park, y: GY });
await page.waitForTimeout(800);

async function shoot(name, cam, wait = 2000, hero = park) {
  await page.evaluate((p) => {
    const l = window.__gameTest.live();
    l.house = null; l.realm = "surface"; l.cave = false; l.cine = null;
    l.storyOpen = false; l.speed = 0; l.day = ((17.9 - 6) / 24 + 1) % 1;
    l.x = p.hx; l.z = p.hz; l.y = p.hy; l.grounded = true; l.shotCam = p.cam; l.yaw = 0.7 + Math.PI;
  }, { hx: hero.x, hz: hero.z, hy: GY, cam });
  await page.waitForTimeout(wait);
  await page.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 90 });
  console.log("wrote", name);
}




// Proven framing from the frames that showed the wizard clearly.
await shoot("moss-house", {
  x: -122.92, y: 9.66, z: -150.24,
  lx: -128.60, ly: 9.55, lz: -155.66,
});
await shoot("moss-meet", {
  x: -124.10, y: 9.55, z: -151.55,
  lx: -128.40, ly: 9.35, lz: -155.80,
});
// Tight hat / beard close.
await shoot("moss-close", {
  x: -124.41, y: 9.26, z: -153.53,
  lx: -128.00, ly: 9.15, lz: -156.00,
});
// Closer 3/4 of the robe; hero parked out of frame.
await shoot("moss-side", {
  x: -124.32, y: 10.49, z: -152.02,
  lx: -128.20, ly: 10.10, lz: -155.90,
}, 2000, { x: -110, z: -140 });
// Mushroom house + wizard, hero in frame for scale.
await shoot("moss-hat", {
  x: -121.40, y: 10.70, z: -149.10,
  lx: -128.20, ly: 10.20, lz: -155.90,
});

console.log("done", out);
await browser.close();
