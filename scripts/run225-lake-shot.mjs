import { chromium } from "playwright";

const out = process.argv[2] || "screenshots/run225";
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 280)));

await page.goto("http://127.0.0.1:8080/?gfx=low&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1200);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(1800);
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
    l.y = 18;
    l.grounded = false;
  }, { x, z, drained, cave });
  await page.waitForTimeout(2800);
  return page.evaluate(() => {
    const l = window.__gameTest.live();
    return { y: l.y, x: l.x, z: l.z, cave: l.cave };
  });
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
  }, opts);
  await page.waitForTimeout(2400);
  await page.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 90 });
  const info = await page.evaluate(() => {
    const l = window.__gameTest.live();
    return { y: +l.y.toFixed(2), cave: l.cave, cine: l.cine && l.cine.kind, camY: l.shotCam && +l.shotCam.y.toFixed(2) };
  });
  console.log("wrote", name, info);
}

const dock = await land(DOCK.x + 1.6, DOCK.z, false);
console.log("dock", dock);
const dockY = dock.y;

await shoot("lake-full", {
  drained: false, cineSeen: true, cave: false,
  x: DOCK.x + 1.6, z: DOCK.z, y: dockY,
  cam: { x: DOCK.x + 9.5, y: dockY + 6.4, z: DOCK.z + 8.5, lx: POND.x, ly: FULL_Y + 0.2, lz: POND.z },
});

const fallBank = await land(FALL.x + 3.8, FALL.z + 5.0, false);
console.log("fall bank", fallBank);
await shoot("lake-falls", {
  drained: false, cineSeen: true, cave: false,
  x: DOCK.x + 1.6, z: DOCK.z, y: dockY,
  cam: { x: FALL.x + 3.6, y: fallBank.y + 2.35, z: FALL.z + 6.2, lx: FALL.x, ly: fallBank.y + 2.1, lz: FALL.z - 0.2 },
});

const jLand = await land(JUNIPER.x + 0.2, JUNIPER.z + 0.2, false);
console.log("juniper ground", jLand);
await shoot("juniper", {
  drained: false, cineSeen: true, cave: false,
  x: DOCK.x + 1.6, z: DOCK.z, y: dockY,
  cam: { x: JUNIPER.x + 2.15, y: jLand.y + 1.55, z: JUNIPER.z + 1.85, lx: JUNIPER.x, ly: jLand.y + 0.95, lz: JUNIPER.z },
});

const grotto = await land(GROTTO.x, GROTTO.z + 0.35, false, true);
console.log("grotto", grotto);
await shoot("lever", {
  drained: false, cineSeen: true, cave: true,
  x: GROTTO.x, z: GROTTO.z + 0.4, y: grotto.y,
  cam: { x: GROTTO.x + 1.15, y: grotto.y + 1.45, z: GROTTO.z + 2.15, lx: LEVER.x, ly: grotto.y + 0.85, lz: LEVER.z },
});

const drainedDock = await land(DOCK.x + 1.6, DOCK.z, true);
console.log("drained dock", drainedDock);
const dY = drainedDock.y;

const bed = await land(DOOR.x + 2.0, DOOR.z + 3.2, true);
console.log("bed", bed);

await shoot("lake-drained", {
  drained: true, cineSeen: true, cave: false,
  x: DOCK.x + 1.6, z: DOCK.z, y: dY,
  cam: { x: DOCK.x + 8.5, y: dY + 7.6, z: DOCK.z + 5.5, lx: POND.x, ly: bed.y + 0.25, lz: POND.z },
});

await shoot("treasure-door", {
  drained: true, cineSeen: true, cave: false,
  x: DOCK.x + 1.6, z: DOCK.z, y: dY,
  cam: { x: DOOR.x + 2.7, y: bed.y + 1.55, z: DOOR.z + 3.1, lx: DOOR.x, ly: bed.y + 0.95, lz: DOOR.z },
});

const safe = await land(SAFE.x + 0.2, SAFE.z + 0.2, true);
console.log("safe", safe);
await shoot("safe-pond", {
  drained: true, cineSeen: true, cave: false,
  x: DOCK.x + 1.6, z: DOCK.z, y: dY,
  cam: { x: SAFE.x + 3.4, y: safe.y + 1.9, z: SAFE.z + 2.8, lx: SAFE.x, ly: safe.y + 0.25, lz: SAFE.z },
});

await shoot("juniper-drained", {
  drained: true, cineSeen: true, cave: false,
  x: DOCK.x + 1.6, z: DOCK.z, y: dY,
  cam: { x: JUNIPER.x + 3.4, y: jLand.y + 1.7, z: JUNIPER.z + 3.6, lx: (JUNIPER.x + SAFE.x) / 2, ly: jLand.y + 0.7, lz: (JUNIPER.z + SAFE.z) / 2 },
});

// Mid-drain cine: water half down, high camera from the east, bubble on.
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
  l.cine = { kind: "drain", phase: "open", t: 2.2, short: true };
  l.shotCam = null;
}, { x: DOCK.x + 1.6, z: DOCK.z, y: dY });
await page.waitForTimeout(900);
await page.screenshot({ path: `${out}/lake-cine.jpg`, type: "jpeg", quality: 90 });
console.log("wrote lake-cine", await page.evaluate(() => {
  const l = window.__gameTest.live();
  return { cine: l.cine && { kind: l.cine.kind, t: +l.cine.t.toFixed(2) }, cam: l.shotCam && { x: +l.shotCam.x.toFixed(1), y: +l.shotCam.y.toFixed(1), z: +l.shotCam.z.toFixed(1) } };
}));

await browser.close();
console.log("done", out);
