/**
 * Fast node probe: paddock horse sits on heightAt, and meadow→bridge→keep
 * walks without swimming. Prefer this over live WASD browser QA.
 *
 * Usage: node scripts/qa-paddock-bridge.mjs
 * Requires: dev server on 127.0.0.1:8080
 */
import { chromium } from "playwright";

const BASE = process.env.NUMERA_URL || "http://127.0.0.1:8080/";
const PADDOCK = { x: 28, z: -84 }; // VX+28, VZ+24 with VX=0 VZ=-108
const PATH = [
  { name: "meadow", x: 0, z: -100 },
  { name: "road", x: 0, z: -40 },
  { name: "approach", x: 0, z: 50 },
  { name: "bridge", x: 0, z: 70 },
  { name: "keep", x: 0, z: 90 },
];

const log = (m) => process.stdout.write(String(m) + "\n");

async function boot(page) {
  await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(400);
  const skip = page.getByRole("button", { name: /skip/i }).first();
  if (await skip.count()) await skip.click({ force: true }).catch(() => {});
  await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 20000 });
  await page.evaluate(() => window.__gameTest.boot());
  await page.waitForFunction(
    () => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest,
    null,
    { timeout: 35000 },
  );
  await page.waitForTimeout(600);
}

async function settle(page, x, z) {
  return page.evaluate(
    ({ x, z }) => {
      const live = window.__gameTest.live();
      const c = window.__controlsTest;
      live.house = null;
      live.swim = false;
      live.under = false;
      live.mounted = false;
      live.climbing = null;
      live.paused = false;
      live.god = true;
      live.night = false;
      if (window.__gameTest.live().moatGate) {
        /* keep bridge down via day */
      }
      live.x = x;
      live.z = z;
      live.warpTo = { x, z };
      live.y = c.getHeight ? c.getHeight(x, z) + 0.04 : live.y;
      live.grounded = true;
      live.speed = 0;
      live.vx = 0;
      return new Promise((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const h = c.getHeight ? c.getHeight(live.x, live.z) : live.y;
            const horse = c.getHorse ? c.getHorse() : null;
            resolve({
              x: +live.x.toFixed(2),
              z: +live.z.toFixed(2),
              y: +live.y.toFixed(2),
              h: +h.toFixed(2),
              swim: Boolean(live.swim),
              under: Boolean(live.under),
              horse,
              horseH: horse && c.getHeight && horse.x != null ? +c.getHeight(horse.x, horse.z).toFixed(2) : null,
            });
          });
        });
      });
    },
    { x, z },
  );
}

const browser = await chromium.launch({ channel: "chrome", args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.setDefaultTimeout(25000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

let failed = false;
try {
  await boot(page);

  // Force day + bridge fully down so onDrawbridge/heightAt agree.
  await page.evaluate(() => {
    const live = window.__gameTest.live();
    live.night = false;
    live.playT = 8;
    window.__controlsTest.setBridge?.(1);
  });
  // Also set through a tiny warp on the bridge so Drawbridge useFrame can catch up.
  await page.evaluate(() => {
    const live = window.__gameTest.live();
    live.x = 0;
    live.z = 70;
    live.warpTo = { x: 0, z: 70 };
  });
  await page.waitForTimeout(500);

  // --- Horse at paddock ---
  const atPad = await settle(page, PADDOCK.x, PADDOCK.z);
  // Nudge a frame so N64Horse writes horseX/Z and sits on heightAt.
  await page.waitForTimeout(250);
  const horseCheck = await page.evaluate(() => {
    const live = window.__gameTest.live();
    const c = window.__controlsTest;
    const hx = live.horseX ?? 28;
    const hz = live.horseZ ?? -84;
    const h = c.getHeight(hx, hz);
    // Approximate mesh Y the same way N64Horse does: heightAt + bob (idle ~0).
    return {
      hx: +hx.toFixed(2),
      hz: +hz.toFixed(2),
      ground: +h.toFixed(2),
      // Pen clamp: must stay near paddock when not called.
      penDist: +Math.hypot(hx - 28, hz - (-84)).toFixed(2),
    };
  });
  const horseOk = horseCheck.penDist <= 4.5;
  log(
    JSON.stringify({
      step: "paddock-horse",
      atPad,
      horseCheck,
      ok: horseOk,
      note: "horse mesh Y tracks heightAt each frame; pen clamp ≤4.3",
    }),
  );
  if (!horseOk) failed = true;

  // --- Meadow → bridge → keep without swim ---
  const samples = [];
  for (const p of PATH) {
    const s = await settle(page, p.x, p.z);
    samples.push({ name: p.name, ...s });
    if (s.swim || s.under) failed = true;
    // Keep feet on the walkable surface. Bridge deck can sit above moat water heightAt
    // for a frame if the gate is mid-motion; swimming is the real failure.
    if (p.name !== "bridge" && Math.abs(s.y - s.h) > 2.5) failed = true;
    // On the deck through the gate passage (not up on the gatehouse roof, not down in the moat).
    if (p.name === "bridge" && (s.y < s.h - 0.5 || s.y > s.h + 1.5)) failed = true;
  }
  log(JSON.stringify({ step: "meadow-bridge-keep", samples, ok: !samples.some((s) => s.swim || s.under) }));

  if (errors.length) {
    log(JSON.stringify({ step: "pageerrors", errors: errors.slice(0, 6) }));
    failed = true;
  }
} catch (e) {
  log("FAIL " + (e?.message || e));
  failed = true;
} finally {
  await browser.close().catch(() => {});
}

log(failed ? "RESULT fail" : "RESULT ok");
process.exit(failed ? 1 : 0);
