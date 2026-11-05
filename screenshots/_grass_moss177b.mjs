import { chromium } from "playwright";
import { mkdirSync, writeFileSync, existsSync } from "fs";
import { execFileSync } from "child_process";
const OUT = "screenshots/run177/grass-base";
mkdirSync(OUT, { recursive: true });
const log = [];
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 200)));
await page.goto("http://127.0.0.1:8080/?gfx=high&kit=1&t=" + Date.now(), { waitUntil: "domcontentloaded" });
await page.waitForTimeout(700);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
await page.waitForTimeout(2800);
await page.evaluate(() => window.__gameTest.get().setQuest?.("leftTown", 1));

async function settle(ms = 2600) { await page.waitForTimeout(ms); }

// Open field AFTER — mid meadow, look across flat turf (no house clutter)
{
  await page.evaluate(() => {
    const l = window.__gameTest.live();
    Object.assign(l, { realm: "surface", realmName: "", realmWarp: null, sleepFade: 0, house: null, god: true, speed: 0, dialogue: null });
    l.x = 70; l.z = -30; l.y = 0; l.yaw = Math.PI;
    l.warpTo = { x: 70, z: -30 };
    l.shotCam = { x: 70, y: 12, z: -8, lx: 70, ly: 0.8, lz: -55 };
  });
  await settle(3000);
  await page.screenshot({ path: `${OUT}/after-field.png` });
  log.push("after-field");
}

// Oakstead AFTER — looking at cottage bases
{
  await page.evaluate(() => {
    const l = window.__gameTest.live();
    Object.assign(l, { realm: "surface", realmWarp: null, house: null, god: true, speed: 0, dialogue: null });
    l.warpTo = { x: 4, z: -102 };
    l.x = 4; l.z = -102;
    l.shotCam = { x: 14, y: 7.5, z: -86, lx: -2, ly: 1.5, lz: -116 };
  });
  await settle(3000);
  await page.screenshot({ path: `${OUT}/after-oakstead.png` });
  log.push("after-oakstead");
}

// Moss close — find nearest ROCK via evaluate of module if exposed; else scan height bumps
{
  const rock = await page.evaluate(() => {
    // Prefer rocksNear / ROCKS if on window
    const R = window.__ROCKS || null;
    if (R && R.length) {
      let best = R[0], bd = 1e9;
      for (const r of R) {
        const d = Math.hypot(r.x - 55, r.z + 40);
        if (d < bd && r.s > 1.1) { bd = d; best = r; }
      }
      return best;
    }
    // Probe: walk for a local height peak
    const sample = window.__grid?.sampleH || ((x,z)=>0);
    let bx = 58, bz = -55, bh = -1e9;
    for (let x = 40; x < 90; x += 3)
      for (let z = -80; z < -20; z += 3) {
        const h = sample(x, z);
        if (h > bh) { bh = h; bx = x; bz = z; }
      }
    return { x: bx, z: bz, s: 1.5 };
  });
  console.log("rock", rock);
  await page.evaluate(({ rock }) => {
    const l = window.__gameTest.live();
    Object.assign(l, { realm: "surface", realmWarp: null, house: null, god: true, speed: 0, dialogue: null });
    l.warpTo = { x: rock.x - 2.5, z: rock.z + 3.5 };
    l.x = rock.x - 2.5; l.z = rock.z + 3.5;
    l.shotCam = {
      x: rock.x - 2.2, y: 1.9, z: rock.z + 3.2,
      lx: rock.x, ly: 0.85, lz: rock.z,
    };
  }, { rock });
  await settle(2800);
  await page.screenshot({ path: `${OUT}/after-moss-close.png` });
  log.push("after-moss-close");
}

// Sign tuft — use __hubSignSpot('north') or sun meadow id
{
  const spot = await page.evaluate(() => {
    const fn = window.__hubSignSpot;
    if (typeof fn === "function") {
      for (const id of ["north", "sun", "meadow", "sunMeadow", "east"]) {
        try {
          const s = fn(id);
          if (s && Number.isFinite(s.x)) return { id, ...s };
        } catch {}
      }
    }
    return null;
  });
  console.log("sign spot", spot);
  if (spot) {
    await page.evaluate(({ spot }) => {
      const l = window.__gameTest.live();
      Object.assign(l, { realm: "surface", realmWarp: null, house: null, god: true, speed: 0, dialogue: null });
      l.warpTo = { x: spot.x, z: spot.z };
      l.x = spot.x; l.z = spot.z;
      // Camera low, looking at post base + plank
      const back = { x: -Math.cos(spot.yaw) * 2.4, z: Math.sin(spot.yaw) * 2.4 };
      l.shotCam = {
        x: spot.x + back.x, y: 1.55, z: spot.z + back.z,
        lx: spot.x + Math.sin(spot.yaw) * 0.3, ly: 1.05, lz: spot.z + Math.cos(spot.yaw) * 0.3,
      };
    }, { spot });
    await settle(2800);
    await page.screenshot({ path: `screenshots/run177/hubsigns-oot/after-sign-tuft.png` });
    log.push("after-sign-tuft");
    // also a slightly wider after-sign-close
    await page.evaluate(({ spot }) => {
      const l = window.__gameTest.live();
      l.shotCam = {
        x: spot.x - 3.5, y: 2.4, z: spot.z + 4.2,
        lx: spot.x, ly: 1.2, lz: spot.z,
      };
    }, { spot });
    await settle(2000);
    await page.screenshot({ path: `screenshots/run177/hubsigns-oot/after-sign-close.png` });
    log.push("after-sign-close");
  } else {
    log.push("NO_SIGN_SPOT");
  }
}

writeFileSync(`${OUT}/result.json`, JSON.stringify({ ok: true, log }, null, 2));
console.log("RESULT", JSON.stringify(log));
await browser.close();
