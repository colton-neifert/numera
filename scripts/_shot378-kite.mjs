// Run 378 / 378b kite QA: bigger overhead kite, both hands on the bar, AIRBORNE over land.
// Views: behind (like Payton's reference), side, 3/4 front. Daytime and evening.
// Output is 1100x640 (page.screenshot of the viewport, not the low-res GL buffer).
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const out = process.env.OUT || "screenshots/run378/kite2";
mkdirSync(out, { recursive: true });

const TIMES = { day: 12.5, evening: 18.4 };
const pickT = (process.env.TIMES || "day,evening").split(",");
const pickV = (process.env.ONLY || "behind,side,front").split(",");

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
await page.waitForTimeout(3000);
for (let i = 0; i < 8; i++) {
  const sk = page.getByRole("button", { name: /skip/i }).first();
  if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {});
  await page.evaluate(() => { const L = window.__gameTest.live(); L.cine = null; });
  await page.waitForTimeout(120);
}
await page.addStyleTag({
  content: `.pointer-events-none, .pointer-events-auto, [data-act], .oot-hearts, .oot-magic { opacity: 0 !important; }`,
});

// Grant glider, shield, and sword through the store (live.hasShield is overwritten from the store each frame).
await page.evaluate(() => {
  window.__gameTest.store().grantGlider();
  window.__gameTest.set({ hasShield: true, hasSword: true });
  const L = window.__gameTest.live();
  L.hasShield = true;
  L.hasSword = true;
  L.shieldUp = false;
  L.holding = "sword";
  L.cine = null;
  L.house = null;
});

// Just past the high west-vale cliff lip, over the valley, facing the open land ahead.
const AT = { x: 30, z: -236 };
await page.evaluate(({ x, z }) => {
  const L = window.__gameTest.live();
  L.house = null; L.paused = false; L.cine = null; L.roomWarp = null; L.realmWarp = null;
  L.sit = false; L.bigDaddy = false; L.mounted = false; L.swim = false; L.climbing = null;
  L.speed = 0; L.strafe = 0; L.shieldUp = false;
  L.warpTo = { x, z };
}, AT);
await page.waitForFunction(({ x, z }) => {
  const L = window.__gameTest.live();
  return Math.hypot(L.x - x, L.z - z) < 6 && !L.warpTo;
}, AT, { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1200);
await page.waitForFunction(() => window.__gameTest.store().hasGlider && window.__kiteDebug, null, { timeout: 15000 }).catch(() => {});

const ground = await page.evaluate(({ x, z }) => {
  const cliff = window.__cliffSurfaceY?.(x, z);
  const h = window.__fieldLedges?.heightAt?.(x, z) ?? window.__gameTest.live().y;
  return { cliff, h, y: window.__gameTest.live().y, hasShield: window.__gameTest.get()?.hasShield, liveShield: window.__gameTest.live().hasShield };
}, AT);
console.log("ground", JSON.stringify(ground));

// Gliding ~40 m above the vale floor, just under the ~49 m cliff he stepped off.
const airY = 43;
const LOOK = { x: -60, z: -190 };
const yaw = Math.atan2(-(LOOK.x - AT.x), -(LOOK.z - AT.z));

function cams(airY) {
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);
  const hx = AT.x, hz = AT.z;
  return {
    // Behind, slightly above: look out at the horizon so the vale falls away below, like the reference.
    behind: {
      cx: hx - fx * 6.0 - rx * 3.2, cy: airY + 3.0, cz: hz - fz * 6.0 - rz * 3.2,
      lx: hx + fx * 18, ly: airY - 5.0, lz: hz + fz * 18,
    },
    // Side, slight 3/4 back; a little downward so the vale sits under his boots.
    side: {
      cx: hx + rx * 6.2 - fx * 2.2, cy: airY + 1.1, cz: hz + rz * 6.2 - fz * 2.2,
      lx: hx, ly: airY + 0.5, lz: hz,
    },
    // 3/4 front, a little above, looking slightly down: canopy as a roof, land far below.
    front: {
      cx: hx + fx * 5.8 + rx * 4.2, cy: airY + 1.6, cz: hz + fz * 5.8 + rz * 4.2,
      lx: hx, ly: airY + 0.2, lz: hz,
    },
  };
}

async function pin(cam, airY, day) {
  await page.evaluate(({ cam, hero, day }) => {
    window.__pinCam = true;
    const L = window.__gameTest.live();
    const hold = () => {
      const L = window.__gameTest.live();
      if (!window.__pinCam || !window.__pinState) return;
      const { cam, hero, day } = window.__pinState;
      L.x = hero.x; L.y = hero.y; L.z = hero.z;
      L.yaw = hero.yaw;
      L.speed = 0; L.strafe = 0;
      L.airVy = 0;
      L.grounded = false;
      L.gliding = true;
      L.hop = null;
      L.house = null; L.cine = null; L.hook = null;
      L.mounted = false; L.swim = false; L.climbing = null; L.sit = false;
      L.shieldUp = false;
      L.shotCam = cam;
      if (day != null) { L.day = day; window.__pinDay = day; }
      if (window.__kiteDebug) window.__kiteDebug.forceOpen = 1;
    };
    if (!window.__pinTick) {
      window.__pinTick = true;
      const tick = () => { hold(); requestAnimationFrame(tick); };
      tick();
    }
    window.__pinState = { cam, hero, day };
    hold();
  }, { cam, hero: { x: AT.x, y: airY, z: AT.z, yaw }, day });
  await page.waitForTimeout(900);
}

function hourToDay(hr) {
  return (((hr - 6) / 24) % 1 + 1) % 1;
}

for (const tn of pickT) {
  const day = hourToDay(TIMES[tn]);
  const views = cams(airY);
  for (const vn of pickV) {
    const spec = views[vn];
    if (!spec) throw new Error("unknown view " + vn);
    const cam = { x: spec.cx, y: spec.cy, z: spec.cz, lx: spec.lx, ly: spec.ly, lz: spec.lz };
    await pin(cam, airY, day);
    const probe = await page.evaluate(() => {
      const l = window.__gameTest.live();
      const st = window.__gameTest.get?.() || {};
      const scene = window.__three?.scene;
      let shieldVis = null, sheathVis = null;
      if (scene) {
        scene.traverse((o) => {
          const n = o.name || "";
          if (n === "heroTorso" || n === "kiteHandle") {
            /* skip */
          }
          // back shield group is the legacy.shield ref, often unnamed; look for HeroShield parent visibility later
        });
      }
      // Walk up from any mesh using the shield material / a named group if present
      const named = {};
      if (scene) {
        scene.traverse((o) => {
          const n = o.name || "";
          if (!n) return;
          if (/shield|sheath|kiteHandle|heroTorso/i.test(n)) {
            named[n] = { vis: o.visible, pos: o.matrixWorld?.elements ? [+o.matrixWorld.elements[12].toFixed(2), +o.matrixWorld.elements[13].toFixed(2), +o.matrixWorld.elements[14].toFixed(2)] : null };
          }
        });
      }
      return {
        y: +l.y.toFixed?.(2),
        grounded: l.grounded,
        gliding: l.gliding,
        hasShield: st.hasShield,
        liveShield: l.hasShield,
        hasSword: st.hasSword,
        shieldUp: l.shieldUp,
        dusk: l.dusk,
        named,
      };
    });
    console.log(tn, vn, "airY", airY, JSON.stringify(probe));
    const path = `${out}/${tn}-${vn}.png`;
    await page.screenshot({ path, type: "png" });
    console.log("wrote", path);
  }
}

await page.evaluate(() => {
  window.__pinCam = false;
  window.__pinDay = null;
  if (window.__kiteDebug) window.__kiteDebug.forceOpen = null;
  window.__gameTest.live().shotCam = null;
  window.__gameTest.live().gliding = false;
}).catch(() => {});
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]);
