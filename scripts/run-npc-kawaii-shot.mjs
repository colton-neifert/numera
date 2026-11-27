import { chromium } from "playwright";
import { mkdirSync } from "fs";

const out = process.argv[2] || "screenshots/run-npc-kawaii";
mkdirSync(out, { recursive: true });
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1400, height: 800 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 280)));

const IDS = [
  "pip", "tallow", "bram", "sela", "oak2", "oak3", "nima", "oak5", "shopkeep", "tuck", "ivy", "odd", "nana", "gran",
  "mira", "nora", "oak0", "oak1", "oak4", "mae", "lila", "fern", "hester", "cora", "maple", "juniper", "nell", "ink",
  "pell", "mill-man", "flint", "pax", "finn", "gil", "kettle", "barley", "moss", "lark", "wren", "ash", "dusk", "rook",
  "cobb", "holt", "bramble", "brant", "hal", "vetch", "garrow", "orrin", "napper", "oak6", "quill", "gale", "silo", "mossbeard",
];
const ELDERS = ["nana", "gran", "silo", "odd", "orrin", "tuck", "pell", "moss"];
const KIDS = ["pip", "tallow", "bram", "sela", "oak2", "oak3", "nima"];
const FEATURED = ["juniper", "mossbeard", "mira", "pip", "nana", "odd", "hal", "shopkeep", "lila", "kettle"];

await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1400);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(2200);
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; } [data-testid="minimap"] { display: none !important; }` });

await page.evaluate((ids) => {
  const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
  const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
  for (const k of ["pipHideoutOpen", "pipCrystalOpen", "pipSapphireCine", "onyxFieldSwoop", "mossbeardMeet", "storybookSeen"]) setQ?.(k, 1);
  const l = window.__gameTest.live();
  l.house = null; l.realm = "surface"; l.realmWarp = null; l.cave = false;
  l.storyOpen = false; l.cine = null; l.shotCam = null; l.speed = 0; l.quality = "high";
  l.day = ((17.9 - 6) / 24 + 1) % 1;
  l.noBlink = true;
  l.talking = false;
  l.talkNpc = null;
  for (const id of ids) l.npcMood[id] = "happy";
}, IDS);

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
const ground = tallowY || gy;
console.log("ground", ground, "park was", gy);

await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.shotCam = { x: p.o.x, y: p.gy + 4.6, z: p.o.z - 17, lx: p.o.x, ly: p.gy + 1.25, lz: p.o.z + 1.4 };
  l.x = p.o.x; l.z = p.o.z - 22; l.grounded = true;
  l.noBlink = true;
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

// Tighter face row on the front line.
await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.shotCam = { x: p.o.x, y: p.gy + 1.55, z: p.o.z - 5.2, lx: p.o.x, ly: p.gy + 1.22, lz: p.o.z };
}, { o: ORIGIN, gy: ground });
await page.waitForTimeout(1800);
await page.screenshot({ path: `${out}/lineup-faces.jpg`, type: "jpeg", quality: 92 });
console.log("wrote lineup-faces");

const E_COLS = 8, E_SPACING = 1.95;
await page.evaluate((p) => {
  const l = window.__gameTest.live();
  window.__npcLineup = {
    x: p.o.x - ((p.cols - 1) * p.spacing) / 2,
    y: p.gy, z: p.o.z, spacing: p.spacing, cols: p.cols, ids: p.ids, yaw: 0,
  };
  l.shotCam = { x: p.o.x, y: p.gy + 1.7, z: p.o.z - 7.2, lx: p.o.x, ly: p.gy + 1.15, lz: p.o.z };
}, { o: ORIGIN, gy: ground, cols: E_COLS, spacing: E_SPACING, ids: ELDERS });
await page.waitForTimeout(2200);
await page.screenshot({ path: `${out}/elders.jpg`, type: "jpeg", quality: 92 });
await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.shotCam = { x: p.o.x, y: p.gy + 1.45, z: p.o.z - 4.4, lx: p.o.x, ly: p.gy + 1.2, lz: p.o.z };
}, { o: ORIGIN, gy: ground });
await page.waitForTimeout(1600);
await page.screenshot({ path: `${out}/elders-close.jpg`, type: "jpeg", quality: 92 });
console.log("wrote elders");

await page.evaluate((p) => {
  const l = window.__gameTest.live();
  window.__npcLineup = {
    x: p.o.x - ((p.ids.length - 1) * 1.5) / 2,
    y: p.gy, z: p.o.z, spacing: 1.5, cols: p.ids.length, ids: p.ids, yaw: 0,
  };
  l.shotCam = { x: p.o.x, y: p.gy + 1.35, z: p.o.z - 5.4, lx: p.o.x, ly: p.gy + 0.95, lz: p.o.z };
}, { o: ORIGIN, gy: ground, ids: KIDS });
await page.waitForTimeout(2200);
await page.screenshot({ path: `${out}/kids.jpg`, type: "jpeg", quality: 92 });
console.log("wrote kids");

await page.evaluate((p) => {
  const l = window.__gameTest.live();
  window.__npcLineup = {
    x: p.o.x - ((p.ids.length - 1) * 1.7) / 2,
    y: p.gy, z: p.o.z, spacing: 1.7, cols: p.ids.length, ids: p.ids, yaw: 0,
  };
  l.shotCam = { x: p.o.x, y: p.gy + 1.55, z: p.o.z - 6.2, lx: p.o.x, ly: p.gy + 1.15, lz: p.o.z };
}, { o: ORIGIN, gy: ground, ids: FEATURED });
await page.waitForTimeout(2200);
await page.screenshot({ path: `${out}/featured.jpg`, type: "jpeg", quality: 92 });
await page.evaluate((p) => {
  const l = window.__gameTest.live();
  l.shotCam = { x: p.o.x - 3.2, y: p.gy + 1.45, z: p.o.z - 3.8, lx: p.o.x - 1.2, ly: p.gy + 1.2, lz: p.o.z };
}, { o: ORIGIN, gy: ground });
await page.waitForTimeout(1600);
await page.screenshot({ path: `${out}/featured-34.jpg`, type: "jpeg", quality: 92 });
console.log("wrote featured");

// CharLab portraits.
const CAMS = {
  face: "facefront",
  three: "face34",
  body: "front",
};
for (const id of FEATURED) {
  const kid = KIDS.includes(id);
  const moss = id === "mossbeard";
  const camQ = kid
    ? "cam=custom&p=0,1.35,-1.25&t=0,1.22,0&fov=26"
    : moss
      ? "cam=custom&p=0,1.95,-1.55&t=0,1.7,0&fov=26"
      : "cam=facefront";
  const url = `http://127.0.0.1:8080/charlab?who=npc&npc=${id}&${camQ}&mood=happy&t=${Date.now()}`;
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(2600);
  await page.screenshot({ path: `${out}/lab-${id}-face.jpg`, type: "jpeg", quality: 92 });
  const bodyQ = moss
    ? "cam=custom&p=-2.4,1.5,-3.8&t=0,1.15,0&fov=30"
    : kid
      ? "cam=custom&p=-2.2,1.15,-3.4&t=0,0.85,0&fov=30"
      : "cam=three";
  await page.goto(`http://127.0.0.1:8080/charlab?who=npc&npc=${id}&${bodyQ}&mood=happy&t=${Date.now()}`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(2200);
  await page.screenshot({ path: `${out}/lab-${id}-three.jpg`, type: "jpeg", quality: 92 });
  console.log("wrote lab", id);
}

await browser.close();
console.log("done", out);
