import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const out = process.argv[2] || "screenshots/run223";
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
const DOOR_Z = 3.22;
const TREE_G = 2.81;
const CRYSTAL = { x: 3900, z: 3800 };
const treeLocal = (x, z) => {
  const c = Math.cos(YAW), s = Math.sin(YAW);
  return { x: TREE.x + x * c + z * s, z: TREE.z - x * s + z * c };
};
const crystalLocal = (x, z) => ({ x: CRYSTAL.x + x, z: CRYSTAL.z + z });
const door = treeLocal(0, DOOR_Z);
const park = treeLocal(0, DOOR_Z + 3.15);

const quests = (setQ, p) => {
  setQ?.("pipHideoutOpen", p.open ? 1 : 0);
  setQ?.("pipHideoutCine", p.cine?.kind === "hide" ? 0 : 1);
  setQ?.("pipCrystalOpen", p.hatchOpen ? 1 : 0);
  setQ?.("pipSapphireCine", p.cine?.kind === "sapp" ? 0 : 1);
  setQ?.("onyxFieldSwoop", 1);
  setQ?.("mossbeardMeet", 1);
  setQ?.("storybookSeen", 1);
};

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
  l.sappHold = false;
  l.house = null;
  l.realm = "surface";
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
}, { x: park.x, z: park.z, y: TREE_G });
await page.waitForTimeout(7000);
console.log("parked at tree", await page.evaluate(() => {
  const l = window.__gameTest.live();
  return { x: +l.x.toFixed(1), z: +l.z.toFixed(1), y: +l.y.toFixed(2) };
}));

const hideShots = [
  {
    n: "warmup",
    open: true, hatchOpen: false, cine: null,
    x: park.x, z: park.z, y: TREE_G, realm: "surface",
    cam: (() => {
      const c = treeLocal(0.3, DOOR_Z + 3.1);
      return { x: c.x, y: TREE_G + 2.05, z: c.z, lx: door.x, ly: TREE_G + 1.45, lz: door.z };
    })(),
  },
  {
    n: "hideout-inside",
    open: true, hatchOpen: false, cine: null,
    x: park.x, z: park.z, y: TREE_G, realm: "surface",
    cam: (() => {
      const c = treeLocal(0.15, 1.6);
      const t = treeLocal(0.0, -2.35);
      return { x: c.x, y: TREE_G + 1.55, z: c.z, lx: t.x, ly: TREE_G + 0.55, lz: t.z };
    })(),
  },
  {
    n: "hideout-hatch",
    open: true, hatchOpen: false, cine: null,
    x: park.x, z: park.z, y: TREE_G, realm: "surface",
    cam: (() => {
      const c = treeLocal(0.35, 0.45);
      const h = treeLocal(0.15, -1.2);
      return { x: c.x, y: TREE_G + 1.85, z: c.z, lx: h.x, ly: TREE_G + 0.2, lz: h.z };
    })(),
  },
  {
    n: "hatch-open",
    open: true, hatchOpen: true, cine: null,
    x: park.x, z: park.z, y: TREE_G, realm: "surface",
    cam: (() => {
      const c = treeLocal(0.45, 0.55);
      const h = treeLocal(0.15, -1.2);
      return { x: c.x, y: TREE_G + 1.7, z: c.z, lx: h.x, ly: TREE_G + 0.15, lz: h.z };
    })(),
  },
];

for (const s of hideShots) {
  await page.evaluate((p) => {
    const l = window.__gameTest.live();
    const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
    const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
    setQ?.("pipHideoutOpen", p.open ? 1 : 0);
    setQ?.("pipHideoutCine", 1);
    setQ?.("pipCrystalOpen", p.hatchOpen ? 1 : 0);
    setQ?.("pipSapphireCine", 1);
    setQ?.("onyxFieldSwoop", 1);
    setQ?.("mossbeardMeet", 1);
    setQ?.("storybookSeen", 1);
    l.onyxHold = false;
    l.mossHold = false;
    l.hideHold = false;
    l.sappHold = false;
    l.house = null;
    l.realm = p.realm;
    l.realmWarp = null;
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
  await page.waitForTimeout(s.n === "warmup" ? 2000 : 2600);
  if (s.n !== "warmup") {
    await page.screenshot({ path: `${out}/${s.n}.jpg`, type: "jpeg", quality: 90 });
    console.log("wrote", s.n);
  } else {
    console.log("warmup done");
  }
}

// Discover the cave floor height, then shoot the pocket.
await page.evaluate((p) => {
  const l = window.__gameTest.live();
  const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
  const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
  setQ?.("pipHideoutOpen", 1);
  setQ?.("pipCrystalOpen", 1);
  setQ?.("pipSapphireCine", 1);
  setQ?.("onyxFieldSwoop", 1);
  setQ?.("mossbeardMeet", 1);
  setQ?.("storybookSeen", 1);
  l.house = null;
  l.realm = "crystal";
  l.realmName = "A crystal cave";
  l.realmWarp = null;
  l.crystalGate = 0;
  l.cine = null;
  l.shotCam = null;
  l.sappHold = false;
  l.speed = 0;
  l.x = p.x;
  l.z = p.z;
  l.y = 20;
  l.grounded = false;
}, { x: CRYSTAL.x, z: CRYSTAL.z });
await page.waitForTimeout(3500);
const caveG = await page.evaluate(() => {
  const l = window.__gameTest.live();
  return l.y;
});
console.log("cave ground", caveG, await page.evaluate(() => {
  const l = window.__gameTest.live();
  return { realm: l.realm, x: +l.x.toFixed(1), z: +l.z.toFixed(1), y: +l.y.toFixed(2) };
}));

const sappCam = (t) => {
  const u = Math.max(0, Math.min(1, t / 2.2));
  const ease = u * u * (3 - 2 * u);
  const s = crystalLocal(2.6, 3.4);
  const cam = crystalLocal(2.6 - 4.2 + 1.1 * ease, 3.4 - 5.6 + 1.4 * ease);
  return { x: cam.x, y: caveG + 1.55 + 0.15 * ease, z: cam.z, lx: s.x, ly: caveG + 0.45, lz: s.z };
};

const caveShots = [
  {
    n: "tunnel",
    x: crystalLocal(0, -9.4).x, z: crystalLocal(0, -9.4).z, y: caveG,
    cam: (() => {
      const c = crystalLocal(0, -14.2);
      const t = crystalLocal(0, -6.5);
      return { x: c.x, y: caveG + 1.35, z: c.z, lx: t.x, ly: caveG + 1.0, lz: t.z };
    })(),
    cine: null,
  },
  {
    n: "cave-wide",
    x: crystalLocal(0, -0.4).x, z: crystalLocal(0, -0.4).z, y: caveG,
    cam: (() => {
      const c = crystalLocal(0.2, -4.8);
      const t = crystalLocal(0.4, 4.2);
      return { x: c.x, y: caveG + 2.1, z: c.z, lx: t.x, ly: caveG + 0.7, lz: t.z };
    })(),
    cine: null,
  },
  {
    n: "cave-sapphire",
    x: crystalLocal(0.35, -0.55).x, z: crystalLocal(0.35, -0.55).z, y: caveG,
    cam: (() => {
      const c = crystalLocal(-0.4, 0.2);
      const t = crystalLocal(2.6, 3.4);
      return { x: c.x, y: caveG + 1.25, z: c.z, lx: t.x, ly: caveG + 0.35, lz: t.z };
    })(),
    cine: null,
  },
  {
    n: "cave-chest",
    x: crystalLocal(-1.6, 1.2).x, z: crystalLocal(-1.6, 1.2).z, y: caveG,
    cam: (() => {
      const c = crystalLocal(-1.4, 0.1);
      const t = crystalLocal(-3.6, 1.6);
      return { x: c.x, y: caveG + 1.2, z: c.z, lx: t.x, ly: caveG + 0.45, lz: t.z };
    })(),
    cine: null,
  },
  {
    n: "cave-drawing",
    x: crystalLocal(-3.4, -0.4).x, z: crystalLocal(-3.4, -0.4).z, y: caveG,
    cam: (() => {
      const c = crystalLocal(-3.2, -0.2);
      const t = crystalLocal(-5.4, -0.4);
      return { x: c.x, y: caveG + 1.45, z: c.z, lx: t.x, ly: caveG + 1.35, lz: t.z };
    })(),
    cine: null,
  },
  {
    n: "cave-falls",
    x: crystalLocal(-0.2, 4.4).x, z: crystalLocal(-0.2, 4.4).z, y: caveG,
    cam: (() => {
      const c = crystalLocal(1.4, 4.6);
      const t = crystalLocal(-0.2, 8.0);
      return { x: c.x, y: caveG + 1.6, z: c.z, lx: t.x, ly: caveG + 1.1, lz: t.z };
    })(),
    cine: null,
  },
  {
    n: "sapp-cine",
    x: crystalLocal(0.35, -0.55).x, z: crystalLocal(0.35, -0.55).z, y: caveG,
    cam: null,
    cine: { kind: "sapp", phase: "open", t: 1.4, short: true },
    hold: true,
  },
];

for (const s of caveShots) {
  await page.evaluate((p) => {
    const l = window.__gameTest.live();
    const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
    const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
    setQ?.("pipHideoutOpen", 1);
    setQ?.("pipHideoutCine", 1);
    setQ?.("pipCrystalOpen", 1);
    setQ?.("pipSapphireCine", p.cine?.kind === "sapp" ? 0 : 1);
    setQ?.("onyxFieldSwoop", 1);
    setQ?.("mossbeardMeet", 1);
    setQ?.("storybookSeen", 1);
    l.onyxHold = false;
    l.mossHold = false;
    l.hideHold = false;
    l.sappHold = !!p.hold;
    l.house = null;
    l.realm = "crystal";
    l.realmName = "A crystal cave";
    l.realmWarp = null;
    l.crystalGate = 0;
    l.storybook = null;
    l.storyOpen = false;
    l.speed = 0;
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
    return { y: +l.y.toFixed(2), realm: l.realm, cine: l.cine, cam: l.shotCam && { x: +l.shotCam.x.toFixed(1), y: +l.shotCam.y.toFixed(1), z: +l.shotCam.z.toFixed(1) } };
  }));
}

await browser.close();
console.log("done", out);
