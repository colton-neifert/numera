import { chromium } from "playwright";

const out = process.argv[2] || "screenshots/run226";
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 280)));

await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1200);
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

const POND = { x: -104, z: -176, r: 9.4 };
const DOCK = { x: POND.x + POND.r * 1.18, z: POND.z + 2.4 };
const FALL = { x: POND.x - 7.4, z: POND.z - POND.r * 0.78 };
const GROTTO = { x: FALL.x - 1.2, z: FALL.z - 5.6 };
const LEVER = { x: GROTTO.x, z: GROTTO.z - 0.75 };
const SAFE = { x: POND.x + 5.4, z: POND.z + 9.8 };
const DOOR = { x: POND.x - 1.4, z: POND.z - 2.0 };
const JUNIPER = { x: POND.x + 4.4, z: POND.z + 8.15 };
const FULL_Y = 5.4 - 0.92;

async function land(x, z, drained, cave = false) {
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
    l.cave = !!p.cave;
    l.storyOpen = false;
    l.speed = 0;
    l.day = ((17.9 - 6) / 24 + 1) % 1;
    l.x = p.x;
    l.z = p.z;
    l.y = p.cave ? 8 : 14;
    l.grounded = false;
  }, { x, z, drained, cave });
  let st = { y: 14, grounded: false, x, z, cave };
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(400);
    st = await page.evaluate(() => {
      const l = window.__gameTest.live();
      return { y: l.y, x: l.x, z: l.z, cave: l.cave, grounded: l.grounded };
    });
    if (st.grounded && (cave || st.y < 12)) break;
  }
  console.log("land", { x, z, drained, cave, ...st });
  return st;
}

async function shoot(name, opts) {
  await page.evaluate((p) => {
    const l = window.__gameTest.live();
    const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
    const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
    setQ?.("lakeDrained", p.drained ? 1 : 0);
    setQ?.("lakeDrainCine", p.cineSeen ? 1 : (p.drained ? 1 : 0));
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
    l.cine = p.cine ?? null;
    l.shotCam = p.cam;
    l.yaw = p.yaw ?? l.yaw;
  }, opts);
  await page.waitForTimeout(2600);
  await page.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 90 });
  const info = await page.evaluate(() => {
    const l = window.__gameTest.live();
    return { y: +l.y.toFixed(2), cave: l.cave, cine: l.cine && l.cine.kind, camY: l.shotCam && +l.shotCam.y.toFixed(2) };
  });
  console.log("wrote", name, info);
}

const dock = await land(DOCK.x + 1.8, DOCK.z + 0.4, false);
const dockY = dock.y;

await shoot("lake-full", {
  drained: false, cineSeen: true, cave: false,
  x: DOCK.x + 1.8, z: DOCK.z + 0.4, y: dockY,
  cam: { x: DOCK.x + 10.5, y: dockY + 7.2, z: DOCK.z + 9.0, lx: POND.x, ly: FULL_Y + 0.2, lz: POND.z },
});

const fallBank = await land(FALL.x + 3.8, FALL.z + 5.0, false);
await shoot("lake-falls", {
  drained: false, cineSeen: true, cave: false,
  x: DOCK.x + 1.8, z: DOCK.z + 0.4, y: dockY,
  cam: { x: FALL.x + 3.8, y: fallBank.y + 2.5, z: FALL.z + 6.4, lx: FALL.x, ly: fallBank.y + 2.2, lz: FALL.z - 0.2 },
});

const jLand = await land(JUNIPER.x + 0.15, JUNIPER.z + 0.15, false);
await shoot("juniper-back", {
  drained: false, cineSeen: true, cave: false,
  x: DOCK.x + 1.8, z: DOCK.z + 0.4, y: dockY,
  cam: { x: JUNIPER.x + 2.2, y: jLand.y + 1.45, z: JUNIPER.z + 1.9, lx: JUNIPER.x, ly: jLand.y + 0.9, lz: JUNIPER.z },
});
await shoot("juniper-front", {
  drained: false, cineSeen: true, cave: false,
  x: DOCK.x + 1.8, z: DOCK.z + 0.4, y: dockY,
  cam: { x: JUNIPER.x - 1.6, y: jLand.y + 1.4, z: JUNIPER.z - 1.5, lx: JUNIPER.x, ly: jLand.y + 0.95, lz: JUNIPER.z },
});

// Grotto: don't fall onto the hill; park on an explicit floor.
const grotto = await land(GROTTO.x, GROTTO.z + 0.3, false, true);
const grottoY = grotto.grounded && grotto.y < 10 ? grotto.y : 7.6;
await shoot("lever", {
  drained: false, cineSeen: true, cave: true,
  x: GROTTO.x, z: GROTTO.z + 0.55, y: grottoY,
  cam: { x: GROTTO.x + 0.35, y: grottoY + 1.55, z: GROTTO.z + 2.35, lx: LEVER.x, ly: grottoY + 0.95, lz: LEVER.z },
});
await shoot("grotto-wide", {
  drained: false, cineSeen: true, cave: true,
  x: GROTTO.x, z: GROTTO.z + 0.4, y: grottoY,
  cam: { x: GROTTO.x - 0.15, y: grottoY + 1.7, z: GROTTO.z + 2.6, lx: GROTTO.x, ly: grottoY + 0.85, lz: GROTTO.z - 0.4 },
});

const drainedDock = await land(DOCK.x + 2.2, DOCK.z + 0.8, true);
const dY = drainedDock.y;
const bed = await land(DOOR.x + 1.6, DOOR.z + 2.4, true);
const bedY = bed.y;

await shoot("lake-drained", {
  drained: true, cineSeen: true, cave: false,
  x: DOOR.x + 1.2, z: DOOR.z + 2.0, y: bedY,
  cam: { x: DOCK.x + 11.5, y: dY + 9.8, z: DOCK.z + 7.2, lx: POND.x, ly: bedY + 0.4, lz: POND.z },
});

await shoot("treasure-door", {
  drained: true, cineSeen: true, cave: false,
  x: DOOR.x + 1.2, z: DOOR.z + 2.0, y: bedY,
  cam: { x: DOOR.x + 2.4, y: bedY + 1.7, z: DOOR.z + 3.4, lx: DOOR.x, ly: bedY + 1.05, lz: DOOR.z },
});

await shoot("bed-path", {
  drained: true, cineSeen: true, cave: false,
  x: DOOR.x + 1.2, z: DOOR.z + 2.0, y: bedY,
  cam: { x: POND.x + 8.2, y: dY + 4.4, z: POND.z + 3.6, lx: DOOR.x, ly: bedY + 0.6, lz: DOOR.z },
});

const boatX = POND.x + 3.2, boatZ = POND.z + 3.6;
const boat = await land(boatX + 0.4, boatZ + 0.4, true);
await shoot("bed-close", {
  drained: true, cineSeen: true, cave: false,
  x: boat.x, z: boat.z, y: boat.y,
  cam: { x: boatX + 3.2, y: boat.y + 1.8, z: boatZ + 2.6, lx: boatX, ly: boat.y + 0.3, lz: boatZ },
});

const safe = await land(SAFE.x + 0.2, SAFE.z + 0.2, true);
await shoot("safe-pond", {
  drained: true, cineSeen: true, cave: false,
  x: DOCK.x + 2.2, z: DOCK.z + 0.8, y: dY,
  cam: { x: SAFE.x + 3.4, y: safe.y + 1.9, z: SAFE.z + 2.8, lx: SAFE.x, ly: safe.y + 0.25, lz: SAFE.z },
});

await shoot("juniper-drained", {
  drained: true, cineSeen: true, cave: false,
  x: DOCK.x + 2.2, z: DOCK.z + 0.8, y: dY,
  cam: { x: JUNIPER.x + 3.4, y: jLand.y + 1.7, z: JUNIPER.z + 3.6, lx: (JUNIPER.x + SAFE.x) / 2, ly: jLand.y + 0.7, lz: (JUNIPER.z + SAFE.z) / 2 },
});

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
  l.y = p.y;
  l.grounded = true;
  l.cine = { kind: "drain", phase: "open", t: 2.4, short: true };
  l.shotCam = null;
}, { x: DOCK.x + 2.2, z: DOCK.z + 0.8, y: dY });
await page.waitForTimeout(1100);
await page.screenshot({ path: `${out}/lake-cine.jpg`, type: "jpeg", quality: 90 });
console.log("wrote lake-cine", await page.evaluate(() => {
  const l = window.__gameTest.live();
  return { cine: l.cine && { kind: l.cine.kind, t: +l.cine.t.toFixed(2) }, cam: l.shotCam && { x: +l.shotCam.x.toFixed(1), y: +l.shotCam.y.toFixed(1), z: +l.shotCam.z.toFixed(1) } };
}));

await browser.close();
console.log("done", out);
