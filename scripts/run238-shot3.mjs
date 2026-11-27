import { chromium } from "playwright";
import { mkdirSync } from "fs";

const out = process.argv[2] || "screenshots/run238";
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
await page.waitForTimeout(2200);
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; } [data-testid="minimap"] { display: none !important; }` });

const IDS = [
  "pip", "tallow", "bram", "sela", "oak2", "oak3", "nima", "oak5", "shopkeep", "tuck", "ivy", "odd", "nana", "gran",
  "mira", "nora", "oak0", "oak1", "oak4", "mae", "lila", "fern", "hester", "cora", "maple", "juniper", "nell", "ink",
  "pell", "mill-man", "flint", "pax", "finn", "gil", "kettle", "barley", "moss", "lark", "wren", "ash", "dusk", "rook",
  "cobb", "holt", "bramble", "brant", "hal", "vetch", "garrow", "orrin", "napper", "oak6", "quill", "gale", "silo", "mossbeard",
];

await page.evaluate(() => {
  const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
  const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
  for (const k of ["pipHideoutOpen", "pipCrystalOpen", "pipSapphireCine", "onyxFieldSwoop", "mossbeardMeet", "storybookSeen"]) setQ?.(k, 1);
  const l = window.__gameTest.live();
  l.house = null; l.realm = "surface"; l.realmWarp = null; l.cave = false;
  l.storyOpen = false; l.cine = null; l.shotCam = null; l.speed = 0; l.quality = "high";
  l.day = ((17.9 - 6) / 24 + 1) % 1;
});

// Grass east of the castle road, same proven field.
const ORIGIN = { x: 14, z: 48 };
await page.evaluate((o) => {
  const l = window.__gameTest.live();
  l.house = null; l.realm = "surface"; l.shotCam = null;
  l.x = o.x; l.z = o.z; l.grounded = true; l.speed = 0;
}, ORIGIN);
await page.waitForTimeout(2200);
const park = await page.evaluate(() => {
  const l = window.__gameTest.live();
  return { x: l.x, y: l.y, z: l.z };
});
console.log("park", park);
const gy = park.y;

const COLS = 14, SPACING = 1.85, YAW = 0;
await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.quality = "high"; l.house = null; l.realm = "surface";
  l.x = p.origin.x; l.z = p.origin.z - 16; l.grounded = true; l.speed = 0;
  window.__npcLineup = {
    x: p.origin.x - ((p.cols - 1) * p.spacing) / 2,
    y: p.gy, z: p.origin.z, spacing: p.spacing, cols: p.cols, ids: p.ids, yaw: p.yaw,
  };
}, { origin: ORIGIN, gy, cols: COLS, spacing: SPACING, ids: IDS, yaw: YAW });
await page.waitForTimeout(3200);

const sampleY = await page.evaluate((ids) => {
  const scene = window.__scene;
  return ids.slice(0, 8).map((id) => {
    const o = scene?.getObjectByName?.(`npc-${id}`);
    if (!o) return { id, ok: false };
    return { id, y: +o.position.y.toFixed(2), x: +o.position.x.toFixed(2), z: +o.position.z.toFixed(2) };
  });
}, IDS);
console.log("sample y", sampleY);

await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.shotCam = { x: p.o.x, y: p.gy + 6.2, z: p.o.z - 18, lx: p.o.x, ly: p.gy + 1.35, lz: p.o.z - 1.2 };
  l.x = p.o.x; l.z = p.o.z - 22; l.grounded = true;
}, { o: ORIGIN, gy });
await page.waitForTimeout(2200);
await page.screenshot({ path: `${out}/lineup.jpg`, type: "jpeg", quality: 90 });
console.log("wrote lineup");

await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.shotCam = { x: p.o.x, y: p.gy + 3.3, z: p.o.z - 10, lx: p.o.x, ly: p.gy + 1.15, lz: p.o.z - 0.2 };
}, { o: ORIGIN, gy });
await page.waitForTimeout(1800);
await page.screenshot({ path: `${out}/lineup-close.jpg`, type: "jpeg", quality: 90 });
console.log("wrote lineup-close");

await page.evaluate((p) => {
  const left = p.o.x - 7;
  const l = window.__gameTest.live();
  l.shotCam = { x: left, y: p.gy + 2.4, z: p.o.z - 7.2, lx: left, ly: p.gy + 1.05, lz: p.o.z + 0.2 };
}, { o: ORIGIN, gy });
await page.waitForTimeout(1800);
await page.screenshot({ path: `${out}/lineup-left.jpg`, type: "jpeg", quality: 90 });
console.log("wrote lineup-left");

await page.evaluate((p) => {
  const right = p.o.x + 7;
  const l = window.__gameTest.live();
  l.shotCam = { x: right, y: p.gy + 2.4, z: p.o.z - 7.2, lx: right, ly: p.gy + 1.05, lz: p.o.z + 0.2 };
}, { o: ORIGIN, gy });
await page.waitForTimeout(1800);
await page.screenshot({ path: `${out}/lineup-right.jpg`, type: "jpeg", quality: 90 });
console.log("wrote lineup-right");

await page.evaluate(() => {
  window.__npcLineup = null;
  const l = window.__gameTest.live();
  l.shotCam = null; l.house = null; l.realm = "surface";
});
await page.waitForTimeout(2800);

// Square: aim at Nora on the green (Mira is up the apple tree).
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.house = null; l.realm = "surface"; l.shotCam = null;
  l.x = -4; l.z = -82; l.grounded = true; l.speed = 0;
  l.day = ((17.9 - 6) / 24 + 1) % 1;
});
await page.waitForTimeout(2500);
const sq = await page.evaluate(() => {
  const l = window.__gameTest.live();
  const p = l.npcPos || {};
  const folk = {};
  for (const id of ["nora", "oak0", "oak1", "tuck", "tallow", "mira"]) {
    if (p[id]) folk[id] = { x: p[id].x, z: p[id].z };
  }
  return { x: l.x, y: l.y, z: l.z, folk };
});
console.log("square", sq);
const aim = sq.folk.nora || sq.folk.oak1 || { x: -4, z: -90 };
await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.shotCam = {
    x: p.aim.x + 7, y: p.y + 2.4, z: p.aim.z + 8,
    lx: p.aim.x - 1, ly: p.y + 1.1, lz: p.aim.z - 1,
  };
  l.x = p.aim.x + 9; l.z = p.aim.z + 11; l.grounded = true;
}, { aim, y: sq.y });
await page.waitForTimeout(2200);
await page.screenshot({ path: `${out}/town-square.jpg`, type: "jpeg", quality: 90 });
console.log("wrote town-square");

console.log("done");
await browser.close();
