// Run 367 LEDGES official shots: wide field vista, close rock face, hero on a grassy top.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = "screenshots/run367/ledges";
mkdirSync(out, { recursive: true });
const q = process.env.Q || "low";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGEERR", e.message.slice(0, 220)));
const base = process.env.NUMERA_URL || "http://127.0.0.1:8080";
await page.goto(base + `/?quality=${q}&t=` + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(400);
const skip0 = page.getByRole("button", { name: /skip/i }).first();
if (await skip0.count()) await skip0.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.evaluate(() => {
  const g = window.__gameTest.get();
  window.__gameTest.set({ quests: { ...(g.quests || {}), hook: 1 }, hasSword: true, holding: "sword" });
  const L = window.__gameTest.live();
  L.cine = null; L.shotCam = null; L.banner = "";
});
for (let i = 0; i < 12; i++) {
  const sk = page.getByRole("button", { name: /skip/i }).first();
  if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {});
  await page.evaluate(() => { const L = window.__gameTest.live(); L.cine = null; L.shotCam = null; });
  await page.waitForTimeout(160);
}
await page.evaluate(() => { for (const b of document.querySelectorAll("button")) if (/^cheats$/i.test(b.textContent.trim())) b.style.display = "none"; });
await page.addStyleTag({ content: `.pointer-events-none, .pointer-events-auto, [data-act] { opacity: 0 !important; }` });

await page.waitForFunction(() => Boolean(window.__fieldLedges?.shotLedge), null, { timeout: 20000 }).catch(() => {});
const info = await page.evaluate(() => {
  const api = window.__fieldLedges;
  const s = api?.shotLedge?.() || api?.FIELD_LEDGES?.[0];
  const L = window.__gameTest.live();
  const gy = L && s ? null : null;
  return s ? { x: s.x, z: s.z, h: s.h, yaw: s.yaw, rx: s.rx, rz: s.rz, n: api.FIELD_LEDGES.length } : { n: 0 };
});
console.log("ledge", JSON.stringify(info));
if (!info.x) {
  console.log("NO LEDGE DATA");
  await browser.close();
  process.exit(1);
}


async function pin(cam, hero) {
  await page.evaluate(({ cam, hero }) => {
    window.__pinCam = true;
    const L = window.__gameTest.live();
    if (hero) {
      L.x = hero.x; L.y = hero.y; L.z = hero.z;
      L.yaw = hero.yaw ?? L.yaw;
      L.speed = 0; L.airVy = 0; L.grounded = true;
      L.house = null; L.cine = null; L.hook = null; L.mounted = false;
      L.itemsAway = !!hero.away;
    }
    L.shotCam = cam;
    if (!window.__pinTick) {
      window.__pinTick = true;
      const tick = () => {
        const L = window.__gameTest.live();
        if (window.__pinCam && window.__pinState) {
          const { cam, hero } = window.__pinState;
          if (hero) {
            L.x = hero.x; L.y = hero.y; L.z = hero.z;
            L.yaw = hero.yaw ?? L.yaw;
            L.speed = 0; L.airVy = 0; L.grounded = true;
            L.house = null; L.cine = null; L.hook = null;
            L.itemsAway = !!hero.away;
          }
          L.shotCam = cam;
        }
        requestAnimationFrame(tick);
      };
      tick();
    }
    window.__pinState = { cam, hero };
  }, { cam, hero });
}

function standY(s) {
  return page.evaluate((s) => {
    const api = window.__fieldLedges;
    const gy = api.heightAt(s.x, s.z);
    const lift = api.fieldLedgeLift(s.x, s.z);
    return { gy, lift, y: gy + lift };
  }, s);
}

const stand = await standY(info);
console.log("stand", JSON.stringify(stand));

// 1. Wide vista: camera just inside the 40 m stale-shot limit, looking across the pad
// toward the village so neighbouring terraces can read in the same frame.
{
  const cam = {
    x: info.x + 16, y: stand.y + 6.4, z: info.z + 18,
    lx: info.x - 4, ly: stand.y - 0.2, lz: info.z - 6,
  };
  // Keep the hero on the pad (in frame, small) so the camera is not dropped.
  await pin(cam, { x: info.x, y: stand.y, z: info.z, yaw: 0.7, away: false });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/vista.png` });
  console.log("wrote vista.png");
}

// 3. Hero standing on the grassy top, 3/4 from outside so the rock face reads under him.
{
  const fx = -Math.sin(info.yaw);
  const fz = -Math.cos(info.yaw);
  const faceR = Math.max(info.rx, info.rz);
  const cam = {
    x: info.x + 10, y: stand.y + 4.2, z: info.z + 11.5,
    lx: info.x - 2, ly: stand.y + 0.6, lz: info.z - 3,
  };
  await pin(cam, { x: info.x, y: stand.y + 0.04, z: info.z, yaw: 0.7, away: false });
  const posed = await page.evaluate(() => {
    const L = window.__gameTest.live();
    return { x: +L.x.toFixed(2), y: +L.y.toFixed(2), z: +L.z.toFixed(2) };
  });
  console.log("on-top", JSON.stringify(posed));
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${out}/on-top.png` });
  console.log("wrote on-top.png");
}

// 2. Close-up of the rock face (steep side, opposite the ramp).
{
  const fx = -Math.sin(info.yaw);
  const fz = -Math.cos(info.yaw);
  const faceR = Math.max(info.rx, info.rz);
  const cam = {
    x: info.x + fx * (faceR + 3.8),
    y: stand.gy + info.h * 0.72,
    z: info.z + fz * (faceR + 4.4),
    lx: info.x + fx * (faceR * 0.2),
    ly: stand.gy + info.h * 0.55,
    lz: info.z + fz * (faceR * 0.2),
  };
  // Hero tucked just behind the camera so the face is clear and shotCam stays live.
  await pin(cam, {
    x: cam.x + fx * 2, y: stand.gy, z: cam.z + fz * 2,
    yaw: Math.atan2(-fx, -fz), away: false,
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/face.png` });
  console.log("wrote face.png");
}

await page.evaluate(() => { window.__hold = null; window.__freeMove = false; window.__gameTest.live().shotCam = null; });
await browser.close();
