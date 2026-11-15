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
await page.waitForTimeout(1400);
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

const POND = { x: -104, z: -176, r: 9.4 };
const DOCK = { x: POND.x + POND.r * 1.18, z: POND.z + 2.4 };
const FALL = { x: POND.x - 7.4, z: POND.z - POND.r * 0.78 };
const GROTTO = { x: FALL.x - 1.2, z: FALL.z - 5.6 };
const LEVER = { x: GROTTO.x, z: GROTTO.z - 0.75 };
const SAFE = { x: POND.x + 5.4, z: POND.z + 9.8 };
const DOOR = { x: POND.x - 1.4, z: POND.z - 2.0 };
const JUNIPER = { x: POND.x + 4.4, z: POND.z + 8.15 };
const FULL_Y = 5.4 - 0.92;
const BED_Y = 0.7;

async function land(x, z, drained, cave = false, yHint = null) {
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
    l.y = p.yHint ?? (p.cave ? 8 : 14);
    l.grounded = false;
  }, { x, z, drained, cave, yHint });
  // Give the lever hook a moment to snap pondDrain before we settle.
  await page.waitForTimeout(700);
  let st = { y: 12, grounded: false, x, z, cave };
  for (let i = 0; i < 24; i++) {
    await page.waitForTimeout(300);
    st = await page.evaluate(() => {
      const l = window.__gameTest.live();
      return { y: l.y, x: l.x, z: l.z, cave: l.cave, grounded: l.grounded };
    });
    if (st.grounded) break;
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
    l.yaw = p.yaw ?? 0;
  }, opts);
  await page.waitForTimeout(2400);
  await page.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 90 });
  const info = await page.evaluate(() => {
    const l = window.__gameTest.live();
    return { y: +l.y.toFixed(2), cave: l.cave, cine: l.cine && l.cine.kind, camY: l.shotCam && +l.shotCam.y.toFixed(2) };
  });
  console.log("wrote", name, info);
}

const bank = await land(DOCK.x + 3.4, DOCK.z + 3.2, false);
const bankY = bank.y;
await shoot("lake-full", {
  drained: false, cineSeen: true, cave: false,
  x: bank.x, z: bank.z, y: bankY,
  cam: { x: DOCK.x + 12, y: bankY + 7.6, z: DOCK.z + 10, lx: POND.x, ly: FULL_Y + 0.15, lz: POND.z },
});

const fallRim = await land(FALL.x + 8.2, FALL.z + 4.8, false);
await shoot("lake-falls", {
  drained: false, cineSeen: true, cave: false,
  x: bank.x, z: bank.z, y: bankY,
  cam: { x: FALL.x + 5.4, y: Math.max(fallRim.y, FULL_Y) + 2.4, z: FALL.z + 4.2, lx: FALL.x, ly: FULL_Y + 2.0, lz: FALL.z },
});

const jLand = await land(JUNIPER.x, JUNIPER.z + 0.1, false);
await shoot("juniper-back", {
  drained: false, cineSeen: true, cave: false,
  x: bank.x, z: bank.z, y: bankY,
  cam: { x: JUNIPER.x + 2.15, y: jLand.y + 1.45, z: JUNIPER.z + 1.85, lx: JUNIPER.x, ly: jLand.y + 0.9, lz: JUNIPER.z },
});
await shoot("juniper-front", {
  drained: false, cineSeen: true, cave: false,
  x: bank.x, z: bank.z, y: bankY,
  cam: { x: JUNIPER.x - 1.7, y: jLand.y + 1.35, z: JUNIPER.z - 1.6, lx: JUNIPER.x, ly: jLand.y + 0.95, lz: JUNIPER.z },
});

// Grotto: land inside the nook, camera stays inside looking at the lever.
const grotto = await land(GROTTO.x, GROTTO.z + 0.15, false, true, 7.8);
const gy = grotto.grounded ? grotto.y : 7.6;
console.log("grotto floor", gy);
await shoot("lever", {
  drained: false, cineSeen: true, cave: true,
  x: GROTTO.x - 0.7, z: GROTTO.z + 1.55, y: gy,
  cam: { x: GROTTO.x + 0.2, y: gy + 1.5, z: GROTTO.z + 1.15, lx: LEVER.x, ly: gy + 0.85, lz: LEVER.z },
});
await shoot("grotto-wide", {
  drained: false, cineSeen: true, cave: true,
  x: GROTTO.x - 0.7, z: GROTTO.z + 1.55, y: gy,
  cam: { x: GROTTO.x, y: gy + 1.55, z: GROTTO.z + 1.35, lx: GROTTO.x, ly: gy + 0.75, lz: GROTTO.z - 0.4 },
});
await shoot("grotto-chest", {
  drained: false, cineSeen: true, cave: true,
  x: GROTTO.x - 0.9, z: GROTTO.z + 1.55, y: gy,
  cam: { x: GROTTO.x - 0.15, y: gy + 1.25, z: GROTTO.z + 1.2, lx: GROTTO.x + 1.15, ly: gy + 0.4, lz: GROTTO.z + 0.35 },
});

const dBank = await land(DOCK.x + 3.4, DOCK.z + 3.2, true);
const dY = dBank.y;
const mid = await land(POND.x, POND.z, true);
const doorLand = await land(DOOR.x + 0.15, DOOR.z + 1.8, true);
console.log("depths bank/center/door", dY, mid.y, doorLand.y, "drop", (dY - mid.y).toFixed(2));

await shoot("lake-drained", {
  drained: true, cineSeen: true, cave: false,
  x: dBank.x, z: dBank.z, y: dY,
  cam: { x: POND.x + 15.5, y: Math.max(dY, FULL_Y) + 8.4, z: POND.z + 13.5, lx: DOOR.x, ly: BED_Y + 0.4, lz: DOOR.z },
});

await shoot("bed-path", {
  drained: true, cineSeen: true, cave: false,
  x: dBank.x, z: dBank.z, y: dY,
  cam: { x: POND.x + 10.2, y: Math.max(dY, FULL_Y) + 3.8, z: POND.z + 5.6, lx: DOOR.x, ly: BED_Y + 0.55, lz: DOOR.z },
});

await shoot("treasure-door", {
  drained: true, cineSeen: true, cave: false,
  x: dBank.x, z: dBank.z, y: dY,
  cam: { x: DOOR.x + 2.8, y: BED_Y + 1.7, z: DOOR.z + 3.6, lx: DOOR.x, ly: BED_Y + 0.95, lz: DOOR.z },
});

const boatX = POND.x + 3.2, boatZ = POND.z + 3.6;
await shoot("bed-close", {
  drained: true, cineSeen: true, cave: false,
  x: dBank.x, z: dBank.z, y: dY,
  cam: { x: boatX + 3.2, y: BED_Y + 1.7, z: boatZ + 2.6, lx: boatX, ly: BED_Y + 0.25, lz: boatZ },
});

const safe = await land(SAFE.x + 0.2, SAFE.z + 0.2, true);
await shoot("safe-pond", {
  drained: true, cineSeen: true, cave: false,
  x: dBank.x, z: dBank.z, y: dY,
  cam: { x: SAFE.x + 3.4, y: safe.y + 1.9, z: SAFE.z + 2.8, lx: SAFE.x, ly: safe.y + 0.25, lz: SAFE.z },
});
await shoot("juniper-drained", {
  drained: true, cineSeen: true, cave: false,
  x: dBank.x, z: dBank.z, y: dY,
  cam: { x: JUNIPER.x + 3.2, y: jLand.y + 1.65, z: JUNIPER.z + 3.4, lx: (JUNIPER.x + SAFE.x) / 2, ly: jLand.y + 0.65, lz: (JUNIPER.z + SAFE.z) / 2 },
});

await shoot("glass-box", {
  drained: true, cineSeen: true, cave: false,
  x: dBank.x, z: dBank.z, y: dY,
  cam: { x: -88, y: dY + 3.6, z: -186, lx: -104, ly: dY + 1.4, lz: -194 },
});
await shoot("glass-box-b", {
  drained: true, cineSeen: true, cave: false,
  x: dBank.x, z: dBank.z, y: dY,
  cam: { x: -96, y: dY + 2.8, z: -186, lx: -104, ly: dY + 1.6, lz: -194 },
});

// Mid-late cine, once the water has clearly dropped.
await page.evaluate(() => {
  const l = window.__gameTest.live();
  const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
  const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
  setQ?.("lakeDrained", 1);
  setQ?.("lakeDrainCine", 0);
  l.house = null;
  l.realm = "surface";
  l.cave = false;
  l.storyOpen = false;
  l.cine = { kind: "drain", phase: "open", t: 3.2 };
});
await page.waitForTimeout(900);
await page.screenshot({ path: `${out}/lake-cine.jpg`, type: "jpeg", quality: 90 });
const cineInfo = await page.evaluate(() => {
  const l = window.__gameTest.live();
  return { y: +l.y.toFixed(2), cine: l.cine && l.cine.kind, t: l.cine && +l.cine.t.toFixed(2), camY: l.shotCam && +l.shotCam.y.toFixed(2), camLy: l.shotCam && +l.shotCam.ly.toFixed(2) };
});
console.log("wrote lake-cine", cineInfo);

console.log("done", out);
await browser.close();
