import { chromium } from "playwright";

const out = "screenshots/run230";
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


const dY = 0.9;
await shoot("whisper-end", { drained: false, cave: false, x: -90, z: -186, y: 4.2, cam: { x: -104, y: 8, z: -184, lx: -104, ly: 6, lz: -194 } });
await shoot("whisper-end-b", { drained: false, cave: false, x: -90, z: -186, y: 4.2, cam: { x: -98, y: 9, z: -188, lx: -104, ly: 6.5, lz: -194 } });
await browser.close();
