import { chromium } from "playwright";
import { mkdirSync } from "fs";

const out = process.argv[2] || "screenshots/run227";
mkdirSync(out, { recursive: true });
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 240)));

await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1400);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(2400);
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; } [data-testid="minimap"] { display: none !important; }` });

const POND = { x: -104, z: -176, r: 9.4 };
const FALL = { x: POND.x - 7.4, z: POND.z - POND.r * 0.78 };
const GROTTO = { x: FALL.x - 1.2, z: FALL.z - 5.6 };
const LEVER = { x: GROTTO.x, z: GROTTO.z - 0.75 };
const DOOR = { x: POND.x - 1.4, z: POND.z - 2.0 };
const DOCK = { x: POND.x + POND.r * 1.18, z: POND.z + 2.4 };
const BANK = { x: DOCK.x + 8.0, z: DOCK.z + 7.0 };
const FULL_Y = 4.48;
const BED_Y = 0.7;

async function prep(p) {
  return page.evaluate((p) => {
    const l = window.__gameTest.live();
    const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
    const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
    for (const k of ["pipHideoutOpen", "pipCrystalOpen", "pipSapphireCine", "onyxFieldSwoop", "mossbeardMeet", "storybookSeen"]) setQ?.(k, 1);
    setQ?.("lakeDrained", p.drained ? 1 : 0);
    setQ?.("lakeDrainCine", 1);
    l.hidePondCliff = !!p.hideCliff;
    l.house = null; l.realm = "surface"; l.realmWarp = null; l.cave = !!p.cave;
    l.storyOpen = false; l.speed = 0; l.day = ((17.9 - 6) / 24 + 1) % 1;
    l.x = p.x; l.z = p.z; l.y = p.y; l.grounded = true; l.cine = null; l.shotCam = p.cam; l.yaw = 0;
    const pack = window.__compendium;
    if (pack?.list && p.drained) {
      for (const L of pack.list) {
        const f = L.foe;
        const water = /glowgulper|bubbleclutch|finfolk|snapfin|snapshell|tidemage|glimmerbub/.test(f.sp);
        if (!water) continue;
        const hx = (f.homeX ?? f.x) - (-104), hz = (f.homeZ ?? f.z) - (-176);
        const hd = Math.hypot(hx, hz) || 1;
        f.x = -104 + (hx / hd) * 26.3;
        f.z = -176 + (hz / hd) * 26.3;
      }
    }
  }, p);
}

// Sample the nook floor by standing in it briefly.
await prep({ drained: false, cave: true, hideCliff: true, x: GROTTO.x, z: GROTTO.z, y: 8, cam: null });
await page.waitForTimeout(800);
const floor = await page.evaluate(() => {
  const l = window.__gameTest.live();
  return { x: +l.x.toFixed(2), y: +l.y.toFixed(2), z: +l.z.toFixed(2), cave: l.cave };
});
console.log("grotto floor", floor);
const GY = Number.isFinite(floor.y) && floor.y > 4 && floor.y < 12 ? floor.y : 7.05;

async function shoot(name, opts) {
  await prep(opts);
  await page.waitForTimeout(opts.wait ?? 2200);
  await page.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 90 });
  const info = await page.evaluate(() => {
    const l = window.__gameTest.live();
    const pack = window.__compendium;
    const foes = (pack?.list ?? [])
      .filter((L) => /glow|clutch|finfolk|snap/.test(L.foe.sp))
      .map((L) => ({ id: L.foe.id, sp: L.foe.sp, x: +L.foe.x.toFixed(1), z: +L.foe.z.toFixed(1), vis: L.root?.visible }));
    return { y: +l.y.toFixed(2), cave: l.cave, hide: !!l.hidePondCliff, camY: l.shotCam && +l.shotCam.y.toFixed(2), foes };
  });
  console.log("wrote", name, JSON.stringify(info));
}

// --- Grotto, cliff hidden, cave on, hero parked well away ---
await shoot("lever", {
  drained: false, cave: true, hideCliff: true, x: BANK.x, z: BANK.z, y: 5.2,
  cam: { x: GROTTO.x + 0.02, y: GY + 1.08, z: GROTTO.z + 0.5, lx: LEVER.x, ly: GY + 0.7, lz: LEVER.z },
});
await shoot("grotto-wide", {
  drained: false, cave: true, hideCliff: true, x: BANK.x, z: BANK.z, y: 5.2,
  cam: { x: GROTTO.x + 0.05, y: GY + 1.22, z: GROTTO.z + 1.15, lx: GROTTO.x, ly: GY + 0.85, lz: GROTTO.z - 0.35 },
});
await shoot("grotto-chest", {
  drained: false, cave: true, hideCliff: true, x: BANK.x, z: BANK.z, y: 5.2,
  cam: { x: GROTTO.x - 0.2, y: GY + 1.05, z: GROTTO.z + 1.15, lx: GROTTO.x + 0.95, ly: GY + 0.4, lz: GROTTO.z + 0.55 },
});
await shoot("lever-side", {
  drained: false, cave: true, hideCliff: true, x: BANK.x, z: BANK.z, y: 5.2,
  cam: { x: GROTTO.x + 0.72, y: GY + 1.08, z: GROTTO.z + 0.55, lx: LEVER.x, ly: GY + 0.66, lz: LEVER.z },
});

// --- Drain, cliff shown, hero far from the bed ---
await page.evaluate(() => {
  const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
  const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
  setQ?.("lakeDrained", 1);
  setQ?.("lakeDrainCine", 1);
  window.__gameTest.live().hidePondCliff = false;
  window.__gameTest.live().cave = false;
});
await page.waitForTimeout(3500);

await shoot("lake-drained", {
  drained: true, cave: false, hideCliff: false, x: BANK.x, z: BANK.z, y: 4.5, wait: 2800,
  cam: { x: POND.x + 16.8, y: FULL_Y + 9.2, z: POND.z + 7.0, lx: DOOR.x, ly: BED_Y + 1.4, lz: DOOR.z },
});
await shoot("bed-path", {
  drained: true, cave: false, hideCliff: false, x: BANK.x, z: BANK.z, y: 4.5,
  cam: { x: POND.x + 10.2, y: FULL_Y + 4.0, z: POND.z + 5.6, lx: DOOR.x, ly: BED_Y + 1.5, lz: DOOR.z },
});
await shoot("treasure-door", {
  drained: true, cave: false, hideCliff: false, x: BANK.x, z: BANK.z, y: 4.5,
  cam: { x: DOOR.x + 3.4, y: BED_Y + 2.15, z: DOOR.z + 4.4, lx: DOOR.x, ly: BED_Y + 1.7, lz: DOOR.z },
});
await shoot("door-close", {
  drained: true, cave: false, hideCliff: false, x: BANK.x, z: BANK.z, y: 4.5,
  cam: { x: DOOR.x + 2.2, y: BED_Y + 1.85, z: DOOR.z + 2.8, lx: DOOR.x, ly: BED_Y + 1.85, lz: DOOR.z },
});

console.log("done", out, "GY", GY);
await browser.close();
