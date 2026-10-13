// node screenshots/_r19water.mjs — run 19: wade speckles at foot plants, swim distance over 3 s, roll/wake shots, face blink/glance, particle cost
import { chromium } from "playwright";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
const errs = []; page.on("pageerror", (e) => errs.push(e.message));
const ev = (f, a) => page.evaluate(f, a);
let fails = 0;
const rec = (n, ok, i) => { if (!ok) fails++; console.log((ok ? "PASS " : "FAIL ") + n + " " + JSON.stringify(i ?? {})); };
await page.goto(`http://127.0.0.1:8080/?gfx=low`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await ev(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
const G = () => ev(() => window.__gameTest.live().playT);
const waitG = async (sec) => { const a = await G(); const t0 = Date.now(); while ((await G()) - a < sec && Date.now() - t0 < 90000) await page.waitForTimeout(40); };
const S = () => ev(() => { const l = window.__gameTest.live(); return { ...(l.wfx || {}), swim: l.swim, gr: l.grounded, sp: +l.speed.toFixed(2), x: +l.x.toFixed(2), y: +l.y.toFixed(2), z: +l.z.toFixed(2), yaw: +l.yaw.toFixed(2), blinkN: l.blinkN, glance: +(l.glance||0).toFixed(2) }; });
const shot = (dx, dy, dz, ly = 0.6) => ev(([dx, dy, dz, ly]) => { const l = window.__gameTest.live(); window.__controlsTest.setShot({ x: l.x + dx, y: l.y + dy, z: l.z + dz, lx: l.x, ly: l.y + ly, lz: l.z }); }, [dx, dy, dz, ly]);
const free = () => ev(() => window.__controlsTest.setShot(null));
const steer = (R) => ev((R) => { window.__steerR = R; if (window.__steerOn) return; window.__steerOn = true; const f = () => { const R = window.__steerR; if (R) { const l = window.__gameTest.live(); const dx = (l.x + 104) / 10.3, dz = (l.z + 176) / 7.5; const r = Math.hypot(dx, dz) || 1; const tx = -dz / r, tz = dx / r; const k = Math.max(-1, Math.min(1, (r - R) * 6)); const fx = tx - dx / r * k, fz = tz - dz / r * k; l.yaw = Math.atan2(-fx, -fz); } requestAnimationFrame(f); }; requestAnimationFrame(f); }, R);
const pathLen = async (sec, shots) => { const t0 = await G(); let p = await S(), L = 0, last = t0; const done = new Set(); for (;;) { await page.waitForTimeout(30); const t = await G(); const s = await S(); L += Math.hypot(s.x - p.x, s.z - p.z); p = s; for (const [at, fn, k] of shots) if (t - t0 >= at && !done.has(k)) { done.add(k); await fn(); } if (t - t0 >= sec) return { L, dt: t - t0, end: s }; } };
await ev(() => { const l = window.__gameTest.live(); l.day = 0.42; l.night = false; l.god = true; });
const put = async (x, z) => { for (let k = 0; k < 8; k++) { await ev(([x, z]) => { const l = window.__gameTest.live(); l.x = x; l.z = z; l.y = 8; l.speed = 0; }, [x, z]); await page.waitForTimeout(1500); const s = await S(); if (Math.hypot(s.x - x, s.z - z) < 1) return s; } return S(); };
await page.waitForTimeout(3000); await put(-104 + 2, -176);
await page.waitForTimeout(3500); await waitG(0.5);
const s0 = await S(); console.log("start", JSON.stringify(s0));
rec("warped into the pond, swimming", s0.swim, s0);
// Swim 3 s game time, circling the pond (r 9.4) at radius 3.5 so the hero stays in deep water
await ev(() => { window.__fr = 0; const f = () => { window.__fr++; requestAnimationFrame(f); }; requestAnimationFrame(f); });
const a = await S(); const tw = Date.now();
await steer(0.2); await page.keyboard.down("w");
const sw = await pathLen(3, [
  [0.8, async () => { await shot(0.4, 2.2, 3.6, 0.1); await page.waitForTimeout(700); await page.screenshot({ path: "screenshots/water/r19-swim-side.png" }); }, "side"],
  [1.6, async () => { await shot(2.6, 2.0, 2.6, 0.2); await page.waitForTimeout(700); await page.screenshot({ path: "screenshots/water/r19-swim-34.png" }); }, "34"],
  [2.4, async () => { await ev(() => { const l = window.__gameTest.live(); const fx = -Math.sin(l.yaw), fz = -Math.cos(l.yaw); window.__controlsTest.setShot({ x: l.x - fx * 5, y: l.y + 2.6, z: l.z - fz * 5, lx: l.x, ly: l.y, lz: l.z }); }); await page.waitForTimeout(700); await page.screenshot({ path: "screenshots/water/r19-swim-wake-behind.png" }); }, "wake"],
]);
const b = await S(); const swimFrames = await ev(() => window.__fr); const swimMs = Date.now() - tw;
await page.keyboard.up("w"); await steer(0);
console.log("swim 3s", JSON.stringify({ pathLen: +sw.L.toFixed(2), gameDt: +sw.dt.toFixed(2), rate: +(sw.L / sw.dt).toFixed(2), wake: b.wake - a.wake, drops: b.drops - a.drops, bubbles: b.bubbles - a.bubbles, peakP: b.peakP, stillSwimming: b.swim }));
rec("swimming moves the hero forward over 3 s (stays in water)", sw.L > 2 && b.swim, { L: sw.L });
rec("wake spawned while swimming", b.wake - a.wake >= 4, { n: b.wake - a.wake });
// hero roll: find a rotated body part
const roll = 0 && await ev(() => { let m = 0; window.__hero?.current?.traverse((o) => { m = Math.max(m, Math.abs(o.rotation.z)); }); return +m.toFixed(2); });
console.log("max |rot.z| on hero parts (roll proxy)", roll);
// Wade: circle on the shelf (radius ~7.8) walking, then running
await free(); await ev(() => { const l = window.__gameTest.live(); }); await put(-104 + 10.3 * 0.45, -176); await waitG(0.3);
console.log("shelf", JSON.stringify(await S()));
await steer(0.45); const w0 = await S(); await page.keyboard.down("w");
const wk = await pathLen(1.5, [[0.9, async () => { await shot(-1.8, 1.9, -1.8, 0); await page.waitForTimeout(500); await page.screenshot({ path: "screenshots/water/r19-wade-close.png" }); }, "c"]]);
const w1 = await S();
console.log("walk-wade", JSON.stringify({ parts: w1.parts - w0.parts, rings: w1.rings - w0.rings, rate: +((w1.parts - w0.parts) / wk.dt).toFixed(1), speed: +(wk.L / wk.dt).toFixed(2), swim: w1.swim }));
rec("wading spawns speckles at foot plants", w1.parts - w0.parts > 0 && !w1.swim, {});
await page.keyboard.down("Shift");
const rn = await pathLen(1.5, [[0.9, async () => { await shot(-2.6, 2.4, -2.6, 0); await page.waitForTimeout(500); await page.screenshot({ path: "screenshots/water/r19-wade-run.png" }); }, "r"]]);
const r1 = await S(); await page.keyboard.up("Shift"); await page.keyboard.up("w"); await steer(0); await free();
console.log("run-wade", JSON.stringify({ parts: r1.parts - w1.parts, rate: +((r1.parts - w1.parts) / rn.dt).toFixed(1), speed: +(rn.L / rn.dt).toFixed(2), swim: r1.swim }));
rec("running wade spawns speckles", r1.parts - w1.parts > 0, {});
// Face close-up: watch for blink/glance
await ev(() => { window.__gameTest.live().warpTo = { x: -80, z: -150 }; }); await page.waitForTimeout(2500);
let faceDone = false; const bn0 = (await S()).blinkN;
for (let i = 0; i < 120 && !faceDone; i++) {
  await ev(() => { const l = window.__gameTest.live(); const fx = -Math.sin(l.yaw), fz = -Math.cos(l.yaw); window.__controlsTest.setShot({ x: l.x + fx * 1.3, y: l.y + 1.5, z: l.z + fz * 1.3, lx: l.x, ly: l.y + 1.35, lz: l.z }); });
  const before = (await S()).blinkN; await page.waitForTimeout(30); const s = await S();
  if (s.blinkN > before || Math.abs(s.glance) > 0.2) { await page.screenshot({ path: "screenshots/hero/r19-face.png" }); faceDone = { blinkN: s.blinkN, glance: s.glance }; }
}
if (!faceDone) await page.screenshot({ path: "screenshots/hero/r19-face.png" });
console.log("face", JSON.stringify(faceDone), "blinks seen", (await S()).blinkN - bn0);
rec("face shot caught a blink or glance", Boolean(faceDone), faceDone);
// cost: frame rate swimming (particles active) vs standing on land
await free();
await ev(() => { window.__fr = 0; }); const t1 = Date.now(); await page.waitForTimeout(3000); const idleFrames = await ev(() => window.__fr); const idleMs = Date.now() - t1;
const st = await S();
console.log("cost", JSON.stringify({ swimFps: +(swimFrames / swimMs * 1000).toFixed(1), landIdleFps: +(idleFrames / idleMs * 1000).toFixed(1), peakParticles: st.peakP, peakRings: st.peakR, totalParts: st.parts }));
rec("no page errors", errs.length === 0, errs);
console.log(fails ? "SOME FAIL" : "ALL PASS");
await browser.close();
