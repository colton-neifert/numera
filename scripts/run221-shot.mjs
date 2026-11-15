import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const out = process.argv[2] || "screenshots/run221";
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
await page.waitForTimeout(3500);
console.log("boot", await page.evaluate(() => document.body.innerText.slice(0, 120)));

if (!process.env.SKIP_BOOK) {
// --- storybook pages 3 and 4 ---
await page.evaluate(() => {
  const g = window.__gameTest.get?.() ?? {};
  (g.setQuest ?? window.__gameTest.store?.().setQuest)?.("storybookSeen", 0);
  window.__gameTest.live().storybook = "new";
});
await page.waitForSelector('[data-testid="storybook"]', { timeout: 10000 });
for (let i = 1; i <= 6; i++) {
  await page.waitForTimeout(500);
  if (i === 3 || i === 4 || i === 1) {
    await page.screenshot({ path: `${out}/book-${i}.jpg`, type: "jpeg", quality: 90 });
    console.log("wrote book-" + i);
  }
  await page.locator('[data-testid="storybook"]').click({ position: { x: 20, y: 20 } });
}
await page.waitForTimeout(400);
if (await page.locator('[data-testid="storybook"]').count()) {
  await page.locator('[data-testid="storybook-skip"]').click();
  await page.waitForTimeout(300);
}

} // skip books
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
const look = { x: TREE.x + dir.ux * LOOKOUT_OUT, z: TREE.z + dir.uz * LOOKOUT_OUT };


const poses = [
  {
    n: "tree-shut",
    open: false,
    cine: null,
    x: park.x, z: park.z, y: TREE_G,
    cam: (() => {
      const back = treeLocal(-2.5, DOOR_Z + 14);
      return { x: back.x, y: TREE_G + 6.5, z: back.z, lx: TREE.x, ly: TREE_G + 7, lz: TREE.z };
    })(),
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
  {
    n: "tree-open-cine",
    open: true,
    cine: { kind: "hide", phase: "open", t: 2.15, short: true },
    hold: true,
    x: park.x, z: park.z, y: TREE_G,
    cam: null,
  },
  {
    n: "hideout-inside",
    open: true,
    cine: null,
    x: park.x, z: park.z, y: TREE_G,
    cam: (() => {
      const c = treeLocal(0.05, 1.55);
      const t = treeLocal(0.1, -1.2);
      return { x: c.x, y: TREE_G + 1.55, z: c.z, lx: t.x, ly: TREE_G + 0.85, lz: t.z };
    })(),
  },
  {
    n: "hideout-bed-journal",
    open: true,
    cine: null,
    x: park.x, z: park.z, y: TREE_G,
    cam: (() => {
      const c = treeLocal(1.3, 1.3);
      const bed = treeLocal(-0.6, 0.1);
      return { x: c.x, y: TREE_G + 1.35, z: c.z, lx: bed.x, ly: TREE_G + 0.7, lz: bed.z };
    })(),
  },
  {
    n: "hideout-hatch",
    open: true,
    cine: null,
    x: park.x, z: park.z, y: TREE_G,
    cam: (() => {
      const c = treeLocal(0.35, 0.4);
      const h = treeLocal(0.1, -1.15);
      return { x: c.x, y: TREE_G + 1.85, z: c.z, lx: h.x, ly: TREE_G + 0.12, lz: h.z };
    })(),
  },
  {
    n: "lookout-tower",
    open: true,
    cine: null,
    x: look.x, z: look.z, y: TREE_G + LOOKOUT_H + 0.15,
    cam: {
      x: look.x - dir.ux * 2.6,
      y: TREE_G + LOOKOUT_H + 1.55,
      z: look.z - dir.uz * 2.6,
      lx: TREE.x + dir.ux * 55,
      ly: TREE_G + 18,
      lz: TREE.z + dir.uz * 55,
    },
  },
  {
    n: "lookout-wide",
    open: true,
    cine: null,
    x: look.x, z: look.z, y: TREE_G + LOOKOUT_H + 0.15,
    cam: {
      x: look.x - dir.ux * 3.4 + dir.uz * 1.4,
      y: TREE_G + LOOKOUT_H + 2.2,
      z: look.z - dir.uz * 3.4 - dir.ux * 1.4,
      lx: TOWER.x,
      ly: 28,
      lz: TOWER.z,
    },
  },
  {
    n: "tree-giant",
    open: true,
    cine: null,
    x: park.x, z: park.z, y: TREE_G,
    cam: (() => {
      const back = treeLocal(-2.5, DOOR_Z + 14);
      return { x: back.x, y: TREE_G + 6.5, z: back.z, lx: TREE.x, ly: TREE_G + 7, lz: TREE.z };
    })(),
  },
];

for (const s of poses) {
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
  await page.waitForTimeout(2600);
  await page.screenshot({ path: `${out}/${s.n}.jpg`, type: "jpeg", quality: 90 });
  console.log("wrote", s.n, await page.evaluate(() => {
    const l = window.__gameTest.live();
    return { y: +l.y.toFixed(2), cine: l.cine, cam: l.shotCam && { x: +l.shotCam.x.toFixed(1), y: +l.shotCam.y.toFixed(1), z: +l.shotCam.z.toFixed(1) } };
  }));
}

await browser.close();
console.log("done", out);
