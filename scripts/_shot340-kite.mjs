// Run 340 kite QA (dark, smaller, Oakstead mark): pop-open, gliding side, gliding from behind.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
process.stdout.write(""); // keep stdout


const kinds = process.argv.slice(2);
const want = kinds.length ? kinds : ["kite-pop", "glide-side", "glide-behind", "glide-above"];
const out = "screenshots/run340/kite";
mkdirSync(out, { recursive: true });

// Open east meadow grass. We'll hold him in the air so the kite reads against the sky.
const AT = { x: 80, z: 70 };

const cams = {
  "kite-pop": { ox: 3.2, oy: 1.9, oz: 2.6, lx: 0, ly: 1.45, lz: 0.05, open: 0.55 },
  "glide-side": { ox: 4.2, oy: 1.5, oz: 1.7, lx: 0, ly: 1.45, lz: 0.05, open: 1 },
  "glide-behind": { ox: 0.15, oy: 1.15, oz: 4.4, lx: 0, ly: 1.45, lz: 0.05, open: 1 },
  "glide-above": { ox: 2.0, oy: 3.3, oz: 2.4, lx: 0, ly: 1.4, lz: 0.0, open: 1 },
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
  null,
  { timeout: 60000 },
);
await page.waitForTimeout(4000);
await page.addStyleTag({
  content: `.pointer-events-none, .pointer-events-auto, [data-act], .oot-hearts, .oot-magic { opacity: 0 !important; }`,
});

await page.evaluate(({ x, z }) => {
  const L = window.__gameTest.live();
  L.house = null; L.paused = false; L.cine = null; L.roomWarp = null; L.realmWarp = null;
  L.sit = false; L.bigDaddy = false; L.mounted = false; L.swim = false; L.climbing = null;
  L.speed = 0; L.strafe = 0; L.yaw = 0;
  L.warpTo = { x, z };
  window.__gameTest.store().grantGlider();
}, AT);
await page.waitForFunction(({ x, z }) => {
  const L = window.__gameTest.live();
  return Math.hypot(L.x - x, L.z - z) < 4 && !L.warpTo;
}, AT, { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1800);
await page.waitForFunction(() => window.__gameTest.store().hasGlider && window.__kiteDebug, null, { timeout: 15000 }).catch(() => {});
const hy = await page.evaluate(() => window.__gameTest.live().y);
console.log("ground", AT, hy, "hasGlider", await page.evaluate(() => window.__gameTest.store().hasGlider), "kiteDebug", await page.evaluate(() => Boolean(window.__kiteDebug)));

async function grab(path) {
  const info = await page.evaluate(() => {
    const s = window.__three;
    return { has: Boolean(s), hasGl: Boolean(s?.gl), hasDom: Boolean(s?.gl?.domElement), w: s?.gl?.domElement?.width, h: s?.gl?.domElement?.height };
  });
  console.log("gl", JSON.stringify(info));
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
    throw new Error("empty gl shot for " + path + " got " + String(dataUrl).slice(0, 80) + " len=" + (dataUrl || "").length);
  }
  writeFileSync(path, Buffer.from(dataUrl.split(",")[1], "base64"));
  console.log("wrote", path, "bytes", Buffer.from(dataUrl.split(",")[1], "base64").length);
}

for (const kind of want) {
  const spec = cams[kind];
  if (!spec) throw new Error("unknown kind " + kind);
  const airY = hy + 5.4;
  const cam = { x: AT.x + spec.ox, y: airY + spec.oy, z: AT.z + spec.oz, lx: AT.x + spec.lx, ly: airY + spec.ly, lz: AT.z + spec.lz };
  await page.evaluate(({ cam, open, x, z, airY }) => {
    window.__kiteShotHold = false;
    const L = window.__gameTest.live();
    L.x = x; L.z = z; L.y = airY; L.yaw = 0; L.speed = 1.2; L.strafe = 0;
    L.house = null; L.paused = false; L.cine = null; L.sit = false;
    L.mounted = false; L.bigDaddy = false; L.swim = false; L.climbing = null;
    L.grounded = false; L.gliding = true; L.hop = null; L.day = 10 / 24;
    if (window.__kiteDebug) window.__kiteDebug.forceOpen = open;
    L.shotCam = cam;
    window.__controlsTest?.setShot?.(cam);
  }, { cam, open: spec.open, x: AT.x, z: AT.z, airY });
  await page.waitForTimeout(900);
  // Hold him still one more time just before the grab, then leave the main thread alone.
  await page.evaluate(({ cam, open, x, z, airY }) => {
    const L = window.__gameTest.live();
    L.x = x; L.z = z; L.y = airY; L.gliding = true; L.grounded = false;
    if (window.__kiteDebug) window.__kiteDebug.forceOpen = open;
    L.shotCam = cam;
    window.__controlsTest?.setShot?.(cam);
  }, { cam, open: spec.open, x: AT.x, z: AT.z, airY });
  const probe = await page.evaluate(() => {
    const l = window.__gameTest.live();
    return {
      y: l.y, gliding: l.gliding, has: window.__gameTest.store().hasGlider,
      open: window.__kiteDebug?.forceOpen, cam: window.__controlsTest?.cam?.(),
    };
  });
  console.log(kind, JSON.stringify(probe));
  await grab(`${out}/${kind}.png`);
}

await page.evaluate(() => {
  window.__kiteShotHold = false;
  if (window.__kiteDebug) window.__kiteDebug.forceOpen = null;
}).catch(() => {});
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]);
