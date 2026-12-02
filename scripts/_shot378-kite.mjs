// Run 378 kite QA: bigger overhead kite, both hands on the bar.
// Views: behind (like Payton's reference), side, 3/4 front. Daytime and evening, in flight over land.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const out = process.env.OUT || "screenshots/run378/kite";
mkdirSync(out, { recursive: true });

// Open east meadow, looking over land toward the hills.
const AT = { x: 80, z: 70 };

const TIMES = { day: 12.5, evening: 18.4 };
const pickT = (process.env.TIMES || "day,evening").split(",");
const pickV = (process.env.ONLY || "behind,side,front").split(",");

// yaw = 0 faces -Z. Camera offsets are in world space around the hero.
const views = {
  behind: { ox: 0.1, oy: 1.15, oz: 4.0, lx: 0, ly: 1.5, lz: 0.05 },
  side: { ox: 3.7, oy: 1.4, oz: 1.2, lx: 0, ly: 1.45, lz: 0.05 },
  front: { ox: -2.7, oy: 1.4, oz: -2.7, lx: 0, ly: 1.4, lz: 0.08 },
};

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: [
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
  ],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGEERR", e.message));
const base = process.env.NUMERA_URL || "http://127.0.0.1:8080";
await page.goto(base + "/?quality=low&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(700);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(
  () => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"),
  { timeout: 60000 },
);
await page.waitForTimeout(4000);
await page.addStyleTag({
  content: `.pointer-events-none, .pointer-events-auto, [data-act], .oot-hearts, .oot-magic { opacity: 0 !important; }`,
});

await page.evaluate(({ x, z }) => {
  const L = window.__gameTest.live();
  const S = window.__gameTest.store();
  L.house = null; L.paused = false; L.cine = null; L.roomWarp = null; L.realmWarp = null;
  L.sit = false; L.bigDaddy = false; L.mounted = false; L.swim = false; L.climbing = null;
  L.speed = 0; L.strafe = 0; L.yaw = 0; L.shieldUp = false;
  S.grantGlider();
  L.hasShield = true;
  L.warpTo = { x, z };
}, AT);
await page.evaluate(() => {
  const api = window.__gameTest.store;
  const s = typeof api === "function" ? api : api;
  try { s.setState?.({ hasShield: true, coins: Math.max(200, s.getState?.().coins ?? 0) }); } catch {}
  try {
    const st = typeof api === "function" ? api() : api;
    if (st && !st.hasShield && st.buyShield) {
      if (st.coins < 80 && s.setState) s.setState({ coins: 200 });
      st.buyShield();
    }
  } catch {}
});
await page.waitForFunction(({ x, z }) => {
  const L = window.__gameTest.live();
  return Math.hypot(L.x - x, L.z - z) < 4 && !L.warpTo;
}, AT, { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1800);
await page.waitForFunction(() => window.__gameTest.store().hasGlider && window.__kiteDebug, null, { timeout: 15000 }).catch(() => {});
const hy = await page.evaluate(() => window.__gameTest.live().y);
console.log("ground", AT, hy, "hasGlider", await page.evaluate(() => window.__gameTest.store().hasGlider));

async function grab(path) {
  const dataUrl = await page.evaluate(() => new Promise((resolve) => {
    const state = window.__three;
    if (!state?.gl) return resolve("NOGL");
    const gl = state.gl;
    const render = gl.render.bind(gl);
    let done = false;
    gl.render = (scene, camera) => {
      render(scene, camera);
      if (done) return;
      done = true;
      gl.render = render;
      try { resolve(gl.domElement.toDataURL("image/png")); }
      catch (e) { resolve("ERR:" + (e && e.message)); }
    };
    state.invalidate?.();
    setTimeout(() => { if (!done) { gl.render = render; resolve("TIMEOUT"); } }, 5000);
  }));
  if (!dataUrl || !dataUrl.startsWith("data:image") || dataUrl.length < 2000) {
    throw new Error("empty gl shot for " + path + " got " + String(dataUrl).slice(0, 80));
  }
  writeFileSync(path, Buffer.from(dataUrl.split(",")[1], "base64"));
  console.log("wrote", path);
}

function hourToDay(hr) {
  return (((hr - 6) / 24) % 1 + 1) % 1;
}

for (const tn of pickT) {
  const hr = TIMES[tn];
  const day = hourToDay(hr);
  const airY = hy + 6.2;
  for (const vn of pickV) {
    const spec = views[vn];
    if (!spec) throw new Error("unknown view " + vn);
    const cam = {
      x: AT.x + spec.ox, y: airY + spec.oy, z: AT.z + spec.oz,
      lx: AT.x + spec.lx, ly: airY + spec.ly, lz: AT.z + spec.lz,
    };
    await page.evaluate(({ cam, x, z, airY, day }) => {
      const L = window.__gameTest.live();
      L.x = x; L.z = z; L.y = airY; L.yaw = 0; L.speed = 0; L.strafe = 0;
      L.house = null; L.paused = false; L.cine = null; L.sit = false;
      L.mounted = false; L.bigDaddy = false; L.swim = false; L.climbing = null;
      L.grounded = false; L.gliding = true; L.hop = null; L.shieldUp = false;
      L.day = day;
      window.__pinDay = day;
      if (window.__kiteDebug) window.__kiteDebug.forceOpen = 1;
      L.shotCam = cam;
      window.__controlsTest?.setShot?.(cam);
    }, { cam, x: AT.x, z: AT.z, airY, day });
    await page.waitForTimeout(1100);
    await page.evaluate(({ cam, x, z, airY, day }) => {
      const L = window.__gameTest.live();
      L.x = x; L.z = z; L.y = airY; L.gliding = true; L.grounded = false;
      L.day = day;
      window.__pinDay = day;
      if (window.__kiteDebug) window.__kiteDebug.forceOpen = 1;
      L.shotCam = cam;
      window.__controlsTest?.setShot?.(cam);
    }, { cam, x: AT.x, z: AT.z, airY, day });
    const probe = await page.evaluate(() => {
      const l = window.__gameTest.live();
      const scene = window.__three?.scene;
      const dump = {};
      if (scene) {
        scene.traverse((o) => {
          const n = o.name || "";
          if (!n) return;
          if (n === "kiteHandle" || n === "heroArmL" || n === "heroArmR" || n === "nhHand0" || n === "nhHand1" || n === "heroTorso" || n === "heroHead" || n === "heroHandL" || n === "heroHandR") {
            const e = o.matrixWorld?.elements;
            if (e) dump[n] = [+e[12].toFixed(3), +e[13].toFixed(3), +e[14].toFixed(3)];
          }
        });
      }
      return {
        y: +l.y.toFixed?.(2), gliding: l.gliding, day: l.day, dusk: l.dusk,
        open: window.__kiteDebug?.forceOpen, dump,
      };
    });
    console.log(tn, vn, JSON.stringify(probe));
    await grab(`${out}/${tn}-${vn}.png`);
  }
}

await page.evaluate(() => {
  if (window.__kiteDebug) window.__kiteDebug.forceOpen = null;
  window.__pinDay = null;
  window.__gameTest.live().shotCam = null;
}).catch(() => {});
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]);
