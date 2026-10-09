// Shop / water / sign / dungeon QA shots for the visual overhaul pass.
// Usage: node scripts/pass-shot.mjs <tag> [view,view,...]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const tag = process.argv[2] ?? "now";
const out = "screenshots/pass";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const logs = [];
page.on("pageerror", (e) => logs.push("PAGE " + e.message));
page.on("console", (m) => {
  if (m.type() === "error") logs.push("CONSOLE " + m.text().slice(0, 200));
});
await page.goto(`http://127.0.0.1:8080/?gfx=${process.env.GFX ?? "low"}`, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1200);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(2500);
await page.evaluate(() => {
  window.__gameTest.set({ coins: 200, hasBow: true, hasBombs: true, hasSling: true, hasHorse: true });
  const live = window.__gameTest.live();
  live.night = false;
  live.playT = 8;
  window.__controlsTest?.setBridge?.(1);
});

const reset = () =>
  page.evaluate(() => {
    const live = window.__gameTest.live();
    live.bazaar = null;
    live.shotCam = null;
    live.house = null;
    live.doorUse = null;
    live.sleepFade = 0;
    live.lock = null;
    live.hint = "";
    live.banner = "";
    live.day = 0.42;
  });
const warp = (x, z, cam) =>
  page.evaluate(
    ({ x, z, cam }) => {
      const live = window.__gameTest.live();
      live.x = x;
      live.z = z;
      live.speed = 0;
      live.warpTo = { x, z };
      live.shotCam = cam ?? null;
    },
    { x, z, cam },
  );

const views = {
  bazaar: async () => {
    await warp(-8, 85, null);
    await page.waitForTimeout(800);
    await page.evaluate(() => {
      const live = window.__gameTest.live();
      live.bazaar = { shop: "arms", shopName: "Bram's arms", index: 1, ask: false, yes: true, note: "", name: "Throwing axes", blurb: "They fly, stick, and you can pick them up.", price: 60 };
    });
    await page.waitForTimeout(1800);
  },
  bazaar2: async () => {
    await warp(2.2, 87, null);
    await page.waitForTimeout(800);
    await page.evaluate(() => {
      const live = window.__gameTest.live();
      live.bazaar = { shop: "adventure", shopName: "Ned's pack", index: 0, ask: false, yes: true, note: "", name: "Bomb bundle", blurb: "Five bombs.", price: 12 };
    });
    await page.waitForTimeout(1800);
  },
  market: async () => {
    await warp(0, 78, { x: 0, y: 12, z: 74, lx: 0, ly: 5, lz: 86 });
    await page.waitForTimeout(2500);
  },
  shop: async () => {
    await warp(29.2, -38, null);
    await page.waitForTimeout(600);
    await page.evaluate(() => {
      const live = window.__gameTest.live();
      live.doorUse = { id: "shop", t: 0, dir: "in", opened: false };
    });
    await page.waitForFunction(() => window.__gameTest.live().house === "shop", null, { timeout: 120000 });
    await page.evaluate(() => {
      const live = window.__gameTest.live();
      live.y = live.houseY;
      live.z = live.z + 1.2;
      live.yaw = 0;
    });
    await page.waitForTimeout(3000);
    await page.waitForTimeout(8000);
    const shopBtn = page.getByRole("button", { name: /quiver/i }).first();
    if (await shopBtn.count()) await shopBtn.hover().catch(() => {});
    await page.waitForTimeout(600);
  },
};
const custom = process.env.CAMS ? JSON.parse(process.env.CAMS) : {};
for (const [k, v] of Object.entries(custom)) {
  views[k] = async () => {
    await warp(v.at[0], v.at[1], null);
    await page.waitForTimeout(400);
    // Camera heights are relative to the ground at the look point.
    const g = await page.evaluate(({ x, z }) => window.__controlsTest?.getHeight?.(x, z) ?? 0, { x: v.cam.lx, z: v.cam.lz });
    await page.evaluate((cam) => {
      window.__gameTest.live().shotCam = cam;
    }, { ...v.cam, y: v.cam.y + g, ly: v.cam.ly + g });
    await page.waitForTimeout(v.wait ?? 3000);
  };
}
const pick = process.argv[3] ? process.argv[3].split(",") : Object.keys(views);
for (const name of pick) {
  await reset();
  await page.waitForTimeout(200);
  await views[name]();
  await page.screenshot({ path: `${out}/${tag}-${name}.png` });
}
console.log("logs", JSON.stringify(logs.slice(0, 10)));
await browser.close();
