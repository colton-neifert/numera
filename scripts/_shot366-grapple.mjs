// Run 366 GRAPPLE_AIM official shots: green on wood, gray on stone, pulled up onto a roof.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = "screenshots/run366/grapple";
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
  const q = { ...(g.quests || {}), onyxFieldSwoop: 1, hook: 1 };
  window.__gameTest.set({ quests: q, hasSword: true, holding: "hook" });
  window.__gameTest.store()?.setQuest?.("hook", 1);
  const L = window.__gameTest.live();
  L.cine = null; L.shotCam = null; L.banner = "";
});
for (let i = 0; i < 12; i++) {
  const sk = page.getByRole("button", { name: /skip/i }).first();
  if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {});
  await page.evaluate(() => { const L = window.__gameTest.live(); L.cine = null; L.shotCam = null; });
  await page.waitForTimeout(180);
}
await page.evaluate(() => { for (const b of document.querySelectorAll("button")) if (/^cheats$/i.test(b.textContent.trim())) b.style.display = "none"; });
await page.addStyleTag({ content: `
  .pointer-events-none, .pointer-events-auto, [data-act] { opacity: 0 !important; }
  [data-testid="bow-crosshair"], [data-testid="bow-crosshair"] * { opacity: 1 !important; visibility: visible !important; }
` });

const peek = () => page.evaluate(() => {
  const L = window.__gameTest.live();
  const a = window.__hookshot?.hookAim?.() || null;
  const s = L.hookSight;
  return {
    x: +L.x.toFixed(2), y: +L.y.toFixed(2), z: +L.z.toFixed(2),
    yaw: +L.yaw.toFixed(3), pitch: +L.aimPitch.toFixed(3),
    holding: L.holding, away: L.itemsAway, hook: L.hook?.phase ?? null,
    sight: s ? { k: s.kind, stick: s.stick, d: +s.d.toFixed(2), y: +s.y.toFixed(2) } : null,
    aim: a ? { k: a.kind, stick: a.stick, d: +a.d.toFixed(2), y: +a.y.toFixed(2), x: +a.x.toFixed(1), z: +a.z.toFixed(1), land: a.landX != null ? [+a.landX.toFixed(1), +a.landY.toFixed(1), +a.landZ.toFixed(1)] : null } : null,
  };
});

async function forceAimCam(right = 0.85, back = 2.2, up = 1.35) {
  await page.evaluate(({ right, back, up }) => {
    const L = window.__gameTest.live();
    const fx = -Math.sin(L.yaw), fz = -Math.cos(L.yaw);
    const rx = Math.cos(L.yaw), rz = -Math.sin(L.yaw);
    const lx = L.x + fx * 12;
    const ly = L.y + 1.2 + Math.sin(L.aimPitch) * 12;
    const lz = L.z + fz * 12;
    L.shotCam = {
      x: L.x - fx * back + rx * right,
      y: L.y + up,
      z: L.z - fz * back + rz * right,
      lx, ly, lz,
    };
  }, { right, back, up });
  await page.waitForTimeout(350);
}

async function grantHook() {
  await page.evaluate(() => {
    const T = window.__gameTest;
    T.store()?.setQuest?.("hook", 1);
    const g = T.get();
    T.set({ quests: { ...(g.quests || {}), hook: 1 }, holding: "hook" });
    T.store()?.holdTool?.("hook");
    const L = T.live();
    L.holding = "hook";
    L.itemsAway = false;
    L.itemLatch = false;
    L.hook = null;
    L.house = null;
    L.cine = null;
    L.shotCam = null;
    L.mounted = false;
    L.swim = false;
    L.speed = 0;
    L.day = 0.42;
    L.night = false;
  });
}

async function warp(x, z, yaw, pitch) {
  await page.evaluate(({ x, z, yaw, pitch }) => {
    window.__hold = null;
    window.__freeMove = true;
    const L = window.__gameTest.live();
    L.house = null; L.cine = null; L.shotCam = null; L.hook = null; L.hookSight = null;
    L.warpTo = { x, z };
    L.yaw = yaw; L.aimPitch = pitch; L.speed = 0;
    L.holding = "hook"; L.itemsAway = false;
  }, { x, z, yaw, pitch });
  await page.waitForFunction(({ x, z }) => {
    const L = window.__gameTest.live();
    return Math.hypot(L.x - x, L.z - z) < 4 && !L.warpTo;
  }, { x, z }, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(800);
  const settled = await page.evaluate(({ x, z, yaw, pitch }) => {
    const L = window.__gameTest.live();
    // If the warp did not take, snap him ourselves.
    if (Math.hypot(L.x - x, L.z - z) >= 4) { L.x = x; L.z = z; }
    L.yaw = yaw; L.aimPitch = pitch; L.speed = 0; L.airVy = 0; L.grounded = true;
    L.holding = "hook"; L.itemsAway = false; L.hook = null; L.cine = null; L.shotCam = null; L.house = null;
    window.__freeMove = false;
    window.__hold = { x: L.x, y: L.y, z: L.z, yaw, pitch };
    if (!window.__holdTick) {
      window.__holdTick = true;
      const tick = () => {
        const h = window.__hold;
        const L = window.__gameTest.live();
        if (h && !window.__freeMove) {
          L.x = h.x; L.y = h.y; L.z = h.z; L.yaw = h.yaw; L.aimPitch = h.pitch;
          L.speed = 0; L.airVy = 0; L.grounded = true; L.cine = null; L.shotCam = null; L.house = null;
          L.holding = "hook"; L.itemsAway = false;
        }
        requestAnimationFrame(tick);
      };
      tick();
    }
    return { x: +L.x.toFixed(2), y: +L.y.toFixed(2), z: +L.z.toFixed(2) };
  }, { x, z, yaw, pitch });
  // Wait until the aim camera has actually moved to the hero (so we don't photograph a stale frame).
  await page.waitForFunction(({ x, z }) => {
    const cam = window.__controlsTest?.cam?.();
    if (!cam) return true;
    return Math.hypot(cam.x - x, cam.z - z) < 8;
  }, { x: settled.x, z: settled.z }, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(600);
  const cam = await page.evaluate(() => {
    const L = window.__gameTest.live();
    const cam = window.__controlsTest?.cam?.() || null;
    return { hero: { x: +L.x.toFixed(2), y: +L.y.toFixed(2), z: +L.z.toFixed(2), house: L.house, away: L.itemsAway, hold: L.holding }, cam };
  });
  console.log("cam", JSON.stringify(cam));
}

await grantHook();
const ONLY = process.env.ONLY || "";

if (ONLY !== "roof") {
// 1. Wood post: stand south of (86, 4) looking north (-Z), level. Shoulder cam so the green laser is visible.
await warp(86, 12, 0, 0.06);
console.log("wood", JSON.stringify(await peek()));
await forceAimCam(0.9, 2.3, 1.4);
console.log("wood-cam", JSON.stringify(await peek()));
await page.screenshot({ path: `${out}/aim-wood.png` });
console.log("wrote aim-wood.png");

// 2. Stone: the brown field rock just east of that same post, gray laser.
const rock = await page.evaluate(() => {
  const L = window.__gameTest.live();
  const ts = window.__hookshot?.hookTargets?.(L.x, L.z) || [];
  const rocks = ts.filter((t) => t.kind === "stone");
  rocks.sort((a, b) => Math.hypot(a.x - L.x, a.z - L.z) - Math.hypot(b.x - L.x, b.z - L.z));
  return rocks[0] ? { x: rocks[0].x, y: rocks[0].y, z: rocks[0].z, r: rocks[0].r } : null;
});
console.log("rock", JSON.stringify(rock));
if (rock) {
  const dx = rock.x - 0;
  // Stand ~6 m south of the rock, face it.
  const dist = 6.2;
  const ang = Math.atan2(-(rock.x - 86), -(rock.z - 16)); // overwritten below
  await page.evaluate((rock) => {
    const L = window.__gameTest.live();
    const yaw = Math.atan2(-(rock.x - (L.x)), -(rock.z - (L.z)));
    // actually we will warp first
    window.__rock = rock;
  }, rock);
  const stand = await page.evaluate((rock) => {
    const yaw = Math.atan2(rock.x - (rock.x), -(0)); // placeholder
    const face = Math.atan2(-(0), -(1));
    const sx = rock.x + 5.6;
    const sz = rock.z + 4.2;
    const yaw2 = Math.atan2(-(rock.x - sx), -(rock.z - sz));
    const pitch = Math.atan2((rock.y + 0.5) - 1.25, Math.hypot(rock.x - sx, rock.z - sz));
    return { x: sx, z: sz, yaw: yaw2, pitch };
  }, rock);
  await warp(stand.x, stand.z, stand.yaw, stand.pitch);
  // Refine pitch so the aim is stone (gray), not a tree or the post.
  for (const p of [stand.pitch, 0.05, -0.05, -0.12, 0.12, -0.2, 0.0]) {
    await page.evaluate((p) => { if (window.__hold) window.__hold.pitch = p; }, p);
    await page.waitForTimeout(280);
    const st = await peek();
    console.log("stone-try", p, JSON.stringify(st.aim || st.sight));
    if (st.aim?.k === "stone" || st.sight?.k === "stone") break;
  }
} else {
  // Fallback: look down at the ground / a bank of the stream.
  await warp(86, 10, 0.4, -0.45);
}
console.log("stone", JSON.stringify(await peek()));
await forceAimCam(0.9, 2.2, 1.35);
await page.screenshot({ path: `${out}/aim-stone.png` });
console.log("wrote aim-stone.png");

}

// 3. Flint's forge (40, -52): approach from the east so the south vine wall does not eat the ray.
await warp(50.5, -52, Math.PI / 2, 0.2);
let roofLock = null;
for (const p of [0.12, 0.16, 0.2, 0.24, 0.28, 0.32, 0.36, 0.08, 0.4, 0.18, 0.22]) {
  await page.evaluate((p) => { if (window.__hold) window.__hold.pitch = p; }, p);
  await page.waitForTimeout(280);
  const st = await peek();
  console.log("roof-try", p, JSON.stringify(st.aim || st.sight));
  if (st.aim?.k === "roof" || st.sight?.k === "roof") { roofLock = st; break; }
}
console.log("roof-aim", JSON.stringify(roofLock || await peek()));
await page.evaluate(() => { window.__freeMove = true; window.__hold = null; window.__gameTest.live().shotCam = null; window.__hookshot.fireHook(); });
let landed = null;
for (let i = 0; i < 50; i++) {
  landed = await page.evaluate(() => {
    const L = window.__gameTest.live();
    return { phase: L.hook?.phase ?? "done", y: +L.y.toFixed(2), x: +L.x.toFixed(2), z: +L.z.toFixed(2), kind: L.hook?.kind ?? null };
  });
  if (i === 0 || i % 6 === 0) console.log("pull", JSON.stringify(landed));
  if (landed.phase === "done") break;
  await page.waitForTimeout(80);
}
await page.waitForTimeout(400);
const side = await page.evaluate(() => {
  const L = window.__gameTest.live();
  L.hook = null;
  L.itemsAway = true; // hide the laser so the landing on the tiles is easy to read
  L.grounded = true;
  L.airVy = 0;
  L.speed = 0;
  const cam = {
    x: L.x + 6.2, y: L.y + 3.4, z: L.z + 8.2,
    lx: L.x, ly: L.y + 0.95, lz: L.z,
  };
  L.shotCam = cam;
  L.yaw = -0.7;
  const perch = window.__gameTest.roofAt ? null : null;
  return { x: +L.x.toFixed(2), y: +L.y.toFixed(2), z: +L.z.toFixed(2) };
});
console.log("landed", JSON.stringify(side));
await page.waitForTimeout(600);
const settled = await page.evaluate(() => {
  const L = window.__gameTest.live();
  return { x: +L.x.toFixed(2), y: +L.y.toFixed(2), z: +L.z.toFixed(2), grounded: L.grounded };
});
console.log("settled", JSON.stringify(settled));
await page.screenshot({ path: `${out}/roof-land.png` });
console.log("wrote roof-land.png");

await page.evaluate(() => { window.__hold = null; window.__freeMove = false; window.__gameTest.live().shotCam = null; });
await browser.close();
