// node screenshots/_r21wade.mjs — run 21: wading drag with REAL travel (not a pinned spot). Walk along the creek for a
// fixed slice of game time and compare distance covered: dry run, steady wade, Shift push, touch stick at the rim vs half
// tilt (iPad), the push flag clears on dry ground, and the one-time cue shows in the whisper slot (not a banner).
import { chromium } from "playwright";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1180, height: 820 } });
const errs = []; page.on("pageerror", (e) => errs.push(e.message));
const ev = (f, a) => page.evaluate(f, a);
let fails = 0; const rec = (n, ok, i) => { if (!ok) fails++; console.log((ok ? "PASS " : "FAIL ") + n + " " + JSON.stringify(i ?? {})); };
await page.goto(`http://127.0.0.1:8080/?gfx=low`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await ev(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 90000 });
await page.waitForTimeout(3000);
await ev(() => { const l = window.__gameTest.live(); l.god = true; });
// a straight wading run along the creek's shallow band: x from x0 eastward at fixed z, all of it standingInWater
const W = await ev(async () => {
  const m = await import("/src/game/world3d/field.ts");
  let best = null; const step = 0.5;
  const scan = (axis) => { for (let c = -240; c <= 240; c += 1) { let run = 0, start = 0; for (let t = -240; t <= 240; t += step) { const [x, z] = axis === "x" ? [t, c] : [c, t]; if (m.standingInWater(x, z)) { if (!run) start = t; run += step; if (!best || run > best.len) best = { axis, x0: axis === "x" ? start + 1 : c, z: axis === "x" ? c : start + 1, len: run - 2 }; } else run = 0; } } };
  scan("x"); scan("z"); return best;
});
rec("found a straight shallow lane >= 14 m", W && W.len >= 14, W);
const playT = () => ev(() => window.__gameTest.live().playT);
// walk +x (yaw -pi/2) for `dur` game-seconds from (x,z); z and yaw held, x free. Returns metres per game-second.
let AX = "x";
const run = async (x, z, mode, dur = 0.9) => {
  await ev(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [x, z]);
  await page.waitForTimeout(2200);
  await ev(([x, z, ax]) => { window.__lane = ax === "z" ? x : z; const f = () => { if (window.__lane == null) return; const l = window.__gameTest.live(); if (ax === "z") { l.x = window.__lane; l.yaw = Math.PI; } else { l.z = window.__lane; l.yaw = -Math.PI / 2; } requestAnimationFrame(f); }; requestAnimationFrame(f); }, [x, z, AX]);
  const inp = await ev(async () => { const u = performance.getEntriesByType("resource").map((e) => e.name).find((n) => /\/src\/game\/input\.ts/.test(n)) || "/src/game/input.ts"; const m = await import(u); /* the app's own (HMR-stamped) instance */ window.__ts = m.touchState; return Boolean(m.touchState); });
  if (mode === "shift") await page.keyboard.down("Shift");
  if (mode === "stickRim" || mode === "stickHalf") await ev((r) => { window.__stick = r; const f = () => { if (window.__stick == null) return; window.__ts.stickX = 0; window.__ts.stickY = -window.__stick; requestAnimationFrame(f); }; requestAnimationFrame(f); }, mode === "stickRim" ? 1 : 0.6);
  else await page.keyboard.down("w");
  // let speed build, then time a slice
  const tA = await playT(); while ((await playT()) - tA < 0.35) await page.waitForTimeout(40);
  const a = await ev(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z, t: l.playT }; });
  let push = false, wet = true;
  while ((await playT()) - a.t < dur) { const s = await ev(async () => { const l = window.__gameTest.live(); const m = await import("/src/game/world3d/field.ts"); return [l.wadePush, m.standingInWater(l.x, l.z) && !l.swim]; }); push ||= s[0]; wet &&= s[1]; await page.waitForTimeout(40); }
  const b = await ev(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z, t: l.playT, push: l.wadePush }; });
  await page.keyboard.up("w"); await page.keyboard.up("Shift");
  await ev(() => { window.__lane = null; window.__stick = null; if (window.__ts) { window.__ts.stickX = 0; window.__ts.stickY = 0; } });
  return { v: +(Math.hypot(b.x - a.x, b.z - a.z) / (b.t - a.t)).toFixed(2), push, wetAll: wet, inp };
};
const whisperSeen = [];
await ev(() => { window.__wh = []; const o = new MutationObserver(() => { const t = document.body.innerText; if (/water drags/.test(t)) window.__wh.push(t.includes("Hold Shift") || t.includes("Push the stick")); }); o.observe(document.body, { subtree: true, childList: true, characterData: true }); });
const dry = await run(-60, -150, "walk");
AX = W.axis;
const wade = await run(W.x0, W.z, "walk");
const bannerNow = await ev(() => window.__gameTest.live().banner || "");
const shift = await run(W.x0, W.z, "shift");
const rim = await run(W.x0, W.z, "stickRim");
const half = await run(W.x0, W.z, "stickHalf");
const dryAfter = await ev(() => window.__gameTest.live().wadePush);
console.log(JSON.stringify({ dry, wade, shift, rim, half }));
rec("each wading slice stayed in the water", wade.wetAll && shift.wetAll && rim.wetAll && half.wetAll, {});
rec("steady wade covers ~0.35-0.6x the ground of a dry run", wade.v > dry.v * 0.35 && wade.v < dry.v * 0.6, { r: +(wade.v / dry.v).toFixed(2) });
rec("Shift push covers clearly more ground than a steady wade (>1.35x)", shift.v > wade.v * 1.35 && shift.push, { r: +(shift.v / wade.v).toFixed(2) });
rec("push stays slower than dry ground", shift.v < dry.v * 0.88, { r: +(shift.v / dry.v).toFixed(2) });
rec("touch stick at the rim pushes (iPad)", rim.push && rim.v > wade.v * 1.25, { r: +(rim.v / wade.v).toFixed(2) });
rec("touch stick half tilt does not push", !half.push, {});
rec("push flag clears once you stop wading", dryAfter === false, {});
const wh = await ev(() => window.__wh);
rec("first-wade cue shown in the whisper slot with the real control", wh.length > 0 && wh.some(Boolean), { n: wh.length });
rec("first-wade cue is not a centre banner", !/water drags/.test(bannerNow), { bannerNow });
await page.screenshot({ path: "screenshots/water/r21-wade.png" });
rec("no page errors", errs.length === 0, errs.slice(0, 3));
console.log(fails ? `FAILS ${fails}` : "ALL PASS");
await browser.close();
