import { chromium } from "playwright";
import { mkdirSync } from "fs";

const out = process.argv[2] || "screenshots/run240";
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
const POND = { x: -104, z: -176 };
const FALL = { x: POND.x - 7.4, z: POND.z - 9.4 * 0.78 };
const GROTTO = { x: FALL.x - 1.2, z: FALL.z - 5.6 };
const LEVER = { x: GROTTO.x + 0.55, z: GROTTO.z - 1.25 };
const BANK = { x: POND.x + 28, z: POND.z + 22 };
const GY_GROTTO = 7.14;
const TREASURE_AT = { x: 4100, z: 3800 };
const GY_T = 5.02;

async function quests(pairs) {
  await page.evaluate((ps) => {
    const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
    const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
    for (const [k, v] of Object.entries(ps)) setQ?.(k, v);
  }, pairs);
}

await quests({
  pipHideoutOpen: 1, pipCrystalOpen: 1, pipSapphireCine: 1, onyxFieldSwoop: 1,
  mossbeardMeet: 1, storybookSeen: 1, lakeDrainCine: 1, lakeDrained: 0,
});

// ---- Mossbeard: talk-camera framing, eyes held open ----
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

// Over-the-shoulder talk framing (same idea as the play talk camera, aimed at his face).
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

// Closer face proof, 3/4 in front, outside the mushroom cap.
await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.noBlink = true;
  l.npcMood = { ...(l.npcMood || {}), mossbeard: "curious" };
  l.shotCam = {
    x: p.mx - p.fx * 2.05 + p.rx * 0.7,
    y: p.gy + 1.82,
    z: p.mz - p.fz * 2.05 + p.rz * 0.7,
    lx: p.mx - p.fx * 0.08,
    ly: p.gy + 1.8,
    lz: p.mz - p.fz * 0.08,
  };
}, { mx: MOSS.x, mz: MOSS.z, fx, fz, rx, rz, gy: gyMoss });
await page.waitForTimeout(1800);
await page.screenshot({ path: `${out}/moss-face.jpg`, type: "jpeg", quality: 90 });
console.log("wrote moss-face");

await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.noBlink = true;
  l.npcMood = { ...(l.npcMood || {}), mossbeard: "curious" };
  l.x = p.hx - p.rx * 1.1; l.z = p.hz - p.rz * 1.1;
  l.shotCam = {
    x: p.mx - p.fx * 3.9 + p.rx * 1.15,
    y: p.gy + 1.7,
    z: p.mz - p.fz * 3.9 + p.rz * 1.15,
    lx: p.mx,
    ly: p.gy + 1.25,
    lz: p.mz,
  };
}, { mx: MOSS.x, mz: MOSS.z, fx, fz, rx, rz, gy: gyMoss, hx, hz });
await page.waitForTimeout(1600);
await page.screenshot({ path: `${out}/moss-full.jpg`, type: "jpeg", quality: 90 });
console.log("wrote moss-full");

// ---- Grotto ----
await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.house = null; l.realm = "surface"; l.cave = true; l.hidePondCliff = true;
  l.cine = null; l.talking = false; l.shotCam = null; l.noBlink = false;
  l.x = p.bank.x; l.z = p.bank.z; l.y = 5.5; l.grounded = true; l.speed = 0;
}, { bank: BANK });
await quests({ lakeDrained: 0 });
await page.waitForTimeout(600);

const grottoShots = [
  ["lever", { x: GROTTO.x + 0.05, y: GY_GROTTO + 1.05, z: GROTTO.z + 0.55, lx: LEVER.x, ly: GY_GROTTO + 0.55, lz: LEVER.z }],
  ["grotto-wide", { x: GROTTO.x + 0.1, y: GY_GROTTO + 1.15, z: GROTTO.z + 1.2, lx: GROTTO.x, ly: GY_GROTTO + 0.65, lz: GROTTO.z - 0.3 }],
  ["lever-side", { x: GROTTO.x + 0.7, y: GY_GROTTO + 0.95, z: GROTTO.z + 0.5, lx: LEVER.x, ly: GY_GROTTO + 0.5, lz: LEVER.z }],
  ["grotto-floor", { x: GROTTO.x + 0.1, y: GY_GROTTO + 1.45, z: GROTTO.z + 1.55, lx: GROTTO.x - 0.2, ly: GY_GROTTO + 0.25, lz: GROTTO.z - 0.1 }],
];
for (const [name, cam] of grottoShots) {
  await page.evaluate((p) => {
    const l = window.__gameTest.live();
    l.cave = true; l.hidePondCliff = true; l.shotCam = p.cam;
    l.x = p.bank.x; l.z = p.bank.z; l.y = 5.5; l.grounded = true;
  }, { cam, bank: BANK });
  await page.waitForTimeout(1700);
  await page.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 90 });
  console.log("wrote", name);
}

// Outside the mouth, same proven drained-falls camera as run237, so we can see the threshold.
await quests({ lakeDrained: 1 });
await page.waitForTimeout(3500);
await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.cave = false; l.hidePondCliff = false; l.realm = "surface";
  l.x = p.hero.x; l.z = p.hero.z; l.y = p.hero.y; l.grounded = true; l.speed = 0;
  l.shotCam = p.cam;
}, {
  cam: { x: FALL.x + 1.6, y: 8.2, z: FALL.z + 11.5, lx: FALL.x, ly: 7.4, lz: FALL.z + 1.2 },
  hero: { x: FALL.x + 6.5, z: FALL.z + 8.5, y: 7.2 },
});
await page.waitForTimeout(2000);
await page.screenshot({ path: `${out}/mouth-outside.jpg`, type: "jpeg", quality: 90 });
console.log("wrote mouth-outside");

// A closer look at the nook threshold (rocks/moss over grass).
await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.hidePondCliff = true; l.cave = false;
  l.shotCam = {
    x: p.g.x + 0.4, y: p.gy + 1.5, z: p.g.z + 4.6,
    lx: p.g.x, ly: p.gy + 0.25, lz: p.g.z + 1.8,
  };
}, { g: GROTTO, gy: GY_GROTTO });
await page.waitForTimeout(1700);
await page.screenshot({ path: `${out}/grotto-mouth.jpg`, type: "jpeg", quality: 90 });
console.log("wrote grotto-mouth");

// ---- Treasure room: chest + Nightfall ----
await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.house = null; l.cave = false; l.hidePondCliff = false; l.cine = null; l.talking = false;
  l.realm = "treasure"; l.shotCam = null;
  l.x = p.at.x + 1.2; l.z = p.at.z + 1.5; l.grounded = true; l.speed = 0;
}, { at: TREASURE_AT });
await page.waitForTimeout(2600);
const room = await page.evaluate(() => {
  const l = window.__gameTest.live();
  return { realm: l.realm, x: l.x, y: l.y, z: l.z };
});
console.log("treasure room", room);
const gyT = room.y > 4.5 ? room.y : GY_T;

await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.realm = "treasure";
  l.x = p.at.x - 3.5; l.z = p.at.z + 3; l.grounded = true; l.speed = 0;
  l.shotCam = {
    x: p.at.x + 2.6, y: p.gy + 1.85, z: p.at.z - 0.35,
    lx: p.at.x + 1.4, ly: p.gy + 0.7, lz: p.at.z - 3.5,
  };
}, { at: TREASURE_AT, gy: gyT });
await page.waitForTimeout(2000);
await page.screenshot({ path: `${out}/treasure-chest.jpg`, type: "jpeg", quality: 90 });
console.log("wrote treasure-chest");

await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.shotCam = {
    x: p.at.x + 2.15, y: p.gy + 1.55, z: p.at.z - 1.4,
    lx: p.at.x + 1.2, ly: p.gy + 0.75, lz: p.at.z - 3.7,
  };
}, { at: TREASURE_AT, gy: gyT });
await page.waitForTimeout(1600);
await page.screenshot({ path: `${out}/treasure-chest-close.jpg`, type: "jpeg", quality: 90 });
console.log("wrote treasure-chest-close");

console.log("done");
await browser.close();
