// Run 158 b35: Sled Hill rules probe + shots. OUT env.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "/tmp/b35"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
p.on("pageerror", (e) => console.log("ERR", e.message));
await p.goto((process.env.URL || "http://127.0.0.1:8080/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld");
await p.addStyleTag({ content: 'button.bg-black{display:none!important}' });
await p.waitForTimeout(2500);
const L = (f, a) => p.evaluate(f, a);
await p.waitForFunction(() => Boolean(window.__controlsTest), null, { timeout: 60000 });
await L(() => window.__gameTest.set({ hasShield: true }));
for (let k = 0; k < 2; k++) { await L(() => { window.__gameTest.live().warpTo = { x: 134, z: 72 }; }); await p.waitForTimeout(1500); }
await L(() => { const l = window.__gameTest.live(); l.x = 138.6; l.z = 70; });
await p.waitForTimeout(6000);
await L(() => window.__gameTest.set({ coins: 40, quests: { ...(window.__gameTest.get().quests || {}), sledPaid: 0 } }));
console.log("realm", await L(() => window.__gameTest.live().realm));
const res = {};
const place = (x, z, yaw) => L(([x, z, yaw]) => { const l = window.__gameTest.live(); l.sled = null; l.engaged = false; l.lock = null; l.steerOverride = 0; l.x = x; l.z = z; l.yaw = yaw; l.camYaw = yaw; }, [x, z, yaw]);
const keys = (k) => L((k) => window.__controlsTest.setKeys(k), k);
const inp = (fn) => L(async (fn) => (await import("/src/game/input.ts"))[fn](), fn);
// A: walk UP the slope (no shield): must not auto-sled nor turn round.
await place(4400, 4350, 0);
await p.waitForTimeout(1500);
await keys(["KeyW"]); await p.waitForTimeout(2500);
res.walkUp = await L(() => { const l = window.__gameTest.live(); return { sled: Boolean(l.sled), z: +l.z.toFixed(1), yaw: +l.yaw.toFixed(2) }; });
await keys([]);
// A2: walk DOWN onto the slope from the top pad without shield/jump: no auto-sled.
await place(4400, 4316, Math.PI); await p.waitForTimeout(1500);
await keys(["KeyW"]); await p.waitForTimeout(2500);
res.walkDown = await L(() => { const l = window.__gameTest.live(); return { sled: Boolean(l.sled), z: +l.z.toFixed(1) }; });
await keys([]);
// B: shield out + run downhill + jump, mid-slope off to the side.
await place(4394, 4340, Math.PI); await p.waitForTimeout(1500);
await keys(["KeyW"]); await p.waitForTimeout(900); await keys(["KeyW", "KeyR"]); await p.waitForTimeout(400);
res.preJump = await L(() => { const l = window.__gameTest.live(); const h = window.__controlsTest.getHeight; const fx = -Math.sin(l.yaw), fz = -Math.cos(l.yaw); return { sp: +l.speed.toFixed(2), up: l.shieldUp, g: l.grounded, hop: !!l.hop, mounted: l.mounted, z: +l.z.toFixed(1), yaw: +l.yaw.toFixed(2), drop: +(h(l.x, l.z) - h(l.x + fx * 1.2, l.z + fz * 1.2)).toFixed(3) }; });
await p.keyboard.press("Space"); await p.waitForTimeout(300);
res.shieldJump = await L(() => { const l = window.__gameTest.live(); return { sled: Boolean(l.sled), speed: +(l.sledSpeed || 0).toFixed(1), shieldUp: l.shieldUp }; });
await p.waitForTimeout(600);
await p.screenshot({ path: `${OUT}/start.png` });
await keys([]);
if (process.env.ONLY === 'flip') { res.skip = 1; } else if (process.env.ONLY === 'jump') { console.log('RES', JSON.stringify(res)); await b.close(); process.exit(0); }
// C: bank slowdown - same start speed, straight down the middle vs carving up the side.
const run = async (key) => { await L(() => { const l = window.__gameTest.live(); l.x = 4400; l.z = 4335; l.sled = { vx: 0, vz: 9, t: 0, hop: 0, vy: 0 }; }); await keys(key ? [key] : []); await p.waitForTimeout(2200); const r = await L(() => { const l = window.__gameTest.live(); return l.sled ? { vz: +l.sled.vz.toFixed(2), dx: +(l.x - 4400).toFixed(1) } : null; }); await keys([]); return r; };
res.middle = await run(null);
res.upSide = await run("KeyD");
// D: pay the keeper once.
await place(4405, 4315, 0); await p.waitForTimeout(1500);
const c0 = await L(() => window.__gameTest.get().coins);
await p.keyboard.press("KeyF"); await p.waitForTimeout(1800);
await p.screenshot({ path: `${OUT}/keeper.png` });
const c1 = await L(() => window.__gameTest.get().coins);
await p.waitForTimeout(3000);
await p.screenshot({ path: `${OUT}/keeper2.png` });
await p.waitForTimeout(12000);
await p.keyboard.press("KeyF"); await p.waitForTimeout(1500);
const c2 = await L(() => window.__gameTest.get().coins);
res.pay = { c0, c1, c2, paid: await L(() => window.__gameTest.get().quests?.sledPaid) };
// E: ramp backflip sequence, side camera; one run per frame target so swiftshader's slow shots still give a sequence.
const flips = [];
for (const target of [0.15, 0.35, 0.55, 0.75, 0.92]) {
  await L(() => { const l = window.__gameTest.live(); l.x = 4400; l.z = 4362; l.sled = { vx: 0, vz: 13, t: 0, hop: 0, vy: 0 }; l.shotCam = null; });
  await p.waitForFunction((t) => (window.__gameTest.live().sled?.flip || 0) >= t, target, { timeout: 20000, polling: "raf" }).catch(() => {});
  const f = await L(() => { const l = window.__gameTest.live(); l.shotCam = { x: l.x + 7, y: l.y + 1.2, z: l.z + 1.5, lx: l.x, ly: l.y + 0.5, lz: l.z + 1.5 }; return { flip: l.sled?.flip || 0, x: l.x, y: l.y, z: l.z }; });
  await p.screenshot({ path: `${OUT}/flip${flips.length}.png` });
  flips.push(f.flip);
}
res.flips = flips.map((f) => +f.toFixed(2));
console.log("RES", JSON.stringify(res));
await b.close();
