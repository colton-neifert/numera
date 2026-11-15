import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const out = process.argv[2] || "screenshots/run222";
mkdirSync(out, { recursive: true });
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 280)));

await page.goto("http://127.0.0.1:8080/?gfx=low&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(2500);

await page.addStyleTag({ content: `
  body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }
  [data-testid="minimap"] { display: none !important; opacity: 0 !important; }
` });

const TREE = { x: -90, z: -145 };
const YAW = -0.5;
const TOWER = { x: -40, z: -24 };
const LOOKOUT_H = 9.7;
const LOOKOUT_OUT = 6.15;
const DOOR_Z = 3.22;
const TREE_G = 2.81;
const treeLocal = (x, z) => {
  const c = Math.cos(YAW), s = Math.sin(YAW);
  return { x: TREE.x + x * c + z * s, z: TREE.z - x * s + z * c };
};
const dir = (() => {
  const dx = TOWER.x - TREE.x, dz = TOWER.z - TREE.z;
  const L = Math.hypot(dx, dz);
  return { ux: dx / L, uz: dz / L, L };
})();
const door = treeLocal(0, DOOR_Z);
const park = treeLocal(0, DOOR_Z + 3.15);

// Park at the tree early, without shotCam, so grass tiles rebuild at full speed with the footprint skip.
await page.evaluate((p) => {
  const l = window.__gameTest.live();
  const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
  const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
  setQ?.("pipHideoutOpen", 1);
  setQ?.("pipHideoutCine", 1);
  setQ?.("onyxFieldSwoop", 1);
  setQ?.("mossbeardMeet", 1);
  setQ?.("storybookSeen", 1);
  l.onyxHold = false;
  l.mossHold = false;
  l.hideHold = false;
  l.house = null;
  l.storybook = null;
  l.storyOpen = false;
  l.speed = 0;
  l.day = (((17.9 - 6) % 24) + 24) % 24 / 24;
  l.x = p.x;
  l.z = p.z;
  l.y = p.y;
  l.grounded = true;
  l.cine = null;
  l.shotCam = null;
  // Nudge the gameplay camera toward the tree by standing at the door.
}, { x: park.x, z: park.z, y: TREE_G, tx: TREE.x, tz: TREE.z });
await page.waitForTimeout(7000);
console.log("parked at tree", await page.evaluate(() => {
  const l = window.__gameTest.live();
  return { x: +l.x.toFixed(1), z: +l.z.toFixed(1), y: +l.y.toFixed(2) };
}));



const poses = [
  {
    n: "warmup",
    open: true,
    cine: null,
    x: park.x, z: park.z, y: TREE_G,
    cam: (() => {
      const c = treeLocal(0.3, DOOR_Z + 3.1);
      return { x: c.x, y: TREE_G + 2.05, z: c.z, lx: door.x, ly: TREE_G + 1.45, lz: door.z };
    })(),
  },
  {
    n: "hideout-inside",
    open: true,
    cine: null,
    x: park.x, z: park.z, y: TREE_G,
    cam: (() => {
      const c = treeLocal(0.0, 1.85);
      const t = treeLocal(0.15, -1.15);
      return { x: c.x, y: TREE_G + 1.55, z: c.z, lx: t.x, ly: TREE_G + 1.05, lz: t.z };
    })(),
  },
  {
    n: "hideout-bed-journal",
    open: true,
    cine: null,
    x: park.x, z: park.z, y: TREE_G,
    cam: (() => {
      const c = treeLocal(0.7, 1.35);
      const bed = treeLocal(-0.5, 0.05);
      return { x: c.x, y: TREE_G + 1.42, z: c.z, lx: bed.x, ly: TREE_G + 0.78, lz: bed.z };
    })(),
  },
  {
    n: "hideout-desk",
    open: true,
    cine: null,
    x: park.x, z: park.z, y: TREE_G,
    cam: (() => {
      const c = treeLocal(0.05, 1.15);
      const d = treeLocal(1.15, 0.45);
      return { x: c.x, y: TREE_G + 1.45, z: c.z, lx: d.x, ly: TREE_G + 0.88, lz: d.z };
    })(),
  },
  {
    n: "hideout-hatch",
    open: true,
    cine: null,
    x: park.x, z: park.z, y: TREE_G,
    cam: (() => {
      const c = treeLocal(0.35, 0.35);
      const h = treeLocal(0.15, -1.2);
      return { x: c.x, y: TREE_G + 1.9, z: c.z, lx: h.x, ly: TREE_G + 0.18, lz: h.z };
    })(),
  },
  {
    n: "hideout-window",
    open: true,
    cine: null,
    x: park.x, z: park.z, y: TREE_G,
    cam: (() => {
      const c = treeLocal(-0.9, -0.45);
      const w = treeLocal(2.7, -0.45);
      return { x: c.x, y: TREE_G + 1.58, z: c.z, lx: w.x, ly: TREE_G + 1.58, lz: w.z };
    })(),
  },
  {
    n: "tree-open-cine",
    open: true,
    cine: { kind: "hide", phase: "open", t: 2.2, short: true },
    hold: true,
    x: park.x, z: park.z, y: TREE_G,
    cam: null,
  },
  {
    n: "tree-door",
    open: false,
    cine: null,
    x: park.x, z: park.z, y: TREE_G,
    cam: (() => {
      const c = treeLocal(0.3, DOOR_Z + 3.1);
      return { x: c.x, y: TREE_G + 2.05, z: c.z, lx: door.x, ly: TREE_G + 1.45, lz: door.z };
    })(),
  },
];

const order = ["warmup", "tree-door", "hideout-inside", "hideout-bed-journal", "hideout-desk", "hideout-hatch", "hideout-window", "tree-open-cine"];
const posed = order.map((n) => poses.find((p) => p.n === n)).filter(Boolean);
for (const s of posed) {
  await page.evaluate((p) => {
    const l = window.__gameTest.live();
    const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
    const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
    setQ?.("pipHideoutOpen", p.open ? 1 : 0);
    setQ?.("pipHideoutCine", p.cine ? 0 : 1);
    setQ?.("onyxFieldSwoop", 1);
    setQ?.("mossbeardMeet", 1);
    setQ?.("storybookSeen", 1);
    l.onyxHold = false;
    l.mossHold = false;
    l.hideHold = !!p.hold;
    l.house = null;
    l.storybook = null;
    l.storyOpen = false;
    l.speed = 0;
    l.day = (((17.9 - 6) % 24) + 24) % 24 / 24;
    l.x = p.x;
    l.z = p.z;
    l.y = p.y;
    l.grounded = true;
    l.cine = p.cine;
    l.shotCam = p.cam;
  }, s);
  await page.waitForTimeout(2800);
  await page.screenshot({ path: `${out}/${s.n}.jpg`, type: "jpeg", quality: 90 });
  console.log("wrote", s.n, await page.evaluate(() => {
    const l = window.__gameTest.live();
    return { y: +l.y.toFixed(2), cine: l.cine, cam: l.shotCam && { x: +l.shotCam.x.toFixed(1), y: +l.shotCam.y.toFixed(1), z: +l.shotCam.z.toFixed(1) } };
  }));
}

await browser.close();
console.log("done", out);
