// Run 234: 8-temple plan phase A - real gameplay camera checks (fresh game order + old-save migration).
import { chromium } from "playwright";
const out = "screenshots/run234";
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1180, height: 820 }, hasTouch: true });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 240)));
await page.goto("http://127.0.0.1:8080/?t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1200);
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(2500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});

const q0 = await page.evaluate(() => window.__gameTest.get().quests);
console.log("fresh quests", JSON.stringify(q0));

async function standAt(m, d, extra = {}) {
  const at = await page.evaluate(({ m, d, extra }) => {
    const T = window.__gameTest;
    const g = T.store();
    for (const k of ["onyxFieldSwoop", "storybookSeen", "mossbeardMeet", "rescueIntro", "leftTown", "introSeen"]) g.setQuest(k, 1);
    T.set({ hasSword: true, hasShield: true, ...extra });
    const l = T.live();
    const yawM = Math.atan2(-m.x, -m.z); // mouths face the Field middle
    const px = m.x + Math.sin(yawM) * d, pz = m.z + Math.cos(yawM) * d;
    l.house = null; l.cine = null; l.shotCam = null; l.storyOpen = false; l.speed = 0;
    l.warpTo = { x: px, z: pz };
    l.day = 0.3;
    return { px, pz };
  }, { m, d, extra });
  await page.waitForTimeout(3000);
  await page.evaluate(({ m, at }) => {
    const l = window.__gameTest.live();
    l.yaw = Math.atan2(-(m.x - at.px), -(m.z - at.pz));
    l.camYaw = l.yaw;
  }, { m, at });
  await page.waitForTimeout(2500);
}
async function shot(name) {
  await page.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 88 });
  console.log("wrote", name);
}
const info = async () => page.evaluate(() => {
  const l = window.__gameTest.live();
  const txt = document.body.innerText;
  return { x: Math.round(l.x), z: Math.round(l.z), nearGate: l.nearGate ?? null, obj: l.objective, chip: (txt.match(/Find Pip: \d+\/\d+/) ?? [""])[0], tease: document.querySelector('[data-testid="gate-tease"]')?.textContent ?? null };
});

const GROVE = { x: -160, z: -70 }, LAKE = { x: -116, z: -118 }, GRAVE = { x: -80, z: 98 };
// 1. fresh game: Green Forest mouth open (first), lake arch shut
await standAt(GROVE, 9);
console.log("grove", JSON.stringify(await info()));
await shot("grove-mouth");
await standAt(GROVE, 4);
console.log("grove near", JSON.stringify(await info()));
await shot("grove-near");
await standAt(LAKE, 9);
console.log("lake shut", JSON.stringify(await info()));
await shot("lake-shut");
// 2. clear Green Forest + Sun Hollow -> the Blue Lake arch appears
await page.evaluate(() => window.__gameTest.set({ worldsCleared: ["grove", "cavern"] }));
await standAt(LAKE, 9);
console.log("lake open", JSON.stringify(await info()));
await shot("lake-open");
await standAt(LAKE, 4);
console.log("lake near", JSON.stringify(await info()));
await shot("lake-near");
// grave still shut
await standAt(GRAVE, 9);
console.log("grave shut", JSON.stringify(await info()));

// 3. old save migration round trip: Brief-20 save (Fire, Water, Sun, Castle), no templePlan8 flag
const mig = await page.evaluate(async () => {
  const T = window.__gameTest;
  T.set({ worldsCleared: ["meadow", "crater", "marsh", "cavern", "keep"], quests: { wayMet: 3, heard_marsh: 1, heard_cavern: 1, ash: 5 }, gems: { ruby: true, sapphire: true, emerald: true } });
  T.save();
  T.resume(0);
  await new Promise((r) => setTimeout(r, 1500));
  const s = T.get();
  return { worlds: s.worlds, q: s.quests, screen: s.screen };
});
console.log("migrated", JSON.stringify(mig));
await page.waitForTimeout(2500);
await standAt(GROVE, 9);
console.log("old-save grove", JSON.stringify(await info()));
await shot("oldsave-grove");
await standAt(LAKE, 9);
console.log("old-save lake", JSON.stringify(await info()));
await standAt(GRAVE, 9);
console.log("old-save grave", JSON.stringify(await info()));
await shot("oldsave-grave");
await browser.close();
