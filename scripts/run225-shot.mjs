import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const out = process.argv[2] || "screenshots/run225";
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
await page.waitForTimeout(2000);
await page.addStyleTag({ content: `
  body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }
  [data-testid="minimap"] { display: none !important; opacity: 0 !important; }
` });

const CRYSTAL = { x: 3900, z: 3800 };
const SAPP = { x: 3900 + 2.6, z: 3800 + 3.4 };
const YAW = -0.7;
const around = (lx, ly, lz, g) => {
  const c = Math.cos(YAW), s = Math.sin(YAW);
  return { x: SAPP.x + lx * c + lz * s, y: g + ly, z: SAPP.z - lx * s + lz * c };
};
const L = (x, z) => ({ x: CRYSTAL.x + x, z: CRYSTAL.z + z });

const POND = { x: -104, z: -176, r: 9.4 };
const FALL = { x: POND.x - 7.4, z: POND.z - POND.r * 0.78 };
const GROTTO = { x: FALL.x - 1.2, z: FALL.z - 5.6 };
const LEVER = { x: GROTTO.x, z: GROTTO.z - 0.75 };
const SAFE = { x: POND.x + 5.4, z: POND.z + 9.8 };
const DOOR = { x: POND.x - 1.4, z: POND.z - 2.0 };
const JUNIPER = { x: POND.x + 4.4, z: POND.z + 8.15 };

const goCrystal = async () => {
  await page.evaluate((p) => {
    const l = window.__gameTest.live();
    const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
    const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
    for (const k of ["pipHideoutOpen", "pipCrystalOpen", "pipSapphireCine", "onyxFieldSwoop", "mossbeardMeet", "storybookSeen"]) setQ?.(k, 1);
    l.house = null;
    l.realm = "crystal";
    l.realmName = "A crystal cave";
    l.realmWarp = null;
    l.cine = null;
    l.shotCam = null;
    l.sappHold = false;
    l.cave = false;
    l.speed = 0;
    l.x = p.x;
    l.z = p.z;
    l.y = 20;
    l.grounded = false;
  }, { x: CRYSTAL.x, z: CRYSTAL.z });
  await page.waitForTimeout(3500);
  return page.evaluate(() => window.__gameTest.live().y);
};

const caveG = await goCrystal();
console.log("cave ground", caveG);

const caveShots = [
  {
    n: "cave-wide",
    x: L(0, -0.4).x, z: L(0, -0.4).z,
    cam: { x: L(0.2, -4.8).x, y: caveG + 2.1, z: L(0.2, -4.8).z, lx: L(0.4, 4.2).x, ly: caveG + 0.7, lz: L(0.4, 4.2).z },
  },
  {
    n: "cave-sapphire",
    x: L(0.35, -0.55).x, z: L(0.35, -0.55).z,
    cam: { x: L(-0.4, 0.2).x, y: caveG + 1.15, z: L(-0.4, 0.2).z, lx: SAPP.x, ly: caveG + 0.38, lz: SAPP.z },
  },
  {
    n: "sapp-close-a",
    x: L(0, -8).x, z: L(0, -8).z,
    cam: (() => {
      const c = around(-1.25, 0.82, 1.15, caveG);
      const t = around(0.04, 0.42, 0.52, caveG);
      return { x: c.x, y: c.y, z: c.z, lx: t.x, ly: t.y, lz: t.z };
    })(),
  },
  {
    n: "sapp-close-b",
    x: L(0, -8).x, z: L(0, -8).z,
    cam: (() => {
      const c = around(1.4, 0.78, -0.15, caveG);
      const t = around(0.1, 0.38, 0.22, caveG);
      return { x: c.x, y: c.y, z: c.z, lx: t.x, ly: t.y, lz: t.z };
    })(),
  },
  {
    n: "cave-falls",
    x: L(-0.2, 4.4).x, z: L(-0.2, 4.4).z,
    cam: { x: L(1.5, 4.4).x, y: caveG + 1.55, z: L(1.5, 4.4).z, lx: L(-0.2, 8.0).x, ly: caveG + 1.0, lz: L(-0.2, 8.0).z },
  },
];

for (const s of caveShots) {
  await page.evaluate((p) => {
    const l = window.__gameTest.live();
    const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
    const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
    setQ?.("pipSapphireCine", 1);
    setQ?.("pipCrystalOpen", 1);
    l.sappHold = false;
    l.realm = "crystal";
    l.realmName = "A crystal cave";
    l.realmWarp = null;
    l.house = null;
    l.cave = false;
    l.storyOpen = false;
    l.speed = 0;
    l.x = p.x;
    l.z = p.z;
    l.y = p.y;
    l.grounded = true;
    l.cine = null;
    l.shotCam = p.cam;
  }, { ...s, y: caveG });
  await page.waitForTimeout(2400);
  await page.screenshot({ path: `${out}/${s.n}.jpg`, type: "jpeg", quality: 90 });
  console.log("wrote", s.n);
}

const goLake = async (drained) => {
  await page.evaluate((p) => {
    const l = window.__gameTest.live();
    const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
    const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
    for (const k of ["pipHideoutOpen", "pipCrystalOpen", "pipSapphireCine", "onyxFieldSwoop", "mossbeardMeet", "storybookSeen"]) setQ?.(k, 1);
    setQ?.("lakeDrained", p.drained ? 1 : 0);
    setQ?.("lakeDrainCine", p.drained ? 1 : 0);
    l.house = null;
    l.realm = "surface";
    l.realmName = "";
    l.realmWarp = null;
    l.cine = null;
    l.shotCam = null;
    l.cave = false;
    l.speed = 0;
    l.day = ((17.9 - 6) / 24 + 1) % 1;
    l.x = p.x;
    l.z = p.z;
    l.y = 20;
    l.grounded = false;
  }, { drained, x: POND.x + 12, z: POND.z + 12 });
  await page.waitForTimeout(3500);
  return page.evaluate(() => window.__gameTest.live().y);
};

const lakeG = await goLake(false);
console.log("lake bank", lakeG);

const lakeShots = [
  {
    n: "lake-full",
    drained: false,
    cave: false,
    x: POND.x + 11, z: POND.z + 10,
    cam: { x: POND.x + 16, y: lakeG + 6.5, z: POND.z + 18, lx: POND.x, ly: lakeG + 0.4, lz: POND.z },
  },
  {
    n: "lake-falls",
    drained: false,
    cave: false,
    x: FALL.x + 3.2, z: FALL.z + 4.2,
    cam: { x: FALL.x + 5.5, y: lakeG + 3.2, z: FALL.z + 7.2, lx: FALL.x, ly: lakeG + 2.2, lz: FALL.z - 0.4 },
  },
  {
    n: "juniper",
    drained: false,
    cave: false,
    x: JUNIPER.x + 2.2, z: JUNIPER.z + 2.4,
    cam: { x: JUNIPER.x + 2.8, y: lakeG + 1.7, z: JUNIPER.z + 3.2, lx: JUNIPER.x, ly: lakeG + 0.9, lz: JUNIPER.z },
  },
  {
    n: "lever",
    drained: false,
    cave: true,
    x: GROTTO.x, z: GROTTO.z + 0.6,
    cam: { x: GROTTO.x + 1.6, y: 0, z: GROTTO.z + 2.4, lx: LEVER.x, ly: 0.9, lz: LEVER.z, lift: true },
  },
];

for (const s of lakeShots) {
  await page.evaluate((p) => {
    const l = window.__gameTest.live();
    const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
    const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
    setQ?.("lakeDrained", p.drained ? 1 : 0);
    setQ?.("lakeDrainCine", p.drained ? 1 : 0);
    l.house = null;
    l.realm = "surface";
    l.cave = !!p.cave;
    l.storyOpen = false;
    l.speed = 0;
    l.day = ((17.9 - 6) / 24 + 1) % 1;
    l.x = p.x;
    l.z = p.z;
    l.y = p.y;
    l.grounded = true;
    l.cine = null;
    if (p.cam.lift) {
      const gy = l.y;
      l.shotCam = { x: p.cam.x, y: gy + 1.35, z: p.cam.z, lx: p.cam.lx, ly: gy + p.cam.ly, lz: p.cam.lz };
    } else {
      l.shotCam = p.cam;
    }
  }, { ...s, y: lakeG });
  await page.waitForTimeout(2800);
  await page.screenshot({ path: `${out}/${s.n}.jpg`, type: "jpeg", quality: 90 });
  console.log("wrote", s.n, await page.evaluate(() => {
    const l = window.__gameTest.live();
    return { y: +l.y.toFixed(2), cave: l.cave, drain: l.realm };
  }));
}

const drainedG = await goLake(true);
console.log("drained bank", drainedG);
// Walk the hero into the basin so the floor height is sampled, then shoot.
await page.evaluate((p) => {
  const l = window.__gameTest.live();
  const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
  const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
  setQ?.("lakeDrained", 1);
  setQ?.("lakeDrainCine", 1);
  l.house = null;
  l.realm = "surface";
  l.cave = false;
  l.cine = null;
  l.x = p.x;
  l.z = p.z;
  l.y = 20;
  l.grounded = false;
  l.day = ((17.9 - 6) / 24 + 1) % 1;
}, { x: DOOR.x, z: DOOR.z + 3 });
await page.waitForTimeout(3500);
const bedY = await page.evaluate(() => window.__gameTest.live().y);
console.log("lake bed", bedY);

const drainedShots = [
  {
    n: "lake-drained",
    x: POND.x + 8, z: POND.z + 8,
    cam: { x: POND.x + 14, y: drainedG + 7.2, z: POND.z + 16, lx: POND.x, ly: bedY + 0.4, lz: POND.z },
  },
  {
    n: "treasure-door",
    x: DOOR.x + 2.2, z: DOOR.z + 3.2,
    cam: { x: DOOR.x + 3.4, y: bedY + 1.8, z: DOOR.z + 4.2, lx: DOOR.x, ly: bedY + 0.9, lz: DOOR.z },
  },
  {
    n: "safe-pond",
    x: SAFE.x + 2.4, z: SAFE.z + 2.6,
    cam: { x: SAFE.x + 3.2, y: drainedG + 1.8, z: SAFE.z + 3.8, lx: SAFE.x, ly: drainedG + 0.35, lz: SAFE.z },
  },
  {
    n: "juniper-drained",
    x: JUNIPER.x + 2.2, z: JUNIPER.z + 2.2,
    cam: { x: JUNIPER.x + 3.0, y: drainedG + 1.7, z: JUNIPER.z + 3.4, lx: (JUNIPER.x + SAFE.x) / 2, ly: drainedG + 0.7, lz: (JUNIPER.z + SAFE.z) / 2 },
  },
];

for (const s of drainedShots) {
  await page.evaluate((p) => {
    const l = window.__gameTest.live();
    const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
    const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
    setQ?.("lakeDrained", 1);
    setQ?.("lakeDrainCine", 1);
    l.house = null;
    l.realm = "surface";
    l.cave = false;
    l.storyOpen = false;
    l.speed = 0;
    l.day = ((17.9 - 6) / 24 + 1) % 1;
    l.x = p.x;
    l.z = p.z;
    l.y = p.y;
    l.grounded = true;
    l.cine = null;
    l.shotCam = p.cam;
  }, { ...s, y: s.n === "treasure-door" ? bedY : drainedG });
  await page.waitForTimeout(2800);
  await page.screenshot({ path: `${out}/${s.n}.jpg`, type: "jpeg", quality: 90 });
  console.log("wrote", s.n);
}

// First-drain cine mid-drop
await page.evaluate((p) => {
  const l = window.__gameTest.live();
  const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
  const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
  setQ?.("lakeDrained", 1);
  setQ?.("lakeDrainCine", 0);
  l.house = null;
  l.realm = "surface";
  l.cave = false;
  l.storyOpen = false;
  l.speed = 0;
  l.day = ((17.9 - 6) / 24 + 1) % 1;
  l.x = p.x;
  l.z = p.z;
  l.y = 12;
  l.grounded = true;
  l.cine = { kind: "drain", phase: "open", t: 2.4, short: true };
  l.shotCam = null;
}, { x: FALL.x + 2.4, z: FALL.z + 3.2 });
await page.waitForTimeout(2800);
await page.screenshot({ path: `${out}/lake-cine.jpg`, type: "jpeg", quality: 90 });
console.log("wrote lake-cine", await page.evaluate(() => {
  const l = window.__gameTest.live();
  return { cine: l.cine && { kind: l.cine.kind, t: +l.cine.t.toFixed(2) }, cam: l.shotCam && { y: +l.shotCam.y.toFixed(1) } };
}));

await browser.close();
console.log("done", out);
