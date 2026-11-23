import { chromium } from "playwright";
import { mkdirSync } from "fs";

const out = process.argv[2] || "screenshots/run270";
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
// Portrait-only: hide the mushroom house so tight front/profile shots aren't swallowed by the cap.
const hidden = await page.evaluate(() => {
  const scene = window.__scene;
  if (!scene) return 0;
  let n = 0;
  scene.traverse((o) => {
    if (!o || !o.position) return;
    const dx = o.position.x - (-130);
    const dz = o.position.z - (-155);
    if (Math.hypot(dx, dz) < 0.35 && o.children && o.children.length >= 3) {
      o.visible = false;
      n += 1;
    }
  });
  return n;
});
console.log("hidden house groups", hidden);
const gyMoss = await page.evaluate(() => window.__gameTest.live().y);
console.log("moss ground", gyMoss);
if (Math.abs(gyMoss - 3.04) < 0.02) console.log("WARN parked near warp height");

// Cameras sit in the open meadow, in front of Mossbeard and away from his mushroom house
// at (-130, -155), whose cap swallows tight side shots.
function cam(dist, side, yOff, lookY) {
  return {
    x: MOSS.x - fx * dist + rx * side,
    y: gyMoss + yOff,
    z: MOSS.z - fz * dist + rz * side,
    lx: MOSS.x,
    ly: gyMoss + lookY,
    lz: MOSS.z,
  };
}

async function pose(label, shot, hero) {
  let got = null;
  let placed = null;
  for (let i = 0; i < 6; i++) {
    placed = await page.evaluate((p) => {
      const l = window.__gameTest.live();
      l.noBlink = true;
      l.npcMood = { ...(l.npcMood || {}), mossbeard: "curious" };
      l.talking = false;
      l.cine = null;
      l.x = p.hero.x; l.z = p.hero.z; l.grounded = true; l.speed = 0;
      l.shotCam = p.shot;
      return { shot: p.shot, y: l.y };
    }, { shot, hero });
    await page.waitForTimeout(i === 0 ? 1800 : 700);
    got = await page.evaluate(() => {
      const c = window.__cam || window.__controlsTest?.cam?.();
      if (!c) return null;
      return { x: c.position.x, y: c.position.y, z: c.position.z };
    });
    if (got && Math.hypot(got.x - shot.x, got.y - shot.y, got.z - shot.z) < 0.35) break;
    console.log(label, "cam retry", i, got);
  }
  console.log(label, "set", placed.shot, "heroY", placed.y, "cam", got);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${label}.jpg`, type: "jpeg", quality: 90 });
  console.log("wrote", label);
}

const park = { x: MOSS.x - fx * 16 + rx * 4, z: MOSS.z - fz * 16 + rz * 4 };
// Close-ups of the face and beard. Stay on his right so the mushroom house at (-130,-155) stays out of frame.
await pose("moss-threequarter", cam(2.9, 1.45, 2.05, 1.52), park);
await pose("moss-threequarter-b", cam(2.9, 1.45, 2.05, 1.52), park);
await pose("moss-threequarter-c", cam(2.9, 1.45, 2.05, 1.52), park);
await pose("moss-front", cam(3.05, 0.70, 2.06, 1.54), park);
await pose("moss-profile", cam(0.10, 2.80, 2.00, 1.50), park);
await pose("moss-chin", cam(2.15, 1.20, 1.98, 1.52), park);

await browser.close();
