import { chromium } from "playwright";

const out = "screenshots/run226";
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 200)));

await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1400);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(2200);
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; } [data-testid="minimap"] { display: none !important; }` });

const POND = { x: -104, z: -176, r: 9.4 };
const FALL = { x: POND.x - 7.4, z: POND.z - POND.r * 0.78 };
const GROTTO = { x: FALL.x - 1.2, z: FALL.z - 5.6 };
const LEVER = { x: GROTTO.x, z: GROTTO.z - 0.75 };
const DOOR = { x: POND.x - 1.4, z: POND.z - 2.0 };
const DOCK = { x: POND.x + POND.r * 1.18, z: POND.z + 2.4 };
const FULL_Y = 4.48;
const BED_Y = 0.7;
const BANK = { x: DOCK.x + 3.4, z: DOCK.z + 3.2 };

function setQ(g) {
  return g.setQuest ?? g.store?.()?.setQuest;
}

async function shoot(name, opts) {
  await page.evaluate((p) => {
    const l = window.__gameTest.live();
    const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
    const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
    for (const k of ["pipHideoutOpen", "pipCrystalOpen", "pipSapphireCine", "onyxFieldSwoop", "mossbeardMeet", "storybookSeen"]) setQ?.(k, 1);
    setQ?.("lakeDrained", p.drained ? 1 : 0);
    setQ?.("lakeDrainCine", 1);
    l.house = null; l.realm = "surface"; l.realmWarp = null; l.cave = !!p.cave;
    l.storyOpen = false; l.speed = 0; l.day = ((17.9 - 6) / 24 + 1) % 1;
    l.x = p.x; l.z = p.z; l.y = p.y; l.grounded = true; l.cine = null; l.shotCam = p.cam; l.yaw = 0;
  }, opts);
  await page.waitForTimeout(opts.drained ? 2800 : 2000);
  await page.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 90 });
  console.log("wrote", name);
}

// Hero stays on the bank; camera goes into the nook alone.
const gy = 7.05;
await shoot("lever", {
  drained: false, cave: false, x: BANK.x, z: BANK.z, y: 4.2,
  cam: { x: GROTTO.x + 0.05, y: gy + 1.05, z: GROTTO.z + 0.85, lx: LEVER.x, ly: gy + 0.72, lz: LEVER.z },
});
await shoot("grotto-wide", {
  drained: false, cave: false, x: BANK.x, z: BANK.z, y: 4.2,
  cam: { x: GROTTO.x + 0.1, y: gy + 1.1, z: GROTTO.z + 1.05, lx: GROTTO.x, ly: gy + 0.7, lz: GROTTO.z - 0.5 },
});
await shoot("grotto-chest", {
  drained: false, cave: false, x: BANK.x, z: BANK.z, y: 4.2,
  cam: { x: GROTTO.x - 0.25, y: gy + 1.0, z: GROTTO.z + 1.05, lx: GROTTO.x + 1.15, ly: gy + 0.35, lz: GROTTO.z + 0.35 },
});
await shoot("grotto-try3", {
  drained: false, cave: false, x: BANK.x, z: BANK.z, y: 4.2,
  cam: { x: GROTTO.x + 0.4, y: gy + 1.0, z: GROTTO.z + 0.75, lx: LEVER.x, ly: gy + 0.6, lz: LEVER.z },
});

// Drain: set flag first, wait for the hook to catch up, then shoot.
await page.evaluate(() => {
  const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
  const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
  setQ?.("lakeDrained", 1);
  setQ?.("lakeDrainCine", 1);
});
await page.waitForTimeout(3500);

await shoot("lake-drained", {
  drained: true, cave: false, x: BANK.x, z: BANK.z, y: 4.2,
  cam: { x: POND.x + 16.8, y: FULL_Y + 9.2, z: POND.z + 7.0, lx: DOOR.x, ly: BED_Y + 0.6, lz: DOOR.z },
});
const boatX = POND.x + 3.2, boatZ = POND.z + 3.6;
await shoot("bed-close", {
  drained: true, cave: false, x: BANK.x, z: BANK.z, y: 4.2,
  cam: { x: boatX + 5.0, y: 4.6, z: boatZ + 3.8, lx: boatX, ly: 1.15, lz: boatZ },
});

console.log("done");
await browser.close();
