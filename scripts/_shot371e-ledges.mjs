// Run 371 LEDGES official shots: exploration-height vista, close rock face, hero on a grassy top.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = "screenshots/run371e/ledges";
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

async function lod(label) {
  await page.waitForTimeout(250);
  const s = await page.evaluate(() => window.__fieldLedges?.lod || null);
  console.log("lod", label, JSON.stringify(s));
  return s;
}

// Exploration camera (Run 154/176): ~6.2 m behind, ~3.3 m up, looking at the hero's chest a little ahead.
function exploreCam(hero, yaw, dist = 6.2) {
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  return {
    x: hero.x - fx * dist,
    y: hero.y + 3.3,
    z: hero.z - fz * dist,
    lx: hero.x + fx * 1.3,
    ly: hero.y + 1.52,
    lz: hero.z + fz * 1.3,
  };
}

const stand = await standY(info);
console.log("stand", JSON.stringify(stand));

// Steep face points opposite the ramp (ramp is +local Z).
const fx = -Math.sin(info.yaw);
const fz = -Math.cos(info.yaw);
const sx = -fz;
const sz = fx;
const faceR = Math.max(info.rx, info.rz);

// 1. Wide 3/4 vista from exploration height: the terrace in the field, rock face, grassy top, hero in the foreground.
{
  const hx = info.x + fx * (faceR + 8.4) + sx * 5.4;
  const hz = info.z + fz * (faceR + 8.4) + sz * 5.4;
  const ground = await standY({ x: hx, z: hz });
  const hy = ground.lift > 0.4 ? ground.gy : ground.y; // stay on the field, not a neighbouring pad
  const yaw = Math.atan2(-(fx * 0.75 + sx * 0.25), -(fz * 0.75 + sz * 0.25));
  const hero = { x: hx, y: hy, z: hz, yaw, away: false };
  const cam = exploreCam(hero, yaw, 7.2);
  cam.lx = info.x - sx * 1.2;
  cam.ly = stand.gy + info.h * 0.55;
  cam.lz = info.z - sz * 1.2;
  await pin(cam, hero);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}/vista.png` });
  console.log("wrote vista.png", JSON.stringify({ hx, hy, hz, cam }));
  await lod("vista");
}

// 2. Hero on the grassy top, seen from the field at exploration height so the rock face and lip read under him.
{
  const hero = {
    x: info.x + fx * (faceR * 0.25) + sx * 0.5,
    y: stand.y + 0.02,
    z: info.z + fz * (faceR * 0.25) + sz * 0.5,
    yaw: Math.atan2(-fx, -fz) + 0.5,
    away: false,
  };
  const cam = {
    x: info.x + fx * (faceR + 5.6) + sx * 2.6,
    y: stand.gy + 2.7,
    z: info.z + fz * (faceR + 5.6) + sz * 2.6,
    lx: hero.x - fx * 0.3,
    ly: hero.y + 1.15,
    lz: hero.z - fz * 0.3,
  };
  await pin(cam, hero);
  const posed = await page.evaluate(() => {
    const L = window.__gameTest.live();
    return { x: +L.x.toFixed(2), y: +L.y.toFixed(2), z: +L.z.toFixed(2) };
  });
  console.log("on-top", JSON.stringify(posed));
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${out}/on-top.png` });
  console.log("wrote on-top.png");
  await lod("on-top");
}

// 3. Close-up of the rock face from about eye height, a few metres back.
{
  const cam = {
    x: info.x + fx * (faceR + 5.0) + sx * 2.4,
    y: stand.gy + 1.65,
    z: info.z + fz * (faceR + 5.0) + sz * 2.4,
    lx: info.x + fx * (faceR * 0.1),
    ly: stand.gy + info.h * 0.62,
    lz: info.z + fz * (faceR * 0.1),
  };
  await pin(cam, {
    x: cam.x + fx * 2.2 + sx * 1.4,
    y: stand.gy,
    z: cam.z + fz * 2.2 + sz * 1.4,
    yaw: Math.atan2(-fx, -fz),
    away: false,
  });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/face.png` });
  console.log("wrote face.png");
  await lod("face");
}

// 4. A second, different ledge so the faces don't all look identical.
{
  const other = await page.evaluate((skip) => {
    const api = window.__fieldLedges;
    const list = api?.FIELD_LEDGES || [];
    const s = list.find((L) => L.h >= 2.2 && Math.hypot(L.x - skip.x, L.z - skip.z) > 50) || list.find((L) => L.id !== skip.id);
    return s ? { x: s.x, z: s.z, h: s.h, yaw: s.yaw, rx: s.rx, rz: s.rz, id: s.id } : null;
  }, info);
  console.log("second", JSON.stringify(other));
  if (other) {
    const st = await standY(other);
    const ofx = -Math.sin(other.yaw);
    const ofz = -Math.cos(other.yaw);
    const osx = -ofz;
    const osz = ofx;
    const oR = Math.max(other.rx, other.rz);
    const cam = {
      x: other.x + ofx * (oR + 5.2) + osx * 2.6,
      y: st.gy + Math.max(2.2, other.h * 0.9),
      z: other.z + ofz * (oR + 5.2) + osz * 2.6,
      lx: other.x + ofx * (oR * 0.15),
      ly: st.gy + other.h * 0.55,
      lz: other.z + ofz * (oR * 0.15),
    };
    await pin(cam, {
      x: cam.x + ofx * 2.2 + osx * 1.4,
      y: st.gy,
      z: cam.z + ofz * 2.2 + osz * 1.4,
      yaw: Math.atan2(-ofx, -ofz),
      away: false,
    });
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${out}/second.png` });
    console.log("wrote second.png");
    await lod("second");
  }
}

// Far vista: high and back, looking across the meadow so many pads could be in view.
{
  const cam = { x: -20, y: 48, z: 160, lx: 40, ly: 4, lz: -40 };
  await pin(cam, { x: -18, y: 8, z: 150, yaw: 0.4, away: true });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}/far-vista.png` });
  console.log("wrote far-vista.png");
  await lod("far-vista");
}

await page.evaluate(() => { window.__hold = null; window.__freeMove = false; window.__gameTest.live().shotCam = null; });
await browser.close();
