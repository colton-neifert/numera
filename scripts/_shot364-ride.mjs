// Run 364: real-key wheelie on Big Daddy (W to ride, C to pop a wheelie), follow camera, gl-frame capture.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const out = "screenshots/run364"; mkdirSync(out, { recursive: true });
const AT = { x: 80, z: 70 };
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on("pageerror", (e) => console.log("PAGEERR", e.message));
await page.goto("http://127.0.0.1:8080/?quality=low", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(700);
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(4000);
await page.evaluate(() => window.__gameTest.set({ quests: { ...(window.__gameTest.get().quests ?? {}), onyxFieldSwoop: 1 } }));
await page.addStyleTag({ content: `.pointer-events-none, .pointer-events-auto, [data-act], .oot-hearts, .oot-magic { opacity: 0 !important; }` });
await page.evaluate(({ x, z }) => { const L = window.__gameTest.live(); L.house = null; L.cine = null; L.day = 0.42; L.yaw = Math.PI * 0.75; L.warpTo = { x, z }; }, AT);
await page.waitForTimeout(3000);
await page.evaluate(() => { const L = window.__gameTest.live(); L.bikeX = L.x; L.bikeZ = L.z; L.bikeYaw = L.yaw; L.rideKind = "bike"; L.mounted = true; L.mountPose = 1; L.mountT = 0; L.dismountT = 0; L.speed = 0; });
await page.waitForTimeout(1500);
const st = () => page.evaluate(() => { const l = window.__gameTest.live(); let dust = -1; window.__scene?.traverse((o) => { if (o.isInstancedMesh && o.geometry?.type === "IcosahedronGeometry" && o.instanceMatrix.count === 16) dust = o.count; }); return JSON.stringify({ sp: +l.speed.toFixed(1), w: +l.bikeWheelie.toFixed(2), pitch: +l.bikePitch.toFixed(2), dust, rev: window.__sfxCount?.bikeRev ?? 0, mounted: l.mounted, rk: l.rideKind, g: l.grounded }); });
const grab = (name) => page.evaluate(() => new Promise((resolve) => { const state = window.__three; const gl = state.gl; const render = gl.render.bind(gl); let done = false; gl.render = (s, c) => { render(s, c); if (done) return; done = true; gl.render = render; resolve(gl.domElement.toDataURL("image/jpeg", 0.88)); }; setTimeout(() => { if (!done) { gl.render = render; resolve(""); } }, 4000); })).then((d) => { if (d) writeFileSync(`${out}/${name}.jpg`, Buffer.from(d.split(",")[1], "base64")); console.log("wrote", name, d.length); });
await page.keyboard.down("w");
for (let i = 0; i < 6; i++) { await page.waitForTimeout(700); console.log("ride", await st()); }
await page.keyboard.down("c"); await page.waitForTimeout(150); await page.keyboard.up("c");
const side = process.argv[2] === "back" ? { r: 0, b: 5.5, u: 2.0 } : { r: 4.2, b: 1.2, u: 1.4 };
await page.evaluate((side) => { window.__camHold = true; const tick = () => { if (!window.__camHold) return; const l = window.__gameTest.live(); const fx = -Math.sin(l.yaw), fz = -Math.cos(l.yaw); const rx = -fz, rz = fx; l.shotCam = { x: l.x + rx * side.r - fx * side.b, y: l.y + side.u, z: l.z + rz * side.r - fz * side.b, lx: l.x - fx * 0.3, ly: l.y + 0.8, lz: l.z - fz * 0.3 }; requestAnimationFrame(tick); }; tick(); }, side);
for (let i = 0; i < 8; i++) { await page.waitForTimeout(250); const s = await st(); console.log("wheelie", s); if (JSON.parse(s).pitch > 0.42) break; }
await grab("ride-wheelie-" + (process.argv[2] || "side"));
console.log("after", await st());
await page.keyboard.up("w");
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]);
