import { chromium } from "playwright";
import { mkdirSync } from "fs";

const out = process.argv[2] || "screenshots/run239";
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
const ELDERS = ["nana", "gran", "silo", "odd", "orrin", "tuck", "pell", "moss"];

await page.evaluate(() => {
  const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
  const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
  for (const k of ["pipHideoutOpen", "pipCrystalOpen", "pipSapphireCine", "onyxFieldSwoop", "mossbeardMeet", "storybookSeen"]) setQ?.(k, 1);
  const l = window.__gameTest.live();
  l.house = null; l.realm = "surface"; l.realmWarp = null; l.cave = false;
  l.storyOpen = false; l.cine = null; l.shotCam = null; l.speed = 0; l.quality = "high";
  l.day = ((17.9 - 6) / 24 + 1) % 1;
});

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
const tallowY = sampleY.find((s) => s.id === "tallow" && s.ok !== false && s.y > 3.5)?.y;
if (tallowY) {
  console.log("ground from tallow", tallowY, "park was", gy);
}
const ground = tallowY || gy;

await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.shotCam = { x: p.o.x, y: p.gy + 4.6, z: p.o.z - 17, lx: p.o.x, ly: p.gy + 1.25, lz: p.o.z + 1.4 };
  l.x = p.o.x; l.z = p.o.z - 22; l.grounded = true;
}, { o: ORIGIN, gy: ground });
await page.waitForTimeout(2200);
await page.screenshot({ path: `${out}/lineup.jpg`, type: "jpeg", quality: 90 });
console.log("wrote lineup");

await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.shotCam = { x: p.o.x, y: p.gy + 2.15, z: p.o.z - 9.2, lx: p.o.x, ly: p.gy + 1.15, lz: p.o.z + 0.6 };
}, { o: ORIGIN, gy: ground });
await page.waitForTimeout(1800);
await page.screenshot({ path: `${out}/lineup-close.jpg`, type: "jpeg", quality: 90 });
console.log("wrote lineup-close");

await page.evaluate((p) => {
  const left = p.o.x - 7;
  const l = window.__gameTest.live();
  l.shotCam = { x: left, y: p.gy + 1.85, z: p.o.z - 6.6, lx: left, ly: p.gy + 1.1, lz: p.o.z + 0.4 };
}, { o: ORIGIN, gy: ground });
await page.waitForTimeout(1800);
await page.screenshot({ path: `${out}/lineup-left.jpg`, type: "jpeg", quality: 90 });
console.log("wrote lineup-left");

await page.evaluate((p) => {
  const right = p.o.x + 7;
  const l = window.__gameTest.live();
  l.shotCam = { x: right, y: p.gy + 1.85, z: p.o.z - 6.6, lx: right, ly: p.gy + 1.1, lz: p.o.z + 0.4 };
}, { o: ORIGIN, gy: ground });
await page.waitForTimeout(1800);
await page.screenshot({ path: `${out}/lineup-right.jpg`, type: "jpeg", quality: 90 });
console.log("wrote lineup-right");

// Elders only, one close row.
const E_COLS = 8, E_SPACING = 1.95;
await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.quality = "high"; l.house = null; l.realm = "surface";
  l.x = p.origin.x; l.z = p.origin.z - 14; l.grounded = true; l.speed = 0;
  window.__npcLineup = {
    x: p.origin.x - ((p.cols - 1) * p.spacing) / 2,
    y: p.gy, z: p.origin.z, spacing: p.spacing, cols: p.cols, ids: p.ids, yaw: p.yaw,
  };
  l.shotCam = { x: p.origin.x, y: p.gy + 1.9, z: p.origin.z - 8.2, lx: p.origin.x, ly: p.gy + 1.15, lz: p.origin.z + 0.3 };
}, { origin: ORIGIN, gy: ground, cols: E_COLS, spacing: E_SPACING, ids: ELDERS, yaw: YAW });
await page.waitForTimeout(2800);
const elderPos = await page.evaluate((ids) => {
  const p = window.__gameTest.live().npcPos || {};
  return ids.map((id) => ({ id, ...(p[id] ? { x: +p[id].x.toFixed(2), z: +p[id].z.toFixed(2) } : { missing: true }) }));
}, ELDERS);
console.log("elder pos", elderPos);
await page.screenshot({ path: `${out}/elders.jpg`, type: "jpeg", quality: 90 });
console.log("wrote elders");

await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.shotCam = { x: p.origin.x, y: p.gy + 1.7, z: p.origin.z - 6.6, lx: p.origin.x, ly: p.gy + 1.2, lz: p.origin.z + 0.2 };
}, { origin: ORIGIN, gy: ground });
await page.waitForTimeout(1600);
await page.screenshot({ path: `${out}/elders-close.jpg`, type: "jpeg", quality: 90 });
console.log("wrote elders-close");

await page.evaluate(() => {
  window.__npcLineup = null;
  const l = window.__gameTest.live();
  l.shotCam = null;
});

console.log("done");
await browser.close();
