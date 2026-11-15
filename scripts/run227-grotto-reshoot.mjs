import { chromium } from "playwright";
const out = "screenshots/run227";
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 240)));
await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1200);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(2000);
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; } [data-testid="minimap"] { display: none !important; }` });

const POND = { x: -104, z: -176 };
const FALL = { x: POND.x - 7.4, z: POND.z - 9.4 * 0.78 };
const GROTTO = { x: FALL.x - 1.2, z: FALL.z - 5.6 };
const LEVER = { x: GROTTO.x, z: GROTTO.z - 0.75 };
const BANK = { x: POND.x + 28, z: POND.z + 22 };
// First successful interior sample. Do not stand on a rock and re-sample.
const GY = 7.56;

async function shoot(name, cam) {
  await page.evaluate((p) => {
    const l = window.__gameTest.live();
    const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
    const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
    for (const k of ["pipHideoutOpen", "pipCrystalOpen", "pipSapphireCine", "onyxFieldSwoop", "mossbeardMeet", "storybookSeen", "lakeDrainCine"]) setQ?.(k, 1);
    setQ?.("lakeDrained", 0);
    l.hidePondCliff = true;
    l.house = null; l.realm = "surface"; l.realmWarp = null; l.cave = true;
    l.storyOpen = false; l.speed = 0; l.day = ((17.9 - 6) / 24 + 1) % 1;
    l.x = p.x; l.z = p.z; l.y = p.y; l.grounded = true; l.cine = null; l.shotCam = p.cam; l.yaw = 0;
  }, { x: BANK.x, z: BANK.z, y: 5.5, cam });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 90 });
  console.log("wrote", name);
}

await shoot("lever", { x: GROTTO.x + 0.02, y: GY + 1.08, z: GROTTO.z + 0.5, lx: LEVER.x, ly: GY + 0.7, lz: LEVER.z });
await shoot("grotto-wide", { x: GROTTO.x + 0.05, y: GY + 1.22, z: GROTTO.z + 1.15, lx: GROTTO.x, ly: GY + 0.85, lz: GROTTO.z - 0.35 });
await shoot("lever-side", { x: GROTTO.x + 0.72, y: GY + 1.08, z: GROTTO.z + 0.55, lx: LEVER.x, ly: GY + 0.66, lz: LEVER.z });
await shoot("grotto-chest", { x: GROTTO.x - 0.15, y: GY + 0.98, z: GROTTO.z - 0.25, lx: GROTTO.x + 0.95, ly: GY + 0.36, lz: GROTTO.z + 0.35 });
console.log("done");
await browser.close();
