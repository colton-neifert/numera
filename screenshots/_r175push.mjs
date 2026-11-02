// Run 175 BIG_BLOCKS: push the meadow stone "mb" south with the real touch input (talk held + stick), measure it.
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const OUT = "screenshots/run175/blocks";
const { browser, page, L } = await boot("high", { width: 1024, height: 768 });
const snap = async (name) => { const u = await L(() => { const st = window.__three; st.gl.render(st.scene, st.camera); return st.gl.domElement.toDataURL("image/jpeg", 0.88); }); fs.writeFileSync(`${OUT}/${name}.jpg`, Buffer.from(u.split(",")[1], "base64")); };
await L(async () => {
  const pick = (f) => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.includes(f)).pop();
  window.__inp = await import(pick("/src/game/input.ts"));
  const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: -87.4, z: 43.6 };
});
await page.waitForTimeout(3500);
await L(() => { const l = window.__gameTest.live(); l.yaw = 0; l.camYaw = 0; l.speed = 0; });
await page.waitForTimeout(1200);
const stoneZ = () => L(() => { const s = window.__three.scene, l = window.__gameTest.live(); let z = null; s.traverse((o) => { if (o.isMesh && o.geometry.type === "TorusGeometry" && Math.abs(o.geometry.parameters.radius - 0.24) < 1e-6) { const p = o.getWorldPosition(o.position.clone()); if (Math.abs(p.x + 87.4) < 1.2 && (z === null || Math.abs(p.z - l.z) < Math.abs(z - l.z))) z = p.z; } }); return { stone: z, hz: +l.z.toFixed(2), hy: +l.y.toFixed(2) }; });
console.log("start", JSON.stringify(await stoneZ()));
await L(() => { const l = window.__gameTest.live(); l.shotCam = { x: -82.6, y: l.y + 2.6, z: l.z + 1.2, lx: -87.4, ly: l.y + 0.9, lz: l.z - 1.6 }; });
await page.waitForTimeout(600);
await snap("0-stone");
const r = await L(async () => {
  const l = window.__gameTest.live(), ts = window.__inp.touchState;
  ts.talkHeld = true; let pf = 0;
  for (let i = 0; i < 150; i++) { ts.stickY = i < 3 ? 0 : -0.7; await new Promise((res) => requestAnimationFrame(res)); if (l.pushing || l.pushBrace) pf++; }
  return { pushFrames: pf, hz: +l.z.toFixed(2) };
});
console.log("mid", JSON.stringify(r), JSON.stringify(await stoneZ()));
await L(() => { const l = window.__gameTest.live(); l.shotCam = { x: -82.6, y: l.y + 2.6, z: l.z + 1.2, lx: -87.4, ly: l.y + 0.9, lz: l.z - 1.6 }; });
await page.waitForTimeout(300);
await snap("1-pushing");
await L(async () => { const ts = window.__inp.touchState; for (let i = 0; i < 260; i++) { ts.stickY = -0.7; await new Promise((res) => requestAnimationFrame(res)); } ts.talkHeld = false; ts.stickY = 0; });
console.log("end", JSON.stringify(await stoneZ()), JSON.stringify(await L(() => ({ shrine: window.__gameTest.live().shrineOpen }))));
await L(() => { const l = window.__gameTest.live(); l.shotCam = { x: -80.5, y: l.y + 3.4, z: l.z + 3.5, lx: -82, ly: l.y + 0.6, lz: l.z - 3 }; });
await page.waitForTimeout(400);
await snap("2-on-plate");
await browser.close();
