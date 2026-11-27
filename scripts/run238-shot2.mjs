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
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 300)));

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

// Proven path in front of the keep (first pass: people stood on this ground).
const ORIGIN = { x: 0, z: 50 };
await page.evaluate((o) => {
  const l = window.__gameTest.live();
  l.house = null; l.realm = "surface"; l.shotCam = null;
  l.x = o.x; l.z = o.z; l.grounded = true; l.speed = 0;
}, ORIGIN);
await page.waitForTimeout(2200);
const gy = await page.evaluate(() => window.__gameTest.live().y);
console.log("path y", gy, await page.evaluate(() => ({ x: window.__gameTest.live().x, z: window.__gameTest.live().z })));

const COLS = 14, SPACING = 1.85, YAW = 0;
await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.quality = "high"; l.house = null; l.realm = "surface";
  l.x = p.origin.x; l.z = p.origin.z - 18; l.y = p.gy; l.grounded = true; l.speed = 0; l.yaw = Math.PI;
  window.__npcLineup = {
    x: p.origin.x - ((p.cols - 1) * p.spacing) / 2,
    y: p.gy, z: p.origin.z, spacing: p.spacing, cols: p.cols, ids: p.ids, yaw: p.yaw,
  };
}, { origin: ORIGIN, gy, cols: COLS, spacing: SPACING, ids: IDS, yaw: YAW });
await page.waitForTimeout(3000);

const midZ = ORIGIN.z - 1.2 * SPACING;
await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.shotCam = { x: p.o.x, y: p.gy + 4.8, z: p.o.z - 18, lx: p.o.x, ly: p.gy + 1.2, lz: p.midZ };
  l.x = p.o.x; l.z = p.o.z - 22; l.y = p.gy; l.grounded = true;
}, { o: ORIGIN, gy, midZ });
await page.waitForTimeout(2200);
await page.screenshot({ path: `${out}/lineup.jpg`, type: "jpeg", quality: 90 });
console.log("wrote lineup");

await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.shotCam = { x: p.o.x, y: p.gy + 2.6, z: p.o.z - 9.5, lx: p.o.x, ly: p.gy + 1.05, lz: p.o.z - 0.2 };
}, { o: ORIGIN, gy });
await page.waitForTimeout(1800);
await page.screenshot({ path: `${out}/lineup-close.jpg`, type: "jpeg", quality: 90 });
console.log("wrote lineup-close");

await page.evaluate((p) => {
  const l = window.__gameTest.live();
  const left = p.o.x - 7.5;
  l.shotCam = { x: left, y: p.gy + 2.15, z: p.o.z - 7, lx: left, ly: p.gy + 1.0, lz: p.o.z + 0.3 };
}, { o: ORIGIN, gy });
await page.waitForTimeout(1800);
await page.screenshot({ path: `${out}/lineup-left.jpg`, type: "jpeg", quality: 90 });
console.log("wrote lineup-left");

await page.evaluate((p) => {
  const l = window.__gameTest.live();
  const right = p.o.x + 7.5;
  l.shotCam = { x: right, y: p.gy + 2.15, z: p.o.z - 7, lx: right, ly: p.gy + 1.0, lz: p.o.z + 0.3 };
}, { o: ORIGIN, gy });
await page.waitForTimeout(1800);
await page.screenshot({ path: `${out}/lineup-right.jpg`, type: "jpeg", quality: 90 });
console.log("wrote lineup-right");

// Snap home.
await page.evaluate(() => {
  window.__npcLineup = null;
  const l = window.__gameTest.live();
  l.shotCam = null; l.house = null; l.realm = "surface";
});
await page.waitForTimeout(2800);

// Square: park near Mira, aim at whoever is actually there.
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.house = null; l.realm = "surface"; l.shotCam = null;
  l.x = -14; l.z = -86; l.grounded = true; l.speed = 0;
  l.day = ((17.9 - 6) / 24 + 1) % 1;
});
await page.waitForTimeout(2500);
const sq = await page.evaluate(() => {
  const l = window.__gameTest.live();
  const p = l.npcPos || {};
  const ids = ["mira", "nora", "tallow", "oak0", "oak1", "tuck", "ash"];
  const folk = {};
  for (const id of ids) if (p[id]) folk[id] = { x: p[id].x, z: p[id].z };
  return { x: l.x, y: l.y, z: l.z, house: l.house, folk };
});
console.log("square", sq);
const aim = sq.folk.mira || sq.folk.nora || sq.folk.tallow || { x: -14, z: -92 };
await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.shotCam = {
    x: p.aim.x + 6.5, y: p.y + 2.35, z: p.aim.z + 7.5,
    lx: p.aim.x, ly: p.y + 1.1, lz: p.aim.z,
  };
  l.x = p.aim.x + 9; l.z = p.aim.z + 10; l.y = p.y; l.grounded = true;
}, { aim, y: sq.y });
await page.waitForTimeout(2200);
await page.screenshot({ path: `${out}/town-square.jpg`, type: "jpeg", quality: 90 });
console.log("wrote town-square");

// Market wider + left/right.
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.shotCam = null; l.house = null; l.realmWarp = null; l.realm = "market";
  l.x = 5400; l.z = 5295; l.y = 6; l.grounded = true; l.speed = 0;
});
await page.waitForTimeout(3000);
const mkY = await page.evaluate(() => window.__gameTest.live().y);
console.log("market y", mkY, "realm", await page.evaluate(() => window.__gameTest.live().realm));

await page.evaluate((y) => {
  const l = window.__gameTest.live();
  l.shotCam = { x: 5400, y: y + 6.5, z: 5284, lx: 5400, ly: y + 1.3, lz: 5308 };
  l.x = 5400; l.z = 5282; l.y = y; l.grounded = true;
}, mkY);
await page.waitForTimeout(2200);
await page.screenshot({ path: `${out}/town-market.jpg`, type: "jpeg", quality: 90 });
console.log("wrote town-market");

await page.evaluate((y) => {
  const l = window.__gameTest.live();
  l.shotCam = { x: 5390, y: y + 2.6, z: 5303, lx: 5391, ly: y + 1.15, lz: 5308.5 };
  l.x = 5390; l.z = 5301; l.y = y; l.grounded = true;
}, mkY);
await page.waitForTimeout(1800);
await page.screenshot({ path: `${out}/town-market-left.jpg`, type: "jpeg", quality: 90 });
console.log("wrote town-market-left");

await page.evaluate((y) => {
  const l = window.__gameTest.live();
  l.shotCam = { x: 5408, y: y + 2.6, z: 5303, lx: 5409, ly: y + 1.15, lz: 5308.5 };
  l.x = 5408; l.z = 5301; l.y = y; l.grounded = true;
}, mkY);
await page.waitForTimeout(1800);
await page.screenshot({ path: `${out}/town-market-right.jpg`, type: "jpeg", quality: 90 });
console.log("wrote town-market-right");

console.log("done", out);
await browser.close();
