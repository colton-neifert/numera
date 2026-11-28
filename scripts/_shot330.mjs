// Run 330: generic island shot tool. SHOTS env = JSON [{name,x,z,yaw,camX,camY,camZ,lx,ly,lz, heroY?, day?}]
// y values may be "g+N" (ground + N). OUT env = output dir.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const out = process.env.OUT || "screenshots/run330/misc";
mkdirSync(out, { recursive: true });
const ORIGIN = process.env.SHOT_URL || "http://127.0.0.1:8080";
const shots = JSON.parse(process.env.SHOTS);
async function glShot(page) {
  return page.evaluate(() => new Promise((resolve) => {
    const state = window.__three; if (!state?.gl) return resolve("");
    const gl = state.gl; const render = gl.render.bind(gl); let done = false; let tries = 0;
    gl.render = (scene, camera) => { render(scene, camera); if (done) return; tries += 1;
      const sc = window.__gameTest.live().shotCam;
      const d = sc ? Math.hypot(camera.position.x - sc.x, camera.position.y - sc.y, camera.position.z - sc.z) : 99;
      if (d > 0.5 && tries < 16) return; done = true; gl.render = render;
      try { resolve(gl.domElement.toDataURL("image/jpeg", 0.85)); } catch { resolve(""); } };
    state.invalidate?.(); setTimeout(() => { if (!done) { gl.render = render; resolve(""); } }, 8000);
  }));
}
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: Number(process.env.VW || 1280), height: Number(process.env.VH || 720) } });
page.on("pageerror", (e) => console.log("PAGEERR", e.message));
await page.goto(`${ORIGIN}/?quality=${process.env.Q || "high"}&r=${Date.now()}`, { waitUntil: "domcontentloaded", timeout: 90000 });
for (let i = 0; i < 80; i++) { if (await page.evaluate(() => Boolean(window.__gameTest))) break; await page.waitForTimeout(500); }
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest?.getHeight, null, { timeout: 300000 });
await page.waitForTimeout(3000);
await page.addStyleTag({ content: `.pointer-events-none, .pointer-events-auto, [data-act], .oot-hearts, .oot-magic { opacity: 0 !important; }` });
if (process.env.PRE) await page.evaluate(process.env.PRE);
const hAt = (x, z) => page.evaluate(({ x, z }) => window.__controlsTest.getHeight(x, z), { x, z });
const res = async (v, x, z) => (typeof v === "string" && v.startsWith("g+") ? (await hAt(x, z)) + Number(v.slice(2)) : v);
for (const s of shots) {
  const heroY = await res(s.heroY ?? "g+0", s.x, s.z);
  const p = { ...s, heroY, camY: await res(s.camY, s.camX, s.camZ), ly: await res(s.ly, s.lx, s.lz) };
  await page.evaluate((p) => {
    window.__hold330 = true;
    const L = window.__gameTest.live();
    L.warpTo = { x: p.x, z: p.z };
    const tick = () => { if (!window.__hold330) return; const L = window.__gameTest.live();
      if (!p.free) { L.x = p.x; L.z = p.z; L.y = p.heroY; L.speed = 0; }
      L.yaw = p.yaw ?? 0; L.house = null; L.paused = false; L.cine = null; L.day = p.day ?? 0.5; L.realm = "surface";
      if (p.live) Object.assign(L, p.live);
      const shot = { x: p.camX, y: p.camY, z: p.camZ, lx: p.lx, ly: p.ly, lz: p.lz };
      L.shotCam = shot; window.__controlsTest?.setShot?.(shot); requestAnimationFrame(tick); };
    tick();
  }, p);
  if (s.eval) await page.evaluate(s.eval);
  await page.waitForTimeout(s.wait ?? 6000);
  if (s.eval2) console.log(s.name, 'eval2', JSON.stringify(await page.evaluate(s.eval2)));
  const info = await page.evaluate(() => { const l = window.__gameTest.live(); return { x: l.x, y: l.y, z: l.z, hint: l.hint, updraft: l.updraft, hp: window.__gameTest.get().hp }; });
  console.log(s.name, JSON.stringify(info));
  if (s.click) { await page.getByRole("button", { name: s.click }).first().click({ timeout: 20000 }).catch((e) => console.log("click fail", String(e).slice(0, 120))); await page.waitForTimeout(1500); }
  if (s.page) { await page.screenshot({ path: `${out}/${s.name}.jpg`, type: "jpeg", quality: 85, timeout: 120000 }); await page.evaluate(() => { window.__hold330 = false; }); console.log("wrote", `${out}/${s.name}.jpg`); continue; }
  const url = await glShot(page);
  await page.evaluate(() => { window.__hold330 = false; });
  if (!url || url.length < 2000) { console.log("EMPTY", s.name); continue; }
  writeFileSync(`${out}/${s.name}.jpg`, Buffer.from(url.split(",")[1], "base64"));
  console.log("wrote", `${out}/${s.name}.jpg`);
}
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]);
