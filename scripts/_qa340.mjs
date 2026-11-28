// Run 340 QA helpers: boot the game, warp the hero, take a WebGL screenshot.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
export async function boot(q = "low") {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });
  const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
  page.on("pageerror", (e) => console.log("PAGEERR", e.message));
  const base = process.env.NUMERA_URL || "http://127.0.0.1:8080";
  await page.goto(base + `/?quality=${q}&enemies=0&t=` + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(700);
  const skip = page.getByRole("button", { name: /skip/i }).first();
  if (await skip.count()) await skip.click({ force: true }).catch(() => {});
  await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
  await page.evaluate(() => window.__gameTest.boot());
  await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
  await page.waitForTimeout(3500);
  for (let i = 0; i < 6; i++) {
    const sk = page.getByRole("button", { name: /^skip/i }).first();
    if (await sk.count()) { await sk.click({ force: true }).catch(() => {}); await page.waitForTimeout(800); } else break;
  }
  await page.addStyleTag({ content: `.pointer-events-none, .pointer-events-auto, [data-act], .oot-hearts, .oot-magic { opacity: 0 !important; }` });
  return { browser, page };
}
export async function warp(page, x, z, extra = {}) {
  await page.evaluate(({ x, z, extra }) => {
    const L = window.__gameTest.live();
    L.house = null; L.paused = false; L.cine = null; L.roomWarp = null; L.realmWarp = null; L.sit = false; L.bigDaddy = false; L.mounted = false; L.swim = false; L.climbing = null;
    L.speed = 0; L.strafe = 0; L.yaw = 0; L.warpTo = { x, z };
    window.__gameTest.store().grantGlider();
    Object.assign(L, extra);
  }, { x, z, extra });
  await page.waitForFunction(({ x, z }) => { const L = window.__gameTest.live(); return Math.hypot(L.x - x, L.z - z) < 6 && !L.warpTo; }, { x, z }, { timeout: 30000 }).catch(() => console.log("warp timeout"));
  await page.waitForTimeout(2500);
}
export async function grab(page, path) {
  mkdirSync(path.replace(/\/[^/]+$/, ""), { recursive: true });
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
      try { resolve(gl.domElement.toDataURL("image/png")); } catch (e) { resolve("ERR:" + (e && e.message)); }
    };
    state.invalidate?.();
    setTimeout(() => { if (!done) { gl.render = render; resolve("TIMEOUT"); } }, 8000);
  }));
  if (!dataUrl || !dataUrl.startsWith("data:image")) throw new Error("shot failed " + String(dataUrl).slice(0, 60));
  writeFileSync(path, Buffer.from(dataUrl.split(",")[1], "base64"));
  console.log("wrote", path);
}
export const cam = (page, c) => page.evaluate((c) => { window.__controlsTest?.setShot?.(c); }, c);

/** Hold the hero at (x,z,y) and the camera at a shot (like the run 338 shots). y may be "g+N" (ground + N). */
export async function hold(page, p) {
  const gy = await page.evaluate(({ x, z }) => window.__controlsTest.getHeight(x, z), { x: p.x, z: p.z });
  const heroY = typeof p.heroY === "string" ? gy + Number(p.heroY.slice(2)) : p.heroY ?? gy;
  await page.evaluate((a) => {
    window.__hold340 = true;
    const tick = () => {
      if (!window.__hold340) return;
      const L = window.__gameTest.live();
      if (!a.free) { L.x = a.p.x; L.z = a.p.z; L.y = a.heroY; L.speed = 0; L.yaw = a.p.yaw ?? 0; }
      L.house = null; L.paused = false; L.cine = null; L.day = a.p.day ?? 0.3; L.realm = "surface";
      if (a.p.cam) { L.shotCam = a.p.cam; window.__controlsTest?.setShot?.(a.p.cam); }
      requestAnimationFrame(tick);
    };
    tick();
  }, { p, heroY, free: Boolean(p.free) });
}
export const release = (page) => page.evaluate(() => { window.__hold340 = false; const L = window.__gameTest.live(); L.shotCam = null; window.__controlsTest?.setShot?.(null); });
export async function snap(page, path) {
  mkdirSync(path.replace(/\/[^/]+$/, ""), { recursive: true });
  await page.screenshot({ path, type: "png", timeout: 120000 });
  console.log("wrote", path);
}
