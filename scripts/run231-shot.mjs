import { chromium } from "playwright";
const out = "screenshots/run231";
const only = process.argv.slice(2);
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

const POND = { x: -104, z: -176 };
const FALL = { x: POND.x - 7.4, z: POND.z - 9.4 * 0.78 };
const GROTTO = { x: FALL.x - 1.2, z: FALL.z - 5.6 };
const LEVER = { x: GROTTO.x + 0.55, z: GROTTO.z - 1.25 };
const GY = 7.14;

async function shoot(name, o) {
  if (only.length && !only.includes(name)) return;
  await page.evaluate((p) => {
    const l = window.__gameTest.live();
    const g = window.__gameTest.get?.() ?? {};
    const setQ = g.setQuest;
    for (const k of ["pipHideoutOpen", "pipCrystalOpen", "pipSapphireCine", "onyxFieldSwoop", "mossbeardMeet", "storybookSeen", "lakeDrainCine"]) setQ?.(k, 1);
    setQ?.("lakeDrained", p.drained ? 1 : 0); setQ?.("leftTown", 1);
    l.hidePondCliff = Boolean(p.hideCliff);
    l.house = null; l.realm = "surface"; l.realmWarp = null; l.cave = Boolean(p.cave);
    l.storyOpen = false; l.speed = 0; l.day = ((p.hour ?? 17.9) - 6) / 24 % 1;
    l.x = p.x; l.z = p.z; l.y = p.y; l.grounded = true; l.cine = null; l.shotCam = p.cam ?? null; l.yaw = p.yaw ?? 0;
  }, o);
  await page.waitForTimeout(o.wait ?? 2200);
  await page.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 90 });
  console.log("wrote", name);
}
const hideUi = () => page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; } [data-testid="minimap"] { display: none !important; }` });

await hideUi();
await shoot("lever", { x: GROTTO.x - 1.2, z: GROTTO.z + 1.5, y: GY, cave: true, hideCliff: true, cam: { x: LEVER.x - 0.1, y: GY + 1.25, z: LEVER.z + 1.55, lx: LEVER.x, ly: GY + 0.55, lz: LEVER.z } });
console.log("done");
await browser.close();
