// Run 384 place-name reveal shots (REVEAL="Name" TIMES="700,1600,..." ms frames; NATURAL=1 waits for the real trigger) (copy of the coast script; WOKE=id1,id2 wakes those stones first). TAG=before|after OUT=dir SPOTS="name:x:z:yawDeg:hour,..." W/H
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = process.env.OUT || "screenshots/run384/names";
mkdirSync(out, { recursive: true });
const tag = process.env.TAG || "before";
// SPOTS "name:x:z:yawDeg:hour:back:up:ahead:lookDy" (camera sits `back` m behind him and `up` m above the ground)
const spots = (process.env.SPOTS || "shore:1715:-20:-90:18.5").split(",").map((s) => { const [n, x, z, y, h, back, up, ahead, ldy] = s.split(":"); return { n, x: +x, z: +z, yaw: (+y * Math.PI) / 180, hour: +h, back: +(back ?? 6), up: +(up ?? 2.6), ahead: +(ahead ?? 80), ldy: +(ldy ?? 2) }; });
const W = +(process.env.W || 1280), H = +(process.env.H || 720);
const hourToDay = (hr) => (((hr - 6) / 24) % 1 + 1) % 1;
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: process.env.TOUCH === "1" });
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("PAGEERR", e.message.slice(0, 300)));
page.on("console", (m) => { if (m.type() === "error") console.log("CONSOLE", m.text().slice(0, 200)); });
await page.goto("http://127.0.0.1:8080/?quality=" + (process.env.Q || "low") + "&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(700);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), { timeout: 60000 });
await page.waitForTimeout(2500);
for (let i = 0; i < 6; i++) { const sk = page.getByRole("button", { name: /skip/i }).first(); if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {}); await page.evaluate(() => { window.__gameTest.live().cine = null; }); await page.waitForTimeout(100); }
await page.evaluate((n) => { window.__natural = n; }, Boolean(process.env.NATURAL));
const WOKE = (process.env.WOKE || "").split(",").filter(Boolean);
await page.evaluate((ids) => { const g = window.__gameTest.get(); const q = { ...(g.quests ?? {}) }; for (const id of ids) q["way:" + id] = 1; if (!window.__natural) for (const id of ['dunes','beach','sunreach','frost']) q['place:' + id] = 1; window.__gameTest.set({ hasShield: true, hasSword: true, quests: q }); }, WOKE);
if (!process.env.HUD) await page.addStyleTag({ content: `[data-act], .oot-hearts, button, .oot-magic, [data-testid=minimap], .talk-prompt { opacity: 0 !important; }` });
await page.evaluate(() => { window.__prSeen = 0; new MutationObserver(() => { if (document.querySelector('[data-testid=place-reveal]') && !window.__prSeen) window.__prSeen = Math.round(performance.now()); }).observe(document.body, { childList: true, subtree: true }); });
for (const s of spots) {
  await page.evaluate(({ x, z, yaw, hour }) => {
    const L = window.__gameTest.live();
    L.house = null; L.paused = false; L.cine = null; L.mounted = false; L.swim = false; L.climbing = null; L.speed = 0; L.yaw = yaw; L.night = false;
    L.warpTo = { x, z };
  }, s);
  await page.waitForFunction(({ x, z }) => { const L = window.__gameTest.live(); return Math.hypot(L.x - x, L.z - z) < 8 && !L.warpTo; }, s, { timeout: 40000 }).catch(() => console.log("warp slow", s.n));
  await page.waitForTimeout(2500);
  await page.evaluate(async (s) => {
    const f = await import("/src/game/world3d/field.ts");
    window.__pinCam = s;
    window.__pinDay = (((s.hour - 6) / 24) % 1 + 1) % 1;
    const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
    const gy = f.fieldHeight(s.x, s.z);
    const cam = { x: s.x - fx * s.back, y: gy + s.up, z: s.z - fz * s.back, lx: s.x + fx * s.ahead, ly: gy + s.ldy, lz: s.z + fz * s.ahead };
    cam.y = Math.max(cam.y, f.fieldHeight(cam.x, cam.z) + 1.2);
    if (!window.__holdTick) {
      window.__holdTick = true;
      const hold = () => { const L = window.__gameTest.live(); const p = window.__pinCam; if (p && p.cam) { L.x = p.hx; L.z = p.hz; L.y = p.hy; L.yaw = p.yaw; L.speed = 0; L.cine = null; L.house = null; L.paused = false; L.swim = false; L.shotCam = p.cam; L.day = window.__pinDay; } requestAnimationFrame(hold); };
      hold();
    }
    window.__pinCam = { cam, hx: s.x, hz: s.z, hy: gy, yaw: s.yaw };
  }, s);
  await page.waitForTimeout(+(process.env.WAIT || 7000));
  const pos = await page.evaluate(() => { const L = window.__gameTest.live(); return { x: +L.x.toFixed(1), y: +L.y.toFixed(1), z: +L.z.toFixed(1) }; });
  if (process.env.DBG) console.log("sprites", JSON.stringify(await page.evaluate(() => { const o = []; window.__isleScene?.scene.traverse((q) => { if (q.isSprite && q.scale.x > 100 && Math.abs(q.position.x) > 900) o.push([Math.round(q.position.x), +q.position.y.toFixed(1), Math.round(q.position.z), Math.round(q.scale.x), +q.material.opacity.toFixed(3), q.visible]); }); return o; })));
  const base = `${out}/${tag}-${s.n}`;
  if (process.env.NATURAL) {
    const got = await page.evaluate(() => window.__prSeen > 0);
    await page.screenshot({ path: `${base}-natural.png` });
    console.log("natural reveal shown:", got, JSON.stringify(await page.evaluate(() => Object.keys(window.__gameTest.get().quests ?? {}).filter((k) => k.startsWith("place:")))));
  } else if (process.env.TIMES) {
    for (const T of process.env.TIMES.split(",").map(Number)) {
      await page.evaluate((name) => window.dispatchEvent(new CustomEvent("numera:place-reveal", { detail: { name } })), process.env.REVEAL || "Sunny Dunes");
      await page.waitForTimeout(150);
      await page.evaluate((T) => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = T; } }, T);
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${base}-t${T}.png` });
      console.log("wrote", `${base}-t${T}.png`);
    }
  } else await page.screenshot({ path: `${base}.png` });
  console.log("done", s.n, JSON.stringify(pos));
}
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]);
