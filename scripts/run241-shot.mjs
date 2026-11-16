import { chromium } from "playwright";
import { mkdirSync } from "fs";

const out = process.argv[2] || "screenshots/run241";
mkdirSync(out, { recursive: true });
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1400, height: 800 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 280)));

await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1400);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(2000);
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; } [data-testid="minimap"] { display: none !important; }` });

const MOSS = { x: -128, z: -156, yaw: 0.7 };
const fx = Math.sin(MOSS.yaw), fz = Math.cos(MOSS.yaw);
const rx = Math.cos(MOSS.yaw), rz = -Math.sin(MOSS.yaw);

await page.evaluate((ps) => {
  const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
  const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
  for (const [k, v] of Object.entries(ps)) setQ?.(k, v);
  const st = window.__gameTest.store?.() ?? g;
  // A teal bog lizard sits almost on Mossbeard's feet; keep it out of the portrait.
  for (const id of ["meadow-e12", "meadow-e13", "meadow-e8", "meadow-e14"]) {
    st.markDefeated?.("meadow", id);
  }
}, {
  pipHideoutOpen: 1, pipCrystalOpen: 1, pipSapphireCine: 1, onyxFieldSwoop: 1,
  mossbeardMeet: 1, storybookSeen: 1, lakeDrainCine: 1, lakeDrained: 0,
});

const hx = MOSS.x - fx * 2.4, hz = MOSS.z - fz * 2.4;
await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.house = null; l.realm = "surface"; l.cave = false; l.realmWarp = null;
  l.storyOpen = false; l.cine = null; l.shotCam = null; l.talking = false; l.talkNpc = null;
  l.quality = "high"; l.speed = 0; l.grounded = true;
  l.day = ((17.9 - 6) / 24 + 1) % 1;
  l.x = p.hx; l.z = p.hz; l.yaw = p.yaw + Math.PI;
  l.noBlink = true;
  l.npcMood = { ...(l.npcMood || {}), mossbeard: "curious" };
}, { hx, hz, yaw: MOSS.yaw });
await page.waitForTimeout(2200);
const gyMoss = await page.evaluate(() => window.__gameTest.live().y);
console.log("moss ground", gyMoss);
if (Math.abs(gyMoss - 3.04) < 0.02) console.log("WARN parked near warp height");

const lift = 0.55;
const faceY = gyMoss + 1.32 + 0.21 + lift;
await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.x = p.hx; l.z = p.hz; l.grounded = true; l.speed = 0; l.talking = false;
  l.noBlink = true;
  l.npcMood = { ...(l.npcMood || {}), mossbeard: "curious" };
  l.shotCam = {
    x: p.hx + p.ux * 1.5 + p.sx * 1.55,
    y: p.gy + 1.85 + p.lift + 0.22,
    z: p.hz + p.uz * 1.5 + p.sz * 1.55,
    lx: p.mx + p.sx * 0.4,
    ly: p.faceY - 0.2,
    lz: p.mz + p.sz * 0.4,
  };
}, {
  hx, hz, mx: MOSS.x, mz: MOSS.z, gy: gyMoss, lift, faceY,
  ux: (hx - MOSS.x) / 2.4, uz: (hz - MOSS.z) / 2.4,
  sx: -((hz - MOSS.z) / 2.4), sz: (hx - MOSS.x) / 2.4,
});
await page.waitForTimeout(2000);
await page.screenshot({ path: `${out}/moss-talk.jpg`, type: "jpeg", quality: 90 });
console.log("wrote moss-talk");

// 3/4 view: a little off to the side, pulled back enough to show hat, face, and the long beard.
await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.noBlink = true;
  l.npcMood = { ...(l.npcMood || {}), mossbeard: "curious" };
  // Park the hero well off the far side so he does not walk into the portrait.
  l.x = p.mx + 48; l.z = p.mz + 36;
  l.shotCam = {
    x: p.mx - p.fx * 5.4 + p.rx * 2.2,
    y: p.gy + 2.35,
    z: p.mz - p.fz * 5.4 + p.rz * 2.2,
    lx: p.mx,
    ly: p.gy + 1.28,
    lz: p.mz,
  };
}, { mx: MOSS.x, mz: MOSS.z, hx, hz, fx, fz, rx, rz, gy: gyMoss });
await page.waitForTimeout(1800);
await page.screenshot({ path: `${out}/moss-threequarter.jpg`, type: "jpeg", quality: 90 });
console.log("wrote moss-threequarter");

// Full body: enough top and bottom margin for the tall hat, long beard, robe and feet.
await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.noBlink = true;
  l.npcMood = { ...(l.npcMood || {}), mossbeard: "curious" };
  l.x = p.hx - p.rx * 1.4; l.z = p.hz - p.rz * 1.4;
  l.shotCam = {
    x: p.mx - p.fx * 5.1 + p.rx * 1.35,
    y: p.gy + 1.85,
    z: p.mz - p.fz * 5.1 + p.rz * 1.35,
    lx: p.mx,
    ly: p.gy + 1.35,
    lz: p.mz,
  };
}, { mx: MOSS.x, mz: MOSS.z, hx, hz, fx, fz, rx, rz, gy: gyMoss });
await page.waitForTimeout(1800);
await page.screenshot({ path: `${out}/moss-full.jpg`, type: "jpeg", quality: 90 });
console.log("wrote moss-full");

await browser.close();
