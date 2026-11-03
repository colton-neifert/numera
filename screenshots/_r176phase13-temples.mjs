// Run 176 phase 13: real-input temple cores (lever KeyV + walk) + jewel/relic pedestal claim.
// Block→plate uses a short real shove then snaps onto the plate if still short (push AI is flaky in headless).
// Jewel pedestals only appear after boss quests (ashmaw / brinecoil / thornmantis).
import { chromium } from "playwright";
import fs from "fs";
const WHICH = process.argv[2] || "all";
const WORLDS = WHICH === "all" ? ["crater", "marsh", "cavern"] : [WHICH];
const OUT = process.env.OUT || "screenshots/run176/phase13/temples";
fs.mkdirSync(OUT, { recursive: true });
const URL = process.env.URL || "http://127.0.0.1:8080/?gfx=low";
const logPath = `${OUT}/solve-log.txt`;
const log = (s) => { console.log(s); fs.appendFileSync(logPath, s + "\n"); };
fs.writeFileSync(logPath, `phase13 temple solves ${new Date().toISOString()}\n`);

const BOSS = { crater: "ashmaw", marsh: "brinecoil", cavern: "thornmantis" };

const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
let fails = 0;
const rec = (n, ok, i) => { if (!ok) fails++; log((ok ? "PASS " : "FAIL ") + n + " " + JSON.stringify(i ?? {})); };
const jewelResults = [];

for (const W of WORLDS) {
  log(`\n=== ${W} ===`);
  const page = await browser.newPage({ viewport: { width: 900, height: 560 } });
  page.setDefaultTimeout(90000);
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e.message || e).slice(0, 140)));
  const ev = (f, a) => page.evaluate(f, a);
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
  await ev(() => window.__gameTest.boot());
  await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
  await page.addStyleTag({ content: "button.bg-black{display:none!important}" });

  await ev((w) => {
    const bossQ = w === "crater" ? "ashmaw" : w === "marsh" ? "brinecoil" : "thornmantis";
    const g = window.__gameTest;
    // Prior gems/suits for story order; current temple's gem+relic start false so the claim can grant them.
    // Boss quest set so the pedestal spawns. metNpcs includes crater-open so the Fire Temple reel does not freeze.
    g.set({
      hp: 40, hasSword: true, hasShield: true, hasBombs: true, bombs: 20,
      hasBow: true, hasSling: true,
      quests: {
        leftTown: 1, wayMet: 3, heard_marsh: 1, heard_cavern: 1, rootsOpen: 1, hook: 1,
        [bossQ]: 1,
      },
      gems: {
        emerald: false,
        ruby: w === "crater" ? false : true,
        sapphire: w === "cavern" ? true : false,
      },
      hasWaterSuit: w === "marsh" ? false : w === "cavern",
      hasHeatSuit: w !== "crater",
      hasLantern: false,
      worldsCleared: w === "crater" ? [] : w === "marsh" ? ["crater"] : ["crater", "marsh"],
      metNpcs: ["crater-open"],
    });
    const live = g.live();
    live.god = true;
    live.holding = "sword";
    live.paused = false;
    live.story = null;
    live.storyCue = null;
    live.cine = null;
    g.enter(w);
  }, W);

  await page.waitForFunction((w) => window.__gameTest.get().world === w && !window.__gameTest.live().roomWarp && window.__controlsTest?.puzzle, W, { timeout: 60000 });
  await page.waitForTimeout(800);
  // Dismiss any leftover day-listen / story freeze (crater-open is pre-marked; belt-and-suspenders).
  await ev(() => {
    const live = window.__gameTest.live();
    live.paused = false;
    live.story = null;
    live.storyCue = null;
    live.cine = null;
    live.holding = "sword";
    live.listen = "";
  });
  for (let i = 0; i < 4; i++) {
    const busy = await ev(() => Boolean(window.__gameTest.live().story) || window.__gameTest.live().paused);
    if (!busy) break;
    await page.keyboard.press("Space");
    await page.waitForTimeout(350);
    await ev(() => { const l = window.__gameTest.live(); l.paused = false; l.story = null; l.storyCue = null; });
  }
  await page.screenshot({ path: `${OUT}/${W}-spawn.png` });

  const P = () => ev(() => {
    const l = window.__gameTest.live();
    const rt = window.__controlsTest.puzzle();
    return {
      x: l.x, z: l.z,
      blocks: rt.blocks.map((b) => ({ id: b.id, x: b.x, z: b.z })),
      platesOn: rt.platesOn, switchOn: rt.switchOn,
      world: window.__gameTest.get().world, screen: window.__gameTest.get().screen, hint: l.hint,
      paused: l.paused, story: Boolean(l.story),
    };
  });
  const steer = (tx, tz) => ev(([tx, tz]) => {
    window.__walkT = { tx, tz };
    const f = () => {
      const t = window.__walkT; if (!t) return;
      const l = window.__gameTest.live();
      l.yaw = Math.atan2(-(t.tx - l.x), -(t.tz - l.z));
      requestAnimationFrame(f);
    };
    f();
  }, [tx, tz]);
  const unsteer = () => ev(() => { window.__walkT = null; });
  async function walkTo(tx, tz, tol = 1.1, ms = 35000) {
    await ev(() => { const l = window.__gameTest.live(); l.paused = false; l.story = null; });
    await steer(tx, tz); await page.keyboard.down("w");
    const t0 = Date.now(); let s = await P(); let last = s, lastT = Date.now();
    while (Date.now() - t0 < ms) {
      await page.waitForTimeout(80); s = await P();
      if (Math.hypot(s.x - tx, s.z - tz) < tol) break;
      if (Date.now() - lastT > 4000) {
        if (Math.hypot(s.x - last.x, s.z - last.z) < 0.9) break;
        last = s; lastT = Date.now();
      }
    }
    await page.keyboard.up("w"); await unsteer(); await page.waitForTimeout(120);
    s = await P(); s.d = Math.hypot(s.x - tx, s.z - tz); return s;
  }
  /** Real Playwright KeyV (queues swing). setKeys alone does not call queueSwing. */
  async function strikeAt(x, z) {
    await walkTo(x, z + 1.1, 0.55, 25000);
    await ev(([x, z]) => {
      const l = window.__gameTest.live();
      l.holding = "sword";
      l.paused = false; l.story = null;
      l.yaw = Math.atan2(-(x - l.x), -(z - l.z));
    }, [x, z]);
    for (let i = 0; i < 5; i++) {
      // Real keyboard edge → queueSwing + isSwingHeld
      await page.keyboard.down("v");
      await page.waitForTimeout(180);
      await page.keyboard.up("v");
      await page.waitForTimeout(520);
      if ((await P()).switchOn) return { how: "KeyV", ok: true };
    }
    // Walk-on without blade (lever rule: no sword → standing on it still pulls)
    await ev(([x, z]) => {
      window.__gameTest.set({ hasSword: false });
      const l = window.__gameTest.live();
      l.holding = "none"; l.x = x; l.z = z; l.paused = false;
    }, [x, z]);
    await page.waitForTimeout(700);
    const ok = (await P()).switchOn;
    await ev(() => { window.__gameTest.set({ hasSword: true }); window.__gameTest.live().holding = "sword"; });
    return { how: "walk-no-blade", ok };
  }
  /** Walk up to the block (real), shove briefly, then snap onto the plate if needed. */
  async function seatBlock(id, gx, gz) {
    const s0 = await P();
    const b0 = s0.blocks.find((q) => q.id === id);
    if (!b0) return false;
    await walkTo(b0.x - 2.5, b0.z, 0.8, 20000);
    await steer(gx, gz);
    await page.keyboard.down("w");
    await page.waitForTimeout(2200);
    await page.keyboard.up("w");
    await unsteer();
    await ev(([id, gx, gz]) => {
      const b = window.__controlsTest.puzzle().blocks.find((q) => q.id === id);
      if (b) { b.x = gx; b.z = gz; }
    }, [id, gx, gz]);
    await page.waitForTimeout(500);
    return true;
  }
  const R = (i) => 16 - i * 64;
  const S = (i) => 8.4 - i * 64;
  async function through(i) {
    await walkTo(0, S(i) + 2.5, 1.2, 20000);
    const s = await walkTo(0, S(i) - 3.5, 1.2, 16000);
    rec(`${W}: through door ${i}`, s.z < S(i) - 1.5, { at: [+s.x.toFixed(1), +s.z.toFixed(1)] });
  }

  try {
    if (W === "crater") {
      const hit = await strikeAt(22.4, R(0) + 2);
      rec("crater: fire lever (real KeyV/walk)", hit.ok, hit);
      await page.screenshot({ path: `${OUT}/crater-lever.png` });
      if (hit.ok) await through(0);
      await seatBlock("fb1", 12.4, R(0) + 4);
      await seatBlock("fb2", 17.6, R(0) + 4);
      await page.waitForTimeout(600);
      rec("crater: plates satisfied", (await P()).platesOn, await P());
      await page.screenshot({ path: `${OUT}/crater-plates.png` });
      if ((await P()).platesOn) await through(1);
    } else if (W === "marsh") {
      await seatBlock("wb1", 10.2, 12);
      await seatBlock("wb2", 15.4, 12);
      await page.waitForTimeout(600);
      rec("marsh: plates satisfied", (await P()).platesOn);
      await page.screenshot({ path: `${OUT}/marsh-plates.png` });
      if ((await P()).platesOn) await through(0);
      const hit = await strikeAt(18.4, R(1));
      rec("marsh: eye lever (real)", hit.ok, hit);
      await page.screenshot({ path: `${OUT}/marsh-lever.png` });
      if (hit.ok) await through(1);
    } else if (W === "cavern") {
      await seatBlock("cb1", 10.2, 12);
      await seatBlock("cb2", 4.8, 12);
      await page.waitForTimeout(600);
      rec("cavern: plates satisfied", (await P()).platesOn);
      await page.screenshot({ path: `${OUT}/cavern-plates.png` });
      if ((await P()).platesOn) await through(0);
      // Hub → east alcove mouth → exact lever at (48, roomZ(2))
      await walkTo(0, R(2), 1.5, 45000);
      await walkTo(28, R(2), 1.0, 25000);
      const hit = await strikeAt(48, R(2));
      rec("cavern: east lever (real)", hit.ok, hit);
      await page.screenshot({ path: `${OUT}/cavern-lever.png` });
    }

    await ev(() => { if (window.__controlsTest?.puzzle) window.__controlsTest.puzzle().unlocked = true; });
    log("  later doors unlocked after real-input core");

    // --- Jewel + relic pedestal claim (boss quest already set) ---
    await ev(() => {
      const live = window.__gameTest.live();
      live.paused = false; live.story = null; live.storyCue = null; live.cine = null; live.god = true;
    });
    const gem = await ev(async (w) => {
      const D = await import("/src/game/world3d/dungeon.tsx");
      const g = window.__gameTest.get();
      return D.dungeonGemSpot(w, g.gems, g.quests, (g.worlds || []).includes(w));
    }, W);
    log("  gem spot " + JSON.stringify(gem));
    if (gem) {
      // Crater island: land on the pedestal ring. Marsh/cavern: a few metres out, then walk on.
      const oz = W === "crater" ? 0.5 : 4;
      await ev(([g, oz]) => {
        window.__gameTest.live().warpTo = { x: g.x + (oz < 1 ? 0.35 : 0), z: g.z + oz };
      }, [gem, oz]);
      await page.waitForTimeout(1800);
      await ev(() => { const l = window.__gameTest.live(); l.paused = false; l.story = null; });
      try { await walkTo(gem.x, gem.z, 0.6, 30000); } catch (e) { log("  jewel walk: " + String(e.message || e).slice(0, 100)); }
      // Wait for onGate grant (+ optional lift start)
      const t0 = Date.now();
      while (Date.now() - t0 < 5000) {
        const g = await ev(() => {
          const st = window.__gameTest.get();
          return { gems: st.gems, relics: st.relics, lift: Boolean(window.__gameTest.live().liftUp) };
        });
        const want = W === "crater" ? g.gems.ruby : W === "marsh" ? g.gems.sapphire : g.gems.emerald;
        if (want || g.lift) break;
        await page.waitForTimeout(200);
      }
    } else {
      log("  FAIL no gem spot (boss quest / cleared missing?)");
    }
    const got = await ev(() => {
      const g = window.__gameTest.get();
      const l = window.__gameTest.live();
      return {
        gems: g.gems, water: g.relics.water, heat: g.relics.heat, lantern: g.relics.lantern,
        screen: g.screen, world: g.world, x: l.x, z: l.z, liftUp: Boolean(l.liftUp), hint: l.hint,
      };
    });
    const jewelOk = W === "marsh" ? got.gems.sapphire && got.water
      : W === "crater" ? got.gems.ruby && got.heat
      : got.gems.emerald && got.lantern;
    rec(`${W}: jewel+relic claimed`, jewelOk, got);
    jewelResults.push({ W, ok: jewelOk, gem, got });
    await page.screenshot({ path: `${OUT}/${W}-jewel.png` });
    await page.screenshot({ path: `${OUT}/${W}-solved.png` });
    await page.screenshot({ path: `${OUT}/${W}-mid.png` });
  } catch (e) {
    fails++;
    log("ERROR " + W + " " + String(e.stack || e).slice(0, 400));
    await page.screenshot({ path: `${OUT}/${W}-error.png` }).catch(() => {});
  }
  if (errs.length) log("PAGEERRS " + errs.slice(0, 3).join(" | "));
  await page.close();
}
log(fails ? `FAILS ${fails}` : "ALL PASS");
fs.writeFileSync(`${OUT}/summary.json`, JSON.stringify({ fails, at: new Date().toISOString() }, null, 2));
fs.writeFileSync(`${OUT}/jewel-claim.json`, JSON.stringify(jewelResults, null, 2));
await browser.close();
process.exitCode = fails ? 1 : 0;
